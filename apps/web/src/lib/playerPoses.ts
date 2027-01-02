/**
 * De los clips a las poses que dibuja el reproductor. Está fuera del componente para que el banco de medición (I8,
 * apps/web/audit) mida exactamente lo que se ve y no una copia de esta lógica.
 */
import {
  applyHandshape, armsSeen, BONE_INDEX, BONES as RIG_BONES, buildTimeline, type ClipData, type ClipFile, decodeClip, elbowTurn, type FingerAngles, FR, type Frames, fk, type Handshape, nFrames, PLAYER_FPS, resamplePoses, rigMath, type RigPose, solveArm,
  type HandTouch, type SkinTracks, slerpPose, solveLetter, TEMPLATE_ASPECT, type TimelineSegment, VIDEO_STEPS, videoPoses, type VideoSteps,
} from "@signseal/asl-core";
import { atPlayerSpeed } from "@/lib/clips";
import { FOLD_SHAPES } from "@/lib/foldShapes";
import type { Fold } from "@/lib/lifeprint";
import { MOTION_LETTERS } from "@/lib/letters";

export interface PlayerClip {
  label: string; kind: "sign" | "letter"; frames: Frames; note?: string;
  /** sign_id o letra: para la lista de señas que el avatar podría no mostrar bien (ida y vuelta, D-I3-06) */
  id?: string;
  /** letras: mano ASL-HG (21×3 de imagen) y su aspecto, para la pose de deletreo del rig */
  hand?: { pts: number[][]; aspect: number };
  /** aspecto de las coordenadas de `frames` (plantillas de asl-signs: 9/16; letras sobre el cuerpo neutro: 1) */
  aspect?: number;
  /** archivo del clip bajo `/avatars/private/`, si sale de un video: con él se encuentran sus cuadros (T18) */
  file?: string;
  /** cuadros por segundo de `frames` (los del video de origen); sin él, 30 */
  fps?: number;
  /** seña: es la versión nueva que elige `private/i8/activos.json` (T10) */
  i8?: boolean;
  /** contacto pulgar–dedo de cada cuadro de `frames` (letras de `ClipData`), si el clip lo trae (T11) */
  touch?: ClipData["touch"];
  /** cuánto bajan las cejas en cada cuadro, de 0 a 1 (preguntas, D-WH-01); sin él, lo que da la mediana del clip */
  brows?: number[];
  /** dedos cerrados contra la palma, por tramos de cuadros (preguntas, D-WH-01) */
  folds?: Fold[];
  /** pasos de limpieza que esta palabra tiene encendidos (T11); sin ellos, los de la app */
  steps?: Partial<VideoSteps>;
  /** contacto con la cara de cada cuadro de `frames`, si el clip lo trae (T12) */
  skin?: SkinTracks;
  /** contacto entre las manos de cada cuadro de `frames`, si el clip lo trae (T12) */
  hands?: (HandTouch | null)[];
}
/** los de T16 (D-I8-69): activos hasta D-I8-76, y todavía si faltan los de después; se ven con `?realismo=0` */
export const ASL_MODELS = { woman: "/models/avatar_asl_mujer_i8.glb", man: "/models/avatar_asl_hombre_i8.glb" } as const;
/** los de antes de D-I8-69: se ven con `?activos=antes`, para comparar o volver atrás */
export const ASL_PREVIOUS = { woman: "/models/avatar_asl_mujer.glb", man: "/models/avatar_asl_hombre.glb" } as const;
/** avatares de realismo (D-I8-72): activos entre D-I8-76 y D-I8-83, y todavía si faltan los de después; se ven con `?realismo=2` */
export const ASL_REALISM = { woman: "/models/avatar_asl_mujer_r2.glb", man: "/models/avatar_asl_hombre_r2.glb" } as const;
/** brazos articulados y cruces (rutina R3): activos entre D-I8-83 y D-I8-91; se ven con `?realismo=3` */
export const ASL_ARMS = { woman: "/models/avatar_asl_mujer_r3.glb", man: "/models/avatar_asl_hombre_r3.glb" } as const;
/** codo y hombro de Woman, y mangas que ceden donde chocan (D-I8-86): sin activar, solo con `?realismo=4` */
export const ASL_SLEEVES = { woman: "/models/avatar_asl_mujer_r4.glb", man: "/models/avatar_asl_hombre_r4.glb" } as const;
/** los `_r4` con sus retrocesos corregidos (D-I8-87): los activos desde que la persona lo pidió (D-I8-91) */
export const ASL_SLEEVES_B = { woman: "/models/avatar_asl_mujer_r4b.glb", man: "/models/avatar_asl_hombre_r4b.glb" } as const;
/** los que enseña la app, los que mide el banco y los que se aprueban en /review: los mismos (D-I8-91 y D-I8-92) */
export const ASL_ACTIVE = ASL_SLEEVES_B;
/** cuadros de transición entre clips, si el reproductor no recibe otros */
export const TRANS = 8;

