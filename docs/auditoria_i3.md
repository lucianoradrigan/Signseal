# Auditoría I3: avatares y frontend educativo (Fase 1, solo lectura)

Fecha: 2026-12-18, 08:22–08:26. Base: `b7eebc8` (tags `v0.1`, `integracion-i2`).
Fuentes leídas:

- `docs/reporte_i2_para_claude.md`, `docs/reporte_i1_para_claude.md`, `docs/decisiones.md` y `docs/arquitectura.md`;
- de `modelos-v1.0.1`: `manifest.json`, `spec/SPEC.md`, `spec/asl_preproc_SPEC.md` y `LICENSES.md`;
- el código citado abajo.

**Documentos que no existen en el disco** (ya pasaba en D-I2-01): el PDF de UI/UX (§14) y
`definiciones_frontend_pendientes.md`. Los mensajes de resultado siguen siendo la tabla de I2, que ya está en
`i18n/en.ts`.

## 1. Mapa del repo relevante

| Área | Archivo | Qué hace hoy |
|---|---|---|
| Carga de three.js | `apps/web/src/components/SignPlayer.tsx` (`import("three")` dinámico) | Solo el reproductor y `HandViewer` cargan three.js, que va en un chunk aparte. No hay loader GLTF, ni GLB, ni rig. |
| Reproductor Texto → Seña | `SignPlayer.tsx` | Dibuja primitivas en las posiciones de los landmarks de cada frame (`makePos`): cilindros entre puntos, esferas en articulaciones, tronco de cono como torso y un elipsoide como cabeza, con cejas (bolitas) y labios (cilindros) proyectados sobre su frente. La vista "skeleton" usa `LineSegments`. Tiene barra de reproducción, velocidad, paso a paso, espejo y cámara. |
| Esqueleto 2D de plantilla | `components/TemplatePlayer.tsx` | Canvas 2D: manos y brazos, cabeza como contorno. Hoy no se usa en las rutas: la referencia de práctica de palabras ya es `SignPlayer`. |
| Mano 3D de letras | `components/HandViewer.tsx` | Esqueleto de los 21 puntos ASL-HG (`alfabeto.json`). |
| Secuencias | `packages/asl-core/src/sequence.ts` | `letterFrame` (cuerpo neutro con la mano ASL-HG en la muñeca derecha), `holdClip`, `lerpFrame` (interpolación lineal **de posiciones**), `buildTimeline` (transiciones de 8 frames) y `keyframes` (5/50/95 % del recorrido de las manos). |
| Cuerpo neutro | `packages/asl-core/src/neutral.ts` | Mediana de la pose (25 puntos) y de la cara (65) sobre las 205 plantillas, con aspecto supuesto 1. `HAND_SIZE` 0,14 y `SPELL_WRIST` [0,33, 0,7]. |
| Texto → chips | `packages/asl-core/src/text.ts` | `resolveText`: léxico, frases de hasta 3 palabras, deletreo y números en palabras. |
| Plantillas | `apps/web/src/lib/signs.ts` (`useTemplate`) | Pide `/api/v1/signs/{id}/template` y, si falla, `/artifacts/<pkg>/datos/plantillas/*.f16`. Son float16 [T,132,4] a 30 fps, de asl-signs (CC BY 4.0), extraídas con Holistic de Kaggle. |
| Alfabeto | `datos/alfabeto.json` | `{letra, mano[21][3], ancho, alto, fuente, licencia}` de ASL-HG. Lo usan `LookUp`, `LearnLetter` y `PracticeLetters`. |
| Tokens de diseño | `apps/web/src/styles/app.css` (`@theme`) | Paleta teal/ámbar sobre papel crema (`#f7f3ec`), Inter + Fraunces, foco ámbar. Los colores también están escritos a mano en clases (`text-teal-950`, `bg-teal-100`…) y en `Badge tone="amber"`. |
| UI base | `components/ui/{button,card}.tsx` | Variantes de botón con cva; `Card` y `Badge` (tonos). |
| Rutas | `apps/web/src/router.tsx` + `routes/*` | Home, Look up, Practice (letras, velocidad, deletreo, palabras), Labs, Dictionary, Progress, Settings, Status, Phone, Welcome, Test drive, Replay y Capture. |
| Ajustes del dispositivo | `apps/web/src/store/` (zustand persistente) | Mano dominante, registro, etc. Aquí se recordará el avatar. |
| Pruebas | `packages/*/test`, `apps/web/src/**/*.test.ts`, `apps/web/e2e/*.spec.ts` | Unitarias con vitest, E2E con Playwright (`ui` y `people`) y axe WCAG 2.2 AA en `a11y.spec.ts`. **No existe `pnpm lint`** (solo `typecheck`). |

