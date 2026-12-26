/**
 * Tiempos por letra (§5.6 del documento de práctica manos libres): una base IndexedDB propia, solo en este navegador. Sin landmarks, imágenes ni
 * probabilidades. Se borra desde "My progress" y desde "Reset local data".
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import type { Timing } from "./improvement";

type Row = Timing & { id: number };
const DB = "signseal-timings", STORE = "timings", BY = "letter_mode", CHANGED = "signseal-timings";
/** por letra y modo */
export const CAP = 200;

let dbp: Promise<IDBDatabase> | null = null;
const db = () => (dbp ??= new Promise<IDBDatabase>((res, rej) => {
  const r = indexedDB.open(DB, 1);
  r.onupgradeneeded = () => { r.result.createObjectStore(STORE, { keyPath: "id", autoIncrement: true }).createIndex(BY, ["letter", "mode"]); };
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
}));
/** la promesa se cumple cuando la transacción quedó escrita */
async function run<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await db();
  return new Promise<T>((res, rej) => { const t = d.transaction(STORE, mode), r = f(t.objectStore(STORE)); t.oncomplete = () => res(r.result); t.onerror = t.onabort = () => rej(t.error); });
}
const changed = () => { window.dispatchEvent(new Event(CHANGED)); };

/** Los que sobran al pasar el tope: los más antiguos, pero nunca la mejor marca de cada mano. */
export function overflow(rows: Row[], cap = CAP): number[] {
  const extra = rows.length - cap;
  if (extra <= 0) return [];
  const best = new Map<string, Row>();
  for (const r of rows) if (r.latency_ms !== null && r.latency_ms < (best.get(r.hand)?.latency_ms ?? Infinity)) best.set(r.hand, r);
  const keep = new Set([...best.values()].map((r) => r.id));
  return rows.filter((r) => !keep.has(r.id)).sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : a.id - b.id)).slice(0, extra).map((r) => r.id);
}

export async function saveTiming(t: Timing) {
  try {
    await run("readwrite", (s) => {
      const added = s.add(t), all = s.index(BY).getAll([t.letter, t.mode]) as IDBRequest<Row[]>;
      all.onsuccess = () => { for (const id of overflow(all.result)) s.delete(id); };
      return added;
    });
    changed();
  } catch { /* los tiempos nunca rompen la práctica */ }
}
export const listTimings = () => run<Timing[]>("readonly", (s) => s.getAll());
export async function clearTimings() { await run("readwrite", (s) => s.clear()); changed(); }

/** Los tiempos guardados; con `live`, al día con lo que se guarda o se borra en esta pestaña. `null`, todavía leyendo. */
export function useTimings(live = true): Timing[] | null {
  const [rows, setRows] = useState<Timing[] | null>(null);
  useEffect(() => {
    let gone = false;
    const read = () => { listTimings().then((x) => { if (!gone) setRows(x); }, () => { if (!gone) setRows([]); }); };
    read();
    if (live) window.addEventListener(CHANGED, read);
    return () => { gone = true; window.removeEventListener(CHANGED, read); };
  }, [live]);
  return rows;
}
/** Para la práctica: los anteriores más los de esta visita, sin releer la base en cada letra. Si el navegador no deja guardar, la visita se compara igual. */
export function useTimingLog() {
  const saved = useTimings(false), [mine, setMine] = useState<Timing[]>([]);
  const add = useCallback((t: Timing) => { setMine((x) => [...x, t]); void saveTiming(t); }, []);
  const history = useMemo(() => { const ats = new Set(mine.map((x) => x.at)); return [...(saved ?? []).filter((x) => !ats.has(x.at)), ...mine]; }, [saved, mine]);
  return { history, add };
}
