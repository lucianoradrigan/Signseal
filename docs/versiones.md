# Versiones exactas (I1)

| Herramienta | Versión |
|---|---|
| Node.js | 24.21.0 (`~/.local/node`) |
| pnpm | 12.29.0 |
| TypeScript | 7.0.2 |
| Vitest | 5.1.2 |
| Vite | 8.4.4 · @vitejs/plugin-react 6.3.1 |
| React / React DOM | 19.3.1 |
| @tanstack/react-router | 1.171.0 |
| @tanstack/react-query | 5.108.7 |
| Zustand | 5.1.0 |
| XState / @xstate/react | 5.33.5 / 6.1.0 |
| i18next / react-i18next | 27.2.13 / 18.0.3 |
| three | 0.187.0 |
| Tailwind CSS / @tailwindcss/vite | 4.3.5 |
| class-variance-authority · clsx · tailwind-merge · lucide-react | 0.7.1 · 2.1.1 · 3.7.3 · 1.93.0 |
| @mediapipe/tasks-vision | 1.1.0 |
| onnxruntime-web / onnxruntime-node | 1.31.1 / 1.31.1 |
| @playwright/test · @axe-core/playwright | 1.66.0 · 4.14.1 |
| Python (API, desarrollo) | 3.11.15 (uv) · FastAPI 0.128.0 · uvicorn 0.40.0 · jsonschema 4.25.1 · python-multipart 0.0.21 · brotli 1.2.0 · numpy 2.4.6 · pytest 9.0.2 · httpx 0.28.1 |
| Python (API, contenedor) | 3.12.16 (`python:3.12-slim`), mismas dependencias fijadas en `apps/api/pyproject.toml` |
| Caddy | 2.11.9 (imagen `caddy:2.11.9`) |
| Contratos | openapi-typescript 7.13.0 · json-schema-to-typescript 16 · openapi-fetch 0.17 · TypeScript 5.9.3 (solo en `packages/contracts`: openapi-typescript no funciona con TS 7) |
| Playwright Chromium | 160.0.8195.19 (build 1259) |
| Paridad (lado Python) | mediapipe 1.1.0 · opencv 5.0.0 (`/home/seven/asl/.venv`) |
| Docker / Compose | 29.1.3 / v5.8.1 |
| Navegador de la medición de rendimiento | Chromium 160 de Playwright, sin interfaz (Chrome 159 no se usó: la medición es automática) |
| Paquete de modelos | modelos-v1.0.1 (pesos de modelos-v1.0 byte a byte) |
| qrcode · @types/qrcode (I2.0, QR de la URL de la red local) | 1.5.4 · 1.5.6 |
| Analizador del registro (`tools/analyze-log`) | Python de `/home/seven/asl/.venv` · numpy · jsonschema 4.26.0 · onnxruntime 1.31.0 (solo `--rerun`) |

## I3 — avatares 3D (2026-12-18)

| Herramienta | Versión | Origen y SHA-256 | Licencia | Uso |
|---|---|---|---|---|
| Blender | 4.5.18 LTS (linux-x64) | https://download.blender.org/release/Blender4.5/blender-4.5.18-linux-x64.tar.xz · `1109ac2261edee8d1074283ddefc6f150a7590e1d6c73ac00144ce64cc81ffad`, verificado contra `blender-4.5.18.sha256` oficial | GPL-2.0-or-later | Herramienta, sin interfaz; instalado en `~/.local/blender/` y fuera del repo |
| MPFB (extensión de Blender) | 2.0.18 | https://extensions.blender.org/download/sha256:c075b3e9…/add-on-mpfb-v2.0.18.zip · `c075b3e9b94b8e5556a5f03f4653602d02ea306de08126e8f55ed6dee28a2dad` | GPL-3.0 (código) | Herramienta; instalada con `BLENDER_USER_RESOURCES=~/.local/blender/user` |
| Paquete MakeHuman system assets (CC0) | makehuman_system_assets_cc0 | http://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip · `b542127a8e25547c7c29c19f2d1d2adb9a664c80396ecd694095dbc8028a0107` (280 MB) | CC0-1.0 | Datos (ropa, pelo, ojos, piel); descomprimido en `~/.local/blender/mh_assets` |
| @gltf-transform/cli | 4.5.1 (vía `npx -y`) | npm | MIT | Compresión meshopt de los GLB |
| meshoptimizer (decodificador de three) | el de three 0.187 (`three/examples/jsm/libs/meshopt_decoder.module.js`) | — | MIT | Decodificar en el navegador |

No se instaló KTX-Software (`toktx`): las texturas quedan en JPEG ≤ 1024 px (D-I3-08).
