/**
 * Generador de la prueba de ida y vuelta (I3, `pnpm avatars:roundtrip`). Solo corre con SIGNSEAL_RT_OUT definido:
 * resuelve el rig para las 24 letras (ASL-HG) y las 205 plantillas, reconstruye los landmarks desde el avatar
 * (cinemática directa) y los escribe en SIGNSEAL_RT_OUT para que tools/avatars/roundtrip.py los pase por M1/M2.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "vitest";
import { RIG_CFG, SOLVER_CFG, avatarHandPoints, FR, reconstructFrame, solveLetter, solveSequence, TEMPLATE_ASPECT } from "../src";

const OUT = process.env.SIGNSEAL_RT_OUT;
/** variantes de diagnóstico: SIGNSEAL_RT_VARIANT = "hand", "wrist" o "hand,wrist" */
const VAR = (process.env.SIGNSEAL_RT_VARIANT ?? "").split(",");
const RO = { handScale: VAR.includes("hand") ? "template" : "avatar", wrist: VAR.includes("wrist") ? "template" : "avatar" } as const;
const PKG = process.env.SIGNSEAL_MODELS_DIR ?? join(process.env.ASL_DATA_ROOT ?? "/mnt/datos/asl-datset", "release", "modelos-v1.0.1");

function f16(buf: Buffer): Float32Array {
  const u = new Uint16Array(buf.buffer, buf.byteOffset, buf.length / 2), o = new Float32Array(u.length);
  for (let i = 0; i < u.length; i++) {
    const h = u[i], s = h & 0x8000 ? -1 : 1, e = (h >> 10) & 0x1f, f = h & 0x3ff;
    o[i] = e === 0 ? s * 2 ** -14 * (f / 1024) : e === 31 ? (f ? NaN : s * Infinity) : s * 2 ** (e - 15) * (1 + f / 1024);
  }
  return o;
}

if (VAR.includes("nolimits")) SOLVER_CFG.limits = false;
if (VAR.includes("noanchor")) SOLVER_CFG.faceAnchor = false;
if (process.env.SIGNSEAL_RT_HANDSCALE) RIG_CFG.handScale = Number(process.env.SIGNSEAL_RT_HANDSCALE);
describe.skipIf(!OUT)("ida y vuelta: generador", () => {
  it("letras y plantillas → landmarks reconstruidos", () => {
    mkdirSync(join(OUT!, "words"), { recursive: true });
    const alpha = JSON.parse(readFileSync(join(PKG, "datos", "alfabeto.json"), "utf8")) as { letra: string; mano: number[][]; ancho: number; alto: number }[];
    const letters = alpha.map((a) => {
      const asp = a.ancho / a.alto;
      const pose = solveLetter(a.mano, asp, "right");
      const hp = avatarHandPoints(pose, "right");
      return { letra: a.letra, original: a.mano.map((p) => [p[0] * asp, p[1], p[2] * asp]), avatar: hp.map((p) => [p[0], -p[1], -p[2]]) };
    });
    writeFileSync(join(OUT!, "letters.json"), JSON.stringify(letters));
    const idx = JSON.parse(readFileSync(join(PKG, "datos", "plantillas_index.json"), "utf8")) as { sign_id: string; archivo: string }[];
    const meta: { sign_id: string; file: string; T: number }[] = [];
    for (const e of idx) {
      const fr = f16(readFileSync(join(PKG, "datos", e.archivo)));
      const poses = solveSequence(fr, TEMPLATE_ASPECT);
      const rec = new Float32Array(fr.length);
      poses.forEach((p, t) => rec.set(reconstructFrame(p, fr.subarray(t * FR, (t + 1) * FR), TEMPLATE_ASPECT, RO), t * FR));
      const file = e.archivo.split("/").pop()!.replace(".f16", ".f32");
      writeFileSync(join(OUT!, "words", file), Buffer.from(rec.buffer));
      meta.push({ sign_id: e.sign_id, file, T: fr.length / FR });
    }
    writeFileSync(join(OUT!, "words.json"), JSON.stringify(meta));
  }, 120_000);
});
