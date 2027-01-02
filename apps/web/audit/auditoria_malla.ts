/**
 * T15: auditoría de la malla de los avatares activos (criterios en D-I8-66). Solo lee los GLB. Láminas y datos en tools/audit/out/t15/ (fuera de git).
 *   node tools/audit/cargador.mjs auditoria_malla.ts matriz        26 letras × Woman y Man × 4 vistas del zoom, en color y buscando el revés
 *   node tools/audit/cargador.mjs auditoria_malla.ts extremas      poses extremas y expresiones, alrededor del cuerpo
 *   node tools/audit/cargador.mjs auditoria_malla.ts medidas       topología con el lugar de cada borde, articulaciones, piel, dedos, simetría y presupuesto
 *   node tools/audit/cargador.mjs auditoria_malla.ts palabras 0 4  parte 0 de 4 de las 200 palabras al azar
 *   node tools/audit/cargador.mjs auditoria_malla.ts cara          cuánto mueven la cara las señas
 *   node tools/audit/cargador.mjs auditoria_malla.ts giro          ensayo: repartir el giro de la muñeca con el antebrazo
 *   node tools/audit/cargador.mjs auditoria_malla.ts defectos [nº] una lámina por defecto de 05_AVATARES.md
 *   node tools/audit/cargador.mjs auditoria_malla.ts autoprueba    errores a propósito
 *   SIGNSEAL_AVATARES=antes delante de cualquiera: lo mismo con los avatares anteriores a D-I8-69, en tools/audit/out/t15/ (sin él, los activos, en t16/)
 *   node tools/audit/cargador.mjs auditoria_malla.ts resumen       al final: los números de todo lo anterior, a docs/audit/avatares_t15.json
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import * as THREE from "three";
import { applyHandshape, BONE_INDEX as BI, fk, type HandLib, letterPose, rigMath, type RigPose, solveArm, type V3 } from "@signseal/asl-core";
import type { HandViewName } from "@/lib/handView";
import { ASL_MODELS } from "@/lib/playerPoses";
import { articulaciones } from "./articulaciones";
import { type AvatarNode, cargarAvatar, leerGlb, sha256 } from "./avatar";
import { ANTERIORES, cargarCatalogo, CUALES, type Catalogo, glb, letra, palabra, QUIENES, WEB } from "./catalogo";
import type { Camara, FotoMalla, TomaMalla } from "./estudio_malla";
import { topologia } from "./geometria";
import { tramoDe } from "./medir";
import { ATRAVIESA, atraviesa, Mano, U1 } from "./rasgos";
import type { Lado } from "./geom";

const RAIZ = path.join(WEB, "../.."), OUT = path.join(RAIZ, "tools/audit/out", ANTERIORES ? "t15" : CUALES === "i8" ? "t16" : CUALES), PY = process.env.ASL_PY ?? "/home/seven/asl/.venv/bin/python";
const ABC = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"], VISTAS: HandViewName[] = ["front", "side", "palm", "back"], NOMBRE = { woman: "Woman", man: "Man" } as Record<string, string>;
const r3 = (x: number) => Math.round(x * 1000) / 1000;

/** J y Z, a la mitad del trazo; el resto, quietas */
export function poseLetra(cat: Catalogo, L: string): RigPose[] { const a = letra(cat, L), t = tramoDe(a), i = Math.floor((t.a + t.b - 1) / 2); return a.poses.slice(Math.max(0, i - 8), i + 1); }

const lib = () => JSON.parse(readFileSync(path.join(RAIZ, "tools/avatars/handshapes.json"), "utf8")) as HandLib;
/** poses de D-I8-66, punto 3, con la mano derecha. `cara`: expresiones ARKit */
export function extremas(cat: Catalogo): { id: string; dice: string; poses: RigPose[]; cara?: Record<string, number>; mira: string }[] {
  const H = lib(), { qaxis, qmul, DEG } = rigMath, abierta = letterPose(H, "B", "right"); applyHandshape(abierta, "right", H.shapes["5"].shape);
  const muñeca = (eje: V3, g: number): RigPose[] => { const p = { ...abierta, rot: [...abierta.rot] }; p.rot[BI.rightHand] = qaxis(eje, g * DEG); return [p]; };
  const brazo = (d: V3, codo: V3, base = abierta): RigPose[] => { const p = { ...base, rot: [...base.rot] }, S = fk(p).pos[BI.rightUpperArm]; solveArm(p, "right", [S[0] + d[0], S[1] + d[1], S[2] + d[2]], codo); p.rot[BI.rightHand] = [0, 0, 0, 1]; return [p]; };
  const D = letterPose(H, "D"); { const F = fk(D); D.rot[BI.rightHand] = qmul(rigMath.qinv(F.wq[BI.rightLowerArm]), qmul(qaxis([1, 0, 0], -45 * DEG), F.wq[BI.rightHand])); }
  const cara = (at: [number, number]): RigPose[] => [{ ...D, skin: { right: { tips: [8], at, w: 1 } } }], quieto = [abierta];
  // en reposo la mano derecha apunta a −X con la palma a −Y y el pulgar a +Z
  return [
    ...(["S", "F", "R"] as const).map((L, i) => ({ id: ["puño", "pinza", "cruzados"][i], dice: ["puño (S)", "pinza (F)", "dedos cruzados (R)"][i], poses: poseLetra(cat, L), mira: "rightMiddleProximal" })),
    { id: "abierta", dice: "mano abierta (5)", poses: quieto, mira: "rightMiddleProximal" },
    { id: "flexion80", dice: "muñeca doblada 80° hacia la palma", poses: muñeca([0, 0, 1], 80), mira: "rightHand" },
    { id: "extension70", dice: "muñeca doblada 70° hacia atrás", poses: muñeca([0, 0, 1], -70), mira: "rightHand" },
    { id: "radial35", dice: "muñeca 35° hacia el pulgar", poses: muñeca([0, 1, 0], 35), mira: "rightHand" },
    { id: "cubital20", dice: "muñeca 20° hacia el meñique", poses: muñeca([0, 1, 0], -20), mira: "rightHand" },
    { id: "giro80", dice: "antebrazo girado 80°", poses: muñeca([1, 0, 0], 80), mira: "rightHand" },
    { id: "giro-80", dice: "antebrazo girado −80°", poses: muñeca([1, 0, 0], -80), mira: "rightHand" },
    { id: "arriba", dice: "brazo levantado sobre la cabeza", poses: brazo([-0.06, 0.5, 0.08], [-1, 0, 0.2]), mira: "rightUpperArm" },
    { id: "codo", dice: "codo muy doblado", poses: brazo([-0.02, 0.05, 0.13], [-0.4, -1, 0]), mira: "rightLowerArm" },
    { id: "cruzado", dice: "brazo cruzado delante del pecho", poses: brazo([0.32, -0.08, 0.2], [-0.5, -0.8, 0.2]), mira: "rightUpperArm" },
    { id: "menton", dice: "yema en el mentón", poses: cara([0, -0.9]), mira: "head" }, { id: "mejilla", dice: "yema en la mejilla", poses: cara([-0.6, -0.4]), mira: "head" }, { id: "frente", dice: "yema en la frente", poses: cara([-0.3, 0.6]), mira: "head" },
    { id: "ojos", dice: "ojos cerrados", poses: quieto, cara: { eyeBlinkLeft: 1, eyeBlinkRight: 1 }, mira: "head" }, { id: "boca", dice: "boca abierta", poses: quieto, cara: { jawOpen: 1 }, mira: "head" },
  ];
}

