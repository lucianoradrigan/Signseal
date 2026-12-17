/** Modo turnos (SPEC §7): rest_gate y free_turn_decision (v5 y v6). Puerto de turnos_v6.py y modo_turnos_v5.py. */
export interface Gate { y_cintura: number; x_lim: number | null; v_muneca: number; v_dedos: number; n_quieto: number; rho: number }
export const GATE_DEFAULT: Gate = { y_cintura: 1.5, x_lim: null, v_muneca: 0.01, v_dedos: 0.02, n_quieto: 10, rho: 0.9 };
const ANY_HAND = [0, 21], DOM_WRIST = 21, LOCAL_DOM = 132 + 21, TIPS = [4, 8, 12, 16, 20];
const isnan = (v: number) => v !== v;

export function frameDescriptors(x: number[][][]) {
  const T = x.length;
  const any = x.map((f) => !ANY_HAND.every((k) => isnan(f[k][0])));
  const dom = x.map((f) => !isnan(f[DOM_WRIST][0]));
  const wy = x.map((f) => f[DOM_WRIST][1]), wx = x.map((f) => f[DOM_WRIST][0]);
  const vw = new Array(T).fill(NaN), vf = new Array(T).fill(NaN);
  for (let t = 1; t < T; t++) {
    const a = x[t][DOM_WRIST], b = x[t - 1][DOM_WRIST];
    vw[t] = Math.fround(Math.hypot(a[0] - b[0], a[1] - b[1]));
    let s = 0;
    for (const tp of TIPS) {
      const p = x[t][LOCAL_DOM + tp], q = x[t - 1][LOCAL_DOM + tp];
      s += Math.hypot(p[0] - q[0], p[1] - q[1]);
    }
    vf[t] = s / TIPS.length;
  }
  return { any_hand: any, dom, wy, wx, v_w: vw, v_f: vf };
}

export function restFrames(d: ReturnType<typeof frameDescriptors>, g: Gate = GATE_DEFAULT): boolean[] {
  const T = d.any_hand.length, xl = g.x_lim ?? Infinity;
  const out: boolean[] = [];
  let k = 0;
  for (let t = 0; t < T; t++) {
    const low = d.dom[t] && (d.wy[t] > g.y_cintura || Math.abs(d.wx[t]) > xl);
    const vw = isnan(d.v_w[t]) ? Infinity : d.v_w[t], vf = isnan(d.v_f[t]) ? Infinity : d.v_f[t];
    const still = d.dom[t] && vw < g.v_muneca && vf < g.v_dedos;
    k = still ? k + 1 : 0;
    out.push(!d.any_hand[t] || low || k >= g.n_quieto);
  }
  return out;
}

/** x [T][174][3] → [bloquear, fracción de reposo] */
export function restGate(x: number[][][], g: Gate = GATE_DEFAULT): [boolean, number] {
  if (!x.length) return [true, 1.0];
  const r = restFrames(frameDescriptors(x), g);
  const f = r.filter(Boolean).length / r.length;
  return [f >= g.rho, f];
}

export interface TurnTh { tau_palabra: number; tau_deletreo: number }
export const TURN_TH: TurnTh = { tau_palabra: 0.3, tau_deletreo: 0.6 };
export interface TurnDecision { tipo: "palabra" | "deletreo" | "nada" | "no_entendido"; contenido: string | null; confianza: number;
  requiere_confirmacion: boolean; motivo: string }

const hasLetters = (s: string) => /[a-z]/.test(s);
const argmax = (a: number[]) => a.reduce((b, v, i) => (v > a[b] ? i : b), 0);

export function freeTurnDecisionV6(typeProbs: number[], wordProbs: number[], classes: string[], ctcText: string, ctcConf: number,
  mode: "explicito" | "automatico" = "explicito", gateBlock = false, th: TurnTh = TURN_TH): TurnDecision {
  if (mode === "automatico" && gateBlock) return { tipo: "nada", contenido: null, confianza: 1.0, requiere_confirmacion: false, motivo: "reposo" };
  const tipo = ["deletreo", "palabra", "nada"][argmax(typeProbs)];
  const wb = classes[argmax(wordProbs)];
  if (tipo === "nada" || wb === "NADA") {
    if (mode === "explicito") return { tipo: "no_entendido", contenido: null, confianza: Math.max(...typeProbs), requiere_confirmacion: false, motivo: "sin_senal" };
    return { tipo: "nada", contenido: null, confianza: Math.max(...typeProbs), requiere_confirmacion: false, motivo: "tipo_nada" };
  }
  if (tipo === "palabra") {
    let j = -1;
    wordProbs.forEach((p, i) => { const c = classes[i]; if (c !== "NADA" && !c.startsWith("LETTER:") && (j < 0 || p > wordProbs[j])) j = i; });
    if (j >= 0 && wordProbs[j] >= th.tau_palabra) return { tipo: "palabra", contenido: classes[j], confianza: wordProbs[j], requiere_confirmacion: false, motivo: "" };
    return { tipo: "no_entendido", contenido: null, confianza: j >= 0 ? wordProbs[j] : 0, requiere_confirmacion: false, motivo: "palabra_baja" };
  }
  if (ctcText && hasLetters(ctcText) && ctcConf >= th.tau_deletreo) return { tipo: "deletreo", contenido: ctcText, confianza: ctcConf, requiere_confirmacion: true, motivo: "" };
  return { tipo: "no_entendido", contenido: null, confianza: ctcConf, requiere_confirmacion: false, motivo: "deletreo_bajo" };
}

/** v5 (referencia; golden_v5/free_turn_decision.json) */
export function freeTurnDecisionV5(typeProbs: number[], wordProbs: number[], classes: string[], ctcText: string, ctcConf: number,
  th: TurnTh = TURN_TH): { tipo: string; contenido: string | null; confianza: number } {
  const tipo = ["deletreo", "palabra", "nada"][argmax(typeProbs)];
  const wb = classes[argmax(wordProbs)];
  if (tipo === "nada" || wb === "NADA") return { tipo: "nada", contenido: null, confianza: Math.max(...typeProbs) };
  if (tipo === "palabra") {
    let j = -1;
    wordProbs.forEach((p, i) => { const c = classes[i]; if (c !== "NADA" && !c.startsWith("LETTER:") && (j < 0 || p > wordProbs[j])) j = i; });
    if (j >= 0 && wordProbs[j] >= th.tau_palabra) return { tipo: "palabra", contenido: classes[j], confianza: wordProbs[j] };
    return { tipo: "no_entendido", contenido: null, confianza: j >= 0 ? wordProbs[j] : 0 };
  }
  if (ctcText && hasLetters(ctcText) && ctcConf >= th.tau_deletreo) return { tipo: "deletreo", contenido: ctcText, confianza: ctcConf };
  return { tipo: "no_entendido", contenido: null, confianza: ctcConf };
}
