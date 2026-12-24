/**
 * S1: rasgos obligatorios de cada letra (§6 de la rutina), medidos sobre la piel del avatar ya deformada y sobre sus
 * articulaciones, no sobre los ángulos del clip. Distancias en largos de palma (muñeca → nudillo del medio); una separación
 * de 0,05 son unos 5 mm en una mano adulta. Umbrales congelados: D-I8-13.
 */
import { add, ang, cuantil, dibujar, dist, distNubes, dot, entreSegmentos, enPalma, enVista, DEG, type Lado, type Malla, type Marco, marcoPalma, mul, type P3, sub, tapa, uni, visible, type Vista } from "./geom";

/** D-I8-13. Cambiar un valor exige anotarlo en DECISION_LOG.md con el motivo. */
export const U1 = {
  recto: 40,             // doblez de las dos articulaciones medias juntas (°)
  nudilloRecto: 45,      // doblez del nudillo de un dedo "arriba" (°)
  cerrado: 150,          // doblez total de un dedo cerrado (°)
  toca: 0.05,            // piel con piel
  costado: 0.13,         // A: el pulgar va junto al índice, sin pinza
  cierra: 0.17,          // un dedo cerrado llega a la palma o al pulgar
  ranura: 0.04,          // hueco visible entre dedos rectos y juntos
  ranuraCurva: 0.2,      // lo mismo con los dedos en curva (C, O): de frente se ven de lado y el hueco casi no se nota
  cruce: 0.05,           // orden lateral de dos yemas
  separa: 0.15, separaAng: 12,
  tapa: 1,               // área en que un dedo tapa a otro: un tercio de un cruce completo (largos² × 100)
  frente: 0.6,           // coseno: la palma mira a quien ve, ± 53°
  arriba: 0.6,
  horizontal: 0.5,       // seno: el índice se aparta de la horizontal ≤ 30°
} as const;

export interface Rasgo { id: string; dice: string; valor: number; regla: string; /** null: no se pudo medir */ ok: boolean | null; margen: number; /** pasa el umbral congelado, pero no el valor de partida (D-I8-13) */ leve?: boolean }
export type Dedo = 1 | 2 | 3 | 4 | 5;                                // pulgar…meñique
const NOMBRE = ["palma", "pulgar", "índice", "medio", "anular", "meñique"];
const FRENTE: P3 = [0, 0, 1], ARRIBA: P3 = [0, 1, 0];
const red = (x: number) => Math.round(x * 1000) / 1000;

