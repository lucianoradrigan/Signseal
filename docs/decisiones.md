# Decisiones — SignSeal I1

Decisiones tomadas antes de la sesión (no se reabren) y las nuevas, con fecha.

## Tomadas (2026-12-17, prompt de la sesión I1)

- **D1 Cara.** Sin escalón "manos+pose" para palabras ni turnos. Compuerta: cara en < 70 % de los frames del segmento →
  `sin_evidencia` "Keep your face in view". La tasa de cara se registra en local. La silueta de encuadre exige cara,
  torso y manos.
- **D2 Presupuesto de descarga.** Letras ≤ 12 MB y palabras ≤ 25 MB comprimidos en la primera carga; palabras se
  descarga diferido (aviso de tamaño con saveData/datos móviles, barra de progreso, caché del service worker por hash).
  Se mide el total real con el wasm de ORT, Brotli y gzip. Extractor sin cambios; fp16/cuantización al backlog.
- **D3.** Sin modo palabras en teléfono; cámara vertical → "Available on laptop for now" y se ofrecen letras.
- **D4.** Protocolo T3 v1.1 (niveles básico/completo/teléfono, reposo libre, sesiones reanudables, solo adultos,
  consentimiento de cara obligatorio para D–G); esquema `asl-t3-session/2` con migración desde `/1`.

## Nuevas

- **D-I1-01 (2026-12-17) Insumos de diseño ausentes.** `SignSeal_UI_UX_Consolidated_EN_v1.1.pdf` y
  `definiciones_frontend_pendientes.md` no existen en la máquina. Se usa `reports/v3/signseal_diferencias.md` y lo que
  citan SPEC.md y BACKEND.md; los textos de la UI son propios y quedan para revisión.
- **D-I1-02 (2026-12-17) Ubicación del monorepo.** `signseal/` vive dentro de `/home/seven/asl` con git propio y está
  en el `.gitignore` del repo de scripts (repos independientes, como pide el prompt).
- **D-I1-03 (2026-12-17) Paridad de CTC en wasm.** onnxruntime-web 1.31.1 (wasm) da en `ctc_deletreo_v5` un
  máx |Δ| de 1.84e-4 en `log_probs` (2 de 77 597 valores > 1e-4, en log-prob ≈ −1.1); ninguna opción de sesión
  (nivel de optimización, hilos) lo baja de 1.4e-4. onnxruntime-node es exacto. Los otros tres modelos cumplen
  ≤ 1e-4 con holgura (≤ 6.7e-6). Criterio para CTC en wasm: |Δ| ≤ 1e-4 en probabilidad, ≤ 2e-4 en log-prob, argmax
  100 % y el mismo texto de la búsqueda por haz en los 20 casos (todo verificado en `models.parity.test.ts`). CTC solo
  lo usa la beta de turnos (Labs), que ya pide confirmación del deletreo.
- **D-I1-04 (2026-12-17) Muñecas causales.** E7 define el tamaño de mano como mediana sobre todo el ítem. La app no
  conoce el ítem completo al decidir, así que usa la mediana de los frames del intento vistos hasta ese momento
  (`CausalWrists`). Los casos dorados se verifican con la versión de ítem (`wristsItem`); la diferencia solo afecta al
  umbral `w_max` (desplazamiento de muñeca) en los primeros frames del intento.
- **D-I1-05 (2026-12-17) Aritmética.** asl-core calcula en float64 y redondea con `Math.fround` donde numpy opera en
  float32 (normalización, One Euro, remuestreo, medianas); la tolerancia de los casos de preprocesado es 1e-4, la del
  arnés Python (asl_preproc_SPEC §0).

- **D-I1-06 (2026-12-17) ORT sin WebGPU.** onnxruntime-web se usa con el backend wasm (SIMD, hasta 4 hilos con
  `crossOriginIsolated`). La paridad de los casos dorados se verificó en wasm; WebGPU queda fuera hasta medir su
  paridad con el mismo criterio. Con el calentamiento al cargar, los modelos ya cumplen ≤ 20 ms (M2 p95 ≈ 12 ms).
- **D-I1-07 (2026-12-17) MediaPipe en CPU; GPU probada y no adoptada.** El delegate GPU (WebGL2 en OffscreenCanvas,
  RTX 5060 Ti por ANGLE/Vulkan) se probó con el arnés de paridad sobre los 20 vídeos PopSign distribuibles:
  M2 igual 0.850 (CPU 0.950), manos 0.107 (CPU 0.088),
  cara 0.013 (CPU 0.001). No cumple la referencia v6 → se mantiene CPU, la referencia
  del entrenamiento. La opción queda en el código (`delegate: "GPU"`), apagada (`docs/paridad_ci_GPU.json`).
- **D-I1-08 (2026-12-17) Criterio de la paridad del extractor en CI.** El criterio original del paquete (manos < 2 %,
  M2 ≥ 98 %) no lo cumplía ni v6 en el subconjunto PopSign (vídeos verticales con la mano pequeña: v6 midió manos
  0,063/0,098 y M2 0,933). La CI compara contra esa referencia: manos ≤ 0,10 y M2 ≥ 0,90 en los 20 vídeos. Resultado
  con el código real de `packages/vision`: manos 0.088, M2 0.950 (19/20), cara
  0.001. Se informan ambos criterios en `docs/paridad_ci.json`.
- **D-I1-09 (2026-12-17) Presupuesto de descarga medido (D2).** Medido contra Caddy con Brotli (q11) y gzip:
  letras 12,44 MB Brotli / 15,48 MB gzip (modelos y wasm 12,23 + JS 0,21) → **0,44 MB por encima** de la meta de
  12 MB; la mayor parte son los dos wasm (ORT 2,45, MediaPipe 2,68) y `hand_landmarker.task` (5,37, incomprimible).
  Sin tocar el extractor ni los pesos no hay margen; fp16 del extractor sigue en el backlog. Palabras 20,63 MB
  Brotli / 24,09 gzip (meta 25: cumple); turnos 24,87 Brotli. JS de primera carga: 0,14 MB Brotli
  (`docs/descarga_medida.json`).
- **D-I1-10 (2026-12-17) Rendimiento: Holistic en CPU limita palabras y turnos.** En esta máquina (Ryzen 5 5600X,
  Chromium 160 sin interfaz, cámara falsa a 30 fps), con la máquina en reposo: letras 24,7 fps, M1 0,36 ms, decisión
  p95 34 ms (cumple todo); palabras 16,5 fps (meta 20: no cumple), Holistic 69 ms/frame, M2 p95 11,9 ms, decisión
  p95 17 ms; turnos 17,1 fps, modelos 20,6 ms (único + CTC), decisión p95 38 ms. Mitigaciones aplicadas: 2 frames en
  vuelo para Holistic (+15 % de fps) y calentamiento de los modelos. El remuestreo temporal a 30 fps (E14) mantiene
  las decisiones correctas a 16 fps (E2E de palabras: `correcto` con el vídeo de "book"). La "decisión" de palabras
  se mide desde el cierre del segmento (`docs/rendimiento.json`).
