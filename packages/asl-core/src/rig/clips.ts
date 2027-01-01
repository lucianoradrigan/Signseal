/**
 * Clips limpios (I4, F2/F3): poses del contrato construidas desde la biblioteca de configuraciones de mano
 * (tools/avatars/handshapes.json) en lugar de landmarks. Formato de distribución (apps/web/public/avatars/clips.json):
 * `{ version, fps, nb, clips: { <nombre>: { n, q: number[] (n × NB × 4, 4 decimales), face?: Record<key, number[]>,
 * touch?: { left?: string; right?: string } } } }`. `touch` (I8) guarda el contacto pulgar–dedo con una letra por cuadro:
 * `i` índice, `m` medio, `-` sin contacto; solo aparece si hay alguno, así que los clips anteriores se leen igual.
 * Nombres: `idle`, `letter_<X>`, `sign_<id>`.
 */
import { BONE_INDEX as BI, BONES, HEAD_NOSE, NB, SHOULDER_WIDTH, type Side } from "./skeleton";
import { clonePose, type FaceTouch, fk, type HandTouch, restPose, type RigPose, TRUNK_LOW } from "./fk";
import { add, type Q, qmul, qrot, slerp, sub, type V3 } from "./math";
import { K as K_ } from "../layout";
import { FR as FR_ } from "../sequence";
import { applyHandshape, type Handshape, type HandOrient, orientOf, setHandOrient } from "./handshape";
import { avatarHandPoints, elbowTurn, mirrorPose, slerpPose, solveArm, solveLetter, solveSequence, TEMPLATE_ASPECT } from "./solve";

export interface HandLib {
  letters: Record<string, { shape: Handshape; orient: HandOrient }>;
  shapes: Record<string, { shape: Handshape; desc?: string }>;
}
export interface ClipData { n: number; q: number[]; face?: Record<string, number[]>; touch?: { left?: string; right?: string } }
export interface ClipFile { version: number; fps: number; nb: number; clips: Record<string, ClipData> }

/** mano relajada (dedos algo flexionados, pulgar al lado) */
export const RELAXED: Handshape = {
  fingers: { Index: [12, 0, 18, 8], Middle: [16, 0, 22, 10], Ring: [20, 0, 26, 12], Little: [24, 0, 28, 14] },
  thumb: [8, 10, 10, 10, 8],
};
const sx = (side: Side) => (side === "left" ? 1 : -1);

/** reposo: brazos abajo, codos apenas doblados, manos relajadas a los lados de la cadera */
export function idlePose(): RigPose {
  const p = restPose();
  for (const side of ["left", "right"] as Side[]) {
    const S = fk(p).pos[BI[`${side}UpperArm`]];
    solveArm(p, side, add(S, [0.09 * sx(side), -0.52, 0.06]), [0.3 * sx(side), 0, -1]);
    setHandOrient(p, side, { fingers: [0.08 * sx(side), -1, 0.1], palm: [-sx(side), 0, 0.15] });
    applyHandshape(p, side, RELAXED);
  }
  return p;
}

/** pose de deletreo: brazo canónico (mano a la altura del hombro dominante, palma a la cámara) + biblioteca */
export function letterPose(lib: HandLib, L: string, side: Side = "right", offset: V3 = [0, 0, 0], orient?: HandOrient, shape?: Handshape): RigPose {
  const base = solveLetter(null, 1, side);
  const other: Side = side === "right" ? "left" : "right";
  const idle = idlePose();
  for (const n of Object.keys(BI)) if (n.startsWith(other)) base.rot[BI[n]] = idle.rot[BI[n]];
  if (offset[0] || offset[1] || offset[2]) {
    const S = fk(base).pos[BI[`${side}UpperArm`]];
    solveArm(base, side, add(add(S, [0.07 * -sx(side), -0.2, 0.3]), offset), [0.6 * sx(side), -0.7, -0.4]);
  }
  const src = lib.letters[L] ?? { shape: lib.shapes[L === "J" ? "I" : "1"]?.shape, orient: lib.letters[L === "J" ? "I" : "D"].orient };
  setHandOrient(base, side, orient ?? src.orient);
  applyHandshape(base, side, shape ?? src.shape);
  return base;
}

const ease = (t: number) => t * t * (3 - 2 * t);

/** clip de una letra (30 fps). Estáticas: sostener 0,5 s. J y Z: trayectoria (≈ 1 s) */
export function letterClip(lib: HandLib, L: string, side: Side = "right"): RigPose[] {
  if (L === "J") {
    // la PUNTA del meñique dibuja la J (como la escribe quien seña: baja recto y engancha hacia su izquierda, y sube un
    // poco) mientras el antebrazo gira y la palma pasa de mirar al frente a mirar hacia el cuerpo. La muñeca se
    // despeja de la punta: así el trazo es exacto aunque la mano gire.
    const sh = lib.letters.I.shape, o0 = lib.letters.I.orient, m = -sx(side), out: RigPose[] = [];
    const K: { t: number; fingers: V3; palm: V3 }[] = [
      { t: 0, fingers: o0.fingers, palm: o0.palm },
      { t: 0.5, fingers: [0.1 * m, 0.72, 0.68], palm: [0.35 * m, -0.6, 0.72] },
      { t: 0.8, fingers: [0.18 * m, 0.72, 0.66], palm: [0.97 * m, -0.05, -0.2] },
      { t: 1, fingers: [0.15 * m, 0.93, 0.33], palm: [0.8 * m, 0.08, -0.6] },
    ];
    const mix = (a: V3, b: V3, w: number): V3 => [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w, a[2] + (b[2] - a[2]) * w];
    const DOWN = 0.075, R = 0.028, ARC = (Math.PI * 200) / 180, total = DOWN + R * ARC, N = 26, HOLD = 4;
    const tip0 = avatarHandPoints(letterPose(lib, "J", side, [0, 0, 0], o0, sh), side)[20];
    let off: V3 = [0, 0, 0];
    for (let i = 0; i <= N; i++) {
      const t = ease(i / N), d = t * total, a = Math.max(0, d - DOWN) / R;
      const goal: V3 = add(tip0, [m * R * (1 - Math.cos(a)), -Math.min(d, DOWN) - R * Math.sin(a), 0]);
      const k = Math.max(0, K.findIndex((x) => x.t >= t) - 1), w = ease((t - K[k].t) / (K[k + 1].t - K[k].t));
      const o: HandOrient = { fingers: mix(K[k].fingers, K[k + 1].fingers, w), palm: mix(K[k].palm, K[k + 1].palm, w) };
      let p = letterPose(lib, "J", side, off, o, sh);
      for (let it = 0; it < 6; it++) {
        const q = avatarHandPoints(p, side)[20];
        off = add(off, [goal[0] - q[0], goal[1] - q[1], goal[2] - q[2]]);
        p = letterPose(lib, "J", side, off, o, sh);
      }
      out.push(p);
    }
    for (let i = 0; i < HOLD; i++) out.push(out[out.length - 1]);
    return out;
  }
  if (L === "Z") {
    // índice traza la Z vista por el espectador: arriba izq→der, diagonal abajo-izq, abajo izq→der
    const pts: V3[] = [[-0.045, 0.035, 0], [0.045, 0.035, 0], [-0.045, -0.035, 0.01], [0.045, -0.035, 0.01]];
    const o = { fingers: [0.0, 0.55, 0.85] as V3, palm: [0, -0.85, 0.5] as V3 };
    const sh = lib.shapes["1"].shape, out: RigPose[] = [];
    const per = 8;
    for (let k = 0; k < pts.length - 1; k++) for (let i = 0; i < per; i++) {
      const t = ease(i / per), a = pts[k], b = pts[k + 1];
      out.push(letterPose(lib, "Z", side, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], o, sh));
    }
    for (let i = 0; i < 4; i++) out.push(letterPose(lib, "Z", side, pts[3], o, sh));
    return out;
  }
  const p = letterPose(lib, L, side);
  return Array.from({ length: 15 }, () => p);
}

