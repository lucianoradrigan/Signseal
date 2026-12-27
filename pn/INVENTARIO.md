# N01. Línea base e inventario (2026-12-26, código de `eb33d76`)

Todo lo que N02 a N11 necesitan para empezar. `D` = `/mnt/datos/asl-datset`; `S` = `/home/seven/asl` (repositorio de los scripts, en `4708888`).
Los tiempos detallados de cada video están fuera de git, en `D/derived/numeros/fuentes.json` (D-PN-11).

**Lo que más importa para lo que sigue**

1. **N02 tiene solo 4 personas de asl-signs para medir,** 2 por mitad, y las cuatro ya se usaron para elegir o calibrar M2. Los intervalos por persona saldrán muy anchos.
2. **asl-signs trae puntos, no video.** Lo que necesite imagen (mirar de cerca, R1) solo se puede medir con PopSign: 6 señas, 16 personas, video vertical de celular y una sola mano.
3. **El paquete no define la "lectura especial" (R2).** Ya se midió en v4 y no se adoptó. No esperes mejora por ahí.
4. **Todos los números de 0 a 100, 1 000 y 1 000 000 tienen al menos una referencia en el disco.** Faltan 2 de los 4 videos y no hacen falta para cubrirlos.
5. **WHOSE no tiene video.** HOW MANY y HOW MUCH sí.

---

## 1. Línea base

| Qué | Comando | Resultado |
|---|---|---|
| Tipos | `pnpm typecheck` | pasa |
| Unitarias | `pnpm -r test` | asl-core 293 y 3 omitidas · vision 52 · web 1 004 · 0 fallas |
| Contraste | `pnpm contrast` | 58 de 58 |
| Build | `pnpm build` | pasa; `dist` 532 MB, con lo privado |
| E2E | `pnpm --filter @signseal/web e2e letters testdrive a11y routes lookup presentacion practica --project=ui --workers=3` | **226 pasan**, 0 fallas, 0 omitidas, 12,2 min |

- **Omitidas:** `roundtrip.gen`, `handshapes.fit` y `clips.gen`. Son generadores que solo corren con una variable de salida; siempre se omiten.
- **E2E por archivo:** letters 2 · testdrive 1 · a11y 23 · routes 24 · lookup 9 · presentacion 2 · practica* 165. El ejecutor, con un solo proceso, obtuvo lo mismo en 27,2 min.
- **No corridas:** las demás E2E (zoom, spelling, review, `*.people` salvo perf, avatares `legacy`), `pytest` de la API y del analizador, `build:public`. Son de N11.

**Rendimiento** (`pn/rendimiento.json`, mediana de 3 corridas de `perf.people.spec.ts`, 3 de 3 pasan en cada una):

| | Cuadros/s | Visión, ms | Decisión p50, ms | Cuadros/s en `ml/rendimiento_m11.json` |
|---|---|---|---|---|
| Letras | 13,23 (15,22 · 13,23 · 12,06) | 27,75 | 59,14 | 24,51 |
| Palabras | 7,81 (7,81 · 7,93 · 7,74) | 114,13 | 97 | 8,17 |
| Turnos | 16,31 | — | 41,38 | 16,92 |

**Cuidado:** otro proyecto ocupaba 2 a 3 de los 12 núcleos (carga media 9 a 14). La caída de las letras frente a M11 coincide con esa carga y el código no cambió, pero no se comprobó que sea la única causa. Para la regla (d) de §4.1, mide el "antes" y el "después" seguidos, en la misma sesión; no compares con este archivo.
La "decisión" de esta prueba va de la captura del cuadro al resultado; **no** son los 20 ms de §4.1(d), que se refieren al modelo y la regla (M2 en el navegador: 12,45 ms).

Repetir: `SIGNSEAL_PERF_OUT=<abs> SIGNSEAL_PERF_I3_OUT=<abs> pnpm --filter @signseal/web e2e perf.people.spec.ts`, tres veces, y luego `node ml/rendimiento.mjs a.json b.json c.json`.

**Capturas:** `node pn/capturas.mjs antes|despues [url]`, con `pnpm dev` abierto (~27 s). Son 25 en `pn/registro/capturas/antes/`: 4 pantallas × 3 tamaños, a la vista y completas, más el menú del celular. Ninguna página se desborda. Se ve que Settings es una palabra más del menú, que Words abre en WHAT con las 1 916 palabras seguidas, que en 1366×768 los botones de las tarjetas del inicio quedan en el borde inferior y que Sentences ocupa una tarjeta aunque no existe.