## 2. Diagnóstico del maniquí

Medido sobre las 205 plantillas con `/home/seven/asl/.venv/bin/python`. Las distancias van en anchos de hombro y con
el aspecto 9/16 que fija el SPEC para asl-signs.

1. **La muñeca de la mano y la de la pose sí coinciden en los datos.** La distancia mediana entre el punto 0 de cada
   mano y la muñeca de la pose del mismo lado es de 0,10 anchos de hombro (p90 0,20); con la del lado contrario es
   de 2,18. Las ranuras no están cruzadas: el defecto está en el dibujo.
2. **Profundidad (causa principal).** `makePos` coloca la mano en z = z_pose(muñeca)·0,25 más la z relativa de la
   mano.
   - La z de la pose de MediaPipe en las muñecas vale entre −1,9 y −2,1 frente a unos −0,4 en los hombros, porque es
     una estimación poco fiable a escala de las caderas. La mano queda así entre 0,35 y 0,45 unidades **delante** del
     cuerpo.
   - Con la cámara en perspectiva a 2,1 m, ese desplazamiento agranda la mano y la aleja del eje.
   - El antebrazo se dibuja de la muñeca de la pose al punto 0 de la mano. Como ese segmento tiene profundidades muy
     distintas en cada extremo, se ve corto o roto.
   - En *cute* (`ASLLEX:B_03_087`, mano izquierda bajo el mentón) el resultado es una mano que "flota junto al hombro".
3. **Aspecto.** Las plantillas de asl-signs son 9:16 (el vídeo vertical que supone `asl_preproc_SPEC` §3), pero
   `makePos` usa aspecto 1. Todo el ancho sale estirado 1,78×: hombros anchos, cabeza ancha y la mano deformada en
   horizontal, porque x se estira y z no.
4. **Escala de la mano.** Con el aspecto correcto, la mano (de la muñeca al nudillo medio) mide 0,44 anchos de hombro
   de mediana. En un cuerpo real mide unos 0,26. La mano está más cerca de la cámara que los hombros y el Holistic de
   Kaggle la estima en su propio recorte. Por eso, aunque se corrijan la profundidad y el aspecto, **copiar posiciones**
   da manos desproporcionadas.
5. **Dedos como alambres**: son cilindros de 7,5 mm sin volumen de palma y sin falanges con forma.
6. **Cabeza**: es un elipsoide entre las orejas de la pose, con 20 bolitas de ceja y labios como hilos proyectados.
   Los datos no tienen ojos y no se dibujan.
7. **Torso**: es un cilindro achatado entre hombros y caderas, y las caderas suelen salir fuera de la imagen
   (y ≈ 1,26).

**Conclusión.** Hay que transferir **direcciones y rotaciones** a un esqueleto con proporciones propias, no
posiciones. Ese es el solver de la Fase 2B, y corrige 2, 3 y 4 de raíz.

### Cara en los datos (65 puntos, índices 67–131)

| Rango (relativo a la cara) | Contenido | Uso para el avatar |
|---|---|---|
| 0–39 | labios: exterior superior (0–10), exterior inferior (0, 11–19, 10), interior (20–39) | `jawOpen` = separación interior/escala de la cara; `mouthFunnel`/`mouthPucker` = anchura de las comisuras frente a la altura; `mouthSmile_L/R` = altura de la comisura respecto del centro; `mouthStretch`/`mouthPress` |
| 40–59 | cejas (10 por lado) | `browInnerUp` (puntos internos), `browOuterUp_L/R` (externos), `browDown_L/R` (negativo) frente a la línea de los ojos estimada |
| 60 | nariz | referencia para la línea de los ojos y la escala |
| 61 | mentón | escala vertical de la cara y `jawOpen` |
| 62 | frente | escala |
| 63–64 | mejillas | ancho de la cara y `cheekPuff` (aproximado) |

No hay ojos, párpados ni iris. El parpadeo será procedural (`eyeBlink_L/R`). La normalización es **por plantilla**:
se resta la mediana de la propia plantilla, así que se trabaja con desviaciones respecto de la cara neutra de esa
persona.

## 3. Hallazgos del reporte I2

