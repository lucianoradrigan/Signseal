# Iteraciones de la tarea de gramática

La tarea está en `docs/TAREA_GRAMATICA.md`. Todo es un borrador: nadie que domine ASL lo ha revisado.

## Punto de partida (2026-12-31)

- **Commit:** `094ef94`, rama `sentences-piloto`, con `git status` limpio salvo la propia tarea.
- **Pruebas:** typecheck bien; 61 archivos y 1 137 pruebas de la web, todas bien.
- **Requisito que no se cumplía:** la ronda de cejas y señas no se había hecho. La persona autorizó empezar igual ("si, empieza la tarea de gramática ahora").
  Por eso, "face" solo se usa donde la cabeza del avatar se mueve de forma visible: las cejas apenas se notan.
- **Respuestas de la persona en `/dev/sentences`:** ninguna guardada.
- **Espacio en el disco principal:** 11 GB libres.

## Iteraciones

| N.º | Categorías | Banco antes | Banco después | Qué falta |
|---|---|---|---|---|
| 1 | 13, 8 y 9 (preguntas y tiempo, have, auxiliares); de paso, la base de todas | El programa anterior no tenía estos estados: no se podía medir | Primera medida del programa nuevo: 107 de 140. Al cerrar: 140 de 140 | Oraciones que nadie haya visto |
| 2 | 3, 10 y 12 (do, terminaciones, negación) | 140 de 140; ronda 1: 11 de 20, con 9 tipos de fallo nuevos | 160 de 160 | Seguir con las demás categorías |
| 3 | 5, 6 y 7 (preposiciones, conectores, it y there) | 160 de 160; ronda 2A: 16 de 20, con 4 tipos nuevos | 180 de 180 | Verbos en -s, horas, permiso con "may" |
| 4 | 1, 2, 4, 15 y 16 (artículos, be, to, expresiones, sentidos); de paso, 9 y 13 | 180 de 180; ronda 2B: 17 de 20, con 6 tipos nuevos | 200 de 200 | Seguir con 11 y 14, y rondas nuevas |
| 5 | 11, 14 y 16 (pronombres, intensidad, sentidos); de paso, preguntas dentro de otra oración | 200 de 200; ronda 3A: 17 de 20 y 3B: 16 de 20, con 6 tipos nuevos | 244 de 244 | Las 16 categorías ya están revisadas; faltan dos rondas seguidas sin un tipo nuevo |
| 6 | 2, 5, 7 y 13 (was al preguntar, lugares, it, preguntas con sujeto) | 244 de 244; ronda 4A: 13 de 20 y 4B: 16 de 20, con 7 tipos nuevos | 284 de 284 | Dos rondas seguidas sin un tipo nuevo |
| 7 | 7, 9, 12 y 13 (that, must not, edad, when, direcciones) | 284 de 284; 170 oraciones propias miradas una por una: 12 fallos | 295 de 295 | Dos rondas seguidas sin un tipo nuevo |
| 8 | 5, 7, 12, 13 y 16 (fechas, hasta dónde niega la cabeza, deletreo, before) | 295 de 295; ronda 5A: 16 de 20 y 5B: 15 de 20, con 7 tipos nuevos | 335 de 335 | Dos rondas seguidas sin un tipo nuevo |
| 9 | 5, 7, 13 y 16 (by con fecha, it, sentidos de leave, work y one) | 335 de 335; 80 oraciones propias: 1 fallo; ronda 6A: 19 de 20, sin tipos nuevos; 6B: 14 de 20, con 1 tipo nuevo | 375 de 375 | Dos rondas seguidas sin un tipo nuevo |
| 10 | 4, 7, 9, 15 y 16 (must para suponer, it takes, about to, frases hechas) | 375 de 375; ronda 7A: 13 de 20, con 1 tipo nuevo; 7B: 18 de 20, sin tipos nuevos; 80 oraciones propias: 7 detalles | 421 de 421 | Dos rondas seguidas sin un tipo nuevo |
| 11 | 6, 8, 13, 15 y 16 (have got to, perfecto al preguntar, in ten minutes, listas de días, pregunta y afirmación) | 421 de 421; ronda 8A: 18 de 20, con 1 tipo nuevo; 8B: 14 de 20, con 4; 66 oraciones propias: 7 fallos | 466 de 466 | Dos rondas seguidas sin un tipo nuevo |
| 12 | 2, 5, 11, 12, 13 y 15 (wasn't, why don't we, relativos, tratamientos, take off) | 466 de 466; ronda 9A: 18 de 20 y 9B: 17 de 20, con 2 tipos nuevos | 506 de 506 | Dos rondas seguidas sin un tipo nuevo |
| 13 | 6, 8, 9, 13 y 16 (should have, when dentro de otra parte, fiestas, who made it) | 506 de 506; ronda 10A: 15 de 20, sin tipos nuevos; 10B: 12 de 20, con 1 tipo nuevo | 547 de 547 | Dos rondas seguidas sin un tipo nuevo |
| 14 | 5, 7, 9, 10, 13 y 14 (duraciones, Monday through Friday, permiso con you may, comparativos sin seña, avisos de at/on/in) | 547 de 547; 76 oraciones propias: 2 fallos; ronda 11A: 17 de 20 y 11B: 13 de 20, con 2 tipos nuevos | 589 de 589 | Dos rondas seguidas sin un tipo nuevo |
| 15 | 2, 7, 13 y 16 (it dentro de otra pregunta, get, fechas al preguntar, the day after tomorrow, horas) | 589 de 589; ronda 12A: 16 de 20, con 1 tipo nuevo; 12B: 18 de 20, sin tipos nuevos; 72 oraciones propias: 6 detalles | 634 de 634 | Dos rondas seguidas sin un tipo nuevo |
| 16 | 2, 3, 5, 7, 9 y 16 (if I were you, sujeto de dos personas al preguntar, it vacío, leaves y fall, leave X on, unless) | 634 de 634; ronda 13A: 15 de 20, sin tipos nuevos; 13B: 17 de 20, con 2 tipos nuevos | 677 de 677 | Dos rondas seguidas sin un tipo nuevo |
| 17 | 4, 13 y 16 (put … on the table, saludo antes de la pregunta, come in blue) | 677 de 677; ronda 14A: 17 de 20 y 14B: 20 de 20 tras corregir 4 respuestas esperadas; **ninguna trajo un tipo nuevo** | 717 de 717 | Cierre: reserva, capturas, pruebas completas e informe |
| 18 | 8 y 16, y el banco mismo (lista de señas, FINISH TOUCH) | Con la lista real: 655 de 717 antes, 717 de 717 después; página y banco iguales en 714 de 714 | 717 de 717 | Repetir dos rondas seguidas con la lista correcta |
| 19 | 8, 13 y 16 (el pasado de cada parte, was con una duración, run into, all the time, check, get) | 717 de 717; con la lista correcta, ronda 15A: 16 de 20 y 15B: 17 de 20, con 2 tipos nuevos | 760 de 760 | Dos rondas seguidas sin un tipo nuevo |
| 20 | 9 y 16 (going to con un sujeto con nombre al preguntar, went out) | 760 de 760; con la lista correcta, ronda 16A: 19 de 20 y 16B: 19 de 20; **ninguna trajo un tipo nuevo: meta cumplida** | 802 de 802 | Cierre: capturas, pruebas completas e informe |

