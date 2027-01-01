import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { addAslLights, tuneAslLights } from "@/avatar/scene";
import { ASL_REALISM, ASL_PREVIOUS } from "./playerPoses";

const guardado = new Map<string, string>(), pestaña = { getItem: (k: string) => guardado.get(k) ?? null, setItem: (k: string, v: string) => void guardado.set(k, v), removeItem: (k: string) => void guardado.delete(k) };
/** módulo recién cargado: la comprobación de archivos se recuerda. `hay`: qué GLB responde el servidor */
async function con(url: string, hay: RegExp = /./) {
  vi.resetModules(); vi.stubGlobal("location", new URL(url, "http://localhost")); vi.stubGlobal("sessionStorage", pestaña);
  const pedidos: string[] = []; vi.stubGlobal("fetch", vi.fn((u: string) => { pedidos.push(u); return Promise.resolve(new Response("", { status: 200, headers: { "content-type": hay.test(u) ? "model/gltf-binary" : "text/html" } })); }));
  const m = await import("./aslModels"); return { ...m, pedidos };
}
beforeEach(() => guardado.clear());
afterEach(() => vi.unstubAllGlobals());

describe("qué avatares se cargan (D-I8-69 y D-I8-76)", () => {
  it("sin parámetro, los activos, y ni se pregunta por los anteriores", async () => {
    const { chooseModels, aslAvailable, pedidos } = await con("/look-up");
    expect(await aslAvailable()).toBe(true); expect(await chooseModels()).toEqual({ models: ASL_REALISM, preview: null });
    expect(pedidos.some((u) => !/_(i8|r2)\.glb/.test(u))).toBe(false);
  });
  it("?activos=antes enseña los anteriores y se recuerda en la pestaña; otro valor los quita", async () => {
    expect(await (await con("/look-up?activos=antes")).chooseModels()).toEqual({ models: ASL_PREVIOUS, preview: "shown" });
    expect((await (await con("/look-up?q=mother")).chooseModels()).preview).toBe("shown");
    expect((await (await con("/look-up?activos=no")).chooseModels()).models).toEqual(ASL_REALISM);
    expect((await (await con("/look-up")).chooseModels()).preview).toBeNull();
  });
  it("?activos=i8, el enlace de cuando eran candidatos, enseña los activos sin aviso", async () => {
    expect(await (await con("/look-up?activos=i8")).chooseModels()).toEqual({ models: ASL_REALISM, preview: null });
  });
  it("si falta uno de los anteriores, quedan los activos y se dice", async () => {
    expect(await (await con("/look-up?activos=antes", /mujer(_i8|_r2)?\.glb|hombre_(i8|r2)\.glb/)).chooseModels()).toEqual({ models: ASL_REALISM, preview: "missing" });
  });
  it("?avatar=legacy gana y olvida los anteriores", async () => {
    await (await con("/look-up?activos=antes")).chooseModels();
    const m = await con("/look-up?avatar=legacy&activos=antes"); expect(m.aslParam("avatar")).toBe("legacy"); expect(m.aslParam("activos")).toBeNull();
    expect((await con("/look-up?avatar=asl&activos=antes")).aslParam("activos")).toBe("antes");
  });
});

describe("luces según el avatar", () => {
  const luz = (extras: object) => { const g = addAslLights(new THREE.Scene()), root = new THREE.Group(); Object.assign(root.userData, extras); const antes = foto(g); tuneAslLights(g, root); return { antes, ahora: foto(g), g }; };
  const foto = (g: THREE.Group) => (g.children as THREE.Light[]).map((l) => [l.intensity, l.color.getHex()]);
  it("sin la marca del GLB no cambia nada, tampoco al volver de uno que la trae", () => {
    const { antes, ahora, g } = luz({}); expect(ahora).toEqual(antes);
    const root = new THREE.Group(); root.userData.signseal_luces = 1; tuneAslLights(g, root); expect(foto(g)).not.toEqual(antes);
    tuneAslLights(g, new THREE.Group()); expect(foto(g)).toEqual(antes);
  });
  it("con la marca hay luz por detrás, y ninguna proyecta sombra", () => {
    const { g } = luz({ signseal_luces: 1 }); const detras = (g.children as THREE.Light[]).filter((l) => l.position.z < 0 && l.intensity > 0);
    expect(detras.length).toBe(2); expect(g.children.every((l) => !l.castShadow)).toBe(true);
  });
});
