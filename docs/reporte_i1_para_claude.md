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
