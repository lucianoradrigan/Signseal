# Registro de decisiones I8

Las decisiones anteriores (D-I1 a D-I7) están en `docs/decisiones.md`. Los umbrales de medición se fijan aquí **antes**
de medir; si después cambian, se anota por qué.

## D-I8-01 — La línea base se mide sobre los activos privados (T01, 2026-12-23)

Los archivos de referencia para comparar "antes y después" son los que se ven hoy en esta máquina, identificados por
SHA-256 en `inventario_visible.json`, no los versionados en git. El avatar público se mide aparte con `?avatar=legacy`.

## D-I8-02 — El inventario versionado no lleva datos de los videos (T01, 2026-12-23)

`inventario_visible.json` guarda glosa, fuente, fps, cuadros, duración, resolución y los 12 primeros caracteres del
SHA-256 de cada clip. No guarda landmarks, títulos ni identificadores de los videos con derechos reservados.

## D-I8-03 — Las mediciones de rendimiento de T01 no reemplazan las de referencia (T01, 2026-12-23)

La E2E completa reescribe `docs/rendimiento.json` y `docs/rendimiento_i3.json`. Esta corrida se hizo con otro proceso
usando la GPU y varios núcleos, así que se restauraron los archivos versionados, igual que en I4.

## D-I8-04 — `touch` se guarda como texto por mano (T02, 2026-12-23)

Un clip lleva `touch: { right: "--ii-m" }`: un carácter por cuadro (`i` índice, `m` medio, `-` nada), y solo si hay algún
contacto. Se eligió por ser compacto y compatible: `version` sigue en 1, los clips sin el campo se leen igual y un carácter
desconocido cuenta como "sin contacto".

## D-I8-05 — `wordClip` no arrastra el contacto de los landmarks (T02, 2026-12-23)

Al conservar `touch`, regenerar los 10 clips limpios habría guardado contactos que hasta ahora se perdían: YES (puño) con
pinza sostenida y NO alternando entre índice y medio, mientras EAT, que sí lo necesita, no tendría ninguno. Como sus dedos
salen de la biblioteca, el contacto medido se descarta. Si una forma debe cerrar con el pulgar, hay que marcarlo en la
biblioteca (T07 y T10).

## D-I8-06 — Los clips se llevan a 30 fps por tiempo, y solo si se nota (T03, 2026-12-23)

Fijado antes de medir. El reproductor sigue trabajando a 30 cuadros por segundo; cada clip de video se remuestrea al entrar
según su `fps`, con interpolación lineal de los landmarks y antes del solver, cuyo suavizado está ajustado a 30 fps.

- **Criterio:** del primer al último cuadro, la duración mostrada a 1× difiere de la del video en 1 cuadro (1/30 s) o menos.
- **Tolerancia:** si el desfase acumulado en todo el clip es menor que medio cuadro, el clip no se toca. A 29,97 fps eso
  incluye cualquier clip de hasta unos 500 cuadros; interpolarlo solo suavizaría la mano sin corregir nada visible.
- **Sin `fps`, o con un valor no válido:** se supone 30, como hasta ahora. Las 205 plantillas asl-signs son de 30.

## D-I8-07 — Content-Security-Policy: una sola definición, sin otros orígenes (T04, 2026-12-23)

La política vive en `apps/web/csp.ts`; Caddy lleva una copia literal y `csp.test.ts` exige que sean iguales. `connect-src` es
`'self' blob:`, y no solo `'self'` como propone la rutina, porque MediaPipe recibe su WASM verificado como blob y three.js lee
así las texturas de los GLB. Un blob no sale del navegador. El servidor de desarrollo añade `'unsafe-inline'` para scripts y
estilos, que Vite necesita; la red es la misma. La política es una segunda barrera: no impide un envío al propio servidor, y de
eso se ocupa la E2E de privacidad.

## D-I8-08 — Encuadre de los avatares activos (T04, 2026-12-23)

`computeFraming` medía la altura del pelo sin aplicar el esqueleto y dejaba 14 cm de más: 22 % de aire en vez del 12 % de la
especificación. Se corrigió el cálculo, no la prueba. Además, si en la seña una mano sube más que el pelo, el cuadro se abre.

- **Umbral de I6 (> 25 % del lienzo): no cambió.** Se definió para Man, y Man lo cumple con 25,1 %, casi sin margen. Woman es
  más delgada y queda en 24,7 %; nunca se le había exigido. A las dos se les exige ahora 12 % ± 2 de aire sobre el pelo.
