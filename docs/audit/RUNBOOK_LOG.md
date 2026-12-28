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

## T05 / Fase 2 — Banco de medición y su validación (2026-12-23, `6253242` → commit de T05)

- **Resultado:** cumple los tres puntos de "Listo cuando". La calibración de umbrales y los estados son de T06.
- **Cambios:**
  - `pnpm audit:fidelity` mide una letra, una palabra o todo. El banco está en `apps/web/audit/` y el comando en `tools/audit/`.
  - Mide con el código de la app. Para eso la construcción de poses salió de `SignPlayer.tsx` a `lib/playerPoses.ts`, y la regla
    de las señas armadas, a `armadaPlan` en `baseHand.ts`. El comportamiento no cambia.
  - S1: rasgos de cada letra sobre la piel del GLB. S2: contra el video, con dos detecciones por punto. S3: láminas y MediaPipe
    sobre el render. S4: M1 y M2. Decisiones D-I8-10 y D-I8-11.
  - Las dos herramientas de `i8/herramientas/` están dentro (`--geometria`), sin instalar gltf-transform.
- **Evidencia:**
  - `--autoprueba`, 16 controles de 16 en los dos avatares (`autoprueba_banco.json`): B cruzada, F abierta y B y F espejadas
    fallan solo en su rasgo. Un desfase de 5 cuadros se mide como 5 ± 1 en 20 de 20 palabras medibles, y la mano espejada cambia
    palma por dorso en 22 de 22. Midiendo cada avatar contra sí mismo no hay ninguna falla.
  - `--contraste`: en 6 señas y 2 avatares, los huesos del banco y los de la app abierta en Chromium difieren en 0 mm.
  - `--todo`: 26 letras y 1 950 palabras en 71 s (`fidelidad_medida.json`). Con umbrales provisionales no falla nada en 1 de 26
    letras (la E), en 93 palabras con Woman y en 78 con Man. En 9 de esas palabras no se pudo medir el error de yemas, y en 2 de
    ellas (EAR y YESTERDAY) no se pudo medir nada: no fallar no es estar bien. Medianas con Woman: yemas 0,19 palmas, desfase 0,3 cuadros, recorrido
    de la muñeca 94 %. M1 lee 19 de 24 letras; M y N las lee como E, P como L, Q como F y U como V.
  - Láminas de las 26 letras y 12 palabras; se miraron 5 letras y 9 palabras. Lo que marca el banco se ve: en MOTHER y FROG el
    video toca el mentón y el avatar deja la mano en el pecho.
- **Defectos encontrados en los avatares, sin corregir:**
  - La malla de las manos de Woman se rasga entre los dedos: hasta 32 triángulos estirados en K, y se ve en la F de la app. En
    Man, ninguno. Va a T11.
  - La J no gira la palma hacia el cuerpo, y las J y Z del avatar miden menos de la mitad que las del video. Va a T07.
- **Archivos medidos (SHA-256):** `avatar_asl_mujer.glb` `660a4cf7…3587` · `avatar_asl_hombre.glb` `53e16950…4a26a` ·
  `private/letras/clips.json` `31e3dc99…57d0`. Los 2 599 privados y la release se verificaron: intactos.
- **Pruebas:** typecheck y build pasan · `pnpm -r test` 293 pasan, 3 omitidas (las de T01) · 37 pruebas nuevas del banco, dentro
  de esas 293 · E2E de 11 archivos: pasan, salvo tres fallas sueltas y distintas entre sí en pruebas que repetidas pasan.
  La página quedó en blanco; fuera de Playwright se reprodujo con `ERR_NETWORK_CHANGED`, que aparece cuando cambia una interfaz de
  red. Otro proyecto crea y borra contenedores en esta máquina. No se demostró que esas tres fallas fueran por eso.
- **No cubierto y riesgos:**
  - S2 es plano: no ve la profundidad. Un contacto con la cara es "posible", no seguro.
  - Cerca del 77 % de las palabras supera el umbral de yemas. T06 debe calibrarlo antes de asignar estados: con estos umbrales casi todo
    sería ROJA. La mano del propio video incumple 18 de 187 rasgos, casi todos de dedo recto (G, H, L, P, Q, U, V, W).
  - No detecta videos con dos personas o con presentación (P-08). En 6 clips la persona está girada y no se miden distancias.
  - No mide la vista para zurdos, `?manobase=1` ni los tiempos del navegador. S3 no se corrió en las 1 950 palabras.
  - La topología de la cabeza de Woman difiere en menos de 2 % de la herramienta original (1 112 bordes abiertos contra 1 120),
    salvo los triángulos degenerados: 302 contra 296. El resto coincide.
- **Siguiente paso exacto:** T06. Mirar 5 letras y 10 palabras con `--letra` y `--palabra`, ajustar `U1` y `U2` y anotarlos en
  `DECISION_LOG.md` antes de volver a correr `--todo`.

## T06 / Fase 2 — Umbrales y estado inicial (2026-12-23, `117e086` → commit de T06)

- **Resultado:** cumple los tres puntos de "Listo cuando" y cierra la puerta de la Fase 2. Con una reserva: los umbrales de letras no
  pasaron su propia validación.
- **Estados:** letras, 22 ROJA y 4 AMARILLA (A C E L). Palabras, 1 559 ROJA y 391 AMARILLA. Ninguna VERDE ni VALIDADA.
- **Cambios:**
  - Umbrales congelados en D-I8-13, calibrados con 10 palabras y 5 letras juzgadas a ojo antes de abrir los valores. Casi todos los
    cambios son hacia un límite más amplio; el valor de partida se conserva como marca de "leve".
  - Medida nueva: mano metida en el cuerpo. La falla BASIC y otras 28 palabras.
  - `pnpm audit:states` escribe `FIDELIDAD.md`, `fidelity.json` y `avatarFlags.json` desde las medidas. `fidelity.test.ts` falla si no
    coinciden o si falta el estado de alguna letra o palabra visible.
  - `--tira <n>` hace láminas largas; `muestra.mjs` elige muestras sin mostrar valores y `acuerdo.mjs` compara ojo y banco.
  - `pnpm avatars:roundtrip` guarda fecha, commit y hashes, y corre sus dos variantes a la vez.
- **Evidencia:**
  - Validación con muestra nueva (D-I8-14): palabras, 8 de 10, meta de 80 % cumplida; **letras, 8 de 21, no cumplida**. En las 13
    diferencias el banco es más estricto que el ojo.
  - `--autoprueba` con los umbrales congelados: 16 de 16. `--todo` corrido dos veces da valores idénticos (63 y 83 s).
  - Ida y vuelta (H6), que sustituye las cifras del 18-12. M2 reconoce 189 palabras con la plantilla original:

    | Solver en vivo, plantillas | 18-12 | 23-12, `4434d0f` |
    |---|---|---|
    | Letras, avatar (original 21 de 24) | 20 | 19: ahora falla también la M |
    | Palabras, proporciones del avatar | 92 | **126** |
    | Palabras, mano a escala de plantilla | 143 | 138 |

  - Lo que se ve de verdad (S4): M1 lee 19 de 24 letras; M2, 62 de 167 palabras en Woman y 66 en Man.
  - Los clips de las 10 palabras limpias son del 18-12. Regenerados con el código actual dan 9 de 10 y no 10 de 10; no se tocaron.
- **Archivos medidos (SHA-256):** `avatar_asl_mujer.glb` `660a4cf7…3587` · `avatar_asl_hombre.glb` `53e16950…4a26a` ·
  `private/letras/clips.json` `31e3dc99…57d0`. Los 2 599 privados y los 297 archivos de la release se verificaron: intactos.
- **Pruebas:** typecheck y build pasan · `pnpm -r test` 299 pasan, 3 omitidas (las de T01) · API 20 y analizador 5 · E2E de 11 archivos, con
  avatares activos y con los públicos: 143 pasan y 3 se omiten porque no aplican a los públicos. La E2E que usaba WOLF como ejemplo
  de aviso usa ahora DOG, porque WOLF ya pasa la ida y vuelta. Una prueba del banco cambió por D-I8-13: el recorrido recortado al 70 % pasa como
  "leve" y el de 40 % falla. Avisos vistos en la app en Spelling, MOTHER, BEFORE, BAND AID, DOG y CAT.
- **No cubierto y riesgos:**
  - Quien juzgó a ojo fue Claude, que no domina ASL, con 20 palabras de 1 950. Con 10 palabras, el acuerdo real puede estar entre 49 y 94 %.
  - El banco no ve bien los contactos: no detectó BAND AID, y PENCIL cayó solo por la forma. Tampoco vio el giro de SELF CARE. Puede haber
    AMARILLA que estén mal por esto.
  - El umbral de amplitud solo detecta casos extremos: un recorrido al 60 % pasa.
  - EAR y YESTERDAY quedan AMARILLA sin ninguna medida; otras tienen una parte sin medir. Está anotado en cada fila.
  - Los estados de letras se midieron con las letras privadas. Sin esos archivos, la interfaz mostraría los mismos avisos sobre las
    públicas, que no se midieron.
  - No se corrieron las E2E de turnos, captura, privacidad y rendimiento, ni el smoke. `https://localhost` sigue con el build anterior (P-06).
- **Siguiente paso exacto:** T07 y T08. Empezar por las 9 letras ROJA que además se ven distintas: B D I J K P T U W. La R también:
  el banco tiene razón, los dedos no se cruzan.

## T07 / Fase 3 — B D F I J R S T U en los activos reales (2026-12-23, `6e802cc` → commit de T07)

- **Resultado:** las nueve letras tienen versión nueva, cumplen §6 en Woman y Man, de frente y a ± 40°, y son las que se ven. Quedan
  AMARILLA: ninguna persona las ha revisado (P-11). Letras: 13 ROJA y 13 AMARILLA; antes, 22 y 4. Las palabras no cambian.
- **Cambios:**
  - `tools/avatars/letras_i8.json`: ángulos de ocho letras, puestos a mano y ajustados sobre la malla (D-I8-16). La J usa la forma de I y un trazo
    ajustado contra el video, que queda fuera de git.
  - `private/i8/activos.json` elige la versión letra por letra. Sin ese archivo todo queda como antes, también los avisos.
  - El banco mide además a ± 40° y si un dedo atraviesa otro (D-I8-15, escrito antes de medir), y conserva la medida de la versión anterior.
  - `antes_despues.ts` hace la lámina antes/después; `generar_i8.ts` escribe los clips, los activa o repite el ajuste.
- **Evidencia:** `pnpm audit:fidelity --todo` en `a5de50c`, Woman / Man, distancias en palmas:

  | Letra | Medida que fallaba | Antes | Ahora | Límite |
  |---|---|---|---|---|
  | T | Lugar de la yema del pulgar, de lado (0: eje de la palma; más: hacia el pulgar) | 0,27 / 0,27, fuera | 0,15 / 0,15, entre los dos | entre medio e índice |
  | U | Ranura entre índice y medio | 0,17 / 0,13 | 0,02 / 0 | ≤ 0,04 |
  | R | Cruce de índice y medio (negativo: sin cruzar) | −0,17 / −0,17 | 0,19 / 0,19 | ≥ 0,05 |
  | J | Error del trazo (fracción de su tamaño) | 0,28 / 0,27 | 0,04 / 0,04 | ≤ 0,15 |
  | J | Tamaño del trazo, avatar / video | 0,47 / 0,44 | 0,90 / 0,89 | 0,7 a 1,3 |
  | J | Termina con el dorso al frente, como el video | no | sí | sí |
  | I | Pulgar visible | 0,24 / 0,28 | 1 / 1 | ≥ 0,5 |
  | B | Ranura entre índice y medio | 0,18 / 0,19 | 0 / 0,02 | ≤ 0,04 |
  | D | Del pulgar al medio | 0,46 / 0,46 | 0,03 / 0,03 | ≤ 0,05 |
  | F | Meñique recto (°) | 42 / 42 | 8 / 8 | ≤ 40 |
  | S | Meñique a la palma | 0,33 / 0,33 | 0,15 / 0,15 | ≤ 0,17 |

  - Ningún rasgo que pasaba dejó de pasar. Las otras 17 letras y las 1 950 palabras dan valores idénticos a T06.
  - Abrí las láminas de las nueve letras en los dos avatares, de frente y a ± 40°, y el trazo de la J en nueve instantes. En la app miré T, U, J y D en Spelling.
  - El trazo de la J dura 0,67 s, igual que en el video; con las pausas, el clip dura 0,97 s.
  - El ajuste, repetido con la misma semilla, da los mismos ángulos en las ocho letras.
- **Archivos (SHA-256):** `private/i8/letras/clips_i8.json` `bd726e66…183b` · `private/letras/clips.json` `31e3dc99…57d0` · `avatar_asl_mujer.glb`
  `660a4cf7…3587` · `avatar_asl_hombre.glb` `53e16950…4a26a`. Los 2 599 privados y los 297 archivos de la release: intactos.
- **Pruebas:** typecheck pasa · `pnpm -r test` 354 pasan, 3 omitidas (las de T01) · API 20 y analizador 5 · `--autoprueba` detecta los cuatro
  errores en los dos avatares · `--contraste` 0 mm entre el banco y la app · E2E completa, con avatares activos y públicos: 170 pasan y 3 se omiten.
  Nuevas: `lettersI8.test.ts` (24), `letras_i8.test.ts` (21), `i8.test.ts` (9) y una E2E de la vuelta atrás. Una E2E de avisos cambió: simula también
  `letters_i8`, porque la B que se ve ahora es la nueva.
- **No cubierto y riesgos:**
  - **U y B:** queda una ranura fina en la base de los dedos. Es de la malla y ninguna pose la cierra (P-12, T16).
  - **Woman:** membranas entre dedos en F, I, R y U. Ya estaban, pero hay más triángulos estirados que antes en U (22 → 34), J
    (3 → 21), D (0 → 9), R (31 → 35) y B (2 → 5). Man no tiene ninguno.
  - **Margen justo:** I queda en 0,18 de error de yemas (límite 0,18) y 0,42 en p90 (límite 0,43). B y D se alejan algo del video, dentro del límite.
  - El ojo que revisó es el mío y miré después de medir. No domino ASL.
  - Transiciones a distintas velocidades y modo zurdo: T09. La biblioteca pública conserva los defectos de B, D, F y S (P-13).
  - Las letras nuevas no están en el respaldo del ejecutor. Las ocho quietas se regeneran desde git; el trazo de la J, no: es `trazo_J.json`.
  - Sin smoke ni build: `https://localhost` sigue con la versión anterior (P-06).
- **Siguiente paso exacto:** T08, con K, P y W, que además se ven distintas. E, M, N, O, W y Z tienen dedos que se atraviesan más de 0,05 palmas; añadirlas a
  `CON_LIMITE` en `apps/web/audit/medir.ts` cuando se corrijan. Escribir sus ángulos en `letras_i8.json` y activar con la lista completa de letras.

## T08 / Fase 3 — Resto del alfabeto y trazos de J y Z (2026-12-23, `078e051` → commit de T08)

- **Resultado:** ninguna letra queda ROJA: 26 AMARILLA; antes, 13 y 13. Hay 16 letras nuevas (A E G H K L M N O P Q V W X Y Z) y la C se queda como estaba. Ninguna
  persona las ha revisado (P-14). Las 1 950 palabras y las 9 letras de T07 dan las mismas medidas que antes.
- **Cambios:**
  - `tools/avatars/letras_i8.json`: 24 formas (todas menos C y J), con el método de T07 (D-I8-18). El trazo de la Z se ajusta contra el video y queda fuera de git.
  - `private/i8/activos.json` activa 25 letras. Sin ese archivo vuelven las de antes y sus avisos.
  - El banco exige en las 26 letras que ningún dedo atraviese a otro, y mide rasgos nuevos en E, H, K y P (D-I8-17, escrito antes de medir).
  - `alfabeto.ts` hace las láminas A–Z. `estados.mjs` ya no deja frases vacías cuando no hay letras ROJA.
- **Evidencia:** `pnpm audit:fidelity --todo` en `85bc01e`, Woman / Man, distancias en palmas:

  | Letra | Medida que fallaba | Antes | Ahora | Límite |
  |---|---|---|---|---|
  | E | Un dedo atraviesa a otro | 0,16 / 0,15 | 0,03 / 0,03 | ≤ 0,05 |
  | G | Entre índice y pulgar (°) | 55 / 55 | 31 / 31 | ≤ 35 |
  | H | Ranura entre índice y medio | 0,11 / 0,11 | 0,03 / 0,01 | ≤ 0,04 |
  | K | Del pulgar al medio | 0,30 / 0,30 | 0,03 / 0,02 | ≤ 0,08 |
  | M | Un dedo atraviesa a otro | 0,13 / 0,13 | 0,03 / 0,03 | ≤ 0,05 |
  | N | Error mediano de las yemas | 0,25 / 0,25 | 0,14 / 0,14 | ≤ 0,18 |
  | O | Hueco del círculo | 0,12 / 0,11 | 0,01 / 0,01 | ≤ 0,05 |
  | P | Doblez del medio (°) | 126 / 126 | 9 / 9 | ≤ 40 |
  | Q | Doblez del índice (°) | 90 / 90 | 9 / 9 | ≤ 40 |
  | V | Meñique a la palma | 0,39 / 0,38 | 0,15 / 0,13 | ≤ 0,17 |
  | W | Del pulgar al meñique | 0,42 / 0,43 | 0,02 / 0,02 | ≤ 0,05 |
  | X | Gancho del índice (°) | 28 / 28 | 71 / 71 | 45 a 120 |
  | Y | Error mediano de las yemas | 0,20 / 0,20 | 0,11 / 0,11 | ≤ 0,18 |
  | Z | Error del trazo (fracción de su tamaño) | 0,30 / 0,30 | 0,01 / 0,01 | ≤ 0,15 |
  | Z | Tamaño del trazo, avatar / video | 0,45 / 0,40 | 0,95 / 0,86 | 0,7 a 1,3 |

  - **J y Z contra el video:** mismo sentido y misma palma al terminar. Duran lo mismo que en el video: 0,67 s la J y 0,77 s la Z, sin contar las pausas. La J no cambió.
  - **M1**, que no entró en el ajuste, reconoce 24 de 24 letras en los dos avatares; antes, 20 (leía M y N como E, P como L y Q como F). J y Z no las mide.
  - Ningún rasgo que pasaba dejó de cumplirse. Abrí las 26 letras en los dos avatares, de frente, a ± 40° y de cuerpo entero, y el trazo de la Z en nueve instantes.
    En la app miré P, Q, G, H, N, W, X y Z en Spelling, en los dos.
  - El ajuste, repetido con la misma semilla, da los mismos ángulos en 15 de las 16 letras; la V, no (D-I8-18).
- **Archivos (SHA-256):** `private/i8/letras/clips_i8.json` `9750baa2…9519` · `trazo_Z.json` `d3cf568a…9c14` · `trazo_J.json` `d761bb29…0c63` · `private/letras/clips.json`
  `31e3dc99…57d0` · `avatar_asl_mujer.glb` `660a4cf7…3587` · `avatar_asl_hombre.glb` `53e16950…4a26a`. Los 2 599 privados y los 297 archivos de la release: intactos.
- **Pruebas:** typecheck pasa · `pnpm -r test` 440 pasan, 3 omitidas (las de T01) · API 20 y analizador 5 · `--autoprueba` detecta los cuatro errores en los dos
  avatares · `--contraste` 0 mm entre el banco y la app · E2E completa, con avatares activos y públicos: 170 pasan y 3 se omiten.
- **No cubierto y riesgos:**
  - **Se parecen menos al video dentro del límite:** H (error de yemas 0,10 → 0,17), M (0,07 → 0,13), L (0,15 → 0,17) y V (0,16 → 0,17); el límite es 0,18. Z, Q, P, L, V
    y H pasan justas. En G, H y Q la mano queda más inclinada que en el video, y M y N se parecen mucho de frente (P-14, P-15).
  - **Woman:** membranas entre dedos en K, V, W e Y. Hay más triángulos estirados que antes en V (21 → 39), W (20 → 39), Q (15 → 29), Z (15 → 25), H (5 → 9), X (18 → 22) y M
    (27 → 30); bajan en O, G, P, E y K. Man no tiene ninguno. Es de T16.
  - El ojo que revisó es el mío y miré después de medir. No domino ASL.
  - Transiciones a distintas velocidades y modo zurdo: T09. La biblioteca pública no cambió (P-13).
  - "What to watch" dice "Toward the viewer" también en P, Q, G y H (P-17).
  - `trazo_J.json` y `trazo_Z.json` no están en git ni en el respaldo (P-16).
  - Sin smoke ni build: `https://localhost` sigue con la versión anterior (P-06).
