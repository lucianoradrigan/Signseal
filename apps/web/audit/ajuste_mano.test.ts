/** Ajuste de la mano a la imagen, regla de activación y guardado de los clips (T11). Mano sintética: sin datos de nadie. */
import { avatarHandPoints, BONE_INDEX as BI, handRest, handWorldQ, restPose, rigMath, solveHand } from "@signseal/asl-core";
import { describe, expect, it } from "vitest";
import { atPlayerSpeed } from "@/lib/clips";
import { decodeF16 } from "@/lib/signs";
import { AJUSTE_3, ajustarManos, correrManos, manoAvatar, PESOS, sinSupuestas } from "./ajuste_mano";
import { dist, type P3 } from "./geom";
import { f16, regla } from "./lotes";

const K = 132, T = 6, PALMA = 0.1;
/** mano derecha en reposo con los dedos doblados `g` grados en cada articulación, en palmas y respecto a la muñeca */
function mano(g: number): P3[] {
  const r = handRest("right") as P3[], L = dist(r[0], r[9]), p: P3[] = [[0, 0, 0]];
  for (let d = 0; d < 5; d++) { const b = 1 + d * 4; p[b] = rigMath.scale(rigMath.sub(r[b], r[0]), 1 / L) as P3; for (let k = 0; k < 3; k++) { const v = rigMath.sub(r[b + k + 1], r[b + k]) as P3, q = d ? rigMath.qaxis([0, 0, 1], ((k + 1) * g * Math.PI) / 180) : [0, 0, 0, 1]; p[b + k + 1] = rigMath.add(p[b + k], rigMath.scale(rigMath.qrot(q as never, v), 1 / L)) as P3; } }
  return p;
}
function clip(p: P3[], z: (j: number) => number): Float32Array {
  const f = new Float32Array(T * K * 4).fill(NaN);
  for (let t = 0; t < T; t++) p.forEach((q, j) => f.set([0.4 + q[0] * PALMA, 0.5 - q[1] * PALMA, -(q[2] * z(j)) * PALMA, 1], (t * K + 21 + j) * 4));
  return f;
}
const leer = (f: Float32Array, t: number): P3[] => Array.from({ length: 21 }, (_, j) => { const i = (t * K + 21 + j) * 4; return [f[i], -f[i + 1], -f[i + 2]]; });

