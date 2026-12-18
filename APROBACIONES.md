# APROBACIONES.md — Descargas de modelos y pesos

Cada descarga de un modelo, peso o herramienta se registra aquí **antes** de hacerla.
- Licencias aceptadas (código y pesos): MIT, Apache 2.0, CC0 y CC BY.
- No se aceptan: Hunyuan3D, SMPL/SMPL-X/MANO ni licencias no comerciales.
- Aprobación del usuario (2026-12-18, I6/I7): un solo modelo para quitar el fondo (BiRefNet o rembg, el que tenga licencia clara en los pesos). Step1X-3D y MV-Adapter, **no** antes del Control 1.

| Fecha | Etapa | Nombre | URL | Licencia del código | Licencia de los pesos | Tamaño | Destino local | Estado |
|---|---|---|---|---|---|---|---|---|
| 2026-12-18 18:32 | I7 E1 (quitar fondo) | BiRefNet (ZhengPeng7/BiRefNet, rev. main): `model.safetensors` + código del modelo (`birefnet.py`, `BiRefNet_config.py`, `config.json`) | https://huggingface.co/ZhengPeng7/BiRefNet | MIT (repo y tarjeta del modelo) | MIT (tarjeta: `license: mit`) | 444 473 596 B (pesos) + ~60 KB (código) | `/mnt/datos/gen3d/birefnet/` | Descargado 2026-12-18 (444 473 596 B). Formato safetensors (sin pickle). Elegido en lugar de rembg: los pesos de rembg vienen de un espejo sin licencia explícita. El código se lee antes de ejecutarlo. |
| 2026-12-18 18:32 | I7 E1 (dependencias de BiRefNet) | Paquetes pip `timm`, `kornia` y `kornia_rs` (código, sin pesos), en una carpeta aislada (sin tocar el venv de TripoSG) | https://pypi.org/project/timm/ · https://pypi.org/project/kornia/ · https://pypi.org/project/kornia-rs/ | Apache 2.0 (los tres) | — (no se descargan pesos: `bb_pretrained=false`) | ~3 MB | `/mnt/datos/gen3d/birefnet/pylib/` | Instalado (34 MB con kornia_rs). |
| 2026-12-18 20:10 | I7 E3 camino 2 (base humana limpia, D-I7-05) | MakeHuman assets: malla base `base.obj` y ojos `eyes/high-poly/high-poly.obj` (sin código: el código de MakeHuman es AGPL y no se descarga) | https://github.com/makehumancommunity/makehuman/tree/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data | — (no se descarga código) | CC0 1.0 (LICENSE.md §C: "assets … released under CC0 1.0 Universal", incluye malla base y proxies) | 1 749 303 B + 100 882 B | `/mnt/datos/gen3d/makehuman/` | Descargado 2026-12-18 (1 749 303 B + 100 882 B; sha256 en `sha256.txt`). Solo datos OBJ (texto), sin pickles ni código. |
