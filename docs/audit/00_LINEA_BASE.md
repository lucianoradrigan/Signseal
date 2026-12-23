# Línea base I8 (T01, 2026-12-23)

Estado del proyecto **antes** de corregir nada. Rama `i8-fidelidad`, commit `664ae1b` (código de la app igual a
`921e6d4`). Máquina: Linux 7.0, Ryzen 5 5600X, RTX 5060 Ti, Node 24.21.0, pnpm 12.29.0. Durante la medición, ollama
ocupaba la GPU (93 %) y varios núcleos.

## 1. Resumen

- Pasan `typecheck`, las pruebas unitarias y el build.
- **Fallan 10 de 76 pruebas E2E, y también el smoke.** En 9 de ellas y en el smoke, la prueba espera archivos, textos o
  clips que la app ya no usa en esta máquina. La otra mide que el avatar ocupa menos lienzo del exigido (§3).
- Los avatares activos sí cargan y se ven: comprobado en imagen con Woman y Man en Spelling.
- La persona ve 26 letras y 1 950 palabras, todas con movimiento de archivos privados menos una palabra (WHO).
- Los dos avatares activos se pueden regenerar byte a byte desde el GLB exportado de Blender (§4).
- H1 (velocidad del video) existe en el código, pero hoy afecta de forma visible a **una** palabra.
- Hallazgo nuevo: 900 palabras vienen de un recorte con tope de 3 segundos (§5).

## 2. Resultado de cada comando

| Comando | Resultado | Duración |
|---|---|---|
| `pnpm typecheck` | pasa | 2 s |
| `pnpm test` | pasa: 191 pruebas, 3 omitidas | 8 s |
| `pnpm test:e2e` | **falla**: 66 pasan, 10 fallan, 0 omitidas | 17,3 min |
| `pnpm build` | pasa; un aviso `INEFFECTIVE_DYNAMIC_IMPORT` de `packages/vision/src/index.ts` | 5 s |
| `pnpm smoke` (contra `https://localhost`) | **falla**: Woman y Man | 40 s |

El sitio de `https://localhost` servía el mismo bundle que el build de esta tarea (`index-BqX_4Jw0.js`), así que el
smoke probó el código actual.

`pnpm test` por paquete: asl-core 117 pasan y 3 omitidas · vision 10 · web 39 · API 20 · analizador 5.

### Pruebas omitidas

| Prueba | Motivo | ¿Oculta un problema? |
|---|---|---|
| `clips.gen.test.ts` | Generador: solo corre con `SIGNSEAL_CLIPS_GEN` | No |
| `roundtrip.gen.test.ts` | Generador: solo corre con `SIGNSEAL_RT_OUT` | No; T06 la necesita |
| `handshapes.fit.test.ts` | Ajuste contra M1: solo corre con `SIGNSEAL_HS_FIT` | No debe ejecutarse (rutina, Fase 3) |

**Omisión silenciosa.** Si falta la release, asl-core pasa de 3 a 22 omitidas y sigue en verde (comprobado con
`SIGNSEAL_MODELS_DIR=/nonexistent`: 22 pasan, 22 omitidas). Un "todo pasa" vale solo si las omitidas son 3. La API y el
analizador también omiten pruebas si faltan la release, `t3_ingest.py` u `onnxruntime`; aquí no se omitió ninguna.

## 3. Fallas y su causa

No se corrigió ninguna.

| Prueba | Qué pasó | Causa |
|---|---|---|
| `avatar_visible`: woman y man (2) | Espera `/avatars/{woman,man}(_comic).glb` hasta agotar 3 min | P1: la app pide `/models/avatar_asl_{mujer,hombre}.glb` |
| `avatar_visible`: si el GLB no carga | No aparece el mensaje de error | P1: la prueba bloquea el GLB antiguo; el activo carga bien |
| `lookup`: con `?debug=1`, si el GLB no carga | Igual | P1 |
| `lookup`: vistas extra con `?debug=1` | 2 opciones en vez de 7 | P1: con los avatares activos el selector solo ofrece Woman y Man |
| `avatar_clips`: "hello", woman y man (2) | `data-clip` es `draft`, no `clean` | H5: el video reemplaza al clip limpio de I4 |
| `lookup`: frase con seña, deletreo y número | 5 fichas en vez de 4 | **THANK YOU ya no es una palabra visible**: se deletrea T-H-A-N-K, Y-O-U |
| `lookup`: J/Z con aviso | No existe "J and Z move in real fingerspelling" | P2: el texto cambió; ver también H9 |
| `avatar_visible`: `?avatar=asl` | El avatar ocupa 19,3 % del lienzo; se exige más de 25 % | Encuadre: `computeFraming` reserva espacio para los codos. No se averiguó desde cuándo falla |
| `pnpm smoke`: woman y man | Espera `/avatars/{woman,man}(_comic).glb` durante 20 s | P1 |

