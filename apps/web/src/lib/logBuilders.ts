/**
 * Construcción de registros de intentos por modo (I2.6). Toman lo que ya calculan los motores; no cambian ninguna decisión.
 */
import { LETTERS24 } from "@signseal/asl-core";
import type { LettersEngine, Runtime, TurnResult, TurnsEngine, WordResultEv, WordsEngine } from "@signseal/vision";
import { type Attempt, type AttemptInput, handToFrames, logAttempt, topK } from "./attemptLog";
import { useSettings } from "@/store/settings";
import { recordProgress } from "./progress";

type Mode = "letters" | "speed" | "spell";
const r3 = (x: number | null | undefined) => (x === null || x === undefined || !Number.isFinite(x) ? null : Math.round(x * 1000) / 1000);
const numTh = (o: object | null | undefined) => (o ? Object.fromEntries(Object.entries(o).filter(([, v]) => ["number", "string", "boolean"].includes(typeof v))) : null);
function metrics(rt: Runtime, extra: Partial<Record<string, number | null>> = {}) {
  const t = rt.meter.t;
  return { fps: r3(t.fps), vision_ms: r3(t.visionMs), model_ms: r3(t.modelMs), decision_ms: r3(t.decisionMs), ladder: t.ladder, face_rate: null,
    latency_ms: null, frames: null, seconds: null, ...extra } as AttemptInput["metrics"];
}
const mean = (P: number[][]) => P[0].map((_, c) => P.reduce((s, r) => s + r[c], 0) / P.length);

/** Letras (práctica y carrera): decisión final del intento; la ventana elegida es la primera con ese resultado. */
export function logLetter(e: LettersEngine, rt: Runtime, mode: Mode, target: number, d: { resultado: string; motivo?: string; parecida?: number | null },
  seconds: number | null, handAlert: boolean | null) {
  const win = e.windowByResult[d.resultado] ?? null;
  const p = win ? mean(win.probs) : null;
  const tk = p ? topK(p, (i) => LETTERS24[i], target) : { top5: [] as Attempt["top5"], target_rank: null };
  const dominant = useSettings.getState().dominantHand;
  void recordProgress("letter", LETTERS24[target], LETTERS24[target], d.resultado);
  return logAttempt({
    mode, target: LETTERS24[target], target_label: LETTERS24[target], result: d.resultado, reason: d.motivo || null,
    other: d.parecida != null ? LETTERS24[d.parecida] : null, output: null, ...tk,
    temperature: (rt.manifest.modelos as any).m1_letras_v4?.temperature ?? null, thresholds: numTh(e.th),
    metrics: metrics(rt, { frames: e.attemptRaw.length, seconds }), hand_alert: handAlert,
    landmarks: { frames: handToFrames(e.attemptRaw, dominant), fps: 30, width: e.dims[0], height: e.dims[1], source: "hand",
      window: win?.range ?? null, probs: win?.probs ?? null },
  });
}

/** Deletreo sostenido: una entrada por letra cerrada (sin landmarks por letra; el registro de la palabra los lleva). */
export function logHeld(e: LettersEngine, rt: Runtime, word: string, k: number, h: { letra: number; resultado: string; parecida: number | null; t_s?: number }) {
  void recordProgress("letter", LETTERS24[h.letra], LETTERS24[h.letra], h.resultado === "aceptada" ? "correcto" : h.resultado);
  return logAttempt({
    mode: "spell", target: LETTERS24[h.letra], target_label: `${word}[${k}]`, result: h.resultado, reason: null,
    other: h.parecida != null ? LETTERS24[h.parecida] : null, output: null, top5: [], target_rank: null,
    temperature: (rt.manifest.modelos as any).m1_letras_v4?.temperature ?? null, thresholds: numTh(e.th),
    metrics: metrics(rt, { seconds: h.t_s ?? null }), hand_alert: null,
    landmarks: k === word.length - 1 ? { frames: handToFrames(e.attemptRaw, useSettings.getState().dominantHand), fps: 30, width: e.dims[0], height: e.dims[1], source: "hand" } : null,
  });
}

export function logWord(e: WordsEngine, rt: Runtime, classes: string[], target: number, r: WordResultEv, label: (id: string) => string) {
  const tk = r.probs ? topK(r.probs, (i) => classes[i], target) : { top5: [] as Attempt["top5"], target_rank: null };
  void recordProgress("sign", classes[target], label(classes[target]), r.decision.resultado);
  return logAttempt({
    mode: "words", target: classes[target], target_label: label(classes[target]), result: r.decision.resultado, reason: r.decision.motivo || null,
    other: r.decision.parecida != null ? classes[r.decision.parecida] : null, output: null, ...tk,
    temperature: (rt.manifest.modelos as any).m2_palabras_v4?.temperature ?? null, thresholds: numTh(e.th),
    metrics: metrics(rt, { face_rate: r3(r.faceRate), latency_ms: r3(r.latencyMs), frames: r.frames }), hand_alert: r.handAlert,
    landmarks: { frames: e.rawFrames, fps: 30, width: e.dims[0], height: e.dims[1], source: "holistic" },
  });
}

export function logTurn(e: TurnsEngine, rt: Runtime, r: TurnResult) {
  const tk = r.probs ? topK(r.probs, (i) => e.classes[i], null) : { top5: [] as Attempt["top5"], target_rank: null };
  return logAttempt({
    mode: "turns", target: null, target_label: null, result: r.decision.tipo, reason: r.decision.motivo || null, other: null,
    output: r.decision.tipo === "deletreo" ? `${r.raw ?? ""}${r.adjusted && r.adjusted !== r.raw ? ` → ${r.adjusted}` : ""}` : r.decision.contenido,
    ...tk, temperature: (rt.manifest.modelos as any).unico_v4?.temperature ?? null, thresholds: numTh(e.th),
    metrics: metrics(rt, { face_rate: r3(r.faceRate), latency_ms: r3(r.latencyMs), frames: r.frames }), hand_alert: null,
    landmarks: { frames: e.rawFrames, fps: 30, width: e.dims[0], height: e.dims[1], source: "holistic" },
  });
}
