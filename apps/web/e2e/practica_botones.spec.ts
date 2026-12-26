import { expect, test } from "./avatars";
import { abrirSenas } from "./cuerpo";
import { abrirConManos, sinAvatar } from "./manos";

/** "Start practice" empieza y "Resume" sigue después de una pausa, en las cuatro prácticas y en la prueba guiada (P-ML-07). */
for (const ruta of ["/practice/letters", "/practice/speed", "/practice/spell", "/practice/words"]) {
  test(`${ruta}: Start practice, y Resume después de una pausa`, async ({ page }) => {
    await sinAvatar(page); if (ruta.endsWith("words")) await abrirSenas(page); else await abrirConManos(page, ruta);
    const empezar = page.getByTestId("start"); await expect(empezar).toBeEnabled({ timeout: 90_000 }); await expect(empezar).toHaveText("Start practice");
    await empezar.click(); await page.getByTestId("pause").click(); await expect(empezar).toHaveText("Resume");
    await empezar.click(); await expect(page.getByTestId("pause")).toHaveText("Pause");
    await page.getByTestId("pause").click(); await page.getByTestId("end").click(); await expect(empezar).toHaveText("Start practice");       // sin nada hecho, vuelve al comienzo
  });
}