- **Siguiente paso exacto:** T09: deletreo a distintas velocidades y modo zurdo con las 26 letras activas. Mirar primero las transiciones de P, Q, G y H, cuya muñeca gira más, y las
  letras repetidas.

## T09 / Fase 3 — Deletreo real y modo zurdo (2026-12-23, `e81a471` → commit de T09)

- **Resultado:** las 95 letras de las 20 palabras alcanzan su forma a 1, 2, 3 y 4 letras por segundo, en Woman y Man, con la mano derecha y con el espejo. Las dobles se distinguen también en el
  recuadro, y las 26 letras zurdas cumplen los mismos rasgos que las diestras. **No se cumple** un límite que añadí yo, el reflejo exacto a 5 mm (P-18). Nadie que domine ASL lo ha mirado (P-19).
- **Cambios:**
  - `playerPoses.ts`: `buildSequence` arma cuadros y poses juntos. El brazo sube y baja en 20 cuadros propios y las letras repetidas se corren cada vez más.
  - `clips.ts`: ritmo exacto; a 4 por segundo el sostén alterna 5 y 4 cuadros. `sequence.ts`: `buildTimeline` acepta `rest`.
  - `SignPlayer.tsx`: la cámara del recuadro no anula el corrimiento de las dobles y enseña siempre la mano que seña.
  - `SignPlayer.tsx`: si la palabra cambiaba mientras cargaba, quedaba vivo un segundo bucle con sus lienzos y el deletreo iba al doble de velocidad. Ya pasaba antes; reproducido y corregido.
  - Banco: `ranura` corregida para la mano izquierda (D-I8-20). Nuevos `pnpm audit:spelling` y `laminas_deletreo.ts`. Criterios escritos antes de medir (D-I8-19).
- **Evidencia:** `pnpm audit:spelling` en `d847546` → `docs/audit/deletreo_medida.json`. "Antes" es el código de `e81a471` con la mano derecha:

  | Medida (Woman / Man) | Antes | Ahora, diestra | Ahora, zurda | Límite |
  |---|---|---|---|---|
  | Letras que alcanzan su forma, a cada velocidad | 95 / 95 de 95 | 95 / 95 | 95 / 95 | 95 |
  | Menos cuadros buenos seguidos a 4 por segundo | 3 / 3 | 3 / 3 | 3 / 3 | ≥ 3 |
  | Mayor salto al subir o bajar (palmas por cuadro) | 2,77 / 2,43 | 0,45 / 0,41 | 0,46 / 0,43 | ≤ 0,5 |
  | Letras por segundo reales a "4" | 3,75 | 3,91 a 4 | 3,91 a 4 | 4 ± 5 % |
  | Corrimiento de la segunda de una doble (palmas) | 0,37 / 0,33 | 0,37 / 0,33 | 0,37 / 0,35 | ≥ 0,25 |
  | El mismo corrimiento, visto en el recuadro | casi nulo a 0,25× | 0,34 / 0,31 | 0,34 / 0,32 | ≥ 0,25 |
  | Letras con algún rasgo que falla, S1 y S2 | — | — | 0 / 0 de 26 | 0 |
  | Distancia al reflejo exacto (mm) | — | — | **5,8 / 7,3** | ≤ 5 |

  - Alfabeto seguido: 26 de 26 a cada velocidad. El trazo de J y Z cumple a todas (error ≤ 0,06, límite 0,15; tamaño 0,84 a 0,94, límite 0,7 a 1,3).
  - `--todo`: las 1 950 palabras dan los mismos valores y las 26 letras siguen AMARILLA. Solo cambian los `juntos_*`, por la corrección del banco.
  - En imagen: las 95 letras a 4 por segundo (Woman diestra, Man zurda), las 26 zurdas en los dos y HELLO y DOG cuadro a cuadro. En la app, con reloj simulado: HELLO (Woman con las dos manos, Man diestro) y BOOK (Man zurdo).
- **Archivos (SHA-256):** los de T08, sin cambios: `clips_i8.json` `9750baa2…9519` · `private/letras/clips.json` `31e3dc99…57d0` · `avatar_asl_mujer.glb` `660a4cf7…3587` ·
  `avatar_asl_hombre.glb` `53e16950…4a26a`. Los 2 599 privados y los 297 archivos de la release: intactos.
- **Pruebas:** typecheck pasa · `pnpm -r test` 476 pasan, 3 omitidas (las de T01) · API 20 y analizador 5 · `--autoprueba` detecta los cuatro errores en los dos avatares · `--contraste` 0 mm entre
  el banco y la app · E2E completa: 176 pasan y 3 se omiten (en T08, 170 y 3). Nuevas: `spelling.test.ts`, `deletreo.test.ts` y `spelling.spec.ts`; esta última falla si se reintroduce el error del recuadro zurdo.
- **No cubierto y riesgos:**
  - **Margen justo a 4 por segundo:** I de FISH, A de FATHER y L de SCHOOL quedan en 3 cuadros, el mínimo, porque el pulgar aún suelta la F o la O.
  - Los dedos se cruzan hasta 0,19 palmas mientras cambian de una letra a otra (3 cuadros a 4 por segundo). No se corrigió; es solo informativo.
  - Las palabras que terminan en Z bajan el brazo a 0,57 palmas por cuadro (Woman). Ninguna de las 20 termina en Z.
  - En la vista de escritorio, el recuadro corta la punta del pulgar de la primera L. Ya pasaba; es de T17, igual que el recuadro a 0,25×, que sigue despacio a J y Z y anula parte del trazo.
  - El ojo que revisó es el mío. No domino ASL. Sin smoke ni build: `https://localhost` sigue con la versión anterior (P-06).
- **Siguiente paso exacto:** T10, según `i8/TAREAS.md`. Al medir palabras, `pnpm audit:spelling` debe seguir dando solo las dos líneas de P-18.

## T10 / Fase 4 — Palabras: clasificación y camino único (2026-12-24, `af2057a` → commit de T10)

- **Resultado:** cumple los seis puntos de "Listo cuando". Las 1 951 palabras visibles están clasificadas: 359 AMARILLA y 1 592 ROJA, todas con causa. El camino único se midió y **se descartó**. THANK YOU vuelve como seña. Una letra sola en
  Look up muestra la letra. **Hallazgo que no se buscaba:** 137 palabras tienen un video que no muestra esa seña, y cinco enseñan la británica (P-21).
- **Cambios:**
  - `tools/audit/rehacer_cortados.py`, `palabra_nueva.py` y `palabras_i8.mjs`: detectan los clips cortados, los rehacen, los miden sin activarlos y activan los que cumplen D-I8-21.
  - `lifeprint.ts`: `activos.json` también elige palabras, una por una. Sin él, todo queda como antes; hay prueba.
  - `text.ts`: una sola letra se resuelve como letra. "I" dentro de una frase sigue siendo ME.
  - `rig/clips.ts`: `videoPoses` admite los pasos de `wordClip`, **apagados** (`VIDEO_STEPS`). Los clips limpios salen idénticos byte a byte.
  - Banco: causa por etapas (`capas.ts`), candidatos (`candidatos.ts`) y comparación de caminos (`camino.mjs`). `estados.mjs` escribe la causa y lee `referencias.json` y `clips_rehechos.json`.
  - Decisiones D-I8-21 a D-I8-27; las de criterios, escritas antes de medir, salvo D-I8-26, que lo dice.
- **Evidencia:**

  | Clips recortados a 3 s | Cantidad |
  |---|---|
  | Revisados | 898 |
  | Cortados | 419 (386 en movimiento, 33 antes de completar) |
  | Rehechos | 408 |
  | Activados | 330 |
  | Siguen ROJA por esta causa | 89: 78 cuyo clip nuevo empeora otra medida y 11 sin pausa antes de 8 s |

  El detector coincidió con el ojo en 23 de 28 (82 %; meta, 80 %), después de una única corrección. Los cinco desacuerdos son clips completos que dio por cortados.

  | Camino único, conjunto fijo de 20 palabras y dos avatares | Hoy | Variante | Límite |
  |---|---|---|---|
  | Error de las yemas, mediana / p90 (palmas) | 0,205 / 0,357 | 0,202 / 0,349 | que bajen |
  | Distancia en los contactos (cm) | 3,2 | 1,6 | que baje |
  | Desfase (cuadros) / temblor | 0,28 / 0,063 | 0,09 / 0,054 | que no suban |
  | Medidas que se ganan / se pierden | — | 7 / 0 | más ganadas, y como mucho una perdida |
  | Menor recorrido frente al de hoy | — | **0,924** | ≥ 0,95 |

  Los tres pasos originales de `wordClip` también fallan por separado. Todo está en `docs/audit/camino_unico.json`. Con los clips nuevos activos, las 20 palabras de control dan los mismos valores: ninguna cambió de clip.

  | Causa que aparece primero en las ROJA | Palabras |
  |---|---|
  | Referencia | 215 |
  | Extracción | 226 |
  | Solver | 669 |
  | Malla o retarget | 353 |
  | Contacto | 128 |
  | Solo a ojo | 1 |

  - Las ROJA suben de 1 559 a 1 592 porque 43 AMARILLA tenían un video cortado o que no era la seña, y 11 ROJA pasan a AMARILLA. Por las medidas solas, bajan de 1 558 a 1 548 sobre las mismas 1 950 palabras.
  - En las 330 activadas, el error de las yemas queda igual (0,207 → 0,209). Se ganó la seña completa, no mejor forma.
  - THANK YOU: yemas 0,132 y 0,133, p90 0,275 y 0,274; solo falla el contacto con la cara (4,0 y 3,2 cm; límite, 2,5). En la lámina las yemas llegan al borde de la barbilla y en el video, a los labios; el resto del recorrido se lee como la seña.
  - En imagen: dos fotogramas del video de las 1 949 palabras, ocho en las dudosas, y láminas del avatar de THANK YOU, PARAMEDIC, PEACE y DEPOSIT.
- **Archivos (SHA-256):** `private/i8/activos.json` `220a3348…6e31` · `i8/palabras/indice.json` `39e8fa4d…ad08` · clip de THANK YOU `0c6dc634f872` · `fidelidad_medida.json` `beb90feb…22f9`. Sin cambios: `letras/clips_i8.json` `9750baa2…9519`,
  `avatar_asl_mujer.glb` `660a4cf7…3587`, `avatar_asl_hombre.glb` `53e16950…4a26a`, los 2 599 privados y los 297 de la release.
- **Pruebas:** typecheck pasa · `pnpm -r test` 497 pasan, 3 omitidas (las de T01) · API 20 y analizador 5 · `--autoprueba` detecta los cuatro errores en los dos avatares · `--contraste` 0 mm entre el banco y la app ·
  `pnpm audit:spelling` da solo las dos líneas de P-18 · E2E completa, con avatares activos y públicos: 180 pasan y 3 se omiten (en T09, 176 y 3). Nuevas: `video.test.ts`, y casos en `text.test.ts`, `i8.test.ts`, `fidelity.test.ts` y
  `lookup.spec.ts`. La prueba de privacidad del banco marcó la nota "YOUTUBE." como enlace: se cambió la nota, no la prueba.
- **No cubierto y riesgos:**
  - **La app sigue mostrando las 137 palabras con mal video**, con "Low accuracy" (P-21).
  - La causa dice dónde empieza la falla, no cuánto pesa cada etapa. *Mano base* y *cara* no se miden.
  - Los clips que el detector dio por completos no se revisaron uno por uno: en la muestra no dejó pasar ninguno cortado.
  - El ojo que revisó es el mío. No domino ASL. Sin smoke ni build: `https://localhost` sigue con la versión anterior (P-06).
- **Siguiente paso exacto:** T11. Primer lote: volver a extraer, del mismo capítulo, las 38 palabras que muestran la seña anterior, empiezan con ella o empiezan hablando (`referencias.json`). Segundo: las cinco en BSL, siguiendo a la otra persona del cuadro.

## T11 / Fase 4 — Palabras: 106 lotes (2026-12-24, `0129e97` → commit de T11)

- **Resultado:** cumple "Listo cuando": 106 lotes cerrados, sin cambios en las 20 palabras de control. Las palabras pasan de 359 AMARILLA y 1 592 ROJA a **1 219 AMARILLA y 732 ROJA**. Hay 1 243 activadas con la mano ajustada a su video, 860 sin ninguna falla
  medida. No es "sin trabajo restante": quedan 274 probadas sin activar y 58 sin probar.
- **Cambios:**
  - **Ajuste de la mano a la imagen** (`apps/web/audit/ajuste_mano.ts`, D-I8-28 a D-I8-30): cada palabra recibe un clip nuevo en `private/i8/palabras/`. No se tocó ningún clip, GLB ni letra anterior.
  - `tools/audit/lotes.mjs` (`causas`, `preparar`, `cerrar`, `repasar`, `comprobar`) y `docs/audit/lotes.json`, con el resultado y el motivo de cada palabra.
  - `rig/clips.ts` y `controller.ts`: paso nuevo `face`, que lleva la mano a la cara del avatar. `rig/solve.ts`: el codo gira con el brazo y no salta (D-I8-31). Solo los usan las palabras de los lotes.
  - La regla se endureció dos veces por defectos vistos en láminas que ninguna medida detectaba: codo que salta (D-I8-31) y mano hundida en el cuerpo (D-I8-32). Las ya activadas se volvieron a medir.
  - Lectura aparte para clips que estaban cortados (D-I8-33, P-24) y tres ajustes más para las rechazadas: dedos que se atraviesan (D-I8-34), puños que se abren (D-I8-35) y muñeca que se corre (D-I8-36).
  - 64 de las 137 palabras con mal video usan ahora otro tramo donde el rótulo muestra la seña. GAME se añadió a `referencias.json`.
- **Evidencia:**

  | Lotes | Cantidad | Intentos | Activadas | Sin ninguna falla |
  |---|---|---|---|---|
  | Solver | 33 | 660 | 468 | 374 |
  | Malla o retarget | 18 | 347 | 238 | 198 |
  | Contacto | 7 | 135 | 95 | 37 |
  | Extracción | 11 | 220 | 147 | 47 |
  | Referencia, con otro tramo o clip rehecho | 6 | 113 | 64 | 47 |
  | Clips que estaban cortados (D-I8-33) | 4 | 67 | 17 | 11 |
  | Segunda vuelta | 9 | 167 | 88 | 70 |
  | Tercera vuelta | 4 | 71 | 37 | 30 |
  | Cuarta vuelta | 14 | 267 | 89 | 46 |
  | **Total** | **106** | **2 047** | **1 243** | **860** |

  | Las 1 951 palabras (peor avatar en los conteos; Woman en las medianas) | Antes | Ahora |
  |---|---|---|
  | Error de las yemas, mediana / p90 de cada palabra (palmas) | 0,188 / 0,379 | 0,080 / 0,20 |
  | Distancia en los contactos con la cara (cm; límite, 2,5) | 4,0 | 3,3 |
  | Recorrido de la muñeca frente al video | 0,94 | 0,965 |
  | Temblor en pausa / desfase (cuadros) | 0,061 / 0,33 | 0,041 / 0,05 |
  | Fallan la forma, mediana / p90 | 1 096 / 1 109 | 243 / 265 |
  | Fallan el contacto con la cara / entre manos | 369 / 119 | 266 / 78 |
  | Fallan dedos / tamaño / lugar / mano en el cuerpo | 250 / 79 / 69 / 29 | 174 / 41 / 26 / 16 |
  | Sin ninguna falla medida | 403 | 1 241 |
  | M2 reconoce, de 168 (Woman / Man) | 65 / 68 | 75 / 76 |

  | Primera causa de las 732 ROJA | Palabras |
  |---|---|
  | Referencia | 124 |
  | Extracción | 162 |
  | Solver | 135 |
  | Malla o retarget | 86 |
  | Contacto | 225 |

  - En las activadas, el error de las yemas baja de 0,203 a 0,064 (Woman).
  - 15 palabras fallan ahora una medida que antes pasaban: APP, CANDY, CLEAN, CONFLICT, FAST, HIGHLIGHTER, HIKE, JOGGERS, LAB, MAD, MOUNTAIN, ORNAMENT, SHELF, SHOW ME y TOY. Todas mostraban otra seña y ahora usan otro tramo (D-I8-28, punto 5).
  - Sin activar: 97 porque a la vista empeoran, 174 por una medida y 3 sin clip nuevo.
  - En imagen: la lámina de cada palabra que cumplía la regla, con el video, lo de antes y lo nuevo en tres instantes, y lo nuevo a 40° de lado.
- **Archivos (SHA-256):** `private/i8/activos.json` `138088ee…1ee4` · `i8/palabras/ajustadas.json` `3e3a8b3f…2343` · `fidelidad_medida.json` `468c6bdb…8d41` · `lotes.json` `cc10f0f8…ff4b`. Sin cambios: `letras/clips_i8.json` `9750baa2…9519`,
  `avatar_asl_mujer.glb` `660a4cf7…3587`, `avatar_asl_hombre.glb` `53e16950…4a26a`, los 2 599 privados y los 297 de la release. Los 1 243 clips coinciden con el hash de `lotes.json`.
- **Pruebas:** typecheck pasa · `pnpm -r test` 522 pasan, 3 omitidas (las de T01; en T10, 497) · API 20 y analizador 5 · `--autoprueba` detecta los cuatro errores en los dos avatares · `--contraste` 0 mm entre el banco y la app ·
  `pnpm audit:spelling` da solo las dos líneas de P-18 · E2E completa, con avatares activos y públicos: 180 pasan y 3 se omiten (igual que en T10). La primera corrida falló en una prueba, con los dos juegos de avatares: `lookup.spec.ts` esperaba "Low accuracy" en THANK YOU,
  que ya no lo lleva porque el lote 12 le devolvió el contacto con el mentón (de 4,0 y 3,2 cm a 0,1; visto en la lámina). Ahora exige "Not reviewed yet" y que "Low accuracy" no salga. Nuevas: `codo.test.ts` y `ajuste_mano.test.ts`.
- **Errores propios, corregidos:**
  - **`pnpm -r test` falló en los commits intermedios, desde el lote 1 (`f602dcf`) hasta el 106.** La prueba de privacidad del banco (`privado.test.ts`) rechazaba `lotes.json`, porque guardaba la forma como lista de pares de números, igual que unos landmarks. Entre lotes solo corrí las
    pruebas del ajuste y no lo vi hasta el cierre. Eran cifras de error, no datos de nadie. Se cambió el formato, no la prueba (`14e65d6`).
  - WASHINGTON DC, que es de control, entró por error en el lote 29. `comprobar` lo detectó antes del commit: se sacó, se volvieron a medir los lotes 29 y 30 y `lotes.mjs` ya no admite palabras de control.
- **No cubierto y riesgos:**
  - **La medida que más mejora es la que el ajuste persigue.** El error de las yemas se mide contra los mismos puntos del video a los que se ajusta la mano, así que no prueba por sí solo que la seña esté bien. Las señales más independientes suben menos: M2, de 65 a 75 y de 68 a 76.
  - Los ajustes se eligieron con palabras que después entraron en los lotes: 60 de la primera vuelta, 30 de la segunda, 90 de la tercera y 60 de la cuarta. Su resultado es optimista.
  - Los umbrales de U2 no cambiaron, pero la regla de activación se completó durante la tarea (D-I8-31 a D-I8-33), viendo resultados. Cada decisión dice qué se había visto antes de escribirla.
  - El ojo que revisó es el mío, no domino ASL y miré tres instantes por palabra (P-22). El recorrido entre esos instantes solo está medido.
  - Los lotes 60, 88, 92 y 106 tienen 7, 7, 11 y 7 palabras: eran las últimas de su causa.
  - APARTMENT, CRIB y GOOD AFTERNOON siguen enseñando la seña británica, con "Low accuracy" (P-21).
  - Sin smoke ni build: `https://localhost` sigue con la versión anterior (P-06).
