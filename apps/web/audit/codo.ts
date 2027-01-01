/**
 * Giro del codo (D-I8-75): cuánto se dobla el antebrazo, hacia dónde y cuánto se tuerce sobre su eje respecto del brazo, en todo el catálogo. Solo lee.
 *   [SIGNSEAL_AVATARES=r2] node tools/audit/cargador.mjs codo.ts [salida.json] [palabra,palabra]
 */
import { writeFileSync } from "node:fs";
import path from "node:path";
import * as THREE from "three";
import { ASL_MODELS } from "@/lib/playerPoses";
import { cargarAvatar } from "./avatar";
import { cargarCatalogo, palabra, PUBLICO } from "./catalogo";
import { tramoDe } from "./medir";

/** lo que más gira un hueso de apoyo (y, entre paréntesis, el propio antebrazo sobre el brazo, que no depende de ellos) respecto del de siempre entre dos cuadros seguidos (grados), en toda la seña */
const APOYO = [["UpperArmRoll", "UpperArm"], ["LowerArmRoll", "LowerArm"]] as const;
/** giro de la tela sobre su propio eje, en el mundo, descontando lo que gira el eje mismo: lo que de verdad se ve torcer, cualquiera que sea el hueso que lo haga */
const sobreEje = (a: THREE.Quaternion, b: THREE.Quaternion, ax: THREE.Vector3) => { const d = b.clone().multiply(a.clone().invert()), t = 2 * Math.atan2(d.x * ax.x + d.y * ax.y + d.z * ax.z, d.w); return Math.abs(((t * 180) / Math.PI + 540) % 360 - 180); };
const G = 180 / Math.PI;
export default async function ([salida, cuales]: string[]) {
  const cat = await cargarCatalogo(), lista = cuales ? new Set(cuales.split(",")) : null, filas: unknown[][] = [], saltos: [number, string][] = [], telas: [number, string][] = [], dirs: [number, string][] = [];
  const S = cat.signs.filter((s, i) => (lista ? lista.has(s.glosa) : i % +(process.env.CADA ?? 8) === +(process.env.RESTO ?? 0)));
  for (const q of ["woman", "man"] as const) {
    const av = await cargarAvatar(path.join(PUBLICO, ASL_MODELS[q])), B = (n: string) => av.model.bones.get(n)!;
    const P = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3()), W = (o: THREE.Object3D) => o.getWorldQuaternion(new THREE.Quaternion());
    const R0 = JSON.parse(JSON.stringify({})) as Record<string, { u: THREE.Quaternion; f: THREE.Quaternion; d: THREE.Vector3 }>;
    const ctl = await cargarAvatar(path.join(PUBLICO, ASL_MODELS[q]));   // en reposo de la malla: matrices inversas
    ctl.root.traverse((o) => { const m = o as THREE.SkinnedMesh; if (m.isSkinnedMesh) m.skeleton.pose(); }); ctl.root.updateMatrixWorld(true);
    const C = (n: string) => ctl.model.bones.get(n)!;
    for (const l of ["left", "right"]) R0[l] = { u: W(C(`${l}UpperArm`)), f: W(C(`${l}LowerArm`)), d: P(C(`${l}Hand`)).sub(P(C(`${l}LowerArm`))).normalize() };
    for (const s of S) {
      const a = await palabra(cat, s), t = tramoDe(a); av.ctl.fitTravel(a.poses = [...a.poses]); av.base(null);   // como el reproductor: el plan de brazos se hace al empezar la seña
      for (let i = 0; i < 6; i++) av.poner(a.poses[t.a]);
      const antes = new Map<string, THREE.Quaternion>(), eje = new Map<string, THREE.Vector3>(); let salto = 0, propio = 0, tela = 0, cuando = 0, dir = 0;
      for (let i = t.a; i < t.b; i++) {
        av.poner(a.poses[i]);
        for (const l of ["left", "right"]) for (const [n, de] of APOYO) { const o = av.root.getObjectByName(l + n); if (!o) continue; const r = W(B(l + de)).invert().multiply(W(o)), p = antes.get(l + n); if (p) salto = Math.max(salto, p.angleTo(r) * G); antes.set(l + n, r);
          const c = W(B(`${l}UpperArm`)).invert().multiply(W(B(`${l}LowerArm`))), pc = antes.get(l); if (pc && n === "LowerArmRoll") propio = Math.max(propio, pc.angleTo(c) * G); if (n === "LowerArmRoll") antes.set(l, c); }
        for (const l of ["left", "right"]) for (const [n, de, a_] of [["UpperArmRoll", "UpperArm", "LowerArm"], ["LowerArmRoll", "LowerArm", "Hand"]] as const) { const o = av.root.getObjectByName(l + n) ?? B(l + de), q = W(o), ax = P(B(l + a_)).sub(P(B(l + de))).normalize(), k = `${l}${n}·`, p = antes.get(k), e = eje.get(k); if (p && e) { const x = sobreEje(p, q, ax.clone().add(e).normalize()); if (x > tela) { tela = x; cuando = i; } dir = Math.max(dir, e.angleTo(ax) * G); } antes.set(k, q); eje.set(k, ax); }
        if ((i - t.a) % 4) continue; av.root.updateMatrixWorld(true);
        for (const l of ["left", "right"]) {
          // giro del antebrazo visto desde el brazo, en los ejes de la malla en reposo
          const r = R0[l], gu = W(B(`${l}UpperArm`)).multiply(r.u.clone().invert()), gf = W(B(`${l}LowerArm`)).multiply(r.f.clone().invert()), rel = gu.invert().multiply(gf);
          const d = r.d.clone().applyQuaternion(rel), flex = d.angleTo(r.d) * G, sw = new THREE.Quaternion().setFromUnitVectors(r.d, d), tw = sw.invert().multiply(rel);
          let tor = 2 * Math.atan2(tw.x * r.d.x + tw.y * r.d.y + tw.z * r.d.z, tw.w) * G; tor = ((tor + 540) % 360) - 180;
          const perp = d.clone().addScaledVector(r.d, -d.dot(r.d)), desv = Math.atan2(perp.dot(new THREE.Vector3(0, 0, 1).cross(r.d).normalize()), perp.z) * G;
          filas.push([q, l, s.glosa, i, +flex.toFixed(0), +desv.toFixed(0), +tor.toFixed(0)]);
        }
      }
      saltos.push([salto, `${q} ${s.glosa} (codo ${propio.toFixed(0)}°)`]); telas.push([tela, `${q} ${s.glosa}@${cuando}`]); dirs.push([dir, `${q} ${s.glosa}`]);
    }
  }
  saltos.sort((a, b) => b[0] - a[0]); console.log("mayor cambio entre dos cuadros de los huesos de apoyo:", saltos.filter((x, i) => i < 12 || x[0] > 25).map(([x, n]) => `${n} ${x.toFixed(1)}°`).join(" · "), "| p95 por seña", saltos[Math.floor(saltos.length * 0.05)][0].toFixed(1));
  for (const [n, X] of [["giro de la tela sobre su eje (en el mundo)", telas], ["cambio de dirección del brazo o el antebrazo", dirs]] as const) { X.sort((a, b) => b[0] - a[0]); console.log(`${n}: más de 25° en ${X.filter((x) => x[0] > 25).length} de ${X.length} (${X.filter((x) => x[0] > 25).map((x) => x[1].split(/[ @]/)[0]).reduce((o, q) => ((o[q] = (o[q] ?? 0) + 1), o), {} as Record<string, number>).woman ?? 0} en Woman); p95`, X[Math.floor(X.length * 0.05)][0].toFixed(1), "·", X.slice(0, 14).map(([x, m]) => `${m} ${x.toFixed(0)}°`).join(" · ")); }
  if (process.env.SALTOS) writeFileSync(process.env.SALTOS, JSON.stringify({ saltos, telas, dirs }));
  if (salida && salida !== "-") writeFileSync(salida, JSON.stringify(filas));
  for (const q of ["woman", "man"]) for (const l of ["left", "right"]) {
    const F = filas.filter((f) => f[0] === q && f[1] === l && (f[4] as number) > 40), c = (k: number, p: number) => { const x = F.map((f) => Math.abs(f[k] as number)).sort((a, b) => a - b); return x[Math.floor(p * (x.length - 1))]; };
    console.log(q, l, F.length, "muestras dobladas · flexión p50/p95/max", c(4, 0.5), c(4, 0.95), c(4, 1), "· fuera del frente", c(5, 0.5), c(5, 0.9), c(5, 0.99), "· torsión", c(6, 0.5), c(6, 0.9), c(6, 0.99));
  }
  if (lista) for (const f of filas) console.log(f.join(" "));
}