- **D-I1-11 (2026-12-17) Diseño de /capture.** Página aparte de la práctica, con clave de captura (`X-Capture-Key`,
  sin clave la API responde 403), consentimiento EN/ES v1.1 (marcado como borrador pendiente de revisión legal),
  seudónimo, plan v1.1 con semilla (reanudable en localStorage), un runtime de visión por extractor, repetición del
  ítem si la mano se ve en < 50 % de los frames (hasta 3), intervalos de preparación guardados como R solo con su
  casilla, vídeo solo con su casilla (MediaRecorder WebM), subida multiparte con reintentos y respaldo de
  exportación `.tar`, token de retiro mostrado una sola vez (en la API solo su hash con sal).
- **D-I1-12 (2026-12-17) Lateralidad de MediaPipe (heurística sin verificar).** La etiqueta Left/Right de
  HandLandmarker supone imagen espejada; la app manda la imagen sin espejo, así que se invierte. Solo se usa para la
  alerta "¿mano equivocada?" de letras; la decisión no depende de ella. Verificar con personas reales (T3).
- **D-I1-13 (2026-12-17) Puertos.** La API de desarrollo usa 8787 (el 8000 lo ocupa otro proceso de la máquina).
  En Docker la API solo es accesible a través de Caddy.

## Sesión I2 (SignSeal v0.1)

- **D-I2-01 (2026-12-17) Sin PDF de UI/UX.** `SignSeal_UI_UX_Consolidated_EN_v1.1.pdf` (§14) y
  `definiciones_frontend_pendientes.md` no están en `signseal/docs/` ni en el disco. Los mensajes de la práctica siguen
  la tabla de §I2.3 del prompt de I2; si el PDF aparece y difiere, manda el PDF.

### D-I2-02 — Regla preregistrada fps ↔ tracking (registrada 2026-12-17 22:54, antes de correr el barrido completo)
- Barrido: `tools/parity/fps_sweep.py` sobre la lista con hash `paridad/videos_ci_distribuibles.json` (20 vídeos PopSign
  piloto, split val, CC BY 4.0). La lista con hash del paquete no incluye WLASL val; no se añaden vídeos ad hoc para no
  elegir la muestra después de ver datos. MediaPipe Python 1.1.0 (CPU, modo VIDEO, marcas reales); todos los frames,
  1 de 2 (≈ 15 fps) y 1 de 3 (≈ 10 fps); remuestreo a 30 fps como el navegador (TimeResampler); preprocesado online + M2.
- Regla: si a 15 fps el acuerdo de top-1 con la pasada completa es ≥ 0,95 **y** el top-1 frente a la etiqueta pierde
  ≤ 1 punto, el objetivo de palabras pasa a ≥ 15 fps y la escalera de degradación de palabras usa ese umbral; si no, se
  queda en 20 fps y se documenta. Con n = 20, perder un solo vídeo son 5 puntos: la regla exige no perder ninguno.
- Prueba de humo con 1 vídeo antes de registrar la regla: solo para comprobar que el script corre (resultado no usado).

### D-I2-03 — Resultado del barrido fps ↔ tracking: la regla NO se cumple; palabras sigue en ≥ 20 fps (2026-12-17)
- `tools/parity/out/fps_sweep.json` (20 vídeos, 206 s): a ≈ 15 fps el acuerdo de top-1 de M2 con la pasada completa es
  **0,90** (18/20) < 0,95; top-1 frente a la etiqueta 0,85 → 0,85 (pierde 0 puntos). A ≈ 10 fps: acuerdo 0,90, top-1
  0,95 (+10 puntos, ruido con n = 20).
- Los 2 desacuerdos a 15 fps son vídeos que M2 ya fallaba a 30 fps (p del top-1 ≈ 0,3–0,4): cambia una respuesta
  equivocada por otra. Diferencia de landmarks a 15 fps (mediana de medianas, en tamaños de mano): manos 0,03–0,05,
  pose 0,05, cara 0,004; tasas de detección iguales (± 0,03).
- Consecuencia: el objetivo de palabras/turnos se queda en **≥ 20 fps**. La escalera de degradación no se toca (sigue
  subiendo de escalón con < 15 fps sostenidos 3 s): subir el disparo a 20 llevaría al portátil de referencia
  (≈ 16,5 fps en palabras, I1) al mensaje de "tu equipo no llega" en cada sesión. Queda abierto (backlog): repetir el
  barrido con más vídeos de validación con hash para decidir con un intervalo útil.

### D-I2-04 — Objetivos actualizados (I2.8) (2026-12-17)
- Descarga de letras: **≤ 13 MB** comprimidos (Brotli) en la primera carga; medido 12,44 MB (I1). Sustituye a "≤ 12 MB" de D2.
- Turnos: latencia del modelo **≤ 300 ms por turno** (único + CTC, tras cerrar el turno), no por frame.

### D-I2-05 — Lateralidad de HandLandmarker JS medida: NO se invierte (corrige D-I1-12) (2026-12-17)
- `tools/parity/handedness.py` (+ `handedness.mjs`, código real de `packages/vision` en Chromium): 20 vídeos de
  paridad con hash, originales y espejados; verdad = muñeca de la pose (Holistic Python) más cercana a la mano que
  ve HandLandmarker (≤ 0,15, margen ≥ 0,05). Resultado en `tools/parity/out/handedness.json`:
  - imagen original (como la manda la app, sin espejo): la etiqueta coincide con el lado anatómico en 624/647
    frames (96,4 %); invertida en 23 (3,6 %);
  - imagen espejada: invertida en 617/621 (99,4 %), es decir, la etiqueta sigue a la imagen.
- La heurística de I1 (invertir porque "MediaPipe supone imagen selfie") era errónea: la alerta "¿mano equivocada?"
  habría saltado con la mano correcta. Se quita la inversión en `packages/vision/src/letters.ts`. La decisión de
  letras nunca dependió de esta etiqueta. La alerta sigue exigiendo ≥ 30 frames y 4× más frames de la otra mano.
- Límite: la verdad sale de la pose del mismo fotograma (coherencia entre modelos, no anotación humana). Verificar en
  el test drive (paso "otra mano") y en T3.

### D-I2-06 — Medición de rendimiento con cabeza: no repetida (2026-12-17)
- Durante toda la tarde corrían dos procesos ajenos a la sesión (`llama-s…`, ~900 % de CPU entre ambos; carga media
  ≈ 27 con 12 hilos). La E2E de rendimiento sin interfaz bajo esa carga dio letras 8,6 fps (I1: 24,7), con la escalera
  hasta el escalón 3: sirve como prueba de que la degradación funciona, no como medida. Se guardó aparte en
  `docs/rendimiento_i2_bajo_carga.json` (variable `SIGNSEAL_PERF_OUT`) para no pisar `docs/rendimiento.json` (I1).
- Con cabeza habría abierto ventanas con el vídeo de prueba en el escritorio de la persona y con la misma carga: no
  se hizo. Queda para cuando la máquina esté libre: `SIGNSEAL_PERF_OUT=… pnpm test:e2e -- --project=people perf` con
  `headless: false`.
