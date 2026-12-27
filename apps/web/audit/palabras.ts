/**
 * Una parte del banco de palabras: corre las condiciones pedidas sobre los intentos que le tocan. La lanza `tools/audit/palabras.mjs`, varias a la vez.
 * Argumento: JSON con { fuente, condiciones, parte, partes, porGrupo, salida }. Escribe un .f32 y un .json por condición.
 * Con `modelo`, corre ese ONNX en lugar de M2; con `volcar`, guarda además lo que la app le dio a M2 (`.entradas.f16`, puntos: nunca va a git).
 */
import { writeFileSync } from "node:fs";
import { MIRROR_PERM } from "@signseal/asl-core";
import { abrirM2, ajustes, azar, CLASES, conMano, type Cuadro, dorados, elegidos, entero, flujo, flujoLento, type Entrada, fuente, intento, type Intento, type Lectura, lector, manifiesto, manoDe } from "./palabras_motor";

interface Condicion { fps?: number; entrada?: Entrada; segunda?: boolean; error?: "manos" | "mitad" | "inicio"; entero?: boolean; recorte?: boolean; identidad?: boolean; /** nombre para `ajustes` */ con?: string; quitar?: boolean; espejo?: boolean }
/** D-PN-13: lo que se mide y los errores a propósito, que van a 30 cuadros por segundo */
export const CONDICIONES: Record<string, Condicion> = {
  entero: { entero: true }, m30: { fps: 30 }, m15: { fps: 15, segunda: true }, m8: { fps: 8 },
  m15_transicion: { fps: 15, entrada: "transicion" }, m15_sin_reposo: { fps: 15, entrada: "nada" },
  // añadidas al armar el banco (D-PN-13.20): el tramo del segmentador sin reposo, como al entrenar, y cuánto pesa la rejilla
  recortado: { entero: true, recorte: true }, m30_sin_rejilla: { fps: 30, identidad: true }, m15_guarda: { fps: 15, con: "keep" }, m8_guarda: { fps: 8, con: "keep" },
  // añadida después de ver los primeros resultados: a intentos con la mano siempre a la vista se les quita como le faltó a otro de la misma persona
  m15_mano_quitada: { fps: 15, quitar: true },
  // el mismo intento reflejado y con la otra mano declarada: una persona zurda tiene que obtener lo mismo
  m15_espejo: { fps: 15, espejo: true },
  error_manos: { fps: 30, error: "manos" }, error_mitad: { fps: 30, error: "mitad" }, error_inicio: { fps: 30, error: "inicio" },
};

/** Las de arriba o, para N03, `<cuadros por segundo>-<ajustes>`: `15-keep+wait9`. */
const condicion = (c: string): Condicion => { const m = /^(\d+)-(.+)$/.exec(c); return m ? { fps: +m[1], con: m[2] } : CONDICIONES[c]; };

/** Los mismos intentos siempre: hasta `n` por persona y seña, elegidos con semilla fija. */
export function muestra(items: Intento[], n: number): number[] {
  const g = new Map<string, number[]>();
  items.forEach((it, i) => { const k = `${it.persona}|${it.y}`; g.set(k, [...(g.get(k) ?? []), i]); });
  if (!n) return items.map((_, i) => i);
  return [...g].flatMap(([k, ix]) => { const r = azar(k); return ix.map((i) => [r(), i]).sort((a, b) => a[0] - b[0]).slice(0, n).map((p) => p[1]); }).sort((a, b) => a - b);
}

/** Intentos de menos de 0,5 s: asl-signs los trae ya recortados así, y nadie hace una seña tan rápido (`08_PALABRAS.md`) */
export const CORTO = 15;
/** De otro intento de la misma persona al que le falta la mano en más del 20 % de los cuadros: en cuáles se ve. */
function donantes(items: Intento[], L: ReturnType<typeof lector>) {
  const de = new Map<string, Intento[]>(); for (const it of items) if (it.T >= CORTO) de.set(it.persona, [...(de.get(it.persona) ?? []), it]);
  return (it: Intento, r: () => number): boolean[] | null => {
    const g = de.get(it.persona)!;
    for (let k = 0; k < 60; k++) { const v = L.leer(g[Math.floor(r() * g.length)]).map(conMano); if (v.filter((s) => !s).length > 0.2 * v.length) return v; }
    return null;
  };
}