---

## 2. M2: con qué se entrenó y con qué se puede medir

### 2.1 Código y pesos

| Qué | Dónde |
|---|---|
| Python | `S/.venv/bin/python` (3.14, torch 2.14.1 con CUDA, onnxruntime 1.31, mediapipe 1.1). GPU RTX 5060 Ti, 16 GB |
| Entrenar | `S/scripts/train/unified_v3.py` con `S/configs/v4/f3_tres.yaml`, experimento `m2_v4`, semillas 0, 1 y 2. `S/configs/v4/final.yaml` fija la entregada: la 0 |
| Módulos | `S/scripts/train/{unified_v2,m2,cache,seqdata,trainer,feats}.py`; preprocesado en `S/scripts/asl_preproc/` (`SPEC.md`) |
| Exportar | `S/scripts/train/export_v4.py m2` |
| Puntos de control | `D/experiments/v4/f3_tres/m2_v4_s{0,1,2}/`: `best.pt`, `last.pt`, `config.json`, `metrics.jsonl`, `summary.json` |
| Entregado | `D/release/modelos-v1.0.1`; ficha `fichas/m2_palabras_v4.model_card.md`; ONNX `bc8bae3b1a78c847…` |

- **Receta:** encoder d=128, 1,38 M de parámetros, 96 pasos, 205 señas más NADA, 80 épocas con paciencia 15, lr 1e-3, lote 256, EMA 0,999, 10 % de negativos, aumento de profundidad (z × 0,3 a 2,0; z = 0 en el 30 %).
- **Cifras que N10 debe reproducir:** `val_top1` 0,7266 (semilla 0) y 0,7309 (semilla 1), ~47 épocas y ~21 min por semilla. Es la **media de tres fuentes** en la mitad de elección (asl-signs, ASL Citizen y WLASL). Solo en asl-signs: 0,7246 y 0,7262.
- **La caché ya no existe:** estaba en memoria (`/dev/shm/asl_cache`). Rehacer: `ASL_CACHE_DIR=… ASL_SEGMENTER=segment_activity python S/scripts/train/cache.py build --name seq_v2` (135 s, 3,9 GB).
- Una variante destilada (`D/experiments/v4/f4_destilacion/m2_v4_kd_s*`) dio +1,5 puntos y no se adoptó.

### 2.2 Datos de entrenamiento y validación

Contado en `D/manifests/v4/splits_702010.parquet` y `v2/signs.parquet`, leyendo solo `train` y `val`, para las 205 señas.

| Fuente | Licencia | Entrenamiento: intentos / personas | Validación: intentos / personas | ¿Sirve para medir aquí (§4.1)? |
|---|---|---|---|---|
| **asl-signs** | CC BY 4.0 según PopSign y Google; **falta confirmarla** en las reglas de Kaggle | 55 359 / 15 | **14 609 / 4** (54 a 87 por seña) | **Sí** |
| ASL Citizen | Uso de investigación, no redistribuible | 4 461 / 36 | 1 207 / 10 | No: §4.1 no la nombra |
| WLASL | Uso académico | 799 / 45 | 414 / 13 | No, igual |
| Sin manos y reposo sintético | Propios | negativos | negativos | Solo como negativos |

**Corregido en N10 (2026-12-27):** aquí decía que M2 se entrenó también con ASL Citizen y WLASL, y no es así. Su `config.json` dice `n_train` 55 359, que son los de asl-signs, y sus negativos salen de ahí mismo. Las otras dos fuentes solo decidían en qué época parar. N10 reproduce M2 sin ellas y compara con la cifra de asl-signs, que sus registros guardan época por época (D-PN-21).

**asl-signs, validación.** Las mitades ya existen en `D/manifests/v6/val_halves.parquet`:

| Mitad | Personas (intentos) | Ya se usó para |
|---|---|---|
| elección | `34503` (3 714), `61333` (4 008) | parar el entrenamiento y elegir variantes |
| calibración | `18796` (2 849), `49445` (4 038) | temperatura y umbrales de la práctica |