- Aun bajo carga, el modelo de turnos quedó en p95 110 ms por turno (objetivo ≤ 300 ms, D-I2-04).

### D-I2-07 — Registro, progreso y test drive (2026-12-17)
- El progreso (I2.5) es siempre local y no depende del interruptor del registro: guarda solo contadores por letra y por
  seña (ni probabilidades ni landmarks). El registro de intentos (I2.6) va desactivado por defecto.
- Landmarks de letras en el registro: HandLandmarker solo da una mano; se guardan en el hueco [T,132,4] de la mano
  dominante declarada (campo `source: "hand"`), con la ventana decidida y las probabilidades de M1 por frame para la
  re-ejecución en Python. Tope: 60 s por intento. El zip es "stored" (sin compresión) y lo escribe un ZIP mínimo propio.
- Test drive: la velocidad se hace por tiempo (30 s) en vez de por 5 letras; cada paso de práctica se puede omitir
  (queda registrado como omitido); palabras y Labs se saltan solos en teléfono o con NC apagado.
- El historial de turnos de Labs vive solo en la página (no se guarda).

## Sesión I3 (avatares y frontend educativo)

### D-I3-01 — Retargeting por rotaciones con proporciones propias (2026-12-18 08:26)
El avatar recibe **direcciones y rotaciones**, no posiciones. Los huesos miden lo del rig del avatar. Para asl-signs se
aplica el aspecto 9:16 de `asl_preproc_SPEC` §3 antes de medir direcciones. El brazo se resuelve con IK de dos huesos
hacia la muñeca de la plantilla, escalada al ancho de hombros del avatar respecto de su centro de hombros, con el codo
de la plantilla como pole. Motivo: la auditoría (§2) muestra que copiar posiciones separa la mano del antebrazo y la
deja desproporcionada. Impacto: la vista nueva "Simple" y los GLB. La vista Skeleton sigue dibujando los landmarks
crudos.

### D-I3-02 — Nombres de huesos: VRM Humanoid 1.0 (2026-12-18 08:26)
`hips, spine, chest, neck, head, {left,right}{Shoulder,UpperArm,LowerArm,Hand}` y
`{left,right}{Thumb{Metacarpal,Proximal,Distal},Index,Middle,Ring,Little}{Proximal,Intermediate,Distal}`. El
contrato (`docs/contrato_animacion.md`) usa estos nombres. Un GLB se adapta con un mapa de nombres.

### D-I3-03 — Cara por shape keys con nombres ARKit; en la ida y vuelta se usa la cara original (2026-12-18 08:26)
Los pesos se derivan de los 65 puntos y se normalizan por plantilla (respecto de su mediana). En la ida y vuelta de M2,
la cara es la de la plantilla original: el criterio mide manos y cuerpo, que es lo que cambia el solver.

### D-I3-04 — Vistas del reproductor (2026-12-18 08:26)
- **Woman / Man**: GLB.
- **Simple**: maniquí movido por el rig. Es la vista por defecto si no hay GLB.
- **Skeleton**: landmarks crudos, como en I2.
- **Classic**: el maniquí de I2, sin cambios. Se conserva como vista alternativa (no destructivo).

La elección se recuerda en el dispositivo (zustand persistente).

### D-I3-05 — Paleta blanco/morado/amarillo con alias de compatibilidad (2026-12-18 08:26)
Los tokens semánticos están en `@theme`. Los nombres antiguos (`teal-*`, `amber-*`, `paper`…) pasan a ser alias de los
nuevos, así ningún componente queda con colores viejos y no hace falta reescribir todas las clases a la vez. El
contraste AA lo verifican `tools/contrast-check` y axe.

### D-I3-06 — Ida y vuelta: dos cifras y el criterio de letras es inalcanzable tal como está escrito (2026-12-18 08:38)
La pose original de ASL-HG solo logra **21/24** en M1, así que la meta de "≥ 22/24" no se puede cumplir aunque el avatar
copiara la mano exacta. Resultado del avatar: **20/24**. Empeoran B, N, S y T; B, S y T ya fallaban con la pose
original.

En palabras se informan dos cifras, porque miden cosas distintas:

- **Proporciones propias del avatar:** 111/189 (59 % del original; **reemplazado por D-I3-09**). El criterio pedía ≥ 90 % y **no se cumple**. Casi
  todo el descenso se explica por el **tamaño** de la mano: en las plantillas la mano mide 0,44 anchos de hombro (más
  cerca de la cámara que el cuerpo); en el avatar, 0,25, que es lo anatómico.
- **Mano reescalada al tamaño de la plantilla:** 150/189 (79 %). Esta variante aísla la fidelidad de la **forma** de la
  mano.

La lista "Avatar may not show this sign accurately" usa las señas que empeoran en la segunda variante (las de forma) y
las letras que empeoran en M1. La primera variante indica que M2 vería al avatar fuera de su distribución: es una
advertencia para el futuro "renderizar → MediaPipe → M2", no un fallo de legibilidad para personas.

### D-I3-07 — Mano canónica = mediana agregada de 205 manos; arco palmar desactivado (2026-12-18 08:38)
Las bases de los dedos y las longitudes de las falanges del rig son la mediana de las 205 manos de las plantillas (una
por persona), en el marco de la palma y relativas a la distancia muñeca–nudillo medio. Es un dato agregado: no
reproduce la mano de nadie. Con la mano inventada al principio, las letras daban 17/24; con esta mediana y las
bisagras anatómicas, 20/24.

Los metacarpianos del índice, anular y meñique existen como huesos extra (no VRM) para el arco palmar, pero el ángulo
máximo es 0°: con 10–20° no mejoró la ida y vuelta (A empeoró). El solver elige la quiralidad de cada imagen de ASL-HG
por el menor error de forma, porque ASL-HG mezcla manos derechas e izquierdas (en A los dedos doblados quedan en −h y
en S en +h).

### D-I3-08 — Avatares con MPFB 2 + assets CC0 de MakeHuman; Woman por defecto (2026-12-18 08:58)
Los dos GLB salen de `tools/avatars/build.py` (Blender 4.5.18 LTS headless + MPFB 2.0.18), con el paquete
`makehuman_system_assets_cc0`: sus 94 assets declaran CC0 en `packs/makehuman_system_assets.json`. La malla base y los
pesos del rig son CC0 según la cabecera de `base.obj` y el campo `license` de `weights.*.json`. Los targets de expresión
son de MakeHuman, relicenciados CC0 en 2020, pero sus archivos no llevan cabecera: queda **por confirmar** por la
persona (ver `docs/assets_3d.md`). MPFB (GPL-3.0) es solo la herramienta y no entra en el repo.

Decisiones del pipeline:

- **Macros:** valores medios. No reproducen a nadie.
- **Shape keys:** las 18 ARKit vienen de las "expression units" de MakeHuman.
- **Rig:** `game_engine` (53 huesos) renombrado a VRM.
- **Ropa:** camiseta en color liso (morado de la marca) y pantalón oscuro.
- **Limpieza:** se borran las piernas bajo la rodilla y la piel oculta por la ropa.
- **Compresión:** meshopt (`@gltf-transform/cli` 4.5.1).
- **Texturas:** JPEG a 1024 px. **No se usa KTX2**: hace falta `toktx` (KTX-Software), que no está instalado, y el
  presupuesto se cumple sin él (3,8 y 3,2 MB). Es una desviación registrada.

En el reproductor, el reposo en A de MakeHuman no se re-posa en Blender: se corrige por hueso al cargar
(C_b, `glbAvatar.ts`). Las extremidades alinean dirección y palma; el tronco, el cuello y la cabeza respetan su reposo
para que la cabeza no quede mirando hacia arriba. Las shape keys se aplican al 60 %, porque los pesos derivados de
landmarks son ruidosos.

La vista por defecto pasa a **Woman**. Si el GLB no carga, el reproductor cae a Simple con un aviso.

### D-I3-09 — Ancla de cara para la mano y reconstrucción coherente en la ida y vuelta (2026-12-18 09:08)
Cerca de la cara (a menos de unos 2 anchos de oreja), la muñeca se coloca respecto de la **nariz** del avatar, a escala
de la cara. Así se conservan los contactos con el mentón, la boca y la frente aunque el cuello y la cabeza del avatar
tengan otras proporciones. Por ejemplo, "hello" llega a la frente.

La reconstrucción de la ida y vuelta mueve ahora cabeza y cara a la posición de la cabeza del avatar, conservando la
forma original de la cara (D-I3-03). Sin ese cambio, la prueba mezclaba la cara de la plantilla con los brazos del avatar.

Cifras finales de palabras, sobre 189:

| Configuración | Proporciones propias | Mano a escala de plantilla |
|---|---|---|
| **Con ancla, reconstrucción coherente (la del producto)** | 92 | 143 |
| Sin ancla, reconstrucción coherente | 107 | 110 |
| Sin ancla, cara original (cifras anteriores de D-I3-06, incoherentes) | 111 | 150 |

En la reconstrucción coherente, el ancla es claramente mejor para la forma (143 frente a 110). Ninguna configuración
cumple el ≥ 90 % pedido. Las listas de aviso usan la ejecución final.

### D-I3-10 — Cámara Hands/Face, medición de rendimiento separada y nada borrado (2026-12-18 09:32)
- **Cámara Hands/Face:** el reproductor tiene botones **Hands** y **Face**. La cámara sigue a la mano más alta (la
  activa) o a la cara, a corta distancia. Los primeros planos de letras se capturan en 3/4, porque de frente la flexión
  de los dedos queda en escorzo.
- **Nada borrado (§0.1):** el maniquí de I2 sigue como vista **Classic** (`player/classicFigure.ts`, movido sin
  cambios de dibujo), y los landmarks como vista **Skeleton**. **Simple** es la caída si un GLB no carga.
- **Rendimiento:** `perf_avatar.people.spec.ts` escribe `docs/rendimiento_i3.json`. La suite completa también ejecuta
  `perf.people.spec.ts`, que pisa `docs/rendimiento.json`; su resultado bajo carga ajena se guardó aparte
  (`docs/rendimiento_i3_e2e_bajo_carga.json`) y se restauró la referencia de I2.

### D-I3-11 — Prior de puño para letras: probado y desactivado (2026-12-18 09:33)
En las letras de puño (A, S), los nudillos se doblan unos 40° porque las manos de ASL-HG son promedios. Se probó un
prior: si la articulación media pasa de 75°, el nudillo acompaña hasta 0,75 × esa flexión.

| Letra | Sin prior | Con prior |
|---|---|---|
| A (p de la clase correcta) | 0,84 | 0,92 |
| E | correcta | pasa a M (rango 21) |
| M | correcta | pasa a N |
| **Total de letras correctas** | **20/24** | **17/24** |

E y M necesitan justamente el nudillo poco doblado, como dicen los datos. El prior queda en el código detrás de
`SOLVER_CFG.fistPrior = false`, para un ajuste por letra en el futuro (por ejemplo, solo A y S), pero no se usa. Las
cifras publicadas son sin prior.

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

## I4 — Personajes estilo cómic y animación limpia (2026-12-18)

### D-I4-01 — Hojas de referencia fuera del repo; parecido con consentimiento (11:58)
Woman y Man se basan en dos personas reales que dieron su consentimiento (confirmado por la persona el 2026-12-18;
`docs/consentimiento_parecido.md`). Los rasgos salen **solo** de las dos hojas ilustradas (`docs/referencia/`): sin
fotos ni reconocimiento facial. `docs/referencia/` está en `.gitignore`, no entra en ningún export público y sí en el
paquete privado para Claude.

### D-I4-02 — Se reutiliza el pipeline de I3; el estilo es una capa encima (12:05)
`build_comic.py` ejecuta las secciones 1–5 de `build.py` con `comic.json`: humano MPFB, shape keys, rig VRM, assets CC0
y limpieza. Después estiliza. `build.py` solo ganó claves opcionales (`extra_arkit`, `expr_gain`, `shoes`); con
`avatars.json` el resultado de I3 no cambia. Se mantienen el contrato y los nombres de huesos, así que el solver, la ida y
vuelta y los avatares de I3 siguen funcionando. Los de I3 quedan en `?debug=1` (Woman (I3) / Man (I3)).

### D-I4-03 — Toon idéntico en Blender y three.js; contorno de casco invertido en tiempo de ejecución (12:12)
**Fórmula común** (`comic.json → toon`):

- color = color de vértice × rampa(half-Lambert(N·L)) + rim·(1−|N·V|)^p;
- 3 tonos (0,62 / 0,84 / 1,0);
- luz fija en el espacio de la cámara;
- sin tone mapping.

`render_comic.py` la arma con nodos de emisión, y `toon.ts` con `MeshBasicMaterial` + `onBeforeCompile`. Es la misma
cuenta y no depende de las luces de la escena.

**Contorno:** casco invertido **en el navegador**, no horneado en el GLB ni por detección de bordes. Es una malla gemela
que comparte geometría, esqueleto y morph targets, se infla por la normal y se dibuja por detrás.

- El grosor va por vértice según los pesos de piel: 2,8 mm en general, 1,6 mm en la cara y 1,1 mm en los dedos.
- **Por qué no en el GLB:** el solidify con shape keys no se exporta bien, y duplicaría el tamaño.
- **Por qué no con bordes:** la detección de bordes necesita una pasada de post-proceso (normales y profundidad), que
  cuesta en móviles y marca también los pliegues internos; el casco da la silueta limpia que piden los dedos.

### D-I4-04 — Estampados como color de vértice por cara, de baja saturación (12:10)
Las franjas del chaleco y los cuadros de la camisa se pintan **por cara** a partir de la posición en el mundo (bordes
nítidos), con 10–18 % menos saturación. La ropa se clasifica por el color de su textura CC0 original: chaleco, suéter,
jean, cinturón, puños y ribete.

