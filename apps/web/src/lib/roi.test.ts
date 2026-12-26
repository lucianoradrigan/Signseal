/** Recuadro (M02): lo que se ve y lo que usa el motor es lo mismo, con cualquier cámara, escenario y espejo. */
import { describe, expect, it } from "vitest";
import { cameraOf, clampRoi, inRoi, type PresetId, presetRoi, resizeRoi, type Roi, roiKey, type Size, toCamera, toScreen, visibleRoi } from "@/lib/roi";

const CAMARAS: [string, Size][] = [["16:9", { w: 1280, h: 720 }], ["4:3", { w: 640, h: 480 }], ["vertical", { w: 720, h: 1280 }]];
const ESCENARIOS: [string, Size][] = [["16:9", { w: 800, h: 450 }], ["3:4", { w: 390, h: 520 }], ["ancho", { w: 1000, h: 400 }]];
const CASOS = CAMARAS.flatMap(([c, frame]) => ESCENARIOS.flatMap(([e, stage]) => [false, true].map((mirror) => ({ caso: `cámara ${c}, escenario ${e}, ${mirror ? "con" : "sin"} espejo`, frame, stage, mirror }))));
const cerca = (a: Roi, b: Roi, dec = 9) => { for (const k of ["x", "y", "w", "h"] as const) expect(a[k], k).toBeCloseTo(b[k], dec); };
/** azar repetible */
function azar(seed: number) { let s = seed; return () => { s = (s * 1664525 + 1013904223) % 2 ** 32; return s / 2 ** 32; }; }
const roi: Roi = { x: 0.12, y: 0.31, w: 0.28, h: 0.44 };

describe("cámara ↔ pantalla", () => {
  it.each(CASOS)("ida y vuelta: $caso", ({ frame, stage, mirror }) => {
    cerca(toCamera(toScreen(roi, frame, stage, mirror), frame, stage, mirror), roi);
    const r = { x: 41, y: 87, w: 160, h: 122 };
    cerca(toScreen(toCamera(r, frame, stage, mirror), frame, stage, mirror), r);
  });
  it("posiciones calculadas a mano: object-cover recorta arriba y abajo una cámara 4:3 o vertical", () => {
    const stage = { w: 800, h: 450 }, r = { x: 0.25, y: 0.5, w: 0.25, h: 0.25 };
    cerca(toScreen(r, { w: 640, h: 480 }, stage, false), { x: 200, y: 225, w: 200, h: 150 });                  // 800×600, sube 75
    cerca(toScreen(r, { w: 640, h: 480 }, stage, true), { x: 400, y: 225, w: 200, h: 150 });
    cerca(toScreen({ ...r, y: 0 }, { w: 640, h: 480 }, stage, false), { x: 200, y: -75, w: 200, h: 150 });
    cerca(toScreen(r, { w: 720, h: 1280 }, stage, false), { x: 200, y: 225, w: 200, h: 3200 / 9 });             // 800×1422
    cerca(toScreen(r, { w: 1280, h: 720 }, { w: 390, h: 520 }, false), { x: 195 - 520 * (16 / 9) * 0.25, y: 260, w: 520 * (16 / 9) * 0.25, h: 130 });   // recorta a los lados
  });
  it.each(CASOS)("un punto dentro del recuadro se ve dentro, y uno fuera, fuera: $caso", ({ frame, stage, mirror }) => {
    const s = Math.max(stage.w / frame.w, stage.h / frame.h), caja = toScreen(roi, frame, stage, mirror), r = azar(7);
    for (let i = 0; i < 200; i++) {
      // así pinta el navegador ese punto: centrado, a escala s y, con espejo, volteado respecto del centro
      const x = r(), y = r(), dx = (x - 0.5) * frame.w * s, px = stage.w / 2 + (mirror ? -dx : dx), py = stage.h / 2 + (y - 0.5) * frame.h * s;
      const enCamara = x > roi.x && x < roi.x + roi.w && y > roi.y && y < roi.y + roi.h;
      expect(px > caja.x && px < caja.x + caja.w && py > caja.y && py < caja.y + caja.h).toBe(enCamara);
    }
  });
  it.each(CASOS)("arrastrar en pantalla mueve lo mismo que se ve: $caso", ({ frame, stage, mirror }) => {
    const antes = toScreen(roi, frame, stage, mirror), r = toCamera({ ...antes, x: antes.x + 30, y: antes.y - 12 }, frame, stage, mirror);
    expect(Math.sign(r.x - roi.x)).toBe(mirror ? -1 : 1); expect(r.y).toBeLessThan(roi.y); expect(r.w).toBeCloseTo(roi.w, 9);
  });
});

