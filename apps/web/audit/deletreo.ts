/**
 * Deletreo real y modo zurdo (I8, T09; criterios en D-I8-19). Recorre cada palabra cuadro a cuadro con las poses y el controlador de la app
 * y mide, sobre la piel, en cuántos cuadros cada letra tiene su forma y está en su sitio.
 *   node tools/audit/cargador.mjs deletreo.ts medir <woman|man> <diestra|zurda> <salida.json> <ritmos> [palabras]     (lo llama tools/audit/deletreo.mjs)
 */
import { writeFileSync } from "node:fs";
import * as THREE from "three";
import { decodeClip, mirrorPose, slerpPose, type RigPose, type TimelineSegment } from "@signseal/asl-core";
import { spellClips, spellTiming } from "@/lib/clips";
import { SPELL_WORDS } from "@/lib/letters";
import { createHandCamera, handReader } from "@/avatar/handCamera";
import { autoView, NEAR } from "@/lib/handView";
import { buildSequence, handFollow, isStillLetter, type PlayerClip } from "@/lib/playerPoses";
import { type AvatarNode, cargarAvatar, type Cuadro } from "./avatar";
import { type Catalogo, cargarCatalogo, glb, letra, type Quien } from "./catalogo";
import { dist, type Lado, type P3 } from "./geom";
import { compararLetra, compararTrazo } from "./proyeccion";
import { ATRAVIESA, atraviesa, Mano, rasgos, rasgosGirados } from "./rasgos";
import { refLetras } from "./referencia";

export type Dominante = "diestra" | "zurda";
export const RITMOS = [1, 2, 3, 4], MIN_BUENOS = 3, EN_SITIO = 0.25, SALTO = 0.5, DOBLE = 0.25, RITMO = 0.05;
export const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const r3 = (x: number) => Math.round(x * 1000) / 1000;

export interface Deletreo { palabra: string; ritmo: number; poses: RigPose[]; segs: TimelineSegment[]; slide: [number, number, number][]; room: [number, number, number][]; clips: PlayerClip[] }
/** lo que el reproductor arma para una palabra en Spelling */
export function armar(cat: Catalogo, palabra: string, ritmo: number): Deletreo {
  const s = buildSequence(spellClips(palabra, cat.alpha, ritmo), cat.lib, spellTiming(ritmo).trans, undefined, /^r([234]|4b)$/.test(process.env.SIGNSEAL_AVATARES ?? ""));
  return { palabra, ritmo, poses: s.poses, segs: s.segments, slide: s.slide, room: s.room, clips: s.clips };
}

export interface LetraMedida { letra: string; /** cuadros sostenidos */ cuadros: number; /** la racha más larga de cuadros con todos los rasgos y en su sitio */ buenos: number; /** rasgos que fallan en más cuadros */ falla: string; /** segunda de una doble: cuánto se desplaza hacia afuera (palmas, de frente) y en cuántos cuadros */ doble?: number; paso?: number }
export interface PalabraMedida { palabra: string; ritmo: number; letras: LetraMedida[]; /** letras por segundo reales, sin contar J ni Z */ real: number; /** mayor avance de la muñeca en un cuadro (palmas), al entrar o salir del reposo y entre letras */ entra: number; sale: number; entre: number; /** lo más que un dedo se mete en otro entre letras */ cruza: number }

