/**
 * guided_spelling (v5, EXPERIMENTAL: no apto para producto; se porta solo para pasar sus casos dorados).
 * Puerto de guided_v5.guided_spelling + fs_align.{shape_speed, viterbi} (LAM = BETA = 1).
 */
import { LETTERS24 } from "./letters";
import { nanmedian } from "./nd";

const LAM = 1.0, BETA = 1.0, NEG = -1e9;
const LIDX = new Map(LETTERS24.map((c, i) => [c.toLowerCase(), i]));
const isnan = (v: number) => v !== v;

export function shapeSpeed(loc: number[][][]): [number[], boolean[]] {
  const ok = loc.map((f) => !isnan(f[9][0]));
  let v = loc.map(() => NaN);
  for (let t = 1; t < loc.length; t++) {
    if (!(ok[t] && ok[t - 1])) continue;
    let s = 0;
    for (let j = 0; j < 21; j++) {
      const a = loc[t][j], b = loc[t - 1][j];
      s += Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2);
    }
    v[t] = s / 21;
  }
  if (v.filter((x) => Number.isFinite(x)).length >= 3) {
    const med = nanmedian(v);
    v = v.map((x) => x / Math.max(med, 1e-6) - 1.0);
  }
  return [v.map((x) => Math.min(4.0, Math.max(-1.0, isnan(x) ? 0.0 : x))), ok];
}

export function viterbi(logP: number[][], ok: boolean[], v: number[], tokens: number[]): number[] {
  const T = logP.length, L = tokens.length, S = 2 * L + 1;
  const uni = Math.log(1 / 24);
  const E = logP.map((row, t) => {
    if (!ok[t]) return new Array(S).fill(uni);
    return Array.from({ length: S }, (_, k) => {
      if (k % 2 === 0) return Math.log(BETA / 24) + LAM * v[t];
      const c = tokens[k >> 1];
      return (c >= 0 ? row[c] : uni) - LAM * v[t];
    });
  });
  let D = new Array(S).fill(NEG);
  D[0] = E[0][0]; D[1] = E[0][1];
  const B: number[][] = [new Array(S).fill(0)];
  const canSkip = new Array(S).fill(false);
  for (let k = 3; k < S; k += 2) canSkip[k] = tokens[k >> 1] !== tokens[(k >> 1) - 1] || tokens[k >> 1] < 0;
  for (let t = 1; t < T; t++) {
    const nd = new Array(S), b = new Array(S);
    for (let k = 0; k < S; k++) {
      const c0 = D[k], c1 = k >= 1 ? D[k - 1] : NEG, c2 = canSkip[k] && k >= 2 ? D[k - 2] : NEG;
      let arg = 0, best = c0;
      if (c1 > best) { arg = 1; best = c1; }
      if (c2 > best) { arg = 2; best = c2; }
      nd[k] = best + E[t][k]; b[k] = k - arg;
    }
    D = nd; B.push(b);
  }
  const end = D[S - 1] >= D[S - 2] ? S - 1 : S - 2;
  const path = new Array(T);
  path[T - 1] = end;
  for (let t = T - 1; t > 0; t--) path[t - 1] = B[t][path[t]];
  return path;
}

export interface GuidedLetter { letra: string; inicio: number | null; fin: number | null; letra_detectada: string | null;
  prob: number | null; correcta: boolean | null; estado: "correcta" | "incorrecta" | "no_encontrada" | "sin_modelo" }

export function guidedSpelling(hands: number[][][], probs: number[][], word: string, th = { tau_letter: 0.3 }): GuidedLetter[] {
  word = word.toLowerCase();
  const tokens = [...word].map((c) => LIDX.get(c) ?? -1);
  const [v, ok] = shapeSpeed(hands);
  const P = probs.map((r) => r.map((x) => (isnan(x) ? 1 / 24 : x)));
  const path = viterbi(P.map((r) => r.map((x) => Math.log(x + 1e-9))), ok, v, tokens);
  return [...word].map((c, k) => {
    const t = tokens[k];
    const fr = path.map((s, i) => (s === 2 * k + 1 ? i : -1)).filter((i) => i >= 0);
    if (!fr.length) return { letra: c, inicio: null, fin: null, letra_detectada: null, prob: 0.0, correcta: t >= 0 ? false : null, estado: "no_encontrada" };
    const a = fr[0], b = fr[fr.length - 1] + 1;
    const idx = [];
    for (let i = a; i < b; i++) if (ok[i]) idx.push(i);
    const rows = idx.length ? idx : Array.from({ length: b - a }, (_, i) => a + i);
    const mp = new Array(24).fill(0);
    for (const i of rows) for (let j = 0; j < 24; j++) mp[j] += P[i][j] / rows.length;
    if (t < 0) return { letra: c, inicio: a, fin: b, letra_detectada: null, prob: null, correcta: null, estado: "sin_modelo" };
    let am = 0;
    for (let j = 1; j < 24; j++) if (mp[j] > mp[am]) am = j;
    const good = mp[t] >= th.tau_letter;
    return { letra: c, inicio: a, fin: b, letra_detectada: LETTERS24[am].toLowerCase(), prob: mp[t], correcta: good,
      estado: good ? "correcta" : "incorrecta" };
  });
}
