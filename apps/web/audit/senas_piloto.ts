/**
 * Láminas de las señas candidatas del piloto (D-SEN-03): el video, Woman y Man de cuerpo y Woman de cerca, en los mismos seis instantes de la seña.
 * Uso: node tools/audit/cargador.mjs senas_piloto.ts [id …]; después, python tools/audit/senas_piloto_lamina.py <salida.jpg> [id …]. Todo queda en tools/audit/out/senas_piloto (fuera de git).
 */
import { execFile } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { FR } from "@signseal/asl-core";
import { buildSentence, cutOf } from "@/lib/sentence";
import { loadTakes, takeClip } from "@/lib/pilot";
import { ASL_MODELS } from "@/lib/playerPoses";
import { cargarCatalogo } from "./catalogo";
import type { Toma } from "./estudio";
import { abrirEstudio, SALIDA } from "./laminas";

const correr = promisify(execFile), FF = process.env.FFMPEG ?? "ffmpeg", TMP = "/mnt/datos/asl-datset/derived/oraciones_piloto", N = 6, W = 210, H = 200;
export default async function (pide: string[]) {
  const dir = path.join(SALIDA, "senas_piloto"); mkdirSync(dir, { recursive: true });
  const cat = await cargarCatalogo(), takes = (await loadTakes()).filter((t) => t.tipo === "sena" && (!pide.length || pide.includes(t.id))), est = await abrirEstudio(4), tomas: { f: string; t: Toma }[] = [], video: (() => Promise<unknown>)[] = [];
  try {
    for (const t of takes) {
      const c = await takeClip(t, t.glosa), plan = buildSentence([{ clips: [c], cut: t.cut ?? cutOf(c) }], cat.lib, []), seg = plan.sequence.segments.find((s) => !s.transition)!, fps = JSON.parse(readFileSync(path.join(TMP, `${t.id}.json`), "utf8")).fps as number;
      // qué cuadro del clip es el primero de la seña: el tramo recortado empieza donde sus landmarks coinciden con los del clip entero
      const largo = seg.end - seg.start, a = inicio(c.frames, plan.sequence.frames, seg.start), dos = [0, 1].map((h) => { const j = h ? 21 : 0; let k = 0; for (let i = seg.start; i < seg.end; i++) if (Number.isFinite(plan.sequence.frames[i * FR + j * 3])) k++; return k / largo; }), vista = dos[0] > 0.4 && dos[1] > 0.4 ? "manos" as const : "mano" as const;
      console.log(`${t.id}: ${largo} cuadros de seña, desde ${a}; manos ${dos.map((x) => x.toFixed(2)).join(" ")}`);
      for (let k = 0; k < N; k++) {
        const i = seg.start + Math.round(((largo - 1) * (k + 0.3)) / (N - 0.4)), poses = plan.sequence.poses.slice(Math.max(0, i - 8), i + 1), lado = dos[1] >= dos[0] ? "right" as const : "left" as const;
        for (const [n, q, v] of [["1", "woman", "cuerpo"], ["2", "man", "cuerpo"], ["3", "woman", vista]] as const) tomas.push({ f: `${t.id}.${n}.${k}.png`, t: { url: ASL_MODELS[q], poses, vista: v, lado, W, H } });
        video.push(() => correr(FF, ["-v", "error", "-y", "-ss", (Math.min(a + i - seg.start, t.n - 2) / fps).toFixed(3), "-i", path.join(TMP, `${t.id}.mp4`), "-frames:v", "1", "-vf", `scale=-2:${H},crop=${W}:${H}`, "-threads", "1", path.join(dir, `${t.id}.0.${k}.png`)]));
      }
    }
    let n = 0, m = 0; await Promise.all([...Array.from({ length: 4 }, async () => { while (m < video.length) await video[m++](); }), ...est.ps.map(async (p) => { while (n < tomas.length) { const { f, t } = tomas[n++], u = await p.evaluate((x) => window.estudio!.foto(x), t); writeFileSync(path.join(dir, f), Buffer.from(u.slice(u.indexOf(",") + 1), "base64")); } })]);
  } finally { await est.cerrar(); }
}
function inicio(todo: Float32Array, seq: Float32Array, start: number): number {
  let mejor = 0, d0 = Infinity;
  for (let a = 0; a < todo.length / FR; a++) { let d = 0, k = 0; for (let j = 0; j < FR; j++) { const x = todo[a * FR + j], y = seq[start * FR + j]; if (Number.isFinite(x) !== Number.isFinite(y)) d += 1; else if (Number.isFinite(x)) { d += Math.abs(x - y); k++; } } if (k && d < d0) { d0 = d; mejor = a; } }
  return mejor;
}
