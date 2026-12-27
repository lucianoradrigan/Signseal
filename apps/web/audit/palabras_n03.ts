/**
 * N03 (D-PN-14): compara ajustes del motor de palabras contra la app hasta N02, con los mismos intentos. Uso, después de correr las condiciones con `tools/audit/palabras.mjs --n03`:
 *   node tools/audit/cargador.mjs palabras_n03.ts comparar <elige|comprueba> 15-keep,15-keep+wait9 [base]      contra 15-antes, o la base que se diga
 *   node tools/audit/cargador.mjs palabras_n03.ts reglas <elige> 15-keep                                      familias de la regla de verificación
 *   node tools/audit/cargador.mjs palabras_n03.ts imagen <mitad> c50:15-keep c30:15-keep,c10:15-keep          extracciones de palabras_cerca.py, con los mismos videos
 *   node tools/audit/cargador.mjs palabras_n03.ts tabla <mitad> keep,rescue3 [popsign]                        cada cambio solo y sus combinaciones, con y sin la regla nueva
 *   node tools/audit/cargador.mjs palabras_n03.ts informe docs/audit/palabras_n03.json [cuadros.jsonl]       todo lo anterior en un JSON
 *   node tools/audit/cargador.mjs palabras_n03.ts avisos <mitad>                                              en cuántos videos avisa la app del encuadre
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { roomIssue } from "@signseal/vision";
import { roomTracker } from "@/lib/useWords";
import { CORTO } from "./palabras";
import { aceptaCualquiera, aceptaParecidas, acierta, type Fila, hoy, media, parecidas, type Regla, type Valor } from "./palabras_medidas";
import { conMano, fuente, lector, NADA } from "./palabras_motor";
import { type Extra, leer } from "./palabras_resumen";

const OUT = path.resolve(process.env.SIGNSEAL_WEB ?? ".", "../../tools/audit/out/palabras");
export const pc = (v: Valor) => `${(v.v * 100).toFixed(1)} [${v.ic.map((x) => (x * 100).toFixed(1)).join(" a ")}]`;
const n1 = (x: number) => (x * 100).toFixed(2).padStart(6);

/** Las parecidas de cada mitad salen de la otra, como en N02 y con la app de N02: son las mismas para todas las condiciones. */
const cache: Record<string, number[][]> = {};
export function lasParecidas(mitad: string): (f: Fila) => number[] {
  cache[mitad] ??= parecidas(leer(path.join(OUT, "completo"), "asl_signs", "m15").filter((f) => f.mitad !== mitad));
  return (f) => cache[mitad][f.y];
}

export interface Comparada { acierto: Valor; largos: Valor; parecidas: Valor; cualquiera: Valor; peor: { y: number; n: number; dif: number }; v: number; sin_sena: number }
export function comparar(a: Extra[], b: Extra[], par: (f: Fila) => number[], src: string, regla: Regla = hoy): Comparada {
  const F = fuente(src).items, largo = (f: Fila) => F[f.i].T >= CORTO, A = new Map(a.map((f) => [f.i, f]));
  const dif = (x: Extra[], de: (f: Fila, r: Regla) => number) => media(x.filter((f) => A.has(f.i)).map((f) => ({ persona: f.persona, x: de(f, regla) - de(A.get(f.i)!, hoy) })));
  const g = new Map<number, number[]>(); for (const f of b) g.set(f.y, [...(g.get(f.y) ?? []), acierta(f, regla) - acierta(A.get(f.i)!)]);
  const peor = [...g].filter(([, v]) => v.length >= 10).map(([y, v]) => ({ y, n: v.length, dif: v.reduce((s, x) => s + x, 0) / v.length })).sort((x, y) => x.dif - y.dif)[0];
  return { acierto: dif(b, acierta), largos: dif(b.filter(largo), acierta), parecidas: dif(b, (f, r) => aceptaParecidas(f, par, r)), cualquiera: dif(b, aceptaCualquiera), peor,
    v: b.reduce((s, f) => s + acierta(f, regla), 0) / b.length, sin_sena: b.filter((f) => f.estado === "sin_sena").length / b.length };
}

