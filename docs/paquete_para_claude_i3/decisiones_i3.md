# Decisiones D-I3 (extracto de docs/decisiones.md)

### D-I3-01 — Retargeting por rotaciones con proporciones propias (2026-12-18 08:26)
El avatar recibe **direcciones y rotaciones**, no posiciones. Los huesos miden lo del rig del avatar. Para asl-signs se
aplica el aspecto 9:16 de `asl_preproc_SPEC` §3 antes de medir direcciones. El brazo se resuelve con IK de dos huesos
hacia la muñeca de la plantilla, escalada al ancho de hombros del avatar respecto de su centro de hombros, con el codo
de la plantilla como pole. Motivo: la auditoría (§2) muestra que copiar posiciones separa la mano del antebrazo y la
deja desproporcionada. Impacto: la vista nueva "Simple" y los GLB. La vista Skeleton sigue dibujando los landmarks
crudos.

### D-I3-02 — Nombres de huesos: VRM Humanoid 1.0 (2026-12-18 08:26)
`hips, spine, chest, neck, head, {left,right}{Shoulder,UpperArm,LowerArm,Hand}` y
`{left,right}{Thumb{Metacarpal,Proximal,Distal},Index,Middle,Ring,Little}{Proximal,Intermediate,Distal}`. El
contrato (`docs/contrato_animacion.md`) usa estos nombres. Un GLB se adapta con un mapa de nombres.

### D-I3-03 — Cara por shape keys con nombres ARKit; en la ida y vuelta se usa la cara original (2026-12-18 08:26)
Los pesos se derivan de los 65 puntos y se normalizan por plantilla (respecto de su mediana). En la ida y vuelta de M2,
la cara es la de la plantilla original: el criterio mide manos y cuerpo, que es lo que cambia el solver.

### D-I3-04 — Vistas del reproductor (2026-12-18 08:26)
- **Woman / Man**: GLB.
- **Simple**: maniquí movido por el rig. Es la vista por defecto si no hay GLB.
- **Skeleton**: landmarks crudos, como en I2.
- **Classic**: el maniquí de I2, sin cambios. Se conserva como vista alternativa (no destructivo).

La elección se recuerda en el dispositivo (zustand persistente).

### D-I3-05 — Paleta blanco/morado/amarillo con alias de compatibilidad (2026-12-18 08:26)
Los tokens semánticos están en `@theme`. Los nombres antiguos (`teal-*`, `amber-*`, `paper`…) pasan a ser alias de los
nuevos, así ningún componente queda con colores viejos y no hace falta reescribir todas las clases a la vez. El
contraste AA lo verifican `tools/contrast-check` y axe.

### D-I3-06 — Ida y vuelta: dos cifras y el criterio de letras es inalcanzable tal como está escrito (2026-12-18 08:38)
La pose original de ASL-HG solo logra **21/24** en M1, así que la meta de "≥ 22/24" no se puede cumplir aunque el avatar
copiara la mano exacta. Resultado del avatar: **20/24**. Empeoran B, N, S y T; B, S y T ya fallaban con la pose
original.

En palabras se informan dos cifras, porque miden cosas distintas:

- **Proporciones propias del avatar:** 111/189 (59 % del original; **reemplazado por D-I3-09**). El criterio pedía ≥ 90 % y **no se cumple**. Casi
  todo el descenso se explica por el **tamaño** de la mano: en las plantillas la mano mide 0,44 anchos de hombro (más
  cerca de la cámara que el cuerpo); en el avatar, 0,25, que es lo anatómico.
- **Mano reescalada al tamaño de la plantilla:** 150/189 (79 %). Esta variante aísla la fidelidad de la **forma** de la
  mano.

La lista "Avatar may not show this sign accurately" usa las señas que empeoran en la segunda variante (las de forma) y
las letras que empeoran en M1. La primera variante indica que M2 vería al avatar fuera de su distribución: es una
advertencia para el futuro "renderizar → MediaPipe → M2", no un fallo de legibilidad para personas.

### D-I3-07 — Mano canónica = mediana agregada de 205 manos; arco palmar desactivado (2026-12-18 08:38)
Las bases de los dedos y las longitudes de las falanges del rig son la mediana de las 205 manos de las plantillas (una
por persona), en el marco de la palma y relativas a la distancia muñeca–nudillo medio. Es un dato agregado: no
reproduce la mano de nadie. Con la mano inventada al principio, las letras daban 17/24; con esta mediana y las
bisagras anatómicas, 20/24.

Los metacarpianos del índice, anular y meñique existen como huesos extra (no VRM) para el arco palmar, pero el ángulo
máximo es 0°: con 10–20° no mejoró la ida y vuelta (A empeoró). El solver elige la quiralidad de cada imagen de ASL-HG
por el menor error de forma, porque ASL-HG mezcla manos derechas e izquierdas (en A los dedos doblados quedan en −h y
en S en +h).