**Rendimiento.** Las pruebas de rendimiento pasan porque solo registran cifras. Con ollama en marcha, la mediana fue de
6 fps en letras y 8 fps en palabras, frente a 25 y 17 en la referencia del 18-12. No es una comparación válida: la carga
de la máquina era de 11, contra 3 entonces. Los archivos `docs/rendimiento*.json` se restauraron.

## 4. Inventario de archivos privados

Hashes completos en `i8/registro/privados.sha256` (2 599 archivos) y `i8/registro/modelos.sha256` (297). Esa carpeta no
va a git; el SHA-256 de cada lista es `f7705504…e09b` y `ad5c580e…71cf2`. Se verificaron los originales, el respaldo
`~/signseal_respaldo_i8/20261223-180045` (2,0 GB) y la release: **todo coincide**.

Rutas relativas a `apps/web/public/`, salvo la última. "¿Se regenera?" indica qué se comprobó en T01.

| Archivo | Fecha | SHA-256 | Script que lo genera | ¿Se regenera? |
|---|---|---|---|---|
| `models/avatar_asl_mujer.glb` (activo) | 20-12 09:47 | `660a4cf7…3587` | `e9b_dilatar.py` y `e10_mano.py` | **Sí, idéntico** desde `mujer/stages/e9/avatar_asl.glb` |
| `models/avatar_asl_hombre.glb` (activo) | 20-12 09:47 | `53e16950…4a26a` | los mismos | **Sí, idéntico** desde `hombre_v2/stages/e9/avatar_asl.glb` |
| `models/avatar_asl.glb` | 19-12 13:45 | `21db7fe9…1c6b` | `e9b_dilatar.py` | **Sí, idéntico**; es el hombre antes de `e10` |
| `avatars/private/letras/clips.json` | 23-12 10:55 | `31e3dc99…57d0` | `alfabeto_ourberglife/scripts` y luego `letras_v2/scripts/optletras.test.ts` | Hay copia idéntica (`letras_v2/cand/clips_final.json`); regenerarlo no se probó |
| `avatars/private/lifeprint/*.f16` (374) | 22-12 09:37 | lista | `tools/lifeprint/extraer.py` y luego `refinado_manos/scripts` | Hay copia idéntica de los 374 en `refinado_manos/elegidos` |
| `avatars/private/lhts/*.f16` (1 575) | 22-12 20:32 | lista | `learnhowtosign/scripts` y luego `refinado_manos/scripts` | Hay copia idéntica de los 1 575 en `refinado_manos/elegidos` |
| `avatars/private/{lifeprint,lhts}/index.json` | 19-12 y 22-12 | `172d81ff…0701`, `fa955937…d5e4` | `extraer.py`, `indice.py` | No se probó |
| `avatars/private/{woman,man}_{3d,adapt}.glb`, `index.json` | 18-12 | lista | `tools/avatars/gen3d/` (en git) | No se probó; no son los activos |
| `assets_src/avatar_asl/` (640 archivos, 1,9 GB) | 18 al 20-12 | lista | Trabajo de Blender 4.5.18 e imágenes generadas | **No**: parte de dibujos y pasos manuales. Solo existe aquí y en el respaldo |

Las carpetas de scripts sin ruta están en `/mnt/datos/asl-datset/derived/`; los `e*.py`, en `assets_src/avatar_asl/scripts/`.

**Parámetros de `e10_mano.py`.** No estaban escritos en ningún sitio y los valores por defecto del script no
reproducen los archivos. Se dedujeron comparando las mallas:

```bash
S=assets_src/avatar_asl; PY=/home/seven/asl/.venv/bin/python
$PY $S/scripts/e9b_dilatar.py $S/mujer/stages/e9/avatar_asl.glb /tmp/e9b.glb
$PY $S/scripts/e10_mano.py /tmp/e9b.glb /tmp/mujer.glb --dedo 0.78 --pulgar 0.84 --palma 0.76 --nudillo 0.02
```

