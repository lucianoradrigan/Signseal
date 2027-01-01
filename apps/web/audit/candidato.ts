/**
 * T16 (D-I8-67): datos para construir los avatares de T16 y comparación con los anteriores; los de T16 son los activos desde D-I8-69. Solo lee los GLB; escribe en tools/audit/out/t16/ (fuera de git).
 *   node tools/audit/cargador.mjs candidato.ts munecas     giro de la mano respecto al antebrazo en las 200 palabras de T15, para diseñar la muñeca y el puño
 *   node tools/audit/cargador.mjs candidato.ts comparar [cuántas | glosa,glosa]    avatar anterior contra activo con el mismo código: qué letras y palabras empiezan o dejan de fallar en el
 *       banco (S1 y S2). Todas en ~1 min con diez procesos; `cuántas`, una muestra fija; con glosas, solo esas
 *   node tools/audit/cargador.mjs candidato.ts manos pharmacist    las dos manos de una palabra, con todos los vértices (el banco toma uno de cada tres): distancia de piel a piel en cada contacto
 *       que el video permite, y cuánto se mete una en la otra en toda la seña. Con SIGNSEAL_ACTIVOS=<ruta>, otro manifiesto (~1 min)
 *   node tools/audit/cargador.mjs candidato.ts mirar salida.jpg "woman@antes S en:rightHand:0.2:45:0:35" "man Y zoom:back" …
 *       una lámina con las tomas que se pidan: avatar (@antes, el anterior a D-I8-69), letra, palabra@cuadro o pose extrema, cámara (`en:hueso:alto:giro:sube:altura`,
 *       `zoom:vista` o `cuerpo`), y si acaso `jaw=0.6`, `sin=body`, `reves`
 */