- **Siguiente paso exacto:** T12. Lo que queda ya no se arregla repitiendo estos ajustes. Por orden de alcance: (1) yemas juntas que quedan abiertas, como MONEY, SHOP, SOFT y ERRANDS: hace falta una señal de contacto que no salga de la profundidad de los landmarks; (2) antebrazo o mano
  hundidos en el pecho o el pelo, como GOOD, MOTHER, ROAD y MALL: medir también el antebrazo en `hundida`; (3) contacto con la cara o entre manos, primera causa de 225 ROJA, muchas ya ajustadas. Antes conviene leer P-23 y P-25.

## T12 / Fase 4 — Palabras: 120 lotes (2026-12-24, `db3d49f` → commit de T12)

- **Resultado:** cumple "Listo cuando": 120 lotes cerrados (107 a 226), sin cambios en las 20 palabras de control. Las palabras pasan de 1 219 AMARILLA y 732 ROJA a **1 490 AMARILLA y 461 ROJA**; ninguna pasa de AMARILLA a ROJA. Se activaron 879 palabras distintas, 438 por
  primera vez; ya hay 1 681. No es "sin trabajo restante": de las 461 ROJA, 281 están ajustadas y todavía fallan algo, 115 se probaron sin activarse, 48 no se probaron porque su video no sirve y 17 son de control.
- **Cambios:** nueve ajustes nuevos, cada uno con su decisión en `DECISION_LOG.md`. Solo los usan las palabras de los lotes.
  - **Contacto con la cara:** la yema llega a la piel de cada avatar (paso `skin`, D-I8-37 y D-I8-38) y el contacto puede ser más lento o a medias (D-I8-43).
  - **Contacto entre manos:** las manos se tocan donde se tocan en el video (`hands`, D-I8-39).
  - **Forma:** la mano de las AMARILLA que nunca se habían ajustado (D-I8-40, responde P-25) y, en las rechazadas, solo el 75 o el 50 % del ajuste (D-I8-42).
  - **Movimiento:** una mano ya no aparece de golpe ni sube sin que el video la muestre (`entry`, D-I8-44; brazo entero, D-I8-46). La mano queda a la altura del tronco que muestra el video (`high`, D-I8-45).
  - Descartados con medidas: dedos que "se ven estirados" (D-I8-38) y contacto sin vaivén (D-I8-41).
  - `lotes.mjs`: una orden por ajuste, `retirar`, y dos avisos nuevos en `comprobar`: activadas que no muestran el clip de su lote y palabras que pasan a ROJA.
  - 15 palabras más con mal video usan otro tramo que sí muestra su seña. CRIB ya no enseña la británica.
- **Evidencia:**

  | Ajuste | Lotes | Cantidad | Intentos | Activadas | Sin ninguna falla | Rechazadas a la vista |
  |---|---|---|---|---|---|---|
  | Quinta: piel de la cara | 107–116 | 10 | 183 | 107 | 87 | 8 |
  | Sexta: piel, en las nunca activadas | 117–124 | 8 | 145 | 48 | 41 | 18 |
  | Séptima: las dos manos | 125–127, 210 | 4 | 53 | 39 | 30 | 0 |
  | Octava: AMARILLA sin ajustar | 128–135, 150–160 | 19 | 364 | 244 | 244 | 26 |
  | Novena: parte del ajuste | 136–149, 161–164 | 18 | 340 | 108 | 72 | 76 |
  | Décima: contacto más lento o a medias | 165–172 | 8 | 156 | 40 | 28 | 15 |
  | Undécima: entradas de golpe | 173–189 | 17 | 329 | 254 | 215 | 5 |
  | Duodécima: altura de la mano | 190–206, 211–226 | 33 | 647 | 176 | 142 | 7 |
  | Decimotercera: brazo que no está | 207–209 | 3 | 51 | 44 | 35 | 0 |
  | **Total** | | **120** | **2 268** | **1 060** | **894** | **155** |

  | Las 1 951 palabras (peor avatar en los conteos; Woman / Man en las medianas) | Antes | Ahora |
  |---|---|---|
  | Error de las yemas, mediana (palmas) | 0,080 / 0,082 | 0,070 / 0,072 |
  | Error de las yemas, p90 de cada palabra | 0,201 / 0,200 | 0,172 / 0,172 |
  | Distancia en los contactos con la cara (cm; límite, 2,5) | 3,3 / 0,4 | 1,5 / 0,2 |
  | Distancia en los contactos entre manos (cm) | 0,3 / 0,1 | 0,1 / 0,1 |
  | Lugar de la mano (anchos de hombro) | 0,062 / 0,097 | 0,057 / 0,088 |
  | Recorrido de la muñeca frente al video | 0,965 / 0,942 | 0,976 / 0,952 |
  | Temblor en pausa / desfase, en Woman (cuadros) | 0,041 / 0,054 | 0,038 / 0,015 |
  | Fallan la forma, mediana / p90 | 243 / 265 | 140 / 172 |
  | Fallan el contacto con la cara / entre manos | 266 / 78 | 104 / 31 |
  | Fallan dedos / tamaño / lugar / mano en el cuerpo | 174 / 41 / 26 / 16 | 169 / 23 / 10 / 12 |
  | Sin ninguna falla medida | 1 241 | 1 504 |
  | Con mal video | 74 | 59 |
  | M2 reconoce, de 168 (Woman / Man) | 75 / 76 | 78 / 77 |

  | Primera causa de las ROJA | Antes | Ahora |
  |---|---|---|
  | Referencia | 124 | 83 |
  | Extracción | 162 | 162 |
  | Solver | 135 | 78 |
  | Malla o retarget | 86 | 49 |
  | Contacto | 225 | 89 |

  - En las 879 activadas, el error de las yemas baja de 0,104 a 0,068 y la distancia a la cara, de 4,0 a 1,5 cm (Woman).
  - HAMBURGER, LBJ y NON FICTION fallan ahora `dedos`, que antes pasaban. Mostraban otra seña y ahora usan su tramo; los dedos son una falsa alarma del puño (P-26).
  - En imagen: la lámina de cada palabra que cumplía la regla, y tiras de movimiento de 18 palabras. 16 siguen al video; CONGRESS levantaba una segunda mano que no existe, y de ahí salió D-I8-46; SHELF deja la mano más alta que el video (P-27).
- **Archivos (SHA-256):** `private/i8/activos.json` `bd6acd93…74eb` · `i8/palabras/ajustadas.json` `ccd2a5c0…6a83` · `ajustadas_antes.json` `8e9e115f…16b9` · `fidelidad_medida.json` `83e1be3b…0b98` · `lotes.json` `08174884…aa68`. Sin cambios: `letras/clips_i8.json`
  `9750baa2…9519`, `avatar_asl_mujer.glb` `660a4cf7…3587`, `avatar_asl_hombre.glb` `53e16950…4a26a`, los 2 599 privados y los 297 de la release. Los 1 681 clips que muestra la app coinciden con el hash de `lotes.json`.
- **Pruebas:** typecheck pasa · `pnpm -r test` 576 pasan, 3 omitidas (las de T01; en T11, 522) · API 20 y analizador 5 · `--autoprueba` detecta los cuatro errores en los dos avatares · `--contraste` 0 mm entre el banco y la app · `pnpm audit:spelling` da solo las dos líneas de P-18 ·
  E2E completa, con avatares activos y públicos: 180 pasan y 3 se omiten (igual que en T11). La primera corrida falló en una prueba, `avatar_visible.spec.ts` (encuadre de Man): era un defecto de T12, no de la prueba (abajo). Las dos siguientes las detuve yo a medias porque el estado
  iba a cambiar. Nuevas: `skin`, `hands`, `entry` y `high` en `packages/asl-core/test/`; `piel` y `manos` en `apps/web/audit/`; `supuestas` en `apps/web/src/lib/`; y tres casos en `ajuste_mano.test.ts`.
- **Errores propios, corregidos:**
  - **La mano ajustada de HELLO rompió la prueba del encuadre y no lo vi hasta el cierre.** Desde el lote 156, Man ocupaba 24,98 % del lienzo en la seña de ejemplo y se pide más de 25 %. No toqué la prueba: HELLO volvió a su clip de antes, con las yemas a 0,13 y no a 0,05 (P-29).
  - **BEFORE figuró como activada desde el lote 155 y la app seguía con el clip viejo.** `cerrar` usó la palabra visible y el manifiesto pide el nombre del clip (PAST). Lo encontró la comparación de hashes del cierre; ahora la hace `comprobar`.
  - **Desde el lote 173, `FIDELIDAD.md` dio por ROJA a palabras correctas, 36 al final.** Al reactivar una palabra que T11 había pasado a otro tramo, se perdía su procedencia y heredaba el defecto del video viejo. Comprobé las 41 afectadas una por una. Los commits intermedios
    dicen de más en ROJA.
  - El primer diseño de `high` daba mejores números y ponía la mano sobre la barba de Man: se rehízo. El contacto con el mentón usaba un punto equivocado de la malla de la cara (129 en vez de 128).
  - `lotes.json` volvió a guardar pares de cifras que la prueba de privacidad toma por landmarks. Se cambió el formato, no la prueba (`c5e62b2`).
  - Una tarea de cierre de lotes llegó a su límite de 2 h y se detuvo; se retomó desde el último lote cerrado.
- **No cubierto y riesgos:**
  - **AMARILLA no quiere decir correcta.** Los ajustes persiguen las mismas medidas que más mejoran. M2, más independiente, casi no se mueve: de 75 a 78 y de 76 a 77.
  - El ojo que revisó es el mío, no domino ASL y miré tres instantes por palabra (P-22). Solo 18 se vieron en movimiento.
  - Algunas palabras entraron en varias vueltas (hasta cuatro activaciones, contando T11). Cada una se comparó con la versión anterior, no con la primera.
  - Los lotes 116, 124, 127, 149, 160, 164, 189, 209, 210 y 226 tienen menos de 15 palabras: eran las últimas de su causa.
  - Defectos que el banco no mide: mano demasiado alzada, mano girada y brazo fantasma (P-27). En Man, la mano queda algo más baja sobre el pecho (P-28).
  - Sin smoke ni build: `https://localhost` sigue con la versión anterior (P-06).
- **Siguiente paso exacto:** T13. Repetir estos ajustes rinde poco: el último lote activó 1 de 7. Por orden: (1) 74 activadas que siguen lejos de la cara y 14 con las manos separadas; (2) decidir P-23, que deja fuera palabras que ya se tocarían, como HOUSE, SHARE y DECORATE; (3) dedos que se
  atraviesan, lo único que frena a unas 10 (COW, ALARM, BOOTS, AREA); (4) saltos que no bajan, como CANDY, MOUNTAIN y WORRY. BIRTHDAY, que es de control, también levanta un brazo que el video no muestra.

## T13. Palabras: lotes, sesión 3 — PARCIAL (2026-12-24)

- **Motivo:** rendimiento decreciente, detenida por decisión de la persona tras dos lotes seguidos con 2 activadas o menos.
- **Resultado:** 4 lotes (227 a 230), 75 palabras, 7 activadas. ROJA pasa de 461 a 458 y AMARILLA de 1 490 a 1 493. AMARILLA no quiere decir correcta.
- **Decisiones:** D-I8-50 y D-I8-51. Las respuestas de la persona a P-20 a P-29 están en `i8/PENDIENTES.md`; P-30 queda sin decidir.
- **Archivos (SHA-256):** `private/i8/activos.json` `82751c82…` · `i8/palabras/ajustadas.json` `6b8540c6…` · `fidelidad_medida.json` `9094f1fe…` · `lotes.json` `5bb461d5…`. Privados originales y release, sin cambios.
- **Pruebas:** typecheck, unitarias (584 y 3 omitidas), API 20, analizador 5, E2E 180 y 3 omitidas, `--autoprueba` y `--contraste`: pasan.
- **Siguiente paso exacto:** T14.

## T14 / Fase 4 — Palabras: cierre (2026-12-24, `defd007` → commit de T14)

- **Resultado:** cumple "Listo cuando". Words muestra 1 916 palabras: **440 ROJA, 1 445 AMARILLA y 31 deletreadas**. Otros 35 títulos de capítulo ya no salen. AMARILLA no quiere decir correcta: solo que ninguna medida automática falla.
- **De dónde sale cada cambio.** Ningún clip cambió, salvo el de HELLO:

  | Paso | ROJA | AMARILLA | Deletreadas | Títulos fuera |
  |---|---|---|---|---|
  | Al empezar (1 951 palabras) | 458 | 1 493 | — | — |
  | P-26 y P-27: `dedos` corregida, `salto` y `brazo_de_mas` | 433 | 1 518 | — | — |
  | P-28: zona y contacto en Man | 442 | 1 509 | — | — |
  | P-21: sin una seña válida | 382 | 1 503 | 31 | 35 |
  | Comprobación independiente de 60 AMARILLA | **440** | **1 445** | **31** | **35** |

  - **P-26 y P-27 (D-I8-52):** 201 palabras cambian por la medida y ninguna por el avatar: 113 dejan de ser ROJA y 88 pasan a serlo.
  - **P-28 (D-I8-53):** se juzga en Man donde ASL-LEX dice que la seña va en la cara, el cuello o el pecho: 349 palabras, 275 medibles. `zona` falla en 12 y `contacto_cuerpo` en 3; 9 palabras pasan a ROJA solo por esto.
  - **P-29 (D-I8-54):** 11 % de aire en Man (25,57 % del lienzo). La HELLO ajustada cumple sola el criterio y está activa.
  - **P-21 (D-I8-55):** APARTMENT y GOOD AFTERNOON ya no enseñan la seña británica. Seis palabras más, como COMPUTER, mostraban la oración entera del video.
  - **Las 60 (D-I8-57): pasan 2, el 3,3 %** (IC 95 %, de 0,9 a 11,4). Buena parte es error de MediaPipe al leer un dibujo: en 20 de 30 palabras ya pasa del límite con la mano en su sitio. Sin contar MediaPipe fallan 25 (42 %).
  - **P-22 y P-23:** lista de 263 palabras en `revision_p22.json`, con 66 "por poco" (D-I8-56), y una página local para revisarlas a ciegas.
  - **P-24:** 53 palabras activadas con la regla aparte: 50 AMARILLA y 3 ROJA.
- **Por qué son ROJA** (una palabra puede tener varios motivos): forma de la mano o dedos, 163; saltos, 132; contacto con la cara, 95; comprobación independiente, 58; clip cortado, 24; contacto entre manos, 23; recorrido, 22; zona en Man, 12; brazo que el video no muestra, 11; mano dentro del cuerpo, 11;
  lugar, 10; contacto con cuello o pecho en Man, 3; desfase, 2. De las 95 de la cara, muchas son falsas alarmas (P-30, sin decidir).
- **Decisiones:** D-I8-52 a D-I8-57. Todos los límites se escribieron antes de medir.
- **Archivos (SHA-256):** `private/i8/activos.json` `6d86fbea…0c0e` · `i8/palabras/ajustadas.json` `2859e5eb…a443` · `fidelidad_medida.json` `32e21645…cfca` · `lotes.json` `5683838c…704c`. Sin cambios: `letras/clips_i8.json` `9750baa2…9519`, `avatar_asl_mujer.glb` `660a4cf7…3587`,
  `avatar_asl_hombre.glb` `53e16950…4a26a`, los 2 599 privados y los 297 de la release.
- **Pruebas:** typecheck pasa · `pnpm -r test`: 627 pasan y 3 omitidas (las de siempre) · API 20 y analizador 5 · E2E completa, con avatares activos y públicos: 182 pasan y 3 se omiten; incluye la nueva de P-21 en `lookup.spec.ts` · `--autoprueba` detecta los errores a propósito, los de siempre y los tres nuevos, en los
  dos avatares · `--contraste` 0 mm entre el banco y la app · `pnpm audit:spelling` da solo las dos líneas de P-18 · `--todo` dos veces, sin ninguna diferencia. Frente a `defd007`: cambia un solo clip (HELLO) y, con el mismo clip, solo cambian los valores de `dedos`; las letras, nada. `lotes.mjs comprobar` no
  sirve aquí: cuenta como cambio las columnas de las medidas nuevas. Nuevas: `zonas.test.ts` y `revision.test.ts` en `apps/web/audit/`, `noSign.test.ts` en `apps/web/src/lib/`, y casos en `proyeccion`, `fidelity`, `controller` y `text`. Respaldo de `private/i8`: `private_i8_20261224-161623/`, 3 142 archivos,
  verificado por hash.
- **Errores propios, corregidos:**
  - **El límite de MediaPipe para las 60 estaba mal fundado.** Lo saqué del ruido en videos reales sin medir antes el de leer un dibujo. No lo cambié al ver el resultado: medí ese ruido y lo dejé escrito (P-32).
  - El primer conteo de P-24 daba 414 palabras. Contaba todas las de esos lotes y no solo las de clip rehecho, que son 53. Ahora tiene prueba.
  - El campo de los títulos se llamaba como el título de un video y la prueba de privacidad lo rechazó. Cambié el nombre, no la prueba.
  - En D-I8-53, el error a propósito y el caso sin ASL-LEX no salieron como estaba escrito. Los límites no cambiaron.
- **No cubierto y riesgos:**
  - **1 445 AMARILLA sin comprobar.** La prueba de las 60 sugiere que muchas tienen defectos que el banco no ve, y no dice cuáles.
  - El ojo sigue siendo el mío y no domino ASL. Falta la revisión humana de P-22.
  - En 1 069 palabras no se sabe dónde va la seña y P-28 no las juzga. En Woman, 29 de 275 también se salen de la zona y solo se informa (P-31).
  - No hubo build ni smoke: `https://localhost` sigue con la versión anterior.
- **Siguiente paso exacto:** T15 (auditoría de los avatares, Fase 5). Antes conviene que la persona empiece la revisión de P-22 y decida P-30, P-31 y P-32.

## Decisiones P-30, P-31 y P-32 — después de T14 (2026-12-24, `a3514ac` → commit de esta entrada)

- **Resultado:** 1 038 ROJA, 847 AMARILLA y 31 deletreadas (antes 440, 1 445 y 31). Ningún clip, avatar ni modelo cambió; solo los estados. Las 26 letras siguen AMARILLA.
- **P-30 (D-I8-58), no se adopta:** falsas alarmas de 10 a 9, errores no detectados de 1 a 4, sobre 34 palabras claras de 40. `contacto_cara` sigue igual.
- **P-31 (D-I8-59):** Woman usa la regla de Man; `zona_video` es provisional; la página de revisión tiene el campo "zona correcta".
- **P-32 (D-I8-60):** recorrido, temblor e imagen a ciegas en todas las AMARILLA. MediaPipe no es fiable sobre el avatar y solo informa. La revisión empieza por las 25 que fallan sin él.
- **Archivos nuevos:** `docs/audit/{contacto_40,contacto_40_resultado,imagen_ciega,imagen_ciega_juicios,mediapipe_avatar}.json`, `tools/audit/p32.mjs`, `tools/audit/ciego_todas.py`, `tools/audit/ruido_mediapipe.py`, `apps/web/audit/{ciego_todas,ruido_mediapipe,ver_zona_video}.ts`.
- **Pruebas:** typecheck · unitarias de JS (3 omitidas, como antes) · 20 de la API y 5 del analizador · `--autoprueba` completa · `--contraste` 0 mm · `audit:spelling` da solo las dos líneas de P-18 · hashes de la release y de los dos GLB sin cambios.
- **E2E:** la primera corrida dio 180 pasan, 3 omitidas y 2 fallan. Las dos son la misma prueba, en los dos grupos de avatares: esperaba "Not reviewed yet" en THANK YOU, que ahora es ROJA por el recorrido. Ahora comprueba el aviso del estado registrado.
- **Errores propios, corregidos:** al pasar los juicios de las láminas 56 a 59 copié mal cuatro filas, solo entre 0 y 1; se corrigieron antes de guardar y de abrir la mezcla.
- **Riesgos:** la imagen a ciegas distingue poco (6 de 48 controles frente a 83 de 930; puede ser azar). `contacto_cara` sigue con falsas alarmas. Hay ROJA que podrían estar bien y AMARILLA con defectos: solo lo resuelve la revisión de P-22.
- **Respaldo de `private/i8`:** `private_i8_20261224-192305/`, 3 142 archivos, verificado por hash.
- **Siguiente paso exacto:** T17 a T20, autorizadas por la persona. T15 y T16 quedan para después.

