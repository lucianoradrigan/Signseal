/**
 * Progreso local (I2.5): por letra y por seña, intentos, resultados y última fecha. IndexedDB de este navegador;
 * siempre activo (no depende del registro de intentos), nada se sube. Se borra desde "My progress".
 */
/** `number`: las respuestas de Guess, en Numbers */
export type ProgressKind = "letter" | "sign" | "number";
export interface ProgressItem { key: string; kind: ProgressKind; id: string; label: string; attempts: number; results: Record<string, number>; last: string }
const DB = "signseal-progress";
let dbp: Promise<IDBDatabase> | null = null;
function db() {
  return (dbp ??= new Promise<IDBDatabase>((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore("items", { keyPath: "key" });
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  }));
}
async function run<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await db();
  return new Promise<T>((res, rej) => { const t = d.transaction("items", mode); const r = f(t.objectStore("items")); t.oncomplete = () => res(r.result); t.onerror = () => rej(t.error); });
}
export async function recordProgress(kind: ProgressKind, id: string, label: string, result: string) {
  if (typeof indexedDB === "undefined") return;
  try {
    const key = `${kind}:${id}`;
    const cur = (await run<ProgressItem | undefined>("readonly", (s) => s.get(key))) ?? { key, kind, id, label, attempts: 0, results: {}, last: "" };
    cur.attempts++; cur.results[result] = (cur.results[result] ?? 0) + 1; cur.last = new Date().toISOString(); cur.label = label;
    await run("readwrite", (s) => s.put(cur));
    window.dispatchEvent(new Event("signseal-progress"));
  } catch { /* el progreso nunca rompe la práctica */ }
}
export const listProgress = () => run<ProgressItem[]>("readonly", (s) => s.getAll());
export async function clearProgress() { await run("readwrite", (s) => s.clear()); window.dispatchEvent(new Event("signseal-progress")); }
/** "dominada": al menos 2 correctos y la mayoría de los últimos intentos correctos (aproximación con los totales) */
export const mastered = (p: ProgressItem) => (p.results.correcto ?? 0) + (p.results.aceptada ?? 0) >= 2 && ((p.results.correcto ?? 0) + (p.results.aceptada ?? 0)) / p.attempts >= 0.5;
