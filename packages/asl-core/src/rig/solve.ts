/**
 * Solver landmarks → rig (I3, D-I3-01). Entrada: frames [132×4] en coordenadas de imagen (formato del paquete). Salida:
 * RigPose (rotaciones locales VRM + pesos de la cara ARKit). Se transfieren direcciones y rotaciones; las longitudes son
 * las del rig. La mano siempre cuelga de la muñeca del antebrazo (cinemática directa), nunca de una posición copiada.
 */
import { K } from "../layout";
import { add, basis, clamp, cross, DEG, dot, len, norm, type Q, qangle, qfromBasis, qfromTo, qinv, qmul, qrot, qaxis, qclampAngle, QI, scale, slerp, sub, type V3 } from "./math";
import { type ArmSeen, type FaceTouch, fk, type HandTouch, type RigPose, restPose, type WristHeight } from "./fk";
import { BODY, BONE_INDEX as BI, BONES, EAR_WIDTH, FINGER_LM, FINGERS, HEAD_NOSE, handRest, SHOULDER_WIDTH, type Side } from "./skeleton";

const FR = K * 4;
const HAND0: Record<Side, number> = { left: 0, right: 21 };
const POSE = 42, FACE = 67;
/** aspecto por defecto de las plantillas de asl-signs (asl_preproc_SPEC §3: vídeo vertical 9:16) */
export const TEMPLATE_ASPECT = 9 / 16;

const ok = (f: Float32Array, k: number) => f[k * 4] === f[k * 4];
/** punto k → espacio del avatar (isótropo, Y arriba, +Z hacia la cámara, izquierda de la persona en +X) */
export const lmToAvatar = (f: Float32Array, k: number, a: number): V3 => [(f[k * 4] - 0.5) * a, -(f[k * 4 + 1] - 0.5), -f[k * 4 + 2] * a];

/** límites anatómicos (grados): [flexión mín, máx, abducción máx] por dedo y segmento */
const LIM: Record<string, [number, number, number][]> = {
  Thumb: [[-45, 75, 60], [-20, 80, 25], [-30, 95, 15]],
  other: [[-30, 100, 30], [-10, 120, 10], [-15, 95, 10]],
};
/** articulación media: doblez cómodo (grados); lo que pase de aquí en los datos se atribuye al nudillo */
const PIP_COMFORT = 100;
/** distancia pulgar–yema (en largos de palma) por debajo de la cual se considera contacto */
const THUMB_TOUCH_MAX = 0.4;
/** con contacto pulgar–yema, doblez mínimo del nudillo de los dedos (grados) */
const PINCH_MIN_FLEX = 50;
/** configuración del solver (diagnóstico de la ida y vuelta); los valores por defecto son los del producto */
export const SOLVER_CFG = { limits: true, faceAnchor: true, fistPrior: false, trace: null as null | ((finger: string, seg: number, flex: number, abd: number) => void) };
/** arco palmar (metacarpianos): desactivado (0°) porque no mejoró la ida y vuelta (D-I3-07); los huesos se conservan */
export const PALM_ARCH_MAX = 0;
/** ángulo máximo de la muñeca respecto del antebrazo (evita volteos por la z poco fiable) */
const WRIST_MAX = 150 * DEG;

const palmQ = (p: V3[]): Q => { const [x, y, z] = basis(sub(p[9], p[0]), sub(p[5], p[17])); return qfromBasis(x, y, z); };
const REST_PALM: Record<Side, Q> = { left: palmQ(handRest("left")), right: palmQ(handRest("right")) };

/** rotación de mundo de la palma a partir de 21 puntos (en el espacio del avatar) */
export const handWorldQ = (side: Side, pts: V3[]): Q => qmul(palmQ(pts), qinv(REST_PALM[side]));

/**
 * Mano: rotación local de la muñeca (respecto de `parentWq`, el antebrazo) y de cada falange, con límites. `pts` en el
 * espacio del avatar (cualquier escala). Escribe en `pose`.
 */
export function solveHand(pose: RigPose, side: Side, pts: V3[], parentWq: Q, minFlex = 0) {
  const hw = handWorldQ(side, pts);
  const local = qclampAngle(qmul(qinv(parentWq), hw), WRIST_MAX);
  pose.rot[BI[`${side}Hand`]] = local;
  const W0 = qmul(parentWq, local);
  for (const f of FINGERS) solveFinger(pose, side, f, pts, W0, minFlex);
}

/**
 * Un dedo con modelo anatómico: base (MCP; CMC en el pulgar) con flexión y abducción; las dos articulaciones siguientes
 * son bisagras alrededor del eje lateral del dedo (en el pulgar, el eje de los datos con el signo del eje por defecto).
 * Lo que queda fuera del plano de flexión se descarta (ruido o z poco fiable), y cada ángulo respeta sus límites.
 */
