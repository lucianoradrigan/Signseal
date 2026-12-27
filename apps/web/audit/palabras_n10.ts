/**
 * N10 (D-PN-21): el modelo candidato contra M2, los dos con la app de hoy (`keep+rescue3`) y los mismos intentos. Antes, por semilla s y mitad m:
 *   node tools/audit/palabras.mjs --n03 <m> --solo 15-keep+rescue3,30-keep+rescue3,8-keep+rescue3 --modelo <onnx> --carpeta n10_<m>_s<s>      y con --fuente popsign, a 15
 *   node tools/audit/cargador.mjs palabras_n10.ts comparar comprueba            imprime si se cumple cada punto
 *   node tools/audit/cargador.mjs palabras_n10.ts informe docs/audit/palabras_n10.json
 * Las lecturas de M2 son las de N03 (`n03_<m>`): el control de `modelo_control` comprueba que volver a leerlas da lo mismo.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { acierta, aceptaParecidas, type Fila, media, medidas, parecidas, type Valor } from "./palabras_medidas";
import { comparar, type Comparada, lasParecidas, pc } from "./palabras_n03";
import { manifiesto, PAQUETE } from "./palabras_motor";
import { type Extra, leer } from "./palabras_resumen";

const OUT = path.resolve(process.env.SIGNSEAL_WEB ?? ".", "../../tools/audit/out/palabras"), APP = "keep+rescue3", SEMILLAS = [0, 1, 2];
const dir = (m: string, s?: number) => path.join(OUT, s === undefined ? `n03_${m}` : `n10_${m}_s${s}`);
const n1 = (x: number) => (x * 100).toFixed(2).padStart(6);

export interface Punto { que: string; cumple: boolean; detalle: string }
/** D-PN-21.12 a .14 sobre la semilla que se entrega y las otras dos */
export function veredicto(r: Record<string, Comparada>, propias: Valor, otras: Valor[]): Punto[] {
  const a = r["15"], sube = (v: Valor) => v.v > 0 && v.ic[0] > 0;
  return [
    { que: "sube a 15", cumple: sube(a.acierto), detalle: pc(a.acierto) }, { que: "sube en los intentos de 0,5 s o más", cumple: sube(a.largos), detalle: pc(a.largos) },
    { que: "parecidas (las de M2), +1 como mucho", cumple: a.parecidas.v <= 0.01, detalle: pc(a.parecidas) }, { que: "parecidas (las del candidato), +1 como mucho", cumple: propias.v <= 0.01, detalle: pc(propias) },
    { que: "cualquier otra seña, +1 como mucho", cumple: a.cualquiera.v <= 0.01, detalle: pc(a.cualquiera) }, { que: "ninguna seña con 10 intentos o más pierde más de 15", cumple: a.peor.dif >= -0.15, detalle: `${(a.peor.dif * 100).toFixed(1)} (seña ${a.peor.y}, ${a.peor.n} intentos)` },
    ...["30", "8", "popsign"].map((c) => ({ que: `a ${c} no baja más de 1`, cumple: r[c].acierto.v >= -0.01, detalle: pc(r[c].acierto) })),
    { que: "las otras dos semillas también suben a 15", cumple: otras.length === 2 && otras.every((v) => v.v > 0), detalle: otras.map(pc).join(" · ") },
  ];
}