/** Manos que aparecen donde no puede haber ninguna seña: la muñeca de la pose, más de un ancho de hombros por debajo de ellos. Y cuántos cuadros quedan sin mano. */
function manosDe(src: string, mitad: string) {
  const F = fuente(src), L = lector(src), a = F.w / F.h; let abajo = 0, falsas = 0, n = 0, sin = 0;
  for (const it of F.items) if (it.mitad === mitad) for (const f of L.leer(it)) {
    n++; if (!conMano(f)) sin++;
    const l = 53 * 4, r = 54 * 4, suelo = (f[l + 1] + f[r + 1]) / 2 + Math.hypot((f[l] - f[r]) * a, f[l + 1] - f[r + 1]);
    for (const [m, mano] of [[57, 0], [58, 21]]) if (f[m * 4 + 1] > suelo) { abajo++; if (f[mano * 4] === f[mano * 4]) falsas++; }
  }
  L.cerrar(); return { sin: sin / n, abajo, falsas };
}
function imagen(mitad: string, base: string, lista: string): Record<string, unknown> {
  const dir = path.join(OUT, `n03_${mitad}`), de = (x: string) => { const [c, cond] = x.split(":"), src = c.startsWith("pop") ? c : `n03_${c}_${mitad}`; return { src, f: leer(dir, src, cond), it: fuente(src).items }; };
  const nombre = (x: string) => { const { src } = de(x), m = manosDe(src, mitad); return `sin mano ${(m.sin * 100).toFixed(1)} %  manos en reposo ${m.falsas}/${m.abajo}`; }, out: Record<string, unknown> = {};
  const A = de(base), porId = new Map(A.f.map((f) => [A.it[f.i].id, f])); console.log(`${base}: ${pc(media(A.f.map((f) => ({ persona: f.persona, x: acierta(f) }))))} n = ${A.f.length}  ${nombre(base)}`);
  for (const x of lista.split(",")) {
    const B = de(x), par = B.f.map((f) => ({ f, a: porId.get(B.it[f.i].id) })).filter((q) => q.a), d = media(par.map(({ f, a }) => ({ persona: f.persona, x: acierta(f) - acierta(a!) }))), igual = media(par.map(({ a }) => ({ persona: a!.persona, x: acierta(a!) })));
    const gana = par.filter(({ f, a }) => acierta(f) > acierta(a!)).length, pierde = par.filter(({ f, a }) => acierta(f) < acierta(a!)).length;
    out[`${base} → ${x}`] = { de: igual.v, dif: d, gana, pierde, sin_mano: [manosDe(de(base).src, mitad).sin, manosDe(B.src, mitad).sin] };
    console.log(x.padEnd(28), `de ${(igual.v * 100).toFixed(1)} a ${((igual.v + d.v) * 100).toFixed(1)}  dif ${pc(d)}  n = ${par.length}  +${gana} −${pierde}`.padEnd(70), `cualq. ${n1(media(par.map(({ f, a }) => ({ persona: f.persona, x: aceptaCualquiera(f) - aceptaCualquiera(a!) }))).v)}  ${nombre(x)}`);
  }
  return out;
}

/** Avisos de encuadre de la app sobre videos enteros: en cuántos sale alguno (D-PN-14, "Decir qué corregir"). */
function avisos(mitad: string) {
  const out: Record<string, { n: number; con_aviso: number }> = {};
  for (const src of ["pop_corrida", "pop_baja", "pop_d30", "pop_d20", "pop_d13", "popsign"]) {
    const F = fuente(src), L = lector(src), n: Record<string, number> = {}; let t = 0;
    for (const it of F.items) if (it.mitad === mitad) { const ve = roomTracker(), dichos = new Set(L.leer(it).map((f) => ve({ room: roomIssue(f, F.w, F.h) }))); t++; for (const d of dichos) if (d) n[d] = (n[d] ?? 0) + 1; if (dichos.size > 1 || !dichos.has(null)) n.alguno = (n.alguno ?? 0) + 1; }
    L.cerrar(); out[src] = { n: t, con_aviso: (n.alguno ?? 0) / t }; console.log(src.padEnd(14), `n = ${t}  con aviso ${(((n.alguno ?? 0) / t) * 100).toFixed(1)} %`, JSON.stringify(n));
  }
  return out;
}