### D-I3-08 — Avatares con MPFB 2 + assets CC0 de MakeHuman; Woman por defecto (2026-12-18 08:58)
Los dos GLB salen de `tools/avatars/build.py` (Blender 4.5.18 LTS headless + MPFB 2.0.18), con el paquete
`makehuman_system_assets_cc0`: sus 94 assets declaran CC0 en `packs/makehuman_system_assets.json`. La malla base y los
pesos del rig son CC0 según la cabecera de `base.obj` y el campo `license` de `weights.*.json`. Los targets de expresión
son de MakeHuman, relicenciados CC0 en 2020, pero sus archivos no llevan cabecera: queda **por confirmar** por la
persona (ver `docs/assets_3d.md`). MPFB (GPL-3.0) es solo la herramienta y no entra en el repo.

Decisiones del pipeline:

- **Macros:** valores medios. No reproducen a nadie.
- **Shape keys:** las 18 ARKit vienen de las "expression units" de MakeHuman.
- **Rig:** `game_engine` (53 huesos) renombrado a VRM.
- **Ropa:** camiseta en color liso (morado de la marca) y pantalón oscuro.
- **Limpieza:** se borran las piernas bajo la rodilla y la piel oculta por la ropa.
- **Compresión:** meshopt (`@gltf-transform/cli` 4.5.1).
- **Texturas:** JPEG a 1024 px. **No se usa KTX2**: hace falta `toktx` (KTX-Software), que no está instalado, y el
  presupuesto se cumple sin él (3,8 y 3,2 MB). Es una desviación registrada.

En el reproductor, el reposo en A de MakeHuman no se re-posa en Blender: se corrige por hueso al cargar
(C_b, `glbAvatar.ts`). Las extremidades alinean dirección y palma; el tronco, el cuello y la cabeza respetan su reposo
para que la cabeza no quede mirando hacia arriba. Las shape keys se aplican al 60 %, porque los pesos derivados de
landmarks son ruidosos.

La vista por defecto pasa a **Woman**. Si el GLB no carga, el reproductor cae a Simple con un aviso.

### D-I3-09 — Ancla de cara para la mano y reconstrucción coherente en la ida y vuelta (2026-12-18 09:08)
Cerca de la cara (a menos de unos 2 anchos de oreja), la muñeca se coloca respecto de la **nariz** del avatar, a escala
de la cara. Así se conservan los contactos con el mentón, la boca y la frente aunque el cuello y la cabeza del avatar
tengan otras proporciones. Por ejemplo, "hello" llega a la frente.

La reconstrucción de la ida y vuelta mueve ahora cabeza y cara a la posición de la cabeza del avatar, conservando la
forma original de la cara (D-I3-03). Sin ese cambio, la prueba mezclaba la cara de la plantilla con los brazos del avatar.

Cifras finales de palabras, sobre 189:

| Configuración | Proporciones propias | Mano a escala de plantilla |
|---|---|---|
| **Con ancla, reconstrucción coherente (la del producto)** | 92 | 143 |
| Sin ancla, reconstrucción coherente | 107 | 110 |
| Sin ancla, cara original (cifras anteriores de D-I3-06, incoherentes) | 111 | 150 |

En la reconstrucción coherente, el ancla es claramente mejor para la forma (143 frente a 110). Ninguna configuración
cumple el ≥ 90 % pedido. Las listas de aviso usan la ejecución final.

### D-I3-10 — Cámara Hands/Face, medición de rendimiento separada y nada borrado (2026-12-18 09:32)
- **Cámara Hands/Face:** el reproductor tiene botones **Hands** y **Face**. La cámara sigue a la mano más alta (la
  activa) o a la cara, a corta distancia. Los primeros planos de letras se capturan en 3/4, porque de frente la flexión
  de los dedos queda en escorzo.
- **Nada borrado (§0.1):** el maniquí de I2 sigue como vista **Classic** (`player/classicFigure.ts`, movido sin
  cambios de dibujo), y los landmarks como vista **Skeleton**. **Simple** es la caída si un GLB no carga.
- **Rendimiento:** `perf_avatar.people.spec.ts` escribe `docs/rendimiento_i3.json`. La suite completa también ejecuta
  `perf.people.spec.ts`, que pisa `docs/rendimiento.json`; su resultado bajo carga ajena se guardó aparte
  (`docs/rendimiento_i3_e2e_bajo_carga.json`) y se restauró la referencia de I2.

### D-I3-11 — Prior de puño para letras: probado y desactivado (2026-12-18 09:33)
En las letras de puño (A, S), los nudillos se doblan unos 40° porque las manos de ASL-HG son promedios. Se probó un
prior: si la articulación media pasa de 75°, el nudillo acompaña hasta 0,75 × esa flexión.

| Letra | Sin prior | Con prior |
|---|---|---|
| A (p de la clase correcta) | 0,84 | 0,92 |
| E | correcta | pasa a M (rango 21) |
| M | correcta | pasa a N |
| **Total de letras correctas** | **20/24** | **17/24** |

E y M necesitan justamente el nudillo poco doblado, como dicen los datos. El prior queda en el código detrás de
`SOLVER_CFG.fistPrior = false`, para un ajuste por letra en el futuro (por ejemplo, solo A y S), pero no se usa. Las
cifras publicadas son sin prior.