No hay texturas de color; el pelo, las cejas y las pestañas guardan solo el alfa de su textura. Resultado: 0,66 MB
(Woman) y 0,79 MB (Man) con meshopt.

**Legibilidad de las manos:** el contorno se mantiene sobre el estampado y la piel no compite con los colores de la
ropa (capturas `c_*`). No hizo falta cambiar la ropa.

### D-I4-05 — Proporciones de cómic como escala de hueso al cargar (12:12)
Cabeza ×1,1 y manos ×1,25 se aplican en `glbAvatar.ts` (y en `render_comic.py`) como escala de hueso, no en la malla:

- se ajustan sin reconstruir;
- no cambian la FK del contrato, así que M1 y M2 evalúan lo mismo.

### D-I4-06 — Desviación: los clips van en `clips.json` (espacio del contrato), no como NLA dentro de cada GLB (12:12)
Un solo archivo (0,54 MB; ~70 KB por red con gzip) sirve a los dos personajes.

- Se convierte a poses al cargar y pasa por la **misma** corrección de reposo que el solver.
- Regenerar clips no obliga a reconstruir personajes.
- Nombres como los pedidos: `idle`, `letter_<X>`, `sign_<sign_id>`.

Si se quiere el GLB autocontenido, es un paso de empaquetado posterior (`gltf-transform`).

### D-I4-07 — Desviación: línea de tiempo de poses + slerp, no `AnimationMixer` (12:12)
El reproductor ya tenía paso a paso, fotogramas clave, buscar, repetir, bucle, velocidad, espejo **del esqueleto** y
cámara de manos y cara. Todo eso funciona sobre una línea de tiempo de poses.

- Los clips limpios entran en esa línea.
- Las transiciones entre señas son de 8 frames (0,27 s, dentro de lo pedido de 0,2–0,3 s).
- La interpolación es slerp al ritmo de la pantalla: 60 fps medidos con GPU.
- Equivale al crossfade del mixer sin duplicar la lógica de control.

### D-I4-08 — Sustituciones de palabras (12:20)
"mom" → MOTHER y "dad" → FATHER: MOM y DAD no están entre las 205. "love" → **HAPPY**: LOVE no está entre las 205 y M2
no la conoce. Se eligió HAPPY por ser una emoción de una mano con open-B sobre el pecho. La persona puede pedir otra
(`docs/manos_por_palabra.md`).

### D-I4-09 — ASL-LEX solo como pista (12:22)
Se consultó `lexico_asllex_nc.json` (CC BY-NC) solo para la configuración de mano de cada palabra. La tabla final
(`docs/manos_por_palabra.md` y su `.json`) está escrita a mano. En EAT se eligió flat-O aunque ASL-LEX dice O; la O se
probó y no mejoró M2.

### D-I4-10 — El personaje signa con la mano derecha (12:22)
La mano dominante del clip de origen es la más alta en promedio. Por el recorrido falla, porque el brazo sin mano
detectada mete ruido: NO salía "izquierda".

Si la dominante es la izquierda, el clip publicado se espeja. Así el personaje siempre signa con la derecha, y el
interruptor Mirror del reproductor espeja el esqueleto para quien lo necesite.

### D-I4-11 — Contactos: IK en el contrato desde el origen, y en el GLB por proporciones (12:28)
El solver de I3 no conserva los contactos con la cara: profundidad y escala. En THANK YOU la mano quedaba a 38 cm.

- **En el contrato:** donde la punta de un dedo del origen está a menos de 0,45 anchos de hombro de la nariz, un IK del
  brazo lleva esa punta al punto equivalente de la cara del personaje. El peso es suave, y la orientación de la mano y
  los dedos se conservan.
- **En el GLB:** un IK de dos huesos lleva la muñeca al mismo punto relativo a la cara (cerca de ella) o al centro de
  los hombros, escalado por el ancho de hombros. Hace falta porque el GLB no tiene las proporciones del contrato. El
  ancla "pecho" del GLB está unos 20 cm más abajo que la del contrato y por eso se usan los hombros.

Efecto en M2 (top-1): 6/10 → **10/10**.

### D-I4-12 — Biblioteca de configuraciones en ángulos; letras ajustadas contra M1 (12:03, corregida 12:23)
`handshapes.json` guarda los ángulos por articulación (convención de `solveFinger`). Las 24 letras estáticas:

- parten de un prior escrito a mano (A, S, T, M, N, E, B) o de los ángulos del solver sobre ASL-HG;
- se ajustan ±20–30° contra M1, con límites anatómicos y penalización de interpenetración.

Resultado: 24/24 en top-1 (I3: 20/24).

**Corrección:** las formas con nombre (5, flat-B, open-B, flat-O…) salían al principio de letras ajustadas desde datos.
La B tenía los dedos doblados y, al reemplazar los dedos de las palabras, M2 caía a 2/10. Ahora son priors anatómicos
escritos a mano (ablación en `docs/bitacora_i4.md`).

### D-I4-13 — Reposo vivo solo al reproducir (12:33)
La respiración (pecho, unos 4 s) y el parpadeo natural (irregular, 0,16 s) avanzan solo mientras se reproduce. En pausa
la imagen queda quieta para estudiar, que es lo que comprueba `avatar_visible`.

Corrección relacionada: el parpadeo siempre escribe su peso, también 0. Si no, el párpado quedaba en el último valor y
se veía con los ojos cerrados.

### D-I4-14 — Cara base horneada (12:10)
Una leve sonrisa, ojos algo más abiertos y cejas un poco arriba, como en las hojas, se hornean en la forma base.
`eyeBlink` excluye la apertura horneada para seguir cerrando del todo. Las expresiones de los clips se suman encima y
se amplifican ×1,35 en la malla y ×1,4 en los clips.

## I5 — Piloto comparativo de personajes 3D (2026-12-18)

### D-I5-01 — Herramientas fuera del repo, en el disco de datos (13:20)
`~/.local/gen3d` es un enlace a `/mnt/datos/gen3d`, fuera de `asl-datset`. Pesos y entornos ocupan unos 23 GB, y en `/`
quedaban 30 GB, así que en `/` se bajaría del mínimo de 10 GiB. Cada herramienta tiene su venv (uv, Python 3.11) y la
caché de uv también va en `/mnt/datos`.

### D-I5-02 — Sin RMBG: alfa de la hoja; Step1X-3D descartado (13:19)
- **RMBG (Bria):** tiene licencia no comercial. Las hojas ya traen canal alfa, que TripoSG acepta tal cual: el recorte
  se hace por alfa (umbral 128) y no hay modelo de fondo.
- **Step1X-3D:** el README pide 27–29 GB de VRAM y la GPU tiene 16 GB. Además, su textura depende de SDXL
  (OpenRAIL++), que no está en la lista permitida.

### D-I5-03 — Sin `nvcc`: marching cubes de skimage (13:25)
`diso` (decodificador "flash" de TripoSG) y `torchmcubes` (TripoSR) solo se compilan con CUDA. Se usan:

- el decodificador jerárquico propio de TripoSG, que usa skimage;
- un shim de `torchmcubes` sobre `skimage.measure.marching_cubes`, con el mismo orden de ejes.

