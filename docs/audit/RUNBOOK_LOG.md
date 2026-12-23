# Registro de ejecución I8

## T01 / Fase 0 — Línea base e inventario (2026-12-23, `664ae1b` → commit de T01)

- **Resultado:** puerta cumplida.
- **Cambios:** solo documentación y una herramienta de lectura. No se tocó la app ni ningún activo.
  - `docs/audit/00_LINEA_BASE.md`, `DECISION_LOG.md`, `FIDELIDAD.md`, `inventario_visible.json`.
  - `tools/audit/inventario.mjs`: lista lo que la persona ve, con fuente, fps, duración y resolución.
  - `CLAUDE.md` e `i8/PENDIENTES.md`.
- **Evidencia:**
  - `sha256sum -c` sobre los originales, el respaldo (2 599 archivos) y la release (297): todo coincide.
  - `node tools/audit/inventario.mjs` → 26 letras y 1 950 palabras; la app muestra "1950 of 1950 words".
  - Avatares activos regenerados en `/tmp` y comparados: idénticos (`660a4cf7…` mujer, `53e16950…` hombre).
- **Pruebas:** typecheck y build pasan · unitarias 191 pasan, 3 omitidas (generadores que piden una variable) · E2E 66
  pasan, 10 fallan · smoke falla. Causas en `00_LINEA_BASE.md` §3.
- **No cubierto y riesgos:** fidelidad sin medir; E2E contra Docker, paridad e ida y vuelta sin ejecutar; 900 clips
  recortados a 3 s sin revisar; los landmarks intermedios (16 GB) siguen en un solo disco.
- **Siguiente paso exacto:** T02. Antes de aplicar `i8/correccion_letras_v2.patch`, tener en cuenta que las 26 letras
  visibles salen de `private/letras/clips.json`: el parche solo cambia las públicas.

## T02 / Fase 1 — Letras corregidas, contacto pulgar–dedo y textos de J y Z (2026-12-23, `375a921` → commit de T02)

- **Resultado:** cumple los cuatro puntos de "Listo cuando". **Ninguna de las 26 letras cambia todavía en esta máquina**:
  el parche corrige las públicas y las tapa `private/letras/clips.json`. Las visibles se corrigen en T07 y T08.
- **Cambios:**
  - `i8/correccion_letras_v2.patch`, aplicado con `git apply` sin conflictos. Cambia T, U, R, I y J en
    `avatars/clips.json`, la biblioteca y el trazo de J. El parche dejaba valores antiguos en las copias de I, R, T y U
    dentro de `shapes` (no las usa ninguna palabra); se igualaron y hay una prueba que lo vigila.
  - H2: `encodeClip`/`decodeClip` conservan `touch`. `wordClip` no lo arrastra (D-I8-05).
  - H9 y P2: aviso nuevo en el reproductor ("Moving letter: the little finger traces a J"). "What to watch" también decía
    "Holds still" para J y Z; corregido. Look up usa ahora la misma función que Spelling para crear las letras.
- **Evidencia:**
  - `letterT` y `letterJ`: 3 fallan con el código anterior, 3 pasan con el parche.
  - `clips.touch.test.ts`: 3 fallan antes de corregir H2; ahora pasan las 10, incluida la carga de los `clips.json`
    público y privado, que no tienen el campo.
  - Imágenes antes/después de T, U, R, I y J con las letras públicas, en los avatares activos y en los públicos, Woman y
    Man, de frente. Son temporales (`/tmp/t02`).
- **Lo que mostraron las imágenes:**
  - U, R, I: corregidas de frente en los cuatro avatares. En la U queda una ranura fina.
  - J: baja, engancha y gira la palma hacia el cuerpo.
  - **T: solo queda bien en los avatares públicos.** En los activos la yema del pulgar no asoma entre índice y medio,
    aunque `letterT.test.ts` pasa: la prueba mide el esqueleto del contrato, no la malla.
- **Archivos medidos (SHA-256):** `avatars/clips.json` `faaaf192…8f7a` · `private/letras/clips.json` `31e3dc99…57d0` ·
  `avatar_asl_mujer.glb` `660a4cf7…3587` · `avatar_asl_hombre.glb` `53e16950…4a26a`. Los tres privados no se tocaron.
- **Pruebas:** typecheck pasa · `pnpm test` 205 pasan, 3 omitidas (las mismas de T01) · E2E de 7 archivos: 54 pasan, 5
  fallan. Las 5 ya fallaban en T01 (3 de `lookup`, 2 de "hello" en `avatar_clips`) y son de T04. La de J y Z, que fallaba,
  ahora pasa. No se corrieron los otros 7 archivos E2E, el build ni el smoke.
- **No cubierto y riesgos:** la J no se comparó con el video (T08). Conservar `touch` no cierra F, O ni D por sí solo: sus
  clips actuales no lo traen y la biblioteca no lo marca (T07). No se miró nada a ±40°.
- **Siguiente paso exacto:** T03, `signClip` en `apps/web/src/lib/clips.ts` y su copia en `routes/LookUp.tsx`.

## T03 / Fase 1 — Velocidad real de los videos (2026-12-23, `da2dc9d` → commit de T03)

- **Resultado:** cumple los tres puntos de "Listo cuando". En los clips actuales el cambio se nota en **una** palabra de
  1 950: ADVANCED RIDE STRATEGIES (59,94 fps) pasa de 1,73 s a 0,87 s, lo que dura en su video.
