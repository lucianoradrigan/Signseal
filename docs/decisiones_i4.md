# Decisiones I4 (copia de la sección I4 de docs/decisiones.md)

### D-I4-01 — Hojas de referencia fuera del repo; parecido con consentimiento (11:58)
Woman y Man se basan en dos personas reales que dieron su consentimiento (confirmado por la persona el 2026-12-18;
`docs/consentimiento_parecido.md`). Los rasgos salen **solo** de las dos hojas ilustradas (`docs/referencia/`): sin
fotos ni reconocimiento facial. `docs/referencia/` está en `.gitignore`, no entra en ningún export público y sí en el
paquete privado para Claude.

### D-I4-02 — Se reutiliza el pipeline de I3; el estilo es una capa encima (12:05)
`build_comic.py` ejecuta las secciones 1–5 de `build.py` con `comic.json`: humano MPFB, shape keys, rig VRM, assets CC0
y limpieza. Después estiliza. `build.py` solo ganó claves opcionales (`extra_arkit`, `expr_gain`, `shoes`); con
`avatars.json` el resultado de I3 no cambia. Se mantienen el contrato y los nombres de huesos, así que el solver, la ida y
vuelta y los avatares de I3 siguen funcionando. Los de I3 quedan en `?debug=1` (Woman (I3) / Man (I3)).

### D-I4-03 — Toon idéntico en Blender y three.js; contorno de casco invertido en tiempo de ejecución (12:12)
**Fórmula común** (`comic.json → toon`):

- color = color de vértice × rampa(half-Lambert(N·L)) + rim·(1−|N·V|)^p;
- 3 tonos (0,62 / 0,84 / 1,0);
- luz fija en el espacio de la cámara;
- sin tone mapping.

`render_comic.py` la arma con nodos de emisión, y `toon.ts` con `MeshBasicMaterial` + `onBeforeCompile`. Es la misma
cuenta y no depende de las luces de la escena.

**Contorno:** casco invertido **en el navegador**, no horneado en el GLB ni por detección de bordes. Es una malla gemela
que comparte geometría, esqueleto y morph targets, se infla por la normal y se dibuja por detrás.

- El grosor va por vértice según los pesos de piel: 2,8 mm en general, 1,6 mm en la cara y 1,1 mm en los dedos.
- **Por qué no en el GLB:** el solidify con shape keys no se exporta bien, y duplicaría el tamaño.
- **Por qué no con bordes:** la detección de bordes necesita una pasada de post-proceso (normales y profundidad), que
  cuesta en móviles y marca también los pliegues internos; el casco da la silueta limpia que piden los dedos.

### D-I4-04 — Estampados como color de vértice por cara, de baja saturación (12:10)
Las franjas del chaleco y los cuadros de la camisa se pintan **por cara** a partir de la posición en el mundo (bordes
nítidos), con 10–18 % menos saturación. La ropa se clasifica por el color de su textura CC0 original: chaleco, suéter,
jean, cinturón, puños y ribete.

No hay texturas de color; el pelo, las cejas y las pestañas guardan solo el alfa de su textura. Resultado: 0,66 MB
(Woman) y 0,79 MB (Man) con meshopt.

**Legibilidad de las manos:** el contorno se mantiene sobre el estampado y la piel no compite con los colores de la
ropa (capturas `c_*`). No hizo falta cambiar la ropa.

### D-I4-05 — Proporciones de cómic como escala de hueso al cargar (12:12)
Cabeza ×1,1 y manos ×1,25 se aplican en `glbAvatar.ts` (y en `render_comic.py`) como escala de hueso, no en la malla:

- se ajustan sin reconstruir;
- no cambian la FK del contrato, así que M1 y M2 evalúan lo mismo.

### D-I4-06 — Desviación: los clips van en `clips.json` (espacio del contrato), no como NLA dentro de cada GLB (12:12)
Un solo archivo (0,54 MB; ~70 KB por red con gzip) sirve a los dos personajes.

- Se convierte a poses al cargar y pasa por la **misma** corrección de reposo que el solver.
- Regenerar clips no obliga a reconstruir personajes.
- Nombres como los pedidos: `idle`, `letter_<X>`, `sign_<sign_id>`.

Si se quiere el GLB autocontenido, es un paso de empaquetado posterior (`gltf-transform`).