/** remuestrea una secuencia de poses a `n` frames (slerp) */
export function resamplePoses(ps: RigPose[], n: number): RigPose[] {
  if (!ps.length) return [];
  if (ps.length === n) return ps;
  return Array.from({ length: n }, (_, i) => {
    const x = n === 1 ? 0 : (i * (ps.length - 1)) / (n - 1), a = Math.floor(x), b = Math.min(ps.length - 1, a + 1);
    return x - a < 1e-6 ? ps[a] : slerpPose(ps[a], ps[b], x - a);
  });
}

const TOUCH_CODE = { index: "i", middle: "m" } as const;
const TOUCH_FINGER: Record<string, "index" | "middle" | undefined> = { i: "index", m: "middle" };

export function encodeClip(ps: RigPose[], withFace = false): ClipData {
  const q: number[] = [];
  for (const p of ps) for (let b = 0; b < NB; b++) for (let k = 0; k < 4; k++) q.push(Math.round(p.rot[b][k] * 1e4) / 1e4);
  const out: ClipData = { n: ps.length, q };
  if (withFace) {
    const keys = new Set(ps.flatMap((p) => Object.keys(p.face)));
    out.face = Object.fromEntries([...keys].map((k) => [k, ps.map((p) => Math.round((p.face[k] ?? 0) * 100) / 100)]));
  }
  for (const side of ["left", "right"] as const) {
    if (ps.some((p) => p.touch?.[side])) (out.touch ??= {})[side] = ps.map((p) => { const f = p.touch?.[side]; return f ? TOUCH_CODE[f] : "-"; }).join("");
  }
  return out;
}

export function decodeClip(c: ClipData, root?: V3): RigPose[] {
  const base = restPose(), out: RigPose[] = [];
  for (let f = 0; f < c.n; f++) {
    const p = clonePose(base);
    if (root) p.root = [...root] as V3;
    for (let b = 0; b < NB; b++) { const o = (f * NB + b) * 4; p.rot[b] = [c.q[o], c.q[o + 1], c.q[o + 2], c.q[o + 3]] as Q; }
    if (c.face) for (const k in c.face) p.face[k] = c.face[k][f] ?? 0;
    for (const side of ["left", "right"] as const) { const t = TOUCH_FINGER[c.touch?.[side]?.[f] ?? "-"]; if (t) (p.touch ??= {})[side] = t; }
    out.push(p);
  }
  return out;
}

// ------------------------------------------------------------------------------------------------ palabras (F3)

export interface WordSpec { dom: string[]; nondom: "rest" | string }
export interface WordReport { dominant: Side; mirrored: boolean; contacts: number; segments: { shape: string; from: number; to: number }[]; penetrations: number; frames: number }

const FINGER_RE = /(Thumb|Index|Middle|Ring|Little)/;
const isFingerOf = (n: string, side: Side) => n.startsWith(side) && FINGER_RE.test(n);
const ARM = ["Shoulder", "UpperArm", "LowerArm", "Hand"];
const armBones = (side: Side) => ARM.map((a) => BI[`${side}${a}`]);

/** suavizado sin desfase: exponencial hacia adelante y luego hacia atrás (por hueso, slerp) */
export function zeroPhase(ps: RigPose[], a: number, bones: number[]) {
  const sl = (x: Q, y: Q, t: number) => slerpPose({ rot: [x], root: [0, 0, 0], face: {} }, { rot: [y], root: [0, 0, 0], face: {} }, t).rot[0];
  for (const b of bones) {
    for (let i = 1; i < ps.length; i++) ps[i].rot[b] = sl(ps[i - 1].rot[b], ps[i].rot[b], a);
    for (let i = ps.length - 2; i >= 0; i--) ps[i].rot[b] = sl(ps[i + 1].rot[b], ps[i].rot[b], a);
  }
}
function zeroPhaseFace(ps: RigPose[], a: number) {
  const keys = new Set(ps.flatMap((p) => Object.keys(p.face)));
  for (const k of keys) {
    for (let i = 1; i < ps.length; i++) ps[i].face[k] = (ps[i - 1].face[k] ?? 0) + a * ((ps[i].face[k] ?? 0) - (ps[i - 1].face[k] ?? 0));
    for (let i = ps.length - 2; i >= 0; i--) ps[i].face[k] = (ps[i + 1].face[k] ?? 0) + a * ((ps[i].face[k] ?? 0) - (ps[i + 1].face[k] ?? 0));
  }
}

/** forma de la biblioteca que más se parece a la medida en cada cuadro, sobre la muñeca de `ps` y los dedos de `raw`, con histéresis (ventana 7) */
export function pickShapes(ps: RigPose[], raw: RigPose[], dom: Side, shapes: Handshape[]): number[] {
  const pick: number[] = raw.map((p, t) => {
    if (shapes.length === 1) return 0;
    const meas = clonePose(ps[t]);
    for (const b of BONES) if (isFingerOf(b.name, dom)) meas.rot[BI[b.name]] = p.rot[BI[b.name]];
    const M = avatarHandPoints(meas, dom);
    let best = 0, bd = Infinity;
    const pinch = (H: V3[]) => Math.hypot(H[4][0] - H[8][0], H[4][1] - H[8][1], H[4][2] - H[8][2]) / Math.max(1e-6, Math.hypot(H[9][0] - H[0][0], H[9][1] - H[0][1], H[9][2] - H[0][2]));
    shapes.forEach((s, k) => { const c = clonePose(ps[t]); applyHandshape(c, dom, s); const P = avatarHandPoints(c, dom); let d = 0.15 * Math.abs(pinch(P) - pinch(M)) / 0.1; for (const i of [4, 8, 12, 16, 20]) d += Math.hypot(P[i][0] - M[i][0] - (P[0][0] - M[0][0]), P[i][1] - M[i][1] - (P[0][1] - M[0][1]), P[i][2] - M[i][2] - (P[0][2] - M[0][2])); if (d < bd) { bd = d; best = k; } });
    return best;
  });
  return pick.map((_, t) => { const c = new Array(shapes.length).fill(0); for (let k = Math.max(0, t - 3); k <= Math.min(raw.length - 1, t + 3); k++) c[pick[k]]++; return c.indexOf(Math.max(...c)); });
}
/**
 * Contactos con la cara (D-I4-11): IK del brazo hacia la punta más cercana a la nariz, con peso suave según su distancia. `from`: manos
 * de los datos (0 izquierda, 21 derecha) donde se busca esa punta; `dom`: brazo que se mueve. Devuelve cuántos cuadros cambió.
 */
