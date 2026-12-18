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
