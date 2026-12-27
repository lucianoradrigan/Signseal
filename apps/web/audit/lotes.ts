/**
 * Prepara un lote de palabras (T11, D-I8-28): ajusta la mano de cada clip a la imagen del video, mide lo de hoy y lo nuevo en los dos avatares, aplica la
 * regla de activación y saca las tomas de la lámina. No activa nada ni escribe en la app: lo llama tools/audit/lotes.mjs, en varios procesos.
 *   node tools/audit/cargador.mjs lotes.ts medir <pedido.json> <parte> <de cuántas>     node tools/audit/cargador.mjs lotes.ts fotos <carpeta del lote>
 */
import { execFile } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { faceTrack, handTrack, type RigPose, restPose } from "@signseal/asl-core";
import { handSpans, skinSpans, skinTracks } from "@/lib/clips";
import type { LpEntry } from "@/lib/lifeprint";
import { ASL_MODELS } from "@/lib/playerPoses";
import { decodeF16 } from "@/lib/signs";
import { AJUSTE_2, AJUSTE_3, AJUSTE_5, ajustarManos, correrManos, manoAvatar, PESOS, sinSupuestas } from "./ajuste_mano";
import { type AvatarNode, cargarAvatar } from "./avatar";
import { type Animacion, buscar, cargarCatalogo, glb, palabra, PUBLICO, QUIENES, type Quien, reloj } from "./catalogo";
import { dist, type Lado, type P3 } from "./geom";
import { fotografiar, pedidoPalabra } from "./laminas";
import { medirPalabra, recorrer, serieDe, tramoDe } from "./medir";
import { cargarModelos } from "./modelos";
import { contactosPosibles, serieAvatar } from "./proyeccion";
import { atraviesa, Mano } from "./rasgos";
import { type Entrada, original, type Referencia, refPalabra } from "./referencia";

/** float32 → float16, que es como se guardan los clips; NaN es "sin dato" */
export function f16(f: Float32Array): Uint16Array {
  return Uint16Array.from(f, (x) => {
    if (x !== x) return 0x7e00; const s = x < 0 || Object.is(x, -0) ? 0x8000 : 0, a = Math.abs(x);
    if (a >= 65520) return s | 0x7c00; if (a < 2 ** -14) return s | Math.round(a * 2 ** 24);
    const e = Math.floor(Math.log2(a)), m = Math.round((a / 2 ** e - 1) * 1024); return s | (((e + 15) << 10) + m);
  });
}

/** variantes de los pasos de limpieza, en orden de preferencia: se queda la primera con menos fallas entre las que cumplen la regla */
export const PASOS: { soft?: boolean; depth?: boolean; face?: boolean }[] = [{ soft: true, depth: true, face: true }, { soft: true, depth: true }, { soft: true }, {}];
/** quinta vuelta (T12, D-I8-37): contacto con la piel de la cara. Primero, lo que la palabra ya tiene más ese paso */
type Pasos = (typeof PASOS)[number] & { skin?: boolean; shoulder?: boolean; hands?: boolean; entry?: boolean; high?: boolean };
const conPiel = (hoy: Pasos, mas: Pasos = { skin: true }): Pasos[] => [hoy, PASOS[0], PASOS[2]].map((p) => ({ ...p, ...mas })).filter((p, i, a) => a.findIndex((q) => JSON.stringify(q) === JSON.stringify(p)) === i);
/** décima vuelta (D-I8-43): cuántos cuadros tarda la mano en entrar y salir del contacto, y qué parte del camino hasta la piel hace; de más a menos */
interface Contacto { glide: number; tope: number }
/** decimocuarta vuelta (T13, D-I8-50): cuánto se resiste cada dedo a cambiar sus ángulos de hoy (peso `angulo`). 10: gira la mano entera y los dedos no cambian; 0,6: casi. Primero, la que menos cambia */
const RIGIDEZ = [10, 0.6];
const CONTACTOS: Contacto[] = [[5, 1], [13, 1], [5, 0.8], [5, 0.6], [13, 0.6]].map(([glide, tope]) => ({ glide, tope }));
/** contacto con la cara, leído de los landmarks del clip sin ajustar */
export function piel(e: Entrada, c?: Contacto): NonNullable<LpEntry["skin"]> {
  const o = original(e), f = decodeF16(new Uint8Array(readFileSync(path.join(PUBLICO, "avatars/private", o.file))).buffer);
  return Object.fromEntries((["left", "right"] as const).map((h) => [h, skinSpans(faceTrack(f, o.aspect, h, c?.glide).map((x) => x && c ? { ...x, w: Math.round(x.w * c.tope * 1000) / 1000 } : x))] as const).filter((x) => x[1].length));
}
/** séptima vuelta (D-I8-39): contacto entre las manos, leído también del clip sin ajustar */
export function manos(e: Entrada): NonNullable<LpEntry["hands"]> {
  const o = original(e); return handSpans(handTrack(decodeF16(new Uint8Array(readFileSync(path.join(PUBLICO, "avatars/private", o.file))).buffer), o.aspect));
}
/** lo más que se mueven la muñeca y el codo de un cuadro al siguiente (m), y la fracción de cuadros con una mano hundida en el cuerpo, en cada avatar */
type Saltos = Record<Quien, { mano: number; codo: number; hunde: number }>;
const SALTO = { mano: 0.08, codo: 0.1, veces: 1.5 };                             // D-I8-31
const HUNDE = 0.05;                                                              // D-I8-32
const TOPE = 0.15;                                                               // D-I8-33: con un clip completo en lugar de uno cortado, lo más que se mueve algo en un cuadro
/** D-I8-36: cuántas veces se corrige la muñeca, qué parte de lo que falta cada vez y lo más que se corre (anchos de hombro) */
const QUIETA = { vueltas: 4, paso: 0.8, tope: 0.35 };
type Medidas = Record<Quien, { v: Record<string, number | null>; f: string[]; m2: boolean | null; medible: number }>;
export interface Fila { glosa: string; id: string; fuente: string; base: string; motivo?: string; antes?: Medidas; nuevo?: Medidas; atraviesa?: { antes: number; nuevo: number }; saltos?: { antes: Saltos; nuevo: Saltos }; pasos?: Pasos; /** novena vuelta: qué parte del ajuste lleva */ parte?: number; /** decimocuarta vuelta: cuánto se resisten los dedos */ rigidez?: number; /** décima vuelta: cómo entra en el contacto y qué parte lleva */ contacto?: Contacto; /** undécima vuelta: cuadros en que se quitó algo supuesto, de cada mano */ supuestas?: number; pierde?: string[]; gana?: string[]; porque?: string[]; entrada?: Entrada; clave?: string; cuadros?: number; abiertos?: number }
interface Pedido { salida: string; /** otros pesos, solo para elegirlos con las palabras de desarrollo */ pesos?: Partial<typeof PESOS>; sinTomas?: boolean; /** solo dice cuánto saltan las palabras de la lista (D-I8-44) */ saltan?: boolean; /** en qué palabras del diccionario se levanta un brazo que el video no muestra (D-I8-46) */ sueltas?: boolean; palabras: { glosa: string; /** índice de private/i8/palabras con otro clip de partida, y cuál de sus entradas */ indice?: string; origen?: string; base?: string; /** el video de hoy muestra otra seña: "no empeora" no se aplica (D-I8-28, punto 5). Sin esto, "otro video" es la misma seña y se compara como "rehecho" (D-PN-17) */ otra?: boolean; /** ya activada: se vuelve a medir contra su clip de antes, con las reglas de ahora; los pasos que tiene */ repaso?: string; /** 2: con los pesos de la segunda vuelta (D-I8-34) */ ajuste?: number; /** quinta vuelta: con qué ajuste se activó la mano que tiene hoy */ previo?: number; /** novena vuelta: qué partes del ajuste se prueban, de más a menos */ partes?: number[]; /** duodécima vuelta: ya activada que no toca la cara; se prueba el contacto junto con la altura del tronco */ piel?: boolean; /** séptima vuelta: juntar las manos y, además, la altura del video de la duodécima (D-PN-17) */ alta?: boolean }[] }

