/**
 * Qué avatares pide el visor ASL, según la URL. La URL manda y se recuerda en la pestaña: buscar otra palabra navega sin los parámetros.
 *   ?avatar=legacy   los de I3–I5, y olvida lo demás hasta que la URL diga otra cosa
 *   ?activos=antes   los activos hasta D-I8-69, si están los dos en esta máquina; con cualquier otro valor vuelven los activos
 *   ?realismo=0      los de T16, de antes de D-I8-76
 *   ?realismo=2      los `_r2`, activos entre D-I8-76 y D-I8-83
 *   ?realismo=4      los `_r4` (D-I8-86): codo y hombro de Woman, mangas que ceden. Sin activar: solo se ven así
 *   ?realismo=4b     los `_r4b` (D-I8-87): los `_r4` sin sus retrocesos. Tampoco activados
 * Con cualquier otro valor vuelven los activos: los `_r3` (brazos y cruces, D-I8-83); si no están en esta máquina, los `_r2`, y si tampoco, los de T16
 */
import { aslParam } from "./aslParam";
import { ASL_ARMS, ASL_MODELS, ASL_PREVIOUS, ASL_REALISM, ASL_SLEEVES, ASL_SLEEVES_B } from "./playerPoses";

export type AslModels = { readonly woman: string; readonly man: string };
export { aslParam } from "./aslParam";

const probes = new Map<string, Promise<boolean>>();
/** ¿están los dos archivos? El servidor de desarrollo responde con la página de inicio cuando falta uno */
function present(m: AslModels): Promise<boolean> {
  const id = `${m.woman} ${m.man}`;
  if (!probes.has(id)) probes.set(id, Promise.all([m.woman, m.man].map((u) => fetch(u, { method: "HEAD" }).then((r) => r.ok && !(r.headers.get("content-type") ?? "").includes("text/html")).catch(() => false))).then((a) => a.every(Boolean)));
  return probes.get(id)!;
}
/** I7: los avatares nuevos son los de siempre si sus GLB están en esta máquina; si no, los de I3–I5 */
export const aslAvailable = () => present(ASL_MODELS);
/** ¿tocan los de realismo, `_r2` o `_r3`? Son los activos desde D-I8-76, con su luz y su movimiento: los pide la marca que llevan dentro */
export const wantsRealism = () => aslParam("realismo") !== "0" && aslParam("activos") !== "antes" && aslParam("avatar") !== "legacy";
/** qué se pidió en lugar de los activos: unos anteriores, o unos que no están en esta máquina */
export type Preview = null | "shown" | "missing";
/** los GLB que tocan */
export async function chooseModels(): Promise<{ models: AslModels; preview: Preview }> {
  const before = aslParam("activos") === "antes", r = aslParam("realismo");
  const today = r === "0" ? ASL_MODELS : r !== "2" && (await present(ASL_ARMS)) ? ASL_ARMS : (await present(ASL_REALISM)) ? ASL_REALISM : ASL_MODELS;
  const next = r === "4" ? ASL_SLEEVES : r === "4b" ? ASL_SLEEVES_B : null;
  if (next && !before) return (await present(next)) ? { models: next, preview: "shown" } : { models: today, preview: "missing" };
  if (before) return (await present(ASL_PREVIOUS)) ? { models: ASL_PREVIOUS, preview: "shown" } : { models: today, preview: "missing" };
  return { models: today, preview: r === "0" ? "shown" : r === "2" ? (today === ASL_REALISM ? "shown" : "missing") : null };
}