## T17 / Fase 6 — Zoom de manos: cámara, vistas y encuadre (2026-12-24, `b6ed20e` → commit de T17)

- **Resultado:** cumple "Listo cuando". Cubre los puntos 1, 2, 3 y 5 de la Fase 6, H7 y H8. El comparador y el rendimiento (puntos 4 y 6) son T18.
- **Cambios:**
  - **Cámara propia** (`avatar/handCamera.ts`, `lib/handView.ts`, `HandZoomControls.tsx`): girar, acercar y desplazar con ratón, táctil, teclado y botones; vistas Front, Side, Palm, Back y Top desde la orientación de la mano; "Follow hand" vuelve al encuadre automático.
  - **Encuadre:** la mano que seña, o las dos si la seña las usa, con todas las yemas y la muñeca dentro. La etiqueta del recuadro pasa debajo, porque tapaba dedos. El recuadro se ajusta si cambia el ancho.
  - **Reproducción:** paso de un cuadro (botones, `,` y `.`) y velocidades 1,25× y 1,5×. Sigue el paso por keyframes.
  - **Woman ↔ Man** conserva tiempo, velocidad, pausa, vista del zoom y giro de la cámara del cuerpo. El reloj espera a que cargue el avatar. Si se cambia dos veces seguidas gana la última elección: antes el lienzo podía quedar vacío.
  - **H8:** con los GLB públicos la mano se recorta de la malla del cuerpo. Ningún GLB cambió.
- **Evidencia:**
  - Encuadre (`encuadre.mjs --completo`): 0 de 64 347 120 cuadros con algo fuera. Antes (`--antes`, solo de frente): 4 663 981 de 12 869 424 (36 %).
  - Letras dobles en el recuadro: 0,295 palmas o más (límite 0,25). J y Z conservan entre el 85 % y el 93 % del trazo.
  - Imágenes miradas de la app: HOUSE y MORE, la palabra con que abre Words, y un deletreo con los avatares activos y los públicos.
- **Decisiones:** D-I8-61, escrita antes de medir. Pendientes nuevos: P-33 y P-34.
- **Archivos (SHA-256), sin cambios:** `avatar_asl_mujer.glb` `660a4cf7…3587` · `avatar_asl_hombre.glb` `53e16950…4a26a` · `woman_comic.glb` `8ab0bbaf…05e0` · `man_comic.glb` `eaa40216…2538` · `i8/activos.json` `6d86fbea…0c0e` · `letras/clips_i8.json` `9750baa2…9519` · `i8/palabras/ajustadas.json` `2859e5eb…a443`. También intactos los privados originales y la release.
- **Pruebas:** typecheck · unitarias 648 y 3 omitidas · API 20 · analizador 5 · E2E 214 y 3 omitidas (las de siempre), con avatares activos y públicos · `--contraste` 0 mm · `audit:spelling` da solo las dos líneas de P-18. Nuevas: `zoom.spec.ts`, `handCamera.test.ts`, `zoom_publico.test.ts`, y `/words`, `/spelling` y `/spelling/words` en la revisión de accesibilidad.
- **Errores propios, corregidos:**
  - La primera versión casi anulaba el corrimiento de la LL en Man (0,09 palmas). Lo detectó `audit:spelling`; no se tocó el límite.
  - La mano recortada de los GLB públicos se estiraba, porque sus pesos son enteros normalizados. Lo detectó la prueba nueva.
  - La tapa de la muñeca se veía como un abanico en Palm. Solo se notó al mirar la imagen.
- **No cubierto y riesgos:**
  - No probado en un teléfono real: el táctil se simula en Chromium. Tampoco se midieron fps ni memoria (T18).
  - En 32 palabras el zoom enseña una mano y ASL-LEX dice dos (P-33).
  - El lienzo del cuerpo sigue sin ajustarse si cambia el ancho de la ventana, como antes.
  - No hubo build ni smoke: `https://localhost` sigue con la versión anterior.
- **Siguiente paso exacto:** T18.

## T18 / Fase 6 — Comparador con el video, material privado y memoria (2026-12-24, `df1eb45` → commit de T18)

- **Resultado:** cumple "Listo cuando", con la decisión P-02 (los clips sí van en el build local). Con T17 cierra la Fase 6, salvo los fps con GPU (P-35).
- **Cambios:**
  - **Comparador** (`ReferenceVideo.tsx`, `lib/referenceVideo.ts`, su worker y `lib/mp4.ts`): los cuadros se decodifican con WebCodecs y el bucle del reproductor pide el de `s.t` en el mismo dibujo que el cuerpo y el zoom.
  - **Material privado** (`apps/web/localReference.ts`, `infra/Caddyfile`, `infra/compose.mjs`): todo cuelga de `/avatars/private/` y solo se sirve a esta máquina. La red entra por otra puerta de Caddy (8443). `pnpm build:public` copia solo lo que está en git.
  - **Memoria** (`avatar/release.ts`): se liberan el modelo y los lienzos 3D al cambiar de seña o de avatar.
- **Evidencia:** la tabla de resultado de D-I8-62. Copia del sitio con Caddy en un contenedor propio: por la puerta local, 1 916 palabras y el video abre; por la de red, 205 palabras, sin botón y todo lo privado en 404.
- **Memoria antes y después** (30 señas): sin forzar la recogida de basura había hasta 8 lienzos 3D vivos, y ahora 2. Recogiéndola, el código anterior ya cumplía (+2,7 % en procesos).
- **Archivos (SHA-256), sin cambios:** `avatar_asl_mujer.glb` `660a4cf7…3587` · `avatar_asl_hombre.glb` `53e16950…4a26a` · `woman_comic.glb` `8ab0bbaf…05e0` · `man_comic.glb` `eaa40216…2538` · `i8/activos.json` `6d86fbea…0c0e` · `letras/clips_i8.json` `9750baa2…9519` · `i8/palabras/ajustadas.json` `2859e5eb…a443`. `private/i8` igual a su respaldo y release verificada con `CHECKSUMS.sha256`.
- **Pruebas:** typecheck · unitarias 709 y 3 omitidas · API 20 · analizador 5 · `--contraste` 0 mm · `encuadre.mjs` 0 fuera · `audit:spelling` solo las dos líneas de P-18. Nuevas: `compare.spec.ts`, `localReference.test.ts`, `mp4.test.ts` y `referenceVideo.test.ts`.
- **E2E:** la corrida completa dio 233 pasan, 3 omitidas y 1 falla, de `compare.spec.ts`. Corregida la prueba, ese archivo repetido entero da 20 de 20. No se repitió el resto porque no cambió nada de la app.
- **Errores propios, corregidos:**
  - En la prueba de sincronía, un control extra (el avatar a menos de 2 cm de su recorrido en pausa) no contaba con que el brazo va en arco: al bajar la mano 21 cm entre dos cuadros se aparta 2,2. Ahora el margen es un cuarto del paso. El criterio de 1 cuadro no cambió.
  - El índice de videos dejaba fuera 71 palabras rehechas y la letra C. Ahora una prueba exige que no falte ninguna.
  - La primera versión de `memoria.mjs` veía una fuga de 6 MB por seña que era de Playwright, no de la app.
  - Abrir el video tardaba 30 s sin GPU, porque el color se convertía en el proceso de la GPU. Ahora lo hace la CPU.
- **No cubierto y riesgos:** fps con GPU (P-35); una medición intermedia de memoria con +13,8 % que no se repitió; el proceso de la GPU crece unos 0,25 MB por seña al dibujar sin GPU, igual que antes; `--lan` sin probar desde otro equipo; `https://localhost` sin actualizar (P-37). Las señas no son más correctas por esto: el comparador solo ayuda a juzgarlas.
- **Siguiente paso exacto:** T19.

## T19 / Fase 7 — Modo supervisión: datos y API (2026-12-24, `d02d7e4` → commit de T19)

- **Resultado:** cumple "Listo cuando". Falta la pantalla `/review` (T20), así que la puerta de la Fase 7 sigue abierta. Ningún clip, GLB ni estado de seña cambió.
- **Cambios:**
  - **Formato** `signseal-review/1` (`packages/contracts/schemas/`): una sola definición para la API, los tipos y el respaldo.
  - **API** `/api/v1/review` (`review.py`, `review_assets.py`): fichas, ciclo, historial, estado por seña, exportar e importar. Apagada sin `SIGNSEAL_REVIEW_KEY`.
  - **Caducidad:** la API calcula los hashes de lo que se sirve y los compara al leer.
  - **Terminal:** `pnpm review:pending` y `pnpm review show|start|ask|ready|seed|export`.
  - **Red:** Caddy y Vite responden 404 en esa ruta a quien no sea esta máquina. Docker monta en la API, solo lectura, lo que sirve Caddy.
  - **Primeras fichas:** T, U, J y R, en *ready for re-review*, cargadas en `apps/api/var/signseal.db`.
- **Evidencia:** la tabla de resultado de D-I8-63. Además, con Vite, la API y los archivos reales, los hashes que calcula un cliente con lo que recibe son los mismos que da la API, y aprobar ACTOR con los dos avatares la deja VALIDADA (en una base de prueba, ya borrada).
- **Docker:** la imagen de la API se construye y responde, probada en un contenedor propio que ya no existe. `https://localhost` no se tocó.
- **Archivos (SHA-256), sin cambios:** `avatar_asl_mujer.glb` `660a4cf7…3587` · `avatar_asl_hombre.glb` `53e16950…4a26a` · `i8/activos.json` `6d86fbea…0c0e` · `letras/clips_i8.json` `9750baa2…9519` · `i8/palabras/ajustadas.json` `2859e5eb…a443`. Release verificada con `CHECKSUMS.sha256` y privados originales con `i8/registro/privados.sha256`.
- **Pruebas:** typecheck · unitarias 719 y 3 omitidas (las de siempre) · API 130 (110 nuevas, en `test_review.py`) · analizador 5 · `puertas.mjs` 474 de 474 · E2E de rutas, aislamiento, comparador, captura y privacidad: 44 de 44, con los avatares activos.
- **Errores propios, corregidos:**
  - La imagen de Docker no se construía, porque el esquema estaba copiado junto al paquete antes de instalarlo. Solo se notó al construirla.
  - Ninguna prueba detectaba un historial importado con saltos. Se vio al quitar esa regla a propósito.
- **No cubierto y riesgos:**
  - No corrí el resto de la E2E ni `pnpm build`: no cambió ninguna pantalla. La próxima E2E completa es la de T20.
  - VERDE y VALIDADA todavía no llegan a la app: la API las calcula, pero el aviso sigue saliendo de `fidelity.json`. Y `estados.mjs` conserva una VERDE puesta a mano aunque cambie el clip. Las dos cosas son de T20.
  - Un cambio en el código del avatar no caduca aprobaciones (P-39).
  - El seudónimo evita errores, no suplantaciones: hay una sola clave.
- **Siguiente paso exacto:** T20.

## T20 / Fase 7 — Modo supervisión: pantalla y ciclo de corrección (2026-12-24, `8da1db2` → commit de T20)

- **Resultado:** cumple "Listo cuando". La puerta de la Fase 7 queda parcial hasta la prueba piloto con una persona de verdad (P-41). Ningún clip, GLB ni estado de seña cambió.
- **Cambios:**
  - **Pantalla `/review`** (`apps/web/src/routes/review/`): entrada con clave, lista con filtros y avance, las tres respuestas, corrección que se guarda sola, ciclo, historial, exportar e importar, y atajos que se pueden apagar.
  - **Reproductor:** avisa de qué se está viendo (avatar, archivo, cuadro, velocidad, espejo y vista). La página firma con el hash de los bytes que recibió.
  - **De la revisión a la app:** `pnpm review approvals` escribe `docs/audit/aprobaciones.json`, y `estados.mjs` da VERDE o VALIDADA solo con el mismo clip y los mismos GLB. Una escrita a mano ya no cuenta (P-42).
  - **Guía** para la persona: `docs/GUIA_SUPERVISION.md`.
- **Evidencia:** la tabla de resultado de D-I8-64. Imágenes miradas de la app: entrada, letra T con su cambio esperando, MOTHER con una corrección abierta, y la letra R en tamaño de teléfono.
- **Archivos (SHA-256), sin cambios:** `avatar_asl_mujer.glb` `660a4cf7…3587` · `avatar_asl_hombre.glb` `53e16950…4a26a` · `i8/activos.json` `6d86fbea…0c0e` · `letras/clips_i8.json` `9750baa2…9519` · `i8/palabras/ajustadas.json` `2859e5eb…a443`. Release verificada con `CHECKSUMS.sha256` y privados originales con `i8/registro/privados.sha256`.
- **Pruebas:** typecheck · unitarias 733 y 3 omitidas · API 131 · analizador 5 · `puertas.mjs` 474 de 474 · E2E completa 247 y 3 omitidas (las de siempre). Nuevas: `review.spec.ts` (9), `draft.test.ts`, `queue.test.ts`, `aprobaciones.test.ts` y una de la API.
- **Build de producción:** `/review` probada con el build público, sin faltas a la política de contenido.
- **Errores propios, corregidos:**
  - Las fichas de una seña no se actualizaban cuando sí lo hacía su estado, y la página enseñaba un ciclo atrasado.
  - "Previous" no volvía a la seña recién juzgada, porque salía de la lista.
- **No cubierto y riesgos:**
  - No la usó ninguna persona, ni se probó con un lector de pantalla: axe y el teclado no lo sustituyen.
  - No se probó en `https://localhost`, que sigue sin actualizar (P-37).
  - Un cambio en cómo se reproduce un clip caduca la aprobación en `/review`, pero en la app solo al volver a correr `pnpm review approvals`.
  - Un cambio en el código del avatar no caduca nada (P-39).
- **Siguiente paso exacto:** T21.

## P-35 — Fluidez con la tarjeta gráfica y memoria, 5 veces (2026-12-25, `7ae791e` → commit de esta entrada)

- **Resultado:** cumple (D-I8-65). 60 cuadros por segundo en los 6 casos con la RTX 5060 Ti; las 5 corridas de memoria, dentro del límite. La app no cambió.
- **Cambios:** `tools/audit/fluidez.mjs`, `docs/audit/{fluidez_gpu,memoria_5}.json`; P-35 resuelta; P-36: no usar `--lan` hasta probarlo desde otro equipo.
- **No hecho, por decisión de la persona:** `https://localhost` sigue sin actualizar (P-37).
- **Errores propios, corregidos:** la primera versión de `fluidez.mjs` abría las palabras por un enlace que no las selecciona; ahora las elige en la lista y comprueba qué clip se ve.
- **Siguiente paso exacto:** el que decida la persona; quedan T15, T16 y T21 en adelante.

## P-37 y P-36 — `https://localhost` al día y prueba de `--lan` desde aquí (2026-12-25, `a600967` → commit de esta entrada)

- **Resultado:** el sitio local está actualizado y funciona. Por la red no sale nada privado en 314 intentos hechos desde un contenedor. Falta la prueba desde otro equipo (P-36), y la puerta de red quedó cerrada.
- **Cambio:** `infra/build-site.mjs` no vuelve a copiar ni a comprimir lo que está igual, comprime 6 archivos a la vez y no deja comprimidos a medias si se corta. Los 10 354 comprimidos se descomprimieron y son iguales a sus originales.
- **Siguiente paso exacto:** T15 y T16, autorizadas por la persona.

## T15 / Fase 5 — Auditoría de la malla de los avatares (2026-12-25, `f8523cd` → commit de T15)

- **Resultado:** cumple "Listo cuando". `docs/audit/05_AVATARES.md` lista 17 defectos (8 altos, 5 medios y 4 bajos) con lámina, causa y prioridad, y el presupuesto. No se corrigió nada: eso es T16.
- **Lo principal:** la muñeca se adelgaza hasta un hilo por el **giro** del antebrazo, no por doblarse. Woman tiene además aletas entre los dedos y rajas en el dorso, por sus pesos; Man no.
- **Cambios:** `apps/web/audit/{auditoria_malla,estudio_malla,articulaciones}.ts`, `estudio_malla.html`, `tools/audit/{malla.py,validar_glb.mjs}`, `docs/audit/avatares_t15.json`, D-I8-66, P-44 y P-45. La app, los GLB y los clips no cambiaron.
- **Evidencia:** 208 imágenes del zoom y 180 de poses extremas, miradas en láminas; 200 palabras medidas. Validador de Khronos: 0 errores y 4 avisos por GLB.
- **Archivos (SHA-256), sin cambios:** `avatar_asl_mujer.glb` `660a4cf7…3587` · `avatar_asl_hombre.glb` `53e16950…4a26a`. Nuevo: `avatares_t15.json` `41e0445f…`. Release y clips privados originales, verificados con sus listas de hashes.
- **Pruebas:** typecheck · unitarias 736 y 3 omitidas · autoprueba de la medida, las 4 detecciones. T20 anotó 733; ningún archivo de pruebas cambió desde entonces y no averigüé de dónde sale la diferencia. No corrí E2E, API ni analizador: no se tocó su código.
- **Errores propios, corregidos:**
  - Las primeras láminas del alfabeto tenían varias letras encimadas, porque el lienzo no se limpiaba entre fotos. Se rehicieron, y la autoprueba ahora lo detecta.
  - Había supuesto que la muñeca se hundía por doblarse. La medida dice que es por el giro.
- **No cubierto y riesgos:**
  - Nadie que domine ASL ha visto los defectos ni sus prioridades (P-45).
  - El reparto del giro es un ensayo del banco, sin mirar en imagen, y empeora el peor codo.
  - La causa de las líneas de los lentes en la mejilla de Man es probable, no confirmada. La medida del codo es orientativa.
  - Las láminas no están en git: se rehacen con las órdenes del informe.
- **Siguiente paso exacto:** T16, empezando por P-44 (repartir el giro de la muñeca) y los pesos de la mano de Woman.

## T16 / Fase 5 — Avatares candidatos con la malla corregida (2026-12-25, `b822ddf` → commit de T16)

- **Resultado:** parcial. Los candidatos existen, pasan el validador, se ven con `?activos=i8` y los activos no cambiaron. Una medida empeora: en Woman, PHARMACIST pasa a fallar `contacto_manos` (24,7 → 28,1 mm, con límite 25).
- **Cambios:**
  - **`tools/avatars/avatar_i8.py`** construye los candidatos a partir de los activos, sin Blender: mano de Woman, puntas y uñas, unión con la manga, puño, cuello, barba y marca de luces.
  - **App:** `?activos=i8` (`apps/web/src/lib/aslModels.ts`) con aviso en pantalla; luces suaves solo para los GLB que las piden (`tuneAslLights`).
  - **Banco:** `SIGNSEAL_AVATARES=i8` mide los candidatos aparte; `candidato.ts comparar` y `mirar`.
  - **Prueba del zoom:** `zoom.spec.ts` calculaba mal la yema con la última articulación doblada. Se corrigió la sonda; el límite no cambió.
- **Evidencia:** tabla completa en `05_AVATARES.md`, "Candidatos de T16". Lo principal, activo → candidato:
  - Muñecas bajo 0,75 en 200 palabras: Woman 106 → 0, Man 78 → 0. Palabras con piel estirada en Woman: 85 → 0.
  - Revés a la vista en 104 imágenes: Woman 92 → 27, Man 42 → 22.
  - Palabras sin fallas: Woman 1 516 → 1 525, Man 1 555 → 1 556. Las 26 letras siguen sin fallas en los dos.
  - Miradas las 208 imágenes del alfabeto, las 16 láminas antes y después, y parte de las poses extremas.
