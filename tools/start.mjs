#!/usr/bin/env node
// SignSeal en un comando (I2.0). `pnpm start [--lan] [--no-open]` · `pnpm stop`.
// Con Docker: Caddy + API (https://localhost; --lan también https://<IP de la red local>). Sin Docker: vite preview +
// API en localhost (http://localhost:4173; la red local necesita Docker por el certificado). Nada sale a internet.
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const RUN = path.join(ROOT, "infra/var/run");
const COMPOSE = ["compose", "-f", path.join(ROOT, "infra/docker-compose.yml")];
const args = process.argv.slice(2);
const cmd = args[0] === "stop" ? "stop" : "start";
const LAN = args.includes("--lan"), OPEN = !args.includes("--no-open");
const sh = (c, a, o = {}) => execFileSync(c, a, { cwd: ROOT, stdio: "inherit", ...o });
const ok = (c, a) => { try { execFileSync(c, a, { stdio: "ignore" }); return true; } catch { return false; } };
const log = (m) => console.log(`[signseal] ${m}`);

function lanIp() {
  // la interfaz de la ruta por defecto (no las de Docker): IPv4 privada
  for (const [name, addrs] of Object.entries(os.networkInterfaces())) {
    if (/^(docker|br-|veth|lo)/.test(name)) continue;
    for (const a of addrs ?? []) if (a.family === "IPv4" && !a.internal && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address)) return a.address;
  }
  return null;
}
function newest(dir) {
  let m = 0;
  for (const e of fs.readdirSync(dir, { recursive: true, withFileTypes: true })) if (e.isFile()) m = Math.max(m, fs.statSync(path.join(e.parentPath, e.name)).mtimeMs);
  return m;
}
function buildIfNeeded() {
  if (!fs.existsSync(path.join(ROOT, "apps/web/.artifacts/index.json"))) { log("enlazando modelos…"); sh("node", ["tools/link-models.mjs"]); }
  const dist = path.join(ROOT, "apps/web/dist/index.html");
  const src = Math.max(newest(path.join(ROOT, "apps/web/src")), newest(path.join(ROOT, "packages/asl-core/src")), newest(path.join(ROOT, "packages/vision/src")));
  if (!fs.existsSync(dist) || fs.statSync(dist).mtimeMs < src) { log("construyendo la web…"); sh("pnpm", ["--filter", "@signseal/web", "build"]); }
}
function open(url) { if (OPEN) spawn("xdg-open", [url], { stdio: "ignore", detached: true }).unref(); }
async function wait(url, insecure) {
  for (let i = 0; i < 60; i++) {
    if (ok("curl", ["-sf", ...(insecure ? ["-k"] : []), "-o", "/dev/null", url])) return true;
    await new Promise((r) => setTimeout(r, 1000));
  }
  return false;
}
const docker = ok("docker", ["info"]);

if (cmd === "stop") {
  if (docker) sh("docker", [...COMPOSE, "down"]);
  for (const f of fs.existsSync(RUN) ? fs.readdirSync(RUN) : []) {
    const pid = Number(fs.readFileSync(path.join(RUN, f), "utf8"));
    try { process.kill(-pid); log(`detenido ${f} (pid ${pid})`); } catch { /* ya no corre */ }
    fs.rmSync(path.join(RUN, f));
  }
  process.exit(0);
}

buildIfNeeded();
if (docker) {
  sh("node", ["infra/build-site.mjs"]);
  const ip = LAN ? lanIp() : null;
  if (LAN && !ip) log("no encontré una IP de red local: sigo solo en localhost");
  const env = { ...process.env, SIGNSEAL_BIND: ip ? "0.0.0.0" : "127.0.0.1", SIGNSEAL_LAN_ADDR: ip ?? "", SIGNSEAL_LAN_URL: ip ? `https://${ip}` : "" };
  sh("docker", [...COMPOSE, "up", "-d", "--build", "--remove-orphans", "--force-recreate"], { env });   // recrear: Caddy (admin off) solo lee el Caddyfile al arrancar
  if (!(await wait("https://localhost/api/v1/health", true))) { log("la API no respondió en 60 s: docker compose logs"); process.exit(1); }
  log("listo: https://localhost" + (ip ? `  ·  red local: https://${ip} (QR en la página de inicio)` : ""));
  log("la primera vez el navegador avisa del certificado local: ver README (Instalar la CA) · pnpm stop para detener");
  open("https://localhost");
} else {
  log("Docker no está disponible: vite preview + API en localhost");
  if (LAN) log("--lan necesita Docker (https con la CA local); sigo solo en localhost");
  fs.mkdirSync(RUN, { recursive: true });
  const bg = (name, c, a, env = {}) => {
    const p = spawn(c, a, { cwd: ROOT, detached: true, stdio: "ignore", env: { ...process.env, ...env } });
    p.unref(); fs.writeFileSync(path.join(RUN, `${name}.pid`), String(p.pid));
  };
  bg("api", "apps/api/.venv/bin/uvicorn", ["asgi:app", "--app-dir", "apps/api", "--port", "8787"]);
  bg("web", "pnpm", ["--filter", "@signseal/web", "exec", "vite", "preview"]);
  if (!(await wait("http://localhost:4173/api/v1/health"))) { log("no arrancó: revisar puertos 4173/8787"); process.exit(1); }
  log("listo: http://localhost:4173 · pnpm stop para detener");
  open("http://localhost:4173");
}
