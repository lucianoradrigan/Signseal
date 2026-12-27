# ASSETS.md — Procedencia de recursos de SignSeal

## Interfaz

| Recurso | Dónde | Origen y licencia |
|---|---|---|
| Fuente Atkinson Hyperlegible Next 5.3.1 | paquete npm `@fontsource-variable/atkinson-hyperlegible-next`; la app usa `latin` y `latin-ext`, sin cursivas | Copyright 2020-2024 The Atkinson Hyperlegible Next Project Authors. **SIL OFL 1.1**: el texto va con cada build, en `apps/web/public/licenses/atkinson-hyperlegible-next.txt`. Aprobada en `APROBACIONES.md` |
| La foca (ícono y mascota) | `apps/web/public/favicon.svg`, `apps/web/src/components/Seal.tsx` | Dibujo original del proyecto. SignSeal viene de *seal*, foca |
| Íconos PNG | `apps/web/public/{apple-touch-icon,icon-192,icon-512}.png` | Generados desde `favicon.svg` con `node tools/icons/generar.mjs` |

## Números con la cámara

| Recurso | Dónde | Origen y licencia |
|---|---|---|
| Pesos del clasificador de números | `packages/vision/src/numbers.weights.json` | Aprendido por SignSeal de los puntos de la mano de 8 personas de **ASL-HG** (Pranto et al., 2025), DOI [10.17632/j4y5w2c8w9.1](https://doi.org/10.17632/j4y5w2c8w9.1), **CC BY 4.0**. Cambios: se extrajeron los puntos con MediaPipe y se entrenó una red; no hay ninguna foto. Ficha: `docs/audit/09_NUMEROS_CAMARA.md` |
| Nueve manos de prueba | `packages/vision/test/numeros.json` | Los 21 puntos de una foto por número, de la misma fuente y con la misma licencia. Solo las usan las pruebas; no van en el build |

## Avatar ASL

_Copiado de `avatar_pack_v5/asl_avatar_claude_pack_v5/ASSETS.md` (2026-12-18). Las imágenes están en `docs/referencia/avatar_asl/` (ignorado por git); las rutas `assets/reference/...` del paquete corresponden a esa carpeta._


Registro del origen de las imágenes de `assets/reference/`. Copiar también a `signseal/ASSETS.md` (sección "Avatar ASL") al integrar.

### Imágenes generadas con IA

| Archivo | Descripción | Herramienta | Fecha |
|---|---|---|---|
| `assets/reference/avatar_3d_asl_front.png` | Render 3D principal, pecho arriba, manos en postura de señas. Referencia de identidad y estilo. | Gemini (generador de imágenes integrado en la app) | 2026-12-18 |
| `assets/reference/apose/apose_front.png` | Cuerpo completo de frente en A-pose. Entrada de image→3D (TripoSG). | Gemini (ídem) | 2026-12-18 |
| `assets/reference/apose/apose_back.png` | Cuerpo completo de espaldas en A-pose. | Gemini (ídem) | 2026-12-18 |
| `assets/reference/apose/apose_side.png` | Perfil de cuerpo completo **con los brazos abajo (no es A-pose)**. Solo para medir el perfil. | Gemini (ídem) | 2026-12-18 |
| `assets/reference/apose/closeup_face_and_hands_asl.png` | Cara neutra en detalle y mano derecha en palma y dorso. | Gemini (ídem) | 2026-12-18 |

Todas se generaron a partir de las ilustraciones 2D originales del proyecto (ver abajo).

### Imágenes aportadas por el usuario

| Archivo | Descripción | Origen |
|---|---|---|
| `assets/reference/avatar_2d_ref_face.png` | Recorte de la cara de la ilustración 2D original. | Ilustración de referencia del proyecto (recorte) |
| `assets/reference/avatar_2d_ref_front.png` | Recorte de la vista frontal 2D original. | Ídem |
| `assets/reference/avatar_2d_ref_side.png` | Recorte de la vista lateral 2D original. | Ídem |

### Consentimiento
Las ilustraciones representan a personas reales. Las dos personas dieron su consentimiento para usar su apariencia en el avatar de SignSeal; quedó confirmado el 2026-12-18.

### Términos y uso
- **Términos de Gemini:** revisa los términos vigentes de la app Gemini (Términos de Servicio de Google y Política de Uso Prohibido de IA generativa) antes de publicar derivados. En los términos de la API de Gemini, Google declara que no reclama la propiedad del contenido generado, pero puede generar contenido igual o parecido para otras personas. Confirma que la app aplica la misma regla y anota aquí el enlace y la fecha de la revisión.
- **Uso permitido en SignSeal:** estas imágenes sirven solo como referencia visual y como entrada del flujo image→3D (TripoSG) y del reemplazo de piezas en Blender/VRM.
- **Fuera del repo público:** las imágenes quedan en `docs/referencia/`, ignorado por `.gitignore`. Lo que sí se publica es el `avatar_asl.glb` derivado, con este archivo como trazabilidad.
- **Modelos y herramientas:** cada modelo o herramienta que se use para transformar estas imágenes (rembg/BiRefNet, TripoSG, texturizador) se registra en `APROBACIONES.md` con su licencia. Solo se aceptan MIT, Apache 2.0, CC0 o CC BY.

### Punto de entrada
`specs/PROMPT_CLAUDE.txt` del paquete v5.