- Puntos en `D/landmarks/v1c/asl_signs/` (48 fragmentos `.lmz`); se leen con `S/scripts/landmarks_io.py`. El original es `D/raw/asl_signs/asl-signs.zip` (38 GB).
- **No trae cuadros por segundo ni tamaño de imagen:** se asumen 30 y 9:16.
- Los intentos ya vienen recortados, casi sin reposo antes ni después. Medir "por el camino del navegador" exige añadirlo, y eso es una suposición que N02 debe escribir.
- Solo el 1,3 % de los intentos muestra las dos manos en más del 5 % de los cuadros. Es la causa probable de las 22 señas difíciles.

**PopSign, el único con video** (CC BY 4.0, vertical, celular en una mano):

| Conjunto | Dónde | Contenido | Estado |
|---|---|---|---|
| Piloto, partición **val** | `/mnt/datos/xodec_datos/adquisicion_20261013_001/popsign_piloto_ccby/game/val/{book,night}.tar`; puntos en `D/derived_v5/popsign_piloto/landmarks/` | 313 videos (153 + 160), 8 personas | Permitido por §4.1 |
| Muestra, partición **test** | `D/raw/popsign_v1_0/game/test/{apple,book,drink,water,yes}.tar` | 765 videos, 8 personas | No está entre T1–T5, pero no es validación: ver D-PN-12 |

- **No está probado que sus personas sean ajenas a asl-signs:** asl-signs nació de PopSign y la auditoría (`D/reports/v5/popsign_auditoria.md`) no pudo demostrarlo ni descartarlo. No las llames "personas nuevas".
- Las dos manos aparecen en el 0,56 % de los cuadros. De las 22 difíciles, solo tiene NIGHT.

**Las 22 difíciles** (`D/manifests/v6/known_limitations.csv`; 1 524 intentos en la validación de asl-signs): after, on, in, shop, yourself, each, ride, helicopter, before, jump, empty, read, chocolate, all, touch, night, fish, closet, giraffe, dance, chair, clean.

**No abrir:** T1–T5 (`D/manifests/v8/frozen_tests.json`), la partición `test` de cualquier manifiesto, el anexo A de `docs/reporte_i1_para_claude.md`. Los volcados `D/reports/data/v4/val_dump/f3_tres_m2_v4_s*.npz` son de validación, pero mezclan ASL Citizen y WLASL: filtra por `asl_signs`.

### 2.3 Cifras publicadas (ficha)

| Medida | Valor |
|---|---|
| Validación (calibración): top-1 · top-5 · macro-F1 | 0,728 · 0,868 · 0,697 |
| Práctica: cobertura | 0,700 |
| Práctica: precisión con otra seña al azar · parecida en el léxico · que M2 confunde | 0,998 · 0,983 · ≈0,92 |
| Pruebas ya gastadas: ASL Citizen · WLASL · asl-signs | 0,822 · 0,698 · 0,568 |
| Sin cara | 0,75 → 0,385 |
| Peores | there, hear, listen, sun, night |

### 2.4 La "lectura especial" (R2)

- **El manifiesto no la define.** Fija `practice_decision_v4` con `reading = null`; no trae ni la mezcla ni la lista de señas. Los casos dorados que la usan son ejemplos sintéticos (α = 0,25, objetivos 2 y 3).
- **Qué es:** leer la seña otra vez sin la mano no dominante y mezclar las dos lecturas.
- **Ya se midió** (`D/reports/v4/lectura_objetivo.md`, `S/scripts/eval/lectura_v4*.py`): a lo sumo 3,5 puntos, casi siempre menos de 1, con un ruido de 3,4. En las 22 difíciles, usando solo la segunda lectura, la cobertura **baja** de 0,57 a 0,52. No se adoptó.

### 2.5 Para armar el banco de N02