**Reserva:** SHA-256 `2f5ebdd4a105a2440106113507883ca04d79aa93faecfa6ea8374247f44dd220`, tal como la entregó el subagente. No se abre ni se ejecuta hasta el final.


## Notas

- **Respuesta esperada corregida (t095, "I saw many birds"):** el banco decía `signed` porque "saw" está en la lista de señas. Esa seña es CUT (video `j80H39I-yG4`, "CUT"), así que es
  `changed` (SEE), por G05.
- **"replaced" y "changed" no son lo mismo:** `changed` es la forma base de la misma palabra (went → GO); `replaced`, la seña de otra (will → FUTURE). Se dejan los dos.
- **Pruebas del piloto que cambiaron de respuesta** porque la tarea define estados nuevos: "to" en "go to" pasa de omitida a `inside`; "Do" y "Are" al preguntar, a `face`; "Last" y "My" en NAME, a
  `replaced`; y lo que falta ahora se deletrea.
- **Para Look up, sin tocar nada:** "saw" muestra CUT; "flat", APARTMENT; "electric", BATTERY; "stuffed", FULL. Aquí están bloqueadas.
- **Correcciones tras la ronda 1.** x102 ("You're hungry, aren't you?"): `aren't` pasa de `replaced` a `face`; con NOT, el avatar diría lo contrario, y S 3 y G03 cierran la pregunta con YOU. x120: "ago" pasa
  de `missing` a `replaced`, porque el título del video de PAST de Lifeprint incluye "ago" (G71). t011 y t121 ("what kind of music", "how many brothers"): el grupo ya no se mueve al final; el único ejemplo de las
  fuentes con un grupo así (S 4) lo deja delante. La reserva puede esperar lo de antes: no se mira y se publicará lo que salga.
