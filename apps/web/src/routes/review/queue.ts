/** Qué se revisa, en qué orden y cuánto falta (I8, T20; D-I8-64, punto 3). Solo datos: lo prueba queue.test.ts. */
import type { ReviewItem } from "@signseal/contracts";
import { type Fidelity, fidelityOf } from "@/lib/fidelity";
import { ALPHABET } from "@/lib/letters";
import { LP_PREFIX, type LpEntry } from "@/lib/lifeprint";
import type { ClipLib } from "@/lib/playerPoses";
import type { Sign } from "@/lib/signs";
import type { AvatarState, ItemState, Served } from "./api";

export interface Target extends ReviewItem { label: string; auto: Fidelity; sign?: Sign; lp?: LpEntry }
export const keyOf = (x: ReviewItem) => `${x.kind} ${x.id}`;
export const nameOf = (t: Target) => (t.kind === "letter" ? `Letter ${t.label}` : t.label);

const RANK: Record<Fidelity, number> = { low: 0, unreviewed: 1, reviewed: 2 };
/** primero lo que se midió mal, después lo que pasó solo las medidas automáticas y al final el resto */
export const byPriority = (a: Target, b: Target) => RANK[a.auto] - RANK[b.auto] || a.label.localeCompare(b.label) || (a.id < b.id ? -1 : 1);

/** las letras y palabras que el avatar muestra. Una palabra que se deletrea no tiene seña que revisar */
export function targets(plat: { all: Sign[]; byId: Map<string, LpEntry>; spelled: Set<string> }, lib: ClipLib): Target[] {
  const letters = ALPHABET.map((l): Target => ({ kind: "letter", id: l, label: l, auto: fidelityOf({ kind: "letter", label: l }, !!lib.clips[`letter_${l}`], !!lib.i8?.includes(l))! }));
  const words = new Map<string, Target>();
  for (const s of plat.all) {
    if (plat.spelled.has(s.sign_id)) continue;
    const lp = plat.byId.get(s.sign_id), id = lp ? LP_PREFIX + lp.glosa : s.sign_id;
    if (!words.has(id)) words.set(id, { kind: "sign", id, label: s.glosa, sign: s, lp, auto: fidelityOf({ kind: "sign", label: s.glosa, id }, !!lib.clips[`sign_${id}`], !!lp?.i8)! });
  }
  return [...letters, ...words.values()].sort(byPriority);
}

export const STATE_LABEL: Record<ItemState, string> = { not_reviewed: "Not reviewed", partly_approved: "Half approved", approved: "Approved", needs_correction: "Being corrected", waiting_for_reviewer: "Waiting for you", not_sure: "Not sure", to_confirm: "Fixed, not approved yet", expired: "Changed since approval" };
export const AVATAR_LABEL: Record<AvatarState, string> = { not_reviewed: "not reviewed", approved: "approved", expired: "changed since approval", not_sure: "not sure", to_confirm: "not approved yet" };
export const FILTERS = [
  { id: "todo", label: "To review" }, { id: "waiting", label: "Waiting for you" }, { id: "expired", label: "Changed since approval" }, { id: "correction", label: "Being corrected" },
  { id: "not_sure", label: "Not sure" }, { id: "approved", label: "Approved" }, { id: "low", label: "Low accuracy" }, { id: "passed", label: "Passed automatic checks" }, { id: "all", label: "Everything" },
] as const;
export type FilterId = (typeof FILTERS)[number]["id"];
export const isFilter = (x: unknown): x is FilterId => FILTERS.some((f) => f.id === x);
const TODO = new Set<ItemState>(["not_reviewed", "partly_approved", "expired", "to_confirm", "waiting_for_reviewer"]);
/** lo que ya tiene un juicio de la persona y no espera otro */
const DONE = new Set<ItemState>(["approved", "needs_correction", "not_sure"]);

export function matches(f: FilterId, t: Target, s?: Served): boolean {
  const st = s?.state ?? "not_reviewed";
  if (f === "todo") return TODO.has(st);
  if (f === "waiting") return st === "waiting_for_reviewer";
  if (f === "expired") return !!s && Object.values(s.avatars).includes("expired");
  if (f === "correction") return st === "needs_correction";
  if (f === "not_sure") return !!s && Object.values(s.avatars).includes("not_sure");
  if (f === "approved") return st === "approved";
  if (f === "low") return t.auto === "low";
  if (f === "passed") return t.auto !== "low";
  return true;
}
/** la lista que se ve. `keep`: las que ya se abrieron siguen en su sitio aunque dejen de cumplir el filtro: "Next" no salta y "Previous" vuelve a la recién juzgada */
export function visible(ts: Target[], served: Map<string, Served>, kind: ReviewItem["kind"], f: FilterId, text: string, keep: ReadonlySet<string> = new Set()): Target[] {
  const q = text.trim().toLowerCase();
  return ts.filter((t) => t.kind === kind && (keep.has(keyOf(t)) || (matches(f, t, served.get(keyOf(t))) && (!q || t.label.toLowerCase().includes(q)))));
}
export function progress(ts: Target[], served: Map<string, Served>, kind: ReviewItem["kind"]) {
  const s = ts.filter((t) => t.kind === kind).map((t) => served.get(keyOf(t))?.state ?? "not_reviewed");
  return { total: s.length, reviewed: s.filter((x) => DONE.has(x)).length, approved: s.filter((x) => x === "approved").length, waiting: s.filter((x) => x === "waiting_for_reviewer").length };
}