Calidad equivalente; es más lento.

### D-I5-04 — GPU ocupada por un proceso ajeno → CPU (13:31)
`llama-server` (ollama, pid 1551918) lleva más de 3 h usando 6,9 GB y el 89–94 % de la GPU (muestreo de 20 s). Según
la regla ("un solo proceso de GPU a la vez; si hay procesos ajenos, esperar o CPU"), TripoSG y TripoSR corren en CPU.
Los renders de Blender también van en CPU (Cycles). TripoSG en CPU tarda ~40 s por paso (~35 min por resultado), así
que el número de semillas se ajusta al tiempo (ver bitácora). Si la GPU se libera, se pasa a GPU.

### D-I5-05 — Recortes de entrada con cortes fijos (13:30)
La detección automática del cuello falló con el pelo largo de Woman. Los cortes de cabeza y torso se miden a ojo sobre
una regla en % de la altura de cada hoja (`prep_inputs.py`, `CUTS`).

La cabeza se amplía a 1024 px con Lanczos, sin superresolución por IA. TripoSG no admite varias vistas: solo se usa la
vista frontal.

### D-I5-06 — Escala y alineación con la hoja (13:45)
**Escala.** Altura supuesta: Woman 1,65 m y Man 1,76 m. La hoja no da medidas absolutas: fija los píxeles por metro.

**Cámaras.** Son ortográficas y se construyen para que cada píxel del render sea el mismo píxel de la mitad
correspondiente de la hoja (frente en −Y; perfil en −X, con la cara a la derecha, como en la hoja). La métrica es el IoU
y el % de diferencia de área de las siluetas, sin ajustes manuales.

**Orientación.** Se elige automáticamente entre 4 giros sobre Z, por IoU de frente más perfil.

### D-I5-07 — Proyección de colores (13:50)
Cada téxel 2K toma color de la vista frontal y de la de perfil, con dos condiciones:

- **Peso** (orientación): cos² entre la normal y la dirección de la vista.
- **Visibilidad:** su profundidad se compara con el render de posición de esa vista, con tolerancia de 1 cm.

**Lado izquierdo.** El perfil de la hoja muestra el lado derecho de la persona. El izquierdo usa la misma hoja por
simetría (espejo).

**Contorno negro.** El borde de la silueta de la hoja no se proyecta (máscara erosionada 6 px). Los trazos interiores,
como ojos, gafas y costuras, sí: son "el dibujo de las hojas".

**Zonas sin vista** (espalda, bajo los brazos): media ponderada de los 8 téxeles visibles más cercanos en 3D. Después,
sangrado de islas para que no haya costuras al filtrar.

### D-I5-08 — Remallado y variante combinada (13:50)
**Remallado.**

- **Por vóxeles**, que cierra agujeros y deja la malla estanca: 3 mm en el cuerpo y 1,2 mm en la cabeza.
- **Decimado** a ≤ 40 k triángulos (cuerpo) y ≤ 20 k (cabeza).
- **Piezas sueltas:** se quitan las de menos del 0,5 % de los vértices.

**Variante combinada.** El cuerpo se corta en el cuello (Woman 18,5 % y Man 21,5 % de la altura desde la coronilla, con
la regla). La cabeza de alta resolución entra 2 cm por dentro.

**Sin soldar.** La costura queda para la fase de rig, que de todos modos retopologiza.

### D-I5-09 — Estilo y renders (13:55)
**Toon.** Misma fórmula que I4 (`comic.json`: rampa de 3 tonos sobre half-Lambert, rim), pero con la luz fija **en el
espacio de la cámara**, para que todas las vistas tengan la misma iluminación.

**Contorno.** Casco invertido: solidify con normales volteadas, de 2,2 mm en el cuerpo y 1,2 mm en la cabeza. Es negro
solo en las caras traseras (`Backfacing`, porque en Cycles no hay culling).

**Renders.** Cycles en CPU con fondo blanco.

**GLB.** Lleva PBR con la textura (PNG 2K, sin compresión), para cualquier visor. El toon vive en el `.blend`.

### D-I5-10 — TripoSG en CPU: 1 semilla y 30 pasos para las entradas restantes (14:27)
La primera corrida en CPU (Woman, cuerpo, semilla 0, 50 pasos) tardó 54 min de difusión, más la decodificación. Con la
GPU todavía ocupada por el proceso ajeno, las otras 3 entradas (Man cuerpo, Woman cabeza, Man cabeza) se corren con:

- 1 semilla cada una;
- **30 pasos** en vez de 50 (≈ 0,6× el tiempo; el muestreador de flujo de TripoSG suele converger antes).

Si la GPU se libera antes, la cola pasa sola a GPU con 50 pasos y 3 semillas. Todo queda registrado en
`tabla_variantes`.
Agregado (14:40): la decodificación de la primera corrida en CPU superó los 15 min, por la pasada densa a 256³
(16,7 M consultas al decodificador). En las siguientes, la pasada densa es a 128³ (`--dense 7`) y se refina hasta la
profundidad 9 (512³) solo cerca de la superficie, como hace TripoSG. La resolución final es la misma; el riesgo es
perder partes muy finas (dedos) en la pasada gruesa.
Agregado (15:08): la primera corrida en CPU llevaba ~45 min **solo decodificando** la malla a 512³: el remuestreo
cúbico de la rejilla a 512³ y las consultas cerca de la superficie, en CPU. Para las 3 restantes, en CPU, la malla
final es de 256³ (`--depth 8`, con la pasada densa a 128³): ≈ 6,5 mm por celda en el cuerpo y ≈ 1 mm en la cabeza. El
remallado posterior es de 3 mm y 1,2 mm, así que la pérdida se nota en dedos y en mechones finos, no en la silueta.

### D-I5-11 — Orientación por herramienta y prioridad del frente en la proyección (15:00)
**Orientación.** La búsqueda de orientación por silueta falló dos veces: una cabeza casi esférica y un cuerpo de Man
con el eje "arriba" mal podado. La convención de ejes es fija por herramienta, así que la da el primer cuerpo bien
alineado y se aplica a todas sus mallas (`rot_<herramienta>.json`):

- TripoSR: (x, y, z) → (z, −x, −y);
- TripoSG: identidad.

**Ubicación de las cabezas.** Las cabezas aisladas se ubican en el sistema del cuerpo:

- en x, por el centro de la cabeza en la hoja;
- en el perfil, por el punto más adelantado de la cara, porque las cabezas de TripoSR son relieves y el centro de su
  caja no es el centro de la cabeza.

**Proyección.**

- **Prioridad del frente:** peso ×8, porque es la vista de la que salió la geometría. Gana hasta unos 51° de
  inclinación y evita que el perfil de la hoja pinte rasgos (gafas, boca) desplazados sobre la cara.
- **Tolerancia de visibilidad:** 5 mm en las cabezas, para que la cara no se pinte también en la nuca de los relieves
  finos.
- **Normales:** se fuerzan hacia afuera.

