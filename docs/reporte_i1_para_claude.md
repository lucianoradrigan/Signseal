# Reporte de la sesión I1 — integración de modelos-v1.0 con frontend y backend (SignSeal)

Fecha: 2026-12-17, de 19:53 a 21:55 (horas reales en `docs/bitacora_i1.md`). Repo `signseal/`, tag
`integracion-i1`. No se entrenó ni se cambió ningún modelo: los pesos de modelos-v1.0 se usan byte a byte desde
`release/modelos-v1.0.1/`.

## Acciones del usuario (primero)

1. **Revocar el token de Kaggle** (pendiente desde las sesiones de datos).
2. **Probar `/practice/letters` con tu cámara**. Es la primera vez con una persona real: hasta ahora solo hubo
   cámara falsa y vídeos PopSign.
   - Opción 1: `pnpm dev` (con la API en `:8787`, ver README) y abrir http://localhost:5173/practice/letters?debug=1.
   - Opción 2: `pnpm build && pnpm site && pnpm up` y abrir https://localhost. Para eso hay que importar la CA de
     Caddy (README).
   - Mira el panel de depuración (fps, ms) y si la alerta de "¿mano equivocada?" acierta (D-I1-12).
3. **Revisión legal del consentimiento T3 v1.1** (`docs/t3/consentimiento_v1.1.md`, EN/ES). La UI lo marca como
   borrador.
4. **Reclutar ≥ 10 personas adultas para T3**, al menos 2 zurdas. `/capture` está lista: arrancar con
   `SIGNSEAL_CAPTURE_KEY=… pnpm up` y dar la clave a cada persona.
5. **Anotar las 312 letras de T1.**

## Qué quedó hecho (fases)

| Fase | Resultado |
|---|---|
| I0 | modelos-v1.0.1: erratas E1–E14, mismos pesos. Protocolo T3 v1.1, `asl-t3-session/2` con migración `/1`→`/2`, `t3_ingest.py --dry-run`. Migración a `ASL_DATA_ROOT`. Commits `2f55e6e` y `39b3c7a` en scripts/ |
| I1 | Monorepo pnpm con web, API, asl-core, vision, contracts, tools e infra |
| I2 | asl-core: todo el SPEC en TS. 94 tests: casos dorados, paridad ORT node (Δ = 0) y web, E2E sin cámara E6/E7, y streaming ≡ lote |
| I3 | Letras: práctica, velocidad, deletreo sostenido, aprender con visor 3D (espejado para zurdos), escalón de degradación, silueta |
| I4 | API FastAPI: artefactos, léxico, NC conmutable, contribuciones T3 con token de retiro con hash, purga a 30 días. Tipos TS generados del OpenAPI y del esquema |
| I5 | Rendimiento medido de verdad (abajo). Calentamiento de modelos y 2 frames en vuelo para Holistic |
| I6 | `/capture`: consentimiento EN/ES, plan v1.1 reanudable, vídeo solo con consentimiento, subida con reintentos y exportación `.tar`. Arnés de paridad (b) en `tools/parity`. E2E captura → API → `t3_ingest --dry-run` → retiro |
| I7 | Palabras: descarga diferida con aviso, solo portátil (D3), compuerta de cara (D1), contrastes NC con el parámetro en inglés |
| I8 | Labs turnos (beta, NC): apertura explícita, único + CTC + diccionario. Muestra la lectura sin ajustar y la sugerencia ajustada, con confirmación |
| I9 | `pnpm test` (asl-core 94, vision 10, web 5, pytest 20). 35 E2E Playwright, entre ellas axe WCAG 2.2 AA en 11 rutas. Paridad del extractor en CI. Sin capturas, vídeo ni trazas con personas |
| I10 | Docker Compose: Caddy en https://localhost (TLS interno, COOP/COEP/CORP, br/gzip precomprimidos, NC → 404) + API. 34/34 E2E contra el build de producción. Docs |

## Números (verificados en esta sesión)

**Paridad de modelos, ORT web (wasm) frente a la referencia:**