const esTrazo = (L: string) => L === "J" || L === "Z";
/** `sitios`: dónde queda la muñeca con cada letra sostenida */
export function medirPalabra(av: AvatarNode, d: Deletreo, mano: Dominante, sitios: Record<string, P3>, conCruces = false): PalabraMedida {
  const lado: Lado = mano === "zurda" ? "left" : "right", ver = (p: RigPose) => (mano === "zurda" ? mirrorPose(p) : p);
  av.sostener(ver(d.poses[0]));
  const L0 = (H: P3[]) => dist(H[0], H[9]), letras = d.segs.filter((s) => !s.transition), W: P3[] = [];
  let palma = 0, previo: { firma: string; mal: string[] } | null = null, cruza = 0;
  const mal: string[][] = [];
  d.poses.forEach((p, i) => {
    av.poner(ver(p));
    const H = av.cuadro().mano[lado]; palma = L0(H); W[i] = H[0];
    const s = letras.find((x) => i >= x.start && i < x.end), L = s && d.palabra[s.clip];
    if (!s || !L) { if (conCruces && i > letras[0].start && i < letras[letras.length - 1].end) cruza = Math.max(cruza, atraviesa(new Mano(H, lado, av.malla(lado))).valor); return; }
    if (esTrazo(L) && i !== s.start) { mal[i] = mal[s.start]; return; }                        // la forma de J y Z se juzga al empezar; el trazo, aparte
    const firma = L + H.map((q) => q.map((x, k) => (x - H[0][k]).toFixed(5)).join()).join();
    if (previo?.firma !== firma) {
      const h = new Mano(H, lado, av.malla(lado)), a = atraviesa(h);
      previo = { firma, mal: [...rasgos(L, h).filter((r) => r.ok === false).map((r) => r.id), ...(a.valor > ATRAVIESA ? ["atraviesa"] : [])] };
    }
    mal[i] = previo.mal;
  });
  const avance = (a: number, b: number) => { let m = 0; for (let i = Math.max(1, a); i < b; i++) m = Math.max(m, dist(W[i], W[i - 1]) / palma); return r3(m); };
  const fuera = lado === "right" ? -1 : 1;
  const out = letras.map((s, k): LetraMedida => {
    const L = d.palabra[s.clip], medio = Math.floor((s.start + s.end - 1) / 2), ant = letras[k - 1], doble = !!ant && d.palabra[ant.clip] === L;
    // las dos de una doble tienen sitios distintos; el de la segunda sale de su propio cuadro central
    const sitio = doble ? W[medio] : sitios[L];
    let racha = 0, buenos = 0; const cuenta = new Map<string, number>();
    for (let i = s.start; i < s.end; i++) {
      const m = [...mal[i], ...(esTrazo(L) || dist(W[i], sitio) <= EN_SITIO * palma ? [] : ["fuera_de_sitio"])];
      for (const x of m) cuenta.set(x, (cuenta.get(x) ?? 0) + 1);
      racha = m.length ? 0 : racha + 1; buenos = Math.max(buenos, racha);
    }
    const mDoble = doble ? { doble: r3((fuera * (W[medio][0] - W[Math.floor((ant.start + ant.end - 1) / 2)][0])) / palma), paso: s.start - ant.end } : {};
    return { letra: L, cuadros: s.end - s.start, buenos, falla: [...cuenta].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([x, n]) => `${x} ${n}`).join(", "), ...mDoble };
  });
  const quietas = letras.filter((s) => !esTrazo(d.palabra[s.clip])), a = quietas[0], b = quietas[quietas.length - 1], conTrazo = [...d.palabra].some(esTrazo);
  const u = letras[letras.length - 1];
  return { palabra: d.palabra, ritmo: d.ritmo, letras: out, real: conTrazo || letras.length < 2 ? NaN : r3((30 * (letras.length - 1)) / (b.start - a.start)),
    entra: avance(0, letras[0].start + 1 + Math.floor((letras[0].end - letras[0].start) / 2)), sale: avance(Math.floor((u.start + u.end) / 2), d.poses.length), entre: avance(Math.floor((letras[0].start + letras[0].end) / 2), Math.floor((u.start + u.end) / 2)), cruza: r3(cruza) };
}