function solveFinger(pose: RigPose, side: Side, f: (typeof FINGERS)[number], pts: V3[], W0: Q, minFlex = 0) {
  const segs = f === "Thumb" ? ["Metacarpal", "Proximal", "Distal"] : ["Proximal", "Intermediate", "Distal"];
  const lim = LIM[f === "Thumb" ? "Thumb" : "other"], L = SOLVER_CFG.limits ? 1 : 100;
  const b0 = FINGER_LM[f];
  const dirs = [0, 1, 2].map((k) => sub(pts[b0 + k + 1], pts[b0 + k]));
  if (dirs.some((d) => len(d) < 1e-9)) return;
  let W = W0;
  // arco palmar: metacarpianos del índice, anular y meñique (pivote en la muñeca, ≤ 20°); el medio define la palma
  const mc = BI[`${side}${f}Metacarpal`];
  if (mc !== undefined && f !== "Thumb") {
    const rest = norm(BONES[mc + 1].offset), tgt = qrot(qinv(W), norm(sub(pts[b0], pts[0])));
    const q = qclampAngle(qfromTo(rest, tgt), (SOLVER_CFG.limits ? PALM_ARCH_MAX : 180) * DEG);
    pose.rot[mc] = q; W = qmul(W, q);
  }
  // base: flexión hacia la palma (n) y abducción alrededor de n
  const bi0 = BI[`${side}${f}${segs[0]}`];
  const r = norm(BONES[bi0 + 1].offset);
  let n: V3 = f === "Thumb" ? norm([-0.35 * sx(side), -1, -0.6]) : [0, -1, 0];
  const sd = norm(cross(r, n)); n = cross(sd, r);
  const t = qrot(qinv(W), norm(dirs[0]));
  const ta = dot(t, r), tn = dot(t, n), ts = dot(t, sd);
  SOLVER_CFG.trace?.(f, 0, Math.atan2(tn, Math.hypot(ta, ts)) / DEG, Math.atan2(ts, Math.abs(ta)) / DEG);
  let flex = clamp(Math.atan2(tn, Math.hypot(ta, ts)), lim[0][0] * DEG * L, lim[0][1] * DEG * L);
  const abd = clamp(Math.atan2(ts, Math.abs(ta)), -lim[0][2] * DEG * L, lim[0][2] * DEG * L);
  const Wb = W;
  let q0 = qmul(qaxis(n, -abd), qaxis(sd, flex));
  W = qmul(Wb, q0);
  // dedo doblado (no pulgar): la z de MediaPipe en la articulación media suele fallar y el nudillo sale casi recto con
  // TODO el doblez en la articulación media (140–200°, imposible). Ese exceso es del nudillo: se le pasa (ángulos
  // "al revés" de −150° son en realidad dobleces de ~210°). Sin esto, V, H, O, A y la mano doblada salían planas.
  if (f !== "Thumb" && SOLVER_CFG.limits) {
    const rk = norm(BONES[BI[`${side}${f}${segs[1]}`] + 1].offset), axW = qrot(W, norm(cross(rk, n)));
    const d1 = norm(dirs[1]), pv = qrot(W, r), dp = sub(d1, scale(axW, dot(d1, axW)));
    let a1 = Math.atan2(dot(cross(pv, dp), axW), dot(pv, dp));
    if (a1 < -90 * DEG) a1 += 2 * Math.PI;
    const exc = a1 - PIP_COMFORT * DEG;
    if (exc > 0) {
      flex = clamp(flex + exc, lim[0][0] * DEG, lim[0][1] * DEG * 0.95);
      q0 = qmul(qaxis(n, -abd), qaxis(sd, flex)); W = qmul(Wb, q0);
    }
  }
  // O / O plana (pulgar contra las yemas): el doblez hacia la cara casi no se ve de frente; un mínimo en el nudillo
  if (f !== "Thumb" && minFlex > 0 && flex < minFlex * DEG) { flex = minFlex * DEG; q0 = qmul(qaxis(n, -abd), qaxis(sd, flex)); W = qmul(Wb, q0); }
  pose.rot[bi0] = q0;
  // bisagras
  let prev = qrot(W, r);
  for (let k = 1; k < 3; k++) {
    const bi = BI[`${side}${f}${segs[k]}`];
    const rk = norm(BONES[bi + 1].offset);
    let axisL = norm(cross(rk, n));                                      // eje lateral en el marco del hueso
    const d = norm(dirs[k]);
    if (f === "Thumb") {                                                 // pulgar: eje de los datos si el ángulo es claro
      const c = cross(prev, d);
      if (len(c) > Math.sin(12 * DEG)) { let a = norm(qrot(qinv(W), c)); if (dot(a, axisL) < 0) a = scale(a, -1); axisL = norm(add(scale(a, 0.7), scale(axisL, 0.3))); }
    }
    const axisW = qrot(W, axisL);
    const dp = sub(d, scale(axisW, dot(d, axisW)));                       // proyección al plano de flexión
    let ang = Math.atan2(dot(cross(prev, dp), axisW), dot(prev, dp));
    if (f !== "Thumb" && SOLVER_CFG.limits && ang < -90 * DEG) ang += 2 * Math.PI;   // doblez completo, no hiperextensión
    SOLVER_CFG.trace?.(f, k, ang / DEG, Math.asin(clamp(dot(d, axisW), -1, 1)) / DEG);
    const fl = clamp(ang, lim[k][0] * DEG * L, lim[k][1] * DEG * L);
    const q = qaxis(axisL, fl);
    pose.rot[bi] = q; W = qmul(W, q); prev = qrot(W, rk);
  }
}

const sx = (side: Side) => (side === "left" ? 1 : -1);
/**
 * Dirección del codo al llevar la muñeca de `w` a `t` (los tres desde el hombro): gira con la mano. Dejarlo en `e` no sirve: con la mano cerca del hombro
 * queda casi en línea con ella, y un milímetro lo cambia de lado (T11, D-I8-31)
 */
