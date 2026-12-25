# Arquitectura — SignSeal I1

## Vista general

```
navegador (todo local)                                            servidor (localhost)
┌──────────────────────────────────────────────────────────┐      ┌──────────────────────────────┐
│ UI React (hilo principal)                                │      │ Caddy 2.11.9  https://localhost│
│  rutas · XState (práctica) · zustand (ajustes locales)   │ ◄──► │  COOP/COEP/CORP, br/gzip     │
│  FramePump: rVFC → ImageBitmap ≤ 960 px                  │      │  /artifacts (release, ro)    │
│     │ transfer                                           │      │  NC → 404 si NC apagado      │
│  VisionWorker (MediaPipe tasks-vision 1.1.0, CPU)        │      │  /api → FastAPI              │
│     │ landmarks [132×4] / [21×3]                         │      │   léxico, plantillas, NC     │
│  TimeResampler 30 fps → asl-core (OnlinePreprocessor,    │      │   contribuciones T3 /2       │
│     ActivitySegmenter, decisiones)                       │      │   (SQLite + archivos)        │
│     │ tensores                                           │      └──────────────────────────────┘
│  InferenceWorker (onnxruntime-web 1.31.1 wasm, ≤ 4 hilos)│
│  Cache Storage "signseal-artifacts-v1" (por sha256)      │
└──────────────────────────────────────────────────────────┘
```

La práctica no envía nada al servidor: ni vídeo ni landmarks. La API solo sirve datos estáticos del paquete y
recibe contribuciones T3, siempre con clave y consentimiento explícitos.

## Paquetes

- **`packages/asl-core`**: traducción de `spec/SPEC.md` y `asl_preproc_SPEC.md` de modelos-v1.0.1 a TS puro, sin
  DOM.
  - Preprocesado online (imputación causal, remuestreo, One Euro, lateralidad, normalización causal, marco
    local), en lote y en streaming.
  - `segment_activity` v1.
  - Decisiones: `letter_practice_decision`, `practice_decision_v4`, `free_turn_decision_v6`, `rest_gate`.
  - CTC: haz de ancho 8 y diccionario.
  - Adaptador MediaPipe → formato común y validación del manifiesto.
  - Lo verifican los casos dorados del paquete (atol 1e-4) y la paridad ORT node/web.
- **`packages/vision`**: la parte que toca el navegador.
  - Cámara: 960×540 o 640×480 a 30 fps, imagen sin espejo hacia los modelos.
  - Descarga verificada por SHA-256 con progreso y caché.
  - Los dos workers.
  - Escalón de degradación por fps.
  - Silueta de encuadre: cara, torso y manos (D1).
  - Telemetría local.
  - Los motores:
    - **LettersEngine**: HandLandmarker → M1 por frame → ventana de 5 frames → decisión.
    - **WordsEngine**: Holistic → 30 fps → preprocesado online desde el primer frame del intento → segmento
      principal → compuerta de cara (70 %) → muestreo a 96 → M2 → `practice_decision_v4`.
    - **TurnsEngine**: apertura explícita → único sobre el segmento principal y CTC sobre los ≤ 320 frames →
      `free_turn_decision_v6`. El deletreo se muestra sin ajustar y ajustado, y se confirma.
- **`packages/contracts`**: tipos TS generados del OpenAPI de la API y de `t3/session.schema.json` (`/2`).

## Artefactos

`tools/link-models.mjs` enlaza la release (solo lectura) en `apps/web/.artifacts` y copia el runtime: el wasm de ORT
y el de tasks-vision. También escribe `index.json` con el sha256 y los tamaños reales (crudo, gzip y Brotli).

La app:

1. lee `index.json` y el manifiesto;
2. rechaza un `preproc_version` incompatible;
3. descarga cada archivo y verifica su SHA-256 antes de usarlo;
4. lo guarda en Cache Storage, con el hash en la URL.

El service worker (`public/sw.js`) sirve desde esa caché. Las palabras y los turnos se descargan solo cuando el
usuario lo acepta, con aviso de tamaño en conexiones medidas (D2).

