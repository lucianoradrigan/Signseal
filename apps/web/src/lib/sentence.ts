/**
 * Draft (piloto de Sentences): une señas del diccionario en una oración, para `SignPlayer sequence`. Quita la subida y la bajada de manos de cada seña, ajusta
 * las transiciones a lo que se mueve la mano, y escribe la cara y la cabeza de cada cuadro dentro de su pose. Todo depende del cuadro: pausa, velocidad y paso a
 * paso lo obedecen, y volver a un cuadro da siempre lo mismo. No usa `faceBaseline`: los marcadores salen de `aslSpec.json`.
 */
import { BONE_INDEX, BONES, clonePose, decodeClip, elbowTurn, faceBaseline, faceWeights, FR, fk, type Frames, nFrames, PLAYER_FPS, rigMath, type RigPose, slerpPose, solveArm } from "@signseal/asl-core";
import { parseHeadMotion, PRESETS } from "@/avatar/spec";
import type { Mark } from "@/lib/englishToAsl";
import { buildPoses, type ClipLib, effectiveClips, type PlayerClip, type Sequence } from "@/lib/playerPoses";

/** una seña (un clip) o un nombre (una letra por clip) */
export interface Unit { clips: PlayerClip[]; /** tramo del clip que es la seña, en cuadros a 30 por segundo; sin él se busca solo */ cut?: [number, number] }
/** cuadros: subida y bajada del brazo, sostén de la última seña de una pregunta, pausa tras el tema, y entrada y salida de la cara */
export const RHYTHM = { rest: 14, hold: 16, topic: 5, face: 6, trans: [6, 14], reach: 0.03, spell: 4 } as const;

/**
 * Tramo de cada seña dentro de su clip, elegido mirando el avatar cuadro a cuadro: los clips repiten la seña dos o tres veces y en una oración se hace una.
 * La clave es el archivo: si la palabra cambia de clip, el tramo deja de valer y se busca solo.
 */
export const CUTS: Record<string, [number, number]> = {
  "past.f16": [12, 34], "dic_I10d1IjxGAI_02470_1b8c9cd3.f16": [28, 50], "_c--P6VRTUo_01930_aj.f16": [14, 26], "go_aj.f16": [7, 20], "-Gk6b7U96sY_01110.f16": [12, 36], "eTCYpOGGQOw_05830_aj.f16": [36, 63],
  "QoySQAHuXw4_02660_aj4.f16": [7, 46], "learn_aj4.f16": [12, 39], "dic_nueva_TLGGDWCSe2Q_01910_22_aj1_dfa002aa.f16": [18, 44], "0FcwzMq4iWg_01690_aj.f16": [54, 76], "name_aj.f16": [7, 22], "aJNVHWJ9xaE_03600_aj.f16": [44, 74],
  "nIKi8ZfwOgI_03210_aj9.f16": [62, 90], "you.f16": [12, 30], "my.f16": [21, 38], "we.f16": [12, 58], "he_she_it.f16": [12, 20], "your.f16": [10, 32], "not.f16": [21, 44], "can.f16": [11, 27],
  // doctor, big, texas, morning, teacher y coffee: dos repeticiones, un salto dentro del clip o un final a medio camino (D-I8-90)
  "dic_2r35__fFKQA_01650_29b8de60.f16": [50, 59], "ia_big.f16": [10, 33], "uVV3Hupfz3U_03500_aj11.f16": [6, 30], "dic_nueva_02KLnAH2bVs_05630_2_aj1_77e549b9.f16": [38, 62], "2r35__fFKQA_05850_aj13.f16": [1, 36], "lC_DCrDJSeQ_06310_aj3.f16": [4, 52],
};
export const cutOf = (c: PlayerClip): [number, number] | undefined => CUTS[c.file?.split("/").at(-1) ?? ""];

const { DEG } = rigMath, SIDES = ["left", "right"] as const, clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x)), smooth = (x: number) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };
const wristY = (p: RigPose) => { const f = fk(p).pos; return Math.max(f[BONE_INDEX.leftHand][1], f[BONE_INDEX.rightHand][1]); };
/** desde que la mano ya casi llegó arriba hasta que empieza a bajar */
export function strokeOf(ps: RigPose[], rest: number): [number, number] {
  const y = ps.map(wristY), top = Math.max(...y); if (top - rest < 0.05) return [0, ps.length];
  const up = y.filter((v) => v > rest + (top - rest) / 2).sort((a, b) => a - b), line = rest + 0.8 * (up[Math.floor(up.length / 2)] - rest), a = y.findIndex((v) => v >= line), b = y.length - [...y].reverse().findIndex((v) => v >= line);
  return b - a >= 4 ? [a, b] : [0, ps.length];
}
/** cuánto viaja la mano que más se mueve entre dos poses (m) */
const travel = (a: RigPose, b: RigPose) => { const p = fk(a).pos, q = fk(b).pos; return Math.max(...SIDES.map((s) => { const i = BONE_INDEX[`${s}Hand`]; return rigMath.len(rigMath.sub(p[i], q[i])); })); };
const transFor = (a: RigPose, b: RigPose) => clamp(Math.round(travel(a, b) / RHYTHM.reach), RHYTHM.trans[0], RHYTHM.trans[1]);