describe("ajuste de la mano a la imagen", () => {
  const MA = manoAvatar(mano(0)), ambas = { left: MA, right: MA };
  it("la mano ajustada cae sobre los puntos del video, sin mover la muñeca, el tiempo ni lo demás", () => {
    const real = mano(25), f = clip(real, () => 1), r = ajustarManos(f, 1, PALMA, ambas, 1);
    expect(r.cuadros).toEqual({ left: 0, right: T }); expect(r.frames.length).toBe(f.length);
    const pose = restPose(), H = leer(r.frames, 3); solveHand(pose, "right", H, handWorldQ("right", H)); const G = avatarHandPoints(pose, "right") as P3[], L = dist(G[0], G[9]);
    expect(G.length).toBe(21); expect(pose.rot[BI.rightHand]).toBeDefined(); expect(L).toBeGreaterThan(0);
    for (const j of [8, 12, 16, 20]) { const a = rigMath.sub(H[j], H[0]), b = real[j]; expect(Math.hypot(a[0] / PALMA - b[0], a[1] / PALMA - b[1])).toBeLessThan(0.12); }
    const i = (3 * K + 21) * 4; expect([...r.frames.slice(i, i + 4)]).toEqual([...f.slice(i, i + 4)]); expect(Number.isNaN(r.frames[0])).toBe(true);
  });
  it("una profundidad equivocada cambia poco lo que se ve de frente", () => {
    const bien = leer(ajustarManos(clip(mano(25), () => 1), 1, PALMA, ambas, 1).frames, 3), mal = leer(ajustarManos(clip(mano(25), (j) => (j % 4 ? 1.5 : 0.4)), 1, PALMA, ambas, 1).frames, 3);
    for (const j of [8, 12, 16, 20]) expect(Math.hypot(bien[j][0] - mal[j][0], bien[j][1] - mal[j][1]) / PALMA).toBeLessThan(0.15);
  });
  it("tercera vuelta (D-I8-35): un dedo cerrado hoy conserva más su doblez si la imagen pide otro; uno abierto se ajusta igual", () => {
    // distancia media de las yemas a la muñeca, en palmas: cambia con el doblez de los dedos
    const yemas = (g: number, escala: number) => { const H = leer(ajustarManos(clip(mano(g), () => 1), 1, PALMA, ambas, escala).frames, 3); return [8, 12, 16, 20].reduce((n, j) => n + dist(H[j], H[0]) / dist(H[9], H[0]) / 4, 0); };
    const antes = { ...PESOS }, medir = () => ({ cambio: Math.abs(yemas(55, 1.3) - yemas(55, 1)), abierta: yemas(10, 1.3) });
    try {
      const suelto = medir(); Object.assign(PESOS, AJUSTE_3); const firme = medir();
      expect(suelto.cambio).toBeGreaterThan(0.1); expect(firme.cambio).toBeLessThan(0.7 * suelto.cambio); expect(firme.abierta).toBeCloseTo(suelto.abierta, 9);
    } finally { Object.assign(PESOS, antes); }
  });
  it("decimocuarta vuelta (D-I8-50): con los dedos rígidos, la mano gira hacia la imagen y los dedos conservan su doblez", () => {
    // palma de frente, con los dedos doblados hacia atrás y la profundidad aplastada: la imagen los muestra cortos y el clip, casi rectos. Con la rigidez de siempre se doblan; con 10, casi nada
    const palma = mano(30).map((q) => rigMath.qrot(rigMath.qaxis([1, 0, 0], Math.PI / 2), q) as P3), f = clip(palma, () => 0.3), antes = PESOS.angulo;
    const doblez = (p: P3[]) => { const u = rigMath.sub(p[6], p[5]), v = rigMath.sub(p[8], p[7]), c = rigMath.dot(u, v) / (rigMath.len(u) * rigMath.len(v)); return (Math.acos(Math.max(-1, Math.min(1, c))) * 180) / Math.PI; };
    try {
      const de = (k: number) => { PESOS.angulo = k; return doblez(leer(ajustarManos(f, 1, PALMA, ambas, 1).frames, 3)); }, quietos = de(100);
      expect(Math.abs(de(10) - quietos)).toBeLessThan(3); expect(Math.abs(de(0.05) - quietos)).toBeGreaterThan(10);
    } finally { PESOS.angulo = antes; }
  });
  it("cuarta vuelta (D-I8-36): correr la mano mueve sus 21 puntos en el plano y nada más", () => {
    const f = clip(mano(10), () => 1); f.set([0.5, 0.5, 0, 1], (2 * K + 100) * 4); const d = Array.from({ length: T }, (_, t) => (t === 2 ? ([0.1, 0.05] as const) : null)), g = correrManos(f, 2, { left: d, right: d });
    for (let t = 0; t < T; t++) for (let j = 0; j < K; j++) { const i = (t * K + j) * 4, va = t === 2 && j >= 21 && j < 42; if (Number.isNaN(f[i])) { expect(g[i]).toBeNaN(); continue; } expect(g[i] - f[i]).toBeCloseTo(va ? 0.05 : 0, 5); expect(g[i + 1] - f[i + 1]).toBeCloseTo(va ? -0.05 : 0, 5); expect(g[i + 2]).toBe(f[i + 2]); }
  });
  it("novena vuelta (D-I8-42): una parte del ajuste queda entre la mano de hoy y la ajustada, y todo el ajuste es el de siempre", () => {
    const f = clip(mano(25), (j) => (j % 4 ? 1.5 : 0.4)), r = ajustarManos(f, 1, PALMA, ambas, 1.15), todo = leer(r.parcial(1), 3), igual = leer(r.frames, 3), hoy = leer(r.parcial(0), 3), medio = leer(r.parcial(0.5), 3);
    todo.forEach((p, j) => expect(dist(p, igual[j])).toBeLessThan(1e-6));
    for (const j of [8, 12, 16, 20]) { const d = dist(hoy[j], igual[j]); expect(d / PALMA).toBeGreaterThan(0.05); expect(dist(medio[j], hoy[j])).toBeLessThan(d); expect(dist(medio[j], igual[j])).toBeLessThan(d); }
    expect(medio[0]).toEqual(igual[0]); expect(Number.isNaN(r.parcial(0.5)[0])).toBe(true);
  });
});

describe("un brazo que el video no muestra (D-I8-46)", () => {
  const N = 60, pon = (f: Float32Array, t: number, k: number, y: number, c = 0.95) => f.set([0.5, y, 0, c], (t * K + k) * 4), ve = (f: Float32Array, t: number, k: number) => !Number.isNaN(f[(t * K + k) * 4]);
  /** hombros a la altura 0,4 y separados 0,2; la muñeca izquierda del cuerpo en los cuadros `a`–`b`, a la altura `y`; la mano izquierda, detectada en `mano` */
  const cuerpo = (a: number, b: number, y: number, mano: number[] = [], c = 0.95) => {
    const f = new Float32Array(N * K * 4).fill(NaN); for (let t = 0; t < N; t++) { f.set([0.6, 0.4, 0, 1], (t * K + 53) * 4); f.set([0.4, 0.4, 0, 1], (t * K + 54) * 4); }
    for (let t = a; t <= b; t++) pon(f, t, 57, y, c); for (const t of mano) for (let j = 0; j < 21; j++) pon(f, t, j, y); return f;
  };
  it("la muñeca levantada que nadie ve antes ni después se quita, aunque su confianza sea alta", () => {
    const r = sinSupuestas(cuerpo(20, 25, 0.5), 1); expect(r.sueltos).toBe(6); for (let t = 0; t < N; t++) expect(ve(r.F, t, 57)).toBe(false);
  });
  it("si cuelga, si toca un tramo con mano o si está entre dos cercanos, se queda", () => {
    expect(sinSupuestas(cuerpo(20, 25, 0.65), 1).sueltos).toBe(0);
    const junto = sinSupuestas(cuerpo(20, 25, 0.5, [26, 27, 28, 29, 30, 31]), 1); expect(junto.sueltos).toBe(0); expect(ve(junto.F, 22, 57)).toBe(true);
    expect(sinSupuestas(cuerpo(20, 22, 0.5, [10, 11, 12, 13, 14, 15, 16, 28, 29, 30, 31]), 1).sueltos).toBe(0);
  });
  it("una mano detectada solo en un cuadro de todo el clip no la salva", () => { const r = sinSupuestas(cuerpo(20, 25, 0.5, [23]), 1); expect(r.sueltos).toBeGreaterThan(0); expect(ve(r.F, 23, 0)).toBe(false); expect(ve(r.F, 22, 57)).toBe(false); });
});

