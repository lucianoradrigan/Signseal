# Reporte I3.1 para Claude: el avatar tiene que verse y signar; solo Woman y Man

Sesión: 2026-12-18, de 10:47 a 11:14 (reloj de la máquina). Va de `integracion-i3` a `integracion-i3.1`. Solo commits
locales; no se hizo push.

## 1. Lo que tiene que hacer la persona (al inicio)

1. **Abrir https://localhost/look-up.**
   - Si algo no va, ejecutar primero `pnpm smoke` (~5–20 s: dice OK o FAIL por avatar).
   - Recargar con **Ctrl+Shift+R**.
   - Confirmar que **Woman** hace la seña de ejemplo **hello** apenas abre la página, sin escribir nada, y que con el
     selector se cambia a **Man**.
2. **Subir el paquete a Claude:** `docs/paquete_para_claude_i3_1.zip`. Incluye el de I3, por si no se subió.
3. Opcional, para la Fase 4: mirar `capturas/f4_escala_mano_{woman,man}.png` y elegir el tamaño de mano: 1,0 (actual),
   1,1, 1,2 o 1,3. Se puede probar en vivo con `https://localhost/look-up?q=thank%20you&hand=1.2`.
4. Siguen pendientes desde I3:
   - recorrer el checklist visual (`docs/checklist_visual_i3.md`);
   - hacer el test drive y exportar el registro;
   - confirmar las licencias de los assets;
   - revocar el token de Kaggle;
   - decidir la copia de seguridad remota.

## 2. Qué fallaba (diagnóstico completo en `diagnostico_i3_1.md`)

**Causa:** el bucle de animación del reproductor moría en el primer fotograma.

1. El `now` de `requestAnimationFrame` puede ser anterior al `performance.now()` guardado al montar.
2. Con la reproducción automática, eso da `dt < 0`, luego `t = −0,03` y `poses[-1] === undefined`.
3. Sale `TypeError: Cannot read properties of undefined (reading 'face')` y no se programa el siguiente fotograma.
4. El lienzo queda en blanco.