/** La regla que se eligió y no pasó la comprobación (D-PN-14.16 y .21): además de la primera, la seña pedida con p ≥ 0,15 si NADA no la supera. */
export const conRegla: Regla = (p, o) => hoy(p, o) || (p[o] >= 0.15 && p[o] >= p[NADA]);
/**
 * Todo junto: cada cambio solo y sus combinaciones, contra la app hasta N02, y si cumple D-PN-13.12 y .13. `cambios`: los del motor, separados por comas; la regla no cambia ningún punto,
 * así que se aplica a las mismas lecturas.
 */
function tabla(mitad: string, cambios: string, src: string) {
  const dir = path.join(OUT, `n03_${mitad}`), par = lasParecidas(mitad), partes = cambios.split(","), sub = partes.reduce<string[][]>((a, c) => [...a, ...a.map((x) => [...x, c])], [[]]), out: Record<string, unknown> = {};
  for (const fps of src === "asl_signs" ? [15, 30, 8] : [15]) {
    const B = leer(dir, src, `${fps}-antes`);
    for (const regla of [false, true]) for (const x of sub) {
      if (!x.length && !regla) continue;
      const r = comparar(B, leer(dir, src, `${fps}-${x.join("+") || "antes"}`), par, src, regla ? conRegla : hoy), nombre = [...x, ...(regla ? ["regla"] : [])].join("+");
      const cumple = { acierto: r.acierto.v > 0 && r.acierto.ic[0] > 0, largos: r.largos.v > 0 && r.largos.ic[0] > 0, equivocadas: r.parecidas.v <= 0.01 && r.cualquiera.v <= 0.01, sena: r.peor?.dif >= -0.15 };
      out[`${fps} ${nombre}`] = r;
      console.log(`${fps}`.padStart(2), nombre.padEnd(28), `${(r.v * 100).toFixed(1)}  dif ${pc(r.acierto)} (${Object.values(r.acierto.personas).map((v) => (v * 100).toFixed(1)).join("/")})`.padEnd(48), `largos ${pc(r.largos)}`.padEnd(27), `parecidas ${n1(r.parecidas.v)} cualq. ${n1(r.cualquiera.v)} peor seña ${((r.peor?.dif ?? NaN) * 100).toFixed(0)}`,
        fps === 15 && src === "asl_signs" ? (Object.values(cumple).every(Boolean) ? "CUMPLE" : `NO: ${Object.entries(cumple).filter(([, v]) => !v).map(([k]) => k)}`) : r.acierto.v >= -0.01 ? "no baja" : "NO: baja más de 1");
    }
  }
  return out;
}

