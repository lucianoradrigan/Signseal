# SignSeal

Aplicación web para aprender ASL (lengua de señas americana), con los modelos de `modelos-v1.0.1` corriendo
**en el navegador**: la práctica no sube nada, ni vídeo ni landmarks. Todo corre en localhost; no hay despliegue
público.

| Modo | Estado | Licencia de los modelos |
|---|---|---|
| Letras: práctica, velocidad y deletreo sostenido (M1) | estable | comercializable (CC BY 4.0) |
| Palabras: 205 señas (M2) | estable, solo portátil | **no comercial** (ASL-LEX) |
| Turnos libres (único + CTC), en Labs | beta, apertura explícita | **no comercial** |
| `/capture`: grabación de investigación T3 v1.1 | requiere clave | — |

`SIGNSEAL_NC_ENABLED=false` apaga todo lo no comercial en la API, en la UI y en Caddy (404).

## Arrancar (un comando)

```bash
pnpm start          # compila si hace falta, levanta API + sitio (Docker/Caddy en https://localhost; si no hay Docker, vite preview + API en http://localhost:4173) y abre el navegador
pnpm start --lan    # además en la red local (https://<IP de la máquina>): la portada muestra un QR para el teléfono e instrucciones para instalar la CA.
                    # Los clips y videos privados no salen a la red: ahí se ve el diccionario original
pnpm stop           # para todo lo que arrancó pnpm start
```
`/status` muestra versiones, modos disponibles, si NC está activo, si el navegador puede practicar y qué modelos están en caché.

## Cómo usar SignSeal v0.1

- **Primera vez** (`/welcome`, se puede repetir desde Settings): mano dominante, prueba de cámara con la silueta y una frase de privacidad.
- **Look up (Texto → Seña)**: escribe inglés; cada palabra del léxico se muestra como seña y el resto se deletrea con el
  alfabeto. Reproductor con maniquí 3D o esqueleto, paso a paso (pausa al final de cada seña, 0,25×–1×, ← → por
  keyframe, Shift+← → por seña), espejo y cámara orbitable. Es seña palabra por palabra, **no gramática de ASL**, y las
  referencias no están validadas por una persona sorda.
- **Practice (Seña → Texto)**: letras (también en el teléfono), velocidad, deletreo sostenido y palabras (portátil).
  La referencia aparece junto a la cámara; en "casi" o "se pareció a otra" hay cámara lenta.
- **Labs → Free recognition (beta)**: abre un turno, haz una seña o deletrea, ciérralo; historial de la sesión.
- **My progress**: intentos y aciertos por letra y por seña, solo en este dispositivo; se borra desde la misma página.
- **Registro para mejorar la app** (Settings, desactivado por defecto; `?debug=1` lo ofrece): guarda cada intento en
  este navegador; landmarks solo con su casilla aparte (incluyen la cara); nunca vídeo. "Report a problem" en cada
  resultado. **Export .signseal-log.zip** y analízalo con
  `/home/seven/asl/.venv/bin/python tools/analyze-log/analyze.py <zip> -o informe_uso.md [--rerun]`; `/replay` reproduce los landmarks del zip.
- **Test drive** (`/test-drive`, ~15 min): recorre todo con el registro activado (con consentimiento en pantalla) y
  termina con la exportación.

## Estructura

```
apps/web            Vite + React + TS (UI en inglés), workers de MediaPipe y ORT, /capture
apps/api            FastAPI: artefactos, léxico, NC conmutable, contribuciones T3 (asl-t3-session/2)
packages/asl-core   SPEC de modelos-v1.0.1 en TS puro (preprocesado, segmentación, decisiones, CTC)
packages/vision     cámara, descarga verificada por SHA-256, workers, motores de letras/palabras/turnos
packages/contracts  tipos generados del OpenAPI y del esquema de sesión T3
tools/parity        paridad del extractor Python ↔ navegador (Playwright sobre packages/vision)
tools/link-models   enlaza la release y el runtime en apps/web/.artifacts
infra               Caddy + API en Docker Compose (https://localhost)
docs                arquitectura, decisiones, versiones, bitácora, mediciones y reporte de la sesión I1
```

## Requisitos

- Node ≥ 24 y pnpm 12 (`corepack enable`); Python 3.11+ para la API; Docker con Compose para `infra/`.
- La release `/mnt/datos/asl-datset/release/modelos-v1.0.1`, o la que indique `SIGNSEAL_MODELS_DIR`. Se usa solo
  en lectura.

## Desarrollo

```bash
pnpm install
pnpm models:link                       # apps/web/.artifacts → release + runtime (verifica SHA-256)
cd apps/api && python -m venv .venv && .venv/bin/pip install -e '.[test]' && cd ../..
apps/api/.venv/bin/uvicorn asgi:app --app-dir apps/api --port 8787 &
pnpm dev                               # http://localhost:5173 (COOP/COEP activos)
```

`?debug=1` en cualquier práctica muestra el panel de telemetría local: fps, ms y crossOriginIsolated.

## Pruebas

```bash
pnpm test           # asl-core (casos dorados, paridad ORT), vision, web y pytest de la API
pnpm test:e2e       # Playwright: rutas, aislamiento, integridad, axe WCAG 2.2 AA, letras/palabras/turnos/captura
pnpm test:parity    # paridad del extractor sobre los 20 vídeos PopSign CC BY (requiere pnpm dev)
SIGNSEAL_E2E_BASE=https://localhost pnpm test:e2e   # las mismas E2E contra el stack de Docker
```

En las E2E con vídeo de personas no se guardan capturas de pantalla, vídeo ni trazas. Los `.y4m` y los frames se
generan en un directorio temporal y se borran al terminar.

## Local con Docker (https://localhost)

```bash
pnpm build && pnpm models:link && pnpm site      # infra/var/site: SPA + artefactos con .br/.gz
pnpm run up                                      # docker compose (infra/compose.mjs). No `pnpm up`: es `pnpm update`
SIGNSEAL_NC_ENABLED=false pnpm run up            # solo el modo comercializable (letras)
SIGNSEAL_CAPTURE_KEY=… pnpm run up               # habilita /capture para una sesión invitada
SIGNSEAL_REVIEW_KEY=… pnpm run up                # habilita /review (modo supervisión), solo en esta máquina: docs/GUIA_SUPERVISION.md
pnpm run down
```

`pnpm build` incluye el material privado de esta máquina: ese build no se comparte. Para publicar, `pnpm build:public`
(`apps/web/dist-public`), que solo lleva lo que está en git.

Caddy usa su propia CA local (`tls internal`). Para que el navegador confíe en ella sin avisos, y para que se
registre el service worker, importa el certificado raíz:
`docker compose -f infra/docker-compose.yml cp caddy:/data/caddy/pki/authorities/local/root.crt .`.

Más detalle en `docs/arquitectura.md`, `docs/decisiones.md` y `docs/reporte_i1_para_claude.md`.