export async function abrirMalla(paginas = 4) {
  const req = createRequire(path.join(WEB, "package.json")), { createServer } = req("vite") as typeof import("vite"), { chromium } = req("@playwright/test") as typeof import("@playwright/test");
  const srv = await createServer({ configFile: false, root: WEB, logLevel: "error", cacheDir: path.join(WEB, "node_modules/.vite-malla"), resolve: { alias: { "@": path.join(WEB, "src") } }, define: { __NC_DEFAULT__: "true", __APP_VERSION__: '"audit"' },
    optimizeDeps: { noDiscovery: true, include: ["three", ...["loaders/GLTFLoader", "loaders/DRACOLoader", "loaders/KTX2Loader", "libs/meshopt_decoder.module", "effects/OutlineEffect"].map((x) => `three/examples/jsm/${x}.js`)] }, server: { host: "127.0.0.1", port: 5193, strictPort: false, hmr: false, watch: null } });
  await srv.listen(); const br = await chromium.launch(), url = `${srv.resolvedUrls!.local[0]}audit/estudio_malla.html`;
  const abrir = async () => { const p = await br.newPage(); p.on("pageerror", (e) => console.error("malla:", e.message)); await p.goto(url); await p.waitForFunction(() => !!window.malla, null, { timeout: 120_000 }); await p.evaluate((u) => window.malla!.preparar(u), Object.values(ASL_MODELS) as string[]); return p; };
  const ps = [await abrir()]; ps.push(...(await Promise.all(Array.from({ length: paginas - 1 }, abrir))));
  const cerrar = async () => { await br.close(); await srv.close(); };
  /** dibuja y guarda; devuelve lo medido, en el orden pedido */
  const fotos = async (T: { f: string; t: TomaMalla }[]) => {
    const R: Omit<FotoMalla, "png">[] = Array(T.length); let n = 0;
    await Promise.all(ps.map(async (p) => { for (let i = n++; i < T.length; i = n++) { const { png, ...m } = await p.evaluate((t) => window.malla!.foto(t), T[i].t); mkdirSync(path.dirname(T[i].f), { recursive: true }); writeFileSync(T[i].f, Buffer.from(png.slice(png.indexOf(",") + 1), "base64")); R[i] = m; } }));
    return R;
  };
  return { fotos, cerrar };
}
/** una lámina: filas de imágenes con su rótulo (tools/audit/malla.py) */
export function lamina(salida: string, titulo: string, filas: { nombre: string; celdas: { f: string; dice: string; aviso?: string }[] }[], lado = 300) {
  const plan = path.join(OUT, `plan_${path.basename(salida, ".jpg")}.json`); writeFileSync(plan, JSON.stringify({ salida, titulo, filas, lado }));
  execFileSync(PY, [path.join(RAIZ, "tools/audit/malla.py"), plan], { stdio: "inherit" });
}