- **Archivos (SHA-256):**
  - Activos, sin cambios: `avatar_asl_mujer.glb` `660a4cf7…3587` · `avatar_asl_hombre.glb` `53e16950…4a26a`.
  - Candidatos: `avatar_asl_mujer_i8.glb` `a546ead9322609afa860ad68682d510a3927b0136148620e17d3739fc5464458` · `avatar_asl_hombre_i8.glb` `7e718d22a88211d5eda92420949026e0c21f820c5b63769fe473488c5a4ab801`.
  - Release: 296 de 296 archivos iguales. Clips privados originales: 2 599 iguales.
- **Pruebas:** typecheck · unitarias 743 y 3 omitidas (las de siempre; T15 anotó 736, 6 son nuevas y no averigüé la otra) · API 131 · analizador 5 · build privado y público (el público no lleva GLB privados) · E2E completa: 248 pasan, 3 omitidas y 1 falla. La falla es la de la prueba del zoom; tras corregirla, `zoom.spec.ts` pasa 26 de 26 y ese caso, 5 de 5. No repetí la E2E completa después de eso; sí las pruebas que toqué.
- **Descartado:** repartir el giro con el antebrazo (P-44). Empeoraba el codo más de lo permitido y la manga saltaba.
- **Errores propios, corregidos:**
  - La primera luz trasera hacía brillar la camisa de Man bajo el brazo.
  - Un ajuste de la barba movía el punto con que el controlador mide el mentón, y YEAR empezaba a fallar.
  - El paso de mano a antebrazo era tan corto que estiraba la piel de Man dentro del puño en 33 palabras.
- **No cubierto y riesgos:**
  - Nadie que domine ASL ha visto los candidatos.
  - Siguen pendientes los defectos 08, 10, 12, 13, 14, 15 y 16, y restos de 09 y 11.
  - No se probaron con tarjeta gráfica ni se midieron sus fps. Tienen 1 089 y 1 265 triángulos más que los activos.
  - `https://localhost` no se actualizó: ahí no están los candidatos.
- **Siguiente paso exacto:** que la persona los mire con `?activos=i8` y decida P-46 y P-47, antes de la prueba piloto (P-41).

## T16 / Fase 5 — Segundo intento: PHARMACIST junta las manos y el candidato no pierde nada (2026-12-25, `3cfe267` → commit de T16)

- **Resultado:** cumple los cuatro puntos de "Listo cuando". Con los candidatos, ninguna letra ni palabra visible empieza a fallar y ninguna medida falla en más señas.
- **Cómo:** se corrigió la seña, no el GLB ni el límite. En el video las manos se tocan, y en Woman quedaban separadas también con el avatar activo (24,7 mm, límite 25). Se encendió en PHARMACIST el paso `hands` (D-I8-39), que ya usan otras palabras. Criterio escrito y con commit antes de medir: D-I8-68, `25049d6`.
- **Cambios:**
  - Clips privados de I8: la entrada de PHARMACIST en `palabras/ajustadas.json` (`steps` y `hands`); la anterior quedó en `ajustadas_antes.json`. El archivo del clip es el mismo. **Cambia lo que se ve hoy en esa palabra.**
  - `candidato.ts manos <palabra>`: distancia de piel a piel y cuánto se mete una mano en la otra.
  - `lotes.json` (lote 232), `fidelidad_medida.json`, `avatares_t16.json` y `FIDELIDAD.md`, medidos de nuevo.
- **Evidencia:**
  - Banco completo, activos y candidatos: Woman 1 516 → 1 526 palabras sin fallas; Man 1 555 → 1 556; letras 26 → 26. `candidato.ts comparar`: 0 empiezan a fallar.
  - `lotes.mjs comprobar`: en los activos cambia 1 seña de 1 977, PHARMACIST.
  - Encuadre del zoom, activos y candidatos: 0 cuadros fuera.
  - Volver atrás, probado con el manifiesto anterior: salen otra vez 24,7 y 27,5 mm.
  - Miradas las imágenes de los cuatro avatares, antes y después, en tres momentos y varios ángulos.
- **Archivos (SHA-256):** GLB activos y candidatos, los mismos del primer intento. Release, 297 de 297 (el primer intento anotó 296; la lista tiene 297). Clips privados originales, 2 599 de 2 599. Khronos: 0 errores y 4 avisos por candidato.
- **Pruebas:** typecheck · unitarias 743 y 3 omitidas (las de siempre) · API 131 · analizador 5 · E2E completa: 250 pasan, 3 omitidas y 0 fallas (22 min). Cierra lo que el primer intento dejó sin repetir
- **No cubierto y riesgos:**
  - Con la versión anterior de PHARMACIST, el candidato volvería a fallar: el arreglo depende de esa entrada.
  - En la primera parte de la seña, el dedo medio derecho sigue sin llegar a la palma izquierda, y en Man queda más lejos (53 → 80 mm). PHARMACIST sigue ROJA.
  - Mi juicio a ciegas no fue del todo ciego: sabía que la versión nueva acerca las manos. No decide el resultado.
  - Lo pendiente del primer intento sigue igual: defectos 08, 10, 12 a 16 y restos de 09 y 11; sin medir con tarjeta gráfica ni en `https://localhost`; nadie que domine ASL ha visto los candidatos.
- **Siguiente paso exacto:** que la persona mire los candidatos con `?activos=i8` y conteste P-46 y P-48, antes de la prueba piloto (P-41). En la serie sigue T21.

## Se activan los avatares de T16 (2026-12-25, `a47e9f6` → este commit)

- **Decidió la persona** (P-46, D-I8-69), al ver en la F de Woman la aleta entre los dedos. Cambian los nombres a los que apuntan la app, la API, el banco y las pruebas; ningún GLB se tocó. Los anteriores se ven con `?activos=antes`.
- **Banco, solo lo visible:** letras y palabras sin fallas, Woman 1 542 → 1 552 y Man 1 581 → 1 582; ninguna empieza a fallar ni suma una falla. Estados: 1 033 ROJA (antes 1 038), 852 AMARILLA; 26 letras AMARILLA.
- **Otros:** encuadre, 0 cuadros fuera; deletreo, las mismas 2 líneas fuera (modo zurdo) que antes; Khronos, 0 errores y 4 avisos por GLB. Mirada la F, V, W, Y y S: sin aletas.
- **Pruebas:** typecheck · API 131 · E2E completa 250 pasan y 3 omitidas (241 con tres procesos y las 9 de rendimiento aparte).
- **`https://localhost` actualizado** (sirve `a546ead9…` y `7e718d22…`) y `pnpm smoke` pasa.
- **Pendiente al cerrar la sesión (se apagó el equipo):** confirmar la fluidez con la tarjeta gráfica (`fluidez.mjs` contra el build en 4173) y repetir `pnpm test` completo después de recalcular los estados.
- **No cubierto:** nadie que domine ASL ha visto los avatares. Siguen los defectos 08, 10, 12 a 16 y restos de 09 y 11; el puño se ve hueco por dentro en algunas poses (CHICKEN).
- **Siguiente paso exacto:** cerrar lo pendiente de arriba; después, la prueba piloto (P-41). T21 en adelante no está autorizada.

## Cierre de la activación de los avatares de T16 (2026-12-25, `0461308` → este commit)

- **Fluidez con la tarjeta gráfica (D-I8-65): cumple.** Mismos 6 casos (J, MOTHER y HOUSE, con Woman y Man), RTX 5060 Ti, tarjeta libre antes y después: 60 fps de mediana, p95 16,7 ms y ningún cuadro de más de 50 ms, igual que los anteriores. Números en `fluidez_gpu_t16.json`.
- **`pnpm test` repetido tras recalcular los estados:** unitarias 744 y 3 omitidas (las de siempre) · API 131 · analizador 5.
- **Tras reiniciar el equipo:** los cuatro GLB conservan su SHA-256 y `https://localhost` responde. No queda nada pendiente de D-I8-69.
- **Siguiente paso exacto:** la prueba piloto con una persona que domine ASL (P-41). T21 en adelante no está autorizada.

## M01 / Práctica manos libres — Línea base y fugas de cámara (2026-12-26, `c7fc9ba` → commit de M01)

- **Resultado:** cumple "Listo cuando". Detalle, tablas y lista de usos en `ml/estado/M01.md`.
- **Cambios:**
  - `openCamera` y `keepAwake` reciben una señal de cancelación; `useRuntime`, `CameraCheck` y `Capture` la usan (H12). `/capture` tenía la misma fuga y no estaba en la lista.
  - La ronda de 30 s de `SpeedView` cancela su reloj al salir (H13).
  - Herramientas `ml/capturas.mjs` y `ml/rendimiento.mjs`; decisiones D-ML-01 y D-ML-02.
- **Evidencia:**
  - `e2e practica_camara.spec.ts`: 10 de 14 fallaban antes, con cámaras, bloqueos o el reloj vivos después de salir; ahora pasan las 14.
  - `camera.test.ts`: 7 de 8 fallaban antes; ahora pasan.
  - `perf.people.spec.ts`, tres veces: letras 6,51 fps y 154,69 ms de mediana (`ml/rendimiento.json`), con un juego abierto en la máquina.
  - 72 capturas en `ml/registro/capturas/antes/`, fuera de git.
- **Pruebas:** antes, unitarias 745 y 3 omitidas, API 131, analizador 5 y E2E 106. Después, unitarias 753 y las mismas 3 omitidas, API 131, analizador 5 y E2E 138. Typecheck, contraste y build pasan.
- **No cubierto:** cámara real; rendimiento con la máquina libre; no se corrió la E2E completa, solo los archivos de la tarea y los que abren la cámara.
- **Siguiente paso exacto:** M02, piezas puras con pruebas.

## M02 / Práctica manos libres — Piezas puras con pruebas (2026-12-26, `0e0c90c` → commit de M02)

- **Resultado:** cumple "Listo cuando". Detalle, tabla por punto y uso de cada pieza en `ml/estado/M02.md`.
- **Cambios:**
  - En `apps/web/src/`: `lib/roi.ts`, `store/roi.ts`, `lib/openHand.ts`, `lib/hold.ts`, `lib/beats.ts`, `lib/improvement.ts` y `machines/session.ts`, con sus pruebas. Ninguna pantalla los usa todavía.
  - Decisiones en D-ML-03; las que nota la persona, en `ml/PENDIENTES.md`.
- **Evidencia:**
  - `vitest run` de los siete archivos: 426 pruebas pasan.
  - 62 errores introducidos a propósito: 58 detectados al principio y, tras cerrar los huecos de las pruebas, también los otros 4.
  - `vite build` publicable con y sin los archivos nuevos: `diff -r` no da diferencias.
  - Regla de mano abierta sobre landmarks reales: 0 de 26 letras de ASL-HG; FIVE 99 % y FINE 92 % de los cuadros (clips locales; solo se guardó el conteo).
- **Pruebas:** typecheck y contraste pasan · unitarias 1 179 y las mismas 3 omitidas · API 131 · analizador 5. E2E sin repetir: el build es idéntico.
- **No cubierto:** cámara real; los preajustes del recuadro son provisionales; la mano abierta solo se probó con pocas personas.
- **Siguiente paso exacto:** M03, fuente, colores, foca y componentes base.

## M03 / Práctica manos libres — Fuente, colores, foca y componentes base (2026-12-26, `64f26b0` → commit de M03)

- **Resultado:** cumple "Listo cuando". Detalle y tabla por punto en `ml/estado/M03.md`.
- **Cambios:**
  - Sistema visual de §6 en `styles/app.css` y en los componentes base; documentado en `docs/tokens_y_contraste.md`.
  - Foca: `favicon.svg`, PNG, `manifest.json`, `Seal.tsx` y `tools/icons/generar.mjs`. Licencia de la fuente en el build y en `ASSETS.md`.
  - H15, H16, H17 y H18 corregidos. Decisiones en D-ML-04.
  - `ml/capturas.mjs --rutas`: todas las rutas en cuatro tamaños, con detector de textos cortados.
- **Evidencia:**
  - `vite preview` con la CSP de producción: la fuente carga del mismo origen, 0 violaciones; una fuente `data:` queda bloqueada.
  - `pnpm contrast`: 43 combinaciones pasan, 22 nuevas.
  - `practica_visual.spec.ts`: 6 de 9 fallan con el código anterior; ahora pasan las 9.
  - 92 capturas, 0 cortes.
- **Pruebas:** typecheck pasa · unitarias 1 179 y las mismas 3 omitidas · API 131 · analizador 5 · builds local y publicable · E2E 61 sobre el código final; otras 104 antes del último ajuste, sin repetir.
- **No cubierto:** cámara real, la pestaña del navegador a la vista y el rendimiento (M10).
- **Siguiente paso exacto:** M04, recuadro ajustable y estados visibles.

## M04 / Práctica manos libres — Recuadro ajustable y estados visibles (2026-12-26, `ecd8258` → commit de M04)

- **Resultado:** cumple "Listo cuando". Detalle y tabla por punto en `ml/estado/M04.md`.
- **Cambios:**
  - `LettersEngine.setBox`: una mano fuera del recuadro cuenta como si no hubiera mano, con el motivo `fuera_del_recuadro`. `restart()` empieza el intento de nuevo.
  - `useHandBox.ts`, `HandBox.tsx` y `stage.ts`: ajuste con ratón, dedo o teclado, preajustes, Reset, y estados de §5.4 en `CameraStage`. La letra va dentro de la cámara.
  - Lo usan Practice letters, Letter speed, Practice words y la prueba guiada, salvo "Other hand". "Reset local data" borra también los recuadros.
  - `/dev/stage` (solo en desarrollo) y `ml/capturas.mjs --estados`. Decisiones en D-ML-05.
- **Evidencia:**
  - `practica_recuadro.spec.ts`: 15 pasan. Puntos sintéticos a 5 px de cada límite, buscados en una captura y comparados con el recuadro dibujado, en 16:9, 4:3 y vertical, con y sin espejo.
  - 12 errores introducidos a propósito: los 12 detectados.
  - 12 capturas de los estados (blanco, negro y detalle, en cuatro tamaños), miradas todas; 0 cortes.
  - `pnpm contrast`: 52 combinaciones pasan, 9 nuevas. `docs/contraste.json` estaba atrasado: regenerado.
- **Pruebas:** typecheck y build pasan · unitarias 1 216 y las mismas 3 omitidas · API 131 · analizador 5 · E2E 117 (91 y 26, en dos tandas). `/dev/stage` no aparece en el build. Archivos privados y modelos: mismas huellas.
- **No cubierto:** cámara real; preajustes sin ajustar con capturas reales; `ready`, `holding` y `paused` no salen todavía en ninguna pantalla (M06); `?roi=crop`, opcional, no se hizo.
- **Siguiente paso exacto:** M05, distribución de las pantallas de práctica.

## M05 / Práctica manos libres — Distribución de las pantallas de práctica (2026-12-26, `3d8d9ba` → commit de M05)

- **Resultado:** cumple "Listo cuando". Detalle y tabla por punto en `ml/estado/M05.md`.
- **Cambios:**
  - `PracticeLayout.tsx`: distribución de §6.4 en las cuatro prácticas y en la prueba guiada, con barra de sesión y "Show me how" en pantallas angostas.
  - `CameraStage.tsx`: escenario 3:4 con cámara vertical (H19), alto según la ventana, y la palabra dentro de la cámara. "Adjust box" pasa a la barra.
  - `SignPlayer practice`: controles plegados en "More controls" (H20). Pausa en letras, Letter speed y Word practice.
  - `ml/capturas.mjs --practica` y `--vertical`. Decisiones en D-ML-06.
- **Evidencia:**
  - `practica_distribucion.spec.ts`: 24 pasan; mide posiciones en 1440×900, 1366×768, 820×1180 y 390×844.
  - 6 errores introducidos a propósito: 5 detectados y, tras corregir la prueba, también el otro.
  - Capturas de las cuatro prácticas en los cuatro tamaños: 0 textos cortados. También con cámara vertical y de los estados intermedios.
  - `perf.people.spec.ts`, Word practice con y sin acercamiento de la mano: mismos fps; la decisión sube de 67 a unos 100 ms sin tarjeta gráfica.
- **Pruebas:** typecheck, contraste y build pasan · unitarias 1 216 y las mismas 3 omitidas · API 131 · analizador 5 · E2E 88 sobre el código final; `zoom`, `compare`, `lookup`, `spelling` y `review`, 45; con video de prueba, 11; con avatares públicos, 29. Archivos privados y modelos: mismas huellas.
- **No cubierto:** cámara y celular reales; con la mano izquierda la letra sigue tapando parte del recuadro (P-ML-08); rendimiento de letras, sin conclusión (M10).
- **Siguiente paso exacto:** M06, Practice letters manos libres.

## M06 / Práctica manos libres — Practice letters manos libres (2026-12-26, `68df179` → commit de M06)

- **Resultado:** cumple "Listo cuando". Detalle y tabla por punto en `ml/estado/M06.md`.
- **Cambios:**
  - `routes/PracticeLetters.tsx`: sesión de 10 letras que avanza sola, con pausa, segunda vuelta de las falladas y resumen. `useSession.ts` (botón, Espacio, pestaña oculta), `letterFeed.ts` (de los cuadros del motor a la sesión) y `SessionSummary.tsx`.
  - `components/LetterPracticeView.tsx`: la vista letra a letra de antes, para la prueba guiada.
  - `LettersEngine`: cada cuadro lleva su hora y el intento en que se capturó (H11).
  - `useRuntime`: aviso si la cámara se desconecta o deja de mandar imagen, en todas las pantallas.
  - `src/dev/syntheticHands.ts`: manos sintéticas solo en desarrollo, y freno en `vite.config.ts`. `ml/capturas.mjs --sesion`. Decisiones en D-ML-07.
- **Evidencia:**
  - `practica_letras.spec.ts`: 10 pasan, entre ellas 10 letras sin tocar nada, inicio con la mano abierta y pausa al ocultar la pestaña.
  - H11: 5 pruebas de `vision` fallan con el motor anterior; ahora pasan.
  - 20 errores introducidos a propósito: 18 detectados y, tras añadir dos pruebas, también los otros 2.
  - Build sin rastro de `__signsealHands`; con una fuga a propósito, se detiene.
  - 28 capturas de los 7 estados en 4 tamaños: 0 textos cortados. Las capturas y la E2E descubrieron 4 defectos de esta tarea, corregidos.
- **Pruebas:** typecheck, contraste y build pasan · unitarias 1 247 y las mismas 3 omitidas · API 131 · analizador 5 · E2E 138 sobre el código final; con avatares públicos, 29; con video de prueba, 17. Archivos privados y modelos: mismas huellas.
- **No cubierto:** cámara y manos reales; la pestaña oculta se simuló; M1 no reconoce la B, la S ni la T de `alfabeto.json`; el rendimiento de letras necesita una línea base nueva (M10).
- **Siguiente paso exacto:** M07, Letter speed.

## M07 / Práctica manos libres — Tiempos, mejora y Letter speed (2026-12-26, `ec13dff` → commit de M07)

- **Resultado:** cumple "Listo cuando". Detalle y tabla por punto en `ml/estado/M07.md`.
- **Cambios:**
  - `lib/timings.ts`: base IndexedDB `signseal-timings`, con tope de 200 por letra y modo. `lib/improvement.ts`: comparación con lo habitual y mejor marca.
  - `components/LetterSession.tsx` (antes `routes/PracticeLetters.tsx`): la misma sesión para Practice letters y Letter speed. La ronda de 30 s pasa a `SpeedRoundView.tsx`.
  - Comparación en la barra y en el resumen; "Letter times" en My progress (`LetterTimes.tsx`). Se borran desde My progress y desde Settings.
  - `SignPlayer practice`: conserva su alto al cambiar de letra; antes la página saltaba.
  - `ml/capturas.mjs --velocidad` y `--ancho`. Decisiones en D-ML-08.
- **Evidencia:**
  - `practica_tiempos.spec.ts`: 8 pasan. Una guarda tiempos, recarga, revisa la red y los borra por los dos caminos.
  - 11 errores introducidos a propósito: 9 detectados y, tras corregir dos pruebas, también los otros 2.
  - 32 capturas de Letter speed y My progress y 28 de Practice letters: 0 textos cortados. Descubrieron dos defectos, corregidos: la barra crecía en el celular y la página saltaba.
