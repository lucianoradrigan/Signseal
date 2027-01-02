#!/usr/bin/env node
// Deletreo real y modo zurdo (I8, T09): mide las 20 palabras de Spelling y el alfabeto seguido a 1, 2, 3 y 4 letras por segundo, en Woman y
// Man, con la mano derecha y con el espejo para zurdos. Criterios: D-I8-19. Unos 15 s, en ocho procesos; no abre navegador ni usa la GPU.
//
//   pnpm audit:spelling                       mide todo y escribe docs/audit/deletreo_medida.json
//   pnpm audit:spelling --palabras CAT,WWW    solo esas palabras; no escribe nada
//   SIGNSEAL_AVATARES=antes pnpm audit:spelling  los avatares anteriores a D-I8-69: escribe en tools/audit/out/t15
import { execFile } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const RAIZ = path.resolve(import.meta.dirname, "../.."), correr = promisify(execFile), args = process.argv.slice(2);
const ANTES = process.env.SIGNSEAL_AVATARES === "antes", I8 = ANTES ? "" : /^r([234]|4b)$/.test(process.env.SIGNSEAL_AVATARES ?? "") ? `_${process.env.SIGNSEAL_AVATARES}` : "_i8";
const lista = args.includes("--palabras") ? args[args.indexOf("--palabras") + 1].toUpperCase() : "";
const LIM = { buenos: 3, salto: 0.5, ritmo: 0.05, doble: 0.25, reflejo: 5 }, ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const tmp = mkdtempSync(path.join(tmpdir(), "signseal-deletreo-")), max = (x) => Math.max(...x), min = (x) => Math.min(...x);
const CASOS = ["woman", "man"].flatMap((avatar) => ["diestra", "zurda"].map((mano) => ({ avatar, mano })));
let casos;
try {
  casos = await Promise.all(CASOS.map(async (c) => {
    // a 1/s hay tantos cuadros como en las otras tres juntas: dos procesos por caso, ocho en total
    const partes = await Promise.all(["1", "2,3,4"].map(async (ritmos) => {
      const f = path.join(tmp, `${c.avatar}_${c.mano}_${ritmos[0]}.json`);
      await correr("node", [path.join(RAIZ, "tools/audit/cargador.mjs"), "deletreo.ts", "medir", c.avatar, c.mano, f, ritmos, ...(lista ? [lista] : [])], { cwd: RAIZ, maxBuffer: 1 << 26 });
      return JSON.parse(readFileSync(f, "utf8"));
    }));
    return { ...c, palabras: partes.flatMap((p) => p.palabras), recuadro: partes.flatMap((p) => p.recuadro), trazos: partes.flatMap((p) => p.trazos), espejo: partes.map((p) => p.espejo).find(Boolean) ?? null };
  }));
} finally { rmSync(tmp, { recursive: true, force: true }); }

