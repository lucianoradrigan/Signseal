# Assets 3D (I3)

Los avatares **Woman** y **Man** se generan, no se descargan como modelo terminado. El paso es `pnpm avatars:build`, con
`tools/avatars/build.py` y `tools/avatars/avatars.json`. Con las mismas herramientas y el mismo paquete, el resultado es
el mismo. Los GLB no se hicieron a partir de la cara ni del cuerpo de ninguna persona del dataset: usan los macros de
MakeHuman (género, edad, músculo, peso, proporciones y mezcla de "raza" de MakeHuman) en valores medios.

## Fuentes

| Fuente | Versión | URL | SHA-256 | Licencia | Rol |
|---|---|---|---|---|---|
| Blender | 4.5.18 LTS | https://download.blender.org/release/Blender4.5/blender-4.5.18-linux-x64.tar.xz | `1109ac2261edee8d1074283ddefc6f150a7590e1d6c73ac00144ce64cc81ffad` | GPL-2.0+ (herramienta) | No se distribuye |
| MPFB 2 | 2.0.18 | https://extensions.blender.org/add-ons/mpfb/ | `c075b3e9b94b8e5556a5f03f4653602d02ea306de08126e8f55ed6dee28a2dad` | Código GPL-3.0 (herramienta). Datos internos: ver abajo | No se distribuye el código |
| MakeHuman system assets | cc0 | http://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip | `b542127a8e25547c7c29c19f2d1d2adb9a664c80396ecd694095dbc8028a0107` | CC0-1.0: los 94 assets dicen `"license": "CC0"` en `packs/makehuman_system_assets.json` | Ropa, pelo, cejas, pestañas, ojos y piel |

## Lo que entra en cada GLB

| Asset | Woman | Man | Licencia | Evidencia |
|---|---|---|---|---|
| Malla base de MakeHuman (`data/3dobjs/base.obj` de MPFB) | ✓ | ✓ | CC0-1.0 | Cabecera de `base.obj`: "explicitly released as CC0 in september 2020" |
| Targets de macros y expression units (`data/targets` de MPFB) | ✓ | ✓ | CC0-1.0 | Datos de MakeHuman relicenciados CC0 en 2020. **Confirmar**: los `.target` no llevan cabecera de licencia |
| Rig `game_engine` y pesos (`data/rigs/standard`) | ✓ | ✓ | CC0-1.0 | `"license": "CC0"` en `weights.*.json` |
| Ojos `eyes/low-poly` | ✓ | ✓ | CC0-1.0 | Paquete CC0 |
| Pestañas `eyelashes01` | ✓ | ✓ | CC0-1.0 | Paquete CC0 |
| Cejas `eyebrow001` / `eyebrow002` | ✓ / — | — / ✓ | CC0-1.0 | Paquete CC0 |
| Pelo `ponytail01` / `short02` | ✓ / — | — / ✓ | CC0-1.0 | Paquete CC0 |
| Ropa `female_casualsuit01` / `male_casualsuit06`, recoloreada a liso | ✓ / — | — / ✓ | CC0-1.0 | Paquete CC0 |
| Piel `young_african_female` / `young_asian_male` | ✓ / — | — / ✓ | CC0-1.0 | Paquete CC0 y cabecera del `.mhmat` |

Prohibidos según §0.4 y **no usados**: Mixamo, Ready Player Me, Character Creator/Reallusion, MetaHuman, y assets de
tienda o sin licencia explícita. Se miró la extensión "mesh-expression-retargeter" y no se usó.

CC0 no exige atribución. Aun así, esta va en `apps/web/public/avatars/index.json`, en el texto de Look up y aquí:
"Avatars built with MPFB 2 / MakeHuman assets (CC0)".

## Archivos publicados

| Archivo | Bytes | SHA-256 | Triángulos | Huesos | Shape keys |
|---|---|---|---|---|---|
| `apps/web/public/avatars/woman.glb` | 3 761 432 | ver `index.json` y `docs/avatares_validacion.json` | 26 558 | 53 | 18 ARKit |
| `apps/web/public/avatars/man.glb` | 3 240 992 | ídem | 27 572 | 53 | 18 ARKit |

Los `.blend` y los GLB sin comprimir quedan en `tools/avatars/out/`, que está en `.gitignore`, y se regeneran.

## Pendiente de la persona

Confirmar las licencias. En particular, que los targets de expresión de MakeHuman son CC0 (la cabecera falta en esos
archivos) y que el uso de la malla de MakeHuman sirve para el producto.


## I4 — Personajes cómic (`tools/avatars/build_comic.py`, `comic.json`)

Misma base CC0 que I3, otros assets del mismo paquete. **No se agregó ningún asset de terceros nuevo.** Los accesorios
se modelan por script y no tienen licencia de terceros: aros, hebilla, gafas, barba (cáscara de la propia malla base),
franjas, cuadros y bolsillo como color de vértice.

| Asset | Woman | Man | Licencia | Evidencia |
|---|---|---|---|---|
| Malla base, targets, rig `game_engine` y pesos (MPFB) | ✓ | ✓ | CC0-1.0 | Igual que I3 |
| Ojos `eyes/high-poly` (iris y pupila repintados por vértice) | ✓ | ✓ | CC0-1.0 | Paquete CC0 |
| Pestañas `eyelashes01`; cejas `eyebrow001` / `eyebrow002` (engrosadas) | ✓ | ✓ | CC0-1.0 | Paquete CC0 |
| Pelo `long01` (ondas, volumen, cae detrás de los hombros) / `afro01` (rizado, volumen) | ✓ / — | — / ✓ | CC0-1.0 | Paquete CC0 |
| Ropa `male_casualsuit05` (chaleco a franjas, suéter mostaza, jean) / `male_casualsuit03` (camisa a cuadros, pantalón) | ✓ / — | — / ✓ | CC0-1.0 | Paquete CC0 |
| Zapatillas `shoes05` / `shoes06` | ✓ / — | — / ✓ | CC0-1.0 | Paquete CC0 |
| Accesorios por script (aros, hebilla, gafas, barba) | ✓ | ✓ | propios del proyecto | `build_comic.py` |

Archivos: `apps/web/public/avatars/woman_comic.glb` (0,66 MB) y `man_comic.glb` (0,79 MB), con meshopt.

| | Woman | Man |
|---|---|---|
| Triángulos | 32 076 | 29 348 |
| Huesos | 53 | 53 |
| Shape keys | 26 | 26 |

Clips en `apps/web/public/avatars/clips.json` (0,54 MB), derivados de asl-signs (CC BY 4.0). Atribución en
`docs/clips_origen.md`.


## I5 — Herramientas imagen → 3D (piloto; ninguna se distribuye)

Licencias de código y pesos verificadas antes de usar cada herramienta, con URL y SHA-256 en
`docs/licencias_herramientas.md`:

| Herramienta | Licencia | Uso |
|---|---|---|
| TripoSG | MIT (código y pesos) | Forma |
| TripoSR | MIT (código y pesos) | Forma + color de vértice |
| DINO ViT-B/16 | Apache-2.0 | Solo la config, como dependencia de TripoSR |

No se usaron:

- Step1X-3D: no cabe en la VRAM.
- RMBG de Bria: licencia no comercial.
- Hunyuan3D, ni nada basado en SMPL, SMPL-X o MANO.

Las mallas generadas, las texturas proyectadas desde las hojas y las láminas quedan en `tools/avatars/gen/`
(`.gitignore`), porque llevan el parecido de personas reales. Solo viajan en el paquete privado.
