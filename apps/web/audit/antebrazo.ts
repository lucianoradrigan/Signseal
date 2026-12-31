/**
 * ¿Se mete el antebrazo en el cuerpo? (D-I8-70). Por palabra y avatar, sin y con el arreglo: cuadros en que al menos un quinto del antebrazo queda tapado entero por la ropa,
 * lo más hondo, el salto mayor de la muñeca entre cuadros y cuánto cambia la distancia entre las dos manos cuando están juntas.
 * Uso: node tools/audit/cargador.mjs antebrazo.ts <salida.json> [palabra,palabra… | n al azar | 0 = todas]
 */
import { execFile } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import * as THREE from "three";
import { BONE_INDEX as BI, fk } from "@signseal/asl-core";
import { trunkFront } from "@/avatar/trunk";
import { ASL_MODELS } from "@/lib/playerPoses";
import { cargarAvatar } from "./avatar";
import { cargarCatalogo, palabra, WEB } from "./catalogo";
import { tramoDe } from "./medir";

const LADOS = ["left", "right"] as const, N = 10, PUB = path.join(WEB, "public"), r3 = (x: number) => Math.round(x * 1e4) / 1e4;
async function parte(i: number, cuales: string, salida: string) {
  const cat = await cargarCatalogo(), n = Number(cuales), S = cat.signs.filter((s) => (Number.isNaN(n) ? cuales.split(",").includes(s.glosa) : true)).filter((_, k, a) => Number.isNaN(n) || !n || k % Math.max(1, Math.floor(a.length / n)) === 0).filter((_, k) => k % N === i), out: unknown[] = [];
  for (const q of ["woman", "man"] as const) {
    const av = await cargarAvatar(path.join(PUB, ASL_MODELS[q])), H = (b: string) => av.model.bones.get(b)!, w = (b: string) => H(b).getWorldPosition(new THREE.Vector3());
    for (let k = 0; k < 6; k++) av.ctl.update(1 / 30); av.root.updateMatrixWorld(true);
    const rest = await cargarAvatar(path.join(PUB, ASL_MODELS[q])), front = trunkFront(av.root, H("chest") ?? H("spine")), R = rest.ctl.forearmSize, p = new THREE.Vector3();
    for (const s of S) {
      const a = await palabra(cat, s), t = tramoDe(a), f: Record<string, { tapado: number; hondo: number; salto: number; cuando: number }> = {}, manos: number[][] = [[], []];
      for (const on of [false, true]) {
        av.ctl.setForearms(on); av.base(a.base ?? null); for (let k = 0; k < 6; k++) av.poner(a.poses[t.a]);
        let tapado = 0, hondo = 0, salto = 0, cuando = -1; const prev: Partial<Record<string, THREE.Vector3>> = {};
        for (let k = t.a; k < t.b; k++) {
          av.poner(a.poses[k]); const P = fk(a.poses[k]); let peor = 0;
          for (const l of LADOS) {
            const E = w(`${l}LowerArm`), W = w(`${l}Hand`); if (prev[l]) { salto = Math.max(salto, prev[l]!.distanceTo(W)); } prev[l] = W;
            if (P.pos[BI[`${l}Hand`]][1] < P.pos[BI.hips][1] + 0.1) continue;   // la que cuelga no cuenta
            let c = 0; for (let u = 0.3; u <= 1.001; u += 0.07) { const d = front(p.lerpVectors(E, W, u)) - R[l] * (1.05 - 0.35 * u); if (d > 0) { c++; if (d > hondo) { hondo = d; cuando = k; } } } peor = Math.max(peor, c / 11);
          }
          if (peor >= 0.2) tapado++; manos[+on].push(w("leftMiddleProximal").distanceTo(w("rightMiddleProximal")));
        }
        f[on ? "con" : "sin"] = { tapado: r3(tapado / Math.max(1, t.b - t.a)), hondo: r3(hondo), salto: r3(salto), cuando };
      }
      let junta = 0; manos[0].forEach((d, k) => { if (d < 0.12) junta = Math.max(junta, Math.abs(manos[1][k] - d)); });
      out.push({ glosa: s.glosa, q, ...f, junta: r3(junta) });
    }
  }
  writeFileSync(salida, JSON.stringify(out));
}
export default async function (a: string[]) {
  if (a[0] === "parte") return parte(+a[1], a[2], a[3]);
  const dir = mkdtempSync(path.join(tmpdir(), "antebrazo-")), t0 = Date.now();
  await Promise.all(Array.from({ length: N }, (_, i) => promisify(execFile)("node", [path.join(WEB, "../../tools/audit/cargador.mjs"), "antebrazo.ts", "parte", String(i), a[1] ?? "0", path.join(dir, `${i}.json`)], { maxBuffer: 1 << 26 })));
  type F = { glosa: string; q: string; sin: { tapado: number; hondo: number; salto: number; cuando: number }; con: F["sin"]; junta: number };
  const T = Array.from({ length: N }, (_, i) => JSON.parse(readFileSync(path.join(dir, `${i}.json`), "utf8")) as F[]).flat(); writeFileSync(a[0], JSON.stringify(T));
  for (const q of ["woman", "man"]) {
    const G = T.filter((x) => x.q === q), n = (f: (x: F) => boolean) => G.filter(f).length;
    console.log(`${q}: ${G.length} palabras · antebrazo tapado en más de 5 % de los cuadros: ${n((x) => x.sin.tapado > 0.05)} → ${n((x) => x.con.tapado > 0.05)} · más de 2 cm: ${n((x) => x.sin.hondo > 0.02)} → ${n((x) => x.con.hondo > 0.02)} · saltan más (+3 cm): ${n((x) => x.con.salto > x.sin.salto + 0.03)} · manos juntas que cambian más de 1 cm: ${n((x) => x.junta > 0.01)}`);
    console.log("   peores hoy:", [...G].sort((x, y) => y.sin.tapado * y.sin.hondo - x.sin.tapado * x.sin.hondo).slice(0, 14).map((x) => `${x.glosa} ${Math.round(100 * x.sin.tapado)}%/${Math.round(100 * x.sin.hondo)}cm→${Math.round(100 * x.con.tapado)}%`).join(", "));
  }
  console.log(`${Math.round((Date.now() - t0) / 1000)} s`);
}
