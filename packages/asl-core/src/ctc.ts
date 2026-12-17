/** Decodificación CTC (SPEC §8): búsqueda por haz con prefijos (ancho 8) + diccionario. Puerto de ctc_eval_v5.py. */
export const CTC_CHARS = [..."abcdefghijklmnopqrstuvwxyz0123456789", " ", "-", ".", "/", "+", ":", "_", "?", "=", "%"];
export const CTC_TMAX = 320;

export function logaddexp(a: number, b: number): number {
  if (a === -Infinity) return b;
  if (b === -Infinity) return a;
  const m = Math.max(a, b);
  return m + Math.log1p(Math.exp(-Math.abs(a - b)));
}

export function decodeIds(ids: number[], chars = CTC_CHARS): string {
  return ids.filter((i) => i > 0).map((i) => chars[i - 1]).join("");
}

/** lp: [T][V] log-probs (blanco = 0) → texto */
export function beamSearch(lp: ArrayLike<number>[], width = 8, chars = CTC_CHARS): string {
  type St = [number, number];
  let beams = new Map<string, { pre: number[]; s: St }>([["", { pre: [], s: [0.0, -Infinity] }]]);
  for (let t = 0; t < lp.length; t++) {
    const row = lp[t];
    const order = Array.from({ length: row.length }, (_, i) => i).sort((a, b) => row[b] - row[a] || a - b).slice(0, width + 1);
    const nb = new Map<string, { pre: number[]; s: St }>();
    const get = (pre: number[]) => nb.get(pre.join(","))?.s ?? ([-Infinity, -Infinity] as St);
    const set = (pre: number[], s: St) => {
      const k = pre.join(",");
      const e = nb.get(k);
      if (e) e.s = s; else nb.set(k, { pre, s });
    };
    for (const { pre, s: [pb, pnb] } of beams.values()) {
      const tot = logaddexp(pb, pnb);
      for (const c of order) {
        const p = row[c];
        if (c === 0) {
          const [b, n] = get(pre);
          set(pre, [logaddexp(b, tot + p), n]);
        } else {
          const npre = [...pre, c];
          const [b, n] = get(npre);
          if (pre.length && pre[pre.length - 1] === c) {
            set(npre, [b, logaddexp(n, pb + p)]);
            const [b2, n2] = get(pre);
            set(pre, [b2, logaddexp(n2, pnb + p)]);
          } else set(npre, [b, logaddexp(n, tot + p)]);
        }
      }
    }
    const items = [...nb.entries()];
    const score = (e: { s: St }) => logaddexp(e.s[0], e.s[1]);
    items.sort((x, y) => score(y[1]) - score(x[1]));        // estable (Array.prototype.sort lo es)
    beams = new Map(items.slice(0, width));
  }
  let best: { pre: number[]; s: [number, number] } | null = null;
  for (const e of beams.values()) if (!best || logaddexp(e.s[0], e.s[1]) > logaddexp(best.s[0], best.s[1])) best = e;
  return decodeIds(best ? best.pre : [], chars);
}

/** ctc_conf: media, sobre los frames cuyo argmax no es el blanco, de max_c exp(lp[t, c]); 0 si todos son blanco. */
export function ctcConf(lp: ArrayLike<number>[]): number {
  let s = 0, n = 0;
  for (const row of lp) {
    let am = 0;
    for (let i = 1; i < row.length; i++) if (row[i] > row[am]) am = i;
    if (am !== 0) { s += Math.exp(row[am]); n++; }
  }
  return n ? s / n : 0;
}

export function editDistance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...new Array(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  }
  return d[a.length][b.length];
}

export class CtcDictionary {
  words: string[]; byLen = new Map<number, string[]>(); set: Set<string>;
  constructor(words: string[]) {
    this.words = [...new Set(words)].sort();
    this.set = new Set(this.words);
    for (const w of this.words) { const l = this.byLen.get(w.length) ?? []; l.push(w); this.byLen.set(w.length, l); }
  }
  snap(w: string): string {
    if (this.set.has(w)) return w;
    const lim = Math.max(1, Math.floor(w.length / 4));
    let best = w, bd = lim + 1;
    for (let L = w.length - lim; L <= w.length + lim; L++) {
      for (const c of this.byLen.get(L) ?? []) {
        const d = editDistance(w, c);
        if (d < bd) { best = c; bd = d; }
      }
    }
    return best;
  }
  apply(s: string): string { return s.replace(/[a-z]+/g, (m) => this.snap(m)); }
}