function medir(m: string) {
  const par = lasParecidas(m), otra = m === "elige" ? "comprueba" : "elige", M2 = (src: string, fps: string) => leer(dir(m), src, `${fps}-${APP}`);
  const dif22 = new Set((JSON.parse(readFileSync(path.join(PAQUETE, "datos/limitaciones.json"), "utf8")) as { sign_id: string }[]).map((x) => (manifiesto().modelos.m2_palabras_v4.classes as string[]).indexOf(x.sign_id)));
  const base = { "15": M2("asl_signs", "15"), "30": M2("asl_signs", "30"), "8": M2("asl_signs", "8"), popsign: M2("popsign", "15") } as Record<string, Extra[]>;
  // top-1 y top-5 entre las 205, con promedio por seña (§4.1)
  const tops = (f: Extra[]) => { const x = medidas(f, par); return { top1: x.top1, top5: x.top5 }; };
  const semillas = SEMILLAS.filter((s) => existsSync(dir(m, s))).map((s) => {
    const C = { "15": leer(dir(m, s), "asl_signs", `15-${APP}`), "30": leer(dir(m, s), "asl_signs", `30-${APP}`), "8": leer(dir(m, s), "asl_signs", `8-${APP}`), popsign: leer(dir(m, s), "popsign", `15-${APP}`) } as Record<string, Extra[]>;
    const r = Object.fromEntries(Object.keys(C).filter((k) => C[k].length).map((k) => [k, comparar(base[k], C[k], par, k === "popsign" ? "popsign" : "asl_signs")]));
    // las que confunde el propio candidato, sacadas de la otra mitad: ahí no se midió a nadie de esta
    const suya = existsSync(dir(otra, s)) ? parecidas(leer(dir(otra, s), "asl_signs", `15-${APP}`)) : null, A = new Map(base["15"].map((f) => [f.i, f]));
    const lista = (f: Fila) => suya![f.y], propias = suya && media(C["15"].map((f) => ({ persona: f.persona, x: aceptaParecidas(f, lista) - aceptaParecidas(A.get(f.i)!, lista) })));
    const corte = (de: (f: Extra) => boolean) => media(C["15"].filter(de).map((f) => ({ persona: f.persona, x: acierta(f) - acierta(A.get(f.i)!) })));
    return { semilla: s, ...r, propias, tops: tops(C["15"]), cortes: { izquierda: corte((f) => f.mano === "left"), derecha: corte((f) => f.mano === "right"), las_22: corte((f) => dif22.has(f.y)), las_demas: corte((f) => !dif22.has(f.y)), mano_vista: corte((f) => f.sinMano <= 0.2), mano_perdida: corte((f) => f.sinMano > 0.2) } };
  });
  return { m2: Object.fromEntries(Object.entries(base).map(([k, f]) => [k, media(f.map((x) => ({ persona: x.persona, x: acierta(x) })))])), tops_m2: tops(base["15"]), semillas };
}
type Medida = ReturnType<typeof medir>;
const de = (x: Medida["semillas"][number]) => x as unknown as Record<string, Comparada>;

function imprimir(m: string, R: Medida) {
  for (const c of ["15", "30", "8", "popsign"]) {
    console.log(`${m} ${c}: M2 ${pc(R.m2[c])}`);
    for (const s of R.semillas) { const r = de(s)[c]; if (r) console.log(`   s${s.semilla} ${(r.v * 100).toFixed(1)}  dif ${pc(r.acierto)} (${Object.values(r.acierto.personas).map((v) => (v * 100).toFixed(1)).join("/")})  largos ${pc(r.largos)}  parecidas ${n1(r.parecidas.v)}  cualq. ${n1(r.cualquiera.v)}  peor ${(r.peor?.dif * 100).toFixed(0)}`); }
    const d = R.semillas.map((s) => de(s)[c]?.acierto.v).filter((v) => v !== undefined); if (d.length) console.log(`   media ${n1(d.reduce((a, b) => a + b) / d.length)}, entre semillas ${n1(Math.max(...d) - Math.min(...d))}`);
  }
  for (const s of R.semillas) console.log(`   s${s.semilla} a 15:`, Object.entries(s.cortes).map(([k, v]) => `${k} ${pc(v)}`).join("  "), ` top-1 ${pc(s.tops.top1)} (M2 ${pc(R.tops_m2.top1)}) top-5 ${pc(s.tops.top5)} (M2 ${pc(R.tops_m2.top5)})`, s.propias ? ` parecidas propias ${n1(s.propias.v)}` : "");
  const [uno, ...otras] = R.semillas; if (!uno?.propias || !de(uno).popsign) return null;
  const v = veredicto(de(uno), uno.propias, otras.map((s) => de(s)["15"].acierto)); for (const p of v) console.log(p.cumple ? "  sí " : "  NO ", p.que.padEnd(58), p.detalle);
  return v;
}

export default async function main([modo, x]: string[]) {
  if (modo === "comparar") return void imprimir(x, medir(x));
  const red = (_: string, v: unknown) => (typeof v === "number" ? +v.toFixed(4) : v), R = Object.fromEntries(["elige", "comprueba"].map((m) => { const r = medir(m); return [m, { ...r, veredicto: imprimir(m, r) }]; })), antes = existsSync(x) ? JSON.parse(readFileSync(x, "utf8")) : {};
  writeFileSync(x, JSON.stringify({ ...antes, criterios: "D-PN-21", aviso: "2 personas por mitad: el intervalo del 95 % es casi el rango entre ellas. `cortes`: diferencia de acierto a 15 cuadros por segundo.", ...R }, red, 1) + "\n");
}
