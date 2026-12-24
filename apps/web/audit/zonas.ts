/**
 * P-28 y P-31 (D-I8-53 y D-I8-59): en las señas que se hacen en la cara, el cuello o el pecho, la mano del avatar tiene que quedar en la misma zona de su propio
 * cuerpo y no soltarlo. Si ASL-LEX no conoce la palabra vale, provisional, la zona del video (`zona_video`). Alturas en anchos de hombro sobre la línea de los hombros.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import type { AvatarNode, Cuadro } from "./avatar";
import { type Animacion, type Quien, QUIENES } from "./catalogo";
import { dist, type Lado, mediana, type P3 } from "./geom";
import { recorrer, serieDe, tramoDe } from "./medir";
import { medida, type Serie, type Tramo, U2 } from "./proyeccion";
import type { Rasgo } from "./rasgos";
import { DATOS, type Referencia } from "./referencia";

export type Zona = "cara" | "cuello" | "pecho";
/** `null`: ASL-LEX no la tiene o no es unánime; `fuera`: se hace en el aire, en la otra mano o en el brazo */
export type Lugar = { zona: Zona | "fuera"; toca: boolean } | null;
const Z = { bajo: -0.7, cuello: 0.18, pecho: 0.6, min: 3 }, LADOS: Lado[] = ["left", "right"];

export const limpia = (s: string) => s.toLowerCase().replace(/[_\W]+/g, " ").trim();
export function csv(t: string): string[][] {
  const filas: string[][] = []; let f: string[] = [], c = "", q = false;
  for (let i = 0; i < t.length; i++) { const x = t[i]; if (q) { if (x !== '"') c += x; else if (t[i + 1] === '"') { c += x; i++; } else q = false; } else if (x === '"') q = true; else if (x === ",") { f.push(c); c = ""; } else if (x === "\n") { f.push(c.replace(/\r$/, "")); filas.push(f); f = []; c = ""; } else c += x; }
  return filas;
}
let lex: Map<string, Lugar> | null = null;
/** lugar de una palabra según ASL-LEX 2.0 (CC BY-NC: se lee aquí y no se copia al repositorio) */
export function lugarDe(glosa: string): Lugar {
  if (!lex) {
    lex = new Map(); const f = path.join(DATOS, "raw/asllex/Data Files/signdata.csv");
    if (existsSync(f)) {
      const [cab, ...filas] = csv(readFileSync(f, "latin1")), k = (n: string) => cab.findIndex((x) => x.replace(/^\W+/, "") === n), [e, d, M, m, c] = ["EntryID", "DominantTranslation", "MajorLocation.2.0", "MinorLocation.2.0", "Contact.2.0"].map(k), por = new Map<string, NonNullable<Lugar>[]>();
      for (const r of filas) {
        const zona = ({ Head: "cara", Body: r[m] === "Neck" ? "cuello" : "pecho", Neutral: "fuera", Hand: "fuera", Arm: "fuera" } as Record<string, Zona | "fuera">)[r[M]]; if (!zona) continue;
        for (const g of new Set([limpia(r[e].replace(/_\d+$/, "")), limpia(r[d] ?? "")])) if (g) (por.get(g) ?? por.set(g, []).get(g)!).push({ zona, toca: r[c] === "1" });
      }
      for (const [g, xs] of por) lex.set(g, xs.every((x) => x.zona === xs[0].zona) ? { zona: xs[0].zona, toca: xs.every((x) => x.toca) } : null);
    }
  }
  return lex.get(limpia(glosa)) ?? null;
}

type Cara = { c: [number, number]; rx: number; ry: number } | null;
/** puntos de la mano que en ese cuadro del video caen en la zona */
export function puntosEn(ref: Serie, cara: Cara, S: number, h: Lado, t: number, z: Zona): number[] {
  const m = ref.mano[h][t]; if (!m || !m.ok[0] || !cara) return [];
  const menton = cara.c[1] - cara.ry / S;
  return m.dedos.flatMap((d, j) => {
    const x = m.w[0] + d[0] * ref.razon, y = m.w[1] + d[1] * ref.razon; if (!m.ok[j]) return [];
    const si = z === "cara" ? (((x - cara.c[0]) * S) / cara.rx) ** 2 + (((y - cara.c[1]) * S) / cara.ry) ** 2 <= 1 : z === "cuello" ? Math.abs(x) <= Z.cuello && y >= 0 && y < menton : Math.abs(x) <= Z.pecho && y >= Z.bajo && y < 0;
    return si ? [j] : [];
  });
}
const ZONAS: Zona[] = ["cara", "cuello", "pecho"];
/** la zona en que una mano tiene más puntos en ese cuadro; null si no está en ninguna */
const zonaMayor = (ref: Serie, cara: Cara, S: number, h: Lado, t: number) => ZONAS.map((z) => ({ z, J: puntosEn(ref, cara, S, h, t, z) })).sort((x, y) => y.J.length - x.J.length).filter((x) => x.J.length)[0] ?? null;
/** dónde se hace la seña según el video: lo que más cuadros ocupa entre las tres zonas y ninguna, con las dos manos (D-I8-59) */
export function zonaDelVideo(ref: Serie, cara: (t: number) => Cara, S: number, tr: Tramo): Zona | null {
  const n = new Map<Zona | null, number>();
  for (const h of LADOS) for (let t = tr.a; t < tr.b; t++) if (ref.mano[h][t]?.ok[0]) { const z = zonaMayor(ref, cara(t), S, h, t)?.z ?? null; n.set(z, (n.get(z) ?? 0) + 1); }
  return [...n].sort((x, y) => y[1] - x[1])[0]?.[0] ?? null;
}
/** cuánto se sale de la zona de su cuerpo un punto a la altura `y`, con el mentón en `menton` */
export const sale = (z: Zona, y: number, menton: number) => Math.max(0, z === "cara" ? menton - y : z === "cuello" ? Math.max(y - menton, -y) : Math.max(y, Z.bajo - y));