- **Cadena del navegador:** remuestreo a 30 → `OnlinePreprocessor` → `ActivitySegmenter` → `sample96` → M2 → compuerta de cara (0,7) → `practiceDecisionV4`. En `packages/vision/src/{words,resample,ladder,framing}.ts` y `packages/asl-core/src/words.ts`.
- **ORT en Node ya funciona:** `packages/asl-core/test/{models.parity,golden.e2e}.test.ts`, con casos en `D/release/modelos-v1.0.1/spec/golden/golden_v101/palabras_e2e.json`. `tools/audit/cargador.mjs` ejecuta TypeScript suelto.
- **De video a resultado en el navegador:** `tools/parity/{prep,make_y4m,eval,fps_sweep}.py` y `run.mjs`; E2E `words.people.spec.ts`. Resultado previo a ≈15 cuadros/s: 18 de 20 iguales (`tools/parity/out/fps_sweep.json`).
- **Señas que M2 confunde:** `S/scripts/train/{practice,practice_v4}.py`; utilidades en `S/scripts/eval/v4_lib.py`.
- **R5:** `ml/estado/M09.md:56`. BOOK, 8 corridas del mismo video: 3 correctas, 2 casi, 3 "se parece a FISH".

### 2.6 ASL-HG, para N09

- `D/raw/asl_hg/ASL_Raw_Images.zip` (877 MB). CC BY 4.0, DOI 10.17632/j4y5w2c8w9.1 (`D/licenses/asl_hg.md`).
- Dígitos 0 a 9: 100 fotos de 300×300 por persona y dígito, en `asl_dataset/<dígito>/P<n>_<dígito>_<id>.jpg`. Son 10 personas; sin P5 ni P10 quedan **8 y 800 fotos por dígito** (unas 65 marcadas como duplicadas).
- El 0 usa dos manos: fuera. **No hay puntos extraídos de los dígitos,** solo de las letras: N09 debe pasarlos por MediaPipe.

---

## 3. Videos de números

### 3.1 Los cuatro pedidos

Ninguno declara una licencia (campo vacío en su JSON). Se tratan como todos los derechos reservados.

| ID | Título y canal | Duración, fecha | Estado | Qué muestra |
|---|---|---|---|---|
| `6r8HDsBMk1E` | "Numbers 1 to 100 in American Sign Language", AASD Accessible Materials Project | 206 s, 2016-01-12 | En `D/videos/Numbers/` (13,7 MB, SHA-256 `46596e152ad08f09…`) | **1 a 100, completos y en orden,** de 5 a 205 s, entre 1,1 y 3,3 s cada uno |
| `Y4stD_ypaAI` | "How to Sign Numbers in ASL \| Ultimate Guide", Learn How to Sign | 734 s, 2022-09-06 | Ya estaba **entero**: `D/referencias/learnhowtosign/videos/20220906_Y4stD_ypaAI.mp4` (`d149509ac3bd10e4…`) | 0–30 (84–355 s) · 31–40, y 33, 44… 99 (366–414) · decenas 40–90 (423–434) · 97 y 68 (438–475) · 100 (475–493) · 1 000 (493–508) · 1 000 000 (540–561) |
| `hFCXyB6q2nU` | "Numbers 1 to 30 \| ASL - American Sign Language", ASL THAT | 105 s, 2013-11-11 | En `D/videos/Numbers/` desde el 27-12 (2,6 MB, SHA-256 `0f5ad6900a045de3…`); el 26 dio HTTP 403 | 1 a 30, de 10 a 100 s. Visto en N07: solo confirma la forma |
| `jjvzIgFNY9Q` | "ASL Numbers 1-100 \| Sign Language Numbers", Our Berg Life | 273 s, 2018-04-03 | En `D/videos/Numbers/` desde el 27-12 (8,1 MB, SHA-256 `afee632e24582585…`); el 26 dio HTTP 429 | 1 a 100. Visto en N07: solo confirma la forma, porque la mano tapa la boca |

`pn/registro/videos.tsv` da para `Y4stD_ypaAI` un recorte (250 000 000), no el video: usa la ruta de esta tabla. Es AV1; OpenCV no lo abre, `ffmpeg` sí.

### 3.2 Otras referencias que ya estaban

- **Learn How to Sign,** en `D/referencias/learnhowtosign/videos/`: `20220127_iHOyIMGF0q4` (636 s: 0–31, 40, 70, 90, 100, 1 000, 1 000 000; origen de casi todos los números activos) y `20201012_e48sS09jl8U` (679 s: 1–30, decenas 40–90, centenas, 1 000, 1 000 000, 34, 56, 68 y 97). Recortes y puntos ya hechos en `D/derived/learnhowtosign/{clips,landmarks}`: `Y4stD_ypaAI_00840` = 0, `iHOyIMGF0q4_03620` = 1 000, `iHOyIMGF0q4_03760` = 1 000 000.
- **Lifeprint,** en `D/videos/Signs/`: 36 números con video propio, "Numbers (1-30)" (`pwDIHUiyjdE`) y tres versiones de 16–19 (`oUE8Bb0UC40`, `LR36bN0IayA`, `DNq-7dbi7lQ`).