/** Todas las cifras de N03 en un JSON, sin puntos ni imágenes. Las corridas de cada cosa están en `tools/audit/out/palabras/n03_*`. */
function informe(salida: string, fps?: string) {
  const red = (_: string, v: unknown) => (typeof v === "number" ? +v.toFixed(4) : v), hay = (m: string, src: string) => existsSync(path.join(OUT, `n03_${m}`)) && readdirSync(path.join(OUT, `n03_${m}`)).some((f) => f.startsWith(`${src}.`));
  const R: Record<string, unknown> = { criterios: "D-PN-14", aviso: "En validación, con 2 personas por mitad en asl-signs y 4 en PopSign: el intervalo del 95 % es casi el rango entre ellas. `regla` no se adoptó." };
  for (const m of ["elige", "comprueba"]) {
    const vistas = { "c50:15-antes": ["uno30:30-antes", "dos30:30-antes"], "c50:15-keep+rescue3": ["c30:15-keep+rescue3", "c10:15-keep+rescue3", "uno30:30-keep+rescue3", "dos30:30-keep+rescue3"],
      "lejos20:15-keep+rescue3": ["lejos20_cerca:15-keep+rescue3", "lejos20_cerca_hd:15-keep+rescue3"], "lejos13:15-keep+rescue3": ["lejos13_cerca:15-keep+rescue3", "lejos13_cerca_hd:15-keep+rescue3"] };
    const img = Object.assign({}, ...Object.entries(vistas).filter(([b]) => hay(m, `n03_${b.split(":")[0]}_${m}`)).map(([b, l]) => { const q = l.filter((x) => hay(m, `n03_${x.split(":")[0]}_${m}`)); return q.length ? imagen(m, b, q.join(",")) : {}; }));
    const B = leer(path.join(OUT, `n03_${m}`), "asl_signs", "15-antes");
    R[m] = { antes_15: media(B.map((f) => ({ persona: f.persona, x: acierta(f) }))), asl_signs: tabla(m, "keep,rescue3", "asl_signs"), popsign: tabla(m, "keep,rescue3", "popsign"), con_imagen: img, avisos: avisos(m) };
  }
  // opciones descartadas al elegir: se midieron con un motor que las tenía y que no llegó a ningún commit
  const dir = path.join(OUT, "n03_elige"), par = lasParecidas("elige"), sueltas = readdirSync(dir).filter((f) => /^asl_signs\.15-.*\.0\.json$/.test(f)).map((f) => f.slice("asl_signs.".length, -".0.json".length)).filter((c) => /short|wait|fill|rescue5/.test(c));
  R.descartadas_al_elegir = Object.fromEntries(sueltas.map((c) => { const base = c.replace(/\+?(short|wait\d+|fill\d+|rescue5)/, "").replace("15-+", "15-").replace(/-$/, "-antes"); return [c, { contra: base, ...comparar(leer(dir, "asl_signs", base), leer(dir, "asl_signs", c), par, "asl_signs") }]; }));
  // dos procesos de visión: de los cuadros por segundo medidos antes a los medidos después, con y sin tarjeta gráfica
  const dc = path.join(OUT, "n03_comprueba"), pc2 = lasParecidas("comprueba");
  R.de_antes_a_despues = Object.fromEntries([[17, 25], [8, 12]].map(([a, b]) => [`${a} → ${b}`, comparar(leer(dc, "asl_signs", `${a}-keep+rescue3`), leer(dc, "asl_signs", `${b}-keep+rescue3`), pc2, "asl_signs")]));
  if (fps) R.cuadros_por_segundo = readFileSync(fps, "utf8").trim().split("\n").map((l) => JSON.parse(l));
  writeFileSync(salida, JSON.stringify(R, red, 1) + "\n");
}

