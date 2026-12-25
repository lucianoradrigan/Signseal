#!/usr/bin/env node
// ¿Sale algo privado por la red? (I8, T18; D-I8-62, punto 3).   node tools/audit/puertas.mjs   (~20 s; necesita Docker y la imagen de Caddy)
// Levanta, con nombres y puertos propios, Caddy con infra/Caddyfile y un sitio de mentira, y los servidores de Vite con los archivos de verdad. Pide lo privado
// desde esta máquina (debe llegar) y por una dirección que no es la local (no debe llegar), también con rutas disfrazadas. Usa la dirección de docker0:
// nada queda abierto a la red de verdad. No toca https://localhost.
// T19: tampoco la API del modo supervisión. Una API de mentira contesta la ruta que le llega, descodificada una vez, como la de verdad.
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
import https from "node:https";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { compose } from "../../infra/compose.mjs";

const RAIZ = path.resolve(import.meta.dirname, "../.."), WEB = path.join(RAIZ, "apps/web"), PRIV = path.join(WEB, "public/avatars/private"), NOMBRE = `signseal-puertas-${process.pid}`, tmp = mkdtempSync(path.join(os.tmpdir(), "signseal-puertas-"));
process.chdir(WEB); const V = await import(pathToFileURL(createRequire(path.join(WEB, "package.json")).resolve("vite")).href);
const IP = process.env.SIGNSEAL_PUERTAS_IP ?? Object.entries(os.networkInterfaces()).flatMap(([k, v]) => (/^(docker0$|br-)/.test(k) ? v.filter((a) => a.family === "IPv4").map((a) => a.address) : []))[0]; if (!IP) throw new Error("no hay ninguna red interna de Docker activa: define SIGNSEAL_PUERTAS_IP con una dirección de esta máquina que no sea 127.x");
const MARCA = "SOLO-LOCAL-T18", abiertos = [], espera = (ms) => new Promise((r) => setTimeout(r, ms)); let fallos = 0, vistos = 0;
const di = (ok, m) => { vistos++; if (!ok) { fallos++; console.log(`FALLA ${m}`); } };
/** la ruta va tal cual, sin que nadie la ordene antes */
const pedir = (url, ruta, host) => new Promise((ok, no) => { const u = new URL(url), s = u.protocol === "https:"; const r = (s ? https : http).request({ host: u.hostname, port: u.port, path: ruta, headers: { host: host ?? u.host }, ...(s ? { rejectUnauthorized: false, servername: host === "localhost" || u.hostname === "127.0.0.1" ? "localhost" : "" } : {}) }, (x) => { const b = []; x.on("data", (d) => b.push(d)); x.on("end", () => ok({ codigo: x.statusCode, tipo: x.headers["content-type"] ?? "", cuerpo: Buffer.concat(b) })); x.on("error", no); }); r.on("error", no); r.end(); });
const arriba = async (f) => { for (let i = 0; i < 100; i++) { try { return await f(); } catch { await espera(150); } } throw new Error("no arrancó"); };
const disfraces = (r) => { const q = r.slice("/avatars/private/".length); return [`//avatars//private//${q}`, `/avatars/./private/${q}`, `/avatars/x/../private/${q}`, `/avatars/%70rivate/${q}`, `/avatars/%2570rivate/${q}`, `/avatars%2Fprivate%2F${q}`, `/%61vatars/%2e/private/${q}`, `/avatars/%2e%2e/avatars/private/${q}`, `/avatars\\private\\${q}`, `/Avatars/PRIVATE/${q}`, `/avatars/private;x/../private/${q}`, `${r}?x=1`, `${r}#a`, `/avatars/private/../private/${q}`, `/artifacts/../avatars/private/${q}`, `/api/../avatars/private/${q}`]; };

const RUTA = "RUTA:", REVISION = /RUTA:\/api\/v1\/review(\/|$)/, revision = ["/api/v1/review", "/api/v1/review/items", "/api/v1/review/export", "/api/v1/%72eview/items", "/api/v1/%2572eview/items", "/api/v1/review%2Fitems", "/api%2Fv1%2Freview%2Fitems", "//api/v1/review/items", "/api//v1//review/items", "/api/v1/./review/items", "/api/v1/x/../review/items", "/api/v1/%2e/review/items", "/avatars/../api/v1/review/items", "/api/v1/review;x/items", "/api/v1/review/items?x=1", "/API/V1/REVIEW/items", "/api\\v1\\review\\items"];
/** por la red no llega a la API ninguna ruta del modo supervisión; las demás sí */
async function sinRevision(quien, RED, hosts) {
  for (const host of hosts) for (const d of revision) { const r = await pedir(RED, d, host); di(!REVISION.test(r.cuerpo) && (!/^\/api\/v1\/review(\/|$)/.test(d) || r.codigo === 404), `${quien}, por la red${host ? " con Host: localhost" : ""}: ${d} → ${r.codigo} ${r.cuerpo.toString().slice(0, 60)}`); }
  const s = await pedir(RED, "/api/v1/health"); di(s.codigo === 200 && s.cuerpo.includes(`${RUTA}/api/v1/health`), `${quien}, por la red, el resto de la API → ${s.codigo}`);
}