/** doblez de las dos últimas articulaciones del dedo largo que empieza en el nudillo `b`, en radianes */
const doblez = (p: P3[], b: number) => { const u = (i: number) => { const d = [0, 1, 2].map((e) => p[i + 1][e] - p[i][e]), l = Math.hypot(...d) || 1; return d.map((x) => x / l); }, g = (i: number) => { const x = u(i), y = u(i + 1); return Math.acos(Math.max(-1, Math.min(1, x[0] * y[0] + x[1] * y[1] + x[2] * y[2]))); }; return g(b) + g(b + 1); };
const W = (q: Quien) => (q === "woman" ? "W" : "M"), num = (x: number | null | undefined): x is number => typeof x === "number" && Number.isFinite(x);
/** D-I8-28, punto 4, sin la parte que se mira: por qué no se puede activar (vacío si se puede) */
export function regla(a: Medidas, n: Medidas, at: { antes: number; nuevo: number }, sa?: { antes: Saltos; nuevo: Saltos }, /** D-I8-33: el clip de hoy está cortado y el nuevo no; el mismo clip completo, sin ajustar, y los saltos de hoy */ completo?: { m: Medidas; hoy: Saltos }, /** D-I8-44: solo cambia cómo entra y sale la mano; lo que tiene que mejorar es el salto */ entrada = false, /** D-I8-45: solo cambia la altura de la mano; lo que tiene que mejorar es su lugar */ altura = false): { pierde: string[]; gana: string[]; porque: string[] } {
  const fallas = (m: Medidas) => QUIENES.flatMap((q) => m[q].f.map((id) => `${id} (${W(q)})`)), A = fallas(a), N = fallas(n), pierde = N.filter((x) => !A.includes(x)), gana = A.filter((x) => !N.includes(x)), porque: string[] = [];
  if (pierde.length) porque.push(`deja de pasar: ${pierde.join(", ")}`);
  const baja = (id: string) => QUIENES.every((q) => { const x = a[q].v[id], y = n[q].v[id]; return num(x) && num(y) && y <= 0.8 * x; });
  if (!completo && !entrada && !altura && !gana.length && !(baja("yemas") && baja("yemas_p90"))) porque.push("fallan las mismas y la forma no mejora un 20 %");
  for (const q of QUIENES) {
    const x = (completo?.m ?? a)[q].v, y = n[q].v;
    if (num(x.amplitud) && num(y.amplitud) && Math.abs(y.amplitud / x.amplitud - 1) > 0.05 && Math.abs(y.amplitud - 1) >= Math.abs(x.amplitud - 1)) porque.push(`recorrido ${x.amplitud} → ${y.amplitud} (${W(q)})`);
    if (num(x.temblor) && num(y.temblor) && y.temblor - x.temblor > 0.02) porque.push(`temblor ${x.temblor} → ${y.temblor} (${W(q)})`);
    if (a[q].m2 && n[q].m2 === false) porque.push(`M2 deja de reconocerla (${W(q)})`);
  }
  if (at.nuevo > at.antes + 0.05) porque.push(`los dedos se atraviesan ${at.antes.toFixed(2)} → ${at.nuevo.toFixed(2)}`);
  if (sa) for (const q of QUIENES) for (const k of ["mano", "codo"] as const) { const x = sa.antes[q][k], y = sa.nuevo[q][k]; if (y > SALTO[k] && y > SALTO.veces * x) porque.push(`${k === "mano" ? "la mano" : "el codo"} salta ${x.toFixed(2)} → ${y.toFixed(2)} m en un cuadro (${W(q)})`); }
  if (sa && completo) for (const q of QUIENES) for (const k of ["mano", "codo"] as const) { const y = sa.nuevo[q][k]; if (y > TOPE && y > completo.hoy[q][k]) porque.push(`${k === "mano" ? "la mano" : "el codo"} se mueve ${y.toFixed(2)} m en un cuadro (${W(q)})`); }
  if (sa) for (const q of QUIENES) if (sa.nuevo[q].hunde > sa.antes[q].hunde + HUNDE) porque.push(`la mano se hunde en el cuerpo en más cuadros: ${sa.antes[q].hunde.toFixed(2)} → ${sa.nuevo[q].hunde.toFixed(2)} (${W(q)})`);
  if (sa && entrada) { const peor = (x: Saltos) => Math.max(...QUIENES.flatMap((q) => [x[q].mano, x[q].codo])), x = peor(sa.antes), y = peor(sa.nuevo); if (y > TOPE && y > x / 2) porque.push(`el salto no baja lo suficiente: ${x.toFixed(2)} → ${y.toFixed(2)} m en un cuadro`); }
  if (altura && !gana.length) {
    const media = (id: string, f: (x: number) => number) => [a, n].map((m) => QUIENES.reduce((k, q) => { const x = m[q].v[id]; return k + (num(x) ? f(x) : NaN); }, 0) / 2), [p0, p1] = media("posicion", (x) => x), [r0, r1] = media("amplitud", (x) => Math.abs(Math.log(x)));
    if (!(p1 <= 0.8 * p0) && !(r1 <= 0.8 * r0)) porque.push("fallan las mismas y ni el lugar ni el recorrido mejoran un 20 %");
  }
  return { pierde, gana, porque };
}