| Modelo | máx \|Δ\| |
|---|---|
| m1 | 1,8e-7 |
| m2 | 6,7e-6 |
| único | 2,9e-6 |
| CTC | 1,84e-4 en log-prob |

- CTC: argmax 100 % y el mismo texto de haz (D-I1-03).

**Paridad del extractor** con el código real de `packages/vision`, en los 20 vídeos PopSign CC BY:

- manos 0,088 del tamaño de mano;
- M2 0,95 (19/20);
- cara 0,0015.

Cumple la referencia v6 para PopSign, pero no el criterio original del paquete, que tampoco cumplía v6 (D-I1-08).
El delegate GPU de MediaPipe empeora la paridad (M2 0,85), así que se mantiene CPU (D-I1-07).

**Rendimiento** (Ryzen 5 5600X, Chromium 160 sin interfaz, cámara falsa a 30 fps, máquina en reposo,
`docs/rendimiento.json`):

| Modo | fps p50 | Extractor p50 | Modelo p50 / p95 | Decisión p50 / p95 | Metas |
|---|---|---|---|---|---|
| Letras | 24,7 | 23,9 ms | 0,36 / 0,43 ms | 30 / 34 ms | ✔ ≥ 20 fps, ≤ 5 ms, ≤ 300 ms |
| Palabras | **16,5** | 68,8 ms | 10,5 / 11,9 ms | 13 / 17 ms | ✘ fps (Holistic en CPU); ✔ modelo y decisión |
| Turnos | **17,1** | 68,5 ms | 20,6 / 20,8 ms (único + CTC) | 31 / 38 ms | ✘ fps; modelo al límite |

**Descarga real servida por Caddy** (`docs/descarga_medida.json`):

| Modo | Brotli | gzip | Meta |
|---|---|---|---|
| Letras | **12,44 MB** | 15,48 MB | 12 MB → +0,44 MB (D-I1-09) |
| Palabras | 20,63 MB | 24,09 MB | 25 MB ✔ |
| Turnos | 24,87 MB | 28,33 MB | — |

- JS de primera carga: 0,14 MB Brotli.

## Desviaciones y pendientes

- **No encontrados en la máquina:** `SignSeal_UI_UX_Consolidated_EN_v1.1.pdf` y
  `definiciones_frontend_pendientes.md`. Los textos de la UI son propios (D-I1-01).
- **Letras supera la meta por 0,44 MB.** No hay margen sin tocar el extractor ni los pesos; fp16 del extractor
  sigue en el backlog.
- **Palabras y turnos a unos 16–17 fps.** Holistic en CPU tarda unos 69 ms por frame en esta máquina. Opciones:
  - verificar el delegate GPU con otra versión de tasks-vision;
  - un Holistic más liviano, que implica reentrenar (fuera de alcance);
  - aceptar 16 fps: el remuestreo a 30 fps mantiene las decisiones.

  Nota: la escalera sube a "mensaje" si los fps se mantienen < 15 durante 3 s; con carga ajena ocurre (medición con
  carga: 11,5 fps, escalón 3).
- **Rendimiento en Chrome con interfaz y con una persona real:** sin medir. Esta sesión midió de forma automática
  en Chromium sin interfaz.
- **`/capture` con personas reales:** sin probar. El E2E usa el plan mínimo `?plan=ci` y un vídeo PopSign.
- **`decisiones_pendientes.md`** está en `asl-datset/reports/`: solo se le añadió una sección al final; no se
  modificó el contenido existente.
- **Procesos:** el Vite de desarrollo y el stack de Docker de esta sesión quedaron detenidos (`pnpm up` los vuelve
  a levantar).

## Dónde mirar

- `README.md`: cómo correr, probar y levantar.
- `docs/arquitectura.md`: flujo y paquetes.
- `docs/decisiones.md`: D1–D4 y D-I1-01…13.
- `docs/versiones.md`: versiones exactas.
- `docs/bitacora_i1.md`: horas.
- `docs/paridad_ci.json`, `docs/paridad_ci_GPU.json`, `docs/rendimiento.json`, `docs/descarga_medida.json`:
  mediciones en bruto.

