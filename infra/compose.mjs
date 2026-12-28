// Con qué archivos se llama a docker compose (I8, T18). Lo usan tools/start.mjs y `pnpm run up` / `pnpm run down`: node infra/compose.mjs up -d --build
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { videoDirs } from "../apps/web/localReference.ts";

/** `lan`: IP de la red local, o null. Devuelve los argumentos y el entorno */
export function compose(lan = null, env = process.env) {
  const f = (n) => ["-f", path.join(import.meta.dirname, n)], v = videoDirs(env.ASL_DATA_ROOT), hay = (...k) => k.every((x) => fs.existsSync(v[x])), video = hay("lhts", "lifeprint", "alphabet"), nuevos = hay("numbers", "questions");
  return { args: ["compose", ...f("docker-compose.yml"), ...(video ? f("docker-compose.video.yml") : []), ...(nuevos ? f("docker-compose.video-nuevos.yml") : []), ...(lan ? f("docker-compose.lan.yml") : [])],
    env: { ...env, SIGNSEAL_LAN_ADDR: lan ?? "", SIGNSEAL_LAN_URL: lan ? `https://${lan}` : "", ...(video ? { SIGNSEAL_VIDEO_LHTS: v.lhts, SIGNSEAL_VIDEO_LIFEPRINT: v.lifeprint, SIGNSEAL_VIDEO_ALPHABET: v.alphabet } : {}), ...(nuevos ? { SIGNSEAL_VIDEO_NUMBERS: v.numbers, SIGNSEAL_VIDEO_QUESTIONS: v.questions } : {}) } };
}
if (process.argv[1] === import.meta.filename) { const { args, env } = compose(); execFileSync("docker", [...args, ...process.argv.slice(2)], { stdio: "inherit", env }); }
