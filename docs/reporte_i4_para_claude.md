# Reporte I4 — Personajes estilo cómic y animación limpia de señas (iteración 1: alfabeto + 10 palabras)

Sesión del 2026-12-18, de 11:58 a ~13:05, en local y sin push. Tag `integracion-i4`. Repo `/home/seven/asl/signseal`.
Este reporte se puede leer solo; el detalle está en los archivos del paquete.

## 0. Acciones para ti

1. **Revisa las capturas y marca el checklist.** Las capturas están en `capturas/` (26 láminas, índice en `00_LEEME.md`)
   y el checklist en `checklist_visual_i4.md`. Lo que más importa decidir:
   - si los dos personajes se parecen a las hojas (`a_*`, `a2_*`);
   - si los puños A/S/T/M/N/E se distinguen (`c_*`);
   - si las 10 palabras se ven bien (`d_*`).
2. **Revisa `manos_por_palabra.md`**, la tabla escrita a mano de la configuración por palabra. Tiene 3 preguntas:
   - ¿HAPPY sirve como reemplazo de LOVE?
   - EAT, ¿flat-O u O?
   - HELLO, ¿flat-B u open-B?
3. **Sube el paquete** `docs/paquete_para_claude_i4.zip` en la próxima conversación. Es privado porque lleva las hojas de
   referencia.
4. **Pendientes de sesiones anteriores:**
   - revocar el token de Kaggle;
   - decidir el respaldo remoto, porque el repo no tiene remoto ni push.

Para verlo: https://localhost/look-up?q=hello (Docker reconstruido) o el dev server. Elige Woman o Man en el selector.
Con `?debug=1` siguen disponibles Woman (I3), Man (I3), Simple y Classic.

## 1. Qué se hizo y qué no

| Pedido | Estado | Nota |
|---|---|---|
| F0 auditoría breve | ✅ | `auditoria_i4.md` |
| F2 biblioteca de configuraciones (24 letras + 5, flat-O, bent-5, claw-5, 1, V, 3, X, open-B, bent-B, flat-B, C, O, baby-O, Y, ILY) | ✅ | 37 configuraciones: `handshapes.json` + `handshapes.md` |
| F2 puños A S T M N E sin interpenetración | ✅ | Cápsulas de 7,5 mm; test permanente |
| F2 alfabeto, M1 ≥ 23/24 | ✅ **24/24** | I3 daba 20/24 |
| F2 orientaciones G/H, K/P, G/Q, U/H; J y Z con trayectoria | ✅ | P y Q inclinadas 50° hacia abajo |
| F1 Woman y Man cómic (colores planos, 3 tonos, contorno, cabeza ×1,1, manos ×1,25, ojos grandes, cejas, nariz simple, línea de labios) | ✅ iteración 1 | Ropa y accesorios según las hojas. Faltan detalles (ver §5) |
| F1 shape keys: las 18 de I3 + las 6 nuevas, con más amplitud | ✅ | 26 en total (L/R separadas) |
| F1 toon igual en Blender y three.js; contorno justificado | ✅ | D-I4-03 |
| F1 meshopt, ≤ 7 MB, ≤ 35 k triángulos | ✅ | Woman 0,67 MB / 32 k; Man 0,80 MB / 30 k |
| F1 hojas como planos ortográficos y % de silueta por vista | ✅ | IoU Woman frente 0,75 / perfil 0,62; Man 0,67 / 0,64 |
| F3 10 palabras, solo de asl-signs/PopSign, medoide DTW, M2 confirma, sample_id y licencia | ✅ | `clips_origen.md`; los 10 de asl-signs train |
| F3 manos por segmentos desde la tabla escrita a mano | ✅ | `manos_por_palabra.md` |
| F3 filtro sin desfase, cara amplificada, reposo al inicio y al final | ✅ | |
| F3 corrección de penetraciones | ⚠️ parcial | Se cuentan (0 en las 10). La IK de contactos evita que la mano atraviese la cara, pero no hay corrección general contra el cuerpo |
| F3 hombro y torso | ⚠️ parcial | Solo respiración del reposo; no hay movimiento de torso desde los datos |
| F3 reducción de keyframes | ⚠️ parcial | Solo redondeo y frames estáticos de 1 pose (letras). `clips.json` = 0,54 MB, 57 KB con gzip |
| F4 reproductor: transiciones 0,2–0,3 s, 60 fps, respiración, parpadeo | ✅ | Con línea de tiempo de poses en vez de `AnimationMixer` (D-I4-07) |
| F4 texto → seña: clip, si no deletreo, si no "Draft animation" | ✅ | |
| F4 toon + contorno, fondo claro, medio cuerpo, cámara Hands/Face, paso, velocidad, repetir, bucle, espejo | ✅ | |
| F4 `avatar_visible` y smoke en verde + checks de clips | ✅ | Nueva `avatar_clips.spec.ts` (6/6) |
| F5 M1, M2, typecheck, test, E2E, build, smoke, fps, checklist | ✅ | §2 |
| Clips como NLA dentro del GLB | ❌ desviación | Van en `clips.json` (D-I4-06) |

## 2. Cifras