async function dibujarTodo(que: "matriz" | "extremas") {
  const cat = await cargarCatalogo(), est = await abrirMalla(), W = 640, H = 640, T: { f: string; t: TomaMalla; id: string; q: string; vista: string }[] = [], dir = path.join(OUT, que);
  const pide = (id: string, q: (typeof QUIENES)[number], vista: string, poses: RigPose[], camara: Camara, cara?: Record<string, number>) => { for (const reves of [false, true]) T.push({ f: path.join(dir, `${id}_${q}_${vista}${reves ? "_reves" : ""}.png`), id, q, vista, t: { url: ASL_MODELS[q], poses, camara, W, H, reves, cara } }); };
  try {
    if (que === "matriz") for (const L of ABC) for (const q of QUIENES) for (const v of VISTAS) pide(L, q, v, poseLetra(cat, L), { tipo: "zoom", vista: v, lado: "right" });
    else for (const e of extremas(cat)) for (const q of QUIENES) {
      const cabeza = e.mira === "head", mano = /Hand|Middle/.test(e.mira), alto = cabeza ? 0.42 : mano ? 0.3 : 0.75;
      // por detrás, la cámara de la mano quedaría dentro del cuerpo: se ve el cuerpo entero
      for (const g of cabeza ? [0, 45, -45, 90, 180] : [0, 45, -45, -90, 180]) pide(e.id, q, `g${g}`, e.poses, g === 180 && mano ? { tipo: "libre", hueso: "chest", alto: 1.1, giro: g } : { tipo: "libre", hueso: e.mira, sube: cabeza ? 0.05 : 0, alto, giro: g }, e.cara);
    }
    const R = await est.fotos(T), malas = T.map((x, i) => ({ id: x.id, q: x.q, vista: x.vista, f: x.f, silueta: R[i].silueta, manchas: R[i].manchas, reves: x.t.reves })).filter((x) => x.reves);
    writeFileSync(path.join(OUT, `reves_${que}.json`), JSON.stringify(malas.map(({ f, reves: _r, ...x }) => ({ ...x, f: path.basename(f) })), null, 1));
    const ids = [...new Set(T.map((x) => x.id))], por = que === "matriz" ? 7 : 6;
    for (const q of QUIENES) for (let k = 0; k < ids.length; k += por) lamina(path.join(OUT, `${que}_${q}_${k / por + 1}.jpg`), `${NOMBRE[q]}: ${que}`, ids.slice(k, k + por).map((id) => ({ nombre: id, celdas: T.map((x, i) => ({ x, i })).filter(({ x }) => x.id === id && x.q === q && !x.t.reves).map(({ x, i }) => ({ f: x.f, dice: x.vista, aviso: R[i + 1].manchas.length ? `revés: ${R[i + 1].manchas.reduce((s, m) => s + m.px, 0)} px` : undefined })) })), 330);
    for (const q of QUIENES) { const y = malas.filter((x) => x.q === q && x.manchas.length); console.log(`${NOMBRE[q]}: ${y.length} de ${malas.filter((x) => x.q === q).length} imágenes con revés a la vista`); for (const x of y) console.log(`  ${x.id} ${x.vista}: ${x.manchas.slice(0, 5).map((m) => `${m.px}px ${m.malla}/${m.hueso}${m.vuelta ? " (vuelta)" : ""}`).join(", ")}`); }
  } finally { await est.cerrar(); }
}

/** contornos abiertos con su lugar: malla, hueso que más pesa, centro en reposo y tamaño */
async function contornos(q: (typeof QUIENES)[number]) {
  const root = await leerGlb(glb(q)); root.updateMatrixWorld(true); const out: { malla: string; hueso: string; aristas: number; largo_mm: number; centro: number[] }[] = [];
  const nodos = new Map<string, THREE.SkinnedMesh[]>();
  root.traverse((o) => { const m = o as THREE.SkinnedMesh; if (m.isSkinnedMesh) { const n = /^(body|hand_|head)/.test(m.name) ? m.name.replace(/_\d+$/, "") : (m.parent?.name ?? m.name); nodos.set(n, [...(nodos.get(n) ?? []), m]); } });
  for (const [malla, ms] of nodos) {
    const id = new Map<string, number>(), P: THREE.Vector3[] = [], hueso: string[] = [], E = new Map<string, number>();
    for (const m of ms) {
      const p = m.geometry.getAttribute("position"), si = m.geometry.getAttribute("skinIndex"), sw = m.geometry.getAttribute("skinWeight"), I = m.geometry.getIndex()!, a: number[] = [];
      for (let v = 0; v < p.count; v++) { const x = new THREE.Vector3().fromBufferAttribute(p as THREE.BufferAttribute, v).applyMatrix4(m.bindMatrix), k = [x.x, x.y, x.z].map((c) => Math.round(c * 1e5)).join(); if (!id.has(k)) { id.set(k, P.length); P.push(x); const j = [0, 1, 2, 3].reduce((s, t) => (sw.getComponent(v, t) > sw.getComponent(v, s) ? t : s)); hueso.push(m.skeleton.bones[si.getComponent(v, j)].name); } a.push(id.get(k)!); }
      for (let t = 0; t < I.count; t += 3) { const v = [0, 1, 2].map((k) => a[I.getX(t + k)]); if (new Set(v).size < 3) continue; for (let e = 0; e < 3; e++) { const x = v[e], y = v[(e + 1) % 3], k = x < y ? `${x}_${y}` : `${y}_${x}`; E.set(k, (E.get(k) ?? 0) + 1); } }
    }
    const padre = new Map<number, number>(), raiz = (x: number): number => { while (padre.get(x) !== x) x = padre.get(x)!; return x; }, bordes = [...E].filter(([, n]) => n === 1).map(([k]) => k.split("_").map(Number));
    for (const [a, b] of bordes) { for (const x of [a, b]) if (!padre.has(x)) padre.set(x, x); padre.set(raiz(a), raiz(b)); }
    const g = new Map<number, number[][]>(); for (const b of bordes) { const r = raiz(b[0]); g.set(r, [...(g.get(r) ?? []), b]); }
    for (const B of g.values()) { const v = [...new Set(B.flat())], c = v.reduce((s, i) => s.add(P[i]), new THREE.Vector3()).multiplyScalar(1 / v.length), n = new Map<string, number>(); for (const i of v) n.set(hueso[i], (n.get(hueso[i]) ?? 0) + 1); out.push({ malla, hueso: [...n].sort((a, b) => b[1] - a[1])[0][0], aristas: B.length, largo_mm: Math.round(B.reduce((s, [a, b]) => s + P[a].distanceTo(P[b]), 0) * 1000), centro: c.toArray().map((x) => r3(x)) }); }
  }
  return out.sort((a, b) => b.largo_mm - a.largo_mm);
}

