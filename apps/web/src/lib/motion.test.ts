import { expect, it } from "vitest";
import { toMs } from "./motion";

it("lee las duraciones como las escribe el CSS y como las deja el build", () => {
  expect([toMs("200ms"), toMs(".2s"), toMs("0.32s"), toMs("")]).toEqual([200, 200, 320, 0]);
});