describe("límites", () => {
  it("al mover, se detiene en el borde y conserva el tamaño", () => {
    const f = { w: 1280, h: 720 };
    cerca(clampRoi({ ...roi, x: -0.3, y: 0.9 }, f), { ...roi, x: 0, y: 1 - roi.h });
    cerca(clampRoi({ ...roi, x: 2 }, f), { ...roi, x: 1 - roi.w });
    cerca(clampRoi(roi, f), roi);
  });
  it.each(CAMARAS)("lado mínimo, 25 %% del lado menor: cámara %s", (_, f) => {
    const r = clampRoi({ x: 0.5, y: 0.5, w: 0, h: 0 }, f), m = 0.25 * Math.min(f.w, f.h);
    expect(r.w * f.w).toBeCloseTo(m, 9); expect(r.h * f.h).toBeCloseTo(m, 9);
  });
  it("al cambiar el tamaño, el borde contrario no se mueve aunque el otro llegue a un límite", () => {
    const f = { w: 1000, h: 1000 }, a = { x: 0.3, y: 0.3, w: 0.4, h: 0.4 };
    cerca(resizeRoi(a, { ...a, w: 0.9 }, f), { ...a, w: 0.7 });                                                  // derecha, hasta el borde del cuadro
    cerca(resizeRoi(a, { ...a, x: -0.2, w: 0.9 }, f), { ...a, x: 0, w: 0.7 });                                   // izquierda
    cerca(resizeRoi(a, { ...a, x: 0.69, w: 0.01 }, f), { ...a, x: 0.45, w: 0.25 });                              // izquierda, hasta el mínimo
    cerca(resizeRoi(a, { ...a, h: -0.2 }, f), { ...a, h: 0.25 });                                                // abajo, pasando de largo
    cerca(resizeRoi(a, a, f), a);
  });
  it.each(CASOS)("ningún arrastre deja un recuadro inválido: $caso", ({ frame, stage, mirror }) => {
    const r = azar(11); let c = presetRoi("laptop", frame, "right");
    for (let i = 0; i < 300; i++) {
      const p = toScreen(c, frame, stage, mirror), dx = (r() - 0.5) * 900, dy = (r() - 0.5) * 900, q = i % 3;
      const px = q === 0 ? { ...p, x: p.x + dx, y: p.y + dy } : q === 1 ? { ...p, w: p.w + dx, h: p.h + dy } : { x: p.x + dx, y: p.y + dy, w: p.w - dx, h: p.h - dy };
      const to = toCamera(px, frame, stage, mirror), d = q === 0 ? clampRoi(to, frame) : resizeRoi(c, to, frame);
      cerca(clampRoi(d, frame), d);                                                                             // ya cumplía los límites
      if (q === 0) { expect(d.w).toBeCloseTo(c.w, 9); expect(d.h).toBeCloseTo(c.h, 9); }
      c = d;
    }
  });
});

describe("lo que se ve de la cámara (M04)", () => {
  it("con la misma forma se ve entera; una vertical en un escenario ancho pierde arriba y abajo", () => {
    cerca(visibleRoi({ w: 960, h: 540 }, { w: 800, h: 450 }, true), { x: 0, y: 0, w: 1, h: 1 });
    cerca(visibleRoi({ w: 720, h: 1280 }, { w: 800, h: 450 }, false), { x: 0, y: (1 - 81 / 256) / 2, w: 1, h: 81 / 256 });
  });
  it.each(CASOS)("todo preajuste, y cualquier arrastre, queda dentro de la pantalla: $caso", ({ frame, stage, mirror }) => {
    const area = visibleRoi(frame, stage, mirror), r = azar(23);
    const dentro = (c: Roi) => {
      const p = toScreen(c, frame, stage, mirror);
      expect(p.x).toBeGreaterThanOrEqual(-1e-6); expect(p.y).toBeGreaterThanOrEqual(-1e-6);
      expect(p.x + p.w).toBeLessThanOrEqual(stage.w + 1e-6); expect(p.y + p.h).toBeLessThanOrEqual(stage.h + 1e-6);
      expect(p.w).toBeGreaterThan(20); expect(p.h).toBeGreaterThan(20);
    };
    for (const id of ["laptop", "webcam", "mobile"] as PresetId[]) for (const hand of ["left", "right"] as const) dentro(clampRoi(presetRoi(id, frame, hand), frame, area));
    let c = clampRoi(presetRoi("laptop", frame, "right"), frame, area);
    for (let i = 0; i < 200; i++) {
      const p = toScreen(c, frame, stage, mirror), dx = (r() - 0.5) * 900, dy = (r() - 0.5) * 900;
      c = i % 2 ? clampRoi(toCamera({ ...p, x: p.x + dx, y: p.y + dy }, frame, stage, mirror), frame, area) : resizeRoi(c, toCamera({ ...p, w: p.w + dx, h: p.h + dy }, frame, stage, mirror), frame, area);
      dentro(c);
    }
  });
});

