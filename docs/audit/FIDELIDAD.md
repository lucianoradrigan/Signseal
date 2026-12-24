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

Las palabras corregidas en T11 y T12 salen de `private/i8/palabras/ajustadas.json`. `lotes.json` dice, para cada una, en qué lote entró, qué ganó y, si no se activó, por qué (D-I8-28 a D-I8-46).

Una palabra también queda **ROJA** si su video no sirve de referencia, aunque pase las medidas: clip cortado (`clips_rehechos.json`), dos personas u otra seña
(`referencias.json`). Cada ROJA lleva su causa: la primera etapa donde aparece la falla (D-I8-21).

La clave es el id del clip que se reproduce: `LP:<glosa>` si sale de un video y `ASLLEX:…` si sale del diccionario. Una misma
palabra puede tener las dos, porque `/practice/words` usa el diccionario y Words el video. La fila "Palabras" cuenta las que se ven en
Words: 1 950 con video, incluida THANK YOU desde T10, y WHO, que sale del diccionario. Las demás animaciones del diccionario no tienen estado aquí; sus avisos salen de la
ida y vuelta (`avatarFlags.json`).

## Resultado

<!-- estados:inicio (lo escribe tools/audit/estados.mjs; no editar a mano) -->

| Conjunto | Total | Sin medir | ROJA | AMARILLA | VERDE | VALIDADA | Deletreadas |
|---|---|---|---|---|---|---|---|
| Letras | 26 | 0 | 0 | 26 | — | — | — |
| Palabras | 1 916 | 0 | 440 | 1 445 | — | — | 31 |

Medido el 2026-12-24 en el commit `062af8b`, con umbrales congelados (D-I8-13). Woman `660a4cf79e52` · Man `53e16950ee3f` ·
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
| Forma de la mano o dedos | 163 |
| Contacto con la cara perdido | 95 |
| Contacto entre manos perdido | 23 |
| Lugar de la mano | 10 |
| Mano dentro del cuerpo | 11 |
| Tamaño del recorrido | 22 |
| Desfase con el video | 2 |
| Salto de la mano o del codo en un cuadro | 132 |
| Brazo levantado que el video no muestra | 11 |
| En Man, la mano cambia de zona: cara, cuello o pecho | 12 |
| En Man, contacto con el cuello o el pecho perdido | 3 |
| El video no sirve de referencia | 24 |
| No pasa la comprobación independiente (de 60 AMARILLA al azar) | 58 |
| Solo a ojo: el banco no la detectó | 0 |

**Causa** (D-I8-21): la primera etapa donde aparece cada falla. Toda palabra ROJA tiene al menos una.

| Causa | Es la primera | Aparece | Qué quiere decir |
|---|---|---|---|
| Referencia | 24 | 24 | El video no muestra bien la seña: clip cortado, dos personas, otra seña o una conversación |
| Extracción | 20 | 20 | Los landmarks ya fallan, o el video deja ver menos de la mitad de las yemas |
| Solver | 181 | 214 | Los landmarks cumplen y la pose calculada no |
| Malla o retarget | 71 | 101 | La pose cumple y el avatar no: proporciones, retarget o piel |
| Contacto | 86 | 128 | Una mano no llega a tocar la cara o la otra mano, o se mete en el cuerpo |
| Comprobación independiente | 58 | 58 | Pasaba el banco y falló en alguna señal que el ajuste no persigue (D-I8-57) |

- 1 495 palabras usan la versión nueva de `private/i8` (marcadas "nuevo" en la fuente): 293 ROJA y 1 202 AMARILLA. Sin `activos.json` vuelven las de antes; THANK YOU se deletrea.
- Se miraron a ojo 20 palabras. En las demás, el estado sale solo del banco, que coincidió con el ojo en 8 de 10 palabras nuevas (D-I8-14). Aparte, en T11 y T12 se abrió la lámina de cada palabra antes de activarla (`lotes.json`): 1 445 palabras.
- **De 60 AMARILLA al azar, 2 pasan la comprobación independiente: 3,3 %** (IC 95 %: 0,9 a 11,4 %). Las que no, son ROJA (`comprobacion_60.json`, D-I8-57). En las demás AMARILLA no se comprobó. Buena parte de esa cifra es error de MediaPipe al leer una mano dibujada: D-I8-57, resultado.
- **AMARILLA no significa correcta:** ninguna medida automática falló. 103 palabras tienen alguna parte sin medir.
- M2 reconoce 77 de 168 palabras de su vocabulario en Woman y 77 de 168 en Man. No decide el estado.

### Se deletrean (31)

El video no muestra su seña, así que la app no la muestra: la deletrea y avisa de que no hay seña disponible (P-21, D-I8-55).

- **ambulance:** es una frase o una conversación. Visto en T14: el clip es la oración entera del video (AMBULANCE y COME).
- **answers:** habla y no hace la seña
- **apartment:** sigue a quien hace la seña británica (BSL)
- **computer:** es una frase o una conversación. Visto en T14: el clip es la oración entera del video (COMPUTER, CAN, YOU y FIX).
- **dates:** habla y no hace la seña
- **dollars:** habla y no hace la seña
- **dr pepper:** habla y no hace la seña; clip cortado; el rehecho empeora otra medida
- **facial expression:** habla y no hace la seña
- **finish touch:** es una frase o una conversación
- **game:** muestra otra seña. Visto en T11 (lote 63): gesticula con las palmas abiertas, no parece GAME.
- **good afternoon:** sigue a quien hace la seña británica (BSL)
- **i workout sometimes:** habla y no hace la seña
- **instructions:** habla y no hace la seña. Habla al lado de un video.
- **ix this:** es una frase o una conversación. Visto en T14: el clip es la oración entera del video (IX-THIS, MORE, EASY y THAN).
- **leggings:** habla y no hace la seña
- **m:** habla y no hace la seña
- **machine cl:** es una frase o una conversación. Visto en T14: el clip es la oración entera del video (todo el proceso de hacer carne molida).
- **motivated:** empieza con la seña anterior
- **purse:** es una frase o una conversación; clip cortado, sin pausa en 8 s. El rótulo es una pregunta sobre un regalo.
- **quite:** muestra otra seña. El video es de QUIET: el título original tiene una errata.
- **r:** empieza con la seña anterior. Empieza con la Q.
- **silly:** muestra la seña anterior del video
- **start:** habla y no hace la seña
- **t:** habla y no hace la seña
- **this:** es una frase o una conversación. Visto en T14: el clip es la oración entera del video (THIS, EASY y BEAT).
- **train go sorry:** es una frase o una conversación; clip cortado; el rehecho empeora otra medida
- **v:** muestra otra seña. El rótulo dice U.
- **video game:** es una frase o una conversación
- **washington dc:** muestra la seña anterior del video. Muestra WASHINGTON, el estado.
- **wow:** es una frase o una conversación
- **youtube:** es una frase o una conversación. Visto en T14: el clip es la oración entera del video (YOUTUBE, VIDEO, DOWNLOAD y HOW).

**Fuera de Words (35),** porque son títulos de capítulo de los videos y no palabras: address common mistakes, advanced ride strategies, all together, asl bible translation, asl scrabble pieces, asl teachers, asl time grammar, avoiding staring, breaking down sad, category daily essentials, closing signals, closing thoughts, communicating without shouting, creepy creatures, expression intensity, fall intensive, fun facts, getting someones attention, group rates, happy birthday song, hey santa, increase finger dexterity, learning asl structure, lets get started, live chats, military ranks, more tips, mouth morphemes, possessive pronouns, santa says goodbye, shoulder shifting technique, signed while yelling, starbucks gift card, tips, tornado siren.

### Palabra por palabra

"Forma" es la mediana del error de las yemas; "forma en algunos tramos", su percentil 90. (W) o (M): solo en Woman o solo en Man.

