import { expect, it } from "vitest";
import type { withLifeprint } from "./lifeprint";
import { finder, pilotIndex } from "./pilot";

const sena = (sign_id: string, glosa: string, variantes_de_glosa: string[] = []) => ({ sign_id, glosa, variantes_de_glosa });
const P = (all: ReturnType<typeof sena>[], spelled: string[] = []) => ({ all, byId: new Map(all.map((s) => [s.sign_id, {}])), spelled: new Set(spelled) }) as unknown as ReturnType<typeof withLifeprint>;

it("la seña con el nombre de la palabra va antes que otra que la tiene como variante", () => {
  const p = P([sena("1", "shop", ["shop2", "store"]), sena("2", "store")]);
  expect(pilotIndex(p).get("store")!.sign_id).toBe("2"); expect(pilotIndex(p).get("shop")!.sign_id).toBe("1"); expect(finder(p, [])("store")).toBe("store");
});
it("sin seña propia vale la variante, y lo que se deletrea sigue sin seña", () => {
  expect(pilotIndex(P([sena("1", "shop", ["store"])])).get("store")!.sign_id).toBe("1");
  expect(finder(P([sena("1", "shop", ["store"]), sena("2", "store")], ["2"]), [])("store")).toBeNull();
});