function mide(av: AvatarNode, art: ReturnType<typeof articulaciones>, s: Lado = "right") {
  const h = new Mano(av.cuadro().mano[s], s, av.malla(s)), a = atraviesa(h), j = art.medir(s);
  return { estirados: av.estirados(s), hundidas: Object.fromEntries(Object.entries(j).filter(([, x]) => x < 0.75)), peor: Math.min(...Object.values(j)), atraviesa: r3(a.valor), quien: a.valor > ATRAVIESA ? a.quien : undefined, h };
}
async function medidas() {
  const cat = await cargarCatalogo(), out: Record<string, unknown> = {};
  for (const q of QUIENES) {
    const f = glb(q), av = await cargarAvatar(f), art = articulaciones(av), mu = muñeca(av), P = (n: string) => av.model.bones.get(n)!.getWorldPosition(new THREE.Vector3());
    const huesos = [...av.model.bones].filter(([n, b]) => n.startsWith("left") && b.parent && /^left/.test(b.parent.name)).map(([n, b]) => { const l = P(n).distanceTo(P(b.parent!.name)), rn = n.replace("left", "right"), rp = b.parent!.name.replace("left", "right"), r = P(rn).distanceTo(P(rp)); return { hueso: `${b.parent!.name.slice(4)}→${n.slice(4)}`, izquierda_mm: r3(l * 1000), derecha_mm: r3(r * 1000), dif: r3(Math.abs(l - r) / Math.max(l, r)) }; }).filter((x) => x.dif > 0.02);
    const j = (() => { const b = readFileSync(f); return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString("utf8")) as { materials: unknown[]; images: { bufferView: number; name: string }[]; bufferViews: { byteLength: number }[]; meshes: { primitives: { indices: number; attributes: Record<string, number>; targets?: unknown[] }[] }[]; accessors: { count: number }[]; skins: { joints: number[] }[] }; })();
    const prims = j.meshes.flatMap((m) => m.primitives), tris = prims.reduce((s, p) => s + j.accessors[p.indices].count / 3, 0), bytes = readFileSync(f).length, img = j.images.map((i) => ({ nombre: i.name, kB: Math.round(j.bufferViews[i.bufferView].byteLength / 1000) }));
    const letras = Object.fromEntries(ABC.map((L) => { av.sostener(poseLetra(cat, L).at(-1)!); const { h, ...m } = mide(av, art); return [L, { ...m, ...("AS".includes(L) ? { cierre: Object.fromEntries(([2, 3, 4, 5] as const).map((d) => [d, r3(h.cierre(d))])) } : {}), ...("UB".includes(L) ? { ranura_base: Object.fromEntries((L === "U" ? [[2, 3]] : [[2, 3], [3, 4], [4, 5]]).map(([a, b]) => [`${a}${b}`, r3(h.ranura(a as 2, b as 3, h.m.n, 1))])) } : {}) }]; }));
    const ext = Object.fromEntries(extremas(cat).filter((e) => !e.cara).map((e) => { av.sostener(e.poses.at(-1)!); const { h: _h, ...m } = mide(av, art), a = P("rightLowerArm"), w = P("rightHand"), d = P("rightMiddleProximal"); return [e.id, { ...m, muñeca_grados: Math.round((w.clone().sub(a).angleTo(d.sub(w)) * 180) / Math.PI), ...mu("right") }]; }));
    out[q] = { archivo: path.basename(f), sha256: sha256(f), presupuesto: { MB: r3(bytes / 1e6), triangulos: tris, vertices: prims.reduce((s, p) => s + j.accessors[p.attributes.POSITION].count, 0), por_malla: Object.fromEntries(topologia(await leerGlb(f)).map((m) => [m.malla, m.tris])), materiales: j.materials.length, dibujos: prims.length, huesos: j.skins[0].joints.length, expresiones: Math.max(...prims.map((p) => p.targets?.length ?? 0)), texturas_kB: img, geometria_kB: Math.round((bytes - img.reduce((s, i) => s + i.kB * 1000, 0)) / 1000) },
      topologia: topologia(await leerGlb(f)), contornos: await contornos(q), asimetria: huesos, puntos_por_articulacion: art.puntos("right"), letras, extremas: ext };
  }
  writeFileSync(path.join(OUT, "medidas.json"), JSON.stringify(out, null, 1)); console.log("tools/audit/out/t15/medidas.json");
}

/** muñeca, en grados: `doblez` entre el antebrazo y la mano y `giro` alrededor de ella, desde la postura de reposo. Los pesos lineales aguantan mal el giro */
function muñeca(av: AvatarNode) {
  const de = (n: string) => av.model.bones.get(n)!, R = Object.fromEntries((["left", "right"] as Lado[]).map((s) => { const m = de(`${s}Hand`); return [s, { q: m.quaternion.clone().invert(), eje: m.worldToLocal(de(`${s}MiddleProximal`).getWorldPosition(new THREE.Vector3())).normalize() }]; }));
  return (s: Lado) => { const { q, eje } = R[s], d = q.clone().multiply(de(`${s}Hand`).quaternion); if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w); return { doblez: Math.round((eje.clone().applyQuaternion(d).angleTo(eje) * 180) / Math.PI), giro: Math.round((2 * Math.atan2(d.x * eje.x + d.y * eje.y + d.z * eje.z, d.w) * 180) / Math.PI) }; };
}

async function palabras(parte: number, de: number) {
  const cat = await cargarCatalogo(), h = (s: string) => createHash("sha256").update(`T15:${s}`).digest("hex"), S = [...cat.signs].sort((a, b) => (h(a.glosa) < h(b.glosa) ? -1 : 1)).slice(0, 200).filter((_, i) => i % de === parte), filas: unknown[] = [];
  const A = await Promise.all(QUIENES.map(async (q) => { const av = await cargarAvatar(glb(q)); return { q, av, art: articulaciones(av), mu: muñeca(av) }; }));
  for (const s of S) {
    const a = await palabra(cat, s), t = tramoDe(a), K = Array.from({ length: 6 }, (_, k) => Math.round(t.a + ((t.b - 1 - t.a) * k) / 5));
    for (const { q, av, art, mu } of A) { av.base(null); K.forEach((i, k) => { av.sostener(a.poses[i]); for (const l of ["left", "right"] as Lado[]) { const j = art.medir(l); filas.push({ glosa: s.glosa, q, k, i, lado: l, estirados: av.estirados(l), ...mu(l), j }); } }); }
  }
  writeFileSync(path.join(OUT, `palabras_${parte}.json`), JSON.stringify(filas)); console.log(`parte ${parte}: ${S.length} palabras`);
}