/** el clip de partida que el pedido nombra, si no es el que se ve hoy */
const entradaDe = (w: Pedido["palabras"][number], glosa = w.glosa) => (JSON.parse(readFileSync(path.join(PUBLICO, "avatars/private/i8/palabras", w.indice!), "utf8")) as { senas: (Entrada & { origen?: string })[] }).senas.find((e) => e.glosa === glosa && (!w.origen || e.origen === w.origen));
const correr = promisify(execFile), FFMPEG = process.env.FFMPEG ?? "ffmpeg", LADOS: Lado[] = ["left", "right"];
async function medir(pedido: string, parte: number, de: number) {
  const P = JSON.parse(readFileSync(pedido, "utf8")) as Pedido, dir = P.salida, PESOS_1 = { ...Object.assign(PESOS, P.pesos) }, cat = await cargarCatalogo(), mod = await cargarModelos();
  const av = Object.fromEntries(await Promise.all(QUIENES.map(async (q) => [q, await cargarAvatar(glb(q))]))) as Record<Quien, AvatarNode>;
  av.woman.sostener(restPose()); const C0 = av.woman.cuadro().mano, MA = { left: manoAvatar(C0.left), right: manoAvatar(C0.right) };
  type A = Animacion & { ref: Referencia | null };
  const mide = async (a: A): Promise<Medidas> => { const o = {} as Medidas; for (const q of QUIENES) { const m = await medirPalabra(av[q], a, mod), R = [...m.s1, ...m.s2]; o[q] = { v: Object.fromEntries(R.map((r) => [r.id, r.valor])), f: R.filter((r) => r.ok === false).map((r) => r.id), m2: m.s4 ? m.s4.ok : null, medible: m.medible ?? 1 }; } return o; };
  /** lo peor que se mete un dedo en otro o en la palma, en cinco instantes del tramo y en las manos que el video muestra (Woman: la mano es la misma en Man) */
  const mete = (a: A) => { const tr = tramoDe(a), hay = LADOS.filter((h) => (a.ref?.cuadros.filter((c) => c.mano[h]).length ?? 0) > 3); let x = -1; for (let k = 0; k < 5; k++) { av.woman.sostener(a.poses[Math.round(tr.a + ((tr.b - 1 - tr.a) * k) / 4)]); const C = av.woman.cuadro(); for (const h of hay) x = Math.max(x, atraviesa(new Mano(C.mano[h], h, av.woman.malla(h))).valor); } return x; };
  const salta = (a: A): Saltos => {
    const o = {} as Saltos, tr = tramoDe(a);
    for (const q of QUIENES) { const n = { left: 0, right: 0 }, C = recorrer(av[q], a, (t) => { if (t >= tr.a && t < tr.b) for (const h of LADOS) n[h] += Number(av[q].hundida(h) >= 0.5); }); let mano = 0, codo = 0; for (let t = tr.a + 1; t < tr.b; t++) for (const h of LADOS) { mano = Math.max(mano, dist(C[t].mano[h][0], C[t - 1].mano[h][0])); codo = Math.max(codo, dist(C[t].brazo[h].codo, C[t - 1].brazo[h].codo)); } o[q] = { mano, codo, hunde: Math.max(n.left, n.right) / Math.max(1, tr.b - tr.a) }; }
    return o;
  };
  /** los cuadros del tramo en que más se mueve una mano de uno al siguiente, separados entre sí (D-I8-44) */
  const saltosDe = (a: A) => {
    const tr = tramoDe(a), C = recorrer(av.woman, a), X: { t: number; h: Lado; v: number }[] = [], o: typeof X = [];
    for (let t = tr.a + 1; t < tr.b; t++) for (const h of LADOS) X.push({ t, h, v: Math.max(dist(C[t].mano[h][0], C[t - 1].mano[h][0]), dist(C[t].brazo[h].codo, C[t - 1].brazo[h].codo)) });
    for (const x of X.sort((p, q) => q.v - p.v)) if (x.v > TOPE && o.every((y) => Math.abs(y.t - x.t) > 6)) o.push(x);
    return o.length ? o : X.slice(0, 1);
  };
  /**
   * cuarta vuelta (D-I8-36): el controlador coloca la mano promediando la muñeca y tres yemas, así que al cambiar la forma de los dedos se corre la muñeca. Aquí
   * se corren los landmarks de la mano lo mismo en sentido contrario, hasta que la muñeca pasa por donde pasa con el clip de partida y los mismos pasos
   */
  const quieta = async (dato: (f?: Float32Array) => Promise<A>, F: Float32Array, aspect: number): Promise<Float32Array> => {
    const muneca = (a: A) => QUIENES.map((q) => serieAvatar(recorrer(av[q], a)).mano), a0 = await dato(), meta = muneca(a0), ref = a0.ref!, T = ref.cuadros.length, r = reloj(a0, ref), tr = tramoDe(a0), paso = r(1) - r(0) || 1;
    const nada = () => ({ left: Array(T).fill([0, 0]), right: Array(T).fill([0, 0]) }) as Record<Lado, [number, number][]>, C = nada(), E = { left: Array(T).fill(Infinity), right: Array(T).fill(Infinity) } as Record<Lado, number[]>; let D = nada();
    for (let it = 0; it <= QUIETA.vueltas; it++) {
      const m = muneca(await dato(correrManos(F, aspect, D))), sig = nada();
      for (const h of LADOS) for (let t = 0; t < T; t++) {
        const u = Math.min(tr.b - 1, Math.max(tr.a, t / paso)), i = Math.floor(u), k = u - i, j = Math.min(tr.b - 1, i + 1), en = (n: number, e: number) => QUIENES.reduce((c, _, q) => c + meta[q][h][n]!.w[e] - m[q][h][n]!.w[e], 0) / QUIENES.length;
        const falta = [0, 1].map((e) => (en(i, e) * (1 - k) + en(j, e) * k) * ref.hombros), queda = Math.hypot(...falta); if (queda < E[h][t]) { E[h][t] = queda; C[h][t] = D[h][t]; } else falta[0] = falta[1] = 0;
        const v = [0, 1].map((e) => C[h][t][e] + QUIETA.paso * falta[e]), l = Math.hypot(...v), tope = QUIETA.tope * ref.hombros; sig[h][t] = v.map((x) => (l > tope ? (x * tope) / l : x)) as [number, number];
      }
      D = sig;
    }
    return correrManos(F, aspect, C);
  };
  if (P.sueltas) {
    const o: Record<string, number> = {};
    for (const s of cat.signs) { const e = cat.byId.get(s.sign_id) as Entrada | undefined; if (!e?.file.endsWith(".f16")) continue; const n = sinSupuestas(decodeF16(new Uint8Array(readFileSync(path.join(PUBLICO, "avatars/private", e.file))).buffer), e.aspect).sueltos; if (n) o[s.glosa] = n; }
    writeFileSync(path.join(dir, "sueltas.json"), JSON.stringify(o)); return;
  }
  if (P.saltan) {                                                                    // D-I8-44: qué palabras de la lista tienen un salto o algo supuesto en el clip que se ve hoy
    const o: Record<string, { salto: number; supuestas: number }> = {};
    for (const [n, w] of P.palabras.entries()) { if (n % de !== parte) continue; const s = buscar(cat, w.glosa), e = s && (cat.byId.get(s.sign_id) as Entrada | undefined); if (!e?.ajustado_de) continue; const x = salta(await palabra(cat, s!)); o[w.glosa] = { salto: +Math.max(...QUIENES.flatMap((q) => [x[q].mano, x[q].codo])).toFixed(3), supuestas: sinSupuestas(decodeF16(new Uint8Array(readFileSync(path.join(PUBLICO, "avatars/private", e.file))).buffer), e.aspect).quitados }; }
    writeFileSync(path.join(dir, `saltan_${parte}.json`), JSON.stringify(o)); return;
  }
  const filas: Fila[] = [], tomas: unknown[] = [], videos: Promise<unknown>[] = [];
  for (const [n, w] of P.palabras.entries()) {
    if (n % de !== parte) continue;
    const s = buscar(cat, w.glosa); if (!s) { filas.push({ glosa: w.glosa, id: "", fuente: "", base: "", motivo: "no está entre las palabras visibles" }); continue; }
    let e0 = cat.byId.get(s.sign_id) as Entrada; const suya = e0;
    if (!e0) { filas.push({ glosa: w.glosa, id: s.sign_id, fuente: "", base: "", motivo: "no viene de un video: es una de las animaciones públicas" }); continue; }
    if (w.repaso !== undefined && e0.ajustado_de) { const { touch: _t, steps: _s, ...x } = original(e0); delete x.ajustado_de; e0 = x as Entrada; cat.byId.set(s.sign_id, e0 as LpEntry); }
    const hoy = await palabra(cat, s), otra = w.indice ? entradaDe(w, s.glosa) : null;
    const f: Fila = { glosa: s.glosa, id: hoy.id, fuente: hoy.fuente, base: w.base ?? "el de hoy" }; filas.push(f);
    if (w.indice && !otra) { f.motivo = `no hay ${w.origen ?? "clip"} en ${w.indice}`; continue; }
    // quinta vuelta (D-I8-37): la mano ya está ajustada; se prueba con el contacto sobre la piel y, si no basta, se ajusta otra vez para que apunte a la cara. Sexta
    // (D-I8-38): lo mismo con las que no se habían activado, que no tienen una mano ajustada de la que partir. Séptima (D-I8-39): las dos manos se juntan donde se tocan; la
    // mano y el contacto con la cara que ya tenía la palabra no cambian
    const gira = w.ajuste === 14; if (gira && e0.ajustado_de) { const { touch: _t, steps: _s, skin: _k, hands: _h, ajustado_de: _a, ...x } = original(e0); e0 = x as Entrada; }   // la mano se ajusta otra vez, desde el clip sin ajustar
    const alta = w.ajuste === 12, suelta = w.ajuste === 13, entra = w.ajuste === 11 || alta || suelta, otra7 = w.ajuste === 7, cede = w.ajuste === 15, medias = w.ajuste === 10 || cede || entra, otra5 = w.ajuste === 5 || w.ajuste === 10 || cede || !!w.piel, ya = suelta || cede || ((otra5 || otra7 || entra) && e0.ajustado_de) ? e0 : null, solo = entra && !!ya && !w.piel; if (alta && !ya && !w.partes) { f.motivo = "no tiene la mano ajustada"; continue; } if (ya) { const { touch: _t, steps: _s, skin: _k, hands: _h, ajustado_de: _a, ...x } = original(e0); e0 = x as Entrada; }
    let conCara = otra5 || w.ajuste === 6 || (otra7 && !!ya?.steps?.skin); const previo = (w.ajuste ?? 1) >= 5 ? w.previo ?? 1 : w.ajuste ?? 1;
    const { touch: _t0, steps: _s0, skin: _k0, hands: _h0, ajustado_de: _a0, ...sinAjuste } = e0;   // un clip de otro video no hereda el ajuste del de hoy (N07)
    const e: Entrada = otra ? { ...sinAjuste, ...otra, sign_id: e0.sign_id, fuente: otra.fuente ?? e0.fuente, i8: true } : e0, ref = e.ajustado_de ? null : refPalabra(e);
    if (!ref) { f.motivo = e.ajustado_de ? "ya está ajustada" : "sus landmarks de referencia no están en esta máquina"; continue; }
    if (ref.girada) { f.motivo = "la persona no está de frente: la forma no se puede medir ni ajustar"; continue; }
    const juntas = solo || cede ? ya!.hands ?? [] : otra7 ? manos(e) : []; if (otra7 && !juntas.length) { f.motivo = "el video no muestra las manos tocándose"; continue; }
    const cara = solo ? ya!.skin ?? {} : conCara || entra || gira ? piel(e) : {}; if (entra) conCara = Object.keys(cara).length > 0; if (conCara && !Object.keys(cara).length) { f.motivo = "el video no muestra ninguna yema quieta sobre la cara"; continue; }
    Object.assign(PESOS, PESOS_1, [2, 4].includes(previo) ? AJUSTE_2 : {}, [3, 4].includes(previo) ? AJUSTE_3 : {}, conCara ? AJUSTE_5 : {});
    const lee = (g: string) => decodeF16(new Uint8Array(readFileSync(path.join(PUBLICO, "avatars/private", g))).buffer), crudo = lee(e.file);
    const ajustes = (gira ? RIGIDEZ : [undefined]).map((k) => { if (k !== undefined) PESOS.angulo = k; return { k, r: ajustarManos(crudo, e.aspect, ref.palma, MA, undefined, conCara ? skinTracks(cara, crudo.length / (132 * 4)) : undefined) }; }), { r } = ajustes[0];
    f.cuadros = r.cuadros.left + r.cuadros.right; f.abiertos = +r.abiertos.toFixed(3); f.antes = await mide(hoy);
    // D-I8-33: el clip de hoy está cortado; lo que depende de cuánto dura se compara con el completo sin ajustar
    let base = hoy, completo: { m: Medidas; hoy: Saltos } | undefined;
    if ((w.base === "rehecho" || w.base === "otro video") && otra && !w.otra) { cat.byId.set(s.sign_id, e as LpEntry); base = await palabra(cat, s); completo = { m: await mide(base), hoy: salta(hoy) }; }
    const nueva = `${path.basename(e.file, ".f16")}_aj${w.ajuste ?? ""}`, pasos: Pasos[] = cede ? conPiel(ya!.steps ?? PASOS[0], { skin: true, shoulder: true, entry: true }) : solo ? [{ ...ya!.steps, ...(alta ? { high: true } : { entry: true }) }] : otra7 ? conPiel(ya?.steps ?? PASOS[0], { ...(conCara ? { skin: true } : {}), hands: true, ...(w.alta ? { high: true } : {}) }) : gira ? [...PASOS.map((p) => ({ ...p, entry: true })), { ...PASOS[0], entry: true, high: true }, ...(Object.keys(cara).length ? conPiel(PASOS[0], { skin: true, entry: true }) : [])] : (conCara ? conPiel(ya?.steps ?? PASOS[0]) : PASOS as Pasos[]).map((p) => (entra ? { ...p, entry: true, ...(alta ? { high: true } : {}) } : p));
    const limpio = solo && !alta ? sinSupuestas(lee(ya!.file), e.aspect) : null; if (limpio) f.supuestas = limpio.quitados;
    type Plan = { steps: Pasos; clave: string; touch: NonNullable<Entrada["touch"]>; frames: Float32Array | null; parte: number; F: Float32Array; /** decimocuarta vuelta: rigidez de los dedos */ k?: number };
    const planes: Plan[] = gira ? ajustes.flatMap(({ k, r: x }) => { const F = sinSupuestas(x.frames, e.aspect).F; return pasos.map((steps) => ({ steps, clave: nueva, touch: x.touch, frames: null, parte: 1, F, k })); }) : [...(ya ? pasos.map((steps) => ({ steps, clave: limpio?.quitados || !ya.ajustado_de ? nueva : path.basename(ya.file, ".f16"), touch: ya.touch!, frames: (limpio?.F ?? lee(ya.file)) as Float32Array | null, parte: 1, F: r.frames })) : []), ...(ya && (cede || otra7 || (entra && !w.piel)) ? [] : (w.partes ?? [1]).flatMap((parte) => { const F0 = parte === 1 ? r.frames : r.parcial(parte), F = entra ? sinSupuestas(F0, e.aspect).F : F0; return pasos.map((steps) => ({ steps, clave: nueva, touch: r.touch, frames: null as Float32Array | null, parte, F })); }))];
    const plenos = (medias && conCara && !solo) || gira ? planes.flatMap((p) => gira && !p.steps.skin ? [{ ...p, c: null as Contacto | null, cara }] : CONTACTOS.map((c) => ({ ...p, c: c as Contacto | null, cara: piel(e, c) }))) : planes.map((p) => ({ ...p, c: null as Contacto | null, cara }));
    const mAntes = mete(base), sAntes = salta(base); let mejor: { x: ReturnType<typeof regla>; m: Medidas; a: A; at: { antes: number; nuevo: number }; sa: { antes: Saltos; nuevo: Saltos }; plan: (typeof plenos)[number]; dato: Uint16Array } | null = null;
    const hechos = new Map<string, Float32Array>();                                  // las variantes del contacto comparten la mano ajustada
    for (const plan of plenos) {
      const { steps } = plan, paso = `${plan.k ?? ""} ${plan.parte} ${JSON.stringify({ ...steps, skin: false })}`; let F = plan.frames;
      if (gira && mejor && !mejor.x.porque.length) { const quedan = QUIENES.flatMap((q) => mejor!.m[q].f); if ((steps.skin && !quedan.includes("contacto_cara")) || (steps.high && !quedan.some((id) => id === "amplitud" || id === "posicion"))) continue; }   // ese paso no tiene nada que corregir
      if (!F) F = hechos.get(paso) ?? (previo === 4 ? await quieta((x) => { cat.byId.set(s.sign_id, { ...e, ...(x ? { touch: plan.touch } : {}), steps: { ...steps, skin: false, hands: false, ...(w.alta ? { high: false } : {}) } } as LpEntry); return palabra(cat, s, x && (() => x)); }, plan.F, e.aspect) : plan.F); if (!plan.frames) hechos.set(paso, F);
      const dato = f16(F), frames = decodeF16(dato.buffer as ArrayBuffer);
      cat.byId.set(s.sign_id, { ...e, touch: plan.touch, steps, ...(steps.skin ? { skin: plan.cara } : {}), ...(steps.hands ? { hands: juntas } : {}) } as LpEntry); const a = await palabra(cat, s, () => frames), m = await mide(a), at = { antes: mAntes, nuevo: mete(a) }, sa = { antes: sAntes, nuevo: salta(a) }, x = regla(f.antes, m, at, w.otra ? undefined : sa, completo, solo && !alta, solo && alta);
      const puntos = (y: { x: typeof x; m: Medidas }) => (w.otra ? 0 : 100 * y.x.porque.length) + QUIENES.reduce((k, q) => k + y.m[q].f.length, 0);
      if (!mejor || puntos({ x, m }) < puntos(mejor)) mejor = { x, m, a, at, sa, plan, dato };
      if ((!x.porque.length || w.otra) && QUIENES.every((q) => !m[q].f.length)) break;
    }
    cat.byId.set(s.sign_id, suya as LpEntry);
    const { x, m, a, at, sa, dato: elegido, plan: { steps, clave, touch, parte: lleva, k: rigidez, c: contacta, cara: suCara } } = mejor!; if (gira) conCara = !!steps.skin; writeFileSync(path.join(dir, `${clave}.f16`), elegido);
    const limpia: Entrada = { ...e, file: `i8/palabras/${clave}.f16`, touch, steps, ...(steps.skin ? { skin: suCara } : {}), ...(steps.hands ? { hands: juntas } : {}), ajustado_de: { file: e.file, ...(e.i8 ? { i8: true } : {}) } }; delete limpia.i8;
    Object.assign(f, { nuevo: m, atraviesa: at, saltos: sa, pasos: steps, ...(w.partes ? { parte: lleva } : {}), ...(rigidez ? { rigidez } : {}), ...(contacta ? { contacto: contacta } : {}), pierde: x.pierde, gana: x.gana, porque: w.otra ? [] : x.porque, entrada: limpia, clave });
    if (P.sinTomas || f.porque!.length || w.repaso === (Object.keys(steps).join("+") || "ninguno")) continue;                                // la que no cumple la regla no se activa: no hace falta mirarla
    // tomas de la lámina: tres instantes de la mano (hoy, nuevo y nuevo de lado) y el cuerpo en el pico; del video, los mismos instantes
    if (alta && solo) {                                                                       // D-I8-45: donde más cambia la altura en Man, y donde esa mano está más lejos de ahí en vertical
      const v = pedidoPalabra(a).instantes[1].video, r1 = reloj(a, ref), T = a.poses.length, tr = tramoDe(a), nom = `${String(n).padStart(2, "0")}`, [Ch, Cn] = [hoy, a].map((y) => recorrer(av.man, y)), { serie } = serieDe(a, ref);
      const D = LADOS.flatMap((h) => Array.from({ length: tr.b - tr.a }, (_, i) => ({ t: tr.a + i, h })).filter(({ t }) => serie.mano[h][t]?.ok[0]).map((x) => ({ ...x, v: dist(Ch[x.t].mano[h][0], Cn[x.t].mano[h][0]), y: serie.mano[h][x.t]!.w[1] }))).sort((p, q) => q.v - p.v), X = D.slice(0, 1);
      if (X.length) { const o = D.filter((x) => x.h === X[0].h && Math.abs(x.t - X[0].t) > 5).sort((p, q) => Math.abs(q.y - X[0].y) - Math.abs(p.y - X[0].y))[0]; if (o) X.push(o); }
      for (const [k, { t }] of X.entries()) {
        for (const [id, y, q] of [["n", a, "woman"], ["i", hoy, "man"], ["m", a, "man"]] as const) tomas.push({ f: `${nom}_a${k}${id}.png`, t: { url: ASL_MODELS[q], poses: y.poses.slice(Math.max(0, t - 8), Math.min(T - 1, t) + 1), vista: "cuerpo", lado: "right", W: 300, H: 300 } });
        if (ref.video) videos.push(correr(FFMPEG, ["-v", "error", "-y", "-ss", (ref.video.t0 + r1(t) / ref.fps).toFixed(4), "-i", ref.video.archivo, "-frames:v", "1", path.join(dir, `${nom}_a${k}v.png`)]).catch(() => null));
      }
      writeFileSync(path.join(dir, `plan_${nom}.json`), JSON.stringify({ n, nom, glosa: s.glosa, altura: X, video: v, antes: f.antes, nuevo: m, porque: f.porque })); continue;
    }
    if (solo) {
      const v = pedidoPalabra(a).instantes[1].video, r1 = reloj(a, ref), T = a.poses.length, S0 = saltosDe(hoy), X = S0.slice(0, 1), nom = `${String(n).padStart(2, "0")}`;
      const Ch = recorrer(av.woman, hoy), Cn = recorrer(av.woman, a), tr = tramoDe(a), D = LADOS.flatMap((h) => Array.from({ length: tr.b - tr.a }, (_, i) => ({ t: tr.a + i, h, v: dist(Ch[tr.a + i].mano[h][0], Cn[tr.a + i].mano[h][0]) }))).sort((p, q) => q.v - p.v), lejos = [...D.filter((x) => x.v > 0.08), ...S0.slice(1)].find((x) => Math.abs(x.t - X[0].t) > 5); if (lejos) X.push(lejos);
      for (const [k, { t }] of X.entries()) {
        for (const [id, y, q, d] of [["h0", hoy, "woman", -1], ["h1", hoy, "woman", 0], ["n0", a, "woman", -4], ["n1", a, "woman", -2], ["n2", a, "woman", 0], ["n3", a, "woman", 2], ["m0", a, "man", 0]] as const) { const i = Math.min(T - 1, Math.max(0, t + d)); tomas.push({ f: `${nom}_s${k}${id}.png`, t: { url: ASL_MODELS[q], poses: y.poses.slice(Math.max(0, i - 8), i + 1), vista: "cuerpo", lado: "right", W: 300, H: 300 } }); }
        if (ref.video) videos.push(correr(FFMPEG, ["-v", "error", "-y", "-ss", (ref.video.t0 + r1(t) / ref.fps).toFixed(4), "-i", ref.video.archivo, "-frames:v", "1", path.join(dir, `${nom}_s${k}v.png`)]).catch(() => null));
      }
      writeFileSync(path.join(dir, `plan_${nom}.json`), JSON.stringify({ n, nom, glosa: s.glosa, entrada: X, saltos: sa, video: v, antes: f.antes, nuevo: m, porque: f.porque })); continue;
    }
    const pn = pedidoPalabra(a), ph = otra ? pedidoPalabra(hoy) : pn, poses = (y: A, i: number): RigPose[] => y.poses.slice(Math.max(0, i - 8), i + 1), nom = `${String(n).padStart(2, "0")}`;
    const pinta = (k: string, y: A, i: number, lado: Lado, q: Quien, mas: object) => tomas.push({ f: `${nom}_${k}.png`, t: { url: ASL_MODELS[q], poses: poses(y, i), vista: "mano", lado, W: 300, H: 300, ...mas } });
    const plan = pn.instantes.map((x2, k) => {
      const h = ph.instantes[k]; pinta(`h${k}`, hoy, h.i, h.lado, "woman", {}); pinta(`n${k}`, a, x2.i, x2.lado, "woman", {}); pinta(`g${k}`, a, x2.i, x2.lado, "woman", { giro: x2.lado === "right" ? -40 : 40 });
      if (x2.video) videos.push(correr(FFMPEG, ["-v", "error", "-y", "-ss", x2.video.t.toFixed(4), "-i", x2.video.archivo, "-frames:v", "1", path.join(dir, `${nom}_v${k}.png`)]).catch(() => null));
      return x2.video;
    });
    const p = pn.instantes[1]; for (const [k, y, q, i] of [["ch", hoy, "woman", ph.instantes[1].i], ["cn", a, "woman", p.i], ["cm", a, "man", p.i]] as const) pinta(k, y, i, p.lado, q, { vista: "cuerpo" });
    // y los dos contactos más largos con la cara, de frente y de lado: lo que cambia en la quinta vuelta
    const contacto: unknown[] = [];
    if (conCara && !otra7) {
      const { serie, cara: ov } = serieDe(a, ref), tr = contactosPosibles(serie, ov, ref.hombros, tramoDe(a)).cara, T = LADOS.flatMap((h) => tr[h].map((t) => ({ h, i: Math.floor((t.a + t.b) / 2), n: t.b - t.a }))).sort((p1, p2) => p2.n - p1.n).slice(0, 2);
      for (const [k, { h, i }] of T.entries()) {
        const c = ref.cuadros[Math.min(ref.cuadros.length - 1, Math.round(reloj(a, ref)(i)))].cara, lado70 = h === "right" ? -70 : 70;
        for (const [id, y, q, giro] of [["h0", hoy, "woman", 0], ["h7", hoy, "woman", lado70], ["n0", a, "woman", 0], ["n7", a, "woman", lado70], ["i0", hoy, "man", 0], ["m0", a, "man", 0], ["m7", a, "man", lado70]] as const) pinta(`t${k}${id}`, y, i, h, q, { vista: "cara", giro });
        if (ref.video) videos.push(correr(FFMPEG, ["-v", "error", "-y", "-ss", (ref.video.t0 + reloj(a, ref)(i) / ref.fps).toFixed(4), "-i", ref.video.archivo, "-frames:v", "1", path.join(dir, `${nom}_t${k}v.png`)]).catch(() => null));
        contacto.push({ cara: c && { centro: c.c, ry: c.ry } });
      }
    }
    // las tres veces que más duran juntas las manos, igual: lo que cambia en la séptima vuelta
    if (otra7) {
      const { serie, cara: ov } = serieDe(a, ref), T = contactosPosibles(serie, ov, ref.hombros, tramoDe(a)).manos.sort((p1, p2) => p2.b - p2.a - (p1.b - p1.a)).slice(0, 3);
      for (const [k, x7] of T.entries()) {
        const i = Math.floor((x7.a + x7.b) / 2), c = ref.cuadros[Math.min(ref.cuadros.length - 1, Math.round(reloj(a, ref)(i)))], P0 = LADOS.flatMap((h) => c.mano[h]?.p ?? []), xs = P0.map((q) => q[0]), ys = P0.map((q) => q[1]);
        for (const [id, y, q, giro] of [["h0", hoy, "woman", 0], ["h7", hoy, "woman", -70], ["n0", a, "woman", 0], ["n7", a, "woman", -70], ["i0", hoy, "man", 0], ["m0", a, "man", 0], ["m7", a, "man", -70]] as const) pinta(`t${k}${id}`, y, i, "right", q, { vista: "manos", giro });
        if (ref.video) videos.push(correr(FFMPEG, ["-v", "error", "-y", "-ss", (ref.video.t0 + reloj(a, ref)(i) / ref.fps).toFixed(4), "-i", ref.video.archivo, "-frames:v", "1", path.join(dir, `${nom}_t${k}v.png`)]).catch(() => null));
        contacto.push({ mano: { centro: P0.length ? [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2] : null, palma: ref.palma * 1.25 } });
      }
    }
    // y los dos cuadros en que más cambia el doblez de un dedo, de frente y de lado: ahí se ve si un puño se abre (D-I8-38)
    if (!otra5 && !otra7 && hoy.poses.length === a.poses.length) {
      const Ch = recorrer(av.woman, hoy), Cn = recorrer(av.woman, a), r2 = reloj(a, ref), en = (i: number) => ref.cuadros[Math.min(ref.cuadros.length - 1, Math.round(r2(i)))], tr = tramoDe(a), X: { h: Lado; i: number; v: number }[] = [];
      for (const h of LADOS) for (let i = tr.a; i < tr.b; i++) if (en(i).mano[h]) X.push({ h, i, v: Math.max(...[5, 9, 13, 17].map((b) => Math.abs(doblez(Ch[i].mano[h], b) - doblez(Cn[i].mano[h], b)))) });
      X.sort((p1, p2) => p2.v - p1.v); const dos = X.slice(0, 1).concat(X.filter((x) => Math.abs(x.i - X[0].i) > 8 || x.h !== X[0].h).slice(0, 1));
      for (const { h, i } of dos) {
        const k = contacto.length, l70 = h === "right" ? -70 : 70, P0 = en(i).mano[h]!.p, xs = P0.map((q) => q[0]), ys = P0.map((q) => q[1]);
        for (const [id, y, q, giro] of [["h0", hoy, "woman", 0], ["h7", hoy, "woman", l70], ["n0", a, "woman", 0], ["n7", a, "woman", l70], ["i0", hoy, "man", 0], ["m0", a, "man", 0], ["m7", a, "man", l70]] as const) pinta(`t${k}${id}`, y, i, h, q, { giro });
        if (ref.video) videos.push(correr(FFMPEG, ["-v", "error", "-y", "-ss", (ref.video.t0 + r2(i) / ref.fps).toFixed(4), "-i", ref.video.archivo, "-frames:v", "1", path.join(dir, `${nom}_t${k}v.png`)]).catch(() => null));
        contacto.push({ mano: { centro: [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2], palma: ref.palma } });
      }
    }
    writeFileSync(path.join(dir, `plan_${nom}.json`), JSON.stringify({ n, nom, glosa: s.glosa, contacto, video: plan, pasos: steps, antes: f.antes, nuevo: m, porque: f.porque, base: f.base }));
  }
  await Promise.all(videos);
  writeFileSync(path.join(dir, `tomas_${parte}.json`), JSON.stringify(tomas)); writeFileSync(path.join(dir, `filas_${parte}.json`), JSON.stringify(filas));
}

/** de una lista de palabras, las que en su video tocan la cara con una yema: las que pueden entrar en la sexta vuelta (D-I8-38) */
async function tocan(pedido: string, salida: string) {
  const cat = await cargarCatalogo(), P = JSON.parse(readFileSync(pedido, "utf8")) as Pedido["palabras"];
  writeFileSync(salida, JSON.stringify(P.filter((w) => {
    const s = buscar(cat, w.glosa), e = s && (cat.byId.get(s.sign_id) as Entrada | undefined); if (!e) return false;
    return Object.keys(piel(w.indice ? entradaDe(w) ?? e : e)).length > 0;
  })));
}

export default async function ([orden, a, b, c]: string[]) {
  if (orden === "tocan") return tocan(a, b);
  if (orden === "medir") return medir(a, Number(b), Number(c));
  const T = Array.from({ length: Number(b) }, (_, i) => JSON.parse(readFileSync(path.join(a, `tomas_${i}.json`), "utf8")) as { f: string; t: Parameters<typeof fotografiar>[0][number]["t"] }[]).flat();
  await fotografiar(T.map((x) => ({ f: path.join(a, x.f), t: x.t })), 6);
}
