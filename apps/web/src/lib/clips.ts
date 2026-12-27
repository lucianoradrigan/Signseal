/**
 * Clips del reproductor compartidos por Spelling, Words y Look up: una seña (video de referencia o plantilla del
 * diccionario) y el deletreo de una palabra con el alfabeto ASL-HG.
 */
import { type Chip, type FaceTouch, type HandTouch, holdClip, letterFrame, mixHands, mixTouch, nFrames, PLAYER_FPS, resampleFps, type SkinTracks } from "@signseal/asl-core";
import type { PlayerClip } from "@/components/SignPlayer";
import { LETTER_MOTION } from "@/lib/letters";
import { type HandSpan, LP_PREFIX, type LpEntry, type SkinSpan } from "@/lib/lifeprint";
import { decodeF16, type Sign } from "@/lib/signs";

export interface AlphaEntry { letra: string; mano: number[][]; ancho: number; alto: number }

/** velocidades de deletreo (letras por segundo) */
export const SPELL_RATES = [
  { r: 1, label: "Slow" }, { r: 2, label: "Normal" }, { r: 3, label: "Fast" }, { r: 4, label: "Native" },
] as const;
/**
 * Cuadros por letra a 30 fps: sostén + transición (la transición la arma el reproductor). Cada letra empieza en el cuadro más
 * cercano a su hora, así que el sostén alterna (5, 4, 5…) si 30 / ritmo no es entero: a 4 letras por segundo, un sostén fijo
 * de 5 daba 3,75 (I8, T09).
 */
export function spellTiming(rate: number): { hold: (i: number) => number; trans: number } {
  const per = Math.max(6, 30 / rate), trans = Math.max(3, Math.round(per * 0.4));
  return { hold: (i) => Math.round((i + 1) * per) - Math.round(i * per) - trans, trans };
}

/** una letra como clip del reproductor, sostenida `hold` cuadros sobre el cuerpo neutro */
export function letterClip(L: string, alpha: AlphaEntry[], hold: number): PlayerClip {
  const a = alpha.find((x) => x.letra === L);
  return { label: L, kind: "letter", frames: holdClip(letterFrame(a?.mano ?? null, a ? a.ancho / a.alto : 1), hold), id: L, aspect: 1,
    hand: a ? { pts: a.mano, aspect: a.ancho / a.alto } : undefined,
    note: LETTER_MOTION[L]?.note };
}

/** deletreo de una palabra (solo letras A–Z) a `rate` letras por segundo */
export function spellClips(word: string, alpha: AlphaEntry[], rate: number): PlayerClip[] {
  const { hold } = spellTiming(rate);
  return [...word.toUpperCase().replace(/[^A-Z]/g, "")].map((L, i) => letterClip(L, alpha, hold(i)));
}

/** `got` recibe los bytes tal como llegaron: el modo supervisión guarda su hash (T20) */
type Got = (b: ArrayBuffer) => void;
async function template(sign: Sign, pkg: string, got?: Got): Promise<Float32Array> {
  for (const url of [`/api/v1/signs/${encodeURIComponent(sign.sign_id)}/template`, `/artifacts/${pkg}/datos/${sign.plantilla}`]) {
    try { const r = await fetch(url); if (r.ok) { const b = await r.arrayBuffer(); got?.(b); return decodeF16(b); } } catch { /* siguiente */ }
  }
  throw new Error(`no template for ${sign.glosa}`);
}

/** una seña: el clip del video de referencia si lo hay (id propio LP:…), si no la plantilla del diccionario */
export async function signClip(sign: Sign, lp: LpEntry | undefined, pkg: string, got?: Got): Promise<PlayerClip> {
  if (lp) {
    const r = await fetch(`/avatars/private/${lp.file}`);
    if (!r.ok) throw new Error(`no reference clip for ${sign.glosa}`);
    const b = await r.arrayBuffer(); got?.(b);
    return { label: sign.glosa, kind: "sign", frames: decodeF16(b), id: LP_PREFIX + lp.glosa, aspect: lp.aspect, fps: lp.fps, file: lp.file, ...(lp.i8 ? { i8: true } : {}), ...(lp.touch ? { touch: lp.touch } : {}), ...(lp.steps ? { steps: lp.steps } : {}), ...(lp.skin ? { skin: skinTracks(lp.skin, lp.n) } : {}), ...(lp.hands ? { hands: handTracks(lp.hands, lp.n) } : {}), ...(lp.brows ? { brows: lp.brows } : {}), ...(lp.folds ? { folds: lp.folds } : {}) };
  }
  return { label: sign.glosa, kind: "sign", frames: await template(sign, pkg, got), id: sign.sign_id };
}