export interface TramoZona extends Tramo { h: Lado; z: Zona; J: number[][] }
/** racha de cuadros en que `de` da la misma zona */
export function rachas(tr: Tramo, h: Lado, de: (t: number) => { z: Zona; J: number[] } | null): TramoZona[] {
  const o: TramoZona[] = []; let x: TramoZona | null = null;
  for (let t = tr.a; t <= tr.b; t++) { const y = t < tr.b ? de(t) : null; if (x && (!y || y.z !== x.z)) { if (t - x.a >= Z.min) o.push({ ...x, b: t }); x = null; } if (y) { x ??= { a: t, b: t, h, z: y.z, J: [] }; x.J.push(y.J); } }
  return o;
}
export function salidaDe(q: TramoZona, C: Cuadro[], menton: number): number {
  return mediana(q.J.map((J, k) => { const c = C[q.a + k], S = dist(c.brazo.left.hombro, c.brazo.right.hombro), y0 = (c.brazo.left.hombro[1] + c.brazo.right.hombro[1]) / 2; return mediana(J.map((j) => sale(q.z, (c.mano[q.h][j][1] - y0) / S, (c.nariz[1] + menton - y0) / S))); }));
}

export interface Zonas { medidas: Record<Quien, Rasgo[]>; tramos: (TramoZona & { sale: Record<Quien, number>; piel: Record<Quien, number>; /** el contacto cuenta */ toca: boolean })[]; /** dónde y cuántos cuadros toca Woman la cabeza o el tronco: para comprobar el caso (c) */ toques: { z: Zona; n: number }[] }
/** la mano `d` anchos de hombro más abajo: el error a propósito de `zona` */
export const masAbajo = (d: number) => (C: Cuadro[]): Cuadro[] => C.map((c) => { const k = d * dist(c.brazo.left.hombro, c.brazo.right.hombro), b = (m: P3[]) => m.map((p): P3 => [p[0], p[1] - k, p[2]]); return { ...c, mano: { left: b(c.mano.left), right: b(c.mano.right) } }; });
/** `n` palabras con lugar conocido en la cara, el cuello o el pecho, por hash */
export const conLugar = (glosas: string[], n: number) => { const h = (g: string) => createHash("sha256").update(`T14-zona:${g}`).digest("hex"); return glosas.filter((g) => { const L = lugarDe(g); return L && L.zona !== "fuera"; }).sort((a, b) => (h(a) < h(b) ? -1 : 1)).slice(0, n); };
/** `cambiar`: para introducir un error en los dos avatares */
export function medirZonas(av: Record<Quien, AvatarNode>, a: Animacion & { ref: Referencia | null }, L: Lugar = lugarDe(a.glosa), cambiar?: (C: Cuadro[]) => Cuadro[], /** mide también las palabras en que no decide nada (ver_zonas.ts) */ todas = false): Zonas {
  const nada = (v = NaN): Rasgo[] => [medida("zona", "cuánto sale la mano de su zona: cara, cuello o pecho (anchos de hombro)", v, "max", U2.zona), medida("zona_video", "lo mismo, con la zona que se ve en el video: provisional (anchos de hombro)", NaN, "max", U2.zona), medida("contacto_cuerpo", "contacto con el cuello o el pecho: distancia de la piel (m)", NaN, "max", U2.contacto)];
  const informa = (rs: Rasgo[]) => rs.map((r) => ({ ...r, ok: null })), vacio = { medidas: { woman: nada(), man: nada() }, tramos: [], toques: [] };
  if (!a.ref || a.ref.girada || (!todas && L?.zona === "fuera")) return vacio;
  const S = a.ref.hombros, { serie, cara } = serieDe(a, a.ref), tr = tramoDe(a), menton = (q: Quien) => av[q].ctl.reach.face?.chin ?? NaN;
  if (!L && !todas) {   // nadie dice el lugar: el del video, sin contacto
    const Zv = zonaDelVideo(serie, cara, S, tr), T = Zv ? LADOS.flatMap((h) => rachas(tr, h, (t) => { const J = puntosEn(serie, cara(t), S, h, t, Zv); return J.length ? { z: Zv, J } : null; })) : []; if (!T.length) return vacio;
    const C = Object.fromEntries(QUIENES.map((q) => { const c = recorrer(av[q], a); return [q, cambiar ? cambiar(c) : c]; })) as Record<Quien, Cuadro[]>, tramos = T.map((x) => ({ ...x, sale: Object.fromEntries(QUIENES.map((q) => [q, salidaDe(x, C[q], menton(q))])) as Record<Quien, number>, piel: { woman: NaN, man: NaN }, toca: false }));
    const de = (q: Quien) => nada().map((r) => (r.id === "zona_video" ? medida(r.id, r.dice, Math.max(...tramos.map((x) => x.sale[q])), "max", U2.zona) : r));
    return { medidas: { woman: de("woman"), man: de("man") }, tramos, toques: [] };
  }
  // en qué zona está la mano del video: la de ASL-LEX si se conoce; si no, la que tiene más puntos
  const zonaEn = (h: Lado, t: number, todas: boolean) => { const zs = L && !todas ? (L.zona === "fuera" ? [] : [L.zona]) : (["cara", "cuello", "pecho"] as Zona[]); return zs.map((z) => ({ z, J: puntosEn(serie, cara(t), S, h, t, z) })).sort((x, y) => y.J.length - x.J.length).filter((x) => x.J.length)[0] ?? null; };
  const D = { woman: { left: [], right: [] }, man: { left: [], right: [] } } as Record<Quien, Record<Lado, number[]>>;
  const mide = (q: Quien, si: (h: Lado, i: number) => Zona | null) => recorrer(av[q], a, (i) => { for (const h of LADOS) { const z = si(h, i); if (z) D[q][h][i] = z === "cara" ? av[q].aCabeza(h) : av[q].aTronco(h); } });
  const cerca = (h: Lado, i: number): Zona | null => { for (let d = 0; d <= 3; d++) for (const t of [i - d, i + d]) if (t >= tr.a && t < tr.b) { const z = zonaEn(h, t, !L || L.zona === "fuera"); if (z) return z.z; } return null; };
  const C = { woman: mide("woman", cerca) } as Record<Quien, Cuadro[]>, tocaW = (h: Lado, t: number) => (D.woman[h][t] ?? Infinity) <= U2.contacto;
  const porToque = LADOS.flatMap((h) => rachas(tr, h, (t) => (tocaW(h, t) ? zonaEn(h, t, true) : null)));
  const toques = porToque.map((q) => ({ z: q.z, n: q.b - q.a }));
  const T = L ? LADOS.flatMap((h) => rachas(tr, h, (t) => zonaEn(h, t, false))) : porToque;
  if (!T.length) return { ...vacio, toques };
  C.man = mide("man", (h, i) => T.find((q) => q.h === h && i >= q.a - 3 && i < q.b + 3)?.z ?? null); if (cambiar) for (const q of QUIENES) C[q] = cambiar(C[q]);
  const piel = (q: Quien, x: TramoZona) => Math.min(0.04, ...D[q][x.h].slice(Math.max(0, x.a - 3), x.b + 3).filter((d) => d !== undefined));
  const tramos = T.map((x) => { const p = { woman: piel("woman", x), man: piel("man", x) }; return { ...x, sale: Object.fromEntries(QUIENES.map((q) => [q, salidaDe(x, C[q], menton(q))])) as Record<Quien, number>, piel: p, toca: x.z !== "cara" && p.woman <= U2.contacto && (L ? L.toca : true) }; });
  // cada mano que toca, lo más cerca que llega en toda la seña: en un tramo corto Woman puede rozar el cuerpo de paso (D-I8-53, resultado)
  const de = (q: Quien) => { const c = LADOS.map((h) => tramos.filter((x) => x.toca && x.h === h).map((x) => x.piel[q])).filter((x) => x.length).map((x) => Math.min(...x)), rs = nada(Math.max(...tramos.map((x) => x.sale[q]))); return [rs[0], rs[1], medida("contacto_cuerpo", rs[2].dice, c.length ? Math.max(...c) : NaN, "max", U2.contacto)]; };
  // sin lugar conocido, los tramos de Woman no bastan para decidir: aciertan en el 32 % (D-I8-53, resultado)
  return { medidas: L ? { woman: de("woman"), man: de("man") } : { woman: informa(de("woman")), man: informa(de("man")) }, tramos, toques };
}
