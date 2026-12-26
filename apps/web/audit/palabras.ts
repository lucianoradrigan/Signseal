/**
 * Una parte del banco de palabras: corre las condiciones pedidas sobre los intentos que le tocan. La lanza `tools/audit/palabras.mjs`, varias a la vez.
 * Argumento: JSON con { fuente, condiciones, parte, partes, porGrupo, salida }. Escribe un .f32 y un .json por condición.
 */
import { writeFileSync } from "node:fs";
import { abrirM2, azar, CLASES, conMano, dorados, elegidos, entero, flujo, flujoLento, type Entrada, fuente, intento, type Intento, type Lectura, lector, manifiesto, manoDe, type Rejilla } from "./palabras_motor";

interface Condicion { fps?: number; entrada?: Entrada; segunda?: boolean; error?: "manos" | "mitad" | "inicio"; entero?: boolean; recorte?: boolean; rejilla?: Rejilla }
/** D-PN-13: lo que se mide y los errores a propósito, que van a 30 cuadros por segundo */
export const CONDICIONES: Record<string, Condicion> = {
  entero: { entero: true }, m30: { fps: 30 }, m15: { fps: 15, segunda: true }, m8: { fps: 8 },
  m15_transicion: { fps: 15, entrada: "transicion" }, m15_sin_reposo: { fps: 15, entrada: "nada" },
  // añadidas al armar el banco (D-PN-13.20): el tramo del segmentador sin reposo, como al entrenar, y cuánto pesa la rejilla
  recortado: { entero: true, recorte: true }, m30_sin_rejilla: { fps: 30, rejilla: "identidad" }, m15_guarda: { fps: 15, rejilla: "guarda" }, m8_guarda: { fps: 8, rejilla: "guarda" },
  error_manos: { fps: 30, error: "manos" }, error_mitad: { fps: 30, error: "mitad" }, error_inicio: { fps: 30, error: "inicio" },
};

/** Los mismos intentos siempre: hasta `n` por persona y seña, elegidos con semilla fija. */
export function muestra(items: Intento[], n: number): number[] {
  const g = new Map<string, number[]>();
  items.forEach((it, i) => { const k = `${it.persona}|${it.y}`; g.set(k, [...(g.get(k) ?? []), i]); });
  if (!n) return items.map((_, i) => i);
  return [...g].flatMap(([k, ix]) => { const r = azar(k); return ix.map((i) => [r(), i]).sort((a, b) => a[0] - b[0]).slice(0, n).map((p) => p[1]); }).sort((a, b) => a - b);
}

export default async function main(args: string[]) {
  const a = JSON.parse(args[0]) as { fuente: string; condiciones: string[]; parte: number; partes: number; porGrupo: number; salida: string };
  const F = fuente(a.fuente), L = lector(a.fuente), man = manifiesto(), m2 = await abrirM2();
  const ix = muestra(F.items, a.porGrupo).filter((_, i) => i % a.partes === a.parte), asp = F.w / F.h;
  if (a.parte === 0 && a.fuente === "asl_signs") writeFileSync(`${a.salida}/dorados.json`, JSON.stringify(await dorados(man, m2)));
  for (const c of a.condiciones) {
    const C = CONDICIONES[c], P = new Float32Array(ix.length * CLASES).fill(NaN), filas: unknown[] = [], alt: [number, number[]][] = [];
    for (const [n, i] of ix.entries()) {
      const it = F.items[i], x = L.leer(it), mano = manoDe(x), r = azar(`${it.id}|${c}`);
      let q: Lectura;
      if (C.entero) q = await entero(m2, x, { w: F.w, h: F.h, mano }, C.recorte);
      else {
        const e = C.error, base = e === "inicio" ? x.slice(Math.floor(x.length * 0.4)) : x;
        let cuadros = flujo(base, asp, C.entrada), camara = e === "mitad" ? elegidos(cuadros.length, 15) : elegidos(cuadros.length, C.fps!, r());
        if (it.idx && it.idx.at(-1)! >= it.T) ({ cuadros, camara } = flujoLento(x, it.idx, asp)); else cuadros = camara.map((j) => cuadros[j]);
        q = await intento(man, m2, cuadros, { w: F.w, h: F.h, mano: e === "manos" ? (mano === "left" ? "right" : "left") : mano,
          ts: e === "mitad" ? undefined : camara.map((j) => (j * 1000) / 30), segunda: C.segunda, rejilla: C.rejilla });
      }
      if (q.probs) P.set(q.probs, n * CLASES);
      if (q.alt) alt.push([n, Array.from(q.alt)]);
      filas.push([i, q.estado, q.seg, mano, +(x.filter((f) => !conMano(f)).length / x.length).toFixed(3)]);
    }
    const f = `${a.salida}/${a.fuente}.${c}.${a.parte}`;
    writeFileSync(`${f}.f32`, Buffer.from(P.buffer)); writeFileSync(`${f}.json`, JSON.stringify({ filas, alt }));
  }
  L.cerrar();
}