- **Pruebas:** typecheck, contraste y build pasan · unitarias 1 253 y las mismas 3 omitidas · API 131 · analizador 5 · E2E en `ml/estado/M07.md`. Archivos privados y modelos: mismas huellas.
- **No cubierto:** cámara y manos reales; sin tarjeta gráfica, el avatar atrasa al motor y alarga los tiempos.
- **Siguiente paso exacto:** M08, Practice words con metrónomo.

## M08 / Práctica manos libres — Practice words con metrónomo (2026-12-26, `0e89f93` → commit de M08)

- **Resultado:** cumple "Listo cuando". Detalle y tabla por punto en `ml/estado/M08.md`.
- **Cambios:**
  - `components/SpellSession.tsx` (antes, en `routes/PracticeSpell.tsx`): sesiones de 5 palabras que avanzan solas, a tu paso o con metrónomo (30, 60 o 106 letras por minuto), con pausa y resumen. `SpellLetters.tsx` y `SpellSummary.tsx`.
  - `lib/speller.ts`: decide cada letra y une cuadros, reloj y sesión. `lib/clicks.ts`: sonido con osciladores. El reloj es `lib/beats.ts` (M02).
  - `LettersEngine`: `follow` reemplaza a `spell`, y cada cuadro lleva su hora de captura (`at`). `asl-core` no cambia.
  - `machines/session.ts`: con metrónomo, la cuenta la lleva el metrónomo (`COUNT`), y cada sesión puede cambiar de opciones.
  - "Letter times" incluye Practice words. `ml/capturas.mjs --deletreo`. Decisiones en D-ML-09.
- **Evidencia:**
  - Antes del cambio, reproducido: en CAT rápido las letras cambiaban a los 183 y 375 ms, con el pulso a los 550; BOOK llegaba a la K con una sola O; con "reducir movimiento" el pulso no cambiaba nada.
  - `practica_palabras.spec.ts`: 13 pasan. En los tres ritmos, con el reloj de la página simulado, letra, pulso y sonido cambian a menos de un cuadro de su hora.
  - 22 errores introducidos a propósito: 16 detectados y, tras añadir o corregir pruebas, otros 5. El último mostró una línea que sobraba en `clicks.ts`; se quitó.
  - 56 capturas en cuatro tamaños: 0 textos cortados. Las capturas y la E2E descubrieron tres defectos de esta tarea, corregidos: el pulso cambiaba de sitio, la barra cambiaba de alto y una palabra de 10 letras quedaba bajo "End session".
- **Pruebas:** typecheck, contraste y build pasan · unitarias 1 307 y las mismas 3 omitidas · API 131 · analizador 5 · E2E en `ml/estado/M08.md`. Archivos privados y modelos: mismas huellas.
- **No cubierto:** cámara, manos y altavoces reales; sin tarjeta gráfica, el avatar puede dejar al motor sin cuadros y se pierden letras.
- **Siguiente paso exacto:** M09.

## M09 / Práctica manos libres — Word practice (2026-12-26, `50e8d68` → commit de M09)

- **Resultado:** cumple "Listo cuando". Detalle y tabla por punto en `ml/estado/M09.md`.
- **Cambios:**
  - `components/WordSession.tsx`: sesiones de 5 señas que avanzan solas, con pausa, repaso de las falladas y resumen (`WordSummary.tsx`). La vista de a una seña pasó a `WordPracticeView.tsx`, para la prueba guiada.
  - `lib/wordFeed.ts`: une el motor con la sesión. Decide cuándo escuchar cada seña y atiende la mano abierta solo en las esperas.
  - `WordsEngine`: cada resultado lleva su intento, lo cancelado se descarta y cada cuadro trae la hora y las manos. Los umbrales y `asl-core` no cambian.
  - `CameraStage` y `lib/stage.ts`: avisos de cara, hombros y distancia, y de cómo va la seña.
  - `dev/syntheticBody.ts`, `e2e/cuerpo.ts` y `ml/capturas.mjs --senas`: un cuerpo sintético para probar con M2 de verdad. Decisiones en D-ML-10.
- **Evidencia:**
  - `npx playwright test --project=ui practica_senas …` → las 9 nuevas pasan; la corrida completa, 175 de 177, y las 2 restantes tras actualizarlas para los estados nuevos.
  - `npx playwright test --project=people --project=legacy-people words.people privacy.people perf.people turns.people` → 20 de 20; `words.people.spec.ts` no cambió.
  - `npx playwright test --project=legacy-ui testdrive letters a11y routes` → 50 de 50.
  - 20 errores introducidos a propósito: 16 detectados y, tras reforzar las pruebas, los otros 4.
  - Capturas en cuatro tamaños: 0 textos cortados.
- **Pruebas:** typecheck, contraste y build pasan · unitarias 1 331 y las mismas 3 omitidas · API 131 · analizador 5. Archivos privados y modelos: mismas huellas.
- **No cubierto:** personas y cámara reales. Con el video de BOOK, M2 varía entre corridas iguales (3 aciertos de 8). La latencia de palabras, en una sola corrida, fue mayor que la base: medirla en M10.
- **Segundo intento (corrección):** la comprobación del ejecutor falló dos veces en `practica_distribucion`, "sesión de señas en 820×1180": la primera seña no daba acierto.
  - Causa: el cuerpo sintético de `e2e/cuerpo.ts` cambiaba de tamaño al empezar cada seña. "night" fallaba con más de 0,2 s de reposo antes. La palabra sale al azar, y por eso no fallaba siempre.
  - Evidencia: M2 fuera del navegador, 205 señas con 8 reposos de 0 a 4 s → reconocidas en los 8: 171 antes, 182 después; las 16 que usan las pruebas, todas.
  - Cambios: solo `e2e/cuerpo.ts` y una prueba nueva en `practica_senas.spec.ts`, que falla con el cuerpo anterior. La prueba que falló y el código de la app no cambian.
  - Comprobación del ejecutor, completa: unitarias pasan; E2E 143 de 143. `words.people`: 2 de 2.
- **Siguiente paso exacto:** M10, movimiento y repaso visual.

## M10 / Práctica manos libres — Movimiento y repaso visual (2026-12-26, `39cfb3c` → commit de M10)

- **Resultado:** cumple "Listo cuando". Detalle y tablas en `ml/estado/M10.md`.
- **Cambios:**
  - `lib/motion.ts` y `styles/app.css`: fundidos, paneles, acierto y carga, solo con `transform` y `opacity`.
  - `SignPlayer`: en las prácticas, el avatar quieto no se redibuja; en un equipo lento, sus dos lienzos se turnan. El alto se reserva antes de cargar.
  - Repaso de inicio, bienvenida, Spelling, Words, Look up, Progress, Settings, 404 y Test drive. Búsquedas vacías con mensaje. Decisiones en D-ML-11.
  - Defectos corregidos al mirar las capturas: "How it works" debajo del avatar en Word practice, tiempos partidos en 390 px y un texto atrasado en Words.
- **Evidencia:**
  - `perf.people.spec.ts`, tres corridas de `c7fc9ba` y tres de M10, alternadas → letras 8,45 → 25,80 fps y 114,4 → 30,1 ms; palabras 8,61 → 8,50 y 71,4 → 73,0; turnos 17,30 → 17,08 y 24,1 → 23,4. En `ml/rendimiento_m10.json`.
  - `npx playwright test --project=ui practica_movimiento` → 8 de 8; con 3 errores a propósito, los 3 detectados.
  - `node ml/capturas.mjs despues`, `--rutas`, `--sesion` y `--velocidad` → 0 textos cortados.
  - E2E: avatares activos 209 de 209, y 41 de 41 en zoom, avatares y revisión · con video de prueba 18 de 18 · avatares públicos 50 de 50.
- **Pruebas:** typecheck, contraste y build pasan · unitarias 1 332 y las mismas 3 omitidas · API 131 · analizador 5. Archivos privados y modelos: mismas huellas.
- **No cubierto:** cámara, celular y personas reales; nada se midió con tarjeta gráfica. El p95 de la decisión en palabras sube de 74 a 113 ms (5 decisiones por corrida), sin causa conocida.
- **Siguiente paso exacto:** M11.

## M11 / Práctica manos libres — Validación e informe (2026-12-26, `c55a11e` → commit de M11)

- **Resultado:** cumple "Listo cuando". Informe para la persona en `ml/INFORME.md`; detalle en `ml/estado/M11.md`.
- **Cambios:**
  - Seis defectos corregidos, tras la revisión de un subagente con contexto limpio: tiempo de una letra a pocos cuadros por segundo, letra repetida entre dos palabras, cámara encendida en la prueba guiada con cámara vertical, ronda de 30 s vacía, barra espaciadora con el foco en un enlace y Wake Lock al volver a la pestaña. En D-ML-12.
  - `perf_avatar.people.spec.ts`: esperaba un botón que M09 quitó.
  - `ml/PENDIENTES.md`: instrucciones al día, y P-ML-55 y P-ML-56 nuevas.
- **Evidencia:**
  - `pnpm test:e2e` sobre `c55a11e` → 377 pasan, 1 falla (`perf_avatar.people`), 1 no corrió, 3 omitidas.
  - Pruebas nuevas con el código sin corregir → 3 unitarias y 3 E2E fallan; corregido, pasan.
  - `npx playwright test --workers=3` con todo menos `perf*` → 372 pasan, 3 omitidas. `perf.people` y `perf_avatar.people`, solas → 9 de 9.
  - `perf.people.spec.ts`, tres corridas de `c7fc9ba` y tres finales, alternadas → letras 7,58 → 24,51 fps y 136,2 → 31,4 ms; palabras 8,59 → 8,17 y 74,9 → 76,2; turnos 16,66 → 16,92 y 32,2 → 26,5. En `ml/rendimiento_m11.json`.
- **Pruebas:** typecheck, contraste y build pasan · unitarias 1 335 y las mismas 3 omitidas · API 131 · analizador 5. Archivos privados y modelos: mismas huellas.
- **No cubierto:** cámara, celular, personas y tarjeta gráfica reales. `?roi=crop` no se hizo.
- **Siguiente paso exacto:** la persona prueba la lista de `ml/INFORME.md` y decide si pasa a `main`.

## Práctica manos libres — Cuatro decisiones de la persona (2026-12-26, sobre `c050e74`)

- **Resultado:** P-ML-01, 02, 04 y 07 resueltas y con pruebas. Criterios en D-ML-13.
- **Cambios:** `machines/session.ts` (límite más 1 s, solo si la letra ya salió), `lib/hold.ts` (`SHIFT`, contra la media de 0,5 s), `store/roi.ts`, `lib/useHandBox.ts` y `CameraStage` (pregunta por cámara), y "Start practice" en la ronda de 30 s de la prueba guiada.
- **Evidencia:**
  - Unitarias → asl-core 293 y las mismas 3 omitidas, vision 46, web 1 003. Typecheck y contraste (52) pasan.
  - `npx playwright test --project=ui --workers=4 practica letters testdrive a11y speed` → 165 de 167. Las dos que fallaron:
    - Accesibilidad de Practice words: la página quedaba desplazada y el encabezado fijo tapaba un botón. La prueba mide ahora desde arriba. Pasa.
    - Sesión de señas a 1440×900: falló en tres corridas con la máquina ocupada por otro proyecto; la última vez, con la página casi detenida. Sola, 4 de 4.
- **No cubierto:** manos y cámara reales. `SHIFT` y la posición inicial del recuadro siguen sin calibrar.
- **Siguiente paso exacto:** la persona hace la lista con cámara de `ml/INFORME.md`.

## Práctica manos libres — Letra del lado libre, pestañas y certificado (2026-12-26, sobre `cb782a7`)

- **Resultado:** P-ML-08 y P-ML-54 resueltas; Chrome confía en `https://localhost`. Criterios en D-ML-14.
- **Evidencia:**
  - `practica_distribucion -g "P-ML|sesión de palabras|practice/words"` → 25 de 25: cuatro tamaños, las dos manos, con y sin espejo. Las demás pruebas de práctica, `letters`, `testdrive`, `a11y`, `speed` y `routes` → 154 de 154.
  - Unitarias → asl-core 293 y las mismas 3 omitidas, vision 46, web 1 003. Typecheck y contraste pasan. Capturas miradas a 1366×768.
  - Chrome 159 con un perfil nuevo: con el certificado abre SignSeal; sin él, `ERR_CERT_AUTHORITY_INVALID`.
- **Trampa:** en Playwright, `page.route` con una práctica ya abierta se queda colgado. Hay que llamarlo antes de abrirla.
- **No cubierto:** cámara real, y el perfil de Chrome de la persona, que estaba abierto.

## Práctica manos libres — Mirar de cerca, cronómetro, guía y ángulos (2026-12-26, sobre `87ca77b`)

- **Resultado:** el detector mira solo alrededor del recuadro; Letter speed espera a que todo esté dibujado y lleva cronómetro; "Hide guide" y "Change angles". Criterios en D-ML-15.
- **Evidencia:**
  - Ronda real de Letter speed (MediaPipe y M1 de verdad, tarjeta gráfica, video hecho con fotos de ASL-HG, letras H, P, W, E y F), una corrida cada una: mano a distancia media, 5 de 5 antes y después; lejos, 3 de 5 antes y 5 de 5 después, también en `https://localhost`.
  - E2E de prácticas, letras, a11y, velocidad, rutas y zoom → 226 de 226, en tres tandas. La primera pasada tuvo 42 fallos de 213: el botón nuevo aplastaba las vistas de la mano, y el detector simulado de `practica_recuadro` no respetaba el recorte. La prueba ahora lo respeta.
  - Unitarias → vision 52, web 1 003. `pnpm smoke` y `puertas.mjs` (474 de 474) pasan.
- **No cubierto:** la causa del fallo de la persona es probable, no comprobada: no se vio su cámara. El 3-2-1 que no se veía solo se reprodujo sin tarjeta gráfica.
- **Siguiente paso exacto:** la persona repite Letter speed con O, P y W en `https://localhost`.

## Práctica manos libres — P y O giradas (2026-12-26, sobre `92ce6ca`)

- **Resultado:** la guía muestra la P y la O desde un ángulo que el detector lee, con una indicación en pantalla. Criterios y medidas en D-ML-16.
- **Evidencia:** `practica_pyo` 7 de 7. Prácticas de letras y deletreo, distribución, letras, prueba guiada y a11y → 140 de 141: la sesión de señas a 820×1180 falló con la página casi detenida, y sola pasa 4 de 4. Es la misma falla por carga ya anotada a 1440×900; no está demostrado que sea solo carga. Web 1 003. `pnpm smoke` y `puertas.mjs` pasan.
- **No cubierto:** la mano real de la persona.
- **Siguiente paso exacto:** la persona prueba P y O con la mano girada.

## Presentación de la web (2026-12-26, sobre `4d2f3e1`)

- **Resultado:** portada, fondo y tarjetas, reproductor con controles simples, Spelling → Words reordenada y aviso de versión nueva. Criterios en D-ML-17.
- **Evidencia:** unitarias 293 + 52 + 1 004, contraste 58 de 58. E2E, primera vuelta: 378 pasan, 12 fallan, 3 omitidas. Se corrigieron el ancho, el alto del visor y los botones de seña anterior y siguiente; tres pruebas de Look up abren ahora "More controls".
  Segunda vuelta completa: 387 pasan, 3 fallan (`practica_recuadro` 1, `practica_tiempos` 2), 3 omitidas. En las tres la página no llegó a cargar; en esos minutos otro proyecto cambiaba contenedores de Docker, causa probable. Los dos archivos enteros, repetidos: 26 de 26.
- **No cubierto:** la accesibilidad de `/review` superó su tiempo límite en la primera vuelta y pasó después; no se sabe si fue solo carga. No se corrieron las pruebas `people` ni `perf`.
- **Siguiente paso exacto:** la persona mira el resultado en `https://localhost`.

## Palabras y números, N01 — Línea base e inventario (2026-12-26, sobre `8410d6f`)

- **Resultado:** línea base sin fallas; datos, código de entrenamiento y videos localizados en `pn/INVENTARIO.md`. La app no cambió.
- **Cambios:** `pn/INVENTARIO.md`, `pn/capturas.mjs`, `pn/rendimiento.json`, `pn/PENDIENTES.md`, la fila de los videos en `APROBACIONES.md` y D-PN-01 a D-PN-12. Fuera de git: `/mnt/datos/asl-datset/derived/numeros/{fuentes.py,fuentes.json}`.
- **Evidencia:**
  - `pnpm typecheck` → pasa. `pnpm -r test` → 293 + 52 + 1 004, 3 omitidas (generadores). `pnpm contrast` → 58 de 58. `pnpm build` → pasa.
  - E2E `letters testdrive a11y routes lookup presentacion practica`, 3 procesos → 226 pasan, 0 fallas, 0 omitidas.
  - `perf.people`, 3 corridas → 3 de 3 cada vez. Medianas: letras 13,23 cuadros/s; palabras 7,81; turnos 16,31. Con otro proyecto ocupando 2 a 3 núcleos.
  - `node pn/capturas.mjs antes` → 25 imágenes, miradas; ninguna página desbordada.
  - `sha256sum -c` de los privados y de la release → sin cambios.
- **Hallazgos:** N1, W1 y W2 se confirman. R2: el paquete no define la lectura especial y v4 ya la descartó. Learn How to Sign tiene 58 de los 103 números; AASD, del 1 al 100; ninguno queda sin referencia. De WHOSE no hay video.
- **No cubierto:** dos de los cuatro videos (403 y 429). La causa de la caída de cuadros en letras frente a M11 es probable, no comprobada. No se corrieron la E2E completa, la API ni `build:public` (N11). Los videos de preguntas se localizaron por título y capítulo; N06 debe mirarlos.
- **Siguiente paso exacto:** N02. Escribir la regla de §4.1 en `DECISION_LOG.md` antes de medir, contando con que hay 2 personas de asl-signs por mitad.

## Palabras y números, N02 — Medición y diagnóstico de las palabras (2026-12-26, sobre `609aac1`)

- **Resultado:** `08_PALABRAS.md` dice cuánto se pierde en cada etapa, con intervalos, y ordena qué atacar. A 15 cuadros por segundo la app acierta el 56,9 % [47,0 a 70,8]; con el intento entero, M2 acierta el 72,6 %. La app no cambió. Criterios en D-PN-13.
- **Cambios:** el banco (`apps/web/audit/palabras*.ts`, `tools/audit/palabras*`), `pnpm audit:words`, `palabras_medidas.json` y `palabras_navegador.json`. Fuera de git: puntos en `/mnt/datos/asl-datset/derived/palabras_n02/`.
- **Evidencia:**
  - `pnpm audit:words --completo` → 14 609 intentos en 391 s. Casos dorados, 4 de 4. Los cuatro errores a propósito, notados: manos −10,4 puntos, mitad de los cuadros −7,4, inicio −12,4 y objetivo equivocado 0,1 % de acierto.
  - `pnpm audit:words` → muestra fija de 820 intentos en 79 s, con otras pruebas a la vez. También nota los cuatro.
  - `palabras_datos.py --acuerdo` → misma respuesta que el volcado de v4 en el 99,95 % de los intentos con la misma mano.
  - `palabras_navegador.mjs` y `palabras_comprobar.ts navegador` → 50 de 50 intentos iguales a Chromium en tiempo real.
  - `pnpm typecheck` → pasa. `pnpm -r test` → 293 + 52 + 1 019, y las mismas 3 omitidas. `pnpm contrast` → 58 de 58.
  - E2E `letters testdrive a11y routes lookup presentacion practica`, 3 procesos → 226 pasan, 0 fallas (10,2 min).
  - `sha256sum -c` de los 4 999 privados y los 297 archivos de la release → sin cambios.
