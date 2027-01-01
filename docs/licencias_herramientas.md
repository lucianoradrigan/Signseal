# Licencias de las herramientas imagen → 3D (I5)

Verificadas el 2026-12-18 antes de usarlas: tarjeta de Hugging Face (metadato `license`) y repositorio de GitHub (API
`license`). Todas instaladas **fuera del repo** en `~/.local/gen3d/<herramienta>/` (enlace a `/mnt/datos/gen3d`), cada
una con su propio entorno de Python. **Nada de esto se distribuye**: solo se publicarían las mallas resultantes.

| Herramienta | Código | Licencia código | Pesos | Licencia pesos | SHA-256 de los pesos descargados | Uso |
|---|---|---|---|---|---|---|
| TripoSG | https://github.com/VAST-AI-Research/TripoSG @ `fc5c40990181e2a756c4e0b1c2f4d6b5202faf8c` | MIT | https://huggingface.co/VAST-AI/TripoSG | MIT | `transformer/diffusion_pytorch_model.safetensors` `9192b5923f7b605b394192809aa2ceb73bf0f4009674d8e3b999b45bb97d4bf2` · `image_encoder_dinov2/model.safetensors` `399fba97a95f22c36834418bc69373364a99af3a1153da1c0fb31db567c92e23` · `vae/diffusion_pytorch_model.safetensors` `a2e667c24927a5a35e5f19fcb4c75890e9399aa966b6db8131d7df733a750c8b` (7,95 GB) | Solo forma ✅ |
| TripoSR | https://github.com/VAST-AI-Research/TripoSR @ `107cefdc244c39106fa830359024f6a2f1c78871` | MIT | https://huggingface.co/stabilityai/TripoSR | MIT | `model.ckpt` `429e2c6b22a0923967459de24d67f05962b235f79cde6b032aa7ed2ffcd970ee` (1,68 GB) | Forma + color, línea base ✅ |
| └ DINO ViT-B/16 (config del codificador de TripoSR) | — | — | https://huggingface.co/facebook/dino-vitb16 | Apache-2.0 | solo `config.json` `b87c0270b97db085fd82cf114a761fd0f62ae7914fbd407c752a2260646b689c` (los pesos van dentro de `model.ckpt`) | Dependencia ✅ |
| Step1X-3D | https://github.com/stepfun-ai/Step1X-3D | Apache-2.0 | https://huggingface.co/stepfun-ai/Step1X-3D | Apache-2.0 | **No descargado** | ❌ No viable: el README pide 27–29 GB de VRAM (geometría + textura); la GPU tiene 16 GB, ocupados en parte por un proceso ajeno. Además, la textura usa SDXL (CreativeML OpenRAIL++-M), fuera de la lista permitida |
| RMBG-1.4 / RMBG-2.0 (Bria, recorte de fondo que trae TripoSG) | — | — | https://huggingface.co/briaai/RMBG-1.4 | "other" (licencia Bria, **no comercial**) | **No descargado** | ❌ No se usa: las hojas traen canal alfa, que TripoSG acepta directamente |
| rembg + U²-Net (recorte de TripoSR) | — | MIT | — | — | **No instalado** | ❌ Innecesario (alfa de la hoja); sustituido por un stub |
| torchmcubes (TripoSR) | https://github.com/tatsy/torchmcubes | MIT | — | — | No instalado (requiere compilar con `nvcc`, ausente) | Sustituido por `skimage.measure.marching_cubes` (BSD-3) |
| diso (decodificador "flash" de TripoSG) | — | — | — | — | No instalado (requiere `nvcc`) | Se usa el decodificador jerárquico de TripoSG (skimage) |
| Hunyuan3D | — | — | — | Restricción territorial | — | ❌ Prohibido por la consigna; no se tocó |
| SMPL / SMPL-X / MANO y derivados | — | — | — | No comercial | — | ❌ Prohibido; ningún paso los usa |

Dependencias de software (PyPI): torch 2.7.1+cu128 y torchvision 0.22.1 (BSD), diffusers 0.33.1 y transformers 4.51.3
(Apache-2.0) para TripoSG; transformers 4.35.0, omegaconf 2.3.0, einops 0.7.0, trimesh 4.0.5 y xatlas 0.0.9 para
TripoSR; scikit-image 0.26.0, pymeshlab, numpy<2, opencv-python-headless. Todas con licencias permisivas
(BSD/MIT/Apache), salvo pymeshlab (GPL-3.0), que es una herramienta local que no se distribuye.

## Rutina R3 de avatares (2027-01-01)

Autorizado por la persona en la petición de la rutina: lista A, hasta 6 GB, en `/mnt/datos/herramientas_avatares/`. Ninguna viaja con la app.

| Herramienta | Versión | Licencia | Tamaño | SHA-256 | Uso |
|---|---|---|---|---|---|
| Video Depth Anything, código | GitHub, `vda.tar.gz` | Apache-2.0 | — | `f2b0eb6c87d81a0ea617eff017b8f73b0d88fbe20dba6599a58956cf0eb182e0` | `tools/audit/orden_video.py` |
| Video Depth Anything Small, modelo (`vits.pth`) | revisión `256875362cff76724b920335dfb4b29dd611f66e` | Apache-2.0 | 116 440 756 B | `13379300b739e659f076a59d52e9801bd8d38c541a7e71f73bbca4dcfb013609` | igual |
| three-mesh-bvh | 0.10.1 | MIT | 54 MB las cuatro, con sus dependencias | en `js/package-lock.json` (sha512 de npm) | prueba |
| @gltf-transform/core, functions, extensions | 4.5.1 | MIT | (incluido arriba) | igual | prueba |
| Poly Haven `knitted_fleece`, relieve 1K | 2027-01-01 | CC0 | 879 566 B | `85e0881b12bac9c70dc77e425b1d43f252774456e3260ea81344180105ef988d` | prueba, no se usa |
| Poly Haven `knitted_fleece`, normales 1K | 2027-01-01 | CC0 | 1 128 139 B | `ca1f965fee9957665a78a54bfa09e2c44f4e626d38fff6238a9a214cad5bab99` | prueba, no se usa |

No descargados: SAM 2.1, rtmlib, MHR; libigl para Python, por ser GPL-3.0.
