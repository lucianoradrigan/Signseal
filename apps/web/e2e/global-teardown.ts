import fs from "node:fs";
import os from "node:os";
import path from "node:path";
/** Borra el .y4m, los datos de la API de prueba y cualquier resultado: nada con personas queda en disco. */
export default async function teardown() {
  const tmp = process.env.SIGNSEAL_E2E_TMP ?? path.join(os.tmpdir(), "signseal-e2e");
  if (!tmp.includes("signseal-e2e")) return;
  // el servidor de la API puede seguir escribiendo unos instantes al cerrarse: reintento
  for (let i = 0; i < 10 && fs.existsSync(tmp); i++) {
    fs.rmSync(tmp, { recursive: true, force: true });
    if (fs.existsSync(tmp)) await new Promise((r) => setTimeout(r, 500));
  }
}
