/** Lo que los `_r3` heredan de los `_r2` para apartar la mano de la ropa igual que ellos (D-I8-79): celdas del frente del tronco y grosor del antebrazo.   cargador.mjs frente_r2.ts <salida.json> */
import { writeFileSync } from "node:fs";
import path from "node:path";
import { createAvatarController, modelFromScene } from "@/avatar/controller";
import { trunkCells } from "@/avatar/trunk";
import { ASL_REALISM } from "@/lib/playerPoses";
import { leerGlb } from "./avatar";
import { QUIENES, WEB } from "./catalogo";
export default async function ([salida]: string[]) {
  const R: Record<string, unknown> = {};
  for (const q of QUIENES) { const root = await leerGlb(path.join(WEB, "public", ASL_REALISM[q])), model = modelFromScene(root); root.updateMatrixWorld(true); const frente = trunkCells(root), { forearmSize: f } = createAvatarController(model, { log: () => {} }); R[q === "woman" ? "mujer" : "hombre"] = { frente, antebrazo: [f.left, f.right] }; }
  writeFileSync(salida, JSON.stringify(R)); console.log(salida, Object.values(R).map((x) => (x as { frente: number[] }).frente.length / 3));
}
