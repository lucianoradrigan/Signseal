/**
 * Clips del reproductor compartidos por Spelling, Words y Look up: una seña (video de referencia o plantilla del
 * diccionario) y el deletreo de una palabra con el alfabeto ASL-HG.
 */
import { holdClip, letterFrame } from "@signseal/asl-core";
import type { PlayerClip } from "@/components/SignPlayer";
import { LP_PREFIX, type LpEntry } from "@/lib/lifeprint";
import { decodeF16, type Sign } from "@/lib/signs";

export interface AlphaEntry { letra: string; mano: number[][]; ancho: number; alto: number }
export const MOVING = new Set(["J", "Z"]);

/** velocidades de deletreo (letras por segundo) */
export const SPELL_RATES = [
  { r: 1, label: "Slow" }, { r: 2, label: "Normal" }, { r: 3, label: "Fast" }, { r: 4, label: "Native" },
] as const;
/** cuadros por letra a 30 fps: sostén + transición (la transición la arma el reproductor) */
export function spellTiming(rate: number): { hold: number; trans: number } {
  const per = Math.max(6, Math.round(30 / rate));
  const trans = Math.max(3, Math.round(per * 0.4));
  return { hold: per - trans, trans };
}

/** una letra como clip del reproductor, sostenida `hold` cuadros sobre el cuerpo neutro */
export function letterClip(L: string, alpha: AlphaEntry[], hold: number): PlayerClip {
  const a = alpha.find((x) => x.letra === L);
  return { label: L, kind: "letter", frames: holdClip(letterFrame(a?.mano ?? null, a ? a.ancho / a.alto : 1), hold), id: L, aspect: 1,
    hand: a ? { pts: a.mano, aspect: a.ancho / a.alto } : undefined,
    note: MOVING.has(L) ? "Letter with movement, shown as static for now" : undefined };
}

/** deletreo de una palabra (solo letras A–Z) */
export function spellClips(word: string, alpha: AlphaEntry[], hold: number): PlayerClip[] {
  return [...word.toUpperCase().replace(/[^A-Z]/g, "")].map((L) => letterClip(L, alpha, hold));
}

async function template(sign: Sign, pkg: string): Promise<Float32Array> {
  for (const url of [`/api/v1/signs/${encodeURIComponent(sign.sign_id)}/template`, `/artifacts/${pkg}/datos/${sign.plantilla}`]) {
    try { const r = await fetch(url); if (r.ok) return decodeF16(await r.arrayBuffer()); } catch { /* siguiente */ }
  }
  throw new Error(`no template for ${sign.glosa}`);
}

/** una seña: el clip del video de referencia si lo hay (id propio LP:…), si no la plantilla del diccionario */
export async function signClip(sign: Sign, lp: LpEntry | undefined, pkg: string): Promise<PlayerClip> {
  if (lp) {
    const r = await fetch(`/avatars/private/${lp.file}`);
    if (!r.ok) throw new Error(`no reference clip for ${sign.glosa}`);
    return { label: sign.glosa, kind: "sign", frames: decodeF16(await r.arrayBuffer()), id: LP_PREFIX + lp.glosa, aspect: lp.aspect };
  }
  return { label: sign.glosa, kind: "sign", frames: await template(sign, pkg), id: sign.sign_id };
}