/** medidas de una mano quieta. Sin malla (la mano del video) solo salen las que dependen de las articulaciones */
export class Mano {
  readonly m: Marco;
  private vistas = new Map<string, Vista>();
  constructor(readonly H: P3[], readonly lado: Lado, readonly M: Malla | null) { this.m = marcoPalma(H, lado); }
  private nube(d: number, desde = 1) { const M = this.M!; return M.pos.filter((_, i) => M.parte[i] >> 2 === d && (d === 0 || (M.parte[i] & 3) >= desde)); }
  /** doblez [nudillo, media, última] en grados; + = hacia la palma */
  doblez(d: Dedo): [number, number, number] {
    const b = (d - 1) * 4 + 1, H = this.H, u = [sub(H[b + 1], H[b]), sub(H[b + 2], H[b + 1]), sub(H[b + 3], H[b + 2])];
    const e = uni(sub(H[b], H[0])), n0 = this.m.n, n = uni(sub(n0, mul(e, dot(n0, e))));
    return [Math.atan2(dot(u[0], n), dot(u[0], e)) * DEG, ang(u[0], u[1]), ang(u[1], u[2])];
  }
  dir(d: Dedo): P3 { const b = (d - 1) * 4 + 1; return uni(sub(this.H[b + 3], this.H[d === 1 ? b + 1 : b])); }
  yema(d: Dedo): P3 { return enPalma(this.m, this.H[(d - 1) * 4 + 4]); }
  punto(i: number): P3 { return enPalma(this.m, this.H[i]); }
  /** separación de piel entre dos dedos (falanges desde `da` y `db`) */
  hueco(a: number, b: number, da = 3, db = 3): number { return this.M ? distNubes(this.nube(a, da), this.nube(b, db)) / this.m.L : NaN; }
  /** de la última falange a la palma o al pulgar, lo que esté más cerca */
  cierre(d: Dedo): number { return Math.min(this.hueco(d, 0, 3), this.hueco(d, 1, 3, 2)); }
  vista(hacia: P3, arriba: P3): Vista {
    const k = [...hacia, ...arriba].map((x) => x.toFixed(3)).join();
    let v = this.vistas.get(k); if (!v) { v = dibujar(this.M!, hacia, arriba); this.vistas.set(k, v); }
    return v;
  }
  /** área en que el dedo `a` tapa al `b`, mirando la palma de frente */
  tapa(a: Dedo, b: Dedo): number { return this.M ? tapa(this.vista(this.m.n, this.m.y), a, b, this.m.L) : NaN; }
  seVe(d: Dedo, desde = 1, hacia: P3 = FRENTE): number { return this.M ? visible(this.M, this.vista(hacia, ARRIBA), d, hacia, ARRIBA, desde) : NaN; }
  /** ancho del hueco que se ve entre dos dedos vecinos, de la articulación media (o de la falange `desde`) a la yema (percentil 90 de las filas) */
  ranura(a: Dedo, b: Dedo, hacia: P3 = this.m.n, desde = 2, /** a lo largo de qué se recorren los dedos */ eje: P3 = this.m.y): number {
    if (!this.M) return NaN;
    const v = this.vista(hacia, eje), filas: number[] = [];
    for (let y = 0; y < v.W; y++) {
      // cuentan las filas donde ya se ven las falanges pedidas, pero el borde es el del dedo entero: en la articulación, la falange de un
      // triángulo depende del orden de sus vértices y una astilla del otro lado del dedo se leía como un hueco (D-I8-20)
      const col = (d: number) => { let i = Infinity, j = -Infinity, si = false; for (let x = 0; x < v.W; x++) { const p = v.parte[y * v.W + x]; if (p >> 2 === d) { i = Math.min(i, x); j = Math.max(j, x); si ||= (p & 3) >= desde; } } return si ? [i, j] : null; };
      const A = col(a), B = col(b);
      if (A && B) filas.push(Math.max(0, Math.max(A[0], B[0]) - Math.min(A[1], B[1]) - 1));
    }
    return filas.length ? (cuantil(filas, 0.9) * v.px) / this.m.L : NaN;
  }
}

type Regla = (h: Mano) => Rasgo[];
const R = (id: string, dice: string, valor: number, regla: string, margen: number): Rasgo => ({ id, dice, valor: red(valor), regla, ok: margen >= 0, margen: red(margen) });
/** `partida`: el valor más estricto de D-I8-11, si la calibración lo abrió */
const max = (id: string, dice: string, v: number, u: number, partida = u): Rasgo => ({ ...R(id, dice, v, `≤ ${u}`, u - v), ...(v <= u && v > partida ? { leve: true } : {}) });
const min = (id: string, dice: string, v: number, u: number) => R(id, dice, v, `≥ ${u}`, v - u);
const entre = (id: string, dice: string, v: number, a: number, b: number) => R(id, dice, v, `${a} a ${b}`, Math.min(v - a, b - v));