**P3 (trabajo sin respaldo): se confirma a medias.** Los generadores existen, con informes, pero fuera del repo y del
respaldo del ejecutor, y los `*.test.ts` de ajuste se ejecutan desde `/tmp`. Se copiaron a
`~/signseal_respaldo_i8/generadores_T01_20261223/` (61 archivos, con `SHA256SUMS`). Los landmarks intermedios siguen en
un solo disco (`i8/PENDIENTES.md`, P-01).

## 5. Qué ve la persona

Lista completa, una fila por letra y por palabra, en [`inventario_visible.json`](inventario_visible.json). Se genera con:

```bash
node tools/audit/inventario.mjs --json docs/audit/inventario_visible.json
```

El script repite la regla de `withLifeprint` (`apps/web/src/lib/lifeprint.ts`). Se contrastó con la app real: la página
Words muestra "1950 of 1950 words", igual que el script.

### Letras

| Letras | Fuente | fps | Cuadros | Duración | Resolución |
|---|---|---|---|---|---|
| A–I, K–Y (24) | `letras/clips.json` privado | 30 | 1 (pose fija) | la fija el ritmo de deletreo | video de 1280×720 |
| J | `letras/clips.json` privado | 30 | 27 | 0,90 s; se acorta al deletrear rápido | trazo sintético, sin video |
| Z | `letras/clips.json` privado | 30 | 28 | 0,93 s; igual | trazo sintético, sin video |

- La J y la Z privadas son **idénticas** a las públicas: salen de la biblioteca, no del video. Las otras 24 difieren.
- `i8/correccion_letras_v2.patch` cambia los archivos públicos, así que **por sí solo no cambia ninguna letra en
  pantalla**: las 26 las tapa el archivo privado. Importa para T02 y T07.

### Palabras

| Fuente | Palabras | fps | Cuadros (mín. / mediana / máx.) | Resolución |
|---|---|---|---|---|
| Learn How to Sign (`lhts/`) | 1 575 | 29,97 (1 559), 30 (15), 59,94 (1) | 22 / 96 / 97 | 1280×720 |
| Lifeprint (`lifeprint/`) | 374 | 29,97 (365), 30 (9) | 9 / 58 / 258 | 1280×720 |
| Plantilla asl-signs (solo WHO) | 1 | 30 | 44 | sin dato |
| **Total** | **1 950** | | | |

De ellas, 167 pertenecen al diccionario original de 205; las otras 1 783 solo existen por los videos. El resto de las
palabras inglesas se deletrea.

`/practice/words` es otra lista: ofrece las 205 señas del diccionario con la plantilla asl-signs o el clip limpio, no
con el video. Una misma palabra puede verse distinta en Words y en práctica.

### Lo que esto cambia en los hallazgos de la rutina

| # | Estado en esta máquina |
|---|---|
| H1 | Se confirma en el código (`dt * 30 * s.speed`), con poco efecto hoy: a 29,97 fps el error es del 0,1 %. Solo ADVANCED RIDE STRATEGIES (59,94 fps) se ve a la mitad de velocidad: 1,77 s en vez de 0,88 s |
| H5 | Se confirma: 1 949 de 1 950 palabras usan clips de video. Los avisos de baja fidelidad cubren 46 señas; 35 de ellas tienen hoy video y ya no muestran aviso |
| H5 | De los 10 clips limpios de I4, 9 son palabras visibles, pero el video los tapa. El otro es THANK YOU, que ya no está entre las palabras visibles y se deletrea |
| P1 | Se confirma (§3) |
| P2 | Se confirma (§3) |
| P3 | Se confirma a medias (§4) |

**Nuevo: recorte a 3 segundos.** `clips_avatar.py` corta el tramo con la mano en alto a 3,0 s. Llegaron a ese tope 900
de los 1 575 clips de Learn How to Sign, y en todos la mano sigue visible al final. No se comprobó en cuántos se perdió
parte de la seña (`i8/PENDIENTES.md`, P-03).

**Nuevo: lo privado entra en el build.** `apps/web/dist` ocupa 196 MB porque incluye `avatars/private/` completo y los
GLB privados, y `https://localhost` los sirve. Solo escucha en `127.0.0.1` (P-02).

## 6. No cubierto

- No se midió la fidelidad de ninguna letra ni palabra: es T05 y T06.
- No se ejecutaron las E2E contra `https://localhost`, `pnpm test:parity` ni la ida y vuelta.
- Las E2E y el smoke no se corrieron con `?avatar=legacy`, porque no tienen esa opción (T04). A mano, Woman legacy carga.
