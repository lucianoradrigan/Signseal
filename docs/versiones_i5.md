## I5 — Herramientas imagen → 3D (fuera del repo, `~/.local/gen3d` → `/mnt/datos/gen3d`)

| Herramienta | Versión | Origen · SHA-256 | Licencia | Rol |
|---|---|---|---|---|
| TripoSG (código) | commit `fc5c409` | https://github.com/VAST-AI-Research/TripoSG | MIT | Imagen → forma |
| TripoSG (pesos) | HF `VAST-AI/TripoSG` (main, 2026-12-18) | ver `docs/licencias_herramientas.md` (3 archivos, 7,95 GB) | MIT | — |
| TripoSR (código) | commit `107cefd` | https://github.com/VAST-AI-Research/TripoSR | MIT | Imagen → forma + color (línea base) |
| TripoSR (pesos) | HF `stabilityai/TripoSR` `model.ckpt` | `429e2c6b…70ee` (1,68 GB) | MIT | — |
| Python (venvs de I5) | 3.11 (uv) | — | PSF | Un venv por herramienta |
| PyTorch | 2.7.1+cu128 (torchvision 0.22.1) | https://download.pytorch.org/whl/cu128 | BSD-3 | Soporta Blackwell (sm_120) |
| diffusers / transformers | 0.33.1 / 4.51.3 (TripoSG); transformers 4.35.0 (TripoSR) | PyPI | Apache-2.0 | — |
| scikit-image | 0.26.0 | PyPI | BSD-3 | Marching cubes (sustituye a diso y torchmcubes) |

No se descargaron Step1X-3D (no cabe en la VRAM), RMBG (licencia no comercial) ni datasets.