export const elbowTurn = (w: V3, t: V3, e: V3): V3 => qrot(qfromTo(norm(w), norm(t)), e);
/** IK de dos huesos: brazo y antebrazo hacia `target` (mundo), con `pole` como dirección preferida del codo. */
export function solveArm(pose: RigPose, side: Side, target: V3, pole: V3) {
  const { pos, wq } = fk(pose);
  const ui = BI[`${side}UpperArm`], li = BI[`${side}LowerArm`];
  const S = pos[ui], L1 = BODY.upperLen, L2 = BODY.lowerLen;
  let D = sub(target, S);
  const d = clamp(len(D), Math.abs(L1 - L2) + 1e-3, L1 + L2 - 1e-3);
  const dirD = norm(D, [sx(side), 0, 0]);
  D = scale(dirD, d);
  const a = (L1 * L1 + d * d - L2 * L2) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
  let pp = sub(pole, scale(dirD, dot(pole, dirD)));
  pp = norm(pp, norm(cross(dirD, [0, 0, 1]), [0, -1, 0]));
  const E = add(add(S, scale(dirD, a)), scale(pp, h));
  const dU = norm(sub(E, S)), dF = norm(sub(add(S, D), E));
  let hinge = cross(dU, dF);
  if (len(hinge) < 1e-4) hinge = cross(dU, pp.map((x) => -x) as V3);
  hinge = norm(hinge, [0, -sx(side), 0]);
  const r: V3 = [sx(side), 0, 0], hr: V3 = [0, -sx(side), 0];
  const [rx, ry, rz] = basis(r, hr), [tx, ty, tz] = basis(dU, hinge);
  const QU = qmul(qfromBasis(tx, ty, tz), qinv(qfromBasis(rx, ry, rz)));
  const QF = qmul(qfromTo(dU, dF), QU);
  const parentW = wq[BONES[ui].parent];
  pose.rot[ui] = qmul(qinv(parentW), QU);
  pose.rot[li] = qmul(qinv(QU), QF);
}

/** brazo relajado (sin datos): hacia abajo, un poco adelante */
function relaxArm(pose: RigPose, side: Side) {
  const { pos } = fk(pose);
  const S = pos[BI[`${side}UpperArm`]];
  solveArm(pose, side, add(S, [0.06 * sx(side), -0.48, 0.12]), [0.3 * sx(side), -0.2, -1]);
  pose.rot[BI[`${side}Hand`]] = qaxis([sx(side), 0, 0], -sx(side) * 70 * DEG);    // palma hacia el muslo
  relaxFingers(pose, side);
}

/** dedos ligeramente flexionados (mano en reposo) */
export function relaxFingers(pose: RigPose, side: Side, amount = 1) {
  for (const f of FINGERS) {
    const segs = f === "Thumb" ? ["Metacarpal", "Proximal", "Distal"] : ["Proximal", "Intermediate", "Distal"];
    segs.forEach((s, k) => {
      const bi = BI[`${side}${f}${s}`], r = norm(BONES[bi + 1].offset);
      const axis = norm(cross(r, [0, -1, 0]));
      pose.rot[bi] = qaxis(axis, (f === "Thumb" ? 8 : [18, 22, 12][k]) * DEG * amount);
    });
  }
}

export interface SolveOpts { aspect?: number; prev?: RigPose | null; smooth?: number; /** no buscar el contacto pulgar–yema en la profundidad de los landmarks: el clip ya dice dónde lo hay (I8, T11) */ noPinch?: boolean }

