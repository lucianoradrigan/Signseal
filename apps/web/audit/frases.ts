/**
 * Lámina de cualquier oración de Text to ASL: doce instantes con Woman y Man del piloto, y si una mano que toca la cara se despega al mover la cabeza (mm).
 * Uso: node tools/audit/cargador.mjs frases.ts <carpeta> "oración" ["oración" …]; después, frases_lamina.py <carpeta> <salida.jpg>. Va en tools/audit/out/frases (fuera de git).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import * as THREE from "three";
import type { RigPose } from "@signseal/asl-core";
import { englishToAsl } from "@/lib/englishToAsl";
import { loadLifeprint, withLifeprint } from "@/lib/lifeprint";
import { finder, loadTakes, PILOT_SIGNERS, unitsOf } from "@/lib/pilot";
import { ASL_ARMS, ASL_REALISM, ASL_SLEEVES, ASL_SLEEVES_B } from "@/lib/playerPoses";
import { buildSentence } from "@/lib/sentence";
import { type AvatarNode, cargarAvatar } from "./avatar";
import { cargarCatalogo, glb, QUIENES } from "./catalogo";
import type { Toma } from "./estudio";
import { abrirEstudio, SALIDA } from "./laminas";

const N = 12, W = 200, H = 190, SIGNERS = process.env.SIGNSEAL_AVATARES === "r4b" ? ASL_SLEEVES_B : process.env.SIGNSEAL_AVATARES === "r4" ? ASL_SLEEVES : process.env.SIGNSEAL_AVATARES === "r3" ? ASL_ARMS : process.env.SIGNSEAL_AVATARES === "r2" ? ASL_REALISM : PILOT_SIGNERS;   // SIGNSEAL_AVATARES=r2: con el par único (D-I8-73)
const punta = (a: AvatarNode, p: RigPose) => { for (let i = 0; i < 8; i++) { a.ctl.setSignPose(p); a.ctl.update(1 / 30); } a.model.root.updateMatrixWorld(true); const P = (n: string) => a.model.bones.get(n)!.getWorldPosition(new THREE.Vector3()), h = a.model.bones.get("head")!; return ["rightHand", "rightThumbDistal", "rightIndexDistal", "rightMiddleDistal"].map((n) => h.worldToLocal(P(n))); };
export default async function ([carpeta, ...textos]: string[]) {
  const dir = path.join(SALIDA, "frases", carpeta); mkdirSync(dir, { recursive: true });
  const cat = await cargarCatalogo(), takes = await loadTakes(), plat = withLifeprint(cat.signs.filter((x) => !x.sign_id.startsWith("LP:")), await loadLifeprint()), find = finder(plat, takes), est = await abrirEstudio(4), av = await Promise.all(QUIENES.map((q) => cargarAvatar(glb(q)))), tomas: { f: string; t: Toma }[] = [], info: object[] = [];
  try {
    for (const [n, text] of textos.entries()) {
      const s = englishToAsl(text, find), plan = buildSentence(await unitsOf(s, plat, takes, cat.alpha), cat.lib, s.marks, s.hold), T = plan.sequence.poses.length, id = String(n);
      console.log(`${id} ${text}\n   ${s.words.map((w) => `${w.text}:${w.states.join("+")}`).join(" ")}\n   ${s.gloss.map((g) => g.label).join(" ")} · ${(T / 30).toFixed(1)} s · ${s.marks.map((m) => `${m.preset} ${m.from}-${m.to}`).join(", ")}`);
      av.forEach((a, q) => { let peor = 0, donde = 0; plan.sequence.poses.forEach((p, t) => { const p0 = plan.bare[t], A = punta(a, p0), cerca = Math.min(...A.map((v) => v.distanceTo(new THREE.Vector3(0, 0.06, 0.09)))); if (cerca > 0.14 || t % 3) return; const B = punta(a, p), d = Math.max(...A.map((v, i) => v.distanceTo(B[i]))); if (d > peor) { peor = d; donde = t; } }); if (peor) console.log(`   ${QUIENES[q]}: la mano en la cara se mueve como mucho ${(peor * 1000).toFixed(1)} mm respecto de la cabeza (cuadro ${donde})`); });
      for (let i = 0; i < N; i++) { const t = Math.round(((T - 1) * (i + 0.5)) / N), poses = plan.sequence.poses.slice(Math.max(0, t - 8), t + 1); for (const q of ["woman", "man"] as const) tomas.push({ f: `${id}.${q}.${i}.png`, t: { url: SIGNERS[q], poses, vista: "cuerpo", lado: "right", W, H } }); }
      info.push({ text, glosa: s.gloss.map((g) => g.label).join(" "), columnas: Array.from({ length: N }, (_, i) => { const t = Math.round(((T - 1) * (i + 0.5)) / N), g = plan.sequence.segments.find((x) => t >= x.start && t < x.end)!; return `${g.transition ? "->" : ""}${plan.sequence.clips[g.clip].label}`; }) });
    }
    let n = 0; await Promise.all(est.ps.map(async (p) => { while (n < tomas.length) { const { f, t } = tomas[n++], u = await p.evaluate((x) => window.estudio!.foto(x), t); writeFileSync(path.join(dir, f), Buffer.from(u.slice(u.indexOf(",") + 1), "base64")); } }));
    writeFileSync(path.join(dir, "info.json"), JSON.stringify(info));
  } finally { await est.cerrar(); }
}