| Medida | Valor |
|---|---|
| M1 letras (top-1, 24 estáticas) | **24/24** (I3: 20/24). P 0,88 y Q 0,95 con la orientación hacia abajo |
| M2 palabras, avatar (top-1) | **10/10**; el clip original también 10/10 (`ida_y_vuelta_i4.md`) |
| M2 sin limpieza (solo solver I3 sobre el mismo clip) | 5/10 top-1, 9/10 top-5 |
| Aporte de cada paso (top-1) | dedos de la biblioteca con priors anatómicos 2 → 5; filtro 0,6 → 6; IK de contactos → 10 |
| Personajes | Woman 32 076 triángulos, 0,67 MB; Man 29 640 triángulos, 0,80 MB; 53 huesos; 26 shape keys |
| Silueta frente a la hoja (IoU) | Woman 0,75 / 0,62; Man 0,67 / 0,64 (frente / perfil) |
| fps reproductor con GPU (Chromium + ANGLE) | 60,1 en Woman y Man × hello y abc |
| fps Look up headless (SwiftShader, carga ~17 de otros procesos) | ≈ 32–33 en los cuatro avatares |
| Practice de palabras headless | 9,6 fps p50 con referencia Woman; 15,5 con esqueleto |
| Tests | typecheck ✅; unitarias ✅ (asl-core 117 + 3 condicionales, vision 10, web 8, API 20, analyzer 5); E2E 74/74 ✅; build ✅; smoke contra Docker ✅ |

La M2 del avatar se mide sobre la reconstrucción del contrato (`reconstructFrame`): esqueleto, manos y cara
desplazada. Es la misma para los dos personajes porque comparten clip y esqueleto. No se midió sobre píxeles del
render.

## 3. Decisiones (detalle en `decisiones_i4.md`)

| Decisión | Resumen |
|---|---|
| D-I4-01 | Hojas fuera del repo; consentimiento registrado |
| D-I4-02 | Mismo pipeline de I3 con una capa de estilo; contrato intacto |
| D-I4-03 | Toon con fórmula idéntica; contorno de casco invertido en tiempo de ejecución, no horneado ni por bordes |
| D-I4-04 | Estampados como color de vértice por cara, baja saturación |
| D-I4-05 | Cabeza y manos como escala de hueso al cargar |
| D-I4-06 / 07 | **Desviaciones**: clips en `clips.json` y línea de tiempo con slerp en vez de NLA y `AnimationMixer` |
| D-I4-08 | mom → MOTHER, dad → FATHER, love → **HAPPY** (LOVE no está entre las 205 ni en M2) |
| D-I4-09 | ASL-LEX (CC BY-NC) solo como pista; tabla final a mano |
| D-I4-10 | El personaje signa con la derecha (los clips zurdos se espejan) |
| D-I4-11 | IK de contactos con la cara, en el contrato y en el GLB |
| D-I4-12 | Biblioteca en ángulos ajustada contra M1; formas con nombre como priors anatómicos |
| D-I4-13 | Reposo vivo solo al reproducir |
| D-I4-14 | Cara base horneada |

## 4. Fuentes y licencias

- **Movimiento:** solo asl-signs (CC BY 4.0), split train. No se usaron ASL Citizen, WLASL ni Épée, ni para elegir.
  PopSign tenía pocos candidatos y ninguno entre los mejores 30.
- **3D:** solo assets CC0 de MakeHuman/MPFB; no se agregó ningún asset de terceros nuevo (`assets_3d.md`).
- **Parecido:** rasgos solo desde las hojas ilustradas; consentimiento registrado (`consentimiento_parecido.md`).
  `docs/referencia/` está en `.gitignore`.

## 5. Riesgos y límites conocidos

- **Parecido de iteración 1.** La hoja dibuja la cabeza a ×1,3–1,4; aquí va ×1,1, como se pidió. Además:
  - el pelo de Woman es más liso y menos voluminoso que en la hoja;
  - las franjas del chaleco son bloques, no tejido;
  - la camisa de Man es de cuadros gruesos;
  - la barba de Man es una cáscara de la malla con borde escalonado.
  Todo eso se ajusta en `comic.json` y `build_comic.py`.
- **Manos:** las letras de puño de frente muestran el dorso de los dedos; se distinguen mejor de lado (`c_*_lado`). No
  hay correctivos de muñeca ni de pulgar, ni retoque de pesos, así que en flexiones extremas la malla se pellizca un poco.
- **Animación:** no hay movimiento de torso desde los datos, ni corrección general de penetraciones contra el cuerpo,
  ni reducción real de keyframes.
- **Validación:** la M2 del avatar no se mide sobre píxeles (ver §2). Con 10 palabras, 10/10 no garantiza
  generalización.
- **Rendimiento:** con la carga actual de la máquina (llama-server y otros), el headless da ~32 fps. Con GPU, 60.
- **Incidente:** ejecuté por error `pnpm up` (alias de *update* de pnpm). Cambió el lockfile y se restauró al momento
  (bitácora); el repo no quedó afectado.

## 6. Preguntas

1. ¿Subimos la cabeza a ×1,25–1,3 para acercarnos a la hoja, aunque se aleje de lo pedido (×1,1)?
2. ¿HAPPY como reemplazo de LOVE, o prefieres LIKE o SMILE (si están entre las 205)?
3. ¿Siguiente iteración: más palabras (las 205 con clip limpio) o pulir más los personajes primero?
4. ¿Hacemos el GLB autocontenido con NLA para exportar fuera de la web?
