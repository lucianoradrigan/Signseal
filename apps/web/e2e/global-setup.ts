import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { makePublicCopy } from "./review_public";

/** Genera el .y4m (PopSign piloto "book", CC BY 4.0) en el directorio temporal; lo borra global-teardown. */
export default function setup() {
  const tmp = process.env.SIGNSEAL_E2E_TMP!;
  fs.mkdirSync(tmp, { recursive: true });
  // restos de una ejecución interrumpida (la API de prueba ya arrancó y tiene su base en tmp/api: no se toca)
  for (const f of fs.readdirSync(tmp)) if (f !== "api") fs.rmSync(path.join(tmp, f), { recursive: true, force: true });
  makePublicCopy();
  const py = process.env.ASL_PY ?? "/home/seven/asl/.venv/bin/python";
  execFileSync(py, [path.resolve("../../tools/parity/make_y4m.py"), "--id", "popsign_book_4a.7002-book-2022_12_18_22_49_13.287-0",
    "--out", path.join(tmp, "camera.y4m"), "--loops", "3"], { stdio: "inherit" });
}
