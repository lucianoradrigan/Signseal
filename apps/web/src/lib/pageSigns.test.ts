import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import { senasHoy } from "../../audit/gramatica";

/** El banco de Text to ASL da por buena una seña si está en `senas.json`. Si la página no puede mostrarla, sus cifras no valen (así pasó con "this", D-SEN-02). */
const PRIVATE = path.resolve(import.meta.dirname, "../../public/avatars/private/sentences/index.json");
it.skipIf(!existsSync(PRIVATE))("el banco solo cuenta señas que la página puede mostrar, y todas ellas", async () => {
  const hoy = new Set(await senasHoy()), banco = JSON.parse(readFileSync(path.resolve(import.meta.dirname, "../../../../tools/audit/gramatica/senas.json"), "utf8")) as string[];
  expect(banco.filter((x) => !hoy.has(x)), "el banco las cuenta y la página no las tiene").toEqual([]);
  expect([...hoy].filter((x) => !banco.includes(x)), "la página las tiene y el banco no: node tools/audit/cargador.mjs gramatica.ts senas").toEqual([]);
}, 30_000);