---

# Anexo técnico para retomar (detalle)

## A. Reglas vigentes (heredadas del prompt de I1; no relajar)

- **asl-datset/:**
  - No borrar ni sobrescribir nada en asl-datset/: datos, modelos, reportes, `release/modelos-v1.0/` ni
    `release/modelos-v1.0.1/`.
  - Las correcciones del paquete van en una versión nueva, con los mismos pesos.
  - Excepción hecha en esta sesión: se **añadió** la sección 15 al final de `reports/decisiones_pendientes.md`.
- **Red y despliegue:**
  - Sin descargas de datos, sin Kaggle y sin push.
  - Se permite instalar software. Registrar las versiones en `docs/versiones.md`.
  - Solo localhost.
- **Privacidad:**
  - La práctica no sube nada.
  - En las pruebas con vídeo de personas: sin screenshot, video ni trace.
  - Ningún frame ni `.y4m` en el repo, en reportes ni en la UI.
  - Sin biometría: los puntos de la cara solo alimentan al modelo de señas.
- **Licencias:**
  - Letras es comercializable; palabras, turnos y `*_nc.json` son NC (ASL-LEX).
  - `SIGNSEAL_NC_ENABLED` apaga lo NC en la API, la UI y Caddy.
  - La rama Épée (`_nc` de v5) no se usa.
- **Reservas de test:**
  - No leer T1–T5.
  - No leer `references-repo/MiCT-RANet…/data/{test.csv, lambda_x_test.json, daun_v1_test_annotations.json}`.
  - No cargar pickles de terceros.
- **Procesos:**
  - No tocar los procesos de Codex.
  - No tocar los Vite de FirmLab (puertos 5291/5293).
  - El puerto 8000 es de otro proceso.
  - Parar solo procesos propios y por pid. `pkill -f vite` mata también la propia shell.
- **Disco:** no bajar de 10 GiB libres; al cierre, `/` tiene 37 GB libres.
- **Repos:** `xodec/` no se commitea. Commits pequeños y locales.
- **Comunicación:** con el usuario en español; la UI del producto en inglés. Pedir confirmación antes de borrar
  datos.

## B. Repos y commits

**Repo de scripts** (`/home/seven/asl`):

| Commit | Contenido |
|---|---|
| `2f55e6e` | `ASL_DATA_ROOT` |
| `39b3c7a` | v1.0.1, T3 v1.1 y `/2` |
| `5bf1b57`, `4708888` | CONTEXTO §18 y `.gitignore` con `signseal/` |

`RESUMEN_PARA_CLAUDE.md` sigue sin commit: no hay respuesta del usuario.

**Repo `signseal`** (`/home/seven/asl/signseal`, git propio, sin remoto):

| Commit | Contenido |
|---|---|
| `e67f724` | asl-core |
| `c1c4a11` | web + vision |
| `5772603` | API + contracts |
| `2b2ff25` | /capture, paridad, E2E |
| `c4aca18` | turnos Labs |
| `47313fb` | rendimiento, GPU probado |
| `57b18e8` | pnpm test raíz |
| `54a7da5` | Docker/Caddy |
| `d1cf1e0` | ignorar tsbuildinfo |
| `c68c714` | calentamiento de modelos |
| `ea53832` | docs; tag `integracion-i1` |

## C. Mapa de archivos clave

**`packages/asl-core/src`** (TS puro):

| Archivo | Contenido |
|---|---|
| `preproc.ts` | port exacto de `asl_preproc`: imputar, remuestrear, One Euro, lateralidad, normalizar, marco local |
| `online.ts` | `OnlinePreprocessor` en streaming |
| `segment.ts` | `ActivitySegmenter`, `segment_activity` v1 |
| `letters.ts` | decisión de letras, `HeldLetterTracker`, `CausalWrists` (D-I1-04) |
| `words.ts` | `sample96`, `faceGate` (0,7), `practiceDecisionV4`, `GANA_EL_OBJETIVO` |
| `turns.ts` | `restGate`, `freeTurnDecisionV6` |
| `ctc.ts` | `beamSearch` (ancho 8), `ctcConf`, `CtcDictionary` |
| `adapter.ts` | MediaPipe → [132×4]; manos 0–41, pose 42–66, cara 67–131 |
| `manifest.ts` | `assertCompatible`, `sha256Hex` |

