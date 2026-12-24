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
que quitar `private/i8/activos.json` devuelve también el aviso de antes. Una VERDE va en la lista de la versión que se revisó.

La clave es el id del clip que se reproduce: `LP:<glosa>` si sale de un video y `ASLLEX:…` si sale del diccionario. Una misma
palabra puede tener las dos, porque `/practice/words` usa el diccionario y Words el video. La fila "Palabras" cuenta las que se ven en
Words: 1 949 con video y WHO, que sale del diccionario. Las demás animaciones del diccionario no tienen estado aquí; sus avisos salen de la
ida y vuelta (`avatarFlags.json`).

## Resultado

<!-- estados:inicio (lo escribe tools/audit/estados.mjs; no editar a mano) -->

| Conjunto | Total | Sin medir | ROJA | AMARILLA | VERDE | VALIDADA |
|---|---|---|---|---|---|---|
| Letras | 26 | 0 | 0 | 26 | — | — |
| Palabras | 1 950 | 0 | 1 559 | 391 | — | — |

Medido el 2026-12-24 en el commit `85bc01e`, con umbrales congelados (D-I8-13). Woman `660a4cf79e52` · Man `53e16950ee3f` ·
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
| O | AMARILLA | — | El círculo cierra: las yemas llegan al pulgar. Desde su izquierda los dedos se ven algo escalonados. | índice y medio sin separación visible |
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
| Forma de la mano o dedos | 1 366 |
| Contacto con la cara perdido | 369 |
| Contacto entre manos perdido | 119 |
| Lugar de la mano | 71 |
| Mano dentro del cuerpo | 29 |
| Tamaño del recorrido | 83 |
| Desfase con el video | 3 |
| Solo a ojo: el banco no la detectó | 1 |

- Se miraron a ojo 20 palabras. En las demás, el estado sale solo del banco, que coincidió con el ojo en 8 de 10 palabras nuevas (D-I8-14).
- **AMARILLA no significa correcta:** ninguna medida automática falló. 117 palabras tienen alguna parte sin medir, y en EAR y YESTERDAY no se pudo medir nada.
- M2 reconoce 62 de 167 palabras de su vocabulario en Woman y 66 de 167 en Man. No decide el estado.

"Forma" es la mediana del error de las yemas; "forma en algunos tramos", su percentil 90. (W) o (M): solo en Woman o solo en Man.