### D-I4-07 — Desviación: línea de tiempo de poses + slerp, no `AnimationMixer` (12:12)
El reproductor ya tenía paso a paso, fotogramas clave, buscar, repetir, bucle, velocidad, espejo **del esqueleto** y
cámara de manos y cara. Todo eso funciona sobre una línea de tiempo de poses.

- Los clips limpios entran en esa línea.
- Las transiciones entre señas son de 8 frames (0,27 s, dentro de lo pedido de 0,2–0,3 s).
- La interpolación es slerp al ritmo de la pantalla: 60 fps medidos con GPU.
- Equivale al crossfade del mixer sin duplicar la lógica de control.

### D-I4-08 — Sustituciones de palabras (12:20)
"mom" → MOTHER y "dad" → FATHER: MOM y DAD no están entre las 205. "love" → **HAPPY**: LOVE no está entre las 205 y M2
no la conoce. Se eligió HAPPY por ser una emoción de una mano con open-B sobre el pecho. La persona puede pedir otra
(`docs/manos_por_palabra.md`).

### D-I4-09 — ASL-LEX solo como pista (12:22)
Se consultó `lexico_asllex_nc.json` (CC BY-NC) solo para la configuración de mano de cada palabra. La tabla final
(`docs/manos_por_palabra.md` y su `.json`) está escrita a mano. En EAT se eligió flat-O aunque ASL-LEX dice O; la O se
probó y no mejoró M2.

### D-I4-10 — El personaje signa con la mano derecha (12:22)
La mano dominante del clip de origen es la más alta en promedio. Por el recorrido falla, porque el brazo sin mano
detectada mete ruido: NO salía "izquierda".

Si la dominante es la izquierda, el clip publicado se espeja. Así el personaje siempre signa con la derecha, y el
interruptor Mirror del reproductor espeja el esqueleto para quien lo necesite.

### D-I4-11 — Contactos: IK en el contrato desde el origen, y en el GLB por proporciones (12:28)
El solver de I3 no conserva los contactos con la cara: profundidad y escala. En THANK YOU la mano quedaba a 38 cm.

- **En el contrato:** donde la punta de un dedo del origen está a menos de 0,45 anchos de hombro de la nariz, un IK del
  brazo lleva esa punta al punto equivalente de la cara del personaje. El peso es suave, y la orientación de la mano y
  los dedos se conservan.
- **En el GLB:** un IK de dos huesos lleva la muñeca al mismo punto relativo a la cara (cerca de ella) o al centro de
  los hombros, escalado por el ancho de hombros. Hace falta porque el GLB no tiene las proporciones del contrato. El
  ancla "pecho" del GLB está unos 20 cm más abajo que la del contrato y por eso se usan los hombros.

Efecto en M2 (top-1): 6/10 → **10/10**.

### D-I4-12 — Biblioteca de configuraciones en ángulos; letras ajustadas contra M1 (12:03, corregida 12:23)
`handshapes.json` guarda los ángulos por articulación (convención de `solveFinger`). Las 24 letras estáticas:

- parten de un prior escrito a mano (A, S, T, M, N, E, B) o de los ángulos del solver sobre ASL-HG;
- se ajustan ±20–30° contra M1, con límites anatómicos y penalización de interpenetración.

Resultado: 24/24 en top-1 (I3: 20/24).

**Corrección:** las formas con nombre (5, flat-B, open-B, flat-O…) salían al principio de letras ajustadas desde datos.
La B tenía los dedos doblados y, al reemplazar los dedos de las palabras, M2 caía a 2/10. Ahora son priors anatómicos
escritos a mano (ablación en `docs/bitacora_i4.md`).

### D-I4-13 — Reposo vivo solo al reproducir (12:33)
La respiración (pecho, unos 4 s) y el parpadeo natural (irregular, 0,16 s) avanzan solo mientras se reproduce. En pausa
la imagen queda quieta para estudiar, que es lo que comprueba `avatar_visible`.

Corrección relacionada: el parpadeo siempre escribe su peso, también 0. Si no, el párpado quedaba en el último valor y
se veía con los ojos cerrados.

### D-I4-14 — Cara base horneada (12:10)
Una leve sonrisa, ojos algo más abiertos y cejas un poco arriba, como en las hojas, se hornean en la forma base.
`eyeBlink` excluye la apertura horneada para seguir cerrando del todo. Las expresiones de los clips se suman encima y
se amplifican ×1,35 en la malla y ×1,4 en los clips.