/** cuánto mueven la cara las señas (1 de cada 10): decide si un defecto de los párpados o de la boca se llega a ver */
async function cara() {
  const cat = await cargarCatalogo(), M: Record<string, number[]> = {}; let n = 0;
  for (const s of cat.signs.filter((_, i) => i % 10 === 0)) {
    const a = await palabra(cat, s), t = tramoDe(a), m: Record<string, number> = {}; n++;
    for (const p of a.poses.slice(t.a, t.b)) for (const [k, v] of Object.entries(p.face ?? {})) m[k] = Math.max(m[k] ?? 0, v as number);
    for (const [k, v] of Object.entries(m)) (M[k] ??= []).push(v);
  }
  const q = (v: number[], x: number) => r3([...v].sort((a, b) => a - b)[Math.floor(x * (v.length - 1))]), r = { palabras: n, expresiones: Object.fromEntries(Object.entries(M).map(([k, v]) => [k, { p50: q(v, 0.5), p90: q(v, 0.9), max: q(v, 1), sobre_03: v.filter((x) => x > 0.3).length }])) };
  writeFileSync(path.join(OUT, "cara.json"), JSON.stringify(r, null, 1)); console.log(n, "palabras"); for (const [k, v] of Object.entries(r.expresiones)) console.log(k, JSON.stringify(v));
}