/** de los nombres de ARKit a los de las poses: "browOuterUpLeft" → "browOuterUp_L" */
const poseKey = (k: string) => k.replace(/Left$/, "_L").replace(/Right$/, "_R");
/** las cejas y los ojos los pone solo la oración: lo que trae cada clip está medido contra su propia mediana y no significa nada aquí */
const GRAMMAR = ["browInnerUp", "browOuterUp_L", "browOuterUp_R", "browDown_L", "browDown_R", "eyeWide_L", "eyeWide_R", "eyeSquint_L", "eyeSquint_R"];

/** fuerza (0 a 1) de un marcador en el cuadro `t` de su tramo [a, b): sube antes de su primera seña y baja al terminar */
export const markWeight = (t: number, a: number, b: number, ease = RHYTHM.face) => Math.min(smooth((t - (a - ease)) / ease), smooth((b - 1 + ease - t) / ease));

/** gira la cabeza en el cuello y lleva con ella la mano que está en la cara, para que la seña no se despegue */
export function turnHead(p: RigPose, d: { pitch: number; yaw: number; roll: number }): RigPose {
  if (Math.abs(d.pitch) + Math.abs(d.yaw) + Math.abs(d.roll) < 1e-3) return p;
  const { qmul, qaxis } = rigMath;
  return turnNeck(p, qmul(qaxis([0, 1, 0], d.yaw * DEG), qmul(qaxis([1, 0, 0], d.pitch * DEG), qaxis([0, 0, 1], d.roll * DEG))));
}
/** cuánto del giro de cabeza de cada clip se quita: grabados por separado, en una oración parecen mirar a otro lado en cada seña */
const CALM_HEAD = 0.65;
/** acerca la cabeza a la del reposo; la mano que está en la cara va con ella */
export function calmHead(p: RigPose, idle: RigPose, k = CALM_HEAD): RigPose {
  const nk = BONE_INDEX.neck, back = rigMath.qmul(fk(idle).wq[nk], rigMath.qinv(fk(p).wq[nk]));
  return turnNeck(p, rigMath.slerp([0, 0, 0, 1], back, k));
}
/** hasta dónde sube la muñeca de un brazo que no seña, sobre su reposo (m). En 80 señas, el que no participa llega a 0,13 y el que sí pasa de 0,22 (D-I8-90) */
const IDLE_ARM = 0.15;
/** el brazo que no seña se queda en el reposo todo el tramo: cada clip lo trae a su altura, y al cambiar de seña se asomaba o caía de golpe */
export function restArm(ps: RigPose[], idle: RigPose): RigPose[] {
  const up = (p: RigPose, s: (typeof SIDES)[number]) => { const f = fk(p).pos; return f[BONE_INDEX[`${s}Hand`]][1] - f[BONE_INDEX.hips][1]; }, low = (s: (typeof SIDES)[number]) => Math.max(...ps.map((p) => up(p, s))) - up(idle, s) < IDLE_ARM, still = SIDES.filter(low);
  if (still.length !== 1) return ps; const own = BONES.map((b, i) => (b.name.startsWith(still[0]) ? i : -1)).filter((i) => i >= 0);
  return ps.map((p) => { const q = clonePose(p); for (const i of own) q.rot[i] = [...idle.rot[i]];
    // tampoco vale lo que el video decía de ese brazo
    const off = { [still[0]]: undefined }; return { ...q, ...(q.touch && { touch: { ...q.touch, ...off } }), ...(q.skin && { skin: { ...q.skin, ...off } }), ...(q.high && { high: { ...q.high, ...off } }), ...(q.tall && { tall: { ...q.tall, ...off } }), ...(q.seen && { seen: { ...q.seen, ...off } }) };
  });
}
function turnNeck(p: RigPose, turn: ReturnType<typeof rigMath.qaxis>): RigPose {
  const q = clonePose(p), nk = BONE_INDEX.neck, A = fk(p), par = A.wq[BONES[nk].parent], { qmul, qinv, qrot, sub, add, scale, len } = rigMath;
  q.rot[nk] = qmul(qinv(par), qmul(turn, A.wq[nk]));
  const N = A.pos[nk], H = A.pos[BONE_INDEX.head], nose = add(H, qrot(A.wq[BONE_INDEX.head], [0, 0.03, 0.1]));
  for (const side of SIDES) {
    // la misma medida con que el controlador decide si una mano está en la cara: entera a menos de 15 cm de la nariz, nada a más de 35
    const at = (n: string) => BONE_INDEX[`${side}${n}`], hd = at("Hand"), near = Math.min(...["Hand", "IndexTip", "MiddleTip", "ThumbTip"].map((n) => len(sub(A.pos[at(n)], nose)))), w = clamp(1 - (near - 0.15) / 0.2, 0, 1); if (w <= 0) continue;
    const S = A.pos[at("UpperArm")], W = A.pos[hd], to = add(W, scale(sub(add(N, qrot(turn, sub(W, N))), W), w));
    solveArm(q, side, to, elbowTurn(sub(W, S), sub(to, S), sub(A.pos[at("LowerArm")], S)));
    q.rot[hd] = qmul(qinv(fk(q).wq[BONES[hd].parent]), qmul(rigMath.slerp([0, 0, 0, 1], turn, w), A.wq[hd]));
  }
  return q;
}

