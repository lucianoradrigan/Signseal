/**
 * Dos comprobaciones del banco de palabras (D-PN-13.16 y .19). Uso: node tools/audit/cargador.mjs palabras_comprobar.ts navegador <carpeta> | fases <parte> <partes> <carpeta> | juntar <carpetas de navegador…> <carpeta de fases> <json>
 *   navegador  repite en Node, cuadro a cuadro, lo que Chromium procesó (tools/audit/palabras_navegador.mjs) y lo compara con lo que dijo la app;
 *              y otra vez con los puntos de Python del mismo video, a las mismas horas
 *   fases      el mismo intento con distintos cuadros de la cámara: 20 fases por video de PopSign y 8 por intento de asl-signs, a 15 y a 8 por segundo
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { muestra } from "./palabras";
import { hoy } from "./palabras_medidas";
import { abrirM2, azar, elegidos, flujo, fuente, intento, type Lectura, lector, manifiesto, manoDe } from "./palabras_motor";

interface DelNavegador { nombre: string; tipo: string; id: string; y: number; persona: string; w: number; h: number; cuadros: number; fps: number; vision_ms: number; decision_ms: number | null; resultado: string; segmento: [number, number, number] | null; probs: number[] | null }
/** el video de BOOK de las E2E, el de R5 */
const BOOK = "4a.7002-book-2022_12_18_22_49_13.287-0";
const arg = (p: ArrayLike<number>) => { let b = 0; for (let i = 1; i < p.length; i++) if (p[i] > p[b]) b = i; return b; };
const cual = (q: Lectura) => (q.probs ? arg(q.probs) : -1), r3 = (x: number) => +x.toFixed(3);

async function navegador(dir: string) {
  const j = JSON.parse(readFileSync(path.join(dir, "intentos.json"), "utf8")) as { intentos: DelNavegador[] }, man = manifiesto(), m2 = await abrirM2();
  const F = fuente("pop_d30"), L = lector("pop_d30"), de = new Map(F.items.map((x) => [x.id, x])), filas = [];
  for (const v of j.intentos) {
    const b = readFileSync(path.join(dir, `${v.nombre}.f32`)), a = new Float32Array(b.buffer, b.byteOffset, b.length / 4), n = a.length / 529;
    const ts = Array.from({ length: n }, (_, i) => a[i * 529]), x = ts.map((_, i) => a.slice(i * 529 + 1, (i + 1) * 529)), o = { w: v.w, h: v.h, mano: "right" as const, objetivo: v.y };
    const q = await intento(man, m2, x, { ...o, ts }), dif = q.probs && v.probs ? Math.max(...q.probs.map((p, i) => Math.abs(p - v.probs![i]))) : null;
    const it = de.get(v.id); let python: number | null = null;
    if (v.tipo === "video" && it) {                    // los puntos de Python del mismo cuadro; pasado el final, negro
      const y = L.leer(it), k = ts.map((t) => Math.round((t * 30) / 1000)), q2 = await intento(man, m2, k.map((i) => y[i] ?? new Float32Array(528).fill(NaN)), { ...o, ts }); python = cual(q2);
    }
    filas.push({ nombre: v.nombre, tipo: v.tipo, y: v.y, persona: v.persona, fps: r3(v.fps), vision_ms: r3(v.vision_ms), decision_ms: v.decision_ms, app: v.probs ? arg(v.probs) : -1, resultado: v.resultado, acierto: v.resultado === "correcto",
      banco: cual(q), mismo_segmento: JSON.stringify(q.seg) === JSON.stringify(v.segmento?.slice(0, 2) ?? null), dif, python });
  }
  writeFileSync(path.join(dir, "comparado.json"), JSON.stringify({ ...j, intentos: undefined, filas }));
}

async function fases(parte: number, partes: number, dir: string) {
  const man = manifiesto(), m2 = await abrirM2(), out = [];
  for (const [src, porGrupo, N] of [["popsign", -1, 20], ["pop_d30", 0, 20], ["asl_signs", 1, 8]] as const) {
    const F = fuente(src), L = lector(src), cuales = src === "popsign" ? F.items.flatMap((x, i) => (x.id.endsWith(BOOK) ? [i] : [])) : muestra(F.items, porGrupo);
    for (const i of cuales.filter((_, k) => k % partes === parte)) {
      const it = F.items[i], x = L.leer(it), todo = flujo(x, F.w / F.h), mano = manoDe(x);
      for (const fps of [15, 8]) {
        const r = azar(`${it.id}|fases|${fps}`), r0: number[] = [], ok: boolean[] = [];
        for (let k = 0; k < N; k++) {
          const c = elegidos(todo.length, fps, (k + r()) / N), q = await intento(man, m2, c.map((z) => todo[z]), { w: F.w, h: F.h, mano, ts: c.map((z) => (z * 1000) / 30) });
          r0.push(cual(q)); ok.push(q.probs !== null && hoy(q.probs, it.y));
        }
        out.push({ src, id: it.id, persona: it.persona, T: it.T, fps, dice: r0, ok });
      }
    }
    L.cerrar();
  }
  writeFileSync(path.join(dir, `fases.${parte}.json`), JSON.stringify(out));
}