/** un frame [132×4] → pose del rig */
export function solveFrame(f: Float32Array, opts: SolveOpts = {}): RigPose {
  const a = opts.aspect ?? TEMPLATE_ASPECT;
  const pose = restPose();
  const P = (k: number): V3 | null => (ok(f, k) ? lmToAvatar(f, k, a) : null);
  const ls = P(POSE + 11), rs = P(POSE + 12);
  if (ls && rs) {
    const v = sub(ls, rs);
    const roll = clamp(Math.atan2(v[1], v[0]), -8 * DEG, 8 * DEG), yaw = clamp(Math.atan2(-v[2] * 0.3, v[0]), -15 * DEG, 15 * DEG);
    pose.rot[BI.chest] = qmul(qaxis([0, 1, 0], yaw), qaxis([0, 0, 1], roll));
    // cabeza: orejas (balanceo), nariz respecto del punto medio de las orejas (giro y cabeceo)
    const e1 = P(POSE + 7), e2 = P(POSE + 8), nose = P(POSE + 0);
    if (e1 && e2 && nose) {
      const e = sub(e1, e2), mid = scale(add(e1, e2), 0.5), ew = Math.hypot(e[0], e[1]) || 1;
      const hroll = clamp(Math.atan2(e[1], e[0]) - roll, -25 * DEG, 25 * DEG);
      const hyaw = clamp(Math.asin(clamp(((nose[0] - mid[0]) / ew) * 2, -1, 1)), -35 * DEG, 35 * DEG);
      const hpitch = clamp(((mid[1] - nose[1]) / ew - 0.12) * 1.5, -25 * DEG, 25 * DEG);
      const hq = qmul(qmul(qaxis([0, 1, 0], hyaw), qaxis([1, 0, 0], hpitch)), qaxis([0, 0, 1], hroll));
      const half = slerp(QI, hq, 0.5);
      pose.rot[BI.neck] = half; pose.rot[BI.head] = half;
    }
    const Ct = scale(add(ls, rs), 0.5), wt = Math.hypot(v[0], v[1]) || 1, s = SHOULDER_WIDTH / wt;
    const base = fk(pose).pos;
    const Ca = scale(add(base[BI.leftUpperArm], base[BI.rightUpperArm]), 0.5);
    // ancla de la cara: cerca de la cara, la mano se coloca respecto de la nariz (escala de la cara), no de los hombros,
    // para conservar los contactos (mentón, frente, boca) aunque las proporciones de cabeza y cuello difieran
    const fk0 = fk(pose), hq = fk0.wq[BI.head];
    const noseA = add(fk0.pos[BI.head], qrot(hq, HEAD_NOSE));
    const noseT = P(POSE + 0), ear1 = P(POSE + 7), ear2 = P(POSE + 8);
    const earW = ear1 && ear2 ? Math.hypot(ear1[0] - ear2[0], ear1[1] - ear2[1]) : 0;
    for (const side of ["left", "right"] as const) {
      const h0 = HAND0[side], pw = side === "left" ? 15 : 16, pe = side === "left" ? 13 : 14, ps = side === "left" ? 11 : 12;
      const wristT = P(h0) ?? P(POSE + pw);
      if (!wristT) { relaxArm(pose, side); continue; }
      const S = fk(pose).pos[BI[`${side}UpperArm`]];
      const rel = sub(wristT, Ct);
      let tgt: V3 = add(Ca, [rel[0] * s, rel[1] * s, 0]);
      if (SOLVER_CFG.faceAnchor && noseT && earW > 1e-4) {
        const cpts = ok(f, h0) ? [0, 4, 5, 8, 9, 12, 13, 17].map((j) => lmToAvatar(f, h0 + j, a)) : [wristT];
        const cen = scale(cpts.reduce((acc, p) => add(acc, p), [0, 0, 0] as V3), 1 / cpts.length);
        const dface = Math.hypot(cen[0] - noseT[0], cen[1] - noseT[1]) / earW;
        const wf = clamp((2.2 - dface) / 1.2, 0, 1);
        if (wf > 0) {
          // el CENTRO de la mano va al mismo lugar respecto de la nariz (escala de la cara) y la muñeca se reconstruye con
          // el tamaño de mano del contrato: si se anclaba la muñeca, una mano real más larga que la del contrato (respecto
          // de la oreja) dejaba los dedos en el mentón en vez de la boca (EAT, SEE con los videos de referencia)
          const k = EAR_WIDTH / earW, rc = sub(cen, noseT);
          const palmT = ok(f, h0) ? Math.hypot(...sub(lmToAvatar(f, h0 + 9, a), lmToAvatar(f, h0, a)).slice(0, 2) as [number, number]) : 0;
          const palmA = len(BONES[BI[`${side}MiddleProximal`]].offset);
          const kh = palmT > 1e-4 ? clamp(palmA / palmT, 0.5 * k, 2 * k) : k;
          const toW = sub(wristT, cen);
          const ft: V3 = [noseA[0] + rc[0] * k + toW[0] * kh, noseA[1] + rc[1] * k + toW[1] * kh, 0];
          tgt = [tgt[0] + (ft[0] - tgt[0]) * wf, tgt[1] + (ft[1] - tgt[1]) * wf, 0];
        }
      }
      // profundidad: la z de la pose es poco fiable; se acota por el alcance y se mantiene la mano delante del cuerpo
      let D = sub(tgt, S);
      const L = (BODY.upperLen + BODY.lowerLen) * 0.97, dxy = Math.hypot(D[0], D[1]);
      if (dxy > L) { D = scale([D[0], D[1], 0], L / dxy); }
      else { const zmax = Math.sqrt(L * L - dxy * dxy), zd = rel[2] * s * 0.35; D = [D[0], D[1], clamp(Math.max(zd, 0.11), Math.min(0.11, zmax), zmax)]; }
      tgt = add(S, D);
      const E = P(POSE + pe), Sh = P(POSE + ps);
      const def: V3 = [0.5 * sx(side), -0.6, -0.6];
      const pole = E && Sh ? norm(add(scale(norm([E[0] - Sh[0], E[1] - Sh[1], (E[2] - Sh[2]) * 0.2]), 0.7), scale(norm(def), 0.3))) : norm(def);
      solveArm(pose, side, tgt, pole);
      if (ok(f, h0)) {
        const pts = Array.from({ length: 21 }, (_, j) => lmToAvatar(f, h0 + j, a));
        // contacto pulgar–yema (O, F, EAT): la z de los datos no alcanza para cerrarlo; se marca y el avatar lo cierra
        const palm = len(sub(pts[9], pts[0])) || 1;
        const dI = len(sub(pts[4], pts[8])) / palm, dM = len(sub(pts[4], pts[12])) / palm;
        const pinch = !opts.noPinch && Math.min(dI, dM) < THUMB_TOUCH_MAX && SOLVER_CFG.limits;
        solveHand(pose, side, pts, fk(pose).wq[BI[`${side}LowerArm`]], pinch ? PINCH_MIN_FLEX : 0);
        if (pinch) (pose.touch ??= {})[side] = dI <= dM ? "index" : "middle";
      } else if (opts.prev) {
        for (const b of BONES.map((x, i) => [x, i] as const).filter(([x]) => x.name.startsWith(side) && /Thumb|Index|Middle|Ring|Little|Hand$/.test(x.name)))
          pose.rot[b[1]] = [...opts.prev.rot[b[1]]] as Q;
      }
    }
  } else { relaxArm(pose, "left"); relaxArm(pose, "right"); }
  if (opts.prev && opts.smooth) for (let i = 0; i < pose.rot.length; i++) pose.rot[i] = slerp(opts.prev.rot[i], pose.rot[i], 1 - opts.smooth);
  return pose;
}