- **Cambios** (`02ab129`):
  - `resampleFps` (`asl-core/src/sequence.ts`): lleva un clip a 30 fps por tiempo, antes del solver. No toca los clips con
    un desfase total menor que medio cuadro, como todos los de 29,97 fps que hay hoy (D-I8-06).
  - `PlayerClip.fps`: lo rellenan `signClip` (Words y Look up) y Replay; el reproductor lo aplica con `atPlayerSpeed`.
  - Look up usa `signClip` mediante `chipClips`; se borró su copia. Si falta un clip privado, ahora muestra un error en vez
    de leer como movimiento la respuesta equivocada.
  - `inventario.mjs` calcula la duración mostrada con la regla nueva. `inventario_visible.json` no se regeneró: es la línea
    base.
- **Evidencia:**
  - El `fps` de los índices es correcto: se comparó con `ffprobe` en los 1 949 videos y ninguno se aparta más de 1 cuadro.
  - `speed.spec.ts` con el código anterior: 4 de 5 fallan (24, 25 y 60 fps en Words, y la frase en Look up; 29,97 ya
    pasaba). Con la corrección pasan las 5.
  - Tiempo de reloj en la app, a 1×: ADVANCED RIDE STRATEGIES 1,83 → 1,05 s; MOTHER 0,87 → 0,82 s (sin cambio real). Incluye
    el arranque, y sin GPU se dibujaba a 10–17 cuadros por segundo.
  - Capturas antes/después de las dos palabras al 25, 50 y 75 % (Woman, de frente): las poses coinciden. Son temporales.
- **Archivos medidos (SHA-256):** `lhts/index.json` `fa955937…d5e4` · `lifeprint/index.json` `172d81ff…0701` · el clip de
  ADVANCED RIDE STRATEGIES `3b37988359e0…` · `avatar_asl_mujer.glb` `660a4cf7…3587`. Ninguno se tocó.
- **Pruebas:** typecheck pasa · `pnpm test` 268 pasan, 3 omitidas (las de T01) · E2E de 10 archivos: 61 pasan, 5 fallan, las
  mismas de T01 y T02 (3 de `lookup`, 2 de "hello" en `avatar_clips`), asignadas a T04.
- **No cubierto y riesgos:** no se corrieron `avatar_visible`, `capture`, `turns` ni las dos de rendimiento, ni el build ni
  el smoke. Por debajo de 10 cuadros dibujados por segundo el reproductor va más lento que el video, porque limita cada paso
  a 0,1 s; ya pasaba antes. Las plantillas asl-signs se suponen a 30 fps, y las 205 lo son.
- **Siguiente paso exacto:** T04. Empezar por las 5 fallas E2E de arriba y las de `avatar_visible`.

## T04 / Fase 1 — Avatares activos, privacidad y avisos (2026-12-23, `46355b1` → commit de T04)

- **Resultado:** cumple los cuatro puntos de "Listo cuando" y cierra la puerta de la Fase 1. **`https://localhost` sigue con el
  build anterior**: falta desplegar (P-06).
- **Cambios:**
  - P1: las E2E eligen los avatares en `e2e/avatars.ts`, y los proyectos `legacy-*` repiten con `?avatar=legacy` las que
    muestran al avatar. Cada prueba falla si se descarga un GLB del otro grupo. El smoke recorre los dos grupos.
  - H11: Content-Security-Policy en Caddy y en Vite (D-I8-07). `privacy.people.spec.ts` recorre letras, velocidad, deletreo,
    palabras, turnos, Look up, Words y Spelling con cámara falsa y el registro de landmarks activado.
  - H5: "Not reviewed yet" y "Low accuracy" son avisos distintos y cubren los ids `LP:` (D-I8-09).
  - Dos defectos encontrados al probar los avatares activos: sobraban 14 cm de aire sobre el pelo (D-I8-08), y en pausa el
    avatar seguía respirando y moviendo los ojos.
- **Evidencia:**
  - Antes: 9 de 18 pruebas fallaban en `avatar_visible`, `avatar_clips`, `lookup` e `isolation`, y también el smoke.
  - Fuga real añadida a `attemptLog.ts` y retirada después: fallan "letras" y "palabras", que muestran el envío externo
    bloqueado y el POST al propio servidor. Además hay 10 controles permanentes, incluidos workers, WebSocket y `sendBeacon`.
  - Encuadre con las 1 949 palabras con video: CLOUDS habría perdido las manos con solo corregir el pelo; ahora el cuadro se
    abre. En BLUE, JESUS, REAGAN y SANTA SAYS GOODBYE, un cuadro más de los muestreados deja la mano baja fuera del borde
    inferior, que subió unos 3–4 px.
  - Imágenes miradas: WOLF, CLOUDS, HELLO y J, en escritorio o teléfono. Son temporales.
- **Archivos medidos (SHA-256):** `avatar_asl_mujer.glb` `660a4cf7…3587` · `avatar_asl_hombre.glb` `53e16950…4a26a` ·
  `woman_comic.glb` `8ab0bbaf…05e0` · `man_comic.glb` `eaa40216…2538`. Los 2 599 privados y la release se verificaron: intactos.
- **Pruebas:** typecheck pasa · `pnpm test` 281 pasan, 3 omitidas (las de T01) · E2E 168 pasan, 3 omitidas (encuadre y respaldo
  de los avatares activos, que no aplican a `legacy`), 0 fallan · las mismas, salvo captura y `/dev/avatar`, contra el build y
  detrás de un Caddy aparte · smoke pasa en los tres.
- **No cubierto y riesgos:** la E2E se corrió en grupos simultáneos, no con un solo `pnpm test:e2e`. Man cumple el 25 % del
  lienzo por una décima: T16 puede romperlo. `/status` solo lista los avatares públicos. Hoy no hay ninguna seña ROJA, así que
  ese aviso se probó con datos inyectados y con la lista de I3.
- **Siguiente paso exacto:** T05, banco de medición, a partir de `i8/herramientas/`.