import { execFile, execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import * as THREE from "three";
import { ASL_MODELS, ASL_PREVIOUS } from "@/lib/playerPoses";
import { abrirMalla, extremas, poseLetra } from "./auditoria_malla";
import { cargarAvatar } from "./avatar";
import { buscar, cargarCatalogo, letra, palabra, PUBLICO, WEB } from "./catalogo";
import type { Camara, TomaMalla } from "./estudio_malla";
import type { Lado, Malla, P3 } from "./geom";
import { medirLetra, medirPalabra, recorrer, serieDe, tramoDe } from "./medir";
import { contactosPosibles } from "./proyeccion";
import { refLetras } from "./referencia";

const OUT = path.join(WEB, "../../tools/audit/out/t16"), LADOS: Lado[] = ["left", "right"], h = (s: string) => createHash("sha256").update(`T15:${s}`).digest("hex");

async function munecas() {
  const cat = await cargarCatalogo(), S = [...cat.signs].sort((a, b) => (h(a.glosa) < h(b.glosa) ? -1 : 1)).slice(0, 200), filas: unknown[] = [];
  for (const q of ["mujer", "hombre"]) {
    const av = await cargarAvatar(path.join(PUBLICO, `models/avatar_asl_${q}.glb`)), B = (n: string) => av.model.bones.get(n)!;
    av.root.updateMatrixWorld(true); const W = (n: string) => B(n).getWorldQuaternion(new THREE.Quaternion());
    // giro de la mano respecto al antebrazo, en los ejes del mundo en reposo
    const R0 = Object.fromEntries(LADOS.map((l) => [l, { la: W(`${l}LowerArm`), hd: B(`${l}Hand`).quaternion.clone().invert() }]));
    for (const s of S) {
      const a = await palabra(cat, s), t = tramoDe(a); av.ctl.fitTravel(a.poses = [...a.poses]); av.base(null); for (let i = 0; i < 6; i++) av.poner(a.poses[t.a]);
      for (let i = t.a; i < t.b; i++) {
        av.poner(a.poses[i]); if ((i - t.a) % 3) continue;
        for (const l of LADOS) { const r = R0[l].la.clone().multiply(B(`${l}Hand`).quaternion).multiply(R0[l].hd).multiply(R0[l].la.clone().invert()); filas.push([q, l, s.glosa, i, ...r.toArray().map((x) => Math.round(x * 1e5) / 1e5)]); }
      }
    }
  }
  mkdirSync(OUT, { recursive: true }); writeFileSync(path.join(OUT, "munecas.json"), JSON.stringify(filas)); console.log(`${S.length} palabras, ${filas.length} muestras`);
}

type Valores = Record<string, { v: number | null; ok: boolean | null }>;
type Fila = { tipo: string; glosa: string; id: string; q: string; antes: Valores; ahora: Valores };
async function parteComparar(parte: number, de: number, cuales: string, salida: string) {
  const lista = Number.isNaN(+cuales) ? new Set(cuales.replaceAll("_", " ").split(",")) : null, cuantas = lista ? 0 : +cuales;
  const cat = await cargarCatalogo(), refs = refLetras(), S = cat.signs.filter((s) => !lista || lista.has(s.glosa)).sort((a, b) => (h(a.glosa) < h(b.glosa) ? -1 : 1)).slice(0, cuantas || undefined).filter((_, i) => i % de === parte), F: Fila[] = [];
  const V = (m: { s1: { id: string; valor: number; ok: boolean | null }[]; s2: { id: string; valor: number; ok: boolean | null }[] }): Valores => Object.fromEntries([...m.s1, ...m.s2].map((r) => [r.id, { v: Number.isFinite(r.valor) ? r.valor : null, ok: r.ok }]));
  for (const q of ["woman", "man"] as const) {
    const [a, b] = await Promise.all([ASL_PREVIOUS[q], ASL_MODELS[q]].map((f) => cargarAvatar(path.join(PUBLICO, f))));
    if (parte === 0) for (const L of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") { const x = letra(cat, L), r = refs?.[L] ?? null; F.push({ tipo: "letra", glosa: L, id: L, q, antes: V(await medirLetra(a, x, L, r, null)), ahora: V(await medirLetra(b, x, L, r, null)) }); }
    for (const s of S) { const x = await palabra(cat, s); F.push({ tipo: "palabra", glosa: s.glosa, id: x.id, q, antes: V(await medirPalabra(a, x, null)), ahora: V(await medirPalabra(b, x, null)) }); }
  }
  writeFileSync(salida, JSON.stringify(F));
}
async function comparar(cuales = "0") {
  const N = 10, dir = path.join(OUT, "comparar"), t0 = Date.now(); mkdirSync(dir, { recursive: true });
  await Promise.all(Array.from({ length: N }, (_, i) => promisify(execFile)("node", [path.join(WEB, "../../tools/audit/cargador.mjs"), "candidato.ts", "parte", String(i), String(N), cuales, path.join(dir, `${i}.json`)], { maxBuffer: 1 << 26 })));
  const F = Array.from({ length: N }, (_, i) => JSON.parse(readFileSync(path.join(dir, `${i}.json`), "utf8")) as Fila[]).flat(), falla = (v: Valores) => Object.entries(v).filter(([, x]) => x.ok === false).map(([k]) => k), out: unknown[] = [];
  for (const q of ["woman", "man"]) for (const t of ["letra", "palabra"]) {
    const G = F.filter((f) => f.q === q && f.tipo === t), ids = [...new Set(G.flatMap((f) => Object.keys(f.antes)))], limpias = (k: "antes" | "ahora") => G.filter((f) => !falla(f[k]).length).length;
    const nuevas = G.filter((f) => !falla(f.antes).length && falla(f.ahora).length), medidas = Object.fromEntries(ids.map((id) => [id, [G.filter((f) => f.antes[id]?.ok === false).length, G.filter((f) => f.ahora[id]?.ok === false).length]]).filter(([, x]) => (x as number[])[0] || (x as number[])[1]));
    console.log(`${q} · ${G.length} ${t}s: sin fallas ${limpias("antes")} → ${limpias("ahora")}; empiezan a fallar ${nuevas.length}; por medida ${Object.entries(medidas).map(([k, x]) => `${k} ${(x as number[]).join("→")}`).join(", ")}`);
    for (const f of nuevas) for (const k of falla(f.ahora)) console.log(`   ${f.glosa}: ${k} ${f.antes[k]?.v} → ${f.ahora[k].v}`);
    out.push({ avatar: q, tipo: t, medidas: G.length, sin_fallas: [limpias("antes"), limpias("ahora")], por_medida: medidas, empiezan_a_fallar: nuevas.map((f) => ({ glosa: f.glosa, ...Object.fromEntries(falla(f.ahora).map((k) => [k, [f.antes[k]?.v, f.ahora[k].v]])) })) });
  }
  writeFileSync(path.join(OUT, "comparar.json"), JSON.stringify(out, null, 1)); console.log(`${Math.round((Date.now() - t0) / 1000)} s`);
}

/** número de vueltas de una malla alrededor de un punto: más de 0,5, el punto está dentro (la muñeca abierta apenas cuenta, lejos del contacto) */
function vueltas(p: P3, M: Malla): number {
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), o = new THREE.Vector3(...p), n = new THREE.Vector3(); let s = 0;
  for (const [i, j, k] of M.tris) { a.set(...M.pos[i]).sub(o); b.set(...M.pos[j]).sub(o); c.set(...M.pos[k]).sub(o); const x = a.length(), y = b.length(), z = c.length(); s += 2 * Math.atan2(a.dot(n.crossVectors(b, c)), x * y * z + a.dot(b) * z + b.dot(c) * x + c.dot(a) * y); }
  return s / (4 * Math.PI);
}
/** D-I8-68: ¿se tocan de verdad las dos manos, o se atraviesan? */
async function manos(glosa: string) {
  const cat = await cargarCatalogo(), s = buscar(cat, glosa); if (!s) throw new Error(`¿${glosa}?`);
  const a = await palabra(cat, s); if (!a.ref) throw new Error(`${glosa}: su video no está en esta máquina`);
  const { serie, cara } = serieDe(a, a.ref), T = contactosPosibles(serie, cara, a.ref.hombros, tramoDe(a)).manos, mm = (x: number) => (1000 * x).toFixed(1), v = new THREE.Vector3(), c = new THREE.Vector3(), t3 = new THREE.Triangle();
  console.log(`${a.glosa} · clip ${a.sha256} · ${a.poses.length} cuadros · contactos posibles: ${T.map((q) => `${q.a}–${q.b}`).join(", ") || "ninguno"}`);
  for (const [n, f] of (["woman", "man"] as const).flatMap((q) => [[q, ASL_MODELS[q]], [`${q}@antes`, ASL_PREVIOUS[q]]])) {
    const av = await cargarAvatar(path.join(PUBLICO, f)), D: number[] = []; let hondo = 0, cuando = -1, cuadros = 0;
    recorrer(av, a, (t) => {
      const H = av.cuadro().mano; if (Math.min(...H.left.flatMap((p) => H.right.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])))) > 0.09) { D[t] = Infinity; return; }   // ni los huesos están cerca
      const L = av.malla("left"), R = av.malla("right"), caja = (M: Malla) => new THREE.Box3().setFromPoints(M.pos.map((p) => new THREE.Vector3(...p))), bl = caja(L).expandByScalar(0.045), br = caja(R).expandByScalar(0.045); D[t] = Infinity; if (!bl.intersectsBox(br)) return;
      const zona = bl.intersect(br), cerca = (M: Malla) => M.pos.map((p) => zona.containsPoint(v.set(...p)));   // solo importa donde las dos se acercan
      let m = 0; for (const [A, B] of [[L, R], [R, L]] as const) {
        const ca = cerca(A), cb = cerca(B), P = A.pos.filter((_, i) => ca[i]), d = P.map(() => Infinity), G = B.tris.filter((x) => x.some((i) => cb[i])).map((x) => x.map((i) => new THREE.Vector3(...B.pos[i])));
        P.forEach((p, i) => { v.set(...p); for (const g of G) { const r = Math.min(d[i], 0.045) + 0.012; if (Math.abs(g[0].x - v.x) > r || Math.abs(g[0].y - v.y) > r || Math.abs(g[0].z - v.z) > r) continue; t3.set(g[0], g[1], g[2]); t3.closestPointToPoint(v, c); d[i] = Math.min(d[i], c.distanceTo(v)); } D[t] = Math.min(D[t], d[i]); });
        P.forEach((p, i) => { if (d[i] < 0.02 && d[i] > m && vueltas(p, B) > 0.5) m = d[i]; });
      }
      if (m > 0.0005) cuadros++; if (m > hondo) { hondo = m; cuando = t; }
    });
    console.log(`${n.padEnd(9)} ${T.map((q) => `${q.a}–${q.b}: a ${mm(Math.min(...D.slice(Math.max(0, q.a - 3), q.b + 3)))} mm`).join(", ")} · una se mete en la otra ${mm(hondo)} mm como mucho${cuando < 0 ? "" : ` (cuadro ${cuando}; ${cuadros} cuadros)`}`);
  }
}