function juntar(dirs: string[], dirFases: string, salida: string) {
  const nav: Record<string, unknown> = {}, med = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s.length ? r3(s[s.length >> 1]) : null; };
  for (const d of dirs.filter((x) => existsSync(path.join(x, "comparado.json")))) {
    const j = JSON.parse(readFileSync(path.join(d, "comparado.json"), "utf8")), f = j.filas as any[], v = f.filter((x) => x.tipo === "video"), frac = (a: any[], c: (x: any) => boolean) => `${a.filter(c).length} de ${a.length}`;
    nav[path.basename(d)] = { chromium: j.chromium, carga_media: j.carga.map(r3), vision: j.info.vision, intentos: f.length, videos: v.length, fps: med(f.map((x) => x.fps)), holistic_ms: med(f.map((x) => x.vision_ms)), decision_ms: { mediana: med(f.flatMap((x) => (x.decision_ms && x.app >= 0 ? [x.decision_ms] : []))), maxima: Math.max(...f.flatMap((x) => (x.app >= 0 ? [r3(x.decision_ms)] : []))) },
      banco_repite_a_la_app: { misma_respuesta: frac(f, (x) => x.app === x.banco), mismo_segmento: frac(f, (x) => x.mismo_segmento), mayor_diferencia_de_probabilidad: Math.max(...f.map((x) => x.dif ?? 0)) },
      con_puntos_de_python: { misma_respuesta: frac(v, (x) => x.app === x.python), aciertos_app: frac(v, (x) => x.acierto), aciertos_python: frac(v, (x) => x.python === x.y) },
      r5_book: f.filter((x) => x.tipo !== "video").length < 4 ? undefined : Object.fromEntries(["bucle_inicio", "bucle_fase"].map((t) => { const g = f.filter((x) => x.tipo === t), c: Record<string, number> = {}; for (const x of g) c[x.resultado] = (c[x.resultado] ?? 0) + 1; return [t, { ...c, respuestas_distintas: new Set(g.map((x) => x.app)).size }]; })) };
  }
  const todas = readdirSync(dirFases).filter((x) => x.startsWith("fases.")).flatMap((x) => JSON.parse(readFileSync(path.join(dirFases, x), "utf8")) as { src: string; id: string; T: number; fps: number; dice: number[]; ok: boolean[] }[]);
  const estab = (g: typeof todas) => { const p = g.map((x) => x.ok.filter(Boolean).length / x.ok.length); return { intentos: g.length, siempre_acierta: r3(p.filter((x) => x === 1).length / p.length), nunca_acierta: r3(p.filter((x) => x === 0).length / p.length), a_veces: r3(p.filter((x) => x > 0 && x < 1).length / p.length),
    dos_corridas_no_coinciden: r3(p.reduce((s, x, i) => s + (2 * x * (1 - x) * g[i].ok.length) / (g[i].ok.length - 1), 0) / p.length) }; };
  const R = { criterios: "D-PN-13.16 y .19", navegador: nav, fases: Object.fromEntries(["pop_d30", "asl_signs"].map((s) => [s, Object.fromEntries([15, 8].map((f) => { const g = todas.filter((x) => x.src === s && x.fps === f); return [f, s === "asl_signs" ? { todos: estab(g), desde_medio_segundo: estab(g.filter((x) => x.T >= 15)) } : estab(g)]; }))])),
    book_en_el_banco: Object.fromEntries(todas.filter((x) => x.src === "popsign").map((x) => [x.fps, { aciertos: `${x.ok.filter(Boolean).length} de ${x.ok.length}`, respuestas_distintas: new Set(x.dice).size }])) };
  writeFileSync(salida, JSON.stringify(R, null, 1)); console.log(JSON.stringify(R, null, 1));
}

export default async function main([modo, ...a]: string[]) {
  if (modo === "navegador") await navegador(a[0]); else if (modo === "fases") await fases(+a[0], +a[1], a[2]); else juntar(a.slice(0, -2), a.at(-2)!, a.at(-1)!);
}
