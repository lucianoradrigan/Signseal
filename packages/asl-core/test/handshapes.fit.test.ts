/**
 * I4 F2 — ajuste de la biblioteca de configuraciones de mano contra M1 (solo con SIGNSEAL_HS_FIT=<ruta de salida>).
 * Para cada letra estática: inicio = prior escrito a mano (letras de puño) o ángulos extraídos del solver de I3 sobre la
 * mano ASL-HG; luego búsqueda por coordenadas que maximiza log p(letra) de M1 con regularización hacia el inicio,
 * límites anatómicos y penalización de interpenetración. Escribe tools/avatars/handshapes.json (letras) + informe.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "vitest";
import * as ort from "onnxruntime-node";
import {
  applyHandshape, avatarHandPoints, fingerCollisions, type Handshape, type HandOrient, HS_FINGERS, HS_LIMITS, orientOf,
  extractHandshape, rigMath, setHandOrient, solveLetter, clonePose, type RigPose,
} from "../src";

const OUT = process.env.SIGNSEAL_HS_FIT;
const PKG = process.env.SIGNSEAL_MODELS_DIR ?? join(process.env.ASL_DATA_ROOT ?? "/mnt/datos/asl-datset", "release", "modelos-v1.0.1");
const ROOT = join(__dirname, "..", "..", "..");
const { DEG, qaxis, qrot, norm } = rigMath;

/** priors de letras de puño y de las que I3 resolvía mal (grados; ver docs/handshapes.md) */
const PRIOR: Record<string, Partial<Handshape>> = JSON.parse(readFileSync(join(ROOT, "tools/avatars/handshape_priors.json"), "utf8")).letters;

type Params = number[];                               // 16 dedos + 5 pulgar + 3 giro de muñeca
const toHs = (p: Params): Handshape => ({
  fingers: Object.fromEntries(HS_FINGERS.map((f, i) => [f, p.slice(i * 4, i * 4 + 4)])) as Handshape["fingers"],
  thumb: p.slice(16, 21) as Handshape["thumb"],
});
const fromHs = (h: Handshape): Params => [...HS_FINGERS.flatMap((f) => h.fingers[f]), ...h.thumb, 0, 0, 0];
const lim = (i: number): [number, number] => (i < 16 ? HS_LIMITS.finger[i % 4] : i < 21 ? HS_LIMITS.thumb[i - 16] : [-25, 25]);
function rotOrient(o: HandOrient, a: number[]): HandOrient {
  const q = rigMath.qmul(rigMath.qmul(qaxis([1, 0, 0], a[0] * DEG), qaxis([0, 1, 0], a[1] * DEG)), qaxis([0, 0, 1], a[2] * DEG));
  return { fingers: norm(qrot(q, o.fingers)), palm: norm(qrot(q, o.palm)) };
}

describe.skipIf(!OUT)("I4: ajuste de configuraciones de mano (M1)", () => {
  it("24 letras estáticas", async () => {
    const man = JSON.parse(readFileSync(join(PKG, "manifest.json"), "utf8"));
    const CL: string[] = man.modelos.m1_letras_v4.classes;
    const sess = await ort.InferenceSession.create(join(PKG, "modelos", "m1_letras_v4.onnx"));
    const alpha = JSON.parse(readFileSync(join(PKG, "datos", "alfabeto.json"), "utf8")) as { letra: string; mano: number[][]; ancho: number; alto: number }[];
    const probs = async (pts: number[][]) => {
      const h = new ort.Tensor("float32", Float32Array.from(pts.flatMap((p) => [p[0], -p[1], -p[2]])), [1, 21, 3]);
      const r = await sess.run({ hand: h, mirror: new ort.Tensor("float32", new Float32Array([0]), [1]) });
      return Array.from(r.probs.data as Float32Array);
    };
    const letters: Record<string, unknown> = {}, report: unknown[] = [];
    for (const a of alpha) {
      const L = a.letra, cls = `LETTER:${L}`, ti = CL.indexOf(cls);
      if (ti < 0) continue;
      const base = solveLetter(a.mano, a.ancho / a.alto, "right");
      const o0 = orientOf(base, "right");
      const pr = PRIOR[L];
      const h0 = extractHandshape(base, "right");
      const init: Handshape = { fingers: { ...h0.fingers, ...(pr?.fingers ?? {}) }, thumb: (pr?.thumb ?? h0.thumb) as Handshape["thumb"] };
      const p0 = fromHs(init), span = pr ? 30 : 20;
      const build = (p: Params): RigPose => {
        const pose = clonePose(base);
        setHandOrient(pose, "right", rotOrient(o0, p.slice(21, 24)));
        applyHandshape(pose, "right", toHs(p));
        return pose;
      };
      const score = async (p: Params) => {
        const pts = avatarHandPoints(build(p), "right") as number[][];
        const pr2 = await probs(pts);
        const col = fingerCollisions(pts as [number, number, number][]).length;
        let reg = 0; for (let i = 0; i < p.length; i++) reg += ((p[i] - p0[i]) / span) ** 2;
        return { s: Math.log(pr2[ti] + 1e-6) - 0.08 * reg - 1.5 * col, p: pr2[ti], top: CL[pr2.indexOf(Math.max(...pr2))].split(":")[1], col };
      };
      let p = [...p0], best = await score(p);
      const before = best;
      for (const step of [10, 5, 2]) {
        let improved = true, sweeps = 0;
        while (improved && sweeps++ < 6) {
          improved = false;
          for (let i = 0; i < p.length; i++) for (const d of [step, -step]) {
            const q = [...p]; const [lo, hi] = lim(i);
            q[i] = Math.max(lo, Math.min(hi, Math.max(p0[i] - span, Math.min(p0[i] + span, q[i] + d))));
            if (q[i] === p[i]) continue;
            const s = await score(q);
            if (s.s > best.s + 1e-4) { p = q; best = s; improved = true; }
          }
        }
      }
      const o = rotOrient(o0, p.slice(21, 24)), R = (v: number[]) => v.map((x) => Math.round(x * 1000) / 1000);
      letters[L] = { shape: toHs(p.map(Math.round)), orient: { fingers: R(o.fingers), palm: R(o.palm) }, from: pr ? "prior" : "solver I3 (ASL-HG)" };
      report.push({ letra: L, init: pr ? "prior" : "solver", antes: { top1: before.top, p: before.p, col: before.col }, despues: { top1: best.top, p: best.p, col: best.col } });
      console.log(`HS ${L} ${pr ? "prior " : "solver"} antes ${before.top} p=${before.p.toFixed(3)} col=${before.col} → ${best.top} p=${best.p.toFixed(3)} col=${best.col}`);
    }
    writeFileSync(join(OUT!, "letters_fit.json"), JSON.stringify({ letters, report }, null, 1));
  }, 1_800_000);
});
