import { describe, expect, it } from "vitest";
import type { Cuadro } from "./avatar";
import type { P3 } from "./geom";
import { comparar, compararTrazo, contactosPosibles, desfase, serieAvatar, type Serie } from "./proyeccion";
import type { P2 } from "./referencia";

/** S2 con datos inventados: aquí se conoce la respuesta exacta. No usa avatares ni videos. */
const T = 60, TR = { a: 0, b: T };
/** mano derecha abierta que dibuja un arco y gira un poco; `t` puede tener decimales */
function cuadro(t: number, o: { amp?: number; espejo?: boolean; cierra?: number } = {}): Cuadro {
  const w: P3 = [-0.1 + 0.12 * (o.amp ?? 1) * Math.sin(t / 7), 1.2 + 0.08 * (o.amp ?? 1) * Math.cos(t / 9), 0.3], g = 0.25 * Math.sin(t / 8), L = 0.09;
  const H: P3[] = [w];
  for (let d = 0; d < 5; d++) for (let k = 0; k < 4; k++) {
    const x = (d === 0 ? 0.35 + 0.12 * k : 0.28 - 0.19 * (d - 1)) * L * (o.espejo ? -1 : 1), y = (d === 0 ? 0.2 + 0.18 * k : (0.95 + 0.26 * k * (1 - (o.cierra ?? 0)))) * L;
    H.push([w[0] + x * Math.cos(g) - y * Math.sin(g), w[1] + x * Math.sin(g) + y * Math.cos(g), w[2]]);
  }
  H[9] = [w[0] - 0.09 * L * 0 - L * Math.sin(g), w[1] + L * Math.cos(g), w[2]];
  const baja: P3[] = H.map((p, i) => [0.25 + (p[0] - w[0]), 0.8 + (p[1] - w[1]), i ? 0.1 : 0.1]);
  return { mano: { right: H, left: baja }, brazo: { left: { hombro: [0.17, 1.35, 0], codo: [0.25, 1.1, 0] }, right: { hombro: [-0.17, 1.35, 0], codo: [-0.25, 1.1, 0] } }, nariz: [0, 1.6, 0.1] };
}
const pelicula = (f: (t: number) => Cuadro) => Array.from({ length: T }, (_, t) => f(t));
const medir = (av: Cuadro[], ref: Serie) => Object.fromEntries(comparar(ref, serieAvatar(av), av, TR).medidas.map((r) => [r.id, r]));
const video = pelicula((t) => cuadro(t)), ref = serieAvatar(video);

describe("S2: proyección sobre el video", () => {
  it("el avatar igual al video no falla nada", () => {
    const m = medir(video, ref);
    expect(Object.values(m).filter((r) => r.ok === false)).toEqual([]);
    expect(m.yemas_p90.valor).toBe(0); expect(m.posicion.valor).toBe(0); expect(m.amplitud.valor).toBe(1);
  });
  it.each([-4, -1, 0, 2.5, 5, 7])("mide un desfase de %s cuadros", (d) => {
    const av = serieAvatar(pelicula((t) => cuadro(t - d)));
    expect(desfase(ref, av, TR)).toBeCloseTo(d, 0);
    expect(Math.abs(desfase(ref, av, TR) - d)).toBeLessThan(0.3);
  });
  it("un desfase de 5 cuadros falla, y no se confunde con un error de forma", () => {
    const m = medir(pelicula((t) => cuadro(t - 5)), ref);
    expect(m.desfase.ok).toBe(false); expect(m.yemas.ok).toBe(true);
  });
  it("sin movimiento, el desfase no es medible: no se inventa", () => {
    const q = pelicula(() => cuadro(3)), m = medir(q, serieAvatar(q));
    expect(m.desfase.ok).toBeNull(); expect(m.amplitud.ok).toBeNull();
  });
  it("detecta la mano espejada por la palma y por las yemas", () => {
    const m = medir(pelicula((t) => cuadro(t, { espejo: true })), ref);
    expect(m.palma.valor).toBe(0); expect(m.palma.ok).toBe(false); expect(m.yemas.ok).toBe(false);
  });
  it("detecta un recorrido recortado: al 70 % es leve (D-I8-13), al 40 % falla", () => {
    const m = medir(pelicula((t) => cuadro(t, { amp: 0.7 })), ref), n = medir(pelicula((t) => cuadro(t, { amp: 0.4 })), ref);
    expect(m.amplitud.valor).toBeCloseTo(0.7, 1); expect(m.amplitud).toMatchObject({ ok: true, leve: true });
    expect(n.amplitud.ok).toBe(false); expect(medir(video, ref).amplitud.leve).toBeUndefined();
  });
  it("la corrección de escala no pasa de 20 %: no tapa dedos encogidos", () => {
    const m = medir(pelicula((t) => cuadro(t, { cierra: 1 })), ref);
    expect(m.escala.valor).toBeGreaterThanOrEqual(0.8); expect(m.yemas.ok).toBe(false);
  });
  it("lo que las dos detecciones no ven igual no cuenta", () => {
    const ciega: Serie = { ...ref, mano: { ...ref.mano, right: ref.mano.right.map((c) => c && { ...c, ok: c.ok.map(() => false) }), left: ref.mano.left.map(() => null) } };
    const r = comparar(ciega, serieAvatar(video), video, TR);
    expect(r.medible).toBe(0); expect(r.medidas.every((m) => m.ok === null)).toBe(true);
  });
});