| Palabra | Fuente | Estado | Causa | Qué falla en el banco | A ojo | Sin medir |
|---|---|---|---|---|---|---|
| about | lifeprint | AMARILLA |  | — |  |  |
| abstract | lifeprint | AMARILLA |  | — |  |  |
| accent | lifeprint | AMARILLA |  | — |  |  |
| accident | lhts, nuevo | AMARILLA |  | — |  |  |
| accountant | lhts, nuevo | AMARILLA |  | — |  |  |
| activity center | lhts, nuevo | AMARILLA |  | — |  |  |
| actor | lhts, nuevo | ROJA | Malla o retarget | otra zona del cuerpo (M) |  |  |
| add | lhts, nuevo | AMARILLA |  | — |  |  |
| administrator | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| adopt | lhts, nuevo | AMARILLA |  | — |  |  |
| adult | lifeprint | ROJA | Malla o retarget, Contacto | contacto con la cara, forma |  |  |
| affection | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| africa | lifeprint, nuevo | ROJA | Malla o retarget | tamaño del recorrido (M) |  |  |
| afternoon | lhts, nuevo | AMARILLA |  | — |  |  |
| again | lhts, nuevo | AMARILLA |  | — |  |  |
| against | lhts, nuevo | AMARILLA |  | — |  |  |
| age | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos, tamaño del recorrido (M), lugar (M), otra zona del cuerpo (M) |  |  |
| agency | lhts | AMARILLA |  | — |  |  |
| agent marker | lhts, nuevo | AMARILLA |  | — |  |  |
| aggressive | lifeprint, nuevo | AMARILLA |  | — |  |  |
| agree | lhts, nuevo | AMARILLA |  | — |  |  |
| agriculture | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| ai | lhts, nuevo | ROJA | Solver, Contacto | contacto con la cara (W), forma en algunos tramos |  | recorrido |
| air | lhts, nuevo | AMARILLA |  | — |  |  |
| air force | lhts, nuevo | ROJA | Contacto | mano dentro del cuerpo (W) |  |  |
| alarm | lhts | ROJA | Solver | forma en algunos tramos, salto de la mano o del codo |  |  |
| alcohol | lhts, nuevo | AMARILLA |  | — |  |  |
| algebra | lhts, nuevo | AMARILLA |  | — |  |  |
| all | lifeprint, nuevo | AMARILLA |  | — |  |  |
| all done | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos, salto de la mano o del codo |  |  |
| allergies | lhts | AMARILLA |  | — |  |  |
| alligator | lhts | ROJA | Referencia, Solver (clip cortado, sin pausa en 8 s) | forma, forma en algunos tramos |  |  |
| always | lhts | AMARILLA |  | — |  |  |
| amazon | lhts, nuevo | AMARILLA |  | — |  |  |
| amber | lifeprint, nuevo | AMARILLA |  | — |  |  |
| amen | lhts, nuevo | AMARILLA |  | — |  |  |
| america | lhts, nuevo | AMARILLA |  | — |  |  |
| american food | lhts, nuevo | AMARILLA |  | — |  |  |
| analyst | lhts, nuevo | AMARILLA |  | — |  |  |
| android | lhts, nuevo | AMARILLA |  | — |  |  |
| angel | lhts, nuevo | AMARILLA |  | — |  |  |
| angry | lhts | AMARILLA |  | — |  |  |
| animal | lifeprint | AMARILLA |  | — |  |  |
| annoying | lhts, nuevo | AMARILLA |  | — |  |  |
| anxiety | lhts, nuevo | AMARILLA |  | — |  |  |
| anxious anxiety | lhts, nuevo | AMARILLA |  | — |  |  |
| any | lifeprint | AMARILLA |  | — |  | recorrido |
| app | lhts, nuevo | AMARILLA |  | — |  |  |
| applause | lhts | ROJA | Solver | salto de la mano o del codo |  |  |
| apple | lhts, nuevo | AMARILLA |  | — |  |  |
| april | lhts, nuevo | AMARILLA |  | — |  |  |
| aquarium | lhts, nuevo | AMARILLA |  | — |  |  |
| arab | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano |  | recorrido |
| archery | lhts | AMARILLA |  | — |  |  |
| area | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| army | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| arose | lhts, nuevo | AMARILLA |  | — |  |  |
| arrest | lhts, nuevo | AMARILLA |  | — |  |  |
| arrogant | lhts, nuevo | AMARILLA |  | — |  |  |
| art | lhts | AMARILLA |  | — |  |  |
| artichoke | lhts, nuevo | ROJA | Extracción, Contacto | contacto con la cara (W) |  |  |
| artist | lhts, nuevo | AMARILLA |  | — |  |  |
| ash wednesday | lhts, nuevo | AMARILLA |  | — |  |  |
| asian | lhts, nuevo | AMARILLA |  | — |  |  |
| ask | lhts, nuevo | AMARILLA |  | — |  |  |
| asl | lhts, nuevo | ROJA | Malla o retarget | forma en algunos tramos |  |  |
| assistant | lhts | AMARILLA |  | — |  |  |
| associates degree | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| athlete | lhts, nuevo | AMARILLA |  | — |  |  |
| atm | lhts, nuevo | AMARILLA |  | — |  |  |
| atmosphere | lifeprint, nuevo | ROJA | Malla o retarget, Contacto | contacto con la cara, salto de la mano o del codo (M) |  |  |
| august | lhts, nuevo | AMARILLA |  | — |  |  |
| aunt | lhts | AMARILLA |  | — |  |  |
| austria | lifeprint, nuevo | AMARILLA |  | — |  |  |
| auto body | lhts, nuevo | AMARILLA |  | — |  |  |
| available | lifeprint | AMARILLA |  | — |  |  |
| avocado | lhts, nuevo | AMARILLA |  | — |  |  |
| awake | lhts, nuevo | AMARILLA |  | — |  |  |
| awful | lhts, nuevo | AMARILLA |  | — |  |  |
| baby | lhts | AMARILLA |  | — |  |  |
| babysitter | lhts, nuevo | AMARILLA |  | — |  |  |
| bachelors degree | lhts, nuevo | AMARILLA |  | — |  |  |
| backpack | lhts, nuevo | AMARILLA |  | — |  |  |
| backyard | lhts, nuevo | AMARILLA |  | — |  |  |
| bacon | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano, tamaño del recorrido, distinta a ciegas |  |  |
| bad | lhts, nuevo | AMARILLA |  | — |  |  |
| badminton | lhts, nuevo | AMARILLA |  | — |  |  |
| bake | lhts | AMARILLA |  | — |  |  |
| bakery | lhts, nuevo | AMARILLA |  | — |  |  |
| baking | lhts | AMARILLA |  | — |  |  |
| balance | lifeprint, nuevo | AMARILLA |  | — |  |  |
| bald | lhts, nuevo | AMARILLA |  | — |  |  |
| ball | lhts, nuevo | AMARILLA |  | — |  |  |
| ballot | lhts, nuevo | AMARILLA |  | — |  |  |
| banana | lifeprint, nuevo | AMARILLA |  | — |  |  |
| band | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| band aid | lhts, nuevo | AMARILLA |  | — |  |  |
| bandit | lifeprint | ROJA | Solver | forma (W), forma en algunos tramos |  |  |
| bangs | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| bank | lhts, nuevo | AMARILLA |  | — |  |  |
| banker | lhts, nuevo | AMARILLA |  | — |  |  |
| baptize | lhts, nuevo | AMARILLA |  | — |  |  |
| barber | lifeprint, nuevo | AMARILLA |  | — |  |  |
| barista | lhts, nuevo | AMARILLA |  | — |  |  |
| barn | lhts | AMARILLA |  | — |  |  |
| baseball | lhts | ROJA | Solver | forma, forma en algunos tramos, salto de la mano o del codo |  |  |
| basic | lifeprint | ROJA | Malla o retarget, Contacto | mano dentro del cuerpo, forma (M), tamaño del recorrido (M), salto de la mano o del codo (M) | Distinta: lugar. La mano que dibuja el círculo queda metida en el cuerpo en la mitad de los instantes. |  |
| basketball | lifeprint, nuevo | AMARILLA |  | — |  |  |
| bat | lhts | AMARILLA |  | — |  | recorrido |
| bathroom | lifeprint | ROJA | Solver | salto de la mano o del codo |  | forma y recorrido |
| batman | lifeprint, nuevo | AMARILLA |  | — |  |  |
| battery | lhts, nuevo | AMARILLA |  | — |  |  |
| bbq | lhts, nuevo | AMARILLA |  | — |  |  |
| beach | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| beach volleyball | lhts, nuevo | AMARILLA |  | — |  |  |
| bear | lhts, nuevo | AMARILLA |  | — |  |  |
| beard | lifeprint, nuevo | AMARILLA |  | — |  |  |
| bedroom | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| bee | lifeprint, nuevo | AMARILLA |  | — |  |  |
| before | lifeprint | AMARILLA |  | — |  |  |
| behavior | lhts | AMARILLA |  | — |  |  |
| believe | lhts, nuevo | ROJA | Malla o retarget | otra zona del cuerpo (M) |  |  |
| bell | lhts, nuevo | ROJA | Solver | dedos abiertos o cerrados |  |  |
| belle | lhts, nuevo | AMARILLA |  | — |  |  |
| bennett | lhts | AMARILLA |  | — |  |  |
| berry | lhts, nuevo | ROJA | Contacto | contacto entre manos |  | recorrido |
| best friend | lhts | AMARILLA |  | — |  |  |
| bethlehem | lhts, nuevo | ROJA | Malla o retarget | salto de la mano o del codo |  |  |
| better | lhts, nuevo | AMARILLA |  | — |  |  |
| bible | lhts, nuevo | ROJA | Malla o retarget | lugar (M) |  |  |
| bicycle | lhts, nuevo | AMARILLA |  | — |  |  |
| biden | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| bike | lhts, nuevo | AMARILLA |  | — |  |  |
| biking | lhts, nuevo | AMARILLA |  | — |  |  |
| billion | lifeprint | AMARILLA |  | — |  |  |
| binder | lhts, nuevo | AMARILLA |  | — |  |  |
| binoculars | lhts, nuevo | AMARILLA |  | — |  |  |
| biologist | lhts, nuevo | AMARILLA |  | — |  |  |
| biology | lhts | AMARILLA |  | — |  |  |
| bird | lhts | AMARILLA |  | — |  | recorrido |
| birthday | lhts | ROJA | Extracción, Malla o retarget | desfase, brazo que el video no muestra |  | recorrido |
| bitter | lhts, nuevo | AMARILLA |  | — |  |  |
| black | lhts | AMARILLA |  | — |  |  |
| black berry | lhts, nuevo | AMARILLA |  | — |  |  |
| blanket | lhts | AMARILLA |  | — |  | recorrido |
| bleeding | lhts, nuevo | AMARILLA |  | — |  |  |
| bless | lhts, nuevo | AMARILLA |  | — |  |  |
| blinder | lifeprint | AMARILLA |  | — |  |  |
| blinders | lifeprint | AMARILLA |  | — |  |  |
| block | lifeprint, nuevo | ROJA | Malla o retarget | tamaño del recorrido (M) |  |  |
| blood | lifeprint, nuevo | ROJA | Malla o retarget, Contacto | contacto con la cara, otra zona del cuerpo (M) |  |  |
| blood pressure | lhts, nuevo | ROJA | Solver | forma en algunos tramos |  |  |
| blouse | lhts | ROJA | Contacto | contacto con el cuello o el pecho (M) |  |  |
| blowtorch | lifeprint, nuevo | AMARILLA |  | — |  |  |
| blue | lifeprint, nuevo | AMARILLA |  | — |  |  |
| bluetooth | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| board games | lhts, nuevo | AMARILLA |  | — |  |  |
| boat | lhts, nuevo | AMARILLA |  | — |  |  |
| bobsledding | lhts, nuevo | ROJA | Solver | forma en algunos tramos, salto de la mano o del codo |  |  |
| body | lhts, nuevo | AMARILLA |  | — |  |  |
| body odor | lifeprint, nuevo | AMARILLA |  | — |  |  |
| boiling mad | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| bones | lhts, nuevo | AMARILLA |  | — |  |  |
| book | lifeprint, nuevo | AMARILLA |  | — |  |  |
| booth | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma |  |  |
| boots | lhts | ROJA | Solver | forma, forma en algunos tramos, salto de la mano o del codo |  |  |
| bored | lhts, nuevo | AMARILLA |  | — |  |  |
| boring | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| born | lifeprint, nuevo | AMARILLA |  | — |  |  |
| both | lifeprint | ROJA | Malla o retarget, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| boundaries | lhts, nuevo | AMARILLA |  | — |  |  |
| bow tie | lhts, nuevo | ROJA | Extracción, Malla o retarget | lugar (M) |  |  |
| bowling | lhts, nuevo | AMARILLA |  | — |  |  |
| boxing | lhts, nuevo | AMARILLA |  | — |  |  |
| boy | lhts | AMARILLA |  | — |  |  |
| boyfriend | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano, tamaño del recorrido |  |  |
| bra | lhts, nuevo | AMARILLA |  | — |  |  |
| bracelet | lifeprint, nuevo | AMARILLA |  | — |  |  |
| braid | lhts, nuevo | AMARILLA |  | — |  |  |
| brave | lhts, nuevo | AMARILLA |  | — |  |  |
| bread | lhts, nuevo | AMARILLA |  | — |  |  |
| break | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| breakfast | lifeprint, nuevo | ROJA | Extracción, Solver | salto de la mano o del codo |  |  |
| breathe | lhts | AMARILLA |  | — |  |  |
| brexit | lifeprint, nuevo | ROJA | Solver | dedos abiertos o cerrados, forma en algunos tramos |  |  |
| brian | lhts, nuevo | AMARILLA |  | — |  |  |
| bright | lhts, nuevo | AMARILLA |  | — |  |  |
| bring | lhts, nuevo | AMARILLA |  | — |  |  |
| bring it | lifeprint, nuevo | AMARILLA |  | — |  |  |
| bring it on | lifeprint, nuevo | AMARILLA |  | — |  |  |
| broccoli | lhts, nuevo | AMARILLA |  | — |  |  |
| broil | lifeprint | ROJA | Malla o retarget | salto de la mano o del codo |  |  |
| broke | lhts, nuevo | AMARILLA |  | — |  |  |
| broken | lhts, nuevo | AMARILLA |  | — |  |  |
| bronze | lhts | AMARILLA |  | — |  |  |
| brother | lhts, nuevo | AMARILLA |  | — |  |  |
| brown | lhts, nuevo | AMARILLA |  | — |  |  |
| bruise | lifeprint, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| brunch | lhts, nuevo | AMARILLA |  | — |  |  |
| brush hair | lhts, nuevo | AMARILLA |  | — |  |  |
| brush teeth | lhts, nuevo | AMARILLA |  | — |  |  |
| bug | lifeprint, nuevo | AMARILLA |  | — |  |  |
| building | lhts, nuevo | AMARILLA |  | — |  |  |
| bull | lifeprint, nuevo | AMARILLA |  | — |  |  |
| bun | lhts, nuevo | AMARILLA |  | — |  |  |
| bunny | lhts, nuevo | ROJA | Solver | dedos abiertos o cerrados |  |  |
| burn | lhts, nuevo | AMARILLA |  | — |  |  |
| burrito | lhts, nuevo | ROJA | Contacto | contacto con la cara |  |  |
| bus | lhts, nuevo | AMARILLA |  | — |  |  |
| bush | lhts, nuevo | AMARILLA |  | — |  |  |
| business | lhts, nuevo | AMARILLA |  | — |  |  |
| busy | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| butter | lhts, nuevo | AMARILLA |  | — |  |  |
| butterfly | lifeprint, nuevo | ROJA | Solver | forma en algunos tramos (W) |  |  |
| buttermilk | lifeprint, nuevo | AMARILLA |  | — |  |  |
| button | lifeprint, nuevo | AMARILLA |  | — |  |  |
| buttons | lhts, nuevo | AMARILLA |  | — |  |  |
| buy | lhts, nuevo | AMARILLA |  | — |  |  |
| bye | lifeprint, nuevo | AMARILLA |  | — |  | recorrido |
| bye disney | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos, salto de la mano o del codo |  |  |
| c | lhts | ROJA | Malla o retarget | salto de la mano o del codo |  |  |
| cabinet | lhts, nuevo | AMARILLA |  | — |  |  |
| cafeteria | lifeprint, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano, tamaño del recorrido |  |  |
| cake | lhts, nuevo | AMARILLA |  | — |  |  |
| calculator | lifeprint | ROJA | Malla o retarget | tamaño del recorrido (M) |  |  |
| calculus | lifeprint, nuevo | AMARILLA |  | — |  |  |
| call | lhts, nuevo | ROJA | Malla o retarget | forma en algunos tramos (M) |  |  |
| calm | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| calm down | lhts | ROJA | Referencia, Solver (clip cortado, sin pausa en 8 s) | forma, forma en algunos tramos |  |  |
| camel | lhts, nuevo | AMARILLA |  | — |  |  |
| camp | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano |  |  |
| can | lifeprint | AMARILLA |  | — |  |  |
| candidate | lhts, nuevo | AMARILLA |  | — |  |  |
| candle | lhts, nuevo | AMARILLA |  | — |  |  |
| candy | lhts, nuevo | ROJA | Solver, Malla o retarget | tamaño del recorrido, salto de la mano o del codo |  |  |
| candy cane | lhts, nuevo | AMARILLA |  | — |  |  |
| canoeing | lhts, nuevo | AMARILLA |  | — |  |  |
| cant | lhts, nuevo | AMARILLA |  | — |  |  |
| cant go | lhts, nuevo | AMARILLA |  | — |  |  |
| canyon | lhts, nuevo | AMARILLA |  | — |  |  |
| cap | lhts, nuevo | ROJA | Extracción | brazo que el video no muestra |  |  |
| car | lifeprint, nuevo | AMARILLA |  | — |  |  |
| car dealership | lhts, nuevo | AMARILLA |  | — |  |  |
| caramel | lifeprint, nuevo | AMARILLA |  | — |  |  |
| card | lhts, nuevo | AMARILLA |  | — |  |  |
| card games | lhts, nuevo | AMARILLA |  | — |  |  |
| care | lhts | AMARILLA |  | — |  |  |
| carpenter | lhts | ROJA | Referencia, Solver (clip cortado; el rehecho empeora otra medida) | forma, forma en algunos tramos |  |  |
| carrot | lifeprint, nuevo | AMARILLA |  | — |  |  |
| case manager | lhts, nuevo | AMARILLA |  | — |  |  |
| cash | lhts, nuevo | AMARILLA |  | — |  |  |
| cashier | lhts | AMARILLA |  | — |  |  |
| cast | lhts, nuevo | ROJA | Extracción, Solver | forma, forma en algunos tramos, salto de la mano o del codo, brazo que el video no muestra |  |  |
| cat | lhts, nuevo | AMARILLA |  | — |  |  |
| catch | lhts, nuevo | AMARILLA |  | — |  |  |
| caucasian | lhts, nuevo | AMARILLA |  | — |  |  |
| celebrate | lhts, nuevo | AMARILLA |  | — |  |  |
| cell phone | lhts, nuevo | AMARILLA |  | — |  |  |
| cemetery | lhts, nuevo | AMARILLA |  | — |  |  |
| censor | lifeprint, nuevo | AMARILLA |  | — |  |  |
| cents | lhts, nuevo | AMARILLA |  | — |  |  |
| cereal | lifeprint, nuevo | AMARILLA |  | — |  |  |
| certificate | lhts, nuevo | ROJA | Malla o retarget | salto de la mano o del codo (M) |  |  |
| chair | lhts, nuevo | AMARILLA |  | — |  |  |
| change | lifeprint | ROJA | Solver, Malla o retarget, Contacto | contacto entre manos, forma, forma en algunos tramos (W), tamaño del recorrido (M) |  |  |
| change clothes | lhts, nuevo | AMARILLA |  | — |  |  |
| character | lhts, nuevo | AMARILLA |  | — |  |  |
| chase | lhts, nuevo | AMARILLA |  | — |  |  |
| chat | lhts, nuevo | AMARILLA |  | — |  |  |
| cheap | lhts, nuevo | ROJA | Contacto | mano dentro del cuerpo |  |  |
| cheat | lifeprint, nuevo | AMARILLA |  | — |  |  |
| check | lhts, nuevo | AMARILLA |  | — |  |  |
| check off | lifeprint | ROJA | Malla o retarget | forma |  |  |
| cheer | lhts, nuevo | AMARILLA |  | — |  |  |
| cheerful | lhts | AMARILLA |  | — |  |  |
| cheerleader | lhts | ROJA | Referencia (clip cortado; el rehecho empeora otra medida) | — |  |  |
| cheese | lhts, nuevo | AMARILLA |  | — |  |  |
| cheesecake | lifeprint, nuevo | AMARILLA |  | — |  |  |
| chef | lhts, nuevo | AMARILLA |  | — |  |  |
| chemist | lhts, nuevo | AMARILLA |  | — |  |  |
| chemistry | lhts | ROJA | Solver | salto de la mano o del codo |  |  |
| cherish | lhts, nuevo | AMARILLA |  | — |  |  |
| cherry | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| chicken | lifeprint, nuevo | AMARILLA |  | — |  |  |
| child | lhts, nuevo | AMARILLA |  | — |  |  |
| children | lhts, nuevo | AMARILLA |  | — |  |  |
| chimney | lhts, nuevo | AMARILLA |  | — |  |  |
| chips | lhts, nuevo | AMARILLA |  | — |  |  |
| chiropractor | lhts, nuevo | ROJA | Solver | forma en algunos tramos |  |  |
| chocolate | lhts, nuevo | AMARILLA |  | — |  |  |
| choices | lhts, nuevo | AMARILLA |  | — |  |  |
| choir | lhts | AMARILLA |  | — |  |  |
| christmas | lifeprint, nuevo | AMARILLA |  | — |  |  |
| christmas card | lhts, nuevo | AMARILLA |  | — |  |  |
| christmas eve | lhts | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano, temblor |  |  |
| christmas stockings | lhts, nuevo | AMARILLA |  | — |  |  |
| chubby | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| church | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| cinderella | lhts, nuevo | AMARILLA |  | — |  |  |
| cinnamon | lhts, nuevo | AMARILLA |  | — |  |  |
| cite | lifeprint, nuevo | AMARILLA |  | — |  |  |
| citizen | lhts, nuevo | ROJA | Extracción, Solver | salto de la mano o del codo, brazo que el video no muestra |  |  |
| clam | lifeprint, nuevo | AMARILLA |  | — |  |  |
| class | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| clean | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| clinic | lhts, nuevo | AMARILLA |  | — |  |  |
| clinton | lhts | ROJA | Solver | salto de la mano o del codo |  |  |
| clipboard | lifeprint, nuevo | AMARILLA |  | — |  |  |
| closet | lhts, nuevo | AMARILLA |  | — |  |  |
| clothes | lhts, nuevo | AMARILLA |  | — |  |  |
| clothing store | lhts, nuevo | AMARILLA |  | — |  |  |
| cloud | lifeprint, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| clouds | lhts, nuevo | AMARILLA |  | — |  |  |
| coach | lhts, nuevo | AMARILLA |  | — |  |  |
| coast guard | lhts, nuevo | AMARILLA |  | — |  |  |
| coat | lhts, nuevo | ROJA | Contacto | mano dentro del cuerpo |  |  |
| cobra | lhts, nuevo | AMARILLA |  | — |  |  |
| coffee | lhts, nuevo | AMARILLA |  | — |  |  |
| coffee shop | lhts, nuevo | AMARILLA |  | — |  |  |
| coke | lhts, nuevo | AMARILLA |  | — |  |  |
| cold | lhts | AMARILLA |  | — |  |  |
| collar | lifeprint, nuevo | AMARILLA |  | — |  |  |
| collect | lhts, nuevo | AMARILLA |  | — |  |  |
| college | lhts, nuevo | AMARILLA |  | — |  |  |
| color | lhts, nuevo | ROJA | Contacto | mano dentro del cuerpo (M) |  |  |
| columbus day | lhts, nuevo | ROJA | Malla o retarget | salto de la mano o del codo (M) |  |  |
| comb | lhts, nuevo | AMARILLA |  | — |  |  |
| come | lifeprint, nuevo | AMARILLA |  | — |  |  |
| come again | lhts, nuevo | AMARILLA |  | — |  |  |
| come here | lhts, nuevo | AMARILLA |  | — |  |  |
| come here please | lhts, nuevo | AMARILLA |  | — |  |  |
| comfort | lhts, nuevo | AMARILLA |  | — |  |  |
| comfortable | lhts, nuevo | AMARILLA |  | — |  |  |
| communion | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| community | lhts, nuevo | AMARILLA |  | — |  |  |
| complain | lhts, nuevo | AMARILLA |  | — |  |  |
| computer programmer | lhts, nuevo | AMARILLA |  | — |  |  |
| concussion | lhts | AMARILLA |  | — |  |  |
| confidential | lifeprint, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma |  |  |
| conflict | lhts, nuevo | AMARILLA |  | — |  |  |
| confused | lhts, nuevo | AMARILLA |  | — |  |  |
| congratulations | lhts, nuevo | AMARILLA |  | — |  |  |
| congress | lhts | ROJA | Extracción, Solver | salto de la mano o del codo, brazo que el video no muestra |  |  |
| connect | lhts, nuevo | AMARILLA |  | — |  |  |
| conquer | lhts, nuevo | AMARILLA |  | — |  |  |
| considerate | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| construction worker | lhts, nuevo | AMARILLA |  | — |  |  |
| contact | lhts, nuevo | AMARILLA |  | — |  |  |
| contractor | lhts, nuevo | AMARILLA |  | — |  |  |
| cook | lhts, nuevo | AMARILLA |  | — |  |  |
| cookie | lhts, nuevo | ROJA | Malla o retarget | tamaño del recorrido (M) |  |  |
| cookies | lhts, nuevo | AMARILLA |  | — |  |  |
| cool | lhts | AMARILLA |  | — |  |  |
| cooperate | lhts, nuevo | AMARILLA |  | — |  |  |
| corn | lifeprint, nuevo | AMARILLA |  | — |  |  |
| corn maze | lhts, nuevo | AMARILLA |  | — |  |  |
| corna | lifeprint | AMARILLA |  | — |  |  |
| cost | lhts, nuevo | AMARILLA |  | — |  |  |
| cotton | lhts, nuevo | AMARILLA |  | — |  |  |
| cough | lifeprint, nuevo | AMARILLA |  | — |  |  |
| council | lhts | AMARILLA |  | — |  |  |
| counsel | lhts, nuevo | ROJA | Contacto | contacto con la cara |  |  |
| counselor | lhts, nuevo | AMARILLA |  | — |  |  |
| country | lhts | AMARILLA |  | — |  |  |
| cousin | lhts | AMARILLA |  | — |  |  |
| covid | lifeprint | ROJA | Solver | salto de la mano o del codo |  |  |
| cow | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| cpc | lifeprint | AMARILLA |  | — |  |  |
| crab | lhts, nuevo | AMARILLA |  | — |  |  |
| crackers | lifeprint, nuevo | AMARILLA |  | — |  |  |
| crayon | lifeprint, nuevo | ROJA | Solver | dedos abiertos o cerrados |  |  |
| crayons | lhts, nuevo | AMARILLA |  | — |  |  |
| cream | lifeprint, nuevo | AMARILLA |  | — |  |  |
| creative | lhts | AMARILLA |  | — |  |  |
| credit | lhts, nuevo | AMARILLA |  | — |  |  |
| credit card | lhts, nuevo | AMARILLA |  | — |  |  |
| crib | lhts, nuevo | AMARILLA |  | — |  |  |
| cricket | lifeprint, nuevo | AMARILLA |  | — |  |  |
| crochet | lhts | AMARILLA |  | — |  |  |
| crocodile | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| cross | lhts | AMARILLA |  | — |  |  |
| cross country | lhts | ROJA | Referencia, Solver, Contacto (clip cortado; el rehecho empeora otra medida) | salto de la mano o del codo, contacto entre manos (M) |  |  |
| cross country skiing | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| crucify | lhts, nuevo | AMARILLA |  | — |  |  |
| cruise | lhts | ROJA | Solver | salto de la mano o del codo |  |  |
| cry | lhts | AMARILLA |  | — |  |  |
| cuba | lifeprint, nuevo | AMARILLA |  | — |  |  |
| cubicle | lifeprint, nuevo | ROJA | Contacto | contacto entre manos |  |  |
| cucumber | lhts, nuevo | AMARILLA |  | — |  |  |
| curious | lhts, nuevo | ROJA | Malla o retarget | otra zona del cuerpo (M) |  | recorrido |
| curling | lhts, nuevo | AMARILLA |  | — |  |  |
| curly hair | lhts, nuevo | AMARILLA |  | — |  |  |
| current | lhts, nuevo | AMARILLA |  | — |  |  |
| cut | lifeprint, nuevo | ROJA | Contacto | contacto entre manos |  |  |
| cut hands | lhts, nuevo | AMARILLA |  | — |  |  |
| cute | lhts, nuevo | AMARILLA |  | — |  |  |
| d | lhts, nuevo | AMARILLA |  | — |  |  |
| dad | lhts | ROJA | Solver | salto de la mano o del codo |  | recorrido |
| daisy duck | lhts, nuevo | AMARILLA |  | — |  |  |
| dance | lifeprint, nuevo | AMARILLA |  | — |  |  |
| danger | lhts, nuevo | AMARILLA |  | — |  |  |
| dark | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| database | lhts, nuevo | AMARILLA |  | — |  |  |
| date | lhts, nuevo | AMARILLA |  | — |  |  |
| dating | lhts, nuevo | ROJA | Solver | dedos abiertos o cerrados |  |  |
| daughter | lhts, nuevo | AMARILLA |  | — |  |  |
| day | lhts, nuevo | AMARILLA |  | — |  |  |
| days | lhts, nuevo | AMARILLA |  | — |  |  |
| deaf | lhts, nuevo | AMARILLA |  | — |  |  |
| death | lhts, nuevo | AMARILLA |  | — |  |  |
| debate | lhts, nuevo | AMARILLA |  | — |  |  |
| debit card | lhts, nuevo | AMARILLA |  | — |  |  |
| debt | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| december | lhts | AMARILLA |  | — |  | recorrido |
| decimals | lhts | AMARILLA |  | — |  |  |
| decorate | lifeprint, nuevo | ROJA | Contacto | contacto entre manos |  |  |
| deep | lhts, nuevo | AMARILLA |  | — |  |  |
| deer | lifeprint, nuevo | AMARILLA |  | — |  |  |
| defense | lhts, nuevo | ROJA | Solver | forma en algunos tramos |  |  |
| delicious | lhts, nuevo | ROJA | Contacto | contacto con la cara |  |  |
| delivery driver | lhts, nuevo | AMARILLA |  | — |  |  |
| democrat | lhts | AMARILLA |  | — |  |  |
| dental assistant | lhts, nuevo | AMARILLA |  | — |  |  |
| dentist | lhts, nuevo | AMARILLA |  | — |  |  |
| deploy | lhts, nuevo | AMARILLA |  | — |  |  |
| deposit | lhts | ROJA | Solver, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos, tamaño del recorrido (M) |  |  |
| depression | lhts, nuevo | AMARILLA |  | — |  |  |
| desert | lhts | ROJA | Referencia, Solver, Malla o retarget (clip cortado; el rehecho empeora otra medida) | forma, forma en algunos tramos, otra zona del cuerpo (M) |  |  |
| designer | lhts, nuevo | AMARILLA |  | — |  |  |
| dessert | lhts, nuevo | AMARILLA |  | — |  |  |
| devil | lhts | AMARILLA |  | — |  |  |
| diaper | lifeprint, nuevo | AMARILLA |  | — |  | recorrido |
| diapers | lifeprint, nuevo | AMARILLA |  | — |  |  |
| diet | lifeprint, nuevo | AMARILLA |  | — |  |  |
| digress | lifeprint, nuevo | AMARILLA |  | — |  |  |
| dinner | lifeprint, nuevo | AMARILLA |  | — |  |  |
| dinosaur | lifeprint, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| diploma | lhts, nuevo | AMARILLA |  | — |  |  |
| director | lhts, nuevo | AMARILLA |  | — |  |  |
| dirty | lifeprint, nuevo | AMARILLA |  | — |  |  |
| disagree | lhts, nuevo | AMARILLA |  | — |  |  |
| disappoint | lhts, nuevo | AMARILLA |  | — |  |  |
| disaster | lhts, nuevo | AMARILLA |  | — |  |  |
| discharge | lhts, nuevo | AMARILLA |  | — |  |  |
| disgusted | lhts, nuevo | AMARILLA |  | — |  |  |
| dishes | lhts | AMARILLA |  | — |  |  |
| disney | lhts, nuevo | AMARILLA |  | — |  |  |
| divide | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| diving | lhts, nuevo | AMARILLA |  | — |  |  |
| divorce | lhts, nuevo | AMARILLA |  | — |  |  |
| divorced | lhts, nuevo | AMARILLA |  | — |  |  |
| diwali | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| dizzy | lhts, nuevo | AMARILLA |  | — |  |  |
| doctor | lhts | ROJA | Solver | forma, forma en algunos tramos, salto de la mano o del codo |  |  |
| doctors office | lhts, nuevo | AMARILLA |  | — |  |  |
| dog | lifeprint, nuevo | AMARILLA |  | — |  |  |
| doll | lhts | AMARILLA |  | — |  | recorrido |
| dollar | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma |  |  |
| dolphin | lhts, nuevo | AMARILLA |  | — |  |  |
| domino's | lifeprint | AMARILLA |  | — |  |  |
| donkey | lhts, nuevo | ROJA | Solver | tamaño del recorrido |  |  |
| door | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| dozen | lifeprint, nuevo | AMARILLA |  | — |  |  |
| dragonfly | lifeprint, nuevo | AMARILLA |  | — |  |  |
| draw | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, tamaño del recorrido |  |  |
| dress | lhts, nuevo | AMARILLA |  | — |  |  |
| drink | lhts | AMARILLA |  | — |  |  |
| drive | lifeprint, nuevo | AMARILLA |  | — |  |  |
| drop | lifeprint | AMARILLA |  | — |  |  |
| drug | lhts, nuevo | AMARILLA |  | — |  |  |
| dry | lifeprint, nuevo | AMARILLA |  | — |  |  |
| duck | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| duty | lhts, nuevo | AMARILLA |  | — |  |  |
| e | lhts | AMARILLA |  | — |  |  |
| each | lhts, nuevo | AMARILLA |  | — |  |  |
| ear | lifeprint | AMARILLA |  | — |  | forma y recorrido |
| ear piercing | lhts, nuevo | AMARILLA |  | — |  |  |
| early | lifeprint, nuevo | AMARILLA |  | — |  |  |
| earn | lhts, nuevo | AMARILLA |  | — |  |  |
| earring | lhts | AMARILLA |  | — |  |  |
| ears | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| earth | lhts, nuevo | AMARILLA |  | — |  |  |
| earthquake | lhts, nuevo | AMARILLA |  | — |  |  |
| easter | lhts, nuevo | AMARILLA |  | — |  |  |
| eat | lifeprint | ROJA | Solver, Malla o retarget, Contacto | contacto con la cara (W), forma, forma en algunos tramos, lugar (M) |  |  |
| eat breakfast | lhts, nuevo | AMARILLA |  | — |  |  |
| eat dinner | lhts, nuevo | AMARILLA |  | — |  |  |
| eat food | lhts, nuevo | AMARILLA |  | — |  |  |
| eat lunch | lhts, nuevo | AMARILLA |  | — |  |  |
| ebola | lifeprint, nuevo | ROJA | Solver | forma en algunos tramos |  |  |
| economics | lhts, nuevo | AMARILLA |  | — |  |  |
| economist | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, tamaño del recorrido |  |  |
| editor | lhts | AMARILLA |  | — |  | recorrido |
| egg | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| egypt | lifeprint | ROJA | Solver | salto de la mano o del codo |  |  |
| eight | lhts | AMARILLA |  | — |  |  |
| eight dollars | lifeprint, nuevo | AMARILLA |  | — |  |  |
| eighteen | lhts, nuevo | AMARILLA |  | — |  |  |
| election | lhts, nuevo | AMARILLA |  | — |  |  |
| electrician | lhts, nuevo | AMARILLA |  | — |  |  |
| electronic payment | lhts, nuevo | AMARILLA |  | — |  |  |
| elementary | lhts, nuevo | AMARILLA |  | — |  |  |
| elephant | lhts, nuevo | AMARILLA |  | — |  |  |
| elevator | lhts, nuevo | AMARILLA |  | — |  |  |
| eleven | lhts | AMARILLA |  | — |  |  |
| elf | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| email | lhts, nuevo | ROJA | Contacto | contacto con la cara |  |  |
| embarrassed | lhts | ROJA | Solver | forma en algunos tramos |  |  |
| emergency | lhts, nuevo | AMARILLA |  | — |  |  |
| emotional | lhts, nuevo | AMARILLA |  | — |  |  |
| emotions | lifeprint | AMARILLA |  | — |  |  |
| emt | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| engaged | lhts | AMARILLA |  | — |  |  |
| engineer | lhts, nuevo | AMARILLA |  | — |  |  |
| engineering | lhts | AMARILLA |  | — |  |  |
| england | lifeprint, nuevo | ROJA | Malla o retarget | forma en algunos tramos (W) |  |  |
| english | lhts, nuevo | AMARILLA |  | — |  |  |
| enlist | lhts | ROJA | Referencia, Malla o retarget, Contacto (clip cortado; el rehecho empeora otra medida) | contacto entre manos, forma (M) |  |  |
| entrance | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| entrepreneur | lhts, nuevo | AMARILLA |  | — |  |  |
| environment | lhts, nuevo | AMARILLA |  | — |  |  |
| equal | lhts, nuevo | AMARILLA |  | — |  |  |
| equality | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano, tamaño del recorrido |  |  |
| equation | lhts, nuevo | AMARILLA |  | — |  |  |
| er | lhts | AMARILLA |  | — |  |  |
| eraser | lhts, nuevo | AMARILLA |  | — |  |  |
| errands | lhts, nuevo | AMARILLA |  | — |  |  |
| ethnicity | lhts, nuevo | AMARILLA |  | — |  |  |
| europe | lifeprint | AMARILLA |  | — |  |  |
| evacuate | lhts, nuevo | AMARILLA |  | — |  |  |
| every afternoon | lhts, nuevo | AMARILLA |  | — |  |  |
| every day | lhts, nuevo | AMARILLA |  | — |  |  |
| every monday | lhts, nuevo | AMARILLA |  | — |  |  |
| every month | lhts | ROJA | Solver, Contacto | contacto con la cara, forma en algunos tramos, salto de la mano o del codo |  |  |
| every morning | lhts | ROJA | Malla o retarget | forma (W) |  |  |
| every night | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| every week | lhts, nuevo | AMARILLA |  | — |  |  |
| every year | lhts, nuevo | AMARILLA |  | — |  |  |
| example | lifeprint, nuevo | ROJA | Extracción, Solver | salto de la mano o del codo |  |  |
| exchange | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| excited | lhts, nuevo | AMARILLA |  | — |  |  |
| excuse me | lhts, nuevo | AMARILLA |  | — |  |  |
| exercise | lhts | ROJA | Malla o retarget | forma (W) |  |  |
| exhausted | lhts, nuevo | AMARILLA |  | — |  |  |
| exit | lhts, nuevo | AMARILLA |  | — |  |  |
| expensive | lhts, nuevo | AMARILLA |  | — |  |  |
| expire | lhts, nuevo | AMARILLA |  | — |  |  |
| explain | lhts, nuevo | AMARILLA |  | — |  |  |
| extension cord | lifeprint, nuevo | AMARILLA |  | — |  |  |
| eye contact | lhts, nuevo | AMARILLA |  | — |  |  |
| eyes | lhts | AMARILLA |  | — |  |  |
| eyeth | lifeprint | AMARILLA |  | — |  |  |
| f | lhts | AMARILLA |  | — |  |  |
| fabric | lhts, nuevo | AMARILLA |  | — |  |  |
| face | lhts, nuevo | AMARILLA |  | — |  |  |
| facebook | lhts | AMARILLA |  | — |  |  |
| facial tissue paper | lhts, nuevo | AMARILLA |  | — |  |  |
| fact | lhts, nuevo | AMARILLA |  | — |  |  |
| fair | lhts, nuevo | AMARILLA |  | — |  |  |
| faith | lhts, nuevo | ROJA | Solver | forma en algunos tramos (W) |  |  |
| fall | lhts | AMARILLA |  | — |  |  |
| family | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara, contacto entre manos, forma (M) |  |  |
| far | lhts, nuevo | AMARILLA |  | — |  |  |
| farmer | lhts, nuevo | AMARILLA |  | — |  |  |
| fast | lhts, nuevo | AMARILLA |  | — |  |  |
| fast food | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| fasting | lifeprint, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano |  |  |
| father | lifeprint | AMARILLA |  | — |  |  |
| fathers day | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| favorite | lhts, nuevo | AMARILLA |  | — |  |  |
| fear | lhts, nuevo | AMARILLA |  | — |  |  |
| feast | lhts, nuevo | AMARILLA |  | — |  |  |
| february | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| federal | lhts, nuevo | AMARILLA |  | — |  |  |
| fee | lhts, nuevo | ROJA | Solver | forma en algunos tramos |  |  |
| feed | lhts, nuevo | AMARILLA |  | — |  |  |
| feel | lhts, nuevo | AMARILLA |  | — |  |  |
| feelings | lhts, nuevo | AMARILLA |  | — |  |  |
| feet | lhts, nuevo | AMARILLA |  | — |  |  |
| fencing | lhts, nuevo | AMARILLA |  | — |  |  |
| ferry | lhts, nuevo | ROJA | Solver | tamaño del recorrido |  |  |
| fever | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara (M), lugar (M) |  |  |
| fiction | lhts | AMARILLA |  | — |  |  |
| field | lhts, nuevo | AMARILLA |  | — |  |  |
| fifteen | lhts | AMARILLA |  | — |  |  |
| fifteen dollars | lifeprint | ROJA | Solver | forma, forma en algunos tramos |  |  |
| fifty five | lifeprint, nuevo | AMARILLA |  | — |  |  |
| figure skating | lhts, nuevo | AMARILLA |  | — |  |  |
| filipino | lifeprint | AMARILLA |  | — |  |  |
| find | lifeprint, nuevo | AMARILLA |  | — |  |  |
| fine | lhts, nuevo | AMARILLA |  | — |  |  |
| finish | lifeprint | ROJA | Solver | forma (W), forma en algunos tramos |  |  |
| fire | lifeprint | AMARILLA |  | — |  |  |
| fire station | lhts, nuevo | AMARILLA |  | — |  |  |
| firefighter | lifeprint | ROJA | Solver | salto de la mano o del codo |  |  |
| fireman | lhts, nuevo | ROJA | Malla o retarget | lugar (M) |  |  |
| fireworks | lhts | ROJA | Referencia, Malla o retarget (clip cortado; el rehecho empeora otra medida) | forma en algunos tramos |  |  |
| first | lifeprint, nuevo | ROJA | Solver | forma en algunos tramos (M) |  |  |
| fish | lhts, nuevo | AMARILLA |  | — |  |  |
| fisherman | lhts, nuevo | AMARILLA |  | — |  |  |
| fishing | lifeprint, nuevo | AMARILLA |  | — |  |  |
| fit | lhts | ROJA | Solver, Contacto | contacto con la cara, forma en algunos tramos |  |  |
| five | lhts, nuevo | AMARILLA |  | — |  |  |
| flag | lhts, nuevo | AMARILLA |  | — |  |  |
| flag day | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| flamingo | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| flashlight | lifeprint, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, distinta a ciegas |  |  |
| flight attendant | lhts | ROJA | Referencia, Solver (clip cortado; el rehecho empeora otra medida) | forma, forma en algunos tramos |  |  |
| flirt | lhts, nuevo | ROJA | Contacto | contacto con la cara |  |  |
| flood | lhts, nuevo | AMARILLA |  | — |  |  |
| floor | lhts, nuevo | AMARILLA |  | — |  |  |
| florist | lhts, nuevo | AMARILLA |  | — |  |  |
| flower | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| flower arrangement | lhts, nuevo | AMARILLA |  | — |  |  |
| flower shop | lhts, nuevo | AMARILLA |  | — |  |  |
| flowers | lhts, nuevo | AMARILLA |  | — |  |  |
| flu | lhts, nuevo | AMARILLA |  | — |  |  |
| fly | lhts, nuevo | AMARILLA |  | — |  |  |
| focus | lhts, nuevo | AMARILLA |  | — |  |  |
| folder | lhts, nuevo | AMARILLA |  | — |  |  |
| follow | lhts, nuevo | AMARILLA |  | — |  |  |
| food | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| food bank | lhts, nuevo | AMARILLA |  | — |  |  |
| football | lhts, nuevo | AMARILLA |  | — |  |  |
| for | lifeprint, nuevo | AMARILLA |  | — |  |  |
| forest | lhts, nuevo | AMARILLA |  | — |  |  |
| forget | lhts | AMARILLA |  | — |  |  |
| forgetful | lhts, nuevo | AMARILLA |  | — |  |  |
| forgive | lhts, nuevo | AMARILLA |  | — |  |  |
| forty | lhts, nuevo | AMARILLA |  | — |  |  |
| fossil | lifeprint, nuevo | AMARILLA |  | — |  |  |
| foster | lhts, nuevo | AMARILLA |  | — |  |  |
| four | lhts, nuevo | AMARILLA |  | — |  |  |
| four dollars | lifeprint | AMARILLA |  | — |  |  |
| fourteen | lhts, nuevo | AMARILLA |  | — |  |  |
| fox | lhts, nuevo | AMARILLA |  | — |  |  |
| foyer | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| fractions | lhts, nuevo | AMARILLA |  | — |  |  |
| frankenstein | lhts, nuevo | AMARILLA |  | — |  |  |
| freak out | lifeprint, nuevo | AMARILLA |  | — |  |  |
| freckles | lhts, nuevo | AMARILLA |  | — |  |  |
| free | lhts | AMARILLA |  | — |  |  |
| freedom | lhts, nuevo | ROJA | Solver | salto de la mano o del codo (W) |  |  |
| freeze | lhts | AMARILLA |  | — |  |  |
| french food | lhts | AMARILLA |  | — |  |  |
| french fries | lhts, nuevo | AMARILLA |  | — |  |  |
| freshman | lhts, nuevo | ROJA | Contacto | contacto entre manos (W) |  |  |
| friday | lhts | AMARILLA |  | — |  |  |
| friend | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| friendly | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano, tamaño del recorrido |  |  |
| friends | lhts, nuevo | AMARILLA |  | — |  |  |
| frog | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| from | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| front yard | lhts, nuevo | AMARILLA |  | — |  |  |
| fruit | lifeprint, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| frustrated | lhts, nuevo | AMARILLA |  | — |  |  |
| full | lhts | AMARILLA |  | — |  | recorrido |
| fun | lifeprint, nuevo | AMARILLA |  | — |  |  |
| funny | lhts, nuevo | AMARILLA |  | — |  |  |
| future | lhts | AMARILLA |  | — |  |  |
| g | lhts, nuevo | ROJA | Solver | forma en algunos tramos |  |  |
| game room | lhts, nuevo | AMARILLA |  | — |  |  |
| games | lhts, nuevo | AMARILLA |  | — |  |  |
| garage | lhts, nuevo | AMARILLA |  | — |  |  |
| gardening | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| garlic | lifeprint | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano |  |  |
| gas station | lhts, nuevo | AMARILLA |  | — |  |  |
| generous | lhts, nuevo | AMARILLA |  | — |  |  |
| geography | lhts, nuevo | AMARILLA |  | — |  |  |
| geometry | lhts, nuevo | AMARILLA |  | — |  |  |
| germany | lifeprint, nuevo | AMARILLA |  | — |  |  |
| get dressed | lhts, nuevo | AMARILLA |  | — |  |  |
| get ready | lhts | AMARILLA |  | — |  |  |
| get together | lhts | AMARILLA |  | — |  |  |
| get up | lhts | ROJA | Solver | forma, forma en algunos tramos, salto de la mano o del codo |  |  |
| getaway | lhts, nuevo | AMARILLA |  | — |  |  |
| geyser | lifeprint, nuevo | AMARILLA |  | — |  |  |
| ghost | lhts, nuevo | AMARILLA |  | — |  |  |
| gift | lhts, nuevo | AMARILLA |  | — |  |  |
| gift shop | lhts | ROJA | Referencia, Malla o retarget (clip cortado; el rehecho empeora otra medida) | forma, forma en algunos tramos |  |  |
| gifts | lhts, nuevo | AMARILLA |  | — |  |  |
| gingerbread | lhts, nuevo | AMARILLA |  | — |  |  |
| giraffe | lhts, nuevo | AMARILLA |  | — |  |  |
| girl | lhts, nuevo | AMARILLA |  | — |  |  |
| girlfriend | lhts, nuevo | AMARILLA |  | — |  |  |
| give | lhts, nuevo | AMARILLA |  | — |  |  |
| glass | lhts, nuevo | AMARILLA |  | — |  |  |
| glasses | lifeprint, nuevo | AMARILLA |  | — |  |  |
| glory | lhts | ROJA | Solver | salto de la mano o del codo |  |  |
| gloves | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano |  |  |
| glue | lhts, nuevo | AMARILLA |  | — |  |  |
| go | lifeprint, nuevo | AMARILLA |  | — |  |  |
| goal | lhts, nuevo | AMARILLA |  | — |  |  |
| goat | lifeprint, nuevo | AMARILLA |  | — |  |  |
| goatee | lhts, nuevo | AMARILLA |  | — |  |  |
| god | lhts, nuevo | AMARILLA |  | — |  |  |
| god bless america | lhts, nuevo | AMARILLA |  | — |  |  |
| gold | lifeprint, nuevo | AMARILLA |  | — |  |  |
| golf | lifeprint, nuevo | AMARILLA |  | — |  |  |
| good | lifeprint, nuevo | AMARILLA |  | — |  |  |
| good bye | lhts | AMARILLA |  | — |  |  |
| good friday | lhts, nuevo | AMARILLA |  | — |  |  |
| good morning | lhts, nuevo | AMARILLA |  | — |  |  |
| good night | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| goodbye | lhts | ROJA | Malla o retarget | tamaño del recorrido (W) |  |  |
| goofy | lhts, nuevo | AMARILLA |  | — |  |  |
| google | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano |  |  |
| goose | lifeprint, nuevo | AMARILLA |  | — |  |  |
| gorilla | lhts | AMARILLA |  | — |  |  |
| government | lhts | AMARILLA |  | — |  |  |
| grace | lhts | AMARILLA |  | — |  |  |
| graduate | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos, tamaño del recorrido (M) |  |  |
| graduation cap | lhts, nuevo | AMARILLA |  | — |  |  |
| graduation gown | lhts, nuevo | AMARILLA |  | — |  |  |
| graduation tassel | lhts | AMARILLA |  | — |  |  |
| gram | lifeprint, nuevo | AMARILLA |  | — |  |  |
| grandchildren | lhts, nuevo | AMARILLA |  | — |  |  |
| granddaughter | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| grandfather | lhts, nuevo | AMARILLA |  | — |  |  |
| grandma | lhts, nuevo | AMARILLA |  | — |  |  |
| grandmother | lhts | AMARILLA |  | — |  |  |
| grandpa | lhts, nuevo | AMARILLA |  | — |  |  |
| grandparents day | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| grandson | lhts, nuevo | AMARILLA |  | — |  |  |
| grapes | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma |  |  |
| grass | lhts, nuevo | AMARILLA |  | — |  |  |
| grateful | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| grave | lhts, nuevo | AMARILLA |  | — |  |  |
| gravy | lhts, nuevo | AMARILLA |  | — |  |  |
| gray | lhts, nuevo | AMARILLA |  | — |  |  |
| greasy | lhts | AMARILLA |  | — |  |  |
| great | lifeprint, nuevo | AMARILLA |  | — |  |  |
| great grandma | lifeprint, nuevo | AMARILLA |  | — |  |  |
| great grandpa | lifeprint | ROJA | Solver | salto de la mano o del codo |  |  |
| greater than | lhts, nuevo | AMARILLA |  | — |  |  |
| greece | lifeprint, nuevo | ROJA | Contacto | contacto entre manos |  |  |
| green | lifeprint, nuevo | AMARILLA |  | — |  |  |
| grey | lhts, nuevo | AMARILLA |  | — |  |  |
| grief | lhts, nuevo | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos, salto de la mano o del codo |  |  |
| grocery store | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| gross | lhts, nuevo | AMARILLA |  | — |  |  |
| grouchy | lhts, nuevo | AMARILLA |  | — |  |  |
| grow up | lifeprint, nuevo | AMARILLA |  | — |  |  |
| growth | lhts, nuevo | AMARILLA |  | — |  |  |
| guide | lhts, nuevo | AMARILLA |  | — |  |  |
| guilty | lhts | ROJA | Extracción, Solver | salto de la mano o del codo, brazo que el video no muestra |  | recorrido |
| gullible | lhts, nuevo | AMARILLA |  | — |  |  |
| gum | lhts, nuevo | AMARILLA |  | — |  |  |
| gym | lhts, nuevo | AMARILLA |  | — |  |  |
| gymnastics | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| h | lhts, nuevo | AMARILLA |  | — |  |  |
| habit | lhts, nuevo | AMARILLA |  | — |  |  |
| hail | lhts, nuevo | AMARILLA |  | — |  |  |
| hair | lifeprint | AMARILLA |  | — |  |  |
| hair dryer | lifeprint, nuevo | AMARILLA |  | — |  |  |
| half | lifeprint, nuevo | ROJA | Malla o retarget | forma en algunos tramos (W) |  |  |
| halftime | lhts, nuevo | AMARILLA |  | — |  |  |
| halftime show | lhts, nuevo | AMARILLA |  | — |  |  |
| hallelujah | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| halloween | lhts, nuevo | AMARILLA |  | — |  |  |
| hallway | lhts, nuevo | AMARILLA |  | — |  |  |
| hamburger | lhts, nuevo | AMARILLA |  | — |  |  |
| hamster | lhts, nuevo | AMARILLA |  | — |  |  |
| handsome | lifeprint | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, tamaño del recorrido |  |  |
| hang out | lhts, nuevo | AMARILLA |  | — |  |  |
| hanukkah | lhts, nuevo | AMARILLA |  | — |  |  |
| happy | lifeprint | ROJA | Solver | salto de la mano o del codo |  |  |
| happy easter | lhts, nuevo | AMARILLA |  | — |  |  |
| happy independence day | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma |  |  |
| happy mothers day | lhts, nuevo | AMARILLA |  | — |  |  |
| happy new year | lhts, nuevo | AMARILLA |  | — |  |  |
| happy valentines day | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos, salto de la mano o del codo |  |  |
| hard | lhts, nuevo | AMARILLA |  | — |  |  |
| hard nosed | lhts, nuevo | AMARILLA |  | — |  |  |
| harp | lifeprint, nuevo | AMARILLA |  | — |  |  |
| hashtag | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| hat | lhts, nuevo | AMARILLA |  | — |  |  |
| haunted house | lhts, nuevo | AMARILLA |  | — |  |  |
| have | lifeprint, nuevo | AMARILLA |  | — |  |  |
| hawaii | lifeprint, nuevo | AMARILLA |  | — |  |  |
| head | lhts, nuevo | AMARILLA |  | — |  |  |
| heal | lhts | AMARILLA |  | — |  | recorrido |
| health | lhts | AMARILLA |  | — |  |  |
| healthy | lhts | AMARILLA |  | — |  |  |
| hearing | lhts, nuevo | AMARILLA |  | — |  |  |
| hearing aid | lhts, nuevo | AMARILLA |  | — |  |  |
| heart | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma |  |  |
| heaven | lhts, nuevo | AMARILLA |  | — |  |  |
| hedgehog | lhts | AMARILLA |  | — |  |  |
| helicopter | lifeprint | AMARILLA |  | — |  |  |
| hell | lifeprint, nuevo | AMARILLA |  | — |  |  |
| hello | lhts, nuevo | AMARILLA |  | — |  |  |
| help | lifeprint | ROJA | Solver | salto de la mano o del codo |  |  |
| helpful | lhts, nuevo | AMARILLA |  | — |  |  |
| hi | lhts | AMARILLA |  | — |  |  |
| hide | lifeprint, nuevo | AMARILLA |  | — |  |  |
| high | lhts | AMARILLA |  | — |  |  |
| high heels | lhts, nuevo | ROJA | Solver | forma en algunos tramos |  |  |
| high school | lhts, nuevo | ROJA | Contacto | contacto con la cara |  |  |
| highlighter | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| highway | lhts, nuevo | AMARILLA |  | — |  |  |
| hike | lhts, nuevo | AMARILLA |  | — |  |  |
| hiking | lhts, nuevo | AMARILLA |  | — |  |  |
| hippo | lhts, nuevo | AMARILLA |  | — |  |  |
| hippopotamus | lhts, nuevo | AMARILLA |  | — |  |  |
| hispanic | lhts, nuevo | AMARILLA |  | — |  |  |
| hit | lhts, nuevo | AMARILLA |  | — |  |  |
| hobby | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| hockey | lhts | ROJA | Solver | forma, forma en algunos tramos, salto de la mano o del codo |  |  |
| holiday | lhts | AMARILLA |  | — |  |  |
| holy | lhts, nuevo | AMARILLA |  | — |  |  |
| holy spirit | lhts, nuevo | AMARILLA |  | — |  |  |
| home | lifeprint, nuevo | AMARILLA |  | — |  |  |
| homework | lhts, nuevo | AMARILLA |  | — |  |  |
| honest | lhts, nuevo | AMARILLA |  | — |  |  |
| honey | lhts, nuevo | AMARILLA |  | — |  |  |
| honor | lhts, nuevo | ROJA | Solver | salto de la mano o del codo (W) |  |  |
| hoodie | lhts, nuevo | AMARILLA |  | — |  |  |
| hook up | lifeprint, nuevo | AMARILLA |  | — |  |  |
| hopeful | lhts, nuevo | ROJA | Malla o retarget | salto de la mano o del codo |  |  |
| hormones | lifeprint, nuevo | AMARILLA |  | — |  |  |
| horse | lifeprint | AMARILLA |  | — |  |  |
| horseback riding | lhts, nuevo | AMARILLA |  | — |  |  |
| hospice | lifeprint | AMARILLA |  | — |  |  |
| hospital | lifeprint | ROJA | Extracción, Solver | salto de la mano o del codo, brazo que el video no muestra |  |  |
| hostel | lifeprint, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano, distinta a ciegas |  |  |
| hot | lifeprint, nuevo | AMARILLA |  | — |  |  |
| hot chocolate | lhts, nuevo | AMARILLA |  | — |  |  |
| hot dog | lhts, nuevo | AMARILLA |  | — |  |  |
| hotdog | lifeprint, nuevo | AMARILLA |  | — |  |  |
| hotel | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano |  | recorrido |
| hour | lhts, nuevo | AMARILLA |  | — |  |  |
| house | lifeprint, nuevo | ROJA | Contacto | contacto entre manos |  |  |
| how | lifeprint | AMARILLA |  | — |  | recorrido |
| hug | lhts, nuevo | AMARILLA |  | — |  |  |
| human resources | lhts, nuevo | AMARILLA |  | — |  |  |
| humble | lhts, nuevo | AMARILLA |  | — |  |  |
| hungry | lhts, nuevo | AMARILLA |  | — |  |  |
| hunt | lhts, nuevo | AMARILLA |  | — |  |  |
| hunting | lifeprint | AMARILLA |  | — |  |  |
| hurricane | lhts, nuevo | ROJA | Malla o retarget | forma en algunos tramos |  |  |
| hurt | lifeprint, nuevo | AMARILLA |  | — |  | recorrido |
| husband | lhts, nuevo | ROJA | Solver | forma en algunos tramos, salto de la mano o del codo |  |  |
| hyper | lhts, nuevo | AMARILLA |  | — |  |  |
| i | lhts, nuevo | ROJA | Solver | forma en algunos tramos |  |  |
| i am excited | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| i love pineapple | lhts, nuevo | AMARILLA |  | — |  |  |
| i need help | lhts, nuevo | AMARILLA |  | — |  |  |
| i need water | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe no ve la mano, distinta a ciegas |  |  |
| ice | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| ice cream | lhts, nuevo | AMARILLA |  | — |  |  |
| ice skate | lhts | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| ice skating | lhts | ROJA | Malla o retarget | forma |  |  |
| id | lhts, nuevo | AMARILLA |  | — |  |  |
| idea | lhts, nuevo | AMARILLA |  | — |  |  |
| if | lifeprint, nuevo | ROJA | Contacto | contacto con la cara |  |  |
| ignore | lifeprint | ROJA | Solver, Contacto | contacto con la cara, forma en algunos tramos, salto de la mano o del codo |  |  |
| important | lifeprint, nuevo | AMARILLA |  | — |  |  |
| improve | lhts, nuevo | AMARILLA |  | — |  |  |
| incense | lifeprint, nuevo | AMARILLA |  | — |  |  |
| independent | lhts, nuevo | ROJA | Malla o retarget | forma en algunos tramos |  |  |
| index cards | lhts | ROJA | Referencia (clip cortado; el rehecho empeora otra medida) | — |  |  |
| indian | lhts, nuevo | AMARILLA |  | — |  |  |
| indian food | lhts, nuevo | AMARILLA |  | — |  |  |
| infection | lhts, nuevo | AMARILLA |  | — |  |  |
| infinity | lifeprint, nuevo | AMARILLA |  | — |  |  |
| insecure | lhts, nuevo | AMARILLA |  | — |  |  |
| inside out | lifeprint, nuevo | AMARILLA |  | — |  |  |
| instagram | lhts | AMARILLA |  | — |  |  |
| insult | lifeprint, nuevo | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| insurance | lifeprint, nuevo | AMARILLA |  | — |  |  |
| internet | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| intersection | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma |  |  |
| invite | lhts, nuevo | AMARILLA |  | — |  |  |
| iowa | lhts, nuevo | AMARILLA |  | — |  |  |
| ipad | lhts, nuevo | AMARILLA |  | — |  |  |
| iphone | lhts, nuevo | AMARILLA |  | — |  |  |
| ireland | lifeprint, nuevo | AMARILLA |  | — |  |  |
| italian food | lhts, nuevo | AMARILLA |  | — |  |  |
| iv | lhts, nuevo | AMARILLA |  | — |  |  |
| j | lhts, nuevo | AMARILLA |  | — |  |  |
| jack o lantern | lhts, nuevo | ROJA | Contacto | contacto con la cara |  |  |
| jacket | lhts, nuevo | AMARILLA |  | — |  |  |
| janitor | lhts, nuevo | AMARILLA |  | — |  |  |
| january | lhts, nuevo | AMARILLA |  | — |  |  |
| japan | lifeprint, nuevo | ROJA | Solver | dedos abiertos o cerrados |  |  |
| jealous | lhts, nuevo | AMARILLA |  | — |  |  |
| jeans | lhts, nuevo | AMARILLA |  | — |  |  |
| jellyfish | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| jesus | lhts, nuevo | AMARILLA |  | — |  |  |
| jewelry | lhts, nuevo | AMARILLA |  | — |  |  |
| jfk | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| jingle bells | lhts, nuevo | AMARILLA |  | — |  |  |
| jog | lhts, nuevo | AMARILLA |  | — |  |  |
| joggers | lhts, nuevo | AMARILLA |  | — |  |  |
| journalism | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| journalist | lhts | ROJA | Solver | forma (W), forma en algunos tramos |  |  |
| jr high school | lhts, nuevo | ROJA | Contacto | contacto con la cara |  |  |
| judge | lhts, nuevo | AMARILLA |  | — |  |  |
| judo | lhts | AMARILLA |  | — |  |  |
| juice | lhts, nuevo | ROJA | Contacto | contacto con la cara |  |  |
| july | lhts | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano |  |  |
| june | lhts, nuevo | AMARILLA |  | — |  |  |
| jungle | lhts | ROJA | Referencia, Solver (clip cortado, sin pausa en 8 s) | salto de la mano o del codo |  |  |
| junior | lifeprint, nuevo | AMARILLA |  | — |  |  |
| just happened | lhts | AMARILLA |  | — |  |  |
| k | lhts, nuevo | AMARILLA |  | — |  |  |
| karate | lhts, nuevo | AMARILLA |  | — |  |  |
| karen | lhts, nuevo | AMARILLA |  | — |  |  |
| kate | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| kayaking | lhts, nuevo | AMARILLA |  | — |  |  |
| ketchup | lhts, nuevo | AMARILLA |  | — |  |  |
| key | lhts, nuevo | AMARILLA |  | — |  |  |
| kickoff | lhts, nuevo | ROJA | Malla o retarget, Contacto | contacto con la cara (W), tamaño del recorrido (M) |  |  |
| kind | lhts, nuevo | AMARILLA |  | — |  |  |
| kindergarten | lhts | AMARILLA |  | — |  |  |
| king | lhts, nuevo | AMARILLA |  | — |  |  |
| kiss | lifeprint, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano |  |  |
| kitchen | lhts, nuevo | AMARILLA |  | — |  |  |
| knife | lifeprint, nuevo | AMARILLA |  | — |  |  |
| knit | lhts, nuevo | AMARILLA |  | — |  |  |
| know | lhts | AMARILLA |  | — |  |  |
| know that | lifeprint, nuevo | AMARILLA |  | — |  |  |
| kwanzaa | lhts | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano |  |  |
| l | lhts | AMARILLA |  | — |  |  |
| lab | lhts, nuevo | ROJA | Contacto | contacto con la cara |  |  |
| labor day | lhts, nuevo | AMARILLA |  | — |  |  |
| lace | lhts | AMARILLA |  | — |  |  |
| lacrosse | lhts, nuevo | AMARILLA |  | — |  |  |
| ladybug | lifeprint, nuevo | AMARILLA |  | — |  |  |
| lake | lhts, nuevo | AMARILLA |  | — |  |  |
| lamb | lhts, nuevo | AMARILLA |  | — |  |  |
| land | lhts, nuevo | ROJA | Solver | forma en algunos tramos (W), salto de la mano o del codo |  |  |
| lane | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| language | lifeprint, nuevo | ROJA | Solver | forma en algunos tramos (W) |  |  |
| laptop | lhts, nuevo | AMARILLA |  | — |  |  |
| large | lhts, nuevo | AMARILLA |  | — |  |  |
| lasik | lifeprint | AMARILLA |  | — |  |  |
| last year | lhts | AMARILLA |  | — |  |  |
| late | lhts, nuevo | AMARILLA |  | — |  |  |
| later | lifeprint, nuevo | AMARILLA |  | — |  |  |
| laugh | lhts | ROJA | Referencia, Solver (clip cortado, sin pausa en 8 s) | forma, forma en algunos tramos |  |  |
| laundry | lhts | AMARILLA |  | — |  |  |
| laundry room | lhts, nuevo | AMARILLA |  | — |  |  |
| law | lhts, nuevo | AMARILLA |  | — |  |  |
| lawyer | lhts, nuevo | AMARILLA |  | — |  |  |
| lazy | lhts, nuevo | AMARILLA |  | — |  |  |
| lbj | lhts, nuevo | AMARILLA |  | — |  |  |
| leaf | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| leap year | lhts, nuevo | AMARILLA |  | — |  |  |
| learn | lifeprint, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| leather | lhts, nuevo | AMARILLA |  | — |  |  |
| leave | lhts, nuevo | AMARILLA |  | — |  |  |
| legs | lhts | ROJA | Solver, Contacto | mano dentro del cuerpo, forma, forma en algunos tramos |  |  |
| lemon | lhts, nuevo | AMARILLA |  | — |  |  |
| lemonade | lhts, nuevo | AMARILLA |  | — |  |  |
| less | lhts | ROJA | Solver | salto de la mano o del codo |  |  |
| less than | lhts, nuevo | AMARILLA |  | — |  |  |
| lettuce | lhts | AMARILLA |  | — |  |  |
| liberal | lifeprint, nuevo | ROJA | Malla o retarget | tamaño del recorrido |  |  |
| liberty | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano |  |  |
| librarian | lhts, nuevo | AMARILLA |  | — |  |  |
| library | lhts | AMARILLA |  | — |  |  |
| license | lhts | AMARILLA |  | — |  |  |
| lie | lhts, nuevo | AMARILLA |  | — |  |  |
| light | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| lightning | lhts, nuevo | AMARILLA |  | — |  |  |
| lights | lhts, nuevo | ROJA | Extracción, Solver | salto de la mano o del codo, brazo que el video no muestra |  |  |
| like | lifeprint | AMARILLA |  | — |  | recorrido |
| lincoln | lhts, nuevo | AMARILLA |  | — |  |  |
| line | lhts | ROJA | Referencia, Solver, Contacto (clip cortado; el rehecho empeora otra medida) | contacto con la cara, forma en algunos tramos |  |  |
| line up | lhts | ROJA | Contacto | contacto con la cara, contacto entre manos |  |  |
| lion | lhts, nuevo | AMARILLA |  | — |  |  |
| liquid | lifeprint, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano, distinta a ciegas |  |  |
| listen | lhts, nuevo | AMARILLA |  | — |  |  |
| live | lifeprint | AMARILLA |  | — |  |  |
| live interpreter | lifeprint, nuevo | AMARILLA |  | — |  |  |
| living room | lhts, nuevo | ROJA | Referencia, Solver (clip cortado; el rehecho empeora otra medida) | forma en algunos tramos |  |  |
| lizard | lhts, nuevo | AMARILLA |  | — |  |  |
| llama | lhts | ROJA | Solver | forma en algunos tramos, tamaño del recorrido, salto de la mano o del codo |  |  |
| loan | lhts, nuevo | AMARILLA |  | — |  |  |
| lobster | lhts, nuevo | AMARILLA |  | — |  |  |
| lollipop | lifeprint, nuevo | AMARILLA |  | — |  |  |
| lonely | lifeprint | AMARILLA |  | — |  |  |
| long | lhts, nuevo | AMARILLA |  | — |  |  |
| long hair | lhts, nuevo | ROJA | Extracción, Solver | salto de la mano o del codo, brazo que el video no muestra |  |  |
| long sleeves | lhts, nuevo | AMARILLA |  | — |  |  |
| look | lhts | AMARILLA |  | — |  |  |
| look like | lhts | AMARILLA |  | — |  |  |
| lord | lhts, nuevo | AMARILLA |  | — |  |  |
| lose | lhts, nuevo | AMARILLA |  | — |  |  |
| losing | lhts, nuevo | AMARILLA |  | — |  |  |
| lost | lifeprint, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano, tamaño del recorrido |  |  |
| lotion | lifeprint, nuevo | ROJA | Solver | forma en algunos tramos (W) |  |  |
| love | lhts, nuevo | AMARILLA |  | — |  |  |
| low | lhts | AMARILLA |  | — |  |  |
| loyal | lhts, nuevo | ROJA | Contacto | contacto con el cuello o el pecho (M) |  |  |
| lunch | lifeprint | AMARILLA |  | — |  |  |
| lunchbox | lhts, nuevo | AMARILLA |  | — |  |  |
| lungs | lifeprint | AMARILLA |  | — |  |  |
| mad | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| magazine | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, tamaño del recorrido |  |  |
| magic | lhts | AMARILLA |  | — |  |  |
| mail | lhts, nuevo | AMARILLA |  | — |  |  |
| maine | lifeprint, nuevo | AMARILLA |  | — |  |  |
| mainstream | lhts, nuevo | AMARILLA |  | — |  |  |
| major | lhts, nuevo | AMARILLA |  | — |  |  |
| make | lhts, nuevo | AMARILLA |  | — |  |  |
| makeup | lhts, nuevo | AMARILLA |  | — |  |  |
| mall | lhts, nuevo | AMARILLA |  | — |  |  |
| mammoth | lifeprint, nuevo | AMARILLA |  | — |  |  |
| man | lifeprint | AMARILLA |  | — |  |  |
| manager | lhts, nuevo | AMARILLA |  | — |  |  |
| mango | lhts, nuevo | AMARILLA |  | — |  |  |
| many | lifeprint | ROJA | Malla o retarget | forma |  |  |
| map | lhts, nuevo | AMARILLA |  | — |  |  |
| marathon | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| march | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| markers | lhts, nuevo | AMARILLA |  | — |  |  |
| married | lhts, nuevo | AMARILLA |  | — |  |  |
| mash | lifeprint, nuevo | AMARILLA |  | — |  |  |
| mask | lifeprint | AMARILLA |  | — |  |  |
| masters degree | lhts, nuevo | AMARILLA |  | — |  |  |
| match | lhts, nuevo | AMARILLA |  | — |  |  |
| math | lhts, nuevo | AMARILLA |  | — |  |  |
| mathematician | lhts, nuevo | AMARILLA |  | — |  |  |
| may | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  | recorrido |
| maybe | lhts, nuevo | AMARILLA |  | — |  |  |
| maybe well see | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| mayor | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| me | lhts, nuevo | ROJA | Malla o retarget | salto de la mano o del codo |  |  |
| mean | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma |  |  |
| meat | lifeprint | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano, tamaño del recorrido, temblor, distinta a ciegas |  |  |
| mechanic | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma |  |  |
| medal | lhts, nuevo | AMARILLA |  | — |  |  |
| medical | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos, salto de la mano o del codo |  |  |
| medical assistant | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| medicine | lhts, nuevo | AMARILLA |  | — |  |  |
| medium | lhts, nuevo | AMARILLA |  | — |  |  |
| meet | lhts, nuevo | AMARILLA |  | — |  |  |
| melon | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| memorial day | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| mental health | lhts, nuevo | AMARILLA |  | — |  |  |
| meow | lifeprint, nuevo | AMARILLA |  | — |  |  |
| meredith | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| merry christmas | lhts, nuevo | AMARILLA |  | — |  |  |
| metathesis | lifeprint, nuevo | AMARILLA |  | — |  |  |
| meteorologist | lhts, nuevo | AMARILLA |  | — |  |  |
| mexican | lhts | AMARILLA |  | — |  |  |
| mexican food | lhts, nuevo | AMARILLA |  | — |  |  |
| mickey mouse | lhts, nuevo | AMARILLA |  | — |  |  |
| microsoft | lhts, nuevo | AMARILLA |  | — |  |  |
| microwave | lifeprint, nuevo | AMARILLA |  | — |  |  |
| middle school | lhts, nuevo | AMARILLA |  | — |  |  |
| midnight | lhts, nuevo | AMARILLA |  | — |  |  |
| milk | lifeprint | ROJA | Malla o retarget | forma |  |  |
| milkshake | lhts, nuevo | AMARILLA |  | — |  |  |
| million | lifeprint, nuevo | AMARILLA |  | — |  |  |
| minor | lifeprint, nuevo | AMARILLA |  | — |  |  |
| minute | lhts | ROJA | Solver, Contacto | contacto con la cara, salto de la mano o del codo |  | recorrido |
| miracle | lhts, nuevo | AMARILLA |  | — |  |  |
| mischievous | lhts, nuevo | AMARILLA |  | — |  |  |
| mistletoe | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| mix | lhts, nuevo | AMARILLA |  | — |  |  |
| mom | lhts, nuevo | AMARILLA |  | — |  |  |
| monday | lhts, nuevo | AMARILLA |  | — |  |  |
| money | lhts, nuevo | AMARILLA |  | — |  |  |
| mongolia | lifeprint, nuevo | AMARILLA |  | — |  |  |
| monkey | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| monster | lhts | AMARILLA |  | — |  |  |
| montana | lifeprint, nuevo | ROJA | Solver | dedos abiertos o cerrados |  |  |
| month | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| moon | lifeprint, nuevo | AMARILLA |  | — |  |  |
| mop | lhts | ROJA | Solver, Contacto | forma, forma en algunos tramos, mano dentro del cuerpo (M) |  |  |
| more | lhts, nuevo | AMARILLA |  | — |  |  |
| more soup please | lhts, nuevo | AMARILLA |  | — |  |  |
| morning | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| mosque | lifeprint, nuevo | AMARILLA |  | — |  |  |
| mosquito | lifeprint, nuevo | AMARILLA |  | — |  |  |
| mother | lifeprint, nuevo | AMARILLA |  | — |  | recorrido |
| mothers day | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| motor mouth | lhts, nuevo | AMARILLA |  | — |  |  |
| motorcycle | lhts, nuevo | ROJA | Malla o retarget | forma en algunos tramos |  |  |
| mountain | lhts, nuevo | ROJA | Solver, Contacto | contacto entre manos, salto de la mano o del codo |  |  |
| mountain climbing | lhts | AMARILLA |  | — |  |  |
| mouse | lhts, nuevo | AMARILLA |  | — |  |  |
| mouth | lhts, nuevo | AMARILLA |  | — |  |  |
| move | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano |  |  |
| movie | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  | recorrido |
| movie theater | lhts, nuevo | AMARILLA |  | — |  |  |
| mow | lifeprint | ROJA | Malla o retarget | forma |  |  |
| multiply | lhts, nuevo | AMARILLA |  | — |  |  |
| mummy | lhts | ROJA | Extracción, Solver | forma, forma en algunos tramos, salto de la mano o del codo |  |  |
| museum | lhts, nuevo | AMARILLA |  | — |  |  |
| music | lhts, nuevo | AMARILLA |  | — |  |  |
| muslim | lifeprint, nuevo | AMARILLA |  | — |  | recorrido |
| mustache | lhts, nuevo | AMARILLA |  | — |  |  |
| my | lifeprint | AMARILLA |  | — |  | forma y recorrido |
| n | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| naked | lifeprint, nuevo | AMARILLA |  | — |  |  |
| name | lifeprint, nuevo | ROJA | Malla o retarget | forma en algunos tramos (W) |  | recorrido |
| nation | lhts, nuevo | AMARILLA |  | — |  |  |
| national guard | lhts, nuevo | AMARILLA |  | — |  |  |
| native american | lhts | AMARILLA |  | — |  |  |
| nativity | lhts, nuevo | AMARILLA |  | — |  |  |
| nauseous | lhts, nuevo | AMARILLA |  | — |  |  |
| navy | lifeprint, nuevo | AMARILLA |  | — |  |  |
| need | lhts, nuevo | AMARILLA |  | — |  |  |
| negative thinking | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| neighborhood | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| nephew | lhts, nuevo | AMARILLA |  | — |  |  |
| nervous | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| neutral | lhts, nuevo | AMARILLA |  | — |  |  |
| never | lhts, nuevo | AMARILLA |  | — |  |  |
| new year | lhts, nuevo | AMARILLA |  | — |  |  |
| new years | lhts, nuevo | AMARILLA |  | — |  |  |
| newspaper | lhts, nuevo | AMARILLA |  | — |  |  |
| next month | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| next year | lhts | ROJA | Solver, Contacto | contacto con la cara, forma, forma en algunos tramos, salto de la mano o del codo |  |  |
| nice | lhts, nuevo | AMARILLA |  | — |  |  |
| niece | lhts, nuevo | AMARILLA |  | — |  |  |
| night | lhts, nuevo | AMARILLA |  | — |  |  |
| nike | lhts, nuevo | AMARILLA |  | — |  |  |
| nine | lhts | AMARILLA |  | — |  |  |
| nine dollars | lifeprint, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| nineteen | lhts, nuevo | AMARILLA |  | — |  |  |
| ninety | lhts, nuevo | AMARILLA |  | — |  |  |
| nixon | lhts, nuevo | AMARILLA |  | — |  |  |
| no | lhts | AMARILLA |  | — |  |  |
| non fiction | lhts, nuevo | AMARILLA |  | — |  |  |
| none | lifeprint, nuevo | AMARILLA |  | — |  |  |
| noon | lhts | AMARILLA |  | — |  |  |
| north pole | lhts, nuevo | AMARILLA |  | — |  |  |
| northeast | lifeprint, nuevo | AMARILLA |  | — |  |  |
| northwest | lifeprint, nuevo | AMARILLA |  | — |  |  |
| nose | lhts, nuevo | AMARILLA |  | — |  |  |
| nosy | lhts, nuevo | AMARILLA |  | — |  |  |
| not | lifeprint | AMARILLA |  | — |  | forma y recorrido |
| not me | lhts | AMARILLA |  | — |  |  |
| notebook | lhts, nuevo | AMARILLA |  | — |  |  |
| nothing | lhts, nuevo | AMARILLA |  | — |  |  |
| november | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| now | lifeprint, nuevo | AMARILLA |  | — |  |  |
| number | lhts, nuevo | ROJA | Malla o retarget, Contacto | contacto con la cara (W), lugar (M) |  |  |
| nurse | lifeprint, nuevo | ROJA | Solver | forma en algunos tramos |  |  |
| o | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| obama | lhts, nuevo | AMARILLA |  | — |  |  |
| occupational therapist | lhts, nuevo | AMARILLA |  | — |  |  |
| ocean | lhts, nuevo | AMARILLA |  | — |  |  |
| october | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| octopus | lhts, nuevo | AMARILLA |  | — |  |  |
| offense | lhts, nuevo | ROJA | Solver, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos, salto de la mano o del codo |  |  |
| office | lhts, nuevo | AMARILLA |  | — |  |  |
| oh i see | lhts, nuevo | AMARILLA |  | — |  |  |
| okay | lhts | ROJA | Solver, Malla o retarget, Contacto | contacto con la cara, forma, forma en algunos tramos |  |  |
| oklahoma | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| old | lhts, nuevo | AMARILLA |  | — |  |  |
| olympics | lhts | ROJA | Referencia, Solver, Contacto (clip cortado, sin pausa en 8 s) | contacto con la cara (W), contacto entre manos, forma en algunos tramos |  |  |
| on | lifeprint | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma |  |  |
| one | lhts, nuevo | AMARILLA |  | — |  |  |
| one day | lhts, nuevo | AMARILLA |  | — |  |  |
| one hundred | lhts, nuevo | AMARILLA |  | — |  |  |
| one hundred dollars | lifeprint, nuevo | AMARILLA |  | — |  |  |
| onion | lhts, nuevo | AMARILLA |  | — |  |  |
| opinion | lhts, nuevo | AMARILLA |  | — |  |  |
| optometrist | lhts, nuevo | AMARILLA |  | — |  |  |
| oral | lhts, nuevo | AMARILLA |  | — |  |  |
| orange | lhts, nuevo | ROJA | Contacto | mano dentro del cuerpo (M) |  | recorrido |
| order | lhts, nuevo | ROJA | Referencia, Solver, Malla o retarget (clip cortado; el rehecho empeora otra medida) | forma, forma en algunos tramos |  |  |
| oregon | lifeprint | AMARILLA |  | — |  |  |
| organize | lhts, nuevo | AMARILLA |  | — |  |  |
| ornament | lhts, nuevo | AMARILLA |  | — |  |  |
| ornaments | lhts | ROJA | Solver, Contacto | contacto entre manos, forma, forma en algunos tramos |  |  |
| orthodox | lifeprint | AMARILLA |  | — |  |  |
| outgoing | lhts, nuevo | AMARILLA |  | — |  |  |
| outside | lifeprint, nuevo | AMARILLA |  | — |  |  |
| overalls | lhts | AMARILLA |  | — |  | recorrido |
| overnight | lifeprint, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| oversleep | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| overtime | lifeprint, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano |  |  |
| overwhelmed | lhts, nuevo | AMARILLA |  | — |  |  |
| owl | lhts, nuevo | ROJA | Solver | dedos abiertos o cerrados |  |  |
| ox | lhts, nuevo | AMARILLA |  | — |  |  |
| oxygen | lhts, nuevo | ROJA | Contacto | contacto con la cara |  |  |
| p | lhts | AMARILLA |  | — |  |  |
| pageant | lifeprint, nuevo | AMARILLA |  | — |  |  |
| pain throat | lifeprint, nuevo | AMARILLA |  | — |  |  |
| paint | lhts | AMARILLA |  | — |  |  |
| painter | lifeprint, nuevo | AMARILLA |  | — |  |  |
| pajamas | lhts, nuevo | AMARILLA |  | — |  |  |
| pancake | lifeprint, nuevo | AMARILLA |  | — |  |  |
| panda | lhts | AMARILLA |  | — |  |  |
| pantry | lhts, nuevo | AMARILLA |  | — |  |  |
| pants | lhts, nuevo | AMARILLA |  | — |  |  |
| paper | lhts | AMARILLA |  | — |  |  |
| parade | lhts, nuevo | AMARILLA |  | — |  |  |
| paramedic | lhts, nuevo | AMARILLA |  | — |  |  |
| parents | lhts, nuevo | ROJA | Solver | salto de la mano o del codo (W) |  |  |
| park | lhts, nuevo | AMARILLA |  | — |  |  |
| parking lot | lhts, nuevo | AMARILLA |  | — |  |  |
| partner | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| party | lifeprint, nuevo | AMARILLA |  | — |  |  |
| passed out | lifeprint, nuevo | AMARILLA |  | — |  |  |
| passover | lhts | ROJA | Solver, Malla o retarget | forma en algunos tramos, salto de la mano o del codo |  |  |
| password | lhts, nuevo | ROJA | Solver, Contacto | contacto con la cara, salto de la mano o del codo |  |  |
| pastor | lifeprint, nuevo | AMARILLA |  | — |  |  |
| patience | lhts, nuevo | AMARILLA |  | — |  |  |
| patient | lhts, nuevo | AMARILLA |  | — |  |  |
| patio | lhts, nuevo | AMARILLA |  | — |  |  |
| patriot day | lhts, nuevo | AMARILLA |  | — |  |  |
| pattern | lhts, nuevo | AMARILLA |  | — |  |  |
| pay | lhts, nuevo | AMARILLA |  | — |  |  |
| pay attention | lhts, nuevo | AMARILLA |  | — |  |  |
| pe | lhts, nuevo | AMARILLA |  | — |  |  |
| peace | lhts, nuevo | AMARILLA |  | — |  |  |
| peach | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| pear | lhts, nuevo | AMARILLA |  | — |  |  |
| peas | lhts, nuevo | AMARILLA |  | — |  |  |
| pen | lhts, nuevo | AMARILLA |  | — |  |  |
| penalty | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| pencil | lhts, nuevo | AMARILLA |  | — |  |  |
| pencil box | lhts, nuevo | AMARILLA |  | — |  |  |
| penguin | lhts, nuevo | AMARILLA |  | — |  |  |
| pepperoni | lifeprint, nuevo | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| pepsi | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| percent | lhts, nuevo | ROJA | Solver | dedos abiertos o cerrados |  |  |
| perfect | lhts, nuevo | AMARILLA |  | — |  |  |
| perfume | lhts | ROJA | Malla o retarget | forma |  |  |
| person | lifeprint, nuevo | AMARILLA |  | — |  |  |
| personal pronouns | lhts | ROJA | Referencia, Solver, Malla o retarget (clip cortado, sin pausa en 8 s) | forma, forma en algunos tramos |  |  |
| personality | lhts, nuevo | AMARILLA |  | — |  |  |
| pharmacist | lhts, nuevo | AMARILLA |  | — |  |  |
| pharmacy | lhts, nuevo | AMARILLA |  | — |  |  |
| phone | lhts, nuevo | AMARILLA |  | — |  |  |
| phone charger | lhts, nuevo | AMARILLA |  | — |  |  |
| photographer | lhts, nuevo | AMARILLA |  | — |  |  |
| photography | lhts | AMARILLA |  | — |  |  |
| physical | lifeprint | AMARILLA |  | — |  |  |
| physical health | lhts, nuevo | AMARILLA |  | — |  |  |
| physical therapist | lhts, nuevo | AMARILLA |  | — |  |  |
| physicist | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, tamaño del recorrido, distinta a ciegas |  |  |
| physics | lhts, nuevo | AMARILLA |  | — |  |  |
| physiologist | lhts, nuevo | AMARILLA |  | — |  |  |
| physiology | lhts | AMARILLA |  | — |  |  |
| picnic | lhts, nuevo | AMARILLA |  | — |  |  |
| picture | lhts | ROJA | Solver | salto de la mano o del codo |  |  |
| pie | lifeprint, nuevo | AMARILLA |  | — |  |  |
| pig | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| pilgrim | lhts | AMARILLA |  | — |  |  |
| pillow | lhts, nuevo | ROJA | Contacto | contacto con la cara |  | forma y recorrido |
| pilot | lifeprint, nuevo | AMARILLA |  | — |  |  |
| pineapple | lhts, nuevo | AMARILLA |  | — |  |  |
| pink | lhts | AMARILLA |  | — |  | recorrido |
| pipe | lifeprint, nuevo | AMARILLA |  | — |  |  |
| pizza | lhts, nuevo | AMARILLA |  | — |  |  |
| pizza hut | lhts, nuevo | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| plaid | lhts, nuevo | AMARILLA |  | — |  |  |
| plains | lhts, nuevo | AMARILLA |  | — |  |  |
| plan | lhts, nuevo | AMARILLA |  | — |  |  |
| plane | lhts | AMARILLA |  | — |  |  |
| plant | lhts, nuevo | AMARILLA |  | — |  |  |
| plastic | lhts, nuevo | AMARILLA |  | — |  |  |
| play | lhts, nuevo | AMARILLA |  | — |  |  |
| play outside | lhts, nuevo | AMARILLA |  | — |  |  |
| players | lhts, nuevo | AMARILLA |  | — |  |  |
| playroom | lhts, nuevo | AMARILLA |  | — |  |  |
| please | lifeprint | AMARILLA |  | — |  |  |
| plumber | lhts, nuevo | AMARILLA |  | — |  |  |
| plus | lifeprint, nuevo | AMARILLA |  | — |  |  |
| pluto | lhts, nuevo | ROJA | Solver | dedos abiertos o cerrados, salto de la mano o del codo |  |  |
| pneumonia | lifeprint, nuevo | ROJA | Solver | dedos abiertos o cerrados |  |  |
| poetry | lifeprint, nuevo | AMARILLA |  | — |  |  |
| points | lhts | ROJA | Comprobación independiente | comprobación independiente: tamaño del recorrido |  |  |
| poison | lhts, nuevo | AMARILLA |  | — |  |  |
| police officer | lhts, nuevo | AMARILLA |  | — |  |  |
| police station | lhts, nuevo | AMARILLA |  | — |  |  |
| polite | lhts, nuevo | AMARILLA |  | — |  |  |
| polka dot | lhts, nuevo | AMARILLA |  | — |  |  |
| polka dots | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano |  |  |
| ponytail | lhts, nuevo | AMARILLA |  | — |  |  |
| pool | lhts, nuevo | ROJA | Solver | tamaño del recorrido, forma en algunos tramos (M) |  |  |
| popcorn | lhts, nuevo | AMARILLA |  | — |  |  |
| porch | lhts, nuevo | AMARILLA |  | — |  |  |
| portable | lhts, nuevo | AMARILLA |  | — |  |  |
| pose | lifeprint | AMARILLA |  | — |  |  |
| positive thinking | lhts, nuevo | AMARILLA |  | — |  |  |
| post office | lhts, nuevo | AMARILLA |  | — |  |  |
| potato | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano, tamaño del recorrido |  |  |
| pow | lhts, nuevo | AMARILLA |  | — |  |  |
| power | lifeprint, nuevo | AMARILLA |  | — |  |  |
| praise | lhts | AMARILLA |  | — |  |  |
| pray | lifeprint | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma |  |  |
| preach | lifeprint, nuevo | ROJA | Solver | forma en algunos tramos |  |  |
| predict | lhts, nuevo | AMARILLA |  | — |  |  |
| pregnant | lhts, nuevo | AMARILLA |  | — |  |  |
| present | lhts, nuevo | AMARILLA |  | — |  |  |
| president | lhts | AMARILLA |  | — |  |  |
| presidents day | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe no ve la mano |  |  |
| pretty | lifeprint, nuevo | AMARILLA |  | — |  |  |
| pride | lhts, nuevo | AMARILLA |  | — |  |  |
| priest | lhts, nuevo | ROJA | Malla o retarget | lugar (M), otra zona del cuerpo (M) |  |  |
| principal | lhts, nuevo | AMARILLA |  | — |  |  |
| privacy | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| producer | lhts, nuevo | AMARILLA |  | — |  |  |
| profession | lhts, nuevo | AMARILLA |  | — |  |  |
| professor | lhts, nuevo | AMARILLA |  | — |  |  |
| program | lhts | AMARILLA |  | — |  |  |
| programmer | lhts, nuevo | AMARILLA |  | — |  |  |
| proud | lhts, nuevo | AMARILLA |  | — |  |  |
| pulse | lifeprint | AMARILLA |  | — |  |  |
| pumpkin | lhts, nuevo | AMARILLA |  | — |  |  |
| puppet | lifeprint, nuevo | AMARILLA |  | — |  |  |
| purple | lhts | ROJA | Referencia, Solver (clip cortado; el rehecho empeora otra medida) | forma en algunos tramos, salto de la mano o del codo |  |  |
| put away | lhts, nuevo | AMARILLA |  | — |  |  |
| putin | lifeprint, nuevo | AMARILLA |  | — |  |  |
| puzzle | lhts, nuevo | ROJA | Contacto | contacto con la cara |  |  |
| puzzles | lhts, nuevo | AMARILLA |  | — |  |  |
| q | lhts, nuevo | ROJA | Solver | forma |  |  |
| quarterback | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| question mark | lhts, nuevo | AMARILLA |  | — |  |  |
| quiet | lhts, nuevo | AMARILLA |  | — |  |  |
| quran | lifeprint, nuevo | AMARILLA |  | — |  |  |
| rabbit | lhts, nuevo | AMARILLA |  | — |  |  |
| raccoon | lhts, nuevo | AMARILLA |  | — |  |  |
| radiator | lifeprint | AMARILLA |  | — |  |  |
| rain | lhts, nuevo | AMARILLA |  | — |  |  |
| rainbow | lhts, nuevo | AMARILLA |  | — |  |  |
| raisins | lhts, nuevo | AMARILLA |  | — |  |  |
| rake | lifeprint, nuevo | AMARILLA |  | — |  |  |
| rake leaves | lhts, nuevo | AMARILLA |  | — |  |  |
| ramadan | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| rancher | lhts, nuevo | AMARILLA |  | — |  |  |
| rat | lhts, nuevo | AMARILLA |  | — |  |  |
| read | lhts | ROJA | Solver, Malla o retarget | salto de la mano o del codo, forma (M) |  |  |
| ready | lhts, nuevo | AMARILLA |  | — |  |  |
| reagan | lhts, nuevo | AMARILLA |  | — |  |  |
| receive | lhts, nuevo | AMARILLA |  | — |  |  |
| receiver | lhts, nuevo | AMARILLA |  | — |  |  |
| recent | lhts, nuevo | ROJA | Malla o retarget | otra zona del cuerpo (M) |  |  |
| red | lifeprint, nuevo | AMARILLA |  | — |  |  |
| redeem | lhts | AMARILLA |  | — |  |  |
| reduce | lhts, nuevo | AMARILLA |  | — |  |  |
| ref | lhts, nuevo | AMARILLA |  | — |  |  |
| referee | lhts, nuevo | AMARILLA |  | — |  |  |
| region | lifeprint, nuevo | ROJA | Contacto | contacto entre manos |  |  |
| registration | lhts, nuevo | ROJA | Malla o retarget | tamaño del recorrido (M) |  |  |
| reign | lhts, nuevo | AMARILLA |  | — |  |  |
| reindeer | lhts | AMARILLA |  | — |  |  |
| relative | lhts, nuevo | AMARILLA |  | — |  |  |
| relief | lhts, nuevo | AMARILLA |  | — |  |  |
| religion | lhts | ROJA | Solver | salto de la mano o del codo |  |  |
| renew | lhts, nuevo | AMARILLA |  | — |  |  |
| rent | lifeprint, nuevo | AMARILLA |  | — |  |  |
| repairman | lhts, nuevo | AMARILLA |  | — |  |  |
| repeat | lhts, nuevo | AMARILLA |  | — |  |  |
| repent | lifeprint, nuevo | AMARILLA |  | — |  |  |
| represent | lhts, nuevo | AMARILLA |  | — |  |  |
| republican | lhts, nuevo | AMARILLA |  | — |  |  |
| rescue | lhts, nuevo | AMARILLA |  | — |  |  |
| reserves | lhts, nuevo | AMARILLA |  | — |  |  |
| respect | lhts, nuevo | AMARILLA |  | — |  |  |
| responsible | lhts | AMARILLA |  | — |  |  |
| rest | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| restaurant | lifeprint, nuevo | AMARILLA |  | — |  |  |
| resurrection | lhts, nuevo | ROJA | Malla o retarget | salto de la mano o del codo |  |  |
| retail | lhts, nuevo | AMARILLA |  | — |  |  |
| retire | lhts | ROJA | Solver | salto de la mano o del codo |  |  |
| return | lhts, nuevo | ROJA | Malla o retarget | forma en algunos tramos |  |  |
| reverse | lifeprint | ROJA | Solver | forma, forma en algunos tramos |  |  |
| rhino | lhts | AMARILLA |  | — |  |  |
| right | lhts, nuevo | AMARILLA |  | — |  |  |
| rights | lhts, nuevo | AMARILLA |  | — |  |  |
| road | lhts, nuevo | AMARILLA |  | — |  |  |
| roast beef | lhts, nuevo | AMARILLA |  | — |  |  |
| robot | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| rock | lhts, nuevo | AMARILLA |  | — |  |  |
| rock climbing | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| role | lifeprint, nuevo | ROJA | Contacto | contacto entre manos |  |  |
| roll | lhts, nuevo | AMARILLA |  | — |  |  |
| roller coaster | lhts, nuevo | AMARILLA |  | — |  |  |
| roller skating | lhts, nuevo | AMARILLA |  | — |  |  |
| romantic | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| room | lifeprint, nuevo | ROJA | Malla o retarget | forma en algunos tramos |  |  |
| roommate | lhts, nuevo | AMARILLA |  | — |  |  |
| rooster | lhts, nuevo | AMARILLA |  | — |  |  |
| rose | lhts | AMARILLA |  | — |  |  |
| router | lhts, nuevo | AMARILLA |  | — |  |  |
| routine | lifeprint, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano |  |  |
| rude | lhts, nuevo | ROJA | Contacto | contacto entre manos (W) |  |  |
| rugby | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma |  |  |
| ruler | lhts, nuevo | AMARILLA |  | — |  |  |
| run | lhts, nuevo | AMARILLA |  | — |  |  |
| rv | lhts, nuevo | ROJA | Contacto | contacto con la cara |  |  |
| s | lhts | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| sacrifice | lhts | AMARILLA |  | — |  |  |
| sad | lhts | AMARILLA |  | — |  |  |
| safe | lhts, nuevo | AMARILLA |  | — |  |  |
| sailing | lhts, nuevo | AMARILLA |  | — |  |  |
| salad | lhts, nuevo | AMARILLA |  | — |  |  |
| sale | lhts, nuevo | AMARILLA |  | — |  |  |
| salesperson | lhts, nuevo | AMARILLA |  | — |  |  |
| salmon | lifeprint, nuevo | AMARILLA |  | — |  |  |
| salon | lhts, nuevo | AMARILLA |  | — |  |  |
| salty | lhts, nuevo | AMARILLA |  | — |  |  |
| salute | lhts | AMARILLA |  | — |  |  |
| same | lhts, nuevo | AMARILLA |  | — |  |  |
| same here | lhts | ROJA | Malla o retarget | lugar (M) |  |  |
| sand | lhts | AMARILLA |  | — |  | forma y recorrido |
| sandals | lhts, nuevo | AMARILLA |  | — |  |  |
| sandwich | lhts, nuevo | AMARILLA |  | — |  |  |
| sanitize | lhts, nuevo | AMARILLA |  | — |  |  |
| santa | lhts, nuevo | AMARILLA |  | — |  |  |
| santa claus | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| satisfy | lhts, nuevo | AMARILLA |  | — |  |  |
| saturday | lhts | ROJA | Malla o retarget | forma |  |  |
| sausage | lhts, nuevo | AMARILLA |  | — |  |  |
| save | lhts, nuevo | AMARILLA |  | — |  |  |
| say | lhts | AMARILLA |  | — |  |  |
| scar | lhts, nuevo | AMARILLA |  | — |  |  |
| scared | lhts, nuevo | AMARILLA |  | — |  |  |
| scarf | lhts, nuevo | AMARILLA |  | — |  |  |
| schedule | lhts, nuevo | AMARILLA |  | — |  |  |
| school | lhts, nuevo | ROJA | Solver | forma en algunos tramos |  |  |
| science | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| scientist | lhts, nuevo | AMARILLA |  | — |  |  |
| scissors | lhts, nuevo | AMARILLA |  | — |  |  |
| scoop neck | lhts, nuevo | AMARILLA |  | — |  |  |
| score | lhts, nuevo | AMARILLA |  | — |  |  |
| scream | lhts, nuevo | AMARILLA |  | — |  |  |
| sea turtle | lhts | ROJA | Referencia, Solver (clip cortado, sin pausa en 8 s) | forma, forma en algunos tramos |  |  |
| seal | lhts, nuevo | AMARILLA |  | — |  |  |
| season | lhts, nuevo | AMARILLA |  | — |  |  |
| second | lhts | AMARILLA |  | — |  | recorrido |
| secretary | lhts, nuevo | AMARILLA |  | — |  |  |
| security | lhts, nuevo | AMARILLA |  | — |  |  |
| see | lifeprint, nuevo | ROJA | Contacto | contacto con la cara |  |  |
| self care | lhts, nuevo | ROJA | Solver, Contacto | contacto con la cara (W), salto de la mano o del codo |  |  |
| sell | lhts, nuevo | AMARILLA |  | — |  |  |
| senate | lhts, nuevo | AMARILLA |  | — |  |  |
| senior | lhts, nuevo | AMARILLA |  | — |  |  |
| september | lhts, nuevo | AMARILLA |  | — |  |  |
| serious | lhts | AMARILLA |  | — |  | forma y recorrido |
| serve | lhts | AMARILLA |  | — |  |  |
| seven | lhts, nuevo | AMARILLA |  | — |  |  |
| seven dollars | lifeprint | AMARILLA |  | — |  |  |
| seventeen | lhts | AMARILLA |  | — |  |  |
| seventy | lhts, nuevo | AMARILLA |  | — |  |  |
| seventy five dollars | lifeprint, nuevo | AMARILLA |  | — |  |  |
| sexy | lifeprint, nuevo | AMARILLA |  | — |  |  |
| shampoo | lhts, nuevo | AMARILLA |  | — |  |  |
| share | lhts, nuevo | ROJA | Contacto | contacto entre manos |  |  |
| shark | lhts, nuevo | AMARILLA |  | — |  |  |
| shave | lifeprint, nuevo | AMARILLA |  | — |  |  |
| sheep | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| shelf | lhts, nuevo | AMARILLA |  | — |  |  |
| shelter | lhts, nuevo | AMARILLA |  | — |  |  |
| shepherd | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano |  |  |
| shiny | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano |  |  |
| shirt | lhts, nuevo | AMARILLA |  | — |  |  |
| shit | lifeprint, nuevo | AMARILLA |  | — |  |  |
| shoe store | lhts | ROJA | Referencia, Solver (clip cortado; el rehecho empeora otra medida) | forma, forma en algunos tramos |  |  |
| shoes | lhts, nuevo | AMARILLA |  | — |  |  |
| shoot | lhts, nuevo | AMARILLA |  | — |  |  |
| shop | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| shopping | lhts, nuevo | AMARILLA |  | — |  |  |
| short | lhts, nuevo | AMARILLA |  | — |  |  |
| short hair | lhts, nuevo | AMARILLA |  | — |  |  |
| short sleeves | lhts, nuevo | AMARILLA |  | — |  |  |
| shot | lhts, nuevo | AMARILLA |  | — |  |  |
| show | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| show me | lhts, nuevo | AMARILLA |  | — |  |  |
| shower | lhts, nuevo | AMARILLA |  | — |  |  |
| shred | lifeprint | ROJA | Solver, Contacto | forma, forma en algunos tramos, mano dentro del cuerpo (M) |  |  |
| shrimp | lifeprint, nuevo | AMARILLA |  | — |  |  |
| shy | lhts, nuevo | AMARILLA |  | — |  |  |
| sick | lhts, nuevo | AMARILLA |  | — |  |  |
| sideburns | lhts, nuevo | AMARILLA |  | — |  |  |
| sighted person | lifeprint, nuevo | AMARILLA |  | — |  |  |
| sightseeing | lhts, nuevo | AMARILLA |  | — |  |  |
| silver | lifeprint, nuevo | AMARILLA |  | — |  |  |
| sin | lifeprint, nuevo | AMARILLA |  | — |  |  |
| sing | lifeprint, nuevo | AMARILLA |  | — |  |  |
| sink | lifeprint, nuevo | AMARILLA |  | — |  |  |
| siren | lifeprint | AMARILLA |  | — |  |  |
| sister | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| sit | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| six | lhts | AMARILLA |  | — |  |  |
| six dollars | lifeprint | AMARILLA |  | — |  |  |
| sixteen | lhts, nuevo | AMARILLA |  | — |  |  |
| skateboard | lhts, nuevo | AMARILLA |  | — |  |  |
| skateboarding | lhts, nuevo | ROJA | Solver | dedos abiertos o cerrados, salto de la mano o del codo |  |  |
| skeleton | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  | recorrido |
| ski | lhts, nuevo | AMARILLA |  | — |  |  |
| skiing | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| skinny | lhts, nuevo | AMARILLA |  | — |  |  |
| skip | lifeprint, nuevo | AMARILLA |  | — |  |  |
| skirt | lhts, nuevo | AMARILLA |  | — |  |  |
| sky | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| sleep | lifeprint, nuevo | AMARILLA |  | — |  |  |
| sleeping bag | lhts, nuevo | AMARILLA |  | — |  |  |
| sleepy | lhts, nuevo | AMARILLA |  | — |  |  |
| sleeve | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma |  |  |
| sleigh | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| slippers | lifeprint | AMARILLA |  | — |  |  |
| sloth | lifeprint, nuevo | AMARILLA |  | — |  |  |
| slow | lifeprint, nuevo | ROJA | Solver | forma en algunos tramos (W) |  |  |
| small | lhts, nuevo | AMARILLA |  | — |  |  |
| smart | lhts | AMARILLA |  | — |  |  |
| smell | lifeprint | AMARILLA |  | — |  |  |
| smile | lhts, nuevo | AMARILLA |  | — |  |  |
| smoking | lhts, nuevo | AMARILLA |  | — |  |  |
| snail | lifeprint, nuevo | AMARILLA |  | — |  |  |
| snake | lhts, nuevo | ROJA | Malla o retarget, Contacto | contacto con la cara, otra zona del cuerpo (M) |  |  |
| snap | lifeprint, nuevo | AMARILLA |  | — |  |  |
| sneakers | lhts, nuevo | ROJA | Extracción, Solver | dedos abiertos o cerrados, salto de la mano o del codo, brazo que el video no muestra |  |  |
| sneeze | lhts, nuevo | ROJA | Malla o retarget | desfase |  |  |
| snow | lifeprint | AMARILLA |  | — |  |  |
| snowboard | lhts, nuevo | AMARILLA |  | — |  |  |
| snowboarding | lhts, nuevo | AMARILLA |  | — |  |  |
| snowman | lhts, nuevo | AMARILLA |  | — |  |  |
| snowmobiling | lhts, nuevo | AMARILLA |  | — |  |  |
| so so | lhts, nuevo | AMARILLA |  | — |  |  |
| soap | lhts, nuevo | AMARILLA |  | — |  |  |
| soccer | lhts, nuevo | AMARILLA |  | — |  |  |
| social media | lhts | AMARILLA |  | — |  | recorrido |
| social worker | lhts, nuevo | ROJA | Referencia, Solver (clip cortado, sin pausa en 8 s) | forma, forma en algunos tramos, salto de la mano o del codo |  |  |
| sociology | lhts, nuevo | AMARILLA |  | — |  |  |
| socks | lhts, nuevo | AMARILLA |  | — |  |  |
| soda pop coke | lhts, nuevo | AMARILLA |  | — |  |  |
| soft | lhts | ROJA | Malla o retarget | forma, forma en algunos tramos (M) |  |  |
| softball | lhts, nuevo | ROJA | Contacto | contacto con la cara |  |  |
| software | lhts, nuevo | ROJA | Solver | tamaño del recorrido (M) |  |  |
| software engineer | lhts, nuevo | AMARILLA |  | — |  |  |
| soldier | lhts, nuevo | AMARILLA |  | — |  |  |
| sometimes | lhts, nuevo | AMARILLA |  | — |  |  |
| son | lhts, nuevo | AMARILLA |  | — |  |  |
| soon | lifeprint, nuevo | AMARILLA |  | — |  |  |
| sophomore | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| sore throat | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| sorry | lhts | AMARILLA |  | — |  |  |
| soup | lhts, nuevo | AMARILLA |  | — |  |  |
| sour | lhts | AMARILLA |  | — |  | recorrido |
| southeast | lifeprint, nuevo | AMARILLA |  | — |  |  |
| southwest | lifeprint | AMARILLA |  | — |  |  |
| spaghetti | lhts, nuevo | AMARILLA |  | — |  |  |
| spain | lifeprint, nuevo | AMARILLA |  | — |  |  |
| spanish | lhts, nuevo | AMARILLA |  | — |  |  |
| specialist | lhts, nuevo | AMARILLA |  | — |  |  |
| speech | lhts | AMARILLA |  | — |  |  |
| speeding | lhts | AMARILLA |  | — |  |  |
| spell | lhts, nuevo | AMARILLA |  | — |  |  |
| spell again | lhts, nuevo | AMARILLA |  | — |  |  |
| spice | lhts, nuevo | AMARILLA |  | — |  |  |
| spicy | lhts, nuevo | AMARILLA |  | — |  |  |
| spider | lhts, nuevo | AMARILLA |  | — |  |  |
| spinach | lhts, nuevo | AMARILLA |  | — |  |  |
| spirit | lhts, nuevo | AMARILLA |  | — |  |  |
| spit | lifeprint, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano, tamaño del recorrido |  |  |
| sports | lhts, nuevo | AMARILLA |  | — |  |  |
| sprain | lhts, nuevo | AMARILLA |  | — |  |  |
| spring | lhts, nuevo | AMARILLA |  | — |  |  |
| squirrel | lhts, nuevo | AMARILLA |  | — |  |  |
| stadium | lhts, nuevo | AMARILLA |  | — |  |  |
| staff | lifeprint | AMARILLA |  | — |  |  |
| stage | lhts, nuevo | ROJA | Solver | forma en algunos tramos |  |  |
| stairs | lhts, nuevo | AMARILLA |  | — |  |  |
| stand | lhts, nuevo | AMARILLA |  | — |  |  |
| staple | lifeprint | ROJA | Solver | forma, forma en algunos tramos, salto de la mano o del codo |  |  |
| star | lhts, nuevo | AMARILLA |  | — |  |  |
| starfish | lhts, nuevo | AMARILLA |  | — |  |  |
| stars | lhts, nuevo | AMARILLA |  | — |  |  |
| state | lifeprint | AMARILLA |  | — |  |  |
| stay | lifeprint | ROJA | Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| steak | lhts | ROJA | Contacto | contacto con la cara (W) |  |  |
| step | lhts | AMARILLA |  | — |  | recorrido |
| stickers | lhts, nuevo | AMARILLA |  | — |  |  |
| stingray | lhts, nuevo | ROJA | Contacto | contacto entre manos |  |  |
| stink | lifeprint, nuevo | AMARILLA |  | — |  |  |
| stockings | lhts, nuevo | ROJA | Solver | dedos abiertos o cerrados |  |  |
| stop | lhts, nuevo | AMARILLA |  | — |  |  |
| store | lhts, nuevo | AMARILLA |  | — |  |  |
| store manager | lhts, nuevo | AMARILLA |  | — |  |  |
| storm | lhts, nuevo | AMARILLA |  | — |  |  |
| story | lifeprint, nuevo | AMARILLA |  | — |  |  |
| straight hair | lhts | AMARILLA |  | — |  |  |
| strange | lhts, nuevo | AMARILLA |  | — |  |  |
| strawberry | lifeprint, nuevo | AMARILLA |  | — |  |  |
| stress | lhts, nuevo | AMARILLA |  | — |  |  |
| string beans | lhts, nuevo | AMARILLA |  | — |  |  |
| stripes | lhts, nuevo | AMARILLA |  | — |  |  |
| strong | lifeprint, nuevo | AMARILLA |  | — |  |  |
| stubborn | lhts, nuevo | AMARILLA |  | — |  |  |
| student | lifeprint, nuevo | ROJA | Malla o retarget | forma en algunos tramos |  |  |
| student center | lhts, nuevo | AMARILLA |  | — |  |  |
| study | lifeprint, nuevo | AMARILLA |  | — |  |  |
| stuffing | lhts, nuevo | ROJA | Malla o retarget | salto de la mano o del codo (M) |  |  |
| stupid | lhts | AMARILLA |  | — |  |  |
| subscribe | lifeprint, nuevo | AMARILLA |  | — |  |  |
| subtract | lhts, nuevo | AMARILLA |  | — |  |  |
| subway | lhts, nuevo | AMARILLA |  | — |  |  |
| suit | lhts, nuevo | AMARILLA |  | — |  |  |
| summer | lhts, nuevo | AMARILLA |  | — |  |  |
| sun | lhts, nuevo | AMARILLA |  | — |  |  |
| sunday | lhts, nuevo | AMARILLA |  | — |  |  |
| sunglasses | lhts, nuevo | AMARILLA |  | — |  |  |
| sunscreen | lhts, nuevo | AMARILLA |  | — |  |  |
| sunset | lifeprint | ROJA | Solver, Contacto | contacto con la cara, forma, forma en algunos tramos, salto de la mano o del codo, mano dentro del cuerpo (M) |  |  |
| super bowl | lhts | AMARILLA |  | — |  |  |
| supervisor | lifeprint, nuevo | ROJA | Malla o retarget | forma en algunos tramos (W) |  |  |
| supplies items things | lhts, nuevo | AMARILLA |  | — |  |  |
| support | lhts, nuevo | AMARILLA |  | — |  |  |
| supreme court | lhts, nuevo | AMARILLA |  | — |  |  |
| surf | lhts, nuevo | AMARILLA |  | — |  |  |
| surfing | lhts | ROJA | Solver | forma, forma en algunos tramos, salto de la mano o del codo |  |  |
| surgeon | lhts, nuevo | AMARILLA |  | — |  |  |
| surgery | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| surprise | lhts | AMARILLA |  | — |  |  |
| sushi | lhts, nuevo | AMARILLA |  | — |  |  |
| suv | lhts | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano, tamaño del recorrido |  |  |
| sweat | lhts | AMARILLA |  | — |  |  |
| sweater | lhts, nuevo | AMARILLA |  | — |  |  |
| sweatshirt | lhts, nuevo | AMARILLA |  | — |  |  |
| sweep | lhts, nuevo | ROJA | Solver, Contacto | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| sweet | lhts, nuevo | AMARILLA |  | — |  |  |
| sweet potato | lhts, nuevo | AMARILLA |  | — |  |  |
| sweetheart | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| swim | lhts, nuevo | AMARILLA |  | — |  |  |
| swimming | lhts, nuevo | AMARILLA |  | — |  |  |
| swimsuit | lhts, nuevo | ROJA | Solver | forma en algunos tramos |  |  |
| table | lhts | AMARILLA |  | — |  |  |
| taco | lhts, nuevo | ROJA | Extracción, Contacto | contacto con la cara (W) |  |  |
| taco bell | lhts, nuevo | AMARILLA |  | — |  |  |
| take away | lifeprint, nuevo | AMARILLA |  | — |  |  |
| take care | lhts, nuevo | AMARILLA |  | — |  |  |
| talk | lhts, nuevo | AMARILLA |  | — |  |  |
| talkative | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| tall | lhts, nuevo | AMARILLA |  | — |  |  |
| tan | lifeprint, nuevo | AMARILLA |  | — |  |  |
| tank top | lhts | AMARILLA |  | — |  |  |
| tape | lhts, nuevo | ROJA | Solver | dedos abiertos o cerrados |  |  |
| target | lifeprint, nuevo | AMARILLA |  | — |  |  |
| taste | lifeprint | AMARILLA |  | — |  | forma y recorrido |
| tattoo | lifeprint | ROJA | Malla o retarget, Contacto | mano dentro del cuerpo (M), salto de la mano o del codo (M) |  |  |
| tax | lhts, nuevo | AMARILLA |  | — |  |  |
| tea | lifeprint | ROJA | Solver, Contacto | contacto entre manos, forma, forma en algunos tramos |  |  |
| teacher | lhts, nuevo | AMARILLA |  | — |  |  |
| tear | lhts, nuevo | AMARILLA |  | — |  |  |
| tease | lhts, nuevo | AMARILLA |  | — |  |  |
| technician | lhts, nuevo | AMARILLA |  | — |  |  |
| technology | lhts, nuevo | AMARILLA |  | — |  |  |
| technology center | lhts, nuevo | AMARILLA |  | — |  |  |
| teen | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano, temblor |  |  |
| teenager | lifeprint, nuevo | AMARILLA |  | — |  |  |
| telephone | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| tell | lhts, nuevo | AMARILLA |  | — |  |  |
| temperature | lhts, nuevo | AMARILLA |  | — |  |  |
| ten | lifeprint | AMARILLA |  | — |  | recorrido |
| tennis | lifeprint, nuevo | AMARILLA |  | — |  |  |
| tent | lhts, nuevo | AMARILLA |  | — |  |  |
| terrified | lhts, nuevo | AMARILLA |  | — |  |  |
| test | lhts, nuevo | AMARILLA |  | — |  |  |
| texas | lhts, nuevo | AMARILLA |  | — |  |  |
| text | lhts, nuevo | ROJA | Solver | tamaño del recorrido (M) |  |  |
| texting | lhts, nuevo | AMARILLA |  | — |  |  |
| thai food | lhts, nuevo | ROJA | Solver | salto de la mano o del codo (W) |  |  |
| thank you | lifeprint, nuevo | AMARILLA |  | — |  |  |
| thankful | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| thanksgiving | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe no ve la mano, tamaño del recorrido, distinta a ciegas |  |  |
| that | lifeprint | AMARILLA |  | — |  |  |
| theater | lhts, nuevo | AMARILLA |  | — |  |  |
| therapy | lhts, nuevo | AMARILLA |  | — |  |  |
| there | lifeprint, nuevo | AMARILLA |  | — |  |  |
| thermometer | lhts, nuevo | AMARILLA |  | — |  |  |
| they | lhts, nuevo | AMARILLA |  | — |  |  |
| thin | lhts, nuevo | AMARILLA |  | — |  |  |
| things | lifeprint, nuevo | AMARILLA |  | — |  |  |
| think | lifeprint | AMARILLA |  | — |  |  |
| think self | lhts, nuevo | AMARILLA |  | — |  |  |
| thirsty | lhts, nuevo | ROJA | Malla o retarget | otra zona del cuerpo (M) |  |  |
| thirteen | lhts | AMARILLA |  | — |  | recorrido |
| thirty | lhts, nuevo | AMARILLA |  | — |  |  |
| thirty five dollars | lifeprint | AMARILLA |  | — |  |  |
| thought disappear | lifeprint, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano, distinta a ciegas |  |  |
| three | lhts, nuevo | AMARILLA |  | — |  |  |
| three fifty dollars | lifeprint | AMARILLA |  | — |  |  |
| thrilled | lhts | AMARILLA |  | — | Conserva el dedo medio doblado y el recorrido. |  |
| throw | lhts, nuevo | AMARILLA |  | — |  |  |
| throw up | lhts | ROJA | Solver, Contacto | contacto con la cara, forma, forma en algunos tramos, salto de la mano o del codo |  |  |
| thunder | lhts, nuevo | AMARILLA |  | — |  |  |
| thunderstorm | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| thursday | lhts, nuevo | AMARILLA |  | — |  |  |
| ticket | lhts, nuevo | AMARILLA |  | — |  |  |
| tie | lhts | ROJA | Malla o retarget | tamaño del recorrido (M) |  |  |
| tiger | lhts, nuevo | AMARILLA |  | — |  |  |
| tiktok | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| time | lifeprint, nuevo | AMARILLA |  | — |  |  |
| tired | lhts | AMARILLA |  | — |  |  |
| tissue paper | lhts, nuevo | AMARILLA |  | — |  |  |
| toast | lhts, nuevo | ROJA | Contacto | contacto con la cara |  |  |
| today | lhts, nuevo | AMARILLA |  | — |  |  |
| together | lhts | ROJA | Extracción, Solver, Malla o retarget | forma, forma en algunos tramos, lugar (M) |  |  |
| toilet paper | lifeprint, nuevo | AMARILLA |  | — |  |  |
| tomato | lhts, nuevo | AMARILLA |  | — |  |  |
| tomorrow | lhts, nuevo | AMARILLA |  | — |  |  |
| too big | lhts, nuevo | AMARILLA |  | — |  |  |
| too small | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| toothbrush | lhts, nuevo | AMARILLA |  | — |  |  |
| toothpaste | lhts | ROJA | Referencia, Solver (clip cortado; el rehecho empeora otra medida) | forma |  |  |
| tornado | lhts, nuevo | ROJA | Malla o retarget | forma en algunos tramos |  |  |
| tortilla | lifeprint | ROJA | Solver | forma, forma en algunos tramos |  |  |
| touchdown | lhts | AMARILLA |  | — |  | recorrido |
| tournament | lifeprint, nuevo | AMARILLA |  | — |  |  |
| toy | lhts, nuevo | ROJA | Contacto | contacto con la cara |  | recorrido |
| toys | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| track | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano |  |  |
| train | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| train station | lhts, nuevo | AMARILLA |  | — |  |  |
| trainer | lhts, nuevo | AMARILLA |  | — |  |  |
| trash | lhts, nuevo | AMARILLA |  | — |  |  |
| travel | lhts, nuevo | AMARILLA |  | — |  |  |
| travel around | lhts, nuevo | AMARILLA |  | — |  |  |
| tree | lhts | AMARILLA |  | — |  |  |
| trigonometry | lhts, nuevo | AMARILLA |  | — |  |  |
| trillion | lifeprint, nuevo | AMARILLA |  | — |  |  |
| trinity | lhts, nuevo | AMARILLA |  | — |  |  |
| trip | lhts, nuevo | AMARILLA |  | — |  |  |
| trolley | lhts | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano, tamaño del recorrido |  |  |
| trounce | lifeprint, nuevo | AMARILLA |  | — |  |  |
| truck | lhts, nuevo | AMARILLA |  | — |  |  |
| truck driver | lhts, nuevo | AMARILLA |  | — |  |  |
| true | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano |  |  |
| trump | lifeprint | AMARILLA |  | — |  |  |
| trust | lhts, nuevo | AMARILLA |  | — |  |  |
| tuesday | lhts | AMARILLA |  | — |  |  |
| turkey | lhts, nuevo | AMARILLA |  | — |  |  |
| turtle | lhts, nuevo | AMARILLA |  | — |  |  |
| turtleneck | lifeprint, nuevo | AMARILLA |  | — |  |  |
| tutor | lhts, nuevo | AMARILLA |  | — |  |  |
| tv | lhts, nuevo | AMARILLA |  | — |  |  |
| twelve | lhts, nuevo | AMARILLA |  | — |  |  |
| twenty | lhts | AMARILLA |  | — |  | recorrido |
| twenty dollars | lifeprint, nuevo | AMARILLA |  | — |  |  |
| twenty eight | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| twenty five | lhts, nuevo | AMARILLA |  | — |  |  |
| twenty four | lhts, nuevo | AMARILLA |  | — |  |  |
| twenty nine | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| twenty one | lhts, nuevo | AMARILLA |  | — |  |  |
| twenty seven | lhts, nuevo | ROJA | Contacto | contacto con la cara |  |  |
| twenty six | lhts, nuevo | AMARILLA |  | — |  |  |
| twenty three | lhts | AMARILLA |  | — |  | recorrido |
| twenty two | lhts, nuevo | AMARILLA |  | — |  |  |
| twitter | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| two | lhts | AMARILLA |  | — |  |  |
| two dollars | lifeprint | AMARILLA |  | — |  |  |
| u | lhts | AMARILLA |  | — |  |  |
| umbrella | lhts, nuevo | AMARILLA |  | — |  |  |
| uncle | lhts, nuevo | AMARILLA |  | — |  |  |
| under | lifeprint | AMARILLA |  | — |  |  |
| understand | lhts, nuevo | AMARILLA |  | — |  |  |
| underwear | lifeprint | AMARILLA |  | — |  |  |
| unified | lhts, nuevo | ROJA | Contacto | contacto entre manos |  |  |
| uniform | lhts | ROJA | Referencia, Solver (clip cortado, sin pausa en 8 s) | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| united states | lhts, nuevo | AMARILLA |  | — |  |  |
| university | lhts, nuevo | AMARILLA |  | — |  |  |
| upset | lifeprint, nuevo | AMARILLA |  | — |  |  |
| user name | lhts, nuevo | AMARILLA |  | — |  |  |
| v neck | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| vacation | lhts, nuevo | AMARILLA |  | — |  |  |
| vaccine | lhts | ROJA | Extracción, Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| valentines day | lhts, nuevo | AMARILLA |  | — |  |  |
| vampire | lhts, nuevo | ROJA | Malla o retarget, Contacto | otra zona del cuerpo (M), contacto con el cuello o el pecho (M) |  |  |
| van | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| vary | lhts, nuevo | AMARILLA |  | — |  |  |
| vegetable | lifeprint, nuevo | AMARILLA |  | — |  |  |
| vegetables | lhts, nuevo | AMARILLA |  | — |  |  |
| vermont | lhts, nuevo | AMARILLA |  | — |  |  |
| verse | lifeprint | AMARILLA |  | — |  |  |
| vet | lhts, nuevo | AMARILLA |  | — |  |  |
| veteran | lhts, nuevo | AMARILLA |  | — |  |  |
| veterans day | lhts, nuevo | AMARILLA |  | — |  |  |
| vice president | lhts, nuevo | AMARILLA |  | — |  |  |
| video | lhts, nuevo | AMARILLA |  | — |  |  |
| video games | lhts | AMARILLA |  | — |  | recorrido |
| visit | lhts, nuevo | AMARILLA |  | — |  |  |
| vitamins | lhts | AMARILLA |  | — |  |  |
| volleyball | lhts, nuevo | AMARILLA |  | — |  |  |
| volunteer | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| vote | lhts, nuevo | AMARILLA |  | — |  |  |
| w | lhts | AMARILLA |  | — |  |  |
| waffle | lhts, nuevo | AMARILLA |  | — |  |  |
| wait | lhts | AMARILLA |  | — |  |  |
| waiting room | lhts, nuevo | AMARILLA |  | — |  |  |
| wake up | lifeprint, nuevo | AMARILLA |  | — |  |  |
| walk | lhts, nuevo | AMARILLA |  | — |  |  |
| wallet | lhts, nuevo | AMARILLA |  | — |  |  |
| walmart | lhts, nuevo | AMARILLA |  | — |  |  |
| want | lhts, nuevo | AMARILLA |  | — |  |  |
| war | lhts | AMARILLA |  | — |  |  |
| warm | lhts, nuevo | ROJA | Malla o retarget | otra zona del cuerpo (M) |  |  |
| warning | lhts, nuevo | AMARILLA |  | — |  |  |
| washington | lhts, nuevo | AMARILLA |  | — |  |  |
| watch | lhts, nuevo | ROJA | Solver | dedos abiertos o cerrados |  |  |
| water | lhts | ROJA | Contacto | contacto con la cara (W) |  |  |
| water hose | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| water polo | lhts | ROJA | Solver | salto de la mano o del codo |  |  |
| wave | lhts, nuevo | AMARILLA |  | — |  |  |
| waves | lhts, nuevo | AMARILLA |  | — |  |  |
| wavy hair | lhts | AMARILLA |  | — |  |  |
| weak | lhts, nuevo | AMARILLA |  | — |  |  |
| weapon | lhts, nuevo | AMARILLA |  | — |  |  |
| weather | lifeprint | ROJA | Malla o retarget | forma |  |  |
| web developer | lhts, nuevo | AMARILLA |  | — |  |  |
| wedding coordinator | lhts, nuevo | AMARILLA |  | — |  |  |
| wednesday | lhts | AMARILLA |  | — |  |  |
| week | lhts, nuevo | AMARILLA |  | — |  |  |
| weekend | lhts, nuevo | AMARILLA |  | — |  |  |
| weeks | lhts, nuevo | AMARILLA |  | — |  |  |
| weightlifting | lhts, nuevo | AMARILLA |  | — |  |  |
| welder | lhts, nuevo | AMARILLA |  | — |  |  |
| well built | lhts | AMARILLA |  | — |  |  |
| werewolf | lhts, nuevo | AMARILLA |  | — |  |  |
| wet | lifeprint | ROJA | Malla o retarget | forma |  |  |
| whale | lhts, nuevo | AMARILLA |  | — |  |  |
| what | lifeprint, nuevo | AMARILLA |  | — |  |  |
| whatever | lifeprint, nuevo | AMARILLA |  | — |  |  |
| whats up | lhts, nuevo | AMARILLA |  | — |  |  |
| wheelchair | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| when | lifeprint | ROJA | Malla o retarget, Contacto | contacto entre manos, forma, forma en algunos tramos |  | recorrido |
| where | lifeprint, nuevo | AMARILLA |  | — |  |  |
| which | lifeprint | AMARILLA |  | — |  |  |
| white | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| who | plantilla | ROJA | Extracción | dedos abiertos o cerrados |  | forma y recorrido |
| whole foods | lhts, nuevo | ROJA | Contacto | contacto con la cara |  |  |
| why | lifeprint | AMARILLA |  | — |  |  |
| wife | lhts, nuevo | AMARILLA |  | — |  |  |
| wifi | lhts, nuevo | AMARILLA |  | — |  |  |
| will | lhts, nuevo | AMARILLA |  | — |  |  |
| win | lhts, nuevo | AMARILLA |  | — |  |  |
| wind | lhts | AMARILLA |  | — |  |  |
| window | lhts, nuevo | AMARILLA |  | — |  |  |
| windy | lhts, nuevo | AMARILLA |  | — |  |  |
| wine | lhts, nuevo | AMARILLA |  | — |  |  |
| winning | lhts, nuevo | AMARILLA |  | — |  |  |
| winter | lifeprint | AMARILLA |  | — |  |  |
| wireless | lhts | ROJA | Extracción, Solver | salto de la mano o del codo, brazo que el video no muestra |  |  |
| wise | lifeprint, nuevo | AMARILLA |  | — |  |  |
| wise men | lhts, nuevo | AMARILLA |  | — |  |  |
| witch | lhts, nuevo | ROJA | Solver, Contacto | dedos abiertos o cerrados, contacto con la cara |  |  |
| withdraw | lhts, nuevo | AMARILLA |  | — |  |  |
| woah | lifeprint | AMARILLA |  | — |  |  |
| wolf | lhts, nuevo | AMARILLA |  | — |  |  |
| woman | lhts | AMARILLA |  | — |  |  |
| wool | lhts, nuevo | ROJA | Contacto | contacto con la cara |  |  |
| work | lhts, nuevo | AMARILLA |  | — |  |  |
| worried | lhts, nuevo | AMARILLA |  | — |  |  |
| worry | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| worse | lifeprint, nuevo | AMARILLA |  | — |  |  |
| worship | lhts | ROJA | Solver, Contacto | contacto con la cara (W), forma, salto de la mano o del codo |  |  |
| wreath | lhts, nuevo | AMARILLA |  | — |  |  |
| wrestling | lhts, nuevo | AMARILLA |  | — |  |  |
| wrinkles | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara, forma, tamaño del recorrido |  |  |
| write | lhts, nuevo | AMARILLA |  | — |  |  |
| wrong | lhts, nuevo | AMARILLA |  | — |  |  |
| x | lhts, nuevo | AMARILLA |  | — |  |  |
| x ray | lhts, nuevo | AMARILLA |  | — |  |  |
| xylophone | lifeprint, nuevo | AMARILLA |  | — |  |  |
| y | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| year | lhts, nuevo | AMARILLA |  | — |  |  |
| years old | lhts, nuevo | AMARILLA |  | — |  |  |
| yellow | lifeprint | AMARILLA |  | — |  |  |
| yes | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| yes i understand | lhts, nuevo | AMARILLA |  | — |  |  |
| yes please | lhts | AMARILLA |  | — |  |  |
| yesterday | lifeprint | ROJA | Malla o retarget | salto de la mano o del codo (M) |  | forma y recorrido |
| yoga | lhts, nuevo | AMARILLA |  | — |  |  |
| yogurt | lhts | AMARILLA |  | — |  |  |
| young | lhts, nuevo | AMARILLA |  | — |  |  |
| yuck | lhts, nuevo | AMARILLA |  | — |  |  |
| z | lhts | AMARILLA |  | — |  |  |
| zebra | lhts | AMARILLA |  | — |  |  |
| zipper | lhts, nuevo | AMARILLA |  | — |  |  |
| zombie | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos, salto de la mano o del codo |  |  |
| zoo | lhts, nuevo | AMARILLA |  | — |  |  |
| zoo keeper | lhts, nuevo | AMARILLA |  | — |  |  |
| zoom | lifeprint | AMARILLA |  | — |  |  |

<!-- estados:fin -->