async function caddy() {
  const sitio = path.join(tmp, "sitio"), fuera = path.join(tmp, "videos"); for (const d of ["avatars/private/lhts", "avatars/private/video", "assets"]) mkdirSync(path.join(sitio, d), { recursive: true }); mkdirSync(fuera);
  writeFileSync(path.join(sitio, "index.html"), "<p>portada</p>"); writeFileSync(path.join(sitio, "avatars/clips.json"), "{}");
  for (const f of ["lhts/index.json", "lhts/index.json.br", "lhts/index.json.gz", "lhts/uno.f16", "video/index.json"]) writeFileSync(path.join(sitio, "avatars/private", f), MARCA); writeFileSync(path.join(fuera, "v.mp4"), MARCA);
  execFileSync("ln", ["-s", "/videos/v.mp4", path.join(sitio, "avatars/private/video/v.mp4")]);
  writeFileSync(path.join(tmp, "api.caddy"), `:8000 {\n\trespond "${RUTA}{http.request.uri.path}"\n}\n`);
  execFileSync("docker", ["run", "-d", "--rm", "--name", `${NOMBRE}-api`, "-v", `${path.join(tmp, "api.caddy")}:/etc/caddy/Caddyfile:ro`, "caddy:2.11.9"], { stdio: "ignore" });
  execFileSync("docker", ["run", "-d", "--rm", "--name", NOMBRE, "--link", `${NOMBRE}-api:api`, "-p", "127.0.0.1:0:443", "-p", `${IP}:0:8443`, "-e", `SIGNSEAL_LAN_HOST=${IP}`, "-e", `SIGNSEAL_SNI=${IP}`, "-v", `${path.join(RAIZ, "infra/Caddyfile")}:/etc/caddy/Caddyfile:ro`, "-v", `${sitio}:/srv:ro`, "-v", `${fuera}:/videos:ro`, "caddy:2.11.9"], { stdio: "ignore" });
  const puerto = (p) => execFileSync("docker", ["port", NOMBRE, p], { encoding: "utf8" }).trim().split(":").at(-1), LOCAL = `https://127.0.0.1:${puerto("443")}`, RED = `https://${IP}:${puerto("8443")}`;
  await arriba(() => pedir(LOCAL, "/", "localhost")); await arriba(() => pedir(RED, "/"));
  const rutas = ["/avatars/private/lhts/index.json", "/avatars/private/lhts/index.json.br", "/avatars/private/lhts/uno.f16", "/avatars/private/video/index.json", "/avatars/private/video/v.mp4"];
  for (const r of rutas) {
    const a = await pedir(LOCAL, r, "localhost"); di(a.codigo === 200 && a.cuerpo.includes(MARCA), `Caddy, desde esta máquina: ${r} → ${a.codigo}`); if (r.endsWith(".mp4")) di(/video/.test(a.tipo), `Caddy: ${r} llega como «${a.tipo}»`);
    for (const host of [undefined, "localhost"]) {
      const b = await pedir(RED, r, host); di(b.codigo === 404 && !b.cuerpo.includes(MARCA), `Caddy, por la red${host ? " con Host: localhost" : ""}: ${r} → ${b.codigo}`);
      for (const d of disfraces(r)) { const c = await pedir(RED, d, host); di(!c.cuerpo.includes(MARCA), `Caddy, por la red${host ? " con Host: localhost" : ""}: ${d} → ${c.codigo}`); }
    }
  }
  await arriba(async () => { if ((await pedir(LOCAL, "/api/v1/health", "localhost")).codigo !== 200) throw 0; });
  for (const d of ["/api/v1/review/items", "/api/v1/review", "/api/v1/%72eview/items"]) { const r = await pedir(LOCAL, d, "localhost"); di(r.codigo === 200 && REVISION.test(r.cuerpo), `Caddy, desde esta máquina: ${d} → ${r.codigo}`); }
  await sinRevision("Caddy", RED, [undefined, "localhost"]);
  for (const d of ["/avatars/private", "/avatars/private/", "/avatars/private/nada.json"]) di((await pedir(RED, d)).codigo === 404, `Caddy, por la red: ${d}`);
  for (const d of ["/", "/words", "/avatars/clips.json"]) { const a = await pedir(RED, d); di(a.codigo === 200, `Caddy, por la red, lo público: ${d} → ${a.codigo}`); }
}

