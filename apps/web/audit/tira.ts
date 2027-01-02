/**
 * Tiras de 12 cuadros seguidos junto al video (rutina R3): una fila con el video y una por avatar, versión y ángulo.
 *   node tools/audit/cargador.mjs tira.ts <carpeta> <r2,r3> <woman,man> <0,45,90> palabra[@centro|@a-b] …      `@a-b`: 12 repartidos entre a y b; sin nada, toda la seña
 * Queda en tools/audit/out (fuera de git): lleva fotogramas de videos con derechos reservados.
 */
import { execFile } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { ASL_ARMS, ASL_MODELS, ASL_REALISM, ASL_SLEEVES, ASL_SLEEVES_B } from "@/lib/playerPoses";
import { buscar, cargarCatalogo, palabra, reloj, WEB } from "./catalogo";
import { abrirEstudio } from "./laminas";
import { tramoDe } from "./medir";

const correr = promisify(execFile), N = +(process.env.N ?? 12), W = +(process.env.LADO ?? 230), H = Math.round(W * 0.9);
export default async function ([dir, versiones, quienes, giros, ...P]: string[]) {
  mkdirSync(dir, { recursive: true }); const cat = await cargarCatalogo(), URLS = { hoy: ASL_MODELS, r2: ASL_REALISM, r3: ASL_ARMS, r4: ASL_SLEEVES, r4b: ASL_SLEEVES_B } as const, est = await abrirEstudio(Math.min(4, P.length), !process.env.SIN_GPU), cola = [...P];
  try {
    await Promise.all(est.ps.map(async (pg) => {
      for (let x = cola.shift(); x; x = cola.shift()) {
        const [w, c] = x.split("@"), s = buscar(cat, w); if (!s) { console.log(`¿${w}?`); continue; }
        const a = await palabra(cat, s), t = tramoDe(a), T = a.poses.length, [p, q] = c ? c.split("-").map(Number) : [t.a, t.b - 1], I = Array.from({ length: N }, (_, k) => Math.max(0, Math.min(T - 1, c && q === undefined ? p - (N >> 1) + k : Math.round(p + ((q - p) * k) / (N - 1)))));
        const tmp = path.join(dir, `tmp_${w}_${process.pid}`); mkdirSync(tmp, { recursive: true }); const filas: string[] = [];
        const guardar = (f: string, U: string[]) => U.forEach((u, k) => writeFileSync(path.join(tmp, `${f}_${k}.jpg`), Buffer.from(u.slice(u.indexOf(",") + 1), "base64")));
        if (a.ref?.video) { const r = reloj(a, a.ref), v = a.ref.video; filas.push("video"); await Promise.all(I.map((i, k) => correr("ffmpeg", ["-v", "error", "-y", "-ss", Math.max(0, v.t0 + r(i) / a.ref!.fps).toFixed(4), "-i", v.archivo, "-frames:v", "1", "-vf", `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H}`, "-threads", "1", path.join(tmp, `video_${k}.jpg`)]).catch(() => null))); }
        for (const q of quienes.split(",") as ("woman" | "man")[]) for (const g of giros.split(",")) for (const v of versiones.split(",") as (keyof typeof URLS)[]) {
          const f = `${q}-${v}-${g}`; filas.push(f); const U = [...new Set(I)], R = await pg.evaluate(([u, b, C, W, H, g, z]) => window.estudio!.secuencia(u as string, b as never, C as number[], W as number, H as number, g as number, z as number), [URLS[v][q], { poses: a.poses, base: a.base }, U, W, H, +g, +(process.env.CERCA ?? 1)] as const);
          guardar(f, I.map((i) => R[U.indexOf(i)]));
        }
        await correr("/home/seven/asl/.venv/bin/python", [path.join(WEB, "../../tools/audit/tira.py"), tmp, path.join(dir, `${w.replaceAll(" ", "_")}${c ? `@${c}` : ""}.jpg`), `${s.glosa}  ${I.join(" ")}  sha ${a.sha256}`, ...filas]); rmSync(tmp, { recursive: true });
      }
    }));
  } finally { await est.cerrar(); }
}