/** Look up: los clips de una frase (una seña por ficha; un deletreo, letra a letra), con la ficha de la que sale cada uno */
export async function chipClips(chips: Chip[], o: { signs: Sign[]; byId?: Map<string, LpEntry>; alpha: AlphaEntry[]; pkg: string; hold: number }): Promise<(PlayerClip & { chip: number })[]> {
  const out: (PlayerClip & { chip: number })[] = [];
  for (const [chip, c] of chips.entries()) {
    if (c.kind === "sign") {
      const s = o.signs.find((x) => x.sign_id === c.sign_id)!;
      out.push({ ...await signClip(s, o.byId?.get(s.sign_id), o.pkg), label: c.gloss, chip });
    } else for (const L of c.letters) out.push({ ...letterClip(L, o.alpha, o.hold), chip });
  }
  return out;
}

/** de los tramos del índice a un contacto por cuadro, y al revés */
export function skinTracks(s: NonNullable<LpEntry["skin"]>, n: number): SkinTracks {
  const en = (x?: SkinSpan[]) => { const o: (FaceTouch | null)[] = Array(n).fill(null); for (const { t, tips, at } of x ?? []) at.forEach(([u, v, w], i) => { if (t + i < n) o[t + i] = { tips, at: [u, v], w }; }); return o; };
  return { ...(s.left ? { left: en(s.left) } : {}), ...(s.right ? { right: en(s.right) } : {}) };
}
export function skinSpans(x: (FaceTouch | null)[]): SkinSpan[] {
  const o: SkinSpan[] = [];
  x.forEach((c, t) => { if (!c) return; const u = o.at(-1); if (u && u.t + u.at.length === t && String(u.tips) === String(c.tips)) u.at.push([...c.at, c.w]); else o.push({ t, tips: c.tips, at: [[...c.at, c.w]] }); });
  return o;
}
export function handTracks(s: HandSpan[], n: number): (HandTouch | null)[] {
  const o: (HandTouch | null)[] = Array(n).fill(null); for (const { t, l, r, at } of s) at.forEach(([x, y, w], i) => { if (t + i < n) o[t + i] = { l, r, d: [x, y], w }; }); return o;
}
export function handSpans(x: (HandTouch | null)[]): HandSpan[] {
  const o: HandSpan[] = [];
  x.forEach((c, t) => { if (!c) return; const u = o.at(-1); if (u && u.t + u.at.length === t && u.l === c.l && u.r === c.r) u.at.push([...c.d, c.w]); else o.push({ t, l: c.l, r: c.r, at: [[...c.d, c.w]] }); });
  return o;
}

/** el clip a la velocidad real de su video: cuadros a 30 fps, que es a lo que avanza el reproductor (I8, H1) */
export function atPlayerSpeed(c: PlayerClip): PlayerClip {
  const frames = resampleFps(c.frames, c.fps);
  if (frames === c.frames) return c;
  const n = nFrames(frames), m = nFrames(c.frames), en = (s?: string) => s && Array.from({ length: n }, (_, i) => s[Math.min(m - 1, Math.round((i * (c.fps ?? PLAYER_FPS)) / PLAYER_FPS))] ?? "-").join("");
  const k = (c.fps ?? PLAYER_FPS) / PLAYER_FPS, entre = <X,>(s: (X | null)[] | undefined, mix: (a: X | undefined, b: X | undefined, t: number) => X | undefined) => s && Array.from({ length: n }, (_, i) => { const x = Math.min(m - 1, i * k), a = Math.floor(x); return mix(s[a] ?? undefined, s[Math.min(m - 1, a + 1)] ?? undefined, x - a) ?? null; });
  return { ...c, frames, fps: PLAYER_FPS, ...(c.skin ? { skin: { left: entre(c.skin.left, mixTouch), right: entre(c.skin.right, mixTouch) } } : {}), ...(c.hands ? { hands: entre(c.hands, mixHands) } : {}), ...(c.touch ? { touch: { left: en(c.touch.left), right: en(c.touch.right) } } : {}), ...(c.brows ? { brows: Array.from({ length: n }, (_, i) => c.brows![Math.min(m - 1, Math.round(i * k))] ?? 0) } : {}), ...(c.folds ? { folds: c.folds.map((f) => ({ ...f, from: Math.round(f.from / k), to: Math.round(f.to / k) })) } : {}) };
}