/** secuencia [T,132,4] → poses (con suavizado temporal ligero) y pesos de cara normalizados por plantilla */
export function solveSequence(frames: Float32Array, aspect = TEMPLATE_ASPECT, smooth = 0.3, noPinch = false): RigPose[] {
  const T = frames.length / FR, out: RigPose[] = [];
  const fb = faceBaseline(frames);
  for (let t = 0; t < T; t++) {
    const f = frames.subarray(t * FR, (t + 1) * FR);
    const p = solveFrame(f, { aspect, prev: out[t - 1] ?? null, smooth: t ? smooth : 0, noPinch });
    const fw = faceWeights(f, fb), prev = out[t - 1]?.face;
    // suavizado temporal de la cara (los pesos por frame parpadean con el ruido de los landmarks)
    p.face = prev ? Object.fromEntries(Object.entries(fw).map(([k, x]) => [k, prev[k] + (x - prev[k]) * 0.5])) : fw;
    out.push(p);
  }
  return out;
}

// ------------------------------------------------------------------ deletreo

/**
 * Pose de deletreo: brazo dominante canónico (mano frente al hombro, a la altura del pecho), mano con la orientación y
 * los dedos de la imagen ASL-HG (`hand` 21×3 de imagen, aspecto `handAspect`). El otro brazo, relajado.
 */
export function solveLetter(hand: number[][] | null, handAspect = 1, side: Side = "right"): RigPose {
  const pose = restPose();
  const other: Side = side === "right" ? "left" : "right";
  relaxArm(pose, other);
  const S = fk(pose).pos[BI[`${side}UpperArm`]];
  solveArm(pose, side, add(S, [0.07 * -sx(side), -0.2, 0.3]), [0.6 * sx(side), -0.7, -0.4]);
  const W = fk(pose).wq[BI[`${side}LowerArm`]];
  if (hand) {
    const pts = hand.map((p) => [p[0] * handAspect, -p[1], -p[2] * handAspect] as V3);
    // ASL-HG mezcla manos derechas e izquierdas (o imágenes espejadas): se prueban ambas quiralidades y se queda la que
    // el modelo anatómico reproduce con menor error (la otra obligaría a doblar los dedos hacia el dorso).
    const flip = pts.map((p) => [-p[0], p[1], p[2]] as V3);
    const cand = [side === "right" ? pts : flip, side === "right" ? flip : pts].map((q) => {
      const t = { ...pose, rot: pose.rot.map((r) => [...r] as Q) };
      solveHand(t, side, q, W);
      return { t, err: handShapeError(t, side, q) };
    });
    const best = cand[0].err <= cand[1].err ? cand[0] : cand[1];
    if (SOLVER_CFG.fistPrior) fistPrior(best.t, side);
    return best.t;
  }
  return pose;
}

/**
 * Prior de puño (solo letras; DESACTIVADO, D-I3-11: rompe E y M): las manos de ASL-HG son promedios y los puños salen flojos (nudillos a ~40°).
 * Si la articulación media de un dedo está muy doblada (> 75°), el nudillo acompaña hasta 0,75 × esa flexión (≤ 85°).
 * Los dedos extendidos no cambian.
 */
function fistPrior(pose: RigPose, side: Side) {
  for (const f of ["Index", "Middle", "Ring", "Little"] as const) {
    const bp = BI[`${side}${f}Proximal`], bm = BI[`${side}${f}Intermediate`];
    const pip = qangle(pose.rot[bm]) / DEG;
    if (pip <= 75) continue;
    const r = norm(BONES[bp + 1].offset);
    const sd = norm(cross(r, [0, -1, 0]));
    const n = cross(sd, r);
    // flexión actual del nudillo: componente de la dirección del hueso hacia la palma
    const d = qrot(pose.rot[bp], r);
    const flex = Math.atan2(dot(d, n), Math.hypot(dot(d, r), dot(d, sd))) / DEG;
    const want = Math.min(85, 0.75 * pip);
    if (want > flex) pose.rot[bp] = qmul(pose.rot[bp], qaxis(sd, (want - flex) * DEG));
  }
}

/** error medio (en tamaños de mano) entre la forma de la mano del avatar y la de los puntos, en el marco de la palma */
export function handShapeError(pose: RigPose, side: Side, pts: V3[]): number {
  const av = avatarHandPoints(pose, side);
  const local = (P: V3[]) => { const q = qinv(palmQ(P)), s = len(sub(P[9], P[0])) || 1; return P.map((p) => scale(qrot(q, sub(p, P[0])), 1 / s)); };
  const a = local(av), b = local(pts);
  return a.reduce((acc, p, j) => acc + len(sub(p, b[j])), 0) / 21;
}

// ------------------------------------------------------------------ cara (shape keys ARKit)