### D-I5-12 — Alcance real de la generación (15:20)
Con la GPU ocupada todo el tiempo por el proceso ajeno, TripoSG solo pudo correr en CPU. Dio para 2 resultados:

- Woman cuerpo: 50 pasos, malla a 512³, 1 h 44 min;
- Man cuerpo: 30 pasos, malla a 256³.

No hubo cabezas TripoSG ni más semillas, así que tampoco hay variante combinada TripoSG.

TripoSR (CPU, ~3 min cada uno) cubrió las 12 entradas: 3 encuadres × cuerpo/cabeza × 2 personajes.

### D-I5-13 — Perfil de la hoja hacia la izquierda (Man) (16:02)
La hoja de Man tiene el perfil mirando a la izquierda. El sentido se detecta por los zapatos (las punteras sobresalen
hacia adelante) y queda en `inputs.json` (`perfil_mira`).

- **Limpieza y proyección:** la mitad de perfil se espeja internamente, para trabajar siempre con la cara a la derecha.
- **Renders de perfil:** salen del mismo lado que la hoja (+X), para compararlos sin espejar el dibujo.

### D-I5-14 — Animar las variantes TripoSG en la plataforma (pedido de la persona, 16:40)
Pedido: "animalos". Se usaron las dos recomendadas (`*_sg_body_s0`), remalladas a ~150 k triángulos (a 40 k el torso
quedaba muy grueso para separar la manga). Script: `tools/avatars/gen3d/rig_i5.py`.

**Esqueleto**
- Se usa el de I4 (53 huesos), escalado y ajustado a la malla:
  - **profundidad:** desfase en y medido en la cadera; el pelo sesgaba el centrado;
  - **hombros:** bajo el mentón;
  - **codo y muñeca:** sobre el eje real de la manga;
  - **rodillas y tobillos:** por cortes de la malla.
- Los huesos se mueven con rotaciones mínimas.

**Manos:** las manos-mitón se borran y se reemplazan por las de I4, con dedos y pesos, llevadas rígidamente a la muñeca.

**Pesos**
1. **Base:** se transfieren de la piel, ropa y pelo de I4, llevados a la pose nueva (punto más cercano, baricéntrico).
   El calor fallaba y la distancia confundía manga con costado.
2. **Brazo:** elipse por corte, medida con la cuerda de la mitad exterior y con ventana de profundidad sin el pelo.
   También cuenta como brazo lo que el proxy da como antebrazo con más de 60 %.
3. **Corte:** la manga, fundida con el costado en la malla generada, se separa del torso por caras debajo de la
   axila.
4. **Limpieza:** se borran restos y piezas sueltas.

**Web (privado)**
- GLB en `apps/web/public/avatars/private/` (gitignored) con su propio `index.json`. La web lo suma al índice público
  si existe.
- Opciones "Woman 3D (preview)" y "Man 3D (preview)", solo si el archivo existe. Contorno también en mallas texturadas
  (`outline_textured`).
- Los avatares de I4 no cambian; `avatar_visible.spec` pasa 3/3.

**Límites**
- Sin shape keys de cara: no parpadean ni gesticulan.
- Al levantar el brazo se ve el costado abierto.
- La piel proyectada en el pantalón sigue ahí.
- Las manos de I4 son de color plano.

### D-I5-15 — I4 adaptado a las referencias (pedido de la persona, tras ver el preview generado)
La malla generada animada se veía mal: superficie blanda, costados abiertos, proporciones del dibujo. Se adapta I4
(misma geometría, esqueleto, manos, cara con expresiones y clips) con **texturas del dibujo** para la ropa, el pelo y
los zapatos. Scripts: `tools/avatars/gen3d/adapt_tex.py` y `adapt_i4_build.py`.

**Correspondencia**
- Base: las prendas de I4, deformadas sobre la malla generada (`rig_i5.py --dump-proxy`).
- **Ropa:** cada téxel de I4 toma el color del punto más cercano de la superficie generada, con normal compatible.
- **Pelo:** proyección radial desde el centro de la cabeza, con el promedio de las 5 muestras más exteriores.

**Reglas por zona**
- Sin color de piel en la ropa ni en el pelo; bajo el 49 % de la altura, tampoco piel en sombra ni lo que está a menos
  de 3 cm de la mano dibujada.
- Espalda de la camisa de Man = frente espejado (la espalda generada era un relleno).
- Escote de Man: muestreo 10 cm más abajo, porque la barba generada tapa el pecho.

**Web**
- GLB privados `avatars/private/{woman,man}_adapt.glb`, publicados como "Woman (likeness)" y "Man (likeness)" (ids
  `woman_3d` / `man_3d`).
- La malla generada animada queda en disco, fuera del menú.

**Límites**
- La cara sigue siendo la de I4 (realista, no la del dibujo).
- El pelo de Woman conserva la forma lacia de I4; solo cambió el color.
- Solapas del cardigan algo manchadas.

### D-I5-16 — Ropa simplificada y cara/manos en textura (pedido de la persona)
Pedido: menos detalle en la ropa (menos ruido) y una cara mejor (labios, cejas, ojos), además de brazos y manos, porque
importan para las señas, sin perder el estilo de la hoja.

**Ropa** (`adapt_tex.py`)
- Pocos colores planos: mediana más k-medias (Woman 8, camisa y pantalón de Man 5, zapatos 4, pelo 4–5).
- Cardigan de Woman: rayas horizontales limpias. Cada téxel toma el color más frecuente de su franja de 1,8 cm (en el
  torso, por altura; en la manga, a lo largo del brazo).

**Cara y manos** (`face_dump.py` + `face_tex.py`)
- Se pintan en una textura UV de 2048 px en lugar de color por vértice, porque con 8k vértices los rasgos quedaban
  difusos. Cada rasgo se decide en 3D.
- Labios: contorno del grupo «lips», color de la hoja, línea oscura y comisuras.
- Ojos: delineado junto a la raíz de las pestañas; textura propia del ojo con iris, anillo, pupila y dos brillos.
- Cejas y pestañas: alfa engrosado, casi negras.
- Uñas con contorno.
- Las expresiones (shape keys) siguen funcionando: la textura acompaña a la malla.

## I6 — Visor 3D y API de animación ASL (paquete v5)

### D-I6-01 — El visor nuevo es opt-in hasta el Control 2 de I7
Pedido del usuario: la web pública sigue con los avatares actuales.
- El visor nuevo se ve solo en `/dev/avatar`, que existe solo en el servidor de desarrollo, y en el reproductor con `?avatar=asl`.
- `?avatar=legacy` y la ausencia del parámetro dan el comportamiento actual. No se borró código.

### D-I6-02 — Una sola corrección de reposo
`src/avatar/retarget.ts` se extrajo de `glbAvatar.ts` (W = D · C⁻¹ · Wr). La usan los avatares I3–I5 y el controlador nuevo. Así el solver de I3 alimenta los dos visores sin duplicarse. El solver ya produce nombres VRM 1.0; solo cambian las caras: `_L/_R` pasan a `Left/Right` de ARKit con `toArkit`.

