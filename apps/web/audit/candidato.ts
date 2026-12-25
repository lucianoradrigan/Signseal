/**
 * T16 (D-I8-67): datos para construir los avatares candidatos y comparación con los activos. Solo lee los GLB; escribe en tools/audit/out/t16/ (fuera de git).
 *   node tools/audit/cargador.mjs candidato.ts munecas     giro de la mano respecto al antebrazo en las 200 palabras de T15, para diseñar la muñeca y el puño
 *   node tools/audit/cargador.mjs candidato.ts mirar salida.jpg "woman@i8 S en:rightHand:0.2:45:0:35" "man Y zoom:back" …
 *       una lámina con las tomas que se pidan: avatar (@i8, el candidato), letra, palabra@cuadro o pose extrema, cámara (`en:hueso:alto:giro:sube:altura`,
 *       `zoom:vista` o `cuerpo`), y si acaso `jaw=0.6`, `sin=body`, `reves`
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import * as THREE from "three";
import { ASL_CANDIDATES, ASL_MODELS } from "@/lib/playerPoses";
import { abrirMalla, extremas, poseLetra } from "./auditoria_malla";
import { cargarAvatar } from "./avatar";
import { cargarCatalogo, palabra, PUBLICO, WEB } from "./catalogo";
import type { Camara, TomaMalla } from "./estudio_malla";
import type { Lado } from "./geom";
import { tramoDe } from "./medir";

const OUT = path.join(WEB, "../../tools/audit/out/t16"), LADOS: Lado[] = ["left", "right"], h = (s: string) => createHash("sha256").update(`T15:${s}`).digest("hex");

async function munecas() {
  const cat = await cargarCatalogo(), S = [...cat.signs].sort((a, b) => (h(a.glosa) < h(b.glosa) ? -1 : 1)).slice(0, 200), filas: unknown[] = [];
  for (const q of ["mujer", "hombre"]) {
    const av = await cargarAvatar(path.join(PUBLICO, `models/avatar_asl_${q}.glb`)), B = (n: string) => av.model.bones.get(n)!;
    av.root.updateMatrixWorld(true); const W = (n: string) => B(n).getWorldQuaternion(new THREE.Quaternion());
    // giro de la mano respecto al antebrazo, en los ejes del mundo en reposo
    const R0 = Object.fromEntries(LADOS.map((l) => [l, { la: W(`${l}LowerArm`), hd: B(`${l}Hand`).quaternion.clone().invert() }]));
    for (const s of S) {
      const a = await palabra(cat, s), t = tramoDe(a); av.base(null); for (let i = 0; i < 6; i++) av.poner(a.poses[t.a]);
      for (let i = t.a; i < t.b; i++) {
        av.poner(a.poses[i]); if ((i - t.a) % 3) continue;
        for (const l of LADOS) { const r = R0[l].la.clone().multiply(B(`${l}Hand`).quaternion).multiply(R0[l].hd).multiply(R0[l].la.clone().invert()); filas.push([q, l, s.glosa, i, ...r.toArray().map((x) => Math.round(x * 1e5) / 1e5)]); }
      }
    }
  }
  mkdirSync(OUT, { recursive: true }); writeFileSync(path.join(OUT, "munecas.json"), JSON.stringify(filas)); console.log(`${S.length} palabras, ${filas.length} muestras`);
}

async function mirar(salida: string, pedidas: string[]) {
  const cat = await cargarCatalogo(), E = new Map(extremas(cat).map((e) => [e.id, e.poses])), PX = 420, dir = path.join(OUT, "mirar");
  const poses = async (p: string) => { if (/^[A-Z]$/.test(p)) return poseLetra(cat, p); if (E.has(p)) return E.get(p)!; const [g, i] = p.split("@"), s = cat.signs.find((x) => x.glosa === g.replaceAll("_", " ")); if (!s) throw new Error(`¿${p}?`); return (await palabra(cat, s)).poses.slice(Math.max(0, +i - 8), +i + 1); };
  const T = await Promise.all(pedidas.map(async (d, n) => {
    const [av, p, c, ...mas] = d.split(" "), [q, v] = av.split("@"), k = c.split(":"), x = Object.fromEntries(mas.map((m) => m.split("="))), num = (i: number) => +(k[i] ?? 0);
    const camara: Camara = k[0] === "zoom" ? { tipo: "zoom", vista: k[1] as never, lado: "right" } : k[0] === "cuerpo" ? { tipo: "libre", hueso: "chest", sube: 0.18, alto: 1.2, giro: num(1) } : { tipo: "libre", hueso: k[1], alto: num(2), giro: num(3), sube: num(4), altura: num(5) };
    const t: TomaMalla = { url: (v === "i8" ? ASL_CANDIDATES : ASL_MODELS)[q as "man"], poses: await poses(p), camara, W: PX, H: PX, ...(x.jaw ? { cara: { jawOpen: +x.jaw } } : {}), ...(x.sin ? { sin: x.sin as "body" } : {}), ...("reves" in x ? { reves: true } : {}) };
    return { f: path.join(dir, `${path.basename(salida, ".jpg")}_${n}.png`), t };
  }));
  const m = await abrirMalla(Math.min(4, T.length)); try { await m.fotos(T); } finally { await m.cerrar(); }
  const py = `import sys,json,math
from PIL import Image,ImageDraw
o,F,D=json.loads(sys.argv[1]);n=len(F);c=min(n,5);f=math.ceil(n/c);L=Image.new("RGB",(c*430,f*445),"white");d=ImageDraw.Draw(L)
for i,(a,t) in enumerate(zip(F,D)):
  x,y=i%c*430,i//c*445;L.paste(Image.open(a).convert("RGB"),(x,y));d.text((x+4,y+424),t,fill="black")
L.save(o,quality=88)`;
  execFileSync(process.env.ASL_PY ?? "/home/seven/asl/.venv/bin/python", ["-c", py, JSON.stringify([salida, T.map((x) => x.f), pedidas])]);
}

export default async function ([que, ...r]: string[]) {
  if (que === "munecas") await munecas();
  else if (que === "mirar") await mirar(path.resolve(WEB, "../..", r[0]), r.slice(1));
  else throw new Error("munecas | mirar");
}
