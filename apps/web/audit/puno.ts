/**
 * Puños (D-DIC-05). No activa nada.
 *   node tools/audit/cargador.mjs puno.ts angulos year,bathroom,…        ángulos de los dedos y del pulgar en tres instantes de la seña, junto a los de A y S
 *   node tools/audit/cargador.mjs puno.ts tramos <folds.json> <salida>   recorta cada cierre a los cuadros en que el dedo ya está a medio doblar: así no se cierra una mano que el video muestra abierta
 */
import { readFileSync, writeFileSync } from "node:fs";
import { extractHandshape } from "@signseal/asl-core";
import { buscar, cargarCatalogo, letra, palabra } from "./catalogo";
import { tramoDe } from "./medir";
type Pose = Parameters<typeof extractHandshape>[0]; type Lado = "left" | "right"; type Cierre = [Lado, string, number, number];
/** nudillo más articulación media, en grados: la mano abierta da menos de 45 y el puño de la A, 186 */
const MEDIO = 90, /** cuadros: un tramo más corto no se cierra; un hueco más corto se salta */ CORTO = 6, HUECO = 4;
const DEDO = { I: "Index", M: "Middle", R: "Ring", L: "Little" } as const;
/** tramos [desde, hasta] en que `v` se cumple */
export function tramos(v: boolean[]): [number, number][] {
  const T: [number, number][] = [];
  v.forEach((x, i) => { if (!x) return; const u = T.at(-1); if (u && i - u[1] <= HUECO + 1) u[1] = i; else T.push([i, i]); });
  return T.filter(([a, b]) => b - a + 1 >= CORTO);
}
export default async function ([orden, lista, salida]: string[]) {
  const cat = await cargarCatalogo();
  if (orden === "tramos") {
    const F = JSON.parse(readFileSync(lista, "utf8")) as Record<string, Cierre[]>, o: Record<string, Cierre[]> = {};
    for (const [g, C] of Object.entries(F)) {
      const a = await palabra(cat, buscar(cat, g)!), n = a.poses.length - 1; o[g] = [];
      for (const [l, dedos, d, h] of C) {
        const H = a.poses.map((p) => extractHandshape(p, l).fingers);
        for (const k of dedos as Iterable<keyof typeof DEDO>) for (const [x, y] of tramos(H.map((f, i) => i >= d * n && i <= h * n && f[DEDO[k]][0] + f[DEDO[k]][2] >= MEDIO))) o[g].push([l, k, x / n, y / n]);
      }
      console.log(g, o[g].map(([l, k, x, y]) => `${l[0]}${k} ${Math.round(x * n)}-${Math.round(y * n)}`).join("  "), `de ${n + 1}`);
    }
    writeFileSync(salida, JSON.stringify(o)); return;
  }
  if (orden !== "angulos") throw new Error("orden desconocida");
  const ver = (n: string, p: Pose, l: Lado) => { const h = extractHandshape(p, l), f = h.fingers; console.log(`${n.padEnd(18)} ${l[0]}  I ${f.Index.join(" ")} | M ${f.Middle.join(" ")} | R ${f.Ring.join(" ")} | L ${f.Little.join(" ")} | pulgar ${h.thumb.join(" ")}`); };
  for (const L of ["A", "S"]) { const a = letra(cat, L); ver(`letra ${L}`, a.poses[a.poses.length >> 1], "right"); }
  for (const g of lista.split(",")) {
    const a = await palabra(cat, buscar(cat, g)!), t = tramoDe(a);
    for (const u of [0.3, 0.5, 0.7]) for (const l of ["right", "left"] as const) ver(`${g} ${u}`, a.poses[Math.round(t.a + (t.b - 1 - t.a) * u)], l);
  }
}