/** una lámina por defecto de docs/audit/05_AVATARES.md: a tamaño normal, de cerca y, si ayuda, buscando el revés */
async function defectos(solo?: string) {
  type Q = (typeof QUIENES)[number]; type Celda = { q: Q; dice: string; poses: RigPose[]; camara: Camara; cara?: Record<string, number>; reves?: boolean; sin?: "body" | "head" };
  const cat = await cargarCatalogo(), E = Object.fromEntries(extremas(cat).map((e) => [e.id, e.poses])), L = (x: string) => poseLetra(cat, x), quieto = E.abierta, AMBOS: Q[] = ["woman", "man"];
  const seña = async (glosa: string, i: number) => { const x = cat.signs.find((y) => y.glosa === glosa); if (!x) throw new Error(glosa); const a = await palabra(cat, x); return a.poses.slice(Math.max(0, i - 8), i + 1); };
  const cuerpo = (giro = 0): Camara => ({ tipo: "libre", hueso: "chest", sube: 0.18, alto: 1.2, giro }), en = (hueso: string, alto: number, giro = 0, sube = 0, altura = 0): Camara => ({ tipo: "libre", hueso, alto, giro, sube, altura }), zoom = (vista: HandViewName): Camara => ({ tipo: "zoom", vista, lado: "right" });
  const smart = await seña("smart", 56), chicken = await seña("chicken", 23), mano = "rightHand";
  const D: [string, string, Celda[]][] = [
    ["01_aletas", "Aletas de piel entre los dedos", [...["V", "W", "F", "Y"].map((x) => ({ q: "woman" as Q, dice: `${x} front`, poses: L(x), camara: zoom("front") })), { q: "woman", dice: "V a tamaño normal", poses: L("V"), camara: cuerpo() }, ...["V", "W", "F", "Y"].map((x) => ({ q: "man" as Q, dice: `${x} front (sin defecto)`, poses: L(x), camara: zoom("front") }))]],
    ["02_dorso_pulgar", "Rajas en el dorso: base del pulgar y nudillo del meñique", [...["B", "K", "N", "A"].flatMap((x) => [{ q: "woman" as Q, dice: `${x} back`, poses: L(x), camara: zoom("back") }, { q: "woman" as Q, dice: `${x} back, revés`, poses: L(x), camara: zoom("back"), reves: true }]), { q: "man", dice: "B back (sin defecto)", poses: L("B"), camara: zoom("back") }]],
    ["03_puntas", "Puntas de los dedos con un escalón y uñas sueltas", AMBOS.flatMap((q) => [{ q, dice: "D palm", poses: L("D"), camara: zoom("palm") }, { q, dice: "D back", poses: L("D"), camara: zoom("back") }, { q, dice: "punta, palma", poses: L("D"), camara: en("rightIndexDistal", 0.07, 0, 0.01) }, { q, dice: "punta, de lado", poses: L("D"), camara: en("rightIndexDistal", 0.07, -90, 0.01) }, { q, dice: "E front", poses: L("E"), camara: zoom("front") }])],
    ["04_puno_manga", "Tapa del puño de la manga", AMBOS.flatMap((q) => [{ q, dice: "S a tamaño normal", poses: L("S"), camara: cuerpo() }, { q, dice: "de frente", poses: L("S"), camara: en(mano, 0.2) }, { q, dice: "a 45°", poses: L("S"), camara: en(mano, 0.2, 45) }, { q, dice: "desde arriba", poses: L("S"), camara: en(mano, 0.2, 0, 0, 35) }])],
    ["05_union_muneca", "Unión de la mano y la manga", AMBOS.flatMap((q) => [{ q, dice: "S desde su derecha", poses: L("S"), camara: en(mano, 0.22, -90) }, { q, dice: "S, revés", poses: L("S"), camara: en(mano, 0.22, -90), reves: true }, { q, dice: "80° hacia la palma", poses: E.flexion80, camara: en(mano, 0.22) }, { q, dice: "80°, revés", poses: E.flexion80, camara: en(mano, 0.22), reves: true }])],
    ["06_muneca_hundida", "Muñeca que se hunde al doblarla", AMBOS.flatMap((q) => [{ q, dice: "SMART a tamaño normal", poses: smart, camara: cuerpo() }, { q, dice: "SMART de cerca", poses: smart, camara: en(mano, 0.26) }, { q, dice: "CHICKEN a tamaño normal", poses: chicken, camara: cuerpo() }, { q, dice: "CHICKEN de cerca", poses: chicken, camara: en("leftHand", 0.26) }, { q, dice: "antebrazo girado 80°", poses: E.giro80, camara: en(mano, 0.26) }])],
    ["07_boca", "Boca abierta", AMBOS.flatMap((q): Celda[] => [...[0.3, 0.6, 1].map((v) => ({ q, dice: `jawOpen ${v}`, poses: quieto, camara: en("head", 0.2, 0, -0.01), cara: { jawOpen: v } })), { q, dice: "0.6, tamaño normal", poses: quieto, camara: cuerpo(), cara: { jawOpen: 0.6 } }, { q, dice: "0.6 sin el cuerpo", poses: quieto, camara: en("head", 0.2, 0, -0.01), cara: { jawOpen: 0.6 }, sin: "body" }])],
    ["08_parpados", "Párpados y cuencas", AMBOS.flatMap((q) => [{ q, dice: "abiertos", poses: quieto, camara: en("head", 0.18, 0, 0.1) }, { q, dice: "cerrados", poses: quieto, camara: en("head", 0.18, 0, 0.1), cara: { eyeBlinkLeft: 1, eyeBlinkRight: 1 } }, { q, dice: "abiertos a 45°", poses: quieto, camara: en("head", 0.18, 45, 0.1) }, { q, dice: "cerrados a 45°", poses: quieto, camara: en("head", 0.18, 45, 0.1), cara: { eyeBlinkLeft: 1, eyeBlinkRight: 1 } }])],
    ["09_cuello", "Cuello y escote", AMBOS.flatMap((q) => [0, 45, 90, 180].flatMap((g) => [{ q, dice: `${g}°`, poses: quieto, camara: en("neck", 0.36, g) }, ...(g === 0 || g === 180 ? [{ q, dice: `${g}°, revés`, poses: quieto, camara: en("neck", 0.36, g), reves: true }] : [])]))],
    ["10_hombro_axila", "Hombro y axila", AMBOS.flatMap((q) => [{ q, dice: "brazo arriba, tamaño normal", poses: E.arriba, camara: cuerpo() }, { q, dice: "brazo arriba", poses: E.arriba, camara: en("rightUpperArm", 0.45) }, { q, dice: "brazo arriba, revés", poses: E.arriba, camara: en("rightUpperArm", 0.45), reves: true }, { q, dice: "S, hombro", poses: L("S"), camara: en("rightUpperArm", 0.4) }, { q, dice: "S, hombro a −45°", poses: L("S"), camara: en("rightUpperArm", 0.4, -45) }])],
    ["11_pelo_espalda", "Restos de pelo en hombros y espalda; costuras del pelo", AMBOS.flatMap((q) => [{ q, dice: "por detrás", poses: quieto, camara: cuerpo(180) }, { q, dice: "hombros por detrás", poses: quieto, camara: en("upperChest", 0.5, 180, 0.05) }, { q, dice: "brazo arriba, por detrás", poses: E.arriba, camara: en("rightUpperArm", 0.5, 180) }, { q, dice: "cabeza por detrás", poses: quieto, camara: en("head", 0.4, 180, 0.05) }])],
    ["12_codo", "Codo muy doblado", AMBOS.flatMap((q) => [{ q, dice: "tamaño normal", poses: E.codo, camara: cuerpo() }, ...[0, -45, -90].map((g) => ({ q, dice: `codo a ${g}°`, poses: E.codo, camara: en("rightLowerArm", 0.32, g) }))])],
    ["14_tamano_manos", "Mano derecha e izquierda a la misma escala", AMBOS.flatMap((q) => (["right", "left"] as Lado[]).map((l) => ({ q, dice: `B, ${l === "right" ? "derecha" : "izquierda"}`, poses: [letterPose(lib(), "B", l)], camara: en(`${l}Hand`, 0.24, 0, 0.05) })))],
    ["15_nudillos", "Articulación media con el dedo cerrado", AMBOS.flatMap((q) => [{ q, dice: "S side", poses: L("S"), camara: zoom("side") }, { q, dice: "S back", poses: L("S"), camara: zoom("back") }, { q, dice: "E side", poses: L("E"), camara: zoom("side") }, { q, dice: "nudillos de cerca", poses: L("S"), camara: en("rightMiddleIntermediate", 0.12, 90) }])],
    ["16_ranura", "Ranura entre dedos juntos (P-12)", AMBOS.flatMap((q) => [{ q, dice: "U front", poses: L("U"), camara: zoom("front") }, { q, dice: "U back", poses: L("U"), camara: zoom("back") }, { q, dice: "B front", poses: L("B"), camara: zoom("front") }, { q, dice: "U a tamaño normal", poses: L("U"), camara: cuerpo() }])],
    ["13_cara_costado", "Cara a 45° y de perfil", AMBOS.flatMap((q) => [0, 45, -45, 90].map((g) => ({ q, dice: `${g}°`, poses: quieto, camara: en("head", 0.32, g, 0.06) })))],
  ];
  const est = await abrirMalla(), T: { f: string; t: TomaMalla }[] = [], F: { id: string; titulo: string; filas: { nombre: string; celdas: { f: string; dice: string }[] }[] }[] = [];
  for (const [id, titulo, cs] of D.filter(([id]) => !solo || id.startsWith(solo))) F.push({ id, titulo, filas: AMBOS.map((q) => ({ nombre: NOMBRE[q], celdas: cs.filter((c) => c.q === q).map((c, k) => { const f = path.join(OUT, "defectos", `${id}_${q}_${k + 1}.png`); T.push({ f, t: { url: ASL_MODELS[q], poses: c.poses, camara: c.camara, W: 480, H: 480, reves: c.reves, cara: c.cara, sin: c.sin } }); return { f, dice: c.dice }; }) })).filter((x) => x.celdas.length) });
  try { await est.fotos(T); } finally { await est.cerrar(); }
  for (const x of F) lamina(path.join(OUT, `defecto_${x.id}.jpg`), x.titulo, x.filas, 330);
}