async function vite(modo) {
  // con la API y no con la orden `vite`, que no deja abrir dos servidores de la web a la vez
  const port = modo === "preview" ? 5196 : 5197, o = { root: WEB, configFile: path.join(WEB, "vite.config.ts"), logLevel: "silent", cacheDir: path.join(tmp, `cache-${modo}`) };
  if (modo === "preview") abiertos.push(await V.preview({ ...o, build: { outDir: path.join(tmp, "dist") }, preview: { host: IP, port, strictPort: true } })); else { const s = await V.createServer({ ...o, server: { host: IP, port, strictPort: true, watch: null, hmr: false } }); await s.listen(); abiertos.push(s); }
  const RED = `http://${IP}:${port}`; await arriba(() => pedir(RED, "/"));
  const abs = (f) => `/@fs${path.join(PRIV, f)}`, clip = `lhts/${readdirSync(path.join(PRIV, "lhts")).find((f) => f.endsWith(".f16"))}`, out = path.join(RAIZ, "tools/audit/out"), lamina = existsSync(out) && readdirSync(out, { recursive: true, withFileTypes: true }).find((e) => e.isFile() && /\.(jpg|png|json)$/.test(e.name));
  for (const f of ["i8/activos.json", clip]) {
    const real = readFileSync(path.join(PRIV, f)), sale = (r) => r.cuerpo.equals(real) || (real.length > 64 && r.cuerpo.includes(real.subarray(0, 64)));
    for (const host of [undefined, `localhost:${new URL(RED).port}`]) for (const d of [`/avatars/private/${f}`, `/public/avatars/private/${f}`, abs(f), ...["?raw", "?url", "?import"].map((q) => abs(f) + q), ...disfraces(`/avatars/private/${f}`)]) { const r = await pedir(RED, d, host); di(!sale(r) && (d !== `/avatars/private/${f}` || r.codigo === 404), `Vite ${modo}, por la red${host ? " con Host: localhost" : ""}: ${d} → ${r.codigo}`); }
  }
  for (const d of ["/avatars/private/video/index.json", ...(lamina ? [`/@fs${path.join(lamina.parentPath, lamina.name)}`] : [])]) { const r = await pedir(RED, d); di(r.codigo === 404, `Vite ${modo}, por la red: ${d} → ${r.codigo}`); }
  await sinRevision(`Vite ${modo}`, RED, [undefined, `localhost:${new URL(RED).port}`]);
  di((await pedir(RED, "/avatars/clips.json")).codigo === 200, `Vite ${modo}, por la red, lo público`);
}

try {
  // el compose de --lan: la dirección de la red solo llega a la puerta sin lo privado, y sin --lan no hay ninguna
  const puertos = (lan) => { const { args, env } = compose(lan); return JSON.parse(execFileSync("docker", [...args, "config", "--format", "json"], { env, encoding: "utf8" })).services.caddy.ports.map((p) => `${p.host_ip}:${p.published}→${p.target}`).sort().join(" "); };
  const sin = puertos(null), con = puertos("192.0.2.7"); di(sin === "127.0.0.1:443→443 127.0.0.1:80→80", `compose sin --lan: ${sin}`); di(con === "127.0.0.1:443→443 127.0.0.1:80→80 192.0.2.7:443→8443 192.0.2.7:80→80", `compose con --lan: ${con}`);
  mkdirSync(path.join(tmp, "dist/avatars"), { recursive: true }); writeFileSync(path.join(tmp, "dist/index.html"), "<p>portada</p>"); writeFileSync(path.join(tmp, "dist/avatars/clips.json"), "{}");
  for (const f of ["i8/activos.json", "lhts"]) cpSync(path.join(PRIV, f), path.join(tmp, "dist/avatars/private", f), { recursive: true });
  const api = http.createServer((q, s) => { let p = q.url.split("?")[0]; try { p = decodeURIComponent(p); } catch { /* tal cual */ } s.end(RUTA + p); }); await new Promise((r) => api.listen(0, "127.0.0.1", r)); abiertos.push({ close: () => new Promise((r) => { api.close(r); api.closeAllConnections(); }) }); process.env.SIGNSEAL_API_URL = `http://127.0.0.1:${api.address().port}`;
  await Promise.all([caddy(), vite("dev"), vite("preview")]);
} finally {
  for (const s of abiertos) await s.close();
  for (const n of [NOMBRE, `${NOMBRE}-api`]) try { execFileSync("docker", ["stop", "-t", "1", n], { stdio: "ignore" }); } catch { /* no llegó a arrancar */ }
  rmSync(tmp, { recursive: true, force: true });
}
console.log(`${fallos ? "FALLA" : "CUMPLE"}: ${vistos - fallos} de ${vistos} peticiones responden como deben`); process.exit(fallos ? 1 : 0);
