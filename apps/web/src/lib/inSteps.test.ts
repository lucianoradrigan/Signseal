import { describe, expect, it } from "vitest";
import { inSteps } from "./inSteps";

const busy = (ms: number) => { const end = performance.now() + ms; while (performance.now() < end); };
describe("una cuenta larga en trozos (D-I8-88)", () => {
  it("hace todos los pasos y deja pasar lo demás entre medio", async () => {
    let done = 0, others = 0; const t = setInterval(() => others++, 1);
    const ok = await inSteps((function* () { for (let i = 0; i < 40; i++) { busy(3); done++; yield; } })(), () => true, 6); clearInterval(t);
    expect(ok).toBe(true); expect(done).toBe(40); expect(others).toBeGreaterThan(3);
  });
  it("se detiene si ya no hace falta", async () => {
    let done = 0; const ok = await inSteps((function* () { for (let i = 0; i < 40; i++) { busy(3); done++; yield; } })(), () => done < 10, 6);
    expect(ok).toBe(false); expect(done).toBeLessThan(20);
  });
});