export const FACE_KEYS = ["browInnerUp", "browDown_L", "browDown_R", "browOuterUp_L", "browOuterUp_R", "jawOpen", "mouthClose",
  "mouthFunnel", "mouthPucker", "mouthSmile_L", "mouthSmile_R", "mouthStretch_L", "mouthStretch_R", "mouthPress_L", "mouthPress_R",
  "cheekPuff", "eyeBlink_L", "eyeBlink_R"] as const;
type FaceFeat = { gap: number; width: number; browL: number; browR: number; browInL: number; browInR: number; cornerL: number; cornerR: number; cheek: number; lipH: number };

function faceFeatures(f: Float32Array): FaceFeat | null {
  const F = (j: number) => FACE + j;
  for (const j of [0, 5, 10, 25, 35, 61, 62, 63, 64]) if (!ok(f, F(j))) return null;
  const y = (j: number) => f[F(j) * 4 + 1], x = (j: number) => f[F(j) * 4];
  const H = Math.abs(y(61) - y(62)) || 1;
  const mean = (js: number[], c: (j: number) => number) => js.reduce((s, j) => s + c(j), 0) / js.length;
  // en la imagen sin espejo, la izquierda de la persona está a la derecha (x mayor)
  const b1 = [40, 41, 42, 43, 44, 45, 46, 47, 48, 49], b2 = [50, 51, 52, 53, 54, 55, 56, 57, 58, 59];
  const leftFirst = mean(b1, x) > mean(b2, x);
  const bl = leftFirst ? b1 : b2, br = leftFirst ? b2 : b1;
  const inner = (b: number[]) => [...b].sort((p, q) => Math.abs(x(p) - x(60)) - Math.abs(x(q) - x(60))).slice(0, 3);
  const nose = y(60);
  const cL = x(0) > x(10) ? 0 : 10, cR = cL === 0 ? 10 : 0;
  return {
    gap: (mean([34, 35, 36], y) - mean([24, 25, 26], y)) / H,
    width: Math.abs(x(0) - x(10)) / H,
    lipH: (mean([14, 15, 16], y) - mean([4, 5, 6], y)) / H,
    browL: (nose - mean(bl, y)) / H, browR: (nose - mean(br, y)) / H,
    browInL: (nose - mean(inner(bl), y)) / H, browInR: (nose - mean(inner(br), y)) / H,
    cornerL: (y(5) - y(cL)) / H, cornerR: (y(5) - y(cR)) / H,
    cheek: Math.abs(x(63) - x(64)) / H,
  };
}
/** mediana de cada rasgo de la cara en la plantilla (normalización por persona) */
export function faceBaseline(frames: Float32Array): FaceFeat | null {
  const T = frames.length / FR, all: FaceFeat[] = [];
  for (let t = 0; t < T; t++) { const g = faceFeatures(frames.subarray(t * FR, (t + 1) * FR)); if (g) all.push(g); }
  if (!all.length) return null;
  const med = (k: keyof FaceFeat) => { const s = all.map((g) => g[k]).sort((p, q) => p - q); return s[Math.floor(s.length / 2)]; };
  return Object.fromEntries((Object.keys(all[0]) as (keyof FaceFeat)[]).map((k) => [k, med(k)])) as FaceFeat;
}
export function faceWeights(f: Float32Array, base: FaceFeat | null): Record<string, number> {
  const w: Record<string, number> = Object.fromEntries(FACE_KEYS.map((k) => [k, 0]));
  const g = faceFeatures(f);
  if (!g || !base) return w;
  const c = (x: number) => clamp(x, 0, 1);
  w.jawOpen = c((g.gap - base.gap) / 0.12);
  w.mouthClose = c((base.lipH - g.lipH) / 0.1);
  w.mouthPucker = c((base.width - g.width) / 0.16);
  w.mouthFunnel = c(Math.min(w.mouthPucker, w.jawOpen * 2));
  w.mouthStretch_L = w.mouthStretch_R = c((g.width - base.width) / 0.1);
  w.mouthSmile_L = c((g.cornerL - base.cornerL) / 0.06); w.mouthSmile_R = c((g.cornerR - base.cornerR) / 0.06);
  w.mouthPress_L = w.mouthPress_R = c((base.lipH - g.lipH) / 0.1);
  w.browInnerUp = c(((g.browInL - base.browInL) + (g.browInR - base.browInR)) / 2 / 0.04);
  w.browOuterUp_L = c((g.browL - base.browL) / 0.04); w.browOuterUp_R = c((g.browR - base.browR) / 0.04);
  w.browDown_L = c((base.browL - g.browL) / 0.06); w.browDown_R = c((base.browR - g.browR) / 0.06);
  w.cheekPuff = c((g.cheek - base.cheek) / 0.15);
  return w;
}

// ------------------------------------------------------------------ espejo, transiciones, reconstrucción