describe("preajustes", () => {
  it.each(CAMARAS.flatMap(([c, f]) => (["laptop", "webcam", "mobile"] as PresetId[]).map((id) => [id, c, f] as const)))("%s con cámara %s: válido y del lado de la mano dominante", (id, _, f) => {
    const d = presetRoi(id, f, "right"), i = presetRoi(id, f, "left");
    cerca(clampRoi(d, f), d);
    expect(d.x + d.w / 2).toBeLessThan(0.5);                                                                    // sin espejo, la derecha de la persona está a la izquierda
    cerca(i, { ...d, x: 1 - d.x - d.w });
  });
  it("en una cámara horizontal, Laptop y Webcam no llegan al centro, donde está la cara", () => {
    for (const id of ["laptop", "webcam"] as const) for (const f of [CAMARAS[0][1], CAMARAS[1][1]]) { const r = presetRoi(id, f, "right"); expect(r.x + r.w).toBeLessThan(0.45); }
  });
});

describe("qué mano cuenta", () => {
  /** mano con la palma centrada en (x, y) y los dedos hacia arriba */
  const mano = (x: number, y: number) => Array.from({ length: 21 }, (_, k) => ([0, 5, 9, 13, 17].includes(k) ? [x, y, 0] : [x, y - 0.3, 0]));
  const r = { x: 0.2, y: 0.4, w: 0.2, h: 0.4 };
  it("decide el centro de la palma, no las yemas", () => {
    expect(inRoi(mano(0.3, 0.6), r)).toBe(true);
    expect(inRoi(mano(0.3, 0.45), r)).toBe(true);                       // yemas por encima del recuadro
    expect(inRoi(mano(0.3, 0.9), r)).toBe(false);                       // yemas dentro, palma fuera
    expect(inRoi(mano(0.7, 0.6), r)).toBe(false);
  });
  it("el margen es del 15 % del tamaño, repartido a los dos lados", () => {
    expect(inRoi(mano(0.4 + 0.014, 0.6), r)).toBe(true); expect(inRoi(mano(0.4 + 0.016, 0.6), r)).toBe(false);
    expect(inRoi(mano(0.2 - 0.014, 0.6), r)).toBe(true); expect(inRoi(mano(0.2 - 0.016, 0.6), r)).toBe(false);
    expect(inRoi(mano(0.3, 0.8 + 0.029), r)).toBe(true); expect(inRoi(mano(0.3, 0.8 + 0.031), r)).toBe(false);
  });
  it("sin mano (NaN) no cuenta", () => { expect(inRoi(mano(NaN, NaN), r)).toBe(false); });
});

it("cada cámara, orientación y mano tiene su clave", () => {
  const h = { w: 1280, h: 720 }, v = { w: 720, h: 1280 };
  expect(roiKey({ deviceId: "abc", facingMode: "user" }, h, "right")).toBe("abc|landscape|right");
  expect(roiKey({ deviceId: "abc" }, v, "left")).toBe("abc|portrait|left");
  expect(roiKey({ deviceId: "", facingMode: "user" }, v, "right")).toBe("user|portrait|right");
  expect(roiKey({}, h, "right")).toBe("camera|landscape|right");
  expect(cameraOf(roiKey({ deviceId: "a|b" }, v, "left"))).toBe("a|b"); expect(cameraOf(roiKey({}, h, "right"))).toBe("camera");
});
