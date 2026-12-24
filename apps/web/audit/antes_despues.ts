/**
 * Lámina antes/después de las letras con versión nueva en `private/i8/` (I8, T07): video, Woman y Man, de frente y a ± 40°.
 *   node tools/audit/cargador.mjs antes_despues.ts B,D,F,I,J,R,S,T,U
 * Escribe tools/audit/out/laminas/antes_despues.jpg y, si está la J, antes_despues_trazo_J.jpg (ignoradas por git: tienen fotogramas).
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { RigPose } from "@signseal/asl-core";
import { ASL_MODELS } from "@/lib/playerPoses";
import { antesDeI8, cargarCatalogo, letra, QUIENES, type Quien } from "./catalogo";
import { abrirEstudio, medio, SALIDA } from "./laminas";
import { refLetras, VIDEO } from "./referencia";

const PASOS = 9, PY = process.env.ASL_PY ?? "/home/seven/asl/.venv/bin/python", FFMPEG = process.env.FFMPEG ?? "ffmpeg";
export default async function ([letras = "B,D,F,I,J,R,S,T,U"]: string[]) {
  const ahora = await cargarCatalogo(), cats = [["antes", antesDeI8(ahora)], ["ahora", ahora]] as const, refs = refLetras();
  const tmp = path.join(SALIDA, `ad_${process.pid}`); mkdirSync(tmp, { recursive: true }); mkdirSync(path.join(SALIDA, "laminas"), { recursive: true });
  const fotos: { f: string; poses: RigPose[]; q: Quien; giro: number }[] = [], video = (f: string, t: number) => { if (refs) execFileSync(FFMPEG, ["-v", "error", "-y", "-ss", t.toFixed(4), "-i", VIDEO.alfabeto, "-frames:v", "1", path.join(tmp, f)]); return f; };
  const foto = (f: string, ps: RigPose[], i: number, q: Quien, giro: number) => { fotos.push({ f, poses: ps.slice(Math.max(0, i - 8), i + 1), q, giro }); return f; };
  const filas = letras.split(",").map((L) => { const r = refs?.[L]; return { nombre: L, video: r && { f: video(`${L}_v.png`, r.t), centro: medio(r.img), palma: r.palma },
    celdas: cats.map(([v, cat]) => { const a = letra(cat, L), i = L === "J" ? 0 : a.poses.length >> 1; return { titulo: v, fotos: QUIENES.flatMap((q) => [-40, 0, 40].map((g) => foto(`${L}_${v}_${q}_${g}.png`, a.poses, i, q, g))) }; }) }; });
  const rj = letras.includes("J") ? refs?.J : null, n = rj?.trazo?.length ?? 1, paso = (k: number, m: number) => Math.round((k * (m - 1)) / (PASOS - 1));
  const trazo = letras.includes("J") ? { video: rj?.trazo && Array.from({ length: PASOS }, (_, k) => ({ f: video(`J_t${k}.png`, rj.t + paso(k, n) / 30), centro: medio(rj.trazo![0]), palma: rj.palma })),
    filas: cats.flatMap(([v, cat]) => { const ps = letra(cat, "J").poses, m = Math.min(ps.length, v === "ahora" ? n + 3 : ps.length), ini = v === "ahora" ? 3 : 0;   // la nueva empieza con 3 cuadros de pausa y termina con 5
      return QUIENES.map((q) => ({ titulo: `${v} ${q}`, fotos: Array.from({ length: PASOS }, (_, k) => foto(`J_${v}_${q}_t${k}.png`, ps, ini + paso(k, m - ini), q, 0)) })); }) } : null;
  try {
    const est = await abrirEstudio(4);
    try { await Promise.all(est.ps.map(async (pg) => { for (let x = fotos.shift(); x; x = fotos.shift()) {
      const u = await pg.evaluate((t) => window.estudio!.foto(t), { url: ASL_MODELS[x.q], poses: x.poses, vista: "mano" as const, lado: "right" as const, sola: true, giro: x.giro, W: 420, H: 420 });
      writeFileSync(path.join(tmp, x.f), Buffer.from(u.slice(u.indexOf(",") + 1), "base64")); } })); } finally { await est.cerrar(); }
    writeFileSync(path.join(tmp, "plan.json"), JSON.stringify({ filas, trazo, salida: path.join(SALIDA, "laminas") }));
    console.log(execFileSync(PY, [path.join(SALIDA, "../antes_despues.py"), tmp], { encoding: "utf8" }).trim());
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}
