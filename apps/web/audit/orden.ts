/**
 * Lo que necesita tools/audit/orden_video.py para leer en el video qué brazo va delante (rutina R3): dónde está cada clip y los puntos de los brazos en cada cuadro.
 *   node tools/audit/cargador.mjs orden.ts <carpeta de planes> <salida.json>        la carpeta: lo que escribe plan.ts, con los cruces de cada palabra
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { buscar, cargarCatalogo, palabra, reloj } from "./catalogo";
import { type Entrada, leerDetecciones } from "./referencia";

const P = { left: [11, 13, 15].map((k) => 42 + k), right: [12, 14, 16].map((k) => 42 + k) }, M = { left: 0, right: 21 };
export default async function ([dir, salida]: string[]) {
  const cat = await cargarCatalogo(), con = new Map<string, [number, number][]>();
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".json"))) for (const r of JSON.parse(readFileSync(path.join(dir, f), "utf8")) as { glosa: string; cruces: { a: number; b: number }[] }[]) if (r.cruces.length) con.set(r.glosa, [...(con.get(r.glosa) ?? []), ...r.cruces.map((c): [number, number] => [c.a, c.b])]);
  const out: object[] = []; let sin = 0;
  for (const [g, C] of con) {
    const s = buscar(cat, g)!, a = await palabra(cat, s), e = cat.byId.get(s.sign_id) as Entrada | undefined, d = e && a.ref?.video ? leerDetecciones(e) : null; if (!d || !a.ref?.video) { sin++; continue; }
    const r = reloj(a, a.ref), n = Math.floor(d.A.length / (132 * 4)), at = (t: number, k: number) => { const B = k < 42 ? d.B : null, q = B && B[(t * 132 + k) * 4] === B[(t * 132 + k) * 4] && (t * 132 + k) * 4 < B.length ? B : d.A, o = (t * 132 + k) * 4; return q[o] === q[o] ? [+q[o].toFixed(4), +q[o + 1].toFixed(4)] : null; };
    out.push({ glosa: g, clave: path.basename(e!.file), video: a.ref.video.archivo, t0: a.ref.video.t0, fps: a.ref.fps, n, tramos: C.map(([x, y]) => [Math.max(0, Math.floor(r(x))), Math.min(n - 1, Math.ceil(r(y)))]),
      cuadros: Array.from({ length: n }, (_, t) => Object.fromEntries((["left", "right"] as const).map((h) => [h, [...P[h].map((k) => at(t, k)), at(t, M[h] + 9), at(t, M[h] + 12)]]))) });
  }
  writeFileSync(salida, JSON.stringify(out)); console.log(`${out.length} palabras con video y cruce; ${sin} sin video`);
}
