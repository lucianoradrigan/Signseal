// Topología de GLB: bordes abiertos, aristas no-manifold, winding inconsistente, triángulos degenerados y pesos que no suman 1.
// Uso, fuera del repo para no tocar el lockfile:
//   mkdir -p /tmp/glb-audit && cd /tmp/glb-audit && npm init -y && npm i @gltf-transform/core@4 @gltf-transform/extensions@4 meshoptimizer
//   cp <ruta>/glb_topology.mjs . && node glb_topology.mjs <a.glb> <b.glb> …
// Solo lee. Un borde abierto no siempre es un defecto (cuello bajo la ropa, pestañas, planos de pelo): hay que clasificarlo mirando.
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";

await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder });
for (const file of process.argv.slice(2)) {
  const rows = [];
  for (const node of (await io.read(file)).getRoot().listNodes()) {
    const mesh = node.getMesh(); if (!mesh) continue;
    let tris = 0, open = 0, nonManifold = 0, winding = 0, degenerate = 0, badWeights = 0;
    const weld = new Map(), edges = new Map(), prims = mesh.listPrimitives();
    const boxes = prims.map((p) => { const P = p.getAttribute("POSITION"); return [P.getMinNormalized([]), P.getMaxNormalized([])]; });
    const size = Math.max(...[0, 1, 2].map((k) => Math.max(...boxes.map((b) => b[1][k])) - Math.min(...boxes.map((b) => b[0][k]))));
    for (const p of prims) {
      const P = p.getAttribute("POSITION"), I = p.getIndices(), W = p.getAttribute("WEIGHTS_0");
      const id = (i) => { const k = P.getElement(i, []).map((x) => Math.round((x / size) * 2e5)).join(); if (!weld.has(k)) weld.set(k, weld.size); return weld.get(k); };
      if (W) for (let i = 0; i < W.getCount(); i++) if (Math.abs(W.getElement(i, []).reduce((a, b) => a + b, 0) - 1) > 0.02) badWeights++;
      const n = I ? I.getCount() : P.getCount();
      for (let t = 0; t < n; t += 3) {
        tris++;
        const v = [0, 1, 2].map((k) => id(I ? I.getScalar(t + k) : t + k));
        if (new Set(v).size < 3) { degenerate++; continue; }
        for (let e = 0; e < 3; e++) { const a = v[e], b = v[(e + 1) % 3], k = a < b ? `${a}_${b}` : `${b}_${a}`, o = edges.get(k) ?? [0, 0]; o[a < b ? 0 : 1]++; edges.set(k, o); }
      }
    }
    const parent = new Map(), find = (x) => { while (parent.get(x) !== x) x = parent.get(x); return x; };
    for (const [k, [f, r]] of edges) {
      if (f + r === 1) { open++; const ab = k.split("_"); for (const x of ab) if (!parent.has(x)) parent.set(x, x); parent.set(find(ab[0]), find(ab[1])); }
      else if (f + r > 2) nonManifold++; else if (f !== 1) winding++;
    }
    rows.push({ malla: node.getName() || mesh.getName(), tris, "bordes abiertos": open, contornos: new Set([...parent.keys()].map(find)).size, "no-manifold": nonManifold, "winding inconsistente": winding, degenerados: degenerate, "pesos≠1": badWeights });
  }
  console.log(`\n${file.split("/").pop()}`); console.table(rows);
}
