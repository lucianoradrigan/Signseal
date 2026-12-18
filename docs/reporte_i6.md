# Reporte I6 — Visor 3D y API de animación ASL

## Qué se hizo
- **API `avatarController`** (`apps/web/src/avatar/controller.ts`):
  - `setBlendshape` y `setBlendshapes`, interpoladas y con nombres ARKit exactos; los nombres faltantes se ignoran y se registran una vez;
  - `applyPreset` (los 14 de `asl_presets`, con cabeza, movimiento de cabeza y `then_after_ms`) y `clearPreset`;
  - `setHandShape` (9 formas de prueba o ángulos, con límites), `setArmTarget` (IK + muñeca 60/40) y `playSign` (AnimationClip, landmarks por el solver de I3 o poses del rig);
  - `setSignPose`, que usa el reproductor de Look up, y `setIdle`.
- **Escena y encuadre** (`scene.ts`): fondo transparente, ACES, sRGB, luces key 30° / fill 40 % / rim cálida, y encuadre por huesos.
- **Carga** (`load.ts`): `/models/avatar_asl.glb` y `bone_map.json` si existe, con Meshopt, Draco o KTX2. Si el modelo falta, se muestra un mensaje claro (nunca la página HTML de reemplazo).
- **Componente `AslAvatar.tsx`:** "Loading signer…" mientras carga; si falla, una tarjeta con Retry. No hay muñecos de reemplazo.
- **`/dev/avatar`** (solo dev):
  - presets, 52 sliders, forma de mano por lado y "Signing space" (manos frente al pecho por IK);
  - idle y cámara de frente o ¾;
  - lista de huesos y blendshapes faltantes (y de los P0 faltantes);
  - `?model=` para probar otro GLB local.
- **Reproductor:** `?avatar=asl` usa el visor nuevo con las poses del solver de I3 y la escena del spec. Sin el parámetro, nada cambia.

## Pruebas
| Prueba | Resultado |
|---|---|
| Unitarias (`src/avatar/controller.test.ts`) | 25 pasan, de 33 en total del proyecto. Cubren: mapa de huesos, retarget en A-pose, caras `_L/_R`→ARKit, interpolación, nombres faltantes, alias, presets, holdMs, PAH, movimiento de cabeza, capas e idle al 20 %/400 ms, parpadeo, formas de mano, límites, abducción absoluta, IK, pronación 60/40, playSign (poses y clip) y encuadre. |
| `avatar_visible` adaptada | Woman y Man (I4) siguen pasando. Caso `?avatar=asl`: sin GLB, tarjeta + Retry y lienzo vacío (< 0,5 %). Con GLB, comprobará > 25 % del lienzo y la cabeza en el tercio superior. |
| `dev_avatar` (nuevo) | Pasa: controles presentes; cambio de página sin errores de consola. |
| Regresión | avatar_visible, avatar_clips, dev_avatar, lookup y routes: 39/39. Build OK, y `/dev/avatar` no entra al build de producción. |
| 60 fps con idle | 60 fps en la prueba de humo con el GLB de I4 (Chromium de Playwright con GPU). Se repetirá con `avatar_asl.glb`. |

## Pendiente para enchufar `avatar_asl.glb`
- Copiarlo a `apps/web/public/models/` (después del Control 2), y `bone_map.json` si algún nombre difiere de VRM 1.0.
- Si se exporta con Draco: poner el decodificador en `public/models/draco/`. Meshopt no lo necesita.
- Capturas de presets (`nmm_yes_no_question`, `nmm_wh_question`, `mouth_MM`, `mouth_TH`, `mouth_PUFF`) y de manos (B, 5, A, S, V) con el modelo final.
- **Pendiente: la mano S no existe en el spec.** El spec trae 9 formas: `5_open, A_fist, B_flat, C_cup, F_ok, G_pinch, I_pinky, O_round, Y_shaka`. Las capturas usarán esas.
- Medir los fps con el modelo final.