export function faceContact(ps: RigPose[], frames: Float32Array, asp: number, dom: Side, from: number[] = [0, 21]): number {
  let contacts = 0;
  const F = FR_;
  const swData = (t: number) => Math.hypot(frames[t * F + (42 + 11) * 4] - frames[t * F + (42 + 12) * 4], (frames[t * F + (42 + 11) * 4 + 1] - frames[t * F + (42 + 12) * 4 + 1]) / asp);
  const gx = (t: number, k: number) => frames[t * F + k * 4], gy = (t: number, k: number) => frames[t * F + k * 4 + 1];
  for (let t = 0; t < ps.length; t++) {
    const sw = swData(t); if (!(sw > 0)) continue;
    const nx = gx(t, 42), ny = gy(t, 42);
    let best: { d: number; base: number; k: number } | null = null;
    for (const base of from) for (const k of [4, 8, 12]) {
      const x = gx(t, base + k), y = gy(t, base + k); if (!(x === x) || !(y === y)) continue;
      const d = Math.hypot(x - nx, (y - ny) / asp) / sw;
      if (!best || d < best.d) best = { d, base, k };
    }
    if (!best || best.d > 0.45) continue;
    const w = Math.min(1, (0.45 - best.d) / 0.15);
    const P = ps[t], Fk = fk(P);
    const swA = Math.hypot(...([0, 1, 2].map((j) => Fk.pos[BI.leftUpperArm][j] - Fk.pos[BI.rightUpperArm][j]) as V3));
    const hq = Fk.wq[BI.head];
    const nose = add(Fk.pos[BI.head], qrot(hq, HEAD_NOSE));
    const dx = (gx(t, best.base + best.k) - nx) / sw * swA, dy = -((gy(t, best.base + best.k) - ny) / asp) / sw * swA;
    const tipT: V3 = [nose[0] + dx, nose[1] + dy, nose[2] + 0.02];
    const H = avatarHandPoints(P, dom), wr = Fk.pos[BI[`${dom}Hand`]];
    const tipNow = H[best.k];
    const wristT: V3 = [tipT[0] + (wr[0] - tipNow[0]), tipT[1] + (wr[1] - tipNow[1]), tipT[2] + (wr[2] - tipNow[2])];
    const o = orientOf(P, dom), c = clonePose(P);
    solveArm(c, dom, wristT, [0.5 * sx(dom), -1, 0]);
    setHandOrient(c, dom, o);
    for (const nme of ARM) { const i = BI[`${dom}${nme}`]; P.rot[i] = slerpPose({ rot: [P.rot[i]], root: [0, 0, 0], face: {} }, { rot: [c.rot[i]], root: [0, 0, 0], face: {} }, w).rot[0]; }
    contacts++;
  }
  return contacts;
}

/**
 * Clip limpio de una palabra desde landmarks (asl-signs/PopSign): brazo, muñeca y orientación de la palma vienen de los
 * datos (solver de I3 + filtro sin desfase); los dedos se reemplazan por las configuraciones de la biblioteca
 * (segmentos por frame entre las permitidas, con histéresis); la mano no dominante en reposo si `nondom = "rest"`;
 * cara de los datos ×`faceGain`; entra y sale del reposo.
 */
export function wordClip(frames: Float32Array, lib: HandLib, spec: WordSpec, opts: { aspect?: number; faceGain?: number; restIn?: number; restOut?: number; stages?: string; smooth?: number } = {}): { poses: RigPose[]; aligned: RigPose[]; report: WordReport } {
  const raw = solveSequence(frames, opts.aspect ?? TEMPLATE_ASPECT, 0);
  const n = raw.length, idle = idlePose();
  // dominante = la mano con más recorrido de muñeca
  const energy = (side: Side) => { let e = 0, prev: V3 | null = null; for (const p of raw) { const w = fk(p).pos[BI[`${side}Hand`]]; if (prev) e += Math.hypot(w[0] - prev[0], w[1] - prev[1], w[2] - prev[2]); prev = w; } return e; };
  // dominante = la mano más alta en promedio (la que signa); el recorrido engaña: el brazo sin mano detectada mete ruido
  const height = (side: Side) => raw.reduce((a, p) => a + fk(p).pos[BI[`${side}Hand`]][1], 0) / Math.max(1, raw.length);
  void energy;
  const dom: Side = height("right") >= height("left") ? "right" : "left", non: Side = dom === "right" ? "left" : "right";
  const ps = raw.map((p) => clonePose(p));
  // 1) no dominante en reposo
  const ST = opts.stages ?? "rest,smooth,fingers,contact";
  if (ST.includes("rest") && spec.nondom === "rest") for (const p of ps) for (const b of BONES) if (b.name.startsWith(non) && (ARM.some((a) => b.name === `${non}${a}`) || FINGER_RE.test(b.name))) p.rot[BI[b.name]] = [...idle.rot[BI[b.name]]] as Q;
  // 2) brazo, muñeca, tronco y cabeza: filtro sin desfase
  const body = BONES.map((b, i) => (FINGER_RE.test(b.name) ? -1 : i)).filter((i) => i >= 0);
  if (ST.includes("smooth")) zeroPhase(ps, opts.smooth ?? 0.6, body);   // 0,6: corte suave (0,4 borraba el golpe de THANK YOU)
  // 3) dedos: configuración más cercana por frame (en el marco de la muñeca suavizada) + histéresis (ventana 7)
  const shapes = spec.dom.map((s) => lib.shapes[s]?.shape ?? lib.letters[s]?.shape).filter(Boolean) as Handshape[];
  const sm = pickShapes(ps, raw, dom, shapes);
  const segments: WordReport["segments"] = [];
  sm.forEach((k, t) => { const last = segments[segments.length - 1]; if (last && last.shape === spec.dom[k]) last.to = t; else segments.push({ shape: spec.dom[k], from: t, to: t }); });
  // los dedos ya no son los medidos: el contacto que marcó el solver tampoco vale (YES, en puño, saldría con pinza)
  if (ST.includes("fingers")) ps.forEach((p, t) => { applyHandshape(p, dom, shapes[sm[t]]); delete p.touch; });
  if (spec.nondom !== "rest" && lib.shapes[spec.nondom]) ps.forEach((p) => applyHandshape(p, non, lib.shapes[spec.nondom].shape));
  zeroPhase(ps, 0.5, BONES.map((b, i) => (isFingerOf(b.name, dom) ? i : -1)).filter((i) => i >= 0));   // transiciones suaves entre segmentos
  // 3b) contactos con la cara (D-I4-11): en el origen la punta de un dedo está a < 0,45 anchos de hombro de la nariz,
  // pero el solver deja la mano lejos (profundidad y escala). IK del brazo para llevar esa punta al punto equivalente
  // de la cara del avatar (algo por delante de ella), con peso suave; se conservan orientación de la mano y dedos.
  const contacts = ST.includes("contact") ? faceContact(ps, frames, opts.aspect ?? TEMPLATE_ASPECT, dom) : 0;
  if (ST.includes("contact")) zeroPhase(ps, 0.7, armBones(dom));
  // 4) cara: de los datos, amplificada (cómic) y suavizada; el parpadeo lo pone el reproductor
  const g = opts.faceGain ?? 1.4;
  for (const p of ps) for (const k in p.face) p.face[k] = Math.min(1, p.face[k] * g);
  zeroPhaseFace(ps, 0.5);
  // 5) penetraciones: muñeca/puntas de la dominante dentro del torso (caja) o de la cabeza (esfera)
  let pen = 0;
  for (const p of ps) {
    const F = fk(p), head = F.pos[BI.head], chest = F.pos[BI.chest], H = avatarHandPoints(p, dom);
    const inside = H.some((q) => Math.hypot(q[0] - head[0], q[1] - head[1] - 0.09, q[2] - head[2]) < 0.075 || (Math.abs(q[0] - chest[0]) < 0.13 && q[1] > chest[1] - 0.25 && q[1] < chest[1] + 0.12 && q[2] < chest[2] + 0.06));
    if (inside) pen++;
  }
  // 6) reposo al inicio y al final
  const rin = opts.restIn ?? 8, rout = opts.restOut ?? 10;
  const pre = Array.from({ length: rin }, (_, k) => slerpPose(idle, ps[0], ease((k + 1) / (rin + 1))));
  const post = Array.from({ length: rout }, (_, k) => slerpPose(ps[n - 1], idle, ease((k + 1) / (rout + 1))));
  let out = [...pre, ...ps, ...post];
  // el personaje signa siempre con la mano derecha (D-I4-10): si en el origen domina la izquierda, se espeja el clip.
  // `aligned` (para la ida y vuelta con M2) queda con la lateralidad del origen.
  if (dom === "left") out = out.map((p) => mirrorPose(p));
  return { poses: out, aligned: ps, report: { dominant: dom, mirrored: dom === "left", segments, penetrations: pen, frames: n, contacts } };
}

