/**
 * Láminas A–Z de Woman y Man con lo que la app muestra en esta máquina, para que las revise una persona (I8, T08).
 *   node tools/audit/cargador.mjs alfabeto.ts
 * Escribe en tools/audit/out/laminas (ignorada por git: tienen fotogramas) alfabeto_mano.jpg (video, Woman y Man, de frente), alfabeto_lados.jpg (a ± 40°) y
 * alfabeto_cuerpo.jpg. J y Z salen en tres instantes: principio, mitad y final del trazo.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { ASL_MODELS } from "@/lib/playerPoses";
import { cargarCatalogo, letra, QUIENES } from "./catalogo";
import type { Toma } from "./estudio";
import { fotografiar, pedidoLetra, SALIDA } from "./laminas";
import { refLetras } from "./referencia";

const PY = process.env.ASL_PY ?? "/home/seven/asl/.venv/bin/python", FFMPEG = process.env.FFMPEG ?? "ffmpeg";
const NOMBRE = { woman: "Woman", man: "Man" } as Record<string, string>, INSTANTE: Record<string, string> = { sostenida: "", inicio: " empieza", pico: " a la mitad", final: " termina" };
export default async function () {
  const cat = await cargarCatalogo(), refs = refLetras(), tmp = path.join(SALIDA, `az_${process.pid}`), tomas: { f: string; t: Toma }[] = [];
  mkdirSync(tmp, { recursive: true }); mkdirSync(path.join(SALIDA, "laminas"), { recursive: true });
  const bloques = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].flatMap((L) => { const a = letra(cat, L), p = pedidoLetra(a, L, refs?.[L] ?? null); return p.instantes.map((e, k) => {
    const foto = (n: string, t: Partial<Toma>) => { const f = `${L}${k}_${n}.png`; tomas.push({ f: path.join(tmp, f), t: { url: "", poses: a.poses.slice(Math.max(0, e.i - 8), e.i + 1), vista: "mano", lado: "right", sola: true, W: 300, H: 300, palmas: 2.9, ...t } }); return f; };
    if (e.video) execFileSync(FFMPEG, ["-v", "error", "-y", "-ss", e.video.t.toFixed(4), "-i", e.video.archivo, "-frames:v", "1", path.join(tmp, `${L}${k}_v.png`)]);
    return { nombre: L + INSTANTE[e.nombre], video: e.video && { f: `${L}${k}_v.png`, centro: e.video.centro, palma: e.video.palma }, fotos: Object.fromEntries(QUIENES.map((q) => [NOMBRE[q], {
      mano: [foto(`${q}_m`, { url: ASL_MODELS[q] })], lados: [-40, 40].map((g) => foto(`${q}_g${g}`, { url: ASL_MODELS[q], giro: g })), cuerpo: [foto(`${q}_c`, { url: ASL_MODELS[q], vista: "cuerpo", sola: false })] }])) };
  }); });
  try {
    await fotografiar(tomas);
    writeFileSync(path.join(tmp, "plan.json"), JSON.stringify({ bloques, salida: path.join(SALIDA, "laminas") }));
    console.log(execFileSync(PY, [path.join(SALIDA, "../alfabeto.py"), tmp], { encoding: "utf8" }).trim());
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}