/** ensayo para T16, sin tocar la app: ¿se hunde menos la muñeca si el antebrazo se lleva parte del giro de la mano? La mano queda en el mismo sitio y con la misma orientación */
async function giro() {
  const cat = await cargarCatalogo(), h = (s: string) => createHash("sha256").update(`T15:${s}`).digest("hex"), S = [...cat.signs].sort((a, b) => (h(a.glosa) < h(b.glosa) ? -1 : 1)).slice(0, 200), out: Record<string, unknown> = {};
  await Promise.all(QUIENES.map(async (q) => {
    const av = await cargarAvatar(glb(q)), art = articulaciones(av), mu = muñeca(av), filas: Record<string, { mano: number; codo: number; mueve: number }[]> = { "0": [], "0.5": [], "0.6": [] };
    for (const s of S) {
      const a = await palabra(cat, s), t = tramoDe(a), i = Math.round((t.a + t.b - 1) / 2); av.base(null); av.sostener(a.poses[i]);
      for (const l of ["left", "right"] as Lado[]) {
        const la = av.model.bones.get(`${l}LowerArm`)!, hd = av.model.bones.get(`${l}Hand`)!, qa = la.quaternion.clone(), qh = hd.quaternion.clone(), g = (mu(l).giro * Math.PI) / 180, W = hd.getWorldQuaternion(new THREE.Quaternion()), eje = hd.position.clone().normalize(), p0 = hd.getWorldPosition(new THREE.Vector3());
        for (const k of Object.keys(filas)) {
          la.quaternion.copy(qa).multiply(new THREE.Quaternion().setFromAxisAngle(eje, Number(k) * g)); la.updateMatrixWorld(true);
          hd.quaternion.copy(la.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(W)); hd.updateMatrixWorld(true);
          const j = art.medir(l); filas[k].push({ mano: j.Hand, codo: j.LowerArm, mueve: hd.getWorldPosition(new THREE.Vector3()).distanceTo(p0) + hd.getWorldQuaternion(new THREE.Quaternion()).angleTo(W) });
          la.quaternion.copy(qa); hd.quaternion.copy(qh); la.updateMatrixWorld(true);
        }
      }
    }
    const min = (v: number[]) => Math.min(...v), med = (v: number[]) => [...v].sort((a, b) => a - b)[v.length >> 1];
    out[q] = Object.fromEntries(Object.entries(filas).map(([k, v]) => [k, { mano_bajo_075: v.filter((x) => x.mano < 0.75).length, mano_bajo_060: v.filter((x) => x.mano < 0.6).length, mano_min: min(v.map((x) => x.mano)), codo_mediana: med(v.map((x) => x.codo)), codo_min: min(v.map((x) => x.codo)), mueve_max: Math.max(...v.map((x) => x.mueve)) }]));
  }));
  writeFileSync(path.join(OUT, "giro.json"), JSON.stringify(out, null, 1)); console.log(JSON.stringify(out, null, 1));
}