export default async function main([modo, mitad, lista, base = "15-antes", src = "asl_signs"]: string[]) {
  if (modo === "informe") return informe(mitad, lista);
  if (modo === "imagen") return void imagen(mitad, lista, base);
  if (modo === "avisos") return void avisos(mitad);
  if (modo === "tabla") return void tabla(mitad, lista, base === "15-antes" ? "asl_signs" : base);
  const dir = path.join(OUT, `n03_${mitad}`), de = (c: string) => leer(dir, src, c), par = lasParecidas(mitad), B = de(base);
  if (modo === "comparar") {
    console.log(`${src}, mitad ${mitad}, contra ${base} (${pc(media(B.map((f) => ({ persona: f.persona, x: acierta(f) }))))}, n = ${B.length})`);
    for (const c of lista.split(",")) {
      const r = comparar(B, de(c), par, src), ps = Object.values(r.acierto.personas).map((x) => (x * 100).toFixed(1)).join("/");
      console.log(c.padEnd(34), `acierto ${(r.v * 100).toFixed(1)}  dif ${pc(r.acierto)} (${ps})`.padEnd(58), `largos ${pc(r.largos)}`.padEnd(28), `parecidas ${n1(r.parecidas.v)}  cualq. ${n1(r.cualquiera.v)}  peor seña ${(r.peor?.dif * 100).toFixed(0)}  sin seña ${(r.sin_sena * 100).toFixed(1)}`);
    }
    return;
  }
  // familias de la regla, con NADA de rival o sin contarla. Primero solo las medias; los intervalos, para las que caben en el presupuesto
  const F = fuente(src).items, A = new Map(B.map((f) => [f.i, acierta(f)])), P = [0.02, 0.03, 0.05, 0.07, 0.1, 0.15, 0.2, 0.25, 0.3, 0.4], Q = [0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9];
  const familia = [true, false].flatMap((con) => [
    ...[2, 3, 5].flatMap((rk) => P.map((t) => ({ nombre: `entre ${rk}, p ≥ ${t}, ${con ? "con" : "sin"} NADA`, vale: (p: number, r: number, _m: number, nada: number) => p >= t && r + (con && nada > p ? 1 : 0) <= rk }))),
    ...Q.flatMap((q) => [0.02, 0.05, 0.1].map((t) => ({ nombre: `≥ ${q} de la primera, p ≥ ${t}, ${con ? "con" : "sin"} NADA`, vale: (p: number, _r: number, m: number, nada: number) => p >= t && p >= q * (con ? Math.max(m, nada) : m) })))]);
  for (const c of lista.split(",")) {
    const filas = de(c), sum = familia.map(() => ({ a: new Map<string, [number, number, number]>(), l: [0, 0], par: 0, cual: 0 }));
    for (const f of filas) {
      const antes = A.get(f.i)!, largo = F[f.i].T >= CORTO, ps = par(f); if (largo) for (const s of sum) s.l[1]++;
      const orden = f.probs ? [...Array(NADA).keys()].sort((x, y) => f.probs![y] - f.probs![x]) : [], nada = f.probs?.[NADA] ?? 0, m = f.probs ? f.probs[orden[0]] : 0;
      const n = familia.map(() => [0, 0, 0]);
      // solo las primeras pueden valer con alguna regla: p mínima 0,02
      for (let r = 0; r < orden.length && f.probs![orden[r]] >= 0.02; r++) {
        const o = orden[r], p = f.probs![o], ya = hoy(f.probs!, o), es = o === f.y ? 0 : ps.includes(o) ? 1 : 2;
        familia.forEach((g, k) => { if (ya || g.vale(p, r + 1, m, nada)) { n[k][es]++; } });
      }
      sum.forEach((s, k) => { const d = n[k][0] - antes, x = s.a.get(f.persona) ?? [0, 0, 0]; x[0] += d; x[1]++; s.a.set(f.persona, x); if (largo) s.l[0] += d; if (ps.length) s.par += n[k][1] / ps.length; s.cual += (n[k][1] + n[k][2]) / (NADA - 1); });
    }
    const pB = media(B.map((f) => ({ persona: f.persona, x: aceptaParecidas(f, par, hoy) }))).v, cB = media(B.map((f) => ({ persona: f.persona, x: aceptaCualquiera(f, hoy) }))).v;
    const t = sum.map((s, k) => ({ nombre: familia[k].nombre, dif: [...s.a.values()].reduce((x, v) => x + v[0], 0) / filas.length, ps: [...s.a.values()].map((v) => ((v[0] / v[1]) * 100).toFixed(1)).join("/"), l: s.l[0] / s.l[1], par: s.par / filas.length - pB, cual: s.cual / filas.length - cB }));
    const r0 = comparar(B, filas, par, src); console.log(`\n${c}: con la regla de hoy ${pc(r0.acierto)} · parecidas ${n1(r0.parecidas.v)}`);
    for (const x of t.filter((x) => x.par <= +(process.env.TOPE ?? 0.005) && x.cual <= 0.005).sort((x, y) => y.dif - x.dif).slice(0, 14)) console.log(x.nombre.padEnd(44), `dif ${(x.dif * 100).toFixed(1)} (${x.ps})`.padEnd(24), `largos ${(x.l * 100).toFixed(1)}`.padEnd(14), `parecidas ${n1(x.par)}  cualq. ${n1(x.cual)}`);
  }
}