### 3.3 Cobertura

| Fuente | Números que tiene |
|---|---|
| Learn How to Sign (58) | 0–40, 44, 50, 55, 56, 60, 66, 68, 70, 77, 80, 88, 90, 97, 99, 100, 1 000, 1 000 000 |
| AASD (100) | 1–100 |
| Lifeprint (36) | 0, 4, 5, 10, 25, 30–40, 44, 50, 55, 60, 66–69, 76, 78, 79, 86, 87, 89, 96–98, 100, 1 000, 1 000 000 |
| **Solo AASD** (35) | 41–43, 45–49, 51–54, 57–59, 61–65, 71–75, 81–85, 91–95 |
| Ninguna | — |

`D/derived/numeros/fuentes.json` tiene, por número, cada fuente con archivo, inicio, fin y cómo se obtuvo el tiempo. Se rehace con
`python3 -I D/derived/numeros/fuentes.py pn/registro/n01/num6r8_numeros.json`.

**Al cortar (N07):**

- **AASD:** la columna izquierda (x < 336 de 1280) repite la mano desde otros dos ángulos. Recórtala antes de extraer los puntos, o MediaPipe puede seguir la mano equivocada.
- **`Y4stD` e `iHOy`:** cada capítulo mezcla frente, mano de cerca y lado. Usa solo el plano de frente.
- **`Y4stD`, 31–40, dobles y decenas:** van seguidos, y la mano cambia hasta 1 s antes que el rótulo. El corte sale del movimiento. El 33 se repite dentro de su tramo.
- **`e48s`, decenas:** el rótulo va ~1 s atrasado.
- **Variante:** AASD hace 16–19 pasando por el 10 (con el pulgar). Manda Learn How to Sign (§4.3).

### 3.4 Números que hoy se ven (N1, confirmado)

Están 1–30, 40, 55, 70, 90, 100, million, billion y trillion, como palabras.

| Estado | Números |
|---|---|
| ROJA (14 del 1 al 29) | 1, 6, 9, 10, 14, 15, 17, 18, 20, 21, 25, 27, 28, 29 |
| AMARILLA (15 del 1 al 29) | 2, 3, 4, 5, 7, 8, 11, 12, 13, 16, 19, 22, 23, 24, 26 |
| Los demás | AMARILLA: 30, 40, 55, 70, 90, 100, million, trillion. ROJA: billion |

- **Origen:** `iHOyIMGF0q4`, salvo ten (Lifeprint `6cQRAYfjdO0`, de doble movimiento), fifty five (Lifeprint `WHs2PAQXdTg`, que en realidad es "55 CHILDREN"), million, billion y trillion (Lifeprint).
- **Sin versión i8:** two, six, eight, nine, ten, eleven, thirteen, fifteen, seventeen, twenty, twenty three, billion.

---

## 4. Preguntas, para N05 y N06 (W1 y W2, confirmados)

| Pregunta | Estado hoy | Clip de hoy | Sin usar en Lifeprint (`D/videos/Signs/`) | En Learn How to Sign, `mgLolQA1AZI` |
|---|---|---|---|---|
| WHAT | AMARILLA | video | — | sí |
| WHERE | AMARILLA | video | — | sí |
| WHO | ROJA | plantilla, sin video | `PTmtGZ75zyY`, `_V31e361KV8` | 85–95 s |
| WHEN | ROJA | de una oración, `yMbCNCCht-I` | `w4ZFVkiZfSQ` | 103–112 s |
| WHY | ROJA | de una oración, `lRTRQCyuHNc` | `K0yp2v6Atxs`, `_pEFV5SwtoI` | 123–134 s |
| WHICH | ROJA | de una oración, `Tbova_8B_HE` | `cON2SoTQt0w`, `DlMZXBngGKM` | 134–144 s |
| HOW | ROJA | de una oración, `lwl_DA4H9ow` | `BaPzB4Xsq9Y`, `ey27yUR9_78` | 144–157 s |
| HOW MANY | no existe | — | `JEdOSD3AVbM`, `om4jPfJjzms`, `-29qu_WyX-s` | `g6X4lRA_MFo`, 573–584 s |
| HOW MUCH | no existe | — | `z-BwDb6w7ws`, `Lu7VJHlq0o0` | 157–165 s |
| WHOSE | no existe | — | **no hay** | **no hay** |

