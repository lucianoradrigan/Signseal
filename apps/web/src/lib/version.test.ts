import { expect, it } from "vitest";
import { entryOf } from "./version";
it("lee el archivo principal; en desarrollo no hay", () => {
  expect(entryOf('<script type="module" crossorigin src="/assets/index-gxENGlnN.js"></script>')).toBe("/assets/index-gxENGlnN.js");
  expect(entryOf('<script type="module" src="/src/main.tsx"></script>')).toBeNull(); expect(entryOf("")).toBeNull();
});
