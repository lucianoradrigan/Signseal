/** Ajuste de la mano a la imagen, regla de activación y guardado de los clips (T11). Mano sintética: sin datos de nadie. */
import { avatarHandPoints, BONE_INDEX as BI, handRest, handWorldQ, restPose, rigMath, solveHand } from "@signseal/asl-core";
import { describe, expect, it } from "vitest";
import { atPlayerSpeed } from "@/lib/clips";
import { decodeF16 } from "@/lib/signs";
import { AJUSTE_3, AJUSTE_6, ajustarManos, correrManos, manoAvatar, PESOS } from "./ajuste_mano";
import { dist, type P3 } from "./geom";
import { f16, regla } from "./lotes";

const K = 132, T = 6, PALMA = 0.1;
/** mano derecha en reposo con los dedos doblados `g` grados en cada articulación, en palmas y respecto a la muñeca; `nudillo`: grados que se restan en el nudillo */
function mano(g: number, nudillo = 0): P3[] {
  const r = handRest("right") as P3[], L = dist(r[0], r[9]), p: P3[] = [[0, 0, 0]];
  for (let d = 0; d < 5; d++) { const b = 1 + d * 4; p[b] = rigMath.scale(rigMath.sub(r[b], r[0]), 1 / L) as P3; for (let k = 0; k < 3; k++) { const v = rigMath.sub(r[b + k + 1], r[b + k]) as P3, q = d ? rigMath.qaxis([0, 0, 1], (((k + 1) * g - nudillo) * Math.PI) / 180) : [0, 0, 0, 1]; p[b + k + 1] = rigMath.add(p[b + k], rigMath.scale(rigMath.qrot(q as never, v), 1 / L)) as P3; } }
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
  it("sexta vuelta (D-I8-38): un dedo que en la imagen se ve estirado deja de doblarse por la profundidad; uno que se ve corto queda igual", () => {
    // la palma hacia la cámara y los dedos en zigzag: el doblez solo está en la profundidad. `largo` estira los dedos en la imagen, desde su nudillo
    const zigzag = mano(55, 100).map(([x, y, z]) => [x, -z, y] as P3), dedos = (largo: number) => zigzag.map(([x, y, z], j) => { const b = zigzag[j && j - ((j - 1) % 4)]; return [b[0] + (x - b[0]) * largo, b[1] + (y - b[1]) * largo, z] as P3; });
    const doblez = (p: P3[]) => {
      const pose = restPose(), H = leer(ajustarManos(clip(p, () => 1), 1, PALMA, ambas, 1).frames, 3); solveHand(pose, "right", H, handWorldQ("right", H)); const G = avatarHandPoints(pose, "right") as P3[];
      const u = (a: number) => rigMath.norm(rigMath.sub(G[a + 1], G[a])), entre = (a: number) => (Math.acos(Math.min(1, rigMath.dot(u(a), u(a + 1)))) * 180) / Math.PI; return [5, 9, 13, 17].map((b) => entre(b) + entre(b + 1));
    };
    const antes = { ...PESOS }, estirados = doblez(dedos(1.2)), cortos = doblez(dedos(1));
    try { Object.assign(PESOS, AJUSTE_6); expect(Math.min(...estirados)).toBeGreaterThan(65); expect(Math.max(...doblez(dedos(1.2)))).toBeLessThan(58); expect(doblez(dedos(1))).toEqual(cortos); } finally { Object.assign(PESOS, antes); }
  });
  it("cuarta vuelta (D-I8-36): correr la mano mueve sus 21 puntos en el plano y nada más", () => {
    const f = clip(mano(10), () => 1); f.set([0.5, 0.5, 0, 1], (2 * K + 100) * 4); const d = Array.from({ length: T }, (_, t) => (t === 2 ? ([0.1, 0.05] as const) : null)), g = correrManos(f, 2, { left: d, right: d });
    for (let t = 0; t < T; t++) for (let j = 0; j < K; j++) { const i = (t * K + j) * 4, va = t === 2 && j >= 21 && j < 42; if (Number.isNaN(f[i])) { expect(g[i]).toBeNaN(); continue; } expect(g[i] - f[i]).toBeCloseTo(va ? 0.05 : 0, 5); expect(g[i + 1] - f[i + 1]).toBeCloseTo(va ? -0.05 : 0, 5); expect(g[i + 2]).toBe(f[i + 2]); }
  });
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
  it("un recorrido que cambia pero se acerca al del video vale", () => expect(regla(m(["yemas"], { amplitud: 0.8 }), m([], { amplitud: 0.95 }), at).porque).toEqual([]));
});
