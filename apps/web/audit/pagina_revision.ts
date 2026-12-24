/**
 * Página local para la lista de revisión (P-22, D-I8-57): cada seña en movimiento, primero sin la palabra, el estado ni el video.
 *   node tools/audit/cargador.mjs pagina_revision.ts [parte] [de]    dibuja las palabras de docs/audit/revision_p22.json
 *   node tools/audit/cargador.mjs pagina_revision.ts pagina          arma tools/audit/out/revision/index.html
 * Todo queda en tools/audit/out (fuera de git): lleva fragmentos de videos con derechos reservados.
 */
import { execFile } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { ASL_MODELS } from "@/lib/playerPoses";
import { buscar, cargarCatalogo, palabra, QUIENES, reloj, WEB } from "./catalogo";
import { abrirEstudio } from "./laminas";

interface Fila { orden: number; grupo: string; glosa: string; estado: string; sha256: string; incumplia?: string }
const correr = promisify(execFile), FFMPEG = process.env.FFMPEG ?? "ffmpeg", R = path.resolve(WEB, "../.."), OUT = path.join(R, "tools/audit/out/revision"), CADA = 2, LADO = 300, X264 = ["-c:v", "libx264", "-preset", "veryfast", "-crf", "25", "-pix_fmt", "yuv420p", "-an", "-movflags", "+faststart"];
const lista = () => (JSON.parse(readFileSync(path.join(R, "docs/audit/revision_p22.json"), "utf8")) as { palabras: Fila[] }).palabras, nombre = (f: Fila) => `${f.sha256}`;

