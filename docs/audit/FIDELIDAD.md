# Fidelidad de letras y palabras

Estados definidos en §5 de `CLAUDE_SIGNSEAL_ROUTINE.md`: ROJA, AMARILLA, VERDE y VALIDADA. Sin una persona que revise,
el máximo es AMARILLA.

Los estados los asigna `pnpm audit:states` con las medidas del banco y la revisión a ojo de `revision_visual.json`. Decide el
peor de los dos avatares: **ROJA** si falla una medida o si a ojo se vio distinta; **AMARILLA** en lo demás. El ojo puede bajar un
estado, no subirlo (D-I8-12). La revisión a ojo la hizo Claude, que no domina ASL.

## Cómo llega a la interfaz

La app lee los estados de `apps/web/src/lib/fidelity.json`. Ese archivo y la parte "Resultado" de este los escribe `pnpm audit:states`.
Una VERDE o VALIDADA sale solo de lo que una persona aprobó en `/review`: `pnpm review approvals` lo copia a `aprobaciones.json` y vuelve a calcular los estados.
Vale mientras el clip y los GLB sean los que midió el banco (D-I8-64). `fidelity.test.ts` falla si algo no coincide.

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
Words. El banco mide 2 021 con video, y 35 de ellas son títulos que no se muestran. Están incluidas THANK YOU desde T10, WHO, HOW MANY y HOW MUCH desde N06, y 68 números desde N07. Las animaciones del diccionario no tienen estado aquí, salvo la anterior de WHO; sus avisos
salen de la ida y vuelta (`avatarFlags.json`).

## Resultado

<!-- estados:inicio (lo escribe tools/audit/estados.mjs; no editar a mano) -->

| Conjunto | Total | Sin medir | ROJA | AMARILLA | VERDE | VALIDADA | Deletreadas |
|---|---|---|---|---|---|---|---|
| Letras | 26 | 0 | 0 | 26 | — | — | — |
| Palabras | 1 986 | 0 | 1 015 | 940 | — | — | 31 |

Medido el 2026-12-27 en el commit `dc42893`, con umbrales congelados (D-I8-13). Woman `a546ead93226` · Man `7e718d22a882` ·
letras privadas `31e3dc99fe03`. El hash de cada palabra está en `fidelidad_medida.json`.
La tabla cuenta lo que se ve en esta máquina: A B D E F G H I J K L M N O P Q R S T U V W X Y Z usan la versión nueva de `private/i8` (`letras/clips_i8.json` `9750baa2a87d`). Si se borra
`private/i8/activos.json`, vuelven las de antes y sus avisos: A AMARILLA, B ROJA, D ROJA, E ROJA, F ROJA, G ROJA, H ROJA, I ROJA, J ROJA, K ROJA, L AMARILLA, M ROJA, N ROJA, O ROJA, P ROJA, Q ROJA, R ROJA, S ROJA, T ROJA, U ROJA, V ROJA, W ROJA, X ROJA, Y ROJA, Z ROJA.

## Letras

Ninguna letra de las que se ven queda ROJA. Falta que las revise una persona que domine ASL.

| Letra | Estado | Qué falla en el banco | A ojo | Justo dentro del límite |
|---|---|---|---|---|
| A | AMARILLA | — | Puño con el pulgar recto pegado al costado del índice. En el video el pulgar sobresale más por arriba. | meñique llega a la palma o al pulgar, error p90 de las yemas (palmas) |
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
| N | AMARILLA | — | Dos dedos por encima del pulgar y el anular cerrado más abajo. De frente se parece a la M; en el video la diferencia es más clara. | meñique llega a la palma o al pulgar, error p90 de las yemas (palmas) |
| O | AMARILLA | — | El círculo cierra: las yemas llegan al pulgar. Desde su izquierda los dedos se ven algo escalonados. | índice y medio sin separación visible (W) |
| P | AMARILLA | — | Medio recto hacia abajo y pulgar en su costado. El índice baja más que en el video, donde queda casi horizontal. | error mediano de las yemas (palmas), error p90 de las yemas (palmas) |
| Q | AMARILLA | — | Índice y pulgar rectos hacia abajo. La mano queda más en diagonal que en el video y, de frente, el índice tapa parte del pulgar. | medio llega a la palma o al pulgar, anular llega a la palma o al pulgar, meñique llega a la palma o al pulgar, error mediano de las yemas (palmas) |
| R | AMARILLA | — | Índice por delante del medio, como en el video; el cruce se ve de frente y desde su izquierda. Desde su derecha los dedos casi se tapan. | meñique llega a la palma o al pulgar, error mediano de las yemas (palmas) |
| S | AMARILLA | — | Puño cerrado con el pulgar por delante. En el video el pulgar apoya más arriba. | meñique llega a la palma o al pulgar |
| T | AMARILLA | — | El índice tapa el pulgar y la yema asoma entre índice y medio, menos que en el video. | meñique llega a la palma o al pulgar, error mediano de las yemas (palmas) |
| U | AMARILLA | — | Índice y medio juntos de la mitad a la punta. En la base queda una ranura fina, más visible en Man. | meñique llega a la palma o al pulgar, error p90 de las yemas (palmas) |
| V | AMARILLA | — | Índice y medio rectos y separados, con anular y meñique cerrados bajo el pulgar. En Woman hay una membrana entre los dos dedos. | meñique llega a la palma o al pulgar, error mediano de las yemas (palmas), error p90 de las yemas (palmas) |
| W | AMARILLA | — | Tres dedos rectos y abiertos. El pulgar llega a la yema del meñique, pero no la cubre como en el video. En Woman hay membranas entre los dedos. | — |
| X | AMARILLA | — | Índice en gancho marcado, los demás cerrados. En el video se ve más el dorso del puño. | meñique llega a la palma o al pulgar, error mediano de las yemas (palmas) (M) |
| Y | AMARILLA | — | Meñique y pulgar abiertos, los otros tres cerrados. En Woman hay una membrana entre el meñique y el anular. | índice llega a la palma o al pulgar |
| Z | AMARILLA | — | Índice recto y trazo completo: raya, diagonal y raya, con el tamaño del video. El final apunta más al frente, igual que en el video. | meñique llega a la palma o al pulgar, error mediano de las yemas (palmas) |

M1 reconoce 24 de 24 letras en Woman y 24 de 24 en Man. No decide el estado.

## Palabras

| Motivo de las ROJA (una palabra puede tener varios) | Palabras |
|---|---|
| Forma de la mano o dedos | 161 |
| Contacto con la cara perdido | 81 |
| Contacto entre manos perdido | 21 |
| Lugar de la mano | 10 |
| Mano dentro del cuerpo | 11 |
| Tamaño del recorrido | 22 |
| Desfase con el video | 2 |
| Salto de la mano o del codo en un cuadro | 132 |
| Brazo levantado que el video no muestra | 11 |
| La mano cambia de zona: cara, cuello o pecho | 32 |
| Cambia de zona según el video, sin dato de ASL-LEX (provisional) | 41 |
| Contacto con el cuello o el pecho perdido | 3 |
| El video no sirve de referencia | 24 |
| Comprobación independiente: tamaño del recorrido | 616 |
| Comprobación independiente: temblor | 74 |
| Comprobación independiente: se ve distinta a ciegas | 87 |
| No pasó la comprobación de 60 AMARILLA al azar (D-I8-57) | 58 |
| Solo a ojo: el banco no la detectó | 0 |

**Causa** (D-I8-21): la primera etapa donde aparece cada falla. Toda palabra ROJA tiene al menos una.

| Causa | Es la primera | Aparece | Qué quiere decir |
|---|---|---|---|
| Referencia | 24 | 24 | El video no muestra bien la seña: clip cortado, dos personas, otra seña o una conversación |
| Extracción | 19 | 19 | Los landmarks ya fallan, o el video deja ver menos de la mitad de las yemas |
| Solver | 181 | 214 | Los landmarks cumplen y la pose calculada no |
| Malla o retarget | 118 | 155 | La pose cumple y el avatar no: proporciones, retarget o piel |
| Contacto | 69 | 112 | Una mano no llega a tocar la cara o la otra mano, o se mete en el cuerpo |
| Comprobación independiente | 604 | 776 | Pasaba el banco y falló en alguna señal que el ajuste no persigue (D-I8-57 y D-I8-60) |

