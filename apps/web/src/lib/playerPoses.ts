/**
 * De los clips a las poses que dibuja el reproductor. Está fuera del componente para que el banco de medición (I8,
 * apps/web/audit) mida exactamente lo que se ve y no una copia de esta lógica.
 */
import {
  BONE_INDEX, BONES as RIG_BONES, type ClipFile, decodeClip, FR, type Frames, fk, nFrames, PLAYER_FPS, resamplePoses, rigMath, type RigPose,
  slerpPose, solveLetter, solveSequence, TEMPLATE_ASPECT,
} from "@signseal/asl-core";
import { atPlayerSpeed } from "@/lib/clips";

export interface PlayerClip {
  label: string; kind: "sign" | "letter"; frames: Frames; note?: string;
  /** sign_id o letra: para la lista de señas que el avatar podría no mostrar bien (ida y vuelta, D-I3-06) */
  id?: string;
  /** letras: mano ASL-HG (21×3 de imagen) y su aspecto, para la pose de deletreo del rig */
  hand?: { pts: number[][]; aspect: number };
  /** aspecto de las coordenadas de `frames` (plantillas de asl-signs: 9/16; letras sobre el cuerpo neutro: 1) */
  aspect?: number;
  /** cuadros por segundo de `frames` (los del video de origen); sin él, 30 */
  fps?: number;
}
/** GLB activos de cada vista (I7) */
export const ASL_MODELS = { woman: "/models/avatar_asl_mujer.glb", man: "/models/avatar_asl_hombre.glb" } as const;
/** cuadros de transición entre clips, si el reproductor no recibe otros */
export const TRANS = 8;

/** I4: clips limpios (/avatars/clips.json: idle, letter_X, sign_<id>), en el espacio del contrato */
let clipLibP: Promise<ClipFile | null> | null = null;
export function loadClipLib(): Promise<ClipFile | null> {
  const get = (u: string) => fetch(u, { cache: "no-cache" }).then((r) => (r.ok && !(r.headers.get("content-type") ?? "").includes("text/html") ? r.json() : null)).catch(() => null) as Promise<ClipFile | null>;
  // I7: letras del video de referencia del alfabeto (privadas, solo en esta máquina): reemplazan a las de la biblioteca
  clipLibP ??= Promise.all([get("/avatars/clips.json"), get("/avatars/private/letras/clips.json")])
    .then(([j, ref]) => { if (!j) { clipLibP = null; return null; } return ref?.clips ? { ...j, clips: { ...j.clips, ...ref.clips } } : j; });
  return clipLibP;
}
export const clipKey = (c: PlayerClip) => (c.kind === "letter" ? `letter_${c.label.toUpperCase()}` : `sign_${c.id ?? ""}`);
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

/** poses del rig alineadas con buildTimeline (mismos tramos y transiciones) */
export function buildPoses(clips: PlayerClip[], lib: ClipFile | null, trans = TRANS): RigPose[] {
  const per = clips.map((c) => {
    const n = nFrames(c.frames);
    const clean = lib?.clips[clipKey(c)];
    if (clean) return resamplePoses(decodeClip(clean), n);
    if (c.kind === "letter" && c.hand) { const p = solveLetter(c.hand.pts, c.hand.aspect, "right"); return Array.from({ length: n }, () => p); }
    return solveSequence(c.frames, c.aspect ?? (c.kind === "letter" ? 1 : TEMPLATE_ASPECT));
  });
  // I4: entrada y salida desde/hacia el reposo (los clips empiezan y terminan en "idle")
  const idle = lib?.clips.idle ? decodeClip(lib.clips.idle)[0] : null;
  if (idle && per.length) {
    const cleanFirst = !!lib?.clips[clipKey(clips[0])] && (lib?.clips[clipKey(clips[0])]?.n ?? 0) > 1;
    const cleanLast = !!lib?.clips[clipKey(clips[clips.length - 1])] && (lib?.clips[clipKey(clips[clips.length - 1])]?.n ?? 0) > 1;
    const first = per[0], last = per[per.length - 1], K = Math.min(7, Math.floor(Math.min(first.length, last.length) / 4));
    if (!cleanFirst) for (let k = 0; k < Math.min(K, first.length); k++) first[k] = slerpPose(idle, first[k], (k + 1) / (K + 1));
    if (!cleanLast) for (let k = 0; k < Math.min(K, last.length); k++) { const i = last.length - 1 - k; last[i] = slerpPose(idle, last[i], (k + 1) / (K + 1)); }
  }
  // letras dobles (LL, ZZ…): la segunda se desliza un poco hacia afuera (como en el deletreo real); la transición
  // entre las dos hace el movimiento. Se gira el brazo en el hombro alrededor de la vertical y se conserva la
  // orientación de la mano.
  for (let i = 1; i < per.length; i++) {
    if (clips[i].kind !== "letter" || clips[i - 1].kind !== "letter" || clips[i].label !== clips[i - 1].label) continue;
    per[i] = per[i].map((p) => slideOut(p, "right", -7 * rigMath.DEG));
  }
  const out: RigPose[] = [];
  per.forEach((ps, i) => {
    if (i > 0 && clips.length > 1) {
      const a = per[i - 1][per[i - 1].length - 1], b = ps[0];
      for (let k = 1; k <= trans; k++) out.push(slerpPose(a, b, k / (trans + 1)));
    }
    out.push(...ps);
  });
  return out;
}