- **Hallazgos:** la rejilla de 30 (`TimeResampler`) borra la mano si falta en un cuadro vecino: 5,8 puntos. R1 no se confirma para la distancia, pero sí pesa el encuadre. R2, descartada. R3, confirmado. R4 tiene un techo de +4,8 puntos. R5, en parte era la prueba.
- **Trampa:** al dar varios videos seguidos a MediaPipe, la hora de los cuadros no puede volver a cero. La primera comparación con Chromium salió mal por eso; era un defecto del script, y se repitió entera.
- **No cubierto:** una persona real con su webcam, con qué frecuencia queda mal encuadrada, y por qué Chromium y Python difieren en 9 de 32 videos. No se corrieron `pnpm build`, las E2E `perf` y `people`, ni la API: la app no cambió.
- **Siguiente paso exacto:** N03. Corregir la rejilla en `packages/vision/src/resample.ts`, con interruptor, y medirla en la mitad que comprueba una sola vez.

## Palabras y números, N03 — Mejoras de las palabras sin reentrenar (2026-12-26, sobre `6825702`)

- **Resultado:** a 15 cuadros por segundo, el acierto en la mitad que comprueba sube de 50,2 a 63,4 %, +13,2 [9,9 a 17,9], medido una vez. Adoptado: la rejilla que no borra la mano, la lectura de lo que el segmentador no detectó, dos procesos de visión y los avisos de encuadre. `?palabras=antes` lo apaga todo. Criterios en D-PN-14; cada candidata, en `08_PALABRAS.md`.
- **Cambios:** `packages/vision/src/{words,resample,framing,runtime,protocol,vision.worker}.ts`; `apps/web/src/lib/{wordTuning,useWords,wordFeed,useRuntime}.ts`, `machines/practice.ts`, `components/{Feedback,WordSession,WordSummary,WordPracticeView}.tsx` e `i18n/en.ts`; el banco (`apps/web/audit/palabras*.ts`, `tools/audit/palabras.mjs`, `palabras_cerca.py`). `pnpm audit:words` mide ahora la app de hoy; `--antes`, la de N02.
- **Orden de los commits:** `abcc667`, candidatas y procedimiento antes de medir; `38c210a`, elegido, antes de tocar la mitad que comprueba; `c1d3667`, lo comprobado.
- **Evidencia:**
  - `palabras_n03.ts tabla comprueba keep,rescue3` → las dos juntas cumplen: parecidas +0,57, cualquiera +0,04, la seña que más pierde −5. Con la regla nueva, parecidas +1,05 sobre un límite de 1: queda fuera.
  - `pnpm audit:words --completo` → 66,9 % a 15 con las 4 personas (antes 56,9), 70,1 a 30 y 62,8 a 8. Casos dorados, 4 de 4.
  - `perf_palabras.people`, 3 vueltas alternadas en dos sesiones → con tarjeta gráfica, 17,3 → 25,2 y 12,8 → 20,3 cuadros por segundo; sin ella, 7,6 → 12,1 y 7,7 → 13,2.
  - `pnpm typecheck` → pasa. `pnpm -r test` → 293 + 65 + 1 026, y las mismas 3 omitidas. `pnpm contrast` → 58 de 58. `pnpm build` → pasa.
  - E2E `letters testdrive a11y routes lookup presentacion practica pn_`, 3 procesos → 230 pasan, 0 fallas (10,8 min). `words.people` y `privacy.people` → 8 de 8. `perf.people` → 3 de 3.
  - `sha256sum -c` de los privados y de la release → sin cambios. Capturas de los avisos a 1366×768 y 390×844, miradas.
- **Hallazgos:** `minHandLandmarksConfidence` no cambia ningún punto entre 0,1 y 0,9. Mirar de cerca (R1) empeora con la cámara de hoy.
- **Trampas:** dos pruebas unitarias pasaron de sus 5 s con la máquina a carga 40, y pasan con ella más libre. Holistic en Python se detiene si la imagen cambia de tamaño. Al armar el JSON, las parecidas de una mitad se reutilizaban en la otra; se notó al comparar con la tabla y está corregido. No afectó a ninguna decisión.
- **No cubierto:** una persona real con su webcam; gestos que no son señas; portátiles con 8 núcleos y poca memoria. Con dos procesos, de 17 a 25 cuadros por segundo, no consta mejora en los intentos de 0,5 s o más. No se corrieron la API, la E2E completa ni `build:public` (N11).
- **Siguiente paso exacto:** N04. Para las palabras, lo que sigue es N10: enseñar a M2 a aguantar manos y cuadros perdidos.

## Palabras y números, N04 — Engranaje e inicio con el estado del proyecto (2026-12-27, sobre `918bb87`)

- **Resultado:** Settings es un engranaje a la derecha del menú, y en el celular, ícono y palabra. El inicio dice qué se puede usar hoy, qué está en curso y qué viene, desde `roadmap.ts`. Criterios en D-PN-15.
- **Cambios:** `apps/web/src/lib/roadmap.ts` y su prueba, `components/{RoadmapColumns,Layout}.tsx`, `routes/Home.tsx`, `e2e/pn_inicio.spec.ts`; `pn/capturas.mjs` fotografía también a 768 px. Sentences deja de tener tarjeta; My progress, Test drive y Labs pasan a "Available now". Ninguna prueba anterior cambió.
- **Evidencia:**
  - `pnpm typecheck` → pasa. `pnpm -r test` → 293 + 65 + 1 031, y las mismas 3 omitidas. `pnpm contrast` → 58 de 58. `pnpm build` → pasa.
  - E2E `letters testdrive a11y routes lookup presentacion practica pn_ zoom compare review speed avatar_clips`, 3 procesos → 284 pasan, 0 fallas (16,2 min).
  - `pn_inicio.spec.ts`: el engranaje se abre con ratón y con teclado, y tiene rol, nombre y página activa; nada se desborda a 320, 390, 768, 1024 y 1366 px en `/` y `/settings`; cada enlace del inicio abre su página.
  - `node pn/capturas.mjs n04` → 4 tamaños, sin páginas desbordadas; inicio, menú y Settings, miradas.
  - `sha256sum -c` de los privados y de la release → sin cambios.
- **Hallazgos:** la primera versión de los enlaces daba al lector de pantalla menos texto del que se ve (WCAG 2.5.3). La detectó `a11y.spec.ts`; `pn_inicio` no, porque le faltaba esa regla. Corregidas las dos.
- **Trampa:** lanzar Playwright con `setsid` en segundo plano lo separa de la tarea, que se da por terminada mientras la suite sigue. Una corrida se perdió por eso y se repitió entera.
- **No cubierto:** un lector de pantalla real; se comprobó lo que recibe (rol, nombre y estado). El inicio en un celular es más largo: 3 544 px frente a 2 675. No se corrieron los avatares públicos (`legacy-ui`), `people`, `perf`, la API ni `build:public` (N11).
- **Siguiente paso exacto:** N05. Al terminar, pasar `categories` a `available` en `roadmap.ts`, con su ruta.

## Palabras y números, N05 — Words por categorías (2026-12-27, sobre `65cf700`)

- **Resultado:** Words abre con la búsqueda, las siete preguntas y 23 categorías; la lista y el reproductor salen al entrar en una. Las 1 916 palabras visibles tienen categoría y ninguna está en "Other". Criterios en D-PN-16.
- **Cambios:** `apps/web/src/lib/categories.{ts,json}` y su prueba, `components/WordsHome.tsx`, `routes/{Words,Home}.tsx`, `router.tsx` (`c` y `q`), `lib/roadmap.ts`, `e2e/pn_categorias.spec.ts`. `tools/audit/{memoria,fluidez}.mjs` y `pn/capturas.mjs` abren ahora una categoría.
- **Pruebas anteriores que cambiaron,** porque daban por hecho que `/words` abría en WHAT con la lista entera:
  - `zoom`, `privacy.people` y `practica_visual`: abren WHAT con su dirección (`PALABRA`). `practica_visual` comprueba además `/words` sin avatar.
  - `presentacion`: la palabra elegida es la última de "People & family" y sigue a la vista al recargar.
  - `lookup`: "tips" se busca y el resultado es vacío. Con la búsqueda anterior, la comprobación habría pasado siempre.
  - `a11y` y `routes`: suman las direcciones nuevas.
- **Evidencia:**
  - `pnpm typecheck` → pasa. `pnpm -r test` → 293 + 65 + 1 040, y las mismas 3 omitidas. `pnpm contrast` → 58 de 58. `pnpm build` → pasa.
  - E2E `letters testdrive a11y routes lookup presentacion practica pn_ zoom compare review speed avatar_clips`, 3 procesos → 296 de 297 (18 min). La otra, "sesión de señas en 820×1180" (`practica_distribucion`), se quedó en la cuenta atrás con la máquina a carga 23; sola pasa 3 de 3.
  - `privacy.people`, `words.people` y, con los avatares públicos, `lookup a11y routes zoom` → 84 de 84.
  - `pn_categorias`, después de añadirle el caso sin videos → 7 de 7.
  - Repaso de 100 palabras visibles al azar (orden por SHA-256 con semilla `n05-a`), por un subagente que eligió antes de ver la asignación → 2 mal puestas (MEDAL y PUT AWAY), 12 dudosas y 86 bien. Corregidas las 2 y 4 de las dudosas (READY, SWEET, LESS THAN, CENSOR); y GREATER THAN, por igualarla con LESS THAN.
  - `node pn/capturas.mjs n05` → 4 tamaños, sin páginas desbordadas; miradas la portada, una categoría, una pregunta y la búsqueda.
  - `sha256sum -c` de los privados y de la release → sin cambios.
- **Hallazgos:** las cejas del avatar casi no bajan en ninguna de las siete preguntas (media de `browDown`, 0,01 a 0,12 sobre 1). Medido con un guion temporal sobre las poses del reproductor; no se comparó con las cejas del video.
- **Herramientas, probadas:** `memoria.mjs --senas 6` → recorre la categoría, 2 lienzos. `fluidez.mjs` contra el build → 60 cuadros por segundo en los 6 casos, cumple. Fallaba en el primer caso, que no depende de Words: "Compare" está en "More controls" desde D-ML-17. Corregido. `memoria.mjs --comparador` busca el mismo botón y puede tener el mismo problema; no se probó.
- **No cubierto:** `memoria.mjs` abre ahora 30 señas de "Food & drink" y no de toda la lista: sus cifras no se comparan una a una con las anteriores. No se corrieron `perf`, la API, `build:public` ni el resto de los avatares públicos (N11). El inicio y Words no se probaron con un lector de pantalla real.
- **Siguiente paso exacto:** N06. Si mejora una pregunta, su "Low accuracy" se quita solo en la tarjeta; si cambian las cejas, hay que corregir el consejo en `WordsHome.tsx`.

## Palabras y números, N06 — Señas de las preguntas (2026-12-27, sobre `e48ca6a`)

- **Resultado:** WHO, WHY, WHICH y HOW ya no llevan "Low accuracy"; WHEN mejora y lo conserva. HOW MANY y HOW MUCH son nuevas. WHOSE no tiene video y no aparece. Criterios y medidas en D-PN-17.
- **Causa de fondo:** `extraer.py` descartaba los títulos con signo de interrogación. Por eso las preguntas salían de trozos de oraciones y WHO, de una plantilla sin video.
- **Orden de los commits:** `72c5c21`, la regla antes de medir; el siguiente, lo activado y medido.
- **Cambios:**
  - Herramientas: `palabra_nueva.py` (videos por tramos), `lotes.mjs` y `apps/web/audit/lotes.ts` (lotes de otro video, manos juntas con altura), `estados.mjs` y `fidelidad.mjs` (una plantilla que pasa a tener video).
  - App: `lib/categories.{ts,json}` y `components/WordsHome.tsx`, con nueve preguntas en tres columnas.
  - Medidas: `lotes.json` (233 a 236), `fidelidad_medida.json`, `FIDELIDAD.md`, `fidelity.json`, `inventario_visible.json`.
  - Fuera de git: los clips nuevos y sus índices en `private/i8/palabras/`, y `activos.json`.
- **Pruebas anteriores que cambiaron,** porque hay dos palabras más y WHO tiene otro id: `categories.test.ts`, `fidelity.test.ts` y `test_review.py` (1 951 → 1 953). Ningún límite cambió.
- **Evidencia:**
  - `fidelidad.mjs --todo` y `pnpm audit:states` → 1 918 palabras visibles (antes 1 916); ROJA, 1 033 → 1 029; AMARILLA, 852 → 858; 31 deletreadas.
  - `lotes.mjs comprobar` → cambian 4 de 1 979, las del lote; 3 nuevas; ninguna falla más que antes, y el grupo de control sigue igual.
  - Láminas de antes y después de las cinco preguntas, y las de HOW MANY y HOW MUCH, miradas lado a lado: `tools/audit/out/n06/` (fuera de git).
  - Mirada con número: las siete variantes activadas, 1. De los controles ROJA de esa ronda, 2 de 4 recibieron un 2.
  - `pnpm typecheck` → pasa. `pnpm -r test` → 293 + 65 + 1 040, y las mismas 3 omitidas. API, 131; analizador, 5. `pnpm contrast` → 58 de 58. `pnpm build` → pasa.
  - E2E completa sin `perf*`, 3 procesos → 443 pasan, 0 fallas, 3 omitidas (28,5 min). Las omitidas son de los avatares activos y no aplican al grupo público. Incluye `pn_preguntas.spec.ts`, nueva, 4 de 4.
  - `encuadre.mjs` → ninguna mano fuera del zoom, en las 2 005 señas y letras que recorre.
  - Comparador con el video → las siete preguntas, 35 de 35 cuadros correctos, con una copia temporal de `comparador.mjs` que las elige; la muestra normal, 149 palabras y ninguna mal.
  - `sha256sum -c` de los 4 999 privados y los 297 archivos de la release → sin cambios.
- **Hallazgos:** las cejas del video bajan entre 0,08 y 0,94 sobre 1 y al avatar le llega entre 0,03 y 0,08. La causa es `faceBaseline()`, en `packages/asl-core`, que esta serie no toca.
- **Trampas:** el lote 232 ya existía; los de N06 empiezan en 233. Tras añadir una palabra hay que regenerar también `inventario_visible.json`, o falla `fidelity.test.ts`.
- **No cubierto:** ninguna persona que domine ASL vio estas señas, y las láminas las miró Claude. En HOW no se midieron el recorrido ni el contacto entre manos. No se corrieron las E2E `perf`, `build:public` ni Docker: `https://localhost` sigue con la versión anterior.
- **Siguiente paso exacto:** N07. Cada número nuevo necesita su línea en `categories.json`, y `palabra_nueva.py` ya corta tramos de un video.

## Palabras y números, N07 — Señas de los números (2026-12-27, sobre `3e8d594`)

- **Resultado:** 0 a 100, 1 000 y 1 000 000 tienen seña en Words y ninguno lleva "Low accuracy". Son 68 nuevos, 19 con otro video, 3 con otro corte del mismo y 13 sin cambios. Los 14 que fallaban ya no fallan. Tabla en `pn/NUMEROS.md`; criterios y medidas en D-PN-18.
- **Orden de los commits:** `64e03e3`, la regla antes de medir; `bd6b1bc`, AASD como tercera fuente; `dc42893`, 86 números activados y medidos; `5fd88b8`, otros cuatro; el siguiente, documentos y estado. Los puntos 13 a 20 de D-PN-18 se escribieron después de cada lectura a ciegas y antes de medir lo siguiente, pero van en los mismos commits que sus medidas.
- **Cambios:**
  - Herramientas: `palabra_nueva.py`, `referencia.ts` e `inventario.mjs` aceptan la fuente `aasd`; `lotes.ts` ya no pasa el ajuste de un clip a otro de distinto video; `lotes.mjs` admite seis números más que estaban fijos.
  - App: `lib/lifeprint.ts` (nota de AASD), `lib/categories.json` (68 números).
  - Medidas: `lotes.json` (237 a 243), `fidelidad_medida.json`, `FIDELIDAD.md`, `fidelity.json`, `inventario_visible.json`.
  - Fuera de git: 90 clips con su base y su referencia, `candidatos_numeros.json` y los índices de `private/i8/`. Se borraron 566 temporales de esta tarea.
- **Pruebas anteriores que cambiaron,** porque hay 68 palabras más y una fuente nueva: `fidelity.test.ts`, `localReference.test.ts` y `test_review.py` (1 953 → 2 021). Ningún límite cambió.
- **Evidencia:**
  - `fidelidad.mjs --todo` y `pnpm audit:states` → 1 986 palabras visibles (antes 1 918); ROJA, 1 029 → 1 015; AMARILLA, 858 → 940; 31 deletreadas.
  - `lotes.mjs comprobar` → tras los lotes 237 a 242 cambian 18 y hay 68 nuevas; tras el 243 cambian 4. Ninguna falla más que antes, y el grupo de control sigue igual.
  - Láminas de los 103 contra su video, miradas: `tools/audit/out/n07/` (fuera de git).
  - Lectura a ciegas en cinco rondas, con subagentes: los 90 que cambian se leyeron bien en su última lectura. El 13, que no cambia, falló en la suya y acertó en las otras dos.
  - `pnpm typecheck` → pasa. `pnpm -r test` → 293 + 65 + 1 040, y las mismas 3 omitidas. API, 131; analizador, 5. `pnpm contrast` → 58 de 58. `pnpm build` y `pnpm build:public` → pasan. `puertas.mjs` → 474 de 474: nada privado sale por la red.
  - E2E completa sin `perf*`, 3 procesos → 447 pasan, 0 fallas, 3 omitidas (20,3 min), las mismas 3 de N06. Incluye `pn_senas_numeros.spec.ts`, nueva, 4 de 4.
  - `encuadre.mjs` → ninguna mano fuera del zoom, en las 2 073 señas y letras que recorre.
  - Comparador con el video → los 103 números, 515 de 515 cuadros correctos, con una copia temporal de `comparador.mjs` que los elige; la muestra normal, 149 palabras y ninguna mal.
  - `sha256sum -c` de los 5 045 privados y los 297 archivos de la release → sin cambios.
- **Trampas:** `inventario.mjs` sin `--json` no escribe nada. Un clip que arranca con el final de una repetición, o que la incluye a medias, se lee como otra seña: conviene mirar cada tira con esa sola pregunta. Se me pasó en 22, 26, 70 y 90 hasta el final. Con 10 cuadros sueltos, 66, 77, 88 y 99 se confunden con 16, 17, 18 y 19; con 20 se distinguen.
- **No cubierto:** ninguna persona que domine ASL vio los números. Las lecturas a ciegas son de imágenes sueltas y las hizo un modelo. No se corrieron las E2E `perf` ni se actualizó Docker: `https://localhost` sigue con la versión anterior, y cuando se actualice faltará el video de AASD al lado (está en `infra/`, vetado).
- **Siguiente paso exacto:** N08. `numbers.ts` puede sacar cada número de `pn/NUMEROS.md` ("Palabra en Words"): el clip es el mismo de Words y 1 000 000 es `one million`.

## Palabras y números, N08 — Sección Numbers (2026-12-27, sobre `4d4a8af`)

- **Resultado:** Numbers está en el menú, entre Spelling y Words, y en el inicio. Learn enseña los 103 números; Count cuenta por tramos; Guess hace diez preguntas y guarda los aciertos en "My progress". Criterios en D-PN-19.
- **Cambios:**
  - Nuevo: `lib/{numbers,numbersHere}.ts`, `components/{Numbers,SectionTabs}.tsx`, `routes/Numbers{,Count,Guess}.tsx`, `lib/numbers.test.ts` y `e2e/pn_numeros.spec.ts`.
  - `SignPlayer`: `hold` sostiene cada seña al terminarla, `rate` fija la velocidad y `noVideo` quita "Reference video". Sin ellas, los clips se ven igual que antes. Un cambio sí llega a las demás pantallas: con el clip terminado y sin bucle, Play vuelve a empezar; antes no hacía nada.
  - Menú, inicio (`roadmap.ts`, tarjeta Numbers), "My progress" y el aviso de Look up sobre cifras, que ahora lleva a Numbers.