describe("contactos posibles", () => {
  const conMano = (y: (t: number) => number): Serie => ({ ...ref, mano: { left: ref.mano.left.map(() => null), right: ref.mano.right.map((c, t) => c && { ...c, w: [0, y(t)] as P2 }) } });
  const cara = () => ({ c: [0, 0.7] as P2, rx: 0.2, ry: 0.3 });
  it("la mano quieta sobre la cara es un contacto posible; la que pasa de largo, no", () => {
    expect(contactosPosibles(conMano(() => 0.25), cara, 1, TR).cara.right).toHaveLength(1);
    expect(contactosPosibles(conMano((t) => -2 + t * 0.1), cara, 1, TR).cara.right).toHaveLength(0);
    expect(contactosPosibles(conMano(() => -1), cara, 1, TR).cara.right).toHaveLength(0);
  });
});

describe("trazo de Z", () => {
  const z: P2[] = [[0, 1], [-1, 1], [0, 0], [-1, 0]], en = (u: number): P2 => { const k = Math.min(2, Math.floor(u * 3)), w = u * 3 - k; return [z[k][0] + (z[k + 1][0] - z[k][0]) * w, z[k][1] + (z[k + 1][1] - z[k][1]) * w]; };
  const traza = (f: (u: number) => P2, tam = 0.1) => pelicula((t) => { const c = cuadro(3), [x, y] = f(t / (T - 1)), d: P3 = [x * tam - c.mano.right[8][0], 1.2 + y * tam - c.mano.right[8][1], 0]; return { ...c, mano: { ...c.mano, right: c.mano.right.map((p): P3 => [p[0] + d[0], p[1] + d[1], p[2]]) } }; });
  const refZ = { t: 0, img: [], mundo: [], palma: 0.09, trazo: traza(en).map((c) => c.mano.right.map((p): P2 => [p[0], p[1]])) };
  const ids = (C: Cuadro[]) => compararTrazo("Z", refZ, C, TR).filter((r) => r.ok === false).map((r) => r.id);
  it("acepta la misma Z, aunque vaya a otro ritmo", () => { expect(ids(traza(en))).toEqual([]); expect(ids(traza((u) => en(u * u)))).toEqual([]); });
  it("detecta el sentido contrario, una Z pequeña y una línea", () => {
    expect(ids(traza((u) => en(1 - u)))).toContain("trazo_sentido");
    expect(ids(traza(en, 0.05))).toEqual(["trazo_tam"]);
    expect(ids(traza((u) => [-u, 0.5]))).toContain("trazo");
  });
});
