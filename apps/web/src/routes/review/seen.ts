/** Lo que el navegador recibió y mostró, con su hash (I8, T20; D-I8-64, punto 4). El clip se lee una sola vez: lo que se ve y lo que se firma son los mismos bytes. */
import type { ReviewContext } from "@signseal/contracts";
import type { PlayerSeen } from "@/components/SignPlayer";
import { type AlphaEntry, letterClip, signClip } from "@/lib/clips";
import { APP_VERSION } from "@/lib/config";
import type { LpEntry } from "@/lib/lifeprint";
import type { ClipLib, PlayerClip } from "@/lib/playerPoses";
import type { AvatarId, Overview, Served } from "./api";
import type { Target } from "./queue";

export async function sha256(x: ArrayBuffer | string): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", typeof x === "string" ? new TextEncoder().encode(x) : x);
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
/** cómo se reproduce un clip de video; el mismo texto que arma review_assets.py */
export const playback = (e: LpEntry) => JSON.stringify(Object.fromEntries((["fps", "aspect", "touch", "steps", "skin", "hands"] as const).flatMap((k) => (e[k] === undefined || e[k] === null ? [] : [[k, e[k]]]))));

export interface Loaded { clips: PlayerClip[]; clip_sha256: string | null; playback_sha256: string | null }
/** cuadros que se sostiene una letra: J y Z se ven a la velocidad de su clip */
const HOLD = 30;
export async function load(t: Target, o: { alpha: AlphaEntry[]; lib: ClipLib; pkg: string }): Promise<Loaded> {
  if (t.kind === "letter") {
    const c = o.lib.clips[`letter_${t.id}`];
    return { clips: [letterClip(t.id, o.alpha, HOLD)], clip_sha256: c ? await sha256(JSON.stringify(c)) : null, playback_sha256: null };
  }
  let bytes: ArrayBuffer | null = null; const clip = await signClip(t.sign!, t.lp, o.pkg, (b) => { bytes = b; }), clean = o.lib.clips[`sign_${t.id}`];
  return { clips: [clip], clip_sha256: bytes && await sha256(bytes), playback_sha256: t.lp ? await sha256(playback(t.lp)) : clean ? await sha256(JSON.stringify(clean)) : null };
}
/** el GLB que acaba de cargar el reproductor: `force-cache` da los bytes que ya tiene el navegador, sin volver a pedirlos */
export const glbSha = async (url: string) => { const r = await fetch(url, { cache: "force-cache" }); if (!r.ok) throw new Error(url); return sha256(await r.arrayBuffer()); };

export const avatarOf = (s: PlayerSeen | null): AvatarId | null => (s?.glb && (s.avatar === "woman" || s.avatar === "man") ? s.avatar : null);
/** qué avatar se ve, por su archivo, para decirlo siempre en la página (D-I8-89) */
export const signerOf = (url: string): { set: string; file: string } => {
  const file = url.split("/").pop()!.split("?")[0], v = /_(i8|r\d\w*)\.glb$/.exec(file)?.[1];
  return { file, set: !/^avatar_asl_/.test(file) ? "Public" : v === "r4b" ? "App" : v === "r3" ? "Previous" : v ? `Older ${v}` : "Older" };
};
export interface Frames { from: number; to: number }
/** en pausa, el cuadro que se ve; en marcha, la seña entera */
export const context = (s: PlayerSeen | null, l: Loaded | undefined, glb: string | null, frames: Frames | null = s && !s.playing ? { from: s.frame(), to: s.frame() } : null): ReviewContext => ({
  avatar: avatarOf(s), clip_sha256: l?.clip_sha256 ?? null, playback_sha256: l?.playback_sha256 ?? null, glb_sha256: glb,
  frames, speed: s?.speed ?? null, mirror: s?.mirror ?? null, view: s?.view ?? null, app_version: APP_VERSION,
});
/** ¿lo que se ve es lo que se sirve ahora? Si no, no se puede aprobar ni dar por arreglado */
export const isServed = (c: ReviewContext, s: Served | undefined, a: Overview["avatars"]) => !!s && !!c.avatar && !!c.clip_sha256 && !!c.glb_sha256
  && c.clip_sha256 === s.clip_sha256 && c.playback_sha256 === s.playback_sha256 && c.glb_sha256 === a[c.avatar].sha256;