async function mirar(salida: string, pedidas: string[]) {
  const cat = await cargarCatalogo(), E = new Map(extremas(cat).map((e) => [e.id, e.poses])), PX = 420, dir = path.join(OUT, "mirar");
  const poses = async (p: string) => { if (/^[A-Z]$/.test(p)) return poseLetra(cat, p); if (E.has(p)) return E.get(p)!; const [g, i] = p.split("@"), s = cat.signs.find((x) => x.glosa === g.replaceAll("_", " ")); if (!s) throw new Error(`¿${p}?`); return (await palabra(cat, s)).poses.slice(Math.max(0, +i - 8), +i + 1); };
  const T = await Promise.all(pedidas.map(async (d, n) => {
    const [av, p, c, ...mas] = d.split(" "), [q, v] = av.split("@"), k = c.split(":"), x = Object.fromEntries(mas.map((m) => m.split("="))), num = (i: number) => +(k[i] ?? 0);
    const camara: Camara = k[0] === "zoom" ? { tipo: "zoom", vista: k[1] as never, lado: "right" } : k[0] === "cuerpo" ? { tipo: "libre", hueso: "chest", sube: 0.18, alto: 1.2, giro: num(1) } : { tipo: "libre", hueso: k[1], alto: num(2), giro: num(3), sube: num(4), altura: num(5) };
    const t: TomaMalla = { url: (v === "antes" ? ASL_PREVIOUS : ASL_MODELS)[q as "man"], poses: await poses(p), camara, W: PX, H: PX, ...(x.jaw ? { cara: { jawOpen: +x.jaw } } : {}), ...(x.sin ? { sin: x.sin as "body" } : {}), ...("reves" in x ? { reves: true } : {}) };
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
  else if (que === "comparar") await comparar(r[0]);
  else if (que === "parte") await parteComparar(+r[0], +r[1], r[2], r[3]);
  else if (que === "manos") await manos(r.join(" "));
  else if (que === "mirar") await mirar(path.resolve(WEB, "../..", r[0]), r.slice(1));
  else throw new Error("munecas | comparar | manos | mirar");
}