const fallas = [], donde = (c, w) => `${c.avatar} ${c.mano} ${w.palabra} a ${w.ritmo}/s`;
for (const c of casos) {
  for (const w of c.palabras.filter((x) => x.palabra !== ABC)) {
    w.letras.forEach((l, i) => { if (l.buenos < LIM.buenos) fallas.push(`${donde(c, w)}: la ${l.letra} (${i + 1}.ª) solo ${l.buenos} cuadros buenos: ${l.falla}`); if (l.doble !== undefined && l.doble < LIM.doble) fallas.push(`${donde(c, w)}: ${l.letra}${l.letra} se corre ${l.doble} palmas`); });
    if (w.real !== null && Math.abs(w.real / w.ritmo - 1) > LIM.ritmo) fallas.push(`${donde(c, w)}: van ${w.real} letras por segundo`);
    if (max([w.entra, w.sale]) > LIM.salto) fallas.push(`${donde(c, w)}: el brazo salta ${max([w.entra, w.sale])} palmas en un cuadro`);
  }
  for (const r of c.recuadro) if (r.corre < LIM.doble) fallas.push(`${donde(c, r)}, ${r.velocidad}×: ${r.letras} se corre ${r.corre} palmas en el recuadro`);
  for (const e of c.espejo ?? []) { if (e.fallan.length) fallas.push(`${c.avatar} zurda ${e.letra}: ${e.fallan.join(", ")}`); if (!e.reposo) fallas.push(`${c.avatar} zurda ${e.letra}: la mano derecha no queda en reposo`); }
  const lejos = (c.espejo ?? []).filter((e) => e.mm > LIM.reflejo);
  if (lejos.length) fallas.push(`${c.avatar} zurda: ${lejos.length} letras a más de ${LIM.reflejo} mm del reflejo exacto (hasta ${max(lejos.map((e) => e.mm))} mm)`);
}
const resumen = casos.map((c) => {
  const P = c.palabras.filter((w) => w.palabra !== ABC), por = (f) => Object.fromEntries([1, 2, 3, 4].map((v) => [`${v}/s`, f(v)]));
  const cumple = (l) => l.buenos >= LIM.buenos, letras = (W) => W.flatMap((w) => w.letras), dobles = letras(P).filter((l) => l.doble !== undefined).map((l) => l.doble);
  return { avatar: c.avatar, mano: c.mano, letras: letras(P).length / 4, alcanzan: por((v) => letras(P.filter((w) => w.ritmo === v)).filter(cumple).length), cuadros_buenos_min: por((v) => min(letras(P.filter((w) => w.ritmo === v)).map((l) => l.buenos))),
    ritmo_real_min: por((v) => min(P.filter((w) => w.ritmo === v).map((w) => w.real ?? v))), salto_max: max(P.flatMap((w) => [w.entra, w.sale])), entre_letras_max: max(P.map((w) => w.entre)), cruce_entre_letras_max: max(P.map((w) => w.cruza)),
    doble_min: dobles.length ? min(dobles) : null, doble_en_recuadro_min: c.recuadro.length ? min(c.recuadro.map((r) => r.corre)) : null, alfabeto_alcanzan: por((v) => letras(c.palabras.filter((w) => w.palabra === ABC && w.ritmo === v)).filter(cumple).length),
    trazos: c.trazos, ...(c.espejo ? { espejo: { letras_con_falla: c.espejo.filter((e) => e.fallan.length).map((e) => e.letra), reflejo_mm_max: max(c.espejo.map((e) => e.mm)), forma_mm_max: max(c.espejo.map((e) => e.forma_mm)) } } : {}) };
});
for (const r of resumen) console.log(`${r.avatar} ${r.mano}: alcanzan su forma ${Object.entries(r.alcanzan).map(([v, n]) => `${n}/${r.letras} a ${v}`).join(", ")} · salto ${r.salto_max} · dobles ${r.doble_min} (recuadro ${r.doble_en_recuadro_min})${r.espejo ? ` · reflejo ${r.espejo.reflejo_mm_max} mm, forma ${r.espejo.forma_mm_max} mm` : ""}`);
console.log(fallas.length ? `\n${fallas.length} fuera de D-I8-19:\n${fallas.map((f) => `  ✗ ${f}`).join("\n")}` : "\nTodo dentro de D-I8-19.");
if (!lista) {
  const git = (await correr("git", ["rev-parse", "--short", "HEAD"], { cwd: RAIZ })).stdout.trim(), sucio = !!(await correr("git", ["status", "--porcelain", "apps/web/src", "apps/web/audit", "packages"], { cwd: RAIZ })).stdout.trim();
  const { createHash } = await import("node:crypto"), sha = (f) => createHash("sha256").update(readFileSync(path.join(RAIZ, "apps/web/public", f))).digest("hex");
  writeFileSync(path.join(RAIZ, I8.startsWith("_r") ? `tools/audit/out/${I8.slice(1)}/deletreo.json` : ANTES ? "tools/audit/out/t15/deletreo.json" : "docs/audit/deletreo_medida.json"), `${JSON.stringify({ commit: git + (sucio ? "+cambios" : ""), criterios: "D-I8-19", limites: LIM, archivos: { woman: sha(`models/avatar_asl_mujer${I8}.glb`), man: sha(`models/avatar_asl_hombre${I8}.glb`), letras_i8: sha("avatars/private/i8/letras/clips_i8.json"), letras: sha("avatars/private/letras/clips.json") }, resumen, fallas }, null, 1)}\n`);
}