| Hallazgo del reporte I2 | Causa probable | Afectado | Solución propuesta |
|---|---|---|---|
| Maniquí construido desde una sola persona de asl-signs | Las plantillas traen las proporciones, la profundidad y el encuadre de esa persona | plantillas, `SignPlayer` | Retargeting a un rig con proporciones propias (Fase 2B) |
| Letras con cuerpo neutro y la mano ASL-HG pegada a la muñeca derecha | ASL-HG son imágenes de mano sin cuerpo | `neutral.ts`, alfabeto | Pose canónica de brazo para deletreo (mano frente al hombro dominante) + rotaciones de dedos del solver |
| Sin validación de una persona sorda | — | todas las plantillas | Mantener "Reference not yet validated" y preparar la revisión (Fase 3) |
| J/Z estáticas; Texto → Seña palabra por palabra; sin números | Limitación de datos | `resolveText` | Sin cambio en I3; documentar |
| Barrido de fps (palabras sigue en ≥ 20 fps) y rendimiento no repetido | Medición con carga ajena | `docs/rendimiento*.json` | Sin cambio. El avatar no debe empeorar la práctica: carga diferida, solo en Look up y en la referencia |
| Lateralidad corregida (D-I2-05) | — | alerta de mano | El espejo del rig para zurdos debe ser una reflexión del esqueleto (intercambio de lados + reflexión de cuaterniones), coherente con que la imagen hacia los modelos no va espejada |
| **Nuevo:** la mano flota separada del antebrazo | z de pose × 0,25 delante del cuerpo + perspectiva; antebrazo dibujado entre puntos de profundidad distinta | `SignPlayer.makePos` | Mano anclada por FK a la muñeca del rig (Fase 2B) |
| **Nuevo:** proporciones estiradas en horizontal | Aspecto 1 en lugar de 9:16 en las plantillas de asl-signs | `SignPlayer.makePos`, `neutral.ts` | El solver aplica el aspecto (`asl_preproc_SPEC` §3) antes de medir direcciones |
| **Nuevo:** transiciones lineales de posiciones | `lerpFrame` interpola puntos: los dedos se acortan a mitad de la transición | `sequence.ts` | Slerp de cuaterniones por hueso (Fase 2B); `lerpFrame` se conserva para la vista Skeleton |
| **Nuevo:** muchas señas de asl-signs se hacen con la mano izquierda | Personas zurdas en el dataset; la plantilla no se espeja para la mano dominante | plantillas, espejo | El mismo espejo del rig sirve para mostrar cualquier plantilla con la mano dominante del usuario (registrado, sin cambiar el comportamiento por defecto) |
| **Nuevo:** paleta teal/ámbar sobre crema, colores en clases sueltas | Sin tokens semánticos | `app.css`, componentes | Tokens semánticos (blanco/morado/amarillo) en `@theme` + alias de compatibilidad (Fase 2C) |
| **Nuevo:** no existe `pnpm lint` | No se configuró ESLint en I1 | `package.json` | Se documenta. Añadir ESLint con su configuración no es imprescindible para I3; queda como pendiente para no meter dependencias sin revisar |
| **Nuevo:** `TemplatePlayer` no se usa | Lo sustituyó `SignPlayer` en I2 | `TemplatePlayer.tsx` | Se conserva (no destructivo) |

## 4. Plan por etapas y riesgos

| Etapa | Entregable | Riesgo | Mitigación |
|---|---|---|---|
| 2C | Tokens, contraste AA por script, barra de reproducción, selector de vista recordado | Romper los E2E por textos o test ids | Conservar los test ids y los nombres accesibles existentes |
| 2B | `asl-core/src/rig/*`: rig humanoide (nombres VRM), solver cuerpo/manos/cara, FK, espejo, slerp, pose de deletreo; maniquí "Simple" movido por el rig; ida y vuelta M1/M2 | z de las manos poco fiable (inversión de la palma); dedos ocluidos; palma rígida (sin arco palmar), que puede afectar a M/N/E/S | Límites anatómicos, orientación de la palma con 0/5/9/17, conservar el signo de la normal de la palma de la plantilla; informar las letras y señas que empeoran |
| 2A | Blender + MPFB2 por script, 2 GLB | Blender no está instalado (~350 MB); los assets de MPFB2 se descargan aparte y hay que verificar sus licencias; el tiempo | Si no cabe en la sesión, se registra el bloqueo y el contrato de animación queda listo para el GLB |
| Integración GLB | Loader diferido + mapa de huesos + fallback a "Simple" | Ejes y escala del GLB | Validación por script del GLB |

### Decisiones que se registran antes de la Fase 2

- **D-I3-01:** se transfieren rotaciones y no posiciones; proporciones propias del avatar; aspecto 9:16 para
  asl-signs.
- **D-I3-02:** nombres de huesos VRM Humanoid 1.0 como contrato.
- **D-I3-03:** cara por shape keys ARKit; para la ida y vuelta de M2 se usa la cara original de la plantilla.
- **D-I3-04:** vistas: Woman / Man (GLB), Simple (maniquí movido por el rig, nuevo por defecto si no hay GLB) y
  Skeleton (landmarks crudos, sin cambios). El maniquí de I2 sigue disponible como "Classic" (no destructivo).
- **D-I3-05:** paleta blanco/morado/amarillo, con alias de los tokens antiguos.