const recto = (d: Dedo, nudillo = true): Regla => (h) => {
  const [n, a, b] = h.doblez(d);
  return [max(`recto_${d}`, `${NOMBRE[d]} recto`, a + b, U1.recto), ...(nudillo ? [max(`nudillo_${d}`, `${NOMBRE[d]} sin doblar en el nudillo`, Math.abs(n), U1.nudilloRecto)] : [])];
};
const cerrado = (...ds: Dedo[]): Regla => (h) => ds.flatMap((d) => {
  const [n, a, b] = h.doblez(d);
  return [min(`cerrado_${d}`, `${NOMBRE[d]} cerrado`, n + a + b, U1.cerrado), max(`cierra_${d}`, `${NOMBRE[d]} llega a la palma o al pulgar`, h.cierre(d), U1.cierra, 0.1)];
});
const juntos = (a: Dedo, b: Dedo, u: number = U1.ranura): Regla => (h) => [max(`juntos_${a}${b}`, `${NOMBRE[a]} y ${NOMBRE[b]} sin separación visible`, h.ranura(a, b), u, U1.ranura)];
/** el dedo `a` es el del lado del pulgar */
const enOrden = (a: Dedo, b: Dedo): Regla => (h) => [min(`orden_${a}${b}`, `${NOMBRE[a]} y ${NOMBRE[b]} sin cruzarse`, h.yema(a)[0] - h.yema(b)[0], U1.cruce)];
const separados = (a: Dedo, b: Dedo, s: number = U1.separa, g: number = U1.separaAng): Regla => (h) => [
  min(`separados_${a}${b}`, `${NOMBRE[a]} y ${NOMBRE[b]} separados`, h.hueco(a, b), s), min(`abiertos_${a}${b}`, `ángulo entre ${NOMBRE[a]} y ${NOMBRE[b]}`, ang(h.dir(a), h.dir(b)), g)];
const toca = (d: Dedo, u: number = U1.toca, desde = 3): Regla => (h) => [max(`toca_1${d}`, `pulgar y ${NOMBRE[d]} se tocan`, h.hueco(1, d, 3, desde), u, d === 2 ? U1.toca : u)];
const pulgarRecto: Regla = (h) => [max("pulgar_recto", "pulgar recto", h.doblez(1)[2], 35)];
const palmaFrente: Regla = (h) => [min("palma", "la palma mira a quien ve", h.m.n[2], U1.frente)];
const arriba: Regla = (h) => [min("arriba", "la mano apunta hacia arriba", h.m.y[1], U1.arriba)];
const horizontal: Regla = (h) => [max("horizontal", "el índice queda horizontal", Math.abs(h.dir(2)[1]), U1.horizontal)];
const abajo = (u: number): Regla => (h) => [max("abajo", "el índice apunta hacia abajo", h.dir(2)[1], u)];
const medioAdelante: Regla = (h) => [min("medio_adelante", "medio más adelantado que el índice", h.doblez(3)[0] - h.doblez(2)[0], 20)];
const pulgarEntre: Regla = (h) => [max("pulgar_medio", "el pulgar toca el dedo medio", h.hueco(1, 3, 3, 1), 0.08), min("pulgar_alto", "la yema del pulgar llega a los nudillos", h.yema(1)[1], 0.85)];
/** la yema del pulgar, de lado a lado, entre las articulaciones medias del medio y del índice (T, K, P) */
const pulgarEnMedio: Regla = (h) => [R("entre", "la yema del pulgar queda entre índice y medio", h.yema(1)[0], `entre ${red(h.punto(10)[0])} y ${red(h.punto(6)[0])}`, Math.min(h.punto(6)[0] - h.yema(1)[0], h.yema(1)[0] - h.punto(10)[0]))];
const pulgarSeVe = (u: number): Regla => (h) => [min("pulgar_se_ve", "el pulgar se ve de frente", h.seVe(1, 3), u)];
/** la ranura entre índice y medio de la H, a través de los dedos y no de la palma */
const ranuraH = (h: Mano, hacia: P3) => h.ranura(2, 3, hacia, 2, h.dir(2));
const paralelo: Regla = (h) => [max("paralelo", "índice y pulgar paralelos", ang(h.dir(1), h.dir(2)), 35), min("abertura", "índice y pulgar sin tocarse", h.hueco(1, 2), U1.toca)];
const bajo = (tapan: Dedo[], no: Dedo[]): Regla => (h) => [
  ...tapan.map((d) => min(`sobre_${d}`, `${NOMBRE[d]} por encima del pulgar`, h.tapa(d, 1), U1.tapa)), ...no.map((d) => max(`libre_${d}`, `el pulgar no pasa bajo el ${NOMBRE[d]}`, h.tapa(d, 1), U1.tapa))];