/** cuadros en que el brazo sube a la primera letra de un deletreo, o baja desde la última (I8, T09) */
export const REST = 20;

/** `i8`: letras que salen de la versión nueva elegida en el manifiesto (su estado de fidelidad es otro) */
/**
 * Cruces en que la manga que cede cambia qué brazo se ve delante y el video no lo confirma, mirado cuadro a cuadro (D-I8-87): ahí los `_r4b` van como los `_r3`.
 * La clave es el archivo: si la palabra cambia de clip, hay que volver a mirarla. Solo cuenta con la seña sola, no dentro de una oración.
 */
export const PLAIN: Record<string, readonly ("woman" | "man")[]> = {
  "dic_nueva_aJNVHWJ9xaE_02220_2_aj1_84bbbf06.f16": ["woman", "man"], "lwMt78485CE_00420_aj4.f16": ["man"], "T7vA84Lcju8_01020_aj.f16": ["woman"],
  "-wPg5aiJuEA_02970_aj.f16": ["woman"], "zht0ia5Vq1U_01840_aj4.f16": ["man"], "-h9BC591arU_01710.f16": ["woman"],
};
export interface ClipLib extends ClipFile { i8?: string[]; /** formas asignadas y revisadas, por id de clip (paso `shapes` de `videoPoses`) */ shapes?: Record<string, Handshape[]>; /** por archivo de clip: qué brazo va delante en el video, en cada zona del cruce (`RigPose.front`; D-I8-78). Solo lo mira el plan de los `_r3` */ arms?: Record<string, [number, number]> }
type Leer = (u: string) => Promise<unknown>;
/**
 * I8: `private/i8/activos.json` (solo en esta máquina) elige, letra por letra, el archivo con la versión nueva:
 * `{ "letras": { "T": "letras/clips_i8.json" } }`. Sin manifiesto, o si falta el archivo o la letra, queda la de siempre.
 */
async function conI8(lib: ClipFile, get: Leer): Promise<ClipLib> {
  const m = (await get("/avatars/private/i8/activos.json")) as { letras?: Record<string, unknown> } | null;
  const o = m && ((await get("/avatars/private/i8/orden_brazos.json")) as { brazos?: ClipLib["arms"] } | null)?.brazos; if (o) lib = { ...lib, arms: o } as ClipLib;
  const elegidas = Object.entries(m?.letras ?? {}).filter((x): x is [string, string] => /^[A-Z]$/.test(x[0]) && typeof x[1] === "string" && /^letras\/[\w-]+\.json$/.test(x[1]));
  if (!elegidas.length) return lib;
  const archivos = new Map(await Promise.all([...new Set(elegidas.map(([, f]) => f))].map(async (f) => [f, (await get(`/avatars/private/i8/${f}`)) as ClipFile | null] as const)));
  const clips = { ...lib.clips }, i8: string[] = [];
  for (const [L, f] of elegidas) { const c = archivos.get(f)?.clips?.[`letter_${L}`]; if (c) { clips[`letter_${L}`] = c; i8.push(L); } }
  return { ...lib, clips, i8 };
}