// ------------------------------------------------------------------------------------------------ señas de video (I8, T10)

/** relieve de la cara (Z respecto a la nariz, metros del contrato), ajustado a los dos GLB activos: sirve para saber dónde toca una mano (D-I8-24) */
export const faceSurface = (x: number, y: number) => -0.03 - 5 * x * x - 3 * (y - 0.02) ** 2 + 0.03 * Math.exp(-(x * x + y * y) / (2 * 0.012 ** 2));
/**
 * De la cara de quien seña (contrato, desde la nariz) a la de los avatares (I8, T11), medida con rayos sobre la piel de los dos GLB: el mentón está
 * a 13 cm en el contrato y a 9,5 y 14,5 cm en ellos; el nacimiento del pelo, a 14,6 cm y a 15,5 y 17 cm. `up` vale para los dos; hacia abajo, cada
 * avatar usa la suya (`faceFit` en el controlador) y aquí basta la media. `surface`: la piel de esas dos caras, en metros del contrato.
 */
export const FACE_MAP = { chin: 0.13, x: 1, up: 1.1, down: 0.9, surface: (x: number, y: number) => (-0.025 - 6 * x * x - 1.5 * (y - 0.02) ** 2 + 0.025 * Math.exp(-(x * x + y * y) / (2 * 0.012 ** 2))) / 0.9 };
const TIPS = [4, 8, 12, 16, 20], SKIN = 0.01, RAMP = 5, GLIDE = 5;
/** yemas de una mano que en el cuadro `t` del video están dentro del óvalo de la cara y casi quietas: contacto posible */
function faceTips(frames: Float32Array, asp: number, from: number, n: number): (t: number) => number[] {
  const xy = (t: number, k: number): [number, number] => [frames[(t * K_ + k) * 4] * asp, frames[(t * K_ + k) * 4 + 1]];
  return (t) => {
    if (t < 0 || t >= n) return [];
    const [t1, b1, l1, r1] = [61, 62, 63, 64].map((j) => xy(t, 67 + j)), cx = (l1[0] + r1[0]) / 2, cy = (t1[1] + b1[1]) / 2, rx = Math.abs(l1[0] - r1[0]) / 2, ry = Math.abs(t1[1] - b1[1]) / 2;
    const a = xy(t, 53), b = xy(t, 54), sw = Math.hypot(a[0] - b[0], a[1] - b[1]);
    return TIPS.filter((j) => {
      const p = xy(t, from + j), v = [t - 1, t + 1].filter((u) => u >= 0 && u < n).map((u) => { const q = xy(u, from + j); return Math.hypot(p[0] - q[0], p[1] - q[1]) / sw; }).filter((x) => x === x);
      return ((p[0] - cx) / rx) ** 2 + ((p[1] - cy) / ry) ** 2 <= 1 && v.length > 0 && Math.min(...v) < 0.04;
    });
  };
}

/**
 * Contacto con la cara, solo en profundidad (I8, D-I8-24): donde una yema del video está quieta dentro del óvalo de la cara, la mano va
 * en línea recta hasta que su primer punto queda a 1 cm de la piel. No cambia su lugar en el plano, su orientación ni sus dedos.
 * `from`: primer landmark de esa mano. `anchor`: la pose irá con la cara del avatar (`FACE_MAP`). Devuelve cuántos cuadros tienen contacto.
 */
export function faceDepth(ps: RigPose[], frames: Float32Array, asp: number, side: Side, from: number, anchor = false): number {
  const n = ps.length, M = FACE_MAP, mx = (x: number) => (anchor ? x * M.x : x), my = (y: number) => (anchor ? y * (y < 0 ? M.down : M.up) : y), skin = anchor ? M.surface : faceSurface, low = anchor ? -0.12 : -0.09, high = anchor ? 0.16 : 0.13, over = (x: number, y: number) => Math.abs(x) < 0.085 && y > low && y < high, touches = faceTips(frames, asp, from, n);
  /** cuánto falta (> 0) o sobra (< 0) para que la mano toque la cara, y si pasa por delante de ella */
  const gap = (p: RigPose, tips: number[]): number | null => {
    const F = fk(p), hq = F.wq[BI.head], inv: Q = [-hq[0], -hq[1], -hq[2], hq[3]], nose = add(F.pos[BI.head], qrot(hq, HEAD_NOSE));
    let g: number | null = null;
    avatarHandPoints(p, side).forEach((q, j) => {
      const c = qrot(inv, [q[0] - nose[0], q[1] - nose[1], q[2] - nose[2]]), o = [mx(c[0]), my(c[1]), c[2]]; if (!over(o[0], o[1]) && !tips.includes(j)) return;
      const d = o[2] - skin(Math.max(-0.085, Math.min(0.085, o[0])), Math.max(low, Math.min(high, o[1]))) - SKIN; if (g === null || d < g) g = d;
    });
    return g;
  };
  const hit = ps.map((_, t) => touches(t)), at = hit.flatMap((x, t) => (x.length ? [t] : [])); if (!at.length) return 0;
  const goal = ps.map((p, t) => (hit[t].length ? -gap(p, hit[t])! : 0));
  const shift = ps.map((p, t) => {
    if (hit[t].length) return goal[t];
    const near = at.reduce((a, b) => (Math.abs(b - t) < Math.abs(a - t) ? b : a)), d = Math.abs(near - t); if (d > RAMP) return 0;
    const g = gap(p, []), z = goal[near] * ease(1 - d / (RAMP + 1)); return g === null ? z : Math.max(z, -g);        // al entrar y salir no atraviesa la cara
  });
  const soft = shift.map((x, t) => (hit[t].length ? x : (x + (shift[t - 1] ?? x) + (shift[t + 1] ?? x)) / 3));
  ps.forEach((p, t) => {
    if (Math.abs(soft[t]) < 1e-4) return;
    const F = fk(p), S = F.pos[BI[`${side}UpperArm`]], E = F.pos[BI[`${side}LowerArm`]], W = F.pos[BI[`${side}Hand`]], hw = F.wq[BI[`${side}Hand`]], T: V3 = [W[0], W[1], W[2] + Math.max(-0.2, Math.min(0.2, soft[t]))];
    solveArm(p, side, T, elbowTurn(sub(W, S), sub(T, S), sub(E, S)));
    const lq = fk(p).wq[BI[`${side}LowerArm`]]; p.rot[BI[`${side}Hand`]] = qmul([-lq[0], -lq[1], -lq[2], lq[3]], hw);
  });
  return at.length;
}

