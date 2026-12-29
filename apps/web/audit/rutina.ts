/** Huella de lo que se ve en cada palabra (D-DIC-02): clip, ajustes de su entrada y avatares. La usa tools/audit/rutina.mjs para saber qué revisión sigue valiendo. */
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { cargarCatalogo, glb, PUBLICO, QUIENES, WEB } from "./catalogo";
import { type Entrada, refPalabra } from "./referencia";

const H = (...x: (string | Buffer)[]) => { const h = createHash("sha256"); for (const y of x) h.update(y); return h.digest("hex").slice(0, 12); };
export default async function ([salida]: string[]) {
  const cat = await cargarCatalogo(), av = H(...QUIENES.map((q) => readFileSync(glb(q)))), rig = path.resolve(WEB, "../../packages/asl-core/src/rig"), o: Record<string, { huella: string; dosManos: boolean }> = {};
  for (const s of cat.signs) {
    const e = cat.byId.get(s.sign_id) as Entrada | undefined, f = e && path.join(PUBLICO, "avatars/private", e.file); if (!e || !f || !existsSync(f)) continue;
    const { steps, touch, skin, hands, folds, brows } = e, ref = refPalabra(e); if (!ref) continue;                       // sin video no hay con qué comparar
    const usa = (h: "left" | "right") => ref.cuadros.filter((c) => c.mano[h]).length > 0.3 * ref.cuadros.length;
    o[s.glosa] = { huella: H(readFileSync(f), JSON.stringify({ steps, touch, skin, hands, folds, brows }), av), dosManos: usa("left") && usa("right") };
  }
  const motor = H(...readdirSync(rig).filter((x) => x.endsWith(".ts") && !x.includes(".test.")).sort().map((x) => readFileSync(path.join(rig, x))), readFileSync(path.join(WEB, "src/lib/playerPoses.ts")));
  writeFileSync(salida, JSON.stringify({ motor, palabras: o }));
}
