# Bitácora — sesión I1 (integración de modelos-v1.0 con frontend y backend)

Horas reales (reloj de la máquina, America/Santiago, UTC−3), tomadas de `date`, de la hora de los commits o de la
hora de modificación de los archivos. Fecha: 2026-12-17.

| Hora | Fase | Qué |
|---|---|---|
| 19:53 | I0 | Inicio. Lectura completa de CONTEXTO, reportes v6, paquete modelos-v1.0, docs/t3. No existen en el proyecto `SignSeal_UI_UX_Consolidated_EN_v1.1.pdf` ni `definiciones_frontend_pendientes.md` (búsqueda en `/` y `/mnt/datos`): se usa `reports/v3/signseal_diferencias.md` y lo que citan SPEC/BACKEND (desviación D-I1-01) |
| 19:53 | I0.0 | `/mnt/datos` montado (`/dev/sda1`, 304 GB libres); `/` 42 GB libres. CHECKSUMS de modelos-v1.0: 284/284 OK |
| 19:55 | I0.0 | Inventario de `/run/media/seven/data`: 37 archivos en el repo, 8 en xodec, 197 dentro de los datos (0 en parquet) |
| 19:58 | I0.0 | `scripts/data_root.py` (ASL_DATA_ROOT, resolve_data_path), 35 scripts migrados, enlace `asl-datset` → `/mnt/datos/asl-datset` |
| 19:59 | I0.0 | pytest 120 passed, validate_store SIN ERRORES, 53 casos dorados OK |
| 20:00 | I0.0 | Inventarios de purga nuevos `purge_<ds>_dryrun_20261217.json` (6 datasets); el disco viejo no está conectado → probable copia completa pendiente de purga |
| 20:01 | I0.0 | Commit `2f55e6e` en scripts/ (migración de ruta) |
| 20:02 | I0 | Erratas confirmadas contra el código del tag modelos-v1.0 (E1–E10) + nuevas E11–E14 |
| 20:05 | I0 | Protocolo T3 v1.1, consentimiento v1.1 (EN/ES), `asl-t3-session/2`, migración /1→/2 y `--dry-run` en t3_ingest (9 tests) |
| 20:06 | I0 | `release/modelos-v1.0.1` instalado: 296 archivos, pesos idénticos, JSON estricto, 53 casos dorados + 4 palabras_e2e + 3 letras_e2e + 80 golden_modelos |
| 20:07 | I0 | Commit `39b3c7a` en scripts/ |
| 20:09 | I1 | Monorepo `signseal/` (git propio, ignorado por el repo de scripts); pnpm 12.29.0 vía corepack; Docker 29.1.3 disponible |
| 20:14 | I2 | asl-core: preproc, segment, letters, guided (experimental), words (E6, compuerta de cara), turns, ctc, adapter, manifest. 37 casos dorados en verde (13 preproc + 9 segment + v3–v6 + cobertura del índice) |
| 20:15 | I2 | Paridad de modelos: onnxruntime-node Δ = 0 exacto en los 4 modelos; onnxruntime-web (wasm) m1 1.8e-7, m2 6.7e-6, único 2.9e-6; CTC 1.84e-4 en log-prob (2/77 597 valores > 1e-4) → D-I1-03 |
| 20:16 | I2 | E2E sin cámara (E6 palabras 4 casos, E7 letras 3 casos): 54/54 tests, tsc OK |
| 20:22 | I1 | `tools/link-models.mjs`: enlaces a modelos-v1.0.1 + runtime (ORT 1.31.1, tasks-vision 1.1.0) con sha256/gzip/Brotli reales. Letras: 15.24 MB gzip / 12.23 MB Brotli (meta 12 MB, D2: se mide y se reporta) |
| 20:25 | I2 | `OnlinePreprocessor` en streaming ≡ preprocess online en lote (40 tests; fps 15–60) |
| 20:33 | I1/I3 | App web: rutas, ajustes, i18n, vista de cámara con silueta, workers (MediaPipe módulo, ORT wasm multihilo), descarga verificada + Cache Storage; JS de primera carga 459 KB (150 KB gzip) |
| 20:38 | I3 | Humo en Chromium headless con cámara falsa: crossOriginIsolated = true, ORT 4 hilos, cadena completa → `sin_evidencia` "Show your hand" (correcto: el patrón falso no tiene mano). Playwright chromium 1259 instalado |
| 20:45 | I4 | API FastAPI + contratos TS generados; pytest 20/20 (incluye `t3_ingest.py --dry-run` sobre lo guardado) |
| 20:57 | I6/I9 | Paridad (b) del extractor con el código real de `packages/vision` en los 20 vídeos PopSign distribuibles: manos 0,088, M2 0,95 (19/20), cara 0,0015; referencia v6 en PopSign: 0,063/0,098 y 0,933 → D-I1-08. Frames en temporal, borrados |
| 20:58 | I9 | E2E Playwright: aislamiento, integridad SHA-256, preproc_version, rutas, NC apagado, axe WCAG 2.2 AA, letras con cámara falsa; proyecto "people" con vídeo PopSign CC BY (y4m temporal), sin capturas/vídeo/trazas |
| 21:10 | I6 | Arreglos: objetivo de palabras fijado antes de cargar el catálogo; descarga que seguía tras un fallo de integridad; la API recrea el esquema SQLite si se borra el directorio. Captura de punta a punta: subida → `t3_ingest.py --dry-run` válida → retiro con token |
| 21:11 | I6 | Commit `2b2ff25` |
| 21:15 | I8 | Labs turnos (apertura explícita, único + CTC + diccionario, lectura sin ajustar y sugerencia con confirmación, compuerta de cara). 35/35 E2E. Commit `c4aca18` |
| 21:21 | I5 | Rendimiento con carga ajena en la máquina (compilación y pytest de otros proyectos): se repite al final. Delegate GPU de MediaPipe probado con el arnés: no cumple paridad (D-I1-07) |
| 21:25 | I9 | Tests de packages/vision (10) y de la web (5); `pnpm test` raíz: 94 + 10 + 5 + pytest 20. Commits `47313fb`, `57b18e8` |
| 21:32 | I10 | Docker Compose: Caddy 2.11.9 en https://localhost (TLS interno, COOP/COEP/CORP, precompresión br/gzip, NC → 404 verificado) + API en contenedor; 34/34 E2E contra el build de producción. Descarga medida: letras 12,44 MB Brotli (D-I1-09) |
| 21:48 | I10 | Commit `54a7da5` |
| 21:51 | I5 | Rendimiento con la máquina en reposo y modelos calentados: letras 24,7 fps / M1 0,36 ms / decisión p95 34 ms; palabras 16,5 fps / M2 p95 11,9 ms / decisión p95 17 ms (D-I1-10). Commit `c68c714` |
| 21:53 | I10 | Docs: README, arquitectura, decisiones D-I1-06…13, versiones, reporte para Claude. CONTEXTO §18 y sección 15 añadida al final de `decisiones_pendientes.md`; commit `5bf1b57` en scripts/. Detenidos el Vite de desarrollo (pid propio) y el stack de Docker |
