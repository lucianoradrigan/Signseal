/**
 * ¿Entra la mano en el zoom? (I8, T17; criterios en D-I8-61). Pasa cada letra y cada palabra por el avatar y la cámara de la app, y proyecta en cada
 * cuadro las yemas y la muñeca del banco, que salen de la piel y no de la cámara. Reproduciendo, la pantalla va a 60 cuadros por segundo y los
 * puntos entre dos poses se interpolan. `antes`: la cámara que había hasta T17, para comparar.
 *   node tools/audit/cargador.mjs encuadre.ts <parte>/<partes> <salida.json> [antes] [todo]     (lo llama tools/audit/encuadre.mjs)
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import * as THREE from "three";
import { decodeClip, mirrorPose, type RigPose } from "@signseal/asl-core";
import { createHandCamera, handAxes, type HandPoints, handReader } from "@/avatar/handCamera";
import { autoView, HAND_VIEWS, handsAlone, handsInUse, leadHand, NEAR, type Side } from "@/lib/handView";
import { handFollow, isStillLetter } from "@/lib/playerPoses";
import { cargarAvatar } from "./avatar";
import { type Animacion, cargarCatalogo, glb, letra, palabra, QUIENES } from "./catalogo";
import type { P3 } from "./geom";
import { DATOS } from "./referencia";
import { csv, limpia } from "./zonas";

/** ancho entre alto del recuadro: junto a la cámara de la persona, en Words y Spelling de escritorio, y en un móvil */
export const FORMAS = [0.65, 0.93, 1.2], VELOCIDADES = [0, 0.25, 1, 1.5];
const YEMAS = [0, 4, 8, 12, 16, 20], V = (p: P3) => new THREE.Vector3(...p);

/** la cámara de antes de T17 (SignPlayer.tsx en b6ed20e), mirando de frente */
function camaraVieja(sola: boolean) {
  const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 20), tgt = new THREE.Vector3(); let d = 0.5, primera = true;
  return { camera, cut() { primera = true; }, update(manos: Record<Side, THREE.Vector3[]>, lado: Side, aspect: number, k: (d: number) => number) {
    const ps = [manos.left[0], manos.right[0]], top = Math.max(...ps.map((q) => q.y)), up = sola ? [manos[lado][0]] : ps.filter((q) => q.y > top - 0.12);
    const t = up.reduce((a, q) => a.add(q), new THREE.Vector3()).divideScalar(up.length), sep = up.length > 1 ? up[0].distanceTo(up[1]) : 0;
    if (sola) t.lerp(manos[lado][9], 0.95); else t.y += 0.06;
    const f = primera ? 1 : k(tgt.distanceTo(t)); primera = false; tgt.lerp(t, f); d += ((sola ? 0.44 : 0.62) + sep * 1.2 - d) * f;
    camera.aspect = aspect; camera.position.copy(tgt).add(new THREE.Vector3(0, 0, d)); camera.lookAt(tgt); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
  } };
}

export interface Caso { id: string; avatar: string; vista: string; forma: number; velocidad: number; cuadros: number; /** con algún punto fuera */ fuera: number; /** el punto más alejado del centro: 1 es el borde */ peor: number; /** en qué cuadro */ en: number }
export interface Medida { casos: Caso[]; manos: { id: string; usa: Side[]; lexico: 1 | 2 | null }[]; /** grados entre la cámara y el eje de la mano medido con los puntos del banco, en pausa */ eje: number; /** J y Z: recorrido de la yema en el recuadro (altos de cuadro), a 1× */ trazo: Record<string, number>; /** fracción media del alto que ocupa la mano, de frente y en pausa */ ocupa: number }

let tipos: Map<string, 1 | 2 | null> | null = null;
/** una o dos manos según ASL-LEX 2.0 (se lee aquí y no se copia al repositorio); null si no la tiene o no es unánime */
function manosDe(glosa: string): 1 | 2 | null {
  if (!tipos) {
    tipos = new Map(); const f = path.join(DATOS, "raw/asllex/Data Files/signdata.csv");
    if (existsSync(f)) { const [cab, ...filas] = csv(readFileSync(f, "latin1")), k = (n: string) => cab.findIndex((x) => x.replace(/^\W+/, "") === n), [e, s] = [k("EntryID"), k("SignType.2.0")];
      for (const r of filas) { const n = /^OneHanded/i.test(r[s] ?? "") ? 1 : /^(Symmetrical|Asymmetrical)/i.test(r[s] ?? "") ? 2 : null, g = limpia((r[e] ?? "").replace(/_\d+$/, "")); if (n) tipos.set(g, tipos.has(g) && tipos.get(g) !== n ? null : n); } }
  }
  return tipos.get(limpia(glosa)) ?? null;
}