/** qué es cada borde abierto, por la malla y el lugar (mirado en las láminas) */
function claseBorde(ojos: number, c: { malla: string; hueso: string; centro: number[] }) {
  const [x, y, z] = c.centro;
  if (c.malla.startsWith("hand")) return "muñeca de la mano";
  if (!c.malla.startsWith("head")) return y > 1.3 ? "cuerpo: cuello, hombros y restos de pelo" : "cuerpo: huecos chicos bajo el pecho o la axila";
  if (Math.abs(y - ojos) < 0.03 && Math.abs(x) > 0.02 && z > 0.04) return "ojos: cuencas, párpados y globos";
  if (c.hueso !== "neck" && z > 0.08 && y < ojos - 0.05) return "boca";
  return "cabeza: borde bajo del cuello y puntas de pelo";
}
/** junta lo medido en docs/audit/avatares_t15.json, que sí va a git: números, sin imágenes. T16 compara contra él */
async function resumen() {
  type Fila = { glosa: string; q: string; estirados: number; giro: number; j: Record<string, number> }; type Reves = { q: string; id: string; vista: string; manchas: { px: number }[] };
  const lee = <T,>(f: string) => JSON.parse(readFileSync(path.join(OUT, f), "utf8")) as T, F = [0, 1, 2, 3].flatMap((k) => lee<Fila[]>(`palabras_${k}.json`)), R = lee<Reves[]>("reves_matriz.json"), M = lee<Record<string, { archivo: string; sha256: string; presupuesto: unknown; topologia: unknown; asimetria: { dif: number }[]; contornos: { malla: string; hueso: string; aristas: number; largo_mm: number; centro: number[] }[]; letras: Record<string, { estirados: number; atraviesa: number; hundidas: Record<string, number>; cierre?: unknown; ranura_base?: unknown }> }>>("medidas.json"), px = (x: Reves) => x.manchas.reduce((s, m) => s + m.px, 0);
  const uno = (q: (typeof QUIENES)[number]) => {
    const m = M[q], bordes: Record<string, { contornos: number; aristas: number; largo_mm: number }> = {}, P = new Map<string, Fila[]>(), r = R.filter((x) => x.q === q), L = Object.entries(m.letras);
    for (const c of m.contornos) { const b = (bordes[claseBorde(q === "woman" ? 1.571 : 1.52, c)] ??= { contornos: 0, aristas: 0, largo_mm: 0 }); b.contornos++; b.aristas += c.aristas; b.largo_mm += c.largo_mm; }
    for (const f of F) if (f.q === q) P.set(f.glosa, [...(P.get(f.glosa) ?? []), f]);
    const n = (si: (f: Fila) => boolean) => [...P.values()].filter((v) => v.some(si)).length;
    return {
      archivo: m.archivo, sha256: m.sha256, presupuesto: m.presupuesto, topologia: m.topologia, bordes_abiertos: bordes,
      letras: { imagenes: r.length, con_reves: r.filter((x) => px(x)).length, con_reves_500px: r.filter((x) => px(x) >= 500).length, peores_reves: r.map((x) => ({ letra: x.id, vista: x.vista, px: px(x) })).sort((a, b) => b.px - a.px).slice(0, 5), estirados: Object.fromEntries(L.map(([k, v]) => [k, v.estirados])), muñeca: Object.fromEntries(L.filter(([, v]) => v.hundidas.Hand).map(([k, v]) => [k, v.hundidas.Hand])), atraviesa_max: Math.max(...L.map(([, v]) => v.atraviesa)), cierre: Object.fromEntries(L.filter(([, v]) => v.cierre).map(([k, v]) => [k, v.cierre])), ranura_base: Object.fromEntries(L.filter(([, v]) => v.ranura_base).map(([k, v]) => [k, v.ranura_base])) },
      palabras: { medidas: P.size, estirados_10: n((f) => f.estirados >= 10), estirados_25: n((f) => f.estirados >= 25), muñeca_bajo_075: n((f) => f.j.Hand < 0.75), muñeca_bajo_060: n((f) => f.j.Hand < 0.6), giro_sobre_60: n((f) => Math.abs(f.giro) > 60), giro_sobre_90: n((f) => Math.abs(f.giro) > 90), ...(!ANTERIORES ? { articulaciones_bajo_060: Object.fromEntries(Object.keys(F[0].j).map((a) => [a, n((f) => (f.j[a] ?? 9) < 0.6)]).filter(([, x]) => x)) } : {}), hundida_min: Object.fromEntries(Object.keys(F[0].j).map((a) => [a, Math.min(...[...P.values()].flat().map((f) => f.j[a] ?? 9))])) },
      asimetria: { huesos_sobre_2pc: m.asimetria.length, mayor: Math.max(0, ...m.asimetria.map((x) => x.dif)) },
    };
  };
  const sale = `docs/audit/avatares_${ANTERIORES ? "t15" : CUALES === "i8" ? "t16" : CUALES}.json`; writeFileSync(path.join(RAIZ, sale), `${JSON.stringify({ que: ANTERIORES ? "T15, D-I8-66: los avatares anteriores a D-I8-69. Lo escribe `SIGNSEAL_AVATARES=antes node tools/audit/cargador.mjs auditoria_malla.ts resumen`" : `${CUALES === "i8" ? "T16, D-I8-67" : CUALES}. Lo escribe \`SIGNSEAL_AVATARES=${CUALES} node tools/audit/cargador.mjs auditoria_malla.ts resumen\``, woman: uno("woman"), man: uno("man"), ...(!ANTERIORES ? { contra_el_activo: lee("comparar.json") } : { reparto_del_giro: lee("giro.json") }), cara: lee("cara.json"), autoprueba: lee("autoprueba.json") }, null, 1)}\n`); console.log(sale);
}

async function autoprueba() {
  const cat = await cargarCatalogo(), est = await abrirMalla(1), P = poseLetra(cat, "A"), cam: Camara = { tipo: "libre", hueso: "chest", alto: 0.5, giro: 0 }, T = [undefined, "vuelta", "hueco"].map((romper) => ({ f: path.join(OUT, `autoprueba_${romper ?? "sana"}.png`), t: { url: ASL_MODELS.woman, poses: P, camara: cam, W: 640, H: 640, reves: true, romper } as TomaMalla }));
  // la misma foto antes y después de otra distinta: si el lienzo no se limpia, no salen iguales
  const mano = (L: string, k: string) => ({ f: path.join(OUT, `autoprueba_limpio_${k}.png`), t: { url: ASL_MODELS.woman, poses: poseLetra(cat, L), camara: { tipo: "zoom", vista: "front", lado: "right" }, W: 320, H: 320 } as TomaMalla }), M = [mano("A", "1"), mano("Y", "2"), mano("A", "3")];
  let R; try { await est.fotos(M); R = await est.fotos(T); } finally { await est.cerrar(); }
  const [m1, m2, m3] = M.map((x) => readFileSync(x.f)), limpio = m1.equals(m3) && !m1.equals(m2);
  const suma = R.map((x) => x.manchas.reduce((s, m) => s + m.px, 0)), dada = R.map((x) => x.manchas.filter((m) => m.vuelta).reduce((s, m) => s + m.px, 0));
  // pesos de un nudillo cambiados: la piel de la articulación media del índice sigue solo a la palma
  const mal = async (romper: boolean) => {
    const av = await cargarAvatar(glb("woman")), art = articulaciones(av);
    if (romper) av.root.traverse((o) => { const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh) return; const si = m.geometry.getAttribute("skinIndex"), B = m.skeleton.bones, a = B.findIndex((b) => b.name === "rightIndexIntermediate"), h = B.findIndex((b) => b.name === "rightHand"); for (let v = 0; v < si.count; v++) for (let k = 0; k < 4; k++) if (si.getComponent(v, k) === a) si.setComponent(v, k, h); });
    av.sostener(poseLetra(cat, "S").at(-1)!); return { j: art.medir("right").IndexIntermediate, e: av.estirados("right") };
  };
  const [bien, roto] = [await mal(false), await mal(true)], ok = [limpio, suma[1] > suma[0] + 200 && dada[1] > 200, suma[2] > suma[0] + 200, Math.abs(roto.j - bien.j) > 0.25 || roto.e > bien.e + 20];
  const r = { reves_px: { sana: suma[0], vuelta: suma[1], hueco: suma[2] }, dada_vuelta_px: dada, nudillo: { bien, roto }, lienzo_limpio: ok[0], detecta: { vuelta: ok[1], hueco: ok[2], pesos: ok[3] } };
  writeFileSync(path.join(OUT, "autoprueba.json"), JSON.stringify(r, null, 1)); console.log(JSON.stringify(r)); if (!ok.every(Boolean)) process.exitCode = 1;
}

export default async function ([que, ...r]: string[]) {
  mkdirSync(OUT, { recursive: true });
  if (que === "matriz" || que === "extremas") await dibujarTodo(que);
  else if (que === "medidas") await medidas();
  else if (que === "palabras") await palabras(Number(r[0]), Number(r[1]));
  else if (que === "cara") await cara();
  else if (que === "giro") await giro();
  else if (que === "resumen") await resumen();
  else if (que === "defectos") await defectos(r[0]);
  else if (que === "autoprueba") await autoprueba();
  else throw new Error("matriz | extremas | medidas | palabras <parte> <de> | cara | giro | defectos [nº] | autoprueba | resumen");
}
