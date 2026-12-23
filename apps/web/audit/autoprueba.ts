/**
 * ¿Se puede confiar en el banco? Introduce los cuatro errores conocidos de T05 en los avatares activos y comprueba que cada uno se
 * detecta con la medida que le corresponde. Criterios fijados antes de medir: D-I8-11.
 */
import { createHash } from "node:crypto";
import type { RigPose } from "@signseal/asl-core";
import type { AvatarNode } from "./avatar";
import { cargarAvatar } from "./avatar";
import { type Animacion, cargarCatalogo, type Catalogo, glb, letra, palabra, type Quien, QUIENES } from "./catalogo";
import { dedosCruzados, desfasar, landmarksEspejados, manoEspejada, pinzaAbierta } from "./errores";
import { type P3 } from "./geom";
import { medirLetra, medirPalabra, medirSerie, recorrer, serieDe, tramoDe } from "./medir";
import { compararLetra, serieAvatar } from "./proyeccion";
import type { Rasgo } from "./rasgos";
import { type RefLetra, refLetras } from "./referencia";

export interface Control { control: string; avatar: Quien; ok: boolean; detalle: string }
const dar = (rs: Rasgo[], id: string) => rs.find((r) => r.id === id)!;
const con = (a: Animacion, poses: RigPose[]): Animacion => ({ ...a, poses });
const pct = (k: number, n: number) => `${k} de ${n}`;

/** 12 palabras por canal, elegidas por el hash de la glosa: siempre las mismas y sin mirarlas */
export function muestra(cat: Catalogo, porCanal = 12) {
  const orden = (g: string) => createHash("sha256").update(`T05:${g}`).digest("hex");
  return (["lifeprint", "lhts"] as const).flatMap((f) => cat.signs.filter((s) => cat.byId.get(s.sign_id)?.fuente === f).sort((a, b) => (orden(a.glosa) < orden(b.glosa) ? -1 : 1)).slice(0, porCanal));
}

/** letras: el rasgo afectado pasa sin el error y falla con él */
export async function errorDeLetra(av: AvatarNode, a: Animacion, L: string, ref: RefLetra | null, error: (p: RigPose[]) => RigPose[], espera: string) {
  const antes = await medirLetra(av, a, L, ref, null), con1 = await medirLetra(av, con(a, error(a.poses)), L, ref, null);
  const x = dar(antes.s1, espera), y = dar(con1.s1, espera), nuevas = con1.s1.filter((r) => r.ok === false && dar(antes.s1, r.id)?.ok !== false).map((r) => r.id);
  return { ok: x.ok === true && y.ok === false, detalle: `${espera} ${x.valor} → ${y.valor} (${x.regla}); fallas nuevas: ${nuevas.join(", ") || "ninguna"}` };
}

export async function autoprueba(quienes: readonly Quien[] = QUIENES): Promise<Control[]> {
  const cat = await cargarCatalogo(), refs = refLetras(), out: Control[] = [], palabras = muestra(cat);
  for (const q of quienes) {
    const av = await cargarAvatar(glb(q)), pon = (control: string, r: { ok: boolean; detalle: string }) => out.push({ control, avatar: q, ...r });
    // 1. contra sí mismo: ninguna falla y error casi nulo
    let peor = 0; const malas: string[] = [];
    for (const L of "ABCDEFGHIKLMNOPQRSTUVWXY") {
      av.sostener(letra(cat, L).poses[30]);
      const H = av.cuadro().mano.right, pal = Math.hypot(...([0, 1, 2] as const).map((k) => H[9][k] - H[0][k]));
      const s2 = compararLetra({ t: 0, img: H.map((p: P3) => [p[0], p[1]]), mundo: H, palma: pal, trazo: null }, H);
      peor = Math.max(peor, dar(s2, "yemas_p90").valor); if (s2.some((r) => r.ok === false)) malas.push(L);
    }
    pon("letras contra sí mismas", { ok: !malas.length && peor < 0.01, detalle: `error p90 máximo ${peor} palmas; con fallas: ${malas.join(" ") || "ninguna"}` });

    // 2. errores en letras
    const B = letra(cat, "B"), F = letra(cat, "F");
    pon("B con dedos cruzados", await errorDeLetra(av, B, "B", refs?.B ?? null, (p) => dedosCruzados(p), "orden_23"));
    pon("F abierta", await errorDeLetra(av, F, "F", refs?.F ?? null, (p) => pinzaAbierta(p), "toca_12"));
    pon("B espejada", await errorDeLetra(av, B, "B", refs?.B ?? null, (p) => manoEspejada(p), "palma"));
    pon("F espejada", await errorDeLetra(av, F, "F", refs?.F ?? null, (p) => manoEspejada(p), "palma"));

    // 3. errores en palabras reales
    let propias = 0, peorP = 0, nD = 0, okD = 0, nE = 0, okE = 0; const cambios: number[] = [], noD: string[] = [], noE: string[] = [], noP: string[] = [];
    for (const s of palabras) {
      const a = await palabra(cat, s); if (!a.ref) continue;
      const tr = tramoDe(a), { cara } = serieDe(a, a.ref);
      const yo = medirSerie(av, a, tr, serieAvatar(recorrer(av, a)), cara, a.ref.hombros), rs = [...yo.s1, ...yo.s2].filter((r) => !r.id.startsWith("contacto"));
      propias++; peorP = Math.max(peorP, dar(rs, "yemas_p90").valor || 0); if (rs.some((r) => r.ok === false)) noP.push(s.glosa);
      const antes = await medirPalabra(av, a, null), tarde = await medirPalabra(av, { ...a, poses: desfasar(a.poses, 5) }, null);
      const d0 = dar(antes.s2, "desfase").valor, d1 = dar(tarde.s2, "desfase").valor;
      if (Number.isFinite(d0)) { nD++; cambios.push(d1 - d0); if (Math.abs(d1 - d0 - 5) <= 1) okD++; else noD.push(`${s.glosa} (${d0} → ${d1})`); }
      const esp = await medirPalabra(av, await palabra(cat, s, landmarksEspejados), null), p0 = dar(antes.s1, "palma"), p1 = dar(esp.s1, "palma");
      if (p0.ok) { nE++; if (p1.ok === false) okE++; else noE.push(`${s.glosa} (${p0.valor} → ${p1.valor})`); }
    }
    pon("palabras contra sí mismas", { ok: propias > 0 && !noP.length && peorP < 0.01, detalle: `${propias} palabras; error p90 máximo ${peorP} palmas; con fallas: ${noP.join(", ") || "ninguna"}` });
    pon("desfase de 5 cuadros", { ok: nD >= 12 && okD / nD >= 0.9, detalle: `cambia 5 ± 1 en ${pct(okD, nD)} medibles (${palabras.length - nD} no medibles); no: ${noD.join(", ") || "ninguna"}` });
    pon("mano espejada en palabras", { ok: nE >= 12 && okE / nE >= 0.9, detalle: `palma falla en ${pct(okE, nE)} que antes pasaban; no: ${noE.join(", ") || "ninguna"}` });
  }
  return out;
}
export default async function () { for (const c of await autoprueba()) console.log(`${c.ok ? "✓" : "✗"} ${c.avatar} · ${c.control}: ${c.detalle}`); }
