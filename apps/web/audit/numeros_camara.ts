/**
 * Mide el clasificador de números con el código de la app (N09; regla en D-PN-20): `handIso` → `readNumber` → `LetterWindow`, con los umbrales de las letras. Cada persona, con el
 * modelo que no la vio. Una ventana son los 5 cuadros de una foto.
 *   node tools/audit/cargador.mjs numeros_camara.ts        (~30 s; necesita los puntos y los modelos de tools/audit/numeros_camara.{mjs,py}) → docs/audit/numeros_camara.json
 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { handIso, LETTER_TH_V4, localOf } from "@signseal/asl-core";
import { LetterWindow } from "../../../packages/vision/src/letters";
import { isTilted, CHECKED_NUMBERS, NUMBERS9, type NumberNet, numberProbs, readNumber, showsBack } from "../../../packages/vision/src/numbers";

interface Item { id: string; que: string; persona: string; px: number; espejo: boolean; lado: string | null }
const D = path.join(process.env.ASL_DATA_ROOT ?? "/mnt/datos/asl-datset", "derived/numeros_n09"), RAIZ = path.resolve(process.env.SIGNSEAL_WEB!, "../..");
const pct = (n: number, d: number) => (d ? Math.round((1e4 * n) / d) / 100 : null), media = (xs: number[]) => Math.round((100 * xs.reduce((a, b) => a + b, 0)) / xs.length) / 100;

export default async function () {
  const { items, cuadro: [W, A], chromium } = JSON.parse(fs.readFileSync(path.join(D, "puntos/items.json"), "utf8")) as { items: Item[]; cuadro: number[]; chromium: string };
  const b = fs.readFileSync(path.join(D, "puntos/puntos.f32")), P = new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4), gente = [...new Set(items.map((x) => x.persona))].sort();
  const red = (quien: string, s: number) => JSON.parse(fs.readFileSync(path.join(D, `modelos/${quien}_${s}.json`), "utf8")) as NumberNet;
  const manos = items.map((_, i) => Array.from({ length: 5 }, (_, t) => { const o = i * 315 + t * 63; return P[o] === P[o] ? handIso(Array.from({ length: 21 }, (_, j) => [P[o + j * 3], P[o + j * 3 + 1], P[o + j * 3 + 2]]), W, A) : null; }));
  /** lo que diría la app si se pide cada número: resultado por número pedido. `gira`: los puntos girados 180° alrededor de la vertical, como el dorso */
  const lee = (i: number, net: NumberNet, gira = false) => {
    const left = items[i].espejo, H = manos[i].map((h) => h && (gira ? h.map(([x, y, z]) => [-x, y, -z]) : h)), leido = H.map((h) => h && (gira ? numberProbs(h, !left, net) : readNumber(h, left, net)));
    return NUMBERS9.map((_, t) => { const w = new LetterWindow(LETTER_TH_V4); let d; for (let k = 0; k < 5; k++) d = w.push({ loc: H[k] && localOf(H[k]!), wrist: H[k] && [0, 0], probs: typeof leido[k] === "string" ? null : (leido[k] as Float32Array | null), outside: false }, t); return d!; });
  };
  const mide = (s: number, cual: (x: Item) => boolean) => {
    const redes = Object.fromEntries(gente.map((p) => [p, red(p, s)])), n: Record<string, number> = {}, si: Record<string, number> = {}, pares: Record<string, [number, number]> = {}, otras: Record<string, [number, number]> = {}; let malas = 0, pruebas = 0;
    items.forEach((x, i) => {
      if (!cual(x)) return;
      const D = lee(i, redes[x.persona]), k = `${x.persona} ${x.que}`;
      if (/\d/.test(x.que)) { n[k] = (n[k] ?? 0) + 1; if (D[+x.que - 1].resultado === "correcto") si[k] = (si[k] ?? 0) + 1; }
      D.forEach((d, t) => { if (NUMBERS9[t] === x.que) return; const mal = +(d.resultado === "correcto");
        if (/\d/.test(x.que)) { const q = pares[`${NUMBERS9[t]}←${x.que}`] ??= [0, 0]; q[0] += mal; q[1]++; malas += mal; pruebas++; } });
      if (!/\d/.test(x.que)) { const q = otras[x.que] ??= [0, 0]; q[0] += +D.some((d) => d.resultado === "correcto"); q[1]++; }
    });
    const celda = (p: string, q: string) => pct(si[`${p} ${q}`] ?? 0, n[`${p} ${q}`])!, hay = Object.keys(n).length > 0;
    return Object.defineProperty({ ...(hay && { por_persona: Object.fromEntries(gente.map((p) => [p, media(NUMBERS9.map((q) => celda(p, q)))])), por_numero: Object.fromEntries(NUMBERS9.map((q) => [q, media(gente.map((p) => celda(p, q)))])),
        bajo_80: gente.flatMap((p) => NUMBERS9.filter((q) => celda(p, q) < 80).map((q) => `${p} ${q}: ${celda(p, q)}`)),
        total: media(gente.flatMap((p) => NUMBERS9.map((q) => celda(p, q)))), aceptadas_por_error: pct(malas, pruebas), peores_parejas: Object.fromEntries(Object.entries(pares).map(([k, [a, b]]) => [k, pct(a, b)!] as const).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 6)) }),
      ...(Object.keys(otras).length && { letras_tomadas_por_un_numero: Object.fromEntries(Object.entries(otras).map(([k, [a, b]]) => [k, pct(a, b)])) }) }, "celda", { value: celda }) as { celda: typeof celda } & Record<string, unknown>;
  };
  const dig = (px: number, espejo = false) => (x: Item) => /\d/.test(x.que) && x.px === px && x.espejo === espejo, fotos = items.map((x, i) => ({ x, i })).filter(({ x }) => /\d/.test(x.que));
  const vistas = fotos.filter(({ i }) => manos[i].every(Boolean)), dorso = vistas.filter(({ x, i }) => showsBack(manos[i][4]!, x.espejo)).length;
  const girado = [0, 1, 2].map((s) => { const r = Object.fromEntries(gente.map((p) => [p, red(p, s)])); const m = fotos.filter(({ x, i }) => x.px === 200 && !x.espejo && manos[i].every(Boolean)); return pct(m.filter(({ x, i }) => lee(i, r[x.persona], true)[+x.que - 1].resultado === "correcto").length, m.length); });
  const pesos = fs.readFileSync(path.join(RAIZ, "packages/vision/src/numbers.weights.json")), primera = JSON.parse(fs.readFileSync(path.join(D, "primera_receta.json"), "utf8")).decision_200;
  if (!pesos.equals(fs.readFileSync(path.join(D, "modelos/todas_0.json")))) throw new Error("Los pesos de la app no son los del modelo todas_0: cópialos antes de medir");
  const final = mide(0, dig(200)), pedidos = Object.fromEntries(gente.map((p) => [p, media(CHECKED_NUMBERS.map((q) => final.celda(p, q)))]));
  const out = { que: "Clasificador de números 1 a 9 (D-PN-20). Validación dejando fuera una persona cada vez, en porcentaje. ASL-HG, CC BY 4.0, sin P5 ni P10", chromium, decide: "foto de 200 px, semilla 0", umbrales: LETTER_TH_V4,
    entregado: { archivo: "packages/vision/src/numbers.weights.json", sha256: createHash("sha256").update(pesos).digest("hex"), entrenado_con: gente, se_piden: CHECKED_NUMBERS, por_persona_solo_los_que_se_piden: pedidos },
    primera_receta_200: { aviso: "Con G, H, P y Q en \"ninguno\" y sin mirar la inclinación (D-PN-20.12)", ...primera },
    orientacion: { lecturas: fotos.length, con_mano: vistas.length, de_dorso: dorso, acostadas: vistas.filter(({ i }) => isTilted(manos[i][4]!)).length }, decision_200: final, otras_semillas_200: [1, 2].map((s) => mide(s, dig(200))), px_320: mide(0, dig(320)), px_130: mide(0, dig(130)), zurdos_200: mide(0, dig(200, true)),
    letras_200: mide(0, (x) => !/\d/.test(x.que) && x.px === 200), dorso_calculado_200: { aviso: "puntos girados con un cálculo, no fotos: no prueba nada sobre un dorso real", total_por_semilla: girado } };
  fs.writeFileSync(path.join(RAIZ, "docs/audit/numeros_camara.json"), JSON.stringify(out, null, 1) + "\n"); console.log(JSON.stringify(out, null, 1));
}