/** I4: clips limpios (/avatars/clips.json: idle, letter_X, sign_<id>), en el espacio del contrato */
let clipLibP: Promise<ClipLib | null> | null = null;
export function loadClipLib(): Promise<ClipLib | null> {
  const get = (u: string) => fetch(u, { cache: "no-cache" }).then((r) => (r.ok && !(r.headers.get("content-type") ?? "").includes("text/html") ? r.json() : null)).catch(() => null) as Promise<ClipFile | null>;
  // I7: letras del video de referencia del alfabeto (privadas, solo en esta máquina): reemplazan a las de la biblioteca
  clipLibP ??= Promise.all([get("/avatars/clips.json"), get("/avatars/private/letras/clips.json")])
    .then(([j, ref]) => { if (!j) { clipLibP = null; return null; } return conI8(ref?.clips ? { ...j, clips: { ...j.clips, ...ref.clips } } : j, get); });
  return clipLibP;
}
export const clipKey = (c: PlayerClip) => (c.kind === "letter" ? `letter_${c.label.toUpperCase()}` : `sign_${c.id ?? ""}`);
/** ¿es una letra o una seña en su versión nueva (I8)? */
export const isI8 = (lib: ClipLib | null, c: { kind: string; label: string; i8?: boolean }) => (c.kind === "letter" ? !!lib?.i8?.includes(c.label.toUpperCase()) : !!c.i8);
/** ¿esta seña tiene clip limpio? (si no: solver en vivo de I3, también para los clips de video) */
export const hasCleanClip = (lib: ClipFile | null, c: PlayerClip) => !!lib?.clips[clipKey(c)];

function resampleFrames(f: Frames, n: number): Frames {
  const m = nFrames(f), out = new Float32Array(n * FR);
  for (let i = 0; i < n; i++) { const j = Math.min(m - 1, Math.round((i * (m - 1)) / Math.max(1, n - 1))); out.set(f.subarray(j * FR, (j + 1) * FR), i * FR); }
  return out as Frames;
}

/**
 * Los clips tal como entran en la línea de tiempo.
 * I8 (H1): cada video tiene su fps; aquí se lleva a los 30 de la línea de tiempo para que dure lo mismo que el original
 * I4: si hay clip limpio, su duración manda (los frames de la plantilla se remuestrean a esa longitud)
 * letras con movimiento (J, Z): su clip dura ~1 s; al deletrear más rápido se acorta con el ritmo (≥ 8 cuadros)
 */
export function effectiveClips(clips: PlayerClip[], lib: ClipFile | null): PlayerClip[] {
  return clips.map((c) => {
    const k = lib?.clips[clipKey(c)];
    if (!k || k.n <= 1) return atPlayerSpeed(c);
    const n = c.kind === "letter" ? Math.min(k.n, Math.max(8, Math.round(nFrames(c.frames) * 1.6))) : k.n;
    return { ...c, frames: resampleFrames(c.frames, n), fps: PLAYER_FPS };
  });
}

/** gira el brazo en el hombro alrededor de la vertical del mundo (`ang` > 0: hacia la izquierda de quien seña) sin
 *  cambiar la orientación de la mano en el mundo */
function slideOut(p: RigPose, side: "left" | "right", ang: number): RigPose {
  const q: RigPose = { ...p, rot: p.rot.slice() };
  const ua = BONE_INDEX[`${side}UpperArm`], hd = BONE_INDEX[`${side}Hand`];
  if (ua === undefined || hd === undefined) return p;
  const F0 = fk(p), par = F0.wq[RIG_BONES[ua].parent];
  const r = rigMath.qaxis([0, 1, 0], ang);
  q.rot[ua] = rigMath.qmul(rigMath.qinv(par), rigMath.qmul(r, F0.wq[ua]));
  const F1 = fk(q);
  q.rot[hd] = rigMath.qmul(rigMath.qinv(F1.wq[RIG_BONES[hd].parent]), F0.wq[hd]);
  return q;
}

const ease = (t: number) => t * t * (3 - 2 * t);
/** letras repetidas: cuánto gira el brazo en cada repetición, y cuántas como máximo (la palabra la escribe la persona) */
const SLIDE = -7 * rigMath.DEG, SLIDES = 3;
/** centro de la mano (cerca de los nudillos) en el espacio del contrato */
const handCenter = (p: RigPose): [number, number, number] => { const f = fk(p).pos, w = f[BONE_INDEX.rightHand], m = f[BONE_INDEX.rightMiddleProximal]; return [0, 1, 2].map((k) => w[k] + (m[k] - w[k]) * 0.95) as [number, number, number]; };

/** cuadros en que la primera y la última seña salen del reposo y vuelven a él; se toman de sus propios cuadros, así que en los últimos la mano ya baja */
export function signRest(clips: PlayerClip[]): number {
  return Math.min(7, Math.floor(Math.min(...[clips[0], clips[clips.length - 1]].filter((c) => c?.kind === "sign").map((c) => nFrames(c.frames))) / 4));
}

