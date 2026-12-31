/**
 * Qué avatares pide el visor ASL, según la URL. La URL manda y se recuerda en la pestaña: buscar otra palabra navega sin los parámetros.
 *   ?avatar=legacy   los de I3–I5, y olvida lo demás hasta que la URL diga otra cosa
 *   ?activos=antes   los activos hasta D-I8-69, si están los dos en esta máquina; con cualquier otro valor vuelven los activos
 *   ?realismo=1      los de realismo (D-I8-72), con su luz y su movimiento: los pide la marca que llevan dentro; con cualquier otro valor vuelven los activos
 */
import { ASL_MODELS, ASL_PREVIOUS, ASL_REALISM } from "./playerPoses";

export type AslModels = { readonly woman: string; readonly man: string };
const KEYS = ["avatar", "model", "manobase", "activos", "realismo"] as const, KEY = (k: string) => `signseal.asl.${k}`;

export function aslParam(k: (typeof KEYS)[number], search = location.search): string | null {
  const u = new URLSearchParams(search);
  try {
    const av = u.get("avatar"), keep = (key: string, v: string | null) => (v === null ? sessionStorage.removeItem(KEY(key)) : sessionStorage.setItem(KEY(key), v));
    if (av !== null) for (const key of KEYS) keep(key, key === "avatar" ? av : av === "asl" ? u.get(key) : null);
    else {
      if (u.has("activos")) keep("activos", u.get("activos") === "antes" ? "antes" : null);
      if (u.has("realismo")) keep("realismo", u.get("realismo") === "1" ? "1" : null);
    }
    return sessionStorage.getItem(KEY(k));
  } catch { return u.get(k); }
}

const probes = new Map<string, Promise<boolean>>();
/** ¿están los dos archivos? El servidor de desarrollo responde con la página de inicio cuando falta uno */
function present(m: AslModels): Promise<boolean> {
  const id = `${m.woman} ${m.man}`;
  if (!probes.has(id)) probes.set(id, Promise.all([m.woman, m.man].map((u) => fetch(u, { method: "HEAD" }).then((r) => r.ok && !(r.headers.get("content-type") ?? "").includes("text/html")).catch(() => false))).then((a) => a.every(Boolean)));
  return probes.get(id)!;
}
/** I7: los avatares nuevos son los de siempre si sus GLB están en esta máquina; si no, los de I3–I5 */
export const aslAvailable = () => present(ASL_MODELS);
/** qué se pidió en lugar de los activos: los anteriores, los de realismo, o unos que no están en esta máquina */
export type Preview = null | "shown" | "missing" | "realism";
/** los GLB que tocan */
export async function chooseModels(): Promise<{ models: AslModels; preview: Preview }> {
  if (aslParam("realismo") === "1" && aslParam("activos") !== "antes") return (await present(ASL_REALISM)) ? { models: ASL_REALISM, preview: "realism" } : { models: ASL_MODELS, preview: "missing" };
  if (aslParam("activos") !== "antes") return { models: ASL_MODELS, preview: null };
  return (await present(ASL_PREVIOUS)) ? { models: ASL_PREVIOUS, preview: "shown" } : { models: ASL_MODELS, preview: "missing" };
}