const espejo = (f: Cuadro): Cuadro => { const g = new Float32Array(f.length); MIRROR_PERM.forEach((o, k) => { g.set(f.subarray(o * 4, o * 4 + 4), k * 4); g[k * 4] = 1 - g[k * 4]; }); return g; };

export default async function main(args: string[]) {
  const a = JSON.parse(args[0]) as { fuente: string; condiciones: string[]; parte: number; partes: number; porGrupo: number; salida: string; mitad?: Intento["mitad"]; modelo?: string; volcar?: boolean };
  const F = fuente(a.fuente), L = lector(a.fuente), man = manifiesto(), m2 = await abrirM2(a.modelo);
  const ix = muestra(F.items, a.porGrupo).filter((i) => !a.mitad || F.items[i].mitad === a.mitad).filter((_, i) => i % a.partes === a.parte), asp = F.w / F.h;
  if (a.parte === 0 && a.fuente === "asl_signs" && !a.mitad) writeFileSync(`${a.salida}/dorados.json`, JSON.stringify(await dorados(man, m2)));
  for (const c of a.condiciones) {
    const C = condicion(c), P = new Float32Array(ix.length * CLASES).fill(NaN), filas: unknown[] = [], alt: [number, number[]][] = [], entradas: { largo: number; x: Float16Array }[] = [];
    const aj = ajustes(C.con ?? "antes"), donante = C.quitar ? donantes(F.items, L) : null;
    for (const [n, i] of ix.entries()) {
      const it = F.items[i], x = C.espejo ? L.leer(it).map(espejo) : L.leer(it), mano = manoDe(x), r = azar(`${it.id}|${C.fps && C.fps < 30 ? `m${C.fps}` : c}`), falta = x.filter((f) => !conMano(f)).length / x.length;
      if (donante) {
        const m = it.T >= CORTO && falta <= 0.05 ? donante(it, azar(`${it.id}|donante`)) : null;
        if (!m) continue;
        x.forEach((f, t) => { if (!m[Math.floor((t * m.length) / x.length)]) f.fill(NaN, 0, 42 * 4); });
      }
      let q: Lectura, entrada: { largo: number; x: Float16Array } | null = null;
      if (C.entero) q = await entero(m2, x, { w: F.w, h: F.h, mano }, C.recorte);
      else {
        const e = C.error, base = e === "inicio" ? x.slice(Math.floor(x.length * 0.4)) : x;
        let cuadros = flujo(base, asp, C.entrada), camara = e === "mitad" ? elegidos(cuadros.length, 15) : elegidos(cuadros.length, C.fps!, r());
        if (it.idx && it.idx.at(-1)! >= it.T) ({ cuadros, camara } = flujoLento(x, it.idx, asp)); else cuadros = camara.map((j) => cuadros[j]);
        q = await intento(man, m2, cuadros, { w: F.w, h: F.h, mano: e === "manos" ? (mano === "left" ? "right" : "left") : mano,
          ts: e === "mitad" ? undefined : camara.map((j) => (j * 1000) / 30), segunda: C.segunda, identidad: C.identidad, ajustes: C.con ? aj : undefined,
          anotar: a.volcar ? (f, v) => { const largo = v.reduce((s, z) => s + z, 0); entrada = { largo, x: Float16Array.from(f.subarray(0, largo * 174 * 3)) }; } : undefined });
      }
      if (a.volcar) entradas.push(q.probs && entrada ? entrada : { largo: 0, x: new Float16Array(0) });
      if (q.probs) P.set(q.probs, n * CLASES);
      if (q.alt) alt.push([n, Array.from(q.alt)]);
      filas.push([i, q.estado, q.seg, mano, +(donante ? x.filter((f) => !conMano(f)).length / x.length : falta).toFixed(3), n]);
    }
    const f = `${a.salida}/${a.fuente}.${c}.${a.parte}`;
    writeFileSync(`${f}.f32`, Buffer.from(P.buffer)); writeFileSync(`${f}.json`, JSON.stringify({ filas, alt }));
    if (a.volcar) { writeFileSync(`${f}.entradas.f16`, Buffer.concat(entradas.map((e) => Buffer.from(e.x.buffer)))); writeFileSync(`${f}.entradas.txt`, entradas.map((e) => e.largo).join(",")); }
  }
  L.cerrar();
}
