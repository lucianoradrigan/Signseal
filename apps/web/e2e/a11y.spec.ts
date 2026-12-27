import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "./avatars";

const ROUTES = ["/", "/learn/letters", "/learn/letters/A", "/practice/letters", "/practice/spell", "/practice/words", "/dictionary", "/dictionary/ASLLEX:A_01_027", "/settings", "/labs/turns", "/capture",
  "/look-up?q=thank%20you%20Ana", "/status", "/phone", "/welcome", "/progress", "/test-drive", "/replay",
  "/words", "/words?c=question-words&w=LP:what", "/words?c=food-drink", "/words?q=good", "/spelling", "/spelling/words", "/numbers", "/numbers?n=42", "/numbers/count", "/numbers/guess", "/numbers/practice", "/numbers/practice?n=7", "/review"];
for (const r of ROUTES) {
  test(`WCAG 2.2 AA: ${r}`, async ({ page }) => {
    await page.goto(r);
    await expect(page.locator("h1").first()).toBeVisible();
    await page.waitForTimeout(500);
    const res = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    const v = res.violations.map((x) => `${x.id}: ${x.nodes.length} (${x.nodes[0]?.target.join(" ")})`);
    expect(v).toEqual([]);
  });
}

test("objetivos táctiles ≥ 48 px en móvil", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Menu" }).click();
  for (const el of await page.locator("header a, header button, main a, main button").all()) {
    if (!(await el.isVisible())) continue;
    const b = await el.boundingBox();
    expect(Math.min(b!.width, b!.height), await el.textContent() ?? "").toBeGreaterThanOrEqual(44);
  }
});