Hay más capítulos con preguntas en `fdNxdJs7xmA` (127–207 s) y `2Cq74Tna0z4` (440–518 s). Los candidatos salen de títulos y capítulos: **N06 tiene que mirarlos.**
Herramientas: `tools/audit/palabra_nueva.py` (admite `lifeprint:ID` y `lhts:CLIP@inicio-fin`) y `tools/audit/lotes.mjs`; su uso está al inicio de cada archivo.

---

## 5. Qué asume el menú, la lista plana de Words o la portada

### 5.1 Código

| Archivo | Qué asume |
|---|---|
| `apps/web/src/components/Layout.tsx` | `NAV` es el menú; se dibuja dos veces, para escritorio y celular. Settings es un elemento más |
| `apps/web/src/routes/Home.tsx` | Tarjetas `dir-spelling`, `dir-words` y `dir-sentences`; `first-time`, `scope-notice` |
| `apps/web/src/routes/Words.tsx` | `words-filter`, `words-list`, `words-empty`, `word-title`; casilla "Only question words (WH)"; abre en `what` |
| `apps/web/src/router.tsx` | `validateSearch` de `/words` solo admite `w`: **hay que añadir `c`** |
| `apps/web/src/lib/lifeprint.ts` | `WH`, la lista de preguntas |
| `apps/web/src/routes/LookUp.tsx:78` | Dice que los números "are not in SignSeal yet": **deja de ser cierto con N08** |
| `apps/web/src/routes/NotFound.tsx`, `apps/web/src/i18n/en.ts` | Enlace a `/words`; textos |

### 5.2 Pruebas

| Cambio | Se rompe o hay que revisar |
|---|---|
| **Settings como engranaje** (N04) | Buscan el enlace "Settings" del menú: `letters.spec.ts:17`, `practica_camara.spec.ts:39`. Si el engranaje conserva ese nombre accesible, deberían seguir |
| **Menú** (N04, N08) | `practica_movimiento.spec.ts:46` ("Progress" exacto), `review.spec.ts:50` (navegación "Main") |
| **Words sin lista al entrar** (N05) | `presentacion.spec.ts:6-11`, `lookup.spec.ts:100-103` (filtro "tips"), `practica_visual.spec.ts:95` (`words-empty`) |
| **`/words` sin parámetro ya no muestra un avatar** (N05) | `zoom.spec.ts:67,95,112,181,199`, `privacy.people.spec.ts:75`, `practica_visual.spec.ts:37` (sin foca en `/words`) |
| `/words?w=…` (debe seguir igual) | `avatar_clips:81-84`, `compare:68,136`, `speed:31`, `lookup:87,103` |
| **Portada** (N04) | Solo miran el `h1`: `presentacion:21`, `practica_visual:13`, `isolation:9`, `routes:32,45`, `a11y:20`, `privacy.people:98,111`. Ninguna usa `dir-*` ni `scope-notice` |
| Rutas nuevas (`/numbers`) | Añadirlas a los recorridos de `a11y`, `routes`, `practica_movimiento:70` y `practica_visual:87` |

El ejecutor repite `letters testdrive a11y routes lookup presentacion practica` tras cada tarea, pero **no** `zoom`, `compare`, `review`, `speed` ni `avatar_clips`: N04 y N05 deben correrlas por su cuenta.

### 5.3 Herramientas

- Hacen clic en `words-list button` por su texto: `tools/audit/memoria.mjs:74`, `tools/audit/fluidez.mjs:16,62`.
- Abren `/words`: `tools/audit/puertas.mjs:56`, `ml/capturas.mjs` (vetado: no se cambia), `apps/web/scripts/shots_i3.mjs`, `apps/web/audit/localReference.test.ts:25`.
- `pn/capturas.mjs` mide el "antes" y el "después": solo usa rutas y el botón del menú.