**`packages/vision/src`:**

| Archivo | Contenido |
|---|---|
| `artifacts.ts` | descarga verificada por SHA-256, Cache Storage `signseal-artifacts-v1`; aborta el lote si falla la integridad |
| `runtime.ts` | `VisionClient` (delegate CPU, GPU opcional), `InferenceClient`, `createRuntime` (+ `warmUp`), `FramePump` (`maxInFlight` 1 para letras, 2 para Holistic), `createVisionRuntime` (captura) |
| `vision.worker.ts` / `inference.worker.ts` | MediaPipe tasks-vision 1.1.0 / ORT web 1.31.1 wasm |
| `letters.ts`, `words.ts`, `turns.ts` | motores |
| `ladder.ts`, `resample.ts`, `framing.ts`, `telemetry.ts` | escalón (<15 fps durante 3 s), `TimeResampler` 30 fps (E14), silueta, `Meter.report()` |

**`apps/web/src`:**

- `router.tsx`.
- Rutas en `routes/`:
  - `PracticeLetters`, `PracticeSpeed`, `PracticeSpell`, `PracticeWords`;
  - `labs/Turns.tsx`;
  - `capture/` (`Capture.tsx`, `Consent.tsx`, `plan.ts`, `session.ts`, `recorder.ts`);
  - `Dictionary`, `Settings`.
- `lib/useRuntime.ts`, `i18n/en.ts`.
- `parity.ts` + `parity.html`: solo en desarrollo.

**`apps/web/e2e`:**

- `isolation`, `routes`, `a11y`, `letters` (proyecto "ui");
- `words.people`, `turns.people`, `capture.people`, `perf.people` (proyecto "people", con y4m temporal);
- `global-setup` / `global-teardown` (borran `/tmp/signseal-e2e`).

**`apps/api`:**

- `signseal_api/{config,package,db,contributions,main}.py`, `manage.py`, `tests/`.
- Dependencias fijadas en `pyproject.toml`, numpy 2.4.6 incluido.

**`tools/`:**

- `link-models.mjs`;
- `parity/`: `prep.py`, `run.mjs`, `eval.py`, `make_y4m.py`, `ci.sh`.

**`infra/`:** `Caddyfile`, `docker-compose.yml`, `api.Dockerfile`, `build-site.mjs`, que genera
`infra/var/site` (ignorado).

**`docs/`:**

- `decisiones.md`, `versiones.md`, `bitacora_i1.md`, `arquitectura.md`, este reporte;
- mediciones: `paridad_ci.json`, `paridad_ci_GPU.json`, `rendimiento.json`, `descarga_medida.json`.

## D. Cómo retomar (comandos verificados)

```bash
export PATH=$HOME/.local/node/node-v24.21.0-linux-x64/bin:$PATH
cd /home/seven/asl/signseal
pnpm install && pnpm models:link
apps/api/.venv/bin/uvicorn asgi:app --app-dir apps/api --port 8787 &   # API de desarrollo
pnpm dev                                                              # http://localhost:5173
pnpm test                       # unitarios + pytest
pnpm test:e2e                   # Playwright (arranca vite y la API de prueba en 8787)
pnpm test:parity                # con pnpm dev arriba; PARITY_DELEGATE=GPU para probar GPU
pnpm build && pnpm site && pnpm up   # https://localhost (Docker); pnpm down para parar
SIGNSEAL_E2E_BASE=https://localhost pnpm test:e2e
```

- **Python de los scripts y de la paridad:** `/home/seven/asl/.venv/bin/python` (mediapipe 1.1.0, opencv 5.0.0).
- **`t3_ingest.py`:** los tests de la API lo encuentran solos; `T3_INGEST_PYTHON` lo sobreescribe.

