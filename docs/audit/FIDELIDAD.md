# Fidelidad de letras y palabras

Estados definidos en §5 de `CLAUDE_SIGNSEAL_ROUTINE.md`: ROJA, AMARILLA, VERDE y VALIDADA. Sin una persona que revise,
el máximo es AMARILLA.

Los estados los asigna `pnpm audit:states` con las medidas del banco y la revisión a ojo de `revision_visual.json`. Decide el
peor de los dos avatares: **ROJA** si falla una medida o si a ojo se vio distinta; **AMARILLA** en lo demás. El ojo puede bajar un
estado, no subirlo (D-I8-12). La revisión a ojo la hizo Claude, que no domina ASL.

## Cómo llega a la interfaz

La app lee los estados de `apps/web/src/lib/fidelity.json`. Ese archivo y la parte "Resultado" de este los escribe `pnpm audit:states`.
Para marcar una VERDE o VALIDADA, una persona la pone en `fidelity.json` y corre ese comando, que la conserva. `fidelity.test.ts` falla si
algo no coincide.

| Estado | Lo que ve la persona |
|---|---|
| Sin medir o AMARILLA | "Not reviewed yet" |
| ROJA | "Low accuracy" sobre el avatar y, debajo, cuáles son: "The 3D signer may show this one wrong" |
| VERDE o VALIDADA | Sin aviso de fidelidad. "Not yet validated by a Deaf signer" sigue hasta T20 |

Una letra puede tener dos versiones: la de siempre (`letters`) y la nueva de `private/i8` (`letters_i8`). La app usa el estado de la que está mostrando, así
que quitar `private/i8/activos.json` devuelve también el aviso de antes. Una VERDE va en la lista de la versión que se revisó. Con las palabras pasa lo mismo: `signs`
y `signs_i8` (T10).

Una palabra también queda **ROJA** si su video no sirve de referencia, aunque pase las medidas: clip cortado (`clips_rehechos.json`), dos personas u otra seña
(`referencias.json`). Cada ROJA lleva su causa: la primera etapa donde aparece la falla (D-I8-21).

La clave es el id del clip que se reproduce: `LP:<glosa>` si sale de un video y `ASLLEX:…` si sale del diccionario. Una misma
palabra puede tener las dos, porque `/practice/words` usa el diccionario y Words el video. La fila "Palabras" cuenta las que se ven en
Words: 1 950 con video, incluida THANK YOU desde T10, y WHO, que sale del diccionario. Las demás animaciones del diccionario no tienen estado aquí; sus avisos salen de la
ida y vuelta (`avatarFlags.json`).

## Resultado

<!-- estados:inicio (lo escribe tools/audit/estados.mjs; no editar a mano) -->

| Conjunto | Total | Sin medir | ROJA | AMARILLA | VERDE | VALIDADA |
|---|---|---|---|---|---|---|
| Letras | 26 | 0 | 0 | 26 | — | — |
| Palabras | 1 951 | 0 | 1 592 | 359 | — | — |

Medido el 2026-12-24 en el commit `0100569`, con umbrales congelados (D-I8-13). Woman `660a4cf79e52` · Man `53e16950ee3f` ·
letras privadas `31e3dc99fe03`. El hash de cada palabra está en `fidelidad_medida.json`.
La tabla cuenta lo que se ve en esta máquina: A B D E F G H I J K L M N O P Q R S T U V W X Y Z usan la versión nueva de `private/i8` (`letras/clips_i8.json` `9750baa2a87d`). Si se borra
`private/i8/activos.json`, vuelven las de antes y sus avisos: A AMARILLA, B ROJA, D ROJA, E ROJA, F ROJA, G ROJA, H ROJA, I ROJA, J ROJA, K ROJA, L AMARILLA, M ROJA, N ROJA, O ROJA, P ROJA, Q ROJA, R ROJA, S ROJA, T ROJA, U ROJA, V ROJA, W ROJA, X ROJA, Y ROJA, Z ROJA.

## Letras

Ninguna letra de las que se ven queda ROJA. Falta que las revise una persona que domine ASL.

| Letra | Estado | Qué falla en el banco | A ojo | Justo dentro del límite |
|---|---|---|---|---|
| A | AMARILLA | — | Puño con el pulgar recto pegado al costado del índice. En el video el pulgar sobresale más por arriba. | meñique llega a la palma o al pulgar, error p90 de las yemas (palmas), anular llega a la palma o al pulgar (M) |
| B | AMARILLA | — | Cuatro dedos juntos y el pulgar cruza la palma. Los dedos se cierran hacia la punta y queda una ranura fina en la base. | — |
| C | AMARILLA | — | De lado se ve un hueco fino entre los dedos; de frente, no. | índice y medio sin separación visible, medio y anular sin separación visible |
| D | AMARILLA | — | Índice recto y pulgar contra el medio. En el video el anular y el meñique cierran más. | error mediano de las yemas (palmas), error p90 de las yemas (palmas) |
| E | AMARILLA | — | Yemas dobladas sobre el pulgar, que cruza la palma y ahora se ve. En el video los dedos cierran más y las yemas apoyan en el pulgar. | — |
| F | AMARILLA | — | Pulgar e índice cierran el anillo; los otros tres, abiertos. En Woman la piel se estira entre los dedos. | — |
| G | AMARILLA | — | Índice y pulgar paralelos, como pinza. La muñeca queda más inclinada que en el video y, de frente, el índice tapa el pulgar. | meñique llega a la palma o al pulgar |
| H | AMARILLA | — | Índice y medio juntos y horizontales. La muñeca queda más inclinada que en el video, y los dedos apuntan algo hacia arriba. | meñique llega a la palma o al pulgar, error mediano de las yemas (palmas) |
| I | AMARILLA | — | Pulgar por delante del puño, también de lado. En Woman hay una membrana entre el meñique y el anular. | error mediano de las yemas (palmas), error p90 de las yemas (palmas) |
| J | AMARILLA | — | Empieza como I con el pulgar a la vista, baja, engancha y termina con el dorso al frente. A mitad del giro la muñeca queda más de canto que en el video. | — |
| K | AMARILLA | — | Pulgar en la base del medio, entre los dos dedos. El medio va más hacia el frente que en el video y de frente se ve acortado. | anular llega a la palma o al pulgar, meñique llega a la palma o al pulgar, error p90 de las yemas (palmas) |
| L | AMARILLA | — | Índice recto, ya sin arquearse, y pulgar en ángulo recto. En el video el pulgar sube un poco más. | meñique llega a la palma o al pulgar, error mediano de las yemas (palmas) |
| M | AMARILLA | — | Tres dedos por encima del pulgar. De frente se parece a la N: cambia sobre todo el anular, que aquí queda arriba. | meñique llega a la palma o al pulgar |
| N | AMARILLA | — | Dos dedos por encima del pulgar y el anular cerrado más abajo. De frente se parece a la M; en el video la diferencia es más clara. | anular llega a la palma o al pulgar, meñique llega a la palma o al pulgar, error p90 de las yemas (palmas), índice llega a la palma o al pulgar (M) |
| O | AMARILLA | — | El círculo cierra: las yemas llegan al pulgar. Desde su izquierda los dedos se ven algo escalonados. | — |
| P | AMARILLA | — | Medio recto hacia abajo y pulgar en su costado. El índice baja más que en el video, donde queda casi horizontal. | error mediano de las yemas (palmas), error p90 de las yemas (palmas) |
| Q | AMARILLA | — | Índice y pulgar rectos hacia abajo. La mano queda más en diagonal que en el video y, de frente, el índice tapa parte del pulgar. | medio llega a la palma o al pulgar, anular llega a la palma o al pulgar, meñique llega a la palma o al pulgar, error mediano de las yemas (palmas) |
| R | AMARILLA | — | Índice por delante del medio, como en el video; el cruce se ve de frente y desde su izquierda. Desde su derecha los dedos casi se tapan. | meñique llega a la palma o al pulgar, error mediano de las yemas (palmas) |
| S | AMARILLA | — | Puño cerrado con el pulgar por delante. En el video el pulgar apoya más arriba. | meñique llega a la palma o al pulgar |
| T | AMARILLA | — | El índice tapa el pulgar y la yema asoma entre índice y medio, menos que en el video. | meñique llega a la palma o al pulgar, error mediano de las yemas (palmas) |
| U | AMARILLA | — | Índice y medio juntos de la mitad a la punta. En la base queda una ranura fina, más visible en Man. | meñique llega a la palma o al pulgar, error p90 de las yemas (palmas) |
| V | AMARILLA | — | Índice y medio rectos y separados, con anular y meñique cerrados bajo el pulgar. En Woman hay una membrana entre los dos dedos. | meñique llega a la palma o al pulgar, error mediano de las yemas (palmas), error p90 de las yemas (palmas) |
| W | AMARILLA | — | Tres dedos rectos y abiertos. El pulgar llega a la yema del meñique, pero no la cubre como en el video. En Woman hay membranas entre los dedos. | — |
| X | AMARILLA | — | Índice en gancho marcado, los demás cerrados. En el video se ve más el dorso del puño. | meñique llega a la palma o al pulgar, error mediano de las yemas (palmas) (M) |
| Y | AMARILLA | — | Meñique y pulgar abiertos, los otros tres cerrados. En Woman hay una membrana entre el meñique y el anular. | índice llega a la palma o al pulgar (M) |
| Z | AMARILLA | — | Índice recto y trazo completo: raya, diagonal y raya, con el tamaño del video. El final apunta más al frente, igual que en el video. | anular llega a la palma o al pulgar, meñique llega a la palma o al pulgar, error mediano de las yemas (palmas) |

M1 reconoce 24 de 24 letras en Woman y 24 de 24 en Man. No decide el estado.

## Palabras

| Motivo de las ROJA (una palabra puede tener varios) | Palabras |
|---|---|
| Forma de la mano o dedos | 1 354 |
| Contacto con la cara perdido | 369 |
| Contacto entre manos perdido | 119 |
| Lugar de la mano | 69 |
| Mano dentro del cuerpo | 29 |
| Tamaño del recorrido | 79 |
| Desfase con el video | 3 |
| El video no sirve de referencia | 215 |
| Solo a ojo: el banco no la detectó | 1 |

**Causa** (D-I8-21): la primera etapa donde aparece cada falla. Toda palabra ROJA tiene al menos una.

| Causa | Es la primera | Aparece | Qué quiere decir |
|---|---|---|---|
| Referencia | 215 | 215 | El video no muestra bien la seña: clip cortado, dos personas, otra seña o una conversación |
| Extracción | 226 | 247 | Los landmarks ya fallan, o el video deja ver menos de la mitad de las yemas |
| Solver | 669 | 926 | Los landmarks cumplen y la pose calculada no |
| Malla o retarget | 353 | 686 | La pose cumple y el avatar no: proporciones, retarget o piel |
| Contacto | 128 | 480 | Una mano no llega a tocar la cara o la otra mano, o se mete en el cuerpo |
| Solo a ojo | 1 | 1 | El banco no la detectó; se vio distinta en la lámina |

- 331 palabras usan la versión nueva de `private/i8` (marcadas "nuevo" en la fuente): 274 ROJA y 57 AMARILLA. Sin `activos.json` vuelven las de antes, todas ROJA porque el clip estaba cortado; THANK YOU se deletrea.
- Se miraron a ojo 20 palabras. En las demás, el estado sale solo del banco, que coincidió con el ojo en 8 de 10 palabras nuevas (D-I8-14).
- **AMARILLA no significa correcta:** ninguna medida automática falló. 114 palabras tienen alguna parte sin medir, y en EAR y YESTERDAY no se pudo medir nada.
- M2 reconoce 65 de 168 palabras de su vocabulario en Woman y 68 de 168 en Man. No decide el estado.

"Forma" es la mediana del error de las yemas; "forma en algunos tramos", su percentil 90. (W) o (M): solo en Woman o solo en Man.