/** §6 de la rutina. J y Z: la forma de la mano; el trazo se mide aparte (proyeccion.ts) */
export const LETRAS: Record<string, Regla[]> = {
  A: [cerrado(2, 3, 4, 5), pulgarRecto, (h) => [min("costado", "pulgar al costado del índice", h.yema(1)[0] - h.punto(6)[0], -0.05)], toca(2, U1.costado, 1), palmaFrente],
  B: [recto(2), recto(3), recto(4), recto(5), juntos(2, 3), juntos(3, 4), juntos(4, 5), enOrden(2, 3), enOrden(3, 4), enOrden(4, 5),
    (h) => [max("pulgar_cruzado", "el pulgar cruza la palma más allá del índice", h.yema(1)[0], 0.1), max("pulgar_bajo", "el pulgar queda por debajo de los dedos", h.yema(1)[1], 1.1)], palmaFrente, arriba],
  C: [(h) => ([2, 3, 4, 5] as Dedo[]).map((d) => entre(`curvo_${d}`, `${NOMBRE[d]} en curva`, h.doblez(d).reduce((a, b) => a + b, 0), 40, 170)), juntos(2, 3, U1.ranuraCurva), juntos(3, 4, U1.ranuraCurva),
    (h) => [min("opuesto", "pulgar por delante de la palma", h.yema(1)[2], 0.25), entre("abertura", "abertura entre pulgar e índice", h.hueco(1, 2), 0.2, 1.3)]],
  D: [recto(2), toca(3), (h) => ([3, 4, 5] as Dedo[]).map((d) => min(`doblado_${d}`, `${NOMBRE[d]} doblado`, h.doblez(d).reduce((a, b) => a + b, 0), 90)), arriba],
  E: [(h) => ([2, 3, 4, 5] as Dedo[]).map((d) => min(`doblado_${d}`, `${NOMBRE[d]} doblado`, h.doblez(d)[1] + h.doblez(d)[2], 90)),
    (h) => ([2, 3, 4] as Dedo[]).map((d) => max(`yema_${d}`, `la yema del ${NOMBRE[d]} baja hasta el pulgar`, h.hueco(d, 1, 3, 2), 0.08)),
    (h) => [max("pulgar_cruzado", "pulgar cruzado por delante de la palma", h.yema(1)[0], 0.1)], pulgarSeVe(0.25), palmaFrente],
  F: [toca(2), recto(3), recto(4), recto(5), separados(3, 4, 0.08, 8), separados(4, 5, 0.08, 8), palmaFrente, arriba],
  G: [recto(2), cerrado(3, 4, 5), paralelo, horizontal],
  H: [recto(2), recto(3), juntos(2, 3), enOrden(2, 3), cerrado(4, 5), horizontal, (h) => [max("juntos_frente", "índice y medio sin separación, vistos de frente", ranuraH(h, FRENTE), U1.ranura)]],
  I: [recto(5), cerrado(2, 3, 4), (h) => [max("pulgar_puno", "pulgar sobre el puño, no al costado", h.yema(1)[0], 0.15), min("pulgar_se_ve", "el pulgar se ve por delante", h.seVe(1, 3), 0.5)], palmaFrente, arriba],
  J: [recto(5), cerrado(2, 3, 4), (h) => [max("pulgar_puno", "pulgar sobre el puño, no al costado", h.yema(1)[0], 0.15)], palmaFrente],
  K: [recto(2), recto(3, false), medioAdelante, pulgarEntre, pulgarEnMedio, pulgarSeVe(0.25), cerrado(4, 5), arriba],
  L: [recto(2), pulgarRecto, (h) => [entre("angulo", "ángulo entre índice y pulgar", ang(h.dir(1), h.dir(2)), 55, 115)], cerrado(3, 4, 5), palmaFrente, arriba],
  M: [cerrado(2, 3, 4, 5), bajo([2, 3, 4], []), palmaFrente],
  N: [cerrado(2, 3, 4, 5), bajo([2, 3], [4]), palmaFrente],
  O: [(h) => [max("circulo", "el pulgar toca las yemas del índice o el medio", Math.min(h.hueco(1, 2), h.hueco(1, 3)), U1.toca)],
    (h) => ([2, 3, 4, 5] as Dedo[]).map((d) => entre(`curvo_${d}`, `${NOMBRE[d]} en curva`, h.doblez(d).reduce((a, b) => a + b, 0), 60, 230)), juntos(2, 3, U1.ranuraCurva)],
  P: [recto(2, false), recto(3, false), medioAdelante, pulgarEntre, pulgarEnMedio, abajo(-0.2), (h) => [max("medio_abajo", "el medio apunta hacia abajo", h.dir(3)[1], -0.7)]],
  Q: [recto(2, false), cerrado(3, 4, 5), paralelo, abajo(-0.5)],
  R: [recto(2), recto(3), (h) => [min("cruzados", "índice y medio cruzados", h.yema(3)[0] - h.yema(2)[0], U1.cruce), max("juntos_23", "índice y medio en contacto", h.hueco(2, 3, 2, 2), U1.toca)], cerrado(4, 5), palmaFrente, arriba],
  S: [cerrado(2, 3, 4, 5), (h) => [min("delante", "pulgar por delante de los dedos", h.tapa(1, 2) + h.tapa(1, 3), 2 * U1.tapa), min("pulgar_se_ve", "el pulgar se ve por delante", h.seVe(1, 2), 0.7)], palmaFrente],
  T: [cerrado(2, 3, 4, 5), bajo([2], [3]), pulgarEnMedio, (h) => [entre("asoma", "la yema del pulgar asoma y se ve", h.seVe(1, 3), 0.1, 0.95)], palmaFrente],
  U: [recto(2), recto(3), juntos(2, 3), enOrden(2, 3), cerrado(4, 5), palmaFrente, arriba],
  V: [recto(2), recto(3), separados(2, 3, 0.25, 15), cerrado(4, 5), palmaFrente, arriba],
  W: [recto(2), recto(3), recto(4), separados(2, 3, 0.1, 10), separados(3, 4, 0.1, 10), toca(5, 0.08, 2), palmaFrente, arriba],
  X: [(h) => [entre("gancho", "índice en gancho", h.doblez(2)[1], 45, 120), max("nudillo_2", "índice sin doblar en el nudillo", h.doblez(2)[0], 60)], cerrado(3, 4, 5)],
  Y: [recto(5), pulgarRecto, (h) => [min("abiertos_15", "pulgar y meñique abiertos", ang(h.dir(1), h.dir(5)), 50)], cerrado(2, 3, 4), palmaFrente],
  Z: [recto(2), cerrado(3, 4, 5)],
};

