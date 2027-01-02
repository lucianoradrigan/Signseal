import { describe, expect, it } from "vitest";
import { signerOf } from "./seen";

describe("qué avatar se ve en /review", () => {
  it.each([
    ["/models/avatar_asl_mujer_r4b.glb", "App"], ["/models/avatar_asl_hombre_r3.glb?v=1", "Previous"], ["/models/avatar_asl_mujer_r2.glb", "Older r2"],
    ["/models/avatar_asl_mujer_i8.glb", "Older i8"], ["/models/avatar_asl_mujer.glb", "Older"], ["/avatars/woman.glb", "Public"],
  ])("%s", (url, set) => { const x = signerOf(url); expect(x.set).toBe(set); expect(x.file).not.toMatch(/[/?]/); });
});