const SWAP = BONES.map((b) => BI[b.name.startsWith("left") ? "right" + b.name.slice(4) : b.name.startsWith("right") ? "left" + b.name.slice(5) : b.name]);
/** reflexión del esqueleto en el plano X = 0 (zurdos, D-I2-05): intercambia lados y refleja las rotaciones */
export function mirrorPose(p: RigPose): RigPose {
  const rot = p.rot.map((_, i) => { const q = p.rot[SWAP[i]]; return [q[0], -q[1], -q[2], q[3]] as Q; });
  const face = { ...p.face };
  for (const k of Object.keys(face)) {
    const m = k.endsWith("_L") ? k.slice(0, -2) + "_R" : k.endsWith("_R") ? k.slice(0, -2) + "_L" : k;
    face[k] = p.face[m] ?? 0;
  }
  const touch = p.touch ? { left: p.touch.right, right: p.touch.left } : undefined;
  const flip = (s?: FaceTouch): FaceTouch | undefined => s && { ...s, at: [-s.at[0], s.at[1]] }, skin = p.skin ? { left: flip(p.skin.right), right: flip(p.skin.left) } : undefined, h = p.hands;
  return { rot, root: [-p.root[0], p.root[1], p.root[2]], face, ...(p.plan ? { plan: { k: p.plan.k, m: !p.plan.m } } : {}), ...(p.front ? { front: [-p.front[1], -p.front[0]] as [number, number] } : {}), ...(p.plain ? { plain: p.plain } : {}), ...(p.seen ? { seen: { left: flipSeen(p.seen.right), right: flipSeen(p.seen.left) } } : {}), ...(touch ? { touch } : {}), ...(p.anchor ? { anchor: p.anchor } : {}), ...(skin ? { skin } : {}), ...(p.shoulder ? { shoulder: p.shoulder } : {}), ...(h ? { hands: { l: h.r, r: h.l, d: [h.d[0], -h.d[1]], w: h.w } } : {}), ...(p.high ? { high: { left: p.high.right, right: p.high.left } } : {}), ...(p.tall ? { tall: { left: p.tall.right, right: p.tall.left } } : {}) };
}
export const mixTouch = (a: FaceTouch | undefined, b: FaceTouch | undefined, t: number): FaceTouch | undefined =>
  (a && b ? { tips: (t < 0.5 ? a : b).tips, at: [a.at[0] + (b.at[0] - a.at[0]) * t, a.at[1] + (b.at[1] - a.at[1]) * t], w: a.w * (1 - t) + b.w * t } : a ? { ...a, w: a.w * (1 - t) } : b && { ...b, w: b.w * t });
/** igual, para el contacto entre las manos: si cambian los puntos que se tocan, vale el más cercano en el tiempo */
export const mixHands = (a: HandTouch | undefined, b: HandTouch | undefined, t: number): HandTouch | undefined => {
  if (!a || !b) return a ? { ...a, w: a.w * (1 - t) } : b && { ...b, w: b.w * t };
  const o = t < 0.5 ? a : b, w = a.w * (1 - t) + b.w * t; return a.l === b.l && a.r === b.r ? { ...o, d: [a.d[0] + (b.d[0] - a.d[0]) * t, a.d[1] + (b.d[1] - a.d[1]) * t], w } : { ...o, w };
};
/** igual, para la altura de la muñeca */
const mixHigh = (a: WristHeight | undefined, b: WristHeight | undefined, t: number): WristHeight | undefined =>
  (a && b ? { u: a.u + (b.u - a.u) * t, w: a.w * (1 - t) + b.w * t, ...(a.v && b.v ? { v: t < 0.5 ? a.v : b.v, on: !!(a.on && b.on) } : {}) } : a ? { ...a, w: a.w * (1 - t) } : b && { ...b, w: b.w * t });
const flipSeen = (s?: ArmSeen): ArmSeen | undefined => s && [-s[0], s[1], -s[2], s[3], s[4]];
const mixSeen = (a: ArmSeen | undefined, b: ArmSeen | undefined, t: number): ArmSeen | undefined =>
  (a && b ? a.map((x, k) => x * (1 - t) + b[k] * t) as ArmSeen : a ? [a[0], a[1], a[2], a[3], a[4] * (1 - t)] : b && [b[0], b[1], b[2], b[3], b[4] * t]);
export function slerpPose(a: RigPose, b: RigPose, t: number): RigPose {
  const face: Record<string, number> = {};
  for (const k of new Set([...Object.keys(a.face), ...Object.keys(b.face)])) face[k] = (a.face[k] ?? 0) * (1 - t) + (b.face[k] ?? 0) * t;
  const touch = (t < 0.5 ? a : b).touch, anchor = (a.anchor ?? 0) * (1 - t) + (b.anchor ?? 0) * t, shoulder = (a.shoulder ?? 0) * (1 - t) + (b.shoulder ?? 0) * t, skin = a.skin || b.skin ? { left: mixTouch(a.skin?.left, b.skin?.left, t), right: mixTouch(a.skin?.right, b.skin?.right, t) } : undefined, hands = mixHands(a.hands, b.hands, t), high = a.high || b.high ? { left: mixHigh(a.high?.left, b.high?.left, t), right: mixHigh(a.high?.right, b.high?.right, t) } : undefined, tall = a.tall || b.tall ? { left: mixHigh(a.tall?.left, b.tall?.left, t), right: mixHigh(a.tall?.right, b.tall?.right, t) } : undefined;
  const plan = a.plan && b.plan && Math.abs(a.plan.k - b.plan.k) <= 1 ? { ...a.plan, k: a.plan.k + (b.plan.k - a.plan.k) * t } : (t < 0.5 ? a : b).plan, front = a.front || b.front ? [0, 1].map((k) => (a.front?.[k] ?? 0) * (1 - t) + (b.front?.[k] ?? 0) * t) as [number, number] : undefined, seen = a.seen || b.seen ? { left: mixSeen(a.seen?.left, b.seen?.left, t), right: mixSeen(a.seen?.right, b.seen?.right, t) } : undefined;
  return { rot: a.rot.map((q, i) => slerp(q, b.rot[i], t)), root: [a.root[0] + (b.root[0] - a.root[0]) * t, a.root[1] + (b.root[1] - a.root[1]) * t, a.root[2] + (b.root[2] - a.root[2]) * t], face, ...(touch ? { touch } : {}), ...(anchor ? { anchor } : {}), ...(skin ? { skin } : {}), ...(shoulder ? { shoulder } : {}), ...(hands ? { hands } : {}), ...(high ? { high } : {}), ...(tall ? { tall } : {}), ...(plan ? { plan } : {}), ...(front ? { front } : {}), ...(a.plain ?? b.plain ? { plain: a.plain ?? b.plain } : {}), ...(seen ? { seen } : {}) };
}