## E. Contratos que no hay que romper

- **Orden E6 (palabras):**
  1. preprocesado online desde el primer frame del intento;
  2. segmento principal (el más largo; en empate, el de mayor confianza);
  3. recorte de los rasgos ya preprocesados, sin volver a preprocesar;
  4. `sample96`;
  5. M2;
  6. `practice_decision_v4` con el perfil `gana_el_objetivo` (cosenos neutros 0,0).

  La compuerta de cara va antes de M2.
- **Letras:**
  - M1 recibe una mano [n,21,3] con x·aspecto y z·aspecto, más `mirror`.
  - Ventana de 5 frames; si falta un frame → `sin_evidencia` "Show your hand".
  - Umbrales: tau_ok 0,7, tau_casi 0,1, tau_other 0,4, s_max 0,08, w_max 1,0.
- **Turnos:**
  - único sobre el segmento principal, muestreado a 96;
  - CTC sobre los primeros ≤ 320 frames del turno;
  - `type_probs` = softmax(`type`);
  - tau_palabra 0,3, tau_deletreo 0,6;
  - mostrar siempre la lectura sin ajustar y la ajustada.
- **Captura:**
  - formato `asl-t3-session/2`, multiparte (`session`, `items/<id>.f32`, `items/<id>.ts.json`, `video/<id>.webm`);
  - `X-Capture-Key`; respuestas 202, 413 o 422;
  - token de retiro `token_urlsafe(24)`, guardado solo como hash con sal.
- **Imagen:** la cámara manda la imagen sin espejo a los modelos; el espejo es solo de la vista. La lateralidad de
  MediaPipe se invierte (D-I1-12, sin verificar).

## F. Trampas encontradas en I1

- **`apps/web/.artifacts`:** tiene enlaces de **directorio** a la release; escribir ahí escribiría en asl-datset.
  `build-site.mjs` arma directorios reales: enlaza los archivos de la release y copia el runtime (ORT y
  tasks-vision), que no está montado en el contenedor.
- **Caddyfile:** `handle` se evalúa antes que `respond`, así que el 404 de NC va **dentro** de `handle /artifacts/*`.
- **Service worker:** no se registra con un certificado no confiable (prueba o CA sin importar). La app captura el
  error y sigue funcionando.
- **Playwright:** arranca los `webServer` antes de `globalSetup`. Por eso el setup no borra `tmp/api`, y la API
  recrea el esquema si falta.
- **TanStack + useMachine:** el `input` solo se lee en el primer render. `PracticeWords` espera el catálogo antes de
  montar (antes, el objetivo quedaba en el índice 0).
- **Herramientas:**
  - openapi-typescript necesita TypeScript 5.9.3, no 7.
  - Playwright 1.66 pide Chromium build 1259.
  - En Chromium sin interfaz, WebGL usa SwiftShader salvo con `--enable-gpu --use-angle=vulkan`.
- **CTC en wasm:** máx |Δ| 1,84e-4 en log-prob; criterio propio D-I1-03.

## G. Siguientes pasos técnicos sugeridos (sin hacer)

1. Medir en Chrome con interfaz, con una persona, en el portátil real. Comparar con `docs/rendimiento.json`.
2. Si 16 fps en palabras resulta aceptable, decidir si la escalera de palabras debería usar otro umbral, para no
   mostrar el aviso de "dispositivo lento" en máquinas como esta.
3. Letras +0,44 MB: evaluar un build de ORT wasm reducido a los operadores de M1 (no toca los pesos) frente a
   aceptar el exceso.
4. T3: primera sesión real con `/capture` y nivel básico; ingesta con `scripts/t3_ingest.py`. Revisar la tasa de
   cara y la lateralidad.
5. Cuando haya ≥ 10 personas T3, aplicar los disparadores de `reports/v6/backlog_modelos.md`: aumento "sin cara",
   recalibrar `rest_gate` y la paridad en teléfono.