/**
 * Lo que depende de desde dónde se mira, repetido con la cámara girada ± 40° sobre la vertical (D-I8-15 y D-I8-17). `d`: desde la
 * derecha de quien seña; `i`: desde su izquierda. Las letras que no están (D-I8-17) solo tienen rasgos que se miden en 3D
 */
const GIRADO: Record<string, (h: Mano, hacia: P3) => [string, string, number, "max" | "min", number][]> = {
  B: (h, v) => ([[2, 3], [3, 4], [4, 5]] as [Dedo, Dedo][]).map(([a, b]) => [`juntos_${a}${b}`, `${NOMBRE[a]} y ${NOMBRE[b]} sin separación visible`, h.ranura(a, b, v), "max", U1.ranura]),
  U: (h, v) => [["juntos_23", "índice y medio sin separación visible", h.ranura(2, 3, v), "max", U1.ranura]],
  R: (h, v) => [["cruce", "un dedo pasa por delante del otro", h.M ? Math.max(tapa(h.vista(v, h.m.y), 2, 3, h.m.L), tapa(h.vista(v, h.m.y), 3, 2, h.m.L)) : NaN, "min", U1.tapa]],
  H: (h, v) => [["juntos_23", "índice y medio sin separación visible", ranuraH(h, v), "max", U1.ranura]],
  I: (h, v) => [["pulgar_se_ve", "el pulgar se ve", h.seVe(1, 3, v), "min", 0.25]],
  J: (h, v) => [["pulgar_se_ve", "el pulgar se ve", h.seVe(1, 3, v), "min", 0.25]],
  S: (h, v) => [["pulgar_se_ve", "el pulgar se ve", h.seVe(1, 2, v), "min", 0.35]],
  T: (h, v) => [["asoma", "la yema del pulgar asoma", h.seVe(1, 3, v), "min", 0.05]],
};
export function rasgosGirados(letra: string, h: Mano): Rasgo[] {
  const s = Math.sin(40 / DEG), c = Math.cos(40 / DEG);
  return ([["d", [-s, 0, c]], ["i", [s, 0, c]]] as [string, P3][]).flatMap(([k, v]) => (GIRADO[letra]?.(h, v) ?? []).map(([id, dice, valor, tipo, u]) => (tipo === "max" ? max : min)(`${id}_${k}40`, `${dice}, a 40° por su ${k === "d" ? "derecha" : "izquierda"}`, valor, u)));
}