| Palabra | Fuente | Estado | Causa | Qué falla en el banco | A ojo | Sin medir |
|---|---|---|---|---|---|---|
| about | lifeprint | AMARILLA |  | — |  |  |
| abstract | lifeprint | AMARILLA |  | — |  |  |
| accent | lifeprint | AMARILLA |  | — |  |  |
| accident | lhts | ROJA | Solver | forma en algunos tramos (W) |  |  |
| accountant | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| activity center | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| actor | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| add | lhts | ROJA | Solver, Malla o retarget, Contacto | contacto entre manos, forma, forma en algunos tramos, lugar (M) |  |  |
| address common mistakes | lhts | ROJA | Referencia, Solver (habla y no hace la seña) | forma, forma en algunos tramos |  | recorrido |
| administrator | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| adopt | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| adult | lifeprint | ROJA | Malla o retarget, Contacto | contacto con la cara, forma |  |  |
| advanced ride strategies | lhts | ROJA | Referencia (habla y no hace la seña) | — |  |  |
| affection | lhts | ROJA | Malla o retarget | forma en algunos tramos |  | recorrido |
| africa | lifeprint | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos, tamaño del recorrido (M) |  |  |
| afternoon | lhts | ROJA | Malla o retarget | forma en algunos tramos (M) |  |  |
| again | lhts | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| against | lhts | ROJA | Solver, Contacto | contacto entre manos, forma, forma en algunos tramos |  |  |
| age | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos, tamaño del recorrido (M), lugar (M) |  |  |
| agency | lhts | AMARILLA |  | — |  |  |
| agent marker | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| aggressive | lifeprint | ROJA | Malla o retarget | forma |  |  |
| agree | lhts | ROJA | Extracción, Solver, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| agriculture | lhts | ROJA | Solver, Malla o retarget, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| ai | lhts, nuevo | ROJA | Solver, Malla o retarget, Contacto | contacto con la cara, forma en algunos tramos, lugar (M) |  | recorrido |
| air | lhts, nuevo | ROJA | Malla o retarget | forma |  |  |
| air force | lhts, nuevo | ROJA | Contacto | mano dentro del cuerpo (W) |  |  |
| alarm | lhts | ROJA | Solver | forma en algunos tramos |  |  |
| alcohol | lhts | ROJA | Contacto | contacto con la cara |  |  |
| algebra | lhts | ROJA | Solver, Contacto | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| all | lifeprint | ROJA | Malla o retarget | tamaño del recorrido (M) |  |  |
| all done | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| all together | lhts | ROJA | Referencia, Contacto (es una frase o una conversación; clip cortado; el rehecho empeora otra medida) | contacto con la cara |  |  |
| allergies | lhts | AMARILLA |  | — |  |  |
| alligator | lhts | ROJA | Referencia, Solver (clip cortado, sin pausa en 8 s) | forma, forma en algunos tramos |  |  |
| always | lhts | AMARILLA |  | — |  |  |
| amazon | lhts | ROJA | Solver, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| amber | lifeprint | ROJA | Extracción | dedos abiertos o cerrados |  |  |
| ambulance | lifeprint | ROJA | Solver | forma, forma en algunos tramos |  |  |
| amen | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| america | lhts | ROJA | Contacto | contacto entre manos |  |  |
| american food | lhts | ROJA | Solver, Malla o retarget, Contacto | contacto con la cara, forma en algunos tramos, forma (M) |  |  |
| analyst | lhts | ROJA | Solver, Malla o retarget | forma (W), forma en algunos tramos |  |  |
| android | lhts | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| angel | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| angry | lhts | AMARILLA |  | — |  |  |
| animal | lifeprint | AMARILLA |  | — |  |  |
| annoying | lhts | ROJA | Referencia, Solver, Malla o retarget, Contacto (muestra la seña anterior del video) | contacto con la cara, forma, forma en algunos tramos |  |  |
| answers | lhts | ROJA | Referencia, Solver, Contacto (habla y no hace la seña) | contacto entre manos, forma, forma en algunos tramos | Distinta: lugar. Al final las manos se entrelazan en el video y en el avatar quedan separadas. Parece un gesto de conversación, no la seña ANSWERS. |  |
| anxiety | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| anxious anxiety | lhts | ROJA | Referencia, Extracción (clip cortado; el rehecho empeora otra medida) | dedos abiertos o cerrados |  |  |
| any | lifeprint | AMARILLA |  | — |  | recorrido |
| apartment | lhts | ROJA | Referencia (sigue a quien hace la seña británica (BSL)) | — |  |  |
| app | lhts | ROJA | Referencia, Extracción, Malla o retarget, Contacto (muestra la seña anterior del video) | dedos abiertos o cerrados, contacto entre manos, tamaño del recorrido |  |  |
| applause | lhts | AMARILLA |  | — |  |  |
| apple | lhts | ROJA | Malla o retarget | forma |  |  |
| april | lhts | ROJA | Malla o retarget | forma |  |  |
| aquarium | lhts | ROJA | Malla o retarget | forma |  |  |
| arab | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara (W), forma |  | recorrido |
| archery | lhts | AMARILLA |  | — |  |  |
| area | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| army | lhts, nuevo | AMARILLA |  | — |  |  |
| arose | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| arrest | lhts | ROJA | Extracción, Malla o retarget, Contacto | dedos abiertos o cerrados, contacto entre manos, forma |  |  |
| arrogant | lhts | ROJA | Malla o retarget | forma en algunos tramos (M) |  |  |
| art | lhts | AMARILLA |  | — |  |  |
| artichoke | lhts | ROJA | Extracción, Contacto | contacto con la cara |  |  |
| artist | lhts, nuevo | ROJA | Solver, Contacto | contacto entre manos (W), forma, forma en algunos tramos |  |  |
| ash wednesday | lhts, nuevo | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| asian | lhts | ROJA | Solver | forma en algunos tramos |  |  |
| ask | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos, lugar (M) |  |  |
| asl | lhts | ROJA | Solver | forma en algunos tramos |  |  |
| asl bible translation | lhts, nuevo | ROJA | Referencia, Extracción, Solver, Malla o retarget, Contacto (habla y no hace la seña) | dedos abiertos o cerrados, contacto entre manos, forma, forma en algunos tramos |  |  |
| asl scrabble pieces | lhts | ROJA | Referencia, Solver (habla y no hace la seña) | forma en algunos tramos |  |  |
| asl teachers | lhts | ROJA | Referencia, Solver (es una frase o una conversación) | forma, forma en algunos tramos |  |  |
| asl time grammar | lhts, nuevo | ROJA | Referencia, Solver (habla y no hace la seña) | forma, forma en algunos tramos |  |  |
| assistant | lhts | AMARILLA |  | — |  |  |
| associates degree | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| athlete | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| atm | lhts | ROJA | Solver, Malla o retarget, Contacto | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| atmosphere | lifeprint | ROJA | Solver, Malla o retarget, Contacto | contacto con la cara, contacto entre manos, forma, forma en algunos tramos, tamaño del recorrido (M) |  |  |
| august | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| aunt | lhts | AMARILLA |  | — |  |  |
| austria | lifeprint | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| auto body | lhts, nuevo | ROJA | Malla o retarget | forma (M) |  |  |
| available | lifeprint | AMARILLA |  | — |  |  |
| avocado | lhts | ROJA | Extracción, Solver, Contacto | dedos abiertos o cerrados, contacto con la cara (W), contacto entre manos, forma, forma en algunos tramos |  |  |
| avoiding staring | lhts | ROJA | Referencia, Malla o retarget (es una frase o una conversación) | tamaño del recorrido (M) |  |  |
| awake | lhts, nuevo | ROJA | Malla o retarget, Contacto | contacto con la cara (W), forma |  |  |
| awful | lhts, nuevo | AMARILLA |  | — |  |  |
| baby | lhts | AMARILLA |  | — |  |  |
| babysitter | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| bachelors degree | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| backpack | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| backyard | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| bacon | lhts | ROJA | Malla o retarget | forma |  |  |
| bad | lhts | ROJA | Solver, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| badminton | lhts, nuevo | ROJA | Solver, Contacto | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| bake | lhts | AMARILLA |  | — |  |  |
| bakery | lhts, nuevo | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| baking | lhts | AMARILLA |  | — |  |  |
| balance | lifeprint | ROJA | Solver | forma, forma en algunos tramos |  |  |
| bald | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| ball | lhts | AMARILLA |  | — |  |  |
| ballot | lhts, nuevo | ROJA | Solver, Malla o retarget, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| banana | lifeprint | ROJA | Extracción, Contacto | dedos abiertos o cerrados, contacto entre manos |  |  |
| band | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  | recorrido |
| band aid | lhts | ROJA | Solo a ojo | — | Distinta: lugar. Índice y medio no tocan el dorso de la otra mano en la mitad de los instantes. |  |
| bandit | lifeprint | ROJA | Solver | forma (W), forma en algunos tramos |  |  |
| bangs | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara, lugar (M) |  | recorrido |
| bank | lhts | ROJA | Malla o retarget | forma | Distinta: forma. La forma con índice arriba y medio adelantado sale como dedos cruzados o un solo dedo; el puño queda como garra abierta. |  |
| banker | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| baptize | lhts, nuevo | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| barber | lifeprint | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| barista | lhts | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| barn | lhts | AMARILLA |  | — |  |  |
| baseball | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| basic | lifeprint | ROJA | Malla o retarget, Contacto | mano dentro del cuerpo, forma (M), tamaño del recorrido (M) | Distinta: lugar. La mano que dibuja el círculo queda metida en el cuerpo en la mitad de los instantes. |  |
| basketball | lifeprint | ROJA | Solver | forma en algunos tramos |  |  |
| bat | lhts | AMARILLA |  | — |  | recorrido |
| bathroom | lifeprint | AMARILLA |  | — |  | forma y recorrido |
| batman | lifeprint | ROJA | Malla o retarget | forma |  |  |
| battery | lhts | ROJA | Malla o retarget | lugar (M) |  |  |
| bbq | lhts | ROJA | Malla o retarget | forma en algunos tramos |  |  |
| beach | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| beach volleyball | lhts | ROJA | Solver | forma en algunos tramos |  |  |
| bear | lhts | ROJA | Solver | forma, forma en algunos tramos, tamaño del recorrido |  |  |
| beard | lifeprint | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos, lugar (M) |  |  |
| bedroom | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| bee | lifeprint | ROJA | Contacto | contacto con la cara (W) |  |  |
| before | lifeprint | AMARILLA |  | — |  |  |
| behavior | lhts | AMARILLA |  | — |  |  |
| believe | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| bell | lhts | ROJA | Solver | dedos abiertos o cerrados, forma en algunos tramos |  |  |
| belle | lhts | ROJA | Referencia, Extracción, Solver, Malla o retarget (clip cortado; el rehecho empeora otra medida) | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| bennett | lhts | AMARILLA |  | — |  |  |
| berry | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara (W), contacto entre manos, forma, lugar (M) |  | recorrido |
| best friend | lhts | AMARILLA |  | — |  |  |
| bethlehem | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara, forma (W), forma en algunos tramos (M) |  |  |
| better | lhts | ROJA | Solver, Contacto | dedos abiertos o cerrados, contacto con la cara |  |  |
| bible | lhts, nuevo | ROJA | Malla o retarget, Contacto | contacto con la cara (W), lugar (M) |  |  |
| bicycle | lhts, nuevo | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| biden | lhts | ROJA | Referencia (habla y no hace la seña) | — |  |  |
| bike | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| biking | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| billion | lifeprint | AMARILLA |  | — |  |  |
| binder | lhts | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| binoculars | lhts, nuevo | AMARILLA |  | — |  |  |
| biologist | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| biology | lhts | AMARILLA |  | — |  |  |
| bird | lhts | AMARILLA |  | — |  | recorrido |
| birthday | lhts | ROJA | Malla o retarget | desfase |  | recorrido |
| bitter | lhts | ROJA | Solver | tamaño del recorrido (M) |  |  |
| black | lhts | AMARILLA |  | — |  |  |
| black berry | lhts, nuevo | ROJA | Malla o retarget, Contacto | contacto entre manos, forma, forma en algunos tramos, lugar (M) |  |  |
| blanket | lhts | AMARILLA |  | — |  | recorrido |
| bleeding | lhts | ROJA | Contacto | mano dentro del cuerpo (M) |  |  |
| bless | lhts | ROJA | Solver, Contacto | contacto con la cara, contacto entre manos, forma, forma en algunos tramos |  |  |
| blinder | lifeprint | AMARILLA |  | — |  |  |
| blinders | lifeprint | AMARILLA |  | — |  |  |
| block | lifeprint | ROJA | Malla o retarget, Contacto | contacto entre manos (W), tamaño del recorrido (M) |  |  |
| blood | lifeprint | ROJA | Contacto | contacto con la cara |  |  |
| blood pressure | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| blouse | lhts | AMARILLA |  | — |  |  |
| blowtorch | lifeprint | ROJA | Solver | forma, forma en algunos tramos |  |  |
| blue | lifeprint | ROJA | Solver | forma en algunos tramos |  |  |
| bluetooth | lhts | ROJA | Contacto | contacto con la cara, contacto entre manos | Distinta: lugar. La V no llega a tocar el índice de la otra mano. |  |
| board games | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos | Distinta: forma. El puño con pulgar arriba sale a medio abrir; al apuntar hacia abajo el índice queda encogido. |  |
| boat | lhts | ROJA | Referencia (muestra otra seña) | — |  | forma y recorrido |
| bobsledding | lhts | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| body | lhts | ROJA | Malla o retarget | tamaño del recorrido (M) |  |  |
| body odor | lifeprint | ROJA | Solver | forma |  |  |
| boiling mad | lhts | AMARILLA |  | — |  | recorrido |
| bones | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| book | lifeprint | ROJA | Solver | forma, forma en algunos tramos |  |  |
| booth | lhts | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| boots | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| bored | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara (W), forma |  |  |
| boring | lhts | AMARILLA |  | — |  | recorrido |
| born | lifeprint | ROJA | Malla o retarget | forma |  |  |
| both | lifeprint | ROJA | Malla o retarget, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| boundaries | lhts | ROJA | Malla o retarget | forma |  |  |
| bow tie | lhts | ROJA | Extracción, Malla o retarget | lugar (M) |  |  |
| bowling | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| boxing | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara (W), forma |  |  |
| boy | lhts | AMARILLA |  | — |  |  |
| boyfriend | lhts, nuevo | ROJA | Solver, Malla o retarget, Contacto | contacto entre manos, forma, forma en algunos tramos |  |  |
| bra | lhts | ROJA | Extracción, Solver, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos (M) |  |  |
| bracelet | lifeprint | ROJA | Malla o retarget | forma (M), forma en algunos tramos (M) |  |  |
| braid | lhts | ROJA | Referencia (habla y no hace la seña) | — |  |  |
| brave | lhts, nuevo | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| bread | lhts | ROJA | Contacto | contacto entre manos |  |  |
| break | lhts | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| breakfast | lifeprint | ROJA | Extracción, Solver | forma, forma en algunos tramos |  |  |
| breaking down sad | lhts | ROJA | Referencia, Contacto (habla antes de la seña) | contacto con la cara (W) |  |  |
| breathe | lhts | AMARILLA |  | — |  |  |
| brexit | lifeprint | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| brian | lhts | ROJA | Malla o retarget | forma (M) |  |  |
| bright | lhts, nuevo | AMARILLA |  | — |  |  |
| bring | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| bring it | lifeprint | AMARILLA |  | — |  |  |
| bring it on | lifeprint | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| broccoli | lhts, nuevo | ROJA | Contacto | contacto con la cara, contacto entre manos |  |  |
| broil | lifeprint | AMARILLA |  | — |  |  |
| broke | lhts | ROJA | Extracción, Solver | forma, forma en algunos tramos |  |  |
| broken | lhts | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| bronze | lhts | AMARILLA |  | — |  |  |
| brother | lhts | ROJA | Referencia, Solver (habla y no hace la seña) | forma en algunos tramos |  |  |
| brown | lhts | ROJA | Contacto | contacto con la cara (W) |  |  |
| bruise | lifeprint | ROJA | Extracción, Solver, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| brunch | lhts, nuevo | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| brush hair | lhts | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| brush teeth | lhts, nuevo | AMARILLA |  | — |  |  |
| bug | lifeprint | ROJA | Contacto | contacto con la cara |  |  |
| building | lhts | ROJA | Referencia, Malla o retarget, Contacto (clip cortado; el rehecho empeora otra medida) | contacto con la cara (W), forma |  |  |
| bull | lifeprint | ROJA | Malla o retarget | forma |  |  |
| bun | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| bunny | lhts | ROJA | Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| burn | lhts | ROJA | Solver | tamaño del recorrido |  |  |
| burrito | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara, contacto entre manos, forma en algunos tramos (W) |  |  |
| bus | lhts | ROJA | Referencia, Solver (habla y no hace la seña) | forma, forma en algunos tramos |  |  |
| bush | lhts | ROJA | Referencia, Solver (habla y no hace la seña) | forma (W), forma en algunos tramos |  |  |
| business | lhts | ROJA | Malla o retarget | forma |  |  |
| busy | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| butter | lhts | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| butterfly | lifeprint | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos, tamaño del recorrido (M) |  |  |
| buttermilk | lifeprint | ROJA | Solver | forma, forma en algunos tramos |  |  |
| button | lifeprint | ROJA | Solver | forma en algunos tramos | Distinta: forma. La F solo se forma en los instantes centrales; en el primero y el quinto el círculo queda abierto. |  |
| buttons | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| buy | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| bye | lifeprint | ROJA | Malla o retarget | forma en algunos tramos |  | recorrido |
| bye disney | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| c | lhts | AMARILLA |  | — |  |  |
| cabinet | lhts | ROJA | Referencia, Malla o retarget (clip cortado; el rehecho empeora otra medida) | forma |  |  |
| cafeteria | lifeprint | ROJA | Extracción, Contacto | dedos abiertos o cerrados, contacto con la cara (W) |  |  |
| cake | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| calculator | lifeprint | ROJA | Malla o retarget | tamaño del recorrido (M) |  |  |
| calculus | lifeprint | ROJA | Malla o retarget | forma en algunos tramos |  |  |
| call | lhts | ROJA | Malla o retarget, Contacto | contacto entre manos, forma en algunos tramos (M) |  |  |
| calm | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| calm down | lhts | ROJA | Referencia, Solver (clip cortado, sin pausa en 8 s) | forma, forma en algunos tramos |  |  |
| camel | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| camp | lhts | ROJA | Solver, Malla o retarget, Contacto | contacto entre manos, forma, forma en algunos tramos |  |  |
| can | lifeprint | AMARILLA |  | — |  |  |
| candidate | lhts | ROJA | Solver | forma en algunos tramos |  |  |
| candle | lhts | ROJA | Referencia, Malla o retarget, Contacto (clip cortado; el rehecho empeora otra medida) | contacto con la cara (W), contacto entre manos, forma en algunos tramos |  |  |
| candy | lhts | ROJA | Referencia, Solver (es una frase o una conversación) | forma en algunos tramos |  |  |
| candy cane | lhts | ROJA | Solver, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| canoeing | lhts | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| cant | lhts | ROJA | Solver | forma |  |  |
| cant go | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos, tamaño del recorrido |  |  |
| canyon | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| cap | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| car | lifeprint | ROJA | Malla o retarget | forma |  |  |
| car dealership | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| caramel | lifeprint | ROJA | Solver | forma |  |  |
| card | lhts | ROJA | Contacto | contacto con la cara |  |  |
| card games | lhts | ROJA | Malla o retarget | forma (M) |  |  |
| care | lhts | AMARILLA |  | — |  |  |
| carpenter | lhts | ROJA | Referencia, Solver (clip cortado; el rehecho empeora otra medida) | forma, forma en algunos tramos |  |  |
| carrot | lifeprint | ROJA | Malla o retarget, Contacto | contacto con la cara, forma en algunos tramos |  |  |
| case manager | lhts, nuevo | ROJA | Solver | forma en algunos tramos |  |  |
| cash | lhts | ROJA | Malla o retarget | forma |  |  |
| cashier | lhts | AMARILLA |  | — |  |  |
| cast | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| cat | lhts | ROJA | Solver | forma en algunos tramos |  |  |
| catch | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| category daily essentials | lhts | ROJA | Referencia, Solver (habla y no hace la seña) | forma, forma en algunos tramos |  |  |
| caucasian | lhts | ROJA | Solver, Contacto | contacto con la cara, forma en algunos tramos |  |  |
| celebrate | lhts, nuevo | ROJA | Extracción | dedos abiertos o cerrados |  |  |
| cell phone | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| cemetery | lhts | ROJA | Solver | forma en algunos tramos |  |  |
| censor | lifeprint | ROJA | Malla o retarget, Contacto | contacto con la cara (W), forma (W), forma en algunos tramos |  |  |
| cents | lhts | ROJA | Solver | forma en algunos tramos |  |  |
| cereal | lifeprint | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| certificate | lhts, nuevo | AMARILLA |  | — |  |  |
| chair | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| change | lifeprint | ROJA | Extracción, Solver, Malla o retarget, Contacto | dedos abiertos o cerrados, contacto entre manos, forma, forma en algunos tramos (W), tamaño del recorrido (M) |  |  |
| change clothes | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| character | lhts | ROJA | Extracción, Malla o retarget | forma en algunos tramos (M) |  |  |
| chase | lhts, nuevo | AMARILLA |  | — |  |  |
| chat | lhts | ROJA | Solver | forma en algunos tramos |  |  |
| cheap | lhts | ROJA | Contacto | mano dentro del cuerpo |  |  |
| cheat | lifeprint | ROJA | Solver, Contacto | contacto entre manos, forma, forma en algunos tramos |  |  |
| check | lhts | ROJA | Extracción, Solver, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos, lugar (M) |  |  |
| check off | lifeprint | ROJA | Extracción, Malla o retarget | dedos abiertos o cerrados, forma |  |  |
| cheer | lhts, nuevo | AMARILLA |  | — |  |  |
| cheerful | lhts | AMARILLA |  | — |  |  |
| cheerleader | lhts | ROJA | Referencia (clip cortado; el rehecho empeora otra medida) | — |  |  |
| cheese | lhts, nuevo | ROJA | Malla o retarget | forma en algunos tramos |  |  |
| cheesecake | lifeprint | ROJA | Extracción | dedos abiertos o cerrados |  |  |
| chef | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| chemist | lhts | ROJA | Extracción, Solver | forma, forma en algunos tramos |  |  |
| chemistry | lhts | AMARILLA |  | — |  |  |
| cherish | lhts, nuevo | ROJA | Malla o retarget, Contacto | contacto con la cara, forma |  |  |
| cherry | lhts | ROJA | Malla o retarget | forma, forma en algunos tramos (W), lugar (M) |  | recorrido |
| chicken | lifeprint | ROJA | Solver, Contacto | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| child | lhts | ROJA | Solver | forma (W), forma en algunos tramos |  |  |
| children | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| chimney | lhts | ROJA | Contacto | contacto con la cara |  |  |
| chips | lhts | ROJA | Solver | forma, forma en algunos tramos | Distinta: forma. La C sale con los dedos rectos y la S como garra. El último instante ya es de la seña siguiente. |  |
| chiropractor | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| chocolate | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| choices | lhts | ROJA | Referencia (muestra la seña anterior del video) | — |  |  |
| choir | lhts | AMARILLA |  | — |  |  |
| christmas | lifeprint | ROJA | Extracción | dedos abiertos o cerrados |  |  |
| christmas card | lhts, nuevo | ROJA | Contacto | contacto con la cara |  |  |
| christmas eve | lhts | AMARILLA |  | — |  |  |
| christmas stockings | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| chubby | lhts | ROJA | Malla o retarget | forma en algunos tramos (W) |  | recorrido |
| church | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara, forma en algunos tramos |  |  |
| cinderella | lhts | ROJA | Referencia (clip cortado; el rehecho empeora otra medida) | — |  |  |
| cinnamon | lhts | ROJA | Solver, Malla o retarget, Contacto | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| cite | lifeprint | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| citizen | lhts, nuevo | AMARILLA |  | — |  |  |
| clam | lifeprint | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| class | lhts | ROJA | Solver, Malla o retarget, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| clean | lhts | ROJA | Referencia (muestra la seña anterior del video) | — |  |  |
| clinic | lhts | ROJA | Malla o retarget | forma |  |  |
| clinton | lhts | AMARILLA |  | — |  |  |
| clipboard | lifeprint | ROJA | Extracción, Solver, Malla o retarget, Contacto | dedos abiertos o cerrados, contacto entre manos, forma, forma en algunos tramos |  |  |
| closet | lhts, nuevo | ROJA | Contacto | contacto con la cara |  |  |
| closing signals | lhts, nuevo | ROJA | Referencia, Solver (habla y no hace la seña) | forma, forma en algunos tramos |  |  |
| closing thoughts | lhts | ROJA | Referencia, Malla o retarget, Contacto (es una frase o una conversación) | contacto con la cara, contacto entre manos, forma, forma en algunos tramos (M) |  |  |
| clothes | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| clothing store | lhts, nuevo | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| cloud | lifeprint | ROJA | Malla o retarget | forma en algunos tramos (M) |  |  |
| clouds | lhts | ROJA | Referencia (clip cortado; el rehecho empeora otra medida) | — |  |  |
| coach | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| coast guard | lhts, nuevo | ROJA | Referencia, Solver (habla y no hace la seña) | forma, forma en algunos tramos |  |  |
| coat | lhts | ROJA | Contacto | mano dentro del cuerpo |  |  |
| cobra | lhts, nuevo | ROJA | Referencia, Solver (habla y no hace la seña) | forma, forma en algunos tramos |  |  |
| coffee | lhts | ROJA | Malla o retarget | forma, lugar (M) |  |  |
| coffee shop | lhts, nuevo | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| coke | lhts, nuevo | AMARILLA |  | — |  |  |
| cold | lhts | AMARILLA |  | — |  |  |
| collar | lifeprint | ROJA | Solver | forma |  |  |
| collect | lhts | ROJA | Solver | forma en algunos tramos |  |  |
| college | lhts | ROJA | Contacto | contacto con la cara |  |  |
| color | lhts | ROJA | Extracción, Contacto | dedos abiertos o cerrados, mano dentro del cuerpo (M) |  |  |
| columbus day | lhts, nuevo | AMARILLA |  | — |  |  |
| comb | lhts | ROJA | Extracción, Malla o retarget | dedos abiertos o cerrados, forma |  |  |
| come | lifeprint | ROJA | Malla o retarget | forma (W) |  |  |
| come again | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| come here | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara (W), forma en algunos tramos |  |  |
| come here please | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| comfort | lhts | ROJA | Referencia, Solver, Malla o retarget (clip cortado; el rehecho empeora otra medida) | forma, forma en algunos tramos |  |  |
| comfortable | lhts | ROJA | Referencia, Solver, Malla o retarget (muestra la seña anterior del video) | forma, forma en algunos tramos |  |  |
| communicating without shouting | lhts | ROJA | Referencia, Solver, Malla o retarget (es una frase o una conversación) | forma, forma en algunos tramos |  |  |
| communion | lhts | ROJA | Solver, Contacto | contacto con la cara (W), forma en algunos tramos |  |  |
| community | lhts, nuevo | ROJA | Contacto | contacto con la cara, contacto entre manos |  |  |
| complain | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| computer | lifeprint | ROJA | Malla o retarget | forma, forma en algunos tramos (W) |  |  |
| computer programmer | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| concussion | lhts | AMARILLA |  | — |  |  |
| confidential | lifeprint | ROJA | Solver | forma, forma en algunos tramos |  |  |
| conflict | lhts | ROJA | Referencia, Malla o retarget (muestra la seña anterior del video) | tamaño del recorrido |  |  |
| confused | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| congratulations | lhts | ROJA | Extracción, Malla o retarget | dedos abiertos o cerrados, forma |  |  |
| congress | lhts | AMARILLA |  | — |  |  |
| connect | lhts | ROJA | Referencia, Solver, Contacto (clip cortado; el rehecho empeora otra medida) | contacto entre manos, forma, forma en algunos tramos |  |  |
| conquer | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| considerate | lhts | ROJA | Solver | forma, forma en algunos tramos |  | recorrido |
| construction worker | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| contact | lhts, nuevo | ROJA | Contacto | contacto con la cara |  |  |
| contractor | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| cook | lhts | ROJA | Solver | tamaño del recorrido |  |  |
| cookie | lhts | ROJA | Extracción, Solver, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos, tamaño del recorrido (M) |  |  |
| cookies | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| cool | lhts | AMARILLA |  | — |  |  |
| cooperate | lhts, nuevo | ROJA | Contacto | contacto entre manos |  |  |
| corn | lifeprint | ROJA | Malla o retarget, Contacto | contacto con la cara (W), forma |  |  |
| corn maze | lhts | ROJA | Referencia (clip cortado; el rehecho empeora otra medida) | — |  |  |
| corna | lifeprint | AMARILLA |  | — |  |  |
| cost | lhts | ROJA | Solver, Contacto | mano dentro del cuerpo, forma, forma en algunos tramos |  |  |
| cotton | lhts, nuevo | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| cough | lifeprint | ROJA | Malla o retarget | forma en algunos tramos |  |  |
| council | lhts | AMARILLA |  | — |  |  |
| counsel | lhts | ROJA | Solver, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| counselor | lhts, nuevo | ROJA | Solver, Contacto | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| country | lhts | AMARILLA |  | — |  |  |
| cousin | lhts | AMARILLA |  | — |  |  |
| covid | lifeprint | AMARILLA |  | — |  |  |
| cow | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| cpc | lifeprint | AMARILLA |  | — |  |  |
| crab | lhts | ROJA | Extracción | dedos abiertos o cerrados |  |  |
| crackers | lifeprint | ROJA | Solver, Contacto | mano dentro del cuerpo, forma, forma en algunos tramos |  |  |
| crayon | lifeprint | ROJA | Extracción, Malla o retarget, Contacto | dedos abiertos o cerrados, contacto con la cara, forma en algunos tramos |  |  |
| crayons | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara (W), forma, forma en algunos tramos (W) |  |  |
| cream | lifeprint | ROJA | Solver, Contacto | mano dentro del cuerpo, forma, forma en algunos tramos |  |  |
| creative | lhts | AMARILLA |  | — |  |  |
| credit | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| credit card | lhts | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| creepy creatures | lhts | ROJA | Referencia (muestra la seña anterior del video) | — |  |  |
| crib | lhts | ROJA | Referencia, Contacto (sigue a quien hace la seña británica (BSL)) | mano dentro del cuerpo |  |  |
| cricket | lifeprint | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| crochet | lhts | AMARILLA |  | — |  |  |
| crocodile | lhts | ROJA | Solver | forma en algunos tramos |  |  |
| cross | lhts | AMARILLA |  | — |  |  |
| cross country | lhts | ROJA | Referencia, Contacto (clip cortado; el rehecho empeora otra medida) | contacto entre manos (M) |  |  |
| cross country skiing | lhts | ROJA | Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| crucify | lhts, nuevo | AMARILLA |  | — |  |  |
| cruise | lhts | AMARILLA |  | — |  |  |
| cry | lhts | AMARILLA |  | — |  |  |
| cuba | lifeprint | ROJA | Malla o retarget | lugar (M) |  |  |
| cubicle | lifeprint | ROJA | Contacto | contacto con la cara, contacto entre manos |  |  |
| cucumber | lhts, nuevo | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| curious | lhts | ROJA | Malla o retarget | lugar |  | recorrido |
| curling | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| curly hair | lhts | ROJA | Malla o retarget | forma |  |  |
| current | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos, lugar (M) |  |  |
| cut | lifeprint | ROJA | Solver, Malla o retarget, Contacto | contacto entre manos, forma (W), forma en algunos tramos |  |  |
| cut hands | lhts, nuevo | ROJA | Referencia, Contacto (es una frase o una conversación) | contacto con la cara |  |  |
| cute | lhts, nuevo | ROJA | Malla o retarget, Contacto | contacto con la cara, lugar (M) |  |  |
| d | lhts | ROJA | Solver, Contacto | contacto con la cara, contacto entre manos, forma en algunos tramos |  |  |
| dad | lhts | AMARILLA |  | — |  | recorrido |
| daisy duck | lhts | ROJA | Referencia, Solver, Contacto (clip cortado; el rehecho empeora otra medida) | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| dance | lifeprint | ROJA | Solver | forma, forma en algunos tramos |  |  |
| danger | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| dark | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara, forma (M) |  |  |
| database | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| date | lhts | ROJA | Referencia, Extracción, Solver (clip cortado; el rehecho empeora otra medida) | dedos abiertos o cerrados, forma en algunos tramos |  |  |
| dates | lhts | ROJA | Referencia, Solver (habla y no hace la seña) | forma, forma en algunos tramos |  |  |
| dating | lhts | ROJA | Extracción, Solver, Contacto | dedos abiertos o cerrados, contacto con la cara, forma en algunos tramos (W) |  |  |
| daughter | lhts | ROJA | Solver, Malla o retarget, Contacto | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| day | lhts | ROJA | Malla o retarget | forma en algunos tramos (M) |  |  |
| days | lhts, nuevo | ROJA | Referencia, Solver (habla y no hace la seña) | forma, forma en algunos tramos |  |  |
| deaf | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara (W), forma en algunos tramos |  |  |
| death | lhts, nuevo | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| debate | lhts, nuevo | ROJA | Solver, Contacto | contacto entre manos, forma (W), forma en algunos tramos |  |  |
| debit card | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| debt | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| december | lhts | AMARILLA |  | — |  | recorrido |
| decimals | lhts | AMARILLA |  | — |  |  |
| decorate | lifeprint | ROJA | Solver, Contacto | contacto entre manos, forma, forma en algunos tramos |  |  |
| deep | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| deer | lifeprint | AMARILLA |  | — | Misma seña. El pulgar entra en el pelo en vez de apoyarse en la sien. |  |
| defense | lhts, nuevo | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| delicious | lhts | ROJA | Solver, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| delivery driver | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| democrat | lhts | AMARILLA |  | — |  |  |
| dental assistant | lhts, nuevo | AMARILLA |  | — |  |  |
| dentist | lhts | ROJA | Solver, Contacto | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| deploy | lhts, nuevo | ROJA | Referencia, Solver (habla antes de la seña) | forma, forma en algunos tramos |  |  |
| deposit | lhts | ROJA | Extracción, Solver, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos, tamaño del recorrido (M) |  |  |
| depression | lhts | ROJA | Contacto | contacto con la cara |  |  |
| desert | lhts | ROJA | Referencia, Solver (clip cortado; el rehecho empeora otra medida) | forma, forma en algunos tramos |  |  |
| designer | lhts | ROJA | Referencia, Contacto (clip cortado; el rehecho empeora otra medida) | contacto con la cara (W) |  |  |
| dessert | lhts, nuevo | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| devil | lhts | AMARILLA |  | — |  |  |
| diaper | lifeprint | ROJA | Malla o retarget | forma, forma en algunos tramos |  | recorrido |
| diapers | lifeprint | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| diet | lifeprint | ROJA | Extracción, Malla o retarget, Contacto | dedos abiertos o cerrados, contacto con la cara, forma |  |  |
| digress | lifeprint | ROJA | Malla o retarget | forma, forma en algunos tramos (W) |  |  |
| dinner | lifeprint | ROJA | Malla o retarget | lugar (M) |  |  |
| dinosaur | lifeprint | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| diploma | lhts | ROJA | Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| director | lhts, nuevo | ROJA | Extracción, Solver, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos, tamaño del recorrido (M) |  |  |
| dirty | lifeprint | ROJA | Malla o retarget | lugar (M) |  |  |
| disagree | lhts | ROJA | Malla o retarget | forma |  |  |
| disappoint | lhts | ROJA | Contacto | contacto con la cara |  |  |
| disaster | lhts, nuevo | ROJA | Solver | forma en algunos tramos |  |  |
| discharge | lhts | ROJA | Solver, Contacto | contacto entre manos, forma, forma en algunos tramos |  |  |
| disgusted | lhts | AMARILLA |  | — |  |  |
| dishes | lhts | AMARILLA |  | — |  |  |
| disney | lhts | ROJA | Solver, Contacto | contacto con la cara, forma en algunos tramos |  |  |
| divide | lhts | ROJA | Solver, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| diving | lhts | ROJA | Extracción, Solver, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos, lugar (M) |  |  |
| divorce | lhts | ROJA | Solver, Contacto | contacto con la cara, forma en algunos tramos |  |  |
| divorced | lhts | ROJA | Solver, Contacto | contacto con la cara, forma en algunos tramos |  |  |
| diwali | lhts | ROJA | Referencia (muestra la seña anterior del video) | — |  |  |
| dizzy | lhts, nuevo | ROJA | Contacto | contacto con la cara |  |  |
| doctor | lhts | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| doctors office | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| dog | lifeprint | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| doll | lhts | AMARILLA |  | — |  | recorrido |
| dollar | lhts | ROJA | Malla o retarget | forma |  |  |
| dollars | lhts | ROJA | Referencia, Extracción, Malla o retarget, Contacto (habla y no hace la seña) | dedos abiertos o cerrados, contacto entre manos, forma, forma en algunos tramos |  |  |
| dolphin | lhts | ROJA | Referencia, Extracción, Solver, Malla o retarget (clip cortado; el rehecho empeora otra medida) | dedos abiertos o cerrados, forma (W), forma en algunos tramos (W) |  |  |
| domino's | lifeprint | AMARILLA |  | — |  |  |
| donkey | lhts | ROJA | Solver | tamaño del recorrido | Los dedos se curvan en vez de doblarse en los nudillos, pero es la misma seña. |  |
| door | lhts | ROJA | Contacto | contacto con la cara (W) |  |  |
| dozen | lifeprint | ROJA | Extracción, Malla o retarget | dedos abiertos o cerrados, forma |  |  |
| dr pepper | lhts | ROJA | Referencia, Solver (habla y no hace la seña; clip cortado; el rehecho empeora otra medida) | forma, forma en algunos tramos |  |  |
| dragonfly | lifeprint | ROJA | Solver | forma |  |  |
| draw | lhts | ROJA | Malla o retarget | forma |  |  |
| dress | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| drink | lhts | AMARILLA |  | — |  |  |
| drive | lifeprint | ROJA | Malla o retarget | forma |  |  |
| drop | lifeprint | AMARILLA |  | — |  |  |
| drug | lhts, nuevo | ROJA | Solver | forma en algunos tramos |  |  |
| dry | lifeprint | ROJA | Extracción, Malla o retarget | dedos abiertos o cerrados, forma |  |  |
| duck | lhts | ROJA | Malla o retarget | forma, forma en algunos tramos | Distinta: forma. El pico nunca se cierra: índice y medio no llegan al pulgar. | recorrido |
| duty | lhts | ROJA | Referencia, Extracción (clip cortado; el rehecho empeora otra medida) | dedos abiertos o cerrados |  |  |
| e | lhts | AMARILLA |  | — |  |  |
| each | lhts | ROJA | Solver, Malla o retarget, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| ear | lifeprint | AMARILLA |  | — |  | nada medible |
| ear piercing | lhts | ROJA | Solver | forma (W), forma en algunos tramos |  |  |
| early | lifeprint | ROJA | Malla o retarget | forma, forma en algunos tramos (M) |  |  |
| earn | lhts, nuevo | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| earring | lhts | AMARILLA |  | — |  |  |
| ears | lhts | ROJA | Malla o retarget | forma |  | recorrido |
| earth | lhts | ROJA | Malla o retarget | forma en algunos tramos (W) |  |  |
| earthquake | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| easter | lhts, nuevo | AMARILLA |  | — |  |  |
| eat | lifeprint | ROJA | Solver, Malla o retarget, Contacto | contacto con la cara (W), forma, forma en algunos tramos, lugar (M) |  |  |
| eat breakfast | lhts | ROJA | Referencia, Malla o retarget, Contacto (clip cortado; el rehecho empeora otra medida) | contacto con la cara, forma (W), forma en algunos tramos |  |  |
| eat dinner | lhts | ROJA | Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| eat food | lhts | ROJA | Extracción, Malla o retarget | dedos abiertos o cerrados, forma |  |  |
| eat lunch | lhts | ROJA | Contacto | contacto con la cara |  |  |
| ebola | lifeprint | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| economics | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| economist | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| editor | lhts | AMARILLA |  | — |  | recorrido |
| egg | lhts | ROJA | Solver, Malla o retarget, Contacto | contacto con la cara, contacto entre manos, forma, forma en algunos tramos, tamaño del recorrido (M) |  |  |
| egypt | lifeprint | AMARILLA |  | — |  |  |
| eight | lhts | AMARILLA |  | — |  |  |
| eight dollars | lifeprint | ROJA | Solver | forma en algunos tramos |  |  |
| eighteen | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| election | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| electrician | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| electronic payment | lhts | ROJA | Referencia, Solver, Contacto (habla antes de la seña) | contacto entre manos (W), forma, forma en algunos tramos |  |  |
| elementary | lhts, nuevo | ROJA | Malla o retarget | lugar (M) |  |  |
| elephant | lhts | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| elevator | lhts | ROJA | Extracción, Malla o retarget | forma en algunos tramos |  |  |
| eleven | lhts | AMARILLA |  | — |  |  |
| elf | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| email | lhts | ROJA | Solver, Contacto | contacto con la cara, forma en algunos tramos |  |  |
| embarrassed | lhts | ROJA | Solver | forma en algunos tramos |  |  |
| emergency | lhts, nuevo | ROJA | Solver | forma en algunos tramos |  |  |
| emotional | lhts | ROJA | Malla o retarget | forma en algunos tramos |  |  |
| emotions | lifeprint | AMARILLA |  | — |  |  |
| emt | lhts | ROJA | Malla o retarget | forma |  | recorrido |
| engaged | lhts | AMARILLA |  | — |  |  |
| engineer | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| engineering | lhts | AMARILLA |  | — |  |  |
| england | lifeprint | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| english | lhts | ROJA | Solver, Malla o retarget, Contacto | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| enlist | lhts | ROJA | Referencia, Malla o retarget, Contacto (clip cortado; el rehecho empeora otra medida) | contacto entre manos, forma (M) |  |  |
| entrance | lhts, nuevo | ROJA | Solver | forma en algunos tramos |  |  |
| entrepreneur | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| environment | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara, forma en algunos tramos |  |  |
| equal | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara, forma |  |  |
| equality | lhts | ROJA | Referencia, Solver (empieza con la seña anterior; clip cortado; el rehecho empeora otra medida) | forma |  |  |
| equation | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| er | lhts | AMARILLA |  | — |  |  |
| eraser | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| errands | lhts | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| ethnicity | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara (W), forma |  |  |
| europe | lifeprint | AMARILLA |  | — |  |  |
| evacuate | lhts | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| every afternoon | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| every day | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| every monday | lhts | ROJA | Extracción, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| every month | lhts | ROJA | Solver, Contacto | contacto con la cara, forma en algunos tramos |  |  |
| every morning | lhts | ROJA | Malla o retarget | forma (W) |  |  |
| every night | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| every week | lhts | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| every year | lhts | ROJA | Malla o retarget | tamaño del recorrido (M) |  |  |
| example | lifeprint | ROJA | Extracción, Solver, Malla o retarget | forma (W), forma en algunos tramos |  |  |
| exchange | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| excited | lhts | ROJA | Extracción | dedos abiertos o cerrados |  |  |
| excuse me | lhts | ROJA | Referencia, Solver, Contacto (sigue a quien hace la seña británica (BSL); clip cortado; el rehecho empeora otra medida) | contacto entre manos, forma en algunos tramos |  |  |
| exercise | lhts | ROJA | Malla o retarget | forma (W) |  |  |
| exhausted | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| exit | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| expensive | lhts | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| expire | lhts | ROJA | Contacto | contacto con la cara (W) |  |  |
| explain | lhts | ROJA | Extracción, Solver, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos, lugar (M) |  |  |
| expression intensity | lhts, nuevo | ROJA | Referencia, Solver (habla y no hace la seña) | forma, forma en algunos tramos |  |  |
| extension cord | lifeprint | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| eye contact | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| eyes | lhts | AMARILLA |  | — |  |  |
| eyeth | lifeprint | AMARILLA |  | — |  |  |
| f | lhts | AMARILLA |  | — |  |  |
| fabric | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| face | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| facebook | lhts | AMARILLA |  | — |  |  |
| facial expression | lhts | ROJA | Referencia, Extracción, Solver, Malla o retarget (habla y no hace la seña) | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| facial tissue paper | lhts, nuevo | ROJA | Malla o retarget | forma en algunos tramos |  |  |
| fact | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| fair | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| faith | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| fall | lhts | AMARILLA |  | — |  |  |
| fall intensive | lhts | ROJA | Referencia (habla y no hace la seña; clip cortado; el rehecho empeora otra medida) | — |  |  |
| family | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara, contacto entre manos, forma (M) |  |  |
| far | lhts | ROJA | Solver | forma en algunos tramos |  |  |
| farmer | lhts | ROJA | Solver, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| fast | lhts | ROJA | Referencia, Malla o retarget (muestra otra seña) | forma en algunos tramos |  |  |
| fast food | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara, forma, tamaño del recorrido (M) |  |  |
| fasting | lifeprint | ROJA | Contacto | contacto con la cara (W) |  |  |
| father | lifeprint | AMARILLA |  | — |  |  |
| fathers day | lhts, nuevo | AMARILLA |  | — |  |  |
| favorite | lhts, nuevo | ROJA | Contacto | contacto con la cara |  |  |
| fear | lhts | ROJA | Malla o retarget | forma en algunos tramos (M) |  |  |
| feast | lhts | ROJA | Solver, Malla o retarget, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| february | lhts | AMARILLA |  | — |  | recorrido |
| federal | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| fee | lhts | ROJA | Solver, Contacto | forma, forma en algunos tramos, mano dentro del cuerpo (M) |  |  |
| feed | lhts | ROJA | Extracción, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos, tamaño del recorrido (M) |  |  |
| feel | lhts | ROJA | Malla o retarget | lugar (M) |  |  |
| feelings | lhts | ROJA | Extracción | dedos abiertos o cerrados |  |  |
| feet | lhts | ROJA | Extracción, Solver, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| fencing | lhts | ROJA | Extracción, Malla o retarget | dedos abiertos o cerrados, forma |  |  |
| ferry | lhts, nuevo | ROJA | Solver, Malla o retarget | forma en algunos tramos, tamaño del recorrido, forma (M) |  |  |
| fever | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara (M), lugar (M) |  |  |
| fiction | lhts | AMARILLA |  | — |  |  |
| field | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| fifteen | lhts | AMARILLA |  | — |  |  |
| fifteen dollars | lifeprint | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| fifty five | lifeprint | ROJA | Solver | forma en algunos tramos |  |  |
| figure skating | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| filipino | lifeprint | AMARILLA |  | — |  |  |
| find | lifeprint | ROJA | Solver | forma, forma en algunos tramos |  |  |
| fine | lhts, nuevo | AMARILLA |  | — |  |  |
| finish | lifeprint | ROJA | Solver | forma (W), forma en algunos tramos |  |  |
| finish touch | lhts | ROJA | Referencia, Solver (es una frase o una conversación) | forma en algunos tramos |  | recorrido |
| fire | lifeprint | AMARILLA |  | — |  |  |
| fire station | lhts, nuevo | AMARILLA |  | — |  |  |
| firefighter | lifeprint | AMARILLA |  | — |  |  |
| fireman | lhts | ROJA | Malla o retarget | lugar (M) |  |  |
| fireworks | lhts | ROJA | Referencia, Malla o retarget (clip cortado; el rehecho empeora otra medida) | forma en algunos tramos |  |  |
| first | lifeprint | ROJA | Extracción, Malla o retarget | dedos abiertos o cerrados, forma en algunos tramos |  |  |
| fish | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| fisherman | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| fishing | lifeprint | ROJA | Solver | forma, forma en algunos tramos |  |  |
| fit | lhts | ROJA | Solver, Contacto | contacto con la cara, forma en algunos tramos |  |  |
| five | lhts | ROJA | Malla o retarget | forma |  |  |
| flag | lhts, nuevo | ROJA | Malla o retarget | forma en algunos tramos (W) |  |  |
| flag day | lhts, nuevo | AMARILLA |  | — |  |  |
| flamingo | lhts, nuevo | ROJA | Contacto | contacto con la cara |  |  |
| flashlight | lifeprint | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| flight attendant | lhts | ROJA | Referencia, Solver (clip cortado; el rehecho empeora otra medida) | forma, forma en algunos tramos |  |  |
| flirt | lhts | ROJA | Contacto | contacto con la cara |  |  |
| flood | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| floor | lhts | ROJA | Referencia, Solver (clip cortado; el rehecho empeora otra medida) | forma, forma en algunos tramos |  |  |
| florist | lhts | ROJA | Solver, Contacto | contacto con la cara, forma, forma en algunos tramos | Distinta: forma, lugar. Las manos planas salen con dedos abiertos en distintas direcciones, y la mano no llega a la nariz. |  |
| flower | lhts | ROJA | Solver, Contacto | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| flower arrangement | lhts | ROJA | Referencia, Extracción, Solver (habla antes de la seña; clip cortado; el rehecho empeora otra medida) | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| flower shop | lhts, nuevo | ROJA | Solver, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| flowers | lhts, nuevo | ROJA | Solver, Contacto | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| flu | lhts | ROJA | Referencia, Solver (muestra la seña anterior del video) | forma, forma en algunos tramos |  |  |
| fly | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| focus | lhts, nuevo | AMARILLA |  | — |  |  |
| folder | lhts | ROJA | Malla o retarget | forma |  |  |
| follow | lhts, nuevo | AMARILLA |  | — |  |  |
| food | lhts | ROJA | Solver, Malla o retarget, Contacto | contacto con la cara (W), forma, forma en algunos tramos |  | recorrido |
| food bank | lhts | ROJA | Referencia, Solver, Contacto (habla y no hace la seña) | contacto entre manos, forma, forma en algunos tramos |  |  |
| football | lhts | ROJA | Malla o retarget | lugar (M) |  |  |
| for | lifeprint | ROJA | Malla o retarget | forma en algunos tramos |  |  |
| forest | lhts | ROJA | Contacto | mano dentro del cuerpo |  |  |
| forget | lhts | AMARILLA |  | — |  |  |
| forgetful | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| forgive | lhts | ROJA | Solver, Contacto | contacto entre manos, forma, forma en algunos tramos |  |  |
| forty | lhts | ROJA | Malla o retarget | forma en algunos tramos |  |  |
| fossil | lifeprint | ROJA | Solver, Contacto | forma en algunos tramos, mano dentro del cuerpo (M) |  |  |
| foster | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos, lugar (M) |  |  |
| four | lhts | AMARILLA |  | — |  |  |
| four dollars | lifeprint | AMARILLA |  | — |  |  |
| fourteen | lhts | ROJA | Malla o retarget | forma |  |  |
| fox | lhts | ROJA | Solver | forma en algunos tramos |  |  |
| foyer | lhts | ROJA | Solver, Contacto | contacto con la cara, forma, forma en algunos tramos |  | recorrido |
| fractions | lhts | ROJA | Malla o retarget | forma |  |  |
| frankenstein | lhts | ROJA | Malla o retarget | forma en algunos tramos |  |  |
| freak out | lifeprint | ROJA | Solver | forma, forma en algunos tramos |  |  |
| freckles | lhts | ROJA | Solver, Contacto | contacto con la cara, forma |  |  |
| free | lhts | AMARILLA |  | — |  |  |
| freedom | lhts | ROJA | Referencia, Malla o retarget (muestra la seña anterior del video) | forma en algunos tramos (M) |  | recorrido |
| freeze | lhts | AMARILLA |  | — |  |  |
| french food | lhts | AMARILLA |  | — |  |  |
| french fries | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| freshman | lhts | ROJA | Contacto | contacto con la cara, contacto entre manos |  |  |
| friday | lhts | AMARILLA |  | — |  |  |
| friend | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  | recorrido |
| friendly | lhts | ROJA | Contacto | contacto con la cara |  |  |
| friends | lhts | ROJA | Referencia (clip cortado; el rehecho empeora otra medida) | — |  |  |
| frog | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos, lugar |  | recorrido |
| from | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| front yard | lhts, nuevo | ROJA | Solver | forma (W), forma en algunos tramos |  |  |
| fruit | lifeprint | ROJA | Solver, Contacto | contacto con la cara, forma en algunos tramos, forma (M) |  |  |
| frustrated | lhts, nuevo | ROJA | Referencia, Malla o retarget (empieza con la seña anterior) | forma, forma en algunos tramos |  |  |
| full | lhts | AMARILLA |  | — |  | recorrido |
| fun | lifeprint | ROJA | Extracción, Contacto | dedos abiertos o cerrados, contacto entre manos |  |  |
| fun facts | lhts | ROJA | Referencia, Solver (habla y no hace la seña) | forma, forma en algunos tramos |  |  |
| funny | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| future | lhts | AMARILLA |  | — |  |  |
| g | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| game | lhts | ROJA | Extracción, Solver, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| game room | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| games | lhts | ROJA | Malla o retarget | forma en algunos tramos |  |  |
| garage | lhts | ROJA | Extracción | dedos abiertos o cerrados |  |  |
| gardening | lhts | ROJA | Solver, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| garlic | lifeprint | AMARILLA |  | — |  |  |
| gas station | lhts | ROJA | Extracción, Solver, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| generous | lhts, nuevo | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| geography | lhts | ROJA | Malla o retarget | forma en algunos tramos, lugar (M) |  |  |
| geometry | lhts | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| germany | lifeprint | ROJA | Malla o retarget | forma |  |  |
| get dressed | lhts | ROJA | Malla o retarget | forma (W) |  |  |
| get ready | lhts | AMARILLA |  | — |  |  |
| get together | lhts | AMARILLA |  | — |  |  |
| get up | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| getaway | lhts | ROJA | Solver | forma en algunos tramos |  |  |
| getting someones attention | lhts | ROJA | Referencia (habla y no hace la seña) | — |  |  |
| geyser | lifeprint | ROJA | Malla o retarget | forma, forma en algunos tramos (M) |  |  |
| ghost | lhts | ROJA | Solver, Contacto | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| gift | lhts, nuevo | ROJA | Extracción, Solver, Contacto | dedos abiertos o cerrados, contacto con la cara, forma, forma en algunos tramos |  |  |
| gift shop | lhts | ROJA | Referencia, Malla o retarget (clip cortado; el rehecho empeora otra medida) | forma, forma en algunos tramos |  |  |
| gifts | lhts | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| gingerbread | lhts | ROJA | Referencia (clip cortado; el rehecho empeora otra medida) | — |  |  |
| giraffe | lhts, nuevo | ROJA | Extracción, Solver, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| girl | lhts | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| girlfriend | lhts | ROJA | Solver, Malla o retarget, Contacto | contacto entre manos, forma, forma en algunos tramos |  |  |
| give | lhts | ROJA | Extracción, Solver, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| glass | lhts | ROJA | Referencia, Malla o retarget, Contacto (clip cortado; el rehecho empeora otra medida) | contacto con la cara, forma |  |  |
| glasses | lifeprint | ROJA | Solver | forma |  |  |
| glory | lhts | AMARILLA |  | — |  |  |
| gloves | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| glue | lhts | ROJA | Referencia, Malla o retarget (clip cortado; el rehecho empeora otra medida) | forma (W) |  |  |
| go | lifeprint | ROJA | Malla o retarget | forma |  |  |
| goal | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| goat | lifeprint | ROJA | Malla o retarget, Contacto | contacto con la cara, forma (M), lugar (M) |  |  |
| goatee | lhts | ROJA | Solver, Contacto | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| god | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| god bless america | lhts, nuevo | ROJA | Solver, Contacto | contacto con la cara, forma en algunos tramos |  |  |
| gold | lifeprint | ROJA | Extracción | dedos abiertos o cerrados |  |  |
| golf | lifeprint | ROJA | Solver, Malla o retarget, Contacto | contacto entre manos, forma, forma en algunos tramos |  |  |
| good | lifeprint | ROJA | Contacto | contacto con la cara |  |  |
| good afternoon | lhts | ROJA | Referencia, Malla o retarget, Contacto (sigue a quien hace la seña británica (BSL)) | contacto con la cara, forma |  |  |
| good bye | lhts | AMARILLA |  | — |  |  |
| good friday | lhts, nuevo | ROJA | Contacto | contacto con la cara |  |  |
| good morning | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| good night | lhts | ROJA | Referencia, Solver, Contacto (sigue a quien hace la seña británica (BSL)) | contacto con la cara, forma |  |  |
| goodbye | lhts | ROJA | Malla o retarget | tamaño del recorrido (W) |  |  |
| goofy | lhts, nuevo | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| google | lhts, nuevo | ROJA | Referencia, Contacto (muestra otra seña) | contacto con la cara |  |  |
| goose | lifeprint | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| gorilla | lhts | AMARILLA |  | — |  |  |
| government | lhts | AMARILLA |  | — |  |  |
| grace | lhts | AMARILLA |  | — |  |  |
| graduate | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos, tamaño del recorrido (M) |  |  |
| graduation cap | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| graduation gown | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| graduation tassel | lhts | AMARILLA |  | — |  |  |
| gram | lifeprint | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| grandchildren | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| granddaughter | lhts | ROJA | Referencia, Solver, Malla o retarget, Contacto (clip cortado; el rehecho empeora otra medida) | contacto con la cara, forma en algunos tramos (W), forma (M) |  |  |
| grandfather | lhts | AMARILLA |  | — |  |  |
| grandma | lhts | ROJA | Contacto | contacto con la cara (W) |  |  |
| grandmother | lhts | AMARILLA |  | — |  |  |
| grandpa | lhts, nuevo | AMARILLA |  | — |  |  |
| grandparents day | lhts, nuevo | AMARILLA |  | — |  |  |
| grandson | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| grapes | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara (W), lugar (M) |  |  |
| grass | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara, lugar (M) |  |  |
| grateful | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara, tamaño del recorrido (M) |  |  |
| grave | lhts | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| gravy | lhts | ROJA | Extracción | dedos abiertos o cerrados |  |  |
| gray | lhts | ROJA | Contacto | contacto entre manos |  |  |
| greasy | lhts | AMARILLA |  | — |  |  |
| great | lifeprint | ROJA | Solver | forma en algunos tramos |  |  |
| great grandma | lifeprint | ROJA | Contacto | contacto con la cara |  |  |
| great grandpa | lifeprint | AMARILLA |  | — |  |  |
| greater than | lhts | ROJA | Contacto | contacto entre manos |  |  |
| greece | lifeprint | ROJA | Contacto | contacto entre manos |  |  |
| green | lifeprint | ROJA | Malla o retarget | forma |  |  |
| grey | lhts | ROJA | Malla o retarget, Contacto | contacto entre manos, tamaño del recorrido |  |  |
| grief | lhts, nuevo | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| grocery store | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| gross | lhts | AMARILLA |  | — |  |  |
| grouchy | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara, forma |  |  |
| group rates | lhts | ROJA | Referencia, Solver (habla y no hace la seña) | forma, forma en algunos tramos |  |  |
| grow up | lifeprint | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| growth | lhts | ROJA | Solver, Malla o retarget, Contacto | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| guide | lhts | ROJA | Extracción, Contacto | dedos abiertos o cerrados, contacto entre manos |  |  |
| guilty | lhts | AMARILLA |  | — |  | recorrido |
| gullible | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| gum | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara, tamaño del recorrido (M) |  |  |
| gym | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| gymnastics | lhts | ROJA | Contacto | contacto con la cara |  |  |
| h | lhts | ROJA | Malla o retarget | forma |  |  |
| habit | lhts, nuevo | ROJA | Solver, Malla o retarget, Contacto | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| hail | lhts | ROJA | Solver | forma en algunos tramos |  |  |
| hair | lifeprint | AMARILLA |  | — |  |  |
| hair dryer | lifeprint | ROJA | Malla o retarget | forma |  |  |
| half | lifeprint | ROJA | Solver | forma, forma en algunos tramos |  |  |
| halftime | lhts, nuevo | ROJA | Solver, Malla o retarget, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| halftime show | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| hallelujah | lhts, nuevo | AMARILLA |  | — |  |  |
| halloween | lhts, nuevo | ROJA | Contacto | contacto con la cara |  |  |
| hallway | lhts, nuevo | AMARILLA |  | — |  |  |
| hamburger | lhts | ROJA | Referencia, Solver, Malla o retarget (muestra otra seña) | forma, forma en algunos tramos |  |  |
| hamster | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| handsome | lifeprint | AMARILLA |  | — |  |  |
| hang out | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| hanukkah | lhts | ROJA | Contacto | contacto con la cara, contacto entre manos |  |  |
| happy | lifeprint | AMARILLA |  | — |  |  |
| happy birthday song | lhts | ROJA | Referencia, Solver (habla y no hace la seña) | forma, forma en algunos tramos |  |  |
| happy easter | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| happy independence day | lhts, nuevo | AMARILLA |  | — |  |  |
| happy mothers day | lhts | ROJA | Referencia (clip cortado; el rehecho empeora otra medida) | — |  |  |
| happy new year | lhts | ROJA | Malla o retarget | forma, forma en algunos tramos (M) |  |  |
| happy valentines day | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| hard | lhts | ROJA | Malla o retarget | forma |  |  |
| hard nosed | lhts, nuevo | ROJA | Referencia, Malla o retarget, Contacto (es una frase o una conversación) | contacto con la cara, forma, forma en algunos tramos (W) |  |  |
| harp | lifeprint | ROJA | Extracción, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| hashtag | lhts | ROJA | Malla o retarget | forma (W) |  | recorrido |
| hat | lhts | AMARILLA |  | — |  |  |
| haunted house | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| have | lifeprint | ROJA | Extracción, Malla o retarget | dedos abiertos o cerrados, forma en algunos tramos |  |  |
| hawaii | lifeprint | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| head | lhts | AMARILLA |  | — |  |  |
| heal | lhts | AMARILLA |  | — |  | recorrido |
| health | lhts | AMARILLA |  | — |  |  |
| healthy | lhts | AMARILLA |  | — |  |  |
| hearing | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara, forma |  |  |
| hearing aid | lhts | ROJA | Malla o retarget | forma |  |  |
| heart | lhts | ROJA | Malla o retarget | lugar (M) |  |  |
| heaven | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| hedgehog | lhts | AMARILLA |  | — |  |  |
| helicopter | lifeprint | AMARILLA |  | — |  |  |
| hell | lifeprint | ROJA | Malla o retarget | forma, forma en algunos tramos (M) |  |  |
| hello | lhts | AMARILLA |  | — |  |  |
| help | lifeprint | AMARILLA |  | — |  |  |
| helpful | lhts | ROJA | Referencia, Extracción, Solver (clip cortado; el rehecho empeora otra medida) | forma, forma en algunos tramos |  |  |
| hey santa | lhts | ROJA | Referencia, Solver (es una frase o una conversación) | forma, forma en algunos tramos |  |  |
| hi | lhts | AMARILLA |  | — |  |  |
| hide | lifeprint | ROJA | Malla o retarget | forma en algunos tramos |  |  |
| high | lhts | AMARILLA |  | — |  |  |
| high heels | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| high school | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| highlighter | lhts | ROJA | Referencia, Solver (habla y no hace la seña) | forma, forma en algunos tramos |  |  |
| highway | lhts, nuevo | ROJA | Solver, Contacto | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| hike | lhts | ROJA | Referencia, Malla o retarget (muestra otra seña) | forma |  |  |
| hiking | lhts | ROJA | Solver | forma en algunos tramos |  |  |
| hippo | lhts | ROJA | Contacto | contacto con la cara |  |  |
| hippopotamus | lhts | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| hispanic | lhts, nuevo | ROJA | Malla o retarget | forma en algunos tramos |  |  |
| hit | lhts | ROJA | Malla o retarget | forma |  |  |
| hobby | lhts | ROJA | Solver, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| hockey | lhts | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| holiday | lhts | AMARILLA |  | — |  |  |
| holy | lhts | ROJA | Solver | forma en algunos tramos |  |  |
| holy spirit | lhts | ROJA | Referencia, Solver (clip cortado; el rehecho empeora otra medida) | forma, forma en algunos tramos |  |  |
| home | lifeprint | ROJA | Extracción | dedos abiertos o cerrados |  |  |
| homework | lhts, nuevo | ROJA | Solver, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| honest | lhts | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| honey | lhts | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma |  |  |
| honor | lhts | ROJA | Referencia, Solver (muestra la seña anterior del video) | forma, forma en algunos tramos |  |  |
| hoodie | lhts | ROJA | Solver, Malla o retarget | forma (W), forma en algunos tramos |  |  |
| hook up | lifeprint | ROJA | Malla o retarget | forma en algunos tramos |  |  |
| hopeful | lhts, nuevo | AMARILLA |  | — |  |  |
| hormones | lifeprint | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| horse | lifeprint | AMARILLA |  | — |  |  |
| horseback riding | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| hospice | lifeprint | AMARILLA |  | — |  |  |
| hospital | lifeprint | AMARILLA |  | — |  |  |
| hostel | lifeprint | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| hot | lifeprint | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| hot chocolate | lhts, nuevo | ROJA | Solver, Contacto | contacto con la cara (W), forma en algunos tramos |  |  |
| hot dog | lhts | ROJA | Referencia, Solver, Contacto (muestra otra seña) | contacto con la cara (W), forma en algunos tramos |  | recorrido |
| hotdog | lifeprint | ROJA | Solver, Contacto | dedos abiertos o cerrados, contacto entre manos, forma, forma en algunos tramos |  |  |
| hotel | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  | recorrido |
| hour | lhts | ROJA | Contacto | contacto con la cara (W), contacto entre manos |  |  |
| house | lifeprint | ROJA | Solver, Malla o retarget, Contacto | contacto entre manos, forma, forma en algunos tramos |  |  |
| how | lifeprint | AMARILLA |  | — |  | recorrido |
| hug | lhts | ROJA | Malla o retarget | forma en algunos tramos |  |  |
| human resources | lhts, nuevo | AMARILLA |  | — |  |  |
| humble | lhts, nuevo | AMARILLA |  | — |  |  |
| hungry | lhts | ROJA | Referencia, Extracción (clip cortado; el rehecho empeora otra medida) | dedos abiertos o cerrados |  |  |
| hunt | lhts, nuevo | ROJA | Contacto | contacto con la cara |  |  |
| hunting | lifeprint | AMARILLA |  | — |  |  |
| hurricane | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| hurt | lifeprint | ROJA | Malla o retarget | desfase |  | recorrido |
| husband | lhts, nuevo | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma en algunos tramos |  |  |
| hyper | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| i | lhts | ROJA | Solver, Malla o retarget | forma en algunos tramos, lugar (M) |  |  |
| i am excited | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| i love pineapple | lhts | ROJA | Solver, Contacto | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| i need help | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| i need water | lhts | ROJA | Malla o retarget | forma en algunos tramos |  |  |
| i workout sometimes | lhts | ROJA | Referencia, Solver (habla y no hace la seña) | forma, forma en algunos tramos |  |  |
| ice | lhts | ROJA | Solver | forma, forma en algunos tramos |  | recorrido |
| ice cream | lhts | ROJA | Referencia, Solver (muestra otra seña) | forma, forma en algunos tramos |  |  |
| ice skate | lhts | ROJA | Extracción, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| ice skating | lhts | ROJA | Extracción, Malla o retarget | dedos abiertos o cerrados, forma |  |  |
| id | lhts | ROJA | Solver | forma en algunos tramos |  |  |
| idea | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| if | lifeprint | ROJA | Contacto | contacto con la cara |  |  |
| ignore | lifeprint | ROJA | Solver, Contacto | contacto con la cara, forma en algunos tramos |  |  |
| important | lifeprint | ROJA | Solver, Contacto | contacto entre manos, forma, forma en algunos tramos |  |  |
| improve | lhts | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| incense | lifeprint | ROJA | Contacto | contacto con la cara |  |  |
| increase finger dexterity | lhts | ROJA | Referencia, Solver, Malla o retarget, Contacto (habla y no hace la seña) | mano dentro del cuerpo, forma, forma en algunos tramos |  |  |
| independent | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| index cards | lhts | ROJA | Referencia (clip cortado; el rehecho empeora otra medida) | — |  |  |
| indian | lhts | ROJA | Solver | forma |  |  |
| indian food | lhts, nuevo | ROJA | Referencia, Solver (habla antes de la seña) | forma, forma en algunos tramos |  |  |
| infection | lhts | ROJA | Solver | forma en algunos tramos |  |  |
| infinity | lifeprint | ROJA | Malla o retarget | forma |  |  |
| insecure | lhts, nuevo | ROJA | Malla o retarget, Contacto | mano dentro del cuerpo, forma, forma en algunos tramos, tamaño del recorrido (M) |  |  |
| inside out | lifeprint | ROJA | Solver, Contacto | contacto entre manos, forma, forma en algunos tramos |  |  |
| instagram | lhts | AMARILLA |  | — |  |  |
| instructions | lhts, nuevo | ROJA | Referencia, Solver, Malla o retarget (habla y no hace la seña) | forma, forma en algunos tramos |  |  |
| insult | lifeprint | ROJA | Solver | forma, forma en algunos tramos |  |  |
| insurance | lifeprint | ROJA | Solver | forma, forma en algunos tramos |  |  |
| internet | lhts | ROJA | Contacto | contacto con la cara |  |  |
| intersection | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara, contacto entre manos, forma |  |  |
| invite | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| iowa | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara (W), forma |  |  |
| ipad | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| iphone | lhts | ROJA | Solver | forma en algunos tramos |  |  |
| ireland | lifeprint | ROJA | Extracción, Malla o retarget | dedos abiertos o cerrados, forma (M) |  |  |
| italian food | lhts, nuevo | ROJA | Referencia, Solver (habla y no hace la seña) | forma, forma en algunos tramos |  |  |
| iv | lhts | ROJA | Solver, Contacto | contacto con la cara (W), forma en algunos tramos |  |  |
| ix this | lifeprint | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| j | lhts, nuevo | ROJA | Malla o retarget | forma |  |  |
| jack o lantern | lhts, nuevo | ROJA | Solver, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| jacket | lhts | ROJA | Contacto | mano dentro del cuerpo |  |  |
| janitor | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| january | lhts | ROJA | Solver, Malla o retarget, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| japan | lifeprint | ROJA | Extracción, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| jealous | lhts | ROJA | Contacto | contacto con la cara |  |  |
| jeans | lhts | ROJA | Referencia, Solver (habla y no hace la seña) | forma, forma en algunos tramos |  | recorrido |
| jellyfish | lhts | ROJA | Solver, Contacto | contacto con la cara, forma |  |  |
| jesus | lhts | ROJA | Referencia, Extracción, Solver, Contacto (habla y no hace la seña) | dedos abiertos o cerrados, mano dentro del cuerpo, forma, forma en algunos tramos |  |  |
| jewelry | lhts | ROJA | Referencia, Solver (habla y no hace la seña) | forma, forma en algunos tramos |  |  |
| jfk | lhts | ROJA | Solver, Malla o retarget, Contacto | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| jingle bells | lhts | ROJA | Solver | forma en algunos tramos |  |  |
| jog | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| joggers | lhts | ROJA | Referencia, Malla o retarget (muestra la seña anterior del video) | forma, forma en algunos tramos |  |  |
| journalism | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| journalist | lhts | ROJA | Solver | forma (W), forma en algunos tramos |  |  |
| jr high school | lhts, nuevo | ROJA | Malla o retarget, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| judge | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| judo | lhts | AMARILLA |  | — |  |  |
| juice | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara, forma |  |  |
| july | lhts | AMARILLA |  | — |  |  |
| june | lhts | ROJA | Malla o retarget | forma en algunos tramos |  |  |
| jungle | lhts | ROJA | Referencia (clip cortado, sin pausa en 8 s) | — |  |  |
| junior | lifeprint | ROJA | Malla o retarget | forma en algunos tramos |  |  |
| just happened | lhts | AMARILLA |  | — |  |  |
| k | lhts, nuevo | ROJA | Malla o retarget | forma |  |  |
| karate | lhts | ROJA | Contacto | contacto con la cara (W) |  |  |
| karen | lhts | ROJA | Referencia (clip cortado; el rehecho empeora otra medida) | — |  |  |
| kate | lhts | ROJA | Malla o retarget | forma |  | recorrido |
| kayaking | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| ketchup | lhts | ROJA | Extracción, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| key | lhts | ROJA | Solver, Contacto | contacto entre manos, forma, forma en algunos tramos |  |  |
| kickoff | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara, forma en algunos tramos, tamaño del recorrido (M) |  |  |
| kind | lhts | ROJA | Malla o retarget | forma |  |  |
| kindergarten | lhts | AMARILLA |  | — |  |  |
| king | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| kiss | lifeprint | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| kitchen | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| knife | lifeprint | ROJA | Extracción, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| knit | lhts | ROJA | Malla o retarget | forma, tamaño del recorrido (M) |  |  |
| know | lhts | AMARILLA |  | — |  |  |
| know that | lifeprint | ROJA | Solver | forma |  |  |
| kwanzaa | lhts | AMARILLA |  | — |  |  |
| l | lhts | AMARILLA |  | — |  |  |
| lab | lhts | ROJA | Referencia (muestra la seña anterior del video) | — |  |  |
| labor day | lhts, nuevo | ROJA | Solver | forma en algunos tramos |  |  |
| lace | lhts | AMARILLA |  | — |  |  |
| lacrosse | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| ladybug | lifeprint | ROJA | Solver, Contacto | dedos abiertos o cerrados, contacto con la cara |  |  |
| lake | lhts | ROJA | Referencia, Solver (muestra otra seña) | forma |  | recorrido |
| lamb | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| land | lhts, nuevo | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| lane | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| language | lifeprint | ROJA | Solver | forma, forma en algunos tramos |  |  |
| laptop | lhts | ROJA | Solver, Malla o retarget, Contacto | contacto entre manos, forma, forma en algunos tramos |  |  |
| large | lhts | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| lasik | lifeprint | AMARILLA |  | — |  |  |
| last year | lhts | AMARILLA |  | — |  |  |
| late | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| later | lifeprint | ROJA | Extracción, Solver, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| laugh | lhts | ROJA | Referencia, Solver (clip cortado, sin pausa en 8 s) | forma, forma en algunos tramos |  |  |
| laundry | lhts | AMARILLA |  | — |  |  |
| laundry room | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| law | lhts | ROJA | Contacto | contacto entre manos |  |  |
| lawyer | lhts | ROJA | Solver | forma en algunos tramos |  |  |
| lazy | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos, tamaño del recorrido (M) |  |  |
| lbj | lhts | ROJA | Referencia, Solver, Malla o retarget (muestra la seña anterior del video) | forma, forma en algunos tramos |  |  |
| leaf | lhts, nuevo | ROJA | Extracción, Solver, Contacto | dedos abiertos o cerrados, contacto con la cara, forma, forma en algunos tramos |  |  |
| leap year | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara (W), forma, forma en algunos tramos, tamaño del recorrido (M) |  |  |
| learn | lifeprint | ROJA | Solver, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| learning asl structure | lhts | ROJA | Referencia, Solver, Contacto (habla y no hace la seña; clip cortado; el rehecho empeora otra medida) | contacto entre manos (W), forma, forma en algunos tramos |  |  |
| leather | lhts | ROJA | Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| leave | lhts | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| leggings | lhts | ROJA | Referencia, Solver (habla y no hace la seña) | forma, forma en algunos tramos |  |  |
| legs | lhts | ROJA | Solver, Contacto | mano dentro del cuerpo, forma, forma en algunos tramos |  |  |
| lemon | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| lemonade | lhts | ROJA | Solver, Malla o retarget, Contacto | contacto con la cara (W), forma en algunos tramos, tamaño del recorrido (M) |  |  |
| less | lhts | AMARILLA |  | — |  |  |
| less than | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara (W), contacto entre manos, forma (W), forma en algunos tramos, tamaño del recorrido (M) |  |  |
| lets get started | lhts | ROJA | Solver, Contacto | contacto con la cara, contacto entre manos, forma en algunos tramos (W) |  |  |
| lettuce | lhts | AMARILLA |  | — |  |  |
| liberal | lifeprint | ROJA | Solver, Malla o retarget, Contacto | mano dentro del cuerpo, forma, forma en algunos tramos, tamaño del recorrido |  |  |
| liberty | lhts | ROJA | Solver, Contacto | contacto con la cara, forma en algunos tramos (W) |  |  |
| librarian | lhts | ROJA | Referencia, Solver (clip cortado; el rehecho empeora otra medida) | forma en algunos tramos |  |  |
| library | lhts | AMARILLA |  | — |  |  |
| license | lhts | AMARILLA |  | — |  |  |
| lie | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| light | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| lightning | lhts, nuevo | ROJA | Solver, Malla o retarget, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| lights | lhts, nuevo | ROJA | Contacto | contacto con la cara |  |  |
| like | lifeprint | AMARILLA |  | — |  | recorrido |
| lincoln | lhts | ROJA | Referencia (muestra la seña anterior del video) | — |  |  |
| line | lhts | ROJA | Referencia, Solver, Contacto (clip cortado; el rehecho empeora otra medida) | contacto con la cara, forma en algunos tramos |  |  |
| line up | lhts | ROJA | Contacto | contacto con la cara, contacto entre manos |  |  |
| lion | lhts | ROJA | Extracción, Malla o retarget | tamaño del recorrido (M) |  |  |
| liquid | lifeprint | ROJA | Extracción, Malla o retarget, Contacto | dedos abiertos o cerrados, contacto entre manos, forma, forma en algunos tramos |  |  |
| listen | lhts, nuevo | AMARILLA |  | — |  |  |
| live | lifeprint | AMARILLA |  | — |  |  |
| live chats | lhts | ROJA | Referencia, Solver (habla y no hace la seña) | forma, forma en algunos tramos |  |  |
| live interpreter | lifeprint | ROJA | Solver | forma, forma en algunos tramos |  |  |
| living room | lhts | ROJA | Referencia, Solver, Contacto (clip cortado; el rehecho empeora otra medida) | contacto entre manos, forma en algunos tramos |  |  |
| lizard | lhts | ROJA | Referencia, Extracción, Solver (habla y no hace la seña) | forma, forma en algunos tramos |  |  |
| llama | lhts | ROJA | Solver | forma en algunos tramos, tamaño del recorrido |  |  |
| loan | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| lobster | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| lollipop | lifeprint | ROJA | Malla o retarget, Contacto | contacto con la cara, tamaño del recorrido (M) |  |  |
| lonely | lifeprint | AMARILLA |  | — |  |  |
| long | lhts | ROJA | Malla o retarget | forma, forma en algunos tramos (M) |  |  |
| long hair | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| long sleeves | lhts | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| look | lhts | AMARILLA |  | — |  |  |
| look like | lhts | AMARILLA |  | — |  |  |
| lord | lhts | ROJA | Solver, Malla o retarget | forma en algunos tramos, lugar (M) |  |  |
| lose | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| losing | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| lost | lifeprint | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| lotion | lifeprint | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| love | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| low | lhts | AMARILLA |  | — |  |  |
| loyal | lhts | ROJA | Malla o retarget | forma en algunos tramos | Distinta: forma. En el video solo están estirados el índice y el pulgar; en el avatar los otros tres quedan a medio abrir. |  |
| lunch | lifeprint | AMARILLA |  | — |  |  |
| lunchbox | lhts, nuevo | ROJA | Solver, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| lungs | lifeprint | AMARILLA |  | — |  |  |
| m | lhts | ROJA | Referencia, Solver (habla y no hace la seña) | forma en algunos tramos |  | recorrido |
| machine cl | lifeprint | ROJA | Contacto | contacto con la cara, contacto entre manos |  |  |
| mad | lhts | ROJA | Referencia (muestra la seña anterior del video) | — |  | recorrido |
| magazine | lhts | ROJA | Malla o retarget, Contacto | contacto entre manos, tamaño del recorrido (M), lugar (M) |  |  |
| magic | lhts | AMARILLA |  | — |  |  |
| mail | lhts | ROJA | Malla o retarget | forma en algunos tramos (W) |  |  |
| maine | lifeprint | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| mainstream | lhts, nuevo | ROJA | Solver, Malla o retarget, Contacto | contacto con la cara, forma, forma en algunos tramos, lugar (M) |  |  |
| major | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| make | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos, lugar (M) |  |  |
| makeup | lhts | ROJA | Solver, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| mall | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara (W), forma |  |  |
| mammoth | lifeprint | ROJA | Extracción, Contacto | dedos abiertos o cerrados, contacto con la cara |  |  |
| man | lifeprint | AMARILLA |  | — |  |  |
| manager | lhts | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| mango | lhts | ROJA | Contacto | contacto con la cara |  |  |
| many | lifeprint | ROJA | Extracción, Malla o retarget | dedos abiertos o cerrados, forma |  |  |
| map | lhts, nuevo | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| marathon | lhts | ROJA | Malla o retarget | forma, forma en algunos tramos |  | recorrido |
| march | lhts | ROJA | Malla o retarget | forma |  | recorrido |
| markers | lhts | ROJA | Malla o retarget | forma |  |  |
| married | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| mash | lifeprint | ROJA | Solver | forma, forma en algunos tramos |  |  |
| mask | lifeprint | AMARILLA |  | — |  |  |
| masters degree | lhts | ROJA | Solver, Malla o retarget | forma (W), forma en algunos tramos |  |  |
| match | lhts | ROJA | Malla o retarget | forma |  |  |
| math | lhts | ROJA | Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| mathematician | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| may | lhts | ROJA | Contacto | contacto con la cara |  | recorrido |
| maybe | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| maybe well see | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| mayor | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara (W), forma |  | recorrido |
| me | lhts | ROJA | Malla o retarget | forma en algunos tramos |  |  |
| mean | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| meat | lifeprint | AMARILLA |  | — |  |  |
| mechanic | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| medal | lhts, nuevo | ROJA | Referencia, Solver (habla y no hace la seña) | forma (W) |  |  |
| medical | lhts, nuevo | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| medical assistant | lhts, nuevo | ROJA | Solver | forma en algunos tramos |  |  |
| medicine | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| medium | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara (W), forma |  |  |
| meet | lhts | ROJA | Contacto | contacto con la cara |  |  |
| melon | lhts | ROJA | Solver, Contacto | contacto con la cara, forma |  |  |
| memorial day | lhts, nuevo | ROJA | Malla o retarget, Contacto | contacto con la cara (W), forma en algunos tramos |  |  |
| mental health | lhts | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| meow | lifeprint | ROJA | Extracción, Solver, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| meredith | lhts | ROJA | Referencia (clip cortado; el rehecho empeora otra medida) | — |  | recorrido |
| merry christmas | lhts, nuevo | ROJA | Malla o retarget | forma en algunos tramos (M) |  |  |
| metathesis | lifeprint | ROJA | Extracción, Malla o retarget | dedos abiertos o cerrados, forma |  |  |
| meteorologist | lhts | ROJA | Referencia, Solver (habla y no hace la seña) | forma, forma en algunos tramos |  |  |
| mexican | lhts | AMARILLA |  | — |  |  |
| mexican food | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| mickey mouse | lhts, nuevo | AMARILLA |  | — |  |  |
| microsoft | lhts | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| microwave | lifeprint | ROJA | Extracción, Malla o retarget | dedos abiertos o cerrados, forma | Se conservan índice y medio estirados; las manos quedan más separadas entre sí. |  |
| middle school | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| midnight | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| military ranks | lhts | ROJA | Referencia, Extracción, Solver (habla y no hace la seña) | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| milk | lifeprint | ROJA | Malla o retarget | forma |  |  |
| milkshake | lhts, nuevo | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| million | lifeprint | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| minor | lifeprint | ROJA | Solver | forma, forma en algunos tramos |  |  |
| minute | lhts | ROJA | Contacto | contacto con la cara |  | recorrido |
| miracle | lhts | ROJA | Referencia, Malla o retarget, Contacto (clip cortado; el rehecho empeora otra medida) | contacto con la cara (W), forma en algunos tramos |  |  |
| mischievous | lhts | ROJA | Solver | forma en algunos tramos |  |  |
| mistletoe | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| mix | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| mom | lhts | AMARILLA |  | — |  |  |
| monday | lhts | ROJA | Malla o retarget | forma |  |  |
| money | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| mongolia | lifeprint | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| monkey | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| monster | lhts | AMARILLA |  | — |  |  |
| montana | lifeprint | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| month | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara, forma |  |  |
| moon | lifeprint | ROJA | Extracción, Solver, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| mop | lhts | ROJA | Solver, Contacto | forma, forma en algunos tramos, mano dentro del cuerpo (M) |  |  |
| more | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos, lugar (M) |  |  |
| more soup please | lhts | ROJA | Malla o retarget, Contacto | contacto entre manos, forma en algunos tramos (M) |  |  |
| more tips | lhts | ROJA | Referencia, Solver (habla y no hace la seña) | forma, forma en algunos tramos |  |  |
| morning | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| mosque | lifeprint | ROJA | Malla o retarget | forma |  |  |
| mosquito | lifeprint | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| mother | lifeprint | ROJA | Malla o retarget, Contacto | contacto con la cara, lugar (M) |  | recorrido |
| mothers day | lhts, nuevo | AMARILLA |  | — |  |  |
| motivated | lhts, nuevo | ROJA | Referencia, Solver (empieza con la seña anterior) | forma, forma en algunos tramos |  |  |
| motor mouth | lhts | ROJA | Referencia, Solver (es una frase o una conversación) | forma, forma en algunos tramos, tamaño del recorrido |  |  |
| motorcycle | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| mountain | lhts | ROJA | Referencia, Solver, Malla o retarget (muestra otra seña) | forma, forma en algunos tramos |  |  |
| mountain climbing | lhts | AMARILLA |  | — |  |  |
| mouse | lhts, nuevo | ROJA | Solver, Contacto | contacto con la cara, forma en algunos tramos |  |  |
| mouth | lhts | ROJA | Contacto | contacto con la cara |  |  |
| mouth morphemes | lhts, nuevo | ROJA | Referencia, Solver (habla y no hace la seña) | forma, forma en algunos tramos |  |  |
| move | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| movie | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| movie theater | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| mow | lifeprint | ROJA | Extracción, Malla o retarget | dedos abiertos o cerrados, forma |  |  |
| multiply | lhts | ROJA | Extracción, Malla o retarget | forma |  |  |
| mummy | lhts | ROJA | Extracción, Solver | forma, forma en algunos tramos |  |  |
| museum | lhts | ROJA | Solver, Contacto | dedos abiertos o cerrados, contacto entre manos, forma, forma en algunos tramos |  |  |
| music | lhts, nuevo | AMARILLA |  | — |  |  |
| muslim | lifeprint | ROJA | Malla o retarget | forma |  | recorrido |
| mustache | lhts | ROJA | Solver, Malla o retarget, Contacto | contacto con la cara, forma, forma en algunos tramos, tamaño del recorrido (M) |  |  |
| my | lifeprint | AMARILLA |  | — |  | forma y recorrido |
| n | lhts | ROJA | Malla o retarget | forma, forma en algunos tramos |  | recorrido |
| naked | lifeprint | ROJA | Malla o retarget | forma en algunos tramos (W) |  |  |
| name | lifeprint | ROJA | Malla o retarget, Contacto | contacto entre manos, forma en algunos tramos |  | recorrido |
| nation | lhts, nuevo | ROJA | Solver, Contacto | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| national guard | lhts, nuevo | ROJA | Referencia, Solver (habla antes de la seña) | forma, forma en algunos tramos |  |  |
| native american | lhts | AMARILLA |  | — |  |  |
| nativity | lhts | ROJA | Malla o retarget, Contacto | contacto entre manos, forma, forma en algunos tramos (W) |  |  |
| nauseous | lhts | ROJA | Contacto | mano dentro del cuerpo (M) |  |  |
| navy | lifeprint | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| need | lhts | ROJA | Solver, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| negative thinking | lhts, nuevo | AMARILLA |  | — |  |  |
| neighborhood | lhts, nuevo | AMARILLA |  | — |  |  |
| nephew | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| nervous | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  | recorrido |
| neutral | lhts | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| never | lhts | ROJA | Referencia, Solver (muestra la seña anterior del video) | forma, forma en algunos tramos |  |  |
| new year | lhts | ROJA | Referencia, Malla o retarget (clip cortado; el rehecho empeora otra medida) | forma en algunos tramos |  |  |
| new years | lhts, nuevo | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| newspaper | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos, tamaño del recorrido (M) |  |  |
| next month | lhts | ROJA | Solver, Contacto | contacto con la cara, forma en algunos tramos |  |  |
| next year | lhts | ROJA | Solver, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| nice | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| niece | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| night | lhts | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| nike | lhts | ROJA | Malla o retarget | forma en algunos tramos, tamaño del recorrido (M) |  |  |
| nine | lhts | AMARILLA |  | — |  |  |
| nine dollars | lifeprint | ROJA | Solver | forma, forma en algunos tramos |  |  |
| nineteen | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| ninety | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| nixon | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos, lugar (M) |  |  |
| no | lhts | AMARILLA |  | — |  |  |
| non fiction | lhts | ROJA | Referencia (muestra la seña anterior del video) | — |  |  |
| none | lifeprint | ROJA | Extracción | dedos abiertos o cerrados |  |  |
| noon | lhts | AMARILLA |  | — |  |  |
| north pole | lhts | ROJA | Solver, Malla o retarget, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| northeast | lifeprint | ROJA | Extracción | dedos abiertos o cerrados |  |  |
| northwest | lifeprint | ROJA | Malla o retarget, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| nose | lhts | ROJA | Contacto | contacto con la cara |  |  |
| nosy | lhts | ROJA | Extracción, Solver, Contacto | dedos abiertos o cerrados, contacto con la cara, forma en algunos tramos |  |  |
| not | lifeprint | AMARILLA |  | — |  | forma y recorrido |
| not me | lhts | AMARILLA |  | — |  |  |
| notebook | lhts | ROJA | Malla o retarget | lugar (M) |  |  |
| nothing | lhts | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| november | lhts | ROJA | Malla o retarget | forma |  | recorrido |
| now | lifeprint | ROJA | Extracción | dedos abiertos o cerrados |  |  |
| number | lhts | ROJA | Solver, Malla o retarget, Contacto | contacto con la cara (W), forma, forma en algunos tramos, lugar (M) |  |  |
| nurse | lifeprint | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| o | lhts | ROJA | Malla o retarget | forma en algunos tramos, lugar (M) |  | recorrido |
| obama | lhts | ROJA | Contacto | contacto con la cara |  |  |
| occupational therapist | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| ocean | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| october | lhts | ROJA | Malla o retarget | forma, forma en algunos tramos |  | recorrido |
| octopus | lhts, nuevo | ROJA | Solver, Contacto | contacto entre manos, forma, forma en algunos tramos |  |  |
| offense | lhts, nuevo | ROJA | Extracción, Solver, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| office | lhts | ROJA | Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| oh i see | lhts, nuevo | AMARILLA |  | — |  |  |
| okay | lhts | ROJA | Solver, Malla o retarget, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| oklahoma | lhts, nuevo | ROJA | Malla o retarget, Contacto | contacto con la cara (W), forma |  | recorrido |
| old | lhts | ROJA | Malla o retarget | forma |  |  |
| olympics | lhts | ROJA | Referencia, Solver, Contacto (clip cortado, sin pausa en 8 s) | contacto con la cara (W), contacto entre manos, forma en algunos tramos |  |  |
| on | lifeprint | AMARILLA |  | — |  |  |
| one | lhts | ROJA | Malla o retarget | forma en algunos tramos |  |  |
| one day | lhts | ROJA | Extracción, Malla o retarget | forma |  |  |
| one hundred | lhts | ROJA | Contacto | contacto con la cara (W) |  |  |
| one hundred dollars | lifeprint | ROJA | Extracción | dedos abiertos o cerrados |  |  |
| onion | lhts | ROJA | Malla o retarget | forma en algunos tramos |  |  |
| opinion | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| optometrist | lhts | ROJA | Referencia, Solver (clip cortado; el rehecho empeora otra medida) | forma en algunos tramos |  |  |
| oral | lhts | ROJA | Referencia, Malla o retarget, Contacto (clip cortado; el rehecho empeora otra medida) | contacto con la cara, forma, tamaño del recorrido (M) |  |  |
| orange | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara, forma, mano dentro del cuerpo (M), forma en algunos tramos (M) |  | recorrido |
| order | lhts | ROJA | Referencia, Solver, Malla o retarget, Contacto (clip cortado; el rehecho empeora otra medida) | contacto con la cara, forma, forma en algunos tramos |  |  |
| oregon | lifeprint | AMARILLA |  | — |  |  |
| organize | lhts | ROJA | Solver | forma en algunos tramos |  |  |
| ornament | lhts | ROJA | Referencia, Solver (habla y no hace la seña) | forma, forma en algunos tramos |  |  |
| ornaments | lhts | ROJA | Extracción, Solver, Contacto | dedos abiertos o cerrados, contacto entre manos, forma, forma en algunos tramos |  |  |
| orthodox | lifeprint | AMARILLA |  | — |  |  |
| outgoing | lhts | ROJA | Solver | forma en algunos tramos |  |  |
| outside | lifeprint | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| overalls | lhts | AMARILLA |  | — |  | recorrido |
| overnight | lifeprint | ROJA | Solver | forma, forma en algunos tramos |  |  |
| oversleep | lhts | ROJA | Referencia, Malla o retarget (muestra otra seña) | forma, forma en algunos tramos |  |  |
| overtime | lifeprint | ROJA | Extracción, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| overwhelmed | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| owl | lhts | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| ox | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| oxygen | lhts, nuevo | ROJA | Solver, Malla o retarget, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| p | lhts | AMARILLA |  | — |  |  |
| pageant | lifeprint | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| pain throat | lifeprint | ROJA | Malla o retarget | forma, forma en algunos tramos, lugar (M) |  |  |
| paint | lhts | AMARILLA |  | — |  |  |
| painter | lifeprint | ROJA | Solver | forma (W), forma en algunos tramos |  |  |
| pajamas | lhts | ROJA | Extracción, Malla o retarget | dedos abiertos o cerrados, forma |  |  |
| pancake | lifeprint | ROJA | Solver | forma, forma en algunos tramos |  |  |
| panda | lhts | AMARILLA |  | — |  |  |
| pantry | lhts, nuevo | ROJA | Solver, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| pants | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| paper | lhts | AMARILLA |  | — |  |  |
| parade | lhts | ROJA | Solver, Malla o retarget, Contacto | contacto entre manos, forma, tamaño del recorrido, forma en algunos tramos (M) |  |  |
| paramedic | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| parents | lhts, nuevo | ROJA | Contacto | contacto con la cara |  |  |
| park | lhts | ROJA | Referencia, Malla o retarget (muestra otra seña) | forma en algunos tramos |  |  |
| parking lot | lhts, nuevo | ROJA | Extracción | dedos abiertos o cerrados |  |  |
| partner | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| party | lifeprint | ROJA | Extracción, Malla o retarget | dedos abiertos o cerrados, forma en algunos tramos |  |  |
| passed out | lifeprint | ROJA | Extracción, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| passover | lhts | ROJA | Malla o retarget | forma en algunos tramos |  |  |
| password | lhts | ROJA | Extracción, Solver, Contacto | dedos abiertos o cerrados, contacto con la cara, contacto entre manos, forma, forma en algunos tramos |  |  |
| pastor | lifeprint | ROJA | Malla o retarget | forma en algunos tramos |  |  |
| patience | lhts, nuevo | ROJA | Malla o retarget | forma |  |  |
| patient | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara (W), forma |  |  |
| patio | lhts | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| patriot day | lhts, nuevo | ROJA | Referencia, Solver (habla antes de la seña) | forma, forma en algunos tramos |  |  |
| pattern | lhts | ROJA | Malla o retarget | forma |  |  |
| pay | lhts | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| pay attention | lhts | ROJA | Malla o retarget | tamaño del recorrido |  |  |
| pe | lhts | ROJA | Solver | forma en algunos tramos |  |  |
| peace | lhts, nuevo | ROJA | Solver, Contacto | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| peach | lhts | ROJA | Solver, Malla o retarget, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| pear | lhts | ROJA | Solver, Malla o retarget, Contacto | contacto con la cara (W), contacto entre manos, forma, forma en algunos tramos, tamaño del recorrido (M) |  |  |
| peas | lhts | ROJA | Extracción, Solver, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| pen | lhts | ROJA | Malla o retarget | forma |  |  |
| penalty | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| pencil | lhts | ROJA | Solver | forma en algunos tramos | Distinta: forma, lugar. La pinza de índice y pulgar sale como mano a medio cerrar, y la mano no llega a la cara. |  |
| pencil box | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| penguin | lhts | ROJA | Solver | forma en algunos tramos, forma (M) |  |  |
| pepperoni | lifeprint | ROJA | Extracción, Solver, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| pepsi | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| percent | lhts | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos | Distinta: forma. La O aplanada sale como C: las yemas no llegan al pulgar. |  |
| perfect | lhts | ROJA | Contacto | contacto entre manos |  |  |
| perfume | lhts | ROJA | Malla o retarget | forma |  |  |
| person | lifeprint | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma en algunos tramos |  |  |
| personal pronouns | lhts | ROJA | Referencia, Solver, Malla o retarget (clip cortado, sin pausa en 8 s) | forma, forma en algunos tramos |  |  |
| personality | lhts | AMARILLA |  | — |  |  |
| pharmacist | lhts, nuevo | ROJA | Solver, Contacto | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| pharmacy | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| phone | lhts | ROJA | Solver, Contacto | contacto con la cara (W), forma |  |  |
| phone charger | lhts | ROJA | Referencia, Contacto (clip cortado; el rehecho empeora otra medida) | contacto con la cara (W) |  |  |
| photographer | lhts | ROJA | Solver | forma en algunos tramos |  |  |
| photography | lhts | AMARILLA |  | — |  |  |
| physical | lifeprint | AMARILLA |  | — |  |  |
| physical health | lhts | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| physical therapist | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| physicist | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| physics | lhts | ROJA | Malla o retarget | lugar (M) |  |  |
| physiologist | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| physiology | lhts | AMARILLA |  | — |  |  |
| picnic | lhts, nuevo | AMARILLA |  | — |  |  |
| picture | lhts | AMARILLA |  | — |  |  |
| pie | lifeprint | ROJA | Solver | forma en algunos tramos |  |  |
| pig | lhts, nuevo | ROJA | Solver, Malla o retarget | forma en algunos tramos, lugar (M) |  | recorrido |
| pilgrim | lhts | AMARILLA |  | — |  |  |
| pillow | lhts, nuevo | ROJA | Contacto | contacto con la cara |  | forma y recorrido |
| pilot | lifeprint | ROJA | Solver | forma, forma en algunos tramos |  |  |
| pineapple | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| pink | lhts | AMARILLA |  | — |  | recorrido |
| pipe | lifeprint | ROJA | Malla o retarget, Contacto | contacto con la cara, forma en algunos tramos |  |  |
| pizza | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara, forma |  |  |
| pizza hut | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| plaid | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| plains | lhts, nuevo | ROJA | Malla o retarget | forma en algunos tramos, lugar (M) |  |  |
| plan | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| plane | lhts | AMARILLA |  | — |  |  |
| plant | lhts | ROJA | Contacto | contacto con la cara |  |  |
| plastic | lhts | ROJA | Referencia (clip cortado; el rehecho empeora otra medida) | — |  |  |
| play | lhts | ROJA | Extracción | dedos abiertos o cerrados |  |  |
| play outside | lhts, nuevo | ROJA | Malla o retarget | forma (M) |  |  |
| players | lhts | ROJA | Extracción, Malla o retarget | dedos abiertos o cerrados, forma en algunos tramos |  |  |
| playroom | lhts, nuevo | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| please | lifeprint | AMARILLA |  | — |  |  |
| plumber | lhts | ROJA | Solver, Malla o retarget, Contacto | contacto entre manos, forma (W), forma en algunos tramos |  |  |
| plus | lifeprint | ROJA | Contacto | contacto entre manos |  |  |
| pluto | lhts, nuevo | ROJA | Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| pneumonia | lifeprint | ROJA | Extracción, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| poetry | lifeprint | ROJA | Solver | forma, forma en algunos tramos |  |  |
| points | lhts | AMARILLA |  | — |  |  |
| poison | lhts | ROJA | Malla o retarget | forma en algunos tramos (W), lugar (M) |  |  |
| police officer | lhts | ROJA | Malla o retarget | lugar (M) |  |  |
| police station | lhts, nuevo | AMARILLA |  | — |  |  |
| polite | lhts | ROJA | Solver | tamaño del recorrido |  |  |
| polka dot | lhts | ROJA | Solver | forma en algunos tramos |  |  |
| polka dots | lhts | ROJA | Solver | forma en algunos tramos |  |  |
| ponytail | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| pool | lhts | ROJA | Solver, Malla o retarget | forma, tamaño del recorrido, forma en algunos tramos (M) |  |  |
| popcorn | lhts, nuevo | ROJA | Malla o retarget | forma |  |  |
| porch | lhts | ROJA | Malla o retarget | forma (W) |  |  |
| portable | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| pose | lifeprint | AMARILLA |  | — |  |  |
| positive thinking | lhts, nuevo | ROJA | Solver | forma en algunos tramos |  |  |
| possessive pronouns | lhts | ROJA | Referencia, Solver (muestra la seña anterior del video) | forma, forma en algunos tramos |  | recorrido |
| post office | lhts | ROJA | Referencia, Malla o retarget (clip cortado; el rehecho empeora otra medida) | forma |  |  |
| potato | lhts | ROJA | Extracción, Malla o retarget | dedos abiertos o cerrados, forma |  |  |
| pow | lhts | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| power | lifeprint | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| praise | lhts | AMARILLA |  | — |  |  |
| pray | lifeprint | AMARILLA |  | — |  |  |
| preach | lifeprint | ROJA | Solver | forma, forma en algunos tramos |  |  |
| predict | lhts | ROJA | Contacto | contacto con la cara |  |  |
| pregnant | lhts | ROJA | Malla o retarget | forma en algunos tramos |  |  |
| present | lhts | ROJA | Extracción | dedos abiertos o cerrados |  |  |
| president | lhts | AMARILLA |  | — |  |  |
| presidents day | lhts, nuevo | ROJA | Contacto | contacto entre manos |  |  |
| pretty | lifeprint | ROJA | Solver, Malla o retarget, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| pride | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| priest | lhts | ROJA | Malla o retarget | forma en algunos tramos, lugar (M) |  |  |
| principal | lhts | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| privacy | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara (W), forma |  | recorrido |
| producer | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| profession | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos, lugar (M) |  |  |
| professor | lhts | ROJA | Malla o retarget | forma en algunos tramos (M) |  |  |
| program | lhts | AMARILLA |  | — |  |  |
| programmer | lhts | ROJA | Solver | forma en algunos tramos |  |  |
| proud | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| pulse | lifeprint | AMARILLA |  | — |  |  |
| pumpkin | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| puppet | lifeprint | ROJA | Solver | forma, forma en algunos tramos |  |  |
| purple | lhts | ROJA | Referencia, Solver (clip cortado; el rehecho empeora otra medida) | forma en algunos tramos |  |  |
| purse | lhts | ROJA | Referencia, Contacto (es una frase o una conversación; clip cortado, sin pausa en 8 s) | contacto con la cara |  |  |
| put away | lhts | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| putin | lifeprint | ROJA | Extracción, Malla o retarget | dedos abiertos o cerrados, forma |  |  |
| puzzle | lhts | ROJA | Contacto | contacto con la cara, contacto entre manos |  |  |
| puzzles | lhts | ROJA | Malla o retarget | forma |  |  |
| q | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| quarterback | lhts, nuevo | AMARILLA |  | — |  |  |
| question mark | lhts | ROJA | Extracción, Solver, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| quiet | lhts | ROJA | Referencia, Contacto (clip cortado; el rehecho empeora otra medida) | contacto con la cara |  |  |
| quite | lhts | ROJA | Referencia, Contacto (muestra otra seña) | contacto con la cara (W) |  |  |
| quran | lifeprint | ROJA | Contacto | contacto entre manos |  |  |
| r | lhts, nuevo | ROJA | Referencia (empieza con la seña anterior) | — |  |  |
| rabbit | lhts, nuevo | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| raccoon | lhts | ROJA | Contacto | contacto con la cara (W) |  |  |
| radiator | lifeprint | AMARILLA |  | — |  |  |
| rain | lhts | ROJA | Extracción, Contacto | dedos abiertos o cerrados, contacto con la cara (W) |  |  |
| rainbow | lhts, nuevo | AMARILLA |  | — |  |  |
| raisins | lhts | ROJA | Malla o retarget | forma |  |  |
| rake | lifeprint | ROJA | Solver | forma, forma en algunos tramos |  |  |
| rake leaves | lhts | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| ramadan | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  | recorrido |
| rancher | lhts | ROJA | Solver, Malla o retarget, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| rat | lhts | ROJA | Contacto | contacto con la cara |  |  |
| read | lhts | ROJA | Malla o retarget | forma (M) |  |  |
| ready | lhts | ROJA | Malla o retarget | forma |  |  |
| reagan | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| receive | lhts | ROJA | Malla o retarget | forma |  |  |
| receiver | lhts | AMARILLA |  | — |  |  |
| recent | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| red | lifeprint | ROJA | Solver, Contacto | contacto con la cara (W), forma en algunos tramos |  |  |
| redeem | lhts | AMARILLA |  | — |  |  |
| reduce | lhts, nuevo | ROJA | Solver | forma en algunos tramos |  |  |
| ref | lhts | ROJA | Extracción, Malla o retarget, Contacto | dedos abiertos o cerrados, contacto con la cara (W), forma |  |  |
| referee | lhts | ROJA | Contacto | contacto con la cara (W) |  |  |
| region | lifeprint | ROJA | Malla o retarget, Contacto | contacto entre manos, forma, forma en algunos tramos |  |  |
| registration | lhts | ROJA | Solver, Malla o retarget | forma, tamaño del recorrido (M) |  |  |
| reign | lhts | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| reindeer | lhts | AMARILLA |  | — |  |  |
| relative | lhts | ROJA | Malla o retarget, Contacto | contacto entre manos, forma, forma en algunos tramos |  |  |
| relief | lhts | ROJA | Contacto | mano dentro del cuerpo |  |  |
| religion | lhts | AMARILLA |  | — |  |  |
| renew | lhts | ROJA | Malla o retarget | forma en algunos tramos (M) |  |  |
| rent | lifeprint | ROJA | Malla o retarget, Contacto | contacto entre manos, forma, forma en algunos tramos |  |  |
| repairman | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| repeat | lhts | ROJA | Solver, Contacto | contacto entre manos, forma, forma en algunos tramos |  |  |
| repent | lifeprint | ROJA | Malla o retarget | forma en algunos tramos, tamaño del recorrido (M) |  |  |
| represent | lhts | ROJA | Contacto | contacto con la cara |  |  |
| republican | lhts | ROJA | Malla o retarget | forma |  |  |
| rescue | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| reserves | lhts | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| respect | lhts | ROJA | Contacto | contacto con la cara (W) |  |  |
| responsible | lhts | AMARILLA |  | — |  |  |
| rest | lhts | ROJA | Malla o retarget | forma en algunos tramos (W) |  | recorrido |
| restaurant | lifeprint | ROJA | Contacto | contacto con la cara (W) |  |  |
| resurrection | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| retail | lhts | ROJA | Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| retire | lhts | AMARILLA |  | — |  |  |
| return | lhts | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| reverse | lifeprint | ROJA | Solver | forma, forma en algunos tramos |  |  |
| rhino | lhts | AMARILLA |  | — |  |  |
| right | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| rights | lhts | ROJA | Solver | forma en algunos tramos |  |  |
| road | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos (W) |  |  |
| roast beef | lhts | ROJA | Contacto | contacto con la cara (W) |  |  |
| robot | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| rock | lhts, nuevo | ROJA | Solver, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| rock climbing | lhts, nuevo | ROJA | Solver, Contacto | contacto con la cara, forma en algunos tramos |  |  |
| role | lifeprint | ROJA | Contacto | contacto entre manos |  |  |
| roll | lhts, nuevo | ROJA | Contacto | contacto con la cara |  |  |
| roller coaster | lhts, nuevo | ROJA | Extracción, Solver | forma, forma en algunos tramos |  |  |
| roller skating | lhts | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| romantic | lhts | ROJA | Contacto | contacto con la cara |  |  |
| room | lifeprint | ROJA | Solver | forma, forma en algunos tramos |  |  |
| roommate | lhts | ROJA | Extracción, Malla o retarget | dedos abiertos o cerrados, lugar (M) |  |  |
| rooster | lhts, nuevo | AMARILLA |  | — |  |  |
| rose | lhts | AMARILLA |  | — |  |  |
| router | lhts | ROJA | Malla o retarget | forma en algunos tramos (W) |  |  |
| routine | lifeprint | ROJA | Extracción, Solver, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| rude | lhts, nuevo | ROJA | Solver, Contacto | contacto con la cara, contacto entre manos (W), forma, forma en algunos tramos |  |  |
| rugby | lhts | ROJA | Extracción, Solver, Malla o retarget, Contacto | dedos abiertos o cerrados, contacto con la cara, forma (W), forma en algunos tramos |  |  |
| ruler | lhts, nuevo | AMARILLA |  | — |  |  |
| run | lhts | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma en algunos tramos |  |  |
| rv | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara, forma |  |  |
| s | lhts | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| sacrifice | lhts | AMARILLA |  | — |  |  |
| sad | lhts | AMARILLA |  | — |  |  |
| safe | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| sailing | lhts | ROJA | Solver, Malla o retarget, Contacto | contacto con la cara, forma, forma en algunos tramos (W) |  |  |
| salad | lhts | ROJA | Malla o retarget | forma |  |  |
| sale | lhts | ROJA | Contacto | contacto con la cara (W) |  |  |
| salesperson | lhts | ROJA | Solver | forma en algunos tramos, forma (M) |  |  |
| salmon | lifeprint | ROJA | Malla o retarget, Contacto | contacto con la cara, forma, tamaño del recorrido, lugar (M) |  |  |
| salon | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| salty | lhts | ROJA | Extracción, Malla o retarget, Contacto | dedos abiertos o cerrados, contacto entre manos (W), forma en algunos tramos |  |  |
| salute | lhts | AMARILLA |  | — |  |  |
| same | lhts | ROJA | Solver | forma en algunos tramos |  |  |
| same here | lhts | ROJA | Malla o retarget | lugar (M) |  |  |
| sand | lhts | ROJA | Extracción | dedos abiertos o cerrados |  | forma y recorrido |
| sandals | lhts | ROJA | Referencia, Solver (clip cortado; el rehecho empeora otra medida) | forma, forma en algunos tramos |  |  |
| sandwich | lhts | ROJA | Solver, Contacto | contacto con la cara (W), contacto entre manos, forma, forma en algunos tramos |  |  |
| sanitize | lhts, nuevo | ROJA | Solver, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| santa | lhts | ROJA | Referencia, Solver, Contacto (es una frase o una conversación; clip cortado; el rehecho empeora otra medida) | contacto entre manos (W), forma en algunos tramos |  |  |
| santa claus | lhts | ROJA | Contacto | contacto con la cara |  |  |
| santa says goodbye | lhts, nuevo | ROJA | Referencia, Solver (es una frase o una conversación) | forma, forma en algunos tramos |  |  |
| satisfy | lhts | ROJA | Solver | forma en algunos tramos |  |  |
| saturday | lhts | ROJA | Malla o retarget | forma |  |  |
| sausage | lhts | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| save | lhts, nuevo | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos, lugar (M) |  |  |
| say | lhts | AMARILLA |  | — |  |  |
| scar | lhts | ROJA | Malla o retarget | forma en algunos tramos |  |  |
| scared | lhts, nuevo | AMARILLA |  | — |  |  |
| scarf | lhts | ROJA | Referencia, Solver (muestra otra seña) | forma, forma en algunos tramos |  |  |
| schedule | lhts | ROJA | Malla o retarget | forma |  |  |
| school | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos, tamaño del recorrido |  |  |
| science | lhts, nuevo | AMARILLA |  | — |  |  |
| scientist | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| scissors | lhts, nuevo | AMARILLA |  | — |  |  |
| scoop neck | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| score | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| scream | lhts | ROJA | Solver | forma |  |  |
| sea turtle | lhts | ROJA | Referencia, Solver (clip cortado, sin pausa en 8 s) | forma, forma en algunos tramos |  |  |
| seal | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| season | lhts | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| second | lhts | AMARILLA |  | — |  | recorrido |
| secretary | lhts, nuevo | ROJA | Referencia, Solver, Contacto (habla antes de la seña) | contacto con la cara (W), contacto entre manos, forma, forma en algunos tramos |  |  |
| security | lhts | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| see | lifeprint | ROJA | Malla o retarget, Contacto | contacto con la cara, forma |  |  |
| self care | lhts, nuevo | ROJA | Malla o retarget, Contacto | contacto con la cara, forma |  |  |
| sell | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| senate | lhts | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| senior | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| september | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| serious | lhts | AMARILLA |  | — |  | forma y recorrido |
| serve | lhts | AMARILLA |  | — |  |  |
| seven | lhts | ROJA | Solver, Malla o retarget | dedos abiertos o cerrados, forma |  |  |
| seven dollars | lifeprint | AMARILLA |  | — |  |  |
| seventeen | lhts | AMARILLA |  | — |  |  |
| seventy | lhts | ROJA | Malla o retarget | forma en algunos tramos |  |  |
| seventy five dollars | lifeprint | ROJA | Extracción | dedos abiertos o cerrados |  |  |
| sexy | lifeprint | ROJA | Solver, Contacto | contacto con la cara, forma |  |  |
| shampoo | lhts | ROJA | Extracción | dedos abiertos o cerrados |  |  |
| share | lhts | ROJA | Solver, Contacto | contacto entre manos, forma en algunos tramos (M) |  |  |
| shark | lhts, nuevo | AMARILLA |  | — |  |  |
| shave | lifeprint | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| sheep | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| shelf | lhts | ROJA | Referencia (muestra la seña anterior del video) | — |  |  |
| shelter | lhts, nuevo | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| shepherd | lhts | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| shiny | lhts | ROJA | Referencia, Solver, Malla o retarget (clip cortado; el rehecho empeora otra medida) | forma (W), forma en algunos tramos |  |  |
| shirt | lhts | ROJA | Solver | forma en algunos tramos |  |  |
| shit | lifeprint | ROJA | Extracción, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos (M) |  |  |
| shoe store | lhts | ROJA | Referencia, Solver (clip cortado; el rehecho empeora otra medida) | forma, forma en algunos tramos |  |  |
| shoes | lhts | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| shoot | lhts, nuevo | ROJA | Solver | forma en algunos tramos (M) |  |  |
| shop | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| shopping | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| short | lhts | ROJA | Solver, Malla o retarget, Contacto | contacto con la cara, contacto entre manos, forma, forma en algunos tramos |  |  |
| short hair | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| short sleeves | lhts | ROJA | Malla o retarget | forma en algunos tramos |  |  |
| shot | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| shoulder shifting technique | lhts | ROJA | Referencia, Solver (habla y no hace la seña; clip cortado, sin pausa en 8 s) | forma, forma en algunos tramos |  |  |
| show | lhts | ROJA | Contacto | contacto con la cara, contacto entre manos |  |  |
| show me | lhts | ROJA | Referencia (muestra la seña anterior del video) | — |  |  |
| shower | lhts | ROJA | Solver | forma en algunos tramos |  |  |
| shred | lifeprint | ROJA | Solver, Contacto | forma, forma en algunos tramos, mano dentro del cuerpo (M) |  |  |
| shrimp | lifeprint | ROJA | Extracción | dedos abiertos o cerrados |  |  |
| shy | lhts | ROJA | Solver, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| sick | lhts | ROJA | Solver | forma en algunos tramos, forma (M) |  |  |
| sideburns | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| sighted person | lifeprint | ROJA | Solver, Contacto | forma, forma en algunos tramos, contacto con la cara (M) |  |  |
| sightseeing | lhts, nuevo | ROJA | Malla o retarget | forma (W) |  |  |
| signed while yelling | lhts, nuevo | ROJA | Referencia, Solver (habla y no hace la seña) | forma, forma en algunos tramos |  |  |
| silly | lhts | ROJA | Referencia (muestra la seña anterior del video) | — |  |  |
| silver | lifeprint | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| sin | lifeprint | ROJA | Malla o retarget, Contacto | contacto con la cara (W), forma |  |  |
| sing | lifeprint | ROJA | Malla o retarget, Contacto | contacto con la cara (W), forma |  |  |
| sink | lifeprint | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| siren | lifeprint | AMARILLA |  | — |  |  |
| sister | lhts | ROJA | Contacto | contacto con la cara |  |  |
| sit | lhts | ROJA | Extracción, Malla o retarget | dedos abiertos o cerrados, lugar, forma (M) |  | recorrido |
| six | lhts | AMARILLA |  | — |  |  |
| six dollars | lifeprint | AMARILLA |  | — |  |  |
| sixteen | lhts | ROJA | Malla o retarget | forma |  |  |
| skateboard | lhts | ROJA | Extracción, Malla o retarget | dedos abiertos o cerrados, forma (W), forma en algunos tramos |  |  |
| skateboarding | lhts | ROJA | Extracción, Solver, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos, tamaño del recorrido |  |  |
| skeleton | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  | recorrido |
| ski | lhts | ROJA | Extracción, Solver, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos, tamaño del recorrido |  |  |
| skiing | lhts | ROJA | Extracción, Solver, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| skinny | lhts, nuevo | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| skip | lifeprint | ROJA | Malla o retarget | tamaño del recorrido (M) |  |  |
| skirt | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| sky | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| sleep | lifeprint | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos, tamaño del recorrido (M) |  |  |
| sleeping bag | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| sleepy | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos, lugar (M) |  |  |
| sleeve | lhts | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| sleigh | lhts, nuevo | ROJA | Extracción, Solver, Malla o retarget, Contacto | dedos abiertos o cerrados, contacto con la cara, forma, forma en algunos tramos |  |  |
| slippers | lifeprint | AMARILLA |  | — |  |  |
| sloth | lifeprint | ROJA | Extracción, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| slow | lifeprint | ROJA | Solver, Malla o retarget | forma (W), forma en algunos tramos (W) |  |  |
| small | lhts | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| smart | lhts | AMARILLA |  | — |  |  |
| smell | lifeprint | AMARILLA |  | — |  |  |
| smile | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara (W), forma |  |  |
| smoking | lhts | ROJA | Contacto | contacto con la cara |  |  |
| snail | lifeprint | ROJA | Extracción | dedos abiertos o cerrados |  |  |
| snake | lhts | ROJA | Contacto | contacto con la cara |  |  |
| snap | lifeprint | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| sneakers | lhts | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| sneeze | lhts | ROJA | Malla o retarget | desfase |  |  |
| snow | lifeprint | AMARILLA |  | — |  |  |
| snowboard | lhts, nuevo | ROJA | Solver, Contacto | contacto entre manos, forma, forma en algunos tramos |  |  |
| snowboarding | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| snowman | lhts | ROJA | Referencia (clip cortado; el rehecho empeora otra medida) | — |  |  |
| snowmobiling | lhts | ROJA | Referencia, Solver, Contacto (clip cortado; el rehecho empeora otra medida) | contacto con la cara, forma (W), forma en algunos tramos |  |  |
| so so | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| soap | lhts | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos, tamaño del recorrido (W) |  |  |
| soccer | lhts | ROJA | Solver | forma, forma en algunos tramos (W) |  |  |
| social media | lhts | AMARILLA |  | — |  | recorrido |
| social worker | lhts | ROJA | Referencia, Solver, Contacto (clip cortado, sin pausa en 8 s) | contacto con la cara, forma, forma en algunos tramos |  |  |
| sociology | lhts | ROJA | Malla o retarget | forma en algunos tramos |  |  |
| socks | lhts | ROJA | Referencia, Extracción, Solver (clip cortado; el rehecho empeora otra medida) | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| soda pop coke | lhts, nuevo | ROJA | Solver, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| soft | lhts | ROJA | Malla o retarget | forma, forma en algunos tramos (M) |  |  |
| softball | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara, forma (W) |  |  |
| software | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos, tamaño del recorrido |  |  |
| software engineer | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| soldier | lhts | ROJA | Solver | forma en algunos tramos |  |  |
| sometimes | lhts | ROJA | Solver | forma en algunos tramos |  |  |
| son | lhts, nuevo | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| soon | lifeprint | ROJA | Malla o retarget, Contacto | contacto con la cara, forma en algunos tramos, lugar (M) |  |  |
| sophomore | lhts | ROJA | Contacto | contacto con la cara |  |  |
| sore throat | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos, lugar (M) |  | recorrido |
| sorry | lhts | AMARILLA |  | — |  |  |
| soup | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| sour | lhts | AMARILLA |  | — |  | recorrido |
| southeast | lifeprint | ROJA | Malla o retarget | forma |  |  |
| southwest | lifeprint | AMARILLA |  | — |  |  |
| spaghetti | lhts | ROJA | Solver | forma |  |  |
| spain | lifeprint | AMARILLA |  | — |  |  |
| spanish | lhts, nuevo | ROJA | Extracción, Solver, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| specialist | lhts | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| speech | lhts | AMARILLA |  | — |  |  |
| speeding | lhts | AMARILLA |  | — |  |  |
| spell | lhts | AMARILLA |  | — |  |  |
| spell again | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| spice | lhts, nuevo | ROJA | Malla o retarget, Contacto | contacto con la cara (W), forma en algunos tramos |  |  |
| spicy | lhts | ROJA | Solver, Contacto | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| spider | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| spinach | lhts | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| spirit | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| spit | lifeprint | ROJA | Malla o retarget, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| sports | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| sprain | lhts | ROJA | Malla o retarget | forma en algunos tramos, forma (M) |  |  |
| spring | lhts | ROJA | Referencia (habla y no hace la seña) | — |  |  |
| squirrel | lhts | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| stadium | lhts, nuevo | AMARILLA |  | — |  |  |
| staff | lifeprint | AMARILLA |  | — |  |  |
| stage | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| stairs | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| stand | lhts | ROJA | Solver, Contacto | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| staple | lifeprint | ROJA | Solver | forma, forma en algunos tramos |  |  |
| star | lhts | ROJA | Solver, Contacto | contacto con la cara, forma en algunos tramos |  |  |
| starbucks gift card | lhts | ROJA | Referencia, Solver (habla y no hace la seña) | forma en algunos tramos |  | recorrido |
| starfish | lhts, nuevo | ROJA | Solver, Contacto | contacto entre manos, forma, forma en algunos tramos |  |  |
| stars | lhts | ROJA | Solver | forma (W), forma en algunos tramos |  |  |
| start | lhts, nuevo | ROJA | Referencia, Solver (habla y no hace la seña) | forma, forma en algunos tramos |  |  |
| state | lifeprint | AMARILLA |  | — |  |  |
| stay | lifeprint | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| steak | lhts | ROJA | Contacto | contacto con la cara (W) |  |  |
| step | lhts | AMARILLA |  | — |  | recorrido |
| stickers | lhts | ROJA | Solver, Contacto | contacto entre manos (W), forma, forma en algunos tramos |  |  |
| stingray | lhts, nuevo | ROJA | Solver, Contacto | contacto entre manos, forma, forma en algunos tramos |  |  |
| stink | lifeprint | ROJA | Malla o retarget | forma en algunos tramos |  |  |
| stockings | lhts, nuevo | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| stop | lhts | ROJA | Solver, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| store | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| store manager | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| storm | lhts | ROJA | Referencia, Malla o retarget (habla y no hace la seña) | forma (W) |  |  |
| story | lifeprint | ROJA | Solver | forma, forma en algunos tramos |  |  |
| straight hair | lhts | AMARILLA |  | — |  |  |
| strange | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| strawberry | lifeprint | ROJA | Contacto | contacto con la cara (W) |  |  |
| stress | lhts, nuevo | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos, tamaño del recorrido (M) |  |  |
| string beans | lhts | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| stripes | lhts | AMARILLA |  | — |  |  |
| strong | lifeprint | ROJA | Malla o retarget | forma |  |  |
| stubborn | lhts | ROJA | Solver | forma |  |  |
| student | lifeprint | ROJA | Solver | forma, forma en algunos tramos |  |  |
| student center | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| study | lifeprint | ROJA | Solver | forma, forma en algunos tramos |  |  |
| stuffing | lhts | ROJA | Malla o retarget | forma (W), forma en algunos tramos |  |  |
| stupid | lhts | AMARILLA |  | — |  |  |
| subscribe | lifeprint | ROJA | Extracción, Solver, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| subtract | lhts | AMARILLA |  | — |  |  |
| subway | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara (W), forma en algunos tramos (W) |  |  |
| suit | lhts | ROJA | Extracción, Solver, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| summer | lhts | ROJA | Referencia, Malla o retarget (muestra otra seña) | forma, forma en algunos tramos |  |  |
| sun | lhts | ROJA | Referencia, Extracción (muestra otra seña) | dedos abiertos o cerrados |  |  |
| sunday | lhts | ROJA | Contacto | contacto con la cara (W) |  |  |
| sunglasses | lhts | ROJA | Referencia (clip cortado; el rehecho empeora otra medida) | — |  |  |
| sunscreen | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| sunset | lifeprint | ROJA | Extracción, Solver, Contacto | dedos abiertos o cerrados, contacto con la cara, forma, forma en algunos tramos, mano dentro del cuerpo (M) |  |  |
| super bowl | lhts | AMARILLA |  | — |  |  |
| supervisor | lifeprint | ROJA | Solver | forma, forma en algunos tramos |  |  |
| supplies items things | lhts, nuevo | ROJA | Solver, Malla o retarget, Contacto | contacto entre manos, forma, forma en algunos tramos |  |  |
| support | lhts, nuevo | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| supreme court | lhts | ROJA | Referencia, Solver, Contacto (clip cortado; el rehecho empeora otra medida) | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| surf | lhts | ROJA | Malla o retarget, Contacto | contacto entre manos (W), forma (W) |  |  |
| surfing | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| surgeon | lhts, nuevo | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| surgery | lhts | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  | recorrido |
| surprise | lhts | AMARILLA |  | — |  |  |
| sushi | lhts | ROJA | Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| suv | lhts | AMARILLA |  | — |  |  |
| sweat | lhts | AMARILLA |  | — |  |  |
| sweater | lhts | ROJA | Malla o retarget | forma en algunos tramos |  |  |
| sweatshirt | lhts | ROJA | Referencia (habla y no hace la seña) | — |  |  |
| sweep | lhts | ROJA | Solver, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| sweet | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| sweet potato | lhts, nuevo | ROJA | Solver, Contacto | contacto con la cara (W), forma |  |  |
| sweetheart | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| swim | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| swimming | lhts | ROJA | Referencia (muestra otra seña) | — |  |  |
| swimsuit | lhts | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| t | lhts | ROJA | Referencia, Solver (habla y no hace la seña) | forma (W) |  | recorrido |
| table | lhts | AMARILLA |  | — |  |  |
| taco | lhts, nuevo | ROJA | Extracción, Solver, Malla o retarget, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| taco bell | lhts, nuevo | ROJA | Solver | forma en algunos tramos |  |  |
| take away | lifeprint | ROJA | Solver | forma, forma en algunos tramos |  |  |
| take care | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos, lugar (M) |  |  |
| talk | lhts | ROJA | Referencia, Contacto (clip cortado; el rehecho empeora otra medida) | contacto con la cara (W) |  |  |
| talkative | lhts | ROJA | Contacto | contacto con la cara |  | recorrido |
| tall | lhts | ROJA | Solver, Contacto | contacto con la cara (W), forma en algunos tramos |  |  |
| tan | lifeprint | ROJA | Solver, Malla o retarget, Contacto | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| tank top | lhts | AMARILLA |  | — |  |  |
| tape | lhts | ROJA | Extracción, Solver, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos, tamaño del recorrido (M) |  |  |
| target | lifeprint | ROJA | Malla o retarget, Contacto | contacto con la cara (W), forma |  |  |
| taste | lifeprint | AMARILLA |  | — |  | forma y recorrido |
| tattoo | lifeprint | ROJA | Contacto | mano dentro del cuerpo (M) |  |  |
| tax | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| tea | lifeprint | ROJA | Solver, Contacto | contacto entre manos, forma, forma en algunos tramos |  |  |
| teacher | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| tear | lhts, nuevo | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| tease | lhts | ROJA | Extracción, Malla o retarget, Contacto | dedos abiertos o cerrados, contacto con la cara, forma en algunos tramos (W), lugar (M) |  |  |
| technician | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| technology | lhts | ROJA | Contacto | contacto con la cara |  |  |
| technology center | lhts | ROJA | Referencia, Extracción, Solver (clip cortado; el rehecho empeora otra medida) | dedos abiertos o cerrados, forma, forma en algunos tramos (W) |  |  |
| teen | lhts | ROJA | Solver, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| teenager | lifeprint | ROJA | Solver, Malla o retarget, Contacto | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| telephone | lhts | ROJA | Contacto | contacto con la cara (W) |  |  |
| tell | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| temperature | lhts | ROJA | Contacto | contacto con la cara, contacto entre manos (W) |  |  |
| ten | lifeprint | AMARILLA |  | — |  | recorrido |
| tennis | lifeprint | ROJA | Extracción, Solver, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| tent | lhts, nuevo | ROJA | Malla o retarget, Contacto | contacto con la cara (W), forma |  |  |
| terrified | lhts | ROJA | Solver | forma en algunos tramos |  |  |
| test | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| texas | lhts, nuevo | ROJA | Solver, Malla o retarget, Contacto | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| text | lhts | ROJA | Solver | tamaño del recorrido |  |  |
| texting | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos, tamaño del recorrido |  |  |
| thai food | lhts, nuevo | ROJA | Referencia, Solver (habla antes de la seña) | forma, forma en algunos tramos |  |  |
| thank you | lifeprint, nuevo | ROJA | Contacto | contacto con la cara |  |  |
| thankful | lhts | ROJA | Solver, Contacto | contacto con la cara, tamaño del recorrido |  |  |
| thanksgiving | lhts | ROJA | Solver, Malla o retarget, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| that | lifeprint | AMARILLA |  | — |  |  |
| theater | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| therapy | lhts | ROJA | Malla o retarget | forma, forma en algunos tramos, tamaño del recorrido (M), lugar (M) |  |  |
| there | lifeprint | ROJA | Solver | forma, forma en algunos tramos |  |  |
| thermometer | lhts, nuevo | ROJA | Contacto | contacto con la cara (W), contacto entre manos (W) |  |  |
| they | lhts | ROJA | Extracción | dedos abiertos o cerrados |  |  |
| thin | lhts | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| things | lifeprint | ROJA | Solver | forma, forma en algunos tramos |  |  |
| think | lifeprint | AMARILLA |  | — |  |  |
| think self | lhts, nuevo | AMARILLA |  | — |  |  |
| thirsty | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| thirteen | lhts | AMARILLA |  | — |  | recorrido |
| thirty | lhts | ROJA | Malla o retarget | forma |  |  |
| thirty five dollars | lifeprint | AMARILLA |  | — |  |  |
| this | lifeprint | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| thought disappear | lifeprint | ROJA | Malla o retarget | forma en algunos tramos |  |  |
| three | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara, forma en algunos tramos |  |  |
| three fifty dollars | lifeprint | AMARILLA |  | — |  |  |
| thrilled | lhts | AMARILLA |  | — | Conserva el dedo medio doblado y el recorrido. |  |
| throw | lhts, nuevo | AMARILLA |  | — |  |  |
| throw up | lhts | ROJA | Solver, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| thunder | lhts, nuevo | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| thunderstorm | lhts | ROJA | Referencia, Solver (habla antes de la seña) | forma en algunos tramos |  |  |
| thursday | lhts | ROJA | Malla o retarget | forma |  |  |
| ticket | lhts | ROJA | Solver, Malla o retarget | forma (W), forma en algunos tramos |  |  |
| tie | lhts | ROJA | Malla o retarget | tamaño del recorrido (M) |  |  |
| tiger | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara, tamaño del recorrido |  |  |
| tiktok | lhts, nuevo | ROJA | Malla o retarget | forma |  | recorrido |
| time | lifeprint | ROJA | Contacto | mano dentro del cuerpo (M) |  |  |
| tips | lhts | ROJA | Referencia, Solver, Contacto (habla y no hace la seña) | contacto entre manos, forma, forma en algunos tramos |  |  |
| tired | lhts | AMARILLA |  | — |  |  |
| tissue paper | lhts, nuevo | ROJA | Malla o retarget | forma en algunos tramos |  |  |
| toast | lhts, nuevo | ROJA | Contacto | contacto con la cara |  |  |
| today | lhts | ROJA | Extracción | dedos abiertos o cerrados |  |  |
| together | lhts | ROJA | Extracción, Solver, Malla o retarget | forma, forma en algunos tramos, lugar (M) |  |  |
| toilet paper | lifeprint | ROJA | Solver | forma, forma en algunos tramos |  |  |
| tomato | lhts, nuevo | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| tomorrow | lhts | ROJA | Solver | forma en algunos tramos |  |  |
| too big | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| too small | lhts | ROJA | Solver | forma, forma en algunos tramos |  | recorrido |
| toothbrush | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| toothpaste | lhts | ROJA | Referencia, Solver (clip cortado; el rehecho empeora otra medida) | forma |  |  |
| tornado | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| tornado siren | lhts | ROJA | Referencia, Solver, Malla o retarget (habla y no hace la seña) | forma, forma en algunos tramos |  |  |
| tortilla | lifeprint | ROJA | Solver | forma, forma en algunos tramos |  |  |
| touchdown | lhts | AMARILLA |  | — |  | recorrido |
| tournament | lifeprint | ROJA | Solver, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| toy | lhts | ROJA | Referencia, Malla o retarget (es una frase o una conversación) | forma en algunos tramos |  |  |
| toys | lhts | ROJA | Malla o retarget | forma (W) |  | recorrido |
| track | lhts | ROJA | Solver, Malla o retarget | forma (W), forma en algunos tramos |  |  |
| train | lhts | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  | recorrido |
| train go sorry | lhts | ROJA | Referencia, Solver, Malla o retarget (es una frase o una conversación; clip cortado; el rehecho empeora otra medida) | forma, forma en algunos tramos |  |  |
| train station | lhts, nuevo | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| trainer | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| trash | lhts | ROJA | Referencia, Extracción, Solver (clip cortado; el rehecho empeora otra medida) | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| travel | lhts | ROJA | Referencia (muestra otra seña) | — |  | recorrido |
| travel around | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| tree | lhts | AMARILLA |  | — |  |  |
| trigonometry | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| trillion | lifeprint | ROJA | Extracción, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| trinity | lhts | ROJA | Contacto | contacto con la cara (W) |  |  |
| trip | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| trolley | lhts | AMARILLA |  | — |  |  |
| trounce | lifeprint | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| truck | lhts, nuevo | ROJA | Malla o retarget | forma |  |  |
| truck driver | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| true | lhts | ROJA | Contacto | contacto con la cara (W) |  |  |
| trump | lifeprint | AMARILLA |  | — |  |  |
| trust | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| tuesday | lhts | AMARILLA |  | — |  |  |
| turkey | lhts | ROJA | Malla o retarget | lugar (M) |  |  |
| turtle | lhts, nuevo | AMARILLA |  | — |  |  |
| turtleneck | lifeprint | ROJA | Extracción, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos, tamaño del recorrido (M) |  |  |
| tutor | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| tv | lhts, nuevo | ROJA | Malla o retarget, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| twelve | lhts | ROJA | Malla o retarget | forma |  |  |
| twenty | lhts | AMARILLA |  | — |  | recorrido |
| twenty dollars | lifeprint | ROJA | Extracción | dedos abiertos o cerrados |  |  |
| twenty eight | lhts | ROJA | Contacto | contacto con la cara |  |  |
| twenty five | lhts | AMARILLA |  | — |  |  |
| twenty four | lhts | ROJA | Contacto | contacto con la cara (W) |  |  |
| twenty nine | lhts | ROJA | Solver, Malla o retarget, Contacto | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| twenty one | lhts | ROJA | Contacto | contacto con la cara |  |  |
| twenty seven | lhts | ROJA | Extracción, Malla o retarget, Contacto | dedos abiertos o cerrados, contacto con la cara, forma |  |  |
| twenty six | lhts | ROJA | Contacto | contacto con la cara (W) |  |  |
| twenty three | lhts | AMARILLA |  | — |  | recorrido |
| twenty two | lhts | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| twitter | lhts | ROJA | Solver, Contacto | contacto con la cara (W), forma |  | recorrido |
| two | lhts | AMARILLA |  | — |  |  |
| two dollars | lifeprint | AMARILLA |  | — |  |  |
| u | lhts | AMARILLA |  | — |  |  |
| umbrella | lhts | ROJA | Malla o retarget | forma |  |  |
| uncle | lhts, nuevo | ROJA | Malla o retarget | forma |  |  |
| under | lifeprint | AMARILLA |  | — |  |  |
| understand | lhts | ROJA | Malla o retarget | forma en algunos tramos |  |  |
| underwear | lifeprint | AMARILLA |  | — |  |  |
| unified | lhts | ROJA | Solver, Malla o retarget, Contacto | contacto entre manos, forma en algunos tramos, lugar (M) |  |  |
| uniform | lhts | ROJA | Referencia, Solver (clip cortado, sin pausa en 8 s) | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| united states | lhts | ROJA | Referencia, Malla o retarget (clip cortado; el rehecho empeora otra medida) | forma, forma en algunos tramos |  |  |
| university | lhts | ROJA | Malla o retarget | forma en algunos tramos (W) |  |  |
| upset | lifeprint | ROJA | Malla o retarget, Contacto | forma, mano dentro del cuerpo (M) |  |  |
| user name | lhts, nuevo | AMARILLA |  | — |  |  |
| v | lhts | ROJA | Referencia (muestra otra seña) | — |  | recorrido |
| v neck | lhts | AMARILLA |  | — |  | recorrido |
| vacation | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| vaccine | lhts | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| valentines day | lhts, nuevo | AMARILLA |  | — |  |  |
| vampire | lhts | ROJA | Malla o retarget | forma |  |  |
| van | lhts | ROJA | Solver | forma, forma en algunos tramos |  | recorrido |
| vary | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| vegetable | lifeprint | ROJA | Contacto | contacto con la cara |  |  |
| vegetables | lhts | ROJA | Contacto | contacto con la cara |  |  |
| vermont | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| verse | lifeprint | AMARILLA |  | — |  |  |
| vet | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| veteran | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| veterans day | lhts | ROJA | Referencia (clip cortado; el rehecho empeora otra medida) | — |  | recorrido |
| vice president | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| video | lhts | ROJA | Malla o retarget | forma (M) |  |  |
| video game | lhts | ROJA | Referencia (es una frase o una conversación) | — |  | forma y recorrido |
| video games | lhts | ROJA | Extracción | dedos abiertos o cerrados |  | recorrido |
| visit | lhts | ROJA | Contacto | contacto con la cara |  |  |
| vitamins | lhts | AMARILLA |  | — |  |  |
| volleyball | lhts, nuevo | ROJA | Referencia (habla antes de la seña) | — |  |  |
| volunteer | lhts | ROJA | Solver | forma en algunos tramos |  | recorrido |
| vote | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| w | lhts | AMARILLA |  | — |  |  |
| waffle | lhts | ROJA | Solver, Contacto | contacto entre manos, forma, forma en algunos tramos |  |  |
| wait | lhts | AMARILLA |  | — |  |  |
| waiting room | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| wake up | lifeprint | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma |  |  |
| walk | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| wallet | lhts | ROJA | Solver, Malla o retarget, Contacto | contacto entre manos, forma, forma en algunos tramos |  |  |
| walmart | lhts | ROJA | Solver, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| want | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| war | lhts | AMARILLA |  | — |  |  |
| warm | lhts | ROJA | Referencia, Extracción (muestra otra seña) | dedos abiertos o cerrados |  |  |
| warning | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| washington | lhts | ROJA | Malla o retarget | forma |  |  |
| washington dc | lhts | ROJA | Referencia (muestra la seña anterior del video) | — |  |  |
| watch | lhts | ROJA | Extracción, Solver, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos, tamaño del recorrido (M) |  |  |
| water | lhts | ROJA | Contacto | contacto con la cara (W) |  |  |
| water hose | lhts, nuevo | ROJA | Extracción, Solver, Contacto | dedos abiertos o cerrados, contacto con la cara, forma, forma en algunos tramos |  |  |
| water polo | lhts | AMARILLA |  | — |  |  |
| wave | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| waves | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| wavy hair | lhts | AMARILLA |  | — |  |  |
| weak | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| weapon | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| weather | lifeprint | ROJA | Malla o retarget | forma |  |  |
| web developer | lhts | ROJA | Referencia, Malla o retarget (clip cortado; el rehecho empeora otra medida) | forma en algunos tramos (W) |  |  |
| wedding coordinator | lhts | ROJA | Solver, Malla o retarget, Contacto | contacto entre manos, forma, forma en algunos tramos, tamaño del recorrido (M) |  |  |
| wednesday | lhts | AMARILLA |  | — |  |  |
| week | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos (W) |  |  |
| weekend | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara, forma |  |  |
| weeks | lhts | ROJA | Referencia, Solver (habla y no hace la seña) | forma, forma en algunos tramos |  |  |
| weightlifting | lhts, nuevo | ROJA | Malla o retarget | forma (W) |  |  |
| welder | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| well built | lhts | AMARILLA |  | — |  |  |
| werewolf | lhts | ROJA | Contacto | contacto con la cara |  |  |
| wet | lifeprint | ROJA | Malla o retarget | forma |  |  |
| whale | lhts, nuevo | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| what | lifeprint | ROJA | Malla o retarget | forma |  |  |
| whatever | lifeprint | ROJA | Extracción, Solver, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| whats up | lhts, nuevo | AMARILLA |  | — |  |  |
| wheelchair | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| when | lifeprint | ROJA | Malla o retarget, Contacto | contacto entre manos, forma, forma en algunos tramos |  | recorrido |
| where | lifeprint | ROJA | Extracción, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| which | lifeprint | AMARILLA |  | — |  |  |
| white | lhts | ROJA | Referencia, Solver (clip cortado; el rehecho empeora otra medida) | forma en algunos tramos |  |  |
| who | plantilla | ROJA | Extracción | dedos abiertos o cerrados |  | forma y recorrido |
| whole foods | lhts | ROJA | Solver, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| why | lifeprint | AMARILLA |  | — |  |  |
| wife | lhts | ROJA | Extracción, Solver, Contacto | dedos abiertos o cerrados, contacto con la cara (W), forma, forma en algunos tramos |  |  |
| wifi | lhts | ROJA | Referencia, Malla o retarget (clip cortado; el rehecho empeora otra medida) | forma |  |  |
| will | lhts, nuevo | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos, lugar (M) |  |  |
| win | lhts | ROJA | Referencia, Extracción, Malla o retarget (clip cortado; el rehecho empeora otra medida) | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| wind | lhts | AMARILLA |  | — |  |  |
| window | lhts | ROJA | Contacto | contacto con la cara |  |  |
| windy | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| wine | lhts | ROJA | Extracción, Contacto | dedos abiertos o cerrados, contacto con la cara (W) |  |  |
| winning | lhts | ROJA | Solver, Malla o retarget, Contacto | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| winter | lifeprint | AMARILLA |  | — |  |  |
| wireless | lhts | AMARILLA |  | — |  |  |
| wise | lifeprint | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| wise men | lhts, nuevo | AMARILLA |  | — |  |  |
| witch | lhts | ROJA | Extracción, Solver, Contacto | dedos abiertos o cerrados, contacto con la cara, contacto entre manos, forma, forma en algunos tramos |  |  |
| withdraw | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| woah | lifeprint | AMARILLA |  | — |  |  |
| wolf | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| woman | lhts | AMARILLA |  | — |  |  |
| wool | lhts | ROJA | Contacto | contacto con la cara |  |  |
| work | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| worried | lhts | AMARILLA |  | — |  |  |
| worry | lhts | ROJA | Contacto | contacto con la cara (W) |  |  |
| worse | lifeprint | ROJA | Malla o retarget | forma, forma en algunos tramos (M) |  |  |
| worship | lhts | ROJA | Solver, Contacto | contacto con la cara (W), forma |  |  |
| wow | lhts, nuevo | ROJA | Referencia, Solver, Contacto (es una frase o una conversación) | contacto entre manos, forma en algunos tramos |  |  |
| wreath | lhts, nuevo | ROJA | Solver, Contacto | contacto con la cara (W), contacto entre manos, forma en algunos tramos |  |  |
| wrestling | lhts | ROJA | Malla o retarget | tamaño del recorrido (M) |  |  |
| wrinkles | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara, forma, tamaño del recorrido |  |  |
| write | lhts | ROJA | Solver, Malla o retarget | forma (W), forma en algunos tramos |  |  |
| wrong | lhts | ROJA | Contacto | contacto con la cara (W) |  |  |
| x | lhts | ROJA | Malla o retarget | forma en algunos tramos |  |  |
| x ray | lhts | ROJA | Contacto | contacto con la cara (W) |  |  |
| xylophone | lifeprint | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| y | lhts, nuevo | AMARILLA |  | — |  |  |
| year | lhts | ROJA | Malla o retarget | tamaño del recorrido |  |  |
| years old | lhts | AMARILLA |  | — |  |  |
| yellow | lifeprint | AMARILLA |  | — |  |  |
| yes | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| yes i understand | lhts | ROJA | Malla o retarget | forma en algunos tramos (W) |  |  |
| yes please | lhts | AMARILLA |  | — |  |  |
| yesterday | lifeprint | AMARILLA |  | — |  | nada medible |
| yoga | lhts | ROJA | Solver | forma |  |  |
| yogurt | lhts | AMARILLA |  | — |  |  |
| young | lhts | ROJA | Referencia (clip cortado; el rehecho empeora otra medida) | — |  |  |
| youtube | lifeprint | ROJA | Extracción | dedos abiertos o cerrados |  |  |
| yuck | lhts | ROJA | Solver, Malla o retarget | forma en algunos tramos, tamaño del recorrido (M) |  |  |
| z | lhts | AMARILLA |  | — |  |  |
| zebra | lhts | AMARILLA |  | — |  |  |
| zipper | lhts | ROJA | Contacto | mano dentro del cuerpo |  |  |
| zombie | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| zoo | lhts | ROJA | Contacto | contacto con la cara (W) |  |  |
| zoo keeper | lhts, nuevo | ROJA | Solver, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| zoom | lifeprint | AMARILLA |  | — |  |  |

<!-- estados:fin -->
