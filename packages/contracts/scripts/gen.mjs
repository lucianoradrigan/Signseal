// Genera los contratos TS: OpenAPI de la API (manage.py openapi) → src/generated/api.d.ts;
// JSON Schema asl-t3-session/2 del paquete → src/generated/session.ts; schemas/signseal-attempt-log-1 → src/generated/attemptLog.ts; schemas/signseal-review-1 → src/generated/review.ts. Ejecutar tras cambiar la API o el esquema.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import openapiTS, { astToString } from "openapi-typescript";
import { compile } from "json-schema-to-typescript";

const HERE = path.dirname(new URL(import.meta.url).pathname);
const ROOT = path.resolve(HERE, "../../..");
const API = path.join(ROOT, "apps/api");
const OUT = path.join(HERE, "../src/generated");
const DATA = process.env.ASL_DATA_ROOT ?? "/mnt/datos/asl-datset";
const PKG = process.env.SIGNSEAL_MODELS_DIR ?? path.join(DATA, "release/modelos-v1.0.1");

const spec = path.join(OUT, "openapi.json");
execFileSync(path.join(API, ".venv/bin/python"), ["manage.py", "openapi", spec], { cwd: API, stdio: "inherit",
  env: { ...process.env, SIGNSEAL_DATA_DIR: path.join(API, "var", "gen"), SIGNSEAL_CAPTURE_KEY: "x" } });
const ast = await openapiTS(new URL(`file://${spec}`));
fs.writeFileSync(path.join(OUT, "api.d.ts"), "// Generado por scripts/gen.mjs desde el OpenAPI de apps/api. No editar.\n" + astToString(ast));
const schema = JSON.parse(fs.readFileSync(path.join(PKG, "t3/session.schema.json"), "utf8"));
const ts = await compile(schema, "T3Session", { bannerComment: "// Generado por scripts/gen.mjs desde t3/session.schema.json (asl-t3-session/2). No editar.", additionalProperties: false, strictIndexSignatures: true });
fs.writeFileSync(path.join(OUT, "session.ts"), ts);
const logSchema = JSON.parse(fs.readFileSync(path.join(HERE, "../schemas/signseal-attempt-log-1.schema.json"), "utf8"));
fs.writeFileSync(path.join(OUT, "attemptLog.ts"), await compile(logSchema, "AttemptLogExport", { bannerComment: "// Generado por scripts/gen.mjs desde schemas/signseal-attempt-log-1.schema.json (signseal-attempt-log/1). No editar.", additionalProperties: false, strictIndexSignatures: true }));
// I8 (T19): modo supervisión. `if`/`then` no tiene equivalente en tipos: esas reglas las comprueba la API
const review = JSON.parse(fs.readFileSync(path.join(HERE, "../schemas/signseal-review-1.schema.json"), "utf8"), (k, v) => { if (v && typeof v === "object") delete v.allOf; return v; });
fs.writeFileSync(path.join(OUT, "review.ts"), await compile(review, "ReviewExport", { bannerComment: "// Generado por scripts/gen.mjs desde schemas/signseal-review-1.schema.json (signseal-review/1). No editar.", additionalProperties: false, strictIndexSignatures: true, unreachableDefinitions: true }));
console.log("contratos generados en", path.relative(ROOT, OUT));
