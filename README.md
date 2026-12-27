<img src="apps/web/public/favicon.svg" alt="A white seal waving a flipper, the SignSeal logo" width="96" height="96">

# SignSeal

SignSeal is a web app for learning American Sign Language (ASL). Look up signs and numbers on a 3D avatar, then practice them with your webcam and get feedback in real time.

The recognition models run **in your browser**. Practice never uploads anything: no video and no landmarks. The app runs on your own machine; there is no public deployment.

> **Accuracy:** no sign shown by the avatar has been approved by a fluent ASL signer yet. The player labels them "Not reviewed yet" or "Low accuracy". Signs are shown word by word; this is **not ASL grammar**.

## What you can do

| Mode | Status | Model license |
|---|---|---|
| Letters: practice, speed and sustained fingerspelling (M1) | stable | commercial use allowed (CC BY 4.0) |
| Numbers: 2 to 9 with your palm facing the camera | new, not yet tried by people on a webcam | commercial use allowed (CC BY 4.0) |
| Words: 205 signs (M2) | stable, laptop only | **non-commercial** (ASL-LEX) |
| Free turns (single sign + CTC), in Labs | beta, opened explicitly | **non-commercial** |
| `/capture`: research recording, T3 v1.1 | requires a key | — |
| `/review`: sign review by a person | requires a key, this machine only | — |

`SIGNSEAL_NC_ENABLED=false` turns off everything non-commercial in the API, the interface and Caddy (404).

- **First run** (`/welcome`, can be repeated from Settings): dominant hand, camera check with a silhouette, and a short privacy note.
- **Look up (text → sign):** type English. Words in the lexicon are shown as signs and the rest are fingerspelled. Choose the Woman or Man avatar, slow it down, step through it, mirror it, or zoom in on the hands from five views.
- **Spelling:** watch the avatar fingerspell at 1 to 4 letters per second.
- **Numbers:** learn 0 to 100, 1,000 and 1,000,000, count along with the signer at three paces, and guess the number. The signs come from private clips, so a fresh clone does not include them.
- **Words:** a dictionary that starts with the question words, then 23 categories, with a search across all of them.
- **Practice (sign → text):** letters and numbers (also on a phone), speed, fingerspelled words at your own pace or with a metronome, and signs (laptop). Sessions move on by themselves, so you can stand back and keep your hands free. The reference appears next to the camera.
- **Labs → Free recognition (beta):** open a turn, sign or fingerspell, and close it. History lasts for the session.
- **My progress:** attempts and correct answers per letter and sign, and how long each letter takes you compared with your usual time. Stored only on this device. You can delete them from the same page.
- **Usage log** (Settings, off by default): saves each attempt in this browser. Landmarks, which include the face, need a separate checkbox; video is never saved. You can export the log as a zip and replay it at `/replay`.
- **Test drive** (`/test-drive`, about 15 minutes): a guided tour with the log turned on, after you consent on screen.

## Recent improvements (December 2026)

The home page lists what works today, what is in progress and what is planned.

**Word practice accepts more correct signs with the same model:** from 50.2% to 63.4% at 15 frames per second (+13.2 points, 95% interval 9.9 to 17.9). This was measured on two validation signers who had already been used to tune the model, so expect less with your own webcam. Details, in Spanish: [`docs/audit/08_PALABRAS.md`](docs/audit/08_PALABRAS.md).

Results of the automatic checks on the private clips and avatars used on the development machine:

| | Before | After, on December 26 |
|---|---|---|
| Letters with no failed check (Woman and Man) | 4 of 26 | 26 of 26 |
| Words with no failed check, Woman | 443 of 1,950 | 1,526 of 1,951 |
| Words with no failed check, Man | 457 of 1,950 | 1,556 of 1,951 |
| Browser tests | 66 passed, 10 failed | 250 passed, 0 failed, 3 skipped |

On December 27 the browser suite had 505 passed, 0 failed and 3 skipped.

Some checks were added along the way, so the word comparison is approximate. "No failed check" does not mean the sign is correct.

- Corrected handshapes for 25 letters, and words refitted to their reference videos.
- New avatar meshes: no webbing between the fingers, no collapsed wrists, cleaner fingertips.
- Hand close-up with five views that keeps the whole hand in frame.
- A review screen where a person can approve signs or ask for corrections.

Full summary, in Spanish: [`docs/MEJORAS_I8.md`](docs/MEJORAS_I8.md).

## What this repository does not include

- **The latest avatars and the corrected word clips.** They derive from private or rights-reserved material and stay on the development machine. A fresh clone uses the public avatars and the public dictionary clips.
- **The recognition models** (`modelos-v1.0.1`). Practice needs that release; see Requirements.