/**
 * Contacto con la piel de la cara (I8, T12). `faceDepth` cierra la profundidad contra una cara media y el controlador reparte el alcance entre la muñeca y tres yemas: la
 * que toca quedaba a unos centímetros, sobre todo en Woman. Aquí se lee, de los landmarks del video, qué yemas tocan y en qué punto de la cara de quien seña; el
 * controlador las lleva al mismo punto de la piel de cada avatar. Se calcula una vez, sobre el clip SIN ajustar (el ajustado tiene otra mano), y viaja con el clip.
 */
export function faceTrack(frames: Float32Array, asp: number, side: Side, /** cuadros en que la mano entra y sale del contacto */ glide = GLIDE): (FaceTouch | null)[] {
  const n = frames.length / (K_ * 4), from = side === "left" ? 0 : 21, hit = Array.from({ length: n }, (_, t) => t).map(faceTips(frames, asp, from, n)), at = hit.flatMap((x, t) => (x.length ? [t] : [])); if (!at.length) return [];
  const xy = (t: number, k: number): [number, number] => [frames[(t * K_ + k) * 4] * asp, -frames[(t * K_ + k) * 4 + 1]], ok = (v: number[]) => v.every((x) => x === x);
  // cada yema en la cara, por cuadro; sin dato, la del cuadro anterior. Se suaviza sin retraso, como la pose
  const track = TIPS.map((j) => {
    const o: ([number, number] | null)[] = hit.map((_, t) => {
      const p = xy(t, from + j), c = xy(t, 42), [v1, v2, l, r] = [61, 62, 63, 64].map((k) => xy(t, 67 + k)); if (!ok([...p, ...c, ...v1, ...v2, ...l, ...r])) return null;
      const half = Math.abs(l[0] - r[0]) / 2, tall = Math.abs(v1[1] - v2[1]), x = p[0] - c[0], y = p[1] - c[1];
      return [x / Math.max(0.5 * half, x > 0 ? Math.max(l[0], r[0]) - c[0] : c[0] - Math.min(l[0], r[0])), y / Math.max(0.2 * tall, y > 0 ? Math.max(v1[1], v2[1]) - c[1] : c[1] - Math.min(v1[1], v2[1]))];
    });
    let last = o.find((x) => x) ?? [0, 0]; const q = o.map((x) => [...(last = x ?? last)] as [number, number]);
    for (let i = 1; i < n; i++) for (const e of [0, 1]) q[i][e] = q[i - 1][e] + 0.6 * (q[i][e] - q[i - 1][e]);
    for (let i = n - 2; i >= 0; i--) for (const e of [0, 1]) q[i][e] = q[i + 1][e] + 0.6 * (q[i][e] - q[i + 1][e]);
    return q;
  });
  // las yemas que más están en cada contacto (con huecos de hasta RAMP cuadros), las mismas de principio a fin para que el punto no salte cuando una entra o sale del óvalo
  const tips = hit.map(() => [] as number[]);
  for (let i = 0; i < at.length; ) { let k = i; while (k + 1 < at.length && at[k + 1] - at[k] <= RAMP) k++; const c = TIPS.map((j) => at.slice(i, k + 1).filter((t) => hit[t].includes(j)).length), u = TIPS.filter((_, j) => c[j] >= 0.5 * Math.max(...c)); for (let t = at[i]; t <= at[k]; t++) tips[t] = u; i = k + 1; }
  const r3 = (x: number) => Math.round(x * 1000) / 1000;
  return hit.map((_, t) => {
    const near = tips[t].length ? t : at.reduce((a, b) => (Math.abs(b - t) < Math.abs(a - t) ? b : a)), d = Math.abs(near - t); if (d > glide) return null;                             // `GLIDE`: cuadros en que la mano va del camino que traía al contacto, y de vuelta
    const u = tips[near], q = u.map((j) => track[TIPS.indexOf(j)][t]);
    return { tips: u, at: [r3(q.reduce((a, b) => a + b[0], 0) / u.length), r3(q.reduce((a, b) => a + b[1], 0) / u.length)], w: r3(ease(1 - d / (glide + 1))) };
  });
}
/** contacto con la cara de cada mano, por cuadro del clip */
export type SkinTracks = Partial<Record<Side, (FaceTouch | null)[]>>;

/** dos manos que se tocan: dos de sus landmarks a menos de `near` palmas en la imagen durante `min` cuadros o más, como lo cuenta el banco (I8, T12) */
const HANDS = { near: 0.1, min: 2 };
/**
 * Contacto entre las manos (I8, T12). El avatar tiene las manos más chicas que quien seña respecto a sus hombros: si cada muñeca va a su lugar, las yemas de una no
 * alcanzan a la otra. Aquí se lee, de los landmarks del video, qué puntos se tocan y cómo están uno respecto del otro; el controlador junta las dos manos ahí.
 */
