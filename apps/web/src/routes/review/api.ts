/** Cliente del modo supervisión (I8, T20; D-I8-63 y D-I8-64). La clave vive solo en la pestaña; el seudónimo, en este navegador. */
import type { Review, ReviewAction, ReviewExport, ReviewInput, ReviewItem } from "@signseal/contracts";

export interface Session { key: string; author: string; /** ¿domina ASL? Decide si una aprobación vale como VALIDADA o como VERDE */ fluent: boolean }
export interface Card extends Review { seen_is_current: { clip: boolean; playback: boolean; glb: boolean }; current: boolean }
export type AvatarId = "woman" | "man";
export type AvatarState = "not_reviewed" | "approved" | "expired" | "not_sure" | "to_confirm";
export type ItemState = "not_reviewed" | "partly_approved" | "approved" | "needs_correction" | "waiting_for_reviewer" | "not_sure" | "to_confirm" | "expired";
export interface Served extends ReviewItem { clip_sha256: string | null; playback_sha256: string | null; i8: boolean; state: ItemState; level: "VERDE" | "VALIDADA" | null; avatars: Record<AvatarId, AvatarState>; reviews: number; open: number }
export interface Overview { avatars: Record<AvatarId, { file: string | null; sha256: string | null }>; items: Served[] }

export const REVIEW_API = "/api/v1/review", AUTHOR = /^[a-z0-9][a-z0-9-]{1,31}$/;
/** `status` 0: la API no respondió */
export class ApiError extends Error { constructor(message: string, readonly status: number) { super(message); } }

async function call<T>(s: Pick<Session, "key"> & Partial<Session>, method: string, path: string, body?: unknown): Promise<T> {
  // keepalive: lo último que se escribió llega aunque se cierre la pestaña. El navegador lo limita a 64 KB, y un respaldo pesa más
  const text = body === undefined ? undefined : JSON.stringify(body), keepalive = !!text && text.length < 20_000;
  const r = await fetch(`${REVIEW_API}${path}`, { method, keepalive, body: text, headers: { "X-Review-Key": s.key, ...(s.author ? { "X-Review-Author": s.author } : {}), ...(text ? { "Content-Type": "application/json" } : {}) } })
    .catch(() => { throw new ApiError("The review server is not answering.", 0); });
  if (r.status === 204) return undefined as T;
  const json = /json/.test(r.headers.get("content-type") ?? ""), x = json ? await r.json().catch(() => null) : null;
  if (!r.ok) throw new ApiError(typeof x?.detail === "string" ? x.detail : "The review server is not answering.", json ? r.status : r.status === 404 ? 404 : 0);
  return x as T;
}
const one = (id: string) => `/reviews/${encodeURIComponent(id)}`;

export const reviewApi = (s: Session) => ({
  items: () => call<Overview>(s, "GET", "/items"),
  of: (i: ReviewItem) => call<Card[]>(s, "GET", `/reviews?kind=${i.kind}&id=${encodeURIComponent(i.id)}`),
  create: (x: ReviewInput) => call<Card>(s, "POST", "/reviews", x),
  edit: (id: string, x: ReviewInput) => call<Card>(s, "PUT", one(id), x),
  remove: (id: string) => call<void>(s, "DELETE", one(id)),
  act: (id: string, x: ReviewAction) => call<Card>(s, "POST", `${one(id)}/actions`, x),
  export: () => call<ReviewExport>(s, "GET", "/export"),
  import: (x: unknown) => call<Record<"added" | "updated" | "unchanged" | "kept_local" | "restored", number>>(s, "POST", "/import", x),
});
export type ReviewApi = ReturnType<typeof reviewApi>;

/** `off`: el modo no existe aquí (apagado, o se pide por la red) */
export async function checkKey(key: string): Promise<"ok" | "bad" | "off" | "down"> {
  try { await call({ key }, "POST", "/check"); return "ok"; } catch (e) { const s = (e as ApiError).status; return s === 403 ? "bad" : s === 404 ? "off" : "down"; }
}

const KEY = "signseal.review.key", WHO = "signseal.review.who.v1", PLACE = "signseal.review.place.v1";
const read = <T,>(s: Storage, k: string): T | null => { try { return JSON.parse(s.getItem(k) ?? "null") as T; } catch { return null; } };
export const savedKey = () => sessionStorage.getItem(KEY) ?? "";
export const savedWho = () => { const w = read<Pick<Session, "author" | "fluent">>(localStorage, WHO); return w && AUTHOR.test(w.author) && typeof w.fluent === "boolean" ? w : null; };
export const saveSession = (s: Session) => { sessionStorage.setItem(KEY, s.key); localStorage.setItem(WHO, JSON.stringify({ author: s.author, fluent: s.fluent })); };
export const forgetKey = () => sessionStorage.removeItem(KEY);
export type Signers = "active" | "previous";
/** dónde quedó, para seguir la próxima vez */
export interface Place { kind: ReviewItem["kind"]; id?: string; filter: string; shortcuts: boolean; /** qué avatares se miran: los activos, que son los que mide el banco, o los de antes (D-I8-92) */ signers: Signers }
export const savedPlace = (): Partial<Place> => read<Partial<Place>>(localStorage, PLACE) ?? {};
export const savePlace = (p: Partial<Place>) => localStorage.setItem(PLACE, JSON.stringify({ ...savedPlace(), ...p }));