## Requirements

- Node 24 or later and pnpm 12 (`corepack enable`)
- Python 3.11 or later for the API
- Docker with Compose for `infra/`
- The `modelos-v1.0.1` release, at `/mnt/datos/asl-datset/release/modelos-v1.0.1` or wherever `SIGNSEAL_MODELS_DIR` points. It is only read, never modified.

## Quick start

After the setup in [Development](#development):

```bash
pnpm start          # builds if needed, starts the API and the site, and opens the browser
                    # with Docker: https://localhost; without Docker: http://localhost:4173
pnpm stop           # stops everything pnpm start launched
```

`pnpm start --lan` also serves the app on your local network, with a QR code and instructions to install the local certificate on a phone. Private clips and videos are blocked there. **This option has not been tested from a second device yet.**

`/status` shows versions, available modes, whether non-commercial features are on, whether your browser can practice, and which models are cached.

## Development

```bash
pnpm install
pnpm models:link                       # links the model release and runtime (verifies SHA-256)
cd apps/api && python -m venv .venv && .venv/bin/pip install -e '.[test]' && cd ../..
apps/api/.venv/bin/uvicorn asgi:app --app-dir apps/api --port 8787 &
pnpm dev                               # http://localhost:5173 (COOP/COEP on)
```

Add `?debug=1` to any practice page to see local telemetry: fps, milliseconds and `crossOriginIsolated`.

## Tests

```bash
pnpm typecheck
pnpm test           # asl-core, vision, web, and pytest for the API and the log analyzer
pnpm test:e2e       # Playwright: routes, isolation, integrity, accessibility (axe, WCAG 2.2 AA), practice and capture
pnpm test:parity    # extractor parity on the 20 PopSign CC BY videos (needs pnpm dev)
SIGNSEAL_E2E_BASE=https://localhost pnpm test:e2e   # the same browser tests against the Docker stack
```

Browser tests that use video of people save no screenshots, video or traces. The `.y4m` files and frames are created in a temporary folder and deleted at the end.

## Running with Docker

```bash
pnpm build && pnpm models:link && pnpm site      # infra/var/site: app and artifacts, with .br and .gz
pnpm run up                                      # do not use `pnpm up`: that is `pnpm update`
SIGNSEAL_NC_ENABLED=false pnpm run up            # only the modes that allow commercial use (letters)
SIGNSEAL_CAPTURE_KEY=… pnpm run up               # enables /capture for a guest session
SIGNSEAL_REVIEW_KEY=… pnpm run up                # enables /review, on this machine only
pnpm run down
```

`pnpm build` includes any private material present on the machine, so do not share that build. To publish, use `pnpm build:public` (`apps/web/dist-public`), which contains only what is in git.

Caddy uses its own local certificate authority. To avoid browser warnings, and to let the service worker register, import its root certificate:

```bash
docker compose -f infra/docker-compose.yml cp caddy:/data/caddy/pki/authorities/local/root.crt .
python3 tools/confiar_ca.py root.crt     # Chrome on Linux; then quit and reopen it. Delete root.crt afterwards
```

## Project structure

```
apps/web            Vite + React + TypeScript interface, MediaPipe and ONNX Runtime workers, 3D avatars
apps/api            FastAPI: artifacts, lexicon, non-commercial switch, research contributions, sign reviews
packages/asl-core   the modelos-v1.0.1 spec in plain TypeScript (preprocessing, segmentation, decisions, CTC) and avatar poses
packages/vision     camera, SHA-256 verified downloads, workers, and the letter, word and turn engines
packages/contracts  types generated from OpenAPI and the session schemas
tools/audit         measures the avatar against reference videos
tools/parity        Python ↔ browser extractor parity
infra               Caddy and the API in Docker Compose (https://localhost)
docs                architecture, decisions, measurements and reports
```

## Documentation

The interface is in English; the detailed documentation is in Spanish.

- [`docs/arquitectura.md`](docs/arquitectura.md): architecture
- [`docs/decisiones.md`](docs/decisiones.md) and [`docs/audit/DECISION_LOG.md`](docs/audit/DECISION_LOG.md): decisions
- [`docs/INFORME_PLATAFORMA.md`](docs/INFORME_PLATAFORMA.md) and [`pn/INFORME.md`](pn/INFORME.md): state of the platform, and the latest round of changes
- [`docs/GUIA_SUPERVISION.md`](docs/GUIA_SUPERVISION.md): guide for the person reviewing signs
- [`ASSETS.md`](ASSETS.md): origin and licenses of the assets
