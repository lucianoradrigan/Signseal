/**
 * Láminas del piloto de Sentences: el video, la oración capturada entera y la que arma el piloto, con Woman y Man, y si una seña en la cara se despega al
 * girar la cabeza. Uso: node tools/audit/cargador.mjs oraciones.ts [id …]; después, tools/audit/oraciones_lamina.py
 * Todo queda en tools/audit/out/oraciones (fuera de git): lleva fotogramas de videos con derechos reservados.
 */
import { execFile } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import * as THREE from "three";
import type { RigPose } from "@signseal/asl-core";
import { englishToAsl } from "@/lib/englishToAsl";
import { capturedSentence, buildSentence } from "@/lib/sentence";
import { finder, loadFrames, loadTakes, PILOT, takeClip, unitsOf } from "@/lib/pilot";
import { ASL_MODELS } from "@/lib/playerPoses";
import { type AvatarNode, cargarAvatar } from "./avatar";
import { cargarCatalogo, glb, QUIENES } from "./catalogo";
import { abrirEstudio, SALIDA } from "./laminas";
import type { Toma } from "./estudio";

const correr = promisify(execFile), FF = process.env.FFMPEG ?? "ffmpeg", N = 12, W = 230, H = 200, TMP = "/mnt/datos/asl-datset/derived/oraciones_piloto";
const punta = (a: AvatarNode, p: RigPose) => { for (let i = 0; i < 8; i++) { a.ctl.setSignPose(p); a.ctl.update(1 / 30); } a.model.root.updateMatrixWorld(true); const P = (n: string) => a.model.bones.get(n)!.getWorldPosition(new THREE.Vector3()), h = a.model.bones.get("head")!; return ["rightHand", "rightThumbDistal", "rightIndexDistal", "rightMiddleDistal"].map((n) => h.worldToLocal(P(n))); };
export default async function (pide: string[]) {
  const dir = path.join(SALIDA, "oraciones"); mkdirSync(dir, { recursive: true });
  const cat = await cargarCatalogo(), takes = await loadTakes(), plat = { all: cat.signs, byId: cat.byId, spelled: new Set<string>() }, find = finder(plat, takes), est = await abrirEstudio(4), av = await Promise.all(QUIENES.map((q) => cargarAvatar(glb(q))));
  try {
    const tomas: { f: string; t: Toma }[] = [], info: object[] = [], video: Promise<unknown>[] = [];
    for (const { id, text } of PILOT) {
      if (pide.length && !pide.includes(id)) continue;
      const s = englishToAsl(text, find), plan = buildSentence(await unitsOf(s, plat, takes, cat.alpha), cat.lib, s.marks, s.hold), T = plan.sequence.poses.length;
      const k = takes.find((x) => x.id === id)!, cap = capturedSentence(await takeClip(k, id), await loadFrames(k.neutro!), cat.lib);
      console.log(`${id}: ${s.pattern} · ${s.gloss.map((g) => g.label).join(" ")} · ${(T / 30).toFixed(1)} s (video ${(cap.poses.length / 30).toFixed(1)} s) · ${plan.sequence.segments.map((g) => `${g.transition ? "·" : plan.sequence.clips[g.clip].label}${g.end - g.start}`).join(" ")}`);
      // la mano que está en la cara, medida desde la cabeza: igual con y sin el giro
      av.forEach((a, q) => { let peor = 0, donde = 0; plan.sequence.poses.forEach((p, t) => { const p0 = plan.bare[t], A = punta(a, p0), cerca = Math.min(...A.map((v) => v.distanceTo(new THREE.Vector3(0, 0.06, 0.09)))); if (cerca > 0.14 || t % 3) return; const B = punta(a, p), d = Math.max(...A.map((v, i) => v.distanceTo(B[i]))); if (d > peor) { peor = d; donde = t; } }); if (peor) console.log(`   ${QUIENES[q]}: la mano en la cara se mueve como mucho ${(peor * 1000).toFixed(1)} mm respecto de la cabeza (cuadro ${donde})`); });
      const at = (n: number, i: number) => Math.round(((n - 1) * (i + 0.5)) / N), pon = (fila: string, ps: RigPose[], q: "woman" | "man", vista: Toma["vista"]) => { for (let i = 0; i < N; i++) { const t = at(ps.length, i); tomas.push({ f: `${id}.${fila}.${i}.png`, t: { url: ASL_MODELS[q], poses: ps.slice(Math.max(0, t - 8), t + 1), vista, lado: "right", W, H } }); } };
      pon("1_captura", cap.poses, "woman", "cuerpo"); pon("2_woman", plan.sequence.poses, "woman", "cuerpo"); pon("3_man", plan.sequence.poses, "man", "cuerpo"); pon("4_cara", plan.sequence.poses, "woman", "cara");
      for (let i = 0; i < N; i++) video.push(correr(FF, ["-v", "error", "-y", "-ss", (at(cap.poses.length, i) / 30).toFixed(3), "-i", path.join(TMP, `${id}.mp4`), "-frames:v", "1", "-vf", `scale=-2:${H},crop=${W}:${H}`, "-threads", "1", path.join(dir, `${id}.0_video.${i}.png`)]));
      info.push({ id, text, glosa: s.gloss.map((g) => g.label), columnas: Array.from({ length: N }, (_, i) => { const t = at(T, i), g = plan.sequence.segments.find((x) => t >= x.start && t < x.end)!; return `${t} ${g.transition ? "→" : ""}${plan.sequence.clips[g.clip].label}`; }) });
    }
    let n = 0; await Promise.all([...video, ...est.ps.map(async (p) => { while (n < tomas.length) { const { f, t } = tomas[n++], u = await p.evaluate((x) => window.estudio!.foto(x), t); writeFileSync(path.join(dir, f), Buffer.from(u.slice(u.indexOf(",") + 1), "base64")); } })]);
    writeFileSync(path.join(dir, "info.json"), JSON.stringify(info));
  } finally { await est.cerrar(); }
}
