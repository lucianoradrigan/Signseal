# Auditoría I4 (F0, solo lectura) — 2026-12-18 12:05

## Qué hay (I3 / I3.1)

| Pieza | Dónde | Qué hace |
|---|---|---|
| Pipeline de personaje | `tools/avatars/build.py` + `avatars.json` (Blender 4.5.18 + MPFB 2.0.18 + assets CC0) | Cuerpo MakeHuman con macros medios; rig `game_engine` (53 huesos) renombrado a VRM; 18 shape keys ARKit desde expression units; ropa recoloreada lisa; piernas borradas bajo la rodilla; GLB + meshopt |
| Validación | `tools/avatars/validate.py` | Presupuesto (MB, triángulos, huesos), ejes, shape keys → `docs/avatares_validacion.*` |
| Contrato de animación | `packages/asl-core/src/rig/` (`skeleton`, `fk`, `solve`) y `docs/contrato_animacion.md` | Esqueleto VRM en T, `RigPose {rot local, root, face ARKit}`; solver landmarks→rotaciones **en vivo en el navegador** |
| Carga en la web | `apps/web/src/components/player/glbAvatar.ts` | GLTFLoader + meshopt. Corrección de reposo por hueso `W = D·C⁻¹·Wr` (el reposo A de MakeHuman frente a la T del contrato). **Cada frame**: `fk(pose)` → cuaterniones locales de los huesos del GLB. El GLB **no lleva animaciones** |
| Reproductor | `SignPlayer.tsx` | Línea de tiempo de frames de plantilla → poses resueltas (`buildPoses`) → slerp por frame. Woman/Man; `?debug=1` muestra Simple/Skeleton/Classic |
| Ida y vuelta | `tools/avatars/roundtrip.{py,sh}` + `test/roundtrip.gen.test.ts` | Pasa por solver → FK → M1/M2. I3: letras 20/24; palabras 92/189 (mano ×1,3 → 124) |
| Pruebas visibles | `e2e/avatar_visible.spec.ts`, `pnpm smoke` | Píxeles del avatar en el centro, movimiento al reproducir, quietud en pausa |

## Diagnóstico de por qué "se ve mal" (I3)

1. **Manos:** los dedos se copian de landmarks ruidosos. Las manos de ASL-HG son promedios, así que los puños salen
   flojos (D-I3-11). Las letras de puño (A, S, T, M, N, E) no tienen una configuración definida.
2. **Movimiento:** se resuelve frame a frame con un suavizado ligero (slerp 0,3). El temblor de los landmarks llega al
   brazo y a la muñeca.
3. **Cara:** pesos ARKit sacados de landmarks y atenuados al 60 %, sobre una cara realista de MakeHuman. Se ve neutra
   o rara, nunca expresiva.
4. **Estilo:** sombreado PBR realista con texturas de piel. Queda en el "valle inquietante" y no tiene contorno, así
   que los dedos se pierden contra el torso.

## Qué se reutiliza, qué se reemplaza

| Pieza | Decisión | Por qué |
|---|---|---|
| MPFB + assets CC0 (malla base, rig, pesos, expression units, pelo `long01` y `afro01`, ropa) | **Se reutiliza** como base | Topología y rig limpios, licencia CC0. No hay otra base CC0 con manos completas |
| Nombres VRM y contrato (`RigPose`, FK, corrección de reposo C) | **Se reutiliza** sin cambios | No romper I3 y I3.1; el contrato es la frontera entre la animación y el personaje |
| Shape keys ARKit (18) | **Se reutilizan y se amplían** | Se suman eyeWide, eyeSquint, mouthRollLower, mouthShrugUpper y noseSneer, con más amplitud |
| `validate.py`, `roundtrip.py`, `avatar_visible`, `smoke` | **Se reutilizan** | Siguen valiendo para los GLB nuevos |
| Dedos desde los landmarks | **Se reemplaza** por la biblioteca de configuraciones (`handshapes.json`) | Configuraciones exactas y revisables |
| Solver en vivo en el navegador | **Se reemplaza** (para el alfabeto y las palabras con clip) por **clips horneados offline** en el GLB (glTF animations) y reproducidos con `AnimationMixer`. El solver en vivo queda para las palabras sin clip, con la etiqueta "Draft animation" | Limpieza offline (filtro sin desfase, reducción de keyframes) y 60 fps con interpolación nativa |
| Materiales PBR con textura de piel | **Se reemplaza** por toon: color plano + rampa de 3 tonos + contorno | Estilo cómic de la referencia; mejor lectura de los dedos |
| Personaje "medio" de I3 (`build.py`) | **Se conserva** (I3 accesible con `?debug=1`); el nuevo es `build_comic.py` | No destructivo |

## Riesgos

- **Tiempo:** 3 h para dos personajes, una biblioteca de manos, 26 letras, 10 palabras y un reproductor nuevo. Se
  sigue el orden de prioridad del encargo.
- **Parecido:** con MPFB y script en 3 h se llega a una aproximación (silueta, colores, pelo y accesorios), no a la
  ilustración. Se mide la coincidencia de silueta frente a la hoja.
- **Estampados:** las franjas del chaleco y los cuadros de la camisa van como colores de vértice o textura plana. Con
  la resolución de la malla las líneas pueden quedar blandas.
