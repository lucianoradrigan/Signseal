# Decisiones D-I3.1 (extracto de docs/decisiones.md)

## I3.1 — El avatar tiene que verse y signar (2026-12-18)

### D-I3.1-01 — Bucle del reproductor robusto y solo Woman/Man en la interfaz (2026-12-18 10:55)
**Causa del fallo:** el primer `now` de rAF puede ser anterior al `performance.now()` guardado. Eso daba un `dt`
negativo, luego `poses[-1]`, una excepción y un bucle muerto, así que el lienzo quedaba en blanco
(`docs/diagnostico_i3_1.md`).

**Corrección:**

- `dt ≥ 0` y `t` acotado a [0, T−1];
- el rAF se programa antes de dibujar;
- cada fotograma va en `try/catch`, que registra una sola vez.

**Interfaz:** el selector muestra solo **Woman** (por defecto) y **Man**, y la elección se recuerda.

**Nada borrado (§0.1):** Simple, Skeleton y Classic siguen en el código y se ven solo con `?debug=1`. Si había una
vista de depuración guardada, fuera de `?debug=1` se muestra Woman. El aviso de seña marcada ya no remite a la vista
Skeleton.

### D-I3.1-02 — Estado observable del reproductor (2026-12-18 10:55)
`data-avatar` = `none | loading | ready | error` y `data-playing` = `0 | 1` en `[data-testid=sign-player]`. Las
pruebas y `pnpm smoke` esperan `ready`. No se expone ningún objeto global.

### D-I3.1-03 — Fallo de carga visible, sin cambio silencioso de figura (2026-12-18 10:55)
Si el GLB no carga, aparece "The 3D signer couldn't load." con el motivo, un botón **Retry** y un enlace a /status.
El error se registra en la consola y en `localStorage` (`signseal.avatarError`), y la vista sigue en Woman o Man.
Solo con `?debug=1` se dibuja Simple detrás del mensaje. Si `index.json` falla, la lista vacía no queda en memoria:
Retry vuelve a pedirla.

### D-I3.1-04 — /status muestra los avatares (2026-12-18 10:55)
Una tarjeta "3D signers" muestra, por avatar:

- si está listado en `index.json`;
- si el servidor lo entrega (HEAD, con el tamaño comparado con el índice);
- el tamaño en MB y la versión (8 primeros caracteres del SHA-256);
- el último error de carga en este dispositivo.

"Descargado" equivale a lo que entrega el servidor: el GLB va por la caché HTTP (no-cache con ETag), no por la caché
de artefactos.

### D-I3.1-05 — Look up sin texto muestra "hello" (2026-12-18 10:55)
Sin texto, Look up reproduce "hello" (ASLLEX:D_02_055) con el aviso "Example: the 3D signer showing hello…". La seña
pasa la ida y vuelta en las dos variantes (rango 1) y no está marcada. La URL no cambia y el registro del test drive
no la cuenta (`onShown` solo con texto real).

### D-I3.1-06 — Caché: no-cache para la SPA y los avatares; SW versionado por build (2026-12-18 10:55)
**Problema:** Caddy servía `/`, `index.html` y `/avatars/*` **sin `Cache-Control`**, así que el navegador podía
reutilizarlos por heurística.

**Cambios:**

- Ahora van con `no-cache` (revalidación por ETag). `/assets/*` sigue `immutable`, porque lleva hash.
- `sw.js` lleva `BUILD` = hash del bundle principal, reescrito por `infra/build-site.mjs`. Cada build instala un SW
  nuevo, que borra las cachés `signseal-app-*` de builds anteriores.

**Desviación consciente:** la caché `signseal-artifacts-v1` **no** se renombra por build. Está direccionada por
SHA-256 (`?sha256=…`), así que no puede servir contenido viejo, y vaciarla en cada build obligaría a volver a
descargar los modelos (unos 20 MB). La página comparte ese nombre (`packages/vision`).

### D-I3.1-07 — Tamaño de mano configurable; el valor por defecto sigue en 1,0 (2026-12-18 11:15)
`RIG_CFG.handScale` (en `packages/asl-core/src/rig/skeleton.ts`) escala dedos y palma en la FK. En los GLB escala los
huesos `leftHand` y `rightHand`. En el reproductor se prueba con `?hand=k` (0,8–1,5), y en la ida y vuelta con
`SIGNSEAL_RT_HANDSCALE=k`.

| Factor | 1,0 | 1,1 | 1,2 | 1,3 |
|---|---|---|---|---|
| Palabras (sobre 189) | 92 | 100 | 110 | 124 |

Las letras quedan en 20/24 con cualquier factor (`docs/ida_y_vuelta_escala_mano.md`). Lo que pidió la persona es que
el valor por defecto no cambie: elige ella mirando las capturas `f4_escala_mano_*.png`. Para fijarlo basta con cambiar
el valor inicial de `RIG_CFG.handScale` y regenerar la lista de avisos con `pnpm avatars:roundtrip`.
