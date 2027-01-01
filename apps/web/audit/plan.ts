/**
 * Plan de brazos en Node, sin dibujar (rutina R3): cuánto mueve la mano respecto de los `_r2`, cruces encontrados y cuánto tarda.
 *   node tools/audit/cargador.mjs plan.ts <palabra,… | n repartidas | 0 = todas> [salida.json]      PARTE=i/n reparte el trabajo entre procesos
 */
import { writeFileSync } from "node:fs";
import * as THREE from "three";
import { ASL_ARMS, ASL_REALISM } from "@/lib/playerPoses";
import { cargarAvatar } from "./avatar";
import { buscar, cargarCatalogo, palabra, QUIENES, WEB } from "./catalogo";
import path from "node:path";

export default async function ([cuales = "40", salida]: string[]) {
  const cat = await cargarCatalogo(), n = Number(cuales), [pi, pn] = (process.env.PARTE ?? "0/1").split("/").map(Number), S = (Number.isNaN(n) ? cuales.split(",").map((w) => buscar(cat, w)!).filter(Boolean) : cat.signs.filter((_, k, a) => !n || k % Math.max(1, Math.floor(a.length / n)) === 0)).filter((_, k) => k % pn === pi), R: object[] = [];
  const P = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3());
  for (const q of QUIENES) {
    const [A, B] = [await cargarAvatar(path.join(WEB, "public", ASL_REALISM[q])), await cargarAvatar(path.join(WEB, "public", ASL_ARMS[q]))];
    for (const s of S) {
      const a = await palabra(cat, s), pa = [...a.poses], pb = [...a.poses]; A.ctl.fitTravel(pa); const t0 = performance.now(); B.ctl.fitTravel(pb); const ms = performance.now() - t0, b = a.base;
      for (const x of [A, B]) { x.ctl.setForearms(true); x.ctl.setBaseHand(b && { side: "left", at: b.at, shift: b.shift, palm: b.palm, shape: b.shape, dom: b.dom }); for (let i = 0; i < 8; i++) x.poner((x === A ? pa : pb)[0]); }
      let lado = 0, hondo = 0, codo = 0, dedo = 0;
      for (let i = 0; i < pa.length; i++) { if (b) for (const x of [A, B]) x.ctl.setBaseProgress(i / Math.max(1, pa.length - 1)); A.poner(pa[i]); B.poner(pb[i]); for (const l of ["left", "right"]) { const [x, y] = [A, B].map((v) => P(v.model.bones.get(`${l}Hand`)!)), [e, f] = [A, B].map((v) => P(v.model.bones.get(`${l}LowerArm`)!)), [g, h] = [A, B].map((v) => P(v.model.bones.get(`${l}IndexDistal`)!)); lado = Math.max(lado, Math.hypot(x.x - y.x, x.y - y.y)); hondo = Math.max(hondo, Math.abs(y.z - x.z)); codo = Math.max(codo, e.distanceTo(f)); dedo = Math.max(dedo, g.sub(x).distanceTo(h.sub(y))); } }
      for (const x of [A, B]) { x.ctl.setBaseHand(null); for (let i = 0; i < 12; i++) x.ctl.update(1 / 30); }
      const r = { glosa: s.glosa, q, n: pa.length, ms: Math.round(ms), lado: +(1000 * lado).toFixed(2), hondo: +(1000 * hondo).toFixed(1), codo: +(1000 * codo).toFixed(0), dedo: +(1000 * dedo).toFixed(2), cruces: B.ctl.crossings }; R.push(r);
      if (!Number.isNaN(n) && n) continue; if (Number.isNaN(n)) console.log(q.padEnd(5), s.glosa.padEnd(22), `${r.n} cuadros, ${r.ms} ms · mano: de lado ${r.lado} mm, en profundidad ${r.hondo} mm · codo ${r.codo} mm · cruces ${r.cruces.map((c) => `${c.a}-${c.b}${c.front.map((x, k) => (x > 0 ? "I" : "D") + (c.known[k] ? "" : "?")).join("")}`).join(" ")}`);
    }
  }
  if (salida) writeFileSync(salida, JSON.stringify(R)); const X = R as { glosa: string; q: string; ms: number; lado: number; hondo: number; dedo: number; cruces: unknown[] }[], top = (k: "ms" | "lado" | "hondo" | "dedo") => [...X].sort((a, b) => b[k] - a[k]).slice(0, 6).map((r) => `${r.q} ${r.glosa} ${r[k]}`).join(" · ");
  console.log(`${X.length} · con cruce ${X.filter((r) => r.cruces.length).length} · sin cruce y mano movida más de 0,1 mm: ${X.filter((r) => !r.cruces.length && Math.hypot(r.lado, r.hondo) > 0.1).length}`); for (const k of ["ms", "lado", "hondo", "dedo"] as const) console.log(k, top(k));
}
