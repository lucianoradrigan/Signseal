# Diagnóstico I3.1 — "No veo el modelo 3D haciendo las señas"

Fecha: 2026-12-18, de 10:47 a 10:51. Máquina: Ryzen 5 5600X, NVIDIA RTX 5060 Ti, Chromium 160 de Playwright.

## Cómo se reprodujo

1. **Chromium con interfaz y GPU real** (DISPLAY=:0, `--enable-gpu`), contra **https://localhost** (Docker/Caddy).
   WebGL informa `ANGLE (NVIDIA Corporation, NVIDIA GeForce RTX 5060 Ti/PCIe/SSE2, OpenGL ES 3.2)`.
   - **El lienzo del reproductor queda vacío**: fondo lila y ningún avatar (`capturas/diag_antes_docker.png`).
   - En la consola, en cada página con reproductor:
     ```
     pageerror: Cannot read properties of undefined (reading 'face')
     ```
   - La ventana con interfaz recibía teclado del escritorio real (se escribió "arm" y se abrió el selector). Por eso
     el resto se hizo **sin interfaz pero con la GPU real** (`--enable-gpu --use-angle=gl`), con el mismo resultado.
2. **Mismo fallo contra el servidor de desarrollo** (http://localhost:5173, vite), sin minificar:
   ```
   TypeError: Cannot read properties of undefined (reading 'face')
       at slerpPose (packages/asl-core/src/rig/solve.ts:679:44)
       at loop (apps/web/src/components/SignPlayer.tsx:282:27)
   ```

## Lo que se descartó (con evidencia)

| Sospecha | Resultado |
|---|---|
| El sitio de Docker no es el build de I3 | **Descartado.** Caddy sirve `assets/index-NrnVCvqL.js`, el mismo hash que `apps/web/dist` (`pnpm build` de I3). `infra/var/site/avatars/` contiene `woman.glb`, `man.glb` e `index.json` (`build-site.mjs` copia todo `dist/`, y Vite copia `public/avatars` a `dist/avatars`) |
| Los GLB no llegan | **Descartado.** `GET /avatars/woman.glb` → `HTTP/2 200`, `content-type: model/gltf-binary`, `content-length: 3761432`, `cross-origin-resource-policy: same-origin`, `cross-origin-embedder-policy: require-corp`. Same-origin con CORP same-origin no se bloquea. `man.glb` (3 240 992 B) e `index.json`: 200 |
| meshopt no se registra en producción | **Descartado.** Se pide `assets/meshopt_decoder.module-oeIi-epD.js` (200) y después el GLB |
| El service worker sirve una versión vieja | **Descartado como causa.** `sw.js` solo intercepta `/artifacts/…?sha256=…`, que está direccionado por contenido. Sí había un riesgo: `/`, `index.html` y `/avatars/*` se servían **sin `Cache-Control`**, así que el navegador podía usar caché heurística (se corrigió, D-I3.1-06). En la prueba con interfaz, el SW ni se registró porque el certificado local no era de confianza para ese perfil |
| Cámara, escala, ejes, frustum, materiales | No aplica: el avatar se ve en cuanto el bucle no se cae (I3, con SwiftShader) |

## Causa

**El bucle de animación del reproductor moría en el primer fotograma con la reproducción automática.**

```ts
let last = performance.now();                              // al crear el bucle
const loop = (now) => { const dt = Math.min(0.1, (now - last) / 1000); … s.t += dt * 30 * s.speed; …
  slerpPose(poses[Math.floor(s.t)], …)                     // s.t < 0 → poses[-1] === undefined → TypeError
  raf = requestAnimationFrame(loop); }                     // nunca se llega aquí → no se dibuja nada más
```

El `now` que recibe `requestAnimationFrame` es la hora de **inicio** del fotograma y puede ser **anterior** al
`performance.now()` guardado al montar. Con eso:

1. `dt` sale negativo y `t` queda en −0,03.
2. `poses[-1]` es `undefined` y se lanza la excepción.
3. No se programa el siguiente rAF y el lienzo queda en blanco para siempre.

Pasa con la GPU real, con la que el primer rAF llega enseguida, y solo si el reproductor arranca reproduciendo.

### Por qué las 65 E2E no lo vieron

- Todas las pruebas y capturas de I3 usaban `reducedMotion: "reduce"`. En ese modo el reproductor arranca en pausa:
  el primer fotograma no avanza `t`, y al pulsar *Play* después, `dt` ya es positivo.
- Además corrían con SwiftShader, que tiene otra temporización de rAF.
- Ninguna prueba comprobaba que **se viera algo** en el lienzo ni que **cambiara** con el tiempo.

### Factor agravante

Si el GLB fallaba, el reproductor cambiaba **en silencio** a la figura Simple, con un aviso pequeño, así que el fallo
de carga no se distinguía.

## Corrección (resumen; detalle en D-I3.1-01…06)

1. `dt = max(0, …)`; `t` acotado a [0, T−1].
2. El rAF se programa **antes** de dibujar y cada fotograma va en `try/catch`: un fotograma malo ya no mata la
   animación; se registra una vez en la consola.
3. Estado observable `data-avatar = loading | ready | error` y `data-playing` en el reproductor.
4. Si el GLB no carga: mensaje "The 3D signer couldn't load.", **Retry**, enlace a /status y error en la consola y en
   /status. Ya no se cambia de figura en silencio (con `?debug=1` sí se ve Simple detrás del mensaje).
5. Prueba nueva `e2e/avatar_visible.spec.ts`, **sin reduced motion**:
   - el GLB llega con 200 y queda listo;
   - hay píxeles del avatar en el centro del lienzo;
   - el lienzo cambia mientras reproduce y queda quieto en pausa;
   - no hay errores en la consola.

   Corre contra dev y contra producción. `pnpm smoke` hace lo mismo en unos 20 s.