/** 21 puntos de una mano del avatar (mundo) */
export function avatarHandPoints(pose: RigPose, side: Side): V3[] {
  const { pos } = fk(pose);
  const out: V3[] = new Array(21);
  out[0] = pos[BI[`${side}Hand`]];
  BONES.forEach((b, i) => { if (b.landmark !== undefined && b.landmark > 0 && b.name.startsWith(side)) out[b.landmark] = pos[i]; });
  return out;
}

/**
 * Reconstruye un frame [132×4] en el espacio de imagen de la plantilla original: manos y brazos desde el avatar
 * (cinemática directa), devueltos a la escala de la plantilla por el ancho de hombros; cabeza, caderas y cara, los
 * originales (D-I3-03). Para la prueba de ida y vuelta.
 */
export interface ReconstructOpts { /** diagnóstico: mano a la escala de la plantilla (por defecto, la del avatar) */ handScale?: "avatar" | "template"; /** diagnóstico: muñeca en la posición original */ wrist?: "avatar" | "template";
  /** diagnóstico: cabeza y cara en su posición original (por defecto se trasladan a la cabeza del avatar) */ face?: "avatar" | "template" }
export function reconstructFrame(pose: RigPose, orig: Float32Array, aspect = TEMPLATE_ASPECT, ro: ReconstructOpts = {}): Float32Array {
  const o = new Float32Array(orig);
  if (!ok(orig, POSE + 11) || !ok(orig, POSE + 12)) return o;
  const ls = lmToAvatar(orig, POSE + 11, aspect), rs = lmToAvatar(orig, POSE + 12, aspect);
  const v = sub(ls, rs), s = SHOULDER_WIDTH / (Math.hypot(v[0], v[1]) || 1), Ct = scale(add(ls, rs), 0.5);
  const { pos } = fk(pose);
  const Ca = scale(add(pos[BI.leftUpperArm], pos[BI.rightUpperArm]), 0.5);
  const back = (p: V3): V3 => { const r = add(Ct, scale(sub(p, Ca), 1 / s)); return [r[0] / aspect + 0.5, -r[1] + 0.5, -r[2] / aspect]; };
  const put = (k: number, p: V3) => { const b = back(p); o.set([b[0], b[1], b[2], 1], k * 4); };
  // cabeza y cara: se trasladan a la posición de la cabeza del avatar (la mano puede estar anclada a la cara del avatar,
  // D-I3-09); la forma de la cara es la original (D-I3-03)
  if (ro.face !== "template" && ok(orig, POSE + 0)) {
    const noseA = back(add(pos[BI.head], qrot(fk(pose).wq[BI.head], HEAD_NOSE)));
    const dx = noseA[0] - orig[(POSE + 0) * 4], dy = noseA[1] - orig[(POSE + 0) * 4 + 1];
    for (const k of [...Array.from({ length: 11 }, (_, j) => POSE + j), ...Array.from({ length: 65 }, (_, j) => FACE + j)])
      if (ok(orig, k)) { o[k * 4] = orig[k * 4] + dx; o[k * 4 + 1] = orig[k * 4 + 1] + dy; }
  }
  for (const side of ["left", "right"] as const) {
    const sideIdx = side === "left" ? 0 : 1;
    put(POSE + 11 + sideIdx, pos[BI[`${side}UpperArm`]]);
    put(POSE + 13 + sideIdx, pos[BI[`${side}LowerArm`]]);
    put(POSE + 15 + sideIdx, pos[BI[`${side}Hand`]]);
    const hp = avatarHandPoints(pose, side);
    put(POSE + 17 + sideIdx, hp[17]); put(POSE + 19 + sideIdx, hp[5]); put(POSE + 21 + sideIdx, hp[2]);
    const h0 = HAND0[side];
    if (ok(orig, h0)) {
      const w = back(hp[0]);
      let k = 1;
      if (ro.handScale === "template" && ok(orig, h0 + 9)) {
        const a9 = lmToAvatar(orig, h0 + 9, aspect), a0 = lmToAvatar(orig, h0, aspect), b9 = back(hp[9]);
        k = Math.hypot(a9[0] - a0[0], a9[1] - a0[1]) / (Math.hypot((b9[0] - w[0]) * aspect, b9[1] - w[1]) || 1);
      }
      const w0: V3 = ro.wrist === "template" ? [orig[h0 * 4], orig[h0 * 4 + 1], 0] : [w[0], w[1], 0];
      for (let j = 0; j < 21; j++) {
        const b = back(hp[j]);
        o.set([w0[0] + (b[0] - w[0]) * k, w0[1] + (b[1] - w[1]) * k, (b[2] - w[2]) * k, 1], (h0 + j) * 4);   // z relativa a la muñeca
      }
    }
  }
  return o;
}