- **Pruebas anteriores que cambiaron:** `a11y`, `routes`, `practica_movimiento` y `practica_visual` recorren también las rutas nuevas. `pn_inicio` ya no exige enlace a Numbers si faltan los clips privados; en esta máquina lo sigue exigiendo. Ningún límite cambió.
- **Evidencia:**
  - Tiras de los 103 clips activos, miradas antes de escribir las indicaciones: `tools/audit/out/n08/` (fuera de git).
  - `pnpm typecheck` → pasa. `pnpm -r test` → 293 + 65 + 1 049, y las mismas 3 omitidas. API, 131; analizador, 5. `pnpm contrast` → 58 de 58. `pnpm build` y `pnpm build:public` → pasan; en el público no hay `avatars/private`.
  - E2E completa sin `perf*`, 3 procesos → 476 pasan, 0 fallas, 3 omitidas (21,9 min); las omitidas son del grupo de avatares públicos, al que no aplican. Incluye `pn_numeros.spec.ts`, 14 de 14.
  - `node pn/capturas.mjs n08` → 4 tamaños, sin páginas desbordadas. Miradas las tres pestañas, una respuesta, el resumen y "My progress", en 1366 y 390.
  - Cambiar el tramo de Count, hasta poder contar → 2,2 s para 1–20 y 1,8 s para diez números.
  - `puertas.mjs` → 474 de 474. `sha256sum -c` de los 5 405 privados y de la release → sin cambios.
- **Trampas:** el reproductor usa los primeros y los últimos cuadros de un clip para subir y bajar el brazo. Sostener el último cuadro muestra el brazo abajo: hay que parar antes (`signRest`).
- **No cubierto:** ninguna persona que domine ASL leyó las indicaciones ni vio la sección. No se probó en un celular real ni con un lector de pantalla real. No se corrieron las E2E `perf` ni se actualizó Docker: `https://localhost` sigue con la versión anterior.
- **Siguiente paso exacto:** N09. La pestaña Practice se añade en `NUMBER_TABS` (`components/Numbers.tsx`); si su ruta no empieza por `/numbers`, también en `NAV` (`Layout.tsx`); y `number-practice` pasa a disponible en `roadmap.ts`.

## Palabras y números, N09 — Números con la cámara (2026-12-27, sobre `af471db`)

- **Resultado: PARCIAL.** Numbers tiene la pestaña Practice y la cámara revisa del 2 al 9. El 1 quedó en 77,5 % (meta: 80) y no se pide, así que la E2E no completa "del 1 al 9". Criterios y medidas en D-PN-20; ficha en `09_NUMEROS_CAMARA.md`.
- **Orden de los commits:** `3870e1f`, la regla antes de medir; `22f39db`, el primer resultado y el único cambio de receta, antes de volver a medir; `835b752`, el clasificador y la pantalla; el siguiente, documentos y estado. La regla para comparar las letras (D-PN-20.26 y 27) se escribió antes de medirlas, pero va en el mismo commit que su resultado.
- **Cambios:**
  - Clasificador: `packages/vision/src/numbers.ts` y `numbers.weights.json` (17 KB). `LettersEngine` acepta `read`, que lee la mano en lugar de M1, y los motivos "dorso" y "acostada".
  - Pantalla: `components/NumberSession.tsx`, `routes/NumbersPractice.tsx` y su botón en Learn. `LetterSession` recibe qué se practica (`Subject`); con las letras hace lo mismo que antes.
  - La mano abierta y el 5: `letterFeed.ts` y `openHand.ts`.
  - "My progress" muestra también los tiempos de los números, y el inicio, qué revisa la cámara.
  - Medidas: `numeros_camara.{mjs,py}` en `tools/audit/`, `apps/web/audit/numeros_camara.ts` y `docs/audit/numeros_camara.json`. `ASSETS.md` lleva la atribución.
- **Pruebas anteriores que cambiaron:** `roadmap.test.ts` espera cuatro límites en vez de tres: se añadió el de los números. `a11y`, `routes`, `practica_movimiento` y `practica_visual` recorren también la ruta nueva. Ningún margen cambió.
- **Evidencia:**
  - `numeros_camara.ts` → por número, 77,5 el 1 y de 97,9 a 100 los demás; por persona, del 2 al 9, de 97,3 a 100. Otro número aceptado: 0 % en total y 0,13 % en la peor pareja.
  - `pn_practica_numeros.spec.ts`, nueva → 11 de 11: sesión completa del 2 al 9, con el 5 sostenido 3 s sin pausar; cada número rechaza a otro; el 5 al comienzo y al final; dorso y mano acostada; zurdos; teclado; celular; sin videos. Nada salió por la red durante la sesión.
  - Letras, `af471db` contra ahora → 18 000 cuadros con decisiones idénticas; mediana de tres corridas alternadas, 22,0 → 23,9 cuadros por segundo y 31,8 → 30,7 ms.
  - `pnpm typecheck` → pasa. `pnpm -r test` → 293 + 73 + 1 060, y las mismas 3 omitidas. API, 131; analizador, 5. `pnpm contrast` → 58 de 58. `pnpm build` y `pnpm build:public` → pasan; en el público no hay archivos privados.
  - E2E completa sin `perf*`, 3 procesos → 500 pasan, 0 fallas, 3 omitidas, en tres tandas que juntas son toda la suite (23,5 min). Las omitidas son las de siempre, del grupo de avatares públicos.
  - `sha256sum -c` de los 5 405 privados y los 297 de la release → sin cambios.
  - Capturas en cuatro tamaños, miradas: `tools/audit/out/n09/` (fuera de git).
- **Hallazgos al probar:** el recuadro de la mano mostraba medio cuerpo en el 6 al 9, y ahora la mano sola. Un intento entero de dorso decía "tu mano está fuera del cuadro", y ahora pide girar la palma.
- **Trampas:** una G es un 1 acostado y la entrada endereza la mano: enseñarle la G como "ninguno" le hizo rechazar el 1. Al cerrar un Vite abierto con `npx`, el proceso hijo sigue vivo y bloquea la E2E: hay que cerrar también ese PID.
- **No cubierto:** ninguna persona lo probó con su webcam ni en un celular real. El dorso no se midió. El modelo entregado se entrenó con las 8 personas y no quedó nadie para medirlo. No se corrió `puertas.mjs`, porque no cambió nada de lo que sirve los archivos, ni se actualizó Docker: `https://localhost` sigue con la versión anterior.
- **Siguiente paso exacto:** N10. En N09 no hay nada más que hacer sin manos nuevas o una decisión de la persona (`pn/PENDIENTES.md`).

## Palabras y números, N09, segundo intento — La comprobación del ejecutor (2026-12-27, sobre `9e31534`)

- **Resultado: sigue PARCIAL,** por lo mismo: el 1 no llegó a la meta y no se pide. No se probó otra receta ni otra semilla (D-PN-20.18). Lo que se arregló es la comprobación, que había fallado.
- **Qué falló y por qué.** Cayeron tres pruebas distintas en dos corridas, y ninguna en las dos:
  - `testdrive`, en la primera: la página quedó en blanco. Empezó hacia las 08:47:41, y a las 08:47:40 otro proyecto quitó un contenedor de Docker. Es la trampa conocida de `ERR_NETWORK_CHANGED`; la causa es muy probable, porque el error no quedó anotado.
  - `pn_numeros` a 390 px, en la segunda: pasó de 180 s. Desde las 08:50 el procesador no tenía tiempo libre (0,2 a 0,4 %, `sar -u`), y las mismas pruebas tardaron 1,75 veces más. **Esta sí tenía un defecto propio:** medía 73 botones uno por uno, y cada medida esperaba un cuadro del avatar. Eran 41 de sus 55 s.
  - `practica_letras`, 10 letras seguidas, también en la segunda: 0,315 s de sostén, con mínimo de 0,33. No se reprodujo.
- **Cambio:** `apps/web/e2e/pn_numeros.spec.ts` mide todos los botones en una sola pregunta. Son los mismos botones y los mismos 44 px, y ahora falla también si no encuentra ninguno. Ni la aplicación ni ningún margen cambiaron.
- **Evidencia:**
  - La prueba de 390 px → de 44 a 12 s; con el procesador disputado, 23 s. Exigiéndole 200 px falla, así que sigue distinguiendo.
  - Sostén de las letras, `af471db` contra ahora, 80 letras cada uno con el procesador disputado → mediana 0,399 y 0,397 s, misma dispersión (D-PN-20.30).
  - La orden E2E del ejecutor, entera y con un proceso → **297 pasan, 0 fallas** (33,3 min).
  - `pnpm typecheck`, `pnpm -r test` (293 + 73 + 1 060, las mismas 3 omitidas) y `pnpm contrast` → pasan.
  - `numeros_camara.ts` → repite `numeros_camara.json` sin diferencias.
  - `sha256sum -c` de los 5 405 privados y los 297 de la release → sin cambios.
- **No cubierto:** si otro proyecto vuelve a saturar la máquina durante una comprobación, las pruebas que miden tiempos reales pueden fallar otra vez. No se corrieron de nuevo las E2E fuera de la orden del ejecutor, ni la API, el analizador o los builds: solo cambió una prueba.
- **Siguiente paso exacto:** N10.

## Palabras y números, N10 — Modelo candidato de palabras (2026-12-27, sobre `bf5ed6b`)

- **Resultado:** hay un candidato entrenado, medido y guardado, y **no conviene activarlo**. Acierta +1,4 puntos [0,8 a 1,9] a 15 cuadros por segundo, pero una seña pierde 24 (límite, 15) y PopSign baja 6,4 (límite, 1). M2 sigue activo. Criterios y resultado en D-PN-21; comparación en `08_PALABRAS.md`.
- **Orden de los commits:** `7e45ca7`, el plan antes de entrenar; "se elige la combinación", antes de abrir la mitad que comprueba; "el candidato, comprobado una vez", con el resultado.
- **Cambios:**
  - Entrenamiento: `tools/modelo/{datos,tarea,entrenar,evaluar,exportar,diagnostico,paridad_datos}.py`. Usa la red y la receta de los scripts de v4 sin tocarlos.
  - Medida: `palabras.mjs` acepta `--modelo`, `--carpeta` y `--volcar`; nuevos, `palabras_n10.ts` y `modelo_navegador.mjs`; `perf_palabras.people.spec.ts` tiene la variante `candidato`.
  - App: `?m2=candidato`, solo en desarrollo (`candidateModel.ts`, `lib/wordCandidate.ts`, `CandidateNotice.tsx`). `createRuntime` acepta `models`. `vite.config.ts` detiene un build que lo contenga.
  - Fuera de git: `/mnt/datos/asl-datset/derived/modelos-candidatos/`, con la ficha, las tres semillas y las 17 corridas (470 MB).
- **Corrección:** `pn/INVENTARIO.md` decía que M2 se entrenó también con ASL Citizen y WLASL. Solo se entrenó con asl-signs.
- **Evidencia:**
  - `entrenar.py reproduce` → 72,80 y 72,84 % (v4: 72,60 y 73,01): M2 se reproduce.
  - `evaluar.py tabla` → sirven `cuadros` (+0,76) y `velocidad` (+0,79); juntos, +1,20. No sirven `manos`, `vista`, `dificiles` ni `declarada`.
  - `palabras_n10.ts comparar comprueba` → 8 de 10 puntos cumplen. Por semilla: +1,4, +2,6 y +1,9; media +2,0.
  - `exportar.py control` → con los pesos de M2, las mismas salidas que la release (diferencia 0). El banco, con ese ONNX, repite byte a byte las lecturas de N03.
  - Paridad: PyTorch y ONNX, 1 000 de 1 000; Python y Chromium, 200 de 200.
  - `perf_palabras`, 3 vueltas alternadas → 25,6 y 25,4 cuadros por segundo; decisión, 18 y 17 ms.
  - `pn_candidato.spec.ts`, nueva → 4 de 4, con el archivo real incluido. El aviso, mirado en 1366 y 1024.
  - `pnpm typecheck` → pasa. `pnpm -r test` → 293 + 73 + 1 072, y las mismas 3 omitidas. API, 131; analizador, 5. `pnpm contrast` → pasa.
  - `pnpm build` y `pnpm build:public` → pasan; el candidato no aparece en ninguno.
  - E2E completa sin `perf*`, 3 procesos → 503 pasan, 0 fallas, 4 omitidas: las 3 de siempre y la del archivo real, que aún no existía y pasó después.
  - `sha256sum -c` de los 5 405 privados y los 297 de la release → sin cambios.
- **Cómputo:** 256 minutos de entrenamiento, de 360. Una sola tarea de tarjeta gráfica a la vez.
- **Trampas:** la partición `test` está en la misma caché que hacía v4. Una espera con `pgrep -f` se encuentra a sí misma y no termina: usa `tail --pid`. Chromium se cierra si `page.route` le entrega 80 MB de una vez.
- **No cubierto:** ninguna persona real. Activar el candidato no se probó. No se investigó por qué YELLOW baja 18 puntos en las tres semillas. No se corrió `puertas.mjs`; que el candidato solo se sirve a esta máquina lo comprueba `candidateModel.test.ts`. No se actualizó Docker.
- **Siguiente paso exacto:** N11, validación e informe. Para N10 no hay nada pendiente sin personas nuevas o una decisión (`pn/PENDIENTES.md`).

## Palabras y números, N11 — Validación e informe (2026-12-27, sobre `c55a664`)

- **Resultado:** la serie está validada contra N01 y explicada en `pn/INFORME.md`. Las capturas y la revisión encontraron siete defectos, ninguno grave; están corregidos (D-PN-22).
- **Revisión independiente:** un subagente sin contexto previo leyó `git diff eb33d76 HEAD` contra el documento de la serie. Recalculó las cifras de N03, N09 y N10 desde sus JSON, y cuadran. Halló cinco defectos de código: cuatro corregidos y uno (WHO sin "Practice this sign") en `pn/PENDIENTES.md`. También corrigió dos textos: un 2,8 que era 2,6 (D-PN-14.16) y qué cuenta la fila "Palabras" en `FIDELIDAD.md`.
- **Capturas:** 82 en `pn/registro/capturas/despues/`, abiertas, más diez pantallas del build público en dos tamaños. De ahí salieron la mano de cerca del 7 con medio cuerpo y la tarjeta "How it works" cortada.
- **Cambios de código:** `lib/handView.ts` (`ONE_HANDED`), `lib/useRuntime.ts` (`trial`), `packages/vision/src/runtime.ts` (cierre al fallar la carga; un worker caído no detiene la práctica), `lib/numbersHere.ts`, `components/{NumberSession,LetterSession,HowItWorks,PracticeLayout}.tsx`, `i18n/en.ts` y `lib/roadmap.ts` ("Clearer question words").
- **Documentos:** `pn/INFORME.md`, `docs/INFORME_PLATAFORMA.md`, `README.md`, `CLAUDE.md`, `pn/PENDIENTES.md`, D-PN-22.
- **Evidencia:**
  - `pnpm typecheck` → pasa. `pnpm -r test` → 293 + 75 + 1 073 = 1 441 (N01: 1 349), y las mismas 3 omitidas. API, 131; analizador, 5. `pnpm contrast` → 58 de 58.
  - E2E completa sin `perf*`, 3 procesos → **505 pasan, 0 fallas, 3 omitidas** (23,1 min). Los archivos que corrió N01: 247 de 247 (entonces, 226). Las `pn_*`: 55.
  - `perf*`, después y solas → 9 de 9. Con el código final, 23,3 cuadros por segundo en letras, 14,5 en señas y 17,1 en turnos.
  - Antes contra ahora, seis corridas alternadas → `pn/rendimiento_n11.json`: señas, 8,6 → 14,2; letras, 21,6 → 23,3; turnos, 17,2 → 17,1. Una de las tres de antes no midió señas ni turnos (Vite, ver Trampas).
  - `pnpm build` y `pnpm build:public` → pasan. El público no tiene ningún archivo privado ni el candidato; abierto en el navegador, dice que los números no están y muestra tres preguntas (WHO, WHERE y WHY), con las animaciones del diccionario público.
  - `puertas.mjs` → 474 de 474. `encuadre.mjs` → 0 cuadros fuera en 2 073 señas.
  - La E2E nueva de Test drive falla si se devuelve el defecto: pide `/dev-m2/ficha.json` y `modelo.onnx`.
  - `sha256sum -c` de los 5 405 privados y los 297 de la release → sin cambios. Ningún archivo vetado cambió.
- **Trampas:** la primera E2E en una copia nueva del repo puede fallar porque Vite aún prepara las dependencias. Vite tampoco deja correr dos builds a la vez.
- **No cubierto:** ninguna persona frente a su webcam, ni un celular o un lector de pantalla reales. No se midió con tarjeta gráfica ni en otro equipo. No se actualizó Docker: `https://localhost` sigue con la versión anterior. Los workers caídos se probaron con workers simulados.
- **Siguiente paso exacto:** la persona prueba la lista de `pn/INFORME.md` y decide sus tres puntos. Después, rehacer las siete preguntas con los ocho videos que eligió.

## Preguntas WHO, WHAT, WHERE, WHEN, WHY, WHICH y HOW desde los videos de la persona (2026-12-27, sobre `01b31ea`, rama `preguntas-wh`)

- **Resultado:** WHO, WHAT, WHERE y WHEN tienen clip nuevo, sacado de `ymSQb4Lrq58`. WHY, WHICH y HOW conservan el suyo, porque a la vista era mejor. Las cejas bajan en las siete. WHEN ya no lleva "Low accuracy". Criterios y cifras en D-WH-01.
- **Cambios:** `brows` y `folds` en `lib/{lifeprint,playerPoses,clips}.ts`; fuente `deafining` en `palabra_nueva.py`, `inventario.mjs` y `referencia.ts`; nuevo `tools/audit/preguntas.mjs`; aviso de las cejas en `WordsHome.tsx`; `roadmap.ts` sin "Clearer question words". Lotes 244 y 245.
- **Fuera de git:** clips `nueva_ymSQb4Lrq58_*`, `ajustadas.json` y `activos.json`. Copia de los índices anteriores en `tools/audit/out/wh/`.
- **Límites:** nadie que domine ASL las ha revisado. En Man las cejas casi no se mueven. WHAT cambió de seña, de una mano a dos. Docker no monta la carpeta del video: en `https://localhost` faltará "Reference video" en esas cuatro.
- **Evidencia:** `pnpm typecheck` pasa. `pnpm -r test` → 293 + 75 + 1 079, y las mismas 3 omitidas; API, 131; analizador, 5; `pnpm contrast`, 58 de 58. E2E sin `perf*` → 505 pasan, 0 fallas, 3 omitidas (23,3 min); `perf*`, 11 de 11. `pnpm build` y `pnpm build:public` pasan, y el público no tiene archivos privados. Banco completo: cambian 4 de 2 047, ninguna ajena. `puertas.mjs`, 474 de 474. `comparador.mjs` con 60 palabras, 0 mal; las cuatro nuevas, además, abiertas en la app junto a su video.
- **Siguiente paso exacto:** la persona mira las siete en Words y decide si pasan a `main` y a `https://localhost`.

## `https://localhost` al día, con los videos de números y preguntas (2026-12-27, sobre `2ed6f0b`, rama `preguntas-wh`)

- **Resultado:** `https://localhost` sirve esta rama (build `DSATDrUp`). Los 72 clips de AASD y DEAFining ASL ya tienen "Reference video". Punto 15 de D-WH-01.
- **Cambios:** `apps/web/localReference.ts`, `infra/{compose,build-site}.mjs`; nuevo `infra/docker-compose.video-nuevos.yml`. Solo se recreó el contenedor de Caddy; la API no cambió.
- **Evidencia:** `pnpm typecheck` y `pnpm -r test` pasan (293 + 75 + 1 079). `puertas.mjs`, 474 de 474. `pnpm smoke` pasa. Los 1 985 videos responden 200. En Chromium, contra `https://localhost`, el video carga en las siete preguntas y en 7, 21, 42 y 85. No se repitió la E2E completa: el código de la página no cambió desde `2ed6f0b`.
- **Volver atrás:** el sitio anterior está en `/mnt/datos/signseal_sitio_antes_20261227` (privado, no se comparte).
- **Siguiente paso exacto:** la persona las mira en `https://localhost` y decide si pasan a `main`.