- **La medición sí cambió:** antes, un instante cualquiera con el fondo degradado, las etiquetas encima y la barra de la página
  tapando parte del lienzo. Ahora, siempre la mitad de la seña de ejemplo, fondo liso y lienzo entero.

## D-I8-09 — "Sin revisar" y "baja fidelidad" (T04, 2026-12-23)

- **"Not reviewed yet":** sin medir o AMARILLA. Reemplaza a "Draft animation", que hablaba del método y no de la fiabilidad, y
  ahora aparece también en las letras y en los clips limpios, que tampoco ha revisado nadie.
- **"Low accuracy":** ROJA en `fidelity.json`, o falla de la ida y vuelta de I3 si se muestra esa misma animación. No se aplica
  a la palabra cuando se ve con su video, porque I3 midió la plantilla y no el video.
- Un estado mal escrito avisa como ROJA: el error posible es avisar de más.

## D-I8-10 — Qué mide el banco y contra qué (T05, 2026-12-23)

- **Mide lo que se ve.** Usa el mismo código que el reproductor (`playerPoses.ts` y el controlador) y los GLB activos. Los
  puntos salen de los huesos y de la piel ya deformada, después del retarget, del alcance y del contacto. No reutiliza la
  cinemática de `asl-core`, para no heredar sus errores.
- **Referencia en 2D.** Cada mano de los videos tiene dos detecciones independientes: la original y el refinado sobre recorte.
  Un punto es medible solo si las dos coinciden a 0,3 palmas o menos. El resto se marca "no medible". La z no se usa.
- **Escala.** El largo de palma respecto a los hombros es fijo por canal (0,328 Lifeprint; 0,290 Learn How to Sign). Cada clip
  puede corregirlo hasta ± 20 %. No se alinea la rotación: una mano girada cuenta como error.
- **Persona girada** (añadido después de medir, al ver la lámina de BOAT). Si los hombros respecto a la cara se apartan más de
  20 % de lo normal (1,62), la escala no sirve y las distancias quedan "no medibles".
- **J y Z.** Del tramo del video cuenta solo el trazo, visto cuadro a cuadro: el resto es pausa o la letra vecina.
- **Tramo.** Los cuadros de los extremos que el reproductor mezcla con el reposo no cuentan: ahí la diferencia es buscada.
- **S3 y S4.** S3 son láminas y MediaPipe sobre el render, con el mismo margen alrededor de la mano en el video y en el avatar
  (sin él reconocía 3 de 12 letras; con él, 10). Con `--todo` se genera solo a pedido. S4 (M1 y M2) se informa y no decide nada.
- **Salida.** El JSON lleva glosa, hash y medidas. No lleva landmarks, imágenes ni datos del video.

## D-I8-11 — Umbrales provisionales del banco (T05, 2026-12-23)

Escritos antes de medir con el banco. T06 los calibra y congela; hasta entonces ningún resultado asigna un estado.

- **S1:** los valores están en `U1` (`apps/web/audit/rasgos.ts`). No son ciegos del todo: antes de escribirlos ya se habían visto
  las distancias entre dedos de la herramienta inicial y el dibujo de la B.
- **S2, de §5:** yemas ≤ 0,15 (mediana) y ≤ 0,30 (p90) palmas; desfase ≤ 2 cuadros; amplitud de la muñeca 90–110 %.
- **S2, añadidos:** posición de la mano ≤ 0,25 anchos de hombro (mediana); palma o dorso igual que en el video en ≥ 90 % de los
  cuadros medibles; dedos extendidos o cerrados igual en ≥ 90 %; contacto posible con la cara o entre manos: piel a ≤ 2 cm.
- **Trazo de J y Z:** forma del recorrido ≤ 0,15 de su tamaño y tamaño entre 70 y 130 %.

**El banco es válido si**, en los dos avatares:

1. Midiendo el avatar contra sí mismo no hay ninguna falla y el error es casi cero.
2. En B y F, el rasgo afectado pasa sin el error y falla con él: B cruzada, F abierta y mano espejada.
3. En 24 palabras reales elegidas por hash, 12 por canal: un desfase de 5 cuadros cambia el medido en 5 ± 1, y la mano espejada
   cambia palma por dorso. Las dos cosas en ≥ 90 % de los casos medibles.

## Umbrales

Pendientes: se calibran y congelan en T06. Hasta entonces rigen la propuesta de §5 de la rutina y D-I8-11.
