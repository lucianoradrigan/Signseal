/** Experimento de los puños (D-DIC-05): video, hoy, dedos cerrados, y dedos y pulgar cerrados, de cerca. No activa nada; escribe en tools/audit/out.
 *   node tools/audit/cargador.mjs puno_ver.ts <carpeta> "year:right:0.5:S" "coffee:left:0.5:S" … [letra:A] */
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { applyHandshape, BONE_INDEX, type RigPose } from "@signseal/asl-core";
import { ASL_MODELS } from "@/lib/playerPoses";
import { buscar, cargarCatalogo, letra, palabra, QUIENES, reloj } from "./catalogo";
import { abrirEstudio, medio } from "./laminas";
import { tramoDe } from "./medir";
import type { P2 } from "./referencia";
type Lado = "left" | "right";
const H = JSON.parse(readFileSync(path.join(import.meta.dirname ?? ".", "../../../tools/avatars/handshapes.json"), "utf8")).letters;
/** dedos de la forma `L`; con `pulgar`, también el pulgar */
function forma(p: RigPose, l: Lado, L: string, pulgar: boolean): RigPose {
  const q: RigPose = { ...p, rot: p.rot.slice() }, t = ["Metacarpal", "Proximal", "Distal"].map((s) => BONE_INDEX[`${l}Thumb${s}`]);
  applyHandshape(q, l, H[L].shape); if (!pulgar) for (const i of t) q.rot[i] = p.rot[i]; return q;
}
export default async function ([dir, ...P]: string[]) {
  mkdirSync(dir, { recursive: true }); const cat = await cargarCatalogo(), est = await abrirEstudio(1), pg = est.ps[0], filas: string[][] = [];
  try {
    for (const [k, x] of P.entries()) {
      const [g, a1, a2, L = "S"] = x.split(":"), esLetra = g === "letra", l = (esLetra ? "right" : a1) as Lado, a = esLetra ? letra(cat, a1) : await palabra(cat, buscar(cat, g)!);
      const t = tramoDe(a as never), i = esLetra ? a.poses.length >> 1 : Math.round(t.a + (t.b - 1 - t.a) * +a2), S = a.poses.slice(Math.max(0, i - 8), i + 1), fila: string[] = [], ref = esLetra ? null : (a as Awaited<ReturnType<typeof palabra>>).ref;
      if (ref?.video) {
        const r = reloj(a, ref)(i), c = ref.cuadros[Math.min(ref.cuadros.length - 1, Math.round(r))].mano[l], f = path.join(dir, `${k}_v.png`), m = c ? medio(c.p as P2[]) : null;
        execFileSync("ffmpeg", ["-v", "error", "-y", "-ss", (ref.video.t0 + r / ref.fps).toFixed(4), "-i", ref.video.archivo, "-frames:v", "1", f]);
        writeFileSync(path.join(dir, `${k}_v.json`), JSON.stringify({ m, palma: ref.palma })); fila.push(f);
      }
      const V: [string, RigPose[]][] = esLetra ? [["hoy", S]] : [["hoy", S], ["dedos", S.map((p) => forma(p, l, L, false))], ["dedos y pulgar", S.map((p) => forma(p, l, L, true))]];
      for (const q of QUIENES) for (const [n, poses] of V) {
        const u = await pg.evaluate((T) => window.estudio!.foto(T), { url: ASL_MODELS[q], poses, vista: "mano" as const, lado: l, W: 300, H: 300, palmas: 2.6 }), f = path.join(dir, `${k}_${q}_${n.replaceAll(" ", "_")}.png`);
        writeFileSync(f, Buffer.from(u.slice(u.indexOf(",") + 1), "base64")); fila.push(f);
      }
      filas.push([x, ...fila]);
    }
    writeFileSync(path.join(dir, "filas.json"), JSON.stringify(filas));
  } finally { await est.cerrar(); }
}