describe("clips nuevos", () => {
  it("float16 de ida y vuelta: lo que cambia es menos de medio paso, y sin dato sigue sin dato", () => {
    const x = Float32Array.from([0, 0.5, 0.33333, -1.7, 0.0004, 1, 2047.5, 1e-6, NaN]), y = decodeF16(f16(x).buffer as ArrayBuffer);
    x.forEach((v, i) => (Number.isNaN(v) ? expect(y[i]).toBeNaN() : expect(Math.abs(y[i] - v)).toBeLessThanOrEqual(Math.max(Math.abs(v) / 2048, 2 ** -24))));
  });
  it("a la velocidad del reproductor, el contacto sigue en el mismo momento", () => {
    const c = { label: "x", kind: "sign" as const, frames: new Float32Array(24 * K * 4), fps: 24, touch: { left: "-".repeat(24), right: `${"-".repeat(12)}${"i".repeat(12)}` } }, r = atPlayerSpeed(c), n = r.frames.length / (K * 4);
    expect(n).toBe(30); expect(r.touch!.right).toHaveLength(n); expect(r.touch!.right!.indexOf("i")).toBe(15); expect(r.touch!.left).toBe("-".repeat(n));
    expect(atPlayerSpeed({ ...c, fps: 30 }).touch).toBe(c.touch);
  });
});

describe("regla de activación (D-I8-28, punto 4)", () => {
  const m = (f: string[], v: Record<string, number> = {}, m2: boolean | null = null) => { const x = { v: { yemas: 0.2, yemas_p90: 0.4, amplitud: 1, temblor: 0.05, ...v }, f, m2, medible: 1 }; return { woman: x, man: x }; }, at = { antes: 0, nuevo: 0 };
  it("menos fallas y ninguna nueva: se puede", () => expect(regla(m(["yemas", "dedos"]), m(["dedos"], { yemas: 0.1 }), at)).toMatchObject({ gana: ["yemas (W)", "yemas (M)"], pierde: [], porque: [] }));
  it("las mismas fallas: solo si la forma mejora un 20 % en las dos medidas", () => {
    expect(regla(m(["dedos"]), m(["dedos"], { yemas: 0.1, yemas_p90: 0.3 }), at).porque).toEqual([]);
    expect(regla(m(["dedos"]), m(["dedos"], { yemas: 0.1, yemas_p90: 0.35 }), at).porque).toHaveLength(1);
  });
  it.each([["una medida deja de pasar", m(["amplitud"], { yemas: 0.1 }), at], ["el recorrido se aleja del video", m([], { amplitud: 0.9 }), at], ["tiembla más", m([], { temblor: 0.08 }), at], ["los dedos se atraviesan más", m([]), { antes: 0, nuevo: 0.06 }], ["M2 deja de reconocerla", m([], {}, false), at]])("%s: no", (_, n, a) => expect(regla(m(["yemas"], {}, true), n, a).porque.length).toBeGreaterThan(0));
  it("duodécima vuelta (D-I8-45): sin ganar ninguna, el lugar o el recorrido tienen que mejorar un 20 %", () => {
    const r = (v: Record<string, number>, f: string[] = []) => regla(m([], { posicion: 0.2, amplitud: 0.6 }), m(f, { posicion: 0.2, amplitud: 0.6, ...v }), at, undefined, undefined, false, true).porque;
    expect(r({})).toHaveLength(1); expect(r({ posicion: 0.17 })).toHaveLength(1); expect(r({ posicion: 0.16 })).toEqual([]); expect(r({ amplitud: 0.7 })).toEqual([]);
    expect(r({ posicion: 0.1 }, ["contacto_manos"])).toHaveLength(1); expect(r({ posicion: 0.1, amplitud: 0.5 })).toHaveLength(2);
  });
  it("un recorrido que cambia pero se acerca al del video vale", () => expect(regla(m(["yemas"], { amplitud: 0.8 }), m([], { amplitud: 0.95 }), at).porque).toEqual([]));
});