/** puño de la letra A (`handshapes.json`): MCP, abducción, PIP y DIP, en grados */
const CLOSED: FingerAngles = [86, 0, 100, 45], FINGER = { I: "Index", M: "Middle", R: "Ring", L: "Little", T: "Thumb" } as const, FOLD_EASE = 5;
const FIST: Handshape = { fingers: { Index: CLOSED, Middle: CLOSED, Ring: CLOSED, Little: CLOSED }, thumb: [0, 0, 0, 0, 0] };
/** eje con que el dedo medio se dobla hacia la palma, en la mano: el mismo de `applyHandshape` */
const palmHinge = (side: Fold["side"]) => rigMath.norm(rigMath.cross(rigMath.norm(RIG_BONES[BONE_INDEX[`${side}MiddleProximal`] + 1].offset), [0, -1, 0]));
/** echa atrás la mano `ang` y mueve el brazo para que las yemas del índice y del medio sigan donde estaban en `antes` (D-DIC-08) */
function tiltBack(q: RigPose, antes: RigPose, side: Fold["side"], ang: number): void {
  const at = (n: string) => BONE_INDEX[`${side}${n}`], hd = at("Hand"), tips = [at("IndexTip"), at("MiddleTip")];
  q.rot[hd] = rigMath.qmul(q.rot[hd], rigMath.qaxis(palmHinge(side), -ang));
  const A = fk(antes), B = fk(q), S = B.pos[at("UpperArm")], w0 = rigMath.sub(B.pos[hd], S);
  const w1 = w0.map((x, k) => x + tips.reduce((m, i) => m + (A.pos[i][k] - B.pos[i][k]) / tips.length, 0)) as [number, number, number];
  solveArm(q, side, rigMath.add(S, w1), elbowTurn(w0, w1, rigMath.sub(B.pos[at("LowerArm")], S)));
  q.rot[hd] = rigMath.qmul(rigMath.qinv(fk(q).wq[RIG_BONES[hd].parent]), B.wq[hd]);
}
/** cierra del todo los dedos que el video muestra cerrados, o les da la forma `shape`; no toca los demás dedos, ni la muñeca si no hay `tilt` (D-WH-01, D-DIC-06 y D-DIC-08). Con `over` parte de lo que dejaron los anteriores, no del video (D-DIC-09) */
export function foldFingers(p: RigPose, folds: Fold[], t: number): RigPose {
  let q = p;
  for (const f of folds) {
    const w = ease(Math.max(0, Math.min(1, (t - f.from + 1) / FOLD_EASE, (f.to + 1 - t) / FOLD_EASE))); if (w <= 0) continue;
    const de = f.over ? q : p, fist: RigPose = { ...de, rot: de.rot.slice() }; applyHandshape(fist, f.side, (f.shape && FOLD_SHAPES[f.shape]) || FIST);
    const mixed = slerpPose(de, fist, w); if (q === p) q = { ...p, rot: p.rot.slice() };
    for (const k of f.fingers) if (k !== "T" || f.shape) for (const s of ["Metacarpal", "Proximal", "Intermediate", "Distal"]) { const i = BONE_INDEX[`${f.side}${FINGER[k as keyof typeof FINGER]}${s}`]; if (i !== undefined) q.rot[i] = mixed.rot[i]; }
    if (f.tilt) tiltBack(q, p, f.side, f.tilt * w * rigMath.DEG);
  }
  return q;
}

/** cejas de una pregunta: bajan `w` (0 a 1) y no suben; el resto de la cara no cambia (D-WH-01) */
export const lowerBrows = (p: RigPose, w: number): RigPose => ({ ...p, face: { ...p.face, browDown_L: w, browDown_R: w, browInnerUp: 0, browOuterUp_L: 0, browOuterUp_R: 0 } });

/** lo que se mueven los brazos y las manos de una pose a otra (radianes, el giro más grande) */
const stir = (a: RigPose, b: RigPose) => a.rot.reduce((m, q, i) => Math.max(m, 2 * Math.acos(Math.min(1, Math.abs(q[0] * b.rot[i][0] + q[1] * b.rot[i][1] + q[2] * b.rot[i][2] + q[3] * b.rot[i][3])))), 0);
/**
 * Paso entre dos clips en `trans` cuadros sin cambios bruscos de velocidad (D-I8-72, solo con los avatares de realismo): sale con la velocidad a la que venía la
 * primera y llega con la de la segunda; si están quietas, arranca y frena suave. Los cuadros de las señas no cambian. Entre letras no se usa: a 4/s dejaba a la A de
 * FATHER con un cuadro bueno menos.
 */
