# Gramática de ASL para el piloto de Sentences (Draft)

Nadie que domine ASL ha revisado esta tabla. Está escrita con palabras propias: no copia textos ni ejemplos de las fuentes. Cada regla de
`apps/web/src/lib/englishToAsl.ts` apunta a una fila por su código (G01…); una regla sin fila no se usa. Las filas "sin usar" quedan anotadas para más adelante.

**Fuentes.** Páginas de Lifeprint, leídas en la web el 2026-12-30: [gramática 1](https://www.lifeprint.com/asl101/pages-layout/grammar.htm) (L1),
[gramática 2](https://www.lifeprint.com/asl101/pages-layout/grammar2.htm) (L2), [tipos de oración](https://www.lifeprint.com/asl101/topics/sentencetypes.htm) (LT),
[sujeto, verbo y objeto](https://www.lifeprint.com/asl101/topics/subject-verb-object-asl-sentence-structure.htm) (LS),
[cara y cabeza](https://www.lifeprint.com/asl101//pages-layout/nonmanualmarkers.htm) (LN) y las subpáginas numeradas (L3 a L26; enlaces al final). Videos de Learn How to Sign,
por código y segundo. Lifeprint además tiene dos oraciones cortas grabadas: `t0CkhnDRXzk` y `USpER2RCh8g`.

| Código | Regla | Explicación | Fuente | ¿Coinciden? | ¿Por confirmar? |
|---|---|---|---|---|---|
| G01 | Artículos | a, an y the no tienen una seña aparte. Si hace falta decir "ese", se señala. | L1; [L4](https://www.lifeprint.com/asl101/pages-layout/asl2.htm) | Sí. L4 advierte que su función no se pierde: se expresa de otra manera | No |
| G02 | am / is / are en afirmaciones | No hay un verbo aparte. Puede ir en un asentimiento de cabeza, en señalar o en repetir el pronombre. El avatar no asiente: se muestra "simplificado", no omitido. | L1; L2; L4; [L5](https://www.lifeprint.com/asl101/topics/grammar5.htm); `fDV9Al8Fgjk` 110–143 | Sí | Sí: cuándo hace falta el asentimiento |
| G03 | are / do en preguntas de sí o no | Repetir YOU al final, con las cejas arriba, hace el trabajo de "are" o "do". Con contexto, el pronombre se dice una sola vez. | LS; [L16](https://www.lifeprint.com/asl101/topics/grammar16.htm); `rDR3TCT-gzY` 213–231; `TLGGDWCSe2Q` 294–304 y 321–329 | Casi: `fDV9Al8Fgjk` 458–475 hace la pregunta con un solo YOU | Sí: cuándo se repite |
| G04 | to antes de un lugar | La dirección va dentro del movimiento de GO. Vale solo para "to" después de go; en otras oraciones no se toca. | L1; L2; L4; `t0CkhnDRXzk` 2,0–2,4 | Sí | Sí: depende de la oración |
| G05 | Pasado (-ed, went) | El verbo no cambia de forma. El pasado sale de una seña de tiempo o del contexto. | L1; L2; [L15](https://www.lifeprint.com/asl101/topics/grammar15.htm); `eTCYpOGGQOw` 356–371 | Sí | Sí: sin seña de tiempo hay que decidir si se agrega |
| G06 | -ing | Se puede repetir la seña para mostrar que está en curso; muchas veces basta el contexto. El avatar la hace una vez: "simplificado". | L1; L2 | Sí | Sí: qué verbos la repiten y cuántas veces |
| G07 | Plural (-s) | Se puede mostrar con un barrido, sobre todo al señalar, o de otras maneras. El avatar muestra uno: "simplificado". | L1; L2; [L11](https://www.lifeprint.com/asl101/topics/grammar-11-discussing-multiple-items-contrastive.htm) | Sí, pero explican sobre todo los pronombres | Sí: MOVIE para "movies" |
| G08 | El tiempo primero | En pasado y futuro el tiempo suele abrir la oración. | L1; L2; `TSJihTL7flc` 391–427; `USpER2RCh8g` 0,7–1,3 | **No.** L15, [L23](https://www.lifeprint.com/asl101/topics/grammar23.htm) y [L26](https://www.lifeprint.com/asl101/topics/grammar26.htm) avisan que aplicarla siempre da oraciones poco naturales | Sí |
| G09 | "last" con un día | Se seña PAST y después el día. Solo con días: "last night" o "last week" tienen otras señas. | `t0CkhnDRXzk` 0,7–1,7 | Una sola fuente | Sí |
| G10 | Lo preguntado antes del verbo | En las preguntas grabadas, la cosa va antes del verbo. Es una opción, no el orden básico. | `TLGGDWCSe2Q` 294–304 y 321–329; `fDV9Al8Fgjk` 458–475 | **No.** LS, [L8](https://www.lifeprint.com/asl101/topics/grammar8.htm), [L24](https://www.lifeprint.com/asl101/topics/grammar24.htm) y [L25](https://www.lifeprint.com/asl101/topics/grammar25.htm): lo más común es sujeto, verbo y objeto, y usar siempre el otro orden suena raro | Sí: cuál enseñar |
| G11 | Nombres | Se deletrean la primera vez; después se señala el sitio donde se dejaron. | L1; L2; `TLGGDWCSe2Q` 670–674 | Sí | No |
| G12 | ME o MY con NAME | El video se señala a sí mismo; MY NAME también vale. Fuera de NAME, lo propio lleva MY. | [L19](https://www.lifeprint.com/asl101/topics/grammar19.htm); `TLGGDWCSe2Q` 666–676 | Casi: [L10](https://www.lifeprint.com/asl101/topics/grammar-10.htm) prefiere MY cuando hay posesión | Sí |
| G13 | Describir a alguien | Primero la persona y después su descripción, sin verbo entre las dos. | L2; L5; `fDV9Al8Fgjk` 110–143 | Sí | No |
| G14 | I y me | Es la misma seña: señalarse. | L1; `TLGGDWCSe2Q` 404 | Sí | No |
| G15 | Cara de la pregunta de sí o no | Cejas arriba y cabeza un poco adelante, durante toda la pregunta; la última seña se sostiene. | LT; LN; [L17](https://www.lifeprint.com/asl101/topics/grammar17.htm); `i520LPUkpYc` 260–405; `TLGGDWCSe2Q` 294–304, medido | Casi: L16 pone el peso en el último pronombre, y L17 dice que en una oración larga las cejas no se quedan fijas | Sí: la fuerza |
| G16 | Cara del tema | Cejas arriba mientras se nombra el tema, y una pausa corta antes del comentario. | L1; LT; `TSJihTL7flc` 317–357; `t0CkhnDRXzk` 1,0–1,7, medido | **No** en la cabeza: adelante (L1, LT, LS), y `aslSpec.json` la inclina hacia atrás. Una seña de tiempo no siempre es tema: en `USpER2RCh8g` las cejas no suben | Sí |
| G17 | Orden básico | Con verbo y objeto, lo más común es sujeto, verbo y objeto. Poner el objeto primero sirve para presentar un tema, destacar o ahorrar. | L1; LS; L8; L24; L25 | Lifeprint, sí. Learn How to Sign (`TSJihTL7flc` 136–182) enseña el tema primero como regla | Sí. Sin usar |
| G18 | STORE I GO o I GO STORE | Los dos valen. Lifeprint dice que el segundo es más usado; sus dos videos ponen el lugar al final y así lo hace el piloto. | L2; `t0CkhnDRXzk`; `USpER2RCh8g` | **No:** `eTCYpOGGQOw` 356–371 pone el lugar antes | Sí |
| G19 | Negación | Se niega con la cabeza. La seña de negación puede ir antes o al final. | L2; LT; LN; `TSJihTL7flc` 233–280; `i520LPUkpYc` 160–257 | En la cabeza, sí. En el lugar, no: el video enseña el final | Sí. Sin usar |
| G20 | Preguntas con WH | Cejas abajo. La seña WH suele ir al final si la pregunta es larga; en una corta puede abrir. | LT; LS; L8; `fDV9Al8Fgjk` 504–566; `TSJihTL7flc` 361–388 | Cejas, sí. Cabeza, no: adelante (LT) o un poco atrás (LN) | Sí. Sin usar |
| G21 | he / she / it | Se señala a quien está o al sitio donde se dejó a la persona. No distingue género. Sin haberla nombrado antes, no se sabe a quién se señala. | L1; L2; L17; `TLGGDWCSe2Q` 404–407 | Sí | Sí. Solo palabra por palabra |
| G22 | Afirmar | Un asentimiento acompaña lo que se afirma; una frase neutra no lo lleva. | LT; LN; `i520LPUkpYc` 160–196 | Sí | Sí. Sin usar |
| G23 | Repetir el pronombre al final | También pasa al cerrar una afirmación. | `fDV9Al8Fgjk` 186–230; `rDR3TCT-gzY` 64–108; [L13](https://www.lifeprint.com/asl101/topics/grammar-13.htm); L5 | Casi: L5 dice que con contexto se quita | Sí. Solo con NAME, como en el video |
| G24 | of | Puede no hacer falta, deletrearse o señarse, según la frase. | [L20](https://www.lifeprint.com/asl101/topics/grammar20.htm) | Una sola fuente | Sí. Sin usar: "of" sale como faltante, nunca como omitida |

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
