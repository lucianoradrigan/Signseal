# Herramientas probadas para los avatares `_r3` (2027-01-01)

Rutina `docs/RUTINA_AVATARES.md`, lista A. Todo corrió en este equipo; ningún video ni fotograma salió de él. Lo descargado está en `/mnt/datos/herramientas_avatares/`, fuera de git. Las imágenes, en `tools/audit/out/r3/` (fuera de git si llevan fotogramas).

| Herramienta | Qué se probó | Antes / después | Licencia | Tamaño | Tiempo | Decisión |
|---|---|---|---|---|---|---|
| **Video Depth Anything Small** | Leer qué brazo va delante en 12 clips (REST, TABLE, DAY, BABY, DEFENSE, SON, KITCHEN, FALL, SEAL, STAGE, PAPER, TRASH) y luego en los 625 con cruce | `orden_ver/todo.jpg`: video y profundidad. Coincide con el video en REST, BABY, DAY, KITCHEN, SEAL y PAPER | [Apache-2.0](https://github.com/DepthAnything/Video-Depth-Anything) (código y modelo Small; Base y Large no son comerciales y no se usan) | 116 MB | 48 s los 12; unos 18 min los 625 | **Se usa**, solo para preparar datos. 310 clips con orden claro; el resto conserva el de hoy |
| **Blender 4.5.18** | Corrective Smooth sobre la manga vieja, codo a 115° | `csmooth.jpg`: abre grietas negras y el codo sigue siendo un tubo | [GPL](https://www.blender.org/about/license/), solo como programa; lo que produce no la hereda | ya instalado | menos de 1 min | **No se usa** aquí. MPFB no hizo falta |
| **Manga nueva, escrita aquí** (opciones A y B de la rutina) | Anillos de 28 puntos centrados en el hueso, cada 7 mm en el codo, con forma correctiva de punta y pliegue | `manga1/`, `manga3/`, `cerca3/`: el codo deja de ser una curva | propia | unos 2 300 triángulos por brazo y 840 por costado | 1,5 min los dos avatares a la vez | **Se usa** |
| **three-mesh-bvh 0.10.1** | Distancia y choque entre dos mangas de 2 350 triángulos | sin imagen: es un medidor | [MIT](https://github.com/gkjohnson/three-mesh-bvh) | 54 MB con las demás de npm | 4,5 ms en construir; 2,4 µs por punto; 2,7 ms por choque | **No se usa.** El choque malla con malla no dice cuánto entra ni hacia dónde, y hay que rehacerlo en cada cuadro porque la tela se dobla. `cruces.ts` ya lo mide |
| **glTF-Transform 4.5.1** | `dedup`, `prune` y `quantize` sobre los dos `_r3` | 5,09 → 13,80 MB y 5,35 → 16,00 MB | [MIT](https://github.com/donmccurdy/glTF-Transform) | (en los 54 MB) | 0,7 s | **No se usa:** convierte en densas las expresiones de la cara, que aquí son dispersas, y el archivo crece casi tres veces |
| **Validador de Khronos** | Los dos `_r3` | 0 errores, 6 avisos cada uno | [Apache-2.0](https://github.com/KhronosGroup/glTF-Validator) | ya instalado | 1 s | **Se usa** (`validar_glb.mjs`) |
| **Telas CC0** (Poly Haven, `knitted_fleece` 1K) | Relieve de la manga de Woman con la tela real, contra el punto de media dibujado por código | `tela.jpg`: izquierda el propio, derecha la tela. La real queda borrosa a este tamaño | [CC0](https://polyhaven.com/license) | 2 MB | menos de 2 min | **No se usa.** De ambientCG solo se leyó la lista |
| **SAM 2.1 tiny/small** | Nada | — | [Apache-2.0](https://github.com/facebookresearch/sam2) | no descargado | — | La rutina lo pedía solo si VDA no bastaba |
| **rtmlib con RTMW** | Nada | — | [Apache-2.0](https://github.com/Tau-J/rtmlib) | no descargado | — | Igual |
| **libigl (Python)** | Nada | — | Los módulos de Python son [GPL-3.0](https://github.com/libigl/libigl-python-bindings) | no descargado | — | Descartado por la licencia |
| **MHR** | Solo se leyó su página y su licencia | — | [Apache-2.0](https://github.com/facebookresearch/MHR) (código) | no descargado | — | Nada suyo está en los avatares |

**Lista B, sin usar.** SAM 3D Body podría dar la profundidad de los brazos en los 315 clips dudosos; habría que aceptar sus condiciones, y eso lo decide la persona. EgoHand no aporta a este problema.
