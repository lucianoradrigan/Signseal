/**
 * Cejas del piloto (D-SEN-03): la cara en reposo, con las cejas arriba y abajo, de frente y en tres cuartos, y con cada GLB que se le pase.
 * Uso: node tools/audit/cargador.mjs cejas.ts woman=/models/x.glb man=/models/y.glb …; después, tools/audit/cejas.py mide los píxeles y arma la lámina.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { decodeClip } from "@signseal/asl-core";
import { applyMarks } from "@/lib/sentence";
import { cargarCatalogo } from "./catalogo";
import { abrirEstudio, SALIDA } from "./laminas";

export default async function (pide: string[]) {
  const dir = path.join(SALIDA, "cejas"), cat = await cargarCatalogo(), idle = decodeClip(cat.lib.clips.idle)[0], est = await abrirEstudio(2); mkdirSync(dir, { recursive: true });
  const con = (preset: string | null) => applyMarks(Array(40).fill(idle), preset ? [{ preset, a: 0, b: 80 }] : []).slice(28, 37).map((p, _, all) => ({ ...p, rot: idle.rot, face: all[8].face }));
  const caras = { reposo: con(null), si_no: con("nmm_yes_no_question"), tema: con("nmm_topic"), wh: con("nmm_wh_question") }, tomas = pide.flatMap((x) => { const [n, url] = x.split("="); return Object.entries(caras).flatMap(([c, poses]) => [0, 40].map((giro) => ({ f: `${n}.${c}.${giro}.png`, t: { url, poses, vista: "cara" as const, lado: "right" as const, giro, W: 600, H: 600 } }))); });
  try { let n = 0; await Promise.all(est.ps.map(async (p) => { while (n < tomas.length) { const { f, t } = tomas[n++], u = await p.evaluate((x) => window.estudio!.foto(x), t); writeFileSync(path.join(dir, f), Buffer.from(u.slice(u.indexOf(",") + 1), "base64")); } })); } finally { await est.cerrar(); }
}