## Licencias en tiempo de ejecución

`SIGNSEAL_NC_ENABLED` se aplica en tres sitios:

- la API filtra `/models` y responde 404 en los endpoints NC (contrastes, diccionario CTC);
- la UI oculta palabras, Labs y los avisos NC;
- Caddy responde 404 a los modelos NC, a `*_nc.json`, al diccionario CTC y a sus fichas.

## Captura T3 (`/capture`)

- **Clave y consentimiento:** clave de captura y consentimiento v1.1 en EN/ES, que es un borrador pendiente de
  revisión legal.
- **Plan:** plan v1.1 con semilla, reanudable. Sin consentimiento de cara no se graban los bloques D–G.
- **Grabación:**
  - un runtime de visión por extractor;
  - landmarks en float32 y marcas de tiempo por ítem;
  - vídeo WebM solo con su casilla.
- **Subida:** multiparte a `POST /api/v1/contributions` con reintentos, y exportación `.tar` como respaldo.
- **API:**
  - valida contra el esquema;
  - migra `/1` → `/2`;
  - guarda el seudónimo en una tabla aparte y el token de retiro solo como hash con sal;
  - borra o marca retiros;
  - purga a los 30 días.
- **Ingesta:** `scripts/t3_ingest.py --dry-run` (repo de scripts) valida lo guardado.

## Modo supervisión (`/api/v1/review`, I8 T19)

Una persona con dominio de ASL dice qué está bien y qué corregir en cada letra o palabra. Criterios en D-I8-63.

- **Formato:** `signseal-review/1`, en `packages/contracts/schemas/`. La API valida con ese archivo y `pnpm contracts:gen` saca de él los tipos.
- **Datos:** tabla `reviews` de `apps/api/var/signseal.db`, fuera de git. Con Docker, en el volumen `api_data`: son dos bases distintas.
- **Acceso:** `SIGNSEAL_REVIEW_KEY`, en la cabecera `X-Review-Key`, y un seudónimo en `X-Review-Author` para escribir. Sin clave configurada, 404; con una mala, 403. Por la red local, 404 siempre.
- **Rutas:** `POST /check` · `GET /items` (cada seña con sus hashes de ahora y su estado) · `GET|POST /reviews` · `GET|PUT|DELETE /reviews/{id}` · `POST /reviews/{id}/actions` (`answer`, `resolve`, `reopen`) · `GET /export` · `POST /import`.
- **Pantalla:** `/review` (`apps/web/src/routes/review/`), fuera del menú. Guarda la clave en la pestaña, y el seudónimo y el último lugar en el navegador. Firma cada ficha con el hash de los bytes que recibió; si no son los que se sirven, no deja aprobar.
- **De la revisión a la app:** `pnpm review approvals` escribe `docs/audit/aprobaciones.json` (sin textos ni seudónimos) y corre `estados.mjs`, que da VERDE o VALIDADA solo con el mismo clip y los mismos GLB.
- **Quien corrige** usa `pnpm review:pending` y `pnpm review show|start|ask|ready <id> "texto"`. No puede cerrar una ficha ni aprobar una seña.
- **Vigencia:** `review_assets.py` calcula los hashes leyendo lo que se sirve. Una aprobación caduca al cambiar el clip, su reproducción o el GLB, sin que nadie ejecute nada.

## Pruebas y mediciones

- **Unitarias:** asl-core (94), vision (10), web (5) y pytest de la API (20).
- **E2E Playwright (35):**
  - aislamiento, integridad, compatibilidad, rutas, NC apagado y axe WCAG 2.2 AA;
  - letras con la cámara falsa sintética;
  - palabras, turnos y captura con un vídeo PopSign CC BY como cámara falsa, sin capturas, vídeo ni trazas.
- **Paridad del extractor:** `tools/parity` sobre el código real de `packages/vision` (`docs/paridad_ci.json`).
- **Rendimiento real:** `e2e/perf.people.spec.ts` → `docs/rendimiento.json`.
- **Descarga real contra Caddy:** `docs/descarga_medida.json`.