export function handTrack(frames: Float32Array, asp: number): (HandTouch | null)[] {
  const n = frames.length / (K_ * 4), xy = (t: number, k: number): [number, number] => [frames[(t * K_ + k) * 4] * asp, -frames[(t * K_ + k) * 4 + 1]], largo: number[] = [];
  for (let t = 0; t < n; t++) for (const h of [0, 21]) { const a = xy(t, h), b = xy(t, h + 9), d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d === d) largo.push(d); }
  if (!largo.length) return []; const palm = largo.sort((a, b) => a - b)[Math.floor(0.95 * (largo.length - 1))];
  const gap = (t: number, i: number, j: number) => { const a = xy(t, i), b = xy(t, 21 + j); return Math.hypot(a[0] - b[0], a[1] - b[1]) / palm; };
  const hit = Array.from({ length: n }, (_, t) => { if (!(gap(t, 0, 0) >= 0)) return false; for (let i = 0; i < 21; i++) for (let j = 0; j < 21; j++) if (gap(t, i, j) < HANDS.near) return true; return false; });
  const at = hit.flatMap((x, t) => (x ? [t] : [])), runs: { a: number; b: number; l: number; r: number; d: [number, number][] }[] = [], r3 = (x: number) => Math.round(x * 1000) / 1000;
  for (let i = 0; i < at.length; ) {
    let k = i; while (k + 1 < at.length && at[k + 1] - at[k] <= RAMP) k++;
    const T = at.slice(i, k + 1); i = k + 1; if (T.length < HANDS.min) continue;
    // los dos puntos que más juntos van, los mismos de principio a fin para que las manos no salten; el que resbala sobre la otra mano se sigue con `d`
    let best = Infinity, l = 0, r = 0; for (let x = 0; x < 21; x++) for (let y = 0; y < 21; y++) { let s = 0; for (const t of T) s += gap(t, x, y); if (s < best) { best = s; l = x; r = y; } }
    let last: [number, number] = [0, 0]; const o = hit.map((_, t) => { const a = xy(t, l), b = xy(t, 21 + r), v: [number, number] = [(a[0] - b[0]) / palm, (a[1] - b[1]) / palm]; return v[0] === v[0] ? v : null; }), q0 = o.slice(T[0]).find((x) => x); if (q0) last = q0;
    const q = o.map((x, t) => [...(t < T[0] ? (x ?? last) : (last = x ?? last))] as [number, number]);
    for (let t = 1; t < n; t++) for (const e of [0, 1]) q[t][e] = q[t - 1][e] + 0.6 * (q[t][e] - q[t - 1][e]);
    for (let t = n - 2; t >= 0; t--) for (const e of [0, 1]) q[t][e] = q[t + 1][e] + 0.6 * (q[t][e] - q[t + 1][e]);
    runs.push({ a: T[0], b: T[T.length - 1], l, r, d: q });
  }
  if (!runs.length) return [];
  return hit.map((_, t) => {
    const far = (x: { a: number; b: number }) => Math.max(0, x.a - t, t - x.b), x = runs.reduce((p, q) => (far(q) < far(p) ? q : p)), d = far(x); if (d > GLIDE) return null;
    return { l: x.l, r: x.r, d: [r3(x.d[t][0]), r3(x.d[t][1])], w: r3(ease(1 - d / (GLIDE + 1))) };
  });
}

/**
 * Pasos de limpieza de las señas que salen de un video (I8, H5). `filter`, `contact` y `shapes` son los de `wordClip`, que no cumplieron
 * (D-I8-24); `soft` y `depth`, su variante. Los decide el banco con D-I8-21; el estudio los cambia para medirlos por separado.
 */
/** entrada y salida de una mano (D-I8-44): salto en un cuadro que se reparte (m), cuadros sin mano en que se reparte (`seen`: si se ve la muñeca) y cuadros con mano que tarda el solver en alcanzarla */
const ENTRY = { jump: 0.12, out: 6, seen: 3, lag: 2 };
/**
 * Donde el video empieza a mostrar una mano, o deja de mostrarla, el brazo pasa de un cuadro a otro de estar colgando a estar en su sitio. Si ese paso es un salto, el
 * brazo y los dedos van de una postura a la otra en los `out` cuadros en que la mano no se ve (la mitad si del brazo se ve la muñeca); si el clip empieza o termina antes, la mano ya está puesta. Lo que el
 * video sí muestra no cambia, salvo los `lag` cuadros que el suavizado del solver tardaba en llegar.
 */
export function smoothEntry(ps: RigPose[], frames: Float32Array): void {
  const T = ps.length, ve = (t: number, k: number) => frames[t * FR_ + k * 4] === frames[t * FR_ + k * 4];
  for (const [side, h0, pw] of [["left", 0, 57], ["right", 21, 58]] as const) {
    const bones = [...armBones(side), ...BONES.flatMap((b, i) => (isFingerOf(b.name, side) ? [i] : []))], hay = ps.map((_, t) => (ve(t, h0) ? 2 : ve(t, pw) ? 1 : 0));
    const at = ps.map((p) => { const { pos } = fk(p); return [pos[BI[`${side}Hand`]], pos[BI[`${side}LowerArm`]]]; }), paso = (t: number) => (t < 1 || t >= T ? 0 : Math.max(...at[t].map((x, i) => Math.hypot(...sub(x, at[t - 1][i])))));
    for (let t = 1; t < T; t++) {
      if (hay[t] === hay[t - 1]) continue;
      const entra = hay[t] > hay[t - 1], out = hay[t] && hay[t - 1] ? ENTRY.seen : ENTRY.out; if (Math.max(paso(t - 1), paso(t), paso(t + 1)) <= ENTRY.jump) continue;
      let a: number, b: number;
      if (entra) { b = Math.min(T - 1, t + ENTRY.lag); a = t - 1; while (a > t - 1 - out && a >= 0 && hay[a] === hay[t - 1]) a--; } else { a = t - 1; b = t; while (b < t + out && b < T && hay[b] === hay[t]) b++; }
      const A = ps[a] && bones.map((i) => ps[a].rot[i]), B = ps[b] && bones.map((i) => ps[b].rot[i]);
      for (let u = a + 1; u < b; u++) { const k = (u - a) / (b - a), e = k * k * (3 - 2 * k); bones.forEach((i, j) => { ps[u].rot[i] = [...(!A ? B![j] : !B ? A[j] : slerp(A[j], B[j], e))] as Q; }); }
    }
  }
}

/** cerca y lejos de la nariz (anchos de hombro), cuánto tarda en soltarla al pasar del mentón, y suavizado sin retraso de la altura y del peso (D-I8-45) */
const HIGH = { near: 0.35, far: 0.5, chin: 0.15, keep: 0.8, fade: 0.4 };
/**
 * Altura de la muñeca sobre el tronco, como en el video (D-I8-45). `solveFrame` y el controlador colocan la mano respecto de la nariz hasta bien entrado el pecho; como el cuello
 * de cada avatar mide otra cosa que el de quien seña, ahí la mano queda más baja y su recorrido vertical se encoge. Con esto queda a la misma altura entre el vientre y el mentón.
 * Junto a la cara y por encima del mentón no cambia nada. Donde el video no trae la muñeca, el peso baja a 0.
 */
