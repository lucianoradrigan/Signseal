/**
 * Oraciones de Text to ASL en tiras de cuadros seguidos, con los avatares activos y el plan de brazos de la oración entera, como en la página (D-I8-90).
 *   node tools/audit/cargador.mjs seguidas.ts <carpeta> <archivo con una oración por línea> [primera] [cuántas]      después: seguidas_lamina.py <carpeta>
 * Mide además, entre dos cuadros: cuánto se mueve la mano, cuánto gira el brazo y dónde; y los cruces (cruces_dibujo.ts). Va en tools/audit/out/seguidas (fuera de git).
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import * as THREE from "three";
import { englishToAsl } from "@/lib/englishToAsl";
import { loadLifeprint, withLifeprint } from "@/lib/lifeprint";
import { finder, loadTakes, unitsOf } from "@/lib/pilot";
import { ASL_MODELS } from "@/lib/playerPoses";
import { buildSentence } from "@/lib/sentence";
import { cargarAvatar } from "./avatar";
import { cargarCatalogo, QUIENES, WEB } from "./catalogo";
import { type Cuadro, PARES } from "./cruces_dibujo";
import { abrirEstudio, SALIDA } from "./laminas";

const CADA = +(process.env.CADA ?? 3), W = 210, H = 189, G = 180 / Math.PI;
export default async function ([carpeta, lista, desde = "0", n = "999"]: string[]) {
  const dir = path.join(SALIDA, "seguidas", carpeta); mkdirSync(dir, { recursive: true });
  const F = readFileSync(lista, "utf8").split("\n").map((x) => x.trim()).filter(Boolean).slice(+desde, +desde + +n), cat = await cargarCatalogo(), takes = await loadTakes(), plat = withLifeprint(cat.signs.filter((x) => !x.sign_id.startsWith("LP:")), await loadLifeprint()), find = finder(plat, takes);
  const av = await Promise.all(QUIENES.map((q) => cargarAvatar(path.join(WEB, "public", ASL_MODELS[q])))), est = await abrirEstudio(2, true), cola = [...F.entries()];
  try {
    await Promise.all(est.ps.map(async (pg) => {
      for (let x = cola.shift(); x; x = cola.shift()) {
        const [k, text] = x, id = String(k + +desde).padStart(2, "0"), s = englishToAsl(text, find), plan = buildSentence(await unitsOf(s, plat, takes, cat.alpha), cat.lib, s.marks, s.hold), P = plan.sequence.poses, T = P.length, C = Array.from({ length: Math.ceil(T / CADA) }, (_, i) => i * CADA);
        const seg = (t: number) => plan.sequence.segments.find((g) => t >= g.start && t < g.end)!, rot = (t: number) => { const g = seg(t), u = plan.unit[g.clip]; return `${g.transition ? (g.clip || g.start ? (t > T - 20 && g.end === T ? "baja" : "> ") : "sube ") : ""}${s.gloss[u]?.label ?? "?"}${s.gloss[u] && plan.unit.filter((y) => y === u).length > 1 ? `:${plan.sequence.clips[g.clip].label}` : ""}`; };
        // palabra destacada: la del tramo que se ve
        const sin = s.gloss.map((g, i) => (s.words.some((w) => w.gloss.includes(i)) ? null : g.label)).filter(Boolean);
        const out: Record<string, unknown> = { id, text, glosa: s.gloss.map((g) => g.label), palabras: s.words.map((w) => ({ t: w.text, e: w.states, g: w.gloss })), sinPalabra: sin, marcas: s.marks, T, cuadros: C, rotulos: C.map(rot) };
        for (const [j, q] of QUIENES.entries()) {
          const a = av[j], B = (m: string) => a.model.bones.get(m)!, M: { d: number; t: number; que: string }[] = []; let antes: [THREE.Vector3, THREE.Quaternion][] | null = null;
          await a.ctl.fitTravel(P); for (let i = 0; i < 8; i++) { a.ctl.setSignPose(P[0]); a.ctl.update(1 / 30); }
          P.forEach((p, t) => { a.ctl.setSignPose(p); a.ctl.update(1 / 30); a.model.root.updateMatrixWorld(true); const hoy = ["left", "right"].map((l) => [B(`${l}Hand`).getWorldPosition(new THREE.Vector3()), B(`${l}UpperArm`).getWorldQuaternion(new THREE.Quaternion())] as [THREE.Vector3, THREE.Quaternion]); if (antes) hoy.forEach(([h, u], l) => { M.push({ d: h.distanceTo(antes![l][0]) * 100, t, que: `mano ${"ID"[l]}` }, { d: u.angleTo(antes![l][1]) * G, t, que: `brazo ${"ID"[l]}` }); }); antes = hoy; });
          const top = (r: RegExp) => M.filter((m) => r.test(m.que)).sort((x, y) => y.d - x.d)[0], tm = top(/mano/), tb = top(/brazo/);
          const X = await pg.evaluate(([u, y]) => window.estudio!.cruces(u as string, y as never), [ASL_MODELS[q], { poses: P, base: null, cuadros: C }] as const) as Cuadro[], mm = PARES.slice(0, 5).map((nom, i) => ({ nom, v: 0, t: 0, i })); X.forEach((c, i) => mm.forEach((m) => { if (c.mm[m.i] > m.v) { m.v = c.mm[m.i]; m.t = C[i]; } })); const peor = mm.sort((x, y) => y.v - x.v)[0];
          const imgs = await pg.evaluate(([u, y, c, w, h]) => window.estudio!.secuencia(u as string, y as never, c as number[], w as number, h as number), [ASL_MODELS[q], { poses: P, base: null }, C, W, H] as const) as string[];
          imgs.forEach((u, i) => writeFileSync(path.join(dir, `${id}_${q}_${String(i).padStart(3, "0")}.jpg`), Buffer.from(u.slice(u.indexOf(",") + 1), "base64")));
          out[q] = { mano: { ...tm, en: rot(tm.t) }, brazo: { ...tb, en: rot(tb.t) }, entra: { ...peor, en: rot(peor.t) } };
        }
        writeFileSync(path.join(dir, `${id}.json`), JSON.stringify(out)); const r = (q: string) => { const o = out[q] as Record<string, { d: number; v: number; en: string; t: number; nom: string }>; return `${q}: mano ${o.mano.d.toFixed(0)} cm (${o.mano.en} ${o.mano.t}), brazo ${o.brazo.d.toFixed(0)}° (${o.brazo.en} ${o.brazo.t}), entra ${o.entra.v.toFixed(0)} mm ${o.entra.nom} (${o.entra.en} ${o.entra.t})`; };
        console.log(`${id} ${text} → ${(out.glosa as string[]).join(" ")}${sin.length ? ` · sin palabra en inglés: ${sin.join(", ")}` : ""}\n   ${r("woman")}\n   ${r("man")}`);
      }
    }));
  } finally { await est.cerrar(); }
}