export function sitiosDe(av: AvatarNode, cat: Catalogo, mano: Dominante): Record<string, P3> {
  return Object.fromEntries([...ABC].map((L) => { const a = letra(cat, L), p = a.poses[Math.floor(a.poses.length / 2)]; av.sostener(mano === "zurda" ? mirrorPose(p) : p); return [L, av.cuadro().mano[mano === "zurda" ? "left" : "right"][0]]; }));
}
export const reflejar = (C: Cuadro): Cuadro => { const f = (p: P3): P3 => [-p[0], p[1], p[2]], b = (x: { hombro: P3; codo: P3 }) => ({ hombro: f(x.hombro), codo: f(x.codo) }); return { mano: { left: C.mano.right.map(f), right: C.mano.left.map(f) }, brazo: { left: b(C.brazo.right), right: b(C.brazo.left) }, nariz: f(C.nariz) }; };

/** la mano en el recuadro de Spelling: corrimiento de la segunda de una doble y cuánto se aparta del centro, en palmas */
export interface Recuadro { palabra: string; letras: string; ritmo: number; velocidad: number; corre: number }
/** la misma cámara que SignPlayer, a 60 cuadros de pantalla por segundo: dónde queda la mano en el cuadro a la mitad de cada letra */
export function recuadro(av: AvatarNode, d: Deletreo, mano: Dominante, velocidad: number): Recuadro[] {
  const lado: Lado = mano === "zurda" ? "left" : "right", B = (n: string) => av.model.bones.get(lado + n)!.getWorldPosition(new THREE.Vector3()), k = av.ctl.reach.scale.body, m = mano === "zurda" ? -1 : 1;
  const S = d.segs.filter((s) => !s.transition), medio = S.map((s) => (s.start + s.end - 1) / 2), visto = new Map<number, number>(), camara = createHandCamera(), leer = handReader(av.root);
  let palma = 1;
  for (let t = 0; t < d.poses.length - 1; t += velocidad / 2) {
    const i = Math.floor(t), j = i + 1, w = t - i, p = slerpPose(d.poses[i], d.poses[j], w), sl = d.slide[i].map((x, c) => (x + (d.slide[j][c] - x) * w) * k);
    av.poner(mano === "zurda" ? mirrorPose(p) : p, 1 / 60);
    const a = B("Hand"), b = B("MiddleProximal"); palma = a.distanceTo(b);
    const c = a.lerp(b, 0.95), clip = d.segs.find((g) => t >= g.start && t < g.end)?.clip ?? 0, r = d.room[clip];
    camara.update({ hands: [leer(lado)!], view: autoView(), aspect: 0.93, near: NEAR.alone, slide: new THREE.Vector3(m * sl[0], sl[1], sl[2]), room: new THREE.Vector3(m * r[0], r[1], r[2]).multiplyScalar(k), follow: (q) => handFollow(q, isStillLetter(d.clips[clip])) });
    medio.forEach((x, n) => { if (Math.abs(t - x) <= velocidad / 4 + 1e-9) visto.set(n, (-m * (c.x - camara.camera.position.x)) / palma); });
  }
  return S.flatMap((_, n) => (n && d.palabra[n] === d.palabra[n - 1] ? [{ palabra: d.palabra, letras: d.palabra[n] + d.palabra[n], ritmo: d.ritmo, velocidad, corre: r3(visto.get(n)! - visto.get(n - 1)!) }] : []));
}