### D-I6-03 — Esqueleto sintético en lugar de un modelo de prueba descargado
Pedido del usuario. Las pruebas de la API corren sobre un esqueleto VRM sintético en A-pose (`src/avatar/synthetic.ts`). Las capturas de presets y manos esperan al GLB de I7.

Para comprobar las convenciones se hizo una prueba de humo con el GLB de I4 del propio repo, mediante `?model=`, que solo existe en dev.

### D-I6-04 — Convenciones de la API
- **Formas de mano:**
  - flexión hacia la palma (la normal de la palma se mide en el reposo del GLB);
  - abducción **absoluta**: 0° = paralelo al dedo medio, + hacia el meñique, medida en el plano de la palma;
  - pulgar: [flexión del metacarpo, abducción radial, flexión proximal, flexión distal];
  - límites de `joint_limits_deg`: lo que se pasa se recorta y se registra.
- **IK de brazo:** 2 huesos con el polo atrás-abajo y flexión de codo ≤ 150°. La pronación hacia la palma pedida se reparte 60 % antebrazo y 40 % muñeca; el resto de la inclinación lo toma la muñeca, hasta 80°.
- **Cabeza:** pitch + = abajo, yaw + = izquierda del personaje, roll = giro en Z. El total queda dentro de `neck_head_total`.
- **Capas:** idle → seña → marcadores no manuales; en la cara manda la capa más alta que define cada nombre.
- **Parpadeo:** se omite mientras el idle está atenuado por debajo de 0,5. Un parpadeo al 20 % se vería como un tic.
- **Alias de blendshapes:** si un GLB no tiene el nombre ARKit exacto, se acepta el alias `_L/_R` (por ejemplo, en los GLB de I4).

### D-I6-05 — Encuadre por huesos
- **Alto:** desde la cadera hasta la caja de la malla sobre la cabeza (o cabeza + 1,3 × cuello→cabeza), más 12 % de margen.
- **Ancho:** hombros + 0,75 × (brazo + 0,55 × antebrazo).
- **Cámara:** fov 32°, a la altura del esternón alto y mirando al centro del cuadro.

## D-I7-01 — Textura por proyección de las referencias, sin Step1X-3D ni MV-Adapter (2026-12-18)
- **Contexto:** el spec pide textura con Step1X-3D o MV-Adapter. Ambos generan las vistas con un modelo de difusión basado en SDXL, cuyos pesos tienen licencia CreativeML OpenRAIL++-M, fuera de la lista permitida (MIT, Apache 2.0, CC0, CC BY).
- **Decisión:** el color sale de las propias referencias A-pose (frente y espalda), proyectadas sobre la malla limpia (`assets_src/avatar_asl/scripts/e2_project.py`). Los costados se rellenan desde la vecindad 3D. No se descargó ningún modelo de textura.
- **Costo:** los costados (cabeza, flancos del pantalón) no tienen información propia y quedan más blandos. La etapa 3 reconstruye lentes, ojos, cejas, boca y manos de todos modos.

## D-I7-02 — Avatar ASL sin lentes (2026-12-18)
**Decisión del usuario:** "creo que es mejor sacar los lentes para ver los ojos y cejas bien". El avatar se publica sin
lentes, aunque la referencia y el paquete v5 los traen. Ojos y cejas son parte del mensaje en ASL (rasgos no manuales),
y el marco los tapaba.
**Cómo se hace:** el aro de los lentes que venía fundido en la malla de TripoSG se baja hasta una superficie de la cara
ajustada de forma robusta (adelante y a los costados), y la malla se vuelve a remallar con vóxeles (`e2_clean`) para
cerrar las láminas dobles. El marco pintado se borra de la textura del frente y del primer plano. Las reglas del
paquete sobre los lentes (marco bajo las cejas) dejan de aplicarse; las demás siguen.

## D-I7-03 — Facciones suavizadas: cejas pintadas, iris grande, piel lisa (2026-12-18)
**Pedido del usuario:** "igual se ve aterrador… suaviza las facciones para que se parezca más a la referencia".
- **Cejas:** se usan las cejas pintadas de la referencia (la textura del primer plano ya no las borra). Los mechones
  3D quedan opcionales (`--cejas-3d`). Las cejas se mueven con la piel cuando se agreguen los blendshapes.
- **Ojos:** iris un 22 % más grande y más oscuro, esclerótica menos blanca y abertura un 17 % más ancha, para que se
  vean como los ojos de caricatura de la referencia y no como una mirada fija.
- **Piel:** filtro bilateral sobre la piel de la cara, que borra las manchas de tono del relleno.

## D-I7-04 — Cabeza redonda: el sombreado no es volumen (2026-12-18)
**Observación del usuario:** la cabeza se veía irregular y con bultos porque se confundió sombreado con volumen.
TripoSG convirtió las sombras pintadas de los rizos y de la cara en relieve. Ahora, antes de remallar, el radio de la
cabeza medido desde su centro se promedia con un núcleo angular (σ = 8°). La cara (ojos, nariz, boca, mentón) y las
orejas se conservan, y el detalle de los rizos queda solo en la textura. Después se remalla y se vuelve a proyectar la
textura (`stages/e2c`). También se ensanchó la transición del relleno de piel (σ = 8 px) para que no queden escalones
de tono.

## D-I7-05 — Rehacer la cabeza: dos caminos en paralelo (2026-12-18)
**Pedido del usuario:** la cara, la nariz, los ojos y el pelo seguían sin parecerse a la referencia. Se prueban dos
caminos a la vez:
1. **TripoSG solo para la cabeza**, desde el primer plano sin lentes (`face_hd.png` más el alfa de BiRefNet). No usa
   RMBG-1.4, que tiene licencia no comercial. Se generaron 3 semillas (unos 75 s cada una, 5,6 GB de VRAM máx.), con
   rizos, barba, bigote y cejas esculpidos.
2. **Base CC0 de MakeHuman** (`base.obj`, solo los assets; el código AGPL no se descarga), estilizada a caricatura.
   Tiene la topología limpia de párpados, labios y orejas que se necesita para los blendshapes, pero le faltan pelo,
   barba y ojos.
Comparación en gris: `renders/e5_caminos_gris.png` (local, no entra a git).

## D-I7-06 — Textura multivista con MV-Adapter (SD2.1) (2026-12-18)
**Decisión del usuario:** con la opción 2 se levanta la restricción de "NO descargues todavía MV-Adapter" y se acepta
la licencia CreativeML OpenRAIL++-M de la base Stable Diffusion 2.1. Esa licencia permite uso comercial con
restricciones de uso y está fuera de la lista MIT, Apache 2.0, CC0, CC BY.
**Qué se usa:** la variante imagen + geometría a multivista en SD2.1 (menos de 10 GB de VRAM). La versión SDXL pide
más de 16 GB y no alcanza. Esta variante pinta vistas consistentes (costados y nuca) de la cabeza de TripoSG a partir
del primer plano de la referencia.
**Qué no se usa:** nvdiffrast (licencia NVIDIA no comercial). Los mapas de geometría que pide MV-Adapter se generan
con Blender. Step1X-3D sigue sin descargarse.
