/**
 * Una corrección mientras se escribe (I8, T20; D-I8-64, punto 5). Se guarda sola en la API; hasta que la API responde, el texto queda en este
 * navegador. Está fuera de React para que termine de guardarse aunque la persona pase a otra seña.
 */
import type { ReviewInput, ReviewItem } from "@signseal/contracts";
import { ApiError, type Card, type ReviewApi } from "./api";

export type Fields = Omit<ReviewInput, "item">;
export type SaveState = "empty" | "pending" | "saving" | "saved" | "error";
export const WAIT = 800, LIMIT = 4000;
const PREFIX = "signseal.review.draft.v1 ";
interface Kept { item: ReviewItem; id: string | null; fields: Fields }

/** lo que el formato no admite (caracteres de control y de dirección, que esconden o cambian lo que se lee) no entra */
// eslint-disable-next-line no-control-regex
const HIDDEN = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, HALF = /[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g;
export const clean = (s: string) => s.replace(/\r\n?/g, "\n").replace(HIDDEN, "").slice(0, LIMIT).replace(HALF, "");
const slot = (author: string, i: ReviewItem) => `${PREFIX}${author} ${i.kind} ${i.id}`;
export const keptFor = (author: string, i: ReviewItem): Kept | null => { try { return JSON.parse(localStorage.getItem(slot(author, i)) ?? "null") as Kept | null; } catch { return null; } };
/** señas con texto que la API todavía no tiene */
export const unsaved = (author: string): ReviewItem[] => Object.keys(localStorage).filter((k) => k.startsWith(`${PREFIX}${author} `)).flatMap((k) => { try { return [(JSON.parse(localStorage.getItem(k)!) as Kept).item]; } catch { return []; } });

export class Draft {
  state: SaveState; error = ""; conflict = false;
  private version = 0; private stored = 0; private timer: ReturnType<typeof setTimeout> | null = null; private busy: Promise<boolean> | null = null; private gone = false;
  private listeners = new Set<() => void>(); private tick = 0;
  constructor(private api: Pick<ReviewApi, "create" | "edit" | "remove">, private author: string, readonly item: ReviewItem, public fields: Fields, public id: string | null = null, private onSaved: (c: Card) => void = () => {}) { this.state = id ? "saved" : "empty"; }
  subscribe = (f: () => void) => { this.listeners.add(f); return () => { this.listeners.delete(f); }; };
  snapshot = () => this.tick;
  private emit() { this.tick++; for (const f of this.listeners) f(); }
  private set(s: SaveState, error = "") { this.state = s; this.error = error; this.emit(); }
  /** ¿hay algo que guardar? Una corrección sin texto no se guarda */
  get valid() { return this.fields.verdict !== "needs_correction" || /\S/.test(this.fields.text); }
  get dirty() { return this.version !== this.stored; }

  update(p: Partial<Fields>) {
    this.fields = { ...this.fields, ...p, ...(p.text === undefined ? {} : { text: clean(p.text) }) }; this.version++;
    this.keep(); this.set(this.valid ? "pending" : "empty");
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush(), WAIT);
  }
  private keep() {
    try { if (this.dirty && this.valid) localStorage.setItem(slot(this.author, this.item), JSON.stringify({ item: this.item, id: this.id, fields: this.fields } satisfies Kept)); else localStorage.removeItem(slot(this.author, this.item)); } catch { /* sin sitio: queda la API */ }
  }
  /** guarda ya; true si la API tiene lo último que se escribió */
  flush(): Promise<boolean> {
    if (this.timer) { clearTimeout(this.timer); this.timer = null; }
    return this.busy ??= this.run().finally(() => { this.busy = null; });
  }
  private async run(): Promise<boolean> {
    while (this.dirty && this.valid && !this.gone) {
      const v = this.version, x: ReviewInput = { item: this.item, ...this.fields };
      this.conflict = false; this.set("saving");
      try {
        const c = this.id ? await this.api.edit(this.id, x) : await this.api.create(x);
        this.id = c.id; this.stored = v; this.keep(); this.onSaved(c);
      } catch (e) {
        this.conflict = !!this.id && e instanceof ApiError && [403, 404, 409].includes(e.status) && e.message !== "invalid review key";
        this.set("error", e instanceof Error ? e.message : String(e)); return false;
      }
    }
    this.set(!this.valid ? "empty" : this.dirty ? "pending" : "saved");
    return !this.dirty;
  }
  /** la ficha ya no se puede cambiar (se empezó a corregir, o se borró): lo escrito pasa a una nueva */
  asNew() { this.id = null; this.version++; this.keep(); return this.flush(); }
  async discard(): Promise<void> {
    this.gone = true; if (this.timer) clearTimeout(this.timer); await this.busy;
    if (this.id) try { await this.api.remove(this.id); } catch (e) { if (!(e instanceof ApiError && e.status === 404)) { this.gone = false; this.set("error", e instanceof Error ? e.message : String(e)); throw e; } }
    this.version = this.stored = 0; this.id = null; this.keep(); this.set("empty");
  }
}
