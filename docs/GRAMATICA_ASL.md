# Gramática de ASL para el piloto de Sentences (Draft)

Nadie que domine ASL ha revisado esta tabla. Está escrita con palabras propias: no copia textos ni ejemplos de las fuentes. Cada regla de
`apps/web/src/lib/englishToAsl.ts` apunta a una fila por su código (G01…); una regla sin fila no se usa. Las filas "sin usar" quedan anotadas para más adelante.

**Fuentes.** Páginas de Lifeprint, leídas en la web el 2026-12-30: [gramática 1](https://www.lifeprint.com/asl101/pages-layout/grammar.htm) (L1),
[gramática 2](https://www.lifeprint.com/asl101/pages-layout/grammar2.htm) (L2), [tipos de oración](https://www.lifeprint.com/asl101/topics/sentencetypes.htm) (LT),
[sujeto, verbo y objeto](https://www.lifeprint.com/asl101/topics/subject-verb-object-asl-sentence-structure.htm) (LS),
[cara y cabeza](https://www.lifeprint.com/asl101//pages-layout/nonmanualmarkers.htm) (LN) y las subpáginas numeradas (L3 a L26; enlaces al final). Videos de Learn How to Sign,
por código y segundo. **Otros autores**, leídos el 2026-12-31: S, reglas de gramática de Kevin Struxness (enero de 2008; el número es la página del
[PDF](https://media.asldeafined.com/wp-content/uploads/2017/08/26113538/ASL-Grammar-Rules-1-08.pdf)), y H, páginas de Handspeak, de Jolanta Lapiak. F, glosas de intérpretes en [2M-Flores ASL](https://huggingface.co/datasets/facebook/2M-Flores-ASL) (sección propia, abajo). Los códigos que empiezan por L son
siempre de Lifeprint y cuentan como un solo autor. Lifeprint además tiene dos oraciones cortas grabadas: `t0CkhnDRXzk` y `USpER2RCh8g`.

| Código | Regla | Explicación | Fuente | ¿Coinciden? | ¿Por confirmar? |
|---|---|---|---|---|---|
| G01 | Artículos | a, an y the no suelen tener una seña aparte. Si hace falta decir "ese", se señala. En un nombre propio se conservan. | L1; S 3 | Sí, dos autores. Los dos avisan de la excepción de señalar | No |
| G02 | am / is / are en afirmaciones | No hay un verbo aparte. Puede ir en un asentimiento de cabeza, en señalar o en repetir el pronombre. El avatar no asiente: se muestra "simplificado", no omitido. | L1; L2; [LTrue](https://www.lifeprint.com/asl101/pages-signs/t/true.htm); S 4; `fDV9Al8Fgjk` 110–143 | Sí, en que no hay verbo. S añade NOW para el presente | Sí: cuándo hace falta el asentimiento |
| G03 | are / is / do en preguntas de sí o no | No se señan: las cejas arriba y la cabeza un poco adelante hacen la pregunta. Con YOU, el pronombre se puede repetir al final. | [LDo](https://www.lifeprint.com/asl101/pages-signs/d/do.htm); LS; S 1; `rDR3TCT-gzY` 213–231; `TLGGDWCSe2Q` 294–304 | Sí en que no se señan. En repetir YOU, es una opción (S 3; `fDV9Al8Fgjk` 458–475 usa uno solo) | Sí: cuándo se repite YOU |
| G04 | to con un verbo de dirección | La dirección va dentro del movimiento del verbo: GO, COME, GIVE, SEND, TALK, LISTEN… | L1; [LPrep](https://www.lifeprint.com/asl101/topics/preprositions-asl-preposition-incorporation-or-drop.htm); S 5–6; `t0CkhnDRXzk` 2,0–2,4 | Sí, dos autores | No |
| G05 | Pasado (-ed, went) | El verbo no cambia de forma. El pasado sale de una seña de tiempo o del contexto. | L1; L2; S 5; [H145](https://www.handspeak.com/topic/145/) | Sí, tres autores. S conserva unas pocas formas (SAW, GOT…) | No |
| G06 | -ing | Se puede repetir la seña para mostrar que está en curso; muchas veces basta el contexto. El avatar la hace una vez: "simplificado". | L1; L2; S 6 | Sí, dos autores | Sí: qué verbos la repiten y cuántas veces |
| G07 | Plural (-s) | Se puede mostrar con un barrido, repitiendo la seña o con un número. El avatar muestra uno: "simplificado". | L1; L2; S 4; [H163](https://www.handspeak.com/topic/163/) | Sí en que no hay terminación | Sí: qué forma lleva cada palabra |
| G08 | El tiempo primero | En pasado y futuro el tiempo suele abrir la oración, con las cejas arriba. | L1; L2; S 7; H145; `TSJihTL7flc` 391–427 | **No del todo.** L15, L23 y L26 avisan que aplicarla siempre suena raro; S pone excepciones y H145 admite el final | Sí |
| G09 | "last" con un día | Se seña PAST y después el día. LAST significa "el último", no "el anterior". | [LLast](https://www.lifeprint.com/asl101/pages-signs/l/last.htm); S 7; `t0CkhnDRXzk` 0,7–1,7 | Casi: S acepta LAST con el día | Sí |
| G10 | Lo preguntado antes del verbo | En las preguntas grabadas, la cosa va antes del verbo. Es una opción, no el orden básico. | `TLGGDWCSe2Q` 294–304 y 321–329; `fDV9Al8Fgjk` 458–475 | **No.** LS, [L8](https://www.lifeprint.com/asl101/topics/grammar8.htm), [L24](https://www.lifeprint.com/asl101/topics/grammar24.htm) y [L25](https://www.lifeprint.com/asl101/topics/grammar25.htm): lo más común es sujeto, verbo y objeto, y usar siempre el otro orden suena raro | Sí: cuál enseñar |
| G11 | Nombres | Se deletrean la primera vez; después se señala el sitio donde se dejaron. | L1; L2; `TLGGDWCSe2Q` 670–674 | Sí | No |
| G12 | ME o MY con NAME | El video se señala a sí mismo; MY NAME también vale. Fuera de NAME, lo propio lleva MY. | [L19](https://www.lifeprint.com/asl101/topics/grammar19.htm); `TLGGDWCSe2Q` 666–676 | Casi: [L10](https://www.lifeprint.com/asl101/topics/grammar-10.htm) prefiere MY cuando hay posesión | Sí |
| G13 | Describir a alguien | Primero la persona y después su descripción, sin verbo entre las dos. | L2; L5; `fDV9Al8Fgjk` 110–143 | Sí | No |
| G14 | I y me | Es la misma seña: señalarse. | L1; `TLGGDWCSe2Q` 404 | Sí | No |
| G15 | Cara de la pregunta de sí o no | Cejas arriba y cabeza un poco adelante, durante toda la pregunta; la última seña se sostiene. | LT; LN; [L17](https://www.lifeprint.com/asl101/topics/grammar17.htm); `i520LPUkpYc` 260–405; `TLGGDWCSe2Q` 294–304, medido | Casi: L16 pone el peso en el último pronombre, y L17 dice que en una oración larga las cejas no se quedan fijas | Sí: la fuerza |
| G16 | Cara del tema | Cejas arriba mientras se nombra el tema, y una pausa corta antes del comentario. | L1; LT; S 11; `TSJihTL7flc` 317–357; `t0CkhnDRXzk` 1,0–1,7, medido | **No** en la cabeza: adelante (L1, LT, LS) o levantada (S). `aslSpec.json` la inclina hacia atrás | Sí |
| G17 | Orden básico | Con verbo y objeto, lo más común es sujeto, verbo y objeto, como en inglés. Poner el objeto primero sirve para presentar un tema, destacar o ahorrar. | L1; LS; L8; S 1; [H115](https://www.handspeak.com/topic/115/) | Tres autores lo aceptan. Learn How to Sign (`TSJihTL7flc` 136–182) enseña el tema primero como regla | Sí |
| G18 | STORE I GO o I GO STORE | Los dos valen. Lifeprint dice que el segundo es más usado; sus dos videos ponen el lugar al final y así lo hace el piloto. | L2; `t0CkhnDRXzk`; `USpER2RCh8g` | **No:** `eTCYpOGGQOw` 356–371 pone el lugar antes | Sí |
| G19 | Negación | Se niega con la cabeza y las cejas abajo. NOT va antes del verbo; también puede ir al final. | L2; LT; [LNot](https://www.lifeprint.com/asl101/pages-signs/n/not.htm); S 3; `i520LPUkpYc` 160–257 | En la cabeza, sí. En el lugar, no: el video enseña el final | Sí: el lugar |
| G20 | Preguntas con WH | Cejas abajo. Si la pregunta es larga (más de tres señas), la seña WH suele ir al final; en una corta puede abrir. Un grupo como "how many brothers" se queda junto, delante (S 4). | LT; LS; L8; S 1; [H73](https://www.handspeak.com/topic/73/); `fDV9Al8Fgjk` 504–566 | Cejas, sí: tres autores. El lugar es opcional | Sí: el lugar |
| G21 | he / she / it / him / her | Se señala a quien está o al sitio donde se dejó a la persona. Sirve igual como sujeto y como objeto, y no distingue género. | L1; L2; S 11; [H27](https://www.handspeak.com/topic/27/) | Sí, tres autores | No |
| G22 | Afirmar | Un asentimiento acompaña lo que se afirma; una frase neutra no lo lleva. | LT; LN; `i520LPUkpYc` 160–196 | Sí | Sí. Sin usar |
| G23 | Repetir el pronombre al final | También pasa al cerrar una afirmación. | `fDV9Al8Fgjk` 186–230; `rDR3TCT-gzY` 64–108; [L13](https://www.lifeprint.com/asl101/topics/grammar-13.htm); L5 | Casi: L5 dice que con contexto se quita | Sí. Solo con NAME, como en el video |
| G24 | of | Casi siempre se deja fuera; a veces se deletrea o se seña, según la frase. | [L20](https://www.lifeprint.com/asl101/topics/grammar20.htm); S 12 | Sí en que se puede dejar fuera | Sí: qué frases lo llevan |
| G25 | to antes de un verbo | "want to go", "need to go": ese "to" no se seña. | [LNotes](https://www.lifeprint.com/asl101/topics/signingnotes.htm); LPrep; S 6 | Sí, dos autores | No |
| G26 | Preposición dentro del verbo | "look at", "listen to", "wait for", "talk to": la preposición va en el verbo. | LPrep; [H34](https://www.handspeak.com/learn/34/); S 12 | Sí, tres autores | No |
| G27 | on, in, at con el tiempo | Con un día, una fecha o una hora, la preposición se deja fuera. | S 7 y 12; F: 46 de 55 sin preposición | Sí, dos autores | No |
| G28 | in, on, at, under… con un lugar | El sitio se muestra con el espacio, señalando o con la forma de la mano. El avatar no lo hace: "simplificado". | LPrep; H34; S 12 | Sí, tres autores | No |
| G29 | for, from, about, with, by | ASL tiene señas para for, from, about y with, y las usa menos que el inglés. | [LFor](https://www.lifeprint.com/asl101/pages-signs/f/for.htm), LFrom, LAbout, [LWith](https://www.lifeprint.com/asl101/pages-signs/w/with.htm); S 1, 3 y 12 (en sus ejemplos) | Sí para for y from. "by" solo aparece en S | Sí: cuándo se dejan fuera |
| G30 | and | Se usa poco: se cambia por una pausa, un giro de hombros o una lista en los dedos. El avatar no lo hace: "simplificado". | [LAnd](https://www.lifeprint.com/asl101/pages-signs/a/and.htm); S 9; [H471](https://www.handspeak.com/topic/471/) | Sí en que se usa poco. Las tres aceptan también la seña AND | Sí: cuándo se seña |
| G31 | or | Se puede deletrear O-R; también se muestra girando los hombros. | [LOr](https://www.lifeprint.com/asl101/pages-signs/o/or.htm); S 11 | Sí, dos autores | No |
| G32 | but | Se seña (parecida a DIFFERENT, más chica) o se deletrea. Desde el 2026-12-31 el piloto tiene BUT (D-SEN-03). | [LBut](https://www.lifeprint.com/asl101/pages-signs/b/but.htm); S 5 y H471 (la usan); F | **No del todo:** F usa BUT en 12 de 56 y una seña glosada UNDERSTAND en 20 | Sí: cuándo es BUT y cuándo UNDERSTAND |
| G33 | because | Se usa WHY con las cejas arriba, como una pregunta que uno mismo contesta. | [LBecause](https://www.lifeprint.com/asl101/pages-signs/b/because.htm); S 2 y 13; H471 | Sí, tres autores. L acepta también las cejas neutras | No |
| G34 | so entre dos ideas | A veces no se seña y basta el contexto; a veces sí. | L4 (no se seña); S 14 (se seña) | **No** | Sí |
| G35 | it sin referencia | "It is cold", "it is Friday": ese "it" no señala nada y se deja fuera. | [LIt](https://www.lifeprint.com/asl101/pages-signs/i/it.htm); S 12 | Sí, dos autores. A veces se deletrea | No |
| G36 | there is / there are | No señala un lugar. S usa HAVE; L usa un asentimiento o TRUE. | S 10; LTrue | **No** | Sí |
| G37 | have de posesión | HAVE se seña cuando algo es de alguien. | [LHave](https://www.lifeprint.com/asl101/pages-signs/h/have.htm); L9; S 1 | Sí, dos autores | No |
| G38 | have to, must, should | Comparten una seña, NEED/MUST: un golpe fuerte es obligación; dos suaves, consejo. No se seña HAVE. Desde el 2026-12-31 must usa MUST (F: 10 de 12); have to y should siguen con NEED. | [LNeed](https://www.lifeprint.com/asl101/pages-signs/n/need.htm); LNotes; S 6 | Sí para have to y must. Que should comparta la seña solo lo dice L | Sí: should, y ought to |
| G39 | have / has / had con otro verbo | "I have eaten": se usa FINISH, no HAVE. | [LFinish](https://www.lifeprint.com/asl101/pages-signs/f/finish.htm); S 1 | Sí, dos autores | No |
| G40 | have been to | "Have you been there?": FINISH TOUCH. | LFinish; S 1 | Sí, dos autores | No |
| G41 | will, 'll | Se usa FUTURE: la mano plana avanza junto a la cara. | [LWill](https://www.lifeprint.com/asl101/pages-signs/w/will.htm); S 5; H145 | Sí, tres autores | No |
| G42 | will be, can be… | Ese "be" no se seña: basta FUTURE o CAN. | S 5; LNotes | Sí, dos autores | No |
| G43 | can, could | can tiene su seña y puede ir también al final. could usa la misma seña para pedir algo o decir que alguien podía. Para adivinar ("it could rain") no hay fuente. | [LCan](https://www.lifeprint.com/asl101/pages-signs/c/can.htm); [LModal](https://www.lifeprint.com/asl101/topics/modal-verbs-asl.htm); S 5; could: `cEYNUekCC58` (Lifeprint); F: CAN en 8 de 19 | Sí para can | No; "it could" y "could be" salen como faltantes |
| G44 | may, might | Se usa MAYBE. El clip de "may" es el mes, que se deletrea. | [LMaybe](https://www.lifeprint.com/asl101/pages-signs/m/maybe.htm); [LMay](https://www.lifeprint.com/asl101/pages-signs/m/may.htm) | Un solo autor | Sí |
| G45 | would | No hay una seña: "would like" es WANT. En otros casos se dice de otra forma; el piloto la deja fuera y lo avisa. | [LWould](https://www.lifeprint.com/asl101/pages-signs/w/would.htm); S 5 lo nombra entre los auxiliares; F: 0 de 51 usan WOULD | **No** | Sí |
| G46 | was / were | El pasado se dice con una seña de tiempo. Si la oración ya trae una, was va dentro de ella; si no, PAST. | S 5; L1; LTrue | Casi: L dice "seña de tiempo o contexto"; solo S propone PAST | Sí |
| G47 | -s de tercera persona | "She wants": el verbo no cambia. | S 5 | Un solo autor | Sí |
| G48 | Plural con número o cantidad | Con un número o "many", la palabra queda en singular y no se repite. | S 4 | Un solo autor | Sí |
| G49 | 's de posesión | Se puede poner un posesivo después de la persona, o deletrear 's. El avatar no lo hace: "simplificado". | S 10; [H28](https://www.handspeak.com/topic/28/) | Casi: H28 describe los posesivos, no el 's | Sí |
| G50 | mine, yours | Son MY y YOUR, con dos toques. | H28 | Un solo autor | Sí |
| G51 | his, her, its, our, their | ASL los seña con la mano plana hacia la persona. his, her, hers e its son la misma seña. El piloto las tiene desde el 2026-12-31. | H28; LNotes; `Kd_V8gE5-LY` (Lifeprint) | Sí, dos autores | No |
| G52 | don't, isn't, doesn't… | Se seña NOT. "do" no se seña. | S 3; LNot | Casi: L usa NOT con la cabeza; que valga para las contracciones lo dice S | Sí |
| G53 | don't want / know / like | Son una sola seña: la del verbo con la palma girada. El avatar hace NOT y el verbo: "simplificado". | [LDontWant](https://www.lifeprint.com/asl101/pages-signs/d/dont-want.htm), LDontKnow, LDontLike | Un solo autor | Sí |
| G54 | can't, won't | Tienen su propia seña; won't es la misma que REFUSE. SignSeal tiene las dos; WON'T solo se muestra si una persona se niega. | [LCant](https://www.lifeprint.com/asl101/pages-signs/c/cant.htm); S 3; couldn't = CAN'T: `HCmRf_3JdQ4`; WON'T: `u2W72GqhsaM`; "I would never go" = WON'T: [LWould](https://www.lifeprint.com/asl101/pages-signs/w/would.htm) | Sí, dos autores | No |
| G55 | do, does, did, is, are en una pregunta WH; do en una negación | No se señan: la seña WH o NOT ya hacen ese trabajo. | S 1 y 3 (en sus ejemplos); LDo | Sí | No |
| G56 | do con énfasis | "I did go": did se deletrea. "I do like it": va en la fuerza y el asentimiento, que el avatar no hace. | S 5; LDo | Sí para did. Para do, solo L1 habla de afirmar con la cabeza | Sí |
| G57 | do como verbo principal | "I do my homework": ASL tiene una seña general para hacer algo. El piloto la usa solo con tareas y trabajos (D-SEN-03). | LDo; S 11 | Sí, dos autores | No |
| G58 | very, so, too, really | La intensidad va en la fuerza de la seña y en la cara, que el avatar no cambia: "simplificado". really puede ser TRUE. | [LVery](https://www.lifeprint.com/asl101/pages-signs/v/very.htm), [LReally](https://www.lifeprint.com/asl101/pages-signs/r/really.htm); S 10 | Sí, dos autores. L tiene además una seña VERY | No |
| G59 | too con el sentido de "también" | Se usa SAME. | [LToo](https://www.lifeprint.com/asl101/pages-signs/t/too.htm) | Un solo autor | Sí |
| G60 | a lot of, lots of | Con cosas que se cuentan, MANY. Con lo que no se cuenta, MUCH, que SignSeal no tiene. | [LMany](https://www.lifeprint.com/asl101/pages-signs/m/many.htm), LMuch; S 4 (cantidades) | Un solo autor para cada seña | Sí |
| G61 | La condición primero | La parte con "if" va primero, con las cejas arriba. | LT; [LIf](https://www.lifeprint.com/asl101/pages-signs/i/if.htm); S 9; [H87](https://www.handspeak.com/topic/87/); F | Tres autores dicen que va primero. **F, no siempre:** en unas 5 de 17 oraciones con "if" en medio, la condición pasó al principio | Sí: si va siempre primero |
| G62 | when que no pregunta | "When I was seven…": va primero y no usa la seña WHEN de las preguntas. SignSeal no tiene la otra. | S 9 | Un solo autor | Sí |
| G63 | look for | Es una sola seña, SEARCH. | [LSearch](https://www.lifeprint.com/asl101/pages-signs/s/search.htm); LPrep | Un solo autor | Sí |
| G64 | how old | Es OLD con la cara de pregunta WH. | [LOld](https://www.lifeprint.com/asl101/pages-signs/o/old.htm); S 8 (OLD o AGE para la edad) | Casi: S no muestra la pregunta | Sí |
| G65 | last / next con week, month, year, night | Es la misma seña de tiempo con otro movimiento, hacia atrás o hacia adelante. Donde SignSeal no la tiene: "simplificado". | LLast; [LNext](https://www.lifeprint.com/asl101/pages-signs/n/next.htm); S 7 | Sí, dos autores para last week | No |
| G66 | Expresiones | Un grupo de palabras con un solo significado se seña como una idea, no palabra por palabra. | L9; S 13 | Sí, dos autores | No |
| G67 | Palabras con varios sentidos | Cada sentido suele tener su propia seña. | [LLike](https://www.lifeprint.com/asl101/pages-signs/l/like.htm), LMean, LWatch, LRun; `kmpV_-TFMNQ` | Sí, dos autores | No |
| G68 | Palabras sin seña | Lo que no tiene seña se deletrea. Aquí también lo que SignSeal todavía no tiene, y el aviso lo dice. | S 9; L1 | Sí, dos autores | No |
| G70 | Edad | "ten years old": OLD o AGE con el número, sin YEARS. | LOld; S 8 | Sí, dos autores | No |
| G71 | ago | La seña PAST vale también para "ago". El grupo de tiempo va primero (G08). | Título del video de PAST de Lifeprint, en el disco: "PAST, was, were, ago, before" (L) | Un solo autor | Sí |
| G72 | Comparar (taller, the biggest) | MORE y la cualidad, o la cualidad con más fuerza. | S 11 | Un solo autor | Sí |
| G73 | Pedir u ordenar | Puede empezar por el verbo, como en inglés. | S 4 y 6 (en sus ejemplos) | Un solo autor | Sí |
| G74 | no delante de algo | "I have no time": NO o NONE, con la cabeza que niega. | S 3 | Un solo autor | Sí |
| G75 | have … since (sigue pasando) | "I have been tired since Monday": SINCE ya dice "desde entonces hasta ahora"; sin FINISH. | [LSince](https://www.lifeprint.com/asl101/pages-signs/s/since.htm), que la da también como HAVE-BEEN; F: 3 de 3 oraciones con "have … since/for" sin FINISH | Sí, dos fuentes, con pocos casos | No |
| G76 | have + never | "I've never heard of that" es NEVER HEAR THAT, sin FINISH. | L: `wb2JvEIYNew` y `ReiZg1mbzEc`; F: FINISH en 0 de 8 oraciones con never | Sí, dos fuentes | No |
| G77 | have … for + tiempo (sigue pasando) | "For seven years" es SINCE (UP-TO-NOW) SEVEN YEAR, sin FINISH. | L: `hsS7B1gLhQ0`; `1bafo22GHbI` usa ALTOGETHER; F: SINCE en 3 de 5 | Casi: hay más de una forma | Sí |
| G78 | this morning, tonight, this evening | NOW con la parte del día, no THIS. "This weekend" sí lleva THIS (`yCoFFrnj-EA`). | [LThis](https://www.lifeprint.com/asl101/pages-signs/t/this.htm); `oT0GJQFajVs`, `xYqmU3kubvQ`, `KTV8JXb8guQ` | Solo Lifeprint | Sí |
| G69 | He's, that's… | Una contracción se lee como sus dos palabras: he + is, I + will. | S 3 y 7 | Un solo autor, para las negativas | Sí |

## Las reglas contra glosas reales (F: 2M-Flores ASL, `dev`)

999 oraciones de noticias, viajes y enciclopedia, con su glosa. Leídas el 2026-12-31. Licencia CC BY-SA 4.0; atribución: 2M-Belebele, arXiv 2412.08274. Aquí solo hay cifras.

**Cómo leerlo.** Son intérpretes traduciendo del inglés escrito, con frases largas: es un indicio, no la verdad. En estos datos, 997 de las 999 oraciones llevan el mismo número de intérprete, así que casi todo es una sola persona.
La cifra dice en cuántas oraciones con la palabra inglesa aparece la seña en la glosa, no que sea su traducción. Se miraron a mano 15 oraciones por categoría y las de las reglas en duda. "Coincide" y "a veces" siguen los límites de D-SEN-03.

**Formato.** `IX` es señalar; `cl:` o `CL:`, un clasificador; `#PALABRA` o `P-A-L-A-B-R-A`, deletreo; `++`, repetición; `//WHY\\` o `WHY?`, una pregunta que uno mismo contesta; `!PALABRA!`, énfasis. No queda claro qué es BING, qué distingue `#` de los guiones
ni si WILL y FUTURE son la misma seña. Algunas glosas no corresponden a su oración (683 y 684, por ejemplo).

| Categoría | Inglés → glosa | Cifra | Regla | Resultado |
|---|---|---|---|---|
| 1. Artículos | the → THE; a → A; an → AN | 14 de 728; 33 de 368; 0 de 72 | G01 | Coincide |
| 2. be | is/are → IS, ARE; was/were → WAS, WERE; is → TRUE | 1 de 403; 1 de 178; 6 de 256 | G02, G46 | Coincide: no hay verbo. TRUE casi no sale |
| 3. do | do/does/did → DO | 3 de 38, casi todos `#DO` deletreado | G55, G56, G57 | Coincide |
| 4. to | to → TO | 80 de 430 | G04, G25 | Coincide |
| 5. Preposiciones | of; in; on; at | 66 de 452; 93 de 386; 28 de 141; 16 de 93 | G24, G28 | Coincide. "of" también sale deletreado |
| 5. Preposiciones | for; from; about; with; by | 50 de 156; 32 de 112; 11 de 36; 30 de 137; 10 de 98 | G29 | A veces: se señan menos que en inglés |
| 5. Con tiempo | on/in + día, mes o año → sin preposición | 46 de 55 | G27 | Coincide: segundo autor |
| 6. and | and → AND; AND, PLUS o una lista | 39 de 417; 90 de 417 | G30 | Coincide |
| 6. or | or → OR, casi siempre deletreado | 55 de 125 | G31 | A veces |
| 6. but | but → BUT; UNDERSTAND | 12 de 56; 20 de 56 | G32 | **No coincide** |
| 6. because | because → BECAUSE; WHY | 2 de 19; 5 de 11 sin "because of" | G33 | A veces |
| 6. so | so, con un resultado → SO; MEAN o WHY | 0 de 11; 5 de 11 | G34 | No se seña SO |
| 7. it | it → IT; IX | 5 de 97; 53 de 97 | G21, G35 | A veces se señala |
| 7. there is | there is/are → THERE; HAVE | 0 de 35; 19 de 35 | G36 | Coincide en que no se señala; HAVE, a veces |
| 8. have | have + cosa → HAVE | 24 de 42 | G37 | A veces |
| 8. have | have + participio → FINISH | 31 de 93 | G39 | A veces |
| 8. have to | have to → HAVE-TO, MUST o NEED | 5 de 8 | G38 | Pocos casos |
| 9. Modales | must → MUST; should → SHOULD | 10 de 12; 9 de 16 | G38 | "must" coincide. "should" tiene su propia glosa |
| 9. Modales | will → WILL o FUTURE; can → CAN | 30 de 49; 43 de 82 | G41, G43 | A veces |
| 9. Modales | may/might → MAYBE; POSSIBLE o CAN | 6 de 37; 15 de 37 | G44 | **No coincide** |
| 9. Modales | would → WOULD; WILL o WANT | 0 de 28; 12 de 28 | G45 | Coincide en que no hay una seña |
| 10. Formas | -ing → repetición; plural → repetición | 11 de 44; 55 de 199 | G06, G07 | A veces |
| 10. Formas | 's → HIS, THEIR, ITS… | 46 de 102 | G49 | A veces |
| 10. Tiempo | last + semana, mes o año → LAST | 5 de 6 | G65 | Pocos casos; la glosa no dice el movimiento |
| 10. Tiempo | un tiempo en medio → al principio | 14 de 48 | G08 | **No coincide** con ponerlo siempre primero |
| 11. Pronombres | he → HE o IX; they → THEY o IX | 37 de 49; 50 de 78 | G21 | Coincide en "he" |
| 11. Posesivos | his; their | 16 de 29; 21 de 51 | G51 | A veces |
| 12. Negación | not → NOT; negación al final de su parte | 43 de 83; 12 de 83 | G19, G52 | A veces, y el lugar cambia |
| 12. Negación | no + cosa → NO o NONE | 6 de 7 | G74 | Pocos casos |
| 12. Negación | don't know, want o like | 1 caso | G53 | Sin cifra: casi no aparecen |
| 13. Preguntas | — | 4 preguntas | G03, G20 | Sin cifra: son noticias. Las que uno mismo contesta (WHAT?, WHY?) sí son muy comunes |
| 13. Condición | if → IF; SUPPOSE; en medio → al principio | 21 de 43; 4 de 43; unas 5 de 17 | G61 | **No coincide** con ponerla siempre primero |
| 13. when | when, sin pregunta → WHEN | 7 de 52 | G62 | Coincide en que no es WHEN |
| 14. Intensidad | very → VERY; WOW o énfasis; much → MUCH | 3 de 23; 6 de 23; 0 de 13 | G58 | Coincide |
| 15. Expresiones | look at, listen to, wait for → preposición aparte | 1 de 6 | G26 | Pocos casos |
| 16. Sentidos | — | — | G67 | Sin cifra: la glosa es una palabra inglesa y no dice qué seña es |

## Avisos de las propias fuentes

- Lifeprint insiste en que varios órdenes son correctos y que el contexto decide. Critica enseñar "el objeto siempre primero" y "el tiempo siempre primero".
- Una regla de esta tabla describe una forma posible, no la única.

## La lista de videos

[ASL Grammar](https://www.youtube.com/playlist?list=PLMN7QCuj6dfY6wtU3KhX0hqs_YZdIWvQU), de Learn How to Sign. Se pudieron leer 15 títulos, el máximo que muestra su canal de avisos; puede haber más. **Los 15 están en el disco.**

| Sirve para oraciones | Título | Código |
|---|---|---|
| Sí, usado | Your First ASL Grammar Lesson | `i520LPUkpYc` |
| Sí, usado | ASL Sentence Structure Explained | `fDV9Al8Fgjk` |
| Sí, usado | The Basics of ASL Questions and Responses | `TLGGDWCSe2Q` |
| Sí, por mirar | ASL Questions Tutorial | `BopX7gr1BJ8` |
| Sí, por mirar | Learn to Sign with Expression (señales de la cara) | `1uaF8CECxrc` |
| Sí, por mirar | Conversational Sign Language, partes 1 y 2 (afirmar y negar) | `RZQTVnzMx4U`, `DNePzomUmd8` |
| Sí, por mirar | ASL Directional Signs (verbos con dirección) | `hc-jhMDkovs` |
| Sí, por mirar | Listing and Ordering | `BM9mldlyyDg` |
| En parte | 12 ASL Fingerspelling Essential Rules (nombres) | `i_TSm34RnaA` |
| En parte | 10 Things You Need to Know About ASL | `6w1ZDaE-whc` |
| En parte | Multiple Meaning Signs | `kmpV_-TFMNQ` |
| No | The 5 Rules for EVERY Sign; How To Describe People; Following Directions | `DrpLdkVAZ-I`, `s2eiD3PuyNE`, `ZPGv7O9VTFA` |

`rDR3TCT-gzY`, `TSJihTL7flc` y `eTCYpOGGQOw` también están en el disco, pero no aparecieron entre esos 15.

## Lo que no se pudo leer o quedó corto

- Las direcciones `pages-layout/grammar4` a `grammar26` no existen (404). Se leyeron las 23 por los enlaces de la página principal: la 4 es `pages-layout/asl2.htm` y las demás están en `topics/`.
- Las páginas de Lifeprint se leyeron con un resumidor de páginas, no con capturas: puede haber matices perdidos. Son respuestas informales, algunas de 2001 a 2005.
- No se abrieron páginas enlazadas que no estaban en la lista, como la del mito de "STORE I GO" o la de preguntas retóricas.
- `fDV9Al8Fgjk`, `rDR3TCT-gzY`, `i520LPUkpYc` y `TLGGDWCSe2Q` no tienen subtítulos en el disco y aquí no hay con qué transcribir la voz: se leyó lo que sale escrito en pantalla.
- No se descargó nada.
- El 2026-12-31 se leyeron además las páginas por palabra de Lifeprint. Están vacías o casi: may (solo el mes), might, should, could, must, how-old, get-up y look-for. "so" no tiene página.
- En Handspeak no se encontraron páginas de artículos, "be", negación, intensidad ni auxiliares, y los ejemplos de condicionales son de pago.
- El PDF de Struxness es un borrador de 2008 pensado para estudiantes. Da muchas de sus reglas como tajantes; aquí se dice "usually".

## Cuándo empieza y termina cada gesto en videos reales (2M-Flores ASL, `dev`)

Trece videos mirados el 2026-12-31, con el alto de las cejas y la inclinación de la cabeza medidos diez veces por segundo. Son traducciones de noticias y enciclopedias de cinco personas: orientan, no deciden.

| Caso | Videos | Qué se ve | ¿Como el avatar? |
|---|---|---|---|
| Tiempo o hecho que va primero | 211 | Las cejas suben con la primera seña y bajan justo al empezar lo que pasó después | Sí: el gesto cubre ese tramo |
| Condición | 173, 871, 563, 598 | En 173, arriba desde SUPPOSE hasta la última seña. En 871, solo en IF. En 563 y 598 casi no se mueven | A medias: el avatar cubre toda la condición |
| Tema | 245, 317, 850 | Arriba en lo que se nombra primero, y bajan después | Sí |
| Pregunta WH | 374 | Primero el tema con las cejas neutras; bajan en las dos últimas señas (el verbo y HOW), con la cabeza unos 8° hacia adelante | Casi: con la palabra WH al final, el avatar las baja solo en esa seña |
| Pregunta que uno mismo contesta | 467, 577, 844, 850 | No hay un gesto único: a veces suben y a veces bajan | Sin regla: queda como pregunta |
| Negación | 317, 871 | Las cejas bajan mientras dura lo negado; la cabeza no siempre gira | El avatar solo gira la cabeza |

No cambia ninguna regla: son pocos videos y no dicen lo mismo. Las dudas pasan a `PREGUNTAS_ASL.md`.

## Las reglas contra el otro grupo de glosas (2M-Flores ASL, `devtest`)

1 016 oraciones que no se miraron al hacer las reglas. Leídas y contadas **una sola vez**, el 2026-12-31, al cerrar el ciclo y con el código congelado. El mismo programa y los mismos patrones que en `dev`. No se cambió ninguna regla después.

| Inglés → glosa | Regla | `dev` | `devtest` | Qué dice |
|---|---|---|---|---|
| on/in/at + fecha → sin preposición | G27 | 46 de 55 | 38 de 45 | Igual: coincide |
| would → WOULD | G45 | 0 de 28 | 0 de 23 | Igual: no hay esa seña |
| when, sin pregunta → WHEN | G62 | 7 de 52 | 4 de 27 | Igual: casi nunca es WHEN |
| there is/are → HAVE; THERE | G36 | 19 y 0 de 35 | 17 y 0 de 37 | Igual: HAVE a veces, THERE nunca |
| no + cosa → NO o NONE | G74 | 6 de 7 | 9 de 12 | Coincide, ahora con más casos |
| because → WHY | G33 | 5 de 11 | 7 de 14 | Igual: la mitad |
| not → NOT | G19 | 43 de 83 | 47 de 106 | Parecido |
| have + participio → FINISH; SINCE | G39 | 31 y 16 de 93 | 31 y 14 de 115 | FINISH, menos de un tercio: a veces |
| comparativo → MORE | G72 | 6 de 31 | 9 de 25 | Sube, pero sigue siendo minoría |
| must → MUST; should → SHOULD | G38 | 10 de 12; 9 de 16 | 4 de 7; 7 de 20 | Bajan los dos |
| but → BUT; UNDERSTAND | G32 | 12 y 20 de 56 | 20 y 22 de 68 | **En duda**: casi empatan |
| may/might → MAYBE; POSSIBLE o CAN | G44 | 6 y 15 de 37 | 13 y 17 de 51 | **En duda**, más cerca |
| un tiempo en medio → al principio | G08 | 14 de 48 | 15 de 49 | **No coincide** con ponerlo siempre primero |
| una condición en medio → al principio | G61 | 5 de 17 | 2 de 19 | **No coincide** con ponerla siempre primero |

Lo dudoso en `dev` sigue dudoso en `devtest`: G08, G32, G44 y G61 necesitan a una persona que domine ASL.