export interface SentencePlan { sequence: Sequence; /** por clip de la secuencia: a qué seña de la glosa pertenece */ unit: number[]; /** tramos de cada marcador, en cuadros [a, b) */ marks: { preset: string; a: number; b: number }[]; /** las mismas poses sin cara ni cabeza de la oración: para medir qué cambia */ bare: RigPose[] }
/** `marks.from` y `marks.to` son posiciones de `units` */
export function buildSentence(units: Unit[], lib: ClipLib | null, marks: Mark[], hold = false): SentencePlan {
  // sin reposo en la biblioteca, `buildPoses` no mezcla el principio y el final de cada clip con el brazo abajo
  const idle = lib?.clips.idle ? decodeClip(lib.clips.idle)[0] : null, solo: ClipLib | null = lib && { ...lib, clips: Object.fromEntries(Object.entries(lib.clips).filter(([k]) => k !== "idle")) }, low = idle ? wristY(idle) : 0.95;
  const clips: PlayerClip[] = [], unit: number[] = [], parts: { ps: RigPose[]; fr: Frames; lead: number }[] = [], topicEnd = new Set(marks.filter((m) => m.preset === "nmm_topic").map((m) => m.to));
  units.forEach((u, k) => {
    const eff = effectiveClips(u.clips, solo), last = k === units.length - 1;
    if (u.clips[0].kind === "letter") {
      const all = buildPoses(eff, solo, RHYTHM.spell); let at = 0;
      eff.forEach((c, i) => { const n = nFrames(c.frames), lead = i ? RHYTHM.spell : 0; clips.push(c); unit.push(k); parts.push({ ps: all.slice(at, at + lead + n), fr: c.frames, lead }); at += lead + n; });
    } else {
      const c = eff[0], all = buildPoses([c], solo), [a, b] = u.cut && u.cut[1] <= all.length ? u.cut : strokeOf(all, low);
      const fr = c.frames.slice(a * FR, b * FR) as Frames; clips.push({ ...c, frames: fr, fps: PLAYER_FPS }); unit.push(k); parts.push({ ps: all.slice(a, b), fr, lead: 0 });
    }
    // sostener es repetir la última pose
    const tail = parts.at(-1)!, extra = last ? (hold ? RHYTHM.hold : 4) : topicEnd.has(k) ? RHYTHM.topic : 0;
    if (extra) { const f = new Float32Array(tail.fr.length + extra * FR), end = tail.fr.subarray(tail.fr.length - FR); f.set(tail.fr); for (let i = 0; i < extra; i++) f.set(end, tail.fr.length + i * FR); tail.ps = [...tail.ps, ...Array.from({ length: extra }, () => tail.ps.at(-1)!)]; tail.fr = f as Frames; clips[clips.length - 1] = { ...clips.at(-1)!, frames: tail.fr }; }
  });
  if (idle) for (const x of parts) x.ps = restArm(x.ps.map((p) => calmHead(p, idle)), idle);
  const poses: RigPose[] = [], frames: Float32Array[] = [], segments: Sequence["segments"] = [], span: [number, number][] = units.map(() => [Infinity, 0]);
  const mix = (a: RigPose | null, b: RigPose, n: number, f: Float32Array, clip: number, down = false) => { const start = poses.length; for (let i = 1; i <= n; i++) { const w = smooth(i / (n + 1)); poses.push(a ? (down ? slerpPose(b, a, w) : slerpPose(a, b, w)) : b); frames.push(f); } if (n) segments.push({ start, end: poses.length, clip, transition: true }); };
  parts.forEach((x, i) => {
    const head = x.fr.subarray(0, FR), start0 = poses.length;
    if (!i) mix(idle, x.ps[0], RHYTHM.rest, head, i);
    else if (x.lead) { for (const p of x.ps.slice(0, x.lead)) { poses.push(p); frames.push(head); } segments.push({ start: start0, end: poses.length, clip: i, transition: true }); }
    else mix(poses.at(-1)!, x.ps[0], transFor(poses.at(-1)!, x.ps[0]), head, i);
    const start = poses.length; for (const p of x.ps.slice(x.lead)) poses.push(p); for (let t = 0; t < nFrames(x.fr); t++) frames.push(x.fr.subarray(t * FR, (t + 1) * FR));
    segments.push({ start, end: poses.length, clip: i, transition: false }); const s = span[unit[i]]; s[0] = Math.min(s[0], start); s[1] = poses.length;
  });
  if (parts.length) mix(idle, poses.at(-1)!, RHYTHM.rest, frames.at(-1)!, parts.length - 1, true);
  const spans = marks.filter((m) => m.from <= m.to && span[m.from] && span[m.to]).map((m) => ({ preset: m.preset as string, a: span[m.from][0], b: span[m.to][1] }));
  const marked = applyMarks(poses, spans), flat = new Float32Array(frames.length * FR); frames.forEach((f, i) => flat.set(f, i * FR));
  const zero = (): [number, number, number] => [0, 0, 0];
  return { sequence: { clips, frames: flat as Frames, segments, poses: marked, slide: marked.map(zero), room: clips.map(zero) }, unit, marks: spans, bare: poses };
}