| Palabra | Fuente | Estado | Qué falla en el banco | A ojo | Sin medir |
|---|---|---|---|---|---|
| about | lifeprint | AMARILLA | — |  |  |
| abstract | lifeprint | AMARILLA | — |  |  |
| accent | lifeprint | AMARILLA | — |  |  |
| accident | lhts | ROJA | forma en algunos tramos (W) |  |  |
| accountant | lhts | ROJA | forma, forma en algunos tramos |  |  |
| activity center | lhts | ROJA | forma, forma en algunos tramos |  |  |
| actor | lhts | ROJA | forma, forma en algunos tramos |  |  |
| add | lhts | ROJA | contacto entre manos, forma, forma en algunos tramos, lugar (M) |  |  |
| address common mistakes | lhts | ROJA | forma, forma en algunos tramos |  | recorrido |
| administrator | lhts | ROJA | forma, forma en algunos tramos |  |  |
| adopt | lhts | ROJA | forma, forma en algunos tramos |  |  |
| adult | lifeprint | ROJA | contacto con la cara, forma |  |  |
| advanced ride strategies | lhts | AMARILLA | — |  |  |
| affection | lhts | ROJA | forma en algunos tramos |  | recorrido |
| africa | lifeprint | ROJA | forma, forma en algunos tramos, tamaño del recorrido (M) |  |  |
| afternoon | lhts | ROJA | forma en algunos tramos (M) |  |  |
| again | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| against | lhts | ROJA | contacto entre manos, forma, forma en algunos tramos |  |  |
| age | lhts | ROJA | forma, forma en algunos tramos, tamaño del recorrido (M), lugar (M) |  |  |
| agency | lhts | AMARILLA | — |  |  |
| agent marker | lhts | ROJA | forma, forma en algunos tramos |  |  |
| aggressive | lifeprint | ROJA | forma |  |  |
| agree | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| agriculture | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| ai | lhts | ROJA | contacto con la cara, forma en algunos tramos, lugar (M) |  | recorrido |
| air | lhts | ROJA | forma, forma en algunos tramos |  |  |
| air force | lhts | ROJA | mano dentro del cuerpo (W) |  |  |
| alarm | lhts | ROJA | forma en algunos tramos |  |  |
| alcohol | lhts | ROJA | contacto con la cara |  |  |
| algebra | lhts | ROJA | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| all | lifeprint | ROJA | tamaño del recorrido (M) |  |  |
| all done | lhts | ROJA | forma, forma en algunos tramos |  |  |
| all together | lhts | ROJA | contacto con la cara |  |  |
| allergies | lhts | AMARILLA | — |  |  |
| alligator | lhts | ROJA | forma, forma en algunos tramos |  |  |
| always | lhts | AMARILLA | — |  |  |
| amazon | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| amber | lifeprint | ROJA | dedos abiertos o cerrados |  |  |
| ambulance | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| amen | lhts | ROJA | forma, forma en algunos tramos |  |  |
| america | lhts | ROJA | contacto entre manos |  |  |
| american food | lhts | ROJA | contacto con la cara, forma en algunos tramos, forma (M) |  |  |
| analyst | lhts | ROJA | forma (W), forma en algunos tramos |  |  |
| android | lhts | ROJA | forma, forma en algunos tramos |  |  |
| angel | lhts | ROJA | forma, forma en algunos tramos |  |  |
| angry | lhts | AMARILLA | — |  |  |
| animal | lifeprint | AMARILLA | — |  |  |
| annoying | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| answers | lhts | ROJA | contacto entre manos, forma, forma en algunos tramos | Distinta: lugar. Al final las manos se entrelazan en el video y en el avatar quedan separadas. Parece un gesto de conversación, no la seña ANSWERS. |  |
| anxiety | lhts | ROJA | forma, forma en algunos tramos |  |  |
| anxious anxiety | lhts | ROJA | dedos abiertos o cerrados |  |  |
| any | lifeprint | AMARILLA | — |  | recorrido |
| apartment | lhts | AMARILLA | — |  |  |
| app | lhts | ROJA | dedos abiertos o cerrados, contacto entre manos, tamaño del recorrido |  |  |
| applause | lhts | AMARILLA | — |  |  |
| apple | lhts | ROJA | forma |  |  |
| april | lhts | ROJA | forma |  |  |
| aquarium | lhts | ROJA | forma |  |  |
| arab | lhts | ROJA | contacto con la cara (W), forma |  | recorrido |
| archery | lhts | AMARILLA | — |  |  |
| area | lhts | ROJA | forma, forma en algunos tramos |  |  |
| army | lhts | ROJA | forma en algunos tramos (M) |  |  |
| arose | lhts | ROJA | forma, forma en algunos tramos |  |  |
| arrest | lhts | ROJA | dedos abiertos o cerrados, contacto entre manos, forma |  |  |
| arrogant | lhts | ROJA | forma en algunos tramos (M) |  |  |
| art | lhts | AMARILLA | — |  |  |
| artichoke | lhts | ROJA | contacto con la cara |  |  |
| artist | lhts | ROJA | contacto entre manos (W), forma, forma en algunos tramos |  |  |
| ash wednesday | lhts | ROJA | forma, forma en algunos tramos |  |  |
| asian | lhts | ROJA | forma en algunos tramos |  |  |
| ask | lhts | ROJA | forma, forma en algunos tramos, lugar (M) |  |  |
| asl | lhts | ROJA | forma en algunos tramos |  |  |
| asl bible translation | lhts | ROJA | dedos abiertos o cerrados, contacto entre manos, forma, forma en algunos tramos |  |  |
| asl scrabble pieces | lhts | ROJA | forma en algunos tramos |  |  |
| asl teachers | lhts | ROJA | forma, forma en algunos tramos |  |  |
| asl time grammar | lhts | ROJA | forma, forma en algunos tramos |  |  |
| assistant | lhts | AMARILLA | — |  |  |
| associates degree | lhts | ROJA | forma, forma en algunos tramos |  |  |
| athlete | lhts | ROJA | forma, forma en algunos tramos |  |  |
| atm | lhts | ROJA | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| atmosphere | lifeprint | ROJA | contacto con la cara, contacto entre manos, forma, forma en algunos tramos, tamaño del recorrido (M) |  |  |
| august | lhts | ROJA | forma, forma en algunos tramos |  |  |
| aunt | lhts | AMARILLA | — |  |  |
| austria | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| auto body | lhts | ROJA | forma (M), forma en algunos tramos (M) |  |  |
| available | lifeprint | AMARILLA | — |  |  |
| avocado | lhts | ROJA | dedos abiertos o cerrados, contacto con la cara (W), contacto entre manos, forma, forma en algunos tramos |  |  |
| avoiding staring | lhts | ROJA | tamaño del recorrido (M) |  |  |
| awake | lhts | ROJA | contacto con la cara (W), forma |  |  |
| awful | lhts | ROJA | forma (M) |  |  |
| baby | lhts | AMARILLA | — |  |  |
| babysitter | lhts | ROJA | forma, forma en algunos tramos |  |  |
| bachelors degree | lhts | ROJA | forma, forma en algunos tramos |  |  |
| backpack | lhts | ROJA | forma, forma en algunos tramos |  |  |
| backyard | lhts | ROJA | forma, forma en algunos tramos |  |  |
| bacon | lhts | ROJA | forma |  |  |
| bad | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| badminton | lhts | ROJA | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| bake | lhts | AMARILLA | — |  |  |
| bakery | lhts | ROJA | forma, forma en algunos tramos |  |  |
| baking | lhts | AMARILLA | — |  |  |
| balance | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| bald | lhts | ROJA | forma, forma en algunos tramos |  |  |
| ball | lhts | AMARILLA | — |  |  |
| ballot | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| banana | lifeprint | ROJA | dedos abiertos o cerrados, contacto entre manos |  |  |
| band | lhts | ROJA | forma, forma en algunos tramos |  | recorrido |
| band aid | lhts | ROJA | — | Distinta: lugar. Índice y medio no tocan el dorso de la otra mano en la mitad de los instantes. |  |
| bandit | lifeprint | ROJA | forma (W), forma en algunos tramos |  |  |
| bangs | lhts | ROJA | contacto con la cara, lugar (M) |  | recorrido |
| bank | lhts | ROJA | forma | Distinta: forma. La forma con índice arriba y medio adelantado sale como dedos cruzados o un solo dedo; el puño queda como garra abierta. |  |
| banker | lhts | ROJA | forma, forma en algunos tramos |  |  |
| baptize | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| barber | lifeprint | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| barista | lhts | ROJA | forma, forma en algunos tramos |  |  |
| barn | lhts | AMARILLA | — |  |  |
| baseball | lhts | ROJA | forma, forma en algunos tramos |  |  |
| basic | lifeprint | ROJA | mano dentro del cuerpo, forma (M), tamaño del recorrido (M) | Distinta: lugar. La mano que dibuja el círculo queda metida en el cuerpo en la mitad de los instantes. |  |
| basketball | lifeprint | ROJA | forma en algunos tramos |  |  |
| bat | lhts | AMARILLA | — |  | recorrido |
| bathroom | lifeprint | AMARILLA | — |  | forma y recorrido |
| batman | lifeprint | ROJA | forma |  |  |
| battery | lhts | ROJA | lugar (M) |  |  |
| bbq | lhts | ROJA | forma en algunos tramos |  |  |
| beach | lhts | ROJA | forma, forma en algunos tramos |  |  |
| beach volleyball | lhts | ROJA | forma en algunos tramos |  |  |
| bear | lhts | ROJA | forma, forma en algunos tramos, tamaño del recorrido |  |  |
| beard | lifeprint | ROJA | forma, forma en algunos tramos, lugar (M) |  |  |
| bedroom | lhts | ROJA | forma, forma en algunos tramos |  |  |
| bee | lifeprint | ROJA | contacto con la cara (W) |  |  |
| before | lifeprint | AMARILLA | — |  |  |
| behavior | lhts | AMARILLA | — |  |  |
| believe | lhts | ROJA | forma, forma en algunos tramos |  |  |
| bell | lhts | ROJA | dedos abiertos o cerrados, forma en algunos tramos |  |  |
| belle | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| bennett | lhts | AMARILLA | — |  |  |
| berry | lhts | ROJA | contacto con la cara (W), contacto entre manos, forma, lugar (M) |  | recorrido |
| best friend | lhts | AMARILLA | — |  |  |
| bethlehem | lhts | ROJA | contacto con la cara, forma (W), forma en algunos tramos (M) |  |  |
| better | lhts | ROJA | dedos abiertos o cerrados, contacto con la cara |  |  |
| bible | lhts | ROJA | contacto con la cara (W), lugar (M) |  |  |
| bicycle | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| biden | lhts | AMARILLA | — |  |  |
| bike | lhts | ROJA | forma, forma en algunos tramos |  |  |
| biking | lhts | ROJA | forma, forma en algunos tramos |  |  |
| billion | lifeprint | AMARILLA | — |  |  |
| binder | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| binoculars | lhts | AMARILLA | — |  |  |
| biologist | lhts | ROJA | forma, forma en algunos tramos |  |  |
| biology | lhts | AMARILLA | — |  |  |
| bird | lhts | AMARILLA | — |  | recorrido |
| birthday | lhts | ROJA | desfase |  | recorrido |
| bitter | lhts | ROJA | tamaño del recorrido (M) |  |  |
| black | lhts | AMARILLA | — |  |  |
| black berry | lhts | ROJA | contacto entre manos, forma, forma en algunos tramos, lugar (M) |  |  |
| blanket | lhts | AMARILLA | — |  | recorrido |
| bleeding | lhts | ROJA | mano dentro del cuerpo (M) |  |  |
| bless | lhts | ROJA | contacto con la cara, contacto entre manos, forma, forma en algunos tramos |  |  |
| blinder | lifeprint | AMARILLA | — |  |  |
| blinders | lifeprint | AMARILLA | — |  |  |
| block | lifeprint | ROJA | contacto entre manos (W), tamaño del recorrido (M) |  |  |
| blood | lifeprint | ROJA | contacto con la cara |  |  |
| blood pressure | lhts | ROJA | forma, forma en algunos tramos |  |  |
| blouse | lhts | AMARILLA | — |  |  |
| blowtorch | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| blue | lifeprint | ROJA | forma en algunos tramos |  |  |
| bluetooth | lhts | ROJA | contacto con la cara, contacto entre manos | Distinta: lugar. La V no llega a tocar el índice de la otra mano. |  |
| board games | lhts | ROJA | forma, forma en algunos tramos | Distinta: forma. El puño con pulgar arriba sale a medio abrir; al apuntar hacia abajo el índice queda encogido. |  |
| boat | lhts | AMARILLA | — |  | forma y recorrido |
| bobsledding | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| body | lhts | ROJA | tamaño del recorrido (M) |  |  |
| body odor | lifeprint | ROJA | forma |  |  |
| boiling mad | lhts | AMARILLA | — |  | recorrido |
| bones | lhts | ROJA | forma, forma en algunos tramos |  |  |
| book | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| booth | lhts | ROJA | forma, forma en algunos tramos |  |  |
| boots | lhts | ROJA | forma, forma en algunos tramos |  |  |
| bored | lhts | ROJA | contacto con la cara (W), forma |  |  |
| boring | lhts | AMARILLA | — |  | recorrido |
| born | lifeprint | ROJA | forma |  |  |
| both | lifeprint | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| boundaries | lhts | ROJA | forma |  |  |
| bow tie | lhts | ROJA | lugar (M) |  |  |
| bowling | lhts | ROJA | forma, forma en algunos tramos |  |  |
| boxing | lhts | ROJA | contacto con la cara (W), forma |  |  |
| boy | lhts | AMARILLA | — |  |  |
| boyfriend | lhts | ROJA | contacto entre manos, forma, forma en algunos tramos |  |  |
| bra | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos (M) |  |  |
| bracelet | lifeprint | ROJA | forma (M), forma en algunos tramos (M) |  |  |
| braid | lhts | AMARILLA | — |  |  |
| brave | lhts | ROJA | forma, forma en algunos tramos |  |  |
| bread | lhts | ROJA | contacto entre manos |  |  |
| break | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| breakfast | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| breaking down sad | lhts | ROJA | contacto con la cara (W) |  |  |
| breathe | lhts | AMARILLA | — |  |  |
| brexit | lifeprint | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| brian | lhts | ROJA | forma (M) |  |  |
| bright | lhts | AMARILLA | — |  |  |
| bring | lhts | ROJA | forma, forma en algunos tramos |  |  |
| bring it | lifeprint | AMARILLA | — |  |  |
| bring it on | lifeprint | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| broccoli | lhts | ROJA | contacto con la cara, contacto entre manos |  |  |
| broil | lifeprint | AMARILLA | — |  |  |
| broke | lhts | ROJA | forma, forma en algunos tramos |  |  |
| broken | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| bronze | lhts | AMARILLA | — |  |  |
| brother | lhts | ROJA | forma en algunos tramos |  |  |
| brown | lhts | ROJA | contacto con la cara (W) |  |  |
| bruise | lifeprint | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| brunch | lhts | ROJA | forma, forma en algunos tramos |  |  |
| brush hair | lhts | ROJA | forma, forma en algunos tramos |  |  |
| brush teeth | lhts | AMARILLA | — |  |  |
| bug | lifeprint | ROJA | contacto con la cara |  |  |
| building | lhts | ROJA | contacto con la cara (W), forma |  |  |
| bull | lifeprint | ROJA | forma |  |  |
| bun | lhts | ROJA | forma, forma en algunos tramos |  |  |
| bunny | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| burn | lhts | ROJA | tamaño del recorrido |  |  |
| burrito | lhts | ROJA | contacto con la cara, contacto entre manos, forma en algunos tramos (W) |  |  |
| bus | lhts | ROJA | forma, forma en algunos tramos |  |  |
| bush | lhts | ROJA | forma (W), forma en algunos tramos |  |  |
| business | lhts | ROJA | forma |  |  |
| busy | lhts | ROJA | forma, forma en algunos tramos |  |  |
| butter | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| butterfly | lifeprint | ROJA | forma, forma en algunos tramos, tamaño del recorrido (M) |  |  |
| buttermilk | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| button | lifeprint | ROJA | forma en algunos tramos | Distinta: forma. La F solo se forma en los instantes centrales; en el primero y el quinto el círculo queda abierto. |  |
| buttons | lhts | ROJA | forma, forma en algunos tramos |  |  |
| buy | lhts | ROJA | forma, forma en algunos tramos |  |  |
| bye | lifeprint | ROJA | forma en algunos tramos |  | recorrido |
| bye disney | lhts | ROJA | forma, forma en algunos tramos |  |  |
| c | lhts | AMARILLA | — |  |  |
| cabinet | lhts | ROJA | forma |  |  |
| cafeteria | lifeprint | ROJA | dedos abiertos o cerrados, contacto con la cara (W) |  |  |
| cake | lhts | ROJA | forma, forma en algunos tramos |  |  |
| calculator | lifeprint | ROJA | tamaño del recorrido (M) |  |  |
| calculus | lifeprint | ROJA | forma en algunos tramos |  |  |
| call | lhts | ROJA | contacto entre manos, forma en algunos tramos (M) |  |  |
| calm | lhts | ROJA | forma, forma en algunos tramos |  |  |
| calm down | lhts | ROJA | forma, forma en algunos tramos |  |  |
| camel | lhts | ROJA | forma, forma en algunos tramos |  |  |
| camp | lhts | ROJA | contacto entre manos, forma, forma en algunos tramos |  |  |
| can | lifeprint | AMARILLA | — |  |  |
| candidate | lhts | ROJA | forma en algunos tramos |  |  |
| candle | lhts | ROJA | contacto con la cara (W), contacto entre manos, forma en algunos tramos |  |  |
| candy | lhts | ROJA | forma en algunos tramos |  |  |
| candy cane | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| canoeing | lhts | ROJA | forma, forma en algunos tramos |  |  |
| cant | lhts | ROJA | forma |  |  |
| cant go | lhts | ROJA | forma, forma en algunos tramos, tamaño del recorrido |  |  |
| canyon | lhts | ROJA | forma, forma en algunos tramos |  |  |
| cap | lhts | ROJA | forma, forma en algunos tramos |  |  |
| car | lifeprint | ROJA | forma |  |  |
| car dealership | lhts | ROJA | forma, forma en algunos tramos |  |  |
| caramel | lifeprint | ROJA | forma |  |  |
| card | lhts | ROJA | contacto con la cara |  |  |
| card games | lhts | ROJA | forma (M) |  |  |
| care | lhts | AMARILLA | — |  |  |
| carpenter | lhts | ROJA | forma, forma en algunos tramos |  |  |
| carrot | lifeprint | ROJA | contacto con la cara, forma en algunos tramos |  |  |
| case manager | lhts | ROJA | forma en algunos tramos |  |  |
| cash | lhts | ROJA | forma |  |  |
| cashier | lhts | AMARILLA | — |  |  |
| cast | lhts | ROJA | forma, forma en algunos tramos |  |  |
| cat | lhts | ROJA | forma en algunos tramos |  |  |
| catch | lhts | ROJA | contacto con la cara (W) |  |  |
| category daily essentials | lhts | ROJA | forma, forma en algunos tramos |  |  |
| caucasian | lhts | ROJA | contacto con la cara, forma en algunos tramos |  |  |
| celebrate | lhts | ROJA | dedos abiertos o cerrados |  |  |
| cell phone | lhts | ROJA | forma, forma en algunos tramos |  |  |
| cemetery | lhts | ROJA | forma en algunos tramos |  |  |
| censor | lifeprint | ROJA | contacto con la cara (W), forma (W), forma en algunos tramos |  |  |
| cents | lhts | ROJA | forma en algunos tramos |  |  |
| cereal | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| certificate | lhts | AMARILLA | — |  |  |
| chair | lhts | ROJA | forma, forma en algunos tramos |  |  |
| change | lifeprint | ROJA | dedos abiertos o cerrados, contacto entre manos, forma, forma en algunos tramos (W), tamaño del recorrido (M) |  |  |
| change clothes | lhts | ROJA | forma, forma en algunos tramos |  |  |
| character | lhts | ROJA | forma en algunos tramos (M) |  |  |
| chase | lhts | ROJA | forma |  |  |
| chat | lhts | ROJA | forma en algunos tramos |  |  |
| cheap | lhts | ROJA | mano dentro del cuerpo |  |  |
| cheat | lifeprint | ROJA | contacto entre manos, forma, forma en algunos tramos |  |  |
| check | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos, lugar (M) |  |  |
| check off | lifeprint | ROJA | dedos abiertos o cerrados, forma |  |  |
| cheer | lhts | AMARILLA | — |  |  |
| cheerful | lhts | AMARILLA | — |  |  |
| cheerleader | lhts | AMARILLA | — |  |  |
| cheese | lhts | ROJA | forma en algunos tramos |  |  |
| cheesecake | lifeprint | ROJA | dedos abiertos o cerrados |  |  |
| chef | lhts | ROJA | forma, forma en algunos tramos |  |  |
| chemist | lhts | ROJA | forma, forma en algunos tramos |  |  |
| chemistry | lhts | AMARILLA | — |  |  |
| cherish | lhts | ROJA | contacto con la cara, forma |  |  |
| cherry | lhts | ROJA | forma, forma en algunos tramos (W), lugar (M) |  | recorrido |
| chicken | lifeprint | ROJA | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| child | lhts | ROJA | forma (W), forma en algunos tramos |  |  |
| children | lhts | ROJA | forma, forma en algunos tramos |  |  |
| chimney | lhts | ROJA | contacto con la cara |  |  |
| chips | lhts | ROJA | forma, forma en algunos tramos | Distinta: forma. La C sale con los dedos rectos y la S como garra. El último instante ya es de la seña siguiente. |  |
| chiropractor | lhts | ROJA | forma, forma en algunos tramos |  |  |
| chocolate | lhts | ROJA | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| choices | lhts | AMARILLA | — |  |  |
| choir | lhts | AMARILLA | — |  |  |
| christmas | lifeprint | ROJA | dedos abiertos o cerrados |  |  |
| christmas card | lhts | ROJA | contacto con la cara |  |  |
| christmas eve | lhts | AMARILLA | — |  |  |
| christmas stockings | lhts | ROJA | forma, forma en algunos tramos |  |  |
| chubby | lhts | ROJA | forma en algunos tramos (W) |  | recorrido |
| church | lhts | ROJA | contacto con la cara, forma en algunos tramos |  |  |
| cinderella | lhts | AMARILLA | — |  |  |
| cinnamon | lhts | ROJA | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| cite | lifeprint | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| citizen | lhts | AMARILLA | — |  |  |
| clam | lifeprint | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| class | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| clean | lhts | AMARILLA | — |  |  |
| clinic | lhts | ROJA | forma |  |  |
| clinton | lhts | AMARILLA | — |  |  |
| clipboard | lifeprint | ROJA | dedos abiertos o cerrados, contacto entre manos, forma, forma en algunos tramos |  |  |
| closet | lhts | ROJA | contacto con la cara |  |  |
| closing signals | lhts | ROJA | forma, forma en algunos tramos |  |  |
| closing thoughts | lhts | ROJA | contacto con la cara, contacto entre manos, forma, forma en algunos tramos (M) |  |  |
| clothes | lhts | ROJA | forma, forma en algunos tramos |  |  |
| clothing store | lhts | ROJA | forma, forma en algunos tramos |  |  |
| cloud | lifeprint | ROJA | forma en algunos tramos (M) |  |  |
| clouds | lhts | AMARILLA | — |  |  |
| coach | lhts | ROJA | forma, forma en algunos tramos |  |  |
| coast guard | lhts | ROJA | forma, forma en algunos tramos |  |  |
| coat | lhts | ROJA | mano dentro del cuerpo |  |  |
| cobra | lhts | ROJA | forma, forma en algunos tramos |  |  |
| coffee | lhts | ROJA | forma, lugar (M) |  |  |
| coffee shop | lhts | ROJA | forma, forma en algunos tramos |  |  |
| coke | lhts | AMARILLA | — |  |  |
| cold | lhts | AMARILLA | — |  |  |
| collar | lifeprint | ROJA | forma |  |  |
| collect | lhts | ROJA | forma en algunos tramos |  |  |
| college | lhts | ROJA | contacto con la cara |  |  |
| color | lhts | ROJA | dedos abiertos o cerrados, mano dentro del cuerpo (M) |  |  |
| columbus day | lhts | AMARILLA | — |  |  |
| comb | lhts | ROJA | dedos abiertos o cerrados, forma |  |  |
| come | lifeprint | ROJA | forma (W) |  |  |
| come again | lhts | ROJA | forma, forma en algunos tramos |  |  |
| come here | lhts | ROJA | contacto con la cara (W), forma en algunos tramos |  |  |
| come here please | lhts | ROJA | forma, forma en algunos tramos |  |  |
| comfort | lhts | ROJA | forma, forma en algunos tramos |  |  |
| comfortable | lhts | ROJA | forma, forma en algunos tramos |  |  |
| communicating without shouting | lhts | ROJA | forma, forma en algunos tramos |  |  |
| communion | lhts | ROJA | contacto con la cara (W), forma en algunos tramos |  |  |
| community | lhts | ROJA | contacto con la cara, contacto entre manos |  |  |
| complain | lhts | ROJA | forma, forma en algunos tramos |  |  |
| computer | lifeprint | ROJA | forma, forma en algunos tramos (W) |  |  |
| computer programmer | lhts | ROJA | forma, forma en algunos tramos |  |  |
| concussion | lhts | AMARILLA | — |  |  |
| confidential | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| conflict | lhts | ROJA | tamaño del recorrido |  |  |
| confused | lhts | ROJA | forma, forma en algunos tramos |  |  |
| congratulations | lhts | ROJA | dedos abiertos o cerrados, forma |  |  |
| congress | lhts | AMARILLA | — |  |  |
| connect | lhts | ROJA | contacto entre manos, forma, forma en algunos tramos |  |  |
| conquer | lhts | ROJA | forma, forma en algunos tramos |  |  |
| considerate | lhts | ROJA | forma, forma en algunos tramos |  | recorrido |
| construction worker | lhts | ROJA | forma, forma en algunos tramos |  |  |
| contact | lhts | ROJA | contacto con la cara |  |  |
| contractor | lhts | ROJA | forma, forma en algunos tramos |  |  |
| cook | lhts | ROJA | tamaño del recorrido |  |  |
| cookie | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos, tamaño del recorrido (M) |  |  |
| cookies | lhts | ROJA | forma, forma en algunos tramos |  |  |
| cool | lhts | AMARILLA | — |  |  |
| cooperate | lhts | ROJA | contacto entre manos, forma en algunos tramos (W) |  |  |
| corn | lifeprint | ROJA | contacto con la cara (W), forma |  |  |
| corn maze | lhts | AMARILLA | — |  |  |
| corna | lifeprint | AMARILLA | — |  |  |
| cost | lhts | ROJA | mano dentro del cuerpo, forma, forma en algunos tramos |  |  |
| cotton | lhts | ROJA | forma, forma en algunos tramos |  |  |
| cough | lifeprint | ROJA | forma en algunos tramos |  |  |
| council | lhts | AMARILLA | — |  |  |
| counsel | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| counselor | lhts | ROJA | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| country | lhts | AMARILLA | — |  |  |
| cousin | lhts | AMARILLA | — |  |  |
| covid | lifeprint | AMARILLA | — |  |  |
| cow | lhts | ROJA | forma, forma en algunos tramos |  |  |
| cpc | lifeprint | AMARILLA | — |  |  |
| crab | lhts | ROJA | dedos abiertos o cerrados |  |  |
| crackers | lifeprint | ROJA | mano dentro del cuerpo, forma, forma en algunos tramos |  |  |
| crayon | lifeprint | ROJA | dedos abiertos o cerrados, contacto con la cara, forma en algunos tramos |  |  |
| crayons | lhts | ROJA | contacto con la cara (W), forma, forma en algunos tramos (W) |  |  |
| cream | lifeprint | ROJA | mano dentro del cuerpo, forma, forma en algunos tramos |  |  |
| creative | lhts | AMARILLA | — |  |  |
| credit | lhts | ROJA | forma, forma en algunos tramos |  |  |
| credit card | lhts | ROJA | forma, forma en algunos tramos |  |  |
| creepy creatures | lhts | AMARILLA | — |  |  |
| crib | lhts | ROJA | mano dentro del cuerpo |  |  |
| cricket | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| crochet | lhts | AMARILLA | — |  |  |
| crocodile | lhts | ROJA | forma en algunos tramos |  |  |
| cross | lhts | AMARILLA | — |  |  |
| cross country | lhts | ROJA | contacto entre manos (M) |  |  |
| cross country skiing | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| crucify | lhts | AMARILLA | — |  |  |
| cruise | lhts | AMARILLA | — |  |  |
| cry | lhts | AMARILLA | — |  |  |
| cuba | lifeprint | ROJA | lugar (M) |  |  |
| cubicle | lifeprint | ROJA | contacto con la cara, contacto entre manos |  |  |
| cucumber | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| curious | lhts | ROJA | lugar |  | recorrido |
| curling | lhts | ROJA | forma, forma en algunos tramos |  |  |
| curly hair | lhts | ROJA | forma |  |  |
| current | lhts | ROJA | forma, forma en algunos tramos, lugar (M) |  |  |
| cut | lifeprint | ROJA | contacto entre manos, forma (W), forma en algunos tramos |  |  |
| cut hands | lhts | ROJA | contacto con la cara |  |  |
| cute | lhts | ROJA | contacto con la cara, lugar (M) |  |  |
| d | lhts | ROJA | contacto con la cara, contacto entre manos, forma en algunos tramos |  |  |
| dad | lhts | AMARILLA | — |  | recorrido |
| daisy duck | lhts | ROJA | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| dance | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| danger | lhts | ROJA | forma, forma en algunos tramos |  |  |
| dark | lhts | ROJA | contacto con la cara, forma (M) |  |  |
| database | lhts | ROJA | forma, forma en algunos tramos |  |  |
| date | lhts | ROJA | dedos abiertos o cerrados, forma en algunos tramos |  |  |
| dates | lhts | ROJA | forma, forma en algunos tramos |  |  |
| dating | lhts | ROJA | dedos abiertos o cerrados, contacto con la cara, forma en algunos tramos (W) |  |  |
| daughter | lhts | ROJA | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| day | lhts | ROJA | forma en algunos tramos (M) |  |  |
| days | lhts | ROJA | forma, forma en algunos tramos |  |  |
| deaf | lhts | ROJA | contacto con la cara (W), forma en algunos tramos |  |  |
| death | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| debate | lhts | ROJA | contacto entre manos, forma (W), forma en algunos tramos |  |  |
| debit card | lhts | ROJA | forma, forma en algunos tramos |  |  |
| debt | lhts | ROJA | forma, forma en algunos tramos |  |  |
| december | lhts | AMARILLA | — |  | recorrido |
| decimals | lhts | AMARILLA | — |  |  |
| decorate | lifeprint | ROJA | contacto entre manos, forma, forma en algunos tramos |  |  |
| deep | lhts | ROJA | forma, forma en algunos tramos |  |  |
| deer | lifeprint | AMARILLA | — | Misma seña. El pulgar entra en el pelo en vez de apoyarse en la sien. |  |
| defense | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| delicious | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| delivery driver | lhts | ROJA | forma, forma en algunos tramos |  |  |
| democrat | lhts | AMARILLA | — |  |  |
| dental assistant | lhts | AMARILLA | — |  |  |
| dentist | lhts | ROJA | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| deploy | lhts | ROJA | forma, forma en algunos tramos |  |  |
| deposit | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos, tamaño del recorrido (M) |  |  |
| depression | lhts | ROJA | contacto con la cara |  |  |
| desert | lhts | ROJA | forma, forma en algunos tramos |  |  |
| designer | lhts | ROJA | contacto con la cara (W) |  |  |
| dessert | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| devil | lhts | AMARILLA | — |  |  |
| diaper | lifeprint | ROJA | forma, forma en algunos tramos |  | recorrido |
| diapers | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| diet | lifeprint | ROJA | dedos abiertos o cerrados, contacto con la cara, forma |  |  |
| digress | lifeprint | ROJA | forma, forma en algunos tramos (W) |  |  |
| dinner | lifeprint | ROJA | lugar (M) |  |  |
| dinosaur | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| diploma | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| director | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos, tamaño del recorrido (M) |  |  |
| dirty | lifeprint | ROJA | lugar (M) |  |  |
| disagree | lhts | ROJA | forma |  |  |
| disappoint | lhts | ROJA | contacto con la cara |  |  |
| disaster | lhts | ROJA | forma (W), forma en algunos tramos |  |  |
| discharge | lhts | ROJA | contacto entre manos, forma, forma en algunos tramos |  |  |
| disgusted | lhts | AMARILLA | — |  |  |
| dishes | lhts | AMARILLA | — |  |  |
| disney | lhts | ROJA | contacto con la cara, forma en algunos tramos |  |  |
| divide | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| diving | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos, lugar (M) |  |  |
| divorce | lhts | ROJA | contacto con la cara, forma en algunos tramos |  |  |
| divorced | lhts | ROJA | contacto con la cara, forma en algunos tramos |  |  |
| diwali | lhts | AMARILLA | — |  |  |
| dizzy | lhts | ROJA | contacto con la cara |  |  |
| doctor | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| doctors office | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| dog | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| doll | lhts | AMARILLA | — |  | recorrido |
| dollar | lhts | ROJA | forma |  |  |
| dollars | lhts | ROJA | dedos abiertos o cerrados, contacto entre manos, forma, forma en algunos tramos |  |  |
| dolphin | lhts | ROJA | dedos abiertos o cerrados, forma (W), forma en algunos tramos (W) |  |  |
| domino's | lifeprint | AMARILLA | — |  |  |
| donkey | lhts | ROJA | tamaño del recorrido | Los dedos se curvan en vez de doblarse en los nudillos, pero es la misma seña. |  |
| door | lhts | ROJA | contacto con la cara (W) |  |  |
| dozen | lifeprint | ROJA | dedos abiertos o cerrados, forma |  |  |
| dr pepper | lhts | ROJA | forma, forma en algunos tramos |  |  |
| dragonfly | lifeprint | ROJA | forma |  |  |
| draw | lhts | ROJA | forma |  |  |
| dress | lhts | ROJA | forma, forma en algunos tramos |  |  |
| drink | lhts | AMARILLA | — |  |  |
| drive | lifeprint | ROJA | forma |  |  |
| drop | lifeprint | AMARILLA | — |  |  |
| drug | lhts | ROJA | forma en algunos tramos |  |  |
| dry | lifeprint | ROJA | dedos abiertos o cerrados, forma |  |  |
| duck | lhts | ROJA | forma, forma en algunos tramos | Distinta: forma. El pico nunca se cierra: índice y medio no llegan al pulgar. | recorrido |
| duty | lhts | ROJA | dedos abiertos o cerrados |  |  |
| e | lhts | AMARILLA | — |  |  |
| each | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| ear | lifeprint | AMARILLA | — |  | nada medible |
| ear piercing | lhts | ROJA | forma (W), forma en algunos tramos |  |  |
| early | lifeprint | ROJA | forma, forma en algunos tramos (M) |  |  |
| earn | lhts | ROJA | forma, forma en algunos tramos |  |  |
| earring | lhts | AMARILLA | — |  |  |
| ears | lhts | ROJA | forma |  | recorrido |
| earth | lhts | ROJA | forma en algunos tramos (W) |  |  |
| earthquake | lhts | ROJA | forma, forma en algunos tramos |  |  |
| easter | lhts | ROJA | forma en algunos tramos (W) |  |  |
| eat | lifeprint | ROJA | contacto con la cara (W), forma, forma en algunos tramos, lugar (M) |  |  |
| eat breakfast | lhts | ROJA | contacto con la cara, forma (W), forma en algunos tramos |  |  |
| eat dinner | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| eat food | lhts | ROJA | dedos abiertos o cerrados, forma |  |  |
| eat lunch | lhts | ROJA | contacto con la cara |  |  |
| ebola | lifeprint | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| economics | lhts | ROJA | forma, forma en algunos tramos |  |  |
| economist | lhts | ROJA | forma, forma en algunos tramos |  |  |
| editor | lhts | AMARILLA | — |  | recorrido |
| egg | lhts | ROJA | contacto con la cara, contacto entre manos, forma, forma en algunos tramos, tamaño del recorrido (M) |  |  |
| egypt | lifeprint | AMARILLA | — |  |  |
| eight | lhts | AMARILLA | — |  |  |
| eight dollars | lifeprint | ROJA | forma en algunos tramos |  |  |
| eighteen | lhts | ROJA | forma, forma en algunos tramos |  |  |
| election | lhts | ROJA | forma, forma en algunos tramos |  |  |
| electrician | lhts | ROJA | forma, forma en algunos tramos |  |  |
| electronic payment | lhts | ROJA | contacto entre manos (W), forma, forma en algunos tramos |  |  |
| elementary | lhts | ROJA | lugar (M) |  |  |
| elephant | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| elevator | lhts | ROJA | forma en algunos tramos |  |  |
| eleven | lhts | AMARILLA | — |  |  |
| elf | lhts | ROJA | forma, forma en algunos tramos |  |  |
| email | lhts | ROJA | contacto con la cara, forma en algunos tramos |  |  |
| embarrassed | lhts | ROJA | forma en algunos tramos |  |  |
| emergency | lhts | ROJA | forma en algunos tramos |  |  |
| emotional | lhts | ROJA | forma en algunos tramos |  |  |
| emotions | lifeprint | AMARILLA | — |  |  |
| emt | lhts | ROJA | forma |  | recorrido |
| engaged | lhts | AMARILLA | — |  |  |
| engineer | lhts | ROJA | forma, forma en algunos tramos |  |  |
| engineering | lhts | AMARILLA | — |  |  |
| england | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| english | lhts | ROJA | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| enlist | lhts | ROJA | contacto entre manos, forma (M) |  |  |
| entrance | lhts | ROJA | forma, forma en algunos tramos |  |  |
| entrepreneur | lhts | ROJA | forma, forma en algunos tramos |  |  |
| environment | lhts | ROJA | contacto con la cara, forma en algunos tramos |  |  |
| equal | lhts | ROJA | contacto con la cara, forma |  |  |
| equality | lhts | ROJA | forma |  |  |
| equation | lhts | ROJA | forma, forma en algunos tramos |  |  |
| er | lhts | AMARILLA | — |  |  |
| eraser | lhts | ROJA | forma, forma en algunos tramos |  |  |
| errands | lhts | ROJA | forma, forma en algunos tramos |  |  |
| ethnicity | lhts | ROJA | contacto con la cara (W), forma |  |  |
| europe | lifeprint | AMARILLA | — |  |  |
| evacuate | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| every afternoon | lhts | ROJA | forma, forma en algunos tramos |  |  |
| every day | lhts | ROJA | contacto con la cara (W) |  |  |
| every monday | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| every month | lhts | ROJA | contacto con la cara, forma en algunos tramos |  |  |
| every morning | lhts | ROJA | forma (W) |  |  |
| every night | lhts | ROJA | forma, forma en algunos tramos |  |  |
| every week | lhts | ROJA | forma, forma en algunos tramos |  |  |
| every year | lhts | ROJA | tamaño del recorrido (M) |  |  |
| example | lifeprint | ROJA | forma (W), forma en algunos tramos |  |  |
| exchange | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| excited | lhts | ROJA | dedos abiertos o cerrados |  |  |
| excuse me | lhts | ROJA | contacto entre manos, forma en algunos tramos |  |  |
| exercise | lhts | ROJA | forma (W) |  |  |
| exhausted | lhts | ROJA | forma, forma en algunos tramos |  |  |
| exit | lhts | ROJA | forma, forma en algunos tramos |  |  |
| expensive | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| expire | lhts | ROJA | contacto con la cara (W) |  |  |
| explain | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos, lugar (M) |  |  |
| expression intensity | lhts | ROJA | forma, forma en algunos tramos |  |  |
| extension cord | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| eye contact | lhts | ROJA | forma, forma en algunos tramos |  |  |
| eyes | lhts | AMARILLA | — |  |  |
| eyeth | lifeprint | AMARILLA | — |  |  |
| f | lhts | AMARILLA | — |  |  |
| fabric | lhts | ROJA | forma, forma en algunos tramos |  |  |
| face | lhts | ROJA | forma, forma en algunos tramos |  |  |
| facebook | lhts | AMARILLA | — |  |  |
| facial expression | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| facial tissue paper | lhts | ROJA | forma en algunos tramos |  |  |
| fact | lhts | ROJA | forma, forma en algunos tramos |  |  |
| fair | lhts | ROJA | forma, forma en algunos tramos |  |  |
| faith | lhts | ROJA | forma, forma en algunos tramos |  |  |
| fall | lhts | AMARILLA | — |  |  |
| fall intensive | lhts | AMARILLA | — |  |  |
| family | lhts | ROJA | contacto con la cara, contacto entre manos, forma (M) |  |  |
| far | lhts | ROJA | forma en algunos tramos |  |  |
| farmer | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| fast | lhts | ROJA | forma en algunos tramos |  |  |
| fast food | lhts | ROJA | contacto con la cara, forma, tamaño del recorrido (M) |  |  |
| fasting | lifeprint | ROJA | contacto con la cara (W) |  |  |
| father | lifeprint | AMARILLA | — |  |  |
| fathers day | lhts | ROJA | forma en algunos tramos (M) |  |  |
| favorite | lhts | ROJA | contacto con la cara, tamaño del recorrido |  |  |
| fear | lhts | ROJA | forma en algunos tramos (M) |  |  |
| feast | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| february | lhts | AMARILLA | — |  | recorrido |
| federal | lhts | ROJA | forma, forma en algunos tramos |  |  |
| fee | lhts | ROJA | forma, forma en algunos tramos, mano dentro del cuerpo (M) |  |  |
| feed | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos, tamaño del recorrido (M) |  |  |
| feel | lhts | ROJA | lugar (M) |  |  |
| feelings | lhts | ROJA | dedos abiertos o cerrados |  |  |
| feet | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| fencing | lhts | ROJA | dedos abiertos o cerrados, forma |  |  |
| ferry | lhts | ROJA | forma, forma en algunos tramos, tamaño del recorrido |  |  |
| fever | lhts | ROJA | contacto con la cara (M), lugar (M) |  |  |
| fiction | lhts | AMARILLA | — |  |  |
| field | lhts | ROJA | forma, forma en algunos tramos |  |  |
| fifteen | lhts | AMARILLA | — |  |  |
| fifteen dollars | lifeprint | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| fifty five | lifeprint | ROJA | forma en algunos tramos |  |  |
| figure skating | lhts | ROJA | forma, forma en algunos tramos |  |  |
| filipino | lifeprint | AMARILLA | — |  |  |
| find | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| fine | lhts | AMARILLA | — |  |  |
| finish | lifeprint | ROJA | forma (W), forma en algunos tramos |  |  |
| finish touch | lhts | ROJA | forma en algunos tramos |  | recorrido |
| fire | lifeprint | AMARILLA | — |  |  |
| fire station | lhts | AMARILLA | — |  |  |
| firefighter | lifeprint | AMARILLA | — |  |  |
| fireman | lhts | ROJA | lugar (M) |  |  |
| fireworks | lhts | ROJA | forma en algunos tramos |  |  |
| first | lifeprint | ROJA | dedos abiertos o cerrados, forma en algunos tramos |  |  |
| fish | lhts | ROJA | forma, forma en algunos tramos |  |  |
| fisherman | lhts | ROJA | forma, forma en algunos tramos |  |  |
| fishing | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| fit | lhts | ROJA | contacto con la cara, forma en algunos tramos |  |  |
| five | lhts | ROJA | forma |  |  |
| flag | lhts | ROJA | forma en algunos tramos (W) |  |  |
| flag day | lhts | ROJA | dedos abiertos o cerrados |  |  |
| flamingo | lhts | ROJA | contacto con la cara |  |  |
| flashlight | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| flight attendant | lhts | ROJA | forma, forma en algunos tramos |  |  |
| flirt | lhts | ROJA | contacto con la cara |  |  |
| flood | lhts | ROJA | forma, forma en algunos tramos |  |  |
| floor | lhts | ROJA | forma, forma en algunos tramos |  |  |
| florist | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos | Distinta: forma, lugar. Las manos planas salen con dedos abiertos en distintas direcciones, y la mano no llega a la nariz. |  |
| flower | lhts | ROJA | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| flower arrangement | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| flower shop | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| flowers | lhts | ROJA | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| flu | lhts | ROJA | forma, forma en algunos tramos |  |  |
| fly | lhts | ROJA | forma, forma en algunos tramos |  |  |
| focus | lhts | AMARILLA | — |  | recorrido |
| folder | lhts | ROJA | forma |  |  |
| follow | lhts | AMARILLA | — |  |  |
| food | lhts | ROJA | contacto con la cara (W), forma, forma en algunos tramos |  | recorrido |
| food bank | lhts | ROJA | contacto entre manos, forma, forma en algunos tramos |  |  |
| football | lhts | ROJA | lugar (M) |  |  |
| for | lifeprint | ROJA | forma en algunos tramos |  |  |
| forest | lhts | ROJA | mano dentro del cuerpo |  |  |
| forget | lhts | AMARILLA | — |  |  |
| forgetful | lhts | ROJA | forma, forma en algunos tramos |  |  |
| forgive | lhts | ROJA | contacto entre manos, forma, forma en algunos tramos |  |  |
| forty | lhts | ROJA | forma en algunos tramos |  |  |
| fossil | lifeprint | ROJA | forma en algunos tramos, mano dentro del cuerpo (M) |  |  |
| foster | lhts | ROJA | forma, forma en algunos tramos, lugar (M) |  |  |
| four | lhts | AMARILLA | — |  |  |
| four dollars | lifeprint | AMARILLA | — |  |  |
| fourteen | lhts | ROJA | forma |  |  |
| fox | lhts | ROJA | forma en algunos tramos |  |  |
| foyer | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  | recorrido |
| fractions | lhts | ROJA | forma |  |  |
| frankenstein | lhts | ROJA | forma en algunos tramos |  |  |
| freak out | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| freckles | lhts | ROJA | contacto con la cara, forma |  |  |
| free | lhts | AMARILLA | — |  |  |
| freedom | lhts | ROJA | forma en algunos tramos (M) |  | recorrido |
| freeze | lhts | AMARILLA | — |  |  |
| french food | lhts | AMARILLA | — |  |  |
| french fries | lhts | ROJA | forma, forma en algunos tramos |  |  |
| freshman | lhts | ROJA | contacto con la cara, contacto entre manos |  |  |
| friday | lhts | AMARILLA | — |  |  |
| friend | lhts | ROJA | forma, forma en algunos tramos |  | recorrido |
| friendly | lhts | ROJA | contacto con la cara |  |  |
| friends | lhts | AMARILLA | — |  |  |
| frog | lhts | ROJA | forma, forma en algunos tramos, lugar |  | recorrido |
| from | lhts | ROJA | forma, forma en algunos tramos |  |  |
| front yard | lhts | ROJA | forma, forma en algunos tramos |  |  |
| fruit | lifeprint | ROJA | contacto con la cara, forma en algunos tramos, forma (M) |  |  |
| frustrated | lhts | ROJA | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| full | lhts | AMARILLA | — |  | recorrido |
| fun | lifeprint | ROJA | dedos abiertos o cerrados, contacto entre manos |  |  |
| fun facts | lhts | ROJA | forma, forma en algunos tramos |  |  |
| funny | lhts | ROJA | forma, forma en algunos tramos |  |  |
| future | lhts | AMARILLA | — |  |  |
| g | lhts | ROJA | forma, forma en algunos tramos |  |  |
| game | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| game room | lhts | ROJA | forma, forma en algunos tramos |  |  |
| games | lhts | ROJA | forma en algunos tramos |  |  |
| garage | lhts | ROJA | dedos abiertos o cerrados |  |  |
| gardening | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| garlic | lifeprint | AMARILLA | — |  |  |
| gas station | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| generous | lhts | ROJA | forma, forma en algunos tramos |  |  |
| geography | lhts | ROJA | forma en algunos tramos, lugar (M) |  |  |
| geometry | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| germany | lifeprint | ROJA | forma |  |  |
| get dressed | lhts | ROJA | forma (W) |  |  |
| get ready | lhts | AMARILLA | — |  |  |
| get together | lhts | AMARILLA | — |  |  |
| get up | lhts | ROJA | forma, forma en algunos tramos |  |  |
| getaway | lhts | ROJA | forma en algunos tramos |  |  |
| getting someones attention | lhts | AMARILLA | — |  |  |
| geyser | lifeprint | ROJA | forma, forma en algunos tramos (M) |  |  |
| ghost | lhts | ROJA | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| gift | lhts | ROJA | dedos abiertos o cerrados, contacto con la cara, forma, forma en algunos tramos |  |  |
| gift shop | lhts | ROJA | forma, forma en algunos tramos |  |  |
| gifts | lhts | ROJA | forma, forma en algunos tramos |  |  |
| gingerbread | lhts | AMARILLA | — |  |  |
| giraffe | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| girl | lhts | ROJA | forma, forma en algunos tramos |  |  |
| girlfriend | lhts | ROJA | contacto entre manos, forma, forma en algunos tramos |  |  |
| give | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| glass | lhts | ROJA | contacto con la cara, forma |  |  |
| glasses | lifeprint | ROJA | forma |  |  |
| glory | lhts | AMARILLA | — |  |  |
| gloves | lhts | ROJA | forma, forma en algunos tramos |  |  |
| glue | lhts | ROJA | forma (W) |  |  |
| go | lifeprint | ROJA | forma |  |  |
| goal | lhts | ROJA | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| goat | lifeprint | ROJA | contacto con la cara, forma (M), lugar (M) |  |  |
| goatee | lhts | ROJA | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| god | lhts | ROJA | forma, forma en algunos tramos |  |  |
| god bless america | lhts | ROJA | contacto con la cara, forma en algunos tramos |  |  |
| gold | lifeprint | ROJA | dedos abiertos o cerrados |  |  |
| golf | lifeprint | ROJA | contacto entre manos, forma, forma en algunos tramos |  |  |
| good | lifeprint | ROJA | contacto con la cara |  |  |
| good afternoon | lhts | ROJA | contacto con la cara, forma |  |  |
| good bye | lhts | AMARILLA | — |  |  |
| good friday | lhts | ROJA | contacto con la cara |  |  |
| good morning | lhts | ROJA | forma, forma en algunos tramos |  |  |
| good night | lhts | ROJA | contacto con la cara, forma |  |  |
| goodbye | lhts | ROJA | tamaño del recorrido (W) |  |  |
| goofy | lhts | ROJA | forma, forma en algunos tramos |  |  |
| google | lhts | ROJA | contacto con la cara |  |  |
| goose | lifeprint | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| gorilla | lhts | AMARILLA | — |  |  |
| government | lhts | AMARILLA | — |  |  |
| grace | lhts | AMARILLA | — |  |  |
| graduate | lhts | ROJA | forma, forma en algunos tramos, tamaño del recorrido (M) |  |  |
| graduation cap | lhts | ROJA | forma, forma en algunos tramos |  |  |
| graduation gown | lhts | ROJA | forma, forma en algunos tramos | Distinta: forma. Con el índice estirado, los otros tres dedos quedan casi igual de abiertos. |  |
| graduation tassel | lhts | AMARILLA | — |  |  |
| gram | lifeprint | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| grandchildren | lhts | ROJA | forma, forma en algunos tramos |  |  |
| granddaughter | lhts | ROJA | contacto con la cara, forma en algunos tramos (W), forma (M) |  |  |
| grandfather | lhts | AMARILLA | — |  |  |
| grandma | lhts | ROJA | contacto con la cara (W) |  |  |
| grandmother | lhts | AMARILLA | — |  |  |
| grandpa | lhts | AMARILLA | — |  |  |
| grandparents day | lhts | AMARILLA | — |  |  |
| grandson | lhts | ROJA | forma, forma en algunos tramos |  |  |
| grapes | lhts | ROJA | contacto con la cara (W), lugar (M) |  |  |
| grass | lhts | ROJA | contacto con la cara, lugar (M) |  |  |
| grateful | lhts | ROJA | contacto con la cara, tamaño del recorrido (M) |  |  |
| grave | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| gravy | lhts | ROJA | dedos abiertos o cerrados |  |  |
| gray | lhts | ROJA | contacto entre manos |  |  |
| greasy | lhts | AMARILLA | — |  |  |
| great | lifeprint | ROJA | forma en algunos tramos |  |  |
| great grandma | lifeprint | ROJA | contacto con la cara |  |  |
| great grandpa | lifeprint | AMARILLA | — |  |  |
| greater than | lhts | ROJA | contacto entre manos |  |  |
| greece | lifeprint | ROJA | contacto entre manos |  |  |
| green | lifeprint | ROJA | forma |  |  |
| grey | lhts | ROJA | contacto entre manos, tamaño del recorrido |  |  |
| grief | lhts | ROJA | forma, forma en algunos tramos |  |  |
| grocery store | lhts | ROJA | forma, forma en algunos tramos |  |  |
| gross | lhts | AMARILLA | — |  |  |
| grouchy | lhts | ROJA | contacto con la cara, forma |  |  |
| group rates | lhts | ROJA | forma, forma en algunos tramos |  |  |
| grow up | lifeprint | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| growth | lhts | ROJA | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| guide | lhts | ROJA | dedos abiertos o cerrados, contacto entre manos |  |  |
| guilty | lhts | AMARILLA | — |  | recorrido |
| gullible | lhts | ROJA | forma, forma en algunos tramos |  |  |
| gum | lhts | ROJA | contacto con la cara, tamaño del recorrido (M) |  |  |
| gym | lhts | ROJA | forma, forma en algunos tramos |  |  |
| gymnastics | lhts | ROJA | contacto con la cara |  |  |
| h | lhts | ROJA | forma |  |  |
| habit | lhts | ROJA | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| hail | lhts | ROJA | forma en algunos tramos |  |  |
| hair | lifeprint | AMARILLA | — |  |  |
| hair dryer | lifeprint | ROJA | forma |  |  |
| half | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| halftime | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| halftime show | lhts | ROJA | forma, forma en algunos tramos |  |  |
| hallelujah | lhts | AMARILLA | — |  |  |
| halloween | lhts | ROJA | contacto con la cara |  |  |
| hallway | lhts | AMARILLA | — |  |  |
| hamburger | lhts | ROJA | forma, forma en algunos tramos |  |  |
| hamster | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| handsome | lifeprint | AMARILLA | — |  |  |
| hang out | lhts | ROJA | forma, forma en algunos tramos |  |  |
| hanukkah | lhts | ROJA | contacto con la cara, contacto entre manos |  |  |
| happy | lifeprint | AMARILLA | — |  |  |
| happy birthday song | lhts | ROJA | forma, forma en algunos tramos |  |  |
| happy easter | lhts | ROJA | forma, forma en algunos tramos |  |  |
| happy independence day | lhts | AMARILLA | — |  |  |
| happy mothers day | lhts | AMARILLA | — |  |  |
| happy new year | lhts | ROJA | forma, forma en algunos tramos (M) |  |  |
| happy valentines day | lhts | ROJA | forma, forma en algunos tramos |  |  |
| hard | lhts | ROJA | forma |  |  |
| hard nosed | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| harp | lifeprint | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| hashtag | lhts | ROJA | forma (W) |  | recorrido |
| hat | lhts | AMARILLA | — |  |  |
| haunted house | lhts | ROJA | forma, forma en algunos tramos |  |  |
| have | lifeprint | ROJA | dedos abiertos o cerrados, forma en algunos tramos |  |  |
| hawaii | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| head | lhts | AMARILLA | — |  |  |
| heal | lhts | AMARILLA | — |  | recorrido |
| health | lhts | AMARILLA | — |  |  |
| healthy | lhts | AMARILLA | — |  |  |
| hearing | lhts | ROJA | contacto con la cara, forma |  |  |
| hearing aid | lhts | ROJA | forma |  |  |
| heart | lhts | ROJA | lugar (M) |  |  |
| heaven | lhts | ROJA | forma, forma en algunos tramos |  |  |
| hedgehog | lhts | AMARILLA | — |  |  |
| helicopter | lifeprint | AMARILLA | — |  |  |
| hell | lifeprint | ROJA | forma, forma en algunos tramos (M) |  |  |
| hello | lhts | AMARILLA | — |  |  |
| help | lifeprint | AMARILLA | — |  |  |
| helpful | lhts | ROJA | forma, forma en algunos tramos |  |  |
| hey santa | lhts | ROJA | forma, forma en algunos tramos |  |  |
| hi | lhts | AMARILLA | — |  |  |
| hide | lifeprint | ROJA | forma en algunos tramos |  |  |
| high | lhts | AMARILLA | — |  |  |
| high heels | lhts | ROJA | forma, forma en algunos tramos |  |  |
| high school | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| highlighter | lhts | ROJA | forma, forma en algunos tramos |  |  |
| highway | lhts | ROJA | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| hike | lhts | ROJA | forma |  |  |
| hiking | lhts | ROJA | forma en algunos tramos |  |  |
| hippo | lhts | ROJA | contacto con la cara |  |  |
| hippopotamus | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| hispanic | lhts | ROJA | forma en algunos tramos |  |  |
| hit | lhts | ROJA | forma |  |  |
| hobby | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| hockey | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| holiday | lhts | AMARILLA | — |  |  |
| holy | lhts | ROJA | forma en algunos tramos |  |  |
| holy spirit | lhts | ROJA | forma, forma en algunos tramos |  |  |
| home | lifeprint | ROJA | dedos abiertos o cerrados |  |  |
| homework | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| honest | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| honey | lhts | ROJA | dedos abiertos o cerrados, forma |  |  |
| honor | lhts | ROJA | forma, forma en algunos tramos |  |  |
| hoodie | lhts | ROJA | forma (W), forma en algunos tramos |  |  |
| hook up | lifeprint | ROJA | forma en algunos tramos |  |  |
| hopeful | lhts | AMARILLA | — |  |  |
| hormones | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| horse | lifeprint | AMARILLA | — |  |  |
| horseback riding | lhts | ROJA | forma, forma en algunos tramos |  |  |
| hospice | lifeprint | AMARILLA | — |  |  |
| hospital | lifeprint | AMARILLA | — |  |  |
| hostel | lifeprint | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| hot | lifeprint | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| hot chocolate | lhts | ROJA | contacto con la cara (W), forma en algunos tramos |  |  |
| hot dog | lhts | ROJA | contacto con la cara (W), forma en algunos tramos |  | recorrido |
| hotdog | lifeprint | ROJA | dedos abiertos o cerrados, contacto entre manos, forma, forma en algunos tramos |  |  |
| hotel | lhts | ROJA | forma, forma en algunos tramos |  | recorrido |
| hour | lhts | ROJA | contacto con la cara (W), contacto entre manos |  |  |
| house | lifeprint | ROJA | contacto entre manos, forma, forma en algunos tramos |  |  |
| how | lifeprint | AMARILLA | — |  | recorrido |
| hug | lhts | ROJA | forma en algunos tramos |  |  |
| human resources | lhts | AMARILLA | — |  |  |
| humble | lhts | AMARILLA | — |  |  |
| hungry | lhts | ROJA | dedos abiertos o cerrados |  |  |
| hunt | lhts | ROJA | contacto con la cara |  |  |
| hunting | lifeprint | AMARILLA | — |  |  |
| hurricane | lhts | ROJA | forma, forma en algunos tramos |  |  |
| hurt | lifeprint | ROJA | desfase |  | recorrido |
| husband | lhts | ROJA | dedos abiertos o cerrados, forma en algunos tramos, forma (M) |  |  |
| hyper | lhts | ROJA | forma, forma en algunos tramos |  |  |
| i | lhts | ROJA | forma en algunos tramos, lugar (M) |  |  |
| i am excited | lhts | ROJA | forma, forma en algunos tramos |  |  |
| i love pineapple | lhts | ROJA | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| i need help | lhts | ROJA | forma, forma en algunos tramos |  |  |
| i need water | lhts | ROJA | forma en algunos tramos |  |  |
| i workout sometimes | lhts | ROJA | forma, forma en algunos tramos |  |  |
| ice | lhts | ROJA | forma, forma en algunos tramos |  | recorrido |
| ice cream | lhts | ROJA | forma, forma en algunos tramos |  |  |
| ice skate | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| ice skating | lhts | ROJA | dedos abiertos o cerrados, forma |  |  |
| id | lhts | ROJA | forma en algunos tramos |  |  |
| idea | lhts | ROJA | forma, forma en algunos tramos |  |  |
| if | lifeprint | ROJA | contacto con la cara |  |  |
| ignore | lifeprint | ROJA | contacto con la cara, forma en algunos tramos |  |  |
| important | lifeprint | ROJA | contacto entre manos, forma, forma en algunos tramos |  |  |
| improve | lhts | ROJA | forma, forma en algunos tramos |  |  |
| incense | lifeprint | ROJA | contacto con la cara |  |  |
| increase finger dexterity | lhts | ROJA | mano dentro del cuerpo, forma, forma en algunos tramos |  |  |
| independent | lhts | ROJA | forma, forma en algunos tramos |  |  |
| index cards | lhts | AMARILLA | — |  |  |
| indian | lhts | ROJA | forma |  |  |
| indian food | lhts | ROJA | forma, forma en algunos tramos |  |  |
| infection | lhts | ROJA | forma en algunos tramos |  |  |
| infinity | lifeprint | ROJA | forma |  |  |
| insecure | lhts | ROJA | mano dentro del cuerpo, forma, forma en algunos tramos, tamaño del recorrido (M) |  |  |
| inside out | lifeprint | ROJA | contacto entre manos, forma, forma en algunos tramos |  |  |
| instagram | lhts | AMARILLA | — |  |  |
| instructions | lhts | ROJA | forma, forma en algunos tramos |  |  |
| insult | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| insurance | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| internet | lhts | ROJA | contacto con la cara |  |  |
| intersection | lhts | ROJA | contacto con la cara, contacto entre manos, forma |  |  |
| invite | lhts | ROJA | forma, forma en algunos tramos |  |  |
| iowa | lhts | ROJA | contacto con la cara (W), forma |  |  |
| ipad | lhts | ROJA | forma, forma en algunos tramos |  |  |
| iphone | lhts | ROJA | forma en algunos tramos |  |  |
| ireland | lifeprint | ROJA | dedos abiertos o cerrados, forma (M) |  |  |
| italian food | lhts | ROJA | forma, forma en algunos tramos |  |  |
| iv | lhts | ROJA | contacto con la cara (W), forma en algunos tramos |  |  |
| ix this | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| j | lhts | ROJA | forma |  |  |
| jack o lantern | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| jacket | lhts | ROJA | mano dentro del cuerpo |  |  |
| janitor | lhts | ROJA | forma, forma en algunos tramos |  |  |
| january | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| japan | lifeprint | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| jealous | lhts | ROJA | contacto con la cara |  |  |
| jeans | lhts | ROJA | forma, forma en algunos tramos |  | recorrido |
| jellyfish | lhts | ROJA | contacto con la cara, forma |  |  |
| jesus | lhts | ROJA | dedos abiertos o cerrados, mano dentro del cuerpo, forma, forma en algunos tramos |  |  |
| jewelry | lhts | ROJA | forma, forma en algunos tramos |  |  |
| jfk | lhts | ROJA | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| jingle bells | lhts | ROJA | forma en algunos tramos |  |  |
| jog | lhts | ROJA | forma, forma en algunos tramos |  |  |
| joggers | lhts | ROJA | forma, forma en algunos tramos |  |  |
| journalism | lhts | ROJA | forma, forma en algunos tramos |  |  |
| journalist | lhts | ROJA | forma (W), forma en algunos tramos |  |  |
| jr high school | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| judge | lhts | ROJA | forma, forma en algunos tramos | Distinta: forma. El puño queda flojo, con el índice sin cerrar, y al final sale como garra abierta. |  |
| judo | lhts | AMARILLA | — |  |  |
| juice | lhts | ROJA | contacto con la cara, forma |  |  |
| july | lhts | AMARILLA | — |  |  |
| june | lhts | ROJA | forma en algunos tramos |  |  |
| jungle | lhts | AMARILLA | — |  |  |
| junior | lifeprint | ROJA | forma en algunos tramos |  |  |
| just happened | lhts | AMARILLA | — |  |  |
| k | lhts | ROJA | forma |  |  |
| karate | lhts | ROJA | contacto con la cara (W) |  |  |
| karen | lhts | AMARILLA | — |  |  |
| kate | lhts | ROJA | forma |  | recorrido |
| kayaking | lhts | ROJA | forma, forma en algunos tramos |  |  |
| ketchup | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| key | lhts | ROJA | contacto entre manos, forma, forma en algunos tramos |  |  |
| kickoff | lhts | ROJA | contacto con la cara, forma en algunos tramos, tamaño del recorrido (M) |  |  |
| kind | lhts | ROJA | forma |  |  |
| kindergarten | lhts | AMARILLA | — |  |  |
| king | lhts | ROJA | forma, forma en algunos tramos |  |  |
| kiss | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| kitchen | lhts | ROJA | forma, forma en algunos tramos |  |  |
| knife | lifeprint | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| knit | lhts | ROJA | forma, tamaño del recorrido (M) |  |  |
| know | lhts | AMARILLA | — |  |  |
| know that | lifeprint | ROJA | forma |  |  |
| kwanzaa | lhts | AMARILLA | — |  |  |
| l | lhts | AMARILLA | — |  |  |
| lab | lhts | AMARILLA | — |  |  |
| labor day | lhts | ROJA | forma en algunos tramos |  |  |
| lace | lhts | AMARILLA | — |  |  |
| lacrosse | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| ladybug | lifeprint | ROJA | dedos abiertos o cerrados, contacto con la cara |  |  |
| lake | lhts | ROJA | forma |  | recorrido |
| lamb | lhts | ROJA | forma, forma en algunos tramos |  |  |
| land | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| lane | lhts | AMARILLA | — |  | recorrido |
| language | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| laptop | lhts | ROJA | contacto entre manos, forma, forma en algunos tramos |  |  |
| large | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| lasik | lifeprint | AMARILLA | — |  |  |
| last year | lhts | AMARILLA | — |  |  |
| late | lhts | ROJA | forma, forma en algunos tramos |  |  |
| later | lifeprint | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| laugh | lhts | ROJA | forma, forma en algunos tramos |  |  |
| laundry | lhts | AMARILLA | — |  |  |
| laundry room | lhts | ROJA | forma, forma en algunos tramos |  |  |
| law | lhts | ROJA | contacto entre manos |  |  |
| lawyer | lhts | ROJA | forma en algunos tramos |  |  |
| lazy | lhts | ROJA | forma, forma en algunos tramos, tamaño del recorrido (M) |  |  |
| lbj | lhts | ROJA | forma, forma en algunos tramos |  |  |
| leaf | lhts | ROJA | dedos abiertos o cerrados, contacto con la cara, forma, forma en algunos tramos |  |  |
| leap year | lhts | ROJA | contacto con la cara (W), forma, forma en algunos tramos, tamaño del recorrido (M) |  |  |
| learn | lifeprint | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| learning asl structure | lhts | ROJA | contacto entre manos (W), forma, forma en algunos tramos |  |  |
| leather | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| leave | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| leggings | lhts | ROJA | forma, forma en algunos tramos |  |  |
| legs | lhts | ROJA | mano dentro del cuerpo, forma, forma en algunos tramos |  |  |
| lemon | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| lemonade | lhts | ROJA | contacto con la cara (W), forma en algunos tramos, tamaño del recorrido (M) |  |  |
| less | lhts | AMARILLA | — |  |  |
| less than | lhts | ROJA | contacto con la cara (W), contacto entre manos, forma (W), forma en algunos tramos, tamaño del recorrido (M) |  |  |
| lets get started | lhts | ROJA | contacto con la cara, contacto entre manos, forma en algunos tramos (W) |  |  |
| lettuce | lhts | AMARILLA | — |  |  |
| liberal | lifeprint | ROJA | mano dentro del cuerpo, forma, forma en algunos tramos, tamaño del recorrido |  |  |
| liberty | lhts | ROJA | contacto con la cara, forma en algunos tramos (W) |  |  |
| librarian | lhts | ROJA | forma en algunos tramos |  |  |
| library | lhts | AMARILLA | — |  |  |
| license | lhts | AMARILLA | — |  |  |
| lie | lhts | ROJA | forma, forma en algunos tramos |  |  |
| light | lhts | ROJA | contacto con la cara (W) |  |  |
| lightning | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| lights | lhts | ROJA | contacto con la cara, forma en algunos tramos |  |  |
| like | lifeprint | AMARILLA | — |  | recorrido |
| lincoln | lhts | AMARILLA | — |  |  |
| line | lhts | ROJA | contacto con la cara, forma en algunos tramos |  |  |
| line up | lhts | ROJA | contacto con la cara, contacto entre manos |  |  |
| lion | lhts | ROJA | tamaño del recorrido (M) |  |  |
| liquid | lifeprint | ROJA | dedos abiertos o cerrados, contacto entre manos, forma, forma en algunos tramos |  |  |
| listen | lhts | AMARILLA | — |  |  |
| live | lifeprint | AMARILLA | — |  |  |
| live chats | lhts | ROJA | forma, forma en algunos tramos |  |  |
| live interpreter | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| living room | lhts | ROJA | contacto entre manos, forma en algunos tramos |  |  |
| lizard | lhts | ROJA | forma, forma en algunos tramos |  |  |
| llama | lhts | ROJA | forma en algunos tramos, tamaño del recorrido |  |  |
| loan | lhts | ROJA | forma, forma en algunos tramos |  |  |
| lobster | lhts | ROJA | forma, forma en algunos tramos |  |  |
| lollipop | lifeprint | ROJA | contacto con la cara, tamaño del recorrido (M) |  |  |
| lonely | lifeprint | AMARILLA | — |  |  |
| long | lhts | ROJA | forma, forma en algunos tramos (M) |  |  |
| long hair | lhts | ROJA | forma, forma en algunos tramos |  |  |
| long sleeves | lhts | ROJA | forma, forma en algunos tramos |  |  |
| look | lhts | AMARILLA | — |  |  |
| look like | lhts | AMARILLA | — |  |  |
| lord | lhts | ROJA | forma en algunos tramos, lugar (M) |  |  |
| lose | lhts | ROJA | forma, forma en algunos tramos |  |  |
| losing | lhts | ROJA | forma, forma en algunos tramos |  |  |
| lost | lifeprint | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| lotion | lifeprint | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| love | lhts | ROJA | forma, forma en algunos tramos |  |  |
| low | lhts | AMARILLA | — |  |  |
| loyal | lhts | ROJA | forma en algunos tramos | Distinta: forma. En el video solo están estirados el índice y el pulgar; en el avatar los otros tres quedan a medio abrir. |  |
| lunch | lifeprint | AMARILLA | — |  |  |
| lunchbox | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| lungs | lifeprint | AMARILLA | — |  |  |
| m | lhts | ROJA | forma en algunos tramos |  | recorrido |
| machine cl | lifeprint | ROJA | contacto con la cara, contacto entre manos |  |  |
| mad | lhts | AMARILLA | — |  | recorrido |
| magazine | lhts | ROJA | contacto entre manos, tamaño del recorrido (M), lugar (M) |  |  |
| magic | lhts | AMARILLA | — |  |  |
| mail | lhts | ROJA | forma en algunos tramos (W) |  |  |
| maine | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| mainstream | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos, lugar (M) |  |  |
| major | lhts | ROJA | forma, forma en algunos tramos |  |  |
| make | lhts | ROJA | forma, forma en algunos tramos, lugar (M) |  |  |
| makeup | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| mall | lhts | ROJA | contacto con la cara (W), forma |  |  |
| mammoth | lifeprint | ROJA | dedos abiertos o cerrados, contacto con la cara |  |  |
| man | lifeprint | AMARILLA | — |  |  |
| manager | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| mango | lhts | ROJA | contacto con la cara |  |  |
| many | lifeprint | ROJA | dedos abiertos o cerrados, forma |  |  |
| map | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| marathon | lhts | ROJA | forma, forma en algunos tramos |  | recorrido |
| march | lhts | ROJA | forma |  | recorrido |
| markers | lhts | ROJA | forma |  |  |
| married | lhts | ROJA | forma, forma en algunos tramos |  |  |
| mash | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| mask | lifeprint | AMARILLA | — |  |  |
| masters degree | lhts | ROJA | forma (W), forma en algunos tramos |  |  |
| match | lhts | ROJA | forma |  |  |
| math | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| mathematician | lhts | ROJA | forma, forma en algunos tramos |  |  |
| may | lhts | ROJA | contacto con la cara |  | recorrido |
| maybe | lhts | ROJA | forma, forma en algunos tramos |  |  |
| maybe well see | lhts | ROJA | forma, forma en algunos tramos |  |  |
| mayor | lhts | ROJA | contacto con la cara (W), forma |  | recorrido |
| me | lhts | ROJA | forma en algunos tramos |  |  |
| mean | lhts | ROJA | forma, forma en algunos tramos |  |  |
| meat | lifeprint | AMARILLA | — |  |  |
| mechanic | lhts | ROJA | forma, forma en algunos tramos |  |  |
| medal | lhts | ROJA | forma (W), forma en algunos tramos (W) |  |  |
| medical | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| medical assistant | lhts | ROJA | forma en algunos tramos |  |  |
| medicine | lhts | ROJA | forma, forma en algunos tramos |  |  |
| medium | lhts | ROJA | contacto con la cara (W), forma |  |  |
| meet | lhts | ROJA | contacto con la cara |  |  |
| melon | lhts | ROJA | contacto con la cara, forma |  |  |
| memorial day | lhts | ROJA | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| mental health | lhts | ROJA | forma, forma en algunos tramos |  |  |
| meow | lifeprint | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| meredith | lhts | AMARILLA | — |  | recorrido |
| merry christmas | lhts | ROJA | forma en algunos tramos (M) |  |  |
| metathesis | lifeprint | ROJA | dedos abiertos o cerrados, forma |  |  |
| meteorologist | lhts | ROJA | forma, forma en algunos tramos |  |  |
| mexican | lhts | AMARILLA | — |  |  |
| mexican food | lhts | ROJA | forma, forma en algunos tramos |  |  |
| mickey mouse | lhts | AMARILLA | — |  |  |
| microsoft | lhts | ROJA | forma, forma en algunos tramos |  |  |
| microwave | lifeprint | ROJA | dedos abiertos o cerrados, forma | Se conservan índice y medio estirados; las manos quedan más separadas entre sí. |  |
| middle school | lhts | ROJA | forma, forma en algunos tramos |  |  |
| midnight | lhts | ROJA | forma, forma en algunos tramos |  |  |
| military ranks | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| milk | lifeprint | ROJA | forma |  |  |
| milkshake | lhts | ROJA | forma, forma en algunos tramos |  |  |
| million | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| minor | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| minute | lhts | ROJA | contacto con la cara |  | recorrido |
| miracle | lhts | ROJA | contacto con la cara (W), forma en algunos tramos |  |  |
| mischievous | lhts | ROJA | forma en algunos tramos |  |  |
| mistletoe | lhts | ROJA | forma, forma en algunos tramos |  |  |
| mix | lhts | ROJA | forma, forma en algunos tramos |  |  |
| mom | lhts | AMARILLA | — |  |  |
| monday | lhts | ROJA | forma |  |  |
| money | lhts | ROJA | forma, forma en algunos tramos |  |  |
| mongolia | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| monkey | lhts | ROJA | forma, forma en algunos tramos |  |  |
| monster | lhts | AMARILLA | — |  |  |
| montana | lifeprint | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| month | lhts | ROJA | contacto con la cara, forma |  |  |
| moon | lifeprint | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| mop | lhts | ROJA | forma, forma en algunos tramos, mano dentro del cuerpo (M) |  |  |
| more | lhts | ROJA | forma, forma en algunos tramos, lugar (M) |  |  |
| more soup please | lhts | ROJA | contacto entre manos, forma en algunos tramos (M) |  |  |
| more tips | lhts | ROJA | forma, forma en algunos tramos |  |  |
| morning | lhts | ROJA | forma, forma en algunos tramos |  |  |
| mosque | lifeprint | ROJA | forma |  |  |
| mosquito | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| mother | lifeprint | ROJA | contacto con la cara, lugar (M) |  | recorrido |
| mothers day | lhts | AMARILLA | — |  |  |
| motivated | lhts | ROJA | forma, forma en algunos tramos |  |  |
| motor mouth | lhts | ROJA | forma, forma en algunos tramos, tamaño del recorrido |  |  |
| motorcycle | lhts | ROJA | forma, forma en algunos tramos |  |  |
| mountain | lhts | ROJA | forma, forma en algunos tramos |  |  |
| mountain climbing | lhts | AMARILLA | — |  |  |
| mouse | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| mouth | lhts | ROJA | contacto con la cara |  |  |
| mouth morphemes | lhts | ROJA | forma, forma en algunos tramos |  |  |
| move | lhts | ROJA | forma, forma en algunos tramos |  |  |
| movie | lhts | AMARILLA | — |  | recorrido |
| movie theater | lhts | ROJA | forma, forma en algunos tramos |  |  |
| mow | lifeprint | ROJA | dedos abiertos o cerrados, forma |  |  |
| multiply | lhts | ROJA | forma |  |  |
| mummy | lhts | ROJA | forma, forma en algunos tramos |  |  |
| museum | lhts | ROJA | dedos abiertos o cerrados, contacto entre manos, forma, forma en algunos tramos |  |  |
| music | lhts | AMARILLA | — |  |  |
| muslim | lifeprint | ROJA | forma |  | recorrido |
| mustache | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos, tamaño del recorrido (M) |  |  |
| my | lifeprint | AMARILLA | — |  | forma y recorrido |
| n | lhts | ROJA | forma, forma en algunos tramos |  | recorrido |
| naked | lifeprint | ROJA | forma en algunos tramos (W) |  |  |
| name | lifeprint | ROJA | contacto entre manos, forma en algunos tramos |  | recorrido |
| nation | lhts | ROJA | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| national guard | lhts | ROJA | forma, forma en algunos tramos |  |  |
| native american | lhts | AMARILLA | — |  |  |
| nativity | lhts | ROJA | contacto entre manos, forma, forma en algunos tramos (W) |  |  |
| nauseous | lhts | ROJA | mano dentro del cuerpo (M) |  |  |
| navy | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| need | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| negative thinking | lhts | AMARILLA | — |  |  |
| neighborhood | lhts | AMARILLA | — |  |  |
| nephew | lhts | ROJA | forma, forma en algunos tramos |  |  |
| nervous | lhts | ROJA | forma, forma en algunos tramos |  | recorrido |
| neutral | lhts | ROJA | forma, forma en algunos tramos |  |  |
| never | lhts | ROJA | forma, forma en algunos tramos |  |  |
| new year | lhts | ROJA | forma en algunos tramos |  |  |
| new years | lhts | ROJA | forma, forma en algunos tramos |  |  |
| newspaper | lhts | ROJA | forma, forma en algunos tramos, tamaño del recorrido (M) |  |  |
| next month | lhts | ROJA | contacto con la cara, forma en algunos tramos |  |  |
| next year | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| nice | lhts | ROJA | forma, forma en algunos tramos |  |  |
| niece | lhts | ROJA | forma, forma en algunos tramos |  |  |
| night | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| nike | lhts | ROJA | forma en algunos tramos, tamaño del recorrido (M) |  |  |
| nine | lhts | AMARILLA | — |  |  |
| nine dollars | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| nineteen | lhts | ROJA | forma, forma en algunos tramos |  |  |
| ninety | lhts | ROJA | forma, forma en algunos tramos |  |  |
| nixon | lhts | ROJA | forma, forma en algunos tramos, lugar (M) |  |  |
| no | lhts | AMARILLA | — |  |  |
| non fiction | lhts | AMARILLA | — |  |  |
| none | lifeprint | ROJA | dedos abiertos o cerrados |  |  |
| noon | lhts | AMARILLA | — |  |  |
| north pole | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| northeast | lifeprint | ROJA | dedos abiertos o cerrados |  |  |
| northwest | lifeprint | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| nose | lhts | ROJA | contacto con la cara |  |  |
| nosy | lhts | ROJA | dedos abiertos o cerrados, contacto con la cara, forma en algunos tramos |  |  |
| not | lifeprint | AMARILLA | — |  | forma y recorrido |
| not me | lhts | AMARILLA | — |  |  |
| notebook | lhts | ROJA | lugar (M) |  |  |
| nothing | lhts | ROJA | forma, forma en algunos tramos |  |  |
| november | lhts | ROJA | forma |  | recorrido |
| now | lifeprint | ROJA | dedos abiertos o cerrados |  |  |
| number | lhts | ROJA | contacto con la cara (W), forma, forma en algunos tramos, lugar (M) |  |  |
| nurse | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| o | lhts | ROJA | forma en algunos tramos, lugar (M) |  | recorrido |
| obama | lhts | ROJA | contacto con la cara |  |  |
| occupational therapist | lhts | ROJA | forma, forma en algunos tramos |  |  |
| ocean | lhts | ROJA | forma, forma en algunos tramos |  |  |
| october | lhts | ROJA | forma, forma en algunos tramos |  | recorrido |
| octopus | lhts | ROJA | contacto entre manos, forma, forma en algunos tramos |  |  |
| offense | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| office | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| oh i see | lhts | AMARILLA | — |  |  |
| okay | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| oklahoma | lhts | ROJA | contacto con la cara (W), forma |  | recorrido |
| old | lhts | ROJA | forma |  |  |
| olympics | lhts | ROJA | contacto con la cara (W), contacto entre manos, forma en algunos tramos |  |  |
| on | lifeprint | AMARILLA | — |  |  |
| one | lhts | ROJA | forma en algunos tramos |  |  |
| one day | lhts | ROJA | forma |  |  |
| one hundred | lhts | ROJA | contacto con la cara (W) |  |  |
| one hundred dollars | lifeprint | ROJA | dedos abiertos o cerrados |  |  |
| onion | lhts | ROJA | forma en algunos tramos |  |  |
| opinion | lhts | ROJA | forma, forma en algunos tramos |  |  |
| optometrist | lhts | ROJA | forma en algunos tramos |  |  |
| oral | lhts | ROJA | contacto con la cara, forma, tamaño del recorrido (M) |  |  |
| orange | lhts | ROJA | contacto con la cara, forma, mano dentro del cuerpo (M), forma en algunos tramos (M) |  | recorrido |
| order | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| oregon | lifeprint | AMARILLA | — |  |  |
| organize | lhts | ROJA | forma en algunos tramos |  |  |
| ornament | lhts | ROJA | forma, forma en algunos tramos |  |  |
| ornaments | lhts | ROJA | dedos abiertos o cerrados, contacto entre manos, forma, forma en algunos tramos |  |  |
| orthodox | lifeprint | AMARILLA | — |  |  |
| outgoing | lhts | ROJA | forma en algunos tramos |  |  |
| outside | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| overalls | lhts | AMARILLA | — |  | recorrido |
| overnight | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| oversleep | lhts | ROJA | forma, forma en algunos tramos |  |  |
| overtime | lifeprint | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| overwhelmed | lhts | ROJA | forma, forma en algunos tramos |  |  |
| owl | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| ox | lhts | ROJA | forma, forma en algunos tramos |  |  |
| oxygen | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| p | lhts | AMARILLA | — |  |  |
| pageant | lifeprint | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| pain throat | lifeprint | ROJA | forma, forma en algunos tramos, lugar (M) |  |  |
| paint | lhts | AMARILLA | — |  |  |
| painter | lifeprint | ROJA | forma (W), forma en algunos tramos |  |  |
| pajamas | lhts | ROJA | dedos abiertos o cerrados, forma |  |  |
| pancake | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| panda | lhts | AMARILLA | — |  |  |
| pantry | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| pants | lhts | ROJA | forma, forma en algunos tramos |  |  |
| paper | lhts | AMARILLA | — |  |  |
| parade | lhts | ROJA | contacto entre manos, forma, tamaño del recorrido, forma en algunos tramos (M) |  |  |
| paramedic | lhts | ROJA | forma, forma en algunos tramos |  |  |
| parents | lhts | ROJA | contacto con la cara |  |  |
| park | lhts | ROJA | forma en algunos tramos |  |  |
| parking lot | lhts | ROJA | dedos abiertos o cerrados, forma en algunos tramos |  |  |
| partner | lhts | ROJA | forma, forma en algunos tramos |  |  |
| party | lifeprint | ROJA | dedos abiertos o cerrados, forma en algunos tramos |  |  |
| passed out | lifeprint | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| passover | lhts | ROJA | forma en algunos tramos |  |  |
| password | lhts | ROJA | dedos abiertos o cerrados, contacto con la cara, contacto entre manos, forma, forma en algunos tramos |  |  |
| pastor | lifeprint | ROJA | forma en algunos tramos |  |  |
| patience | lhts | ROJA | forma |  |  |
| patient | lhts | ROJA | contacto con la cara (W), forma |  |  |
| patio | lhts | ROJA | forma, forma en algunos tramos |  |  |
| patriot day | lhts | ROJA | forma, forma en algunos tramos |  |  |
| pattern | lhts | ROJA | forma |  |  |
| pay | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| pay attention | lhts | ROJA | tamaño del recorrido |  |  |
| pe | lhts | ROJA | forma en algunos tramos |  |  |
| peace | lhts | ROJA | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| peach | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| pear | lhts | ROJA | contacto con la cara (W), contacto entre manos, forma, forma en algunos tramos, tamaño del recorrido (M) |  |  |
| peas | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| pen | lhts | ROJA | forma |  |  |
| penalty | lhts | ROJA | forma, forma en algunos tramos |  |  |
| pencil | lhts | ROJA | forma en algunos tramos | Distinta: forma, lugar. La pinza de índice y pulgar sale como mano a medio cerrar, y la mano no llega a la cara. |  |
| pencil box | lhts | ROJA | forma, forma en algunos tramos |  |  |
| penguin | lhts | ROJA | forma en algunos tramos, forma (M) |  |  |
| pepperoni | lifeprint | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| pepsi | lhts | ROJA | forma, forma en algunos tramos |  |  |
| percent | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos | Distinta: forma. La O aplanada sale como C: las yemas no llegan al pulgar. |  |
| perfect | lhts | ROJA | contacto entre manos |  |  |
| perfume | lhts | ROJA | forma |  |  |
| person | lifeprint | ROJA | dedos abiertos o cerrados, forma en algunos tramos |  |  |
| personal pronouns | lhts | ROJA | forma, forma en algunos tramos |  |  |
| personality | lhts | AMARILLA | — |  |  |
| pharmacist | lhts | ROJA | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| pharmacy | lhts | ROJA | forma, forma en algunos tramos |  |  |
| phone | lhts | ROJA | contacto con la cara (W), forma |  |  |
| phone charger | lhts | ROJA | contacto con la cara (W) |  |  |
| photographer | lhts | ROJA | forma en algunos tramos |  |  |
| photography | lhts | AMARILLA | — |  |  |
| physical | lifeprint | AMARILLA | — |  |  |
| physical health | lhts | ROJA | forma, forma en algunos tramos |  |  |
| physical therapist | lhts | ROJA | forma, forma en algunos tramos |  |  |
| physicist | lhts | ROJA | forma, forma en algunos tramos |  |  |
| physics | lhts | ROJA | lugar (M) |  |  |
| physiologist | lhts | ROJA | forma, forma en algunos tramos |  |  |
| physiology | lhts | AMARILLA | — |  |  |
| picnic | lhts | AMARILLA | — |  |  |
| picture | lhts | AMARILLA | — |  |  |
| pie | lifeprint | ROJA | forma en algunos tramos |  |  |
| pig | lhts | ROJA | forma en algunos tramos, lugar (M) |  | recorrido |
| pilgrim | lhts | AMARILLA | — |  |  |
| pillow | lhts | ROJA | contacto con la cara |  | forma y recorrido |
| pilot | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| pineapple | lhts | ROJA | forma, forma en algunos tramos |  |  |
| pink | lhts | AMARILLA | — |  | recorrido |
| pipe | lifeprint | ROJA | contacto con la cara, forma en algunos tramos |  |  |
| pizza | lhts | ROJA | contacto con la cara, forma |  |  |
| pizza hut | lhts | ROJA | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| plaid | lhts | ROJA | forma, forma en algunos tramos |  |  |
| plains | lhts | ROJA | forma (W), forma en algunos tramos, lugar (M) |  |  |
| plan | lhts | ROJA | forma, forma en algunos tramos |  |  |
| plane | lhts | AMARILLA | — |  |  |
| plant | lhts | ROJA | contacto con la cara |  |  |
| plastic | lhts | AMARILLA | — |  |  |
| play | lhts | ROJA | dedos abiertos o cerrados |  |  |
| play outside | lhts | ROJA | forma |  |  |
| players | lhts | ROJA | dedos abiertos o cerrados, forma en algunos tramos |  |  |
| playroom | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| please | lifeprint | AMARILLA | — |  |  |
| plumber | lhts | ROJA | contacto entre manos, forma (W), forma en algunos tramos |  |  |
| plus | lifeprint | ROJA | contacto entre manos |  |  |
| pluto | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| pneumonia | lifeprint | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| poetry | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| points | lhts | AMARILLA | — |  |  |
| poison | lhts | ROJA | forma en algunos tramos (W), lugar (M) |  |  |
| police officer | lhts | ROJA | lugar (M) |  |  |
| police station | lhts | ROJA | lugar (M) |  |  |
| polite | lhts | ROJA | tamaño del recorrido |  |  |
| polka dot | lhts | ROJA | forma en algunos tramos |  |  |
| polka dots | lhts | ROJA | forma en algunos tramos |  |  |
| ponytail | lhts | ROJA | forma, forma en algunos tramos |  |  |
| pool | lhts | ROJA | forma, tamaño del recorrido, forma en algunos tramos (M) |  |  |
| popcorn | lhts | ROJA | forma |  |  |
| porch | lhts | ROJA | forma (W) |  |  |
| portable | lhts | ROJA | forma, forma en algunos tramos |  |  |
| pose | lifeprint | AMARILLA | — |  |  |
| positive thinking | lhts | ROJA | forma en algunos tramos |  |  |
| possessive pronouns | lhts | ROJA | forma, forma en algunos tramos |  | recorrido |
| post office | lhts | ROJA | forma |  |  |
| potato | lhts | ROJA | dedos abiertos o cerrados, forma |  |  |
| pow | lhts | ROJA | forma, forma en algunos tramos |  |  |
| power | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| praise | lhts | AMARILLA | — |  |  |
| pray | lifeprint | AMARILLA | — |  |  |
| preach | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| predict | lhts | ROJA | contacto con la cara |  |  |
| pregnant | lhts | ROJA | forma en algunos tramos |  |  |
| present | lhts | ROJA | dedos abiertos o cerrados |  |  |
| president | lhts | AMARILLA | — |  |  |
| presidents day | lhts | ROJA | contacto entre manos |  |  |
| pretty | lifeprint | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| pride | lhts | ROJA | forma, forma en algunos tramos |  |  |
| priest | lhts | ROJA | forma en algunos tramos, lugar (M) |  |  |
| principal | lhts | ROJA | forma, forma en algunos tramos |  |  |
| privacy | lhts | ROJA | contacto con la cara (W), forma |  | recorrido |
| producer | lhts | ROJA | forma, forma en algunos tramos |  |  |
| profession | lhts | ROJA | forma, forma en algunos tramos, lugar (M) |  |  |
| professor | lhts | ROJA | forma en algunos tramos (M) |  |  |
| program | lhts | AMARILLA | — |  |  |
| programmer | lhts | ROJA | forma en algunos tramos |  |  |
| proud | lhts | ROJA | forma, forma en algunos tramos |  |  |
| pulse | lifeprint | AMARILLA | — |  |  |
| pumpkin | lhts | ROJA | forma, forma en algunos tramos |  |  |
| puppet | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| purple | lhts | ROJA | forma en algunos tramos |  |  |
| purse | lhts | ROJA | contacto con la cara |  |  |
| put away | lhts | ROJA | forma, forma en algunos tramos |  |  |
| putin | lifeprint | ROJA | dedos abiertos o cerrados, forma |  |  |
| puzzle | lhts | ROJA | contacto con la cara, contacto entre manos |  |  |
| puzzles | lhts | ROJA | forma |  |  |
| q | lhts | ROJA | forma, forma en algunos tramos |  |  |
| quarterback | lhts | ROJA | forma en algunos tramos |  |  |
| question mark | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| quiet | lhts | ROJA | contacto con la cara |  |  |
| quite | lhts | ROJA | contacto con la cara (W) |  |  |
| quran | lifeprint | ROJA | contacto entre manos |  |  |
| r | lhts | AMARILLA | — |  |  |
| rabbit | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| raccoon | lhts | ROJA | contacto con la cara (W) |  |  |
| radiator | lifeprint | AMARILLA | — |  |  |
| rain | lhts | ROJA | dedos abiertos o cerrados, contacto con la cara (W) |  |  |
| rainbow | lhts | AMARILLA | — |  |  |
| raisins | lhts | ROJA | forma |  |  |
| rake | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| rake leaves | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| ramadan | lhts | ROJA | forma, forma en algunos tramos |  | recorrido |
| rancher | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| rat | lhts | ROJA | contacto con la cara |  |  |
| read | lhts | ROJA | forma (M) |  |  |
| ready | lhts | ROJA | forma |  |  |
| reagan | lhts | ROJA | forma, forma en algunos tramos |  |  |
| receive | lhts | ROJA | forma |  |  |
| receiver | lhts | AMARILLA | — |  |  |
| recent | lhts | ROJA | forma, forma en algunos tramos |  |  |
| red | lifeprint | ROJA | contacto con la cara (W), forma en algunos tramos |  |  |
| redeem | lhts | AMARILLA | — |  |  |
| reduce | lhts | ROJA | forma en algunos tramos |  |  |
| ref | lhts | ROJA | dedos abiertos o cerrados, contacto con la cara (W), forma |  |  |
| referee | lhts | ROJA | contacto con la cara (W) |  |  |
| region | lifeprint | ROJA | contacto entre manos, forma, forma en algunos tramos |  |  |
| registration | lhts | ROJA | forma, tamaño del recorrido (M) |  |  |
| reign | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| reindeer | lhts | AMARILLA | — |  |  |
| relative | lhts | ROJA | contacto entre manos, forma, forma en algunos tramos |  |  |
| relief | lhts | ROJA | mano dentro del cuerpo |  |  |
| religion | lhts | AMARILLA | — |  |  |
| renew | lhts | ROJA | forma en algunos tramos (M) |  |  |
| rent | lifeprint | ROJA | contacto entre manos, forma, forma en algunos tramos |  |  |
| repairman | lhts | ROJA | forma, forma en algunos tramos |  |  |
| repeat | lhts | ROJA | contacto entre manos, forma, forma en algunos tramos |  |  |
| repent | lifeprint | ROJA | forma en algunos tramos, tamaño del recorrido (M) |  |  |
| represent | lhts | ROJA | contacto con la cara |  |  |
| republican | lhts | ROJA | forma |  |  |
| rescue | lhts | ROJA | forma, forma en algunos tramos |  |  |
| reserves | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| respect | lhts | ROJA | contacto con la cara (W) |  |  |
| responsible | lhts | AMARILLA | — |  |  |
| rest | lhts | ROJA | forma en algunos tramos (W) |  | recorrido |
| restaurant | lifeprint | ROJA | contacto con la cara (W) |  |  |
| resurrection | lhts | ROJA | forma, forma en algunos tramos |  |  |
| retail | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| retire | lhts | AMARILLA | — |  |  |
| return | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| reverse | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| rhino | lhts | AMARILLA | — |  |  |
| right | lhts | ROJA | forma, forma en algunos tramos |  |  |
| rights | lhts | ROJA | forma en algunos tramos |  |  |
| road | lhts | ROJA | forma, forma en algunos tramos |  |  |
| roast beef | lhts | ROJA | contacto con la cara (W) |  |  |
| robot | lhts | ROJA | forma, forma en algunos tramos |  |  |
| rock | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| rock climbing | lhts | ROJA | contacto con la cara, forma en algunos tramos |  |  |
| role | lifeprint | ROJA | contacto entre manos |  |  |
| roll | lhts | ROJA | contacto con la cara |  |  |
| roller coaster | lhts | ROJA | forma, forma en algunos tramos |  |  |
| roller skating | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| romantic | lhts | ROJA | contacto con la cara |  |  |
| room | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| roommate | lhts | ROJA | dedos abiertos o cerrados, lugar (M) |  |  |
| rooster | lhts | ROJA | forma en algunos tramos |  |  |
| rose | lhts | AMARILLA | — |  |  |
| router | lhts | ROJA | forma en algunos tramos (W) |  |  |
| routine | lifeprint | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| rude | lhts | ROJA | contacto con la cara, contacto entre manos (W), forma, forma en algunos tramos |  |  |
| rugby | lhts | ROJA | dedos abiertos o cerrados, contacto con la cara, forma (W), forma en algunos tramos |  |  |
| ruler | lhts | AMARILLA | — |  | recorrido |
| run | lhts | ROJA | dedos abiertos o cerrados, forma en algunos tramos |  |  |
| rv | lhts | ROJA | contacto con la cara, forma |  |  |
| s | lhts | ROJA | forma, forma en algunos tramos |  |  |
| sacrifice | lhts | AMARILLA | — |  |  |
| sad | lhts | AMARILLA | — |  |  |
| safe | lhts | ROJA | forma, forma en algunos tramos |  |  |
| sailing | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos (W) |  |  |
| salad | lhts | ROJA | forma |  |  |
| sale | lhts | ROJA | contacto con la cara (W) |  |  |
| salesperson | lhts | ROJA | forma en algunos tramos, forma (M) |  |  |
| salmon | lifeprint | ROJA | contacto con la cara, forma, tamaño del recorrido, lugar (M) |  |  |
| salon | lhts | ROJA | forma, forma en algunos tramos |  |  |
| salty | lhts | ROJA | dedos abiertos o cerrados, contacto entre manos (W), forma en algunos tramos |  |  |
| salute | lhts | AMARILLA | — |  |  |
| same | lhts | ROJA | forma en algunos tramos |  |  |
| same here | lhts | ROJA | lugar (M) |  |  |
| sand | lhts | ROJA | dedos abiertos o cerrados |  | forma y recorrido |
| sandals | lhts | ROJA | forma, forma en algunos tramos |  |  |
| sandwich | lhts | ROJA | contacto con la cara (W), contacto entre manos, forma, forma en algunos tramos |  |  |
| sanitize | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| santa | lhts | ROJA | contacto entre manos (W), forma en algunos tramos |  |  |
| santa claus | lhts | ROJA | contacto con la cara |  |  |
| santa says goodbye | lhts | ROJA | forma, forma en algunos tramos, tamaño del recorrido |  |  |
| satisfy | lhts | ROJA | forma en algunos tramos |  |  |
| saturday | lhts | ROJA | forma |  |  |
| sausage | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| save | lhts | ROJA | forma, forma en algunos tramos, tamaño del recorrido (M), lugar (M) |  |  |
| say | lhts | AMARILLA | — |  |  |
| scar | lhts | ROJA | forma en algunos tramos |  |  |
| scared | lhts | AMARILLA | — |  |  |
| scarf | lhts | ROJA | forma, forma en algunos tramos |  |  |
| schedule | lhts | ROJA | forma |  |  |
| school | lhts | ROJA | forma, forma en algunos tramos, tamaño del recorrido |  |  |
| science | lhts | AMARILLA | — |  |  |
| scientist | lhts | ROJA | forma, forma en algunos tramos |  |  |
| scissors | lhts | AMARILLA | — |  |  |
| scoop neck | lhts | ROJA | forma, forma en algunos tramos |  |  |
| score | lhts | ROJA | forma, forma en algunos tramos |  |  |
| scream | lhts | ROJA | forma |  |  |
| sea turtle | lhts | ROJA | forma, forma en algunos tramos |  |  |
| seal | lhts | ROJA | forma, forma en algunos tramos |  |  |
| season | lhts | ROJA | forma, forma en algunos tramos |  |  |
| second | lhts | AMARILLA | — |  | recorrido |
| secretary | lhts | ROJA | contacto con la cara (W), contacto entre manos, forma, forma en algunos tramos |  |  |
| security | lhts | ROJA | forma, forma en algunos tramos |  |  |
| see | lifeprint | ROJA | contacto con la cara, forma |  |  |
| self care | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos (W) | Distinta: forma, orientacion, lugar. El pulgar arriba se vuelve un dedo que apunta a la cámara, y las manos no se apilan. |  |
| sell | lhts | ROJA | forma, forma en algunos tramos |  |  |
| senate | lhts | ROJA | forma, forma en algunos tramos |  |  |
| senior | lhts | ROJA | forma, forma en algunos tramos |  |  |
| september | lhts | ROJA | forma, forma en algunos tramos |  |  |
| serious | lhts | AMARILLA | — |  | forma y recorrido |
| serve | lhts | AMARILLA | — |  |  |
| seven | lhts | ROJA | dedos abiertos o cerrados, forma |  |  |
| seven dollars | lifeprint | AMARILLA | — |  |  |
| seventeen | lhts | AMARILLA | — |  |  |
| seventy | lhts | ROJA | forma en algunos tramos |  |  |
| seventy five dollars | lifeprint | ROJA | dedos abiertos o cerrados |  |  |
| sexy | lifeprint | ROJA | contacto con la cara, forma |  |  |
| shampoo | lhts | ROJA | dedos abiertos o cerrados |  |  |
| share | lhts | ROJA | contacto entre manos, forma en algunos tramos (M) |  |  |
| shark | lhts | AMARILLA | — |  |  |
| shave | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| sheep | lhts | ROJA | forma, forma en algunos tramos |  |  |
| shelf | lhts | AMARILLA | — |  |  |
| shelter | lhts | ROJA | forma, forma en algunos tramos |  |  |
| shepherd | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| shiny | lhts | ROJA | forma (W), forma en algunos tramos |  |  |
| shirt | lhts | ROJA | forma en algunos tramos |  |  |
| shit | lifeprint | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos (M) |  |  |
| shoe store | lhts | ROJA | forma, forma en algunos tramos |  |  |
| shoes | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| shoot | lhts | ROJA | forma, forma en algunos tramos (M) |  |  |
| shop | lhts | ROJA | forma, forma en algunos tramos |  |  |
| shopping | lhts | ROJA | forma, forma en algunos tramos |  |  |
| short | lhts | ROJA | contacto con la cara, contacto entre manos, forma, forma en algunos tramos |  |  |
| short hair | lhts | ROJA | forma, forma en algunos tramos |  |  |
| short sleeves | lhts | ROJA | forma en algunos tramos |  |  |
| shot | lhts | ROJA | forma, forma en algunos tramos |  |  |
| shoulder shifting technique | lhts | ROJA | forma, forma en algunos tramos |  |  |
| show | lhts | ROJA | contacto con la cara, contacto entre manos |  |  |
| show me | lhts | AMARILLA | — |  |  |
| shower | lhts | ROJA | forma en algunos tramos |  |  |
| shred | lifeprint | ROJA | forma, forma en algunos tramos, mano dentro del cuerpo (M) |  |  |
| shrimp | lifeprint | ROJA | dedos abiertos o cerrados |  |  |
| shy | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| sick | lhts | ROJA | forma en algunos tramos, forma (M) |  |  |
| sideburns | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| sighted person | lifeprint | ROJA | forma, forma en algunos tramos, contacto con la cara (M) |  |  |
| sightseeing | lhts | ROJA | forma |  |  |
| signed while yelling | lhts | ROJA | forma, forma en algunos tramos |  |  |
| silly | lhts | AMARILLA | — |  |  |
| silver | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| sin | lifeprint | ROJA | contacto con la cara (W), forma |  |  |
| sing | lifeprint | ROJA | contacto con la cara (W), forma |  |  |
| sink | lifeprint | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| siren | lifeprint | AMARILLA | — |  |  |
| sister | lhts | ROJA | contacto con la cara |  |  |
| sit | lhts | ROJA | dedos abiertos o cerrados, lugar, forma (M) |  | recorrido |
| six | lhts | AMARILLA | — |  |  |
| six dollars | lifeprint | AMARILLA | — |  |  |
| sixteen | lhts | ROJA | forma |  |  |
| skateboard | lhts | ROJA | dedos abiertos o cerrados, forma (W), forma en algunos tramos |  |  |
| skateboarding | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos, tamaño del recorrido |  |  |
| skeleton | lhts | ROJA | forma, forma en algunos tramos |  | recorrido |
| ski | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos, tamaño del recorrido |  |  |
| skiing | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| skinny | lhts | ROJA | forma, forma en algunos tramos |  |  |
| skip | lifeprint | ROJA | tamaño del recorrido (M) |  |  |
| skirt | lhts | ROJA | forma, forma en algunos tramos |  |  |
| sky | lhts | ROJA | forma, forma en algunos tramos |  |  |
| sleep | lifeprint | ROJA | forma, forma en algunos tramos, tamaño del recorrido (M) |  |  |
| sleeping bag | lhts | ROJA | forma, forma en algunos tramos |  |  |
| sleepy | lhts | ROJA | forma, forma en algunos tramos, lugar (M) |  |  |
| sleeve | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| sleigh | lhts | ROJA | dedos abiertos o cerrados, contacto con la cara, forma, forma en algunos tramos, lugar (M) |  |  |
| slippers | lifeprint | AMARILLA | — |  |  |
| sloth | lifeprint | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| slow | lifeprint | ROJA | forma (W), forma en algunos tramos (W) |  |  |
| small | lhts | ROJA | forma, forma en algunos tramos |  |  |
| smart | lhts | AMARILLA | — |  |  |
| smell | lifeprint | AMARILLA | — |  |  |
| smile | lhts | ROJA | contacto con la cara (W), forma |  |  |
| smoking | lhts | ROJA | contacto con la cara |  |  |
| snail | lifeprint | ROJA | dedos abiertos o cerrados |  |  |
| snake | lhts | ROJA | contacto con la cara |  |  |
| snap | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| sneakers | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| sneeze | lhts | ROJA | desfase |  |  |
| snow | lifeprint | AMARILLA | — |  |  |
| snowboard | lhts | ROJA | contacto entre manos, forma, forma en algunos tramos |  |  |
| snowboarding | lhts | ROJA | forma, forma en algunos tramos |  |  |
| snowman | lhts | AMARILLA | — |  |  |
| snowmobiling | lhts | ROJA | contacto con la cara, forma (W), forma en algunos tramos |  |  |
| so so | lhts | ROJA | forma, forma en algunos tramos |  |  |
| soap | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos, tamaño del recorrido (W) |  |  |
| soccer | lhts | ROJA | forma, forma en algunos tramos (W) |  |  |
| social media | lhts | AMARILLA | — |  | recorrido |
| social worker | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| sociology | lhts | ROJA | forma en algunos tramos |  |  |
| socks | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| soda pop coke | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| soft | lhts | ROJA | forma, forma en algunos tramos (M) |  |  |
| softball | lhts | ROJA | contacto con la cara, forma (W) |  |  |
| software | lhts | ROJA | forma, forma en algunos tramos, tamaño del recorrido |  |  |
| software engineer | lhts | ROJA | forma, forma en algunos tramos |  |  |
| soldier | lhts | ROJA | forma en algunos tramos |  |  |
| sometimes | lhts | ROJA | forma en algunos tramos |  |  |
| son | lhts | ROJA | forma, forma en algunos tramos |  |  |
| soon | lifeprint | ROJA | contacto con la cara, forma en algunos tramos, lugar (M) |  |  |
| sophomore | lhts | ROJA | contacto con la cara |  |  |
| sore throat | lhts | ROJA | forma, forma en algunos tramos, lugar (M) |  | recorrido |
| sorry | lhts | AMARILLA | — |  |  |
| soup | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| sour | lhts | AMARILLA | — |  | recorrido |
| southeast | lifeprint | ROJA | forma |  |  |
| southwest | lifeprint | AMARILLA | — |  |  |
| spaghetti | lhts | ROJA | forma |  |  |
| spain | lifeprint | AMARILLA | — |  |  |
| spanish | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| specialist | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| speech | lhts | AMARILLA | — |  |  |
| speeding | lhts | AMARILLA | — |  |  |
| spell | lhts | AMARILLA | — |  |  |
| spell again | lhts | ROJA | forma, forma en algunos tramos |  |  |
| spice | lhts | ROJA | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| spicy | lhts | ROJA | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| spider | lhts | ROJA | forma, forma en algunos tramos |  |  |
| spinach | lhts | ROJA | forma, forma en algunos tramos |  |  |
| spirit | lhts | ROJA | forma, forma en algunos tramos |  |  |
| spit | lifeprint | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| sports | lhts | ROJA | forma, forma en algunos tramos |  |  |
| sprain | lhts | ROJA | forma en algunos tramos, forma (M) |  |  |
| spring | lhts | AMARILLA | — |  |  |
| squirrel | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| stadium | lhts | ROJA | dedos abiertos o cerrados, forma (W), forma en algunos tramos |  |  |
| staff | lifeprint | AMARILLA | — |  |  |
| stage | lhts | ROJA | forma, forma en algunos tramos |  |  |
| stairs | lhts | ROJA | forma, forma en algunos tramos |  |  |
| stand | lhts | ROJA | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| staple | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| star | lhts | ROJA | contacto con la cara, forma en algunos tramos |  |  |
| starbucks gift card | lhts | ROJA | forma en algunos tramos |  | recorrido |
| starfish | lhts | ROJA | contacto entre manos, forma, forma en algunos tramos |  |  |
| stars | lhts | ROJA | forma (W), forma en algunos tramos |  |  |
| start | lhts | ROJA | forma, forma en algunos tramos, tamaño del recorrido (M) |  |  |
| state | lifeprint | AMARILLA | — |  |  |
| stay | lifeprint | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| steak | lhts | ROJA | contacto con la cara (W) |  |  |
| step | lhts | AMARILLA | — |  | recorrido |
| stickers | lhts | ROJA | contacto entre manos (W), forma, forma en algunos tramos |  |  |
| stingray | lhts | ROJA | contacto entre manos, forma, forma en algunos tramos |  |  |
| stink | lifeprint | ROJA | forma en algunos tramos |  |  |
| stockings | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| stop | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| store | lhts | ROJA | forma, forma en algunos tramos |  |  |
| store manager | lhts | ROJA | forma, forma en algunos tramos |  |  |
| storm | lhts | ROJA | forma (W) |  |  |
| story | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| straight hair | lhts | AMARILLA | — |  |  |
| strange | lhts | ROJA | forma, forma en algunos tramos |  |  |
| strawberry | lifeprint | ROJA | contacto con la cara (W) |  |  |
| stress | lhts | ROJA | forma, forma en algunos tramos, tamaño del recorrido (M) |  |  |
| string beans | lhts | ROJA | forma, forma en algunos tramos |  |  |
| stripes | lhts | AMARILLA | — |  |  |
| strong | lifeprint | ROJA | forma |  |  |
| stubborn | lhts | ROJA | forma |  |  |
| student | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| student center | lhts | ROJA | forma, forma en algunos tramos |  |  |
| study | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| stuffing | lhts | ROJA | forma (W), forma en algunos tramos |  |  |
| stupid | lhts | AMARILLA | — |  |  |
| subscribe | lifeprint | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| subtract | lhts | AMARILLA | — |  |  |
| subway | lhts | ROJA | contacto con la cara (W), forma en algunos tramos (W) |  |  |
| suit | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| summer | lhts | ROJA | forma, forma en algunos tramos |  |  |
| sun | lhts | ROJA | dedos abiertos o cerrados |  |  |
| sunday | lhts | ROJA | contacto con la cara (W) |  |  |
| sunglasses | lhts | AMARILLA | — |  |  |
| sunscreen | lhts | ROJA | forma, forma en algunos tramos |  |  |
| sunset | lifeprint | ROJA | dedos abiertos o cerrados, contacto con la cara, forma, forma en algunos tramos, mano dentro del cuerpo (M) |  |  |
| super bowl | lhts | AMARILLA | — |  |  |
| supervisor | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| supplies items things | lhts | ROJA | contacto entre manos, forma, forma en algunos tramos |  |  |
| support | lhts | ROJA | forma, forma en algunos tramos |  |  |
| supreme court | lhts | ROJA | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| surf | lhts | ROJA | contacto entre manos (W), forma (W) |  |  |
| surfing | lhts | ROJA | forma, forma en algunos tramos |  |  |
| surgeon | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| surgery | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  | recorrido |
| surprise | lhts | AMARILLA | — |  |  |
| sushi | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| suv | lhts | AMARILLA | — |  |  |
| sweat | lhts | AMARILLA | — |  |  |
| sweater | lhts | ROJA | forma en algunos tramos |  |  |
| sweatshirt | lhts | AMARILLA | — |  |  |
| sweep | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| sweet | lhts | ROJA | forma, forma en algunos tramos |  |  |
| sweet potato | lhts | ROJA | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| sweetheart | lhts | AMARILLA | — |  | recorrido |
| swim | lhts | ROJA | forma, forma en algunos tramos |  |  |
| swimming | lhts | AMARILLA | — |  |  |
| swimsuit | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| t | lhts | ROJA | forma (W) |  | recorrido |
| table | lhts | AMARILLA | — |  |  |
| taco | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| taco bell | lhts | ROJA | forma en algunos tramos |  |  |
| take away | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| take care | lhts | ROJA | forma, forma en algunos tramos, lugar (M) |  |  |
| talk | lhts | ROJA | contacto con la cara (W) |  |  |
| talkative | lhts | ROJA | contacto con la cara |  | recorrido |
| tall | lhts | ROJA | contacto con la cara (W), forma en algunos tramos |  |  |
| tan | lifeprint | ROJA | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| tank top | lhts | AMARILLA | — |  |  |
| tape | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos, tamaño del recorrido (M) |  |  |
| target | lifeprint | ROJA | contacto con la cara (W), forma |  |  |
| taste | lifeprint | AMARILLA | — |  | forma y recorrido |
| tattoo | lifeprint | ROJA | mano dentro del cuerpo (M) |  |  |
| tax | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| tea | lifeprint | ROJA | contacto entre manos, forma, forma en algunos tramos |  |  |
| teacher | lhts | ROJA | forma, forma en algunos tramos |  |  |
| tear | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| tease | lhts | ROJA | dedos abiertos o cerrados, contacto con la cara, forma en algunos tramos (W), lugar (M) |  |  |
| technician | lhts | ROJA | forma, forma en algunos tramos |  |  |
| technology | lhts | ROJA | contacto con la cara |  |  |
| technology center | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos (W) |  |  |
| teen | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| teenager | lifeprint | ROJA | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| telephone | lhts | ROJA | contacto con la cara (W) |  |  |
| tell | lhts | ROJA | forma, forma en algunos tramos |  |  |
| temperature | lhts | ROJA | contacto con la cara, contacto entre manos (W) |  |  |
| ten | lifeprint | AMARILLA | — |  | recorrido |
| tennis | lifeprint | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| tent | lhts | ROJA | contacto con la cara (W), forma |  |  |
| terrified | lhts | ROJA | forma en algunos tramos |  |  |
| test | lhts | ROJA | forma, forma en algunos tramos |  |  |
| texas | lhts | ROJA | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| text | lhts | ROJA | tamaño del recorrido |  |  |
| texting | lhts | ROJA | forma, forma en algunos tramos, tamaño del recorrido |  |  |
| thai food | lhts | ROJA | forma, forma en algunos tramos |  |  |
| thankful | lhts | ROJA | contacto con la cara, tamaño del recorrido |  |  |
| thanksgiving | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| that | lifeprint | AMARILLA | — |  |  |
| theater | lhts | ROJA | forma, forma en algunos tramos |  |  |
| therapy | lhts | ROJA | forma, forma en algunos tramos, tamaño del recorrido (M), lugar (M) |  |  |
| there | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| thermometer | lhts | ROJA | contacto con la cara (W), contacto entre manos (W) |  |  |
| they | lhts | ROJA | dedos abiertos o cerrados |  |  |
| thin | lhts | ROJA | forma, forma en algunos tramos |  |  |
| things | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| think | lifeprint | AMARILLA | — |  |  |
| think self | lhts | AMARILLA | — |  |  |
| thirsty | lhts | ROJA | contacto con la cara (W) |  |  |
| thirteen | lhts | AMARILLA | — |  | recorrido |
| thirty | lhts | ROJA | forma |  |  |
| thirty five dollars | lifeprint | AMARILLA | — |  |  |
| this | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| thought disappear | lifeprint | ROJA | forma en algunos tramos |  |  |
| three | lhts | ROJA | contacto con la cara, forma en algunos tramos |  |  |
| three fifty dollars | lifeprint | AMARILLA | — |  |  |
| thrilled | lhts | AMARILLA | — | Conserva el dedo medio doblado y el recorrido. |  |
| throw | lhts | AMARILLA | — |  |  |
| throw up | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| thunder | lhts | ROJA | forma, forma en algunos tramos |  |  |
| thunderstorm | lhts | ROJA | forma en algunos tramos |  |  |
| thursday | lhts | ROJA | forma |  |  |
| ticket | lhts | ROJA | forma (W), forma en algunos tramos |  |  |
| tie | lhts | ROJA | tamaño del recorrido (M) |  |  |
| tiger | lhts | ROJA | contacto con la cara, tamaño del recorrido |  |  |
| tiktok | lhts | ROJA | forma |  | recorrido |
| time | lifeprint | ROJA | mano dentro del cuerpo (M) |  |  |
| tips | lhts | ROJA | contacto entre manos, forma, forma en algunos tramos |  |  |
| tired | lhts | AMARILLA | — |  |  |
| tissue paper | lhts | ROJA | forma en algunos tramos |  |  |
| toast | lhts | ROJA | contacto con la cara |  |  |
| today | lhts | ROJA | dedos abiertos o cerrados |  |  |
| together | lhts | ROJA | forma, forma en algunos tramos, lugar (M) |  |  |
| toilet paper | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| tomato | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| tomorrow | lhts | ROJA | forma en algunos tramos |  |  |
| too big | lhts | ROJA | forma, forma en algunos tramos |  |  |
| too small | lhts | ROJA | forma, forma en algunos tramos |  | recorrido |
| toothbrush | lhts | ROJA | forma, forma en algunos tramos |  |  |
| toothpaste | lhts | ROJA | forma |  |  |
| tornado | lhts | ROJA | forma, forma en algunos tramos |  |  |
| tornado siren | lhts | ROJA | forma, forma en algunos tramos |  |  |
| tortilla | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| touchdown | lhts | AMARILLA | — |  | recorrido |
| tournament | lifeprint | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| toy | lhts | ROJA | forma en algunos tramos |  |  |
| toys | lhts | ROJA | forma (W) |  | recorrido |
| track | lhts | ROJA | forma (W), forma en algunos tramos |  |  |
| train | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  | recorrido |
| train go sorry | lhts | ROJA | forma, forma en algunos tramos |  |  |
| train station | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| trainer | lhts | ROJA | forma, forma en algunos tramos |  |  |
| trash | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| travel | lhts | AMARILLA | — |  | recorrido |
| travel around | lhts | ROJA | forma, forma en algunos tramos |  |  |
| tree | lhts | AMARILLA | — |  |  |
| trigonometry | lhts | ROJA | forma, forma en algunos tramos |  |  |
| trillion | lifeprint | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| trinity | lhts | ROJA | contacto con la cara (W) |  |  |
| trip | lhts | ROJA | forma, forma en algunos tramos |  |  |
| trolley | lhts | AMARILLA | — |  |  |
| trounce | lifeprint | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| truck | lhts | ROJA | forma |  |  |
| truck driver | lhts | ROJA | forma, forma en algunos tramos |  |  |
| true | lhts | ROJA | contacto con la cara (W) |  |  |
| trump | lifeprint | AMARILLA | — |  |  |
| trust | lhts | ROJA | forma, forma en algunos tramos |  |  |
| tuesday | lhts | AMARILLA | — |  |  |
| turkey | lhts | ROJA | lugar (M) |  |  |
| turtle | lhts | ROJA | forma, forma en algunos tramos (W) |  |  |
| turtleneck | lifeprint | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos, tamaño del recorrido (M) |  |  |
| tutor | lhts | ROJA | forma, forma en algunos tramos |  |  |
| tv | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| twelve | lhts | ROJA | forma |  |  |
| twenty | lhts | AMARILLA | — |  | recorrido |
| twenty dollars | lifeprint | ROJA | dedos abiertos o cerrados |  |  |
| twenty eight | lhts | ROJA | contacto con la cara |  |  |
| twenty five | lhts | AMARILLA | — |  |  |
| twenty four | lhts | ROJA | contacto con la cara (W) |  |  |
| twenty nine | lhts | ROJA | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| twenty one | lhts | ROJA | contacto con la cara |  |  |
| twenty seven | lhts | ROJA | dedos abiertos o cerrados, contacto con la cara, forma |  |  |
| twenty six | lhts | ROJA | contacto con la cara (W) |  |  |
| twenty three | lhts | AMARILLA | — |  | recorrido |
| twenty two | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| twitter | lhts | ROJA | contacto con la cara (W), forma |  | recorrido |
| two | lhts | AMARILLA | — |  |  |
| two dollars | lifeprint | AMARILLA | — |  |  |
| u | lhts | AMARILLA | — |  |  |
| umbrella | lhts | ROJA | forma |  |  |
| uncle | lhts | ROJA | forma |  |  |
| under | lifeprint | AMARILLA | — |  |  |
| understand | lhts | ROJA | forma en algunos tramos |  |  |
| underwear | lifeprint | AMARILLA | — |  |  |
| unified | lhts | ROJA | contacto entre manos, forma en algunos tramos, lugar (M) |  |  |
| uniform | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| united states | lhts | ROJA | forma, forma en algunos tramos |  |  |
| university | lhts | ROJA | forma en algunos tramos (W) |  |  |
| upset | lifeprint | ROJA | forma, mano dentro del cuerpo (M) |  |  |
| user name | lhts | AMARILLA | — |  |  |
| v | lhts | AMARILLA | — |  | recorrido |
| v neck | lhts | AMARILLA | — |  | recorrido |
| vacation | lhts | ROJA | forma, forma en algunos tramos |  |  |
| vaccine | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| valentines day | lhts | AMARILLA | — |  |  |
| vampire | lhts | ROJA | forma |  |  |
| van | lhts | ROJA | forma, forma en algunos tramos |  | recorrido |
| vary | lhts | ROJA | forma, forma en algunos tramos |  |  |
| vegetable | lifeprint | ROJA | contacto con la cara |  |  |
| vegetables | lhts | ROJA | contacto con la cara |  |  |
| vermont | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| verse | lifeprint | AMARILLA | — |  |  |
| vet | lhts | ROJA | forma, forma en algunos tramos |  |  |
| veteran | lhts | ROJA | forma, forma en algunos tramos |  |  |
| veterans day | lhts | AMARILLA | — |  | recorrido |
| vice president | lhts | ROJA | forma, forma en algunos tramos |  |  |
| video | lhts | ROJA | forma (M) |  |  |
| video game | lhts | AMARILLA | — |  | forma y recorrido |
| video games | lhts | ROJA | dedos abiertos o cerrados |  | recorrido |
| visit | lhts | ROJA | contacto con la cara |  |  |
| vitamins | lhts | AMARILLA | — |  |  |
| volleyball | lhts | AMARILLA | — |  |  |
| volunteer | lhts | ROJA | forma en algunos tramos |  | recorrido |
| vote | lhts | ROJA | forma, forma en algunos tramos |  |  |
| w | lhts | AMARILLA | — |  |  |
| waffle | lhts | ROJA | contacto entre manos, forma, forma en algunos tramos |  |  |
| wait | lhts | AMARILLA | — |  |  |
| waiting room | lhts | ROJA | forma, forma en algunos tramos |  |  |
| wake up | lifeprint | ROJA | dedos abiertos o cerrados, forma |  |  |
| walk | lhts | ROJA | forma, forma en algunos tramos |  |  |
| wallet | lhts | ROJA | contacto entre manos, forma, forma en algunos tramos |  |  |
| walmart | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| want | lhts | ROJA | forma, forma en algunos tramos |  |  |
| war | lhts | AMARILLA | — |  |  |
| warm | lhts | ROJA | dedos abiertos o cerrados |  |  |
| warning | lhts | ROJA | forma, forma en algunos tramos |  |  |
| washington | lhts | ROJA | forma |  |  |
| washington dc | lhts | AMARILLA | — |  |  |
| watch | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos, tamaño del recorrido (M) |  |  |
| water | lhts | ROJA | contacto con la cara (W) |  |  |
| water hose | lhts | ROJA | dedos abiertos o cerrados, contacto con la cara, forma, forma en algunos tramos |  |  |
| water polo | lhts | AMARILLA | — |  |  |
| wave | lhts | ROJA | forma, forma en algunos tramos |  |  |
| waves | lhts | ROJA | forma, forma en algunos tramos |  |  |
| wavy hair | lhts | AMARILLA | — |  |  |
| weak | lhts | ROJA | forma, forma en algunos tramos |  |  |
| weapon | lhts | ROJA | forma, forma en algunos tramos |  |  |
| weather | lifeprint | ROJA | forma |  |  |
| web developer | lhts | ROJA | forma en algunos tramos (W) |  |  |
| wedding coordinator | lhts | ROJA | contacto entre manos, forma, forma en algunos tramos, tamaño del recorrido (M) |  |  |
| wednesday | lhts | AMARILLA | — |  |  |
| week | lhts | ROJA | forma, forma en algunos tramos (W) |  |  |
| weekend | lhts | ROJA | contacto con la cara, forma |  |  |
| weeks | lhts | ROJA | forma, forma en algunos tramos |  |  |
| weightlifting | lhts | ROJA | forma |  |  |
| welder | lhts | ROJA | forma, forma en algunos tramos |  |  |
| well built | lhts | AMARILLA | — |  |  |
| werewolf | lhts | ROJA | contacto con la cara |  |  |
| wet | lifeprint | ROJA | forma |  |  |
| whale | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| what | lifeprint | ROJA | forma |  |  |
| whatever | lifeprint | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| whats up | lhts | AMARILLA | — |  |  |
| wheelchair | lhts | ROJA | forma, forma en algunos tramos |  |  |
| when | lifeprint | ROJA | contacto entre manos, forma, forma en algunos tramos |  | recorrido |
| where | lifeprint | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| which | lifeprint | AMARILLA | — |  |  |
| white | lhts | ROJA | forma en algunos tramos |  |  |
| who | plantilla | ROJA | dedos abiertos o cerrados |  | forma y recorrido |
| whole foods | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| why | lifeprint | AMARILLA | — |  |  |
| wife | lhts | ROJA | dedos abiertos o cerrados, contacto con la cara (W), forma, forma en algunos tramos |  |  |
| wifi | lhts | ROJA | forma |  |  |
| will | lhts | ROJA | forma, forma en algunos tramos, lugar (M) |  |  |
| win | lhts | ROJA | dedos abiertos o cerrados, forma, forma en algunos tramos |  |  |
| wind | lhts | AMARILLA | — |  |  |
| window | lhts | ROJA | contacto con la cara |  |  |
| windy | lhts | ROJA | forma, forma en algunos tramos |  |  |
| wine | lhts | ROJA | dedos abiertos o cerrados, contacto con la cara (W) |  |  |
| winning | lhts | ROJA | contacto con la cara (W), forma, forma en algunos tramos |  |  |
| winter | lifeprint | AMARILLA | — |  |  |
| wireless | lhts | AMARILLA | — |  |  |
| wise | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| wise men | lhts | AMARILLA | — |  |  |
| witch | lhts | ROJA | dedos abiertos o cerrados, contacto con la cara, contacto entre manos, forma, forma en algunos tramos |  |  |
| withdraw | lhts | ROJA | forma, forma en algunos tramos |  |  |
| woah | lifeprint | AMARILLA | — |  |  |
| wolf | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| woman | lhts | AMARILLA | — |  |  |
| wool | lhts | ROJA | contacto con la cara |  |  |
| work | lhts | ROJA | forma, forma en algunos tramos |  |  |
| worried | lhts | AMARILLA | — |  |  |
| worry | lhts | ROJA | contacto con la cara (W) |  |  |
| worse | lifeprint | ROJA | forma, forma en algunos tramos (M) |  |  |
| worship | lhts | ROJA | contacto con la cara (W), forma |  |  |
| wow | lhts | ROJA | contacto entre manos, forma (W), forma en algunos tramos |  |  |
| wreath | lhts | ROJA | contacto con la cara (W), contacto entre manos, forma en algunos tramos |  |  |
| wrestling | lhts | ROJA | tamaño del recorrido (M) |  |  |
| wrinkles | lhts | ROJA | contacto con la cara, forma, tamaño del recorrido |  |  |
| write | lhts | ROJA | forma (W), forma en algunos tramos |  |  |
| wrong | lhts | ROJA | contacto con la cara (W) |  |  |
| x | lhts | ROJA | forma en algunos tramos |  |  |
| x ray | lhts | ROJA | contacto con la cara (W) |  |  |
| xylophone | lifeprint | ROJA | forma, forma en algunos tramos |  |  |
| y | lhts | AMARILLA | — |  | recorrido |
| year | lhts | ROJA | tamaño del recorrido |  |  |
| years old | lhts | AMARILLA | — |  |  |
| yellow | lifeprint | AMARILLA | — |  |  |
| yes | lhts | ROJA | forma, forma en algunos tramos |  |  |
| yes i understand | lhts | ROJA | forma en algunos tramos (W) |  |  |
| yes please | lhts | AMARILLA | — |  |  |
| yesterday | lifeprint | AMARILLA | — |  | nada medible |
| yoga | lhts | ROJA | forma |  |  |
| yogurt | lhts | AMARILLA | — |  |  |
| young | lhts | AMARILLA | — |  |  |
| youtube | lifeprint | ROJA | dedos abiertos o cerrados |  |  |
| yuck | lhts | ROJA | forma en algunos tramos, tamaño del recorrido (M) |  |  |
| z | lhts | AMARILLA | — |  |  |
| zebra | lhts | AMARILLA | — |  |  |
| zipper | lhts | ROJA | mano dentro del cuerpo |  |  |
| zombie | lhts | ROJA | forma, forma en algunos tramos |  |  |
| zoo | lhts | ROJA | contacto con la cara (W) |  |  |
| zoo keeper | lhts | ROJA | contacto con la cara, forma, forma en algunos tramos |  |  |
| zoom | lifeprint | AMARILLA | — |  |  |

<!-- estados:fin -->
