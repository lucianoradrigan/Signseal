/**
 * Libera un avatar o un lienzo que ya no se muestra (I8, T18). three no suelta la memoria de la GPU por su cuenta, y las texturas de un GLB son
 * `ImageBitmap`, que esperan a que alguien las cierre. Medido al abrir señas seguidas en Words: quedaban hasta 10 lienzos 3D vivos hasta la
 * siguiente recogida de basura; con esto quedan los 2 que se ven.
 */
import type * as T from "three";

export function releaseModel(root: T.Object3D | null | undefined) {
  if (!root) return;
  const mats = new Set<T.Material>(), tex = new Set<T.Texture>();
  root.traverse((o) => {
    const m = o as T.SkinnedMesh; if (!m.isMesh) return;
    m.geometry.dispose(); m.skeleton?.dispose(); for (const x of [m.material].flat()) mats.add(x);
  });
  for (const m of mats) { for (const v of Object.values(m)) if ((v as T.Texture | null)?.isTexture) tex.add(v as T.Texture); m.dispose(); }
  for (const t of tex) { t.dispose(); const i = t.source?.data as { close?: () => void } | undefined; i?.close?.(); }
  root.removeFromParent();
}
/** el lienzo se da por perdido enseguida; si no, el navegador lo conserva hasta recoger basura y a los 16 empieza a romper los que se ven */
export function releaseRenderer(r: T.WebGLRenderer) { r.dispose(); r.forceContextLoss(); r.domElement.remove(); }