export interface Espejo { letra: string; /** rasgos S1 (de frente y a ± 40°) y S2 (contra el video reflejado) que fallan en la mano izquierda */ fallan: string[]; /** mayor distancia de un punto de la mano o el brazo al reflejo exacto de la diestra (mm), y solo la forma de la mano */ mm: number; punto: number; forma_mm: number; /** la muñeca derecha está a 2 cm o menos de donde cuelga en reposo */ reposo: boolean }
/** las 26 letras con el espejo puesto, contra las mismas letras de la mano derecha */
export function espejo(av: AvatarNode, cat: Catalogo): Espejo[] {
  const refs = refLetras(); av.sostener(decodeClip(cat.lib.clips.idle)[0]);
  const quieta = av.cuadro().mano.right[0];
  return [...ABC].map((L) => {
    const a = letra(cat, L), ps = esTrazo(L) ? a.poses : [a.poses[a.poses.length >> 1]], dos = [false, true].map((z) => { av.sostener(z ? mirrorPose(ps[0]) : ps[0]); return ps.map((p) => { av.poner(z ? mirrorPose(p) : p); return av.cuadro(); }); });
    const R = dos[0], Z = dos[1].map(reflejar), Q = (c: Cuadro) => [...c.mano.right, c.brazo.right.codo, c.brazo.right.hombro]; let mm = 0, punto = 0, forma = 0;
    R.forEach((c, i) => { const x = Q(c), y = Q(Z[i]); x.forEach((u, k) => { const e = 1000 * dist(u, y[k]); if (e > mm) { mm = e; punto = k; } if (k && k < 21) { const f = 1000 * Math.abs(dist(u, x[0]) / dist(x[9], x[0]) - dist(y[k], y[0]) / dist(y[9], y[0])) * dist(x[9], x[0]); forma = Math.max(forma, f); } }); });
    av.sostener(mirrorPose(ps[0]));
    const H = av.cuadro().mano, h = new Mano(H.left, "left", av.malla("left")), ref = refs?.[L];
    const s2 = ref ? [...compararLetra(ref, Z[0].mano.right), ...(esTrazo(L) && ref.trazo ? compararTrazo(L, ref, Z, { a: 0, b: Z.length }) : [])] : [];
    return { letra: L, fallan: [...rasgos(L, h), ...rasgosGirados(L, h), ...s2].filter((r) => r.ok === false).map((r) => `${r.id} ${r3(r.valor)}`).concat(atraviesa(h).valor > ATRAVIESA ? ["atraviesa"] : []), mm: r3(mm), punto, forma_mm: r3(forma), reposo: dist(H.right[0], quieta) <= 0.02 };
  });
}

export interface Resultado { palabras: PalabraMedida[]; recuadro: Recuadro[]; espejo: Espejo[] | null; /** J y Z al paso de cada velocidad: forma del recorrido (≤ 0,15) y tamaño (0,7 a 1,3) */ trazos: { letra: string; ritmo: number; cuadros: number; trazo: number; tam: number }[] }
export default async function ([orden, q, mano, salida, ritmos = "1,2,3,4", lista]: string[]) {
  if (orden !== "medir") throw new Error("uso: deletreo.ts medir <woman|man> <diestra|zurda> <salida.json> <ritmos> [palabras]");
  const cat = await cargarCatalogo(), av = await cargarAvatar(glb(q as Quien)), dom = mano as Dominante, sitios = sitiosDe(av, cat, dom), refs = refLetras();
  const palabras = lista ? lista.split(",") : [...SPELL_WORDS, ABC], V = ritmos.split(",").map(Number), D = V.flatMap((v) => palabras.map((p) => armar(cat, p, v)));
  const out: Resultado = { palabras: D.map((d) => medirPalabra(av, d, dom, sitios, true)), recuadro: D.filter((d) => /(.)\1/.test(d.palabra)).flatMap((d) => [1, 0.25].flatMap((vel) => recuadro(av, d, dom, vel))), espejo: dom === "zurda" && V.includes(RITMOS[0]) ? espejo(av, cat) : null, trazos: [] };
  for (const d of D.filter((x) => x.palabra === ABC)) for (const L of ["J", "Z"] as const) if (refs?.[L].trazo) {
    const s = d.segs.find((x) => !x.transition && ABC[x.clip] === L)!, C = d.poses.slice(s.start, s.end).map((p, i) => { const x = dom === "zurda" ? mirrorPose(p) : p; if (i) av.poner(x); else av.sostener(x); return dom === "zurda" ? reflejar(av.cuadro()) : av.cuadro(); });
    const m = compararTrazo(L, refs[L], C, { a: 0, b: C.length }), en = (id: string) => m.find((r) => r.id === id)!.valor;
    out.trazos.push({ letra: L, ritmo: d.ritmo, cuadros: C.length, trazo: en("trazo"), tam: en("trazo_tam") });
  }
  writeFileSync(salida, JSON.stringify(out));
}