/** la cara y la cabeza de cada cuadro, según los marcadores que lo cubren */
export function applyMarks(poses: RigPose[], spans: { preset: string; a: number; b: number }[]): RigPose[] {
  return poses.map((p, t) => {
    const face = { ...p.face }, head = { pitch: 0, yaw: 0, roll: 0 }; for (const k of GRAMMAR) face[k] = 0;
    for (const { preset, a, b } of spans) {
      const w = markWeight(t, a, b), x = PRESETS[preset]; if (!x || w <= 0) continue;
      for (const [k, v] of Object.entries(x.blend)) { const n = poseKey(k); face[n] = Math.max(GRAMMAR.includes(n) ? face[n] : (face[n] ?? 0) * (1 - w), v * w); }
      const m = parseHeadMotion(x.head_motion)?.(Math.max(0, t - a) / PLAYER_FPS); for (const ax of ["pitch", "yaw", "roll"] as const) head[ax] += w * ((x.head?.[ax] ?? 0) + (m?.[ax] ?? 0));
    }
    return turnHead({ ...p, face }, head);
  });
}

/** la misma oración con las cejas arriba, abajo o quietas de principio a fin, y la cabeza sin tocar: para la prueba a ciegas */
export function browsOnly(plan: SentencePlan, brows: "up" | "down" | "still"): Sequence {
  const preset = { up: "nmm_yes_no_question", down: "nmm_wh_question", still: "" }[brows], body = plan.sequence.segments.filter((g) => !g.transition);
  const marked = applyMarks(plan.bare, preset && body.length ? [{ preset, a: body[0].start, b: body.at(-1)!.end }] : []);
  return { ...plan.sequence, poses: plan.bare.map((p, t) => ({ ...p, face: marked[t].face })) };
}

/** la oración capturada entera de un video: la cara se mide contra `neutral`, la misma persona en reposo, y no contra el propio clip */
export function capturedSentence(clip: PlayerClip, neutral: Float32Array | null, lib: ClipLib | null): Sequence {
  const [c] = effectiveClips([clip], lib), base = neutral && faceBaseline(neutral), n = nFrames(c.frames), poses = buildPoses([c], lib).map((p, t) => (base ? { ...p, face: { ...p.face, ...faceWeights(c.frames.subarray(t * FR, (t + 1) * FR), base) } } : p));
  return { clips: [c], frames: c.frames, segments: [{ start: 0, end: n, clip: 0, transition: false }], poses, slide: poses.map(() => [0, 0, 0]), room: [[0, 0, 0]] };
}