export function wristHeights(ps: RigPose[], frames: Float32Array, aspect: number): void {
  const T = ps.length, P = (t: number, k: number): [number, number] | null => { const i = t * FR_ + k * 4; return frames[i] === frames[i] ? [(frames[i] - 0.5) * aspect, 0.5 - frames[i + 1]] : null; };
  const suave = (v: number[], a: number) => { for (let t = 1; t < T; t++) v[t] = v[t - 1] + a * (v[t] - v[t - 1]); for (let t = T - 2; t >= 0; t--) v[t] = v[t + 1] + a * (v[t] - v[t + 1]); };
  const hombros = ps.map((_, t) => { const l = P(t, 53), r = P(t, 54); return l && r ? { y: (l[1] + r[1]) / 2, S: Math.hypot(l[0] - r[0], l[1] - r[1]) || 1 } : null; });
  const mentones = hombros.flatMap((h, t) => { const n = P(t, 128); return h && n ? [(n[1] - h.y) / h.S] : []; }).sort((a, b) => a - b); if (!mentones.length) return;
  const chin = mentones[mentones.length >> 1], alto = (y: number) => (y + TRUNK_LOW) / (chin + TRUNK_LOW); if (chin < 0) return;
  for (const [side, h0, pw] of [["left", 0, 57], ["right", 21, 58]] as const) {
    const u: number[] = Array(T).fill(NaN), w: number[] = Array(T).fill(0);
    for (let t = 0; t < T; t++) {
      const h = hombros[t], m = P(t, h0) ?? P(t, pw), n = P(t, 42); if (!h || !m || !n) continue;
      const y = (m[1] - h.y) / h.S, d = Math.min(...Array.from({ length: 21 }, (_, j) => P(t, h0 + j)).concat([m]).flatMap((q) => (q ? [Math.hypot(q[0] - n[0], q[1] - n[1]) / h.S] : [])));
      const k = Math.min(1, Math.max(0, Math.min((d - HIGH.near) / (HIGH.far - HIGH.near), (chin - y) / HIGH.chin))); u[t] = alto(y); w[t] = k * k * (3 - 2 * k);
    }
    const hay = u.flatMap((x, t) => (x === x ? [t] : [])); if (!hay.length) continue;
    for (let t = 0, i = 0; t < T; t++) { while (i + 1 < hay.length && Math.abs(hay[i + 1] - t) <= Math.abs(hay[i] - t)) i++; if (u[t] !== u[t]) u[t] = u[hay[i]]; }
    suave(u, HIGH.keep); suave(w, HIGH.fade);
    ps.forEach((p, t) => { if (w[t] > 1e-3) (p.high ??= {})[side] = { u: u[t], w: w[t] }; });
  }
}

/** desde qué altura cuenta (anchos de hombro bajo los hombros), parte de la seña que puede pasar junto a la cara, recorrido menor que no se toca y cuánto se suaviza el peso (D-I8-72) */
const TRAVEL = { floor: -1.1, face: 0.1, min: 0.15, fade: 0.6, edge: 7 };
/**
 * Recorrido vertical de las manos sobre el tronco (D-I8-72): cuánto está la mano por encima o por debajo de su altura media en la seña, en anchos de hombro. El controlador de los avatares de
 * realismo devuelve con esto el recorrido que su cuello corto encoge, sin mover la altura media. Con dos manos, la media y el peso son los mismos: si no, dejarían de tocarse. Las señas que
 * llegan a la cara no lo llevan
 */
export function trunkTravel(ps: RigPose[], frames: Float32Array, aspect: number): void {
  const T = ps.length, P = (t: number, k: number): [number, number] | null => { const i = t * FR_ + k * 4; return frames[i] === frames[i] ? [(frames[i] - 0.5) * aspect, 0.5 - frames[i + 1]] : null; };
  // una mano que toca a la otra no se mueve sola, si esa otra no lleva recorrido
  const cerca = () => { let n = 0, c = 0; for (let t = 0; t < T; t++) { const a = P(t, 0) ?? P(t, 57), b = P(t, 21) ?? P(t, 58), l = P(t, 53), r = P(t, 54); if (!a || !b || !l || !r) continue; const S = Math.hypot(l[0] - r[0], l[1] - r[1]) || 1; if (Math.min((a[1] - l[1]) / S, (b[1] - l[1]) / S) < TRAVEL.floor) continue; n++; if (Math.hypot(a[0] - b[0], a[1] - b[1]) / S < 0.6) c++; } return c > 0.2 * n; };
  const anchos = Array.from({ length: T }, (_, t) => { const l = P(t, 53), r = P(t, 54); return l && r ? Math.hypot(l[0] - r[0], l[1] - r[1]) : 0; }).filter((x) => x > 0).sort((a, b) => a - b), ancho = anchos[anchos.length >> 1] || 1;
  const manos = ([["left", 0, 57], ["right", 21, 58]] as const).flatMap(([side, h0, pw]) => {
    const x: number[] = Array(T).fill(NaN), y: number[] = Array(T).fill(NaN), fx: number[] = Array(T).fill(NaN), fy: number[] = Array(T).fill(NaN), cara: number[] = [];
    for (let t = 0; t < T; t++) {
      const l = P(t, 53), r = P(t, 54), n = P(t, 128), o = P(t, 42), m = P(t, h0) ?? P(t, pw); if (!l || !r || !m) continue;
      const S = Math.hypot(l[0] - r[0], l[1] - r[1]) || 1, h = (m[1] - (l[1] + r[1]) / 2) / S; if (h < TRAVEL.floor) continue; y[t] = h; x[t] = (m[0] - (l[0] + r[0]) / 2) / S; fx[t] = m[0] / ancho; fy[t] = m[1] / ancho;
      const d = o ? Math.min(...[m, ...Array.from({ length: 21 }, (_, j) => P(t, h0 + j))].flatMap((q) => (q ? [Math.hypot(q[0] - o[0], q[1] - o[1]) / S] : []))) : 9;
      cara.push(d < HIGH.near || (n && m[1] > n[1]) ? 1 : 0);
    }
    return cara.length > 5 && cara.reduce((a, b) => a + b, 0) <= TRAVEL.face * cara.length ? [{ side, x, y, fx, fy }] : [];
  });
  if (!manos.length || (manos.length === 1 && cerca())) return;
  const todas = manos.flatMap((m) => m.y.filter((v) => v === v)), media = todas.reduce((a, b) => a + b, 0) / todas.length, W = Array.from({ length: T }, (_, t) => (manos.some((m) => m.y[t] === m.y[t]) ? 1 : 0));
  // si van juntas, las dos llevan la altura del medio: así lo que hay entre ellas no cambia y se siguen tocando
  const juntas = manos.length === 2 && manos[0].y.filter((v, t) => v === v && Math.abs(v - manos[1].y[t]) < 0.6).length > 0.3 * W.reduce((a: number, b) => a + b, 0);
  const suave = (v: number[], a: number) => { for (let t = 1; t < T; t++) v[t] = v[t - 1] + a * (v[t] - v[t - 1]); for (let t = T - 2; t >= 0; t--) v[t] = v[t + 1] + a * (v[t] - v[t + 1]); };
  // recorrido del video, para que cada avatar añada solo lo que le falta (`fitTravel`). Si van juntas llevan el de las dos, porque comparten la corrección
  const R3 = (x: number) => Math.round(x * 1000) / 1000, rango = (v: number[]) => { const o = v.filter((x) => x === x).sort((a, b) => a - b); return o.length ? o[Math.floor(0.95 * (o.length - 1))] - o[Math.floor(0.05 * (o.length - 1))] : 0; };
  // sin los cuadros de los bordes, que el reproductor mezcla con el reposo, ni los que no tienen mano detectada
  const vale = manos.map((m) => m.y.map((v, t) => v === v && t >= TRAVEL.edge && t < T - TRAVEL.edge && !!P(t, m.side === "left" ? 0 : 21))), solo = (v: number[], i: number) => v.filter((_, t) => vale[i][t]);
  // con la misma suavidad que lo que se añade: un salto del detector no cuenta como recorrido
  const medir = (i: number, vs: number[][]) => vs.map((v) => { const o = v.map((q, t) => (vale[i][t] ? q : NaN)); for (let t = 1; t < T; t++) if (o[t] !== o[t]) o[t] = o[t - 1]; for (let t = T - 2; t >= 0; t--) if (o[t] !== o[t]) o[t] = o[t + 1]; suave(o, HIGH.keep); return R3(rango(solo(o, i))); });
  // dos medidas del video: respecto de los hombros de cada cuadro y respecto de su sitio habitual. Si no coinciden, el tronco se mueve o el detector duda: vale la menor
  const video = manos.map((m, i): [number, number] => { const a = medir(i, [m.x, m.y]), b = medir(i, [m.fx, m.fy]); return [Math.min(a[0], b[0]), Math.min(a[1], b[1])]; });
  for (const m of manos) {
    const v = m.y.filter((x) => x === x).sort((a, b) => a - b), c = juntas ? media : v.reduce((a, b) => a + b, 0) / v.length, q = (k: number) => v[Math.min(v.length - 1, Math.floor(k * v.length))]; if (q(0.95) - q(0.05) < TRAVEL.min) continue;
    const lleva: number[] = juntas ? video.flat() : video[manos.indexOf(m)], otra = manos.find((o) => o !== m), e = m.y.map((x, t) => { const o = juntas ? otra!.y[t] : NaN, y = o === o ? (x === x ? (x + o) / 2 : o) : x; return y === y ? y - c : 0; }), w: number[] = juntas ? [...W] : m.y.map((x) => (x === x ? 1 : 0)); suave(e, HIGH.keep); suave(w, TRAVEL.fade);
    ps.forEach((p, t) => { if (w[t] > 1e-3) (p.tall ??= {})[m.side] = { u: e[t], w: w[t], v: lleva, on: vale[manos.indexOf(m)][t] }; });
  }
}

