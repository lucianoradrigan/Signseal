/**
 * S2: el avatar proyectado al plano del video contra lo que se ve en el video. Cámara de frente y sin perspectiva; escala por
 * el ancho de hombros y el largo de palma de cada persona. Umbrales congelados: D-I8-13.
 */
import { SUELTO } from "./ajuste_mano";
import type { Cuadro } from "./avatar";
import { ang, cuantil, DEG, dist, type Lado, mediana, type P3, sub } from "./geom";
import type { CuadroRef, ManoRef, P2, Referencia, RefLetra } from "./referencia";
import type { Rasgo } from "./rasgos";

/** D-I8-13, calibrados a ojo. Cambiar un valor exige anotarlo en DECISION_LOG.md con el motivo. */
export const U2 = {
  yemas: 0.18, yemasP90: 0.36,         // largos de palma, sobre todos los cuadros de una palabra
  letraYemas: 0.18, letraP90: 0.43,    // lo mismo en una letra quieta: son solo cinco yemas y un cuadro
  desfase: 2,                          // cuadros a 30 fps (§5)
  amplitud: [0.49, 1.62],              // el ruido de la referencia ya ocupa 0,90–1,10
  posicion: 0.26,                      // anchos de hombro
  palma: 0.9, dedos: 0.9,              // fracción de cuadros medibles
  contacto: 0.025,                     // metros, piel con piel
  enTronco: 0.25,                      // fracción de cuadros con la mano metida en el cuerpo
  trazo: 0.15, trazoTam: [0.7, 1.3],
  // añadidos en T14, antes de medir (D-I8-52)
  dobla: 75,                           // grados: desde aquí los landmarks no dan el dedo por estirado, y ese cuadro no cuenta en `dedos`
  salto: 0.15, saltoVeces: 1.5,        // metros de un cuadro al siguiente, y cuántas veces lo que se mueve la mano en el video
  brazo: 2,                            // cuadros seguidos con un brazo levantado que el video no muestra
  zona: 0.08,                          // anchos de hombro fuera de la zona del cuerpo (D-I8-53 y D-I8-59)
} as const;
/** valores de partida (§5 y D-I8-11) que la calibración abrió: pasar el umbral y no esto se anota como leve */
const PARTIDA: Record<string, readonly [number, number]> = { yemas: [0, 0.15], yemas_p90: [0, 0.3], amplitud: [0.9, 1.1], posicion: [0, 0.25], contacto_cara: [0, 0.02], contacto_manos: [0, 0.02] };
/** qué cuenta como medible */
const M = { ajuste: 0.2, minCuadros: 8, area: 0.1, recorrido: 0.15, cercaCara: 0.35, dMax: 8, claro: 0.15, ventana: 2, entrada: 8 };
const YEMAS = [4, 8, 12, 16, 20], LADOS: Lado[] = ["left", "right"];
const red = (x: number) => Math.round(x * 1000) / 1000;
const n2 = (a: P2, b: P2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const resta = (a: P2, b: P2): P2 => [a[0] - b[0], a[1] - b[1]];
export const area = (p: P2[]) => { const a = resta(p[5], p[0]), b = resta(p[17], p[0]); return (a[0] * b[1] - a[1] * b[0]) / 2; };

type Dir = "max" | "min" | "entre" | "info";
export function medida(id: string, dice: string, v: number, dir: Dir, u: number | readonly [number, number] = NaN): Rasgo {
  const [a, b] = typeof u === "number" ? [u, u] : u;
  const margen = dir === "max" ? b - v : dir === "min" ? v - a : dir === "entre" ? Math.min(v - a, b - v) : NaN;
  const regla = dir === "max" ? `≤ ${b}` : dir === "min" ? `≥ ${a}` : dir === "entre" ? `${a} a ${b}` : "informativa";
  const p = PARTIDA[id], ok = Number.isFinite(v) && dir !== "info" ? margen >= 0 : null;
  return { id, dice, valor: red(v), regla, ok, margen: red(margen), ...(ok && p && (v < p[0] || v > p[1]) ? { leve: true } : {}) };
}

/** un cuadro en unidades comunes: la muñeca en anchos de hombro desde el centro de los hombros; los dedos en palmas */
interface Comun { w: P2; dedos: P2[]; ok: boolean[]; area: number; cara: P2 | null; dobla?: number[] }
/** `brazo`: en qué cuadros muestra el video cada brazo; solo en la referencia */
export interface Serie { mano: Record<Lado, (Comun | null)[]>; T: number; razon: number; brazo?: Record<Lado, boolean[]> }

const comun = (p: P2[], ok: boolean[], centro: P2, S: number, L: number, nariz: P2 | null): Comun => ({
  w: [(p[0][0] - centro[0]) / S, (p[0][1] - centro[1]) / S], dedos: p.map((q) => [(q[0] - p[0][0]) / L, (q[1] - p[0][1]) / L]), ok, area: area(p) / (L * L),
  cara: nariz ? [(nariz[0] - centro[0]) / S, (nariz[1] - centro[1]) / S] : null,
});
/** la referencia en cada cuadro de la pantalla, interpolada entre los dos cuadros vecinos del video */
export function serieRef(ref: Referencia, reloj: (i: number) => number, T: number): Serie {
  const en = (h: Lado, i: number): Comun | null => {
    const t = reloj(i), a = Math.floor(t + 1e-6), w = Math.max(0, t - a), A = ref.cuadros[a], B: CuadroRef | undefined = w < 1e-3 ? A : ref.cuadros[a + 1];
    if (!A || !B) return null;
    const x: ManoRef | null = A.mano[h], y = B.mano[h];
    if (!x || !y) return null;
    const mez = (p: P2, q: P2): P2 => [p[0] + (q[0] - p[0]) * w, p[1] + (q[1] - p[1]) * w];
    const centro = mez(A.centro, B.centro);
    if (!Number.isFinite(centro[0])) return null;
    return { ...comun(x.p.map((p, j) => mez(p, y.p[j])), x.ok.map((o, j) => o && y.ok[j]), centro, ref.hombros, ref.palma, A.nariz && B.nariz ? mez(A.nariz, B.nariz) : null), ...(x.dobla && y.dobla ? { dobla: x.dobla.map((d, j) => d + (y.dobla![j] - d) * w) } : {}) };
  };
  const ve = (h: Lado, i: number) => { const t = reloj(i), n = ref.cuadros.length - 1; return [Math.floor(t + 1e-6), Math.ceil(t - 1e-6)].some((k) => ref.cuadros[Math.min(n, Math.max(0, k))].brazo?.[h]); };
  return { T, razon: ref.palma / ref.hombros, ...(ref.cuadros[0]?.brazo ? { brazo: Object.fromEntries(LADOS.map((h) => [h, Array.from({ length: T }, (_, i) => ve(h, i))])) as Record<Lado, boolean[]> } : {}), mano: Object.fromEntries(LADOS.map((h) => [h, Array.from({ length: T }, (_, i) => en(h, i))])) as Serie["mano"] };
}
const plano = (p: P3): P2 => [p[0], p[1]];
/** `palma`: largo de palma, si no se puede tomar del primer cuadro (landmarks, capas.ts) */
export function serieAvatar(C: Cuadro[], palma?: number): Serie {
  const S = dist(C[0].brazo.left.hombro, C[0].brazo.right.hombro), L = palma ?? dist(C[0].mano.right[0], C[0].mano.right[9]);
  const en = (c: Cuadro, h: Lado) => { const a = c.brazo.left.hombro, b = c.brazo.right.hombro; return comun(c.mano[h].map(plano), Array(21).fill(true), [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], S, L, plano(c.nariz)); };
  return { T: C.length, razon: L / S, mano: { left: C.map((c) => en(c, "left")), right: C.map((c) => en(c, "right")) } };
}

/** cuadros que se comparan: sin la mezcla con el reposo de los extremos */
export interface Tramo { a: number; b: number }

/**
 * Desfase del avatar respecto al video, en cuadros (+ = el avatar va tarde). Busca el corrimiento que mejor superpone las
 * trayectorias de muñecas y yemas, sin contar una diferencia constante de lugar. NaN si no hay movimiento o el mínimo no es claro.
 */
export function desfase(ref: Serie, av: Serie, tr: Tramo): number {
  // canales con movimiento propio: muñeca (anchos de hombro) y yemas (llevadas a la misma unidad)
  const canales: { r: (P2 | null)[]; a: (P2 | null)[] }[] = [];
  for (const h of LADOS) {
    const R = ref.mano[h], A = av.mano[h];
    canales.push({ r: R.map((c) => (c && c.ok[0] ? c.w : null)), a: A.map((c) => c?.w ?? null) });
    for (const j of YEMAS) canales.push({ r: R.map((c) => (c && c.ok[j] ? [c.dedos[j][0] * ref.razon, c.dedos[j][1] * ref.razon] : null)), a: A.map((c) => (c ? [c.dedos[j][0] * ref.razon, c.dedos[j][1] * ref.razon] : null)) });
  }
  const D = Math.min(M.dMax, Math.floor((tr.b - tr.a) / 3)), costo = new Map<number, number>();
  let varTotal = 0, nVar = 0;
  for (let d = -D; d <= D; d++) {
    let e = 0, n = 0, v = 0;
    for (const c of canales) {
      const P: [P2, P2][] = [];
      for (let t = tr.a; t < tr.b; t++) { const u = t + d; if (u < tr.a || u >= tr.b) continue; const r = c.r[t], a = c.a[u]; if (r && a) P.push([r, a]); }
      if (P.length < M.minCuadros) continue;
      for (const k of [0, 1]) {
        const mr = P.reduce((s, q) => s + q[0][k], 0) / P.length, ma = P.reduce((s, q) => s + q[1][k], 0) / P.length;
        for (const [r, a] of P) { e += (r[k] - mr - a[k] + ma) ** 2; v += (r[k] - mr) ** 2; }
      }
      n += P.length;
    }
    if (n >= M.minCuadros && v > 0) { costo.set(d, e / v); varTotal += v / n; nVar++; }
  }
  if (!nVar || Math.sqrt(varTotal / nVar) < 0.02) return NaN;
  const ds = [...costo.keys()], m = ds.reduce((a, b) => (costo.get(b)! < costo.get(a)! ? b : a)), c0 = costo.get(m)!;
  const lejos = [costo.get(m - 4), costo.get(m + 4)].filter((x) => x !== undefined);
  if (c0 > 0.7 || !lejos.length || lejos.some((x) => x! - c0 < M.claro)) return NaN;
  const l = costo.get(m - 1), r = costo.get(m + 1);
  return l === undefined || r === undefined ? m : m + (l - r) / (2 * (l - 2 * c0 + r) || Infinity);
}

/** recorrido P5–P95 sobre el eje principal de la referencia */
function recorridos(P: [P2, P2][]): [number, number] {
  const c = [0, 1].map((k) => P.reduce((s, q) => s + q[0][k], 0) / P.length);
  let xx = 0, xy = 0, yy = 0;
  for (const [r] of P) { const x = r[0] - c[0], y = r[1] - c[1]; xx += x * x; xy += x * y; yy += y * y; }
  const g = 0.5 * Math.atan2(2 * xy, xx - yy), u: P2 = [Math.cos(g), Math.sin(g)], pr = (k: 0 | 1) => P.map((q) => q[k][0] * u[0] + q[k][1] * u[1]);
  const largo = (v: number[]) => cuantil(v, 0.95) - cuantil(v, 0.05);
  return [largo(pr(0)), largo(pr(1))];
}
const doblez3 = (H: P3[], d: number) => { const b = d * 4 + 1; return [ang(sub(H[b], H[0]), sub(H[b + 1], H[b])), ang(sub(H[b + 1], H[b]), sub(H[b + 2], H[b + 1])), ang(sub(H[b + 2], H[b + 1]), sub(H[b + 3], H[b + 2]))]; };

export interface Medicion { medidas: Rasgo[]; medible: number }
/** todas las medidas de S2 de una palabra, para un avatar */
export function comparar(ref: Serie, av: Serie, C: Cuadro[], tr: Tramo): Medicion {
  const lag = desfase(ref, av, tr), d = Number.isFinite(lag) ? Math.round(lag) : 0;
  const pares: { h: Lado; t: number; r: Comun; a: Comun; H: P3[] }[] = [];
  let hay = 0, puntos = 0;
  for (const h of LADOS) for (let t = tr.a; t < tr.b; t++) {
    const r = ref.mano[h][t], u = t + d;
    if (r) { hay += 5; puntos += YEMAS.filter((j) => r.ok[0] && r.ok[j]).length; }
    if (r && r.ok[0] && u >= tr.a && u < tr.b) pares.push({ h, t, r, a: av.mano[h][u]!, H: C[u].mano[h] });
  }
  const corto = pares.length < M.minCuadros;
  // una sola corrección de escala por clip, acotada
  const errores = (s: number) => pares.flatMap(({ r, a }) => YEMAS.filter((j) => r.ok[j]).map((j) => Math.hypot(r.dedos[j][0] * s - a.dedos[j][0], r.dedos[j][1] * s - a.dedos[j][1])));
  let s = 1, mejor = Infinity;
  for (let k = -10; k <= 10; k++) { const x = 1 + (k / 10) * M.ajuste, e = mediana(errores(x)); if (e < mejor - 1e-9) { mejor = e; s = x; } }
  const E = errores(s);

  const pos = pares.map(({ r, a }) => {
    const cerca = r.cara && a.cara && Math.min(...r.dedos.filter((_, j) => r.ok[j]).map((q) => n2([r.w[0] + q[0] * ref.razon, r.w[1] + q[1] * ref.razon], r.cara!))) < M.cercaCara;
    return cerca ? n2(resta(r.w, r.cara!), resta(a.w, a.cara!)) : n2(r.w, a.w);
  });
  // palma o dorso: signo del triángulo muñeca–índice–meñique, donde el video lo muestra de frente
  const caras = pares.filter(({ r }) => r.ok[5] && r.ok[17] && Math.abs(r.area) >= M.area);
  // dedos: solo los estados que la imagen muestra sin duda
  let bien = 0, claros = 0;
  for (const { r, H } of pares) for (let f = 1; f <= 4; f++) {
    const b = f * 4 + 1, q = r.dedos;
    if (![b, b + 1, b + 3].every((j) => r.ok[j])) continue;
    const largo = f === 4 ? 0.7 : 0.9, dobl = doblez3(H, f), medio = Math.hypot(q[9][0], q[9][1]);
    if (n2(q[b + 3], q[b]) >= 0.85 * largo) { if (r.dobla && r.dobla[f - 1] >= U2.dobla) continue; claros++; if (dobl[1] + dobl[2] <= 75) bien++; }
    else if (medio >= 0.75 && Math.hypot(...q[b + 3]) < Math.hypot(...q[b + 1]) - 0.15) { claros++; if (dobl[0] + dobl[1] + dobl[2] >= 90) bien++; }
  }
  const amp: { r: number; a: number }[] = [], vel: number[] = [];
  for (const h of LADOS) {
    const P = pares.filter((p) => p.h === h).map((p): [P2, P2] => [p.r.w, p.a.w]);
    if (P.length < M.minCuadros) continue;
    const [r, a] = recorridos(P);
    if (r < M.recorrido) continue;
    amp.push({ r, a });
    const v = (k: "r" | "a") => { const q = pares.filter((p) => p.h === h), o: number[] = []; for (let i = 2; i < q.length; i++) if (q[i].t - q[i - 2].t === 2) o.push(n2(q[i][k].w, q[i - 2][k].w)); return cuantil(o, 0.95); };
    vel.push(v("a") / v("r"));
  }
  // la mano que más se mueve manda; si las dos se mueven parecido, cuenta la peor
  const mayor = Math.max(...amp.map((x) => x.r), 0), raz = amp.map((x, i) => ({ r: x.r, q: x.a / x.r, v: vel[i] })).filter((x) => x.r > 0.6 * mayor).sort((a, b) => Math.abs(Math.log(b.q)) - Math.abs(Math.log(a.q)))[0];
  // temblor: aceleración de las yemas del avatar mientras en el video la mano está quieta
  const quieto: number[] = [], quietoRef: number[] = [];
  for (const h of LADOS) for (let t = tr.a + 1; t < tr.b - 1; t++) {
    const [x, y, z] = [t - 1, t, t + 1].map((k) => ref.mano[h][k]), [p, q, w] = [t - 1, t, t + 1].map((k) => av.mano[h][k]!);
    if (!x || !y || !z || n2(x.w, z.w) > 0.015) continue;
    for (const j of YEMAS) if (x.ok[j] && y.ok[j] && z.ok[j]) for (const [o, A, B, D] of [[quietoRef, x, y, z], [quieto, p, q, w]] as const) o.push(Math.hypot(...([0, 1] as const).map((k) => A.dedos[j][k] - 2 * B.dedos[j][k] + D.dedos[j][k])));
  }
  const oNaN = (x: number) => (corto ? NaN : x);
  return { medible: hay ? red(puntos / hay) : 0, medidas: [
    medida("yemas", "error mediano de las yemas (palmas)", oNaN(mediana(E)), "max", U2.yemas),
    medida("yemas_p90", "error p90 de las yemas (palmas)", oNaN(cuantil(E, 0.9)), "max", U2.yemasP90),
    { ...medida("desfase", "desfase con el video (cuadros, + = tarde)", lag, "max", U2.desfase), regla: `± ${U2.desfase}`, ok: Number.isFinite(lag) ? Math.abs(lag) <= U2.desfase : null, margen: red(U2.desfase - Math.abs(lag)) },
    medida("amplitud", "recorrido de la muñeca, avatar / video", raz?.q ?? NaN, "entre", U2.amplitud),
    medida("posicion", "lugar de la mano (anchos de hombro)", oNaN(mediana(pos)), "max", U2.posicion),
    medida("palma", "palma o dorso igual que en el video (fracción)", caras.length >= M.minCuadros ? caras.filter(({ r, a }) => r.area * a.area > 0).length / caras.length : NaN, "min", U2.palma),
    medida("dedos", "dedos extendidos o cerrados igual (fracción)", claros >= M.minCuadros ? bien / claros : NaN, "min", U2.dedos),
    medida("velocidad", "velocidad máxima de la muñeca, avatar / video", raz?.v ?? NaN, "info"),
    medida("temblor", "temblor de las yemas en pausa (palmas por cuadro²)", quieto.length >= 40 ? cuantil(quieto, 0.9) : NaN, "info"),
    medida("temblor_video", "el mismo temblor en los landmarks del video", quietoRef.length >= 40 ? cuantil(quietoRef, 0.9) : NaN, "info"),
    medida("escala", "corrección de escala aplicada", oNaN(s), "info"),
  ] };
}

/** lo más que se mueven la muñeca o el codo de un cuadro al siguiente (m) sin que la mano del video se mueva así en esos cuadros (D-I8-52) */
export const salto = (ref: Serie, C: Cuadro[], tr: Tramo): number => saltoEn(ref, C, tr).v;
export interface Donde { v: number; t: number; h: Lado }
export function saltoEn(ref: Serie, C: Cuadro[], tr: Tramo): Donde {
  const S = dist(C[0].brazo.left.hombro, C[0].brazo.right.hombro); let peor: Donde = { v: 0, t: tr.a, h: "right" };
  for (const h of LADOS) {
    const R = ref.mano[h], v = (t: number) => { const a = R[t - 1], b = R[t]; return a && b && a.ok[0] && b.ok[0] ? n2(a.w, b.w) * S : 0; };
    for (let t = tr.a + 1; t < tr.b; t++) {
      const d = Math.max(dist(C[t].mano[h][0], C[t - 1].mano[h][0]), dist(C[t].brazo[h].codo, C[t - 1].brazo[h].codo));
      if (d <= peor.v) continue;
      let video = 0; for (let u = Math.max(1, t - M.ventana); u <= Math.min(R.length - 1, t + M.ventana); u++) video = Math.max(video, v(u));
      if (d > U2.saltoVeces * video) peor = { v: d, t, h };
    }
  }
  return peor;
}
/** la racha más larga (cuadros) con un brazo levantado que el video no muestra, lejos de cuando lo muestra: ahí el brazo entra o sale (D-I8-52) */
export const brazoDeMas = (ref: Serie, C: Cuadro[], tr: Tramo): number => brazoDeMasEn(ref, C, tr).v;
/** `t`: el cuadro central de la racha */
export function brazoDeMasEn(ref: Serie, C: Cuadro[], tr: Tramo): Donde {
  let peor: Donde = { v: 0, t: tr.a, h: "left" };
  if (!ref.brazo) return { ...peor, v: NaN };
  const S = dist(C[0].brazo.left.hombro, C[0].brazo.right.hombro);
  for (const h of LADOS) {
    const V = ref.brazo[h]; let n = 0;
    for (let t = tr.a; t < tr.b; t++) {
      const cerca = V.slice(Math.max(0, t - M.entrada), t + M.entrada + 1).some(Boolean), y = (C[t].brazo.left.hombro[1] + C[t].brazo.right.hombro[1]) / 2;
      n = !cerca && (y - C[t].mano[h][0][1]) / S < SUELTO.alto ? n + 1 : 0; if (n > peor.v) peor = { v: n, t: t - (n >> 1), h };
    }
  }
  return peor;
}
export const movimiento = (ref: Serie, C: Cuadro[], tr: Tramo): Rasgo[] => [
  medida("salto", "salto de la mano o del codo en un cuadro, que el video no muestra (m)", salto(ref, C, tr), "max", U2.salto),
  medida("brazo_de_mas", "cuadros seguidos con un brazo levantado que el video no muestra", brazoDeMas(ref, C, tr), "max", U2.brazo),
];

/** cuadros en que `dedos` ya no juzga un dedo que el avatar tiene cerrado, porque los landmarks también lo doblan: para mirarlos (D-I8-52, punto 5) */
export function sinJuzgar(ref: Serie, C: Cuadro[], tr: Tramo): { t: number; h: Lado }[] {
  return LADOS.flatMap((h) => Array.from({ length: tr.b - tr.a }, (_, i) => tr.a + i).filter((t) => { const r = ref.mano[h][t]; return !!r?.dobla && [1, 2, 3, 4].some((f) => { const b = f * 4 + 1, x = doblez3(C[t].mano[h], f); return [0, b, b + 1, b + 3].every((j) => r.ok[j]) && n2(r.dedos[b + 3], r.dedos[b]) >= 0.85 * (f === 4 ? 0.7 : 0.9) && r.dobla![f - 1] >= U2.dobla && x[1] + x[2] > 75; }); }).map((t) => ({ t, h })));
}

/** tramos (≥ 3 cuadros) donde el video permite un contacto: es una imagen plana, así que el contacto es posible, no seguro */
export interface Tramos { cara: Record<Lado, Tramo[]>; manos: Tramo[] }
export function contactosPosibles(ref: Serie, caraDe: (t: number) => { c: P2; rx: number; ry: number } | null, S: number, tr: Tramo): Tramos {
  const agrupar = (si: (t: number) => boolean): Tramo[] => { const o: Tramo[] = []; let a = -1; for (let t = tr.a; t <= tr.b; t++) { const x = t < tr.b && si(t); if (x && a < 0) a = t; if (!x && a >= 0) { if (t - a >= 3) o.push({ a, b: t }); a = -1; } } return o; };
  const punta = (c: Comun, j: number): P2 => [c.w[0] + c.dedos[j][0] * ref.razon, c.w[1] + c.dedos[j][1] * ref.razon];
  const cara = (h: Lado) => agrupar((t) => {
    const c = ref.mano[h][t], p = ref.mano[h][t - 1], f = caraDe(t);
    if (!c || !p || !c.ok[0] || !f || !c.cara) return false;
    // yemas dentro del óvalo de la cara y casi quietas: una mano que pasa por delante no cuenta
    return YEMAS.some((j) => c.ok[j] && p.ok[j] && n2(punta(c, j), punta(p, j)) < 0.03 && (((punta(c, j)[0] - f.c[0]) * S) / f.rx) ** 2 + (((punta(c, j)[1] - f.c[1]) * S) / f.ry) ** 2 <= 0.9);
  });
  const manos = agrupar((t) => {
    const a = ref.mano.left[t], b = ref.mano.right[t];
    if (!a || !b || !a.ok[0] || !b.ok[0]) return false;
    for (let i = 0; i < 21; i++) if (a.ok[i]) for (let j = 0; j < 21; j++) if (b.ok[j] && n2(punta(a, i), punta(b, j)) < 0.1 * ref.razon) return true;
    return false;
  });
  return { cara: { left: cara("left"), right: cara("right") }, manos };
}

/** letra quieta: la mano del avatar contra la del cuadro del video */
export function compararLetra(ref: RefLetra, H: P3[]): Rasgo[] {
  const L = dist(H[0], H[9]), A = comun(H.map(plano), [], [0, 0], 1, L, null), R = comun(ref.img, [], [0, 0], 1, ref.palma, null);
  const e = (g: number, s: number) => YEMAS.map((j) => { const [x, y] = R.dedos[j], c = Math.cos(g / DEG), n = Math.sin(g / DEG); return Math.hypot((x * c - y * n) * s - A.dedos[j][0], (x * n + y * c) * s - A.dedos[j][1]); });
  let s = 1, mejor = Infinity;
  for (let k = -10; k <= 10; k++) { const x = 1 + (k / 10) * M.ajuste, m = mediana(e(0, x)); if (m < mejor - 1e-9) { mejor = m; s = x; } }
  let giro = 0, mg = Infinity;
  for (let g = -90; g <= 90; g += 2) { const m = e(g, s).reduce((a, b) => a + b * b, 0); if (m < mg) { mg = m; giro = g; } }
  const E = e(0, s);
  return [
    medida("yemas", "error mediano de las yemas (palmas)", mediana(E), "max", U2.letraYemas),
    medida("yemas_p90", "error p90 de las yemas (palmas)", cuantil(E, 0.9), "max", U2.letraP90),
    medida("palma", "palma o dorso igual que en el video", Math.abs(R.area) >= M.area ? Number(R.area * A.area > 0) : NaN, "min", U2.palma),
    medida("giro", "giro de la mano que mejor superpone las yemas (°)", giro, "info"),
    medida("escala", "corrección de escala aplicada", s, "info"),
  ];
}

/** J y Z: el recorrido de la yema que dibuja, contra el del video, sin contar lugar ni tamaño */
export function compararTrazo(L: "J" | "Z", ref: RefLetra, C: Cuadro[], tr: Tramo): Rasgo[] {
  const j = L === "J" ? 20 : 8, pal = dist(C[0].mano.right[0], C[0].mano.right[9]);
  const R = ref.trazo!.map((p): P2 => [p[j][0] / ref.palma, p[j][1] / ref.palma]), A = C.slice(tr.a, tr.b).map((c): P2 => [c.mano.right[j][0] / pal, c.mano.right[j][1] / pal]);
  const N = 40, rr = porLargo(R, N), aa = porLargo(A, N), tam = (p: P2[]) => Math.hypot(...[0, 1].map((k) => Math.max(...p.map((q) => q[k])) - Math.min(...p.map((q) => q[k]))));
  const forma = (p: P2[], q: P2[]) => {
    const c = (z: P2[]) => [0, 1].map((k) => z.reduce((s, v) => s + v[k], 0) / N), cp = c(p), cq = c(q);
    let num = 0, den = 0; for (let i = 0; i < N; i++) for (const k of [0, 1]) { num += (p[i][k] - cp[k]) * (q[i][k] - cq[k]); den += (q[i][k] - cq[k]) ** 2; }
    const s = Math.max(0, num / den); let e = 0; for (let i = 0; i < N; i++) for (const k of [0, 1]) e += (p[i][k] - cp[k] - s * (q[i][k] - cq[k])) ** 2;
    return Math.sqrt(e / N) / tam(p);
  };
  const a0 = area(ref.trazo![ref.trazo!.length - 1]) / ref.palma ** 2, aF = area(C[tr.b - 1].mano.right.map(plano)) / pal ** 2;
  return [
    medida("trazo", "forma del recorrido de la yema (fracción de su tamaño)", forma(rr, aa), "max", U2.trazo),
    medida("trazo_sentido", "el recorrido va en el sentido del video", Number(forma(rr, aa) < forma(rr, [...aa].reverse())), "min", 1),
    medida("trazo_tam", "tamaño del recorrido, avatar / video", tam(A) / tam(R), "entre", U2.trazoTam),
    medida("palma_final", "palma o dorso al terminar igual que en el video", Math.abs(a0) >= M.area ? Number(a0 * aF > 0) : NaN, "min", 1),
  ];
}
function porLargo(P: P2[], N: number): P2[] {
  const s = [0]; for (let i = 1; i < P.length; i++) s.push(s[i - 1] + n2(P[i], P[i - 1]));
  return Array.from({ length: N }, (_, k) => { const x = (s[s.length - 1] * k) / (N - 1); let i = 1; while (i < P.length - 1 && s[i] < x) i++; const w = Math.min(1, Math.max(0, (x - s[i - 1]) / (s[i] - s[i - 1] || 1))); return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * w, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * w]; });
}
