# Bitácora — sesión I1 (integración de modelos-v1.0 con frontend y backend)

Horas reales (reloj de la máquina, America/Santiago, UTC−3). Fecha: 2026-12-17.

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
