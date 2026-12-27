/** Números 1 a 9 con la cámara (N09, D-PN-20): la red, la palma y la inclinación, y el motor leyendo con ella en lugar de M1. */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { LETTER_TH_V4, localOf } from "@signseal/asl-core";
import { describe, expect, it } from "vitest";
import type { CameraHandle } from "../src/camera";
import { type LetterFrame, LettersEngine, LetterWindow, MOTIVO_ACOSTADA, MOTIVO_DORSO, MOTIVO_FUERA } from "../src/letters";
import { CHECKED_NUMBERS, NUMBERS9, readNumber } from "../src/numbers";
import type { VisionOut } from "../src/protocol";
import type { Runtime } from "../src/runtime";
import { Meter } from "../src/telemetry";
import MANOS_ from "./numeros.json";

const MANOS = MANOS_.manos as Record<string, number[][]>, leer = (f: string) => readFileSync(path.resolve(import.meta.dirname, f));
const espejo = (H: number[][]) => H.map(([x, y, z]) => [-x, y, z]), dorso = (H: number[][]) => H.map(([x, y, z]) => [-x, y, -z]);
const inclina = (H: number[][], g: number) => { const a = (g * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return H.map(([x, y, z]) => [c * x - s * y, s * x + c * y, z]); };
const mejor = (p: Float32Array | string) => { if (typeof p === "string") return p; const i = p.indexOf(Math.max(...p)); return p[i] >= LETTER_TH_V4.tau_ok ? (NUMBERS9[i] ?? "ninguno") : "duda"; };
/** lo que decide la app con esa mano quieta, si se pide `pide` */
const decide = (H: number[][], pide: string, left = false) => { const w = new LetterWindow(LETTER_TH_V4), p = readNumber(H, left); let d; for (let i = 0; i < 5; i++) d = w.push({ loc: localOf(H), wrist: [0, 0], probs: typeof p === "string" ? null : p, outside: false, unread: typeof p === "string" ? p : null }, NUMBERS9.indexOf(pide as "1")); return d!; };

describe("la red", () => {
  it("lee cada número con la palma hacia la cámara, con cualquiera de las dos manos", () => {
    for (const n of NUMBERS9) { expect(mejor(readNumber(MANOS[n], false)), n).toBe(n); expect(mejor(readNumber(espejo(MANOS[n]), true)), `${n} con la izquierda`).toBe(n); }
  });
  it("no depende de dónde está la mano ni de su tamaño", () => { for (const n of NUMBERS9) expect(mejor(readNumber(MANOS[n].map(([x, y, z]) => [0.3 + x * 0.07, 0.6 + y * 0.07, z * 0.07]), false)), n).toBe(n); });
  it("una mano con otro número nunca da verde", () => { for (const pide of CHECKED_NUMBERS) for (const n of NUMBERS9) expect(decide(MANOS[n], pide).resultado === "correcto", `se pide ${pide} y se ve ${n}`).toBe(n === pide); });
  it("de dorso o acostada no se lee, y se dice por qué", () => {
    for (const n of NUMBERS9) {
      expect(readNumber(dorso(MANOS[n]), false), n).toBe(MOTIVO_DORSO); expect(decide(dorso(MANOS[n]), n)).toEqual({ resultado: "sin_evidencia", motivo: MOTIVO_DORSO });
      for (const g of [-70, 70, 180]) expect(readNumber(inclina(MANOS[n], g), false), `${n} a ${g}°`).toBe(MOTIVO_ACOSTADA);
      for (const g of [-20, 20]) expect(mejor(readNumber(inclina(MANOS[n], g), false)), `${n} a ${g}°`).toBe(n);
    }
  });
  it("se piden los que llegaron a la meta con los pesos que están aquí: el informe es de estos", () => {
    const m = JSON.parse(leer("../../../docs/audit/numeros_camara.json").toString()) as { entregado: { sha256: string }; decision_200: { por_numero: Record<string, number>; peores_parejas: Record<string, number> } };
    expect(createHash("sha256").update(leer("../src/numbers.weights.json")).digest("hex")).toBe(m.entregado.sha256);
    expect(NUMBERS9.filter((n) => m.decision_200.por_numero[n] >= 80)).toEqual(CHECKED_NUMBERS); expect(Math.max(0, ...Object.values(m.decision_200.peores_parejas))).toBeLessThanOrEqual(5);
  });
});

describe("el motor con otro lector", () => {
  const W = 960, A = 540;
  /** el motor de letras leyendo números. M1 cuenta cuántas veces lo llaman */
  function motor(dominant: "left" | "right" = "right") {
    let recibir!: (o: VisionOut) => void, seq = 0, m1 = 0; const vistos: LetterFrame[] = [];
    const rt = { mode: "letters", manifest: { modos: { letras: {} } }, meter: new Meter(), vision: { onLandmarks: (f: typeof recibir) => { recibir = f; } }, infer: { run: async () => { m1++; throw new Error("M1 no conoce números"); } } } as unknown as Runtime;
    const e = new LettersEngine(rt, {} as CameraHandle, { dominant, read: readNumber }); e.on((f) => vistos.push(f));
    const crudo = (H: number[][] | null) => Float32Array.from(H ? H.flatMap(([x, y, z]) => [0.3 + (x * 0.1 * A) / W, 0.6 + y * 0.1, (z * 0.1 * A) / W]) : new Array(63).fill(NaN));
    return { e, vistos, m1: () => m1, ver: async (H: number[][] | null, n = 6) => { for (let i = 0; i < n; i++) recibir({ type: "landmarks", seq, ts: (seq++ * 1000) / 30, w: W, h: A, ms: 1, hand: crudo(H), handLabel: "Right" }); for (let i = 0; i < 100; i++) await Promise.resolve(); return vistos.at(-1)!; } };
  }
  it("acierta sin llamar a M1; con el dorso hay mano, pero no lectura", async () => {
    const m = motor(); m.e.attempt(NUMBERS9.indexOf("7"), 1); expect(await m.ver(MANOS[7])).toMatchObject({ present: true, unread: null, decision: { resultado: "correcto" } });
    expect(await m.ver(dorso(MANOS[7]))).toMatchObject({ present: true, probs: null, unread: MOTIVO_DORSO, decision: { resultado: "sin_evidencia", motivo: MOTIVO_DORSO } });
    expect(await m.ver(inclina(MANOS[7], 80))).toMatchObject({ unread: MOTIVO_ACOSTADA, decision: { motivo: MOTIVO_ACOSTADA } });
    expect(await m.ver(null)).toMatchObject({ present: false, unread: null, decision: { motivo: "muestra la mano" } }); expect(m.m1()).toBe(0);
  });
  it("con la izquierda declarada lee la izquierda, y la derecha se ve como un dorso", async () => {
    const m = motor("left"); m.e.attempt(NUMBERS9.indexOf("3"), 1); expect((await m.ver(espejo(MANOS[3]))).decision?.resultado).toBe("correcto"); expect((await m.ver(MANOS[3])).unread).toBe(MOTIVO_DORSO);
  });
  it("fuera del recuadro sigue mandando el recuadro", async () => { const m = motor(); m.e.setBox(() => false); m.e.attempt(1, 1); expect(await m.ver(MANOS[2])).toMatchObject({ outside: true, unread: null, decision: { motivo: MOTIVO_FUERA } }); });
});