export function softJoin(a: RigPose[], b: RigPose[], trans: number): (t: number) => number {
  const D = stir(a[a.length - 1], b[0]) / (trans + 1), v = (x?: RigPose, y?: RigPose) => (x && y && D > 1e-4 ? Math.min(1.5, stir(x, y) / D) : 0), v0 = v(a.at(-2), a.at(-1)), v1 = v(b[0], b[1]);
  return (t) => { const u = 1 - t; return Math.min(1, Math.max(0, v0 * t * u * u + t * t * (3 - 2 * t) - v1 * t * t * u)); };
}

/** poses del rig alineadas con buildTimeline (mismos tramos y transiciones) */
export function buildPoses(clips: PlayerClip[], lib: ClipLib | null, trans = TRANS, rest: { in: number; out: number } = { in: 0, out: 0 }, soft = false): RigPose[] {
  return sequencePoses(clips, lib, trans, rest, soft).poses;
}
function sequencePoses(clips: PlayerClip[], lib: ClipLib | null, trans: number, rest: { in: number; out: number }, soft = false) {
  const ramp = soft ? ease : (t: number) => t;
  const per = clips.map((c) => {
    const n = nFrames(c.frames);
    const clean = lib?.clips[clipKey(c)];
    if (clean) return resamplePoses(decodeClip(clean), n);
    if (c.kind === "letter" && c.hand) { const p = solveLetter(c.hand.pts, c.hand.aspect, "right"); return Array.from({ length: n }, () => p); }
    const ps = videoPoses(c.frames, c.aspect ?? (c.kind === "letter" ? 1 : TEMPLATE_ASPECT), c.steps && { ...VIDEO_STEPS, ...c.steps }, lib?.shapes?.[c.id ?? ""], c.touch, c.skin, c.hands);
    armsSeen(ps, c.frames, c.aspect ?? (c.kind === "letter" ? 1 : TEMPLATE_ASPECT));   // solo lo mira el plan de brazos de los `_r3`
    const front = c.file && lib?.arms?.[c.file.split("/").at(-1)!]; if (front) for (const p of ps) p.front = front;
    const plain = c.file && PLAIN[c.file.split("/").at(-1)!]; if (plain) for (const p of ps) p.plain = plain;
    const ds = c.folds ? ps.map((p, t) => foldFingers(p, c.folds!, t)) : ps;
    return c.brows ? ds.map((p, t) => lowerBrows(p, c.brows![Math.min(t, c.brows!.length - 1)] ?? 0)) : ds;
  });
  // I4: entrada y salida desde/hacia el reposo (los clips empiezan y terminan en "idle"). Solo las señas la toman de sus propios
  // cuadros; en un deletreo rápido, eso dejaba al brazo un solo cuadro para subir: las letras usan los de `rest` (I8, T09)
  const idle = lib?.clips.idle ? decodeClip(lib.clips.idle)[0] : null;
  if (idle && per.length) {
    const cleanFirst = !!lib?.clips[clipKey(clips[0])] && (lib?.clips[clipKey(clips[0])]?.n ?? 0) > 1;
    const cleanLast = !!lib?.clips[clipKey(clips[clips.length - 1])] && (lib?.clips[clipKey(clips[clips.length - 1])]?.n ?? 0) > 1;
    const first = per[0], last = per[per.length - 1], K = signRest(clips);
    if (!cleanFirst && clips[0].kind === "sign") for (let k = 0; k < Math.min(K, first.length); k++) first[k] = slerpPose(idle, first[k], ramp((k + 1) / (K + 1)));
    if (!cleanLast && clips[clips.length - 1].kind === "sign") for (let k = 0; k < Math.min(K, last.length); k++) { const i = last.length - 1 - k; last[i] = slerpPose(idle, last[i], ramp((k + 1) / (K + 1))); }
  }
  // letras dobles (LL, ZZ…): la segunda se desliza un poco hacia afuera (como en el deletreo real), y una tercera (WWW), otro
  // poco; la transición entre las dos hace el movimiento. Se gira el brazo en el hombro alrededor de la vertical y se
  // conserva la orientación de la mano. `slides`: cuánto se corrió la mano, para que la cámara del recuadro no lo anule.
  const slides = per.map(() => [0, 0, 0] as [number, number, number]);
  for (let i = 1, run = 0; i < per.length; i++) {
    if (clips[i].kind !== "letter" || clips[i - 1].kind !== "letter" || clips[i].label !== clips[i - 1].label) { run = 0; continue; }
    run = Math.min(SLIDES, run + 1);
    const a = handCenter(per[i][0]);
    per[i] = per[i].map((p) => slideOut(p, "right", run * SLIDE));
    slides[i] = handCenter(per[i][0]).map((x, k) => x - a[k]) as [number, number, number];
  }
  // y cuánto llegará a correrse en la última de la serie: el recuadro reserva ese sitio desde la primera (T17)
  const room = slides.slice(); for (let i = room.length - 2; i >= 0; i--) if (clips[i].kind === "letter" && clips[i + 1].kind === "letter" && clips[i].label === clips[i + 1].label) room[i] = room[i + 1];
  const out: RigPose[] = [], slide: [number, number, number][] = [];
  const first = per[0]?.[0], last = per[per.length - 1]?.at(-1);
  if (first) for (let k = 1; k <= rest.in; k++) { out.push(idle ? slerpPose(idle, first, ease(k / (rest.in + 1))) : first); slide.push(slides[0]); }
  per.forEach((ps, i) => {
    if (i > 0 && clips.length > 1) {
      const a = per[i - 1][per[i - 1].length - 1], b = ps[0], join = soft && (clips[i].kind === "sign" || clips[i - 1].kind === "sign") ? softJoin(per[i - 1], ps, trans) : (t: number) => t;
      for (let k = 1; k <= trans; k++) { const w = join(k / (trans + 1)); out.push(slerpPose(a, b, w)); slide.push(slides[i].map((x, j) => slides[i - 1][j] + (x - slides[i - 1][j]) * w) as [number, number, number]); }
    }
    for (const p of ps) { out.push(p); slide.push(slides[i]); }
  });
  if (last) for (let k = 1; k <= rest.out; k++) { out.push(idle ? slerpPose(last, idle, ease(k / (rest.out + 1))) : last); slide.push(slides[slides.length - 1]); }
  return { poses: out, slide, room };
}

