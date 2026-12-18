# Validación de los avatares GLB (I3)

Generado por `tools/avatars/validate.py`. Presupuesto: ≤ 6 MB, ≤ 30 000 triángulos y ≤ 80 huesos por avatar.

| Avatar | Tamaño | Triángulos | Huesos | Shape keys ARKit | Altura | Mira a | Presupuesto |
|---|---|---|---|---|---|---|---|
| woman | 3.76 MB | 26558 | 53 | 18/18  | 1.631 m | +Z | cumple |
| man | 3.24 MB | 27572 | 53 | 18/18  | 1.71 m | +Z | cumple |

## woman

- **sha256:** `3c359a45e6a0e37872869be041152a2f145123c7ffbd7cb0b96ea7ff42f603ad`
- **Extensiones glTF:** EXT_meshopt_compression, KHR_mesh_quantization
- **Huesos del contrato que faltan:** ninguno
- **Huesos extra:** leftFoot, leftLowerLeg, leftToes, leftUpperLeg, rightFoot, rightLowerLeg, rightToes, rightUpperLeg, root, upperChest. Quedan en su reposo; las piernas no se animan.
- **Mapa de nombres:** game_engine de MPFB → VRM, en `tools/avatars/build.py` (`VRM`). Por ejemplo, pelvis→hips, spine_02→chest, upperarm_l→leftUpperArm, thumb_01_l→leftThumbMetacarpal, index_01_l→leftIndexProximal y pinky_03_l→leftLittleDistal.
- **Materiales:** female_body.body, female_body.eyebrow001, female_body.eyelashes01, shirt, pants, female_body.low-poly, female_body.ponytail01.
- **Escala y ejes:** metros; Y arriba (exportador glTF de Blender, `export_yup`); mira a +Z, que es la convención de three.js (cámara en +Z mirando a −Z).
- **Reposo:** la pose en A de MakeHuman. El reproductor la corrige por hueso (C_b, `glbAvatar.ts`): ni se re-posa en Blender ni se aplica la armadura a la malla.

## man

- **sha256:** `26033c9999fe86204d02a3ad92cfacd26d97d346444e14e2a2884e408d99ce5b`
- **Extensiones glTF:** EXT_meshopt_compression, KHR_mesh_quantization
- **Huesos del contrato que faltan:** ninguno
- **Huesos extra:** leftFoot, leftLowerLeg, leftToes, leftUpperLeg, rightFoot, rightLowerLeg, rightToes, rightUpperLeg, root, upperChest. Quedan en su reposo; las piernas no se animan.
- **Mapa de nombres:** game_engine de MPFB → VRM, en `tools/avatars/build.py` (`VRM`). Por ejemplo, pelvis→hips, spine_02→chest, upperarm_l→leftUpperArm, thumb_01_l→leftThumbMetacarpal, index_01_l→leftIndexProximal y pinky_03_l→leftLittleDistal.
- **Materiales:** male_body.body, male_body.eyebrow002, male_body.eyelashes01, male_body.low-poly, shirt, pants, male_body.short02.
- **Escala y ejes:** metros; Y arriba (exportador glTF de Blender, `export_yup`); mira a +Z, que es la convención de three.js (cámara en +Z mirando a −Z).
- **Reposo:** la pose en A de MakeHuman. El reproductor la corrige por hueso (C_b, `glbAvatar.ts`): ni se re-posa en Blender ni se aplica la armadura a la malla.

Tiempo de carga y fps: ver `rendimiento_i3.json`.