- 1 577 palabras usan la versión nueva de `private/i8` (marcadas "nuevo" en la fuente): 774 ROJA y 803 AMARILLA. Sin `activos.json` vuelven las de antes; EIGHTY, EIGHTY EIGHT, EIGHTY FIVE, EIGHTY FOUR, EIGHTY NINE, EIGHTY ONE, EIGHTY SEVEN, EIGHTY SIX, EIGHTY THREE, EIGHTY TWO, FIFTY, FIFTY EIGHT, FIFTY FOUR, FIFTY NINE, FIFTY ONE, FIFTY SEVEN, FIFTY SIX, FIFTY THREE, FIFTY TWO, FORTY EIGHT, FORTY FIVE, FORTY FOUR, FORTY NINE, FORTY ONE, FORTY SEVEN, FORTY SIX, FORTY THREE, FORTY TWO, HOW MANY, HOW MUCH, NINETY EIGHT, NINETY FIVE, NINETY FOUR, NINETY NINE, NINETY ONE, NINETY SEVEN, NINETY SIX, NINETY THREE, NINETY TWO, ONE MILLION, ONE THOUSAND, SEVENTY EIGHT, SEVENTY FIVE, SEVENTY FOUR, SEVENTY NINE, SEVENTY ONE, SEVENTY SEVEN, SEVENTY SIX, SEVENTY THREE, SEVENTY TWO, SIXTY, SIXTY EIGHT, SIXTY FIVE, SIXTY FOUR, SIXTY NINE, SIXTY ONE, SIXTY SEVEN, SIXTY SIX, SIXTY THREE, SIXTY TWO, THANK YOU, THIRTY EIGHT, THIRTY FIVE, THIRTY FOUR, THIRTY NINE, THIRTY ONE, THIRTY SEVEN, THIRTY SIX, THIRTY THREE, THIRTY TWO, ZERO se deletrean.
- Se miraron a ojo 20 palabras. En las demás, el estado sale solo del banco, que coincidió con el ojo en 8 de 10 palabras nuevas (D-I8-14). Aparte, en T11 y T12 se abrió la lámina de cada palabra antes de activarla (`lotes.json`): 1 527 palabras.
- **De 60 AMARILLA al azar, 2 pasan la comprobación independiente: 3,3 %** (IC 95 %: 0,9 a 11,4 %). Las que no, son ROJA (`comprobacion_60.json`, D-I8-57). Buena parte de esa cifra es error de MediaPipe al leer una mano dibujada, así que ya no decide estados. A todas las AMARILLA se les aplican las otras señales: contactos, recorrido, temblor y la imagen a ciegas (D-I8-60).
- **AMARILLA no significa correcta:** ninguna medida automática falló. 177 palabras tienen alguna parte sin medir.
- M2 reconoce 78 de 168 palabras de su vocabulario en Woman y 77 de 168 en Man. No decide el estado.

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
| about | lifeprint | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| abstract | lifeprint | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| accent | lifeprint | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| accident | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| accountant | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| activity center | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| actor | lhts, nuevo | ROJA | Malla o retarget, Comprobación independiente | otra zona del cuerpo; señal independiente: tamaño del recorrido |  |  |
| add | lhts, nuevo | AMARILLA |  | — |  |  |
| administrator | lhts | ROJA | Solver, Comprobación independiente | forma, forma en algunos tramos; señal independiente: tamaño del recorrido, temblor |  |  |
| adopt | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| adult | lifeprint | ROJA | Malla o retarget, Contacto | contacto con la cara, forma |  |  |
| affection | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  | recorrido |
| africa | lifeprint, nuevo | ROJA | Malla o retarget, Comprobación independiente | tamaño del recorrido (M); señal independiente: tamaño del recorrido |  |  |
| afternoon | lhts, nuevo | AMARILLA |  | — |  |  |
| again | lhts, nuevo | AMARILLA |  | — |  |  |
| against | lhts, nuevo | AMARILLA |  | — |  |  |
| age | lhts | ROJA | Solver, Malla o retarget, Comprobación independiente | forma, forma en algunos tramos, otra zona del cuerpo, tamaño del recorrido (M), lugar (M); señal independiente: tamaño del recorrido |  |  |
| agency | lhts | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| agent marker | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| aggressive | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| agree | lhts, nuevo | AMARILLA |  | — |  |  |
| agriculture | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| ai | lhts, nuevo | ROJA | Solver, Contacto | contacto con la cara (W), forma en algunos tramos |  | recorrido |
| air | lhts, nuevo | AMARILLA |  | — |  |  |
| air force | lhts, nuevo | ROJA | Contacto | mano dentro del cuerpo (W) |  |  |
| alarm | lhts | ROJA | Solver, Comprobación independiente | forma en algunos tramos, salto de la mano o del codo; señal independiente: distinta a ciegas |  |  |
| alcohol | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| algebra | lhts, nuevo | AMARILLA |  | — |  |  |
| all | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| all done | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos, salto de la mano o del codo |  |  |
| allergies | lhts | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| alligator | lhts | ROJA | Referencia, Solver (clip cortado, sin pausa en 8 s) | forma, forma en algunos tramos |  |  |
| always | lhts | AMARILLA |  | — |  |  |
| amazon | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| amber | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| amen | lhts, nuevo | AMARILLA |  | — |  |  |
| america | lhts, nuevo | AMARILLA |  | — |  |  |
| american food | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| analyst | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| android | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| angel | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| angry | lhts | AMARILLA |  | — |  |  |
| animal | lifeprint | AMARILLA |  | — |  |  |
| annoying | lhts, nuevo | AMARILLA |  | — |  |  |
| anxiety | lhts, nuevo | AMARILLA |  | — |  |  |
| anxious anxiety | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| any | lifeprint | AMARILLA |  | — |  | recorrido |
| app | lhts, nuevo | AMARILLA |  | — |  |  |
| applause | lhts | ROJA | Solver | salto de la mano o del codo |  |  |
| apple | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| april | lhts, nuevo | AMARILLA |  | — |  |  |
| aquarium | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| arab | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano |  | recorrido |
| archery | lhts | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| area | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos |  |  |
| army | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| arose | lhts, nuevo | AMARILLA |  | — |  |  |
| arrest | lhts, nuevo | AMARILLA |  | — |  |  |
| arrogant | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| art | lhts | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| artichoke | lhts, nuevo | ROJA | Extracción, Malla o retarget, Contacto, Comprobación independiente | contacto con la cara (W), otra zona que en el video (provisional) (M); señal independiente: tamaño del recorrido |  |  |
| artist | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| ash wednesday | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| asian | lhts, nuevo | AMARILLA |  | — |  |  |
| ask | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: temblor |  |  |
| asl | lhts, nuevo | ROJA | Malla o retarget | forma en algunos tramos |  |  |
| assistant | lhts | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| associates degree | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| athlete | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| atm | lhts, nuevo | AMARILLA |  | — |  |  |
| atmosphere | lifeprint, nuevo | ROJA | Malla o retarget, Contacto, Comprobación independiente | contacto con la cara, salto de la mano o del codo (M); señal independiente: tamaño del recorrido |  |  |
| august | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| aunt | lhts | ROJA | Comprobación independiente | señal independiente: temblor |  |  |
| austria | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| auto body | lhts, nuevo | AMARILLA |  | — |  |  |
| available | lifeprint | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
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
| bald | lhts, nuevo | ROJA | Malla o retarget | otra zona del cuerpo (W) |  |  |
| ball | lhts, nuevo | AMARILLA |  | — |  |  |
| ballot | lhts, nuevo | AMARILLA |  | — |  |  |
| banana | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| band | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| band aid | lhts, nuevo | AMARILLA |  | — |  |  |
| bandit | lifeprint | ROJA | Solver | forma (W), forma en algunos tramos |  |  |
| bangs | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| bank | lhts, nuevo | AMARILLA |  | — |  |  |
| banker | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| baptize | lhts, nuevo | AMARILLA |  | — |  |  |
| barber | lifeprint, nuevo | AMARILLA |  | — |  |  |
| barista | lhts, nuevo | AMARILLA |  | — |  |  |
| barn | lhts | AMARILLA |  | — |  |  |
| baseball | lhts | ROJA | Solver | forma, forma en algunos tramos, salto de la mano o del codo |  |  |
| basic | lifeprint | ROJA | Malla o retarget, Contacto, Comprobación independiente | mano dentro del cuerpo, forma (M), tamaño del recorrido (M), salto de la mano o del codo (M); señal independiente: tamaño del recorrido, temblor | Distinta: lugar. La mano que dibuja el círculo queda metida en el cuerpo en la mitad de los instantes. |  |
| basketball | lifeprint, nuevo | AMARILLA |  | — |  |  |
| bat | lhts | AMARILLA |  | — |  | recorrido |
| bathroom | lifeprint | ROJA | Solver | salto de la mano o del codo |  | forma y recorrido |
| batman | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| battery | lhts, nuevo | AMARILLA |  | — |  |  |
| bbq | lhts, nuevo | AMARILLA |  | — |  |  |
| beach | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| beach volleyball | lhts, nuevo | AMARILLA |  | — |  |  |
| bear | lhts, nuevo | AMARILLA |  | — |  |  |
| beard | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| bedroom | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| bee | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| before | lifeprint | AMARILLA |  | — |  |  |
| behavior | lhts | AMARILLA |  | — |  |  |
| believe | lhts, nuevo | ROJA | Malla o retarget | otra zona del cuerpo |  |  |
| bell | lhts, nuevo | ROJA | Solver | dedos abiertos o cerrados |  |  |
| belle | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| bennett | lhts | ROJA | Comprobación independiente | señal independiente: temblor |  |  |
| berry | lhts, nuevo | ROJA | Contacto | contacto entre manos |  | recorrido |
| best friend | lhts | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| bethlehem | lhts, nuevo | ROJA | Malla o retarget, Comprobación independiente | salto de la mano o del codo, otra zona que en el video (provisional) (M); señal independiente: tamaño del recorrido |  |  |
| better | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| bible | lhts, nuevo | ROJA | Malla o retarget | lugar (M) |  |  |
| bicycle | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| biden | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| bike | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| biking | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| billion | lifeprint | ROJA | Comprobación independiente | señal independiente: temblor |  |  |
| binder | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| binoculars | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| biologist | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| biology | lhts | AMARILLA |  | — |  |  |
| bird | lhts | AMARILLA |  | — |  | recorrido |
| birthday | lhts | ROJA | Extracción, Malla o retarget | desfase, brazo que el video no muestra |  | recorrido |
| bitter | lhts, nuevo | ROJA | Malla o retarget, Comprobación independiente | otra zona que en el video (provisional) (M); señal independiente: tamaño del recorrido |  |  |
| black | lhts | AMARILLA |  | — |  |  |
| black berry | lhts, nuevo | ROJA | Malla o retarget | otra zona que en el video (provisional) (M) |  |  |
| blanket | lhts | AMARILLA |  | — |  | recorrido |
| bleeding | lhts, nuevo | AMARILLA |  | — |  |  |
| bless | lhts, nuevo | ROJA | Malla o retarget, Comprobación independiente | otra zona del cuerpo (W); señal independiente: tamaño del recorrido |  |  |
| blinder | lifeprint | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| blinders | lifeprint | AMARILLA |  | — |  |  |
| block | lifeprint, nuevo | ROJA | Malla o retarget, Comprobación independiente | tamaño del recorrido (M); señal independiente: tamaño del recorrido |  |  |
| blood | lifeprint, nuevo | ROJA | Malla o retarget, Contacto | contacto con la cara, otra zona del cuerpo |  |  |
| blood pressure | lhts, nuevo | ROJA | Solver | forma en algunos tramos |  |  |
| blouse | lhts | ROJA | Contacto, Comprobación independiente | contacto con el cuello o el pecho (M); señal independiente: tamaño del recorrido |  |  |
| blowtorch | lifeprint, nuevo | AMARILLA |  | — |  |  |
| blue | lifeprint, nuevo | AMARILLA |  | — |  |  |
| bluetooth | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| board games | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| boat | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| bobsledding | lhts, nuevo | ROJA | Solver, Comprobación independiente | forma en algunos tramos, salto de la mano o del codo; señal independiente: tamaño del recorrido |  |  |
| body | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| body odor | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| boiling mad | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| bones | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| book | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| booth | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma |  |  |
| boots | lhts | ROJA | Solver | forma, forma en algunos tramos, salto de la mano o del codo |  |  |
| bored | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| boring | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| born | lifeprint, nuevo | AMARILLA |  | — |  |  |
| both | lifeprint | ROJA | Malla o retarget, Contacto, Comprobación independiente | contacto con la cara, forma, forma en algunos tramos; señal independiente: temblor |  |  |
| boundaries | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| bow tie | lhts, nuevo | ROJA | Extracción, Malla o retarget, Comprobación independiente | otra zona que en el video (provisional), lugar (M); señal independiente: tamaño del recorrido, distinta a ciegas |  |  |
| bowling | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| boxing | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| boy | lhts | AMARILLA |  | — |  |  |
| boyfriend | lhts, nuevo | ROJA | Malla o retarget, Comprobación independiente | otra zona del cuerpo (W); comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano, tamaño del recorrido |  |  |
| bra | lhts, nuevo | AMARILLA |  | — |  |  |
| bracelet | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| braid | lhts, nuevo | AMARILLA |  | — |  |  |
| brave | lhts, nuevo | AMARILLA |  | — |  |  |
| bread | lhts, nuevo | AMARILLA |  | — |  |  |
| break | lhts | ROJA | Solver, Comprobación independiente | forma, forma en algunos tramos; señal independiente: tamaño del recorrido |  |  |
| breakfast | lifeprint, nuevo | ROJA | Extracción, Solver, Comprobación independiente | salto de la mano o del codo; señal independiente: tamaño del recorrido |  |  |
| breathe | lhts | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| brexit | lifeprint, nuevo | ROJA | Solver | dedos abiertos o cerrados, forma en algunos tramos |  |  |
| brian | lhts, nuevo | AMARILLA |  | — |  |  |
| bright | lhts, nuevo | AMARILLA |  | — |  |  |
| bring | lhts, nuevo | AMARILLA |  | — |  |  |
| bring it | lifeprint, nuevo | AMARILLA |  | — |  |  |
| bring it on | lifeprint, nuevo | AMARILLA |  | — |  |  |
| broccoli | lhts, nuevo | AMARILLA |  | — |  |  |
| broil | lifeprint | ROJA | Malla o retarget | salto de la mano o del codo |  |  |
| broke | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: temblor |  |  |
| broken | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| bronze | lhts | AMARILLA |  | — |  |  |
| brother | lhts, nuevo | AMARILLA |  | — |  |  |
| brown | lhts, nuevo | AMARILLA |  | — |  |  |
| bruise | lifeprint, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| brunch | lhts, nuevo | AMARILLA |  | — |  |  |
| brush hair | lhts, nuevo | AMARILLA |  | — |  |  |
| brush teeth | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido, temblor |  |  |
| bug | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| building | lhts, nuevo | AMARILLA |  | — |  |  |
| bull | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| bun | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| bunny | lhts, nuevo | ROJA | Solver | dedos abiertos o cerrados |  |  |
| burn | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| burrito | lhts, nuevo | ROJA | Contacto, Comprobación independiente | contacto con la cara; señal independiente: tamaño del recorrido |  |  |
| bus | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| bush | lhts, nuevo | AMARILLA |  | — |  |  |
| business | lhts, nuevo | AMARILLA |  | — |  |  |
| busy | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| butter | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| butterfly | lifeprint, nuevo | ROJA | Solver, Comprobación independiente | forma en algunos tramos (W); señal independiente: tamaño del recorrido |  |  |
| buttermilk | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| button | lifeprint, nuevo | AMARILLA |  | — |  |  |
| buttons | lhts, nuevo | AMARILLA |  | — |  |  |
| buy | lhts, nuevo | AMARILLA |  | — |  |  |
| bye | lifeprint, nuevo | AMARILLA |  | — |  | recorrido |
| bye disney | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos, salto de la mano o del codo |  |  |
| c | lhts | ROJA | Malla o retarget | salto de la mano o del codo |  |  |
| cabinet | lhts, nuevo | AMARILLA |  | — |  |  |
| cafeteria | lifeprint, nuevo | ROJA | Malla o retarget, Comprobación independiente | otra zona del cuerpo (W); comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano, tamaño del recorrido |  |  |
| cake | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| calculator | lifeprint | ROJA | Malla o retarget, Comprobación independiente | tamaño del recorrido (M); señal independiente: tamaño del recorrido |  |  |
| calculus | lifeprint, nuevo | AMARILLA |  | — |  |  |
| call | lhts, nuevo | ROJA | Malla o retarget, Comprobación independiente | forma en algunos tramos (M); señal independiente: tamaño del recorrido |  |  |
| calm | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| calm down | lhts | ROJA | Referencia, Solver (clip cortado, sin pausa en 8 s) | forma, forma en algunos tramos |  |  |
| camel | lhts, nuevo | AMARILLA |  | — |  |  |
| camp | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano |  |  |
| can | lifeprint | AMARILLA |  | — |  |  |
| candidate | lhts, nuevo | AMARILLA |  | — |  |  |
| candle | lhts, nuevo | AMARILLA |  | — |  |  |
| candy | lhts, nuevo | ROJA | Solver, Malla o retarget, Comprobación independiente | tamaño del recorrido, salto de la mano o del codo; señal independiente: tamaño del recorrido |  |  |
| candy cane | lhts, nuevo | AMARILLA |  | — |  |  |
| canoeing | lhts, nuevo | AMARILLA |  | — |  |  |
| cant | lhts, nuevo | AMARILLA |  | — |  |  |
| cant go | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| canyon | lhts, nuevo | AMARILLA |  | — |  |  |
| cap | lhts, nuevo | ROJA | Extracción, Comprobación independiente | brazo que el video no muestra; señal independiente: tamaño del recorrido |  |  |
| car | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| car dealership | lhts, nuevo | AMARILLA |  | — |  |  |
| caramel | lifeprint, nuevo | ROJA | Malla o retarget, Comprobación independiente | otra zona que en el video (provisional) (M); señal independiente: tamaño del recorrido |  |  |
| card | lhts, nuevo | AMARILLA |  | — |  |  |
| card games | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| care | lhts | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| carpenter | lhts | ROJA | Referencia, Solver, Comprobación independiente (clip cortado; el rehecho empeora otra medida) | forma, forma en algunos tramos; señal independiente: tamaño del recorrido, temblor |  |  |
| carrot | lifeprint, nuevo | AMARILLA |  | — |  |  |
| case manager | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| cash | lhts, nuevo | AMARILLA |  | — |  |  |
| cashier | lhts | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| cast | lhts, nuevo | ROJA | Extracción, Solver | forma, forma en algunos tramos, salto de la mano o del codo, brazo que el video no muestra |  |  |
| cat | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| catch | lhts, nuevo | AMARILLA |  | — |  |  |
| caucasian | lhts, nuevo | AMARILLA |  | — |  |  |
| celebrate | lhts, nuevo | AMARILLA |  | — |  |  |
| cell phone | lhts, nuevo | AMARILLA |  | — |  |  |
| cemetery | lhts, nuevo | AMARILLA |  | — |  |  |
| censor | lifeprint, nuevo | ROJA | Malla o retarget | otra zona que en el video (provisional) (M) |  |  |
| cents | lhts, nuevo | AMARILLA |  | — |  |  |
| cereal | lifeprint, nuevo | AMARILLA |  | — |  |  |
| certificate | lhts, nuevo | ROJA | Malla o retarget | salto de la mano o del codo (M) |  |  |
| chair | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| change | lifeprint | ROJA | Solver, Malla o retarget, Contacto, Comprobación independiente | contacto entre manos, forma, forma en algunos tramos (W), tamaño del recorrido (M); señal independiente: tamaño del recorrido |  |  |
| change clothes | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| character | lhts, nuevo | AMARILLA |  | — |  |  |
| chase | lhts, nuevo | AMARILLA |  | — |  |  |
| chat | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| cheap | lhts, nuevo | ROJA | Contacto | mano dentro del cuerpo |  |  |
| cheat | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| check | lhts, nuevo | AMARILLA |  | — |  |  |
| check off | lifeprint | ROJA | Malla o retarget | forma |  |  |
| cheer | lhts, nuevo | AMARILLA |  | — |  |  |
| cheerful | lhts | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| cheerleader | lhts | ROJA | Referencia, Comprobación independiente (clip cortado; el rehecho empeora otra medida) | señal independiente: tamaño del recorrido |  |  |
| cheese | lhts, nuevo | AMARILLA |  | — |  |  |
| cheesecake | lifeprint, nuevo | AMARILLA |  | — |  |  |
| chef | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| chemist | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| chemistry | lhts | ROJA | Solver | salto de la mano o del codo |  |  |
| cherish | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| cherry | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| chicken | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| child | lhts, nuevo | AMARILLA |  | — |  |  |
| children | lhts, nuevo | AMARILLA |  | — |  |  |
| chimney | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| chips | lhts, nuevo | AMARILLA |  | — |  |  |
| chiropractor | lhts, nuevo | ROJA | Solver, Comprobación independiente | forma en algunos tramos; señal independiente: tamaño del recorrido |  |  |
| chocolate | lhts, nuevo | AMARILLA |  | — |  |  |
| choices | lhts, nuevo | AMARILLA |  | — |  |  |
| choir | lhts | AMARILLA |  | — |  |  |
| christmas | lifeprint, nuevo | AMARILLA |  | — |  |  |
| christmas card | lhts, nuevo | AMARILLA |  | — |  |  |
| christmas eve | lhts | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano, temblor |  |  |
| christmas stockings | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| chubby | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| church | lhts, nuevo | AMARILLA |  | — |  |  |
| cinderella | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| cinnamon | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| cite | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| citizen | lhts, nuevo | ROJA | Extracción, Solver | salto de la mano o del codo, brazo que el video no muestra |  |  |
| clam | lifeprint, nuevo | ROJA | Malla o retarget, Comprobación independiente | otra zona que en el video (provisional); señal independiente: temblor |  |  |
| class | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| clean | lhts, nuevo | ROJA | Solver, Comprobación independiente | salto de la mano o del codo; señal independiente: tamaño del recorrido |  |  |
| clinic | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| clinton | lhts | ROJA | Solver, Comprobación independiente | salto de la mano o del codo; señal independiente: tamaño del recorrido |  |  |
| clipboard | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| closet | lhts, nuevo | AMARILLA |  | — |  |  |
| clothes | lhts, nuevo | AMARILLA |  | — |  |  |
| clothing store | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| cloud | lifeprint, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| clouds | lhts, nuevo | AMARILLA |  | — |  |  |
| coach | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido, temblor |  |  |
| coast guard | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| coat | lhts, nuevo | ROJA | Contacto | mano dentro del cuerpo |  |  |
| cobra | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| coffee | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| coffee shop | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| coke | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: temblor |  |  |
| cold | lhts | AMARILLA |  | — |  |  |
| collar | lifeprint, nuevo | AMARILLA |  | — |  |  |
| collect | lhts, nuevo | AMARILLA |  | — |  |  |
| college | lhts, nuevo | AMARILLA |  | — |  |  |
| color | lhts, nuevo | ROJA | Contacto, Comprobación independiente | mano dentro del cuerpo (M); señal independiente: tamaño del recorrido |  |  |
| columbus day | lhts, nuevo | ROJA | Malla o retarget | salto de la mano o del codo (M) |  |  |
| comb | lhts, nuevo | AMARILLA |  | — |  |  |
| come | lifeprint, nuevo | AMARILLA |  | — |  |  |
| come again | lhts, nuevo | AMARILLA |  | — |  |  |
| come here | lhts, nuevo | AMARILLA |  | — |  |  |
| come here please | lhts, nuevo | AMARILLA |  | — |  |  |
| comfort | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| comfortable | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| communion | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| community | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| complain | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido, temblor |  |  |
| computer programmer | lhts, nuevo | AMARILLA |  | — |  |  |
| concussion | lhts | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| confidential | lifeprint, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma |  |  |
| conflict | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| confused | lhts, nuevo | AMARILLA |  | — |  |  |
| congratulations | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| congress | lhts | ROJA | Extracción, Solver | salto de la mano o del codo, brazo que el video no muestra |  |  |
| connect | lhts, nuevo | AMARILLA |  | — |  |  |
| conquer | lhts, nuevo | AMARILLA |  | — |  |  |
| considerate | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| construction worker | lhts, nuevo | AMARILLA |  | — |  |  |
| contact | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| contractor | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| cook | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| cookie | lhts, nuevo | ROJA | Malla o retarget, Comprobación independiente | tamaño del recorrido (M); señal independiente: tamaño del recorrido |  |  |
| cookies | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| cool | lhts | AMARILLA |  | — |  |  |
| cooperate | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| corn | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| corn maze | lhts, nuevo | AMARILLA |  | — |  |  |
| corna | lifeprint | AMARILLA |  | — |  |  |
| cost | lhts, nuevo | AMARILLA |  | — |  |  |
| cotton | lhts, nuevo | AMARILLA |  | — |  |  |
| cough | lifeprint, nuevo | AMARILLA |  | — |  |  |
| council | lhts | AMARILLA |  | — |  |  |
| counsel | lhts, nuevo | ROJA | Contacto, Comprobación independiente | contacto con la cara; señal independiente: tamaño del recorrido |  |  |
| counselor | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| country | lhts | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido, temblor |  |  |
| cousin | lhts | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| covid | lifeprint | ROJA | Solver, Comprobación independiente | salto de la mano o del codo; señal independiente: tamaño del recorrido, temblor |  |  |
| cow | lhts | ROJA | Solver, Comprobación independiente | forma, forma en algunos tramos; señal independiente: tamaño del recorrido, temblor |  |  |
| cpc | lifeprint | AMARILLA |  | — |  |  |
| crab | lhts, nuevo | AMARILLA |  | — |  |  |
| crackers | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| crayon | lifeprint, nuevo | ROJA | Solver, Comprobación independiente | dedos abiertos o cerrados; señal independiente: tamaño del recorrido |  |  |
| crayons | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| cream | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| creative | lhts | AMARILLA |  | — |  |  |
| credit | lhts, nuevo | AMARILLA |  | — |  |  |
| credit card | lhts, nuevo | AMARILLA |  | — |  |  |
| crib | lhts, nuevo | AMARILLA |  | — |  |  |
| cricket | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| crochet | lhts | AMARILLA |  | — |  |  |
| crocodile | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| cross | lhts | AMARILLA |  | — |  |  |
| cross country | lhts | ROJA | Referencia, Solver, Comprobación independiente (clip cortado; el rehecho empeora otra medida) | salto de la mano o del codo; señal independiente: tamaño del recorrido |  |  |
| cross country skiing | lhts, nuevo | ROJA | Solver, Comprobación independiente | salto de la mano o del codo; señal independiente: tamaño del recorrido |  |  |
| crucify | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| cruise | lhts | ROJA | Solver, Comprobación independiente | salto de la mano o del codo; señal independiente: tamaño del recorrido, temblor |  |  |
| cry | lhts | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| cuba | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| cubicle | lifeprint, nuevo | ROJA | Contacto, Comprobación independiente | contacto entre manos; señal independiente: tamaño del recorrido |  |  |
| cucumber | lhts, nuevo | AMARILLA |  | — |  |  |
| curious | lhts, nuevo | ROJA | Malla o retarget | otra zona del cuerpo (M) |  | recorrido |
| curling | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| curly hair | lhts, nuevo | AMARILLA |  | — |  |  |
| current | lhts, nuevo | AMARILLA |  | — |  |  |
| cut | lifeprint, nuevo | ROJA | Contacto | contacto entre manos |  |  |
| cut hands | lhts, nuevo | AMARILLA |  | — |  |  |
| cute | lhts, nuevo | ROJA | Malla o retarget, Comprobación independiente | otra zona del cuerpo (W); señal independiente: tamaño del recorrido |  |  |
| d | lhts, nuevo | ROJA | Malla o retarget | otra zona que en el video (provisional) (M) |  |  |
| dad | lhts | ROJA | Solver, Comprobación independiente | salto de la mano o del codo; señal independiente: temblor |  | recorrido |
| daisy duck | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| dance | lifeprint, nuevo | AMARILLA |  | — |  |  |
| danger | lhts, nuevo | AMARILLA |  | — |  |  |
| dark | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| database | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| date | lhts, nuevo | AMARILLA |  | — |  |  |
| dating | lhts, nuevo | ROJA | Solver, Comprobación independiente | dedos abiertos o cerrados; señal independiente: tamaño del recorrido |  |  |
| daughter | lhts, nuevo | AMARILLA |  | — |  |  |
| day | lhts, nuevo | AMARILLA |  | — |  |  |
| days | lhts, nuevo | AMARILLA |  | — |  |  |
| deaf | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| death | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| debate | lhts, nuevo | AMARILLA |  | — |  |  |
| debit card | lhts, nuevo | AMARILLA |  | — |  |  |
| debt | lhts | ROJA | Solver, Comprobación independiente | forma, forma en algunos tramos; señal independiente: tamaño del recorrido |  |  |
| december | lhts | AMARILLA |  | — |  | recorrido |
| decimals | lhts | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| decorate | lifeprint, nuevo | ROJA | Contacto | contacto entre manos |  |  |
| deep | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| deer | lifeprint, nuevo | AMARILLA |  | — |  |  |
| defense | lhts, nuevo | ROJA | Solver | forma en algunos tramos |  |  |
| delicious | lhts, nuevo | ROJA | Malla o retarget, Contacto, Comprobación independiente | contacto con la cara, otra zona del cuerpo (W); señal independiente: tamaño del recorrido |  |  |
| delivery driver | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| democrat | lhts | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| dental assistant | lhts, nuevo | AMARILLA |  | — |  |  |
| dentist | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| deploy | lhts, nuevo | AMARILLA |  | — |  |  |
| deposit | lhts | ROJA | Solver, Malla o retarget, Comprobación independiente | dedos abiertos o cerrados, forma, forma en algunos tramos, tamaño del recorrido (M); señal independiente: tamaño del recorrido, temblor |  |  |
| depression | lhts, nuevo | AMARILLA |  | — |  |  |
| desert | lhts | ROJA | Referencia, Solver, Malla o retarget (clip cortado; el rehecho empeora otra medida) | forma, forma en algunos tramos, otra zona del cuerpo |  |  |
| designer | lhts, nuevo | AMARILLA |  | — |  |  |
| dessert | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| devil | lhts | AMARILLA |  | — |  |  |
| diaper | lifeprint, nuevo | AMARILLA |  | — |  | recorrido |
| diapers | lifeprint, nuevo | AMARILLA |  | — |  |  |
| diet | lifeprint, nuevo | AMARILLA |  | — |  |  |
| digress | lifeprint, nuevo | AMARILLA |  | — |  |  |
| dinner | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| dinosaur | lifeprint, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| diploma | lhts, nuevo | AMARILLA |  | — |  |  |
| director | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| dirty | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| disagree | lhts, nuevo | AMARILLA |  | — |  |  |
| disappoint | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| disaster | lhts, nuevo | AMARILLA |  | — |  |  |
| discharge | lhts, nuevo | AMARILLA |  | — |  |  |
| disgusted | lhts, nuevo | AMARILLA |  | — |  |  |
| dishes | lhts | ROJA | Comprobación independiente | señal independiente: temblor |  |  |
| disney | lhts, nuevo | AMARILLA |  | — |  |  |
| divide | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| diving | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| divorce | lhts, nuevo | AMARILLA |  | — |  |  |
| divorced | lhts, nuevo | AMARILLA |  | — |  |  |
| diwali | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| dizzy | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| doctor | lhts | ROJA | Solver, Comprobación independiente | forma, forma en algunos tramos, salto de la mano o del codo; señal independiente: tamaño del recorrido, temblor |  |  |
| doctors office | lhts, nuevo | AMARILLA |  | — |  |  |
| dog | lifeprint, nuevo | AMARILLA |  | — |  |  |
| doll | lhts | AMARILLA |  | — |  | recorrido |
| dollar | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma |  |  |
| dolphin | lhts, nuevo | AMARILLA |  | — |  |  |
| domino's | lifeprint | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| donkey | lhts, nuevo | ROJA | Solver, Comprobación independiente | tamaño del recorrido; señal independiente: tamaño del recorrido |  |  |
| door | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| dozen | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| dragonfly | lifeprint, nuevo | AMARILLA |  | — |  |  |
| draw | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, tamaño del recorrido |  |  |
| dress | lhts, nuevo | AMARILLA |  | — |  |  |
| drink | lhts | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| drive | lifeprint, nuevo | AMARILLA |  | — |  |  |
| drop | lifeprint | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| drug | lhts, nuevo | AMARILLA |  | — |  |  |
| dry | lifeprint, nuevo | AMARILLA |  | — |  |  |
| duck | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| duty | lhts, nuevo | AMARILLA |  | — |  |  |
| e | lhts | AMARILLA |  | — |  |  |
| each | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| ear | lifeprint | AMARILLA |  | — |  | forma y recorrido |
| ear piercing | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| early | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| earn | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| earring | lhts | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| ears | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| earth | lhts, nuevo | AMARILLA |  | — |  |  |
| earthquake | lhts, nuevo | AMARILLA |  | — |  |  |
| easter | lhts, nuevo | AMARILLA |  | — |  |  |
| eat | lifeprint | ROJA | Solver, Malla o retarget, Comprobación independiente | forma, forma en algunos tramos, otra zona del cuerpo (W), lugar (M); señal independiente: tamaño del recorrido |  |  |
| eat breakfast | lhts, nuevo | AMARILLA |  | — |  |  |
| eat dinner | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| eat food | lhts, nuevo | AMARILLA |  | — |  |  |
| eat lunch | lhts, nuevo | AMARILLA |  | — |  |  |
| ebola | lifeprint, nuevo | ROJA | Solver | forma en algunos tramos |  |  |
| economics | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| economist | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, tamaño del recorrido |  |  |
| editor | lhts | ROJA | Comprobación independiente | señal independiente: temblor |  | recorrido |
| egg | lhts, nuevo | ROJA | Contacto, Comprobación independiente | contacto con la cara (W); señal independiente: tamaño del recorrido |  |  |
| egypt | lifeprint | ROJA | Solver, Comprobación independiente | salto de la mano o del codo; señal independiente: tamaño del recorrido |  |  |
| eight | lhts, nuevo | AMARILLA |  | — |  |  |
| eight dollars | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| eighteen | lhts, nuevo | AMARILLA |  | — |  |  |
| eighty | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| eighty eight | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| eighty five | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| eighty four | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| eighty nine | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| eighty one | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| eighty seven | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| eighty six | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| eighty three | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| eighty two | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| election | lhts, nuevo | AMARILLA |  | — |  |  |
| electrician | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| electronic payment | lhts, nuevo | AMARILLA |  | — |  |  |
| elementary | lhts, nuevo | AMARILLA |  | — |  |  |
| elephant | lhts, nuevo | AMARILLA |  | — |  |  |
| elevator | lhts, nuevo | AMARILLA |  | — |  |  |
| eleven | lhts | AMARILLA |  | — |  |  |
| elf | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| email | lhts, nuevo | ROJA | Contacto, Comprobación independiente | contacto con la cara (M); señal independiente: tamaño del recorrido |  |  |
| embarrassed | lhts | ROJA | Solver | forma en algunos tramos |  |  |
| emergency | lhts, nuevo | AMARILLA |  | — |  |  |
| emotional | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| emotions | lifeprint | AMARILLA |  | — |  |  |
| emt | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| engaged | lhts | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido, temblor |  |  |
| engineer | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| engineering | lhts | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| england | lifeprint, nuevo | ROJA | Malla o retarget | forma en algunos tramos (W) |  |  |
| english | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| enlist | lhts | ROJA | Referencia, Malla o retarget, Contacto (clip cortado; el rehecho empeora otra medida) | contacto entre manos, forma (M) |  |  |
| entrance | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| entrepreneur | lhts, nuevo | AMARILLA |  | — |  |  |
| environment | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| equal | lhts, nuevo | AMARILLA |  | — |  |  |
| equality | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano, tamaño del recorrido |  |  |
| equation | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| er | lhts | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| eraser | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| errands | lhts, nuevo | AMARILLA |  | — |  |  |
| ethnicity | lhts, nuevo | AMARILLA |  | — |  |  |
| europe | lifeprint | AMARILLA |  | — |  |  |
| evacuate | lhts, nuevo | AMARILLA |  | — |  |  |
| every afternoon | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| every day | lhts, nuevo | AMARILLA |  | — |  |  |
| every monday | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| every month | lhts | ROJA | Solver, Malla o retarget, Contacto | contacto con la cara, forma en algunos tramos, salto de la mano o del codo, otra zona que en el video (provisional) |  |  |
| every morning | lhts | ROJA | Malla o retarget | forma (W) |  |  |
| every night | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| every week | lhts, nuevo | AMARILLA |  | — |  |  |
| every year | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| example | lifeprint, nuevo | ROJA | Extracción, Solver | salto de la mano o del codo |  |  |
| exchange | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| excited | lhts, nuevo | AMARILLA |  | — |  |  |
| excuse me | lhts, nuevo | AMARILLA |  | — |  |  |
| exercise | lhts | ROJA | Malla o retarget, Comprobación independiente | forma (W); señal independiente: temblor |  |  |
| exhausted | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| exit | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| expensive | lhts, nuevo | AMARILLA |  | — |  |  |
| expire | lhts, nuevo | AMARILLA |  | — |  |  |
| explain | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| extension cord | lifeprint, nuevo | AMARILLA |  | — |  |  |
| eye contact | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| eyes | lhts | AMARILLA |  | — |  |  |
| eyeth | lifeprint | AMARILLA |  | — |  |  |
| f | lhts | AMARILLA |  | — |  |  |
| fabric | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| face | lhts, nuevo | AMARILLA |  | — |  |  |
| facebook | lhts | AMARILLA |  | — |  |  |
| facial tissue paper | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| fact | lhts, nuevo | AMARILLA |  | — |  |  |
| fair | lhts, nuevo | AMARILLA |  | — |  |  |
| faith | lhts, nuevo | ROJA | Solver | forma en algunos tramos (W) |  |  |
| fall | lhts | AMARILLA |  | — |  |  |
| family | lhts | ROJA | Malla o retarget, Contacto, Comprobación independiente | contacto con la cara, contacto entre manos, forma (M); señal independiente: tamaño del recorrido |  |  |
| far | lhts, nuevo | AMARILLA |  | — |  |  |
| farmer | lhts, nuevo | AMARILLA |  | — |  |  |
| fast | lhts, nuevo | AMARILLA |  | — |  |  |
| fast food | lhts, nuevo | ROJA | Contacto, Comprobación independiente | contacto con la cara (W); señal independiente: tamaño del recorrido |  |  |
| fasting | lifeprint, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano |  |  |
| father | lifeprint | AMARILLA |  | — |  |  |
| fathers day | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| favorite | lhts, nuevo | AMARILLA |  | — |  |  |
| fear | lhts, nuevo | AMARILLA |  | — |  |  |
| feast | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| february | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| federal | lhts, nuevo | AMARILLA |  | — |  |  |
| fee | lhts, nuevo | ROJA | Solver | forma en algunos tramos |  |  |
| feed | lhts, nuevo | AMARILLA |  | — |  |  |
| feel | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| feelings | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| feet | lhts, nuevo | AMARILLA |  | — |  |  |
| fencing | lhts, nuevo | AMARILLA |  | — |  |  |
| ferry | lhts, nuevo | ROJA | Solver, Comprobación independiente | tamaño del recorrido; señal independiente: tamaño del recorrido |  |  |
| fever | lhts | ROJA | Malla o retarget, Contacto, Comprobación independiente | contacto con la cara (M), lugar (M); señal independiente: tamaño del recorrido |  |  |
| fiction | lhts | AMARILLA |  | — |  |  |
| field | lhts, nuevo | AMARILLA |  | — |  |  |
| fifteen | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| fifteen dollars | lifeprint | ROJA | Solver | forma, forma en algunos tramos |  |  |
| fifty | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| fifty eight | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| fifty five | lhts, nuevo | AMARILLA |  | — |  |  |
| fifty four | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| fifty nine | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| fifty one | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| fifty seven | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| fifty six | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| fifty three | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| fifty two | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| figure skating | lhts, nuevo | AMARILLA |  | — |  |  |
| filipino | lifeprint | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| find | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| fine | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| finish | lifeprint | ROJA | Solver, Comprobación independiente | forma (W), forma en algunos tramos; señal independiente: tamaño del recorrido |  |  |
| fire | lifeprint | AMARILLA |  | — |  |  |
| fire station | lhts, nuevo | AMARILLA |  | — |  |  |
| firefighter | lifeprint | ROJA | Solver | salto de la mano o del codo |  |  |
| fireman | lhts, nuevo | ROJA | Malla o retarget | lugar (M) |  |  |
| fireworks | lhts | ROJA | Referencia, Malla o retarget, Comprobación independiente (clip cortado; el rehecho empeora otra medida) | forma en algunos tramos; señal independiente: tamaño del recorrido |  |  |
| first | lifeprint, nuevo | ROJA | Solver | forma en algunos tramos (M) |  |  |
| fish | lhts, nuevo | AMARILLA |  | — |  |  |
| fisherman | lhts, nuevo | AMARILLA |  | — |  |  |
| fishing | lifeprint, nuevo | AMARILLA |  | — |  |  |
| fit | lhts | ROJA | Solver, Contacto, Comprobación independiente | contacto con la cara, forma en algunos tramos; señal independiente: tamaño del recorrido, temblor |  |  |
| five | lhts, nuevo | AMARILLA |  | — |  |  |
| flag | lhts, nuevo | AMARILLA |  | — |  |  |
| flag day | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| flamingo | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| flashlight | lifeprint, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, distinta a ciegas |  |  |
| flight attendant | lhts | ROJA | Referencia, Solver, Comprobación independiente (clip cortado; el rehecho empeora otra medida) | forma, forma en algunos tramos; señal independiente: temblor |  |  |
| flirt | lhts, nuevo | ROJA | Malla o retarget, Contacto | contacto con la cara, otra zona que en el video (provisional) |  |  |
| flood | lhts, nuevo | AMARILLA |  | — |  |  |
| floor | lhts, nuevo | AMARILLA |  | — |  |  |
| florist | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| flower | lhts, nuevo | ROJA | Contacto, Comprobación independiente | contacto con la cara (W); señal independiente: tamaño del recorrido |  |  |
| flower arrangement | lhts, nuevo | AMARILLA |  | — |  |  |
| flower shop | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| flowers | lhts, nuevo | AMARILLA |  | — |  |  |
| flu | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| fly | lhts, nuevo | AMARILLA |  | — |  |  |
| focus | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| folder | lhts, nuevo | AMARILLA |  | — |  |  |
| follow | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| food | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| food bank | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| football | lhts, nuevo | AMARILLA |  | — |  |  |
| for | lifeprint, nuevo | AMARILLA |  | — |  |  |
| forest | lhts, nuevo | AMARILLA |  | — |  |  |
| forget | lhts | AMARILLA |  | — |  |  |
| forgetful | lhts, nuevo | AMARILLA |  | — |  |  |
| forgive | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| forty | lhts, nuevo | AMARILLA |  | — |  |  |
| forty eight | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| forty five | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| forty four | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| forty nine | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| forty one | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| forty seven | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| forty six | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| forty three | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| forty two | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| fossil | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| foster | lhts, nuevo | AMARILLA |  | — |  |  |
| four | lhts, nuevo | AMARILLA |  | — |  |  |
| four dollars | lifeprint | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| fourteen | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| fox | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| foyer | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| fractions | lhts, nuevo | AMARILLA |  | — |  |  |
| frankenstein | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| freak out | lifeprint, nuevo | AMARILLA |  | — |  |  |
| freckles | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| free | lhts | AMARILLA |  | — |  |  |
| freedom | lhts, nuevo | ROJA | Solver | salto de la mano o del codo (W) |  |  |
| freeze | lhts | AMARILLA |  | — |  |  |
| french food | lhts | AMARILLA |  | — |  |  |
| french fries | lhts, nuevo | AMARILLA |  | — |  |  |
| freshman | lhts, nuevo | ROJA | Contacto | contacto entre manos (W) |  |  |
| friday | lhts | AMARILLA |  | — |  |  |
| friend | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| friendly | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano, tamaño del recorrido |  |  |
| friends | lhts, nuevo | ROJA | Malla o retarget | otra zona que en el video (provisional) |  |  |
| frog | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| from | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| front yard | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| fruit | lifeprint, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| frustrated | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| full | lhts | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  | recorrido |
| fun | lifeprint, nuevo | AMARILLA |  | — |  |  |
| funny | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| future | lhts | AMARILLA |  | — |  |  |
| g | lhts, nuevo | ROJA | Solver | forma en algunos tramos |  |  |
| game room | lhts, nuevo | AMARILLA |  | — |  |  |
| games | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| garage | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| gardening | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| garlic | lifeprint | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano |  |  |
| gas station | lhts, nuevo | AMARILLA |  | — |  |  |
| generous | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| geography | lhts, nuevo | AMARILLA |  | — |  |  |
| geometry | lhts, nuevo | AMARILLA |  | — |  |  |
| germany | lifeprint, nuevo | AMARILLA |  | — |  |  |
| get dressed | lhts, nuevo | AMARILLA |  | — |  |  |
| get ready | lhts | AMARILLA |  | — |  |  |
| get together | lhts | ROJA | Comprobación independiente | señal independiente: temblor |  |  |
| get up | lhts | ROJA | Solver, Comprobación independiente | forma, forma en algunos tramos, salto de la mano o del codo; señal independiente: temblor |  |  |
| getaway | lhts, nuevo | AMARILLA |  | — |  |  |
| geyser | lifeprint, nuevo | AMARILLA |  | — |  |  |
| ghost | lhts, nuevo | AMARILLA |  | — |  |  |
| gift | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| gift shop | lhts | ROJA | Referencia, Malla o retarget (clip cortado; el rehecho empeora otra medida) | forma, forma en algunos tramos |  |  |
| gifts | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| gingerbread | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| giraffe | lhts, nuevo | AMARILLA |  | — |  |  |
| girl | lhts, nuevo | ROJA | Malla o retarget | otra zona del cuerpo (W) |  |  |
| girlfriend | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| give | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| glass | lhts, nuevo | AMARILLA |  | — |  |  |
| glasses | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| glory | lhts | ROJA | Solver | salto de la mano o del codo |  |  |
| gloves | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano |  |  |
| glue | lhts, nuevo | AMARILLA |  | — |  |  |
| go | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| goal | lhts, nuevo | AMARILLA |  | — |  |  |
| goat | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| goatee | lhts, nuevo | AMARILLA |  | — |  |  |
| god | lhts, nuevo | AMARILLA |  | — |  |  |
| god bless america | lhts, nuevo | ROJA | Malla o retarget | otra zona que en el video (provisional) |  |  |
| gold | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| golf | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| good | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: temblor |  |  |
| good bye | lhts | AMARILLA |  | — |  |  |
| good friday | lhts, nuevo | AMARILLA |  | — |  |  |
| good morning | lhts, nuevo | AMARILLA |  | — |  |  |
| good night | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| goodbye | lhts | ROJA | Malla o retarget, Comprobación independiente | tamaño del recorrido (W); señal independiente: tamaño del recorrido |  |  |
| goofy | lhts, nuevo | AMARILLA |  | — |  |  |
| google | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano |  |  |
| goose | lifeprint, nuevo | ROJA | Malla o retarget, Comprobación independiente | otra zona que en el video (provisional); señal independiente: temblor |  |  |
| gorilla | lhts | AMARILLA |  | — |  |  |
| government | lhts | AMARILLA |  | — |  |  |
| grace | lhts | AMARILLA |  | — |  |  |
| graduate | lhts | ROJA | Solver, Malla o retarget, Comprobación independiente | forma, forma en algunos tramos, tamaño del recorrido (M); señal independiente: tamaño del recorrido, temblor |  |  |
| graduation cap | lhts, nuevo | AMARILLA |  | — |  |  |
| graduation gown | lhts, nuevo | AMARILLA |  | — |  |  |
| graduation tassel | lhts | AMARILLA |  | — |  |  |
| gram | lifeprint, nuevo | AMARILLA |  | — |  |  |
| grandchildren | lhts, nuevo | AMARILLA |  | — |  |  |
| granddaughter | lhts, nuevo | ROJA | Contacto, Comprobación independiente | contacto con la cara (W); señal independiente: tamaño del recorrido |  |  |
| grandfather | lhts, nuevo | AMARILLA |  | — |  |  |
| grandma | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| grandmother | lhts | AMARILLA |  | — |  |  |
| grandpa | lhts, nuevo | AMARILLA |  | — |  |  |
| grandparents day | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| grandson | lhts, nuevo | AMARILLA |  | — |  |  |
| grapes | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma |  |  |
| grass | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| grateful | lhts, nuevo | AMARILLA |  | — |  |  |
| grave | lhts, nuevo | AMARILLA |  | — |  |  |
| gravy | lhts, nuevo | AMARILLA |  | — |  |  |
| gray | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| greasy | lhts | ROJA | Malla o retarget, Comprobación independiente | otra zona que en el video (provisional); señal independiente: tamaño del recorrido |  |  |
| great | lifeprint, nuevo | AMARILLA |  | — |  |  |
| great grandma | lifeprint, nuevo | AMARILLA |  | — |  |  |
| great grandpa | lifeprint | ROJA | Solver | salto de la mano o del codo |  |  |
| greater than | lhts, nuevo | AMARILLA |  | — |  |  |
| greece | lifeprint, nuevo | ROJA | Contacto | contacto entre manos |  |  |
| green | lifeprint, nuevo | AMARILLA |  | — |  |  |
| grey | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| grief | lhts, nuevo | ROJA | Solver, Malla o retarget, Comprobación independiente | forma, forma en algunos tramos, salto de la mano o del codo; señal independiente: temblor |  |  |
| grocery store | lhts, nuevo | ROJA | Solver, Comprobación independiente | salto de la mano o del codo; señal independiente: tamaño del recorrido |  |  |
| gross | lhts, nuevo | AMARILLA |  | — |  |  |
| grouchy | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| grow up | lifeprint, nuevo | AMARILLA |  | — |  |  |
| growth | lhts, nuevo | AMARILLA |  | — |  |  |
| guide | lhts, nuevo | AMARILLA |  | — |  |  |
| guilty | lhts | ROJA | Extracción, Solver, Comprobación independiente | salto de la mano o del codo, brazo que el video no muestra; señal independiente: temblor |  | recorrido |
| gullible | lhts, nuevo | AMARILLA |  | — |  |  |
| gum | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| gym | lhts, nuevo | AMARILLA |  | — |  |  |
| gymnastics | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| h | lhts, nuevo | AMARILLA |  | — |  |  |
| habit | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| hail | lhts, nuevo | AMARILLA |  | — |  |  |
| hair | lifeprint | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| hair dryer | lifeprint, nuevo | AMARILLA |  | — |  |  |
| half | lifeprint, nuevo | ROJA | Malla o retarget | forma en algunos tramos (W) |  |  |
| halftime | lhts, nuevo | ROJA | Malla o retarget | otra zona que en el video (provisional) |  |  |
| halftime show | lhts, nuevo | AMARILLA |  | — |  |  |
| hallelujah | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| halloween | lhts, nuevo | AMARILLA |  | — |  |  |
| hallway | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| hamburger | lhts, nuevo | AMARILLA |  | — |  |  |
| hamster | lhts, nuevo | AMARILLA |  | — |  |  |
| handsome | lifeprint | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, tamaño del recorrido |  |  |
| hang out | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| hanukkah | lhts, nuevo | AMARILLA |  | — |  |  |
| happy | lifeprint | ROJA | Solver, Comprobación independiente | salto de la mano o del codo; señal independiente: tamaño del recorrido |  |  |
| happy easter | lhts, nuevo | AMARILLA |  | — |  |  |
| happy independence day | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma |  |  |
| happy mothers day | lhts, nuevo | AMARILLA |  | — |  |  |
| happy new year | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| happy valentines day | lhts, nuevo | ROJA | Solver | forma, forma en algunos tramos, salto de la mano o del codo |  |  |
| hard | lhts, nuevo | AMARILLA |  | — |  |  |
| hard nosed | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| harp | lifeprint, nuevo | AMARILLA |  | — |  |  |
| hashtag | lhts, nuevo | ROJA | Malla o retarget | otra zona que en el video (provisional) (M) |  | recorrido |
| hat | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| haunted house | lhts, nuevo | AMARILLA |  | — |  |  |
| have | lifeprint, nuevo | AMARILLA |  | — |  |  |
| hawaii | lifeprint, nuevo | AMARILLA |  | — |  |  |
| head | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| heal | lhts | AMARILLA |  | — |  | recorrido |
| health | lhts | AMARILLA |  | — |  |  |
| healthy | lhts | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| hearing | lhts, nuevo | AMARILLA |  | — |  |  |
| hearing aid | lhts, nuevo | AMARILLA |  | — |  |  |
| heart | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma |  |  |
| heaven | lhts, nuevo | AMARILLA |  | — |  |  |
| hedgehog | lhts | AMARILLA |  | — |  |  |
| helicopter | lifeprint | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| hell | lifeprint, nuevo | AMARILLA |  | — |  |  |
| hello | lhts, nuevo | AMARILLA |  | — |  |  |
| help | lifeprint | ROJA | Solver, Comprobación independiente | salto de la mano o del codo; señal independiente: tamaño del recorrido |  |  |
| helpful | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| hi | lhts | AMARILLA |  | — |  |  |
| hide | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| high | lhts | AMARILLA |  | — |  |  |
| high heels | lhts, nuevo | ROJA | Solver, Comprobación independiente | forma en algunos tramos; señal independiente: tamaño del recorrido |  |  |
| high school | lhts, nuevo | ROJA | Contacto, Comprobación independiente | contacto con la cara; señal independiente: tamaño del recorrido |  |  |
| highlighter | lhts, nuevo | AMARILLA |  | — |  |  |
| highway | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| hike | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| hiking | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| hippo | lhts, nuevo | AMARILLA |  | — |  |  |
| hippopotamus | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| hispanic | lhts, nuevo | AMARILLA |  | — |  |  |
| hit | lhts, nuevo | AMARILLA |  | — |  |  |
| hobby | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| hockey | lhts | ROJA | Solver | forma, forma en algunos tramos, salto de la mano o del codo |  |  |
| holiday | lhts | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| holy | lhts, nuevo | AMARILLA |  | — |  |  |
| holy spirit | lhts, nuevo | AMARILLA |  | — |  |  |
| home | lifeprint, nuevo | AMARILLA |  | — |  |  |
| homework | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| honest | lhts, nuevo | AMARILLA |  | — |  |  |
| honey | lhts, nuevo | AMARILLA |  | — |  |  |
| honor | lhts, nuevo | ROJA | Solver | salto de la mano o del codo (W) |  |  |
| hoodie | lhts, nuevo | AMARILLA |  | — |  |  |
| hook up | lifeprint, nuevo | AMARILLA |  | — |  |  |
| hopeful | lhts, nuevo | ROJA | Malla o retarget | salto de la mano o del codo |  |  |
| hormones | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| horse | lifeprint | AMARILLA |  | — |  |  |
| horseback riding | lhts, nuevo | AMARILLA |  | — |  |  |
| hospice | lifeprint | AMARILLA |  | — |  |  |
| hospital | lifeprint | ROJA | Extracción, Solver, Comprobación independiente | salto de la mano o del codo, brazo que el video no muestra; señal independiente: tamaño del recorrido |  |  |
| hostel | lifeprint, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano, distinta a ciegas |  |  |
| hot | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| hot chocolate | lhts, nuevo | AMARILLA |  | — |  |  |
| hot dog | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| hotdog | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| hotel | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano |  | recorrido |
| hour | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| house | lifeprint, nuevo | ROJA | Contacto, Comprobación independiente | contacto entre manos; señal independiente: tamaño del recorrido |  |  |
| how | lifeprint, nuevo | AMARILLA |  | — |  | recorrido |
| how many | lifeprint, nuevo | AMARILLA |  | — |  |  |
| how much | lifeprint, nuevo | AMARILLA |  | — |  |  |
| hug | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| human resources | lhts, nuevo | AMARILLA |  | — |  |  |
| humble | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| hungry | lhts, nuevo | AMARILLA |  | — |  |  |
| hunt | lhts, nuevo | AMARILLA |  | — |  |  |
| hunting | lifeprint | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| hurricane | lhts, nuevo | ROJA | Malla o retarget, Comprobación independiente | forma en algunos tramos; señal independiente: tamaño del recorrido |  |  |
| hurt | lifeprint, nuevo | AMARILLA |  | — |  | recorrido |
| husband | lhts, nuevo | ROJA | Solver | forma en algunos tramos, salto de la mano o del codo |  |  |
| hyper | lhts, nuevo | AMARILLA |  | — |  |  |
| i | lhts, nuevo | ROJA | Solver, Comprobación independiente | forma en algunos tramos; señal independiente: tamaño del recorrido |  |  |
| i am excited | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| i love pineapple | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| i need help | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| i need water | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe no ve la mano, distinta a ciegas |  |  |
| ice | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: temblor |  | recorrido |
| ice cream | lhts, nuevo | AMARILLA |  | — |  |  |
| ice skate | lhts | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| ice skating | lhts | ROJA | Malla o retarget | forma |  |  |
| id | lhts, nuevo | AMARILLA |  | — |  |  |
| idea | lhts, nuevo | AMARILLA |  | — |  |  |
| if | lifeprint, nuevo | ROJA | Contacto | contacto con la cara |  |  |
| ignore | lifeprint | ROJA | Solver, Contacto, Comprobación independiente | contacto con la cara, forma en algunos tramos, salto de la mano o del codo; señal independiente: tamaño del recorrido |  |  |
| important | lifeprint, nuevo | AMARILLA |  | — |  |  |
| improve | lhts, nuevo | AMARILLA |  | — |  |  |
| incense | lifeprint, nuevo | AMARILLA |  | — |  |  |
| independent | lhts, nuevo | ROJA | Malla o retarget | forma en algunos tramos |  |  |
| index cards | lhts | ROJA | Referencia, Comprobación independiente (clip cortado; el rehecho empeora otra medida) | señal independiente: tamaño del recorrido |  |  |
| indian | lhts, nuevo | AMARILLA |  | — |  |  |
| indian food | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| infection | lhts, nuevo | AMARILLA |  | — |  |  |
| infinity | lifeprint, nuevo | AMARILLA |  | — |  |  |
| insecure | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| inside out | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| instagram | lhts | AMARILLA |  | — |  |  |
| insult | lifeprint, nuevo | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| insurance | lifeprint, nuevo | AMARILLA |  | — |  |  |
| internet | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| intersection | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma |  |  |
| invite | lhts, nuevo | AMARILLA |  | — |  |  |
| iowa | lhts, nuevo | AMARILLA |  | — |  |  |
| ipad | lhts, nuevo | AMARILLA |  | — |  |  |
| iphone | lhts, nuevo | AMARILLA |  | — |  |  |
| ireland | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| italian food | lhts, nuevo | AMARILLA |  | — |  |  |
| iv | lhts, nuevo | AMARILLA |  | — |  |  |
| j | lhts, nuevo | AMARILLA |  | — |  |  |
| jack o lantern | lhts, nuevo | ROJA | Contacto | contacto con la cara |  |  |
| jacket | lhts, nuevo | AMARILLA |  | — |  |  |
| janitor | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| january | lhts, nuevo | AMARILLA |  | — |  |  |
| japan | lifeprint, nuevo | ROJA | Solver | dedos abiertos o cerrados |  |  |
| jealous | lhts, nuevo | AMARILLA |  | — |  |  |
| jeans | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| jellyfish | lhts, nuevo | ROJA | Contacto, Comprobación independiente | contacto con la cara (W); señal independiente: tamaño del recorrido |  |  |
| jesus | lhts, nuevo | AMARILLA |  | — |  |  |
| jewelry | lhts, nuevo | AMARILLA |  | — |  |  |
| jfk | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| jingle bells | lhts, nuevo | AMARILLA |  | — |  |  |
| jog | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| joggers | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| journalism | lhts | ROJA | Solver, Comprobación independiente | forma, forma en algunos tramos; señal independiente: temblor |  |  |
| journalist | lhts | ROJA | Solver, Comprobación independiente | forma (W), forma en algunos tramos; señal independiente: tamaño del recorrido |  |  |
| jr high school | lhts, nuevo | ROJA | Malla o retarget, Contacto | contacto con la cara, otra zona que en el video (provisional) (W) |  |  |
| judge | lhts, nuevo | AMARILLA |  | — |  |  |
| judo | lhts | AMARILLA |  | — |  |  |
| juice | lhts, nuevo | ROJA | Contacto | contacto con la cara |  |  |
| july | lhts | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano |  |  |
| june | lhts, nuevo | AMARILLA |  | — |  |  |
| jungle | lhts | ROJA | Referencia, Solver (clip cortado, sin pausa en 8 s) | salto de la mano o del codo |  |  |
| junior | lifeprint, nuevo | AMARILLA |  | — |  |  |
| just happened | lhts | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| k | lhts, nuevo | AMARILLA |  | — |  |  |
| karate | lhts, nuevo | ROJA | Malla o retarget, Comprobación independiente | otra zona que en el video (provisional) (M); señal independiente: tamaño del recorrido |  |  |
| karen | lhts, nuevo | AMARILLA |  | — |  |  |
| kate | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| kayaking | lhts, nuevo | AMARILLA |  | — |  |  |
| ketchup | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| key | lhts, nuevo | AMARILLA |  | — |  |  |
| kickoff | lhts, nuevo | ROJA | Malla o retarget, Contacto, Comprobación independiente | contacto con la cara (W), otra zona que en el video (provisional) (W), tamaño del recorrido (M); señal independiente: tamaño del recorrido |  |  |
| kind | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| kindergarten | lhts | AMARILLA |  | — |  |  |
| king | lhts, nuevo | AMARILLA |  | — |  |  |
| kiss | lifeprint, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano |  |  |
| kitchen | lhts, nuevo | AMARILLA |  | — |  |  |
| knife | lifeprint, nuevo | AMARILLA |  | — |  |  |
| knit | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| know | lhts | AMARILLA |  | — |  |  |
| know that | lifeprint, nuevo | AMARILLA |  | — |  |  |
| kwanzaa | lhts | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano |  |  |
| l | lhts | AMARILLA |  | — |  |  |
| lab | lhts, nuevo | ROJA | Contacto | contacto con la cara |  |  |
| labor day | lhts, nuevo | AMARILLA |  | — |  |  |
| lace | lhts | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| lacrosse | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| ladybug | lifeprint, nuevo | AMARILLA |  | — |  |  |
| lake | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| lamb | lhts, nuevo | AMARILLA |  | — |  |  |
| land | lhts, nuevo | ROJA | Solver | forma en algunos tramos (W), salto de la mano o del codo |  |  |
| lane | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| language | lifeprint, nuevo | ROJA | Solver, Comprobación independiente | forma en algunos tramos (W); señal independiente: distinta a ciegas |  |  |
| laptop | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| large | lhts, nuevo | AMARILLA |  | — |  |  |
| lasik | lifeprint | AMARILLA |  | — |  |  |
| last year | lhts | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| late | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| later | lifeprint, nuevo | AMARILLA |  | — |  |  |
| laugh | lhts | ROJA | Referencia, Solver, Malla o retarget, Comprobación independiente (clip cortado, sin pausa en 8 s) | forma, forma en algunos tramos, otra zona del cuerpo (W); señal independiente: tamaño del recorrido |  |  |
| laundry | lhts | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| laundry room | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| law | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| lawyer | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| lazy | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| lbj | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| leaf | lhts, nuevo | ROJA | Contacto, Comprobación independiente | contacto con la cara (W); señal independiente: tamaño del recorrido |  |  |
| leap year | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| learn | lifeprint, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| leather | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| leave | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| legs | lhts | ROJA | Solver, Contacto, Comprobación independiente | mano dentro del cuerpo, forma, forma en algunos tramos; señal independiente: temblor |  |  |
| lemon | lhts, nuevo | AMARILLA |  | — |  |  |
| lemonade | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| less | lhts | ROJA | Solver | salto de la mano o del codo |  |  |
| less than | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| lettuce | lhts | AMARILLA |  | — |  |  |
| liberal | lifeprint, nuevo | ROJA | Malla o retarget, Comprobación independiente | tamaño del recorrido; señal independiente: tamaño del recorrido |  |  |
| liberty | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano |  |  |
| librarian | lhts, nuevo | AMARILLA |  | — |  |  |
| library | lhts | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| license | lhts | AMARILLA |  | — |  |  |
| lie | lhts, nuevo | ROJA | Malla o retarget | otra zona del cuerpo (W) |  |  |
| light | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| lightning | lhts, nuevo | AMARILLA |  | — |  |  |
| lights | lhts, nuevo | ROJA | Extracción, Solver | salto de la mano o del codo, brazo que el video no muestra |  |  |
| like | lifeprint | AMARILLA |  | — |  | recorrido |
| lincoln | lhts, nuevo | AMARILLA |  | — |  |  |
| line | lhts | ROJA | Referencia, Solver, Contacto, Comprobación independiente (clip cortado; el rehecho empeora otra medida) | contacto con la cara, forma en algunos tramos; señal independiente: tamaño del recorrido |  |  |
| line up | lhts | ROJA | Contacto | contacto con la cara, contacto entre manos |  |  |
| lion | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| liquid | lifeprint, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano, distinta a ciegas |  |  |
| listen | lhts, nuevo | AMARILLA |  | — |  |  |
| live | lifeprint | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| live interpreter | lifeprint, nuevo | AMARILLA |  | — |  |  |
| living room | lhts, nuevo | ROJA | Referencia, Solver (clip cortado; el rehecho empeora otra medida) | forma en algunos tramos |  |  |
| lizard | lhts, nuevo | AMARILLA |  | — |  |  |
| llama | lhts | ROJA | Solver, Comprobación independiente | forma en algunos tramos, tamaño del recorrido, salto de la mano o del codo; señal independiente: tamaño del recorrido |  |  |
| loan | lhts, nuevo | AMARILLA |  | — |  |  |
| lobster | lhts, nuevo | AMARILLA |  | — |  |  |
| lollipop | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| lonely | lifeprint | ROJA | Malla o retarget, Comprobación independiente | otra zona del cuerpo (W); señal independiente: tamaño del recorrido |  |  |
| long | lhts, nuevo | AMARILLA |  | — |  |  |
| long hair | lhts, nuevo | ROJA | Extracción, Solver | salto de la mano o del codo, brazo que el video no muestra |  |  |
| long sleeves | lhts, nuevo | AMARILLA |  | — |  |  |
| look | lhts | AMARILLA |  | — |  |  |
| look like | lhts | AMARILLA |  | — |  |  |
| lord | lhts, nuevo | AMARILLA |  | — |  |  |
| lose | lhts, nuevo | AMARILLA |  | — |  |  |
| losing | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| lost | lifeprint, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano, tamaño del recorrido |  |  |
| lotion | lifeprint, nuevo | ROJA | Solver | forma en algunos tramos (W) |  |  |
| love | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| low | lhts | AMARILLA |  | — |  |  |
| loyal | lhts, nuevo | ROJA | Contacto | contacto con el cuello o el pecho (M) |  |  |
| lunch | lifeprint | ROJA | Malla o retarget, Comprobación independiente | otra zona del cuerpo (W); señal independiente: tamaño del recorrido |  |  |
| lunchbox | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| lungs | lifeprint | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| mad | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| magazine | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, tamaño del recorrido |  |  |
| magic | lhts | AMARILLA |  | — |  |  |
| mail | lhts, nuevo | AMARILLA |  | — |  |  |
| maine | lifeprint, nuevo | AMARILLA |  | — |  |  |
| mainstream | lhts, nuevo | AMARILLA |  | — |  |  |
| major | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: temblor |  |  |
| make | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| makeup | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| mall | lhts, nuevo | AMARILLA |  | — |  |  |
| mammoth | lifeprint, nuevo | AMARILLA |  | — |  |  |
| man | lifeprint | AMARILLA |  | — |  |  |
| manager | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| mango | lhts, nuevo | AMARILLA |  | — |  |  |
| many | lifeprint | ROJA | Malla o retarget, Comprobación independiente | forma; señal independiente: tamaño del recorrido |  |  |
| map | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| marathon | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| march | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| markers | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| married | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| mash | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| mask | lifeprint | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| masters degree | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| match | lhts, nuevo | AMARILLA |  | — |  |  |
| math | lhts, nuevo | AMARILLA |  | — |  |  |
| mathematician | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| may | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  | recorrido |
| maybe | lhts, nuevo | AMARILLA |  | — |  |  |
| maybe well see | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| mayor | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| me | lhts, nuevo | ROJA | Malla o retarget | salto de la mano o del codo |  |  |
| mean | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma |  |  |
| meat | lifeprint | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano, tamaño del recorrido, temblor, distinta a ciegas |  |  |
| mechanic | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma |  |  |
| medal | lhts, nuevo | AMARILLA |  | — |  |  |
| medical | lhts, nuevo | ROJA | Solver, Comprobación independiente | forma, forma en algunos tramos, salto de la mano o del codo; señal independiente: tamaño del recorrido, temblor, distinta a ciegas |  |  |
| medical assistant | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| medicine | lhts, nuevo | AMARILLA |  | — |  |  |
| medium | lhts, nuevo | AMARILLA |  | — |  |  |
| meet | lhts, nuevo | AMARILLA |  | — |  |  |
| melon | lhts, nuevo | ROJA | Contacto, Comprobación independiente | contacto con la cara (W); señal independiente: tamaño del recorrido |  |  |
| memorial day | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| mental health | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| meow | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| meredith | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| merry christmas | lhts, nuevo | AMARILLA |  | — |  |  |
| metathesis | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| meteorologist | lhts, nuevo | AMARILLA |  | — |  |  |
| mexican | lhts | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido, temblor |  |  |
| mexican food | lhts, nuevo | AMARILLA |  | — |  |  |
| mickey mouse | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| microsoft | lhts, nuevo | AMARILLA |  | — |  |  |
| microwave | lifeprint, nuevo | AMARILLA |  | — |  |  |
| middle school | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| midnight | lhts, nuevo | AMARILLA |  | — |  |  |
| milk | lifeprint | ROJA | Malla o retarget | forma |  |  |
| milkshake | lhts, nuevo | AMARILLA |  | — |  |  |
| million | lifeprint, nuevo | AMARILLA |  | — |  |  |
| minor | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| minute | lhts | ROJA | Solver, Contacto | contacto con la cara, salto de la mano o del codo |  | recorrido |
| miracle | lhts, nuevo | AMARILLA |  | — |  |  |
| mischievous | lhts, nuevo | AMARILLA |  | — |  |  |
| mistletoe | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| mix | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| mom | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| monday | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| money | lhts, nuevo | AMARILLA |  | — |  |  |
| mongolia | lifeprint, nuevo | AMARILLA |  | — |  |  |
| monkey | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| monster | lhts | AMARILLA |  | — |  |  |
| montana | lifeprint, nuevo | ROJA | Solver | dedos abiertos o cerrados |  |  |
| month | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| moon | lifeprint, nuevo | AMARILLA |  | — |  |  |
| mop | lhts | ROJA | Solver, Contacto | forma, forma en algunos tramos, mano dentro del cuerpo (M) |  |  |
| more | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| more soup please | lhts, nuevo | AMARILLA |  | — |  |  |
| morning | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| mosque | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| mosquito | lifeprint, nuevo | AMARILLA |  | — |  |  |
| mother | lifeprint, nuevo | AMARILLA |  | — |  | recorrido |
| mothers day | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| motor mouth | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| motorcycle | lhts, nuevo | ROJA | Malla o retarget | forma en algunos tramos |  |  |
| mountain | lhts, nuevo | ROJA | Solver, Contacto, Comprobación independiente | contacto entre manos, salto de la mano o del codo; señal independiente: tamaño del recorrido |  |  |
| mountain climbing | lhts | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| mouse | lhts, nuevo | AMARILLA |  | — |  |  |
| mouth | lhts, nuevo | ROJA | Malla o retarget, Comprobación independiente | otra zona del cuerpo (W); señal independiente: tamaño del recorrido |  |  |
| move | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano |  |  |
| movie | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  | recorrido |
| movie theater | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| mow | lifeprint | ROJA | Malla o retarget | forma |  |  |
| multiply | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| mummy | lhts | ROJA | Extracción, Solver | forma, forma en algunos tramos, salto de la mano o del codo |  |  |
| museum | lhts, nuevo | AMARILLA |  | — |  |  |
| music | lhts, nuevo | AMARILLA |  | — |  |  |
| muslim | lifeprint, nuevo | AMARILLA |  | — |  | recorrido |
| mustache | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido, temblor |  |  |
| my | lifeprint | AMARILLA |  | — |  | forma y recorrido |
| n | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| naked | lifeprint, nuevo | AMARILLA |  | — |  |  |
| name | lifeprint, nuevo | ROJA | Malla o retarget | forma en algunos tramos (W) |  | recorrido |
| nation | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| national guard | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| native american | lhts | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| nativity | lhts, nuevo | AMARILLA |  | — |  |  |
| nauseous | lhts, nuevo | AMARILLA |  | — |  |  |
| navy | lifeprint, nuevo | AMARILLA |  | — |  |  |
| need | lhts, nuevo | AMARILLA |  | — |  |  |
| negative thinking | lhts, nuevo | ROJA | Solver, Comprobación independiente | salto de la mano o del codo; señal independiente: tamaño del recorrido |  |  |
| neighborhood | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| nephew | lhts, nuevo | AMARILLA |  | — |  |  |
| nervous | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| neutral | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| never | lhts, nuevo | AMARILLA |  | — |  |  |
| new year | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| new years | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| newspaper | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| next month | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| next year | lhts | ROJA | Solver, Contacto | contacto con la cara, forma, forma en algunos tramos, salto de la mano o del codo |  |  |
| nice | lhts, nuevo | AMARILLA |  | — |  |  |
| niece | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| night | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| nike | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| nine | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| nine dollars | lifeprint, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| nineteen | lhts, nuevo | AMARILLA |  | — |  |  |
| ninety | lhts, nuevo | AMARILLA |  | — |  |  |
| ninety eight | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| ninety five | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| ninety four | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| ninety nine | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| ninety one | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| ninety seven | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| ninety six | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| ninety three | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| ninety two | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| nixon | lhts, nuevo | ROJA | Malla o retarget | otra zona que en el video (provisional) |  |  |
| no | lhts | AMARILLA |  | — |  |  |
| non fiction | lhts, nuevo | AMARILLA |  | — |  |  |
| none | lifeprint, nuevo | AMARILLA |  | — |  |  |
| noon | lhts | AMARILLA |  | — |  |  |
| north pole | lhts, nuevo | AMARILLA |  | — |  |  |
| northeast | lifeprint, nuevo | AMARILLA |  | — |  |  |
| northwest | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| nose | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| nosy | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| not | lifeprint | AMARILLA |  | — |  | forma y recorrido |
| not me | lhts | AMARILLA |  | — |  |  |
| notebook | lhts, nuevo | AMARILLA |  | — |  |  |
| nothing | lhts, nuevo | AMARILLA |  | — |  |  |
| november | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| now | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| number | lhts, nuevo | ROJA | Malla o retarget, Contacto | contacto con la cara (W), otra zona que en el video (provisional), lugar (M) |  |  |
| nurse | lifeprint, nuevo | ROJA | Solver | forma en algunos tramos |  |  |
| o | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| obama | lhts, nuevo | ROJA | Malla o retarget | otra zona que en el video (provisional) |  |  |
| occupational therapist | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido, temblor |  |  |
| ocean | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: temblor |  |  |
| october | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| octopus | lhts, nuevo | AMARILLA |  | — |  |  |
| offense | lhts, nuevo | ROJA | Solver, Malla o retarget | dedos abiertos o cerrados, forma, forma en algunos tramos, salto de la mano o del codo |  |  |
| office | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| oh i see | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: temblor |  |  |
| okay | lhts | ROJA | Solver, Malla o retarget, Contacto, Comprobación independiente | contacto con la cara, forma, forma en algunos tramos; señal independiente: tamaño del recorrido, temblor |  |  |
| oklahoma | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| old | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| olympics | lhts | ROJA | Referencia, Solver, Contacto, Comprobación independiente (clip cortado, sin pausa en 8 s) | contacto con la cara (W), forma en algunos tramos, contacto entre manos (M); señal independiente: tamaño del recorrido |  |  |
| on | lifeprint | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma |  |  |
| one | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| one day | lhts, nuevo | AMARILLA |  | — |  |  |
| one hundred | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| one hundred dollars | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| one million | lhts, nuevo | AMARILLA |  | — |  |  |
| one thousand | lhts, nuevo | AMARILLA |  | — |  |  |
| onion | lhts, nuevo | AMARILLA |  | — |  |  |
| opinion | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| optometrist | lhts, nuevo | AMARILLA |  | — |  |  |
| oral | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| orange | lhts, nuevo | ROJA | Contacto | mano dentro del cuerpo (M) |  | recorrido |
| order | lhts, nuevo | ROJA | Referencia, Solver, Malla o retarget, Comprobación independiente (clip cortado; el rehecho empeora otra medida) | forma, forma en algunos tramos; señal independiente: tamaño del recorrido, temblor, distinta a ciegas |  |  |
| oregon | lifeprint | AMARILLA |  | — |  |  |
| organize | lhts, nuevo | AMARILLA |  | — |  |  |
| ornament | lhts, nuevo | AMARILLA |  | — |  |  |
| ornaments | lhts | ROJA | Solver, Contacto, Comprobación independiente | contacto entre manos, forma, forma en algunos tramos; señal independiente: tamaño del recorrido |  |  |
| orthodox | lifeprint | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| outgoing | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| outside | lifeprint, nuevo | AMARILLA |  | — |  |  |
| overalls | lhts | AMARILLA |  | — |  | recorrido |
| overnight | lifeprint, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| oversleep | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| overtime | lifeprint, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano |  |  |
| overwhelmed | lhts, nuevo | AMARILLA |  | — |  |  |
| owl | lhts, nuevo | ROJA | Solver, Comprobación independiente | dedos abiertos o cerrados; señal independiente: tamaño del recorrido |  |  |
| ox | lhts, nuevo | AMARILLA |  | — |  |  |
| oxygen | lhts, nuevo | ROJA | Contacto, Comprobación independiente | contacto con la cara; señal independiente: tamaño del recorrido |  |  |
| p | lhts | AMARILLA |  | — |  |  |
| pageant | lifeprint, nuevo | AMARILLA |  | — |  |  |
| pain throat | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| paint | lhts | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| painter | lifeprint, nuevo | AMARILLA |  | — |  |  |
| pajamas | lhts, nuevo | AMARILLA |  | — |  |  |
| pancake | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| panda | lhts | AMARILLA |  | — |  |  |
| pantry | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| pants | lhts, nuevo | AMARILLA |  | — |  |  |
| paper | lhts | AMARILLA |  | — |  |  |
| parade | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| paramedic | lhts, nuevo | AMARILLA |  | — |  |  |
| parents | lhts, nuevo | ROJA | Solver, Comprobación independiente | salto de la mano o del codo (W); señal independiente: tamaño del recorrido |  |  |
| park | lhts, nuevo | AMARILLA |  | — |  |  |
| parking lot | lhts, nuevo | AMARILLA |  | — |  |  |
| partner | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| party | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido, temblor |  |  |
| passed out | lifeprint, nuevo | AMARILLA |  | — |  |  |
| passover | lhts | ROJA | Solver, Malla o retarget | forma en algunos tramos, salto de la mano o del codo |  |  |
| password | lhts, nuevo | ROJA | Solver, Contacto | contacto con la cara, salto de la mano o del codo |  |  |
| pastor | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| patience | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| patient | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| patio | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| patriot day | lhts, nuevo | AMARILLA |  | — |  |  |
| pattern | lhts, nuevo | AMARILLA |  | — |  |  |
| pay | lhts, nuevo | AMARILLA |  | — |  |  |
| pay attention | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| pe | lhts, nuevo | AMARILLA |  | — |  |  |
| peace | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| peach | lhts, nuevo | ROJA | Contacto, Comprobación independiente | contacto con la cara (W); señal independiente: tamaño del recorrido |  |  |
| pear | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| peas | lhts, nuevo | AMARILLA |  | — |  |  |
| pen | lhts, nuevo | AMARILLA |  | — |  |  |
| penalty | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| pencil | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| pencil box | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| penguin | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| pepperoni | lifeprint, nuevo | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| pepsi | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| percent | lhts, nuevo | ROJA | Solver | dedos abiertos o cerrados |  |  |
| perfect | lhts, nuevo | AMARILLA |  | — |  |  |
| perfume | lhts | ROJA | Malla o retarget, Comprobación independiente | forma; señal independiente: tamaño del recorrido |  |  |
| person | lifeprint, nuevo | AMARILLA |  | — |  |  |
| personal pronouns | lhts | ROJA | Referencia, Solver, Malla o retarget (clip cortado, sin pausa en 8 s) | forma, forma en algunos tramos |  |  |
| personality | lhts, nuevo | AMARILLA |  | — |  |  |
| pharmacist | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| pharmacy | lhts, nuevo | AMARILLA |  | — |  |  |
| phone | lhts, nuevo | AMARILLA |  | — |  |  |
| phone charger | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| photographer | lhts, nuevo | AMARILLA |  | — |  |  |
| photography | lhts | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| physical | lifeprint | AMARILLA |  | — |  |  |
| physical health | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| physical therapist | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| physicist | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, tamaño del recorrido, distinta a ciegas |  |  |
| physics | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| physiologist | lhts, nuevo | AMARILLA |  | — |  |  |
| physiology | lhts | AMARILLA |  | — |  |  |
| picnic | lhts, nuevo | AMARILLA |  | — |  |  |
| picture | lhts | ROJA | Solver | salto de la mano o del codo |  |  |
| pie | lifeprint, nuevo | AMARILLA |  | — |  |  |
| pig | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| pilgrim | lhts | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| pillow | lhts, nuevo | ROJA | Contacto | contacto con la cara |  | forma y recorrido |
| pilot | lifeprint, nuevo | AMARILLA |  | — |  |  |
| pineapple | lhts, nuevo | AMARILLA |  | — |  |  |
| pink | lhts | AMARILLA |  | — |  | recorrido |
| pipe | lifeprint, nuevo | AMARILLA |  | — |  |  |
| pizza | lhts, nuevo | AMARILLA |  | — |  |  |
| pizza hut | lhts, nuevo | ROJA | Malla o retarget, Comprobación independiente | forma, forma en algunos tramos; señal independiente: tamaño del recorrido |  |  |
| plaid | lhts, nuevo | AMARILLA |  | — |  |  |
| plains | lhts, nuevo | ROJA | Malla o retarget | otra zona que en el video (provisional) (M) |  |  |
| plan | lhts, nuevo | AMARILLA |  | — |  |  |
| plane | lhts | AMARILLA |  | — |  |  |
| plant | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| plastic | lhts, nuevo | AMARILLA |  | — |  |  |
| play | lhts, nuevo | AMARILLA |  | — |  |  |
| play outside | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| players | lhts, nuevo | AMARILLA |  | — |  |  |
| playroom | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| please | lifeprint | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| plumber | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| plus | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| pluto | lhts, nuevo | ROJA | Solver, Comprobación independiente | dedos abiertos o cerrados, salto de la mano o del codo; señal independiente: tamaño del recorrido |  |  |
| pneumonia | lifeprint, nuevo | ROJA | Solver | dedos abiertos o cerrados |  |  |
| poetry | lifeprint, nuevo | AMARILLA |  | — |  |  |
| points | lhts | ROJA | Comprobación independiente | comprobación independiente: tamaño del recorrido |  |  |
| poison | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| police officer | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| police station | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| polite | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| polka dot | lhts, nuevo | AMARILLA |  | — |  |  |
| polka dots | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano |  |  |
| ponytail | lhts, nuevo | AMARILLA |  | — |  |  |
| pool | lhts, nuevo | ROJA | Solver, Comprobación independiente | tamaño del recorrido, forma en algunos tramos (M); señal independiente: tamaño del recorrido |  |  |
| popcorn | lhts, nuevo | AMARILLA |  | — |  |  |
| porch | lhts, nuevo | AMARILLA |  | — |  |  |
| portable | lhts, nuevo | AMARILLA |  | — |  |  |
| pose | lifeprint | AMARILLA |  | — |  |  |
| positive thinking | lhts, nuevo | AMARILLA |  | — |  |  |
| post office | lhts, nuevo | AMARILLA |  | — |  |  |
| potato | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano, tamaño del recorrido |  |  |
| pow | lhts, nuevo | AMARILLA |  | — |  |  |
| power | lifeprint, nuevo | AMARILLA |  | — |  |  |
| praise | lhts | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido, temblor |  |  |
| pray | lifeprint | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma |  |  |
| preach | lifeprint, nuevo | ROJA | Solver | forma en algunos tramos |  |  |
| predict | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| pregnant | lhts, nuevo | AMARILLA |  | — |  |  |
| present | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| president | lhts | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| presidents day | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe no ve la mano |  |  |
| pretty | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| pride | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| priest | lhts, nuevo | ROJA | Malla o retarget | otra zona del cuerpo, lugar (M) |  |  |
| principal | lhts, nuevo | AMARILLA |  | — |  |  |
| privacy | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| producer | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| profession | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| professor | lhts, nuevo | AMARILLA |  | — |  |  |
| program | lhts | AMARILLA |  | — |  |  |
| programmer | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| proud | lhts, nuevo | AMARILLA |  | — |  |  |
| pulse | lifeprint | ROJA | Malla o retarget, Comprobación independiente | otra zona que en el video (provisional); señal independiente: tamaño del recorrido |  |  |
| pumpkin | lhts, nuevo | AMARILLA |  | — |  |  |
| puppet | lifeprint, nuevo | AMARILLA |  | — |  |  |
| purple | lhts | ROJA | Referencia, Solver, Comprobación independiente (clip cortado; el rehecho empeora otra medida) | forma en algunos tramos, salto de la mano o del codo; señal independiente: tamaño del recorrido |  |  |
| put away | lhts, nuevo | AMARILLA |  | — |  |  |
| putin | lifeprint, nuevo | AMARILLA |  | — |  |  |
| puzzle | lhts, nuevo | ROJA | Contacto | contacto con la cara |  |  |
| puzzles | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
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
| raisins | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| rake | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: temblor |  |  |
| rake leaves | lhts, nuevo | AMARILLA |  | — |  |  |
| ramadan | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| rancher | lhts, nuevo | AMARILLA |  | — |  |  |
| rat | lhts, nuevo | AMARILLA |  | — |  |  |
| read | lhts | ROJA | Solver, Malla o retarget, Comprobación independiente | salto de la mano o del codo, forma (M); señal independiente: temblor |  |  |
| ready | lhts, nuevo | AMARILLA |  | — |  |  |
| reagan | lhts, nuevo | AMARILLA |  | — |  |  |
| receive | lhts, nuevo | AMARILLA |  | — |  |  |
| receiver | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| recent | lhts, nuevo | ROJA | Malla o retarget, Comprobación independiente | otra zona del cuerpo; señal independiente: tamaño del recorrido, temblor |  |  |
| red | lifeprint, nuevo | AMARILLA |  | — |  |  |
| redeem | lhts | AMARILLA |  | — |  |  |
| reduce | lhts, nuevo | AMARILLA |  | — |  |  |
| ref | lhts, nuevo | AMARILLA |  | — |  |  |
| referee | lhts, nuevo | ROJA | Malla o retarget | otra zona que en el video (provisional) (M) |  |  |
| region | lifeprint, nuevo | ROJA | Contacto | contacto entre manos |  |  |
| registration | lhts, nuevo | ROJA | Malla o retarget, Comprobación independiente | tamaño del recorrido (M); señal independiente: tamaño del recorrido |  |  |
| reign | lhts, nuevo | AMARILLA |  | — |  |  |
| reindeer | lhts | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| relative | lhts, nuevo | AMARILLA |  | — |  |  |
| relief | lhts, nuevo | AMARILLA |  | — |  |  |
| religion | lhts | ROJA | Solver, Comprobación independiente | salto de la mano o del codo; señal independiente: tamaño del recorrido |  |  |
| renew | lhts, nuevo | AMARILLA |  | — |  |  |
| rent | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| repairman | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| repeat | lhts, nuevo | AMARILLA |  | — |  |  |
| repent | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| represent | lhts, nuevo | AMARILLA |  | — |  |  |
| republican | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| rescue | lhts, nuevo | AMARILLA |  | — |  |  |
| reserves | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| respect | lhts, nuevo | AMARILLA |  | — |  |  |
| responsible | lhts | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| rest | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| restaurant | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| resurrection | lhts, nuevo | ROJA | Malla o retarget | salto de la mano o del codo |  |  |
| retail | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| retire | lhts | ROJA | Solver | salto de la mano o del codo |  |  |
| return | lhts, nuevo | ROJA | Malla o retarget | forma en algunos tramos |  |  |
| reverse | lifeprint | ROJA | Solver, Comprobación independiente | forma, forma en algunos tramos; señal independiente: tamaño del recorrido |  |  |
| rhino | lhts | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| right | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| rights | lhts, nuevo | AMARILLA |  | — |  |  |
| road | lhts, nuevo | AMARILLA |  | — |  |  |
| roast beef | lhts, nuevo | AMARILLA |  | — |  |  |
| robot | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| rock | lhts, nuevo | AMARILLA |  | — |  |  |
| rock climbing | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| role | lifeprint, nuevo | ROJA | Contacto | contacto entre manos |  |  |
| roll | lhts, nuevo | AMARILLA |  | — |  |  |
| roller coaster | lhts, nuevo | AMARILLA |  | — |  |  |
| roller skating | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| romantic | lhts, nuevo | AMARILLA |  | — |  |  |
| room | lifeprint, nuevo | ROJA | Malla o retarget | forma en algunos tramos |  |  |
| roommate | lhts, nuevo | AMARILLA |  | — |  |  |
| rooster | lhts, nuevo | AMARILLA |  | — |  |  |
| rose | lhts | AMARILLA |  | — |  |  |
| router | lhts, nuevo | AMARILLA |  | — |  |  |
| routine | lifeprint, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano |  |  |
| rude | lhts, nuevo | ROJA | Contacto, Comprobación independiente | contacto entre manos (W); señal independiente: tamaño del recorrido |  |  |
| rugby | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma |  |  |
| ruler | lhts, nuevo | AMARILLA |  | — |  |  |
| run | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| rv | lhts, nuevo | ROJA | Contacto | contacto con la cara |  |  |
| s | lhts | ROJA | Malla o retarget | forma, forma en algunos tramos |  |  |
| sacrifice | lhts | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| sad | lhts | AMARILLA |  | — |  |  |
| safe | lhts, nuevo | AMARILLA |  | — |  |  |
| sailing | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| salad | lhts, nuevo | AMARILLA |  | — |  |  |
| sale | lhts, nuevo | AMARILLA |  | — |  |  |
| salesperson | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| salmon | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| salon | lhts, nuevo | AMARILLA |  | — |  |  |
| salty | lhts, nuevo | AMARILLA |  | — |  |  |
| salute | lhts | AMARILLA |  | — |  |  |
| same | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| same here | lhts | ROJA | Malla o retarget, Comprobación independiente | otra zona que en el video (provisional), lugar (M); señal independiente: tamaño del recorrido, temblor |  |  |
| sand | lhts | AMARILLA |  | — |  | forma y recorrido |
| sandals | lhts, nuevo | AMARILLA |  | — |  |  |
| sandwich | lhts, nuevo | AMARILLA |  | — |  |  |
| sanitize | lhts, nuevo | AMARILLA |  | — |  |  |
| santa | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| santa claus | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| satisfy | lhts, nuevo | AMARILLA |  | — |  |  |
| saturday | lhts | ROJA | Malla o retarget | forma |  |  |
| sausage | lhts, nuevo | AMARILLA |  | — |  |  |
| save | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| say | lhts | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| scar | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| scared | lhts, nuevo | AMARILLA |  | — |  |  |
| scarf | lhts, nuevo | AMARILLA |  | — |  |  |
| schedule | lhts, nuevo | AMARILLA |  | — |  |  |
| school | lhts, nuevo | ROJA | Solver, Comprobación independiente | forma en algunos tramos; señal independiente: tamaño del recorrido |  |  |
| science | lhts, nuevo | ROJA | Solver, Comprobación independiente | salto de la mano o del codo; señal independiente: tamaño del recorrido, temblor |  |  |
| scientist | lhts, nuevo | AMARILLA |  | — |  |  |
| scissors | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| scoop neck | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| score | lhts, nuevo | AMARILLA |  | — |  |  |
| scream | lhts, nuevo | AMARILLA |  | — |  |  |
| sea turtle | lhts | ROJA | Referencia, Solver, Comprobación independiente (clip cortado, sin pausa en 8 s) | forma, forma en algunos tramos; señal independiente: tamaño del recorrido, temblor, distinta a ciegas |  |  |
| seal | lhts, nuevo | AMARILLA |  | — |  |  |
| season | lhts, nuevo | AMARILLA |  | — |  |  |
| second | lhts | AMARILLA |  | — |  | recorrido |
| secretary | lhts, nuevo | AMARILLA |  | — |  |  |
| security | lhts, nuevo | ROJA | Malla o retarget, Comprobación independiente | otra zona que en el video (provisional) (W); señal independiente: tamaño del recorrido |  |  |
| see | lifeprint, nuevo | ROJA | Malla o retarget, Contacto | contacto con la cara, otra zona del cuerpo (W) |  |  |
| self care | lhts, nuevo | ROJA | Solver, Contacto | contacto con la cara (W), salto de la mano o del codo |  |  |
| sell | lhts, nuevo | AMARILLA |  | — |  |  |
| senate | lhts, nuevo | AMARILLA |  | — |  |  |
| senior | lhts, nuevo | AMARILLA |  | — |  |  |
| september | lhts, nuevo | AMARILLA |  | — |  |  |
| serious | lhts | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  | forma y recorrido |
| serve | lhts | ROJA | Comprobación independiente | señal independiente: temblor |  |  |
| seven | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| seven dollars | lifeprint | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| seventeen | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| seventy | lhts, nuevo | AMARILLA |  | — |  |  |
| seventy eight | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| seventy five | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| seventy five dollars | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| seventy four | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| seventy nine | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| seventy one | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| seventy seven | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| seventy six | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| seventy three | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| seventy two | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| sexy | lifeprint, nuevo | AMARILLA |  | — |  |  |
| shampoo | lhts, nuevo | AMARILLA |  | — |  |  |
| share | lhts, nuevo | ROJA | Contacto | contacto entre manos |  |  |
| shark | lhts, nuevo | AMARILLA |  | — |  |  |
| shave | lifeprint, nuevo | AMARILLA |  | — |  |  |
| sheep | lhts | ROJA | Solver | forma, forma en algunos tramos |  |  |
| shelf | lhts, nuevo | AMARILLA |  | — |  |  |
| shelter | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| shepherd | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano |  |  |
| shiny | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano |  |  |
| shirt | lhts, nuevo | AMARILLA |  | — |  |  |
| shit | lifeprint, nuevo | AMARILLA |  | — |  |  |
| shoe store | lhts | ROJA | Referencia, Solver, Comprobación independiente (clip cortado; el rehecho empeora otra medida) | forma, forma en algunos tramos; señal independiente: temblor |  |  |
| shoes | lhts, nuevo | AMARILLA |  | — |  |  |
| shoot | lhts, nuevo | AMARILLA |  | — |  |  |
| shop | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos |  |  |
| shopping | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| short | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| short hair | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| short sleeves | lhts, nuevo | AMARILLA |  | — |  |  |
| shot | lhts, nuevo | AMARILLA |  | — |  |  |
| show | lhts, nuevo | ROJA | Contacto, Comprobación independiente | contacto con la cara (W); señal independiente: tamaño del recorrido |  |  |
| show me | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| shower | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| shred | lifeprint | ROJA | Solver, Contacto, Comprobación independiente | forma, forma en algunos tramos, mano dentro del cuerpo (M); señal independiente: tamaño del recorrido |  |  |
| shrimp | lifeprint, nuevo | AMARILLA |  | — |  |  |
| shy | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| sick | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| sideburns | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| sighted person | lifeprint, nuevo | AMARILLA |  | — |  |  |
| sightseeing | lhts, nuevo | AMARILLA |  | — |  |  |
| silver | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| sin | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| sing | lifeprint, nuevo | AMARILLA |  | — |  |  |
| sink | lifeprint, nuevo | AMARILLA |  | — |  |  |
| siren | lifeprint | AMARILLA |  | — |  |  |
| sister | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| sit | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| six | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| six dollars | lifeprint | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| sixteen | lhts, nuevo | AMARILLA |  | — |  |  |
| sixty | lhts, nuevo | AMARILLA |  | — |  |  |
| sixty eight | lhts, nuevo | AMARILLA |  | — |  |  |
| sixty five | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| sixty four | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| sixty nine | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| sixty one | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| sixty seven | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| sixty six | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| sixty three | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| sixty two | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| skateboard | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| skateboarding | lhts, nuevo | ROJA | Solver, Comprobación independiente | dedos abiertos o cerrados, salto de la mano o del codo; señal independiente: tamaño del recorrido |  |  |
| skeleton | lhts | ROJA | Solver, Malla o retarget, Comprobación independiente | forma, forma en algunos tramos; señal independiente: temblor |  | recorrido |
| ski | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| skiing | lhts | ROJA | Solver, Malla o retarget, Comprobación independiente | forma, forma en algunos tramos; señal independiente: tamaño del recorrido, temblor |  |  |
| skinny | lhts, nuevo | ROJA | Malla o retarget | otra zona que en el video (provisional) |  |  |
| skip | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| skirt | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| sky | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| sleep | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| sleeping bag | lhts, nuevo | AMARILLA |  | — |  |  |
| sleepy | lhts, nuevo | AMARILLA |  | — |  |  |
| sleeve | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma |  |  |
| sleigh | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| slippers | lifeprint | AMARILLA |  | — |  |  |
| sloth | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| slow | lifeprint, nuevo | ROJA | Solver | forma en algunos tramos (W) |  |  |
| small | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| smart | lhts | AMARILLA |  | — |  |  |
| smell | lifeprint | ROJA | Malla o retarget | otra zona del cuerpo (W) |  |  |
| smile | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| smoking | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| snail | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| snake | lhts, nuevo | ROJA | Malla o retarget, Contacto | contacto con la cara, otra zona del cuerpo |  |  |
| snap | lifeprint, nuevo | AMARILLA |  | — |  |  |
| sneakers | lhts, nuevo | ROJA | Extracción, Solver, Comprobación independiente | dedos abiertos o cerrados, salto de la mano o del codo, brazo que el video no muestra; señal independiente: tamaño del recorrido |  |  |
| sneeze | lhts, nuevo | ROJA | Malla o retarget | desfase |  |  |
| snow | lifeprint | AMARILLA |  | — |  |  |
| snowboard | lhts, nuevo | AMARILLA |  | — |  |  |
| snowboarding | lhts, nuevo | ROJA | Malla o retarget | otra zona que en el video (provisional) (M) |  |  |
| snowman | lhts, nuevo | AMARILLA |  | — |  |  |
| snowmobiling | lhts, nuevo | AMARILLA |  | — |  |  |
| so so | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| soap | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| soccer | lhts, nuevo | AMARILLA |  | — |  |  |
| social media | lhts | AMARILLA |  | — |  | recorrido |
| social worker | lhts, nuevo | ROJA | Referencia, Solver, Comprobación independiente (clip cortado, sin pausa en 8 s) | forma, forma en algunos tramos, salto de la mano o del codo; señal independiente: temblor |  |  |
| sociology | lhts, nuevo | AMARILLA |  | — |  |  |
| socks | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| soda pop coke | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| soft | lhts | ROJA | Malla o retarget, Comprobación independiente | forma, forma en algunos tramos (M); señal independiente: tamaño del recorrido, temblor |  |  |
| softball | lhts, nuevo | ROJA | Contacto | contacto con la cara |  |  |
| software | lhts, nuevo | ROJA | Solver, Comprobación independiente | tamaño del recorrido (M); señal independiente: tamaño del recorrido |  |  |
| software engineer | lhts, nuevo | AMARILLA |  | — |  |  |
| soldier | lhts, nuevo | AMARILLA |  | — |  |  |
| sometimes | lhts, nuevo | AMARILLA |  | — |  |  |
| son | lhts, nuevo | AMARILLA |  | — |  |  |
| soon | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| sophomore | lhts, nuevo | ROJA | Contacto | contacto con la cara (W) |  |  |
| sore throat | lhts, nuevo | ROJA | Malla o retarget | otra zona que en el video (provisional) (M) |  | recorrido |
| sorry | lhts | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| soup | lhts, nuevo | AMARILLA |  | — |  |  |
| sour | lhts | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  | recorrido |
| southeast | lifeprint, nuevo | AMARILLA |  | — |  |  |
| southwest | lifeprint | AMARILLA |  | — |  |  |
| spaghetti | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| spain | lifeprint, nuevo | AMARILLA |  | — |  |  |
| spanish | lhts, nuevo | AMARILLA |  | — |  |  |
| specialist | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| speech | lhts | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| speeding | lhts | AMARILLA |  | — |  |  |
| spell | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| spell again | lhts, nuevo | AMARILLA |  | — |  |  |
| spice | lhts, nuevo | ROJA | Malla o retarget, Comprobación independiente | otra zona que en el video (provisional) (W); señal independiente: tamaño del recorrido |  |  |
| spicy | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| spider | lhts, nuevo | AMARILLA |  | — |  |  |
| spinach | lhts, nuevo | AMARILLA |  | — |  |  |
| spirit | lhts, nuevo | AMARILLA |  | — |  |  |
| spit | lifeprint, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano, tamaño del recorrido |  |  |
| sports | lhts, nuevo | AMARILLA |  | — |  |  |
| sprain | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| spring | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| squirrel | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| stadium | lhts, nuevo | AMARILLA |  | — |  |  |
| staff | lifeprint | AMARILLA |  | — |  |  |
| stage | lhts, nuevo | ROJA | Solver | forma en algunos tramos |  |  |
| stairs | lhts, nuevo | AMARILLA |  | — |  |  |
| stand | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| staple | lifeprint | ROJA | Solver, Comprobación independiente | forma, forma en algunos tramos, salto de la mano o del codo; señal independiente: tamaño del recorrido, temblor |  |  |
| star | lhts, nuevo | AMARILLA |  | — |  |  |
| starfish | lhts, nuevo | AMARILLA |  | — |  |  |
| stars | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| state | lifeprint | AMARILLA |  | — |  |  |
| stay | lifeprint | ROJA | Solver | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| steak | lhts | ROJA | Contacto, Comprobación independiente | contacto con la cara (W); señal independiente: tamaño del recorrido |  |  |
| step | lhts | AMARILLA |  | — |  | recorrido |
| stickers | lhts, nuevo | AMARILLA |  | — |  |  |
| stingray | lhts, nuevo | ROJA | Contacto, Comprobación independiente | contacto entre manos; señal independiente: tamaño del recorrido |  |  |
| stink | lifeprint, nuevo | AMARILLA |  | — |  |  |
| stockings | lhts, nuevo | ROJA | Solver, Comprobación independiente | dedos abiertos o cerrados; señal independiente: tamaño del recorrido |  |  |
| stop | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| store | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| store manager | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| storm | lhts, nuevo | AMARILLA |  | — |  |  |
| story | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| straight hair | lhts | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| strange | lhts, nuevo | AMARILLA |  | — |  |  |
| strawberry | lifeprint, nuevo | AMARILLA |  | — |  |  |
| stress | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| string beans | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| stripes | lhts, nuevo | AMARILLA |  | — |  |  |
| strong | lifeprint, nuevo | AMARILLA |  | — |  |  |
| stubborn | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| student | lifeprint, nuevo | ROJA | Malla o retarget, Comprobación independiente | forma en algunos tramos; señal independiente: tamaño del recorrido, temblor |  |  |
| student center | lhts, nuevo | AMARILLA |  | — |  |  |
| study | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| stuffing | lhts, nuevo | ROJA | Malla o retarget, Comprobación independiente | salto de la mano o del codo (M); señal independiente: tamaño del recorrido |  |  |
| stupid | lhts | AMARILLA |  | — |  |  |
| subscribe | lifeprint, nuevo | AMARILLA |  | — |  |  |
| subtract | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| subway | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| suit | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| summer | lhts, nuevo | AMARILLA |  | — |  |  |
| sun | lhts, nuevo | AMARILLA |  | — |  |  |
| sunday | lhts, nuevo | AMARILLA |  | — |  |  |
| sunglasses | lhts, nuevo | AMARILLA |  | — |  |  |
| sunscreen | lhts, nuevo | AMARILLA |  | — |  |  |
| sunset | lifeprint | ROJA | Solver, Contacto, Comprobación independiente | contacto con la cara, forma, forma en algunos tramos, salto de la mano o del codo, mano dentro del cuerpo (M); señal independiente: tamaño del recorrido |  |  |
| super bowl | lhts | AMARILLA |  | — |  |  |
| supervisor | lifeprint, nuevo | ROJA | Malla o retarget | forma en algunos tramos (W) |  |  |
| supplies items things | lhts, nuevo | AMARILLA |  | — |  |  |
| support | lhts, nuevo | AMARILLA |  | — |  |  |
| supreme court | lhts, nuevo | AMARILLA |  | — |  |  |
| surf | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| surfing | lhts | ROJA | Solver, Comprobación independiente | forma, forma en algunos tramos, salto de la mano o del codo; señal independiente: tamaño del recorrido |  |  |
| surgeon | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| surgery | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| surprise | lhts | AMARILLA |  | — |  |  |
| sushi | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| suv | lhts | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano, tamaño del recorrido |  |  |
| sweat | lhts | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| sweater | lhts, nuevo | AMARILLA |  | — |  |  |
| sweatshirt | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| sweep | lhts, nuevo | ROJA | Solver, Contacto, Comprobación independiente | contacto con la cara (W), forma, forma en algunos tramos; señal independiente: tamaño del recorrido |  |  |
| sweet | lhts, nuevo | ROJA | Malla o retarget | otra zona del cuerpo (W) |  |  |
| sweet potato | lhts, nuevo | AMARILLA |  | — |  |  |
| sweetheart | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| swim | lhts, nuevo | AMARILLA |  | — |  |  |
| swimming | lhts, nuevo | AMARILLA |  | — |  |  |
| swimsuit | lhts, nuevo | ROJA | Solver | forma en algunos tramos |  |  |
| table | lhts | AMARILLA |  | — |  |  |
| taco | lhts, nuevo | ROJA | Extracción, Malla o retarget, Comprobación independiente | otra zona que en el video (provisional); señal independiente: tamaño del recorrido |  |  |
| taco bell | lhts, nuevo | ROJA | Malla o retarget | otra zona que en el video (provisional) (M) |  |  |
| take away | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| take care | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| talk | lhts, nuevo | AMARILLA |  | — |  |  |
| talkative | lhts, nuevo | ROJA | Malla o retarget | otra zona que en el video (provisional) |  | recorrido |
| tall | lhts, nuevo | AMARILLA |  | — |  |  |
| tan | lifeprint, nuevo | ROJA | Malla o retarget | otra zona del cuerpo (W) |  |  |
| tank top | lhts | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| tape | lhts, nuevo | ROJA | Solver, Comprobación independiente | dedos abiertos o cerrados; señal independiente: tamaño del recorrido |  |  |
| target | lifeprint, nuevo | ROJA | Malla o retarget | otra zona que en el video (provisional) (M) |  |  |
| taste | lifeprint | AMARILLA |  | — |  | forma y recorrido |
| tattoo | lifeprint | ROJA | Malla o retarget, Contacto, Comprobación independiente | mano dentro del cuerpo (M), salto de la mano o del codo (M); señal independiente: temblor |  |  |
| tax | lhts, nuevo | AMARILLA |  | — |  |  |
| tea | lifeprint | ROJA | Solver, Contacto, Comprobación independiente | contacto entre manos, forma, forma en algunos tramos; señal independiente: tamaño del recorrido |  |  |
| teacher | lhts, nuevo | AMARILLA |  | — |  |  |
| tear | lhts, nuevo | AMARILLA |  | — |  |  |
| tease | lhts, nuevo | AMARILLA |  | — |  |  |
| technician | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| technology | lhts, nuevo | AMARILLA |  | — |  |  |
| technology center | lhts, nuevo | AMARILLA |  | — |  |  |
| teen | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano, temblor |  |  |
| teenager | lifeprint, nuevo | AMARILLA |  | — |  |  |
| telephone | lhts, nuevo | ROJA | Contacto, Comprobación independiente | contacto con la cara (W); señal independiente: tamaño del recorrido |  |  |
| tell | lhts, nuevo | AMARILLA |  | — |  |  |
| temperature | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| ten | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| tennis | lifeprint, nuevo | AMARILLA |  | — |  |  |
| tent | lhts, nuevo | AMARILLA |  | — |  |  |
| terrified | lhts, nuevo | AMARILLA |  | — |  |  |
| test | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| texas | lhts, nuevo | AMARILLA |  | — |  |  |
| text | lhts, nuevo | ROJA | Solver, Comprobación independiente | tamaño del recorrido (M); señal independiente: tamaño del recorrido |  |  |
| texting | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| thai food | lhts, nuevo | ROJA | Solver | salto de la mano o del codo (W) |  |  |
| thank you | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| thankful | lhts, nuevo | AMARILLA |  | — |  |  |
| thanksgiving | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe no ve la mano, tamaño del recorrido, distinta a ciegas |  |  |
| that | lifeprint | AMARILLA |  | — |  |  |
| theater | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| therapy | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido, temblor |  |  |
| there | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| thermometer | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| they | lhts, nuevo | AMARILLA |  | — |  |  |
| thin | lhts, nuevo | AMARILLA |  | — |  |  |
| things | lifeprint, nuevo | AMARILLA |  | — |  |  |
| think | lifeprint | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| think self | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| thirsty | lhts, nuevo | ROJA | Malla o retarget, Comprobación independiente | otra zona del cuerpo (M); señal independiente: tamaño del recorrido |  |  |
| thirteen | lhts | AMARILLA |  | — |  | recorrido |
| thirty | lhts, nuevo | AMARILLA |  | — |  |  |
| thirty eight | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| thirty five | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| thirty five dollars | lifeprint | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| thirty four | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| thirty nine | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| thirty one | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| thirty seven | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| thirty six | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| thirty three | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| thirty two | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| thought disappear | lifeprint, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano, distinta a ciegas |  |  |
| three | lhts, nuevo | AMARILLA |  | — |  |  |
| three fifty dollars | lifeprint | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| thrilled | lhts | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido | Conserva el dedo medio doblado y el recorrido. |  |
| throw | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| throw up | lhts | ROJA | Solver, Contacto, Comprobación independiente | contacto con la cara, forma, forma en algunos tramos, salto de la mano o del codo; señal independiente: tamaño del recorrido |  |  |
| thunder | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido, temblor |  |  |
| thunderstorm | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| thursday | lhts, nuevo | AMARILLA |  | — |  |  |
| ticket | lhts, nuevo | AMARILLA |  | — |  |  |
| tie | lhts | ROJA | Malla o retarget, Comprobación independiente | tamaño del recorrido (M); señal independiente: tamaño del recorrido |  |  |
| tiger | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| tiktok | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| time | lifeprint, nuevo | AMARILLA |  | — |  |  |
| tired | lhts | ROJA | Comprobación independiente | señal independiente: temblor |  |  |
| tissue paper | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| toast | lhts, nuevo | ROJA | Contacto | contacto con la cara |  |  |
| today | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| together | lhts | ROJA | Extracción, Solver, Malla o retarget | forma, forma en algunos tramos, lugar (M) |  |  |
| toilet paper | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| tomato | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| tomorrow | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| too big | lhts, nuevo | AMARILLA |  | — |  |  |
| too small | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| toothbrush | lhts, nuevo | ROJA | Malla o retarget, Comprobación independiente | otra zona del cuerpo (W); señal independiente: tamaño del recorrido |  |  |
| toothpaste | lhts | ROJA | Referencia, Solver, Comprobación independiente (clip cortado; el rehecho empeora otra medida) | forma; señal independiente: temblor |  |  |
| tornado | lhts, nuevo | ROJA | Malla o retarget, Comprobación independiente | forma en algunos tramos; señal independiente: tamaño del recorrido |  |  |
| tortilla | lifeprint | ROJA | Solver, Comprobación independiente | forma, forma en algunos tramos; señal independiente: tamaño del recorrido |  |  |
| touchdown | lhts | ROJA | Comprobación independiente | señal independiente: temblor |  | recorrido |
| tournament | lifeprint, nuevo | AMARILLA |  | — |  |  |
| toy | lhts, nuevo | ROJA | Contacto | contacto con la cara |  | recorrido |
| toys | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| track | lhts, nuevo | ROJA | Comprobación independiente | comprobación independiente: MediaPipe lee otra forma, MediaPipe no ve la mano |  |  |
| train | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| train station | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| trainer | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| trash | lhts, nuevo | AMARILLA |  | — |  |  |
| travel | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: temblor |  |  |
| travel around | lhts, nuevo | AMARILLA |  | — |  |  |
| tree | lhts | AMARILLA |  | — |  |  |
| trigonometry | lhts, nuevo | ROJA | Malla o retarget | otra zona que en el video (provisional) (M) |  |  |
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
| tuesday | lhts | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| turkey | lhts, nuevo | AMARILLA |  | — |  |  |
| turtle | lhts, nuevo | AMARILLA |  | — |  |  |
| turtleneck | lifeprint, nuevo | ROJA | Malla o retarget, Comprobación independiente | otra zona que en el video (provisional) (M); señal independiente: tamaño del recorrido |  |  |
| tutor | lhts, nuevo | AMARILLA |  | — |  |  |
| tv | lhts, nuevo | AMARILLA |  | — |  |  |
| twelve | lhts, nuevo | AMARILLA |  | — |  |  |
| twenty | lhts, nuevo | AMARILLA |  | — |  |  |
| twenty dollars | lifeprint, nuevo | AMARILLA |  | — |  |  |
| twenty eight | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| twenty five | lhts, nuevo | AMARILLA |  | — |  |  |
| twenty four | lhts, nuevo | AMARILLA |  | — |  |  |
| twenty nine | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| twenty one | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| twenty seven | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| twenty six | aasd, nuevo | AMARILLA |  | — |  | recorrido |
| twenty three | lhts | AMARILLA |  | — |  | recorrido |
| twenty two | lhts, nuevo | AMARILLA |  | — |  |  |
| twitter | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| two | lhts | AMARILLA |  | — |  |  |
| two dollars | lifeprint | AMARILLA |  | — |  |  |
| u | lhts | AMARILLA |  | — |  |  |
| umbrella | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| uncle | lhts, nuevo | AMARILLA |  | — |  |  |
| under | lifeprint | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| understand | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| underwear | lifeprint | ROJA | Malla o retarget, Comprobación independiente | otra zona que en el video (provisional); señal independiente: tamaño del recorrido |  |  |
| unified | lhts, nuevo | ROJA | Contacto | contacto entre manos (W) |  |  |
| uniform | lhts | ROJA | Referencia, Solver (clip cortado, sin pausa en 8 s) | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| united states | lhts, nuevo | AMARILLA |  | — |  |  |
| university | lhts, nuevo | AMARILLA |  | — |  |  |
| upset | lifeprint, nuevo | AMARILLA |  | — |  |  |
| user name | lhts, nuevo | AMARILLA |  | — |  |  |
| v neck | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| vacation | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| vaccine | lhts | ROJA | Extracción, Solver, Comprobación independiente | dedos abiertos o cerrados, forma, forma en algunos tramos; señal independiente: tamaño del recorrido, temblor |  |  |
| valentines day | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| vampire | lhts, nuevo | ROJA | Malla o retarget, Contacto | otra zona del cuerpo (M), contacto con el cuello o el pecho (M) |  |  |
| van | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| vary | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| vegetable | lifeprint, nuevo | AMARILLA |  | — |  |  |
| vegetables | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| vermont | lhts, nuevo | AMARILLA |  | — |  |  |
| verse | lifeprint | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| vet | lhts, nuevo | AMARILLA |  | — |  |  |
| veteran | lhts, nuevo | AMARILLA |  | — |  |  |
| veterans day | lhts, nuevo | AMARILLA |  | — |  |  |
| vice president | lhts, nuevo | AMARILLA |  | — |  |  |
| video | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| video games | lhts | AMARILLA |  | — |  | recorrido |
| visit | lhts, nuevo | AMARILLA |  | — |  |  |
| vitamins | lhts | AMARILLA |  | — |  |  |
| volleyball | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| volunteer | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| vote | lhts, nuevo | AMARILLA |  | — |  |  |
| w | lhts | AMARILLA |  | — |  |  |
| waffle | lhts, nuevo | AMARILLA |  | — |  |  |
| wait | lhts | AMARILLA |  | — |  |  |
| waiting room | lhts, nuevo | AMARILLA |  | — |  |  |
| wake up | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| walk | lhts, nuevo | AMARILLA |  | — |  |  |
| wallet | lhts, nuevo | AMARILLA |  | — |  |  |
| walmart | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| want | lhts, nuevo | AMARILLA |  | — |  |  |
| war | lhts | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| warm | lhts, nuevo | ROJA | Malla o retarget, Comprobación independiente | otra zona del cuerpo; señal independiente: tamaño del recorrido |  |  |
| warning | lhts, nuevo | AMARILLA |  | — |  |  |
| washington | lhts, nuevo | AMARILLA |  | — |  |  |
| watch | lhts, nuevo | ROJA | Solver, Comprobación independiente | dedos abiertos o cerrados; señal independiente: tamaño del recorrido |  |  |
| water | lhts | ROJA | Malla o retarget, Contacto | contacto con la cara (W), otra zona del cuerpo (W) |  |  |
| water hose | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| water polo | lhts | ROJA | Solver, Comprobación independiente | salto de la mano o del codo; señal independiente: tamaño del recorrido |  |  |
| wave | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| waves | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| wavy hair | lhts | AMARILLA |  | — |  |  |
| weak | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| weapon | lhts, nuevo | AMARILLA |  | — |  |  |
| weather | lifeprint | ROJA | Malla o retarget | forma |  |  |
| web developer | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| wedding coordinator | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| wednesday | lhts | AMARILLA |  | — |  |  |
| week | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| weekend | lhts, nuevo | AMARILLA |  | — |  |  |
| weeks | lhts, nuevo | AMARILLA |  | — |  |  |
| weightlifting | lhts, nuevo | AMARILLA |  | — |  |  |
| welder | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| well built | lhts | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| werewolf | lhts, nuevo | AMARILLA |  | — |  |  |
| wet | lifeprint | ROJA | Malla o retarget | forma |  |  |
| whale | lhts, nuevo | AMARILLA |  | — |  |  |
| what | lifeprint, nuevo | AMARILLA |  | — |  |  |
| whatever | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| whats up | lhts, nuevo | AMARILLA |  | — |  |  |
| wheelchair | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| when | lifeprint, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| where | lifeprint, nuevo | AMARILLA |  | — |  |  |
| which | lifeprint, nuevo | AMARILLA |  | — |  |  |
| white | lhts, nuevo | ROJA | Solver | salto de la mano o del codo |  |  |
| who | lifeprint, nuevo | AMARILLA |  | — |  |  |
| whole foods | lhts, nuevo | ROJA | Contacto, Comprobación independiente | contacto con la cara; señal independiente: tamaño del recorrido |  |  |
| why | lifeprint, nuevo | AMARILLA |  | — |  |  |
| wife | lhts, nuevo | AMARILLA |  | — |  |  |
| wifi | lhts, nuevo | AMARILLA |  | — |  |  |
| will | lhts, nuevo | AMARILLA |  | — |  |  |
| win | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| wind | lhts | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| window | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| windy | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| wine | lhts, nuevo | AMARILLA |  | — |  |  |
| winning | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| winter | lifeprint | AMARILLA |  | — |  |  |
| wireless | lhts | ROJA | Extracción, Solver | salto de la mano o del codo, brazo que el video no muestra |  |  |
| wise | lifeprint, nuevo | AMARILLA |  | — |  |  |
| wise men | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| witch | lhts, nuevo | ROJA | Solver, Contacto | dedos abiertos o cerrados, contacto con la cara |  |  |
| withdraw | lhts, nuevo | AMARILLA |  | — |  |  |
| woah | lifeprint | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| wolf | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| woman | lhts | AMARILLA |  | — |  |  |
| wool | lhts, nuevo | ROJA | Contacto | contacto con la cara |  |  |
| work | lhts, nuevo | AMARILLA |  | — |  |  |
| worried | lhts, nuevo | AMARILLA |  | — |  |  |
| worry | lhts, nuevo | ROJA | Solver, Malla o retarget | salto de la mano o del codo, otra zona del cuerpo (W) |  |  |
| worse | lifeprint, nuevo | AMARILLA |  | — |  |  |
| worship | lhts | ROJA | Solver, Malla o retarget, Contacto | contacto con la cara (W), forma, salto de la mano o del codo, otra zona que en el video (provisional) |  |  |
| wreath | lhts, nuevo | AMARILLA |  | — |  |  |
| wrestling | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| wrinkles | lhts | ROJA | Malla o retarget, Contacto, Comprobación independiente | contacto con la cara, forma, tamaño del recorrido; señal independiente: tamaño del recorrido |  |  |
| write | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| wrong | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| x | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| x ray | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| xylophone | lifeprint, nuevo | AMARILLA |  | — |  |  |
| y | lhts, nuevo | ROJA | Solver, Malla o retarget | salto de la mano o del codo, otra zona que en el video (provisional) |  |  |
| year | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| years old | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| yellow | lifeprint | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| yes | lhts | ROJA | Solver, Comprobación independiente | forma, forma en algunos tramos; señal independiente: temblor |  |  |
| yes i understand | lhts, nuevo | AMARILLA |  | — |  |  |
| yes please | lhts | AMARILLA |  | — |  |  |
| yesterday | lifeprint | ROJA | Malla o retarget | salto de la mano o del codo (M) |  | forma y recorrido |
| yoga | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| yogurt | lhts | AMARILLA |  | — |  |  |
| young | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: distinta a ciegas |  |  |
| yuck | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| z | lhts | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| zebra | lhts | AMARILLA |  | — |  |  |
| zero | lhts, nuevo | AMARILLA |  | — |  | recorrido |
| zipper | lhts, nuevo | ROJA | Comprobación independiente | señal independiente: tamaño del recorrido |  |  |
| zombie | lhts | ROJA | Solver, Malla o retarget | forma, forma en algunos tramos, salto de la mano o del codo |  |  |
| zoo | lhts, nuevo | AMARILLA |  | — |  |  |
| zoo keeper | lhts, nuevo | AMARILLA |  | — |  |  |
| zoom | lifeprint | AMARILLA |  | — |  |  |

<!-- estados:fin -->