export async function medir(parte: number, partes: number, vieja: boolean, todo: boolean): Promise<Medida> {
  const cat = await cargarCatalogo(), idle = decodeClip(cat.lib.clips.idle)[0], out: Medida = { casos: [], manos: [], eje: 0, trazo: {}, ocupa: 0 }, ocupa: number[] = [];
  const S: { a: Animacion; sola: boolean }[] = [];
  for (const [i, L] of [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].entries()) if (i % partes === parte) S.push({ a: letra(cat, L), sola: true });
  for (const [i, s] of cat.signs.entries()) if (i % partes === parte) S.push({ a: await palabra(cat, s), sola: false });
  for (const q of QUIENES) {
    const av = await cargarAvatar(glb(q)), leer = handReader(av.root);
    for (const { a, sola } of S) for (const zurda of sola ? [false, true] : [false]) {
      const ps: RigPose[] = zurda ? a.poses.map(mirrorPose) : a.poses, usa: Side[] = sola ? [zurda ? "left" : "right"] : a.base ? ["left", "right"] : handsInUse(ps, idle, a.id), guia = sola ? usa[0] : leadHand(ps, usa);
      if (q === QUIENES[0] && !sola) out.manos.push({ id: a.id, usa, lexico: manosDe(a.glosa) });
      // los puntos de cada pose, una sola vez: los de la cámara y los del banco
      av.base(a.base); av.sostener(ps[0]);
      av.ctl.fitTravel(ps); const P = ps.map((p, i) => { av.ctl.setBaseProgress(i / Math.max(1, ps.length - 1)); av.poner(p); const c = av.cuadro().mano; return { cam: { left: leer("left")!, right: leer("right")! }, banco: { left: c.left.map(V), right: c.right.map(V) } }; });
      av.base(null);
      const orden = [guia, ...usa.filter((u) => u !== guia)], quieta = isStillLetter(a.clip);
      const vistas = vieja ? (["front"] as const) : HAND_VIEWS, v = new THREE.Vector3(), mira = new THREE.Vector3(), ejes = usa.length ? P.map((p) => handAxes({ side: guia, pts: p.banco[guia] })) : [];
      for (const vel of VELOCIDADES) {
        // la corrida corta mide todo en pausa y reproduce una de cada cuatro palabras (hash); a 0,25×, ocho cuadros por pose, una de cada dieciséis
        if (vel && !todo && !sola && parseInt(createHash("sha256").update(`encuadre:${a.id}`).digest("hex").slice(0, 8), 16) % (vel === 0.25 ? 16 : 4)) continue;
        const camaras = vistas.flatMap((vista) => FORMAS.map((forma) => { const nueva = createHandCamera(), antigua = camaraVieja(sola); return { vista, forma, nueva, antigua, cam: vieja ? antigua.camera : nueva.camera, view: autoView(vista), n: 0, fuera: 0, peor: 0, en: 0 }; }));
        const yema: number[][] = [], k = (d: number) => (vel ? handFollow(d, quieta) : 1);
        for (let t = 0; t <= ps.length - 1; t += vel ? vel / 2 : 1) {
          const i = Math.floor(t), j = Math.min(ps.length - 1, i + 1), w = t - i, mez = (x: THREE.Vector3[], y: THREE.Vector3[]) => (w ? x.map((p, n) => p.clone().lerp(y[n], w)) : x);
          const banco = Object.fromEntries((["left", "right"] as const).map((s) => [s, mez(P[i].banco[s], P[j].banco[s])])) as Record<Side, THREE.Vector3[]>;
          const hands = orden.map((s): HandPoints => ({ side: s, pts: mez(P[i].cam[s].pts, P[j].cam[s].pts) }));
          for (const c of camaras) {
            if (vieja) c.antigua.update(banco, usa[0], c.forma, k); else c.nueva.update({ hands, view: c.view, aspect: c.forma, near: sola || handsAlone(c.view) ? NEAR.alone : NEAR.body, follow: k });
            let x = 0; for (const s of usa) for (const n of YEMAS) { v.copy(banco[s][n]).project(c.cam); x = Math.max(x, Math.abs(v.x), Math.abs(v.y)); }
            c.n++; if (!(x <= 1)) c.fuera++; if (!(x <= c.peor)) { c.peor = x; c.en = t; }
            if (c.forma !== 0.93) continue;
            if (c.vista === "front") {
              if (!vel) { const ys = usa.flatMap((s) => banco[s].map((p) => v.copy(p).project(c.cam).y)); ocupa.push((Math.max(...ys) - Math.min(...ys)) / 2); }
              if (vel === 1 && !quieta && sola) { v.copy(banco[guia][a.glosa === "J" ? 20 : 8]).project(c.cam); yema.push([(v.x * c.forma) / 2, v.y / 2]); }
            } else if (!vel) {
              const e = ejes[i], d = { side: e.thumb, palm: e.palm, back: e.palm, top: e.fingers }[c.vista], g = THREE.MathUtils.radToDeg(d.angleTo(mira.set(0, 0, 1).applyQuaternion(c.cam.quaternion)));
              out.eje = Math.max(out.eje, c.vista === "back" ? 180 - g : g);
            }
          }
        }
        if (yema.length) out.trazo[`${a.glosa} ${q}${zurda ? " zurda" : ""}`] = Math.max(...yema.flatMap((p) => yema.map((r) => Math.hypot(p[0] - r[0], p[1] - r[1]))));
        for (const c of camaras) out.casos.push({ id: a.id + (zurda ? " zurda" : ""), avatar: q, vista: c.vista, forma: c.forma, velocidad: vel, cuadros: c.n, fuera: c.fuera, peor: c.peor, en: c.en });
      }
    }
  }
  out.ocupa = ocupa.reduce((x, y) => x + y, 0) / Math.max(1, ocupa.length);
  return out;
}
export default async function ([parte, salida, ...o]: string[]) {
  const [i, n] = parte.split("/").map(Number);
  writeFileSync(salida, JSON.stringify(await medir(i, n, o.includes("antes"), o.includes("todo"))));
}
