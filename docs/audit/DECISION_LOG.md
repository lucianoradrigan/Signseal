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

## D-I8-12 — Cómo se calibran los umbrales (T06, 2026-12-23)

Escrito antes de mirar las láminas de la muestra. No es del todo ciego: T05 ya publicó los totales por medida, y quien calibra vio qué
rasgos fallan en cada letra con los umbrales provisionales. De las palabras no se miró ningún valor individual.

1. **Muestra.** 10 palabras con video, dos por cada quinto del error de yemas (promedio de Woman y Man), y 5 letras quietas. Dentro de
   cada grupo decide el hash de `T06:<glosa>`. El programa muestra solo los nombres, sin el valor ni el quinto. Quedan fuera las 12
   palabras que ya miró T05 y las de persona girada.
2. **Juicio a ojo, antes de ver los valores.** Seis instantes repartidos por la seña, de cuerpo y de mano, con el video, Woman y Man. Por
   avatar se anotan cuatro aspectos: forma, orientación, lugar (con sus contactos) y movimiento. `0` igual; `1` se nota una diferencia,
   pero es la misma forma, el mismo lugar o el mismo recorrido; `2` distinta: otra forma, otro lugar, un contacto perdido o un recorrido
   que cambia la seña; `?` no se puede juzgar. En las letras se juzga cada rasgo de §6: se cumple o no.
3. **Regla.** Un umbral separa los `2` del resto.
   - Si los valores no se mezclan: el punto medio entre el peor `0–1` y el mejor `2`.
   - Si se mezclan: el valor con menos desacuerdos; en empate, el más estricto.
   - Si la muestra no tiene ningún `2` de ese aspecto: queda el valor de §5 o de D-I8-11. Solo se abre si un caso juzgado `0` o `1` lo
     incumple, y justo hasta admitirlo.
   - Ningún umbral puede ser más estricto que el ruido de la referencia: el percentil 95 de comparar entre sí las dos detecciones
     independientes del mismo video.
4. **Congelar y validar.** Con los umbrales ya escritos aquí, se juzgan otras 10 palabras elegidas igual y las 21 letras restantes. Se
   informa el acuerdo entre ojo y banco, palabra por palabra. **Meta: 80 %.** Si no se llega, se permite una sola recalibración con
   las dos muestras y una tercera muestra nueva para validarla. Lo que salga después se informa y no se toca.
5. **Estado.** Decide el peor de los dos avatares, porque el aviso de la interfaz no distingue cuál se ve. ROJA si falla una medida o si la
   revisión visual encontró un `2`. En lo demás, AMARILLA, con las partes no medibles anotadas. El ojo puede bajar un estado, nunca subirlo:
   si el banco marca ROJA y a la vista parece bien, queda ROJA. M1 y M2 no deciden.

## D-I8-13 — Umbrales congelados (T06, 2026-12-23)

Resultado de aplicar D-I8-12 a la primera muestra (10 palabras, 5 letras). Los juicios están en `revision_visual.json` y se guardaron en
git antes de abrir los valores. El cálculo se repite con `tools/audit/acuerdo.mjs`; el ruido, con `apps/web/audit/ruido.ts`.

| Medida | Antes | Congelado | Por qué |
|---|---|---|---|
| Yemas, mediana | 0,15 | **0,18** | Con 0,36 da el mínimo de desacuerdos: 3 de 20. Es el par más estricto que lo logra |
| Yemas, p90 | 0,30 | **0,36** | Es la medida que mejor separa las formas distintas |
| Dedos; palma o dorso | 0,9 | 0,9 | La muestra no pide moverlos. Ninguno detectó por sí solo una forma distinta |
| Contacto con cara o manos | 2 cm | **2,5 cm** | Punto medio entre el peor bueno (2,1) y el mejor malo (3,1) |
| Mano metida en el cuerpo | — | **0,25** | Medida nueva: BASIC da 0,50 y las otras nueve 0 |
| Lugar de la mano | 0,25 | **0,26** | Admite LOYAL en Man (0,257), que se ve en su sitio |
| Amplitud | 0,9–1,1 | **0,49–1,62** | Ver abajo |
| Desfase | ± 2 | ± 2 | Sin casos malos en la muestra; lo valida la autoprueba |
| Letras: yemas, mediana y p90 | 0,15 y 0,30 | **0,18 y 0,43** | A y L se leen bien y dan 0,172 y 0,423. En letras decide S1 |
| Letras: dedo cerrado que llega a la palma | 0,10 | **0,17** | El meñique de A, L y T flota hasta 0,161 y no cambia la letra |
| Letras: dedos en curva juntos (C, O) | 0,04 | **0,20** | De frente se ven de lado. En los dedos rectos sigue en 0,04 |
| Letras: pulgar junto al índice en A | 0,05 | **0,13** | §6 pide que esté al costado, no que haga pinza |
| Trazo de J y Z, y los demás rasgos de `U1` | D-I8-11 | sin cambios | La muestra no los contradice |

**Interpretaciones que la regla no preveía**, decididas con los valores ya a la vista:

- Un aspecto tiene varias medidas y falla si falla una. Se calibraron juntas, no una por una.
- **Amplitud.** Entre las dos detecciones del mismo video ya varía de 0,90 a 1,10 (percentiles 5 y 95), así que el margen de §5 no
  distinguía al avatar del ruido. Además, seis fotos no bastan para juzgarla. Se juzgaron aparte los recorridos dibujados de 12 palabras,
  dos por cada sexto de amplitud: ninguno cambia la seña y van de 0,49 a 1,62. No se usó el juicio de DONKEY por fotos, que habría abierto
  el margen hasta 0,37; por eso DONKEY falla. Este umbral solo detecta casos extremos: una amplitud de 0,6 pasa y sigue siendo un recorte.
- **Ruido de la referencia** (percentil 95): yemas 0,127 y 0,274; lugar 0,04. Ningún umbral queda por debajo.

Lo que se abrió no se da por resuelto: `fidelidad_medida.json` conserva todos los valores, y `FIDELIDAD.md` anota en cada letra lo que
pasa el umbral pero incumple el valor de partida.

## D-I8-14 — Validación de los umbrales: sirven en palabras, no en letras (T06, 2026-12-23)

Segunda muestra: 10 palabras nuevas y las 21 letras restantes. Los juicios se guardaron en git (`d036167`) antes de abrir los valores.
Se repite con `node tools/audit/acuerdo.mjs docs/audit/fidelidad_medida.json --ronda 2`.

| Muestra | Mismo estado a ojo y en el banco | Meta de 80 % |
|---|---|---|
| Palabras | 8 de 10 | Se cumple, justo. Con 10 casos, el acuerdo real puede estar entre 49 y 94 % |
| Letras | **8 de 21** | **No se cumple** |
| Las dos juntas | 16 de 31 | No se cumple |

- **Palabras.** El banco vio las 7 formas distintas. No vio dos contactos perdidos: BAND AID queda sin fallas aunque los dedos no tocan
  la otra mano, y PENCIL cae solo por la forma. Marca MICROWAVE, que a ojo es la misma seña.
- **Letras.** Las 13 diferencias van en el mismo sentido: el banco dice ROJA y el ojo la dio por buena (F G H M N O Q R S V X Y Z). La
  ronda 1 dio 5 de 5 porque los umbrales se ajustaron a esas mismas 5 letras.
- **Segunda mirada, ya con los valores,** solo a R, M, H y O. En R me equivoqué yo: índice y medio se juntan en la punta, pero no se cruzan, como ya había
  señalado la persona. En
  O el hueco entre yemas y pulgar se ve de lado. M y H siguen pareciendo legibles. Los juicios guardados no se cambiaron.

**Decisión: los umbrales de letras no se recalibran.** D-I8-12 lo permitía con una tercera muestra nueva, y ya no quedan letras sin mirar.
Abrirlos ahora solo pasaría letras de ROJA a AMARILLA sin poder comprobarlo. Rige el punto 5 de D-I8-12: el ojo baja un estado, no lo sube.

**Cómo leer una letra ROJA:** incumple un rasgo medido, pero puede leerse bien. `FIDELIDAD.md` separa las que además se vieron
distintas a ojo. Se revierte con una persona que domine ASL (P-09).

## D-I8-15 — Cuándo una letra corregida cumple y cuándo se activa (T07, 2026-12-23)

Escrito antes de generar o medir ninguna letra nueva. Los umbrales de D-I8-13 no cambian; aquí se añade lo que faltaba.

1. **De frente:** todos los rasgos S1 de la letra, con los umbrales congelados, en Woman y en Man.
2. **A ± 40°** (cámara girada sobre la vertical, como en las láminas), solo lo que depende de desde dónde se mira:

   | Letra | Desde cada lado |
   |---|---|
   | B, U | La misma ranura máxima que de frente (0,04 palmas) |
   | R | Un dedo sigue pasando por delante del otro (`tapa` ≥ 1, igual que de frente) |
   | I, J al empezar | Pulgar visible ≥ 0,25; S, ≥ 0,35: la mitad de lo que se pide de frente |
   | T | La yema asoma ≥ 0,05: la mitad de lo que se pide de frente |
   | D, F | Nada más: el contacto se mide en 3D y no depende de la vista |

3. **Sin atravesarse:** ningún dedo se mete en otro dedo ni en la palma más de 0,05 palmas (unos 5 mm, lo mismo que cuenta como contacto).
   Sin esto, una letra podría cumplir "se tocan" atravesando la mano. No cuentan los nudillos vecinos, que ya comparten piel.
4. **Imagen:** abro la lámina de cada letra, en los dos avatares, de frente y a ± 40°. Si a la vista falla, no cumple, aunque las medidas pasen.
5. **R:** en el video el índice pasa por delante y el medio por detrás. La versión pública de T02 los cruza al revés. Manda el video (§9 de la
   rutina); la corrección de la persona, "cruzados", vale para las dos.
6. **J:** duración del trazo entre 0,7 y 1,3 veces la del video (0,67 s), el mismo margen que ya tiene el tamaño.
7. **Activar una letra** exige que ningún rasgo de S1 o S2 que hoy pasa deje de pasar, que fallen menos que hoy y que a la vista mejore.
8. **Sin video en git:** los ángulos que se versionan salen de §6 y de la malla. El video solo se usa para comprobar, o para ajustar lo que queda en
   `private/i8/`.

## D-I8-16 — De dónde salen las letras nuevas y cómo se eligen (T07, 2026-12-23)

1. **Formas.** Cada letra parte de una pose escrita a mano y se ajusta sobre la malla de Woman y Man a la vez (`apps/web/audit/ajuste.ts`): rasgos de §6 de
   frente y a ± 40°, sin atravesarse, y cerca de la pose de partida. Ni M1 ni los landmarks del video entran en el ajuste. Con la misma semilla da
   los mismos ángulos. Están en `tools/avatars/letras_i8.json`.
2. **Lo que sí vino de mirar el video:** la palma girada en D (42°) y F (25°), la F algo inclinada, el orden de los dedos en la R, y la pose de partida de R y U, que se
   retocó a mano después de ver el error de yemas. Son decisiones de una persona mirando, escritas como un número redondo; no se copió ningún
   landmark. Se deja escrito porque D-I8-15 pedía que el video solo comprobara.
3. **J.** Usa la forma de I. Su trazo sí se ajustó contra el video, así que vive solo en `private/i8/letras/trazo_J.json` (6 fotogramas clave), con un freno hacia lo
   escrito a mano. Sin el freno la palma del inicio quedaba torcida, aunque el error bajaba más.
4. **R:** el índice pasa por delante del medio. La versión pública de T02 los cruza al revés.
5. **Manifiesto.** `private/i8/activos.json` es `{ "letras": { "T": "letras/clips_i8.json" } }`: letra por letra y con archivo, para que una versión posterior
   conviva con esta. `loadClipLib` lo aplica al final; si falta el manifiesto, el archivo o la letra, queda la de siempre.
6. **Dos estados por letra.** `fidelity.json` guarda `letters` (la de siempre) y `letters_i8` (la nueva). Así, al borrar el manifiesto vuelven también los avisos de
   antes. Una versión nueva sin medir sale como no revisada: no hereda el estado de otra animación.
7. **`atraviesa`** cuenta como falla solo en las nueve letras de T07. En las demás se mide y se informa, hasta T08.

## D-I8-17 — Criterios para el resto del alfabeto (T08, 2026-12-23)

Escrito antes de generar o medir ninguna letra nueva de T08. Los umbrales de D-I8-13 no cambian. D-I8-15 (de frente, sin atravesarse, imagen, regla para activar,
sin video en git) vale igual para estas letras. Se añade:

1. **`atraviesa` cuenta en las 26 letras** (≤ 0,05 palmas), como preveía D-I8-16. Las versiones de antes de E, M, N, O, W y Z lo incumplen.
2. **Rasgos nuevos**, sacados de §6 y de mirar el video. Todos hacen la prueba más estricta; ninguno reemplaza a otro:

   | Letra | Rasgo | Límite |
   |---|---|---|
   | E | El pulgar se ve por debajo de las yemas, de frente | ≥ 0,25 |
   | H | Índice y medio sin ranura, vistos de frente y a ± 40°, midiendo a través de los dedos | ≤ 0,04 |
   | K, P | La yema del pulgar queda entre índice y medio, de lado a lado | como en la T |
   | K | El pulgar se ve de frente | ≥ 0,25 |
   | P | El medio apunta hacia abajo | seno ≤ −0,7 (45°) |

   En las demás letras, lo que pide §6 se mide en 3D y no depende de la vista: a ± 40° se comprueba en imagen.
3. **G y H.** En el video los nudillos se doblan unos 55° y la palma queda casi vertical; el límite del nudillo es 45°. No se abre el límite: se inclina la muñeca
   hasta que los dedos queden horizontales. La mano resulta algo más tumbada que en el video, más cerca de la forma habitual.
4. **P.** En el video el índice sale casi horizontal y lo que apunta hacia abajo es el medio. El límite pide que el índice baje al menos 12°; se cumplen las dos cosas.
5. **Z.** Trazo ≤ 0,15 y tamaño de 0,7 a 1,3, como hasta ahora. Duración entre 0,7 y 1,3 veces la del video (0,77 s), igual que la J. El trazo se ajusta contra el video
   y por eso vive solo en `private/i8/`.
6. **Letras que ya pasan (A, C, L).** Se cambian solo si mejoran a la vista y ningún rasgo empeora hasta incumplirse; si no, quedan como están.

## D-I8-18 — Cómo se hicieron las letras de T08 (2026-12-23)

1. **Mismo método que en T07** (D-I8-16): pose escrita a mano y ajuste sobre la malla de los dos avatares, sin M1 ni landmarks del video. Semilla 1; inicios: E 80; K M O V W
   X Y 50; H N P 40; G Z 30; A Q 25; L 20. Repetido al cerrar la tarea, da los mismos ángulos en 15 de las 16. La excepción es la V: con el plan que quedó en `letras.ts` sale
   hasta 6° distinta. Vale la que está en `letras_i8.json`, que es la medida.
2. **Retoques después de ver el error de yemas contra el video:** en la G, el índice algo hacia la cámara y los otros dedos más cerrados; en P y Q, la muñeca
   y los dedos de partida. Son números redondos puestos a mano. Como en T07, el video influyó en la pose de partida; por eso el error de yemas de esas letras no es una comprobación independiente.
   M1 sí lo es: no entró en el ajuste.
3. **H.** La primera versión pasaba todas las medidas, pero de frente el índice tapaba al medio y parecía una G. Se añadió al ajuste, no al banco, que el medio se vea de frente.
4. **N.** Parte de la M, con el anular más cerrado. Índice y medio quedan fijos: libres, el ajuste abría el índice 22° para bajar el costo.
5. **C no se cambia.** La versión nueva subía el error de yemas de 0,045 a 0,13 palmas y a la vista no mejoraba. **A y L sí:** el error p90 baja de 0,42 a 0,32 y de 0,42 a 0,25,
   y el índice de la L deja de verse arqueado (39,6°). El error mediano de la L sube de 0,15 a 0,17, dentro del límite.
6. **Z.** El trazo se ajusta contra el video en siete instantes y vive en `private/i8/letras/trazo_Z.json`. Se rehace con `generar_i8.ts trazo`. El de la J es el de T07.
7. **Láminas A–Z.** `alfabeto.ts` crea tres: de frente junto al video, a ± 40° y cuerpo entero. La J y la Z salen en tres instantes. Usan lo que la app muestra, según el manifiesto.

## D-I8-19 — Criterios de deletreo y modo zurdo (T09, 2026-12-23)

Escrito después de leer el código y antes de medir ninguna palabra. Los umbrales de D-I8-13, D-I8-15 y D-I8-17 no cambian. Se mide en Woman y en Man, cuadro a cuadro a
30 por segundo, con las mismas poses y el mismo controlador que la app.

1. **Alcanza su forma.** Un cuadro es bueno si cumple todos los rasgos S1 de la letra, de frente, y ningún dedo atraviesa a otro. Cada letra de las 20 palabras debe tener al menos
   **3 cuadros buenos seguidos (0,1 s)** a 1, 2, 3 y 4 letras por segundo. Vale también para la primera y la última.
2. **En su sitio.** En esos cuadros la muñeca está a 0,25 palmas o menos de donde queda la letra sostenida. Sin esto, una letra podría "cumplir" con el brazo todavía subiendo. En la segunda de una
   doble cuenta su sitio desplazado.
3. **Ritmo.** Entre los comienzos de la primera y la última letra, la velocidad real difiere de la elegida en 5 % o menos. J y Z quedan fuera: su trazo tarda más.
4. **Entrada y salida.** El brazo sube y baja sin saltos: la muñeca no pasa de 0,5 palmas por cuadro (unos 1,5 m/s) al entrar o salir del reposo.
5. **Letras dobles.** Entre las dos, la mano se desplaza hacia afuera **0,25 palmas o más** (unos 2,5 cm) en la imagen de frente, en 1 cuadro o más de transición, y las dos cumplen los puntos 1 y 2. En el
   recuadro de la mano, cuya cámara la sigue, el desplazamiento también se tiene que ver: se comprueba en imagen y midiendo dónde queda la mano en el cuadro.
6. **Zurdo.** Las 26 letras con el espejo puesto cumplen los mismos rasgos S1 (de frente y a ± 40°) y S2 (contra el video reflejado) en la mano izquierda, y el trazo de J y Z sale reflejado. Cada punto de la
   mano y del brazo queda a 5 mm o menos del reflejo exacto de la versión diestra; la mano derecha queda en reposo. Las 20 palabras cumplen los puntos 1 a 5 también en zurdo.
7. **Se informa, no decide:** cuánto se atraviesan los dedos durante las transiciones, y las palabras fuera de la lista (el alfabeto seguido, con J y Z).

## D-I8-20 — Cómo se cumplió el deletreo y qué se corrigió en el banco (T09, 2026-12-23)

Los límites de D-I8-19 no se tocaron. Estas decisiones son posteriores a medir.

1. **Corrección de `ranura` (`apps/web/audit/rasgos.ts`).** En la mano izquierda, B, C, H y U fallaban `juntos_23` (0,18 a 0,28) con los dedos juntos a la vista. Cada triángulo se asigna a la falange de su
   primer vértice, y en la malla izquierda ese orden está al revés: una astilla del otro lado del dedo se leía como hueco. Ahora el borde es el del dedo entero, en las filas donde se ven las
   falanges pedidas. Comprobado en 2 656 medidas: en la mano derecha no cambia ningún veredicto y las letras de antes de I8 siguen fallando igual. En `--todo` solo cambian los
   `juntos_*` de las letras; los 77 716 valores de las palabras son idénticos. Consecuencia: la O deja de figurar con una medida justa.
2. **El brazo sube y baja en 20 cuadros propios** (`REST`), solo si el primer o el último clip es una letra. Con 18, Woman zurda daba 0,513 palmas por cuadro. Las señas siguen usando sus propios cuadros.
3. **Ritmo.** Cada letra empieza en el cuadro más cercano a su hora, así que a 4 por segundo el sostén alterna 5 y 4 cuadros. Bajar a 3 cuadros de sostén habría dejado letras sin sus 3 cuadros buenos.
4. **Letras dobles en el recuadro.** La cámara apunta a donde estaría la mano sin correrse. En las letras quietas alcanza a la mano más rápido (0,4 de la distancia por cuadro; con 0,25, SCHOOL a 4 por
   segundo quedaba en 0,23 palmas). En J y Z sigue lenta, para no anular el trazo. Tres letras iguales seguidas se corren cada vez un poco más, hasta tres veces.
5. **Una letra quieta sola no sube ni baja.** En la ayuda de la práctica se repite en bucle y casi no se vería la letra.
6. **Qué mano enseña el recuadro.** En un deletreo la decide el espejo. Antes se elegía la más alta y, con los brazos abajo, en zurdo aparecía la derecha.
7. **No se cumple una parte del punto 6 de D-I8-19:** el reflejo exacto a 5 mm. Llega a 5,8 mm en Woman (26 letras) y a 7,3 mm en Man (15). La forma de la mano sí es el reflejo (0,2 mm): lo que difiere es
   el largo de los brazos y de la palma en los GLB. El límite se queda como está y el caso pasa a T15/T16 (P-18).

## D-I8-21 — Criterios de T10 (2026-12-23)

Escrito antes de medir el camino nuevo y antes de correr el detector de clips cortados. Los umbrales de D-I8-13 no cambian. Para escribirlo se miraron 24 capítulos de Learn How to Sign en
tiras de fotogramas, sin ninguna medida: cada uno suele tener una toma de frente, con la seña dos veces, y después la repite desde otro ángulo.

1. **Conjunto de control.** Veinte palabras elegidas por hash dentro de seis grupos (`tools/audit/control.mjs`, `docs/audit/control_palabras.json`): con forma de mano asignada (no, yes, drink, eat),
   contacto con la cara (both, adult, steak, family), contacto entre manos (reverse, when, journalism, busy), solo recorrido (yellow, check off, vaccine, washington dc), mano casi quieta (address
   common mistakes, birthday) y clip de 3 s (deposit, wrinkles). No se cambia en T11–T14.

2. **Clip de 3 segundos cortado.** Se decide con los landmarks del capítulo completo. *Toma*: desde que empieza el clip hasta que baja la mano, cambia la toma o se acaba el capítulo. *Rapidez*: la mayor
   entre muñecas y yemas, en palmas por segundo y en 2D. *Pausa*: rapidez menor que 1,5 durante 0,2 s o más.
   - **Cortado en movimiento:** no hay pausa en los 0,2 s que terminan en el corte (el corte es el final del tramo útil, sin los 4 cuadros de margen).
   - **Cortado antes de completar:** hay pausa en el corte, pero lo que queda de la toma tiene movimiento nuevo: ningún trozo del clip se le parece (error medio de las yemas y la muñeca, alineando el tiempo, mayor que
     0,5 palmas).
   - **Completo:** lo demás. Lo que quedó fuera es la mano en espera o una repetición.
   - **Validación:** 30 clips por hash, juzgados mirando la tira **antes** de ver qué dice el detector. Meta: 80 % de acuerdo en cortado o no. Si no llega, se permite una sola corrección y otra muestra nueva.

3. **Volver a extraer.** Solo los cortados, con el mismo inicio. El final es el de la toma si dura 6 s o menos; si dura más, la primera pausa después del corte. Si no hay pausa antes de 8 s, el video no aísla la seña: no se
   rehace y queda ROJA. Las manos pasan por el mismo refinado que los demás clips. Van a `private/i8/palabras/`, y se activan una por una en `activos.json` solo si el clip nuevo termina en pausa, con la mano abajo o en el
   cambio de toma, y ninguna medida que hoy pasa deja de pasar. Los cortados que no se puedan activar quedan ROJA con su causa.

4. **Camino único.** Se prueban por separado, sobre las 20 palabras y los dos avatares, los tres pasos de `wordClip`: filtro sin desfase, contactos y formas de la biblioteca (solo en las cuatro que tienen forma asignada).
   Un paso se adopta si, comparado con lo de hoy:
   - baja la mediana del error de las yemas **y** la de su p90, o, en el paso de contactos, baja la distancia mediana de los contactos y no sube ninguna de esas dos más de 0,005;
   - la razón de amplitud, nueva entre vieja, tiene mediana ≥ 0,98 y ninguna palabra baja de 0,95;
   - ninguna medida que pasaba deja de pasar en más de una de las 40 combinaciones, y son más las que empiezan a pasar;
   - el desfase mediano no crece y el temblor en pausa tampoco.

   Después se comprueba en las 1 950: si deja más palabras ROJA que hoy, no se adopta.

5. **Causa de cada palabra ROJA.** Se busca la primera etapa donde aparece la falla, midiendo lo mismo en cada una contra la misma referencia:

   | Causa | Regla |
   |---|---|
   | Referencia | Dos personas en cuadro, persona girada, seña que no se aísla, clip cortado sin rehacer o, al mirarlo, un video que no es la seña |
   | Extracción | Los landmarks que entran al solver ya fallan, o el video deja ver menos de la mitad de las yemas |
   | Solver | Los landmarks cumplen y la pose del contrato, ya calculada, falla |
   | Malla o retarget | La pose del contrato cumple y el avatar falla |
   | Contacto | Lo único que falla es un contacto o la mano metida en el cuerpo |

   Una palabra puede tener varias; se nombra primero la que aparece antes. *Mano base* y *cara* se anotan aparte cuando se pueda comprobar; el banco no mide la cara.

6. **THANK YOU.** Candidatos: el clip limpio de I4 y los videos de la máquina que la muestran sola. Gana el que no tenga ninguna falla en los dos avatares; si hay varios, el de menor error p90. Se mira en imagen antes de
   activarlo. Si todos fallan pero alguno se lee bien, se muestra con su aviso de "Low accuracy"; si ninguno se lee, se sigue deletreando.

## D-I8-22 — Única corrección del detector de clips cortados (T10, 2026-12-23)

En la primera muestra el detector y el ojo coincidieron en 20 de 30 (67 %; meta, 80 %). Se usa la corrección que permitía D-I8-21, escrita antes de mirar la segunda muestra:

1. **Se mira el final real del clip**, con sus 4 cuadros de margen, y no el del tramo útil: mediana de la rapidez en los 6 cuadros que rodean el final. Antes, una mano que acababa de detenerse contaba como movimiento.
2. **Si la toma termina 0,3 s o menos después del clip, está completo:** la mano ya baja o cambia la cámara.
3. **Pausa: menos de 2,5 palmas por segundo**, y no 1,5. Con 1,5, el ruido de los landmarks contaba como movimiento.
4. **El ojo también se equivocó.** DESSERT golpea las manos cada 0,2 s, justo el paso de las fotos, y parecía quieta. La segunda muestra usa pasos de 0,1 s cerca del corte.

Con esto, la primera muestra daría 26 de 30, pero ya no cuenta como validación: la corrección salió de ella.

## D-I8-23 — El detector de clips cortados queda validado (T10, 2026-12-23)

1. **Segunda muestra: 23 de 28 (82 %; meta, 80 %).** Dos de las 30 ya habían salido en la primera y no se cuentan. Los cinco desacuerdos son del mismo lado: BRUSH TEETH, DENTAL ASSISTANT, WREATH, R y RECENT se ven
   completas y el detector las da por cortadas. En esta muestra no dejó pasar ninguna cortada; alargar un clip completo solo añade una repetición o la bajada de la mano.
2. **De los 898 clips recortados a 3 s, 419 están cortados** (386 en movimiento, 33 antes de completar) y 479 están completos. Los otros 2 clips de 96 cuadros o más terminan solos.
3. **Se pueden rehacer 408.** Terminan en el cambio de toma (213), en una pausa (163), con la mano abajo (30) o en el fin del capítulo (2). En los otros 11 no hay pausa antes de 8 s: ALLIGATOR, CALM DOWN, JUNGLE, LAUGH, OLYMPICS,
   PERSONAL PRONOUNS, PURSE, SEA TURTLE, SHOULDER SHIFTING TECHNIQUE, SOCIAL WORKER y UNIFORM. Quedan ROJA.

## D-I8-24 — Los pasos de `wordClip` no sirven tal cual; una sola variante (T10, 2026-12-23)

Los números de esta primera medición están en `docs/audit/camino_unico.json`. Con los criterios de D-I8-21, sobre las 20 palabras y los dos avatares:

1. **Filtro (0,6 en el cuerpo y 0,5 en los dedos): no.** Quita desfase (0,28 → 0,11 cuadros) y temblor (0,063 → 0,034), pero el error de las yemas no baja y recorta el recorrido (mediana 0,978; mínimo 0,882).
2. **Contactos: no.** La distancia mediana baja de 3,2 a 1,9 cm y se recuperan nueve medidas, pero se pierden tres y FAMILY queda con el 44 % de su recorrido. Causa: ese paso coloca la mano otra vez en el plano, con la escala de los
   hombros, cuando el solver ya la coloca con la de la cara desde I3.1. Lo único que le falta al solver es la profundidad.
3. **Formas de la biblioteca: descartadas.** En las cuatro palabras con forma asignada se pierden diez medidas y no se gana ninguna. Los dedos medidos se parecen más al video.

**Variante, escrita antes de medirla. Es la única:** si no cumple los mismos criterios, el camino queda como hoy.

- **Contacto solo en profundidad.** Hay contacto posible donde una yema del video está dentro del óvalo de la cara y se mueve menos de 0,04 anchos de hombro por cuadro. Ahí la mano se acerca o se aleja en línea recta hasta que
  el primero de sus 21 puntos queda a 1 cm de la cara, sin cambiar su lugar en el plano, su orientación ni sus dedos. Entra y sale en 5 cuadros y no puede atravesar la cara. La superficie de la cara es una fórmula
  ajustada al relieve de los dos GLB, relativa a la nariz.
- **Filtro más suave.** 0,8 en vez de 0,6 y 0,5: en teoría conserva la misma amplitud que el suavizado de hoy, pero sin desfase.

Riesgo: una imagen plana no distingue una mano que toca la cara de otra quieta delante de ella. El banco supone lo mismo, así que esto se revisa en imagen.

## D-I8-25 — El camino único no se adopta (T10, 2026-12-23)

1. **La variante (`suave,profundidad`) cumple todo menos el recorrido.** Error de las yemas 0,205 → 0,202 y p90 0,357 → 0,349; contactos 3,2 → 1,6 cm; desfase 0,28 → 0,09 cuadros; temblor 0,063 → 0,054. Gana siete medidas y no
   pierde ninguna. Pero JOURNALISM baja a 0,924 de su recorrido en Woman y el mínimo fijado era 0,95. Por separado tampoco cumplen: el filtro suave deja ADULT en 0,944 y el contacto en profundidad, en 0,902.
2. **El límite no se mueve.** Medir las 1 950 palabras lo respalda: en 370 de 3 660 combinaciones el recorrido baja de 0,95, y en 38, de 0,8. Aparecen 47 fallas de tamaño y se corrigen 13.
3. **También hay una mejora real, y se deja a la vista:** 68 palabras dejan de fallar y 7 empiezan a fallar (CINDERELLA, DECIMALS, FOCUS, HOW, ORTHODOX, PLASTIC, WHICH). Los contactos con la cara perdidos bajan de 606 a 341
   entre los dos avatares. Lo decide la persona (P-20).
4. **Dónde se pierde el recorrido.** El contacto en profundidad no mueve la mano en el plano dentro de la pose del solver (lo comprueba `video.test.ts`), así que la pérdida aparece después, al llevarla al GLB. T11 y T12 deberían
   empezar por ahí.
5. **Qué queda en el código:** los pasos están en `videoPoses` (`packages/asl-core/src/rig/clips.ts`), todos apagados en `VIDEO_STEPS`. `wordClip` se partió en funciones y los clips limpios salen idénticos byte a byte. El banco los
   enciende con `SIGNSEAL_CAMINO`, y `tools/audit/camino.mjs` repite la comparación.

## D-I8-26 — Qué cuenta como mala referencia (T10, 2026-12-24)

El criterio de "Referencia" de D-I8-21 no decía cómo se reconoce un video que no es la seña. Al mirar dos fotogramas de cada una de las 1 949 palabras con video aparecieron seis casos, y con ellos se escribió esta regla. Es posterior a mirar,
así que no se usa para afirmar que algo mejoró: solo puede pasar palabras a ROJA.

1. **Es mala referencia** si el clip muestra la seña anterior u otra del mismo video, si empieza con la anterior, si la persona habla o conversa en vez de hacer la seña, si habla antes de hacerla, o si el detector siguió a otra persona. Cada caso
   se comprobó con ocho fotogramas del clip activo. La lista está en `docs/audit/referencias.json`.
2. **No lo es** que haya más gente en cuadro si el detector siguió a quien hace la seña (SNEAKERS, FAIR, ORANGE), ni un acercamiento de cámara a mitad del clip.
3. **Origen.** Los capítulos de Learn How to Sign empiezan en segundos enteros, a veces con la seña anterior sin terminar, y el extractor cortó en la primera pausa. En el video de señas de verano los capítulos van una seña adelantados.
   En cinco palabras de la comparación entre ASL y BSL, el detector siguió a la persona que hace la seña británica.
4. **Lifeprint no tiene ninguna:** siempre hay una sola persona haciendo la seña.
5. **No se corrige en T10.** En muchas, la seña correcta está unos segundos después en el mismo capítulo, así que se pueden volver a extraer sin descargar nada. Es el primer lote propuesto para T11.

## D-I8-27 — Clips rehechos, THANK YOU y letras sueltas (T10, 2026-12-24)

1. **Clips rehechos.** De los 419 cortados se rehicieron 408 y se activaron 330. Los otros 78 no cumplen D-I8-21: casi todos pierden una medida que hoy pasa y dos terminan con el capítulo. Siguen con el clip de siempre, ROJA con su causa,
   igual que los 11 sin pausa. **Activarlos completa la seña, no mejora su forma:** en las 330 el error de las yemas pasa de 0,207 a 0,209 y las que fallan alguna medida, de 282 a 271.
2. **THANK YOU sale del video de Lifeprint "THANK-YOU!".** Entre siete videos y el clip limpio de I4, es el que menos falla: solo el contacto con la cara, a 4,0 cm en Woman y 3,2 en Man (límite, 2,5): las yemas llegan al borde de la barbilla y no a los labios. El resto se lee como la seña y M2 la
   reconoce, así que se muestra con "Low accuracy", como preveía D-I8-21. El clip de I4 falla mucho más (yemas 0,73).
3. **Una sola letra en Look up muestra la letra de Spelling.** Dentro de una frase, "I" es la seña ME: ahí es un pronombre, no una letra. Las 24 entradas de una letra siguen en Words, con su video.
4. **BEFORE se queda con el video de PAST:** el título original de Lifeprint es "PAST, was, were, ago, before" (P-07).

## D-I8-28 — Criterios de los lotes de palabras (T11, 2026-12-24)

Escrito antes de ajustar o medir ninguna palabra. Solo se había medido de dónde sale el error de las yemas, en 80 palabras al azar: el suavizado y los límites del solver casi no influyen (mediana 0,159 → 0,156 palmas). Pesan la profundidad
de los landmarks, que no es fiable, y que la mano de los dos avatares tiene otras proporciones que la del contrato (la base del meñique está a 0,97 palmas de la muñeca y no a 0,81). Los umbrales de D-I8-13 no cambian.

1. **Lote:** de 15 a 20 palabras con la misma causa, en orden de hash (`T11-lote:<palabra>`) para no elegir las fáciles. Primero la causa con más palabras. Las 20 de control no entran en ningún lote.
2. **Corrección del solver y de la malla: la mano se ajusta a la imagen.** Con los mismos landmarks, se buscan los ángulos de la muñeca y de los dedos que, con las proporciones de la mano de los avatares, caen sobre los puntos del
   video, dentro de los límites anatómicos y cerca de la pose de hoy cuando la imagen no decide. No cambian el tiempo, el lugar de la muñeca ni la referencia con que se mide. El resultado es un clip nuevo en `private/i8/palabras/`: ni el
   solver ni los clips actuales se tocan, y cada palabra se activa por separado.
3. **Los parámetros del ajuste se eligen con 60 palabras de desarrollo** (hash `T11-dev:<palabra>`, sin las de control) y quedan fijos antes del primer lote.
4. **Una palabra se activa** si, comparada con lo que se ve hoy, en los dos avatares:
   - ninguna medida que pasa deja de pasar, y fallan menos; o fallan las mismas, pero el error de las yemas y su p90 bajan un 20 % o más;
   - el recorrido queda entre 0,95 y 1,05 del de hoy, o más cerca de 1 respecto al video; el temblor en pausa no sube más de 0,02;
   - los dedos no se atraviesan más que hoy (más de 0,05 palmas de aumento no se acepta), y si M2 la reconocía, la sigue reconociendo;
   - **a la vista** no empeora. Se abre la lámina de cada palabra del lote: video, hoy y nuevo en tres instantes, y el nuevo a 40° de lado, porque el ajuste mira solo la imagen de frente y un error de profundidad no se ve en las medidas.
5. **Referencias malas** (`referencias.json`): solo se usa un tramo donde el video muestra esa seña, comprobado por el rótulo en pantalla o por dos capítulos distintos con el mismo título y el mismo movimiento. Entre varios, el que
   falla menos medidas y, a igualdad, el de menor p90. Aquí no vale "no empeora en ninguna medida", porque lo de hoy es otra seña: se activa si la seña se reconoce a la vista, y si falla alguna medida conserva el aviso. Si no hay un tramo
   seguro, la palabra sigue ROJA.
6. **Después de cada lote:** las 20 de control deben dar los mismos valores, láminas, `FIDELIDAD.md` y commit. Un lote está cerrado cuando cada una de sus palabras quedó activada o tiene escrito por qué no.
7. **Si las primeras dos tandas de un método no muestran ningún rechazo a la vista,** los lotes siguientes siguen abriendo todas las láminas. No se activa ninguna palabra sin mirarla.

## D-I8-29 — Método de los lotes, congelado (T11, 2026-12-24)

Elegido con las 60 palabras de desarrollo (59 medibles; ninguna es de control) y fijo desde antes del primer lote. Los umbrales de D-I8-13 no cambian.

1. **Ajuste de la mano** (`apps/web/audit/ajuste_mano.ts`, `PESOS` y `TOCA`): en cada cuadro, los ángulos de la muñeca y de los dedos con que la mano del avatar cae sobre los puntos del video. El contacto pulgar–yema se decide con la imagen
   (yemas a menos de 0,22 palmas, 3 cuadros o más) y viaja con el clip (`touch`). La regla de hoy lo supone por profundidad y cierra la mano entera sin que el video lo muestre: explicaba la mayor parte del p90.
2. **Pasos por palabra** (`steps` en el índice del clip; apagados en todo lo demás): `soft`, sin retraso; `depth`, la mano llega a la cara (los dos son de T10); y `face`, nuevo. Se prueban `soft+depth+face`, `soft+depth`, `soft` y ninguno, y queda el
   primero con menos fallas entre los que cumplen D-I8-28.
3. **`face`, la causa de los contactos perdidos con la cara.** El controlador bajaba la mano según la distancia de la nariz al cuello (× 1,21 y × 1,43). Medido con rayos sobre la piel, el mentón está a 13 cm en el contrato y a 9,5 (Woman) y 14,5 cm
   (Man) en los avatares: la escala correcta es 0,73 y 1,15. Una mano que en el video toca el mentón quedaba en el cuello. Con `face` va a la cara del avatar, y una mano sobre el pecho queda delante de la ropa (`trunk.ts`) y no dentro.
4. **Resultado en desarrollo:** palabras sin ninguna falla, de 10 a 43 (Woman) y de 9 a 46 (Man); yemas 0,204 → 0,067 y 0,200 → 0,073; p90 0,416 → 0,177 y 0,414 → 0,174; desfase 0,3 → 0 cuadros. Se eligió con ellas, así que es optimista:
   la prueba son los lotes.
5. **Lectura de D-I8-28, punto 4:** "fallan menos" cuenta las fallas de los dos avatares juntos, y ninguna medida puede dejar de pasar en ninguno. El aumento de 0,05 palmas en dedos que se atraviesan se mide en cinco instantes del tramo.
6. **Clip cortado:** una palabra ajustada desde un clip que sigue cortado conserva ese defecto y sigue ROJA (`estados.mjs`). La referencia de un clip ajustado es siempre la del original, nunca sus landmarks ajustados.

## D-I8-30 — El método se corrige tras mirar el primer lote, antes de cerrarlo (T11, 2026-12-24)

D-I8-28 pedía fijar los parámetros antes del primer lote. Se cambiaron una vez, y queda dicho por qué: el lote 1 estaba preparado, sin activar ni anotar nada, y su lámina mostró un defecto que ninguna medida ve. El cambio se eligió otra
vez solo con las 60 palabras de desarrollo, ahora con la regla completa de D-I8-28 y no solo con las fallas del banco. La regla y los umbrales no cambian. Desde aquí el método queda fijo para todos los lotes.

| Qué se vio | Causa | Cambio | En desarrollo |
|---|---|---|---|
| Puños que se abren (SAFE, HOODIE) | De frente, un puño y una mano abierta que apunta a la cámara se parecen, y la profundidad casi no pesaba | `doblez`: cada dedo queda, en total, tan cerrado como hoy | Dedos abiertos 60° o más que hoy: 15 % → 0,3 % |
| Dedos que se atraviesan | El ajuste no lo impedía, y el cierre pulgar–yema del controlador mete una piel en la otra | `choca`: las falanges, con el grosor de la malla, no se meten en otra ni en la palma. `toca`: el contacto se cierra en el ajuste, a la distancia en que las pieles se tocan | Rechazos: 22 → 5 |
| Tiemblan en las pausas | Con el nudillo a 90° el solver no puede leer la apertura del dedo, y el redondeo del archivo lo hacía saltar 30° | El nudillo llega a 78°. `quieto`: si la imagen no cambia, la mano tampoco | Rechazos: 8 → 0; temblor 0,066 → 0,034 (hoy, 0,074) |

Cumplen la regla 49 de las 59 palabras de desarrollo (antes 30). Yemas 0,068 y p90 0,169.

## D-I8-31 — El codo no salta de lado, y la regla lo mide (T11, 2026-12-24)

**Qué se vio.** La lámina del lote 6 mostró en GOATEE un antebrazo cruzado delante de la cara, y la palabra cumplía la regla. Medido cuadro a cuadro en las 101 palabras de los lotes 1 a 6 que la cumplían, también pasa
en OCEAN y TEENAGER, activadas en el lote 1: el codo se mueve hasta 0,52 m en un cuadro. Son de uno a tres cuadros; los tres instantes de la lámina no los mostraban y las medidas solo miran la mano.

**Causa.** `depth` y el alcance con `anchor` mueven la muñeca y dejaban el codo "donde estaba". Con la mano cerca del hombro, ese punto queda casi en línea con ella y el lado del codo lo decide el ruido.
**Cambio.** El codo gira con la dirección hombro–mano, en `faceDepth` y en el controlador. Solo cambia lo que usa `depth` o `anchor`, es decir, palabras ajustadas. Se compararon seis combinaciones; esta deja el menor exceso de salto (1,59 → 0,76 m en total).

**Regla.** Se añade a D-I8-28, punto 4: una palabra no se activa si en algún cuadro del tramo la muñeca se mueve más de 0,08 m o el codo más de 0,10 m **y** eso supera en más de un 50 % lo de hoy, en cualquiera de los dos avatares.
Se prueban las mismas cuatro variantes de pasos, así que muchas pasan sin `depth` o sin `face`. Es una condición más: ningún umbral baja. Los valores se eligieron viendo la distribución de los lotes 1 a 6, no a ciegas.
Las palabras ya activadas se vuelven a medir con la regla nueva; la que no cumpla deja de estar activa.

## D-I8-32 — Una mano que se hunde en el cuerpo no se activa (T11, 2026-12-24)

**Qué se vio.** En INTERNET (lote 12, sin cerrar) la mano derecha desaparecía dentro del pecho de Woman, y cumplía la regla. `depth` acerca la mano a la cara de la persona; sin `face`, nada la deja delante de la ropa del avatar.
`en_tronco` (U2) no lo ve por dos razones: tolera hasta un 25 % de los cuadros, y su mapa tiene huecos donde la chaqueta pesa hacia los hombros. U2 está congelado (D-I8-13) y no se toca.
**Regla.** Se añade a D-I8-28, punto 4: con un mapa del tronco que incluye los hombros (`hundida`, en `apps/web/audit/avatar.ts`), la fracción de cuadros con media mano o más hundida no puede pasar la de hoy en más de 0,05, en ningún avatar.
El margen se eligió con las 162 palabras activadas a la vista: empeoran más que eso 3 (EVERY MONTH, FEE y ZOO KEEPER) y mejoran 8. Se vuelven a medir todas con `lotes.mjs repasar`.

## D-I8-33 — Clips cortados: con qué se compara un clip completo (T11, 2026-12-24)

Escrito antes de medir ninguna palabra con esta lectura. Hay 78 palabras que muestran un clip cortado y tienen uno completo, vuelto a extraer en T10 y sin activar porque perdía alguna medida. El lote 14 probó 20 de ellas ajustadas y activó una.
**El problema.** Cinco condiciones de D-I8-28 (punto 4), D-I8-31 y D-I8-32 comparan con "lo de hoy", y aquí lo de hoy es la seña sin su final. Un movimiento que el clip cortado no tiene cuenta como un salto o un recorrido nuevos, aunque esté en el video.
**Regla, solo para estas palabras** (`"base": "rehecho"` en el pedido):

1. **No cambia:** ninguna medida U2 que hoy pasa puede dejar de pasar, en ninguno de los dos avatares; si M2 reconocía el clip de hoy, reconoce el nuevo; y se mira la lámina contra lo de hoy. Los umbrales de U2 son los mismos.
2. **Se compara con el mismo clip completo sin ajustar,** que dura lo mismo: recorrido, temblor en pausa, dedos que se atraviesan, saltos de la muñeca y del codo, y manos hundidas en el cuerpo. Los márgenes son los mismos.
3. **Condición nueva, para que la 2 no deje pasar un fallo del detector:** si la muñeca o el codo se mueven más de 0,15 m en un cuadro (4,5 m/s a 30 cuadros), la palabra no se activa, salvo que lo de hoy ya lo haga en igual medida.
4. "Fallan menos" se cumple por sí solo si no se pierde ninguna medida, porque el clip deja de estar cortado, y eso solo ya la hacía ROJA.
5. Las 16 que el lote 14 dejó sin activar por medidas (sin FLOWER ARRANGEMENT, que se probó después con otro tramo) se vuelven a medir una vez, en lotes propios y con su causa. Las dos que se rechazaron a la vista no.

**Qué no es:** no baja ningún umbral ni marca nada AMARILLA por decreto. El estado lo sigue poniendo `audit:states` con U2. Si una persona no la acepta, `lotes.json` dice qué lotes la usaron (`regla: "D-I8-33"`) y se quitan de `activos.json`.

## D-I8-34 — Segunda vuelta: dedos que se atraviesan (T11, 2026-12-24)

Escrito tras elegir los pesos con palabras de desarrollo y antes de medir las demás. Con todos los lotes de primera vuelta cerrados, la causa medida que más palabras deja fuera es "los dedos se atraviesan": 154 que parten del clip de hoy, y en
104 de todas es la única. El ajuste dejaba que dos pieles se metieran 0,02 palmas, y el banco, que mide con la malla real, encuentra algo más.

1. **Cambio:** dos pesos del ajuste (`AJUSTE_2`, en `ajuste_mano.ts`): `choca` pasa de 3 a 8 y las pieles quedan a 0,02 palmas una de otra en vez de meterse 0,02. Nada más cambia: ni la regla de activación, ni un umbral, ni la primera vuelta.
2. **Cómo se eligió:** con 30 de esas palabras (hash `T11-dev3:<palabra>`), entre seis combinaciones. Cumplen la regla 21 de 30 (antes, ninguna) con las mismas yemas (0,066) y el mismo p90 (0,17). Esas 30 entran luego en los lotes: su resultado es optimista.
3. **Solo se vuelve a ajustar una palabra rechazada por esa causa, y una sola vez.** Las 1 000 ya activadas no se tocan. El clip nuevo termina en `_aj2.f16` y el lote lleva `"ajuste": 2`. La regla y la mirada son las mismas de los demás lotes.
4. **Se probó y no se adopta:** un término que mantiene la yema de un dedo cerrado a la distancia de la palma que tiene hoy, y un `doblez` de 0,5 o 1, para los puños que se abren. En las láminas de BREAK, JUICE, MILK, PUZZLES y TRACK el puño sigue
   abierto, y con más `doblez` 25 de las 90 palabras rechazadas a la vista dejan de cumplir la regla. Siguen fuera; haría falta una señal de puño que no salga de esos landmarks.

## D-I8-35 — Tercera vuelta: puños que se abren (T11, 2026-12-24)

Escrito tras elegir el peso y antes de preparar el lote 89. De las palabras sin activar, la causa más frecuente entre las rechazadas al mirarlas es que un puño, o un dedo cerrado, queda abierto. Pasa porque de frente un puño y una mano
abierta que apunta a la cámara tienen los mismos puntos en la imagen. El punto 4 de D-I8-34 dejaba estas palabras fuera; esta decisión lo reemplaza.

1. **Cambio:** un peso del ajuste (`AJUSTE_3 = { firme: 1 }`, en `ajuste_mano.ts`). Un dedo que hoy está cerrado conserva sus ángulos de hoy, y el pulgar también si lo están los otros cuatro. La muñeca y los dedos abiertos se siguen ajustando
   a la imagen. "Cerrado" va de 0, con 130° de doblez total, a 1, con 180°. Con `firme: 0`, que es lo normal, el resultado es idéntico al anterior. Ni la regla ni un umbral cambian.
2. **Cómo se eligió:** con 90 palabras rechazadas a la vista. Cumplen la regla medida 85 de 90, con las yemas en 0,083 palmas (0,3 da 84 y 0,071; empezar en 90° o en 60° da 85 y 84, y no cierra las yemas juntas de MONEY, SHOP o SOFT).
   Se miraron 40: el puño queda cerrado en COFFEE SHOP, LACROSSE, DEBIT CARD, TRACK, BREAK, PUZZLES y EARN. **Son las mismas palabras que entran en los lotes**, así que no hay una medida independiente: decide la mirada, lámina por lámina.
3. **Quiénes entran:** las rechazadas a la vista cuyo motivo es un puño o un dedo cerrado que se abre, una sola vez. No entran las de yemas juntas, mano en el pelo o en el pecho, malla rota, manos que se atraviesan ni títulos de capítulo.
   Tampoco las rechazadas por la medida: en 30 cuyos dedos se atraviesan, cumplirían 0 (2 si se suma `AJUSTE_2`).
4. El clip nuevo termina en `_aj3.f16` y el lote lleva `"ajuste": 3`. Se vuelve atrás igual que las demás: quitando la palabra de `private/i8/activos.json`.

## D-I8-36 — Cuarta vuelta: la muñeca se queda en su lugar (T11, 2026-12-24)

Escrito tras probar con palabras de desarrollo y antes de preparar el lote 93. Entre las palabras rechazadas por la medida, la causa más frecuente es el recorrido de la muñeca: 123. Un mismo clip pasa por el controlador del avatar, que
coloca la mano promediando la muñeca y tres yemas. Si el ajuste estira o gira los dedos, la muñeca se corre aunque en el clip no se haya movido.

1. **Cambio:** después del ajuste, los landmarks de la mano se corren en el plano de la imagen, cuadro por cuadro, hasta que la muñeca del avatar pasa por donde pasaba con el clip de partida y los mismos pasos (`quieta`, en `lotes.ts`; `correrManos`,
   en `ajuste_mano.ts`). Se promedian los dos avatares, son cuatro correcciones del 80 % de lo que falta, y nunca más de 0,35 anchos de hombro. Se suman `AJUSTE_2` y `AJUSTE_3`. La app no cambia: la corrección queda en el clip.
2. **Cómo se eligió:** con 60 palabras de desarrollo (hash `T11-dev5:<palabra>`): 30 de las 123 y 30 de las 106 rechazadas por otras medidas. De las primeras cumplen la regla 0 con la primera vuelta, 5 con `AJUSTE_3`, 17 si se suma la corrección y 19
   si se suma `AJUSTE_2`. De las segundas, 9 con la corrección y 12 con todo. Las 60 entran luego en los lotes, así que su resultado es optimista. El lote 93 se preparó primero sin `AJUSTE_2` y cumplían 7 de 20; se preparó de nuevo, sin haberlo mirado.
3. **Quiénes entran:** las rechazadas por la medida que parten del clip de hoy o del rehecho, una sola vez; primero las del recorrido. No entran las rechazadas a la vista. La regla, los umbrales y la mirada son los mismos. Cuando ninguna combinación de pasos cumple, `lotes.json` anota ahora la que tiene menos motivos en contra; no cambia quién se activa.
4. El clip nuevo termina en `_aj4.f16` y el lote lleva `"ajuste": 4`. Se vuelve atrás igual que las demás.

## D-I8-37 — Quinta vuelta: la yema toca la piel de cada avatar (T12, 2026-12-24)

Escrito tras probar con palabras de desarrollo y antes de preparar el lote 107. De las 383 palabras que T11 activó y siguen en ROJA, la causa más frecuente es el contacto con la cara: 183 lo incumplen, 158 solo por eso. La yema que en el video toca
queda a 4–8 cm de la piel, casi siempre en Woman. Hay dos motivos. `faceDepth` cierra la profundidad contra una cara media, y el controlador reparte el alcance entre la muñeca y tres yemas, sin saber cuál toca. Además, los landmarks casi no traen
profundidad y dejan la mano plana junto a la cara: la muñeca tendría que estar a menos de 14 cm del hombro de Woman, y su codo no se dobla tanto.

1. **Cambio en la app:** un paso nuevo de `videoPoses`, `skin`, apagado como los demás y encendido palabra por palabra. De los landmarks del clip **sin ajustar** se lee qué yemas tocan, en qué punto de la cara de quien seña y en qué cuadros
   (`faceTrack`), y viaja con la palabra. El controlador lleva esas yemas al mismo punto de la piel de cada avatar (`toSkin`). Si el brazo no llega, inclina la mano hasta 20° con la muñeca hacia delante; si ni así, la mano se separa de la cara.
   La yema no se corre en el plano si ya está a menos de 1,5 cm de su punto. La mano pasa de su camino al contacto, y de vuelta, en 5 cuadros. Sin `skin`, nada cambia.
2. **Cambio en el clip:** se prueba primero con la mano que la palabra ya tiene. Si no cumple la regla, se ajusta otra vez con `AJUSTE_5`, que pide que la muñeca quede al menos 0,75 palmas más cerca de la cámara que la yema que toca.
3. **Cómo se eligió:** con 48 de las 183 palabras (hash `T12-dev:<palabra>`). Cumplen toda la regla, contra lo que se ve hoy: 9 con la primera versión; 18 al separar la mano hacia delante en lugar de acercarla al hombro; 21 con 5 cuadros de paso en vez de 7
   o 9; 28 con el margen de 1,5 cm (22 con 2 cm); 32 si se suma el segundo ajuste. La inclinación máxima casi no influye: 21 con 14° y 22 con 28°, contra 21 con 20°. Las 48 entran luego en los lotes, así que su resultado es optimista.
4. **Quiénes entran:** las ya activadas que en la medida de hoy fallan en `contacto_cara`, una sola vez, por hash `T12-lote:<palabra>`. No entran las de control. Se comparan con el clip que se ve hoy, es decir, el de T11.
5. **La regla, los umbrales y la mirada son los mismos** (D-I8-28, D-I8-31 y D-I8-32). La lámina suma los dos contactos más largos, de frente y de lado, en Woman y Man, junto al video. Se rechaza a la vista un contacto que el video no muestra, una mano que se
   tuerce para llegar y una yema que cambia de lugar en la cara.
6. **Lo que empeora:** el error de las yemas de Woman sube, de 0,062 a 0,071 palmas en la mediana de esas 48, porque la mano se inclina. Sigue dentro del umbral y es menos de la mitad del que había antes de T11 en esas palabras.
7. **Volver atrás:** la entrada anterior queda en `private/i8/palabras/ajustadas_antes.json`; basta con apuntar ahí la palabra en `activos.json`. Los clips del segundo ajuste terminan en `_aj5.f16` y el lote lleva `"ajuste": 5`. `lotes.json` guarda las dos
   entradas de cada palabra y vale la última activada.
8. **`comprobar` es más estricto:** ahora falla si cambia cualquier palabra que no se haya activado en un lote nuevo. Antes toleraba las de cualquier lote ya cerrado, y con casi todas en alguno la prueba había perdido su fuerza.

## D-I8-38 — Dedos que "se ven estirados": descartado. Sexta vuelta: las que nunca se activaron y tocan la cara (T12, 2026-12-24)

Corregida el mismo día, antes de cerrar ningún lote con ella. La primera versión está en el commit `e9f259a`.

1. **Lo que se había propuesto:** 120 de las palabras activadas fallan en `dedos`, y supuse que el avatar doblaba unos 100° un dedo que en el video está estirado. Un residual nuevo del ajuste, `recto`, limitaba ese doblez. En 40 palabras de desarrollo
   cumplían la regla 37, y 18 de 20 en un lote de prueba.
2. **Por qué se descarta:** al mirar los cuadros en que más cambiaba cada dedo, en 11 de las 18 el dedo que cambia está cerrado en el video y el ajuste nuevo lo abría, a
   veces poco y a veces del todo (HOT, TRASH, SURGERY, TROUNCE, FENCING…). El ajuste usaba el mismo criterio que la medida: la medida mejoraba y la mano empeoraba. Se quitó el residual, no se activó ninguna palabra y el lote de prueba no se cerró.
3. **La medida `dedos` se equivoca en los puños.** Da un dedo por estirado si de su nudillo a su yema hay al menos el 85 % de su largo en la imagen, con la palma media de quien seña como escala. Una mano más cerca de la cámara, o un puño visto por el
   dorso, pasa ese límite con los dedos cerrados. En las 120 palabras, los landmarks de esos cuadros doblan el dedo 96° en la mediana, y solo en 7 lo dan por estirado en la mayoría de los cuadros que fallan. Casi todas esas ROJA son falsas alarmas.
   U2 está congelado (D-I8-13), así que la medida no se toca y las palabras siguen en ROJA. Queda como pregunta en P-26.
4. **La lámina gana dos filas:** los dos cuadros en que más cambia el doblez de un dedo, de frente y de lado. Los tres instantes de siempre no mostraban ese defecto. No se sacan en la quinta vuelta, donde el espacio es para los contactos.
5. **Sexta vuelta:** 145 de las 271 palabras que se probaron y no se activaron tocan la cara con una yema en su video. Se ajustan otra vez con los pesos de su último intento más `AJUSTE_5`, y con el paso `skin` de D-I8-37. No hay ningún peso nuevo. Entran una
   sola vez, por hash `T12-lote:<palabra>`, y no entran las de control. Se comparan con lo que se ve hoy, con la misma regla y la misma mirada.
6. **Volver atrás:** quitar la palabra de `palabras` en `activos.json`. Los clips terminan en `_aj6.f16` y el lote lleva `"ajuste": 6`.

## D-I8-39 — Séptima vuelta: las dos manos se tocan donde se tocan en el video (T12, 2026-12-24)

Escrito tras probar con palabras de desarrollo y antes de preparar el primer lote de esta vuelta. Es la causa más frecuente que queda entre las activadas, sin contar las falsas alarmas de `dedos`: 46 fallan en `contacto_manos`. Las manos de los avatares
son más chicas que las de quien seña respecto a sus hombros. Si cada muñeca va a su lugar, los puntos que en el video se tocan quedan a 3–5 cm, casi siempre de lado: el techo de HOUSE no se cierra.

1. **Cambio en la app:** un paso nuevo de `videoPoses`, `hands`, apagado como los demás y encendido palabra por palabra. De los landmarks del clip **sin ajustar** se lee qué punto de cada mano toca a la otra, cómo está uno respecto del otro y en qué
   cuadros (`handTrack`: menos de 0,1 palmas en la imagen durante 2 cuadros o más, como lo cuenta el banco). El controlador (`joinHands`) lleva las dos manos a esa posición relativa, medida en palmas del avatar, y las acerca hasta que una piel toca la otra.
   Cada mano pone la mitad; la que ya toca la cara, nada. La orientación y los dedos no cambian. Sin `hands`, y en las palabras con mano base (`base`), nada cambia.
2. **El clip no cambia:** se usan los mismos clips que ya se ven, sin otro ajuste. El lote compara el clip con y sin el paso.
3. **Cómo se eligió:** con las 46 palabras. Cumplen toda la regla, según lo que se tolera en el plano antes de mover: 35 con 1 cm, 35 con 1,5 cm y 34 con 2 cm, si solo se cierra la profundidad; quedan sin ninguna falla 25, 27 y 25. Así, algunas manos seguían
   separadas a la vista. Con 1,5 cm y cerrando también lo que falta en el plano hasta que las pieles se tocan, cumplen 33 y 25 quedan sin ninguna falla. **Elegida esta última**, aunque cumpla menos: es la única en que las manos se tocan de verdad.
   El desplazamiento máximo, 30 cm entre las dos manos, no influye: con 14 cm da lo mismo. Las 46 son las que entran en los lotes, así que ese resultado no es independiente: es el de los lotes.
4. **Quiénes entran:** las ya activadas que en la medida de hoy fallan en `contacto_manos`, una sola vez, por hash `T12-lote:<palabra>`. No entran las de control. Se comparan con lo que se ve hoy.
5. **La regla, los umbrales y la mirada son los mismos.** La lámina suma los tres contactos más largos entre las manos, de frente y de lado, junto al video. Se rechaza a la vista un contacto que el video no muestra, unas manos que se atraviesan y una muñeca que se tuerce.
   La medida y el paso miran lo mismo, así que aquí la mirada decide.
6. **Volver atrás:** como en la quinta vuelta, con `ajustadas_antes.json`. El lote lleva `"ajuste": 7` y el clip es el mismo de antes.

## D-I8-40 — Octava vuelta: la mano de las AMARILLA que nunca se ajustaron (T12, 2026-12-24)

Escrito tras probar con palabras de desarrollo y antes de preparar el primer lote de esta vuelta. Es el grupo más grande que queda: 364 palabras pasan todas las medidas y nunca entraron en un lote. Su mano sale de los landmarks sin ajustar a la imagen, con
un error de las yemas de 0,145 palmas en Woman, contra 0,064 en las ajustadas. P-25 preguntaba si tocarlas y recomendaba hacerlo en T12 o T13. **Sin respuesta, elijo hacerlo**: es reversible palabra por palabra y la regla no deja que un rasgo empeore.

1. **Cambio en el clip:** el ajuste de la cuarta vuelta (D-I8-36): los dedos no se atraviesan, los que hoy están cerrados siguen cerrados y la muñeca se queda donde la deja el clip de hoy. Solo cambia la forma de la mano. No hay ningún peso nuevo ni cambia la app.
2. **Cómo se eligió:** con 40 de las 364 (hash `T12-dev8:<palabra>`) y tres recetas que ya existían. Cumplen toda la regla 28 con los pesos de la primera vuelta, 27 con los de la tercera y 32 con los de la cuarta. Con esta última, las yemas de Woman pasan de
   0,143 a 0,060 palmas en la mediana y su p90 de 0,270 a 0,132. Las 40 entran luego en los lotes, así que ese resultado es optimista.
3. **Quiénes entran:** las que en la medida de hoy no fallan en nada y no han estado en ningún lote, por hash `T12-lote:<palabra>`. No entran las 20 de control, que siguen quietas hasta T14.
4. **La regla, los umbrales y la mirada son los mismos.** Como estas palabras no tienen ninguna falla que ganar, la regla les pide que las yemas y su p90 mejoren al menos un 20 % en los dos avatares, y que ninguna medida deje de pasar.
5. **Qué no cambia:** su estado. Siguen en AMARILLA, y el número de ROJA no baja con esta vuelta. Lo que mejora es cuánto se parece la mano a la del video.
6. **Volver atrás:** quitar la palabra de `palabras` en `activos.json`. Los clips terminan en `_aj8.f16` y el lote lleva `"ajuste": 8`.

## D-I8-41 — Contacto sin vaivén en el plano: descartado (T12, 2026-12-24)

En la quinta y la sexta vuelta, 42 palabras de desarrollo quedan fuera solo por el recorrido de la muñeca: la mano se corre al llegar a la cara, vuelve a su camino y se corre otra vez en el contacto siguiente. Probé, en una copia aparte, a mantener el
corrimiento a lo ancho y a lo alto entre dos contactos separados por 40 cuadros o menos, y a soltar solo la profundidad.

- **Resultado:** 4 de las 42 cumplen la regla. Con 12 cuadros de entrada y salida, en vez de los de D-I8-37, son 3. En las demás el recorrido sigue cambiando más de un 5 %.
- **Decisión:** no se adopta; el código no entró al repo. Lo que las deja fuera es el límite del recorrido, no el vaivén. Esa pregunta es P-23.

## D-I8-42 — Novena vuelta: solo una parte del ajuste (T12, 2026-12-24)

Escrito tras probar con palabras de desarrollo y antes de preparar el primer lote de esta vuelta. Quedan 215 palabras que se probaron y nunca se activaron: a 160 las deja fuera una medida (los dedos se atraviesan, la muñeca cambia de recorrido, la mano se
hunde en el cuerpo o salta) y a 55 las rechacé al mirarlas. En casi todas la forma mejora mucho y el daño es pequeño, así que cabe un punto intermedio.

1. **Cambio en el clip:** el ajuste de la cuarta vuelta (D-I8-36), aplicado al 75 % o al 50 %. En cada cuadro, la orientación de la mano y los ángulos de los dedos quedan entre los de hoy y los ajustados (`parcial` en `apps/web/audit/ajuste_mano.ts`). La muñeca
   no se mueve por eso, y no hay ningún peso nuevo ni cambia la app.
2. **Cómo se eligió:** con 40 de las 160 (hash `T12-dev9b:<palabra>`). Con 75 % y 50 % cumplen toda la regla 24, y 14 quedan sin ninguna falla; antes, ninguna. Con 85 %, 65 % y 35 % son también 24, con 12 sin fallas. Juntar las cinco proporciones da 26: no vale
   la pena. Las 40 entran luego en los lotes, así que ese resultado es optimista.
3. **Cuál se queda:** la de menos fallas entre las que cumplen la regla; si empatan, el 75 %.
4. **Quiénes entran:** las que nunca se activaron, una sola vez, por hash `T12-lote:<palabra>`. Primero las que dejó fuera una medida y al final las rechazadas a la vista, porque ahí la regla no detecta el defecto y todo depende de volver a mirarlas. También entran las
   de la octava vuelta que no cumplan. Las 20 de control, no.
5. **La regla, los umbrales y la mirada son los mismos.** Es el quinto intento para algunas palabras, y probar más veces da más ocasiones de cumplir por azar. Lo que protege es que la regla compara contra lo que se ve hoy y que miro cada lámina.
6. **Volver atrás:** quitar la palabra de `palabras` en `activos.json`. Los clips terminan en `_aj9.f16`, el lote lleva `"ajuste": 9` y cada palabra, su `parte`.

## D-I8-43 — Décima vuelta: el contacto con la cara, más lento o a medias (T12, 2026-12-24)

Escrito tras probar con palabras de desarrollo y antes de preparar el primer lote de esta vuelta. Unas 90 palabras activadas siguen sin tocar la cara y 68 ya pasaron por la quinta vuelta: en la mayoría la yema llega a la piel, pero la muñeca recorre
de más o salta, y la regla las deja fuera. El banco da por bueno el contacto hasta 2,5 cm, así que no hace falta hacer todo el camino ni en 5 cuadros.

1. **Cambio en los datos de la palabra, no en la app:** el contacto que viaja con el clip (`skin`) ya lleva un peso por cuadro. Se prueban cinco formas: entrada de 5 o 13 cuadros con el contacto entero, 5 cuadros al 80 %, y 5 o 13 cuadros al 60 %
   (`CONTACTOS` en `apps/web/audit/lotes.ts`). Gana la de menos fallas entre las que cumplen la regla; si empatan, la primera.
2. **Cómo se eligió:** con 32 de las 68 (hash `T12-dev10:<palabra>`) y nueve formas (5, 9 y 13 cuadros; 100, 80 y 60 %). Cumplen toda la regla 7, contra ninguna antes. Las de 9 cuadros y 13 al 80 % no rescataron ninguna que no rescate otra, y se quitan. Al 60 %
   la yema queda más cerca de la cara, no siempre sobre ella: es una mejora, no un contacto perfecto. Las 32 entran luego en los lotes, así que ese resultado es optimista.
3. **Quiénes entran, una sola vez:** (a) las activadas que hoy fallan en `contacto_cara`, también las que no pasaron por la quinta vuelta; (b) las que nunca se activaron por una medida y en su video tocan la cara, con el ajuste entero o al 75 %. No entran las
   rechazadas a la vista, porque su defecto no era el contacto, ni las 20 de control.
4. **La regla, los umbrales y la mirada son los mismos.** Se rechaza a la vista una yema que quede a la deriva delante de la cara o que toque donde el video no toca.
5. **Volver atrás:** como en la quinta vuelta, con `ajustadas_antes.json` para las que ya estaban activadas; las otras, quitándolas de `activos.json`. Los clips nuevos terminan en `_aj10.f16`, el lote lleva `"ajuste": 10` y cada palabra, su `contacto`.

## D-I8-44 — Undécima vuelta: una mano que aparece de golpe o que el video no muestra (T12, 2026-12-24)

Escrito tras probar con palabras de desarrollo y antes de preparar el primer lote de esta vuelta. Doce palabras no se activaban solo porque la mano o el codo saltan en un cuadro. Al medir lo mismo en las 1 636 activadas (sin las de control), 284 tienen un salto de
más de 0,15 m (`TOPE`, D-I8-33): la regla solo compara con el clip de hoy, que ya saltaba, y ninguna medida del banco lo marca. Miré 12 (`me`, `dad`, `hospital`, `travel`, …) y vi dos causas:

- **La mano entra en el encuadre.** Mientras no se ve, el brazo cuelga; en cuanto se detecta, está a media altura. En el avatar es un cuadro.
- **MediaPipe supone lo que no ve.** Sin mano detectada, el solver usa la muñeca del cuerpo aunque su confianza sea baja: el brazo izquierdo sube y baja a tirones, y en el video cuelga fuera del encuadre. A veces, además, detecta la misma mano como las dos.

1. **Datos del clip** (`sinSupuestas`, `apps/web/audit/ajuste_mano.ts`): se quita la muñeca sin mano con confianza menor que 0,8, salvo en huecos de hasta 15 cuadros entre dos tramos con mano, y la mano repetida: más lejos que una palma (largo más ancho) de su
   muñeca y a menos de 0,6 de la otra. Con la mano detectada, la confianza es menor que 0,76 solo en el 5 % de los cuadros; en los tramos sin mano alrededor, su mediana es 0,70. No se añade nada: se deja de mostrar lo que el video no muestra.
2. **Paso nuevo `entry`** (`smoothEntry`, `packages/asl-core/src/rig/clips.ts`), apagado salvo en las palabras que lo lleven: si la muñeca o el codo saltan más de 0,12 m donde la mano aparece o desaparece, el brazo va de una postura a la otra en 6 cuadros sin mano
   (3 si se ve la muñeca) y los 2 que tarda el suavizado del solver. Si el clip empieza o termina antes, la mano ya está puesta. El resto de los cuadros no cambia.
3. **Quiénes entran, una sola vez:** (a) las activadas con un salto de más de 0,15 m o con 3 cuadros supuestos o más, de más a menos salto; conservan la mano ajustada y sus pasos; (b) al final, las que nunca se activaron y un salto dejó fuera, con el ajuste entero o al
   75 %. Las 20 de control, no.
4. **Regla:** la misma, con un cambio para el grupo (a). Como su mano no se vuelve a ajustar, no se pide que la forma mejore un 20 %: se pide que el salto mayor baje de 0,15 m o, al menos, a la mitad. Lo demás sigue igual: ningún rasgo deja de pasar, y el
   recorrido, el temblor, M2, los dedos, los saltos y la mano hundida no empeoran.
5. **Lo que se mira:** en cada palabra, el salto mayor y el cuadro en que más cambia un brazo, junto al video. Se rechaza si el brazo cuelga y en el video está levantado, o si se levanta y en el video cuelga más que hoy.
6. **Sesgo conocido:** las constantes salieron de los datos de las activadas y de mirar 12 de ellas, que entran luego en los lotes. No se probaron otras.
7. **Volver atrás:** como en la quinta vuelta, con `ajustadas_antes.json`; las del grupo (b), quitándolas de `activos.json`. Los clips con algo quitado terminan en `_aj11.f16`; a los demás solo les cambia `steps`. El lote lleva `"ajuste": 11` y cada palabra, su `salto`
   [antes, después] y sus cuadros `supuestas`.

## D-I8-45 — Duodécima vuelta: la mano a la altura del tronco que muestra el video (T12, 2026-12-24)

Escrito tras probar con 53 palabras y antes de preparar el primer lote de esta vuelta. Unas 35 palabras ya activadas fallaban solo en `amplitud`, `posicion` o `en_tronco`, casi todas solo en Man. Comparé el camino de la muñeca en el video, el contrato y los avatares:
en horizontal coinciden; en vertical, no. En FEEL la mano sube 0,30 anchos de hombro en el video y 0,09 en el contrato. En las 1 946 palabras medibles, con la mano entre el pecho y el mentón, Man la lleva 0,11 a 0,15 más abajo (mediana) y Woman, 0,02 a 0,07.

**Causa.** `solveFrame` y el controlador colocan la mano respecto de la nariz hasta 2,2 anchos de oreja de ella, o sea, también sobre el pecho. El mentón queda a 0,27 anchos de hombro sobre los hombros en quien seña (mediana de 1 653 clips), a 0,21 en Woman y a 0,04 en Man:
al pasar de la medida de la cara a la de los hombros, la mano baja y su recorrido vertical se encoge.

1. **Descartado: la altura del video respecto de los hombros.** Era lo mejor según las medidas (18 de 23 sin fallas) y se veía mal: Man no tiene casi cuello, y en HEART, FEEL, COFFEE y BOW TIE la mano le quedaba sobre la barba. En el video está en el pecho o en el cuello.
2. **Paso nuevo `high`** (`wristHeights`, `packages/asl-core/src/rig/clips.ts`), apagado salvo en las palabras que lo lleven. Guarda la altura de la muñeca entre el vientre (0,7 anchos de hombro bajo los hombros) y el mentón de quien seña, y el controlador la lleva a la misma
   proporción del tronco de cada avatar. Solo cambia la altura: ni la horizontal, ni la mano, ni los dedos. No actúa con la mano a menos de 0,35 anchos de hombro de la nariz (desde ahí el banco mide respecto de la cara) ni por encima del mentón; entra entre 0,35 y 0,5.
3. **Cómo se eligió:** con 23 de las palabras que fallaban y 30 activadas que tocan la cara (hash `T12-alta:<palabra>`). 17 de las 23 quedan sin ninguna falla; en las 30, ninguna medida deja de pasar y el contacto con la cara no cambia. Las 23 entran en los lotes: es optimista.
4. **Quiénes entran, una sola vez:** (a) las activadas que fallan en `posicion` o `amplitud` y, al final, las que tienen la mano a más de 0,12 anchos de hombro de su lugar en algún avatar, de más a menos. Conservan el clip, la mano ajustada y sus pasos.
   (b) Las que nunca se activaron porque una medida las dejó fuera, con el ajuste entero o al 75 %, `entry` y `high`, y con la regla normal. No entran las rechazadas a la vista ni las 20 de control. El grupo (b) se añadió con cuatro lotes ya preparados del (a) y antes de
   medir ninguna de sus palabras: no tiene constantes nuevas. Tras el primero de sus lotes (el 195, con 2 de 20) se limitó a las que hoy fallan en algo: las demás no tienen qué ganar.
   (c) Las activadas que siguen fallando en `contacto_cara`, con las formas de contacto de D-I8-43, `entry` y `high`, y con la regla normal. A 42 de las 81 las había dejado fuera el recorrido: con la yema en la piel, el brazo sube de más desde el pecho, y `high` sube también la
   parte de abajo. En 16 (hash `T12-dev12c:<palabra>`) cumplen 6; antes, ninguna. Se añadió con seis lotes preparados.
5. **Regla:** la misma, con un cambio para el grupo (a). Como la mano no se vuelve a ajustar, no se pide que la forma mejore un 20 %: si no se quita ninguna falla, tiene que mejorar un 20 % el lugar (`posicion`) o el recorrido (`amplitud`, en logaritmo), en promedio de los dos avatares.
   Lo demás sigue igual.
6. **Lo que se mira:** en cada palabra, el cuadro en que más cambia la altura y otro en que esa mano está lejos de ahí: video, Woman nuevo, Man hoy y Man nuevo. Se rechaza si la mano tapa la cara, toca la barba o cambia de lugar del cuerpo y en el video no.
7. **Límite conocido:** en Man la medida `posicion` no puede llegar a cero, porque cuenta desde los hombros y su mentón está más bajo. Un resto de 0,1 a 0,2 es la diferencia de cuerpo y no un error.
8. **Volver atrás:** como en la quinta vuelta, con `ajustadas_antes.json`; las del grupo (b), quitándolas de `activos.json`. En el grupo (a) el clip no cambia, solo `steps`. El lote lleva `"ajuste": 12` y cada palabra, su `lugar` y su `recorrido` ([Woman, Man], hoy y nuevo).

## D-I8-46 — Decimotercera vuelta: un brazo que el video no muestra (T12, 2026-12-24)

Escrito tras contar los casos y mirar sus videos, y antes de preparar el primer lote de esta vuelta. En las tiras de movimiento de 14 palabras activadas, `congress` levantaba un instante una segunda mano que en el video no existe. Ninguna medida del banco lo marca.

- **Causa:** cuando una mano pasa por delante del cuerpo, MediaPipe coloca detrás la muñeca del brazo que cuelga, con confianza de más de 0,8. D-I8-44 solo quitaba las de menos, y solo en las palabras de su vuelta.
- **Alcance:** 53 de las 1 951 palabras, entre ellas `food`, `they` y `trip`. Miré un cuadro del video de 26: en casi todas se ve una sola mano. En `pancake` y `army` las dos manos sí están, y la condición de abajo no las toca.

1. **Datos del clip** (`sinSupuestas`): se quita también la muñeca del cuerpo, con cualquier confianza, en un tramo que (a) no toca ningún cuadro con esa mano detectada, (b) no está en un hueco de hasta 15 cuadros entre dos tramos con mano y (c) sube en algún momento a menos de 0,9 anchos de
   hombro por debajo de los hombros. Una mano detectada en 3 cuadros o menos de todo el clip, y en menos de uno de cada diez, no cuenta como detectada. No se añade nada: el brazo queda colgando, como en los demás cuadros.
2. **Quiénes entran, una sola vez:** todas las palabras con algún cuadro así, ajustadas o no, de más a menos cuadros. Las 20 de control, no. La mano de hoy no se vuelve a ajustar; las que no estaban ajustadas conservan la suya. Se enciende `entry` para la entrada y la salida.
3. **Regla:** la del grupo (a) de D-I8-44: ningún rasgo deja de pasar y nada de lo demás empeora. No se pide que la forma mejore, porque no cambia. Tampoco cambia el estado de una ROJA: esto corrige un defecto que el banco no mide.
4. **Lo que se mira:** el salto mayor y el cuadro en que más cambia un brazo, junto al video. Se rechaza si el brazo cuelga y en el video está levantado.
5. **Sesgo conocido:** las constantes salieron de mirar estas mismas palabras.
6. **Volver atrás:** como en D-I8-44; las que no estaban ajustadas, quitándolas de `activos.json` (o devolviéndoles `palabras/indice.json` si lo tenían). Los clips terminan en `_aj13.f16` y el lote lleva `"ajuste": 13`.

## D-I8-47 — La respuesta de la persona a P-25 reemplaza a D-I8-40 (2026-12-24)

La persona respondió que todavía no se ajustan todas las AMARILLA: primero, una prueba con 40. T12 no pudo ver esa respuesta y ajustó 364 por D-I8-40, que **queda reemplazada**.

1. **Vuelven a su clip anterior** las 244 que D-I8-40 había activado. Cada una se comprobó por hash contra el clip que se veía antes de T12 (`db3d49f`).
2. **45 llevaban encima otro ajuste** de T12 (mano que aparece de golpe, altura o brazo suelto). También se deshace, porque se hizo sobre el clip de D-I8-40. La candidata conserva los dos cambios.
3. **Los clips nuevos no se borran:** son candidatos, en `private/i8/palabras/candidatas_p25.json`. En `lotes.json` figuran como "candidata", y `docs/audit/p25.json` los lista con sus hashes.
4. `lotes.mjs` rechaza estas palabras mientras no se activen con `node tools/audit/p25.mjs activar`.

## D-I8-48 — Comprobación independiente de la prueba de 40 (P-25), escrita antes de medir (2026-12-24)

**Qué se compara:** el clip anterior y el candidato de 40 de las 244, elegidas por hash `P25-40:<palabra>`. Ninguna se cambia por otra.

**Señales.** El ajuste persigue la distancia entre las yemas proyectadas del esqueleto y los landmarks del video. Aquí se usa lo que no persigue:

| Señal | Cómo se mide | Mejora | Empeora |
|---|---|---|---|
| MediaPipe | Error de las yemas entre la mano **dibujada** y la del video, leídas las dos por HandLandmarker en 9 instantes; media de Woman y Man | baja ≥ 0,02 palmas | sube > 0,02 en algún avatar |
| Detección | Instantes en que MediaPipe ve la mano dibujada, de 18 | sube ≥ 2 | baja ≥ 2 |
| Contactos | Distancia de la piel a la cara y entre manos, donde el video los permite | baja > 2 mm en alguno y no sube en otro | sube > 2 mm en alguno |
| Amplitud | Lejanía de 1 del recorrido avatar / video, \|ln\|; el peor avatar | baja > 0,05 | sube > 0,05 |
| Temblor | p90 en las pausas; el peor avatar | baja > 10 % y > 0,005 | sube > 10 % y > 0,005 |
| Imagen | Lámina a ciegas: video y dos versiones, A y B, en orden por hash `P25-ciego:<palabra>`. El juicio se guarda antes de ver cuál es cuál | se prefiere la candidata | se prefiere la anterior |

**El grupo pasa** si se cumple todo: la mediana de la diferencia de error de MediaPipe es menor que 0, con el intervalo de confianza del 95 % (bootstrap, 10 000 remuestras, semilla 25) entero por debajo de 0; en la imagen se prefiere más veces la candidata que la anterior; y ninguna señal
empeora, es decir, en ninguna hay más palabras que empeoran que el mayor entre 2 y las que mejoran, ni más de 4 que empeoran.

**Una palabra cumple** si mejora en MediaPipe o en la imagen y no empeora en ninguna señal.

**Qué pasa después.** Si el grupo pasa, se activan una por una las que cumplen, y la misma comprobación se extiende al resto de las 244. Si no pasa, las 244 quedan descartadas, también las que cumplirían solas.

**Límites que ya se conocen.** La lectura de MediaPipe sobre el dibujo es independiente del ajuste; la del video se parece a la referencia que usó el ajuste, así que esta señal no es del todo ajena. Quien mira las láminas es Claude, que no domina ASL: juzga qué versión se parece más al video, no si la seña es correcta.

## D-I8-49 — Resultado de la prueba de 40: no pasa, y las 244 candidatas quedan descartadas (2026-12-24)

Se midió después del commit de D-I8-48 (`b98e0e4`) y los 40 juicios de imagen se guardaron antes de abrir los números. Datos: `docs/audit/p25_prueba.json`; se rehace con `tools/audit/p25_evaluar.py`.

| Señal | Mejoran | Igual | Empeoran | Máximo permitido que empeore |
|---|---|---|---|---|
| MediaPipe sobre el dibujo | 21 | 1 | **18** | 4 |
| Detección | 12 | 18 | **10** | 4 |
| Contactos | 0 | 38 | 2 | 2 |
| Amplitud | 12 | 28 | 0 | 4 |
| Temblor | 20 | 19 | 1 | 4 |
| Imagen, a ciegas | 23 | 12 | **5** | 4 |

- **MediaPipe:** la mediana baja 0,027 palmas, pero el intervalo del 95 % va de −0,063 a +0,012. Incluye el cero: no se puede decir que mejore.
- **Imagen:** la candidata se prefirió 23 veces y la anterior 5. Cumple la preferencia, pero 5 pasa del máximo de 4.
- **Decisión:** el grupo no pasa. Las 244 quedan en "descartada" en `p25.json`, con su clip anterior activo. También 11 que cumplían solas (SAY, HOLIDAY, COLD, NATIVE AMERICAN, MOUNTAIN CLIMBING, ANGRY, YES PLEASE, SALUTE, WHY, BABY y ARMY): D-I8-48 lo fijó así antes de medir. En `lotes.json` su resultado sigue siendo "candidata". Los clips no se borran.
- **Al evaluar** se corrigió el programa antes de tener ningún resultado: los contactos venían en metros, y una señal que no se puede medir en una palabra cuenta como igual. El criterio no cambió.
- **Qué implica para lo demás:** las palabras que eran ROJA y se activaron en T11 y T12 usan el mismo ajuste. Esta prueba no las mide, pero tampoco permite darlas por buenas: por eso T14 comprueba 60 AMARILLA al azar.

## D-I8-50 — Criterios de T13 y decimocuarta vuelta: gira la mano, los dedos casi no cambian (T13, 2026-12-24)

Escrito tras probar con palabras de desarrollo y antes de preparar el primer lote de T13.

1. **Alcance** (decisión de la persona, D-I8-49): solo palabras ROJA. No entran las de `p25.json` ni las 20 de control.
2. **Condición nueva para activar, además de la regla de siempre** (D-I8-28, D-I8-31, D-I8-32 y D-I8-33) **y de mirar la lámina:** la palabra tiene que cumplir sola el criterio por palabra de D-I8-48, comparada con lo que se ve hoy: mejora en MediaPipe o en la imagen a
   ciegas, y ninguna de las seis señales empeora. Los límites son los de D-I8-48, sin cambios. El juicio a ciegas se guarda antes de ver los números y antes de abrir la lámina del lote, que dice cuál es la nueva. Es más estricto que en T11 y T12: ahí decidían las mismas medidas que
   persigue el ajuste, y la prueba de 40 mostró que eso no basta.
3. **Cuándo se abandona una vuelta:** si, juntando sus dos primeros lotes, entre las palabras que cumplen la regla medida no hay más que mejoren que las que empeoren, tanto en MediaPipe como en la imagen. Se cuenta antes de quitar las que no cumplen, para no elegir solo las buenas.
4. **Qué cambia en esta vuelta.** De las 86 ROJA con buen video que nunca se activaron, a unas 45 las rechacé a la vista en T11 y T12, casi siempre porque un puño se abría o los dedos se doblaban mal; a otras las dejó fuera que los dedos se atraviesan. El ajuste
   movía a la vez la muñeca y los dedos. Aquí se prueba primero a girar la mano entera con los dedos de hoy (`angulo` 10 en vez de 0,05) y después con los dedos casi quietos (0,6). La muñeca se queda en su lugar, como en D-I8-36. Se enciende `entry` y se quita lo supuesto (D-I8-44 y D-I8-46).
   Si falta el contacto con la cara se prueban las cinco formas de D-I8-43, y `high` si falla el lugar o el recorrido. Gana la de menos fallas; si empatan, la que menos cambia los dedos.
5. **Cómo se eligió:** con 40 de las 86 (hash `T13-dev14:<palabra>`), solo con la regla medida. Cumplen 19 con los dedos fijos, 25 con 0,6 y 21 con 0,25; antes, ninguna. Las 40 entran luego en los lotes, así que ese resultado es optimista. Las señales independientes no se miraron para elegir.
6. **Quiénes entran, una sola vez,** por hash `T13-lote:<palabra>`: (a) las ROJA que nunca se activaron, desde el clip de su último intento; (b) las ya activadas que fallan en la forma (`yemas` o `yemas_p90`), ajustadas otra vez desde el clip sin ajustar.
   Las de clip cortado (D-I8-33) comparan las señales con el mismo clip completo sin ajustar, que dura lo mismo. No entran las que cambian de video: lo de hoy es otra seña y las señales no se pueden comparar.
7. **Volver atrás:** quitar la palabra de `palabras` en `activos.json`; las del grupo (b), apuntarlas a `palabras/ajustadas_antes.json`. Los clips terminan en `_aj14.f16` y el lote lleva `"ajuste": 14`.

### Resultado de la decimocuarta vuelta: abandonada (T13, 2026-12-24)

- Lotes 227 y 228, 28 palabras que cumplen la regla medida. MediaPipe: 15 mejoran, 2 igual, 11 empeoran. Imagen a ciegas: 10 mejoran, 8 igual, 10 empeoran. El punto 3 pedía más mejoras que retrocesos en las dos, así que no hay más lotes de esta vuelta.
- **La imagen depende de dos juicios.** En el lote 227 quedaron dos versiones escritas de mis juicios, las dos sin haber visto los números: `stay` (= o B) y `next year` (A o =). No sé cuál es la buena, así que en cada una vale la menos favorable al clip
  nuevo. Con las otras dos habría salido 11 a 9 y la vuelta seguiría. Lo elegí antes de medir el lote 228.
- Entran las 5 que cumplen solas todo el punto 2 (INDEPENDENT, FRONT YARD, SPANISH, ERRANDS y BORED). En la prueba de 40, que tampoco pasó, cumplían solas 11 de 40: parte de estas 5 puede ser azar.

## D-I8-51 — `contacto_cara` da falsas alarmas; decimoquinta vuelta: el hombro cede (T13, 2026-12-24)

Escrito tras probar con palabras de desarrollo y antes de preparar el primer lote de esta vuelta.

1. **Qué pasa.** 98 ROJA fallaban en `contacto_cara`. La medida cuenta como contacto posible cualquier yema quieta sobre el óvalo de la cara en la imagen, aunque la mano esté delante sin tocar. Miré tres fotogramas del video de cada una: en 23 toca, en 13 no
   se distingue y en 62 está delante (`contacto_cara_visto.json`). En esas 62 no hay nada que corregir y forzar el contacto empeoraría la seña. **Los umbrales y la medida no cambian** (D-I8-13): la pregunta es P-30 y la decide la persona.
2. **Qué falta en las que sí tocan.** Para tocarse la cara hay que acercar la muñeca al hombro más de lo que deja el codo, sobre todo en Woman. El contacto de la quinta vuelta inclina la mano hasta 20° y, si no basta, la deja separada.
3. **Paso nuevo, `shoulder`, apagado por defecto y solo por palabra:** la clavícula gira lo que falta, hasta 3 cm (unos 12°), y el resto lo hace la inclinación de antes. Solo actúa durante el contacto y si el codo está al límite. Va con `skin` y `entry`, y con las cinco formas de
   contacto de D-I8-43. Los dedos y el clip no cambian: se parte de lo que se ve hoy.
4. **Cómo se eligió:** con 30 de las 36, solo mirando las medidas. DELICIOUS, PEACH y WITCH pasan de 3,3–3,7 cm a 0,8–1,8 cm en Woman; en otras no cambia nada. Las 30 entran luego en los lotes, así que ese resultado es optimista.
5. **Quiénes entran, una sola vez,** por hash `T13-lote15:<palabra>`: las de `toca` y `dudosa` que sigan ROJA y fallen en `contacto_cara`.
6. **Condiciones para activar:** las de D-I8-50, puntos 1 y 2, sin cambios. Los juicios a ciegas se escriben una sola vez, en el archivo. Además se rechaza a la vista un hombro o un cuello deformado, y una yema que toque donde el video no toca.
7. **Cuándo se abandona:** como en D-I8-50, punto 3. Las que cumplen solas se activan igual.
8. **Volver atrás:** las ya ajustadas, a `palabras/ajustadas_antes.json`; las demás, quitándolas de `palabras` en `activos.json`. El lote lleva `"ajuste": 15`.

### Resultado de la decimoquinta vuelta: abandonada (T13, 2026-12-24)

- Lotes 229 y 230, 35 palabras, con lo que se acaban las que podían entrar. 9 cumplen la regla medida. MediaPipe: 4 mejoran, 5 empeoran. Contactos: mejoran en las 9. Imagen a ciegas: 5 mejoran, 3 igual, 1 empeora. No hay más mejoras que retrocesos en
  MediaPipe, así que la vuelta se abandona.
- Entran ORDER y SOCIAL WORKER. SNAKE cumplía las señales y se rechazó a la vista: la muñeca de Woman se rasga y en el video la mano no toca la cara. IGNORE y JUICE se ven mejor (la mano llega a la boca y a la mejilla), pero MediaPipe
  empeora más de 0,02 en un avatar y el criterio las deja fuera. Una mano sobre una cara es difícil de leer para MediaPipe; no se cambia el criterio después de medir.
- A 14 las dejó fuera el recorrido (P-23): tocar la cara lo alarga, a veces porque la mano de Woman empieza más lejos que la de quien seña.
- **Otro defecto de `contacto_cara`, hallado al escribir la prueba del hombro:** en Woman, la piel del mentón está unida sobre todo al hueso del cuello y la medida solo cuenta como cabeza los vértices con un 60 % de su peso. Tocar el mentón marca unos 3 cm
  aunque la yema esté encima. Contándolo, de las 97 que fallan hoy pasarían 7; pesa más cuando la mano ya llega (GRATEFUL, THANKFUL, SISTER o MAD quedan entre 2,5 y 2,8 cm). Va a P-30: la medida no se toca.

## D-I8-52 — `dedos` no juzga los puños dudosos; el banco mide saltos y brazos de más (T14, P-26 y P-27, 2026-12-24)

Escrito antes de medir ninguna palabra con estas medidas; solo se probaron con datos inventados (`proyeccion.test.ts`). Lo decidió la persona. El resto de U2 no cambia.

1. **`dedos` (P-26).** Un dedo que en la imagen parece estirado solo cuenta si, además, los landmarks del video lo doblan menos de 75° entre las dos últimas articulaciones (el mismo límite con que la medida da por estirado el dedo del avatar). Si no, ese dedo no se juzga en ese cuadro: no
   cuenta ni a favor ni en contra. El doblez sale de la segunda detección, la del recorte ampliado, con su profundidad; si falta, de la primera. La profundidad no es fiable y por eso solo quita cuadros dudosos, nunca hace fallar nada.
2. **`salto` (P-27).** Lo más que se mueven la muñeca o el codo de un cuadro al siguiente, en metros, dentro del tramo que se compara. **Falla si pasa de 0,15 m**, que son 4,5 m/s: es el tope de D-I8-33 y con el que D-I8-44 contó los saltos. No cuenta si el video muestra
   un movimiento parecido: si la muñeca del video, a 2 cuadros o menos (el desfase que admite U2), se mueve al menos 1/1,5 de eso (la proporción de D-I8-31). Si el video no ve la mano, cuenta.
3. **`brazo_de_mas` (P-27).** La racha más larga de cuadros en que el avatar tiene la muñeca a menos de 0,9 anchos de hombro bajo los hombros y el video no muestra ese brazo. "No lo muestra" es lo que quitan D-I8-44 y D-I8-46 (`sinSupuestas`), aplicado a las detecciones del video y no al clip.
   Los 8 cuadros vecinos a uno en que sí lo muestra no cuentan: es lo que tarda el brazo en entrar o salir. **Falla desde 3 cuadros** (0,1 s).
4. **Cuándo son válidas,** en las 24 palabras de D-I8-11 y en los dos avatares, al menos en el 90 % de los casos medibles: (a) con los dedos todos estirados o todos cerrados, `dedos` falla en una de las dos; (b) un brazo que se corre 40° en un solo cuadro hace fallar `salto`; (c) un brazo
   izquierdo doblado a la altura del pecho, donde el video no muestra ninguno, hace fallar `brazo_de_mas`. Van en `--autoprueba`.
5. **Comprobación en imagen.** De las palabras que pasen a ROJA solo por `salto` o solo por `brazo_de_mas`, miro 12 de cada una, por hash `T14-ojo:<palabra>`, en los cuadros de la falla y junto al video. **Si menos de la mitad son defectos de verdad, esa medida queda como informativa**
   y no decide estados. Lo mismo, al revés, con 12 que pasen de ROJA a AMARILLA por `dedos`: si en más de 3 el avatar abre un puño o cierra un dedo estirado, vuelven todas a ROJA y la corrección no se adopta.
6. **Causa de la falla** (D-I8-21): `brazo_de_mas` es de extracción, porque la muñeca la supone MediaPipe. Un `salto` que ya está en la pose calculada es del solver; si no, del avatar.
7. **Cómo se informa.** Los clips no cambian en este paso. Las palabras que cambien de estado se cuentan como "por la medida", aparte de las que cambien por el avatar.
8. **Volver atrás:** revertir el commit y repetir `--todo` y `pnpm audit:states`.

### Resultado de D-I8-52 (T14, 2026-12-24)

- **Son válidas** en los dos avatares: `dedos` falla con el puño o con la mano abierta en 23 de 23 palabras; `salto`, en 19 de 21; `brazo_de_mas`, en 7 de 7.
- **Cambian de estado 201 palabras por la medida y ninguna por el avatar:** los 1 951 clips son los mismos, por hash, y ningún valor de las medidas de antes cambió, salvo `dedos`. Pasan de ROJA a AMARILLA 113, todas por `dedos` (de 169 fallas a 23). Pasan de AMARILLA a ROJA 88: 80 solo por
  `salto`, 7 por `salto` y `brazo_de_mas` y 1 solo por `brazo_de_mas`. Quedan 433 ROJA y 1 518 AMARILLA. La lista está en `medidas_t14.json`.
- **`salto`, a la vista: 9 de 12 son reales.** Casi siempre es una mano que aparece, desaparece o sube sola. En MISTLETOE la mano del video también baja de golpe, borrosa, y el detector no la sigue; NEGATIVE THINKING y GLORY son dudosas por lo mismo. Decide estados.
- **`brazo_de_mas`: la muestra prevista no alcanza.** Solo CAP pasa a ROJA únicamente por ella, y es una falsa alarma: la mano está detrás de la cabeza. Miré las 12 que marca: 9 son reales y 3 no (CAP, CAST y SNEAKERS, donde el detector no ve una mano que sí está). Leído al pie de la letra, el punto 5
  la dejaría como informativa. **La dejo decidir**, porque acierta en 9 de 12 y lo único que cambia es CAP, que queda ROJA: el ojo no sube un estado (D-I8-12).
- **`dedos`, a la vista:** en 10 de 12 los dedos están como en el video; POTATO y SLOTH son dudosas. El límite era 3: la corrección se adopta.

## D-I8-53 — En Man, la mano no puede cambiar de zona ni soltar el cuerpo (T14, P-28, 2026-12-24)

Escrito antes de medir. La persona acepta la mano algo más baja en Man, salvo en señas con contacto o ubicación en cara, cuello o pecho.

1. **Zonas**, según el cuerpo de cada uno y en anchos de hombro sobre la línea de los hombros: cara, del mentón hacia arriba; cuello, de los hombros al mentón; pecho, hasta 0,7 por debajo (`TRUNK_LOW`). En el video, además, el punto cae dentro del óvalo de la cara, a menos de 0,18 del eje en el cuello o de 0,6 en el pecho.
2. **A qué palabras se aplica.** ASL-LEX 2.0, que ya está en la máquina, dice dónde se hace la seña:
   (a) `Head` es cara; `Body`, pecho, o cuello si el lugar menor es `Neck`. Cuentan los tramos de 3 cuadros o más con la mano del video en esa zona. (b) `Neutral`, `Hand` y `Arm`: no se aplica. (c) Si la palabra no está, o sus entradas no coinciden,
   cuentan los tramos de 3 cuadros o más en que la piel de Woman está a 2,5 cm o menos de la cabeza o del tronco. La tabla se lee en la máquina y no se copia al repositorio.
3. **`zona`:** cuánto se salen de la zona, en el avatar, los puntos de la mano que en el video están dentro: mediana de los puntos y de los cuadros; manda el peor tramo. Límite: **0,08**, el doble del ruido de la referencia (0,04).
4. **`contacto_cuerpo`:** en los tramos de cuello y pecho donde Woman toca (2,5 cm o menos) y la seña toca (`Contact` en ASL-LEX, o el caso c), lo más cerca que llega la piel de Man. Límite: **2,5 cm**, el de los demás contactos. El de la cara ya lo mide `contacto_cara`, que no cambia (P-30).
5. **Deciden solo en Man.** En Woman se informan. Hay un solo aviso por palabra y manda el peor avatar.
6. **Son válidas si:** con la mano de Man 0,35 más abajo, `zona` falla en el 90 % o más de una muestra de 24 palabras con lugar conocido; y el caso (c), probado en las palabras que sí están en ASL-LEX, acierta el lugar (`Head` o `Body`) en el 70 % o más. Si esto último no se cumple, el caso (c) solo informa.
7. **A la vista:** 12 de las palabras que pasen a ROJA solo por estas medidas (hash `T14-zona:<palabra>`), o todas si son menos; si no llegan a 6, se completa con otras que ellas marquen. Si menos de la mitad son reales, la medida solo informa.
8. **Volver atrás:** quitar la llamada a `medirZonas` en `principal.ts` y repetir `--todo` y `pnpm audit:states`.

### Resultado de D-I8-53 (T14, 2026-12-24)

Tres cosas no salieron como estaba escrito. Los límites (0,08 y 2,5 cm) no cambiaron.

- **El caso (c) no sirve:** en las palabras que ASL-LEX conoce, que Woman toque acierta el lugar en 215 de 662 (32 %), y la meta era 70 %. Por zonas tampoco llega: cara, 58 %. Woman roza el cuerpo en muchas señas que se hacen en el aire. Por eso **las dos medidas deciden solo en las palabras que ASL-LEX conoce**: 882 de 1 951 tienen lugar y
  349 son de cara, cuello o pecho; en 275 de ellas la mano se pudo medir. En las otras 1 069 palabras no se sabe dónde se hace la seña y no se mide (P-31).
- **El error a propósito estaba mal elegido:** con la mano 0,35 más abajo fallaban 14 de 24, porque desde la frente o lo alto del pecho esa bajada no sale de la zona. Con 0,85, la zona más alta (0,7) más 0,15, fallan **23 de 24**. Queda en la autoprueba.
- **`contacto_cuerpo`, por tramos, daba falsas alarmas:** de 9 palabras, vistas de lado, solo en LOYAL y VAMPIRE la mano queda separada; en las demás Woman roza el pecho de paso unos cuadros. Ahora cuenta lo más cerca que llega cada mano en toda la seña. Marca LOYAL, VAMPIRE y BLOUSE (esta, por 1 mm): 2 de 3 son reales y decide. Lo cambié
  después de ver los datos; solo puede añadir palabras ROJA.
- **`zona`, a la vista: 5 de 6 son reales** (THIRSTY, CURIOUS, WARM, BELIEVE y RECENT; VAMPIRE es dudosa). En THIRSTY y CURIOUS la mano baja de la garganta a la camisa, que es lo que la persona no acepta. En WARM, BELIEVE y RECENT la mano está frente a la boca o en la mejilla en el video y bajo el mentón en los dos avatares.
- **En Woman no decide,** pero ahí 29 de las 275 también se salen de la zona, casi todas de la cara. Queda anotado en P-31.

## D-I8-54 — Más margen en el encuadre de Man, y HELLO ajustada (T14, P-29, 2026-12-24)

- **Encuadre:** el aire sobre el pelo de Man baja de 12 % a **11 %** (`HAIR_AIR`, `apps/web/src/avatar/scene.ts`). Woman sigue en 12 %. La especificación pide 12 % ± 2 y la prueba no se tocó. En la seña de ejemplo, Man ocupa ahora el **25,57 %** del lienzo (pide más de 25 %) y tiene 11,6 % de aire.
- **A la vista:** 9 palabras en su cuadro más alto (HELLO, GIRAFFE, TALL, SUN, RAINBOW, HEAVEN, KING, PLEASE y TREE), en los dos avatares: ninguna mano se corta.
- **HELLO ajustada, activada.** Cumple sola el criterio por palabra de D-I8-48: MediaPipe baja 0,152 palmas de media (Woman, de 0,259 a 0,127; Man, de 0,282 a 0,110), a ciegas se prefirió la ajustada y ninguna otra señal empeora. El juicio se guardó antes de abrir los números. Es el lote 231 de `lotes.json`.
- **Volver atrás:** `node tools/audit/lotes.mjs retirar '{"hello":"motivo"}'`; el encuadre, con `man: 0.12`.

## D-I8-55 — Sin una seña válida, la palabra se deletrea (T14, P-21, 2026-12-24)

- **Cuáles:** las de `referencias.json` cuyo clip no se rehízo con otro tramo del video. La app las deja en Words, las deletrea y avisa: "No sign available for this word yet". No descarga ese clip. En Look up se deletrea la expresión entera: GOOD AFTERNOON no se arma con GOOD y AFTERNOON, y no vale otra seña que tenga ese nombre como variante.
- **Los títulos de capítulo salen de Words** (`"no_sale": true` en `referencias.json`): 35, entre ellos TIPS, CLOSING THOUGHTS y LETS GET STARTED. Solo marqué nombres de una sección del video. FINISH TOUCH y TRAIN GO SORRY son expresiones que se señan, y se deletrean.
- **Seis más, que no estaban en la lista:** COMPUTER, YOUTUBE, THIS, AMBULANCE, IX THIS y MACHINE CL. Su clip es la oración entera del video: después de COMPUTER vienen CAN, YOU y FIX. T10 miró dos fotogramas por palabra y no se notaba; salió al leer los títulos de los 374 videos de Lifeprint. Los de Learn How to Sign no dan esa pista: su título es la palabra.
- **Total: 31 deletreadas y 35 fuera de Words.** Words pasa de 1 951 a 1 916.
- **Cómo:** `estados.mjs` escribe `DELETREADA` o `TITULO` en `fidelity.json`, por versión del clip, y `withLifeprint` lo aplica. Así vale también si se borra `activos.json`. El banco sigue midiendo los 1 951 clips, pero esas palabras no cuentan ni como ROJA ni como AMARILLA.
- **Prueba:** `apps/web/src/lib/noSign.test.ts`, con todas las palabras y con el manifiesto y sin él, y la E2E de `lookup.spec.ts`.
- **Volver atrás:** quitar la palabra de `referencias.json`, o rehacer su clip y activarlo en un lote con `desde: "otro video"`; después, `pnpm audit:states`.

## D-I8-56 — Qué es "por poco" (T14, P-23, 2026-12-24)

Escrito antes de contar cuántas palabras son. La regla de los lotes no se afloja: estas palabras siguen ROJA, con su clip de hoy. Una palabra entra en la lista si se cumple todo:

1. Es ROJA en el estado final de T14.
2. Algún intento de `lotes.json` ganaba algo: quitaba una falla o mejoraba la forma, el lugar o el recorrido lo que pide la regla (no dice "fallan las mismas"). Y no hacía fallar ninguna medida que antes pasaba (no dice "deja de pasar").
3. Lo único que incumplía eran condiciones de no empeorar que tienen número, y **cada una pasaba su margen como mucho al doble**:

| Condición | Margen de la regla | "Por poco" |
|---|---|---|
| Recorrido de la muñeca: cuánto cambia si se aleja del video | 5 % | hasta 10 % |
| Dedos que se atraviesan: cuánto aumenta | 0,05 palmas | hasta 0,10 |
| Temblor: cuánto aumenta | 0,02 | hasta 0,04 |
| Mano dentro del cuerpo: cuánto aumenta | 0,05 de los cuadros | hasta 0,10 |
| Salto en un cuadro | 0,08 m la mano y 0,10 m el codo (0,15 m los dos en un clip que estaba cortado) | hasta 0,16 y 0,20 m (0,30 m) |

4. No entra si se rechazó a la vista, si empeoró una señal independiente o si M2 dejó de reconocerla.

La lista se rehace con `tools/audit/revision.mjs`. Los intentos fueron con las medidas de antes de D-I8-52: no se vuelven a medir.

## D-I8-57 — Comprobación independiente de 60 AMARILLA y lista de revisión (T14, P-22, 2026-12-24)

Escrito antes de sortear y de medir. Aquí no hay un "antes" con el que comparar, así que cada señal de D-I8-48 lleva un límite fijo.

**Sorteo.** Las 60 AMARILLA con el menor SHA-256 de `T14-60:<palabra>`, sobre el estado final de T14 (después de P-21, P-26, P-27, P-28 y P-29). Ninguna se cambia por otra.

| Señal | Pasa si | De dónde sale el límite |
|---|---|---|
| MediaPipe | Error de las yemas entre la mano dibujada y la del video ≤ **0,22 palmas**, en cada avatar | El límite de `yemas` (0,18) y el ruido de la referencia (0,127), sumados en cuadratura |
| Detección | MediaPipe ve la mano dibujada en como mucho **2 instantes de 9 menos** que la del video, en cada avatar | En D-I8-48, 2 instantes ya eran un empeoramiento |
| Contactos | ≤ 2,5 cm, en cada avatar | El de U2 (D-I8-13). Una AMARILLA ya lo cumple: aquí no añade nada |
| Amplitud | Recorrido avatar / video entre **0,81 y 1,21**, en cada avatar | El doble, en logaritmo, del ruido de la referencia (0,90 a 1,10). U2 admite 0,49 a 1,62 |
| Temblor | ≤ el del video + **0,02**, en cada avatar | El margen de la regla de los lotes (D-I8-28) |
| Imagen, a ciegas | El juicio no es 2, "distinta" | 0: igual a simple vista; 1: diferencias pequeñas; 2: otra forma, otro lugar, otro movimiento u otra seña |

- **Una palabra pasa si pasa todas las señales que se pueden medir.** Una que no se puede medir no cuenta en contra, y se informa cuántas son. Si MediaPipe no lee la mano dibujada en ningún instante, falla en detección.
- **A ciegas:** las láminas llevan solo un número y mezclan las 60 con 15 ROJA de control (hash `T14-60-control:<palabra>`) que fallan en forma, palma o lugar. No sé cuál es cuál. Los juicios se guardan antes de abrir los números. Si los controles no reciben más 2 que las 60, el ojo no distingue y se dice.
- **Las que fallan vuelven a ROJA**, con la causa "comprobación independiente", atada al hash del clip. El resultado que se informa es el porcentaje que pasa, con su intervalo de Wilson del 95 %. No se extiende a las demás AMARILLA: dice cuántas pueden estar mal, no cuáles.

**Lista de revisión (P-22),** en este orden y sin repetir: (1) las palabras que cambiaron de tramo de video; (2) las 60; (3) las 60 más comunes según ASL-LEX (`SignFrequency`), que ya están ordenadas ahí; (4) las "por poco" (D-I8-56). Quien revisa ve primero el avatar en movimiento, sin la palabra, el estado ni el video.

**Límite conocido:** quien mira es Claude, que no domina ASL. Pasar esto no hace correcta una seña: sigue AMARILLA.

### Cuánto se equivoca MediaPipe al leer una mano dibujada (escrito antes de medirlo)

La comprobación ya está evaluada: pasan 2 de 60, y 54 fallan en la señal de MediaPipe. Los límites no cambian y las 58 vuelven a ROJA, como decidió la persona. Falta saber qué dice esa cifra: puede que la mano esté mal puesta o que MediaPipe lea mal una mano bien puesta.

- **Medida:** en 30 de las 60 (las primeras por el hash del sorteo), los mismos 9 instantes y los dos avatares, comparo las yemas que MediaPipe lee en el dibujo con las del propio avatar, proyectadas con la misma cámara. Ahí la respuesta se conoce: toda la diferencia es error de lectura.
- **Cómo se lee:** si la mediana por palabra de ese error es menor que 0,11 (la mitad del límite), las fallas son del avatar. Si pasa de 0,22 en más de la mitad, el límite no lo cumpliría ni una mano perfecta y la cifra mide sobre todo el instrumento. Entre medias, son las dos cosas.
- **No cambia ningún estado,** salga lo que salga.

### Resultado de D-I8-57 (T14, 2026-12-24)

**Pasan 2 de 60: el 3,3 % (IC 95 %, de 0,9 a 11,4).** Son HI y J. Las otras 58 vuelven a ROJA. Los datos están en `comprobacion_60.json`.

| Señal | Fallan, de 60 | Sin medir |
|---|---|---|
| MediaPipe | 54 | 0 |
| Detección | 38 | 0 |
| Amplitud | 18 | 2 |
| Imagen, a ciegas | 9 | 0 |
| Temblor | 3 | 10 |
| Contactos | 0 | 26 |

- **El ojo sí distingue:** vi "distinta" 10 de los 15 controles (67 %) y 9 de las 60 (15 %). Los 75 juicios se guardaron antes de evaluar. Los 15 controles fallan la comprobación.
- **Buena parte de la cifra es error de MediaPipe al leer un dibujo.** En las 30 palabras donde lo medí, su error sobre una mano cuya posición se conoce tiene una mediana de 0,23 palmas en Woman y 0,17 en Man, y no ve la mano en el 26 % de los instantes. En **20 de las 30** pasa de 0,22 en algún avatar: ahí no pasaría ni una mano
  perfecta. Contado por avatar son 28 de 60 (47 %). La regla pide los dos avatares, así que vale la primera cuenta, y según lo escrito antes de medir la cifra mide sobre todo el instrumento.
- **Lo que no depende de MediaPipe:** 25 de las 60 (42 %) fallan también en amplitud, temblor o imagen. Las otras 33 fallan solo en MediaPipe o en detección. Ese 42 % lo calculé después de ver los datos: orienta, no reemplaza al 3,3 %.
- **Error mío al fijar el límite:** lo saqué del ruido de la referencia, que es de videos reales, sin medir antes el de leer un dibujo. No lo cambio después de ver el resultado. Qué hacer con las 58 y con las AMARILLA que no se comprobaron lo decide la persona (P-32).
- **Se rehace con** `ruido_mediapipe.ts` y `ruido_mediapipe.py`; los pasos están al inicio de cada uno.
- **Volver atrás:** borrar `comprobacion_60.json` y ejecutar `pnpm audit:states`.

**Listas.** `revision_p22.json` tiene 263 palabras: 79 con otro tramo de video, 58 de las 60 (las otras 2 ya estaban en el primer grupo), 60 comunes y 66 "por poco" (78 en total, con las 12 que ya estaban antes). La regla aparte de los clips cortados (P-24) activó 53 palabras: 3 están en ROJA y 50 en AMARILLA.

## D-I8-58 — Cómo se decide si cambia `contacto_cara` (P-30, 2026-12-24)

La persona aceptó corregir la medida, con condiciones. Esto se escribe antes de sortear, de mirar y de diseñar la medida nueva.

1. **Sorteo, con semilla fija:** entre las palabras que se ven (ROJA o AMARILLA) y en que `contacto_cara` se puede medir, las 20 que fallan y las 20 que pasan con el menor SHA-256 de `P30-40:<palabra>`. Ninguna se cambia por otra. Se mezclan por hash `P30-orden:<palabra>`.
2. **Qué se mira:** una lámina por palabra, solo con un número: ni la palabra, ni el estado, ni el resultado de la medida. Lleva hasta tres tramos en que la mano está sobre la cara en el video, los más largos, y por instante el video y cada avatar, de frente y de lado. No se abre `contacto_cara_visto.json`, que ya juzgó algunas.
3. **Qué se anota, por tramo:** en el video, si la mano toca la cara o la cabeza (sí, no, duda); en Woman y en Man, si la mano llega (sí, no), dando por contacto una separación menor que el grosor de un dedo. Las notas se guardan con commit antes de comparar.
4. **Qué es un defecto:** en algún tramo el video toca y un avatar no llega. **Falsa alarma:** la medida falla y no hay defecto. **Error no detectado:** hay defecto y la medida no falla; también si dice "no medible". Una palabra que depende solo de una duda sale de la cuenta y se informa.
5. **La medida nueva se diseña sin las 40:** con las otras palabras que T13 miró y con lo que dice ASL-LEX. Su regla y sus límites se escriben aquí antes de calcularla sobre las 40, y se calcula una sola vez.
6. **Se adopta solo si se cumple todo:** (a) menos falsas alarmas que la de hoy; (b) menos errores no detectados que la de hoy; (c) coincide en más palabras con las notas; (d) con el contacto quitado a propósito (la mano 6 cm más lejos de la cabeza) falla en el 90 % o más de una muestra de 24 palabras con
   contacto, en los dos avatares. Si una sola no se cumple, sigue la medida de hoy. Si la de hoy no deja ningún error sin detectar, (b) no se puede mejorar: tampoco se adopta y se le dice a la persona.
7. **Límite:** quien mira es Claude, que no domina ASL. El contacto se ve o no se ve; si la seña es correcta, no se juzga.

### La medida nueva, escrita antes de calcularla sobre las 40

Diseñada con las otras 455 palabras en que la mano pasa por la cara; en 79 T13 había anotado qué hace el video. Nada del movimiento distingue "toca" de "está delante": ni la duración, ni la velocidad, ni la profundidad de MediaPipe, ni el tamaño de la mano (el que más, acierta el 66 %). Lo que sí distingue es ASL-LEX: de las 48 "delante", ninguna es una seña de la cara.

1. **No se juzga** si ASL-LEX dice que la seña se hace en otro lugar: en el aire, en la otra mano, en el brazo o en el cuerpo. Si dice "cara", o si no conoce la palabra, se juzga como hoy.
2. **Qué se mide:** la distancia a la cabeza de la última falange de los dedos cuya yema está en el óvalo de la cara en el video (en ese cuadro, 3 antes o 3 después). Hoy vale cualquier parte de la mano, aunque lo que roce sea la muñeca y el pelo.
3. **El mentón de Woman cuenta como cabeza** (D-I8-51): la piel por encima del mentón que pesa entre la cabeza y el cuello.
4. **Sin cambios:** los tramos posibles, los 3 cuadros de margen, manda el peor tramo y el límite, 2,5 cm.
5. **Lo que se espera:** fuera de las 40, las fallas pasan de 80 a unas 73. No corrige las falsas alarmas de las palabras que ASL-LEX no conoce (28 de las 48).
6. **Contacto quitado a propósito:** 24 palabras de la cara con contacto según ASL-LEX, que pasen la medida nueva en los dos avatares, por hash `P30-control:<palabra>`; las yemas, 6 cm más lejos del centro de la cabeza.

### Resultado de D-I8-58: no se adopta, sigue la medida de hoy (2026-12-24)

De las 40 palabras, 34 están claras y 6 dependen de una duda. En las 34 hay 6 defectos. Se calculó una sola vez; los datos están en `contacto_40.json` y `contacto_40_resultado.json`.

| | Hoy | Corregida |
|---|---|---|
| Falsas alarmas | 10 | 9 |
| Errores no detectados | 1 | **4** |
| Coincide con lo visto | 23 de 34 | 21 de 34 |
| Contacto quitado a propósito | sin medir | Woman 24 de 24, Man **18 de 24** |

- **Solo cumple la primera condición de cuatro.** Con una bastaba para no adoptarla. `contacto_cara` no cambia y ningún estado cambia por P-30.
- **Dónde falla:** en TOAST y SUNSET, ASL-LEX pone la seña en otro lugar y la medida deja de juzgar un contacto que en el video se ve. En EAT, que yo vi sin contacto, da 1,6 cm en Woman y 0,1 cm en Man. TRINITY se le escapa a las dos. En Man, 6 de 24 siguen a menos de 2,5 cm con las yemas 6 cm más lejos. De EAT y de esas 6 no busqué la causa.
- **Lo que queda:** de las 15 palabras claras que la medida de hoy marca, 10 son falsas alarmas: conviene leer ese motivo como "revisar". No se prueba otra variante sobre las mismas 40: ya se conocen las respuestas.
- `apps/web/audit/contacto.ts` y `tools/audit/p30.mjs` quedan para rehacer la prueba; nada de la app ni del banco los usa.

## D-I8-59 — La zona del cuerpo decide también en Woman, y vale la del video si ASL-LEX no la conoce (P-31, 2026-12-24)

Escrito antes de medir. Lo decidió la persona; los límites de D-I8-53 no cambian (0,08 anchos de hombro y 2,5 cm).

1. **Woman usa la misma regla que Man:** `zona` y `contacto_cuerpo` deciden en los dos, donde ASL-LEX conoce el lugar. Las 29 de Woman que se salían pasan a ROJA.
2. **Zona provisional,** donde ASL-LEX no conoce la palabra o no es unánime: la del video. Es la que más cuadros ocupa entre cara, cuello, pecho y ninguna, contando las dos manos. En cada cuadro cuenta la zona con más puntos de la mano. Si gana "ninguna", no se juzga. Solo se miran los tramos de esa zona.
3. **Medida aparte, `zona_video`,** con el mismo límite y en los dos avatares, para poder contarla y quitarla sola. No se mide `contacto_cuerpo`: el video no dice si toca (D-I8-53, resultado).
4. **Riesgo conocido:** en una imagen plana, una mano en el aire delante del pecho parece estar en el pecho. Miro 12 de las que pasen a ROJA solo por `zona_video` (hash `P31-zona:<palabra>`) e informo cuántas son defectos de verdad. No cambia la decisión: es de la persona.
5. **Prueba con error a propósito:** la mano 0,85 más abajo hace fallar `zona` en 22 de 24 palabras, ahora en los dos avatares, y `zona_video` en 22 de 24 de las que ASL-LEX no conoce.
6. **Revisión:** la página añade un campo para anotar la zona correcta: cara, cuello, pecho, otra parte del cuerpo o en el aire.
7. **Volver atrás:** quitar `zona_video` de `medirZonas`, y para Woman volver a `informa`.

**Resultado de D-I8-59 (2026-12-24).** Medido con `pnpm audit:fidelity --todo`; ningún valor de las medidas anteriores cambió.

- **Woman:** 29 palabras fuera de la zona de ASL-LEX. Las 29 quedan ROJA: 17 ya lo eran y 12 eran AMARILLA.
- **`zona_video`:** falla en 24 palabras en Woman y 38 en Man. De las AMARILLA de antes, 29 fallan en ella y 18 solo en ella.
- **Las 12 que miré** (de esas 18): 7 son defectos de verdad (BLACK BERRY, HALFTIME, REFEREE, NIXON, PLAINS, OBAMA y FRIENDS: la mano queda en el pecho y en el video está junto a la barbilla). Las otras 5 no lo parecen (SKINNY, SORE THROAT, TARGET, D y HASHTAG). Siguen ROJA hasta que una persona anote la zona.
- **Error a propósito:** `zona` falla en 24 de 24 en Woman y 23 de 24 en Man; `zona_video`, en 24 de 24 en los dos.

## D-I8-60 — Señales independientes en todas las AMARILLA, y si MediaPipe sirve sobre el avatar (P-32, 2026-12-24)

Escrito antes de medir. Las 58 de `comprobacion_60.json` siguen ROJA.

1. **Señales sin MediaPipe, con los límites de D-I8-57:** contactos ≤ 2,5 cm (ya decidían); **amplitud** entre 0,81 y 1,21; **temblor** ≤ el del video + 0,02; en cada avatar. Se aplican a todas las palabras y la que falle es ROJA, con la causa "comprobación independiente". Lo que no se puede medir no cuenta en contra.
2. **Imagen a ciegas,** en todas las AMARILLA que pasen lo anterior. Son muchas más que 60, así que la lámina es más pequeña: por palabra, el video, Woman y Man en 4 instantes de la mano y 2 del cuerpo. Solo un número, mezcladas con 48 ROJA de control que fallan en forma, palma o lugar (hash `P32-control:<palabra>`; orden por `P32-orden:<palabra>`). Juicio: 0 igual, 1
   diferencias pequeñas, 2 distinta. **La que tenga un 2 es ROJA,** mientras siga con ese clip. Los juicios se guardan antes de abrir la mezcla. Si los controles no reciben más 2 que las demás, el ojo no distingue: la señal no se aplica y se dice.
3. **¿Sirve MediaPipe sobre el avatar?** En las 26 letras y en 60 palabras nuevas (hash `P32-mp:<palabra>`, sin las 30 ya medidas; 9 instantes), se comparan las yemas que lee en el dibujo con las del propio avatar, proyectadas con la misma cámara. **Es fiable si, en cada avatar y tanto en letras como en palabras,** ve la mano en el 90 % o más de las imágenes, el error mediano es ≤ 0,11 palmas y no
   más del 10 % pasa de 0,22. Si falla algo, `mediapipe` y `deteccion` quedan como dato informativo y no deciden más estados. Las 58 siguen ROJA igual, por decisión de la persona.
4. **Lista de revisión:** empieza por las 25 de las 60 que fallan sin contar MediaPipe; después, el orden de D-I8-57.
5. **Volver atrás:** quitar `independientes` en `estados.mjs`, o borrar `imagen_ciega.json`, y ejecutar `pnpm audit:states`.

**Resultado de D-I8-60 (2026-12-24).**

- **Estados:** de 440 ROJA, 1 445 AMARILLA y 31 deletreadas a **1 038, 847 y 31**. Cambian 598 palabras, todas de AMARILLA a ROJA, contando las de D-I8-59. Las 26 letras siguen AMARILLA.
- **Qué falló en las 1 445** (una palabra puede fallar en varias): recorrido 468 (441 solo en eso), imagen a ciegas 83 (solo se miró lo que pasaba lo demás), temblor 35 (21), zona del video 29 (18), zona de ASL-LEX 12 (6).
- **La imagen a ciegas distingue poco.** Los 48 controles reciben un 2 en 6 casos (12,5 %) y las 930 AMARILLA en 83 (8,9 %). La regla escrita pedía "más" y se cumple, así que se aplica; pero una diferencia así sale por azar una de cada cuatro veces (Fisher, una cola, p = 0,27). La regla debió pedir una diferencia mínima.
  Consecuencia: las 83 son sospechas mías, no defectos probados, y las 847 que quedan **no** están comprobadas por haber pasado esta mirada: de 48 que el banco da por malas, la mirada solo señaló 6.
- **MediaPipe no es fiable sobre el avatar.** Falla los tres límites en los cuatro grupos: letras Man 81 % de manos vistas, error mediano 0,142 y 33 % sobre 0,22; letras Woman 65 %, 0,188 y 47 %; palabras Man 63 %, 0,186 y 36 %; palabras Woman 58 %, 0,246 y 57 %. Queda como dato informativo (`mediapipe_avatar.json`). Las 58 siguen ROJA por decisión de la persona.
- **Revisión:** `revision_p22.json` empieza por las 25 que fallan sin contar MediaPipe.

## D-I8-61 — Cámara del zoom de manos: qué debe cumplir (T17, 2026-12-24)

Escrito antes de medir la cámara de hoy y de programar la nueva.

1. **Qué manos entran.** En un deletreo, la que seña. En una seña, cada mano que la seña usa: la que está a más de 10 cm de su sitio de reposo en el 30 % o más de sus cuadros. Se decide una vez por seña, no por cuadro, para que el cuadro no salte. En las palabras que ASL-LEX conoce informo cuántas veces coincide con su dato de una o dos manos; no es una puerta.
2. **Encuadre, puerta:** las cinco yemas y la muñeca de cada mano que entra, proyectadas con la cámara de ese cuadro, quedan dentro del cuadro en el **100 %** de los cuadros. Las yemas son las del banco (sobre la piel, `avatar.ts`), no las que calcula la cámara. Se mide en todas las letras y las palabras visibles, con Woman y Man, en las cinco vistas, parado en cada cuadro y reproduciendo a 0,25×, 1× y 1,5×, y con las formas de recuadro de la app: 0,65 (junto a la cámara), 0,93 (escritorio) y 1,2 (móvil).
3. **Vistas.** Front: desde delante de quien seña, a la altura de la mano. Palm y Back: sobre la normal de la palma y su contraria. Side: desde el lado del pulgar. Top: desde la punta de los dedos. Las cuatro últimas siguen la orientación de la mano que seña en cada cuadro. **Puerta:** en pausa, la dirección de la cámara y el eje de la mano medido aparte difieren 2° o menos.
4. **Movimiento manual.** Girar, acercar y desplazar se suman a la vista, que sigue a la mano. Al acercar o desplazar ya no se garantiza el encuadre: lo decide la persona. "Follow hand" lo borra y vuelve al encuadre automático en la misma vista.
5. **Fuera de Front el cuerpo se oculta** en Words, como ya ocurre en Spelling: la cámara quedaría dentro del tronco o detrás de él. El sitio de la seña respecto a la cara se mira en Front y en el cuerpo entero.
6. **H8:** si el GLB no trae `hand_left` y `hand_right`, la mano se recorta de la malla del cuerpo por sus pesos. No se cambia ningún GLB.
7. **No debe empeorar:** la segunda letra de una doble se sigue viendo correrse (0,25 palmas o más, D-I8-19) y el trazo de J y Z no se anula: en el recuadro conserva la mitad o más del recorrido que se veía antes.
8. **Volver atrás:** revertir los commits de T17. No cambia ningún clip, GLB ni manifiesto.

**Resultado de D-I8-61 (2026-12-24).** Medido con `node tools/audit/encuadre.mjs --completo` (`docs/audit/encuadre_zoom.json`): 2 003 señas (26 letras con cada mano y 1 951 clips), dos avatares, cinco vistas, tres formas de recuadro, en pausa y a tres velocidades.

- **Encuadre: cumple.** 0 de 64 347 120 cuadros con una yema o la muñeca fuera; el punto más alejado queda al 92,6 % del borde. La cámara anterior, medida igual y de frente, dejaba algo fuera en 4 663 981 de 12 869 424 (36 %), en 1 963 de las 2 003 señas.
- **Cómo se midió la reproducción:** los puntos entre dos poses se interpolan en línea recta, en vez de volver a mover el avatar. La E2E lo comprueba en la app real, con menos señas.
- **Vistas: cumple** en pausa. En el banco la diferencia es 0° porque usa la misma fórmula para los ejes de la mano; la comprobación aparte es la E2E, que la calcula por su cuenta desde los huesos (2° o menos).
- **Trazo de J y Z:** conserva entre el 85 % y el 93 % del recorrido que se veía en el recuadro (se pedía la mitad o más).
- **Letras dobles: falló a la primera y se corrigió.** En Man la LL se corría 0,09 palmas, porque la cámara perseguía a una mano que llena el cuadro. Ahora el cuadro reserva desde la primera letra el sitio de la última: 0,295 palmas o más. El límite (0,25) no cambió.
- **Una o dos manos:** 642 señas con una y 1 309 con dos. De las 855 que ASL-LEX conoce, coincide en 715 (84 %). En 108 la app enseña dos manos y ASL-LEX dice una; en 32 pasa al revés, y ahí puede faltar una mano en el zoom (GERMANY, CABINET, TRUCK, JUDGE…). Sigue a la vista en el cuerpo entero. Queda en P-33.
- **La mano se ve algo más pequeña de frente:** ocupa el 44 % del alto en vez del 56 %, porque ahora entran las dos manos cuando la seña las usa.

## D-I8-62 — Comparador con el video, material privado y memoria: qué deben cumplir (T18, 2026-12-24)

Escrito antes de medir la memoria de hoy y de programar el comparador.

1. **Un solo reloj.** El video no se reproduce por su cuenta: sus cuadros se decodifican al abrirlo y, en cada dibujo, el mismo instante de la línea de tiempo elige el cuadro del video y la pose del cuerpo y del zoom. **Puerta:** en cada cuadro dibujado, el video y el avatar difieren **1 cuadro o menos** (a 30 por segundo), en pausa, paso a paso, al arrastrar la
   posición, al repetir en bucle y a 0,25×, 1× y 1,5×, en Woman y Man. Se mide en la app con un video sintético que lleva su número de cuadro dibujado: el número se lee de los píxeles del lienzo, y el cuadro del avatar, de la posición de sus huesos comparada con la que tiene en pausa en cada cuadro. No se usa ningún contador del reproductor.
2. **El cuadro correcto.** El cuadro `k` del comparador es el mismo del que salieron los landmarks del cuadro `k` del clip. **Puerta:** en 120 palabras al azar (hash `T18-video:<palabra>`), más todas las de códec distinto de H.264 o de fps distinto de 29,97 y 30, la imagen del comparador se parece más a ese cuadro, extraído aparte con ffmpeg, que a cualquiera de los 3 de antes y
   los 3 de después, en 5 instantes por palabra. Dos cuadros iguales entre sí (video quieto) no cuentan en contra.
3. **Material privado (P-02).** Los clips siguen en el build local. **Puerta:** (a) ningún video en ningún build, tampoco nombres ni rutas de archivos de video en el código; (b) el build para publicar no lleva nada que git ignore; (c) con `--lan`, todo lo que cuelga de `/avatars/private/`, clips y videos, responde 404 en la dirección de la red, también con rutas disfrazadas
   (`%2e`, `//`, mayúsculas) y con `Host: localhost`; (d) lo mismo en los servidores de Vite si se abren a la red; (e) en `https://localhost` siguen disponibles.
4. **Memoria.** Se abren y cierran 30 señas distintas en Words, con el comparador abierto en cada una, con basura recogida antes de cada lectura. **Puerta:** la media de las señas 21 a 30 no pasa de la media de las señas 6 a 15 en más de un 10 % ni en memoria de JavaScript ni en la de los procesos de dibujo (página y GPU), y nunca quedan más lienzos 3D vivos que los de la
   seña abierta (2). Se mide igual antes de cambiar nada, sin comparador, para saber de dónde se parte.
5. **Fps.** Con GPU, a 1280 × 900: mediana de 30 o más por avatar con los dos lienzos, y abrir el comparador no la baja más de un 10 %. Si la GPU está ocupada por otro proceso, se mide sin ella, se dice y la cifra con GPU queda pendiente.
6. **Primero el avatar.** El video empieza cerrado y se abre con un botón, para no condicionar el juicio (rutina, Fase 7). Sin video en la máquina no hay botón.
7. **Volver atrás:** revertir los commits de T18. No cambia ningún clip, GLB ni manifiesto.

**Resultado de D-I8-62 (2026-12-24).** Se cumplen los puntos 1 a 4 y el 6. Del 5 falta la cifra con GPU.

| Punto | Resultado |
|---|---|
| 1. Un solo reloj | **Cumple.** Diferencia de 1 cuadro o menos en todos los dibujos: en pausa coincide exactamente en los 44 cuadros, y también se mantiene paso a paso, al arrastrar, en bucle y a 0,25×, 1× y 1,5×, en Woman y Man, con los GLB activos y los públicos (`e2e/compare.spec.ts`). Retrasando el video 2 cuadros a propósito, la prueba falla y mide −2. |
| 2. Cuadro correcto | **Cumple.** 147 palabras y 735 cuadros, ninguno mal (`comparador_video.json`): 120 H.264, 26 AV1 y 1 VP9. Las 1 950 palabras con clip de video tienen su video. ffmpeg y OpenCV cuentan igual en 25 de 25. |
| 3. Material privado | **Cumple.** `tools/audit/puertas.mjs`: 366 de 366 peticiones responden como deben. Con el código anterior detecta 235 fugas. El build para publicar (`pnpm build:public`) no lleva nada que git ignore, y ningún build lleva videos ni sus nombres. |
| 4. Memoria | **Cumple en la medición final**, sobre el build y con el video abierto en las 30 señas. Avatares activos: JavaScript +3,5 % y procesos +4,7 %. Públicos: +7,8 % y +0,8 %. Nunca más de 2 lienzos 3D vivos. Tras 150 señas, los procesos quedan en +2,7 %. |
| 5. Fps | **Sin GPU:** 7 a 10 por segundo, casi igual con el video abierto (7,5 a 8,6). **Con GPU: sin medir**; cada vez que la miré la usaba otro programa (P-35). |
| 6. Primero el avatar | **Cumple.** Empieza cerrado y no pide el video hasta abrirlo. Sin video no hay botón. |

- **Una medición de memoria no cumplió.** Una corrida intermedia dio +13,8 % en los procesos. Era contra el servidor de desarrollo y con la máquina muy cargada. No se repitió en las tres siguientes, y no sé la causa exacta.
- **El proceso de la GPU sí crece algo** cuando se dibuja sin GPU: unos 0,25 MB por seña, de 160 a 195 MB en 150 señas. Con el código anterior pasaba igual (229 a 267 MB en 75). El límite se aplica a la suma de página y GPU, como estaba escrito.
- **Un cambio en el método del punto 2, hecho después de ver un fallo.** EQUAL, cuadro 59, parecía el cuadro anterior con imágenes de 96 px: el video está casi quieto (0,56 niveles de 255 entre los dos). Ahora los cuadros dudosos se repiten a 640×360 con el mismo límite, y ese resultado vale. Es el único que se repitió.

## D-I8-63 — Modo supervisión: datos, permisos y caducidad (T19, 2026-12-24)

Escrito antes de programar.

1. **Dónde.** Tablas nuevas en la base local de la API (`apps/api/var/signseal.db`, fuera de git). El formato es `signseal-review/1`, en `packages/contracts/schemas/`, y es la única definición: la API valida con ese archivo y de él salen los tipos de TypeScript.
2. **Acceso.** Sin `SIGNSEAL_REVIEW_KEY`, toda la ruta `/api/v1/review` responde 404, como si no existiera. Con el modo encendido y la clave ausente o mala, 403, siempre con el mismo mensaje. Con `--lan` no se sirve ni con la clave (rutina, §9: revisar desde la red pide aprobación).
3. **Quién hace qué.** Por la API, con la clave, habla la persona: escribe, responde, reabre y cierra. Claude usa `pnpm review`, que lee la base sin clave, y solo puede preguntar, empezar y dejar lista. **Nada fuera de la API pasa una ficha a `resolved` ni crea una aprobación.** Un seudónimo separa lo de cada quien (editar y borrar solo lo propio);
   evita errores, no suplantaciones, porque la clave es una.
4. **Ciclo.** `open → question / in progress → ready for re-review → resolved`, o `reopened`. Cualquier otro paso responde 409. Cada cambio queda en el historial con fecha y autor. Importar un historial con un paso imposible se rechaza entero.
5. **Texto.** Se guarda como dato. Hasta 4 000 caracteres, sin caracteres de control, que en la terminal podrían esconder o cambiar lo que se lee.
6. **Qué hash.** El del clip es el del banco, entero: el archivo `.f16`, o el JSON de la letra. Se añade el de cómo se reproduce (fps, contactos y pasos de limpieza), porque dos entradas con el mismo `.f16` pueden verse distintas. Los hashes vigentes los calcula la API leyendo los archivos que se sirven. **Puerta:** coinciden con los de `fidelidad_medida.json` en las 26 letras y las 1 951 palabras.
7. **Aprobar.** Una aprobación cuenta si coinciden clip, reproducción y GLB, si es el último juicio de esa seña con ese avatar y si no hay correcciones sin cerrar. La seña queda aprobada cuando lo está con Woman y con Man, porque el aviso que se quitaría es uno solo. Es VALIDADA si quien aprobó con cada avatar declara dominio de ASL y VERDE si no. Se guarda solo ese sí o no, sin preguntar si la persona es sorda.
8. **Caducar.** Se calcula al leer, así que no depende de que alguien ejecute algo. Si un hash cambia, la seña sale de aprobada, vuelve a la cola con su historial y su estado máximo es AMARILLA. Si se vuelve a los archivos de antes, la aprobación vuelve a valer.
9. **Respaldo.** Exportar e importar en una base vacía devuelve lo mismo. Importar dos veces no cambia nada. Si una ficha difiere, gana la modificada después. Borrar quita el texto y deja solo que existió; no vuelve sola, pero importar un respaldo la recupera.
10. **Volver atrás:** quitar la clave apaga el modo. Los commits `T19:` se pueden revertir; las tablas sobrantes no molestan a la versión anterior.

**Resultado de D-I8-63 (2026-12-24).** Se cumplen los diez puntos.

| Punto | Resultado |
|---|---|
| 2. Acceso | Con la clave ausente, vacía o mala, 14 peticiones distintas dan 403 con el mismo mensaje, también con un cuerpo roto. Sin clave configurada, la respuesta es igual a la de una ruta que no existe. Por la red, `puertas.mjs`: 474 de 474; con el código anterior fallan 58 |
| 3 y 4. Papeles y ciclo | Los 36 cruces de estado y acción responden lo que dice el punto 4. La terminal no tiene órdenes para cerrar, aprobar ni importar |
| 6. Hash | Coincide con el banco en las 26 letras, las 1 951 palabras y los dos GLB. Se comparan los 12 caracteres que guarda el banco |
| 7 y 8. Aprobar y caducar | Siete cambios distintos caducan una aprobación, y al deshacerlos vuelve a valer. Cambiar un GLB caduca solo ese avatar; cambiar una seña no toca las demás |
| 9. Respaldo | Ida y vuelta idéntica; repetir no cambia nada; once historiales imposibles se rechazan enteros |

- **Las pruebas se probaron:** quité a propósito 16 reglas del código, una por una. Detectaron 15. La que faltaba (un historial con saltos) tiene ahora dos casos.
- **Lo que un hash no ve (P-39):** si cambia el código que mueve o dibuja al avatar, la seña puede verse distinta con los mismos archivos, y la aprobación no caduca.

## D-I8-64 — Modo supervisión: pantalla `/review` y ciclo de corrección (T20, 2026-12-24)

Escrito antes de programar.

1. **Quién la ve.** La ruta no sale en el menú. Con el modo apagado o por la red muestra "Page not found", como cualquier ruta que no existe. Encendido, pide la clave, un seudónimo y si la persona domina ASL (sí o no). La clave se guarda solo en la pestaña; lo demás, en este navegador. No usa la cámara.
2. **Sin condicionar.** Al abrir cada seña se ve solo el avatar. El video aparece con un botón, y se cierra al pasar a otra.
3. **Orden y avance.** Por defecto, "To review": ROJAS, AMARILLAS y el resto. Cuentan como revisadas las aprobadas con los dos avatares, las que están en corrección y las "Not sure". Una que cambió después de aprobarse o que espera a la persona no cuenta.
   Las palabras que la app deletrea y los títulos no salen: no tienen seña que revisar.
4. **Qué se adjunta solo.** Seña, avatar, cuadro en pausa (o tramo), velocidad, espejo, vista del zoom y los hashes. **El hash es el de los bytes que recibió el navegador,** no el que dice la API. Si no coinciden, la página avisa y no deja aprobar ni cerrar: lo que se ve no es lo que se sirve.
5. **Guardado.** Una corrección se guarda sola como mucho 1 s después de dejar de escribir, y al salir. Si la API no responde, el texto no se pierde: queda en este navegador, la pantalla dice "Not saved" y se puede reintentar. Nunca dice "Saved" sin respuesta de la API.
6. **Ciclo.** La persona responde preguntas, da por arreglada una corrección o la reabre con un texto. Ve qué se cambió y los hashes de antes y después. Dar por arreglada una corrección no aprueba la seña: son dos decisiones. No se aprueba con un avatar que tiene una corrección sin cerrar.
7. **Teclado.** Todo se puede hacer sin ratón. Los atajos de una letra se pueden apagar (WCAG 2.1.4) y no actúan mientras se escribe.
8. **De la revisión a la app.** `pnpm review approvals` copia las aprobaciones vigentes a `docs/audit/aprobaciones.json`, sin textos ni seudónimos, y vuelve a calcular los estados. `estados.mjs` da VERDE o VALIDADA **solo** si ahí está la seña con el mismo clip y los mismos GLB que midió el banco; si no, decide lo automático, como mucho AMARILLA.
   Deja de valer escribir una VERDE a mano en `fidelity.json`: no llevaba hash y no caducaba. La orden no aprueba nada: solo copia lo que la persona aprobó. El aviso "not yet validated by a Deaf signer" de Words se quita solo en una VALIDADA.
9. **Puerta.** E2E del ciclo completo con la API de prueba y una copia de los clips: escribir una corrección, exportarla, cambiar el clip, volver a mirarla, cerrarla y aprobarla con los dos avatares; después cambiar otra vez el clip y comprobar que la aprobación caduca y la seña vuelve a la cola. Los pasos de quien corrige se dan con `pnpm review`, como en la realidad.
   Accesibilidad: axe (WCAG 2.2 AA) sin faltas en cada pantalla del modo, y un recorrido solo con teclado.
10. **Volver atrás:** revertir los commits `T20:`. Las fichas guardadas siguen sirviendo.

**Resultado de D-I8-64 (2026-12-24).** Se cumplen los diez puntos con una persona simulada. La prueba piloto con una de verdad es P-41.

| Punto | Resultado |
|---|---|
| 1. Quién la ve | Sin clave, solo el formulario; con el modo apagado, "Page not found". La clave no queda en `localStorage` |
| 3. Orden y avance | 26 letras y 1 885 palabras (1 916 menos las 31 que se deletrean) |
| 4. Hashes | Lo que calcula el navegador coincide con la API en letras quietas y con movimiento, y en palabras con contactos, pasos de limpieza y clip sin ajustar. Con otro clip o con los avatares públicos, no deja aprobar |
| 5. Guardado | Con la API caída dice "Not saved", conserva el texto al recargar y crea una sola ficha. Lo último que se escribió llega aunque se salga de la página |
| 8. A la app | Una aprobación cambia solo el estado de su seña. Con otro clip u otro GLB, vuelve el automático. Hoy: 0 aprobaciones y ningún estado cambió |
| 9. Puerta | El ciclo completo pasa en 60 s. axe sin faltas en 8 pantallas del modo, una en tamaño de teléfono |

- **Las pruebas se probaron:** al quitar la comparación del clip y la excepción de los atajos al escribir, fallaron las dos pruebas que debían.
- **Cambios sobre lo previsto:** las señas que se abren siguen en la lista aunque dejen de cumplir el filtro, para que "Previous" vuelva a la recién juzgada. El reproductor no enseña ahí "Low accuracy" ni "Not reviewed yet"; el primero sí sale en la lista.

## D-I8-65 — Fluidez con la tarjeta gráfica y memoria repetida: criterio (P-35, 2026-12-25)

Escrito antes de medir, por decisión de la persona. Sustituye el punto 5 de D-I8-62.

1. **Fluidez.** Con cuerpo, zoom y video a la vez, en cada caso: **mediana de 30 cuadros por segundo o más, y el 95 % de los cuadros en 50 ms o menos.** Tienen que cumplir los 6 casos: Woman y Man, con una letra (J, que se mueve), una palabra de una mano (MOTHER) y una de dos (HOUSE).
2. **Cómo.** Build de producción, ventana de 1280 × 900, velocidad 1×, en bucle, 3 tomas de 5 s por caso; cuentan todos los cuadros de las 3 juntas. Un cuadro solo cuenta como dibujado si los dos lienzos 3D dibujaron en él; el intervalo es el que hay entre dos cuadros así. El video debe estar abierto y cambiando.
3. **Tarjeta real.** El navegador debe nombrar la tarjeta; con SwiftShader o llvmpipe la medición no vale. Antes y después se mira qué más la usa: si otro programa la ocupa (10 % o más), se detiene la medición y se avisa, sin parar nada ajeno.
4. **Si no cumple:** se mide cuánto tardan el cuerpo, el zoom y el video por separado y se propone una mejora, sin implementarla.
5. **Memoria.** La prueba de 30 señas de D-I8-62 (avatares activos, video abierto, build de producción), 5 veces seguidas, cada una en un navegador nuevo y con el equipo sin carga. Se informan las 5. El límite no cambia: 10 % en JavaScript y en procesos, y 2 lienzos 3D. Si una lo supera, se busca la causa.

**Resultado de D-I8-65 (2026-12-25). Cumple todo.** Datos: `fluidez_gpu.json` y `memoria_5.json`.

- **Tarjeta:** el navegador dibujó con la NVIDIA GeForce RTX 5060 Ti (ANGLE sobre OpenGL). Otros programas la usaban al 0,4 % antes y después.
- **Fluidez:** los 6 casos dan mediana de 60 cuadros por segundo, 95 % en 16,7 ms y ningún cuadro por encima de 50 ms, en unos 900 cuadros por caso. 60 es el tope del navegador en esta prueba, no el de la tarjeta.
- **Qué consume cada parte** (mediana por cuadro, de 16,7 ms disponibles): el cuerpo, de 0,05 a 0,17 ms de tarjeta; el zoom, de 0,13 a 0,20; el video, 0,04 ms o menos de procesador; todo el bucle en el procesador, de 0,5 a 0,8. En esa pasada aparte, que mide más cosas y estorba, hubo un cuadro de 100 ms en MOTHER con Woman.
- **La medida se probó:** retrasando a propósito 80 ms uno de cada 10 cuadros, los 6 casos dan "NO CUMPLE" (95 % en 66,7 ms).
- **Memoria, 5 corridas:** JavaScript +3,6 · +3,6 · +3,5 · +3,6 · +3,6 %; procesos −2,0 · −2,6 · −2,5 · −2,4 · −2,9 %; siempre 2 lienzos 3D y 30 de 30 señas con video. Ninguna supera el límite. El equipo empezó con carga de 1,4 de 12; la de 3 a 6 de las siguientes incluye la que deja la propia prueba.
- **El +13,8 % de T18 no volvió a salir.** Fue contra el servidor de desarrollo y con la máquina cargada, y esa situación no se repitió aquí: su causa sigue sin conocerse.
- **No cubierto:** otras tarjetas, teléfonos y pantallas de más de 60 Hz. El navegador de la prueba no abre ventana; usa la misma tarjeta, pero no pasa por el escritorio. La memoria se midió sin tarjeta, como en D-I8-62. JavaScript sube unos 0,3 MB por seña en las 30; no se midió aquí una sesión más larga.

## D-I8-66 — Auditoría de los avatares: qué se mide y cómo se da la prioridad (T15, 2026-12-25)

Escrito antes de programar las medidas y de dibujar la matriz. Ya se conocían la topología de T05 (`geometria.json`), las membranas de Woman (T07 y T08), la ranura de la U y la B (P-12), la asimetría del esqueleto (P-18) y el resultado del validador de Khronos (0 errores y 4 avisos por GLB).

1. **Qué.** Los dos GLB activos, solo lectura: `avatar_asl_mujer.glb` `660a4cf7…3587` y `avatar_asl_hombre.glb` `53e16950…4a26a`. Al terminar se comprueba que su SHA-256 no cambió.
2. **Matriz.** 26 letras × Woman y Man × 4 vistas (frente, lado, palma, dorso), con la cámara, las luces, el contorno y la mano suelta del zoom de la app. J y Z, a la mitad del trazo. Se miran todas las imágenes.
3. **Poses extremas.** Puño (S), pinza (F), dedos cruzados (R), mano abierta (5), muñeca a 80° de flexión, 70° de extensión, 35° y −20° de lado, giro del antebrazo a ±80°, brazo levantado por encima de la cabeza, codo muy doblado, brazo cruzado delante del pecho, mano en el mentón, la mejilla y la frente; y en la cara, ojos cerrados y boca abierta. Se ven de frente,
   a ±45°, de lado y desde atrás, porque la cámara del cuerpo gira entera.
4. **Medidas:**

   | Medida | Cómo | Cuenta como defecto |
   |---|---|---|
   | Revés a la vista | Se pinta cada triángulo según qué cara enseña. Si se ve el revés, hay un hueco o un triángulo dado vuelta | Mancha de 25 píxeles juntos o más, en una imagen de 640 × 640 |
   | Piel estirada | La de T05: arista de más de 8 mm y más de 3 veces su largo en reposo | 1 triángulo o más, si se ve |
   | Articulación hundida | Distancia del dorso de la articulación a su centro, entre la del reposo: nudillo, media y última de cada dedo, muñeca y codo | Menos de 0,75. Menos de 0,60 es grave |
   | Dedos que se atraviesan | `atraviesa`, el límite de siempre (D-I8-13) | Más del límite |
   | Dedos que no cierran | `cierre` en S y A, el límite de siempre | Más de 0,17 palmas |
   | Ranura en la base | `ranura` desde el nudillo, en U y B | Más de 0,04 palmas |
   | Simetría | Largo de cada hueso, izquierda contra derecha | Más del 2 % |

5. **Bordes abiertos.** Cada contorno se clasifica por dónde está y por si alguna imagen enseña el revés por ahí. Uno que nunca se ve (piel bajo la ropa, cuello, pestañas) no es un defecto.
6. **Cuánto pasa de verdad.** Las poses extremas no dicen si importa. En 200 palabras al azar (hash `T15:<palabra>`), 6 cuadros de cada una, se mide piel estirada y articulación hundida en los dos avatares.
7. **La medida se prueba.** Con un triángulo grande dado vuelta, un parche quitado y los pesos de un nudillo cambiados a propósito, cada medida debe notar el suyo.
8. **Prioridad:** **alta**, si se ve de frente o en el zoom, a tamaño normal, en una letra o en una palabra corriente, y estorba para leer la mano o parece un error. **Media**, si se ve al girar la cámara o en pocas señas, sin cambiar la forma. **Baja**, si solo se ve muy de cerca o en poses que la app no usa, o si es técnico y no se ve.
9. **Presupuesto, fijado antes de T16.** El de la especificación sigue siendo el techo: 15 MB, 60 000 triángulos, texturas de 2 048 píxeles, 8 materiales y 12 dibujos por cuadro. Para los `*_i8.glb` se pide además: **6 MB o menos** cada uno, **no más de 60 000 triángulos en Man ni de 56 000 en Woman**, **6 500 o menos por mano**, 4 huesos por vértice, y los mismos nombres de
   huesos, de `hand_left` y `hand_right`, y de las 52 expresiones.
10. **Nada se corrige en T15.** Las imágenes quedan en `tools/audit/out/t15/`, fuera de git, porque los GLB tampoco están en git. El informe dice con qué orden se rehacen.

**Resultado de D-I8-66 (2026-12-25).** 17 defectos: 8 altos, 5 medios y 4 bajos, en `05_AVATARES.md`; los números, en `avatares_t15.json`. Los dos GLB siguen con el mismo SHA-256.

- **Cumplen:** `atraviesa` (0,036), `cierre` en S y A (0,151), la ranura de U y B (0,028) y el presupuesto. La simetría cumple en Woman, y en Man no (5 %).
- **No cumplen:** piel estirada en Woman (25 de 26 letras; en Man, ninguna), muñeca hundida en los dos, y revés a la vista en 92 de 104 imágenes de Woman y 42 de 104 de Man.
- **No previsto:** la muñeca se hunde por el giro (relación de −0,89 y −0,86), no por el doblez (−0,15).
- **Cambios después de fijar los criterios, ninguno en un límite:** se añadió el giro de la muñeca y el ensayo de repartirlo. El anillo del codo se ensanchó, porque en Woman solo tenía 2 puntos; eso baja el de Man unas 4 centésimas, así que el codo es orientativo y no cuenta contra 0,60. Las manos vistas por detrás se dibujan a cuerpo entero, porque la cámara quedaba dentro del cuerpo.

## D-I8-67 — Avatares candidatos: qué se corrige, cómo y cuándo se acepta (T16, 2026-12-25)

Escrito antes de construir el candidato. Ya se conocían las medidas de T15 (`avatares_t15.json`), incluido el ensayo de repartir el giro.

1. **Cómo.** Un paso más de la construcción, `tools/avatars/avatar_i8.py`, lee el GLB activo y escribe `avatar_asl_*_i8.glb`. No se vuelve a correr la cadena desde Blender: rehacer la cabeza y las texturas cambiaría partes que están bien. El script va a git, porque no lleva datos de los avatares; los GLB no.
2. **Qué,** por el orden de T15: pesos de la mano de Woman (01 y 02), puntas y uñas (03), boca de la manga (04), unión de la mano y la manga (05), giro de la muñeca (06), mentón de Man (07), cuello de Woman (09); y si no empeoran nada, restos de pelo (11), huecos bajo el brazo (10), luces (17), tamaño de la mano de Man (14) y ranura de la U (16). Cada paso se puede apagar por separado.
3. **El giro viaja con el GLB.** El candidato lleva una marca (`extras`) y el controlador reparte el giro solo si la encuentra. Los activos no la llevan, así que no cambian. No se añaden huesos (D-I8-66). Las luces, igual.
4. **Se acepta si no empeora ninguna medida**, comparado con el activo y con el mismo código:

   | Medida | Regla |
   |---|---|
   | Banco completo (`audit:fidelity --todo`), por avatar | Ninguna letra ni palabra sin fallas pasa a tener una, y ninguna medida falla en más señas que hoy |
   | Piel estirada, en 26 letras y 200 palabras | Igual o menos en cada letra; en Woman, menos de 10 en todas |
   | Revés a la vista, 104 imágenes por avatar | Menos imágenes y menos de 500 píxeles en todas |
   | Muñeca bajo 0,75 y bajo 0,60, en 200 palabras | Menos palabras |
   | Las demás articulaciones: peor valor y cuántas bajo 0,60 | No bajan más de 0,02, y no hay más bajo 0,60. **Vale también para el codo**, aunque su cifra sea orientativa |
   | Salto de un cuadro al siguiente en el giro de la manga | No más de 30° sobre el que ya hace la mano |
   | `atraviesa`, `cierre` y `ranura` | Dentro de sus límites de siempre |
   | Encuadre y deletreo | 0 cuadros con algo fuera; las mismas líneas que hoy |
   | Khronos | 0 errores y no más avisos |
   | Presupuesto y nombres | Los de D-I8-66, punto 9 |

5. **Reparto del giro.** Se prueban 0,5, 0,4 y 0,3 del giro, y uno que reparte lo que haya entre el codo y la muñeca. Se elige el que deje menos muñecas hundidas **entre los que cumplen la regla del codo**. Cerca de ±180° el reparto tiene que apagarse, porque ahí el signo del giro salta.
6. **Las imágenes mandan.** Se miran la matriz completa y las 16 láminas, antes y después con la misma cámara. Si un paso cumple los números y se ve peor, se apaga.
7. **El paso que no cumple se quita del candidato** y queda anotado; los límites no se mueven.
8. **El activo no cambia:** mismos SHA-256, y sin `?activos=i8` la app pide los de siempre. Una prueba lo comprueba.

**Resultado (2026-12-25).** En el primer intento, los candidatos cumplían todos los puntos menos uno (resuelto después en D-I8-68): en Woman, PHARMACIST empezaba a fallar (`contacto_manos` pasa de 24,7 a 28,1 mm, con límite 25). Tabla completa en `05_AVATARES.md`, "Candidatos de T16"; números en `avatares_t16.json`.

- **El reparto del giro (puntos 3 y 5) se descartó.** Ninguno cumplió la regla del codo (el peor bajaba de 0,46 a 0,38 en Woman y de 0,41 a 0,34 en Man) ni la del salto de la manga (hasta 59–99°, con límite 30). En su lugar, la muñeca se adelgaza dentro de un puño nuevo. El controlador no cambió, y en 200 palabras ninguna muñeca visible baja de 0,75.
- **PHARMACIST no se arregla quitando un paso.** La causan por separado la mano nueva y la unión nueva, que son las que corrigen los defectos 01, 02, 05 y 06. El activo pasaba porque la palma seguía en parte al antebrazo. El punto 7 pedía quitar el paso que no cumple. No lo hice, porque volverían 106 muñecas hundidas y 85 palabras con la piel estirada; decide la persona (P-47).
- **Cambiado por las medidas, sin mover ningún límite:** el volumen y el punto más bajo de la barba (YEAR e INTERNET), los pesos entre meñique y anular (la base del meñique bajaba 0,035), el largo del paso dentro del puño (Man tenía piel estirada en 33 palabras).
- **Cambiado por las imágenes:** la luz trasera, que hacía brillar la camisa, y el cuello de Man, que acababa en picos.
- **Zoom con los avatares públicos (H8).** La E2E completa dio una falla en `zoom.spec.ts`: el índice de Man público salía del cuadro (1,019, con límite 1) en la palabra CAT. Con el código anterior a T16 falla igual. La cámara estaba bien (la yema real cae en 0,845): la prueba prolongaba la falange media y no contaba que la última estaba doblada. Ahora sigue la última falange hasta donde acaba la piel, y nunca con un dedo más corto que antes. El límite no cambió, y la prueba sigue fallando si se estropea el encuadre a propósito (hasta 1,33).

## D-I8-68 — PHARMACIST: las manos se juntan, para que el candidato no pierda ningún contacto (T16, segundo intento, 2026-12-25)

Escrito antes de medir el clip nuevo. Ya se sabía lo de P-47 y tres cosas más, vistas hoy:

- **La medida es correcta.** El banco toma uno de cada tres vértices. Medido de piel a piel da lo mismo: Woman pasa de 24,7 a 27,5 mm. No es ruido.
- **El contacto existe.** En el video, el dedo medio derecho se apoya en la palma izquierda (la parte de MEDICINE). En Woman las manos quedan separadas a la vista, **también en el avatar activo**: pasaba el límite de 25 mm por 0,3 mm, sin tocarse.
- **Ya hay un paso para esto:** `hands` (D-I8-39), que lleva las dos manos a tocarse en la piel de cada avatar. PHARMACIST no entró en aquella vuelta porque solo entraban las que fallaban.

1. **Qué se prueba:** solo PHARMACIST, con el procedimiento de siempre (`lotes.mjs`, lote 232, `"ajuste": 7`). Se enciende `hands`. El archivo del clip, los dedos y el contacto con la cara no cambian. Los GLB tampoco.
2. **Se activa si cumple todo:**
   - con los **candidatos**, la regla completa de los lotes (D-I8-28, 31, 32 y 33);
   - con los **activos**, que son los que se ven hoy, no pierde ninguna medida ni da ningún otro motivo de rechazo, y las manos de Woman quedan más cerca. La única parte que no se aplica es "la forma mejora un 20 %": con los activos hoy no falla nada, así que no hay falla que ganar, y este paso no toca la forma;
   - con los activos, el criterio por palabra de D-I8-48, igual que en T13 y T14. El juicio a ciegas se guarda antes de ver los números;
   - a la vista, en los cuatro avatares y de lado: las manos se tocan donde se tocan en el video, no se atraviesan y la muñeca no se tuerce.
3. **Un solo intento.** Si no cumple, PHARMACIST se queda como está y T16 sigue PARCIAL.
4. **Después** se repite entera la comparación de D-I8-67, con el catálogo ya cambiado, y se comprueba que ninguna otra seña cambió.
5. **Qué demuestra y qué no.** Si T16 cumple, es porque la seña se corrigió para los dos avatares, no porque el GLB cambiara: con el clip de antes, PHARMACIST seguiría fallando en el candidato.
6. **Volver atrás:** en `activos.json`, apuntar `pharmacist` a `palabras/ajustadas_antes.json`.

**Resultado (2026-12-25): cumple y está activada** (lote 232). El archivo del clip es el mismo, byte a byte (`8aea06110705`).

| | Woman activo | Woman candidato | Man activo | Man candidato |
|---|---|---|---|---|
| Distancia entre las manos, antes → ahora (piel con piel) | 24,7 → 0 mm | 27,5 → 0 mm | 0,1 → 0 mm | 0 → 0 mm |
| Lo que más se mete una en la otra | 0 → 3,6 mm | 0 → 4,2 mm | 1,4 → 5,7 mm | 3,6 → 6,2 mm |

- **Regla de los lotes:** con los candidatos cumple entera; con los activos solo dio el motivo previsto en el punto 2.
- **D-I8-48, con los activos:** MediaPipe baja 0,029 palmas de media (Woman sube 0,011; Man baja 0,068), la detección y los contactos mejoran, y recorrido y temblor quedan igual. A ciegas preferí la nueva, pero ese juicio vale poco: sabía que la nueva acerca las manos. No decide, porque MediaPipe basta para cumplir.
- **A la vista,** tres ángulos y dos momentos: en Woman las manos dejan de estar separadas. Las yemas se apoyan en el borde de la palma y se hunden unos milímetros en 2 a 4 cuadros; no se cruzan.
- **Lo que no arregla:** en la primera parte, la yema del medio derecho sigue lejos de la palma izquierda, que es el contacto propio de MEDICINE. Woman queda igual (69 → 70 mm) y **Man se aleja** (53 → 80 mm). En la repetición, Woman se acerca (45 → 18 mm) y Man casi no cambia (17 → 20 mm). El paso junta los puntos más cercanos en la imagen, no ese dedo. PHARMACIST sigue ROJA por el tamaño de su recorrido.
- **D-I8-67, repetida entera:** ninguna letra ni palabra visible empieza a fallar ni suma otra falla con los candidatos, y ninguna medida falla en más señas. En los activos solo cambió PHARMACIST.
- **Se repite con** `node tools/audit/cargador.mjs candidato.ts manos pharmacist`.

## D-I8-69 — Se activan los avatares de T16 (2026-12-25)

**Decidió la persona** (P-46), tras ver en la F de Woman la aleta entre los dedos (defecto 01 de T15). Escrito antes de volver a medir.

1. **Cómo.** Cambian los nombres a los que apunta la app (`ASL_MODELS`, `review_assets.py`, el banco, `smoke.mjs` y las E2E). Ningún GLB se mueve ni se sobrescribe.
2. **Se queda activado si,** con los límites de siempre: el banco completo no da ninguna letra ni palabra que empiece a fallar respecto de la medida anterior; ninguna medida falla en más señas; deletreo y encuadre no empeoran; Khronos da 0 errores; pruebas y E2E completas pasan. Si algo no cumple, se deshace.
3. **Los anteriores** se ven con `?activos=antes`. El banco los mide con `SIGNSEAL_AVATARES=antes` y los dibuja con `@antes`. Donde un texto anterior a esta decisión diga `?activos=i8`, `SIGNSEAL_AVATARES=i8` o `@i8`, hoy son los activos.
4. **No es una aprobación de señas.** VERDE y VALIDADA siguen saliendo solo de `/review`. No había ninguna aprobación que caducara.
5. **Volver atrás:** revertir el commit y repetir `fidelidad.mjs --todo` y `pnpm audit:states`.

## D-ML-01 — Práctica manos libres: decisiones por defecto (2026-12-26)

Rige la tabla de §4 de `CLAUDE_SIGNSEAL_MANOS_LIBRES.md`: seña de inicio, tiempos, ritmos, tamaño de las sesiones, fuente, foca y colores. Son de la persona o, donde no opinó, elegidas para no detener el trabajo. Una tarea que cambie una la anota aquí como `D-ML-xx`.

## D-ML-02 — La fluidez de M10 se compara midiendo los dos lados el mismo día (2026-12-26)

1. **Por qué.** `ml/rendimiento.json` se midió con un juego abierto en la máquina, que usaba unos 2 de 12 núcleos. El límite de M10 es 5 %: una diferencia de carga lo supera sola.
2. **Qué hace M10.** Mide otra vez el commit base `c7fc9ba` y el suyo, tres veces cada uno y alternando, con la misma carga. El 5 % se aplica entre esas dos medianas. `ml/rendimiento.json` queda como referencia.
3. **Volver atrás:** si M10 encuentra la máquina libre, puede repetir la base y reemplazar el archivo, con una nota.

## D-ML-03 — Piezas puras: lo que el documento dejaba abierto (M02, 2026-12-26)

Los números de §5 no se tocaron. Esto es lo que se eligió donde el texto admitía más de una lectura. Los puntos 3, 5, 6 y 10 los nota la persona: están en `ml/PENDIENTES.md`, con cómo revertirlos.

1. **Recuadro ampliado 15 %:** el tamaño total crece 15 %, con el mismo centro (7,5 % a cada lado).
2. **Sostén de la mano abierta:** los 0,8 s empiezan y terminan en un cuadro abierto. Más de 250 ms sin cuadros lo reinicia. Los 0,5 s para rearmarse son seguidos. Las distancias son en 3D: así salen los números de §5.2; en 2D, el pulgar de la "5" baja de 1,32 a 1,18.
3. **El límite de 7 s es para la primera ventana correcta.** Un sostén que ya empezó puede terminar; si se pierde, es un fallo. Sin esto, una letra correcta a los 6,9 s fallaría, y hoy se acepta.
4. **Cuadro perdido en el sostén de la letra:** ni su ventana es correcta ni él muestra la letra. Una mano que falta un cuadro estropea 5 ventanas; contarlas a todas haría inútil la tolerancia de 2. Con 3 perdidos se corta. Pasados 2 s sin completarse, también.
5. **Soltar una letra repetida:** 5 cuadros seguidos. "Muñeca desplazada" es 0,25 palmas, lo que se corre el avatar en las dobles (D-I8-19). También se pide al seguir después de una pausa y al empezar otra sesión con la misma letra.
6. **Latencia:** la primera ventana correcta del intento, aunque ese sostén se pierda. Es la lectura literal de §5.6 y el mismo criterio de Letter speed.
7. **Pausa durante el acierto o el fallo:** esa letra ya está resuelta, así que sigue la próxima. Si era la última, va al resumen.
8. **Pausa con metrónomo:** se puede pausar en la hora en que se abrió la mano. En Fast, los 1,5 s del gesto son casi tres letras, que quedarían falladas.
9. **`STOP`,** que no está en §5.3: M07 pide una salida. Va al resumen si hay resultados y, si no, a `armed`.
10. **Preajustes del recuadro:** provisionales, elegidos por geometría. M04 los ajusta con capturas.

## D-ML-04 — Sistema visual: lo que el documento dejaba abierto (M03, 2026-12-26)

Los valores de §6 se copiaron tal cual. Esto es lo que se eligió. Los puntos 1, 2 y 4 los nota la persona: están en `ml/PENDIENTES.md`.

1. **Una sola cosa llena de violeta por zona:** pestañas, vistas, velocidades y ritmos elegidos llevan fondo claro y borde violeta. Lleno queda el botón principal. Las listas (letras, palabras) conservan su elegido lleno: es lo único lleno ahí.
2. **"Low accuracy" pasa de rojo a coral,** porque el rojo queda para errores y borrar datos. Sigue siendo distinto de "Not reviewed yet", que es amarillo (H5). También los avisos de `/review` que no son errores.
3. **Resultados que piden repetir** ("this looked more like…", "needs adjustment") van en coral, no en ámbar: el ámbar queda para "detectando".
4. **H16:** en el reproductor angosto, nombre y selector van en una fila encima del lienzo. Dentro taparían la cara. En el ancho siguen sobre el lienzo, en la misma fila.
5. **Bordes de campos y opciones en `field` (4,69:1).** Antes, negro al 15 %, no llegaban a 3:1.
6. **El manifiesto es `manifest.json`,** no `.webmanifest`: todos los servidores conocen su tipo. Abre como página normal (`display: browser`).
7. **El verde de "You're well framed" sigue:** H2 es de M04, que cambia el recuadro completo.

## D-ML-05 — Recuadro y estados de la cámara: lo que el documento dejaba abierto (M04, 2026-12-26)

Los puntos 1, 3, 4, 6 y 9 los nota la persona: están en `ml/PENDIENTES.md`.

1. **Mano a la vista, pero fuera:** el letrero dice "Your hand is outside the box". Con el texto de §5.4 para "sin mano" no se sabría por qué no cuenta (punto 3 de §9).
2. **El motivo final** de un intento sin evidencia es `fuera_del_recuadro` si la mano se vio fuera, aunque al empezar no se viera. Antes quedaba siempre el primero.
3. **"You're well framed" es neutro en toda la app,** también en Word practice, la prueba de cámara, Labs y `/capture`. En esas pantallas es el único cambio.
4. **La prueba guiada usa el recuadro,** porque enseña la práctica real. En "Other hand" no: el recuadro está del lado de la mano dominante y ahí se pide la otra.
5. **El recuadro nunca sale de lo que se ve.** Con cámara 4:3 o vertical, la pantalla recorta la imagen; el recuadro guardado se lleva dentro, y el motor usa ese mismo.
6. **Al terminar de ajustar:** en letras y Letter speed, la misma letra empieza de nuevo; en Practice words, la palabra (hasta M08); la ronda de 30 s se cancela, porque su reloj no se detiene.
7. **Perder la mano tarda 8 cuadros (0,27 s) en verse** en el letrero, para que no parpadee. La decisión del motor no espera.
8. **La barra va en el recuadro.** Si está tan arriba que el letrero la taparía, o no hay recuadro, va en el letrero. Nunca en los dos.
9. **Zonas fijas de §6.4, también con la mano izquierda:** la letra queda sobre parte del recuadro. Es lo que dice el documento.
10. **Ajustar sin arrastrar** (WCAG 2.5.7): tocar otro sitio lleva el recuadro allí, y hay botones para agrandar y achicar. No estaban pedidos.
11. **`?roi=crop` no se hizo.** Es opcional en §5.1.

## D-ML-06 — Distribución de la práctica: lo que el documento dejaba abierto (M05, 2026-12-26)

Los puntos 1, 2, 3, 4 y 5 los nota la persona: están en `ml/PENDIENTES.md`.

1. **"Adjust box" va en la barra, no sobre la cámara.** §6.4 lo nombra en los dos sitios. Sobre la cámara pisaba la esquina del recuadro en 1366 y 390 px. En la barra del celular queda solo el ícono, con su nombre para lectores de pantalla.
2. **Acercamiento de la mano en las cuatro prácticas.** Las vistas Front, Side, Palm, Back y Top que pide §6.4 son las de ese recuadro, y solo lo tenía Practice letters. Cuesta un segundo lienzo.
3. **El selector Woman / Man va en "More controls".** §6.4 enumera lo que queda a la vista, y no está. El nombre de la seña y "Not reviewed yet" sí se quedan.
4. **La palabra entera se ve en la cámara antes de empezar** a deletrear; en marcha, la letra. Si es larga, se achica para no llegar al recuadro.
5. **"Pause" en letras, Letter speed y Word practice** detiene el intento sin contarlo como fallo. En Practice words sigue "Stop" (M08), y en la ronda de 30 s no hay pausa, porque su reloj no se detiene.
6. **Alto de la cámara:** 58 % de la ventana, 52 % si es vertical, y nunca menos de 240 px. Se limita con el ancho, para no recortar más la imagen.
7. **Plegada, la referencia no existe:** en un celular el avatar no gasta batería ni le quita cuadros a la cámara hasta tocar "Show me how".
8. **La letra y la palabra también miden según el ancho de la cámara** (`--text-target-cam`, `--text-word-cam`). En una vertical, el tamaño de §6.1 llegaría al recuadro.
9. **"0 signed" y el último tiempo** son de la visita: no se guardan. Los guarda M07.

## D-ML-07 — Practice letters manos libres: lo que el documento dejaba abierto (M06, 2026-12-26)

Los puntos 1 a 7 los nota la persona: están en `ml/PENDIENTES.md`.

1. **La letra no se ve hasta que empieza su tiempo.** Durante la cuenta, en su lugar va el número, y donde irá el avatar, "How it works". Si se viera antes, el tiempo mediría otra cosa. Se ve antes solo si ya se conocía: la eligió la persona (`?letter=F`) o la cortó una pausa. Esos intentos llevan `known`, para que M07 no compare sus tiempos con los demás.
2. **Con `?letter=F`, todas las sesiones de esa pantalla empiezan por F,** también "Practice again". Las otras nueve son al azar.
3. **La devolución se lee en el fallo (1,5 s), en la pausa y en el resumen.** El resumen dice por qué falló cada letra, con un enlace a verla.
4. **"End session" aparece solo en la pausa:** lleva al resumen con lo hecho hasta ahí.
5. **Marcador en la cámara al terminar** (`7/10`): a dos metros no se lee la tarjeta.
6. **Cámara cortada o sin imagen:** antes la pantalla se quedaba buscando la mano. Ahora la sesión se pausa y se avisa. **Corregido en M11:** decía que vale para todas las pantallas con cámara, y no es así. El corte se avisa en todo lo que usa `useRuntime` (las cuatro prácticas, la prueba guiada y Labs); quedarse sin imagen, solo en las cuatro prácticas. La prueba de cámara y `/capture` no avisan (P-ML-56).
7. **En una cámara angosta, el letrero muestra una sola de sus dos frases** ("Show an open hand to continue", sin "Paused."). En dos líneas pisaba el recuadro. Un lector de pantalla lee las dos.
8. **Una mano abierta nunca cuenta como letra.** M1 siempre elige una, y a la mano abierta la llama Y con 0,815. Sin esto, pausar con la mano daba por buena la Y.
9. **Un cuadro cuenta para el intento en marcha cuando se capturó,** no cuando respondió el modelo (H11). `LettersEngine` anota el intento antes de esperar a M1; los atrasados no entran en la ventana, ni en el registro, ni en el deletreo.
10. **Parecerse a la letra anterior no explica un fallo** mientras la mano no la haya soltado, salvo que no haya otra cosa. Si no, casi todo fallo diría "This looked more like" la letra de antes.
11. **Solo se pide soltar una letra repetida si llegó a mostrarse.** Tras una pausa sin mano no hay nada que soltar.
12. **Un sostén que se pierde y no se recupera se registra como `casi`,** con el motivo `no se sostuvo`. No cambia el formato del registro.
13. **Manos sintéticas:** `window.__signsealHands`, detrás de `import.meta.env.DEV`. `vite.config.ts` detiene el build si el nombre llega a él.
14. **Avisos para las pruebas:** `data-seen` en la cámara dice dónde ve la mano el motor (`in`, `outside`, `none`). Antes de empezar ya no se lee "You're well framed".

## D-ML-08 — Tiempos, mejora y Letter speed: lo que el documento dejaba abierto (M07, 2026-12-26)

Los puntos 1 a 5 los nota la persona: están en `ml/PENDIENTES.md`.

1. **Letter speed usa los tiempos de la sesión:** límite de 7 s (antes 15), verde de 0,7 s (antes 0,9) y la letra oculta hasta que empieza su tiempo.
2. **Conserva sus 5 letras,** y las falladas no vuelven: la segunda vuelta de §4 es de la sesión de letras.
3. **Un acierto con la letra ya conocida (`known`) se guarda con `latency_ms: null`.** Cuenta en el porcentaje, no en la mediana ni en la mejor marca. Así no hace falta un campo que §5.6 no enumera.
4. **Las mejores marcas de Letter speed (`speedBest`) se conservan y se siguen usando;** en pantalla vale la menor entre esa y la de los tiempos. "Delete all progress" las borra también. "New best!" ya no sale la primera vez: no había marca que mejorar.
5. **La comparación va en la barra** y se queda hasta el resultado siguiente. En una cámara angosta, sin "than usual".
6. **Al pasar de 200 por letra y modo se borran los más antiguos,** salvo la mejor marca de cada mano: si no, "mejor de siempre" cambiaría sola.
7. **"El avatar estaba a la vista"** es que se veía, aunque fuera en parte, al empezar o al terminar el intento: ni plegado ni fuera de la ventana. Se guarda, pero no separa la comparación (§5.6 dice letra, modo y mano).
8. **La diferencia se redondea como el tiempo:** 1 decimal en letras, 2 en velocidad. Si da cero, "Same as usual".
9. **La prueba guiada no guarda tiempos:** es otro ejercicio y no muestra al avatar. Su ronda de 30 s se movió, igual, a `SpeedRoundView.tsx`.
10. **Si el navegador no deja guardar,** la práctica sigue y compara con lo de esa visita.

## D-ML-09 — Practice words con metrónomo: lo que el documento dejaba abierto (M08, 2026-12-26)

Lo que nota la persona está en `ml/PENDIENTES.md`, P-ML-29 a P-ML-36.

1. **El reloj es `Beats`, con horas de `performance.now()`.** `SpellFeed` lo mira en cada cuadro de la pantalla y de la cámara, y publica una sola vista: letra, pulso y estados cambian en el mismo dibujo. La máquina no cuenta segundos con metrónomo (`beats`): recibe `COUNT`.
2. **El sonido se programa hasta 400 ms antes, a la hora que da `Beats`.** Un tirón de la pantalla no lo atrasa. Se descuenta la demora del altavoz que informa el navegador, y lo que ya llegaría más de 30 ms tarde no suena.
3. **200 ms entre el inicio de la cuenta y su primer pulso,** para poder programar también ese sonido.
4. **Suena un pulso más que las letras:** el que cierra la última.
5. **El motor ya no decide en una palabra.** `LettersEngine.follow` entrega mano, probabilidades y hora de captura (`LetterFrame.at`), y `WordRun` lleva una ventana por letra, con el mismo `letterPracticeDecision` y los mismos umbrales. `HeldLetterTracker` sigue en `asl-core`, sin cambios; la app ya no lo usa. Una prueba compara los dos: en palabras sin dobles aceptan en los mismos cuadros.
6. **Soltar una doble** es la regla de D-ML-03 (`LetterRelease`): 5 cuadros sin la mano, sin la letra o con la muñeca corrida. Vale también en la pausa. Con metrónomo no hace falta (§5.5).
7. **Una letra vale en cuanto sale bien,** sin sostenerla, como antes en esta pantalla.
8. **La mano abierta no es una letra** (M1 la llama Y), y una palabra no se cierra con fallos mientras se está abriendo: espera como mucho 1,5 s, por si es una pausa.
9. **Una palabra a medias** al terminar la sesión guarda sus letras, pero no entra en el resumen.
10. **El motivo de una letra fallada** es lo más cerca que estuvo. Parecerse a la letra anterior solo se dice si no hubo otra cosa: es la mano que venía de ahí.
11. **La prueba guiada** usa el mismo componente con `onDone`: una palabra a la vez, sin avatar, sin resumen y sin guardar tiempos (D-ML-08, punto 9).
12. **El avatar no se rehace con cada letra:** deletrea la palabra entera y salta a la que toca. Se rehace una vez por palabra.

## D-ML-10 — Word practice manos libres: lo que el documento dejaba abierto (M09, 2026-12-26)

Lo que nota la persona está en `ml/PENDIENTES.md`, P-ML-37 a P-ML-46.

1. **La máquina no cambia.** `WordFeed` une el motor con la sesión: decide cuándo escuchar cada seña, recibe el resultado y atiende la mano abierta en las esperas.
2. **Cada resultado lleva el número de su intento** (`attemptId`). M2 tarda en responder: lo que llega después de cancelar, o de empezar otra seña, se descarta.
3. **Se escucha desde que las manos bajan** (4 cuadros, como `n_out` del segmentador) o a los 2 s. El segmentador abre una seña si las manos ya están arriba en el primer cuadro: la mano que empezó la sesión contaría como un intento.
4. **"Manos arriba"** es tener alguna mano por encima de una línea a un ancho de hombros bajo los hombros (`handsUp`). Solo decide cuándo escuchar; el segmentador y sus umbrales no cambian.
5. **La mano abierta** se acepta con cualquiera de las dos, y solo en `armed`, `paused` y `summary`. La que ya venía abierta de la seña no cuenta: hay que cerrarla antes.
6. **El límite de la máquina es de 15 s.** El motor cierra cada seña a los 8; el límite solo actúa si la cámara deja de mandar cuadros.
7. **Solo "correcto" es acierto.** "Casi", "otra seña" y "sin evidencia" son fallos, y el resumen dice cuál fue.
8. **La prueba guiada** conserva la vista seña a seña (`WordPracticeView`), con `machines/practice.ts`.
9. **Las pruebas usan M2 de verdad,** con un cuerpo sintético hecho de las plantillas de cada seña, y no resultados inventados. Las palabras de las pruebas se eligieron porque M2 las reconoce siempre así; no miden la calidad del modelo. **Corregido en el segundo intento:** no era cierto para "night" ni "policeman". Cada plantilla la grabó una persona distinta, y al empezar la seña el cuerpo cambiaba de tamaño y de sitio. El preprocesado normaliza con los hombros de los últimos 2 s, así que el resultado dependía de cuánto reposo hubiera antes. Ahora la persona sintética conserva sus hombros (`cuadros`, en `e2e/cuerpo.ts`). `window.__signsealBody` solo existe en desarrollo, y el build se detiene si el nombre llega a él.

## D-ML-11 — Movimiento y repaso visual: lo que el documento dejaba abierto (M10, 2026-12-26)

Lo que nota la persona está en `ml/PENDIENTES.md`, P-ML-47 a P-ML-54.

1. **El avatar quieto no se redibuja en las prácticas.** Si en 0,8 s no cambian ni la seña, ni la vista, ni el tamaño, el dibujo se detiene hasta el próximo cambio. Sin tarjeta gráfica, cada dibujo bloquea unos 40 ms el hilo principal, y la decisión del modelo esperaba detrás.
2. **Los dos lienzos se turnan si el equipo va lento:** tras 12 cuadros seguidos de más de 25 ms, cuerpo y manos se dibujan en cuadros alternos. Solo en las prácticas; en Spelling, Words y Look up nada cambia.
3. **El alto del visor se reserva antes de crear los lienzos,** para que la página no salte cuando aparece el avatar.
4. **La pulsación del acierto** va en la capa de color del estado, no en el recuadro que se arrastra. Si el borde rodea toda la cámara, va hacia adentro (0,985), porque hacia afuera se cortaría.
5. **El fundido de las vistas es del lienzo, no de la cámara,** como pide §6.5.
6. **La prueba de movimiento mira tres cosas:** las reglas y transiciones del CSS, las animaciones en marcha en tres recorridos (sesión de letras, metrónomo, y avatar con cambio de página) y las que siguen vivas 200 ms después con "reducir movimiento".
7. **axe espera a que terminen los fundidos** (`quieta`, en `e2e/avatars.ts`). A media entrada el texto es medio transparente y todavía no tiene su contraste. No cambia ninguna regla ni margen.
8. **Rendimiento:** se comparó como fija D-ML-02. Los números quedan en `ml/rendimiento_m10.json`; `ml/rendimiento.json` no cambia.

## D-ML-12 — Validación: qué se corrigió y qué no (M11, 2026-12-26)

M11 pide validar e informar. Se corrigieron solo los defectos que el trabajo dejó o que contradicen el documento, cada uno con una prueba que fallaba antes. Lo que se nota está en `ml/PENDIENTES.md`, P-ML-55 y P-ML-56.

1. **El tiempo de una letra empieza cuando aparece, también a pocos cuadros por segundo.** `LettersEngine` asignaba el intento por cuadro de la cámara; ahora, por punto de la rejilla de 30 fps. Un cuadro que llega tras un hueco trae varios puntos, y los anteriores a la letra contaban en su tiempo y en su ventana. Con cámara de 30 fps no cambia nada. Los tiempos guardados antes de M11 en equipos lentos pueden ser algo mayores de lo que fueron.
2. **Soltar la letra vale también entre dos palabras,** sin metrónomo.
3. **La barra espaciadora manda aunque el foco esté en un enlace.** Un enlace no hace nada con ella, y al llegar por una pestaña el foco queda ahí.
4. **El Wake Lock se pide otra vez al volver a la pestaña.** El navegador lo suelta al ocultarla. Ya pasaba antes, pero en una sesión manos libres nadie toca el teclado y la pantalla se apagaría.
5. **No se corrigió** lo que ya pasaba en la prueba guiada y el documento deja como estaba (P-ML-56), ni el registro de una palabra pausada, que solo guarda los puntos de la mano posteriores a la última pausa.

## D-ML-13 — Cuatro decisiones de la persona tras la serie (2026-12-26)

La persona resolvió P-ML-01, 02, 04 y 07. Reemplazan lo que decían D-ML-03 y siguientes sobre esos puntos.

1. **Límite de 7 s.** Se alarga solo si hubo una ventana correcta antes del límite, y como máximo 1 s (`EXTRA_MS`). El segundo es del intento, no del sostén: si se pierde, se puede empezar otro hasta los 8 s. La latencia guardada es la de la primera ventana.
2. **Repetir una letra.** La muñeca, a más de 0,33 largos de palma (`SHIFT`) de su posición media en los últimos 0,5 s, durante 3 cuadros seguidos con mano. Los cuadros corridos no entran en esa media: si entraran, la acercarían a la mano y haría falta un salto de 0,38 para llegar al tercero. Los 5 cuadros sin mano o sin esa letra siguen valiendo; una mano abierta no es ninguna letra. El número es provisional: falta calibrarlo con manos reales, y el avatar se corre 0,25 (D-I8-19).
3. **Recuadro.** La pregunta se guarda por cámara (`deviceId`), no por orientación ni mano, en `signseal.roi.v1`. Una cámara que ya tenía recuadro guardado no pregunta. Va en una fila aparte, debajo de la barra: dentro de ella, la barra cambiaba de alto al empezar.
4. **Botones.** "Start practice" y "Resume" en las cuatro prácticas y en la prueba guiada.

## D-ML-14 — Letra del lado libre, pestañas de Word practice y certificado local (2026-12-26)

1. **P-ML-08.** El lado de la letra sale de la mano dominante y del espejo, no de dónde está el recuadro: así no salta al ajustarlo. Reemplaza la zona fija "abajo a la izquierda" de §6.4 del documento. Word practice no tiene recuadro y no cambia.
2. **P-ML-54.** Word practice pierde las pestañas de Spelling, también en su aviso de "solo laptop".
3. **Certificado.** La persona pidió que Chrome no marque la página como insegura. Se registró la raíz de la CA local de Caddy en su almacén (`~/.pki/nssdb`), con confianza solo para sitios web, usando `tools/confiar_ca.py`. Respaldo del almacén: `~/.pki/nssdb.respaldo-20261226`. La clave de esa CA está en el volumen `signseal_caddy_data`: quien la copie podría hacerse pasar por cualquier sitio ante este Chrome.

## D-ML-15 — Mirar de cerca, cronómetro, guía y ángulos (2026-12-26)

La persona probó con su cámara: Practice letters funcionó, Letter speed no reconoció ninguna letra, y O, P y W fallan. Pidió que se note cuándo empieza, un contador que corra, poder ocultar la guía, y que el ángulo de la mano cambie en cada repetición.

1. **Causa probable de los fallos:** el tamaño de la mano. El detector achica la imagen, y con el cuadro entero una mano a un metro casi no se ve. Se le manda un cuadrado de 1,6 veces el recuadro (`lookAt`) y los puntos vuelven al cuadro entero antes de llegar al recuadro, a M1 y al registro. **No cambia M1 ni ningún umbral.**
   Medido con 40 fotos por letra de ASL-HG (CC BY 4.0; sin P5 ni P10, sus personas de prueba), pegadas en un cuadro de 960×540. Aciertos (primera y p ≥ 0,7), entero → 1,6: foto de 320 px, 94 → 99 %; de 200, 72 → 98 %; de 130, 5 → 95 %. Se probaron 1,3, 1,6 y 2,0: 1,3 rinde parecido, pero deja menos margen fuera del recuadro. Casi todas son personas con que se entrenó M1: sirve para comparar tamaños, no para saber cuánto acierta con otra gente.
2. **Sin mano en el recuadro** se alternan 3 cuadros de cerca y 3 enteros. Así se sigue avisando que la mano está fuera, sin parpadeo.
3. **No se puede empezar hasta que la cámara da cuadros y el avatar se dibujó,** con un tope de 8 s. Antes, al entrar directo, la página se trababa durante la cuenta: el 3-2-1 no se veía y la primera letra se perdía.
4. **El cronómetro** va encima de la letra y solo en Letter speed. Al acertar muestra el tiempo que se guarda.
5. **"Hide guide"** vale para las cuatro prácticas y se recuerda. En un celular no sale: ahí ya está "Show me how". Oculta, el avatar no se carga.
6. **"Change angles"** cambia la vista de la mano en cada repetición, y como mínimo cada 2,5 s; una letra quieta no se repite, así que cambia con ese reloj. Elegir o mover la vista a mano lo apaga. Con "reducir movimiento" no existe. Solo en las prácticas: en Spelling y Words la vista sigue siendo la elegida.

## D-ML-16 — P y O: girar la mano (2026-12-26)

La persona avisó que la P y la O fallan por la posición. Se fotografió la mano del avatar cada 20° y se leyó con MediaPipe y M1 (p de la letra, Woman y Man):

| Giro hacia el centro del cuerpo | P | O |
|---|---|---|
| 0° (como la enseña el avatar) | sin mano en los dos | falla: S 0,01 y O 0,51 |
| 20° | 0,91 y 0,90 | 0,91 y 0,88 |
| 40° | 0,92 y 0,91 | 0,78 y 0,74 |
| 60° | 0,93 y 0,93 | 0,65 y 0,69 (menos de 0,7) |

1. **Falla el detector, no M1.** Con los puntos exactos del avatar, M1 acepta casi cualquier giro. De frente, el índice de la P apunta a la cámara y tapa la mano.
2. **La seña del avatar no cambia.** En las prácticas, la vista "Front" del zoom muestra la P girada 40° y la O 20° (`SIDEWAYS`, en `lib/letters.ts`), al revés con la izquierda. Las demás letras, igual que antes.
3. **La indicación** de cómo girarla sale antes y durante el intento, y también en la ficha de la letra. Durante el intento reemplaza al aviso general, salvo si la mano está fuera del recuadro.
4. **Límite de la prueba:** MediaPipe lee peor una mano dibujada que una real (`mediapipe_avatar.json`). Coincide con las fotos de ASL-HG, todas de costado, pero falta probarlo con la persona.

## D-ML-17 — Presentación: fondo, inicio, controles simples y aviso de versión (2026-12-26)

La persona dijo que la interfaz "no se ve muy bien" y no había visto cambios. Se fotografiaron las 12 pantallas principales a 1536×864 y 4 a 390×844, antes y después.

1. **Fondo y ancho.** La página pasa de blanco a `page` (#f4f2fa) y las tarjetas llevan una sombra leve (`shadow-card`), además de su borde. Reemplaza "una sola sombra" de D-ML-04. Se probó ensanchar el contenido a 84 rem y se descartó: en 1366×768 la cámara crecía y la devolución quedaba bajo el borde.
2. **Inicio.** Portada morada con las dos acciones principales. El aviso de alcance sigue, con el mismo texto, debajo de las tres secciones.
3. **Reproductor fuera de la práctica.** A la vista: vistas de la mano, posición, reproducir, repetir, velocidad y bucle; con más de una seña, también anterior y siguiente. Lo demás (cuadro a cuadro, espejo, cámara, comparador) va en "More controls", que se recuerda (`controls`). Quien revisa en `/review` lo ve todo.
4. **Spelling → Words.** Las palabras pasan a la columna derecha: antes empujaban al avatar fuera de la pantalla. **Words** abre la lista en la palabra elegida.
5. **Aviso de versión nueva** (`NewVersion`). Una pestaña abierta no se actualiza sola. Al volver a ella, y como mucho una vez por minuto, se pide `/` al mismo servidor y se compara el archivo principal. Nunca recarga sola.
6. **No cambian** los modelos, los umbrales, los avatares ni las señas. En las E2E, `conVista` abre todos los controles; lo de fábrica lo prueba `presentacion.spec.ts`.

## D-ML-18 — G, H y O: cómo poner la mano, también al deletrear (2026-12-31)

La persona avisó que en Spelling la cámara reconoce mal la H, la G y la O. No se cambió el modelo ni ningún umbral.

1. **Fotos de ASL-HG por el camino de la app** (8 personas, 200 px): G 100 %, H 97 %, O 100 %. Son optimistas: M1 aprendió con ese conjunto.
2. **Cuatro personas que enseñan ASL**, en clips locales, con el detector y la regla de la app (Python). Cuántas aceptan la letra en algún momento: H 4 de 4, O 4 de 4 y **G 3 de 4**. En dos de esas tres, la G se lee a ratos como S o L.
3. **Causa de la G:** se acepta con el índice de lado y el pulgar junto a él. Con el índice hacia la cámara se lee S o L. Con el pulgar separado, en una persona se rechaza siempre; acercarlo con un cálculo sube de 0 a 54 %, así que no es la única causa.
4. **Al girar los puntos con un cálculo**, apuntar a la cámara (90°) baja la G a 25–34 %, la H a 61–90 % y la O a 30–88 %. Una inclinación de 45° o más hacia un lado también las baja.
5. **Cambio:** G y H tienen indicación, como P y O. Las cuatro salen ahora en **Practice words**, que no daba ninguna. Con metrónomo no salen.
6. **Sin saber:** por qué le fallan a la persona la H y la O. Falta que lo pruebe con su cámara. Si la G con el pulgar separado es correcta, M1 debería aprenderla, y eso es reentrenar.

## D-PN-01 a D-PN-12 — Palabras y números: valores por defecto (2026-12-26)

Salen de §3 de `CLAUDE_SIGNSEAL_PALABRAS_Y_NUMEROS.md`, salvo las dos últimas, tomadas en N01. La persona puede cambiar cualquiera.

| ID | Tema | Decisión |
|---|---|---|
| D-PN-01 | "Mejorar la precisión de las palabras" | Lo que reconoce la cámara. El avatar, solo en preguntas y números |
| D-PN-02 | Menú | Spelling · Numbers · Words · Sentences · Progress · Labs, y el engranaje a la derecha |
| D-PN-03 | Entrada a Words | Las preguntas y las categorías; la búsqueda, siempre visible |
| D-PN-04 | Preguntas | WHO, WHAT, WHERE, WHEN, WHY, WHICH y HOW. WHOSE, HOW MANY y HOW MUCH, solo con un video que las muestre. N01 no encontró ninguno de WHOSE |
| D-PN-05 | Hasta dónde contar | 0 a 100, más 1 000 y 1 000 000, según lo que muestren los videos |
| D-PN-06 | Número sin referencia | Se dice que falta. Nunca se inventa ni se arma juntando otros dos |
| D-PN-07 | Números con la cámara | 1 a 9. Los demás se miran y se adivinan |
| D-PN-08 | Modelo nuevo de palabras | Candidato, detrás de `?m2=candidato`. Lo activa la persona |
| D-PN-09 | Cambios sin reentrenar que cumplan §4.1 | Se activan, con un interruptor para volver atrás |
| D-PN-10 | Variantes de un número | Manda Learn How to Sign; la otra se anota (§4.3) |
| D-PN-11 | Tiempos de cada número en los videos | Fuera de git, en `/mnt/datos/asl-datset/derived/numeros/fuentes.json`: son derivados de videos con derechos reservados. En git, solo títulos y tramos generales |
| D-PN-12 | Qué PopSign se usa para medir | El piloto de la partición `val` (BOOK y NIGHT) puede elegir y comprobar. La muestra de la partición `test` (5 señas) ya se usó en pruebas de paridad y no es validación: a lo sumo se informa aparte y no decide |

## D-PN-13 — Cómo se mide el reconocimiento de palabras (2026-12-26, escrito antes de medir)

Detalla §4.1 de `CLAUDE_SIGNSEAL_PALABRAS_Y_NUMEROS.md` para N02, N03 y N10. Al escribirlo solo se habían mirado el largo de los intentos, qué mano aparece y cuántos hay por persona; ningún acierto.

**Datos**

1. **asl-signs, validación:** 14 609 intentos, 4 personas, 205 señas. Son puntos, sin video ni cuadros por segundo: se asumen 30 y 9:16, como al entrenar. **PopSign, piloto `val`:** 313 videos, 8 personas, BOOK y NIGHT.
2. **Mitades por hash:** se ordenan los identificadores de persona por su SHA-256. La primera mitad **comprueba** y la segunda **elige**. En asl-signs comprueban `49445` y `18796`, y eligen `34503` y `61333`: son las mismas mitades que ya usó v4 (calibración y elección). En PopSign, 4 y 4.
3. **N02 no elige nada.** Lo de hoy y lo que se pierde en cada etapa se informa con todas las personas. Lo que podría llegar a adoptarse (otra regla de decisión, la lectura especial) se mira **solo en la mitad que elige**.

**Un intento**

4. Pasa por el `WordsEngine` de la app, sin copiarlo: rejilla de 30, preprocesado en línea, segmentador, `sample96`, M2, compuerta de cara y regla. Solo se reemplazan la cámara, el reloj y el proceso que corre M2.
5. **Reposo añadido (suposición):** los intentos de asl-signs vienen recortados. Se añade 1 s antes y 1 s después con la pose y la cara del cuadro más cercano, sin manos y con las muñecas bajas. Aparte se mide con la mano subiendo y bajando en 0,3 s, y sin reposo.
6. **Mano declarada:** la que más se mueve en ese intento, como si la persona la hubiera declarado bien.
7. **Cuadros por segundo:** 30, 15 y 8, tomando el cuadro de la cámara más cercano a cada instante, con una fase al azar de semilla fija. **La cifra principal es a 15:** la app da 16,5 en reposo y ~8 sin tarjeta gráfica.

**Medidas**

8. *Acierto:* la app dice "correcto" con la seña pedida. Un intento sin seña detectada cuenta como fallo.
9. *Aceptación equivocada,* dos cifras: **parecidas**, contra las 3 señas a las que M2 da más probabilidad cuando se hace esa (sacadas de la otra mitad de personas), y **cualquiera**, contra las otras 204. No hace falta sortear: se prueban todas.
10. *Top-1 y top-5* entre las 205, con promedio por seña. Aparte: las 22 difíciles, cada mano y cada velocidad.
11. *Intervalos del 95 %:* percentiles de 10 000 remuestreos de personas, con todos sus intentos. Las diferencias son pareadas. **Con 2 personas por mitad el intervalo es casi el rango entre las dos:** cumplir (a) equivale a que mejoren ambas. Por eso se dan también los valores de cada persona.

**Regla de adopción (N03 y N10)**

12. Se adopta si, en la mitad que comprueba y una sola vez: (a) el acierto sube y el intervalo de la diferencia no incluye el cero; (b) ninguna de las dos aceptaciones equivocadas sube más de 1 punto; (c) ninguna seña con 10 intentos o más pierde más de 15 puntos; (d) la decisión sigue bajo 20 ms y los cuadros por segundo no bajan más de 5 %.
13. Se decide a 15 cuadros por segundo; a 30 y a 8 el acierto no puede bajar más de 1 punto. Lo que se mide con puntos lo decide asl-signs; lo que necesita imagen, PopSign. En la otra fuente, si se puede medir, tampoco puede bajar más de 1 punto.

**Validez del banco**

14. Los casos dorados `palabras_e2e` dan el mismo segmento y las mismas probabilidades. El acuerdo intento a intento con el volcado de v4 se informa.
15. Cuatro errores a propósito, a 30 cuadros por segundo. El banco los nota si el acierto cae 5 puntos o más y el intervalo no incluye el cero: **manos cambiadas** (se declara la otra); **mitad de los cuadros** (uno de cada dos, contados como si fueran 30 por segundo: la seña sale al doble de velocidad); **inicio cortado** (falta el primer 40 %); **objetivo equivocado** (se pide otra seña al azar), donde el acierto debe quedar en 2 % o menos.
16. Una muestra de videos de PopSign se pasa también por el navegador, en tiempo real, y se compara con el banco.

**Causas**

17. Dos cuentas distintas. **Cuánto se pierde en cada etapa:** diferencia pareada entre una condición y la siguiente. **De quién es cada fallo:** los fallos a 8 cuadros por segundo se reparten en este orden, cada uno en la primera que se cumpla: *pocos cuadros* (a 30 acierta); *recorte* (con el intento entero, sin segmentar ni añadir reposo, acierta); *mano perdida* (falta toda mano en más del 20 % de los cuadros); *regla de decisión* (la seña pedida quedó segunda y a menos de 0,1 de la primera); *confusión* (ganó una de sus 3 parecidas); *modelo* (el resto).
18. **Distancia y encuadre,** con PopSign: el video pegado en un cuadro de 960×540 con los hombros al 30, 20 y 13 % del ancho (normal, lejos y casi en el aviso de la app, que salta a 12 %), y al 30 % corrido hasta que un hombro toca el borde, o con los hombros al 85 % del alto. La referencia es el video entero. Dice cuánto se pierde **si** la persona está así; **con qué frecuencia pasa no se sabe,** porque `pn/uso/` está vacío.
19. **R2:** segunda lectura sin la mano que no firma, mezclada con α de 0, 0,25 y 0,5, para las 22 difíciles y para todas. **R5:** el mismo video de BOOK, repetido en el navegador empezando en un punto cualquiera del bucle y empezando siempre al principio; y en el banco, 20 fases distintas a 8 cuadros por segundo.
20. **Añadido al armar el banco, antes de ver ningún acierto:** la rejilla de 30 (`TimeResampler`) borra un punto si falta en alguno de los dos cuadros vecinos, así que una mano vista en un solo cuadro se pierde. Se mide aparte: sin rejilla (a 30, donde debería no hacer nada) y con una que guarda la detección más cercana (a 15 y a 8; como podría adoptarse, solo en la mitad que elige). También se mide el recorte del segmentador sin el reposo añadido. Las condiciones de control y los errores a propósito van con 3 intentos por persona y seña; lo principal, con todos.
21. **Añadido después de ver los resultados (2026-12-26).** No cambia nada de lo anterior; solo suma lecturas:
    - **"0,5 s o más":** el 22 % de los intentos de asl-signs dura menos de 15 cuadros, porque el proveedor recortó los clips, y ahí la app pierde mucho más. Todo se informa con todos los intentos y, aparte, sin esos. La cifra principal sigue siendo con todos.
    - **Para N03 y N10 es más estricto, no más laxo:** además de 12 y 13, el acierto a 15 debe subir también en los intentos de 0,5 s o más, con su intervalo sin el cero. Así no se adopta algo que solo arregla clips demasiado cortos.
    - **Mano quitada a propósito** (`m15_mano_quitada`): a intentos con la mano siempre a la vista se les quita en los mismos cuadros en que le faltó a otro de la misma persona. Separa causa de coincidencia. **Espejo** (`m15_espejo`): el intento reflejado, con la otra mano declarada, debe dar lo mismo.
    - **Fases iguales:** las condiciones que se comparan entre sí toman los mismos cuadros de la cámara. En la primera corrida, los controles a 15 y a 8 tomaban otros; se repitieron. Lo principal no cambió.

## D-PN-14 — N03: qué se prueba para las palabras y cómo se decide (2026-12-26, escrito antes de medir)

Los datos, las mitades, las medidas y la regla de adopción son los de D-PN-13 (puntos 12, 13 y 21). Aquí van las candidatas, sus opciones y el procedimiento.

**La mitad que comprueba no está intacta:** N02 publicó lo de hoy con las 4 personas, también cuánto quita la rejilla a 30 y cuánto se gana de 15 a 30 cuadros por segundo. No publicó allí ningún resultado de un cambio.

**Candidatas que se miden con puntos (las decide asl-signs)**

1. **Rejilla.** Si a un punto le falta uno de los dos cuadros vecinos, vale el del más cercano. Una sola opción.
2. **Fin de la seña.** Tres partes sueltas: (a) un tramo de menos de 8 cuadros no termina el intento, se sigue escuchando; (b) al cerrarse un tramo se esperan 5, 9 o 15 cuadros por si la mano vuelve, y los tramos se unen como ya sabe hacer el segmentador; (c) si se agota el tiempo sin ningún tramo, pero se vio una mano en la zona de señas en 3 o 5 cuadros o más, se lee desde el primero hasta el último.
3. **Huecos.** Con el tramo ya cerrado, los huecos de la mano de hasta 6, 9 o 15 cuadros se rellenan en línea recta entre los dos cuadros que sí la tienen, en vez de repetir la última posición. Solo para la lectura de M2: el segmentador no cambia.
4. **Regla de verificación.** Dos familias: la seña pedida está entre las 2, 3 o 5 primeras con p de 0,02 a 0,4; o llega a una fracción (0,1 a 0,9) de la primera, con p mínima de 0,02, 0,05 o 0,1. En ambas, con NADA contada como rival o sin contarla.

**Candidatas que necesitan imagen (las decide PopSign, con los 313 videos o los que se indiquen)**

5. **Perder menos la mano:** `minHandLandmarksConfidence` de Holistic en 0,3 y 0,1 (hoy 0,5), a 15 cuadros por segundo. Además se cuenta cuántas manos aparecen donde la muñeca de la pose está bajo la zona de señas: una mano inventada en reposo abriría una seña que nadie hizo.
6. **Mirar de cerca (R1):** recorte que sigue los hombros, suavizado, con espacio para la cabeza y las manos. A 20 y 13 % de ancho de hombros, contra el cuadro entero, con la cámara de hoy (960 px) y con una de 1 920. Y con una persona quieta: la velocidad de los puntos no puede subir.
7. **Dos procesos de visión** que se turnan los cuadros. No cambia ningún punto por sí mismo: da más cuadros. Se adopta si (i) en Chromium, con la app completa, los cuadros por segundo suben 25 % o más con tarjeta gráfica y no bajan más de 5 % sin ella, y la decisión sigue bajo 20 ms; (ii) en PopSign, mitad que comprueba, dos extractores turnándose a 30 no aciertan menos que uno solo a 15; (iii) en asl-signs, mitad que comprueba, pasar de los cuadros por segundo medidos antes a los medidos después cumple 12(a), (b) y (c).
8. **Avatar quieto mientras se firma,** si dibujarlo le quita cuadros a la cámara. Mismas condiciones que 7(i), al revés: 25 % o más sin tarjeta gráfica y no más de 5 % de baja con ella.

**No se repite:** la lectura especial (R2), descartada en N02 con la mitad que elige.

**Decir qué corregir.** No cambia ninguna decisión, así que no pasa por la regla. Se pide otra cosa, en PopSign: avisar en 80 % o más de los videos con un hombro en el borde o la persona muy abajo, y en 5 % o menos de los que están bien (hombros al 30 y al 20 %). Los límites se fijan con la mitad que elige y se comprueban con la otra.

**Cómo se elige**

9. Solo con la mitad que elige, a 15 cuadros por segundo y con todos los intentos. Una opción sirve si el acierto sube en las dos personas y también en los intentos de 0,5 s o más; si a 30 y a 8 no baja más de 0,5 puntos; y si ninguna aceptación equivocada sube más de 0,5. **Es la mitad de lo que permite la regla,** para dejar margen.
10. Entre las que sirven gana la de más acierto; si otra más simple queda a 0,3 puntos o menos, gana la más simple. Se elige en este orden, cada una encima de las anteriores: 1, 2, 3, 4. Todas juntas no pueden subir la aceptación equivocada más de 0,7 en esta mitad. Cada una se mide también sola.
11. Una candidata de imagen pasa a la comprobación solo si en la mitad que elige gana 1 punto o más.

**Cómo se comprueba, una vez**

12. Con todo ya elegido y escrito aquí, se corre la mitad que comprueba: cada una sola y todas sus combinaciones. La que no cumpla sola queda fuera. Las que queden deben cumplir juntas; si no, se quitan desde la última (4, 3, 2) hasta que cumplan.
13. En PopSign, con los puntos del video entero (`popsign`, 15 cuadros por segundo, mitad que comprueba), el acierto no puede bajar más de 1 punto.
14. El tiempo y los cuadros por segundo se miden en Chromium, antes y después, alternados en la misma sesión.

**Interruptor.** `?palabras=antes` devuelve todo a como estaba; se recuerda en la pestaña, igual que `?activos=antes`.

**Elegido con la mitad que elige (2026-12-26, escrito antes de correr la mitad que comprueba)**

Diferencias en puntos de acierto a 15 cuadros por segundo, 7 722 intentos, 2 personas. Lo de antes acierta el 62,9 %.

15. **Rejilla:** sirve, +4,6 [4,4 a 4,8]. **Fin de la seña:** solo la parte (c), con 3 cuadros o más: +1,8 [1,1 a 2,5] sola y +2,6 encima de la rejilla. Con 5 cuadros da lo mismo. La parte (a) no cambia nada (0,0).
    La (b) suma 0,4 encima de las demás con 15 cuadros de espera y 0,2 con 9. **Queda fuera aunque el punto 10 la dejaría entrar:** retrasa cada respuesta entre 0,3 y 0,5 s, un costo que este procedimiento no contaba. **Huecos:** no sirve (−0,1 a 0,0).
16. **Regla de verificación:** vale también la seña pedida con p ≥ 0,15. Era "entre las 5 primeras y p ≥ 0,15", pero con esa probabilidad siempre queda entre las 5. Suma 2,3 sola y 2,6 encima de lo demás (decía 2,8; corregido en N11 con `palabras_n03.json`). Otra opción daba 0,2 más y aceptaba más señas equivocadas: gana la simple (punto 10).
    Se añade una condición que quita y no da: si M2 cree más que no fue ninguna seña (NADA), no vale. Los datos no traen gestos que no sean señas, así que ese riesgo no se puede medir. En esta mitad afecta a 1 intento.
17. **Juntas:** de 62,9 a 72,7 %, +9,8 [8,1 a 11,6], y +7,6 en los intentos de 0,5 s o más. Aceptación equivocada: +0,57 con parecidas y +0,06 con cualquiera. A 30, +7,8; a 8, +12,1.
18. **Un cambio sobre lo escrito en 2(c):** la lectura no espera a que se agote el tiempo. Si la mano pasó y lleva 20 cuadros (0,7 s) sin verse, se lee ya, y solo cuenta si la respuesta es "correcto"; si no, se sigue escuchando. Da las mismas respuestas y evita esperar 8 s.
19. **Perder menos la mano:** `minHandLandmarksConfidence` en 0,3 y 0,1 da los mismos puntos, bit a bit, en los 157 videos. Solo algo cambia al subirla a 0,99. **Descartada.**
20. **Avisos de encuadre:** salen si el hombro queda a menos de 0,2 anchos de hombros del borde, o si debajo de los hombros quedan menos de 0,45, en más de 20 de los últimos 30 cuadros. En esta mitad avisan en 98 % y 100 % de los videos mal encuadrados y en 0 % de los que están bien.

**Comprobado una vez (2026-12-26), sobre el commit `38c210a`**

21. **La regla de verificación no se adopta.** Las tres juntas suben la aceptación de parecidas 1,05 puntos, y el límite es 1. Se quita la última, como dice el punto 12. Sola cumplía (+2,1 [1,6 a 2,4]; parecidas +0,41), y encima de las otras daba 3,1 puntos de acierto.
22. **La rejilla y la lectura sin tramo se adoptan.** Solas: +7,8 [7,3 a 8,5] y +3,4 [1,7 a 5,8]. Juntas: **de 50,2 a 63,4 %, +13,2 [9,9 a 17,9]**; en los intentos de 0,5 s o más, +8,5 [7,2 a 8,9]. Parecidas, +0,57; cualquiera, +0,04; la seña que más pierde, −5.
    A 30, +10,9; a 8, +16,5. En PopSign, +3,2 [0,7 a 6,3]. A 30 hay una seña que pierde 13 puntos: el límite de 15 solo rige a 15 cuadros por segundo, y tampoco se pasa.
23. **Avisos de encuadre:** 90 % y 100 % de los mal encuadrados, 0 % de los que están bien. Cumplen.
    **Un cambio posterior a la comprobación:** también salían en el 21 % de los videos completos de esta mitad, que son verticales; la persona llena el ancho y acierta casi igual (83 y 88 %). Ahora el aviso del borde pide además más de un ancho de hombros libre al otro lado.
    El límite sale de la mitad que elige: 2,25 o más en los videos corridos, 0,54 en el único completo con aviso. Con eso baja al 0 %, y lo demás no cambia. No toca ninguna decisión de la app.
24. **Mirar de cerca (R1): descartado.** En la mitad que elige, 48 videos. Con la cámara de hoy pierde 4,2 puntos al 20 % de ancho de hombros y 16,7 al 13 %; con una de 1 920, +4,2 y −4,2. La persona quieta no tiembla más. No llega al punto 11.
25. **Dos procesos de visión: se adoptan,** si el equipo tiene 8 núcleos o más.
    - (i) Con tarjeta gráfica, de 17,3 a 25,2 cuadros por segundo; sin ella, de 7,6 a 12,1. En otra sesión, con la máquina más ocupada, de 12,8 a 20,3 y de 7,7 a 13,2. Tiempo de decisión con tarjeta: mediana de 17 ms antes y 15 después.
    - (ii) En PopSign, dos extractores a 30 aciertan 76,9 % y uno a 15, 76,3 %.
    - (iii) En asl-signs, de 17 a 25: +1,8 [1,8 a 1,8]; de 8 a 12: +3,9 [3,9 a 4,0]. Parecidas, +0,03 y −0,01. La seña que más pierde, −13 y −14: cumple por poco.
    - **Con tarjeta gráfica no consta que sirva en los intentos de 0,5 s o más:** +0,8 [−0,8 a 1,4]. De 8 a 12 sí: +2,9 [0,6 a 3,8]. El punto 21 de D-PN-13 pide eso a 15 cuadros por segundo; el punto 7 de aquí, escrito antes de medir, no lo pedía. Se adopta con esa salvedad.
26. **Avatar quieto: descartado.** Sin tarjeta gráfica sumó 15 % y 11 % de cuadros en dos sesiones, y hacía falta 25. Con dos procesos no añade nada.

## D-PN-15 — N04: engranaje e inicio con el estado del proyecto (2026-12-27)

1. **Settings sale de la lista del menú** y queda como engranaje, al final y a la derecha: 48 × 48 px, nombre accesible "Settings", `title` al pasar el cursor y la misma marca de página activa. En el menú del celular lleva ícono y palabra. Se usa `title` y no un globo propio: el globo taparía la página y tendría que poder cerrarse con el teclado (WCAG 1.4.13).
2. **De 768 a 1023 px el menú va algo más junto** (12 px a cada lado en vez de 16). En 768 sobran unos 140 px: cabe "Numbers" cuando N08 lo añada.
3. **`lib/roadmap.ts` es la única fuente** del estado y de los límites. Solo lo disponible lleva ruta; el tipo no deja ponerla en lo demás. `nc` oculta lo que usa modelos no comerciales si están apagados; `laptop` quita el enlace en un celular y dice por qué.
4. **Qué es "In progress" hoy:** Numbers (N01 ya identificó sus videos), reconocimiento de palabras (N03) y precisión de las señas (lotes de I8). Words por categorías queda en "Planned", porque no se ha empezado: lo mueve N05.
5. **La revisión por una persona que domine ASL es "Planned".** La pantalla `/review` existe, pero no hay ninguna aprobación.
6. **La tarjeta con My progress, Test drive y Labs desaparece.** Las tres pasan a "Available now": dos listas con lo mismo confundirían.
7. **Aviso de alcance:** conserva lo que decía y suma los límites. "Its references are not yet validated by a Deaf signer" pasa a ser "No sign has been approved yet by a Deaf or fluent ASL signer".
8. **El nombre accesible de cada enlace es todo lo que se lee,** nombre y frase. La primera versión daba solo el nombre, con la frase como descripción, y `a11y.spec.ts` la rechazó (WCAG 2.5.3).
9. **"Available now" es más ancha** y usa el morado lleno; "In progress" va en amarillo y "Planned" en gris. No se usa el verde, que es solo para aciertos. Entre 768 y 1023 px ocupa una fila entera, con las otras dos debajo.

## D-PN-16 — N05: Words por categorías (2026-12-27)

1. **`lib/categories.ts` tiene el orden, el nombre y el ícono; `lib/categories.json`, de una a tres categorías por palabra,** la principal primero. La palabra sale en todas las suyas. Cubre las 1 916 visibles, las 37 del diccionario que solo se ven sin los videos y `past`, el nombre del clip de BEFORE.
2. **Se asignaron leyendo cada palabra,** sin ASL-LEX. El sentido sale del título o de la lección del video, y en las dudosas, de sus cuadros: FALL es el otoño; ORANGE, el color; WATCH, el reloj; WAVE, la del mar; FAIR, lo justo; RIGHT, lo correcto. Los títulos y cuadros no están en git.
3. **Criterios:** las palabras de función (FOR, THAT, CAN) y los pronombres van en "Greetings & basics"; las letras sueltas, los modismos y la lingüística, en "Deaf culture & ASL"; los países y estados, en "Places & travel"; las nacionalidades, en "People & family".
4. **"Other" queda vacía y no se muestra.** El mínimo de 5 palabras no se le exige: es el lugar de las palabras nuevas, y vacía es lo mejor que puede estar. El máximo de 3 % sí. El mínimo se cuenta por categoría principal, que es lo más exigente.
5. **Dirección:** `?c=` categoría, `?w=` palabra y `?q=` lo escrito. La palabra manda: si no es de esa categoría, se abre la suya. `q` no estaba en el plan; hace falta para que Atrás devuelva la búsqueda. Escribir no hace ninguna petición; al recargar viaja al servidor propio, como ya pasaba en Look up.
6. **Historial:** entrar en algo suma un paso; cambiar de palabra dentro de la lista, no. Atrás vuelve de una vez a las categorías.
7. **La búsqueda** ordena: igual, empieza así, contiene. Muestra 100 como máximo y dice cuántas hay.
8. **Las preguntas llevan su "Low accuracy" ya en la tarjeta** (cinco de siete): ponerlas primero sin decirlo enseñaría mal lo fundamental. Es el mismo estado que muestra el reproductor.
9. **Consejo de las cejas:** en las siete, `browDown` del avatar da de media entre 0,01 y 0,12 sobre 1. Por eso el texto dice que casi no las mueve. Si N06 lo cambia, hay que cambiar el texto (`WordsHome.tsx`).
10. **`roadmap.ts`:** "Words by category" sale de "Planned" y se funde con "Dictionary", que ya llevaba a `/words`. Dos entradas con el mismo destino confundirían.
11. **Se quita la casilla "Only question words (WH)":** la reemplaza el bloque de preguntas.

## D-PN-17 — N06: señas de las preguntas (2026-12-27, escrito antes de medir)

Los puntos 1 a 9 se escribieron con los 13 candidatos ya extraídos y vistos en sus videos, pero sin medir ninguno ni verlo en el avatar.

1. **Causa de fondo.** `glosa_de()`, de `extraer.py`, solo acepta títulos en mayúsculas, guion y apóstrofo. Los videos de Lifeprint de WHO, WHEN, WHY y WHICH terminan en un signo de interrogación de ancho completo, así que quedaron fuera. Por eso las preguntas salieron de trozos de oraciones, y WHO, de una plantilla sin video.
2. **Fuente.** Primero, un video de Lifeprint con esa seña sola; si no hay (HOW), un tramo de una oración con la seña entera. Learn How to Sign solo confirma la forma: Lifeprint es la referencia del diccionario. WHOSE no tiene video en ninguna de las dos y no aparece.
3. **Método.** Los ajustes y los pasos de limpieza que ya existen, con sus pesos. Ningún umbral cambia. Cada candidato se prueba con el ajuste 1 y los de contacto que le correspondan (cara, 6; manos, 7). La muñeca quieta (4) y el giro de la mano (14), solo si los anteriores no cumplen.
4. **WHEN, WHY, WHICH y HOW** ya tienen clip. Un clip nuevo se activa si:
   - ninguna medida que hoy pasa deja de pasar, en ningún avatar;
   - recorrido, temblor, dedos que se atraviesan, saltos y mano hundida no empeoran contra el mismo clip nuevo sin ajustar, como en D-I8-33: el de hoy sale de otro video y dura otra cosa;
   - cuenta menos motivos de ROJA que el de hoy, sumando los dos avatares, las señales de D-I8-60 y la mirada del punto 6;
   - su lámina y su tira de movimiento, miradas, muestran la seña del video mejor que las de hoy.
5. **WHO, HOW MANY y HOW MUCH** no tienen clip de video. Como THANK YOU (D-I8-27): el candidato que menos falla, si la seña se reconoce a la vista. Si falla algo, sale con su aviso. Si no se reconoce, HOW MANY y HOW MUCH no aparecen y WHO sigue como está.
6. **Mirada con número.** El juicio "distinta" va atado al clip: al cambiarlo, el aviso de WHY y HOW se quitaría sin que nadie mirara. Por eso cada clip que se vaya a activar entra en láminas como las de P-32, mezclado con 16 de control (8 ROJA por forma, palma o lugar y 8 AMARILLA; hash `N06-control:<palabra>`, orden `N06-orden:<palabra>`). Juicio 0, 1 o 2, guardado una sola vez antes de ver las medidas de ese clip. Un 2 lo deja ROJA.
   **Su límite:** reconozco las preguntas en la lámina, así que no es de verdad a ciegas. Lo juzga Claude, que no domina ASL.
7. **Entre candidatos** de la misma palabra: menos motivos de ROJA; si empatan, menor p90 de las yemas, promedio de Woman y Man.
8. **Excepción a dos reglas de los lotes.** WHEN es del conjunto fijo de D-I8-21; WHICH, HOW y WHY volvieron a su clip por P-25 (D-I8-47). N06 pide rehacerlas y aquí cambia el video, no solo el ajuste, así que pueden entrar en un lote de otro video. El ajuste descartado en P-25 no vuelve. `lotes.mjs comprobar` sigue exigiendo que las otras 19 del conjunto fijo y todo lo ajeno al lote den los mismos valores.
9. **Volver atrás:** quitar la palabra de `palabras` en `private/i8/activos.json`. Los clips anteriores no se tocan.

**Después de la primera ronda (13 candidatos, 39 pruebas y 7 más), antes de la segunda mirada**

10. **Primera mirada,** guardada antes de abrir las medidas: WHY, WHICH (la del video a 24 cuadros por segundo), HOW (dos de tres), HOW MANY (los tres) y HOW MUCH (los dos), 1; WHO, WHEN, la otra WHICH y la otra HOW, 2. Los controles recibieron un 2 en 3 de 8 ROJA y en 1 de 8 AMARILLA.
11. **WHO.** El video dobla el índice sobre el mentón. Los puntos de la mano lo traen (unos 80°), pero el ajuste lo endereza a unos 40. Se prueban las partes del ajuste de D-I8-42 (75 y 50 %) junto con el contacto con la cara.
12. **WHEN.** Sin juntar las manos, los índices quedan a 4 cm. Con la séptima vuelta se tocan (0,8 cm), pero el recorrido de Woman pasa de 0,66 a 1,58 porque la mano izquierda también se corre. Se añade el paso de altura de la duodécima (`alta`, en `lotes.ts`): son dos vueltas que ya existen, en una sola pasada.
    Da 1,312 en Woman, dentro de la regla por poco: 0,312 de distancia al video contra 0,34 sin ajustar. Se llegó ahí tras unas 20 variantes, y la señal de D-I8-60 sigue fallando (0,81 a 1,21), así que **WHEN conserva su aviso** aunque se active.
13. **HOW** se prueba también con las manos juntas, y WHICH, HOW MANY, HOW MUCH y WHY, con partes del ajuste, porque algún puño se veía flojo.
14. **Segunda mirada:** las variantes nuevas que cumplen la regla, con 8 controles nuevos (los siguientes por hash) y orden `N06-orden2`. Ya vi las tiras y las medidas de varias, así que vale menos que la primera. Si dos variantes de la misma palabra empatan en motivos y en juicio, decide el p90, como en el punto 7.

**Resultado, medido con el banco completo (1 953 clips) después de activar**

15. **Lo activado.** Yemas y p90, en palmas; el primer número es Woman y el segundo, Man.

    | Pregunta | Antes | Ahora | Lote y variante | Estado |
    |---|---|---|---|---|
    | WHO | Plantilla: mano caída, no llega al mentón | Yemas 0,051 y 0,049; p90 0,134 y 0,144; a 1,2 y 0,1 cm de la cara | 233: contacto con la cara, 50 % del ajuste | ROJA → AMARILLA |
    | WHEN | Manos a 4 cm; yemas 0,192 y 0,181; p90 0,447 y 0,422 | Manos a 0,8 y 0,9 cm; yemas 0,066 y 0,069; p90 0,196 y 0,187 | 234: manos juntas y altura | **Sigue ROJA:** amplitud 1,312 y 0,593 |
    | WHY | Distinta a ciegas: no empieza en la frente | Yemas 0,057; p90 0,224 y 0,223 | 236: muñeca quieta | ROJA → AMARILLA |
    | WHICH | Amplitud 0,738 en Man; puños como manos abiertas | Yemas 0,091 y 0,088; amplitud 0,967 y 0,834 | 236: 50 % del ajuste | ROJA → AMARILLA |
    | HOW | Distinta a ciegas: manos separadas | Yemas 0,040 y 0,035; p90 0,115 y 0,117 | 234: manos juntas | ROJA → AMARILLA |
    | HOW MANY | No existía | Yemas 0,118 y 0,092; p90 0,188 y 0,199 | 235: ajuste 1 | AMARILLA |
    | HOW MUCH | No existía | Yemas 0,144 y 0,119; p90 0,247 y 0,258 | 236: 50 % del ajuste | AMARILLA |

    El hash de cada clip está en `fidelidad_medida.json`. WHAT y WHERE no cambian. En total: 1 918 palabras visibles, 1 029 ROJA, 858 AMARILLA y 31 deletreadas.
16. **Segunda mirada:** las siete variantes activadas recibieron un 1. Los controles recibieron un 2 en 2 de 4 ROJA y en 0 de 4 AMARILLA. La mirada deja pasar cerca de la mitad de las ROJA: un 1 no prueba que la seña esté bien.
17. **HOW MUCH** usa la versión de dos manos del video, igual a HOW MANY. La de una mano se distinguía mejor, pero sumaba 3 motivos de ROJA.
18. **Límites que se ven en las láminas.** En WHO toca el mentón la yema del índice, no el pulgar, y la mano queda algo más baja que en el video. Los puños con que empiezan WHICH, HOW MANY y HOW MUCH quedan algo flojos.
    **Límites de las medidas.** En HOW no se midieron el recorrido ni el contacto entre manos, y el 29 % de lo demás tampoco: las manos se tapan una a la otra. Que se juntan se vio solo en la lámina.
    En WHEN, de las 17 variantes medidas con este video, las de Woman con el recorrido entre 0,81 y 1,21 dejan las manos a 4 cm; con las manos juntas va de 0,53 a 0,59 o de 1,31 a 1,62. En Man nunca pasa de 0,66.
    M2 no reconoce WHO en el avatar (puesto 6 en Woman y 15 en Man); con la plantilla tampoco (puesto 4). WHY sí, en los dos; antes, solo en Man. M2 no decide el estado.
19. **Cejas: el avatar casi no las baja, aunque el video sí.** De 0 a 1, contra el reposo de la misma persona, el video baja HOW MANY 0,94, WHO 0,32, HOW MUCH 0,27, WHEN 0,16, HOW 0,14, WHICH 0,11 y WHY 0,08. Al avatar le llega entre 0,03 y 0,08.
    La causa está en `faceBaseline()` (`packages/asl-core/src/rig/solve.ts`): toma como cero la mediana del mismo clip, y en una pregunta las cejas van bajas casi todo el clip. Ese paquete no se toca en N06: queda en `pn/PENDIENTES.md`, y el consejo de las cejas sigue en Words.
20. **Herramientas.** `lotes.mjs` acepta en un lote de otro video las cuatro del punto 8 (`PREGUNTAS`) y solo esas, y `comprobar` admite palabras nuevas y una plantilla que cambia de id. WHO pasa de `ASLLEX:C_01_041` a `LP:who`; la plantilla conserva su ROJA para quien no tenga los videos.
21. **Volver atrás, en detalle.** Al quitarlas de `activos.json`, WHEN, WHY, WHICH y HOW recuperan su clip anterior y WHO, su plantilla; HOW MANY y HOW MUCH salen de Words y Look up las deletrea. Después: `node tools/audit/fidelidad.mjs --todo --json docs/audit/fidelidad_medida.json` y `pnpm audit:states`.

## D-PN-18 — N07: señas de los números (2026-12-27, escrito antes de medir)

Escrito con los cuatro videos vistos y los números de hoy tabulados, pero sin extraer, medir ni ver en el avatar ningún clip nuevo.

1. **Causas de los 14 que fallan hoy.** En `one`, `six`, `nine`, `fourteen`, `fifteen`, `seventeen`, `eighteen`, `twenty one` y `twenty five`, el recorrido de la muñeca queda fuera de 0,81 a 1,21 (D-I8-60). En `ten` y `twenty` tiembla más que el video.
   En `twenty seven`, `twenty eight` y `twenty nine` (N2 de `pn/INVENTARIO.md`), la mano del video pasa **por delante** de la cara sin tocarla. El banco lo cuenta como contacto posible porque la yema cae dentro del óvalo de la cara en la imagen, y el avatar no la toca. No es un defecto del avatar. Se busca una toma con la mano al lado de la cara, no se cambia la medida.
2. **Fuentes, en este orden:** Learn How to Sign, que es la que manda si hay variantes; Atlanta Area School for the Deaf (AASD), del 1 al 100 y la única con todos los que faltan; y Lifeprint, cuando tiene ese número solo. ASL THAT y Our Berg Life solo confirman la forma: en el segundo la mano tapa la boca.
   AASD entra como tercera fuente (`aasd`) con el mismo trato que las otras dos: referencia local, nada en git ni en un sitio público.
3. **Corte.** De un solo tramo del video, sin juntar nada. Empieza cuando la mano ya sube o ya tiene la primera cifra y termina antes de que cambie hacia el número siguiente: ningún cuadro del clip puede mostrar otro número. Cada corte se mira.
4. **Método.** El camino de las demás palabras y los ajustes y pasos que ya existen, con sus pesos. Ningún umbral cambia. Cada candidato se mide sin ajustar y con los ajustes 1, 4 y 9; el 12 y el 14, solo si ninguno de esos queda sin fallas.
5. **Motivos de ROJA de un clip:** medidas del banco que fallan, más recorrido fuera de 0,81 a 1,21 y temblor 0,02 por encima del video, sumando Woman y Man. Es la cuenta de D-PN-17.4.
6. **Los que ya existen y son ROJA** (los 14). Un clip nuevo se activa si tiene menos motivos que el de hoy, si ninguna medida que hoy pasa deja de pasar y si su lámina muestra el número al menos tan bien como la de hoy. Si no, queda el de hoy, con su aviso.
7. **Los AMARILLA no cambian,** con una excepción: `fifty five` sale de un video titulado "55 CHILDREN". Si el clip incluye CHILDREN, muestra otra cosa y se rehace.
8. **Los que faltan** (0, 31 a 39, 41 a 54, 56 a 69, 71 a 89, 91 a 99 y 1 000). Se activa el candidato con menos motivos. Si empatan, decide el orden del punto 2 y, dentro de la misma fuente, el menor p90 de las yemas. Si falla algo, sale con su aviso. Si el número no se reconoce a la vista con ningún candidato, no se activa y consta que falta. 1 000 000 usa `million`.
9. **Mirada.** La lámina de cada número, contra su video: palma, pulgar, cantidad de dedos, movimiento y dirección. La hago yo, sabiendo el número, y no domino ASL.
10. **Lectura a ciegas.** Un subagente que no sabe qué número es lee tiras del avatar, con código en vez de nombre y en el orden del hash `N07-orden:<glosa>`. Lee todos los números, también los que no cambian. Otro lee las tiras de los videos, con otros códigos: así se separa lo que no se lee en el avatar de lo que tampoco se lee en el video.
    Cada lectura se guarda una sola vez. **Un número nuevo que se lee como otro en el avatar y bien en el video no se activa** hasta tener una versión que se lea; esa segunda lectura la hace un subagente nuevo. Los demás fallos se anotan en `pn/NUMEROS.md`.
11. **Excepción a P-25.** `six`, `nine`, `ten`, `seventeen` y `twenty` volvieron a su clip por P-25 (D-I8-47) y no admiten lotes. N07 pide repetirlos, así que pueden entrar, pero solo si cambia el video. El ajuste descartado entonces no vuelve.
12. **Volver atrás:** quitar el número de `palabras` en `private/i8/activos.json`. Los que ya existían recuperan su clip; los nuevos salen de Words y se deletrean.

**Añadido después de la primera lectura a ciegas y antes de medir los reemplazos** (mismo día):

13. **Primera lectura.** En el video se leen bien los 103. En el avatar, 95. Fallan cinco que cambian o son nuevos: 55 (leído 25), 66 y 77 (22), 88 (55) y 1 000 (1 000 000). Y tres que no iban a cambiar: 7 (77), 8 (88) y 1 000 000 (0).
14. **Los cinco primeros** siguen el punto 10: otra versión y otra lectura.
15. **`seven` y `eight` se añaden a la excepción del punto 7.** El punto 10 mandaba solo anotarlos, pero N07 pide que ningún número muestre otro, y estos lo muestran: a mitad del clip la docente sube la mano para insistir y la baja, y parece la cifra dos veces. Se prueban tramos sin ese gesto.
    Cambian solo si el clip nuevo no tiene ningún motivo de ROJA (punto 5), su lámina es al menos tan clara como la de hoy y lo lee bien un lector nuevo. Si no, queda el de hoy y se anota. `eight` es de P-25: entra en la excepción del punto 11.
    **1 000 000 deja de usar `million`.** Ese clip es la palabra MILLION, sola y con una mano; Learn How to Sign enseña el número con el 1 delante, igual que 100 y 1 000. Se añade `one million` con las reglas de los que faltan (punto 8), y `million` sigue como está. Si no sale bien, 1 000 000 vuelve a usar `million`.
16. **97 cambia de fuente.** En el video de Learn How to Sign la otra mano señala la muñeca para explicar, y el avatar levanta ese brazo sin motivo. No es parte del número.
17. **Lecturas siguientes.** Las hace cada vez un subagente nuevo, con otros códigos y otro orden (hash `N07-orden-2:<glosa>`, y así). Los reemplazos van mezclados con otros números que ya se leyeron bien, para que nadie sepa cuáles están en duda.
18. **Tercera lectura, la última** (escrito después de la segunda y antes de prepararla). En la segunda se leen bien 7, 8, 55, 97, 1 000 y 1 000 000. Los dobles 66, 77 y 88, ahora de AASD, se leen 16, 17 y 18, y el 17 se lee 77. Los distingue el movimiento: 16 a 18 repiten el giro de la muñeca y los dobles lo hacen una vez. Con 10 cuadros por seña eso no se ve: el 17 dura 4 s.
    Se dan 20 cuadros por seña, en el avatar y en el video, con dos lectores nuevos. Entran 16 a 19, 66, 77, 88 y 99, otros dos que también fallaron (72 y 100) y varios que se leyeron bien. Para 66 se añade un corte del video propio de Lifeprint.
    Antes de la lectura, 17 y 18 se cortan otra vez del mismo video: la docente mostraba después un 7 y un 8 quietos, y eso no es parte del número. A los lectores se les dice cómo se distinguen 16 a 19 de los dobles.
    Este resultado es el que vale, y no hay más lecturas. Un número nuevo que en el avatar se lee como otro y en el video se lee bien no se activa. Los demás fallos se anotan.
19. **Una excepción a "no hay más lecturas"** (escrito después de la tercera y antes de medir). En la tercera se leen bien 16 a 19, 66 (AASD), 77, 88, 99, 7 y 8. No se activan `thirty three` (leído 13) ni `forty four` (14) con el clip de Learn How to Sign. `seventy two` se lee 2 también en el video: mi corte empezaba tarde y dejaba fuera casi todo el 7. `one hundred` se leyó 100, 51 y 15: el clip de hoy muestra 1, C y otra vez 1.
    Se prueban clips **distintos**: 33 y 44 de AASD, como los demás dobles; 72 con el 7 entero; y 100 sin la repetición, con la condición del punto 15. Los lee un subagente nuevo, mezclados con otros. No se repite la lectura de ningún clip ya leído para conseguir otro resultado. El que se lea como otro número no se activa y consta que falta; en 100 queda el de hoy.
20. **Repaso de los 17 que no cambian** (escrito después de activar los 86 y antes de cortar ni medir nada de esto). Al mirar otra vez sus tiras con una sola pregunta, si el clip enseña algo más que el número, salen cuatro.
    En 22, 26, 70 y 90, el clip empieza con el final de una repetición anterior: se ve la mano ya abajo y luego 22, 6 y luego 26, 0 y luego 70, 0 y luego 90. 23, 24, 30 y 40 repiten el número entero y se quedan.
    Se cortan otra vez, por este orden: un tramo del mismo clip sin lo que sobra; otro video de Learn How to Sign; AASD. Se activan con la condición del punto 15: ningún motivo de ROJA, lámina al menos tan clara y bien leído por un lector nuevo. El lector los recibe mezclados con otros, con 20 cuadros por seña, una sola vez. El que no cumpla se queda con el clip de hoy y se anota.

### Resultado de N07 (2026-12-27)

21. **Los 103 números quedan con seña y sin "Low accuracy".** Se midieron unos 200 cortes, casi todos con varios ajustes. Cambian 90: 68 nuevos, 19 con otro video y 3 con otro corte del mismo (punto 20). 68 de los 103 salen de AASD y 35 de Learn How to Sign. Los 90 tienen 0 motivos de ROJA. Lotes 237 a 243; la tabla está en `pn/NUMEROS.md`.
    Con el banco completo (2 047 señas), las palabras ROJA pasan de 1 029 a 1 015 y las AMARILLA, de 858 a 940. `lotes.mjs comprobar`, tras los lotes 237 a 242 y otra vez tras el 243: cambian solo los de esos lotes y nada falla más que antes. Ningún umbral cambió.
22. **Los 14 que fallaban** ya no fallan. En 27, 28 y 29 la mano de AASD va al lado de la cara, no delante. El `fifty five` de antes incluía CHILDREN (punto 7) y ahora es solo el número.
23. **Lecturas a ciegas,** con subagentes. Aciertos por ronda:

    | Ronda | Cuadros por seña | Avatar | Video | Fallos en el avatar |
    |---|---|---|---|---|
    | 1 | 10 | 95 de 103 | 103 de 103 | 55, 66, 77, 88, 1 000, 7, 8 y 1 000 000 |
    | 2 | 10 | 18 de 25 | 21 de 25 | 66, 77, 88 y 99 (leídos 16, 17, 18 y 19), 17 (77), 72 y 100 |
    | 3 | 20 | 13 de 19 | 18 de 19 | 22, 33, 44, 72, 100 y el 66 de Lifeprint |
    | 4 | 20 | 11 de 12 | 12 de 12 | 13, leído 15 |
    | 5 | 20 | 10 de 10 | 8 de 10 | Ninguno |

    Los clips que fallaron en la ronda 1 o en la 3 se cambiaron. Con el clip activo, cada uno de los 90 que cambian se leyó bien en su última lectura.
    **13 es el único con el último intento fallido** (15). No cambia (punto 7): otros dos lectores lo leyeron bien y su tira muestra pulgar, índice y medio, como el video. En la ronda 5, los dos fallos del video son 67 (87) y 96 (98), que en el avatar se leyeron bien.
24. **Lo que limita esas lecturas.** Son imágenes sueltas, no movimiento, y las lee un modelo que puede equivocarse igual que yo. Hubo cinco rondas: con varios intentos es más fácil acertar, y por eso la tabla dice cuántas de cuántas.
    En la ronda 3 la pista que di tenía un error: decía que los dobles se desplazan una sola vez, y los de 22 a 55 rebotan con la palma hacia abajo. Pudo influir en el fallo de 22 y en los de 33 y 44. La corregí en la ronda 4. A los tres se les cambió el clip igualmente.
25. **Variantes que no se usan.** 66, 77 y 88 de Learn How to Sign llevan la palma hacia abajo y rebotan, y en el avatar no se leen; se usan los de AASD, con la palma al frente. 33 y 44, igual. De 16 a 19, AASD pasa por el 10 y Learn How to Sign repite un giro: manda Learn How to Sign (punto 2).
26. **`one hundred`** muestra ahora 1 y C una sola vez. El clip anterior era AMARILLA y repetía el 1, y se leyó 51 y 15. Es una excepción al punto 7, como `seven` y `eight` y las cuatro del punto 20. `twenty six` sale de AASD porque en los tramos de Learn How to Sign el dedo pasa por delante de la cara y suma fallas.
27. **Corregido por el camino:** `lotes.ts` pasaba a un clip de otro video el ajuste del clip anterior, y `lotes.mjs` rechazaba por eso los números que ya estaban ajustados.
28. **Volver atrás, en detalle** (precisa el punto 12). En `palabras` de `private/i8/activos.json`:
    - Los 68 nuevos: quitar la línea. Salen de Words y se deletrean.
    - `six`, `eight`, `nine`, `ten`, `fifteen`, `seventeen` y `twenty`: quitar la línea. Vuelve el clip de antes.
    - `one`, `seven`, `fourteen`, `eighteen`, `twenty one`, `twenty five`, `twenty seven`, `twenty eight`, `twenty nine`, `fifty five`, `one hundred`, `twenty two`, `twenty six`, `seventy` y `ninety`: poner `"palabras/ajustadas_antes.json"` en vez de `"palabras/ajustadas.json"`.

    Después: `node tools/audit/fidelidad.mjs --todo --json docs/audit/fidelidad_medida.json`, `node tools/audit/inventario.mjs --json docs/audit/inventario_visible.json` y `pnpm audit:states`.

## D-PN-19 — N08: sección Numbers (2026-12-27, escrito antes del código)

1. **Rutas.** `/numbers` (Learn), `/numbers/count` y `/numbers/guess`, con pestañas como Spelling. `?n=7` abre un número. "Practice" no sale hasta que N09 lo tenga: una pestaña que no hace nada engaña.
2. **De dónde sale cada número.** `lib/numbers.ts` dice el valor, la palabra y la indicación. El clip, el origen y el estado se leen de los mismos índices que Words, con la misma regla: un número no tiene dos versiones ni un estado escrito a mano. Si falta su clip, consta como no disponible y no se arma con otros.
3. **La indicación** describe lo que se ve en el clip **activo**, no la teoría. Miré antes las tiras de los 103, video y avatar. De 26 a 99 sigue un patrón (una cifra y luego la otra, palma al frente); 20 a 25, los dobles y las decenas llevan la suya. No dice derecha ni izquierda, porque se refleja para zurdos.
4. **Grupos de Learn:** los cinco de §5 (0–10, 11–19, 20–29, decenas y grandes) y uno más, 31–99, porque N07 dejó también esos.
5. **Count tiene un solo reloj,** el del reproductor. Al terminar una seña la sostiene y después pasa a la siguiente; el número grande cambia con ese mismo reloj. Los ritmos cambian la velocidad y la pausa: Slow 0,75× y 1,5 s; Medium 1× y 0,8 s; Fast 1,25× y 0,25 s. No es un metrónomo: hay clips de 0,8 s y de 4,1 s, y para igualarlos habría que deformarlos.
6. **Guess.** Solo números que no son `low`. Tres tamaños: 0–10, 0–20 y todos. Diez preguntas sin repetir número. Opciones falsas por parecido, en este orden: misma decena con la última cifra de 6 a 9; 13 y 30, 67 y 76, 66 y 16; las grandes entre sí; el anterior y el siguiente; y después las demás. En el juego no hay "Reference video": los videos llevan el número escrito.
7. **Progreso.** Cada respuesta va a la base que ya usa "My progress" (`signseal-progress`), con su propio tipo, y se borra con lo demás. Nada sale por la red.
8. **Learn y Guess sostienen el número 1 s** (añadido al ver las primeras capturas). Hay clips de 0,8 s y el reproductor usa sus primeros y últimos cuadros para subir y bajar el brazo: casi no se alcanzaba a ver. Por eso mismo, la última seña se sostiene **antes** de que baje el brazo. Los clips y la vista de Words no cambian.
9. **Sin los clips privados,** las tres pestañas dicen que los números no están en esta versión, sin avatar. El inicio tampoco los ofrece como disponibles.
10. **En un celular, la lista de Count va debajo del avatar** (añadido al ver las capturas). Arriba quedaban solo los controles, y quien cuenta empezaba fuera de la pantalla.
11. **El segundo clic de un doble clic no responde en Guess.** Al pulsar "Start" dos veces, el segundo clic caía sobre una respuesta y la contaba.

## D-PN-20 — N09: números con la cámara (2026-12-27, escrito antes de medir)

**Datos.** Solo ASL-HG (CC BY 4.0, DOI 10.17632/j4y5w2c8w9.1): 100 fotos por persona y dígito. Se usan P1, P2, P3, P4, P6, P7, P8 y P9; **P5 y P10 no se leen**. De las 7 200 fotos del 1 al 9 se quita una copia de cada repetida exacta; no hay ninguna repetida entre personas ni entre números. El 0 queda fuera: se hace con dos manos.

1. **Mismo camino que la app.** Los puntos los extrae el MediaPipe del navegador (`VisionClient`, modo video). Cada foto se pega en un cuadro de 960×540, en el recuadro de fábrica, y se manda la parte que mandaría `lookAt`. Primero un cuadro vacío, después la foto 6 veces; cuentan los 5 últimos, que son una ventana. Tamaños: 320, 200 y 130 px. **Decide 200;** los otros se informan.
2. **Qué es un acierto.** La app dice "correcto" para el número que muestra la foto, con los umbrales de las letras sin tocar (primera opción y p ≥ 0,7, `LetterWindow`). Una foto en que MediaPipe no ve la mano es un fallo.
3. **Validación:** ocho modelos, cada uno sin una persona (ni sus números ni sus letras). El que se entrega se entrena después con las ocho, con la misma receta.
4. **Metas:** cada una de las 8 personas ≥ 90 %, y cada número ≥ 80 % (media de las 8). El número que no llega no se pide.
5. **Otro número no da verde.** Se prueba cada foto contra los otros ocho números. Aceptadas por error: ≤ 1 % en total y ≤ 5 % en cualquier pareja (pedido, mostrado). Si una pareja pasa del 5 %, ese número pedido no entra.
6. **Receta fija, sin buscar la mejor:** red de una capa oculta de 32 sobre los 21 puntos, con la muñeca en el origen, el tamaño de la palma como unidad y la palma vertical. Diez salidas: 1 a 9 y "ninguno", aprendido de 15 letras de las mismas personas que no se parecen a un número (A C E G H I L M N O P Q S T Y; sin la I de P6, que es copia de la de P5). Las otras 11 no se usan: V, W y F son el 2, el 6 y el 9, y B, D, J, K, R, U, X y Z se les parecen demasiado. Tres semillas: se entrega la 0 y se informa la diferencia. Si no llega a la meta, se puede cambiar la receta **una vez**, y se dice.
7. **La palma.** Se cuenta en cuántas fotos se ve la palma y en cuántas el dorso. Una orientación entra solo si se midió con fotos reales y cumple 4 y 5. **Un giro calculado de los puntos o una mano dibujada informan, pero no habilitan nada.** Si el dorso no se puede medir, la pantalla pide la palma, reconoce el dorso por la geometría para decir "gira la mano" y no lo da por bueno. En las fotos de palma, tomar la palma por dorso: ≤ 1 %.
8. **Zurdos:** las mismas fotos reflejadas, que son la mano izquierda de verdad. Mismas metas.

**La mano abierta y el 5**

9. Mientras se pide el 5 (cuenta previa, intento y resultado), la mano abierta es una respuesta y no una orden: no pausa. La que queda en alto después del 5 tampoco pausa el siguiente ni empieza otra sesión: hay que cerrarla 0,5 s, como ya se hace con la que empezó la sesión.
10. Al revés también: la mano abierta con que se empezó o se siguió no vale como respuesta si el primer número es el 5. Hay que soltarla. Para que casi nunca pase, el 5 no abre una sesión, salvo que la persona lo elija.
11. Con el 5 en pantalla se pausa con el botón o la barra espaciadora. En la pausa, la mano abierta sigue la sesión, también si el que viene es el 5.

### Primer resultado de D-PN-20 y único cambio de receta (escrito antes de volver a medir)

12. **La primera receta no llegó.** El 1 quedó en 78,4 % (meta 80) y P6 en 88,9 % (meta 90), por lo mismo: el 1 de P6 dio 0 %. Los otros ocho números, entre 97,8 y 100 %; aceptadas por error, 0 %.
13. **Causa:** la G es un 1 acostado, y la entrada endereza la mano antes de leerla. Al poner la G en "ninguno", la red aprendió a rechazar un 1 con el pulgar al lado del índice, que es como lo hace P6. Con la misma lógica, la H es un 2, y la P y la Q son esas formas hacia abajo.
14. **El cambio, y ya no hay otro:** G, H, P y Q salen de "ninguno", que queda con 11 letras. Lo que las distingue es la inclinación, así que eso lo decide una regla: **una mano a más de 45° de la vertical no se lee**, y la pantalla pide apuntar los dedos hacia arriba. En las fotos, los números llegan a 22° y la G va de 41 a 70°. Lo demás de la receta y las metas no cambian.
15. **Consecuencia:** como el cambio se eligió viendo el fallo de estas mismas 8 personas, la segunda cifra es más optimista que la primera. Se informan las dos.

### Resultado final de D-PN-20 (semilla 0, fotos de 200 px)

16. **El 1 no llega y no se pide:** 77,5 %. En cinco personas acierta siempre; en P8, nunca, en P6, el 44 % de las veces, y en P3, el 76 %, porque ahí MediaPipe no ve la mano en algunas fotos. P6 y P8 dejan el pulgar al lado del índice y no sobre los dedos.
17. **Del 2 al 9 entran:** de 97,9 a 100 % por número. Sin el 1, cada persona queda entre 97,3 y 100 %; con él, P8 quedaba en 88,9 %. Aceptadas por error: 0 % en total y 0,13 % en la peor pareja (se pide el 4 y se muestra el 7).
18. **La semilla 2 daría 80,6 % en el 1, y no se usa.** La regla fijaba la 0. Escoger la que pasa, o cambiar otra vez la receta con las mismas 8 personas, sería ajustar la cifra. Hacen falta manos nuevas.
19. **La red conserva la salida del 1:** así, un 1 en lugar de otro número se reconoce y no da verde.
20. **El dorso no se puede medir:** se ve la palma en las 28 424 lecturas con mano. Con los puntos girados por cálculo acierta 95,8 %, pero eso no habilita nada (punto 7). La práctica pide la palma en todos los números y dice "gira la mano" si ve el dorso.
21. **Zurdos (fotos reflejadas):** las mismas conclusiones; el 7 baja a 92,3 %.

### La pantalla

22. **La sesión es la de Practice letters** (`LetterSession`), con otro lector y otros textos: ocho números, cada uno una vez, y los fallados vuelven al final.
23. **El avatar enseña la mano sola,** porque el recuadro normal encuadra también la que descansa y la que seña queda chica. Del 2 al 5 la muestra girada, con la palma al frente; el cuerpo, al lado, sigue con la palma hacia él, y un aviso explica la diferencia.
24. **Un dorso o una mano acostada explican el fallo** mejor que "muestra la mano": si la mano entró tarde y estuvo de dorso, el resultado dice que gire la palma.
25. **Los intentos no van al registro de uso,** que solo admite los modos de su esquema (`packages/contracts`, vetado en esta serie). Los tiempos sí se guardan, aparte de los de las letras.

### Que las letras midan igual (escrito antes de medir)

26. **Decisiones:** la misma secuencia de manos, por el motor, `LetterFeed` y la sesión de `af471db` y por los de ahora. Tiene que salir lo mismo en cada cuadro: probabilidades, decisión, barra, aviso y estado. Una sola diferencia es un fallo.
27. **Rendimiento:** como en D-ML-02. `perf.people.spec.ts` en `af471db` y ahora, tres veces cada uno, alternando y sin nada más mío corriendo. En las letras, la mediana de cuadros por segundo no baja más de 5 %, ni sube más de 5 % la de la latencia (`decision_ms`, p50).

**Resultado.** Las dos se cumplen.

28. **Decisiones: idénticas** en los 18 000 cuadros, con las dos manos, con sostén y sin él. Pasan por todos los estados: aciertos, fallos, pausas y resúmenes. La comparación sí distingue: con un solo cuadro más de sostén en la copia, dio distinto.
29. **Rendimiento:** 22,0 → 23,9 cuadros por segundo, y 31,8 → 30,7 ms de latencia. La diferencia a favor es variación entre corridas, no una mejora: ese código no cambió.

**Después de la primera comprobación del ejecutor** (mismo día; sin umbral escrito antes, así que solo informa)

30. **El sostén que se ve en pantalla es el mismo.** Una E2E de las letras falló una vez: 0,315 s entre "sostén" y "correcto", con mínimo de 0,33 y la máquina saturada por otro proyecto. Se midió en `af471db` y ahora, alternando, 80 letras cada uno, con el navegador en dos núcleos disputados por otros diez procesos: mediana 0,399 → 0,397 s, y del percentil 5 al 95, 0,377–0,434 → 0,374–0,435. Ninguna bajó de 0,33, así que **el fallo exacto no se reprodujo**. El margen de la prueba no se tocó.

## D-PN-21 — N10: plan del modelo candidato de palabras (2026-12-27, escrito antes de entrenar)

**Por qué reentrenar.** N02 dice que M2 pesa: con la mano a la vista, el intento entero y 0,5 s o más, falla el 15,5 %. N03 dejó la app a 5,7 puntos de lo que M2 puede dar a 15 cuadros por segundo, y a 9,8 a 8. **Qué ataca:** sobre todo la seña que llega con cuadros y manos perdidos, y no las parejas parecidas, que son el 2 % de los fallos.

Al escribir esto solo se había comprobado que los tres M2 de v4, sobre los datos rehechos, dan las cifras publicadas en asl-signs (0,7246 · 0,7262 · 0,7229), y cuánto tarda una época (unos 14 s). Ningún modelo nuevo se había entrenado.

**Datos y licencias**

1. **Se entrena solo con asl-signs, partición `train`:** 55 359 intentos de 15 personas. CC BY 4.0 según la copia local, todavía sin confirmar en Kaggle (`pn/PENDIENTES.md`). Las etiquetas auxiliares son de ASL-LEX (CC BY-NC 4.0), como en M2: **el candidato tampoco sería de uso comercial.**
   `pn/INVENTARIO.md` decía que M2 se entrenó también con ASL Citizen y WLASL. **No es así:** su configuración dice 55 359 intentos, que son exactamente los de asl-signs. Esos dos conjuntos solo decidían cuándo parar.
2. **ASL Citizen y WLASL no se usan para nada.** §4.1 no los admite y no hacen falta: los registros de v4 guardan el acierto en asl-signs época por época, y con eso se compara la reproducción.
3. **Ninguna persona en dos partes:** 15 entrenan, `34503` y `61333` eligen, `49445` y `18796` comprueban. Son las mitades de D-PN-13.2. La partición `test` no se lee; el constructor de datos de v4 sí lo hacía, y por eso hay otro (`tools/modelo/datos.py`).

**Reproducir M2**

4. La receta de v4 con su mismo código, semillas 0 y 1. La mejor época en la mitad que elige debe quedar a 1 punto o menos de lo que dio v4 con esa misma cuenta (72,6 · 73,0 · 72,5; media, 72,7). **Si no llega, N10 termina ahí.**

**Qué se prueba, de a una, sobre la receta de M2.** Misma red, mismo tamaño y misma entrada.

5. **`cuadros`:** dos copias de cada intento pasadas por el camino de la app con una cámara de 7 a 26 cuadros por segundo (reposo, rejilla y tramo). Cada época toma al azar el original o una copia. **`manos`:** dos copias en que la mano falta en los mismos cuadros en que le faltó a otro intento de entrenamiento.
6. **`vista`:** cuerpo girado hasta 30°, cámara inclinada hasta 20°, distinta distancia y proporción de imagen, y algo de temblor. Se normaliza de nuevo como en la app. **`velocidad`:** de 0,5 a 1,8 veces y no uniforme (M2: de 0,7 a 1,3).
7. **`dificiles`:** las 22, con el doble de intentos y más margen. **`declarada`** (añadida al mirar los datos): la mano que firma, por intento. v4 la fijaba por persona, y `37055` firma con la otra el 44,5 % de las veces: el 4 % de los intentos se enseñó por el lado equivocado.

**Cómo se elige,** con la mitad que elige y por el camino de la app: lo que el `WordsEngine` le da al modelo, volcado una vez.

8. Dos semillas (0 y 1) de cada cambio, contra las mismas semillas de `m2`. La época se elige por el acierto de la app a 15 en esta mitad, para todos igual.
9. Un cambio **sirve** si, en promedio de las dos semillas, a 15 cuadros por segundo: sube 0,5 puntos o más, sube en las dos personas y en los intentos de 0,5 s o más; a 30 y a 8 no baja más de 0,5; y la aceptación de parecidas no sube más de 0,5. `dificiles` sirve si las 22 suben 2 puntos o más y el total no baja.
10. **`juntas`:** todos los que sirven a la vez, con tres semillas (0, 1 y 2). Si sirve uno solo, ese, con su tercera semilla. Si `juntas` queda 0,3 puntos o más por debajo del mejor solo, gana el solo. Si no sirve ninguno, el candidato es el mejor de los probados y se informa como resultado negativo.
11. **Se entrega la semilla 0,** decidido ahora. No se escoge la mejor.

**Cómo se comprueba, una vez,** con la otra mitad y el banco de verdad (`pnpm audit:words` con el ONNX), contra el M2 que hoy usa la app:

12. Conviene activarlo si la semilla 0 cumple D-PN-13, puntos 12, 13 y 21, y además las semillas 1 y 2 también suben a 15.
13. **Las parecidas se cuentan de dos maneras** y ninguna puede subir más de 1 punto: con las 3 que más confunde M2, como hasta ahora, y con las 3 que más confunde el propio candidato. Un modelo nuevo puede confundir otras.
14. **Lo que no es una seña** (sin manos y movimientos cotidianos sintéticos): tomarlo por una seña no puede subir más de 1 punto.
15. Se informan la media de las tres semillas y la distancia entre ellas. **Con 2 personas, "el intervalo no incluye el cero" quiere decir que mejoran las dos.** Esta mitad ya se miró en N02 y N03, y con ella se calibró M2: no es una prueba nueva.

**Límites.** Una sola tarea de GPU a la vez y 6 horas de cómputo como máximo, contando lo que se descarte. Si no alcanza, se quita primero la segunda semilla de lo que peor vaya.

**Entrega.** En `/mnt/datos/asl-datset/derived/modelos-candidatos/`, con ficha, huellas y semilla. `?m2=candidato` lo carga solo en desarrollo y con un aviso. El modelo activo no cambia: eso lo decide la persona.

### Resultado, primera parte: qué se eligió (escrito antes de abrir la mitad que comprueba)

16. **M2 se reproduce:** 72,8 y 72,8 % en la mitad que elige, frente a 72,6 y 73,0 de v4 (+0,2 y −0,2 puntos). Se podía seguir.
17. **Sirven `cuadros` y `velocidad`.** Diferencia con `m2` a 15 cuadros por segundo, media de las semillas 0 y 1, por el camino de la app. `m2` da 70,6 %.

| Cambio | Acierto (34503 / 61333) | 0,5 s o más | A 30 | A 8 | Las 22 difíciles | ¿Sirve? |
|---|---|---|---|---|---|---|
| `cuadros` | **+0,76** (+0,67 / +0,85) | +0,74 | +0,47 | +0,92 | +0,43 | **Sí** |
| `velocidad` | **+0,79** (+1,02 / +0,57) | +0,98 | +0,93 | +0,95 | +0,25 | **Sí** |
| `manos` | −0,41 (−0,46 / −0,37) | −0,22 | −0,40 | −0,27 | −0,25 | No |
| `vista` | −0,56 (−0,66 / −0,46) | −0,37 | −0,47 | −0,09 | −0,68 | No |
| `dificiles` | −0,05 (−0,07 / −0,04) | +0,08 | −0,05 | +0,34 | **+3,02** | No: el total baja, aunque sea 0,05 |
| `declarada` | +0,01 (+0,12 / −0,09) | +0,02 | +0,10 | +0,39 | −0,06 | No |
| **`juntas`** (los dos que sirven) | **+1,20** (+1,63 / +0,81) | +1,24 | +1,02 | +1,49 | +1,30 | **Sí** |

La aceptación de parecidas no se movió en ninguno (de −0,07 a 0,00).

18. **La candidata es `juntas`.** Con sus tres semillas: 71,6 · 72,0 · 71,3 %; media 71,6, y 0,7 puntos entre la mejor y la peor. Se entrega la 0.
19. **La diferencia entre dos semillas del mismo cambio llega a 0,7 puntos,** casi tanto como lo que aporta cada cambio solo. Con dos semillas, `cuadros` y `velocidad` son indicios. Lo que decide es la comprobación.
20. **Enseñarle a M2 manos perdidas no ayudó,** y era lo que recomendaban N02 y N03. Ver la mano faltar en más intentos no le dice qué hacía esa mano.
21. **Cómputo:** 256 minutos de entrenamiento en 17 corridas, de 360 posibles.

### Resultado, segunda parte: la comprobación (una vez, 2026-12-27)

22. **El candidato no cumple y no se activa.** A 15 cuadros por segundo sube +1,4 [0,8 a 1,9], de 63,4 a 64,8 %, y las otras semillas +2,6 y +1,9. Falla en dos puntos: CEREAL pierde 24 (límite, 15) y PopSign baja 6,4 (límite, 1). La tabla completa está en `08_PALABRAS.md`; las cifras, en `palabras_n10.json`.
23. **No se probó nada más después de ver esta mitad.** Ni otra receta, ni otra semilla, ni una mezcla de modelos: sería buscar lo que pase la regla con las personas que debían comprobarla.
24. **Diagnóstico, escrito después; no decide.** En PopSign, el M2 activo es el mejor de cinco modelos con su misma receta (87,2 frente a 73,1, 80,1, 80,8 y 81,4). Y entre los dos M2 rehechos hay señas que pierden 15 y 21 puntos. Las dos reglas comparan con un solo archivo, y eso las hace depender del azar del entrenamiento. **No se cambian aquí:** queda como pregunta para la persona.
25. **YELLOW baja 18 puntos en las tres semillas:** ahí hay algo más que azar, y no se investigó.
26. **Paridad:** PyTorch y ONNX, la misma seña en 1 000 de 1 000 intentos; Python y Chromium, en 200 de 200. El exportador, con los pesos de M2, repite la release sin ninguna diferencia. El banco, con el ONNX de M2 dado como candidato, repite byte a byte las lecturas de N03.
27. **Mientras se prueba el candidato no se guardan los intentos,** ni en "My progress" ni en el registro de uso: contarían como leídos por M2.
28. **El camino de la app escrito en Python** (`tools/modelo/datos.py`) coincide con el motor en 1 200 de 1 200 intentos de hasta 210 cuadros. Con más, la app corta a los 8 s y él no: son el 2,9 % de los intentos de validación.

## D-PN-22 — N11: lo corregido al validar (2026-12-27)

Lo encontraron las capturas y un revisor sin contexto previo, que leyó todo el diff y no halló nada grave.

1. **El recuadro de la mano mostraba medio cuerpo en 2, 7 y 12.** En esos videos el brazo que no seña cuelga a 11 o 12 cm del reposo del avatar, y desde 10 cuenta como mano usada (D-I8-61). Se nombran esos tres en `ONE_HANDED` (`lib/handView.ts`). **El límite de 10 cm no se movió:** vale para todas las palabras y habría que medirlas otra vez. Medidos los 103 números, solo 1 000 y 1 000 000 usan de verdad las dos manos.
2. **`?m2=candidato` también cambiaba el modelo en Test drive,** sin aviso y guardando los intentos como de M2. Ahora solo lo carga Word practice, que avisa y no los guarda (`trial` en `useRuntime`). Solo pasaba con `pnpm dev`.
3. **Los workers quedaban vivos si fallaba la carga,** y cada reintento sumaba otros. Venía de antes; ahora se cierran.
4. **El segundo proceso de visión no puede detener la práctica.** Si no arranca en 10 s después del primero, o se cae en marcha, se sigue con el otro y sus cuadros se dan por perdidos. Que se caiga así no se ha visto: se previene.
5. **El inicio decía que no había números si se borraba `activos.json`,** la forma documentada de volver atrás, aunque quedaran los de antes. Ahora mira también el índice de Learn How to Sign, y un fallo de red no se recuerda como un no.
6. **En el sitio público, la práctica de números prometía lo que no hay:** "You can watch them all in Learn" y "The signer shows each number here". Ahora dice que no puede mostrarlos y que da una indicación escrita. Además, la tarjeta "How it works" se cortaba y su texto se salía, porque tomaba el alto de un avatar que ahí no está (`PracticeLayout`).
7. **El inicio anuncia "Clearer question words" en "Planned":** la persona pidió rehacer las siete preguntas y ese trabajo va después de la serie.
8. **No se cambió:** en Words, WHO ya no ofrece "Practice this sign", porque su seña sale ahora de un video. Es la regla de siempre para esas señas; queda como pregunta en `pn/PENDIENTES.md`.

9. **Rendimiento, el código de antes de la serie contra el de ahora,** sin tarjeta gráfica y alternando seis corridas (`pn/rendimiento_n11.json`): señas, 8,6 → 14,2 cuadros por segundo; letras, 21,6 → 23,3; turnos, 17,2 → 17,1. Ninguna baja más del 5 % de §4.1. El tiempo hasta decidir una seña va de 39 a 42 ms; es el de toda la cadena, no los 20 ms de §4.1, que son solo del modelo y la regla. Se midió antes de los puntos 2 a 6.

## D-WH-01 — Las siete preguntas desde los videos que eligió la persona (2026-12-27, escrito antes de medir)

La persona dice que WHO, WHAT, WHERE, WHEN, WHY, WHICH y HOW "no se ven bien, ni con el detalle que debiesen verse", y eligió ocho videos. Escrito con los videos vistos en tiras, sin ningún clip extraído, medido ni visto en el avatar.

1. **Fuente.** `ymSQb4Lrq58` (DEAFining ASL, 1080p, una sola toma): cada seña de frente desde el reposo (toma A), de perfil, y de frente hasta el reposo (toma B). Las siete salen de la misma persona. Se prueban A y B. Si ninguna sirve, `4v4lNtqTFtQ`. Los demás videos solo confirman la forma. Trato: el de Lifeprint, solo referencia local.
2. **Forma elegida** donde el video muestra varias: WHO con el pulgar en el mentón y el índice que se dobla; WHY desde la frente hasta la Y; WHAT con las dos palmas arriba. **WHAT cambia de seña** (hoy es la versión de una mano de Lifeprint): los seis videos mirados muestran la de dos.
3. **Método.** Los ajustes que ya existen, con sus pesos: 1, 4 y 9 para todas; 6, 10 y 15 donde se toca la cara (WHO, WHY); 7 y 12 donde se juntan las manos (WHEN, HOW). Ningún umbral cambia.
4. **Se activa** si: no deja de pasar ninguna medida que hoy pasa (en WHAT, por ser otra seña, no se compara: no puede fallar ninguna que deje ROJA); no suma motivos de ROJA (la cuenta de D-PN-17.4); y en la lámina, con el video al lado, dedos, contacto y recorrido se ven mejor que hoy. En empate, queda lo de hoy. Cualquier caso en que las medidas y la vista se contradigan se anota aquí.
5. **El perfil** no entra en el ajuste, que solo usa la imagen de frente. Se usa para mirar la profundidad: a qué distancia queda la mano de la cara o de la otra mano.
6. **Cejas.** Solo en estas siete. El clip lleva por cuadro cuánto bajan, medido contra el reposo de la misma persona (cuadros sin manos, antes y después de cada seña) con la misma escala de `faceWeights`; el reproductor pone ese valor en lugar del que sale de la mediana del clip. `packages/asl-core` no se toca y las demás palabras no cambian.
   **Corregido antes de probar ningún clip:** así no sirve. Esta persona descansa con las cejas ya bajas (0,27 a 0,29 en reposo y lo mismo al señar; 0,34 al hablar), y la medida daría casi cero, el mismo defecto de D-PN-17.19. Las cejas pasan a ser una **regla, no una medida**: bajan 0,7 mientras las manos están arriba, con 6 cuadros de entrada y de salida, igual en las siete. La apoyan los rótulos de los videos ("always eyebrows down", `1p-pYxupLl0`; "also do the non manual eyebrows down", `4v4lNtqTFtQ`). El 0,7 lo elegí yo: se ve sin parecer enojo.
7. **Límite:** lo juzga Claude, que no domina ASL. Nadie marca VERDE.
8. **Volver atrás:** devolver esas palabras a su índice anterior en `private/i8/activos.json`; hay copia en `tools/audit/out/wh/activos_antes.json`. Los clips anteriores no se tocan.
9. **Primera ronda (71 pruebas) y primera mirada.** Pasan las medidas WHO, WHAT, WHERE, WHY y WHICH, y con las manos juntas, WHEN y HOW. **A la vista, HOW, WHY y WHICH se ven mejor hoy:** en las nuevas el puño queda más abierto o el recorrido es menor. Se quedan con su clip y reciben las cejas. Las pruebas de WHEN y HOW con los ajustes 7 y 12 se repitieron: la primera vez partieron del clip activo y no del nuevo.
10. **Dedos cerrados, escrito antes de probarlo.** Lo que más se nota de cerca es que los dedos que el video muestra cerrados quedan a medio doblar: la cámara no los ve y el ajuste no los cierra. Se añade al clip `folds`: qué dedos de qué mano van cerrados y entre qué cuadros, con los ángulos del puño de la A de `handshapes.json` y 5 cuadros de entrada y de salida. Lo decide la vista del video, seña por seña, y solo en estas siete. No cambia el pulgar, ni la muñeca, ni los dedos que hablan. Se queda si no falla ninguna medida nueva y en la lámina se parece más al video.
11. **Cejas, de 0,7 a 1,0.** Con 0,7 casi no se veían al ampliar la cara. Con 1,0, el máximo del avatar, se notan en Woman y poco en Man, cuyas cejas gruesas apenas se mueven. Más requiere cambiar los GLB.
12. **Dedos cerrados: resultado.** Se quedan en WHO (medio, anular y meñique, cuadros 0 a 40), WHERE (los mismos, toda la seña) y WHEN (los mismos, en las dos manos). En WHO, hasta el cuadro 49 o el 44 fallaba `yemas_p90` (0,38), porque el video abre la mano al bajar; hasta el 40 pasa (0,22). En WHICH fallaba `dedos` (0,25) y en WHY no se notaba: no se usan. **Medida y vista se contradicen:** el error de las yemas sube al cerrarlos (WHO, 0,03 → 0,10; WHERE, 0,04 → 0,13; WHEN, 0,06 → 0,13), porque el número compara con los landmarks, que son los que dejan el puño abierto; el video muestra el puño cerrado. Sigue bajo el umbral.
13. **Activadas (lotes 244 y 245):** WHO toma B, ajuste 1; WHAT toma A, ajuste 1; WHERE toma B, ajuste 1; WHEN toma A, ajuste 7 con altura. Ninguna falla ninguna medida. WHEN deja de ser ROJA. WHY, WHICH y HOW conservan su clip y solo reciben las cejas. En el banco completo cambian 4 de 2 047 señas, ninguna ajena. El banco no mide las cejas.
14. **Dónde queda.** `brows` y `folds` van en la entrada de cada palabra; los escribe `node tools/audit/preguntas.mjs poner`, que se detiene si el clip no es el que se miró. `preguntas.mjs quitar` los retira sin tocar los clips.
15. **En `https://localhost` (autorizado por la persona el 2026-12-27).** Caddy monta, solo lectura, `derived/numeros/video` y `videos/Questions` con `infra/docker-compose.video-nuevos.yml`, aparte para que sin ellas sigan los demás videos. `build-site.mjs` enlaza la ruta real, porque `preguntas_wh/video` son enlaces. La puerta de la red local sigue sin servir nada privado.

## D-DIC-01 — Arreglo de las palabras que se ven distintas: lote de uso diario (2026-12-28, escrito antes de medir)

La persona pidió revisar el diccionario entero, saber qué palabras tienen poco detalle y hacer los arreglos. De 1 955 palabras miradas, 202 se ven distintas del video. Primer lote: EAT, WATER, HELP, FRIENDS, LOVE, TODAY, YESTERDAY, STOP y WATCH. Escrito con los videos vistos en tiras, sin ninguna prueba medida ni vista en el avatar.

1. **Causa más repetida.** Los dedos que el video muestra cerrados quedan a medio doblar: la cámara no los ve, y el ajuste no los cierra. Es lo mismo de D-WH-01.10.
2. **Dedos cerrados (`folds`), ahora también fuera de las preguntas.** Mismo cierre y mismos ángulos. Qué dedos, de qué mano y en qué cuadros lo decide la vista del video, palabra por palabra. En LOVE, TODAY, WATCH y FRIENDS es el único cambio: el clip no cambia.
3. **Otra toma** para EAT, WATER, HELP, STOP y YESTERDAY: la misma seña en otro video de Learn How to Sign que ya está en el disco. No se descarga nada. Hasta tres tomas por palabra, con los ajustes 1 y 4, y además 6 y 10 donde se toca la cara (EAT, WATER, YESTERDAY) y 7 donde se tocan las manos (HELP, STOP). Ningún peso ni umbral cambia.
4. **Es candidata** si no falla ninguna medida que hoy pasa en ese avatar, no suma motivos de ROJA y, en la lámina con el video al lado, dedos, lugar y contacto se ven mejor que hoy en los dos avatares. En empate, queda lo de hoy. Si la medida y la vista se contradicen, se anota aquí. Al cerrar dedos, el error de las yemas puede subir por lo dicho en D-WH-01.12, pero no pasar el umbral.
5. **EAT es del conjunto fijo** (D-I8-28), que no entra en lotes. Se prueba porque la persona pidió arreglarla y solo desde otro video, como WHEN o SIX. Si se activa, deja de servir de control y se anota.
6. **Nada se activa** hasta que la persona vea el antes y el después. Los clips nuevos llevan nombre nuevo.
7. **Límite:** lo juzga Claude sobre imágenes, sin dominio de ASL. Nadie marca VERDE.
8. **Segunda ronda, escrita antes de probarla.** En HELP y STOP ninguna toma convenció a la vista: la palma de apoyo gira. Se prueban dos tomas más de cada una, por encima de las tres del punto 3: el máximo sube a cinco solo en estas dos. Si tampoco sirven, quedan como hoy.
9. **Resultado: seis candidatas, sin activar.** Ninguna falla ninguna medida en ningún avatar. EAT (`0FcwzMq4iWg`, segunda repetición, ajuste 6), WATER (`lC_DCrDJSeQ`, ajuste 12), YESTERDAY (`eTCYpOGGQOw`, ajuste 6, puño), HELP (`TLGGDWCSe2Q`, ajuste 1, puño), STOP (Lifeprint `A84uvLUmCVU`, ajuste 1) y LOVE (clip de hoy, los dos puños). HELP es la más floja: el puño queda bien, pero la palma de apoyo todavía gira en algunos cuadros.
10. **Sin candidata.** TODAY: con los dedos cerrados falla `dedos` (0,53) y `yemas_p90`; se probaron además dos videos de Lifeprint, no previstos en el punto 3, y en ellos una mano se pierde a mitad de la seña. FRIENDS: con medio, anular y meñique cerrados falla `yemas_p90`; con solo anular y meñique pasa, pero casi no se nota.
11. **WATCH: la medida y la vista se contradicen.** Con tres dedos cerrados la mano señala la muñeca como en el video, y hoy sale abierta; pero `yemas_p90` pasa de 0,35 a 0,67 (umbral 0,36), porque compara con landmarks que leen esos dedos abiertos. Según el punto 4 no es candidata. Decide la persona.
12. **Dónde está.** Índice `private/i8/palabras/candidatas_diario.json`; nada lo nombra todavía en `activos.json`. Láminas con `mirar.ts` y `mirar.py`, en `tools/audit/out/dic1/antes_despues/` (fuera de git).
13. **Activadas el 2026-12-28, con el visto bueno de la persona** (lote 246): EAT, WATER, YESTERDAY, STOP, LOVE, HELP y, como excepción, WATCH. Lo escribe `lotes.mjs adoptar`, que se niega si una palabra deja de pasar algo sin excepción. HELP había vuelto a su clip anterior por P-25; la persona aprobó ahora otra toma, y sale de esa protección por su nombre. EAT deja de servir de control. En las demás palabras el banco da los mismos valores que antes. La versión anterior de las que ya tenían ajuste queda en `ajustadas_antes.json`.
14. **Lo que sigue mal**, visto después en láminas más completas: en WATER, un dedo de la W sale doblado; en HELP, gira la palma de apoyo. Las dos quedan en 2 en la rutina.

## D-DIC-02 — Rutina de revisión contra los videos (2026-12-28)

1. **Para qué.** La persona pidió una rutina que asegure que cada palabra se ve como su video, con el movimiento y los detalles que corresponden. El banco no basta: da por buenas palabras que a la vista están mal.
2. **Qué se juzga.** Forma, palma, lugar, movimiento y contacto, cada uno 0, 1 o 2; manda el peor. Con 1 o 2 la nota es obligatoria. El banco se compara después de mirar y solo avisa si no coincide.
3. **Movimiento.** La lámina suma el recorrido de cada muñeca en el video y en los dos avatares, con los mismos datos del banco.
4. **Cuánto vale una revisión.** Mientras no cambien el clip, sus ajustes ni los avatares. Si cambian, la palabra vuelve a la cola, primera. Si solo cambia el código del reproductor, avisa y no la vuelve a pedir.
5. **Orden.** Lo que cambió; las 202 que se vieron distintas en la primera mirada, más EYES; las demás ROJA; el resto. Aquella mirada fue solo de imagen fija y no cuenta como revisión.
6. **No cambia estados.** Escribe `docs/audit/revision_videos.json`; `pnpm audit:states` no lo lee. VERDE y VALIDADA siguen siendo de una persona.
7. **Primer grupo (12).** 1 bien, 4 con diferencias menores, 7 mal. En las 7, el banco pasaba por alto al menos un aspecto.

## D-DIC-03 — Segundo lote: la mano que no llega a la cara (2026-12-28, escrito antes de medir)

1. **Palabras:** BITTER, BLESS, BREAKFAST, BROKE y CRY, en 2 en la rutina (D-DIC-02).
2. **Qué se prueba.** Las tomas que ya están en el disco, sin descargar nada, hasta tres por palabra: BITTER, sus dos repeticiones por separado; BLESS, `1VNpO-DPYa4`, `UeqO-n9ODoU` y `Q1JykRz6_Pk`; BREAKFAST, las dos repeticiones de `nIKi8ZfwOgI`; BROKE, dos repeticiones de `7Ae0prSLMa4` y Lifeprint `eSmAn3RPnPU`; CRY, `NXNq_ER2jT4` y Lifeprint `H6CQg4zRmlA`. Ajustes 1, 4, 6, 10 y 12, los mismos de D-DIC-01. Dedos cerrados: medio, anular y meñique en BITTER y CRY, donde el video muestra solo el índice.
3. **BREAKFAST cambia de seña:** hoy es la versión con la mano B en el mentón; la otra toma es EAT + MORNING. Aunque salga mejor, eso lo decide la persona.
4. **Regla:** la de D-DIC-01.4, sin cambios, y además ningún aspecto de la rutina puede quedar peor que hoy. Nada se activa hasta que la persona lo vea.
5. **Segunda vuelta, escrita antes de medirla.** BREAKFAST: una tercera toma, `L6OFEB02Rfs`, porque la primera repetición de `nIKi8ZfwOgI` corta el EAT inicial y la segunda pierde el contacto con la cara. BLESS: además, los dos puños cerrados mientras el video los muestra en la boca (hasta el cuadro 32 de `Q1JykRz6_Pk`).
6. **Resultado: cinco candidatas, sin activar.** Ninguna suma fallas. CRY (`H6CQg4zRmlA`, ajuste 6, solo los índices): llega a las mejillas. BLESS (`Q1JykRz6_Pk`, ajuste 10, puños): los puños quedan en la boca y ya no suben dos veces; deja de fallar `zona`. BREAKFAST (`L6OFEB02Rfs`, ajuste 6): llega a la boca, pero es otra seña y sigue fallando `salto`, como hoy. BROKE (`7Ae0prSLMa4`, primera repetición, ajuste 4): más cerca del cuello; en Man todavía algo baja. BITTER (primera repetición, ajuste 6, solo el índice): mejora poco, el índice queda junto a la mandíbula y no en el mentón; en Man sigue fallando `zona_video`.
7. **Descartada:** BROKE con Lifeprint `eSmAn3RPnPU`, porque el recorrido queda en 0,74 y el límite es 0,81.
8. **Dónde está.** `private/i8/palabras/candidatas_cara.json`; nada lo nombra en `activos.json`. Antes y después en `tools/audit/out/dic2/para_ver/` (fuera de git). El lote 246 ya está en https://localhost desde el 2026-12-28.
9. **Activadas el 2026-12-28 con el visto bueno de la persona** (lote 247): CRY, BLESS, BREAKFAST (ahora EAT + MORNING), BROKE y BITTER. CRY era del conjunto fijo (D-I8-28) y deja de servir de control, como EAT.

## D-DIC-04 — Lotes seguidos, sin preguntar en cada uno (2026-12-28)

La persona pidió seguir "automáticamente". Escrito antes del primer lote hecho así.

1. **Se hace solo:** mirar el siguiente grupo de la rutina, buscar arreglo con lo que ya está en el disco, activar lo que cumpla la regla, medir y actualizar https://localhost.
2. **Regla para activar sin preguntar:** la de D-DIC-01.4 y D-DIC-03.4 completa: ninguna medida que hoy pasa puede fallar, ningún motivo de ROJA nuevo, ningún aspecto de la rutina peor, y mejor a la vista en los dos avatares. En empate queda lo de hoy.
3. **Sigue necesitando a la persona:** una excepción a las medidas, cambiar una palabra por otra seña, las del conjunto fijo y las de P-25, commit, push, descargas, y cambiar un umbral o un modelo.
4. **Cada lote** guarda antes una copia de los índices, y las láminas de antes y después quedan para que la persona las vea cuando quiera. Volver atrás una palabra es devolverle su entrada anterior.
5. **Nada cambia de lo demás:** hasta tres tomas por palabra, los mismos ajustes, y nadie marca VERDE.
6. **Lote 248 (la mano no llegaba a la cara).** De 16 palabras, 8 activadas: GIRL, MOUTH, SERIOUS, RECENT, RESTAURANT, ORANGE, SWEET y SOON. En GIRL, MOUTH y RESTAURANT se probó además cerrar dedos y se quitó, porque dejaba de pasar `yemas` o `yemas_p90`. Esas tres se activaron sin volver a mirarlas; se miraron después y la mano llega a la cara. A MOUTH le quedan dedos sueltos al final. Sin cambio: CURIOUS, PRETTY, SOUR y CUTE. Del conjunto fijo: CARE, LONELY, SAY y SMELL.
7. **Lotes 249, 250 y 251 (solo dedos cerrados, mismo clip).** Se midieron 73 palabras: 28 dejaban de pasar una medida, 38 quedan activas y 7 siguen como estaban porque no se veían mejor o, como I NEED HELP, el cierre taparía un detalle. El lote 249 incluyó por error PHYSICS, que no cambia a la vista, y dejó fuera ORDER: PHYSICS volvió a su versión anterior (`ajustadas_antes.json`) y ORDER entró en el 251. En `lotes.json`, PHYSICS sigue anotada como activada en el 249. La mejora suele ser pequeña: los puños quedan más cerrados, no perfectos.
8. **Corrección a la herramienta.** Una palabra que se ajusta por primera vez lleva `ajustado_de`, para que el banco y el comparador encuentren su video (ALARM y BREAK salían sin él).
9. **RECENT, activada con un error en el 248 y corregida.** Su entrada tenía la duración y el tramo de otra toma (96 cuadros; el clip tiene 112): el cierre de dedos terminaba antes que la seña. Se corrigió la entrada, con el mismo clip. Falla `zona` en los dos avatares, igual que antes del lote. Las otras 1 536 entradas de `ajustadas.json` coinciden con su archivo, y `elegir` se detiene si no coinciden.
10. **Otras tomas para 16 de las 28 rechazadas: ninguna activada.** 112 pruebas (hasta tres tomas y cuatro ajustes por palabra). ACTOR, LANGUAGE, RIGHT y THERAPY no tienen ninguna que cumpla las medidas; en las otras 12, a la vista queda igual o apenas distinto. La excepción es HUG: otra toma se ve bien, pero con las manos abiertas en vez de puños, y eso lo decide la persona. Cambiar de toma no cierra los puños.
11. **Cuatro palabras del lote 250 no cambiaban en la app.** ALARM, WELL BUILT, BATHROOM y BASEBALL apuntaban a su clip original, y la app solo acepta los de `i8/palabras/`: seguían como antes, y así se midieron. Medidas con el cierre aplicado, BATHROOM y BASEBALL cumplen (lote 253); ALARM y WELL BUILT fallan `yemas` y vuelven a como estaban. BREAK tampoco cumple (`dedos`). `buscar_arreglo.py` copia el clip y `lotes.mjs adoptar` rechaza uno que esté en otra carpeta.
12. **HUG (lote 252), decidido por la persona:** otra toma, con las manos abiertas sobre los hombros. Deja de fallar `yemas_p90`.

## D-DIC-05 — Puños que no se cierran: la causa (2026-12-28; los puntos 3 a 5, escritos antes de medir)

1. **El avatar sabe cerrar el puño.** Con `folds`, los dedos tienen los ángulos de la letra A, y de cerca YEAR, COFFEE, UMBRELLA y BOXING se ven cerrados. Colocar también el pulgar como en la S apenas se nota y en BATHROOM se ve peor: no se adopta. No hace falta tocar el código que mueve las manos.
2. **Por qué se rechazaron 31 palabras.** Los cierres iban de principio a fin de la seña, pero en ACCIDENT, ACTOR, ARTIST o ATHLETE la mano está abierta en una parte: la medida tenía razón.
3. **Regla.** Un dedo se cierra solo en los cuadros en que nudillo más articulación media suman 90° o más (la mano abierta da menos de 45; el puño de la A, 186). Se saltan huecos de hasta 4 cuadros y no se cierran tramos de menos de 6. `puno.ts tramos` lo calcula; qué dedos se cierran lo sigue diciendo la vista del video.
4. **Se activa** con la misma regla de D-DIC-04, sin cambiar ningún umbral.
5. **Riesgo.** Un dedo doblado a propósito (una X, una garra) también suma 90°: por eso cada palabra se mira al lado del video.
6. **Resultado: 10 de 30 cumplen, sin activar.** (HUG, la otra de las 31, ya cambió de toma.) A la vista mejoran ACCIDENT, ATHLETE, ARTIST y, algo menos, ACTOR. Quedan casi igual BELLE, DESSERT, PHYSICIST, DIVING, STORE MANAGER y WELDER: siguen como hoy. Las cuatro primeras esperan el visto bueno de la persona. Láminas en `tools/audit/out/dic10/ver`.
7. **Las otras 20 siguen fallando `yemas`, `yemas_p90` o `dedos`.** Es lo de D-WH-01.12: esas medidas comparan con los landmarks, y los landmarks leen algunos puños como mano a medio abrir. No se sabe en cuántas es eso y en cuántas el cierre está mal: no se han mirado con los tramos nuevos.
8. **La persona aprobó las cuatro del punto 6 (lote 254)** y que la regla del punto 3 se use en los lotes automáticos.
9. **Lote 255.** 73 palabras de la lista con puños o dedos sueltos: 52 cumplen las medidas y se miraron; 30 activadas. Rechazadas a la vista FROM, ENLIST, PEPSI, SIN y CHIMNEY, porque el cierre doblaba un dedo que el video muestra estirado (el riesgo del punto 5), y SKIING, porque un índice queda suelto al final. Las otras 16 empatan o la lámina no deja ver las manos: siguen como estaban.
10. **Por revisar:** NEW YEAR, NEW YEARS y LEAP YEAR no muestran una parte de lo que hace el video: los brazos del avatar siguen en reposo.
11. **Corrección del punto 10:** no había brazos quietos por error. La mano que baja también baja en el video, mientras la otra deletrea; en LEAP YEAR no hay nada que arreglar.
12. **NEW YEAR y NEW YEARS mostraban NEW YEAR'S EVE.** El video hace la seña, la repite y deletrea E-V-E (título "New Year (Eve)"); al alargar los clips en T12 entró todo. Se cortan al terminar la primera pasada (58 y 51 cuadros). Se miraron otras ocho con paréntesis o barra en el título (BETTER, QUARTERBACK, TOUCHDOWN, COUSIN, HANG OUT, CLOTHES, TICKET, THINK SELF) y ninguna añade otra seña.
13. **Lote 256:** NEW YEAR (corte) y ALARM (otro ajuste de la misma toma: el índice sale estirado y las manos no se enredan). NEW YEARS espera a la persona: con el corte, el recorrido de Woman baja de 0,824 a 0,691, fuera de 0,81–1,21. AGRICULTURE y AREA siguen como estaban: ninguna otra toma mejora a la vista.
14. **`elegir` descarta** las pruebas del ajuste 10 que juntan el clip de hoy con la entrada de una toma de otro largo; antes detenía todo el grupo.
15. **Tercer grupo de la rutina (12 palabras):** 8 mal (ARMY, ART, BACON, BANDIT, BASIC, BELLE, BLOCK, BOAT) y 4 con diferencias menores. Cerrar dedos no mejora BANDIT, BLOCK ni AUSTRIA; ARMY y ART están protegidas. De las otras tomas solo mejora BLOCK (ajuste 4, `dic15`): las manos suben a la altura del video y los índices casi se tocan. Elegida para el próximo lote, sin activar todavía. BASIC tiene otra toma que cumple las medidas, pero es otra seña: no sirve.
16. **`pnpm smoke` falló una vez** tras publicar el lote 256 (el avatar Man no se pidió en 20 s, con la máquina cargada); repetida sola, pasó dos veces y el archivo publicado es el correcto.
17. **Lote 257:** BREAK (otra toma más los dedos cerrados de la regla del punto 3: deja de fallar `yemas` y `yemas_p90` y los puños ya no se atraviesan) y BLOCK (punto 15). Combinar toma y cierre sirve cuando ninguno basta solo.
18. **Cuarto grupo de la rutina (12 palabras):** 8 mal (BONES, BOW TIE, BREAK, BRUISE, C, CALM, CARD GAMES, CASE MANAGER) y 4 con diferencias menores. Salvo BREAK, ni otras tomas ni cerrar dedos mejoran a la vista: faltan formas intermedias (la C, dos dedos doblados, la pinza), y `folds` solo sabe cerrar un dedo del todo. En CALM la mano derecha cae al reposo a mitad de la seña, también en el otro ajuste.
19. **Lote 258:** AGRICULTURE (medio, anular y meñique cerrados, salvo en los cuadros 48 a 59, en que el video abre la mano) y CHERISH (puños cerrados en el pecho). BLOCK, BANDIT, CLIPBOARD, COFFEE y CASE MANAGER cumplen las medidas con la regla del punto 3, pero empatan o empeoran a la vista: siguen como estaban.
20. **Quinto grupo de la rutina (12 palabras):** 5 mal (CHRISTMAS STOCKINGS, CLIPBOARD, CONCUSSION, que está protegida, COOPERATE y COVID), 6 con diferencias menores y COAT, bien.
21. **Sexto grupo (12 palabras) y lote 259:** 3 mal por la forma (CRUCIFY, CURIOUS, DEFENSE), CUTE mal por el lugar y 8 con diferencias menores. Se activan CUTE (anular y meñique) y DEEP (los tres que acompañan al índice): sin fallas nuevas y mejor a la vista en los dos avatares. No se activan CRACKERS (`yemas_p90`), DEFENSE (`yemas`), ni D y CRUCIFY, que empatan. Las otras tomas de CRUCIFY, CURIOUS, DESSERT y CRAYON tampoco mejoran. CUTE sigue más abajo que en el video.

## D-DIC-06 — Formas de mano dentro de una palabra: prueba (2026-12-28)

1. **Qué es.** Un tramo de `folds` puede llevar `shape`: en lugar del puño, los dedos pedidos (y el pulgar, `T`) toman una forma de `apps/web/src/lib/foldShapes.ts`. Las letras salen de `letras_i8.json`; C, dos dedos doblados, yemas juntas y mano abierta están escritas a mano. Sin `shape` todo queda igual. **Ninguna palabra activa la usa.**
2. **Prueba con 18 palabras** (`tools/audit/out/formas1`). A la vista mejoran en los dos avatares C, CHRISTMAS STOCKINGS, AGRICULTURE, CLIPBOARD, BLOCK y ART (protegida). BONES mejora solo en parte, porque las manos siguen girándose. No sirven BRUISE, COOPERATE, COVID ni BOW TIE: fallan por el giro o el lugar de la mano. La forma de yemas juntas (`O2`) está mal: el pulgar queda separado (BELLE, CINNAMON).
3. **Las seis fallan `yemas` o `yemas_p90`; BLOCK, también `dedos` y `contacto_manos`.** Esas medidas comparan con los landmarks, que en estas palabras leen una mano más abierta que la del video (como en el punto 7 de D-DIC-05). Activarlas es una excepción y la decide la persona. No se cambió ningún umbral.
4. **ARMY y ART, preparadas sin activar.** ARMY cumple las medidas con los puños cerrados, pero la mano izquierda sigue cayendo a mitad de la seña. ART enseña el meñique y falla `yemas_p90`.
5. **Excepciones aprobadas por la persona el 2026-12-28 (lote 260):** se activan con forma C, CHRISTMAS STOCKINGS, AGRICULTURE, CLIPBOARD, BLOCK y ART, y el corte de NEW YEARS (recorrido de Woman 0,69; mínimo 0,81). Dejan de pasar `yemas` o `yemas_p90`; BLOCK, también `dedos` y `contacto_manos`. Ningún umbral cambia y las siete siguen en ROJA. ART es de P-25: `lotes.mjs` la admite por su nombre (`PEDIDAS`), solo en `adoptar` y `comprobar`.
6. **Regla para los lotes automáticos, también aprobada:** una palabra puede dejar de pasar `yemas`, `yemas_p90` o `dedos`, y nada más, si la forma coincide con el video y se ve claramente mejor en los dos avatares. No vale para palabras protegidas ni para `contacto_manos`: esas se preguntan. Cada excepción queda escrita en su lote.
7. **BLOCK:** el título del video dice "H hands", pero se ve un dedo estirado y tres doblados; se usó lo que se ve. Queda para quien revise con dominio de ASL.
8. **Séptimo grupo de la rutina (12 palabras) y lote 261:** se activan ENVIRONMENT, DIVING, DOCTOR, DIRECTOR y ELECTRICIAN; DOCTOR no pierde ninguna medida y las otras, solo las del punto 6. En DOCTOR la mano de abajo sigue girada. ECONOMICS, EACH y DEEP no mejoran con claridad y quedan igual. EARRING y ENGINEERING salen mal, pero están protegidas: decide la persona. La forma `B` esconde el pulgar: no sirve para una mano plana con el pulgar arriba.
9. **EARRING y ENGINEERING (P-25), aprobadas por la persona el 2026-12-28 (lote 262):** mismo clip con otra forma: `F` en la mano derecha de EARRING, salvo entre las dos repeticiones, y `Y` en las dos manos de ENGINEERING. Dejan de pasar `dedos`, `yemas` y `yemas_p90` en los dos avatares, y nada más. Falta: en ENGINEERING los pulgares no se tocan y en el video sí; en EARRING la mano queda algo separada de la oreja. `lotes.mjs` las admite por su nombre (`PEDIDAS`).
10. **Octavo grupo de la rutina (12 palabras) y lote 263:** se activan EVERY MONTH (forma `1` en las dos manos) y EXCHANGE (`X` en las dos); dejan de pasar solo las medidas del punto 6. ERASER con `S` casi no cambia y EXAMPLE con `1` sigue con la mano izquierda girada: quedan igual. EVERY MONDAY pide dedos juntos y doblados, una forma que aún no existe.
11. **`O2` corregida:** `apps/web/audit/yemas_juntas.ts` busca los ángulos que juntan el pulgar con las yemas en el esqueleto (de 39 a 12 mm). Ninguna palabra activa la usaba antes del lote 264.
12. **Noveno grupo de la rutina (12 palabras) y lote 264:** se activan FEAST, FLOWER SHOP y CINNAMON (`O2`), GARAGE (`V`, sin tocar el pulgar) y FULL (segundo ajuste de la misma toma: la mano sube casi hasta el mentón, sin perder medidas). Las otras cuatro dejan de pasar solo las medidas del punto 6. FERRY y BELLE no mejoran; FRIENDS, solo en parte: quedan igual. EYES está protegida: el índice no llega al ojo; decide la persona.
13. **EYES (P-25), aprobada por la persona el 2026-12-28 (lote 265)** (`tools/audit/out/formas8`): la misma toma con el ajuste 4 y la forma `1`. El índice queda recto y sube hasta la mejilla, bajo el ojo; solo deja de pasar `yemas`. Otras cuatro opciones se ven peor o igual. Falta: el índice queda algo más abajo que en el video, sobre todo en Man. `lotes.mjs` la admite por su nombre (`PEDIDAS`). Pasa de AMARILLA a ROJA, y la app la marca "Low accuracy". Sin la forma `1`, el mismo ajuste cumple todo y seguiría en AMARILLA, con el pulgar suelto.
14. **Décimo grupo de la rutina (12 palabras, 6 de ellas recién cambiadas) y lote 266:** se activan GRADUATE (ajuste 1 y forma `G`: se van `yemas`, `yemas_p90` y `amplitud`), GREASY (ajuste 6: se va `zona_video` y pasa a AMARILLA), GIRLFRIEND (puño en la parte de GIRL e índices al final, sin perder nada) y GIFTS (`X` en las dos manos, con las excepciones del punto 6). En GIRLFRIEND, los índices en gancho del comienzo harían fallar `contacto_manos`: no se usan. GIRL casi no cambia y pasaría a ROJA: queda igual. Mientras la persona no diga otra cosa, un lote automático no pasa a ROJA una palabra que hoy es AMARILLA.

## D-DIC-07 — Ciclo por todas las palabras (2026-12-29)

La persona pidió recorrer todas las palabras sin detenerse y verificar juntos al final.

1. **No cambia ninguna regla:** valen D-DIC-04 y D-DIC-06 (puntos 6 y 14). `tools/audit/out/ciclo/lote.sh` las comprueba antes de activar y se detiene si una palabra no cumple; `pruebas.sh` corre las pruebas de siempre y publica en `https://localhost`.
2. **Lo que no cumple no se activa:** queda en `docs/audit/pendientes_ciclo.md` para verlo con la persona.
3. **Lote 267:** HIGHWAY y HOCKEY (otra toma) e I NEED HELP (puño). Cumplen todo.
4. **Lote 268:** I NEED WATER, INDEPENDENT, KETCHUP, LACROSSE, LANGUAGE, LBJ, LIQUID, LOSING, MAJOR y MEAT. Siete pierden medidas de dedos o yemas (excepción del punto 6 de D-DIC-06). MANAGER quedó fuera por el recorrido. MAKE figura en el lote, pero no cambió: ya tenía el mismo puño.
5. **Lote 269:** MOUTH, MULTIPLY, PERFUME, MINUTE y MINOR; MOUTH, MULTIPLY y MINOR pierden `yemas` o `yemas_p90` (misma excepción). ORDER quedó fuera por el recorrido.
6. **Lote 270:** PLAY OUTSIDE y PRESENT (`Y`), PRIEST (`G`), RIGHT (`1`) y ROLLER SKATING (`V2`). Las cinco pierden medidas de dedos o yemas (misma excepción).
7. **Láminas y pruebas** del ciclo, desde el lote 270: en `/mnt/datos/signseal_ciclo_privado` (fuera de git, con fotogramas reservados), porque el disco principal tiene poco espacio. `SIGNSEAL_RUTINA_OUT` cambia dónde escribe `rutina.mjs`.
8. **Lote 271:** SHOE STORE (puño y `O2`), SHOPPING (`O2`), SHY, SNAIL, SODA POP COKE y STAGE (puño), SKINNY y SPAGHETTI (`I`) y SOUR (otra toma e índice `1`). SHOPPING, SHY, SKINNY y SPAGHETTI pierden medidas de dedos o yemas (misma excepción).
9. **Lote 272:** STORE MANAGER (`O2` y `X`), SUBWAY y TODAY (`Y`), SUPERVISOR y TAKE CARE (`V`), THANKSGIVING (`G` al inicio), THOUGHT DISAPPEAR (`1` y puño) y STUDY (video J5H_HDSipbY: misma seña, sin la mano colgando). Todas menos THANKSGIVING y STUDY pierden medidas de dedos o yemas (misma excepción).
10. **Lote 273:** WEEK y WHEELCHAIR (`1`), WELDER (`L` en la segunda parte) e Y (`Y`). WELDER y WHEELCHAIR pierden medidas de dedos o yemas (misma excepción).
11. **Lote 274:** ACCOUNTANT (`F` en las dos partes), AI (`I` y puño), AFRICA y AMAZON (puño), AMERICAN FOOD (`O2` en FOOD; pierde `yemas_p90`, misma excepción), ANALYST (anular, meñique y pulgar cerrados; índice y medio siguen el video, porque se doblan), ALCOHOL (medio y anular cerrados), ALLERGIES (otro ajuste del mismo video, con solo el índice) y AGE (otro video: la mano ahora llega al mentón y se cierra al bajar).
12. **Lote 275:** AQUARIUM (`U` e `I`, y puño en la A), ARAB (puño en la A), ASK y ASL (los dedos que no son el índice, cerrados; en ASL también la S), ASSISTANT (puño izquierdo e índice y pulgar derechos), ARROGANT (índice y pulgar; pierde `yemas_p90`, misma excepción), ASSOCIATES DEGREE (`F` en DEGREE y puño en la A) y APPLE (otro video: la mano queda en la mejilla y no baja al cuello).
13. **Lote 276:** AUGUST (`G`, puño y `U`), BANANA (índice izquierdo solo; pierde `yemas_p90`, misma excepción), BEE (`F` en la mejilla), BEACH (otro tramo: el brazo ya no cae) y BEDROOM (otro tramo: las manos se juntan). La prueba `smoke` falló una vez por espera agotada al cargar el avatar Man, con la máquina cargada por otro proyecto y con `puertas` a la vez; repetida sola, una vez, pasó. El ciclo se detuvo para avisar.
14. **Repetición permitida (la persona, 2026-12-29):** si `smoke` falla solo por espera agotada, se repite sola una vez; con un segundo fallo, o con cualquier otro, el ciclo se detiene.
15. **Lote 277:** BETTER y BIKE (puños cerrados), BICYCLE (puños) y BINOCULARS (`C` en las dos manos), que pierden `dedos` (misma excepción), BERRY (en la mano izquierda, solo el índice) y BLOOD (otro ajuste del mismo video: las manos llegan al mentón).
16. **Lote 278:** BLUETOOTH (en la mano izquierda, solo el índice), que pierde `yemas_p90`, y BORED (forma `1`), que pierde `yemas` y `yemas_p90` (misma excepción); BROKEN (puños cerrados) no pierde nada. Seis palabras del grupo quedan en `pendientes_ciclo.md`.
17. **Lote 279:** BUS y CAR (puños cerrados) y CANDY (otro video, con el índice solo) no pierden nada; CANT GO (solo el índice en cada mano) pierde `dedos`, `yemas` y `yemas_p90` (misma excepción). Seis palabras del grupo quedan en `pendientes_ciclo.md`.
18. **Lote 280:** CHICKEN (otro video, con la palma izquierda hacia arriba y el anterior marcado como versión antigua por su autor) no pierde nada; CHAIR (dos dedos en cada mano) pierde `yemas_p90`; CHANGE (forma `X`), `dedos` y, en Man, `yemas_p90`; CHEERLEADER (forma `Y`), `yemas` y `yemas_p90` (misma excepción). Siete palabras del grupo quedan en `pendientes_ciclo.md`.
19. **Lote 281:** COBRA (puño final cerrado) no pierde nada; CHIROPRACTOR (solo el índice mientras toca la palma) pierde `dedos`, y CHANGE CLOTHES (puños cerrados solo en CHANGE), `yemas_p90` (misma excepción). CHANGE CLOTHES sale de `pendientes_ciclo.md` y entran seis palabras del grupo.
20. **Lote 282:** CONFLICT (solo el índice en las dos manos), COW (pulgar y meñique, forma `Y`) y CRICKET (puño derecho, salvo en el tramo en que muestra los dedos) no pierden nada; COUNSEL (puño izquierdo) pierde `yemas_p90`, y COUNSELOR (lo mismo, solo en COUNSEL), `dedos` y `yemas_p90` (misma excepción). Tres palabras del grupo pasan a `pendientes_ciclo.md`.
21. **Lote 283:** CROSS COUNTRY (solo el índice en el tramo del medio), DEAF (índice estirado desde el principio, forma `1` en la primera mitad) y DEBT (otro ajuste del mismo video más solo el índice; se arreglan `yemas` y `yemas_p90`) no pierden nada; DAISY DUCK (solo el índice en las D) pierde `dedos` y `yemas_p90`, y DATABASE (forma `1` en las D), `yemas_p90` (misma excepción). DEBT queda arreglada en parte y sigue en `pendientes_ciclo.md`, con otras cuatro del grupo. ROJA pasa de 987 a 986.
22. **Lote 284:** DISAPPOINT (solo el índice), DOLLAR (puño derecho al principio) y DROP (los dos puños) no pierden nada; DINNER (puntas juntas, forma `O2`) pierde `yemas` y `yemas_p90`, y DRAW (solo el meñique, forma `I`), `yemas_p90` (misma excepción). Cuatro palabras del grupo pasan a `pendientes_ciclo.md`.
23. **Lote 285:** EBOLA (puño y después índice y meñique; se arregla `yemas_p90`), EGG (dos dedos en cada mano), ENLIST (dos dedos y, en el medio, dos puños; se arregla `yemas`) y ENTRANCE (otro tramo del mismo video) no pierden nada. Con la misma excepción: EAR PIERCING (forma `F`) y ENGINEER (forma `Y`) pierden `dedos` y `yemas_p90`; EARLY (puño izquierdo; solo en Man) y ENGLISH (puño izquierdo), `yemas_p90`; ENGLAND (solo el índice), `yemas`, y arregla `yemas_p90`. EGYPT y ENGAGED, protegidas, pasan a `pendientes_ciclo.md`. ROJA pasa de 986 a 985.
24. **Lote 286:** EXERCISE (puños; se arregla `yemas`), EYE CONTACT (dos dedos en cada mano), FABRIC (puño derecho hasta el 76 % del clip) y EVERY NIGHT (otro video de la misma seña, `3DLEb7h23jU_04430`, y puño izquierdo) no pierden nada. Con la misma excepción, EVERY YEAR (solo el índice en la derecha y puño izquierdo) pierde `yemas_p90`. EXPLAIN no se activó: perdía `dedos` y `yemas_p90` por una mejora escasa. ENTRANCE: el clip del lote 285 es la primera mitad del anterior, con los mismos datos; la caída del brazo izquierdo cerca del primer segundo ya estaba y sigue pendiente. ROJA pasa de 985 a 984.
25. **Lote 287:** FIFTEEN DOLLARS (puño derecho al final), FIREWORKS (yemas juntas al empezar), FLAMINGO (anular y meñique cerrados) y FAST FOOD (otro video de la misma seña, `gqLwL33hXKg_01070`) no pierden nada. Con la misma excepción: FEE (forma `X`) pierde `yemas`; FIT (índice y pulgar en forma `F`), `yemas` solo en Man; FIRST (solo el índice), `yemas_p90` solo en Woman. El primer intento se detuvo antes de activar, porque faltaba la excepción de FIRST: `prepara.py` no separa los avatares. ROJA sigue en 984.
26. **Lote 288:** FLIGHT ATTENDANT (medio y anular cerrados al empezar y al terminar) y FLORIST (otro video de la misma seña, `2r35__fFKQA_05610`, que muestra primero la flor y después la persona) no pierden nada. Con la misma excepción, FOSSIL (anular y meñique derechos cerrados) pierde `yemas_p90` solo en Woman. No se activaron FLOWER, FOX, FRANKENSTEIN ni FREEDOM: ninguna prueba se vio claramente mejor. ROJA pasa de 984 a 983.
27. **Lote 289:** FUNNY (anular y meñique cerrados), G (solo el índice; se arregla `yemas_p90`), GLASSES y GO (solo el índice), GOAT (puño y después dos dedos), GOD BLESS AMERICA (puños en BLESS) y GET UP (otro video de la misma seña, `3DLEb7h23jU_02120`, y dos dedos; se arreglan `salto`, `yemas` y `yemas_p90`) no pierden nada. Con la misma excepción, GARLIC (puño) y GIFT (solo el índice en cada mano) pierden `yemas` y `yemas_p90`. FROM, FRUIT, GIFT SHOP y GIVE pasan a `pendientes_ciclo.md`. ROJA pasa de 983 a 980. Comprobado contra `d0dc57e`: ninguna palabra pasó de AMARILLA a ROJA en los lotes 267 a 289.
28. **Lote 290:** GOOGLE (solo el índice, con el pulgar) y GRANDDAUGHTER (solo el índice al empezar y dos dedos después) no pierden nada. GOLD, GOOD NIGHT, GOOSE, GRANDPARENTS DAY (protegida), GRASS, GRAY y GREECE pasan a `pendientes_ciclo.md`. ROJA sigue en 980.
29. **Lote 291:** GRIEF, HABIT y HAPPY NEW YEAR (puños), GUM, HARD NOSED y HASHTAG (anular y meñique cerrados), GYMNASTICS (dos dedos en la derecha y el índice en la izquierda), HALF (solo el índice izquierdo; se arregla `yemas_p90`) y HAPPY VALENTINES DAY (el índice en DAY) no pierden nada. GROCERY STORE, GROUCHY, HALFTIME, HANDSOME y HEALTHY (protegidas las dos últimas) pasan a `pendientes_ciclo.md`, y también lo que le falta a GRIEF. ROJA pasa de 980 a 979.
30. **Lote 292:** HIGH HEELS (pulgar y meñique), HIGH SCHOOL (puño y dos dedos), HOMEWORK (puños en WORK), HONOR (dos dedos en cada mano) y HOT (puño al final) no pierden nada. Con la misma excepción, HORMONES (dos dedos en cada mano) pierde `yemas_p90`. HEART, HELICOPTER, HIPPOPOTAMUS, HOPEFUL y HOSPITAL (protegidas HELICOPTER, HOPEFUL y HOSPITAL) pasan a `pendientes_ciclo.md`, y también lo que le falta a HOMEWORK. ROJA sigue en 979.
31. **Lote 293:** HOT DOG (puños), HOUR (solo el índice), I LOVE PINEAPPLE (puño y después índice y pulgar juntos), IF (solo el meñique) e INDIAN FOOD (puño en la frente) no pierden nada. Con la misma excepción, HOTDOG (solo el índice; pierde `yemas_p90` en Woman), HOTEL (dos dedos y el índice izquierdo) e INDEX CARDS (índice y pulgar), que pierden `yemas` y `yemas_p90`, y HURRICANE (dos dedos y el pulgar), que pierde `yemas` en Man y arregla `yemas_p90`. HUNTING (protegida), I AM EXCITED, ICE SKATE e ICE SKATING pasan a `pendientes_ciclo.md`, y también lo que le falta a INDIAN FOOD. ROJA sigue en 979.
32. **Lote 294:** INSECURE (puño derecho), INSULT (solo el índice), JACK O LANTERN (puño izquierdo), JFK (la J y la K), JOGGERS (la G, la R y la S) y JR HIGH SCHOOL (dos dedos y puño) no pierden nada. Con la misma excepción, INTERSECTION (solo los índices; pierde `yemas` en Woman), IRELAND (dos dedos doblados y puño izquierdo; pierde `yemas` en Man) y JAPAN (índice y pulgar; pierde `yemas`, y `yemas_p90` en Man). En JFK no se cerró la F: con ella, el recorrido de Man llegaba a 1,214. INSIDE OUT, INTERNET, JOURNALISM (protegida) y JOURNALIST (el clip solo tiene el final de la seña) pasan a `pendientes_ciclo.md`. ROJA sigue en 979.
33. **Lote 295:** JUICE (solo el meñique, porque la seña es una J), KISS (puño) y LAB (la L) no pierden nada. Con la misma excepción, JUNGLE (solo el meñique; pierde `yemas_p90`) y KNIT (solo los índices; pierde `yemas_p90` en Woman). JULY, JUST HAPPENED, KWANZAA, LACE y LAST YEAR (protegidas), LAKE y LAND pasan a `pendientes_ciclo.md`, y también lo que le falta a JUNGLE. ROJA sigue en 979.
34. **Lote 296:** LAUGH (índice), LAW, LAWYER, LAZY y LIBERTY (la L con los demás dedos cerrados), LEAP YEAR (puños), LEARN (yemas juntas), LEGS (índice extendido, forma `1`) y LIBERAL (otra versión del mismo video, con la mano izquierda en su sitio, y la L) no pierden ninguna medida; LIBERAL arregla `amplitud` y pasa a AMARILLA. LEAF, LEATHER, LEAVE, LESS y LIBRARY (las dos últimas, protegidas) pasan a `pendientes_ciclo.md`, y también lo que les falta a LAUGH y LIBERAL. ROJA baja a 978.
35. **Lote 297:** LLAMA (otra toma, `RCgXnP3ZMFQ`: la de antes terminaba con un primer plano y el avatar subía la mano izquierda a la cabeza) pasa a AMARILLA; LOLLIPOP (solo el índice) y LOYAL (la L) no pierden nada. Con la misma excepción, LIVING ROOM (índice con el pulgar; pierde `yemas`) y LOTION (puño con el pulgar; pierde `yemas_p90` en Man). LIGHT, LONG HAIR y LUNCH (protegida) pasan a `pendientes_ciclo.md`. ROJA baja a 977.
36. **Lote 298:** MASH y MASTERS DEGREE (puño), MAY (puño y Y), MAYBE WELL SEE (la V), ME (solo el índice), MEAN (puños con el pulgar arriba), MECHANIC (dos dedos en cada mano) y MEMORIAL DAY (la V y el índice) no pierden ninguna medida. Con la misma excepción, MAGAZINE (índice y mayor; pierde `yemas_p90` en Woman; con solo el índice perdía `amplitud`), MAP y MARKERS (puño y dos dedos; pierden `yemas_p90`) y MELON (puño izquierdo; pierde `yemas` en Man). LOTION (en parte), LUNCHBOX, MAKEUP y MANY pasan a `pendientes_ciclo.md`. ROJA baja a 976.
37. **Lote 299:** METATHESIS (puño y dos dedos en la H), MILK (puño; se arregla `yemas`), MONTH (solo el índice de cada mano) y MONKEY (otro video de la misma seña, `35oVqHBTiwE`, donde los brazos no suben de golpe) no pierden ninguna medida. Con la misma excepción, MOP (puños; pierde `dedos`). MAGAZINE (en parte), MEXICAN (protegida), MIDDLE SCHOOL, MISTLETOE y MONTANA (falta la forma M) pasan a `pendientes_ciclo.md`. ROJA baja a 974.
38. **Lote 300:** MORNING (otro video, `02KLnAH2bVs`: el de antes era una explicación, "because the sun is coming up", y la mano derecha caía al costado), MOSQUE (índice y pulgar, y puño), MOTORCYCLE (puños; se arregla `yemas_p90`), MOUNTAIN, MOVIE THEATER y MOW (puños), NATION (dos dedos y puño), NATIONAL GUARD (dos dedos y puños) y NEGATIVE THINKING (solo el índice) no pierden ninguna medida. Con la misma excepción, NAME (dos dedos en cada mano; pierde `yemas_p90` en Man). MORE, MUMMY, MUSTACHE, MOTHERS DAY y NATIVE AMERICAN (las dos últimas, protegidas) pasan a `pendientes_ciclo.md`. ROJA baja a 972.
39. **Lote 301:** NEUTRAL, NIECE, NIKE y NIXON (dos dedos), NEW YEAR (puños), NEXT MONTH (solo el índice) y NOSE (solo el índice) no pierden ninguna medida. Con la misma excepción, NEXT YEAR (índice y puños; pierde `dedos`), NOSY (solo el índice; pierde `yemas_p90` en Woman) y NOW (pulgar y meñique; pierde `dedos`). NEIGHBORHOOD (protegida), NIGHT, NIXON (en parte: la mano va más abajo) y NORTHWEST (falta la forma N) pasan a `pendientes_ciclo.md`. ROJA sigue en 972.
40. **Lote 302:** OCCUPATIONAL THERAPIST (puños), OKAY y ORAL (dos dedos), ONE HUNDRED DOLLARS (índice y puño) y OFFENSE (otro tramo del mismo video, `dn8sWNFZz3M`, donde la mano izquierda ya no se abre sobre la derecha) no pierden ninguna medida. NUMBER y OFFICE (falta la O aplanada), NURSE, OH I SEE y ON (las dos últimas, protegidas) y OLYMPICS pasan a `pendientes_ciclo.md`. ROJA sigue en 972.
41. **Lote 303:** OUTGOING, PARTNER y PASSOVER (puños), OVERTIME (índice y puño), PAIN THROAT (solo el índice), PARTY y PASTOR (dos dedos), PASSWORD (puño e índice) y PANCAKE (mismo video con otro ajuste: la mano izquierda ya no cae) no pierden ninguna medida. PARTNER, PASSOVER y PASSWORD (en parte: falla la mano izquierda), ORTHODOX (protegida), OVERNIGHT, OVERSLEEP y PATIENCE pasan a `pendientes_ciclo.md`. ROJA sigue en 972.
42. **Lote 304:** PENCIL y PERSONAL PRONOUNS (índice) y PEPSI (solo el meñique) no pierden ninguna medida. Con la misma excepción, PENALTY (puños e índice; pierde `yemas` en Woman y `yemas_p90`), PEPPERONI (índice y pulgar juntos; pierde `dedos` y arregla `yemas`), PHARMACIST (puños con el pulgar arriba; pierde `yemas` en Woman y `yemas_p90`) y PHONE CHARGER (pulgar y meñique; pierde `yemas_p90` en Man). PHONE CHARGER (falta la segunda parte de la seña), PATIO, PEAR y PHOTOGRAPHY (protegida) pasan a `pendientes_ciclo.md`. ROJA sigue en 972.
43. **Lote 305:** PHYSICAL THERAPIST (puño sobre la palma), PIZZA HUT (dedos doblados) y PLAYROOM (manos en Y) no pierden ninguna medida. Con la misma excepción, PLUMBER (dos dedos; pierde `yemas_p90`), POISON (dos dedos doblados, forma V2; pierde `yemas`), POLICE STATION (C en la segunda mitad; pierde `dedos`, `yemas` y `yemas_p90`), POOL (índice abajo; pierde `yemas`, y `yemas_p90` en Woman) y POTATO (dos dedos y puño izquierdo; pierde `yemas`). PENALTY y PHARMACIST (en parte), PLANT (falta la O aplanada), PICTURE y POINTS (protegidas) pasan a `pendientes_ciclo.md`. ROJA sigue en 972.
44. **Lote 306:** nueve palabras, ninguna pierde medidas. PREDICT, PRODUCER y PUZZLE (dos dedos), PRESIDENTS DAY y Q (índice; Q arregla `yemas`), PRIDE y PUZZLES (puños), PROFESSION (solo los puños del comienzo) y PURPLE (otra toma, J5H_HDSipbY, con dos dedos: la anterior empezaba con otra persona en pantalla; arregla `salto` y `yemas_p90`). No se activaron PREACH (la F probada separa más el pulgar) ni PRESIDENT (cerrar los puños al final deja el recorrido en 0,809 en Woman). PRAISE, PREACH, PRESIDENT, PROFESSION, PROGRAMMER y QUARTERBACK (protegida) pasan a `pendientes_ciclo.md`. ROJA baja de 972 a 970.
45. **Lote 307:** REFEREE, REGION, REGISTRATION, REPENT y RESURRECTION (dos dedos), RENT (índice en las dos manos) y RAKE (otra toma, _jJp81zNwmQ: en la anterior la palma izquierda miraba hacia abajo) no pierden ninguna medida. Con la misma excepción, READ (dos dedos; pierde `yemas` en Woman) y REPUBLICAN (dos dedos; pierde `yemas`). RECEIVER, REGION (en parte), REPAIRMAN y RETAIL (falta la O aplanada), RELIGION y RESPONSIBLE (protegidas) pasan a `pendientes_ciclo.md`. ROJA baja de 970 a 969.
46. **Lote 308:** ROCK CLIMBING (puños en ROCK), ROLE (dos dedos) y RUN (índice y pulgar) no pierden ninguna medida. Con la misma excepción, RHINO (pulgar y meñique; pierde `yemas` y `yemas_p90`) y ROUTINE (pulgar y meñique; pierde `yemas_p90` en Woman). No se activaron RETURN, RV, S ni otra toma de SACRIFICE: el cambio casi no se nota. RETIRE y REVERSE (protegidas), RETURN, ROLE (en parte), ROOM (palma), RUDE (falta el dedo medio doblado) y S pasan a `pendientes_ciclo.md`. ROJA sigue en 969.
47. **Lote 309:** SAME (pulgar y meñique), SATURDAY (puño S), SAVE (dos dedos y puño), SCIENCE (pulgar), SCISSORS (dos dedos), SECURITY (puños) y SEVENTY FIVE DOLLARS (mano que se cierra al final) no pierden ninguna medida. Con la misma excepción, SEE (dos dedos; pierde `yemas`). No se activaron SAME HERE (pierde `dedos`, `yemas` y `yemas_p90`), SCAR, SELF CARE ni otras tomas de SALESPERSON, SALMON y SCHOOL. Esas seis, SEE (en parte) y las protegidas SERVE y SEVEN DOLLARS pasan a `pendientes_ciclo.md`. ROJA sigue en 969.
48. **Lote 310:** SHEEP (dos dedos y puño), SHOW, SHOW ME y SIN (índice), SIDEBURNS (índice y pulgar) y SILVER (índice y puño S) no pierden ninguna medida. SHELTER (deletreo desde el principio) y SHRED (mano derecha de Man) toman otra versión y tampoco pierden ninguna. Con la misma excepción, SHEPHERD y SHORT (dos dedos; pierden `yemas_p90`). No se activaron SHINY (la otra toma quita el deletreo: decidir juntos) ni SHOP. SHELTER y SHRED (en parte), SHINY, SHOP, SHOW ME (revisar video) y SICK (falta el dedo medio doblado) pasan a `pendientes_ciclo.md`. ROJA 969→968.
49. **Lote 311:** SKELETON (dos dedos), SKIING (forma X en las dos manos) y SKIP (índice) no pierden ninguna medida. Con la misma excepción, SISTER (índice y pulgar; pierde `yemas_p90`), SKATEBOARD (dos dedos; pierde `yemas` y `yemas_p90`) y SLOTH (dos dedos; pierde `yemas_p90` en Woman). No se activaron SIX DOLLARS (añade temblor), SKI ni otras tomas de SKY, SLEEP y SMALL. SIX DOLLARS, SKELETON (en parte), SKI, SKY y SLEEP pasan a `pendientes_ciclo.md`. ROJA sigue en 968.
50. **Lote 312:** SMOKING y SNAKE (dos dedos) y SOCKS (índice en las dos manos) no pierden ninguna medida. Con la misma excepción, SNEEZE y SORE THROAT (índice; pierden `yemas`), SPECIALIST (índice en la parte central; pierde `dedos` y `yemas_p90`) y SOFTWARE (S y W por tramos; pierde `yemas_p90` y corrige `amplitud`). No se activaron SOFTBALL ni otras tomas de SO SO, SORE THROAT, SPICE y SOFT. SNAKE (en parte), SOFT, SOFTBALL, SORRY (protegida) y SPICE pasan a `pendientes_ciclo.md`. ROJA baja de 968 a 967.
51. **Lote 313:** SPIT y STARS (índice), SPRAIN (puños), STAY (forma Y en las dos manos) y STUFFING (otra versión del mismo video, con la mano más cerca del mentón) no pierden ninguna medida. Con la misma excepción, STOCKINGS (índice; pierde `yemas` y `yemas_p90`) y STRING BEANS (índice y pulgar; pierde `yemas`). No se activaron SPICY, STRESS ni SUBTRACT (casi iguales), ni otras tomas de STAPLE, STUDENT y STORE; STINGRAY no tuvo ninguna que cumpliera la regla. STAPLE, STINGRAY, STORE, STRESS y STUDENT pasan a `pendientes_ciclo.md`. ROJA sigue en 967.
52. **Lote 314:** SURF, SURFING y SUSHI (dos dedos en la mano derecha), TAPE (puños con el pulgar estirado) y TACO (otra versión del mismo video, sin separar las manos al final) no pierden ninguna medida. Con la misma excepción, SURGEON (puño con el pulgar estirado; pierde `dedos`). No se activaron TAN (una forma añade `zona` y la otra casi no cambia) ni otras tomas de SUIT, SWEEP y SWIMSUIT; TACO BELL no tuvo ninguna que cumpliera la regla. SURFING, SUSHI y TAPE (en parte), SUV y TANK TOP (protegidas), SWEEP, SWIMSUIT y TACO BELL pasan a `pendientes_ciclo.md`. ROJA sigue en 967.
53. **Lote 315:** TARGET, TEST, THERMOMETER y THIRSTY (índice), TEXT (dedos doblados con los pulgares libres), THREE FIFTY DOLLARS (tres y cero) y TEA (otra versión del mismo video, con las manos juntas) no pierden ninguna medida. Con la misma excepción, TATTOO (índice y puño izquierdo; pierde `yemas` y `yemas_p90`), TEMPERATURE (índice; pierde `yemas`), THAI FOOD (índice en la primera parte; pierde `yemas_p90`) y THEATER (puños; pierde `yemas`). No se activaron TEEN, TELEPHONE ni THINK SELF, ni otra versión de THANK YOU. TATTOO y THAI FOOD (en parte), TEEN, THANK YOU, THINK y THIRTY FIVE DOLLARS (protegidas) pasan a `pendientes_ciclo.md`. ROJA sigue en 967.
54. **Lote 316:** THUNDER y THUNDERSTORM (índices y puños, por tramos), TISSUE PAPER (puño en la nariz), TOAST (dos dedos), TOGETHER (puños; además corrige `posicion`), TOILET PAPER (la T) y TIE (otra versión del mismo video) no pierden ninguna medida. Con la misma excepción, TOMATO (índice derecho y puño izquierdo; pierde `dedos`, `yemas` y `yemas_p90`). No se activaron las otras versiones de TIGER ni de THROW UP. THRILLED y THROW (protegidas), THROW UP, THREE FIFTY DOLLARS, TIE y TOGETHER (en parte) pasan a `pendientes_ciclo.md`. ROJA sigue en 967.
55. **Lote 317:** TOOTHBRUSH (índice), TRACK y TRIGONOMETRY (puños), TRAIN STATION (dos dedos y puños, por tramos), TRAINER (índice y puño) y TORTILLA (otra versión del mismo video, con la palma izquierda bien girada) no pierden ninguna medida. Con la misma excepción, TOOTHPASTE (índices; pierde `yemas_p90`), TORNADO (índice y pulgar en las dos manos; pierde `yemas` en el hombre), TOY (la Y; pierde `yemas_p90`), TRAVEL (dos dedos; pierde `dedos` y `yemas_p90`) y TRUE (índice; pierde `yemas`). No se activaron TURTLENECK ni las otras versiones de TUESDAY y TRACK. TOOTHBRUSH, TORNADO y TOY (en parte), TROLLEY (protegida) y TURTLENECK pasan a `pendientes_ciclo.md`. ROJA sigue en 967.
56. **Lote 318:** UNDERSTAND (índice y puño, por tramos), VAMPIRE y VEGETABLES (dos dedos), VOLLEYBALL (la V, en su tramo) y WAKE UP (índice y pulgar) no pierden ninguna medida. Con la misma excepción, VARY (índices; pierde `yemas` y `yemas_p90`) y VERSE (índice y pulgar; pierde `yemas` en la mujer). No se activaron UNIFORM ni WALMART, ni las otras versiones de VERSE y VIDEO. UNDER y VACCINE (protegidas), UNIFORM, WALMART, VAMPIRE y VERSE (en parte) pasan a `pendientes_ciclo.md`. ROJA sigue en 967.
57. **Lote 319:** WEATHER, WHATEVER, WEDDING COORDINATOR, WEB DEVELOPER y WATER HOSE con sus formas de mano, y WEAK con otra versión del mismo video. WEATHER pierde `yemas_p90` por D-DIC-06.6. WIN, WET, WARM y WAVE se probaron y no se activaron. Pruebas habituales pasadas y publicado en https://localhost.
58. **Lote 320:** WINNING, WITCH, WRITE, WRONG, X, X RAY y YEARS OLD con sus formas de mano. WITCH y X pierden `yemas` y `yemas_p90` por D-DIC-06.6. YOGA, WOLF y WRESTLING se probaron y no se activaron; WIRELESS, WISE MEN, YELLOW y YES están protegidas. Pruebas habituales pasadas y publicado en https://localhost.
59. **Lote 321:** AIR, ALGEBRA y AMEN con sus formas de mano, sin excepciones. AGREE se ve mejor con los dedos cerrados, pero pierde `yemas` y `yemas_p90` y hoy está en AMARILLA: no se activó. ADD, sin arreglo; ALWAYS y ANY están protegidas. Pruebas habituales pasadas y publicado en https://localhost.
60. **Lote 322:** APP, APRIL, ARREST, ASIAN, AUTO BODY, AVOCADO, AWAKE, BACKPACK y BACKYARD con sus formas de mano, sin excepciones. ARTIST no se activó porque el recorrido del hombre baja a 0,806; BADMINTON, porque pierde medidas de yemas y hoy está en AMARILLA; BACHELORS DEGREE y ATM, porque no mejoran con claridad. Pruebas habituales pasadas y publicado en https://localhost.
61. **Lote 323:** BANK, BARBER, BARISTA, BATTERY y BBQ con sus formas de mano, sin excepciones. BAND, BAND AID, BAPTIZE y BAT no se activaron porque pierden medidas de yemas o de dedos y hoy están en AMARILLA; BALLOT, porque la otra versión no mejora la pinza. Pruebas habituales pasadas y publicado en https://localhost.
62. **Lote 324:** BORING con el índice solo, sin excepciones. BIDEN no se activó porque aparece temblor; BLOWTORCH, BRA y BRAID, porque pierden medidas de yemas o de dedos y hoy están en AMARILLA; BIRD, BLACK y BOY están protegidas. Pruebas habituales pasadas y publicado en https://localhost.
63. **Lote 325:** BRIAN, BROTHER, BRUNCH, BRUSH HAIR, BUSH y BUSINESS con sus formas de mano, sin excepciones. BRAVE no se activó porque aparece temblor; BUTTON y BUTTONS, porque pierden yemas_p90 y hoy están en AMARILLA; CALCULUS queda para que decida la persona, porque el otro video hace la seña algo distinta; BRIGHT y BRONZE están protegidas. Pruebas habituales pasadas y publicado en https://localhost.
64. **Lote 326:** CANDLE, CANOEING, CARD, CARROT y CASH con sus formas de mano, sin excepciones. CANT, CAR DEALERSHIP, CELEBRATE, CENTS y CEREAL no se activaron porque pierden medidas de yemas o de dedos y hoy están en AMARILLA; CANDY CANE, porque no mejora con claridad; CEMETERY, porque la otra versión tiene saltos; CAN está protegida. Pruebas habituales pasadas y publicado en https://localhost.
65. **Lote 327:** CHEESECAKE, CHIPS, CHOCOLATE, CHRISTMAS CARD y CHURCH con sus formas de mano, sin excepciones. CHEER y CHERRY no se activaron porque pierden medidas de yemas y hoy están en AMARILLA; CHECK, porque la mejora es pequeña; CHARACTER, porque ninguna prueba cumple; CHOICES, porque el otro video es otra seña; CHASE está protegida. Pruebas habituales pasadas y publicado en https://localhost.
66. **Lote 328:** COLLAR, COME, CONQUER, CONSTRUCTION WORKER, CORN MAZE y CORNA con sus formas de mano, sin excepciones. COME HERE y COME HERE PLEASE no se activaron porque pierden medidas de yemas y hoy están en AMARILLA; CONFUSED y COME AGAIN, porque no mejoran con claridad; CLOUDS, porque ninguna prueba cumple; COLD está protegida. CONSIDERATE queda para que lo decida la persona: su clip solo muestra un tramo quieto y otro video muestra el movimiento. Pruebas habituales pasadas y publicado en https://localhost.
67. **Lote 329:** COST, COUGH, CREDIT, CREDIT CARD y DANGER con sus formas de mano, sin excepciones. CRAB, CROCHET, CUCUMBER y CUT HANDS no se activaron porque pierden medidas de yemas o de dedos y hoy están en AMARILLA; CRIB y CURRENT, porque ninguna prueba cumple. DANCE queda para que lo decida la persona: su clip solo muestra las manos subiendo y otro video muestra el baile completo. Pruebas habituales pasadas y publicado en https://localhost.
68. **Lote 330:** DAY, DAYS, DEBIT CARD, DIGRESS y DISAGREE con sus formas de mano, y DAUGHTER desde otro video de la misma seña (`aJNVHWJ9xaE`), donde los brazos se cruzan bien; sin excepciones. DESIGNER, DIAPER y DIAPERS no se activaron porque pierden `yemas_p90` y hoy están en AMARILLA; DEBATE, porque pierde `contacto_manos`; DEPLOY se queda como está. DECEMBER, DENTAL ASSISTANT y DEVIL están protegidas. Pruebas habituales pasadas y publicado en https://localhost.
69. **Lote 331:** DIWALI, DOLL, DRIVE, DRUG, DUCK y DUTY (solo el puño izquierdo) con sus formas de mano, y DOCTORS OFFICE desde otro video de la misma seña (`qEO3L1QQ3dM`), con la palma izquierda hacia arriba; sin excepciones. DIVORCE, DIVORCED y DRY no se activaron porque pierden `yemas_p90` (DIVORCE y DRY, también `dedos`) y hoy están en AMARILLA; DISCHARGE y DRAGONFLY, porque ninguna toma cumple. DOG queda para la persona: el video con el chasquido cumple, pero hace el gesto con otra orientación. Pruebas habituales pasadas y publicado en https://localhost.
70. **Lote 332:** EAR, EARTH (solo el puño izquierdo), EARTHQUAKE y EIGHTY ONE con sus formas de mano, y E con otro ajuste del mismo video (`sHyG7iz3ork`), con el pulgar bajo los dedos; sin excepciones. EIGHTY no se activó porque la forma O se ve peor y pierde `yemas_p90`; EIGHTY NINE, porque la forma F separa más los dedos; EARS, EAT FOOD y EAT LUNCH, porque no hay mejora clara. EASTER está protegida. Pruebas habituales pasadas y publicado en https://localhost.
71. **Lote 333:** EIGHTY TWO, EIGHTY THREE, ENTREPRENEUR (puño izquierdo), ETHNICITY y EVACUATE con sus formas de mano, y EUROPE con otro ajuste del mismo video (`YtdAMJ1V3wQ`), con el pulgar bajo los dedos; sin excepciones. El primer intento incluía ELECTION y se detuvo antes de activar, porque pierde `zona_video`; los índices quedaron idénticos a sus respaldos y se repitió sin esa palabra. ELEVEN no se activó porque pierde `yemas` y hoy está en AMARILLA; ELECTRONIC PAYMENT y EMERGENCY, porque ninguna toma cumple; ELEVATOR y EMT, porque se ven igual. EMOTIONS está protegida. Pruebas habituales pasadas y publicado en https://localhost.
72. **Lote 334:** EVERY DAY, EVERY WEEK, EXTENSION CORD, FACE y FAR con sus formas de mano, y EXCUSE ME con un tramo más largo del mismo video (`G11oxlOsooo`), donde el roce se repite; sin excepciones. **F muestra hoy la letra E**: el video `bFv_mLwBvHc` la corrige, pero es un cambio de seña y queda para la persona. EXPIRE no se activó porque pierde `yemas` y `yemas_p90`, y FAST, porque pierde `dedos`; las dos están hoy en AMARILLA. FAIR se queda como está. FALL y FATHER están protegidas. Pruebas habituales pasadas y publicado en https://localhost.
73. **Lote 335:** FIFTY, con la O final más cerrada, y FIFTY ONE, con los otros dedos cerrados; sin excepciones. No se activaron FEDERAL, FEET, FENCING, FIELD ni FIFTY FIVE, porque pierden `yemas` o `yemas_p90` (FEDERAL, también `dedos`) y hoy están en AMARILLA; FEBRUARY, porque se veía peor; y las otras tomas de FEED, FENCING y FIELD, porque se ven casi iguales. FICTION está protegida. Pruebas habituales pasadas y publicado en https://localhost.
74. **Lote 336:** FORGET, FORGETFUL y FOR con sus formas de mano, y FLOWERS con otro video (`H8g7sVPile8`), donde los dedos quedan junto a la nariz y no de canto; sin excepciones. No se activaron FISH, FISHERMAN, FISHING ni FLOOR, porque pierden `yemas_p90` (FISH y FLOOR, también `yemas`) y hoy están en AMARILLA; FLOOD, porque casi no cambiaba; ni las otras tomas de FOOD y FOLDER, porque no mejoran. FLY queda para alguien que domine ASL: otra toma usa otra forma de mano. Pruebas habituales pasadas y publicado en https://localhost.
75. **Lote 337:** FORTY ONE, FORTY TWO y FRACTIONS (mano izquierda) con los otros dedos cerrados; sin excepciones. No se activaron FORTY, FOSTER ni FRENCH FRIES con formas de mano, porque pierden `yemas_p90` (FORTY y FOSTER, también `yemas`) y hoy están en AMARILLA; sus otras tomas y la de FOYER se ven casi iguales o no mejoran. FOYER es un deletreo cortado a mitad de la palabra y queda para la persona. FREE y FREEZE están protegidas. Pruebas habituales pasadas y publicado en https://localhost.
76. **Lote 338:** FRIEND, GAME ROOM, GETAWAY, GLASS, GOAL y GOATEE, con dedos cerrados. Sin excepciones. GEOMETRY no entra: en el hombre el recorrido baja a 0,806. FUN y GEOGRAPHY tampoco: pierden yemas_p90.
77. **Lote 339:** GRADUATION CAP, GRADUATION GOWN, GRAM, GRANDCHILDREN y GRANDSON, con dedos cerrados. Sin excepciones. En las dos últimas el cierre va letra por letra: uno largo borraba la R de G-R-A-N-D. GOOFY no entra: en la mujer pierde yemas.
78. **Lote 340:** GREAT, GREAT GRANDMA, GUIDE, GYM, H, HAIR DRYER, HALFTIME SHOW y HAMSTER, con dedos cerrados; GREEN, con otro video (`MYmniHWD2uM`) y dedos cerrados; HAMBURGER, con otro video (`B21yirL7poE`). Sin excepciones. GRAVY no entra: pierde dedos.
79. **Lote 341:** HAPPY MOTHERS DAY, HARP, HAWAII, HEARING, HEARING AID y HELL, con dedos cerrados. Sin excepciones. HARD, HEAL y HAPPY EASTER no entran con dedos cerrados: pierden yemas o yemas_p90. Para HEAL hay otro video con el movimiento completo, que decide la persona.
80. **Lote 342:** HIGHLIGHTER, HIPPO, HIT, HONEY, HOOK UP, HORSEBACK RIDING, HOODIE y HOT CHOCOLATE, con dedos cerrados; HOME, con otro video (`gqLwL33hXKg`), porque el clip anterior estaba cortado. Sin excepciones. HISPANIC y HONEST no entran: pierden yemas_p90.
81. **Lote 343:** HURT, HYPER, ICE CREAM, IDEA e INDIAN, con dedos cerrados. Sin excepciones. HOW MANY, HOW MUCH e ID no entran: pierden dedos o yemas_p90, y en ID los cierres por tramos añaden temblor.
82. **Lote 344:** INFECTION, INFINITY, INSURANCE, IOWA, IPHONE, ITALIAN FOOD, IV, J, JACKET, JINGLE BELLS, JOG y JUDGE, con dedos cerrados. Sin excepciones. JEALOUS no entra: pierde yemas_p90. En IOWA sigue sin verse la I del comienzo.
83. **Lote 345:** JUNIOR, K, KATE, KAYAKING, KEY y KING, con dedos cerrados. Sin excepciones. KNIFE no entra: pierde yemas y yemas_p90. JUNE queda igual: el cambio casi no se ve.
84. **Lote 346:** LABOR DAY, LATER, LEMON, LIBRARIAN, LIGHTNING y LINCOLN, con dedos cerrados. Sin excepciones. LADYBUG y LARGE no entran: pierden yemas_p90 y dedos (LARGE, también yemas). LAMB tiene otra toma que cumple, pero de otro video: queda para verla juntos.
85. **Lote 347:** LIZARD, LOAN, LONG, MALL y MAMMOTH, con dedos cerrados. Sin excepciones. LOBSTER, LOOK, LORD, MAIL y MAINE no entran: pierden yemas, yemas_p90 o dedos. LOSE y LIVE INTERPRETER quedan igual: el cambio casi no se ve.
86. **Lote 348:** MARATHON, MEET, MEREDITH, MICROWAVE y MILKSHAKE, con dedos cerrados. Sin excepciones. MAYOR, METEOROLOGIST y MIDNIGHT no entran: pierden yemas_p90. MARCH y MEXICAN FOOD quedan igual: el cambio casi no se ve.
87. **Lote 349:** MIRACLE, MISCHIEVOUS, MOON, MOSQUITO, N y NATIVITY, con dedos cerrados contra el video; sin excepciones. El primer intento incluía MY con otra toma y se detuvo antes de activar, porque no cumple `contacto_cuerpo` en el hombre: MY sigue como estaba. MOUSE y MUSEUM no se activaron: pierden `yemas_p90`, y además MOUSE pierde `yemas` y MUSEUM, `dedos`.
88. **Lote 350:** NEPHEW, NINETY ONE, NINETY TWO y NINETY THREE, con dedos cerrados contra el video; sin excepciones. NEED y NINETY no se activaron: pierden `yemas_p90`, y NEED además `yemas`. NINETEEN cumplía, pero a la vista separa más el índice y el pulgar.
89. **Lote 351:** NON FICTION, NORTH POLE, NORTHEAST, NOT, NOTEBOOK, OKLAHOMA, ONE, ONE HUNDRED y ONE MILLION, con dedos cerrados contra el video; sin excepciones. OLD no se activó: la mujer pierde `zona`. O tampoco: pierde `yemas_p90`. OCTOBER cumplía, pero a la vista casi no mejora.
90. **Lote 352:** ONE THOUSAND, ONION y ORNAMENT, con dedos cerrados contra el video; OX, con otro ajuste del mismo video; P, con otro ajuste y dedos cerrados; PAJAMAS, con otra toma de la misma seña (`x38n4NAgUto`) y dedos cerrados, porque la anterior se saltaba la P. Sin excepciones. OPTOMETRIST no se activó: pierde `yemas_p90`.
91. **Lote 353:** PARK, PATRIOT DAY, PE, PEN y PERSONALITY, con dedos cerrados contra el video; PERFECT, con otro ajuste del mismo video que deja las manos a su altura. Sin excepciones. No se activaron PASSED OUT, PAY, PEAS, PERSON, PHONE ni PHOTOGRAPHER, porque pierden medidas que hoy pasan; PATTERN queda para ver juntos.
92. **Lote 354:** PILOT, PINEAPPLE, PIPE, PIZZA y POETRY, con dedos cerrados contra el video; PLASTIC, con otro ajuste del mismo video y dedos cerrados; PIE (`nIKi8ZfwOgI`) y PLAID (`JZyinMWpEEk`), con otra toma de la misma seña. Sin excepciones. No se activaron PLAY ni PLAYERS, porque pierden medidas que hoy pasan; PINK queda para ver juntos.
93. **Lote 355:** POPCORN, PORCH, POSITIVE THINKING, POST OFFICE, POW, PRINCIPAL, PRIVACY y PROUD, con dedos cerrados contra el video. Sin excepciones. No se activaron PORTABLE ni POWER, ni la mano izquierda de PRINCIPAL, porque pierden medidas que hoy pasan.
94. **Lote 356:** F. El clip de Words mostraba la letra E; se cambió por otro video (`bFv_mLwBvHc`), que muestra la F. Es un cambio de seña: lo aprobó la persona el 2026-12-29. Sin excepciones.
95. **Lote 357:** PUMPKIN (mano izquierda en puño), QUESTION MARK (índice solo), RABBIT y RACCOON (anular y meñique cerrados). Sin excepciones. PUTIN, RAMADAN, RAT, RANCHER, QUIET, PUT AWAY y RAKE LEAVES quedan en `pendientes_ciclo.md`.
96. **Lote 358:** RECEIVE y RESCUE (puños cerrados), RED y REPRESENT (índice solo), RENEW (L en las dos manos), RESPECT y ROAST BEEF (R con anular y meñique cerrados). Sin excepciones. READY, REDEEM (protegida), REF, REIGN, RELATIVE y el lugar de RENEW quedan en `pendientes_ciclo.md`.
97. **Lote 359:** ROCK y SAFE (puños cerrados), ROUTER (índice izquierdo solo) y SALE (S y L). Sin excepciones. ROLL, ROOSTER, ROSE y RULER (estas tres, protegidas), SALON, SALTY, SAND, SANDALS y la E de SALE quedan en `pendientes_ciclo.md`.
98. **Lote 360:** SCIENTIST y SENATE (puños cerrados), SEPTEMBER (letras más claras) y SCARF (toma `lC_DCrDJSeQ`: en la anterior la mano bajaba a la cintura; queda para ver juntos). Sin excepciones. SANITIZE, SAUSAGE, SCORE, SEASON, SECOND (protegida), SELL y las letras T y E de SEPTEMBER quedan en `pendientes_ciclo.md`.
99. **Lote 361:** SHOES y SHAVE (puños cerrados), SEXY (índice y Y más claros), SEVENTY ONE, SEVENTY TWO y SEVENTY THREE (dedos cerrados). Sin excepciones. SCARF (mano izquierda al final), SEVENTY SEVEN, SEVENTY EIGHT, SEVENTY NINE, SHELF (la otra toma es otra seña), SHIRT, SHIT, SHOOT y SHORT SLEEVES quedan en `pendientes_ciclo.md`.
100. **Lote 362:** SHRIMP, SING y SIXTY ONE (dedos cerrados). Sin excepciones. SIT queda como lo más importante de `pendientes_ciclo.md`: le falta la mano derecha y ninguna otra toma cumple. También SHOT, SIGHTSEEING, SIGHTED PERSON, SINK, SIXTEEN, SIXTY EIGHT y SIXTY NINE.
101. **Lote 363:** SIXTY TWO, SIXTY THREE, SOCIOLOGY, SOLDIER, SOMETIMES, SOUTHEAST, SOUP, SNOWMOBILING y SLEEPING BAG (dedos cerrados). Sin excepciones. SNAP, SNOWBOARD, SOFTWARE ENGINEER, el lugar de SOUP y de SNOWMOBILING, y las protegidas SOCIAL MEDIA y SOUTHWEST quedan en `pendientes_ciclo.md`.
102. **Lote 364:** SPINACH y SPORTS (puños cerrados), STAR y STARFISH (índices claros) y SPIDER (mismo video, con otro ajuste: los dedos ya no se levantan a mitad de la seña). Sin excepciones. SPAIN, SPANISH, SPEEDING, SPIRIT y las protegidas STAFF, STATE y STEP quedan en `pendientes_ciclo.md`.
103. **Lote 365:** STRONG, SUPPORT y SUPREME COURT (puños cerrados), STRAWBERRY, SUMMER, SUNGLASSES y SUBSCRIBE (índice claro), STRANGE (mismo video, con otro ajuste: pulgar separado) y SUPPLIES ITEMS THINGS (mismo video, con otro ajuste: la mano izquierda ya no cae al final). Sin excepciones. STUPID, STICKERS, la palma de SUPPLIES ITEMS THINGS y la protegida SUPER BOWL quedan en `pendientes_ciclo.md`.
104. **Lote 366:** TAX (puño e índice doblado), SWEET POTATO (puño izquierdo) y SURPRISE (mismo video, con otro ajuste: las manos se cierran junto a los ojos y se abren en L). Sin excepciones. TASTE queda como importante: su clip termina antes de llegar a la boca y ninguna toma probada cumple la regla. SURGERY, SWEATER, SWEETHEART, TALL, TEASE y TEAR también quedan en `pendientes_ciclo.md`.
105. **Lote 367:** THIRTEEN, THIRTY, THIRTY ONE, THIRTY FOUR, THIRTY FIVE, THIRTY EIGHT y THIRTY NINE (el 3, y el 1 de THIRTY ONE), TENNIS, TEXAS, THIN, THAT y TEENAGER (dedos cerrados), TELL (otra toma, más dedos cerrados: el índice llega a la boca) y TENT (mismo video, con otro ajuste, más índice y meñique claros). Sin excepciones. TECHNOLOGY CENTER, THEY, THANKFUL, el lugar de TENT, el 8 y el 9 y la protegida TEN quedan en `pendientes_ciclo.md`.
106. **Lote 368:** THREE, THIRTY TWO, THIRTY THREE, THIRTY SIX y THIRTY SEVEN (anular y meñique cerrados en el 3 y en el 2), THURSDAY, TICKET y TOO BIG (dedos cerrados) y TIKTOK (índice solo en la segunda mitad). Sin excepciones. El 7 de THIRTY SEVEN, el comienzo de TIKTOK y TIME quedan en `pendientes_ciclo.md`.
107. **Lote 369:** TOURNAMENT, TRIP y TRUCK (anular y meñique cerrados), TOYS, TRILLION y TRUST (puños; en TOYS, también la Y), TRASH (índice derecho y puño izquierdo), TRINITY (índice y 3) y TRUCK DRIVER (índice doblado y puños). Sin excepciones. TRAIN, TRAVEL AROUND, TROUNCE, el comienzo de TRINITY y las letras R y K de TRUCK quedan en `pendientes_ciclo.md`.
108. **Lote 370:** TWENTY ONE, TWENTY THREE, TWENTY FOUR, TWENTY SIX, TWENTY SEVEN, TWENTY EIGHT, TWENTY NINE y TWENTY DOLLARS (dedos cerrados en el 2), TURKEY (índice y pulgar) y TV (V y puño). Sin excepciones. TUTOR, TWELVE, el 7, el 8 y el 9, y las protegidas TURTLE y TWENTY quedan en `pendientes_ciclo.md`.
109. **Lote 371:** TWITTER, UNCLE, UNIVERSITY, V NECK, VAN y VERMONT (dedos que no se usan, cerrados). Sin excepciones. **Corrige TV:** el puño del final, puesto en el lote 370, movía la muñeca y la mano saltaba (velocidad 1.18 → 1.95 en Woman y 1.26 → 1.96 en Man); con el final sin puño vuelve a 1.18 y 1.26. La regla no mira la velocidad y por eso no lo detuvo. Se revisaron las 675 palabras del ciclo: solo DAISY DUCK (lote 283) tiene un aumento parecido, y SHRED (lote 310) un salto mayor que antes que pasa la medida; las dos quedan en `pendientes_ciclo.md`. Desde aquí, la prueba previa a cada lote avisa si la velocidad sube más de 0.25; la regla y los umbrales no cambian.
110. **Lote 372:** VET, VETERAN, VETERANS DAY (deletreo por letras; DAY con el índice), VICE PRESIDENT (V y P), VISIT (solo la mano derecha: con las dos, la velocidad de Man subía de 1.02 a 1.32) y WARNING (puño izquierdo). Sin excepciones. VIDEO GAMES, VITAMINS, VOLUNTEER y VOTE pierden medidas y W es protegida: quedan en `pendientes_ciclo.md`.
111. **Lote 373:** WEAPON (S y N del deletreo), WEEKEND (índice en los dos momentos en que cruza la palma), WEIGHTLIFTING (puños) y WIFI (I y puño izquierdo). Sin excepciones. Las siete preguntas se miraron y ninguna cambió; WHICH, protegida, tiene los puños medio abiertos. WASHINGTON y WEEKS pierden medidas; WEDNESDAY es protegida; WEREWOLF, WHALE y el final de WIFI quedan en `pendientes_ciclo.md`.
112. **Lote 374:** WILL (mano plana), WISE (solo el índice), WITHDRAW (puño al bajar), WORK, XYLOPHONE y ZIPPER (puños), WORSE (dos dedos) y YES I UNDERSTAND (puño, índice y puño). Sin excepciones. YES PLEASE y ZOOM son protegidas; YOGURT y ZERO pierden medidas; ZOO, ZOO KEEPER y WREATH quedan en `pendientes_ciclo.md`.
113. **Corrección del registro:** desde el grupo `2026-12-29_49` hasta `2026-12-30_34` (55 grupos) los juicios se anotaron con la escala al revés (2 como "igual" y 0 como "mal"). Las notas eran correctas. Se invirtieron 987 entradas de `revision_videos.json`; ninguna nota, huella ni fecha cambió. Ningún lote usó esos números: se eligió por las medidas del banco y mirando las láminas, y a esa escala solo la lee `rutina.mjs`.
114. **Fin del ciclo:** 1 955 de 1 955 palabras miradas y al día. Lotes 267 a 374: 699 palabras distintas cambiadas. Según la mirada de Claude, que no domina ASL: 942 bien, 888 con diferencias menores y 125 mal. Estados sin cambio: 967 ROJA y 988 AMARILLA. La E2E completa no se corrió en el ciclo, solo la parte habitual.

## D-DIC-08 — Todas las pendientes, preparadas para elegir juntos (2026-12-30)

La persona pidió preparar todas las palabras de `pendientes_ciclo.md` y verificarlas al final. **Nada de esto está activo.**

1. **Qué hay:** 736 palabras en una página local, `/mnt/datos/signseal_verificacion/revisar/index.html` (fuera de git; tiene fotogramas con derechos reservados: no se publica). Cada una muestra el video, el avatar de hoy y las versiones nuevas, si las hay.
2. **Sugerencias de Claude, que no domina ASL:** 337 con versión nueva (114 protegidas), 375 dejar la de hoy, 18 buscar otro video y 6 preguntar a quien sepa ASL. Se eligió mirando láminas de seis cuadros, no el movimiento.
3. **Medidas:** de las 337, 119 no empeoran ninguna y 218 empeoran al menos una; la página lo dice en cada caso. Esas 218 no cumplen la regla de D-DIC-04 y solo pueden entrar si la persona las elige. Ningún umbral cambió.
4. **Formas nuevas** en `foldShapes.ts`, e inclinación de la muñeca (`tilt` en `folds`): la mano se inclina y el brazo se corrige para dejar las yemas en su sitio. Ninguna palabra activa las usa.
5. **Comprobado:** tipos y pruebas rápidas de los paquetes. Sin correr: E2E, API y `smoke`.

## D-DIC-09 — 12 y 13, 14 y 15: que no se confundan (2026-12-30)

La persona avisó que en Numbers el 12 se parece al 13 y el 14 al 15. Vio una comparación y aprobó cambiar 12, 13 y 15.

1. **Causa:** en 12 el puño quedaba medio abierto; en 13 el índice y el medio se separaban, como en la V del 12; en 15 el doblez casi no se veía. 14 y 15 solo difieren en el pulgar, también en ASL. 14 no cambió: las pruebas se veían peor.
2. **Lote 375:** 12, índice y medio en puño dos veces; 13, índice y medio pegados cuando están estirados; 15, pulgar más abierto y dedos más doblados. Los momentos salen de mirar cada video. Sin excepciones y sin bajar de estado.
3. **Primer intento, descartado antes de publicar:** la versión que vio la persona dejaba 12 y 13 en ROJA (perdían `yemas`, y 12 también `dedos`). Se deshizo con el respaldo y se activó una más suave.
4. **Código:** formas `2`, `2b`, `4` y `4b`, y `over` en `folds`, que hace partir una forma de la anterior y no del video. `over` y `2b` no los usa todavía ninguna palabra activa.

## D-SEN-01 — Piloto de Text to ASL en Sentences (2026-12-30)

Pedido por la persona, en la rama `sentences-piloto`. **Todo es "Draft": nadie que domine ASL lo ha revisado**, y Words, Numbers, Spelling y Look up no cambian.

1. **Dónde:** `/dev/sentences`, solo con `pnpm dev` y fuera del menú. El build se detiene si sus textos llegan a él (`DEV_ONLY`).
2. **Reglas:** `lib/englishToAsl.ts`, sin red ni modelos. Cada regla apunta a una fila de `docs/GRAMATICA_ASL.md`, y una prueba lo comprueba. Si ninguna calza, va palabra por palabra con el aviso de Look up. Una palabra que falta es `missing`, nunca `skipped`; -s, -ing y am/is/are pueden salir como `simplified`.
3. **Avatar:** `lib/sentence.ts` recorta cada seña a un solo gesto (`CUTS`, por archivo de clip) y ajusta las transiciones a lo que viaja la mano. La cara y la cabeza quedan escritas en cada cuadro, sin temporizador y sin `faceBaseline()`.
4. **Cabeza:** se quita el 65 % del giro propio de cada clip, porque en una oración parecía mirar a otro lado en cada seña. La mano que está en la cara va con ella: se separa 4,4 mm como mucho.
5. **Candidatas sin activar:** YOU, YOUR, WE, HE/SHE/IT, MY y NOT, en `avatars/private/sentences/` (fuera de git). NOT usa `depth` y `face` para llegar bajo el mentón.
6. **Lo que se ve mal:** las cejas apenas se mueven en estos GLB; LEARN no llega a la frente; en YOU el índice se ve poco estirado; TOMORROW se aparta de la mejilla; NAME y el deletreo quedan más bajos que en el video.
7. **`SignPlayer`** acepta `sequence`, opcional: sin ella se comporta igual que antes.
8. **STORE salía como SHOP (2026-12-31):** la persona vio que "store" parecía BUY. El léxico tiene "store" como variante de SHOP y tapaba la seña propia. En el piloto, la seña que se llama como la palabra va primero (`signIndex`, en `lib/lifeprint.ts`). Son 14 palabras: dad, food, mom, grandpa, grandma, store, alligator, present, goodbye, repeat, broken, debit card, spirit y vaccine. **También en Look up**, con el visto bueno de la persona el mismo día.

## D-SEN-02 — Gramática y mensajes de Text to ASL (2026-12-31)

Tarea: `docs/TAREA_GRAMATICA.md`; 20 iteraciones en `docs/ITERACIONES_GRAMATICA.md`; resultado en `docs/INFORME_GRAMATICA.md`. **Sigue siendo "Draft".**

1. **Empezó sin la ronda de cejas y señas**, por decisión de la persona. Por eso `face` solo se usa donde el avatar hace el gesto en ese momento.
2. **Una regla necesita dos autores distintos** o lleva "por confirmar". Sin fuente no hay regla: la palabra se muestra con su aviso.
3. **Lo que falta se deletrea** en su forma base, y nunca sale como `skipped`. Una palabra con otro sentido que el del clip también se deletrea.
4. **El banco usa la lista de señas de la página** (`senas.json`, 2 018). Hasta la iteración 17 traía 63 de más, porque `catalogo.ts` incluye a propósito lo que la app ya no muestra. `gramatica_pagina.mjs` compara los dos.
5. **La reserva se ejecutó una vez (54 de 60), con la lista equivocada.** No se repitió. Para volver a medir hace falta otra.

## Umbrales

Congelados en D-I8-13 y validados en D-I8-14, donde las letras no llegaron a la meta. T14 añadió los de D-I8-52 y D-I8-53, por decisión de la persona. Los de D-I8-57 solo valen para las 60 de la comprobación. En el código: `U1` (`apps/web/audit/rasgos.ts`) y `U2` (`apps/web/audit/proyeccion.ts`).

## D-SEN-03. Ciclo de recursos abiertos (2026-12-31)

Tarea: `docs/CICLO_RECURSOS.md`. Lo que sigue se fijó antes de medir el cierre.

1. **Sentidos.** Una palabra con varios sentidos solo muestra su seña si la oración deja claro que es el del video. Si no, se deletrea y se avisa. La lista y el sentido de cada una están en `senseRules.ts`.
2. **Reserva nueva.** 60 oraciones, escritas por un subagente que no vio el código, con la lista correcta de señas. Se ejecutan una vez y se publican como salgan. No hay un mínimo para aprobar. Una oración acierta si todas sus palabras tienen
   el estado esperado y, cuando se indica, la cara y el lugar de la primera y la última. Se cuentan aparte las señas de otro sentido: la meta es 0.
3. **2M-Flores.** Son dos intérpretes que traducen noticias: es un indicio y no cambia una regla por sí solo. "Coincide" si la glosa lleva la seña en al menos 70 % de las oraciones cuando la regla dice que se seña, o en 30 % o menos
   cuando dice que no. Entre 30 % y 70 %, "a veces". `devtest` se mira una sola vez, en el cierre, con las mismas cuentas.
4. **Señas nuevas.** Una candidata se usa solo en `/dev/sentences`, y solo si coincide con otra fuente en forma de la mano, lugar y movimiento.
5. **Cierre.** Typecheck, pruebas, E2E completa (0 fallos) y build público sin nada privado ni páginas de prueba. No se amplía ningún margen.

Resultado:

6. **Cejas (bloque 4).** Medidas en píxeles sobre la cara (1 px = 1 mm), en Woman y Man, para sí/no, tema y WH. En Woman hoy se mueven +3,5, +2,6 y −1,1; en las copias del piloto, +6,0, +4,4 y −3,0. En Man, +1,7,
   +1,2 y −0,3; en las copias, +2,9, +2,5 y −2,3. En Man casi no bajaban: el GLB solo las movía 1 mm. Las copias (`avatar_asl_{mujer,hombre}_piloto.glb`) las escribe `tools/avatars/cejas_piloto.py`, son privadas y solo las usa
   `/dev/sentences`. Los avatares activos no cambian. Si el movimiento se entiende lo dice la prueba a ciegas, que responde una persona.
7. **Señas (bloque 3).** 31 entran como borrador y las demás quedan fuera; una por una, en `docs/SENAS_PILOTO.md`. Todas van solo en el sentido de su video. "Must" pasa de NEED a MUST (F: 10 de 12; ASL-LEX); "have to" y "should" siguen con NEED.
8. **Banco.** 196 estados de 166 oraciones cambiaron de "faltante" a "con seña" porque la seña ahora existe; se revisaron uno por uno. No cambió ninguna otra respuesta.
9. **Manos en la cara (bloque 4).** En doce oraciones con preguntas, negaciones y tema, la mano se aparta hasta 15 mm de donde estaría respecto de la cabeza, pero solo mientras llega o se va. Mirado de cerca en CANDY, APPLE y DEAF: el contacto es
   igual con la cabeza movida y sin mover. THIRSTY marca 26 mm porque toca el cuello, que no gira. No hizo falta corregir nada (`frases.ts`).
10. **Segunda tanda de señas.** De 30 videos más, entran 11 (van 42). Fuera las que no se distinguen en el avatar o no tienen segunda fuente a mano.
11. **Respuestas del banco que cambian con fuente:** "have … since" sin FINISH (G75), "right now" es NOW y el semáforo no es LIGHT (x835). El resto de los cambios son señas que ahora existen.
12. **Cuándo paró.** Doce rondas de 20 oraciones escritas por agentes que no vieron el código. Las rondas 11 y 12 no dieron fallos nuevos y quedaban 2 descargas de 100, así que el cierre empezó a la 1:01.
13. **Medición final, una vez y con el código congelado:** 48 de 60 oraciones y 389 de 402 palabras. Nada se corrigió después. `devtest` también se contó una sola vez.

## D-SEN-04 — this, here, his/her, tonight, could, would y FINISH (2026-12-31)

1. **Seis señas de Lifeprint** en el piloto: this, here, his/her, tonight, this morning y won't. Los videos ya estaban en el disco; no se descargó nada. Words y Look up no cambian.
2. **could** es CAN (`cEYNUekCC58`; CAN en 8 de 19 glosas) para pedir o decir que alguien podía. "It could rain", "could be" y "could have" siguen deletreados. **couldn't** es CAN'T.
3. **would** no tiene seña: 0 de 51 glosas y Lifeprint lo dice. Se deja fuera y el aviso lo explica; antes se deletreaba. Pierde matiz: queda en `PREGUNTAS_ASL.md`. Con rather o have sigue deletreado.
4. **won't y wouldn't** son WON'T solo si el sujeto es una persona; "I won't forget" y "it won't rain" se deletrean.
5. **FINISH** ya no sale con never (G76) ni con un tiempo que sigue: "for ten years", "how long have you" (G77). G77 queda por confirmar.
6. **"Here is your book" y "this big"** no usan HERE ni THIS: es otro sentido.
7. **Banco de trabajo:** 128 oraciones cambian de respuesta, cada una con su fuente en la nota. Que ahora pase entero no mide calidad: se ajustó a las reglas nuevas. `reserva.json` y `medicion_ciclo.json` no se volvieron a correr.

## D-I8-70 — El antebrazo no desaparece dentro del cuerpo (2026-12-31)

1. **Qué se vio.** En SON, el antebrazo izquierdo de Man se metía en la camisa y solo salía la mano. El controlador aparta de la ropa la mano, y solo con ciertos pasos; el antebrazo no lo revisaba nadie.
2. **Cuánto pasa** (`antebrazo.ts`, 2 021 clips; tapado = un quinto del antebrazo entero bajo la ropa en más de 5 % de los cuadros): 493 palabras en Woman y 274 en Man.
3. **Arreglo** (`clearForearms`, en `controller.ts`): se abre el codo hasta 50° alrededor de la recta hombro–muñeca y la muñeca avanza lo que falte, 14 cm como mucho. Manos juntas avanzan juntas; la que toca la cara o cuelga no se mueve.
4. **Resultado:** quedan 23 en Woman y 1 en Man; ninguna empeora. Con más margen se abrían codos en señas que ya se veían bien (CREDIT CARD, PAPER).
5. **Solo está encendido en Text to ASL (Draft)**, con `setForearms`. En Words, Numbers y Look up nada cambia.
6. **Antes de llevarlo a Words** (banco con `SIGNSEAL_ANTEBRAZOS=1`): dejan de fallar `en_tronco` 12 en Woman y 11 en Man; empiezan a fallar `salto` 3 y 6 (construction worker, lamb, movie theater, sightseeing…), `contacto_cara` 2 y `contacto_manos` 1 en Woman. Hay que resolver esas primero.
7. **Queda:** al final de SON en Man, el antebrazo derecho tapa en parte la mano izquierda.

## D-I8-71 — El arreglo del antebrazo, sin saltos y en toda la página (2026-12-31)

1. **Pedido de la persona:** corregir las señas que saltaban con D-I8-70 y llevar el arreglo a Words, Numbers y Look up.
2. **Causa de los saltos:** en el borde de arriba del tronco la ropa terminaba de golpe, y la corrección pasaba de 7–11 cm a nada en un cuadro.
3. **Cambios:** en los últimos 4,5 cm bajo ese borde la ropa retrocede poco a poco (`trunkFrontSoft`); la corrección cambia a 240°/s y 0,75 m/s como mucho, y no cambia mientras el codo ya va a más de 3 m/s (LAMB). Suavizar también los costados no cambió nada: no se dejó.
4. **Banco completo:** en las versiones que se ven, ninguna seña empieza a fallar. Dejan de fallar `en_tronco` 11 en cada avatar, y `salto` 2 y `contacto_manos` 1 en Woman. SANTA y SOUP pierden un contacto solo en su versión 1, que no se muestra. CHEAP, TIME, FREEDOM y UNIFIED pasan de ROJA a AMARILLA.
5. **Antebrazo tapado en más de 5 % de los cuadros:** de 493 a 47 en Woman y de 274 a 6 en Man. Son más que las 23 y 1 de D-I8-70: es el precio de no saltar.
6. **Encendido por defecto** en el controlador. Las 26 letras no cambian. `SIGNSEAL_ANTEBRAZOS=no` mide sin él.
7. **Prueba cambiada:** `errores.test.ts` mete la mano en el cuerpo para comprobar que el medidor lo nota. Ahora lo hace con el arreglo apagado, con el mismo límite, y además exige que con él encendido la mano salga.
8. **Ya fallaba antes, igual con el arreglo apagado:** la autoprueba en "mano que salta un cuadro" (18 de 21 en Woman) y el reflejo zurdo del deletreo.

## D-ML-19 — G, H y P con la cámara: cuadros perdidos (2026-12-31)

**Criterio, escrito antes de medir.** `TimeResampler` con `keep` en las letras (como en palabras, D-PN-14) se activa si, en los videos de cámara de IEEE (168 videos, 24 letras, 7 personas; sin la persona de `test`), a tres distancias:
(a) G, H y P juntas se aceptan igual o más, y más rápido o igual; (b) ninguna letra baja más de 2 puntos; (c) las letras equivocadas aceptadas no suben más de 0,2 puntos. Sin tocar el modelo ni los umbrales.

**Resultado: cumple, y se activa solo en las letras** (los números siguen como se midieron). Motor de la app, sostén de 0,4 s, 3 s como mucho:

| Cámara | G, H y P antes | Ahora | Todas antes | Ahora | Equivocadas |
|---|---|---|---|---|---|
| 30 o 20 cuadros por segundo, tal cual | 96,8 % | 96,8 % | 96,2 % | 96,2 % | igual |
| 10 % de cuadros perdidos (quitados al azar) | 88,9 % | 96,8 % | 94,2 % | 96,0 % | 0,13 → 0,15 % |
| 20 % perdidos | 60,3 % | 93,7 % | 64,5 % | 91,3 % | 0,09 → 0,11 % |

1. En esos videos, las letras que el detector pierde a ratos son P (84 %), Q (86 %) y G (95 %).
2. **Es optimista:** IEEE sirvió para calibrar el filtro, y ahí la P está hecha de lado.
3. **Fotos de Surrey** (4 personas, sin la de `test`): G 86 % y H 98 % aceptadas; **P 19 %, y en 38 % ni se ve la mano**. En ellas el índice apunta a la cámara. Eso no lo arregla este cambio: hay que girar la mano (D-ML-16).
4. **Descartado:** la mano dominante al revés no cambia G, H ni P. Leer la mano varias veces girada por cálculo no mejora.
5. **Sin saber:** cuántos cuadros pierde la cámara de la persona. Lo dice su registro de práctica (Settings).

## D-I8-72 — Realismo y nitidez de los avatares: qué se mide y cuándo se queda un cambio (2026-12-31)

Escrito a las 14:21, antes de medir ningún cambio (ya se había dibujado una primera prueba de la ropa vista de lado, sin medirla). Pedido de la persona: que se note más por ser más fiel al video, nunca por exagerar. Rama `avatares-realismo`, sin subir.

1. **Nada cambia por defecto.** Los GLB nuevos son `avatar_asl_{mujer,hombre}_r1.glb`, hechos con `tools/avatars/avatar_r1.py` desde los activos. Se ven con `?realismo=1`, que se recuerda en la pestaña.
   La luz y el movimiento nuevos los pide una marca que viaja dentro del GLB (`signseal_realismo`), como la de las luces (D-I8-67). Activarlos lo decide la persona.
2. **Partes que desaparecen** (`visibles.ts`). Se dibuja cada parte con un color liso, en el encuadre de la página, en uno de cada dos cuadros. Cuenta solo donde el video muestra la mano (las dos detecciones coinciden, D-I8-10):
   - una **mano** falta si se ve menos de la mitad de lo que se vería sola; la causa es lo que más la tapa: tronco, cabeza, brazo u otra mano;
   - un **dedo** falta si el video lo muestra estirado y del avatar se ve menos de un cuarto de lo que ocuparía; `dedo_propio` si lo esconde su misma mano, `dedo_tapado` si es otra cosa;
   - `fuera` y `cuelga`: cinco puntos o más de la mano salen del cuadro; `sin_dato`: el video perdió la mano a mitad de la seña. Eso se lista y no se inventa;
   - `hueco_*`: más de 30 píxeles de 166 080 en que se ve la cara de dentro de la malla. El de la cabeza incluye la boca abierta, que es correcta: solo informa.
   Una palabra cuenta si pasa en más de un décimo de los cuadros y en tres seguidos o más.
3. **Fidelidad.** Ningún umbral se toca. Con los GLB nuevos, ninguna letra ni palabra puede empezar a fallar en el banco (`fidelidad.mjs --todo`). La mediana de `yemas`, `posicion` y `amplitud` no puede alejarse del video.
4. **Recorrido.** Man debe acercarse a 1,0 del video. Ninguna corrección puede llevar una seña por encima de 1,21 si hoy no lo está.
5. **Movimiento.** Se comparan con el video la velocidad (p95), la aceleración (p95) y las pausas de la muñeca. Un cambio se queda si acerca las tres o deja alguna igual; los golpes (velocidad máxima) no pueden bajar más de 2 %.
6. **Luz.** Una sombra no puede oscurecer los dedos: el contraste entre la mano y lo que tiene detrás debe subir o quedar igual, y el cambio de brillo de un cuadro al siguiente no puede subir más de 10 %.
7. **Presupuesto.** Hasta 60 000 triángulos por avatar, 6 MB por archivo y no más de 10 % menos cuadros por segundo.
8. **A la vista.** Cada cambio se mira antes y después en los dos avatares, de frente y a 45°. Si no mejora a la vista, se quita aunque los números suban, y se anota en `docs/AVATARES_ITERACIONES.md`.
9. **Muestra fija.** 40 palabras, las 26 letras y las 6 oraciones del piloto. Las palabras, en `tools/audit/realismo_muestra.json`.

## D-I8-73 · Cierre de los avatares de realismo: un solo par, límite del recorrido, barba y voto (2026-12-31, 19:32)

Escrito antes del sorteo y del voto.

1. **Un solo par.** `avatar_asl_{mujer,hombre}_r2.glb` son los `_r1` más las cejas de las copias de las oraciones (D-SEN-03) y la barba de Man retirada. Con `?realismo=1` los usan todas las páginas, también `/dev/sentences`. Vale si las 52 expresiones son iguales a las de las copias (menos de 0,001 mm) y manos, ropa y texturas son iguales byte a byte a las de `_r1`.
2. **Recorrido.** Ninguna seña que estaba en 1,21 o menos puede pasarlo, sin excepciones por palabra y sin mover el límite. Causa: el video se medía respecto de los hombros de cada cuadro y, si el tronco se mueve, sale un recorrido que la mano no hizo. Ahora vale la menor de dos medidas (hombros de cada cuadro y sitio habitual) y la corrección se detiene en el 96 % del video.
3. **Barba.** Se conserva solo si ninguna seña que se ve empieza a fallar, ninguna que toca la cara deja de tocarla y a la vista la cara no empeora.
4. **Voto.** 20 comparaciones, 10 por avatar. Entran las palabras que se ven, con video en esta máquina, en las que cambió el movimiento: el recorrido total o el vertical cambia 0,02 o más respecto de los avatares de hoy. Se toman las 10 con menor SHA-256 de `voto1:<avatar>:<palabra>`, sin repetir palabra entre los dos. Ninguna se cambia por otra por cómo se ve.
5. **Regla del voto.** Se propone activar si la persona prefiere la nueva en 12 o más y la anterior en 4 o menos. «Iguales» no suma a ninguna. La primera respuesta de cada comparación es la que cuenta.

**Resultado de D-I8-73 (2026-12-31).** 1: cumple (expresiones a menos de 0,001 mm; lo demás, idéntico). 2: cumple, 0 señas cruzan 1,21, también contra las cifras de `main`; Man sobre el pecho baja de 0,907 a 0,899. 3: cumple con 6 mm; 0 de las 2 021 señas que se ven empiezan a fallar. 4: sorteo hecho a las 19:47, después de escribir la regla, y repetido a las 20:29, sin ningún voto hecho: la lista incluía por error palabras que la app no muestra. Con la misma semilla solo cambió una: FUN FACTS por INSURANCE. 5: espera el voto de la persona.

## D-I8-74 · El codo quiebra en la articulación (2026-12-31)

La persona lo vio en HELLO: el brazo se dobla como una manguera. Este codo estaba entre lo que la ronda anterior no debía tocar; lo pidió ella después.

1. **Causa.** El hueso está bien. La malla repartía el doblez en unos 20 cm de manga (de 10 cm antes a 10 cm después de la articulación).
2. **Cambio.** Paso `codo` en `avatar_r1.py`: por detrás, que es lo que dibuja la silueta, el doblez ocurre en 10 cm; en el resto, en 28. El brazo flexiona siempre hacia el frente de la malla (desvío mediano de 3 a 5°). Solo cambian pesos entre esos dos huesos; ni los huesos, ni las manos, ni el movimiento. Va en los `_r2`, sin activar.
3. **Condición, escrita antes de medir:** ninguna seña que se ve empieza a fallar y las partes visibles no empeoran.
4. **Descartado.** 4, 7 y 8 cm en total: a Man le sale un pico en la manga, y alisarla no lo quita. 10 cm por todos lados: el pliegue enseñaba el revés de la tela en 569 palabras de Woman y 173 de Man. 14 cm por detrás: en Man casi no se nota la mejora. Una punta añadida en el codo: más revés a la vista.
5. **Resultado.** Fidelidad: 0 señas que se ven empiezan a fallar. Partes visibles: la condición **no se cumple al pie de la letra en Woman**. «Mano tapada por un brazo» pasa de 25 a 30 (hoy, 28) y «revés en el brazo», de 24 a 47; en Man, «dedo tapado» pasa de 51 a 53 (hoy, 53). Miré siete de esas señas de Woman (BREAKFAST, CRACKERS, CRICKET, FLAG DAY, HAPPY MOTHER'S DAY, TREE y CLOUD): las manos se ven igual y la línea del pliegue no se distingue. Se conserva por eso; decide la persona al votar.

## D-I8-75 · El codo se mueve como un codo (2027-01-01)

La persona lo vio en WHO con los avatares de realismo: la manga se deforma. Pidió el movimiento natural de un codo, con sus giros. Reemplaza el reparto de pesos de D-I8-74.

1. **Causa.** Un codo dobla en un solo plano y el antebrazo se tuerce a lo largo. Aquí el doblez salía hasta 32° fuera de ese plano (p99) y toda la torsión (en WHO, 31 a 56°) ocurría en la articulación. Con 150° de doblez, dos huesos solos aplastan la manga. Lo mide `codo.ts`.
2. **Cambio.** Tres huesos de apoyo por brazo (`UpperArmRoll`, `Elbow`, `LowerArmRoll`), que pone `avatar_r1.py` y mueve `bendElbows` (`controller.ts`): el brazo gira hasta que el plano del codo mira adonde va el antebrazo, el codo lleva la mitad del doblez y la torsión que queda entra poco a poco hasta la muñeca. Los huesos de siempre no cambian: las manos quedan en el mismo punto. Solo en los `_r2`, sin activar.
3. **Condición, escrita antes de medir:** las manos no se mueven (menos de 0,1 mm); ninguna seña que se ve empieza a fallar frente a D-I8-74; las partes visibles no empeoran frente a D-I8-74, y el giro nuevo del brazo no cambia más de 25° entre dos cuadros.
4. **Resultado.** Los `_r2` quedan con 8 cm a cada lado por detrás y 11 por dentro. Fidelidad: 0 señas empiezan a fallar. **La condición no se cumple entera:**
   - **Giro entre cuadros:** unas 30 señas de 2 021 pasan de 25°; las peores, MOUNTAIN (113°), MUSTACHE (84°) y HOBBY (66°). En ellas el codo ya se movía de golpe (32 a 50°) y el apoyo lo amplifica. HOBBY, mirada cuadro a cuadro, se ve continua; las otras no se miraron.
   - **Partes visibles** (todo el diccionario, con 8 y 5 cm): «revés en la manga» pasa de 3 a 469 palabras en Woman y de 0 a 68 en Man; «revés en el brazo» de Woman, de 47 a 78; «mano tapada por un brazo» de Man, de 19 a 23 (hoy, 25). Es un triángulo plegado junto a la cara interna del codo; en diez palabras miradas, del mismo tejido y casi sin verse. Con 11 cm por dentro desaparece en la muestra de Man (9 a 0, de 37 palabras) y en Woman sigue (24 a 26). La versión final solo se midió en esa muestra.
5. **Descartado.** Limitar el giro a 40°: con el brazo tan doblado, lo que se frena en el brazo se duplica en el antebrazo (MOUNTAIN, 170°).
6. De paso, `/?realismo=1` en la portada no se recordaba, porque la portada no carga el visor: ahora lo lee `main.tsx` (`lib/aslParam.ts`).

## D-I8-76 · Los avatares de realismo pasan a ser los activos (2027-01-01)

Decisión de la persona: «deja los avatares corregidos en localhost». No hubo voto a ciegas: la regla de D-I8-73 servía para proponerlo, y activar lo decide ella.

1. **Cambio.** Sin parámetros, todas las páginas piden los `_r2`. `?realismo=0` enseña los de T16 con el aviso «Previous signer» y se recuerda en la pestaña; `?activos=antes` y `?avatar=legacy` siguen igual. Si faltan los `_r2`, quedan los de T16.
2. **Lo que sigue en los de T16.** El banco, los estados de `FIDELIDAD.md` y `/review`, que enseña esos avatares para que una aprobación sea de lo que se midió. Hoy no hay ninguna aprobación. Pasarlos a los `_r2` exige medir todo otra vez y cambiar `GLB` en `review_assets.py`.
3. **Límites.** Los de D-I8-75: condición no cumplida entera (giro entre cuadros en unas 30 señas y pliegues de la manga). Nadie que domine ASL los ha visto.

## D-I8-77 · Avatares `_r3`: brazos, cruces, mallas y texturas. Qué se mide y cuándo se acepta (2027-01-01)

Escrito a las 14:01, después de medir la partida y antes de corregir nada. Rutina: `docs/RUTINA_AVATARES.md`; rama `avatares-r3`, sin subir. Los `_r3` solo se ven con `?realismo=3` y activarlos lo decide la persona.

**Medidor nuevo, `cruces.ts`** (todo el diccionario, los dos avatares, uno de cada dos cuadros, 320 × 231):
- **Cruce:** 60 píxeles o más en que coinciden los dos lados (mano o antebrazo). **Falta** una parte si se ve menos de la mitad de lo que se vería sola, por culpa de otra cosa que su propio brazo, en más de un décimo de los cuadros y 3 seguidos.
- **Entra:** milímetros que los puntos de una parte quedan dentro de la sección de la otra, con la malla ya doblada; cuenta el tercer punto más hondo, sostenido 3 cuadros. Más de 5 mm es un defecto. Mano con mano se informa aparte: puede ser contacto.
- **Orden:** quién va delante en cada cruce (65 % de los píxeles) y cuántas veces cambia.
- Detecta los tres errores puestos a propósito (brazos que se atraviesan, orden invertido, manga recortada) en HEY SANTA, KITCHEN, CHRISTMAS CARD y ORNAMENT, salvo el orden de CHRISTMAS CARD en Man, donde ya de partida se cruzan a la misma profundidad.
- `codo.ts` mide además el giro de la tela sobre su eje en el mundo: los huesos de apoyo solos no lo cuentan todo.

**Partida (`_r2`, SHA b79ae10b0bd9 y 13aca2166add), 2 021 palabras:**

| | Woman | Man |
|---|---|---|
| Palabras con cruce | 377 | 453 |
| Entra más de 5 mm (sin mano con mano) | 204 | 219 |
| El orden cambia dentro del cruce | 151 | 182 |
| Falta la mano izquierda / derecha | 58 / 47 | 67 / 41 |
| Falta el antebrazo izquierdo / derecho | 6 / 7 | 9 / 7 |
| Revés de la manga a la vista | 530 | 8 |
| La tela gira más de 25° entre dos cuadros | 191 | 175 |
| Huesos de apoyo, más de 25° | 19 | 26 |

**Criterios, comparados con los `_r2`** (los de la sección 10 de la rutina, sin cambios):

| Qué | Se acepta si |
|---|---|
| Cruces | En ninguna palabra una parte entra más de 5 mm en otra durante 3 cuadros seguidos, salvo contacto real |
| Orden | Coincide con el video en todos los cruces sin duda, y no cambia dentro del mismo cruce si el video no cambia |
| Partes visibles | Ninguna causa empeora en manos y dedos; antebrazos y mangas mejoran |
| Lugar de la mano | En las señas sin cruce corregido, menos de 0,1 mm. En las corregidas, menos de 3 píxeles en pantalla a tamaño normal |
| Codo | Ninguna palabra pasa de 25° entre dos cuadros, salvo que el video lo muestre |
| Huecos | No más palabras que en los avatares de T16 |
| Fidelidad | Ninguna seña visible empieza a fallar; las 26 letras no cambian |
| Fluidez | 60 cuadros por segundo con tarjeta gráfica, y no más de 10 % de trabajo extra por cuadro |
| A la vista | Un subagente que no sabe qué cambió elige entre antes y después, en orden sorteado. Si no mejora, se revierte |

**Muestras:** `tools/audit/r3_muestra.json` (seis sueltas, 40 peores y 20 apartadas, sorteadas antes de elegir las peores y sin mirar hasta el cierre), la fija de `realismo_muestra.json` y las seis oraciones.

## D-I8-78 · Qué brazo va delante se lee en el video (2027-01-01)

Escrito antes de leer los 625 clips; se probó primero con 12. **Qué:** en cada cruce, la profundidad de cada brazo a los lados del cruce según Video Depth Anything Small (Apache-2.0, en este equipo). Dos zonas: la mano izquierda con el brazo derecho y la derecha con el izquierdo.
**Se acepta** con al menos 6 cuadros, 75 % de acuerdo y una diferencia mediana de 0,015. Si no, queda el orden de hoy y la seña se anota como dudosa. Vale para la seña entera.
**Corrección (14:53), después de la primera medida completa:** solo cuentan los cuadros en que participa un antebrazo o un brazo. Con las manos una sobre otra (HONEST, MINUTE, SEASON, SHOES) la lectura compara palma con dedos, y ponía delante la mano de apoyo. Acepta menos clips, no más.
**Comprobado a ojo** contra el video en REST, BABY, DAY, KITCHEN, SEAL y PAPER: coincide. TABLE no llega al mínimo y conserva el de hoy.
**Dónde:** `public/avatars/private/i8/orden_brazos.json`, fuera de git porque sale de los videos. Solo lo mira el plan de brazos de los `_r3`; los `_r2` y los de T16 no cambian. No hizo falta SAM 2.1 ni RTMW.

## D-SEN-05 · Text to ASL pasa a la sección Sentences (2026-12-31)

Pedido de la persona: quitar «Coming soon», porque ya hay algo más acabado. `/sentences` muestra Text to ASL (`components/TextToAsl.tsx`) con la etiqueta «Draft» y el aviso de que nadie que domine ASL lo ha revisado. Las preguntas de la prueba y la prueba a ciegas de las cejas quedan solo en `/dev/sentences`. Sin los clips de esta máquina (versión pública), lo dice y ofrece Look up. Las señas `ia_…` y `lp_…` siguen sin entrar en Words ni Look up.

## D-ML-20 · Practice letters y Letter speed, en una sola pestaña (2026-12-31)

Pedido de la persona. Spelling pasa de cinco pestañas a cuatro: «Practice letters» lleva dentro «Accuracy» (10 letras, sosteniéndolas) y «Speed» (5, contra el reloj). Son las mismas prácticas: no cambian las direcciones (`/practice/letters` y `/practice/speed`), los límites, los tiempos guardados ni las mejores marcas. En My progress se llaman «Letters: accuracy» y «Letters: speed».

## D-I8-79 · Los `_r3` heredan el mapa de la ropa de los `_r2` (2027-01-01)

**Problema:** la mano se aparta de la ropa según un mapa que se lee de la malla. Con los costados y las mangas nuevos ese mapa cambió, y 952 de 4 042 combinaciones sin cruce movían la mano más de 0,1 mm hacia la cámara (hasta 115 mm en ASL TEACHERS). Incumplía D-I8-77.
**Qué:** los `_r3` llevan escritos en su escena el frente del tronco (`signseal_frente`) y el grosor del antebrazo (`signseal_antebrazo`) de los `_r2`, leídos con el mismo código de la app. El plan de cruces sigue usando la manga real.
**Resultado:** 1 de 4 042 (ICE SKATING en Man, 0,2 mm).

## D-I8-80 · Cuándo no manda el orden del video en un cruce (2027-01-01)

**Problema:** en HUG, BEAR, BAT, EVERY NIGHT y otras, el plan acercaba las dos manos al tope de 120 mm y se seguían atravesando: perseguía un orden imposible.
**Qué:** (1) una mano o un antebrazo que se cruza con el **brazo** contrario va siempre por delante de él; (2) el orden leído vale para el clip entero, así que si en un cruce pide de media más de 200 mm, no habla de ese cruce y queda el de hoy; (3) donde el video no dice nada queda el de hoy, salvo que así se atraviesen y del otro modo no; (4) si acercar las dos manos no separa nada, no se acercan; (5) dentro de un cruce, el codo que se ve en el video pesa 30 veces más que fuera: con menos, el antebrazo de las equis quedaba horizontal.

## D-I8-81 · La mano del regazo, las manos tapadas y la textura de las manos (2027-01-01)

**Problema:** (1) en COLOR, WHITE, VIDEO GAME y otras, la mano que descansa en el regazo quedaba metida en la ropa y se veía flotando, sin antebrazo; también en los `_r2`. (2) El plan de cruces tapaba la mano derecha con la izquierda más que los `_r2` (Woman 56 palabras frente a 47; Man 56 frente a 41). (3) Las manos eran de un solo color.
**Qué:** solo en los `_r3`. (1) La mano que descansa delante del cuerpo se acerca por la línea de mirada lo justo para quedar delante de la ropa, 120 mm como mucho: en la pantalla de frente no se mueve. Estas señas cuentan como «corregidas» a efectos de D-I8-77, aunque no haya cruce entre brazos. (2) El plan paga por cada mano que el otro brazo tapa (`cover: 0.05`). (3) Color por vértice en las manos y tejido repetido en la ropa del tronco.
**Costo, dicho de frente:** con (2) hay más cruces en los que algo entra >5 mm (Woman 127 → 141, Man 164 → 170) y en los que el orden cambia dentro del cruce (63 → 81 y 92 → 121) que sin él; siguen muy por debajo de los `_r2` (204/219 y 151/182).
**Descartado:** un forro por dentro de la axila. Los materiales ya pintan las dos caras; no cambiaba nada a la vista y solo perseguía la cifra `hueco_brazo`, que queda como sale.

## D-I8-82 · Lo que hoy se toca se sigue tocando (2027-01-01)

**Problema:** la fidelidad completa mostró 20 combinaciones que con los `_r3` empezaban a fallar: el plan separaba en profundidad manos que se tocan o una yema apoyada en la cara (CHEESE, MATH, MONEY, ALGEBRA, ELEVATOR…), porque solo respetaba los contactos anotados en el clip.
**Qué:** donde la pose de hoy tiene contacto, una mano solo se adelanta a la otra mientras el hueco medido entre ellas no pase de 18 mm, y una yema no se despega de la cara. Además, si con el plan el codo viaja más de 14 cm en un cuadro y hoy viaja menos, ahí vuelve hacia el de hoy. El umbral de la fidelidad no se ha tocado.
**Resultado:** 0 combinaciones empiezan a fallar y 12 dejan de hacerlo; las 26 letras no cambian.
**Costo:** con parte que entra más de 5 mm pasa de 141 / 170 (Woman / Man) a 160 / 186; los `_r2` están en 204 / 219. El orden cambia dentro del cruce en 96 / 142 (`_r2`: 151 / 182). Se prefiere un contacto correcto, que es parte de la seña, a un cruce más limpio.

## D-I8-83 · Los `_r3` pasan a ser los activos (2027-01-01)

Decisión de la persona, después de leer el informe: «si activa los nuiesvos». No hubo voto a ciegas en `/dev/avatares` ni revisión de alguien que domine ASL; el informe recomendaba esperar a las dos cosas.

1. **Cambio.** Sin parámetros, todas las páginas piden los `_r3`, también Sentences. `?realismo=2` enseña los `_r2` y `?realismo=0` los de T16, con el aviso «Previous signer» y recordados en la pestaña. Si faltan los `_r3`, quedan los `_r2`; si también faltan, los de T16. Desaparece el aviso «Signer draft».
2. **Lo que no cambia.** El banco, los estados de `FIDELIDAD.md` y `/review` siguen midiendo y enseñando los de T16 (D-I8-76, 2).
3. **Límites aceptados.** Los de `docs/INFORME_AVATARES_R3.md`: no cumplen el criterio de D-I8-77 en entradas ni en orden, y el codo y el hombro de Woman y el hombro de Man tienen defectos a la vista.
4. **Queda una prueba en rojo, a la vista.** E2E completa con los `_r3` por defecto: 530 pasan, 3 omitidas y 3 fallan. Dos son de tiempo con la máquina cargada: solas pasan. La barra de la sesión pasa 4 de 4 también con tres procesos; «el avatar quieto no se redibuja» falla 3 de 4 así, y los `_r2` tardan lo mismo en quedarse quietos (más de 60 s). La tercera es real: «avatar activo man: encuadre» mide 23,9 % del lienzo y D-I8-08 pide más de 25 % (`_r2`: 26,2 %). La figura y el cuadro son los mismos; faltan las mangas de tubo.
5. **Se probó y se descartó acercar la cámara 6 cm:** daba 25,3 %, pero cortaba por abajo manos que señan en 488 palabras más de 2 021, y HELLO, la seña de esa prueba, ya roza el borde. El umbral no se ha tocado: cambiarlo lo decide la persona.

## D-I8-84 · Prueba de SAM 3D Body para el orden de los brazos: cuándo se acepta (2027-01-01)

Escrito antes de tener los pesos y de ver ningún resultado. La persona pidió probarlo. **Para qué:** saber qué brazo va delante en los 502 clips donde Video Depth Anything no lo deja claro (D-I8-78). Solo prepara datos: nada del modelo entra en los avatares, y los videos no salen de esta máquina.
**Licencia:** SAM License (19-11-2025); los pesos piden aceptar compartir datos de la cuenta de Hugging Face con Meta, y eso lo hace la persona. Se usa la variante ViT-H, que no necesita además la de DINOv3.
**Por zona se lee** con las reglas de D-I8-78 (6 cuadros, 75 % de acuerdo), y una diferencia mediana de 2 cm en lugar de 0,015, porque aquí la cercanía va en metros.
**Se usa solo si** (1) en las zonas que Video Depth Anything dejó claras coincide en el 90 % o más, y (2) en 20 zonas dudosas sorteadas, miradas en el video antes de ver su respuesta, acierta al menos 17 de las que se distinguen a la vista (o el 85 %). Si no cumple las dos, no se cambia ningún orden.
**Después,** las señas que cambien pasan otra vez por `cruces.ts`, `visibles.ts` y fidelidad: ninguna puede empezar a fallar.

## D-I8-85 · Man `_r3` ocupa más de 23 % del lienzo, y una prueba de encuadre que no cuenta la ropa (2027-01-01)

**Decisión de la persona**, con estas condiciones: solo para Man `_r3`; los `_r2` y los de T16 siguen en 25 %; sin cambiar la cámara, el avatar ni ningún otro límite.
**Motivo:** el 25 % de D-I8-08 se fijó con las mangas de tubo. Con los `_r3` las mangas son más delgadas y Man ocupa 23,9 % (`_r2` 26,2 %, T16 25,5 %) con la misma figura y el mismo cuadro. Acercar la cámara para cumplirlo cortaba manos en 488 palabras (D-I8-83, 5).
**Prueba nueva,** en `e2e/avatar_visible.spec.ts`: el ancho entre las articulaciones de los hombros y el alto de la cabeza, proyectados con la cámara que dibuja, no se apartan más de 1 % de los de los `_r2`. Se comparan con los `_r2` cargados en el momento y con sus valores fijos (0,2050 y 0,3534 del lienzo): sin los fijos, mover la cámara de todos a la vez no se notaría. Hoy son idénticos. El encuadre de Man se mide ahora también en los `_r2` y los de T16.
**Comprobado rompiéndola:** con la cámara 5 % más lejos solo en Man `_r3`, fallan su límite (22,2 %) y las cuatro comparaciones; con 5 % en todos, fallan los tres límites de Man y las dos comparaciones con los valores fijos. La cámara quedó como estaba.
**En la app** solo se añadió, en desarrollo y con `?debug=1`, dejar a mano la cámara que dibuja el cuerpo (`__signsealView`); no llega a la versión construida.
**E2E completa (3 procesos, 44 min), sobre el código final y sin nada más en la máquina:** 536 pasan, 0 fallan y 6 se omiten (5 son las de encuadre en `legacy-ui`, donde no hay avatares nuevos). En una corrida anterior, con otras medidas a la vez, 4 agotaron el tiempo de espera (`practica_movimiento:90`, `practica_distribucion:154` en dos tamaños y `pn_numeros:77`); solas pasaron. Con esto queda resuelto el rojo que anotaba D-I8-83.

## D-I8-86 · Avatares `_r4`, sin activar: codo y hombro de Woman, mangas que ceden y cruces que empeoraron (2027-01-01)

Pedido de la persona, en este orden: a) codo y hombro de Woman; b) cruces muy cerrados deformando la manga, no solo moviendo el brazo; c) las 25 combinaciones que con los `_r2` no se atravesaban y con los `_r3` sí. «Nada que hoy esté bien puede empeorar.» Los `_r4` solo se ven con `?realismo=4`.

**Criterios, escritos antes de medir el diccionario completo** (`_r4` contra `_r3`, las mismas poses y el mismo medidor):
1. **Cruces** (`cruces.ts`). Ninguna palabra que hoy entra 5 mm o menos puede pasar de 5, y ninguna que hoy pasa puede empeorar más de 3 mm. Vale para la medida de siempre y para la nueva.
2. **Medida nueva, `fino`:** la de siempre compara con la sección media de la manga, en celdas de 30° por 2,5 cm, y no ve el hueco que deja un dedo. `fino` mide contra los triángulos de la tela. Se dan las dos; la antigua no se quita.
3. **Lo que se ve** (`visibles.ts`, y el orden de los brazos en `cruces.ts`): ninguna mano ni antebrazo que hoy se ve puede empezar a faltar, y el orden no cambia en más palabras que hoy.
4. **Codo** (`codo.ts`): ni más saltos ni más tela torcida que los `_r3`.
5. **Fidelidad** con los 4 042: 0 fallas nuevas.
6. **Las 25** de c): cada una a 5 mm o menos, o no peor que con los `_r2`. Las que no lo cumplan se nombran.
7. A la vista, de frente y a 45°, en las palabras que nombró la persona y en una muestra.

**Qué se hizo**
- **Woman (`tools/avatars/avatar_r4.py`, parte de `_r3`):** codo con más punta, pliegues y franjas finas en lugar de la franja crema; el borde del hombro sigue a la manga; fuera el pelo metido en la ropa, que era el pico negro del hombro; fuera los triángulos estirados de la axila, solo desde 7 cm bajo el hombro.
- **Mangas que ceden (`src/avatar/squash.ts`), en los dos avatares:** en cada cuadro, la tela que choca se hunde hasta la superficie del otro brazo o de la otra mano. No mueve huesos. Solo con los GLB que llevan `signseal_mangas`.
- **Plan de brazos (`armPlan.ts`, paso 6c), solo con esos GLB:** donde ceder no basta, busca un giro de codo o algo más de profundidad que no tape más las manos, no meta el brazo en la ropa y no separe lo que se toca.

**Resultados, diccionario completo (4 042 combinaciones de seña y avatar), `_r4` contra `_r3`**

| Criterio | `_r3` | `_r4` | ¿Cumple? |
|---|---|---|---|
| 1. Entran más de 5 mm, medida de siempre | 346 | 203 | sí: 0 empeoran |
| 2. Entran más de 5 mm, `fino` | 352 | 157 | sí: 0 empeoran |
| 3. Falta mano izquierda / derecha | 93 / 86 | 85 / 82 | sí: 0 nuevas |
| 3. Cruces en que el orden cambia, Woman / Man | 96 / 142 | 90 / 141 | sí en total; 7 son nuevas (abajo) |
| 3. Revés de la tela en el brazo (`hueco_brazo`) | 203 | 26 | 1 nueva: JUNGLE, Woman |
| 4. Saltos del codo de más de 25° | 288 | 290 | **no: 2 más** |
| 4. Tela torcida más de 25° | 105 | 105 | sí |
| 5. Fidelidad, fallas nuevas | – | 0 | sí |
| 6. Las 25 | 25 | 21 resueltas con `fino`, 17 con la de siempre | nombradas abajo |

- **Criterio 4, no cumplido en dos señas de Man:** TOGETHER (23° → 26°) y MEMORIAL DAY (25° → 28°). Se probó un tope al tirón del codo: arreglaba MEMORIAL DAY, no TOGETHER, y devolvía choques a OVERSLEEP (27 → 48 mm), PENALTY (14 → 30) y BOW TIE de Woman (0 → 13). Se descartó.
- **Orden de los brazos:** cambia dentro del cruce en UNIVERSITY, ARTICHOKE, DAUGHTER (los dos), TRIGONOMETRY, PENCIL BOX y POISON; deja de cambiar en otras 14. ENGLISH, HEDGEHOG, DAUGHTER y FLAG DAY se miraron junto al video: el brazo de delante es el mismo que con los `_r3`.
- **Las que quedan de las 25** (de siempre / `fino`, mm): ROCK Man 13,3 / 14,8; MOTIVATED Man 11,3 / 11,5 y Woman 10,6 / 8,5; CROCODILE Woman 6,7 / 6,8. Solo en la de siempre, todas de Man: MOVIE 11, SKY 6,5, MEDICAL 6,4, PICTURE 5,7.
- **Lo pedido en b)** (`fino`, mm): HUG 42 → 8,5 y 48,9 → 7,8; BAT 45,5 → 5,7 y 50 → 23,8; STAGE 38,7 → 14,1 y 49,8 → 42,5; PENALTY de Man 45 → 9,3. **PENALTY de Woman sigue en 99,3** (la de siempre, 116,9 → 119,9): es la zona del hombro del cuerpo, que no cede.
- **Siguen mal, todas de Man y por encima de 40 mm:** ONE DAY, FLAG DAY, EAT BREAKFAST, LABOR DAY, BREAKFAST, HEDGEHOG, FIREFIGHTER, LOVE, STAGE, NATIONAL GUARD, SUNSET; y ONE DAY y OVERSLEEP de Woman.

**Errores propios que corrigió la medida**
- El banco comparaba los `_r4` sin la unión suave entre señas (`/^r[23]$/`): de ahí salían los falsos empeoramientos de ORNAMENTS y SPIDER.
- El puño tiene dos capas a unos 3–5 mm. Si cada una se hunde hasta su límite, acaban en la misma superficie y se ve el revés: 27 combinaciones. Ahora lo que va debajo cede al menos lo mismo que lo que lo cubre: 0.

**App, en la rama (2027-01-02)**
- Typecheck: 0 errores. Pruebas web (vitest): pasan.
- E2E completa, 542 pruebas en dos mitades a la vez: 534 pasan, 6 omitidas (las mismas que en `main`: `legacy-ui`) y 2 fallan, las dos de `review.spec.ts`, porque en la carpeta aparte no estaba el entorno de Python de la API (`ENOENT`). Con ese entorno enlazado se repitió el archivo entero, solo: 10 de 10.
- Los tiempos de `docs/rendimiento*.json` que escribió esa corrida no se guardan: se midieron con las dos mitades a la vez.
- Build local y build publicable: salida 0. El publicable solo lleva los cuatro GLB públicos.

**Revisión a la vista que faltaba (2027-01-02)**, `_r3`, `_r4` y video en el mismo momento, de frente, de 3 a 5 cuadros por seña:
- El orden de los brazos (UNIVERSITY, ARTICHOKE, POISON, ROCK y SLEIGH de Man; TRIGONOMETRY, PENCIL BOX y SHEEP de Woman) se ve igual que con los `_r3`.
- **LIBERTY de Man sí cambia a la vista**, unos instantes al empezar: con los `_r3` la manga derecha se tragaba la muñeca izquierda; con los `_r4` la muñeca izquierda va delante, como en el video. La punta de la manga derecha queda hundida.
- **OVERSLEEP de Man, defecto nuevo:** al pasar la mano junto al codo izquierdo, la manga se hunde tanto que parece mordida. A cambio se ve el pulgar, que con los `_r3` quedaba dentro de la tela. El medidor lo da por mejor porque no mira la forma de la tela.
- ONE DAY, WHALE y AFFECTION de Man: sin diferencias que se noten en los cuadros mirados.

Los `_r4` no están activados, ni aprobados por la persona, ni subidos.

## D-I8-87 · Avatares `_r4b`, sin activar: los `_r4` con sus defectos corregidos y el orden de los brazos que confirma el video (2027-01-02)

**Qué cambia frente a los `_r4`**
- **Un arreglo de cruce no puede meter un tirón.** El plan de brazos descarta la solución que gira más el codo que la primera, y prueba entradas más suaves. TOGETHER (26° → 23°) y MEMORIAL DAY (28° → 25°) de Man vuelven a los valores de los `_r3`.
- **La manga que pasa por detrás cede más que la de delante, y una mano hunde la tela como mucho un 58 %** (`GENTLE` en `squash.ts`). Sin eso, OVERSLEEP y WORSE de Man parecían mordidas.
- **Seis señas van como en los `_r3`** (`PLAIN` en `playerPoses.ts`): DAUGHTER en los dos; ARTICHOKE y POISON de Man; TRIGONOMETRY, PENCIL BOX y HEDGEHOG de Woman. Vuelven también sus cifras de cruce. Solo cuenta con la seña sola, no dentro de una oración, y la clave es el archivo del clip.

**Cruces mirados con el video, cuadro a cuadro**
| Resultado | Señas |
|---|---|
| El video confirma el orden nuevo | UNIVERSITY, AFFECTION, HAPPY INDEPENDENCE DAY, RESCUE, PRESIDENTS DAY y LIBERTY (Man); PAPER, WEEKEND, FLAG DAY, MUSIC y PASSOVER (Woman) |
| No lo confirma: vuelve al de los `_r3` | BREAKFAST, SUNSET y MACHINE CL (Woman) y FLAG DAY (Man), por el plan; las seis de arriba, por excepción |
| Se ven iguales en los tres | ENGLISH, SHEEP, ROCK, SLEIGH y EAT BREAKFAST (Man: el medidor marca otro orden; a la vista no se distingue) |

**Lo que no se arregló**
- **JUNGLE (Woman):** 3 intentos sin acierto. Queda una rendija mínima en el borde del hombro (6 cuadros). Lo que la cerraba empeoraba LAUNDRY ROOM o MOUNTAIN.
- **PENALTY (Woman):** 119,9 mm contra 116,9 de los `_r3`. Es el hombro del cuerpo, que no cede. A la vista se ve limpio.
- **STAGE y WORSE (Man):** la tela se sigue hundiendo, con el borde más limpio.

**Diccionario entero, `_r3` / `_r4` / `_r4b`**
| | Woman | Man |
|---|---|---|
| Una parte entra más de 5 mm | 160 / 84 / 89 | 186 / 119 / 128 |
| … más de 20 mm | 101 / 28 / 31 | 133 / 48 / 52 |
| … más de 40 mm | 16 / 4 / 5 | 60 / 12 / 16 |
| El orden cambia dentro del cruce | 96 / 90 / 91 | 142 / 141 / 139 |
| Falta una mano | 80 / 78 / 78 | 91 / 83 / 83 |
| Se ve el revés de la manga | 172 / 10 / 10 | 7 / 7 / 7 |
| Hueco en el brazo | 190 / 13 / 13 | 13 / 13 / 13 |
| Tirón del codo de más de 25° | 153 / 153 / 153 | 135 / 137 / 136 |

Fidelidad con el video: 924 combinaciones de palabra y avatar con alguna falla en las tres versiones, y ninguna empieza a fallar. Letras: 0.

Todo lo que empeora, por poco que sea, está en `docs/audit/r4b_diccionario.md`.

**Descartado:** que solo cediera la manga de atrás (sin mejora a la vista); un límite de acercamiento distinto en la axila; quitar el paso `hombro` de Woman.

Los `_r4b` no están activados ni aprobados por la persona. Se comparan en `/dev/avatares?comparar=r4b`.

## D-I8-88 · La página no se para al abrir una seña con cruce (2027-01-02, rutina nocturna)

**Qué pasaba.** Al abrir una seña, el plan de brazos (`planArms`), la lectura de la malla y el primer dibujo (sombreadores, texturas, formas de la cara y sombra) iban seguidos, en una sola tarea. La página no respondía mientras tanto.

**Qué se hizo.** La misma cuenta, en pasos cortos: `planSteps` y `fitSteps` ceden el turno cada 12 ms (`lib/inSteps.ts`), `forearmsOf` va aparte y `warmUp` (`avatar/scene.ts`) prepara el dibujo de una cosa en una. El total no es menor: mientras tanto se lee "Loading signer…".

**Medido** con `tools/audit/quieto.mjs`, versión compilada, procesador frenado 4 veces, mediana de 3. La tarea más larga entre pedir la seña y verla:

| | LOVE | HUG | PENALTY |
|---|---|---|---|
| Woman, con tarjeta | 1127 → 130 ms | 856 → 129 ms | 2587 → 184 ms |
| Man, con tarjeta | 1218 → 154 ms | 955 → 155 ms | 2616 → 181 ms |
| Woman, sin tarjeta | 1989 → 219 ms | 1971 → 230 ms | 2622 → 191 ms |
| Man, sin tarjeta | 2043 → 219 ms | 2057 → 223 ms | 2593 → 179 ms |

Sin tarjeta gráfica, LOVE y HUG quedan 0,02–0,03 s sobre los 0,2 s pedidos. En modo desarrollo la pausa es mayor (0,3–0,5 s), porque React calcula dos veces las poses.

**Quedarse quieto en la práctica:** 2,1 s al abrir sin tarjeta y 0,5 s con ella; 0,1–0,2 s al cambiar la vista de la mano. Está lejos de 5 s. Pero con la máquina muy cargada nunca quedaba un segundo entero sin dibujar, y eso hacía fallar `practica_movimiento:90`. La causa: cada dibujo sumaba como mucho 0,1 s de quietud, así que hacían falta 9 por lentos que fueran, y la vista de la mano cambia sola cada 2 s. Ahora, con la imagen sin cambios, cuenta el tiempo real y el avatar avanza lo mismo, para no congelarse a medio gesto; al cambiar solo la vista siguen siendo dos dibujos. Esa prueba, repetida 8 veces: con 3 a la vez (como en la E2E), de 0 a 8 que pasan; con 8 a la vez, de 0 de 16 a 8 de 16. Las esperas de las pruebas no se tocaron.

**En la práctica, el dibujo no se reparte.** La primera versión lo hacía en todas partes, y la E2E pasó de 1 a 6 esperas agotadas en `practica_distribucion` y `practica_movimiento`: la carga, más larga, se pisaba con la cuenta atrás y el reconocimiento. Junto a la cámara (`practice`) vuelve a ir como antes; solo el plan de brazos va por trozos. Con eso, los dos archivos pasan enteros (62 de 62).

**El movimiento no cambia:** en 192 señas (66 con cruce, 16 590 cuadros), la posición de todos los huesos es idéntica antes y después.

## D-I8-89 · `/review` deja elegir entre los avatares medidos y los de la app (2027-01-02, rutina nocturna)

La página de revisión mostraba solo los avatares de T16, que son los que mide el banco. Ahora tiene dos botones: **Measured signers** (los de antes, y los que salen al abrir) y **App signers** (los activos, `ASL_ARMS`). Siempre dice cuáles se ven. Con los de la app se puede pedir una corrección, pero no aprobar: una aprobación vale para lo que se midió, y la caducidad de las fichas (versión del clip y de los avatares) no cambia.

**El banco con los activos**, en un informe aparte y sin cambiar ningún estado: cambiarían 42 señas (38 visibles). 37 pasarían de roja a amarilla, casi todas porque el recorrido de Man entra en el margen, y GEOMETRY de amarilla a roja (recorrido 1,211 en Woman). La lista está en `docs/REVISION_ASL.md`.

**Enlace a una oración:** `/sentences?text=…` abre la página con esa oración escrita.

## D-I8-90 · Oraciones: el brazo que no seña no se asoma, y seis señas se hacen una vez (2027-01-02, rutina nocturna)

Se miraron 30 oraciones en tiras de cuadros seguidos, en Woman y Man, con los avatares activos (`apps/web/audit/seguidas.ts`, `tools/audit/seguidas_lamina.py`).

**Corregido:**

1. *El brazo que no seña.* Cada clip lo trae a su altura, y al cambiar de seña se asomaba o caía 10–11 cm en un cuadro (I/ME, FOR, THINK, PLEASE). `restArm` lo deja en el reposo si en todo el tramo su muñeca no sube más de 15 cm. En las señas de estas oraciones no hay casos dudosos: el que no participa llega a 13 cm y el que sí pasa de 22.
2. *Tramos* (`CUTS`). BIG y COFFEE incluían un salto de 22 y 18 cm; TEXAS, MORNING y TEACHER repetían o terminaban a medio camino. Ahora se hacen una vez.
3. *La palabra destacada* podía llegar hasta 0,1 s tarde: cambia en el mismo cuadro que la seña.

El mayor salto de mano en un cuadro, Woman / Man: BIG 22 / 24 → 6 / 7 cm; COFFEE 18 / 17 → 11 / 11 cm (ya es la bajada final); I/ME 10 / 11 → 7 / 7 cm. Las reglas de gramática no cambian.

**Sigue mal:**

- DOCTOR: su clip salta cada pocos cuadros. Se probaron seis tramos y el mejor deja 17 cm (antes 23–25). Hay que volver a capturarlo.
- PHONE baja de la oreja muy rápido al final (18 cm en un cuadro), igual que antes.
- HE/SHE/IT y WE apuntan abajo y afuera, igual que antes.
- En BREAD (oración 29) la mano entra en el antebrazo 2 cm más que antes (Woman 22 → 43 mm, Man 34 → 54 mm), y en SCHOOL (18, Man) de 14 a 20 mm. En las tiras se ven iguales.
- TEACHER y LOVE llegan algo más rápido (de 9–10 a 11–12 cm por cuadro), porque el otro brazo sale desde más abajo.

## D-I8-91 · Los `_r4b` pasan a ser los activos, unidos con la apertura por trozos (2027-01-02)

Pedido de la persona: unir `avatares-r4` y `noche-revision`, comprobar que unir no cambia nada, y activar los `_r4b`.

**Unión.** Las dos ramas cambiaban `armPlan.ts` y `controller.ts`. Se conservan las dos cosas: `planSteps` y `fitSteps` llevan también la tela que cede (`soft`) y la excepción de seis señas (`plain`). El repaso de cruces de los `_r4b` (paso 6c) no cedía el turno: ahora lo cede en cada prueba y en cada entrada.

**Qué se ve:** sin parámetro, los `_r4b`. `?realismo=3`, los `_r3`; `?realismo=2` y `?realismo=0`, igual que antes; `?realismo=4`, los `_r4`. Si faltan los activos, los `_r3`, los `_r2` o los de T16. Las oraciones usan el mismo par.

**Comprobado que unir no cambia nada**, en todo el diccionario, con los mismos `_r4b`:

| Medida | Valores | Distintos |
|---|---|---|
| Fidelidad (26 letras, 2021 palabras y sus versiones anteriores) | 3688 | 0 |
| Codo y tela (giro, tirón, dirección) | 12 126 | 0 |
| Cruces | 4042 | 1, de 0,01, que no se repite al volver a medirlo |
| Partes visibles | 4042 | 0; en 3 cambió cuál es el peor cuadro, y al volver a medir es el mismo |

El codo depende un poco de la seña que se midió antes (hasta 1,8°): para comparar hay que repartir las palabras igual.

## D-I8-92 · El banco y `/review` pasan a los avatares activos (2027-01-02)

Hasta hoy el banco, los estados y las aprobaciones eran de los avatares de T16, y la app enseñaba otros. Ahora son los mismos: los `_r4b`.

- **Banco:** sin `SIGNSEAL_AVATARES` mide los activos; los demás (`antes`, `i8`, `r2`, `r3`, `r4`) se piden por su nombre y escriben fuera de `docs/audit`. Los umbrales no cambian.
- **`/review`:** abre con los de la app, que se pueden aprobar. El segundo botón enseña los `_r3`, solo para comparar y pedir correcciones. Siempre dice cuáles se ven. No había ninguna aprobación guardada, así que ninguna caduca.
- **Prueba de «la mano metida en el cuerpo»** (`errores.test.ts`): desde los `_r2` el avatar saca la mano por sí mismo, y el error plantado en la pose ya no llegaba entero al detector (24 % y 33 % de los puntos, con un mínimo de 50 %). Ahora se planta después de esa corrección. El límite es el mismo.

- **Autoprueba, «mano que salta un cuadro»:** el error plantado movía sobre todo el codo, y desde los `_r3` el plan de brazos lo suaviza (0 de 11 con `_r3` y `_r4b`; 9 de 11 con los de T16). Ahora la mano cae al reposo un cuadro y vuelve, como cuando la lectura la pierde: 21 de 21 en los dos avatares. El límite (90 %) y la medida son los mismos. Autoprueba completa: 26 de 26.
- **`seguidas.ts`:** dos oraciones a la vez compartían el plan de brazos y podía salir un giro falso (137° en EVERY DAY; bien medido, 19°). En la página no pasa: cada carga tiene su controlador.
- **`/review` sin tarjeta gráfica:** los activos cuestan más de dibujar que los de T16 (223 ms por dibujo contra 53, sin tarjeta). La prueba de accesibilidad en teléfono hacía más de cien consultas, una por botón, y se le acababan los 300 s. Ahora mide los mismos botones, con el mismo mínimo de 44 px, en una sola consulta. Además, `/review` ya no redibuja una imagen quieta: `SignPlayer` tiene `quiet`, que usa la misma espera que la práctica. **Pendiente:** las demás páginas (Words, Spelling, Sentences) siguen redibujándola en pausa.

**Medido otra vez con los activos** (2021 palabras, 26 letras). Cambian 38 señas de las que se ven, autorizadas por la persona; ninguna pasa a VERDE ni VALIDADA:

- De ROJA a AMARILLA (37): accent, adopt, agent marker, athlete, best friend, biologist, blouse, break, broken, cheap, cookies, death, dozen, eight dollars, four dollars, give, healthy, honor, late, live, loyal, married, me, next month, pain throat, pantry, please, pride, resurrection, retail, run, six dollars, store, thermometer, three fifty dollars, tie, wrestling.
- De AMARILLA a ROJA (1): geometry, por el tamaño del recorrido (Woman, de 1,209 a 1,211 veces el del video; límite 1,21).
- Solo en la versión anterior, que no se ve: trinity, a ROJA.

Deletreo y encuadre del zoom: las mismas cifras que con los avatares anteriores.

## D-I8-93 · Abrir una seña con los `_r4b` no para la página (2027-01-02)

Al repetir la pausa de LOVE, HUG y PENALTY con los `_r4b` salió mucho peor que con los `_r3` (D-I8-88 se midió con ellos). No lo trajo la unión: eran tres cuentas de la tela, hechas de un golpe.

1. *La preparación de las mangas* (`createSquash`) se hacía entera al crear el avatar. Ahora `squashSteps` la reparte, y `SignPlayer` la pide dentro de `fitSteps` (`later`). Usa los huesos como estaban al crear el avatar.
2. *El encuadre y la altura de la mano* recalculaban la tela en cada pose, aunque solo leen huesos. `update(dt, true)` se la salta.
3. *Los pasos 6 y 6c del plan* hacían cada intento completo sin ceder el turno. Ahora lo ceden en cada cuadro.

Pausa más larga, mediana de tres, procesador 4 veces más lento, versión compilada (ms):

| | `_r3`, anoche | `_r4b`, antes | `_r4b`, ahora |
|---|---|---|---|
| LOVE, Woman / Man, con tarjeta | 131 / 159 | 1044 / 942 | 137 / 182 |
| HUG | 131 / 162 | 588 / 614 | 140 / 162 |
| PENALTY | 182 / 185 | 597 / 622 | 200 / 189 |
| LOVE, sin tarjeta | 219 / 218 | 981 / 840 | 222 / 179 |
| HUG | 231 / 227 | 588 / 600 | 234 / 231 |
| PENALTY | 177 / 194 | 595 / 598 | 215 / 204 |

Lo que queda es abrir el contexto gráfico, igual que antes.

**No cambia lo que se ve:** huesos, piel y sombras salen bit a bit iguales antes y después en una de cada diez señas del diccionario con los dos avatares (406 de 406), y los 12 126 valores de codo y tela también. Una prueba nueva (`squash.test.ts`) exige que por trozos dé lo mismo que de un golpe.