async function dibujar(parte: number, de: number) {
  const cat = await cargarCatalogo(), D = path.join(OUT, "senas"), filas = lista().filter((f, i) => i % de === parte && !(existsSync(path.join(D, `${nombre(f)}.mp4`)) && existsSync(path.join(D, `${nombre(f)}_v.mp4`)))); mkdirSync(D, { recursive: true }); if (!filas.length) return;
  const est = await abrirEstudio(1), pg = est.ps[0];
  try {
    for (const f of filas) {
      const a = await palabra(cat, buscar(cat, f.glosa)!), tmp = path.join(D, `tmp_${nombre(f)}`); if (a.sha256 !== f.sha256) throw new Error(`${f.glosa}: la lista es de otro clip`); mkdirSync(tmp, { recursive: true });
      for (const q of QUIENES) for (const [i, u] of (await pg.evaluate(([url, poses, c, L]) => window.estudio!.pelicula(url, poses, c, L, L), [ASL_MODELS[q], a.poses, CADA, LADO] as const)).entries()) writeFileSync(path.join(tmp, `${q}_${String(i).padStart(4, "0")}.jpg`), Buffer.from(u.slice(u.indexOf(",") + 1), "base64"));
      const ent = (q: string) => ["-framerate", String(30 / CADA), "-i", path.join(tmp, `${q}_%04d.jpg`)];
      await correr(FFMPEG, ["-v", "error", "-y", ...ent("woman"), ...ent("man"), "-filter_complex", "hstack", ...X264, path.join(D, `${nombre(f)}.mp4`)]);
      const v = a.ref?.video, r = a.ref && reloj(a, a.ref); if (v) await correr(FFMPEG, ["-v", "error", "-y", "-ss", v.t0.toFixed(3), "-t", (r!(a.poses.length - 1) / a.ref!.fps).toFixed(3), "-i", v.archivo, "-vf", `scale=-2:${LADO}`, ...X264, path.join(D, `${nombre(f)}_v.mp4`)]).catch(() => null);
      rmSync(tmp, { recursive: true, force: true });
    }
  } finally { await est.cerrar(); }
}
function pagina() {
  const F = lista().map((f) => ({ ...f, a: `senas/${nombre(f)}.mp4`, v: existsSync(path.join(OUT, "senas", `${nombre(f)}_v.mp4`)) ? `senas/${nombre(f)}_v.mp4` : null })), faltan = F.filter((f) => !existsSync(path.join(OUT, f.a)));
  if (faltan.length) throw new Error(`faltan ${faltan.length} señas por dibujar: ${faltan.slice(0, 5).map((f) => f.glosa).join(", ")}…`);
  writeFileSync(path.join(OUT, "index.html"), `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Revisión de señas</title>
<style>body{font:16px system-ui;max-width:720px;margin:24px auto;padding:0 16px;color:#1c2b2b;background:#f7f7f4}video{width:100%;border-radius:12px;background:#f1f1ee}button,input,select{font:inherit;padding:10px 14px;border-radius:10px;border:1px solid #9ab;background:#fff}button[aria-pressed=true]{background:#134e4a;color:#fff}.f{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}#n{width:100%;box-sizing:border-box}</style>
<h1>Revisión de señas</h1><p>Mira la seña antes de abrir la palabra. Izquierda: Woman; derecha: Man. Ninguna está validada. Solo para uso local.</p>
<p id="k"></p><video id="a" autoplay loop muted controls playsinline></video>
<div class="f"><input id="g" placeholder="¿Qué seña ves?" aria-label="¿Qué seña ves?"><button id="ver">Mostrar palabra y video</button></div>
<div id="r" hidden><h2 id="w"></h2><p id="e"></p><video id="v" loop muted controls playsinline></video>
<div class="f" id="j">${["Correcta", "Tiene un defecto", "Incorrecta", "No sé"].map((x) => `<button aria-pressed="false">${x}</button>`).join("")}</div><div class="f"><label for="z">¿En qué parte del cuerpo se hace la seña?</label><select id="z">${["", "Cara o cabeza", "Cuello", "Pecho", "Otra parte del cuerpo", "En el aire", "Cambia durante la seña", "No sé"].map((x) => `<option value="${x}">${x || "Elige la zona correcta"}</option>`).join("")}</select></div><input id="n" placeholder="Nota (opcional)" aria-label="Nota"></div>
<div class="f"><button id="ant">Anterior</button><button id="sig">Siguiente</button><button id="baj">Descargar mis respuestas</button></div>
<script>const F=${JSON.stringify(F).replaceAll("<", "\\u003c")},K="revision-p22",$=(x)=>document.getElementById(x);let M=JSON.parse(localStorage.getItem(K)||"{}"),i=Math.max(0,F.findIndex((f)=>!M[f.sha256]?.juicio));
const R=()=>(M[F[i].sha256]??={glosa:F[i].glosa}),G=()=>localStorage.setItem(K,JSON.stringify(M));
function P(){const f=F[i],r=M[f.sha256]||{};$("k").textContent="Seña "+(i+1)+" de "+F.length+" · respondidas: "+Object.values(M).filter((x)=>x.juicio).length;$("a").src=f.a;$("g").value=r.vi||"";$("r").hidden=!r.abierta;if(r.abierta)A()}
function A(){const f=F[i],r=R();r.abierta=true;G();$("r").hidden=false;$("w").textContent=f.glosa;$("e").textContent="En la app: "+(f.estado==="ROJA"?"Low accuracy (ROJA)":"Not reviewed yet (AMARILLA, sin revisar)")+" · "+f.grupo;$("v").hidden=!f.v;if(f.v){$("v").src=f.v;$("v").play()}$("n").value=r.nota||"";$("z").value=r.zona||"";for(const b of $("j").children)b.setAttribute("aria-pressed",String(b.textContent===r.juicio))}
$("ver").onclick=A;$("g").oninput=(e)=>{R().vi=e.target.value;G()};$("z").onchange=(e)=>{R().zona=e.target.value;G()};$("n").oninput=(e)=>{R().nota=e.target.value;G()};for(const b of $("j").children)b.onclick=()=>{R().juicio=b.textContent;G();A()};
$("sig").onclick=()=>{i=Math.min(F.length-1,i+1);P()};$("ant").onclick=()=>{i=Math.max(0,i-1);P()};
$("baj").onclick=()=>{const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify(M,null,1)],{type:"application/json"}));a.download="revision_respuestas.json";a.click()};P()</script></html>`);
  console.log(`${F.length} señas · ${path.relative(R, path.join(OUT, "index.html"))}`);
}
export default async function ([parte = "0", de = "1"]: string[]) { if (parte === "pagina") pagina(); else await dibujar(Number(parte), Number(de)); }
