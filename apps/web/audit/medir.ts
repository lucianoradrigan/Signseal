/** Mide una letra o una palabra sobre un avatar: S1 (rasgos), S2 (video) y S4 (M1 y M2). S3 está en laminas.ts. */
import type { AvatarNode, Cuadro } from "./avatar";
import { type Animacion, type Catalogo, reloj } from "./catalogo";
import { distNubes, type Lado, type P3 } from "./geom";
import { landmarksDe, type Lectura, type Modelos } from "./modelos";
import { comparar, compararLetra, compararTrazo, contactosPosibles, medida, serieAvatar, serieRef, type Serie, type Tramo, U2 } from "./proyeccion";
import { ATRAVIESA, atraviesa, Mano, type Rasgo, rasgos, rasgosGirados } from "./rasgos";
import type { CuadroRef, Referencia, RefLetra } from "./referencia";

export interface Medido { s1: Rasgo[]; s2: Rasgo[]; s4: Lectura | null; /** la persona no está de frente: distancias sin medir */ girada?: boolean; /** fracción de yemas del video que se pudieron medir */ medible?: number }
const LADOS: Lado[] = ["left", "right"];
const tramoDe = (a: Animacion): Tramo => ({ a: a.mezcla, b: a.poses.length - a.mezcla });

/** recorre la seña como el reproductor; `en` permite medir la piel en los cuadros que hagan falta */
export function recorrer(av: AvatarNode, a: Pick<Animacion, "poses" | "base">, en?: (i: number) => void): Cuadro[] {
  av.base(a.base); av.sostener(a.poses[0]);
  const C = a.poses.map((p, i) => { if (a.base) av.ctl.setBaseProgress(i / Math.max(1, a.poses.length - 1)); av.poner(p); en?.(i); return av.cuadro(); });
  av.base(null);
  return C;
}

const esTrazo = (L: string): L is "J" | "Z" => L === "J" || L === "Z";
/** letras de T07: ahí el límite de no atravesarse ya cuenta (D-I8-15). En las demás solo informa, hasta T08 */
const CON_LIMITE = new Set("BDFIJRSTU");
export async function medirLetra(av: AvatarNode, a: Animacion, L: string, ref: RefLetra | null, mod: Modelos | null): Promise<Medido> {
  const tr = tramoDe(a), i = esTrazo(L) ? tr.a : Math.floor(a.poses.length / 2);
  av.sostener(a.poses[i]);
  const H = av.cuadro().mano.right, h = new Mano(H, "right", av.malla("right"));
  const s1 = [...rasgos(L, h), ...rasgosGirados(L, h), medida("atraviesa", "un dedo se mete en otro o en la palma (palmas)", atraviesa(h).valor, CON_LIMITE.has(L) ? "max" : "info", ATRAVIESA), medida("piel_estirada", "triángulos de la mano estirados más de 3 veces", av.estirados("right"), "info")];
  const s2 = ref ? [...compararLetra(ref, H), ...(esTrazo(L) && ref.trazo ? compararTrazo(L, ref, recorrer(av, a), tr) : [])] : [];
  return { s1, s2, s4: mod ? await mod.letra(L, H) : null };
}

/** medidas de una palabra que hablan de la forma y no de la distancia: su S1 */
const S1_PALABRA = new Set(["dedos", "palma", "contacto_cara", "contacto_manos", "en_tronco"]);
const DISTANCIAS = new Set(["yemas", "yemas_p90", "posicion", "amplitud", "escala"]);
export function medirSerie(av: AvatarNode, a: Pick<Animacion, "poses" | "base">, tr: Tramo, ref: Serie, caraDe: (t: number) => CuadroRef["cara"], S: number): Medido & { cuadros: Cuadro[] } {
  const pos = contactosPosibles(ref, caraDe, S, tr), cerca = (x: Tramo[], i: number) => x.some((q) => i >= q.a - 3 && i < q.b + 3);
  const dCara: Record<Lado, number[]> = { left: [], right: [] }, dManos: number[] = [], tapada: Record<Lado, number[]> = { left: [], right: [] };
  const cuadros = recorrer(av, a, (i) => {
    for (const h of LADOS) if (i >= tr.a && i < tr.b && ref.mano[h][i]) tapada[h].push(Number(av.enTronco(h) >= 0.5));
    for (const h of LADOS) if (cerca(pos.cara[h], i)) dCara[h][i] = av.aCabeza(h);
    if (cerca(pos.manos, i)) { const f = (_: P3, k: number) => k % 3 === 0; dManos[i] = distNubes(av.malla("left").pos.filter(f), av.malla("right").pos.filter(f)); }
  });
  // de cada contacto posible, lo más cerca que llega la piel; cuenta el peor. Más de 4 cm se anota como 0,04
  const peor = (ts: Tramo[], d: number[]) => ts.map((q) => Math.min(0.04, ...d.slice(Math.max(0, q.a - 3), q.b + 3).filter((x) => x !== undefined)));
  const cara = LADOS.flatMap((h) => peor(pos.cara[h], dCara[h])), manos = peor(pos.manos, dManos), max = (x: number[]) => (x.length ? Math.max(...x) : NaN);
  const m = comparar(ref, serieAvatar(cuadros), cuadros, tr);
  // la peor de las dos manos, solo en los cuadros en que el video la muestra
  const dentro = LADOS.filter((h) => tapada[h].length >= 8).map((h) => tapada[h].reduce((x, y) => x + y, 0) / tapada[h].length);
  const todas = [...m.medidas, medida("en_tronco", "cuadros con la mano metida en el cuerpo (fracción)", max(dentro), "max", U2.enTronco), medida("contacto_cara", "contacto posible con la cara: distancia de la piel (m)", max(cara), "max", U2.contacto), medida("contacto_manos", "contacto posible entre manos: distancia de la piel (m)", max(manos), "max", U2.contacto)];
  return { s1: todas.filter((x) => S1_PALABRA.has(x.id)), s2: todas.filter((x) => !S1_PALABRA.has(x.id)), s4: null, medible: m.medible, cuadros };
}
export function serieDe(a: Animacion, ref: Referencia) {
  const r = reloj(a, ref);
  return { serie: serieRef(ref, r, a.poses.length), cara: (t: number) => { const c = ref.cuadros[Math.min(ref.cuadros.length - 1, Math.round(r(t)))], f = c.cara; return f ? { c: [(f.c[0] - c.centro[0]) / ref.hombros, (f.c[1] - c.centro[1]) / ref.hombros] as [number, number], rx: f.rx, ry: f.ry } : null; } };
}
export async function medirPalabra(av: AvatarNode, a: Animacion & { ref: Referencia | null }, mod: Modelos | null): Promise<Medido> {
  if (!a.ref) return { s1: [], s2: [], s4: null, medible: 0 };
  const { serie, cara } = serieDe(a, a.ref), { cuadros, ...m }: Medido & { cuadros: Cuadro[] } = medirSerie(av, a, tramoDe(a), serie, cara, a.ref.hombros);
  if (a.ref.girada) { m.girada = true; for (const r of m.s2) if (DISTANCIAS.has(r.id)) Object.assign(r, { valor: NaN, ok: null, margen: NaN, leve: undefined }); }
  const i = mod ? mod.clase(a.sign ?? a.id, a.glosa) : -1;
  return { ...m, s4: mod && i >= 0 ? await mod.palabra(i, landmarksDe(cuadros, a.clip.frames, a.clip.aspect!), a.clip.aspect!) : null };
}
export { type Catalogo, tramoDe };
