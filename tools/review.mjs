#!/usr/bin/env node
// Correcciones de la persona revisora, para quien corrige (I8, T19).  pnpm review:pending [--json] · pnpm review show|start|ask|ready <id> ["texto"]
// · pnpm review seed · pnpm review export <archivo> · pnpm review approvals (lleva a la app lo que aprobó la persona).   --docker: las fichas escritas en https://localhost, que viven en el volumen de Docker.
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { compose } from "../infra/compose.mjs";

const API = path.resolve(import.meta.dirname, "../apps/api"), args = process.argv.slice(2).filter((a) => a !== "--"), docker = args.includes("--docker"), rest = args.filter((a) => a !== "--docker");
if (docker && rest[0] === "export") { console.error("con Docker, el respaldo se descarga desde /review: un archivo escrito aquí quedaría dentro del contenedor"); process.exit(2); }
if (rest[0] === "export" && rest[1]) rest[1] = path.resolve(process.env.INIT_CWD ?? process.cwd(), rest[1]);
const { args: C, env } = compose(), copy = rest[0] === "approvals", stdio = copy ? ["inherit", "pipe", "inherit"] : "inherit";
const r = docker ? spawnSync("docker", [...C, "exec", "-T", "api", "python", "manage.py", "review", ...rest], { stdio, env, encoding: "utf8" })
  : spawnSync(path.join(API, ".venv/bin/python"), ["manage.py", "review", ...rest], { cwd: API, stdio });
if (r.error) console.error(r.error.message);
if (copy && r.status === 0) {
  // las aprobaciones pasan a git y de ahí a los estados. No aprueba nada: si la persona no aprobó, la lista sale vacía
  const R = path.resolve(import.meta.dirname, ".."), x = JSON.parse(r.stdout.toString()), f = "docs/audit/aprobaciones.json", n = (l) => x.approvals.filter((a) => a.level === l).length;
  writeFileSync(path.join(R, f), `${JSON.stringify(x, null, 1)}\n`); console.log(`${f}: ${n("VERDE")} VERDE y ${n("VALIDADA")} VALIDADA vigentes. Estados:`);
  process.exit(spawnSync("node", [path.join(R, "tools/audit/estados.mjs")], { stdio: "inherit" }).status ?? 1);
}
process.exit(r.status ?? 1);