- **Caras miradas en el avatar (iteración 2):** la negación mueve la cabeza; en la condición y la pregunta WH casi no se nota nada, así que ningún aviso dice que ese gesto se vea.
- **Corrección tras la ronda 2A.** x210 ("There was no milk…"): `no` pasa de `signed` a `replaced` (NONE), por S 3 (G74).
- Lo que falta se deletrea sin la terminación (JUMP, no JUMPED): S 5 y 6 dicen que las terminaciones se dejan fuera.
- **Correcciones tras la ronda 2B.** x224 ("You shouldn't…"): `shouldn't` queda en `missing`, porque ninguna fuente de la tabla dice cómo se seña; la cara sí niega. x225 ("May I use your phone?"): `may` pasa de `replaced` a `missing`,
  porque ahí pide permiso y MAYBE diría "quizás" (G67).
- **Verificador:** contaba como perdida una palabra con apóstrofo final ("My parents' house"). No se perdía nada; ahora compara bien.
- **Sin fuente, así que queda como está:** "have + never" sigue saliendo FINISH NEVER, porque G39 lo dice así y ninguna fila habla de los dos juntos. "Too tired to cook" se muestra palabra por palabra, con un aviso de que puede parecer lo contrario.
- **Corrección tras la ronda 4A.** x414 ("…it might get cold later"): `later` queda en su lugar, como "early" en el banco; G08 avisa que mover siempre el tiempo suena raro.
- **Sin fuente:** la voz pasiva con "by" ("The food was eaten by the dog") se muestra palabra por palabra, y el aviso dice que puede parecer lo contrario. "must not" ya no usa NEED NOT, que diría "no hace falta".
- **Corrección tras la ronda 5A.** x512 ("…before dinner"): `before` pasa de `signed` a `missing`. Su clip es el de PAST (título del video: "PAST, was, were, ago, before"; D-DIC, P-07) y aquí diría "pasado".
- Un número sin seña ("1950") se muestra cifra por cifra, con un aviso; antes desaparecía de la secuencia.
- **Corrección tras la ronda 6B.** x622 ("…by Friday?"): lo primero es "by", no "Friday", porque el grupo de tiempo se mueve entero (LEEME).
- **G08 y las costumbres (iteración 11):** "at night" y "in the morning" solo van primero si la oración habla del pasado o del futuro, que es lo que dice G08. En "My dog sleeps at night" se quedan en su lugar.
- **Lo que el banco no ve:** solo compara estados y caras. Desde la iteración 12 hay además una prueba con la secuencia exacta de 21 oraciones (18 al principio) (`englishToAsl.test.ts`), porque "bed" → B-E y FOOD EAT DOG pasaban sin aviso.
- **Corrección tras la ronda 10A.** xa16 ("We should have left earlier"): `have` pasa de `replaced` a `missing`, igual que xb20. FINISH diría que ya pasó, y en inglés no pasó; ninguna fila cubre "should have".
- **Avisos corregidos (iteración 14):** "at" en "good at math" u "on" en "on vacation" decían que ASL muestra el lugar con el espacio. No hay ningún lugar: ahora el aviso lo dice.
- **Error del banco, hallado al mirar las capturas (iteración 18).** `senas.json` traía 2 081 señas y la página tiene 2 018: sobraban 63 que la app deletrea o no muestra, porque su video no enseña la seña (`this`, `computer`, `game`, `apartment`, `purse`, `start`, `finish touch`…). La página nunca mostró una seña falsa, pero el banco daba por buenas señas que ella no tiene. Se regeneró la lista con el código de la página y se corrigieron 62 respuestas esperadas: 58 palabras sin seña pasan a `missing` y, en cuatro oraciones con "been to", `been` pasa a `missing` (FINISH más T-O-U-C-H deletreada, G40). La fuente es la lista de la propia página. `node tools/audit/gramatica_pagina.mjs` compara ahora la página con el banco.
- **La reserva se midió con la lista equivocada.** Se ejecutó una sola vez, antes de hallar este error (commit 871f2d1): 54 de 60. No se repitió ni se corrigió, así que ese resultado puede ser algo mejor o algo peor de lo que daría la página.
- **Rondas 14A y 14B:** no trajeron tipos nuevos, pero se midieron con la lista equivocada. Por eso no cuentan para la meta y se repiten.
