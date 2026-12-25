#!/usr/bin/env node
// Correcciones de la persona revisora, para quien corrige (I8, T19).  pnpm review:pending [--json] · pnpm review show|start|ask|ready <id> ["texto"]
// · pnpm review seed · pnpm review export <archivo>.   --docker: las fichas escritas en https://localhost, que viven en el volumen de Docker.
import { spawnSync } from "node:child_process";
import path from "node:path";
import { compose } from "../infra/compose.mjs";

const API = path.resolve(import.meta.dirname, "../apps/api"), args = process.argv.slice(2).filter((a) => a !== "--"), docker = args.includes("--docker"), rest = args.filter((a) => a !== "--docker");
if (docker && rest[0] === "export") { console.error("con Docker, el respaldo se descarga desde /review: un archivo escrito aquí quedaría dentro del contenedor"); process.exit(2); }
if (rest[0] === "export" && rest[1]) rest[1] = path.resolve(process.env.INIT_CWD ?? process.cwd(), rest[1]);
const { args: C, env } = compose();
const r = docker ? spawnSync("docker", [...C, "exec", "-T", "api", "python", "manage.py", "review", ...rest], { stdio: "inherit", env })
  : spawnSync(path.join(API, ".venv/bin/python"), ["manage.py", "review", ...rest], { cwd: API, stdio: "inherit" });
if (r.error) console.error(r.error.message);
process.exit(r.status ?? 1);