export interface VideoSteps { filter: boolean; contact: boolean; shapes: boolean; soft: boolean; depth: boolean; face: boolean; skin: boolean; shoulder: boolean; hands: boolean; entry: boolean; high: boolean }
export const VIDEO_STEPS: VideoSteps = { filter: false, contact: false, shapes: false, soft: false, depth: false, face: false, skin: false, shoulder: false, hands: false, entry: false, high: false };

/**
 * poses de una seña desde sus landmarks; `shapes`: formas asignadas y revisadas de la palabra, si las tiene. `touch`: contacto pulgar–dedo por
 * cuadro, con las letras de `ClipData`, si el clip lo trae (T11): sin él, el solver lo supone cuando están a menos de 0,4 palmas en una profundidad poco fiable.
 * `skin`: contacto con la cara por cuadro (`faceTrack`), que solo se usa con el paso del mismo nombre; `hands`, igual, el de una mano con la otra (`handTrack`)
 */
/**
 * Lo que el video muestra de cada brazo, para que el plan de los `_r3` ponga el codo donde se ve (rutina R3). Los landmarks del cuerpo casi no traen profundidad, pero en la imagen el codo sí está
 * donde está: cada tramo va en largos suyos (el percentil 95 de lo que mide en el clip, y nunca menos de lo normal en una persona). Un codo fuera del cuadro no cuenta
 */
function armsSeen(ps: RigPose[], frames: Float32Array, aspect: number): void {
  const at = (t: number, k: number): [number, number, number] | null => { const i = t * FR_ + k * 4; return frames[i] === frames[i] ? [(frames[i] - 0.5) * aspect, 0.5 - frames[i + 1], frames[i + 1]] : null; };
  const p95 = (x: number[]) => x.sort((a, b) => a - b)[Math.floor(0.95 * (x.length - 1))] ?? 0, wide = p95(ps.flatMap((_, t) => { const l = at(t, 53), r = at(t, 54); return !l || !r ? [] : [Math.hypot(l[0] - r[0], l[1] - r[1])]; })); if (!wide) return;
  for (const [side, sh, el, wr] of [["left", 53, 55, 57], ["right", 54, 56, 58]] as const) {
    const U: ([number, number, number, number, number] | null)[] = ps.map((_, t) => { const S = at(t, sh), E = at(t, el), W = at(t, wr); return !S || !E || !W ? null : [E[0] - S[0], E[1] - S[1], W[0] - E[0], W[1] - E[1], Math.max(0, Math.min(1, (1.03 - E[2]) / 0.06))]; });
    const a = Math.max(0.78 * wide, p95(U.flatMap((u) => (u ? [Math.hypot(u[0], u[1])] : [])))), b = Math.max(0.66 * wide, p95(U.flatMap((u) => (u ? [Math.hypot(u[2], u[3])] : []))));
    U.forEach((u, t) => { if (u && u[4] > 0) (ps[t].seen ??= {})[side] = [u[0] / a, u[1] / a, u[2] / b, u[3] / b, u[4]]; });
  }
}
export function videoPoses(frames: Float32Array, aspect = TEMPLATE_ASPECT, steps: VideoSteps = VIDEO_STEPS, shapes: Handshape[] = [], touch?: ClipData["touch"], skin?: SkinTracks, hands?: (HandTouch | null)[]): RigPose[] {
  const ps = solveSequence(frames, aspect, steps.filter || steps.soft ? 0 : undefined, !!touch), raw = steps.shapes && shapes.length ? ps.map(clonePose) : ps;
  if (touch) ps.forEach((p, t) => { for (const side of ["left", "right"] as const) { const f = TOUCH_FINGER[touch[side]?.[t] ?? "-"]; if (f) (p.touch ??= {})[side] = f; } });
  const finger = (b: { name: string }) => FINGER_RE.test(b.name), bones = (f: (b: { name: string }) => boolean) => BONES.flatMap((b, i) => (f(b) ? [i] : []));
  if (steps.filter) { zeroPhase(ps, 0.6, bones((b) => !finger(b))); zeroPhase(ps, 0.5, bones(finger)); }
  if (steps.soft) zeroPhase(ps, 0.8, bones(() => true));
  if (steps.shapes && shapes.length) {
    const y = (side: Side) => ps.reduce((a, p) => a + fk(p).pos[BI[`${side}Hand`]][1], 0), dom: Side = y("right") >= y("left") ? "right" : "left", sm = pickShapes(ps, raw, dom, shapes);
    ps.forEach((p, t) => { applyHandshape(p, dom, shapes[sm[t]]); if (p.touch) delete p.touch[dom]; });
    zeroPhase(ps, 0.5, bones((b) => isFingerOf(b.name, dom)));
  }
  if (steps.contact) for (const [side, from] of [["left", 0], ["right", 21]] as const) if (faceContact(ps, frames, aspect, side, [from])) zeroPhase(ps, 0.7, armBones(side));
  if (steps.depth) for (const [side, from] of [["left", 0], ["right", 21]] as const) faceDepth(ps, frames, aspect, side, from, steps.face);
  if (steps.entry) smoothEntry(ps, frames);
  if (steps.high) wristHeights(ps, frames, aspect);
  trunkTravel(ps, frames, aspect);
  armsSeen(ps, frames, aspect);
  if (steps.face) for (const p of ps) p.anchor = 1;
  if (steps.skin && skin) ps.forEach((p, t) => { for (const side of ["left", "right"] as const) { const c = skin[side]?.[t]; if (c) (p.skin ??= {})[side] = c; } });
  if (steps.shoulder) for (const p of ps) if (p.skin) p.shoulder = 1;
  if (steps.hands && hands) ps.forEach((p, t) => { const c = hands[t]; if (c) p.hands = c; });
  return ps;
}