/**
 * Todo lo que el reproductor necesita de una lista de clips, con los mismos tramos en los cuadros y en las poses. `slide`: por
 * cuadro, cuánto se corrió la mano por ser una letra repetida (metros del contrato). `rest`: subir y bajar el brazo en cuadros
 * aparte si el primer o el último clip es una letra. `soft`: arranque, freno y paso entre clips sin saltos de velocidad (`softJoin`).
 */
export interface Sequence { clips: PlayerClip[]; frames: Frames; segments: TimelineSegment[]; poses: RigPose[]; slide: [number, number, number][]; /** por clip: lo que se corre la última letra de su serie repetida */ room: [number, number, number][] }
export function buildSequence(clips: PlayerClip[], lib: ClipLib | null, trans = TRANS, rest = true, soft = false): Sequence {
  const eff = effectiveClips(clips, lib), n = (c?: PlayerClip) => (rest && c?.kind === "letter" ? REST : 0), r = { in: n(eff[0]), out: n(eff.at(-1)) };
  return { clips: eff, ...buildTimeline(eff.map((c) => c.frames), eff.length > 1 ? trans : 0, r), ...sequencePoses(eff, lib, trans, r, soft) };
}

/**
 * Seguimiento del recuadro de la mano: qué fracción de la distancia `d` (metros) recorre su cámara en este cuadro de pantalla. Lento de
 * cerca, para no anular el trazo de J y Z ni el de una seña; si la mano se aleja mucho (al subir desde el reposo) la alcanza. En una
 * letra quieta (`still`) no hay trazo que perder y la cámara llega antes de que la letra termine, también a 4 por segundo (I8, T09).
 */
export const handFollow = (d: number, still = false) => Math.min(1, Math.max(still ? 0.4 : 0.05, (d - 0.05) / 0.1));
/** ¿el clip es una letra que no se mueve? */
export const isStillLetter = (c?: PlayerClip) => c?.kind === "letter" && !MOTION_LETTERS.has(c.label.toUpperCase());