/** cuánto se mete un dedo en otro o en la palma, en largos de palma; negativo o 0 si nada se atraviesa. D-I8-15: ≤ 0,05 */
export const ATRAVIESA = 0.05;
export function atraviesa(h: Mano): { valor: number; quien: string } {
  const M = h.M; if (!M) return { valor: NaN, quien: "" };
  const L = h.m.L, caps: { d: number; f: number; a: P3; b: P3; r: number }[] = [];
  for (let d = 1; d <= 5; d++) for (let f = 1; f <= 3; f++) {
    const a = h.H[(d - 1) * 4 + f], b = h.H[(d - 1) * 4 + f + 1], u = uni(sub(b, a));
    // eje por el centro de la piel de la falange, no por el hueso; radio = distancia mediana a ese eje
    const P = M.pos.filter((_, i) => M.parte[i] === d * 4 + f).map((p) => { const q = sub(p, a); return sub(q, mul(u, dot(q, u))); });
    if (!P.length) continue;
    const c = [0, 1, 2].map((k) => P.reduce((s, p) => s + p[k], 0) / P.length) as P3;
    caps.push({ d, f, a: add(a, c), b: add(b, c), r: cuantil(P.map((p) => dist(p, c)), 0.5) });
  }
  let valor = -Infinity, quien = "";
  for (const A of caps) for (const B of caps) {
    if (A.d >= B.d) continue;
    if (A.f === 1 && B.f === 1) continue;                          // nacen juntas: ya comparten piel
    if (A.d === 1 && A.f === 1 && B.d === 2 && B.f <= 1) continue;
    const x = (A.r + B.r - entreSegmentos(A.a, A.b, B.a, B.b)) / L;
    if (x > valor) { valor = x; quien = `${NOMBRE[A.d]} ${A.f} y ${NOMBRE[B.d]} ${B.f}`; }
  }
  // contra la palma: vértices de la última falange por detrás de la superficie de la palma, vista de frente
  const v = h.vista(h.m.n, h.m.y), pal = v.capas[0], q = M.pos.map((p) => enVista(v, M, p, h.m.n, h.m.y));
  for (let d = 1; d <= 5; d++) {
    const hondo: number[] = [];
    M.pos.forEach((_, i) => { if (M.parte[i] === d * 4 + 3) { const [x, y, z] = q[i], s = pal[y * v.W + x]; hondo.push(s > -Infinity ? (s - z) / L : -1); } });
    const x = cuantil(hondo, 0.95);
    if (x > valor) { valor = x; quien = `${NOMBRE[d]} y palma`; }
  }
  return { valor, quien };
}

/** todos los rasgos de una letra; `ok: null` en los que no se pudieron medir (piden malla o el dedo no se ve) */
export function rasgos(letra: string, h: Mano): Rasgo[] {
  return LETRAS[letra].flatMap((f) => f(h)).map((r) => (Number.isFinite(r.valor) ? r : { ...r, ok: null }));
}