Se reprodujo con Chromium y la GPU real (RTX 5060 Ti), tanto contra Docker (https://localhost) como contra vite dev.

**Por qué las 65 E2E de I3 pasaban:**

- todas usaban `reducedMotion: "reduce"`, así que el reproductor arrancaba en pausa;
- corrían con SwiftShader;
- ninguna miraba los píxeles.

**Descartado con evidencia:**

- un build viejo en Docker: el hash del bundle coincidía con el de I3;
- los GLB: 200, `model/gltf-binary`, tamaños correctos, CORP same-origin con COEP require-corp;
- meshopt: se cargaba;
- el service worker: solo toca `/artifacts?sha256`.

Sí había un riesgo de caché: `/`, `index.html` y `/avatars/*` se servían sin `Cache-Control`. Se corrigió.

## 3. Qué se cambió

| Cambio | Dónde | Decisión |
|---|---|---|
| Bucle robusto: `dt ≥ 0`, `t` acotado, rAF antes de dibujar y `try/catch` por fotograma | `SignPlayer.tsx` | D-I3.1-01 |
| Solo **Woman / Man** en el selector, con Woman por defecto y la elección recordada. Simple, Skeleton y Classic, solo con `?debug=1` (no se borró nada) | `SignPlayer.tsx` | D-I3.1-01 |
| Estado observable: `data-avatar` (`loading`, `ready`, `error`) y `data-playing` | `SignPlayer.tsx` | D-I3.1-02 |
| Si el GLB no carga: "The 3D signer couldn't load." con el motivo, **Retry**, enlace a /status y error en la consola. Ya no cambia de figura en silencio | `SignPlayer.tsx`, `lib/avatarStatus.ts` | D-I3.1-03 |
| /status muestra la tarjeta "3D signers": disponible por HEAD, tamaño, versión (SHA) y último error | `routes/Status.tsx` | D-I3.1-04 |
| Look up sin texto reproduce **hello**, que pasa la ida y vuelta | `routes/LookUp.tsx` | D-I3.1-05 |
| Caché: `no-cache` en la SPA y en `/avatars/*`; SW con `BUILD` = hash del build, que borra las cachés `signseal-app-*` viejas | `infra/Caddyfile`, `public/sw.js`, `infra/build-site.mjs` | D-I3.1-06 |
| **Fase 4:** tamaño de mano configurable (`RIG_CFG.handScale`, `?hand=k`). El valor por defecto sigue en 1,0 | `asl-core/rig`, `glbAvatar.ts` | D-I3.1-07 |

## 4. La prueba que habría atrapado el fallo

`apps/web/e2e/avatar_visible.spec.ts` corre **sin reduced motion** y con la GPU si la hay. Comprueba, para Woman y
para Man:

- que el GLB responde 200 y queda `data-avatar=ready`;
- que hay **píxeles del avatar en la zona central**: más del 5 % (resultado: 38 % Woman, 51 % Man);
- que el lienzo **cambia** en 0,5 s mientras reproduce (19–23 %) y **no cambia** en pausa (≤ 0,06 %);
- que no hay errores en la consola;
- y en un tercer test, que si el GLB da 404 aparece el mensaje, Retry funciona y no hay cambio de figura.

**Contra el build de I3 falla como debe:** 0 % de píxeles del avatar (modo `SIGNSEAL_E2E_LEGACY=1`, solo para el
diagnóstico). **Contra el build nuevo pasa** en dev y en producción (`SIGNSEAL_E2E_BASE=https://localhost`).

`pnpm smoke [url]` hace lo mismo en unos 5 s, sin guardar capturas. Por defecto apunta a https://localhost.

## 5. Fase 4: tamaño de la mano

| Factor | 1,0 | 1,1 | 1,2 | 1,3 |
|---|---|---|---|---|
| Palabras (M2), sobre 189 | 92 | 100 | 110 | 124 |
| Letras (M1), sobre 24 | 20 | 20 | 20 | 20 |

- Las letras no cambian porque M1 normaliza la mano.
- La referencia "mano a escala de plantilla" da 143.
- El valor por defecto **no** cambió: elige la persona (ver `ida_y_vuelta_escala_mano.md` y las capturas).

## 6. Pruebas (`pruebas_i3_1.md`)

| Comando | Resultado |
|---|---|
| `pnpm typecheck` | ✓ |
| `pnpm test` | ✓ (asl-core 113 + 1 omitido, vision 10, web 8, API 20, analyzer 5) |
| `pnpm build` | ✓ |
| `pnpm test:e2e` | ✓ **68/68**: las 65 de antes, dos adaptadas a Woman/Man y `?debug=1`, más las 3 nuevas |
| `avatar_visible` contra producción | ✓ 3/3 |
| `pnpm smoke` contra producción | ✓ (4,7 s) |

**Aviso del smoke contra https:** registra un WARN porque el Chromium de prueba no confía en la CA local al registrar
el service worker. En un navegador con la CA instalada no ocurre.

## 7. Estado de los servidores

- Queda **un solo servidor**: Docker/Caddy en https://localhost, con el build de este commit (SW `BUILD=BosVrJlq`).
  Se detiene con `pnpm stop`.
- Mi vite dev (5173) está detenido.
- No toqué FirmLab, el puerto 8000, llama, ollama, Codex ni `xodec/`.

## 8. Pendiente o ideas

- **Letras de puño (A, S, T, M, N):** siguen débiles (D-I3-11).
- **Tamaño de mano:** decidir el valor por defecto con las capturas. Al cambiarlo, regenerar la lista de avisos con
  `pnpm avatars:roundtrip`.
- **Cobertura de la prueba nueva:** solo cubre Look up. Se podría extender a Practice words y a Learn.
