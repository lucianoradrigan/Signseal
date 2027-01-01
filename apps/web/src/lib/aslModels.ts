/**
 * Qué avatares pide el visor ASL, según la URL. La URL manda y se recuerda en la pestaña: buscar otra palabra navega sin los parámetros.
 *   ?avatar=legacy   los de I3–I5, y olvida lo demás hasta que la URL diga otra cosa
 *   ?activos=antes   los activos hasta D-I8-69, si están los dos en esta máquina; con cualquier otro valor vuelven los activos
 *   ?realismo=0      los de T16, de antes de D-I8-76; con cualquier otro valor vuelven los activos, que son los de realismo si están en esta máquina
 *   ?realismo=3      los de la rutina R3 (brazos y cruces), sin activar; si faltan, los activos
 */
import { aslParam } from "./aslParam";
import { ASL_ARMS, ASL_MODELS, ASL_PREVIOUS, ASL_REALISM } from "./playerPoses";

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
/** ¿tocan los de realismo? Son los activos desde D-I8-76, con su luz y su movimiento: los pide la marca que llevan dentro */
export const wantsRealism = () => aslParam("realismo") !== "0" && aslParam("activos") !== "antes" && aslParam("avatar") !== "legacy";
/** qué se pidió en lugar de los activos: unos anteriores, o unos que no están en esta máquina */
export type Preview = null | "shown" | "missing" | "draft";
/** los GLB que tocan */
export async function chooseModels(): Promise<{ models: AslModels; preview: Preview }> {
  const before = aslParam("activos") === "antes", today = aslParam("realismo") !== "0" && (await present(ASL_REALISM)) ? ASL_REALISM : ASL_MODELS;
  if (!before && aslParam("realismo") === "3") return (await present(ASL_ARMS)) ? { models: ASL_ARMS, preview: "draft" } : { models: today, preview: "missing" };
  if (before) return (await present(ASL_PREVIOUS)) ? { models: ASL_PREVIOUS, preview: "shown" } : { models: today, preview: "missing" };
  return { models: today, preview: aslParam("realismo") === "0" ? "shown" : null };
}
