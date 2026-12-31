Tarea: gramática y mensajes guía de Text to ASL

Proyecto SignSeal · rama sentences-piloto · 30 de diciembre de 2026

Este archivo reemplaza cualquier versión anterior de docs/TAREA_GRAMATICA.md.

0. Para la persona: cómo lanzarla
Espera a que termine la ronda de cejas y señas.
Cierra pnpm dev y evita que el computador se suspenda.
En Claude Code, activa el modo automático (Shift+Tab hasta ver "auto").
Pega la línea /goal de la sección 11.

Para detenerla: /goal clear. Si queda en pausa por el límite de uso y no sigue sola, escribe "continúa".

Lo que sigue es para Claude Code.

1. Objetivo

Que el modo Text to ASL trate bien cada palabra inglesa que se escribe, sobre todo las que no tienen una seña propia, y que un mensaje guía explique qué pasó con ella y por qué.

2. Antes de empezar
La ronda de cejas y señas debe estar terminada y con commit, y git status limpio. Si no, detente y dilo.
Lee CLAUDE.md, docs/GRAMATICA_ASL.md, lib/englishToAsl.ts con sus pruebas, y las respuestas de la persona guardadas desde /dev/sentences, si existen.
Anota en docs/ITERACIONES_GRAMATICA.md el commit de partida y qué pruebas pasaban.
3. Límites
Sin push y sin tocar main. Commits pequeños autorizados en sentences-piloto.
No actives señas ni cambies lo que hoy se ve en Words, Numbers, Spelling o Look up.
No toques packages/asl-core, los GLB, los modelos ni los umbrales. No desactives pruebas ni amplíes sus márgenes.
No descargues ni instales nada. Puedes leer páginas web, pero no copies sus textos ni ejemplos.
Los videos y lo que salga de ellos no van a git, a internet ni a entrenamiento.
Todo queda como "Draft". Ni tú ni la persona dominan ASL.
Trabajas sin supervisión. Ante una duda, elige lo reversible y anótalo. Si se deniega un permiso, no busques otra vía.
No dejes procesos en segundo plano al terminar un turno. Cierra solo los que abriste.
Si el disco principal baja de 5 GB libres, detente y dilo. Borra solo los archivos temporales que creaste.
Se mantiene el máximo de 3 oraciones y 200 caracteres por texto.
4. Qué puede pasar con cada palabra

Una palabra inglesa sin seña propia no siempre se pierde: su función puede ir en otra parte. El tratamiento depende de la oración, no solo de la palabra.

Estado    Significa    Ejemplo
signed    Tiene seña    store → STORE
changed    Se usa la forma base    went → GO
moved    Cambia de lugar    yesterday pasa al inicio
replaced    Se usa otra seña    will → FUTURE
inside    Va dentro de otra seña    "to" en GO
face    Su función va en la cara o la cabeza    "do" en una pregunta de sí o no
simplified    ASL lo expresa con un movimiento que el avatar todavía no hace    -ing repitiendo la seña
skipped    No se seña    the
spelled    Se deletrea porque así corresponde    nombres propios
missing    ASL la seña, pero SignSeal no tiene esa seña    with

Reglas:

Conserva los estados que ya existen en el piloto y suma los que falten.
Una palabra puede llevar dos estados, por ejemplo changed y moved.
Si replaced y changed resultan ser lo mismo en la práctica, deja uno y anótalo.
missing nunca se muestra como skipped. Si se deletrea por falta de seña, sigue siendo missing.
face solo se usa si el avatar hace ese gesto en ese momento. Si no lo hace, es simplified.
Ninguna palabra escrita desaparece sin estado.
5. Las 16 categorías
Artículos: a, an, the.
am, is, are, was, were, be, been. Cuándo basta un asentimiento y cuándo se usa TRUE.
do, does, did: auxiliar, énfasis o verbo principal.
to: infinitivo, dirección ("go to", "give to") y otros usos.
Preposiciones: of, in, on, at, for, with, from, about, by. Unas se señan; otras van en el verbo o en el espacio.
and, or, but, because, so. Las fuentes no coinciden sobre "and".
it, there is, there are: cuándo señalan algo y cuándo no.
have: posesión, "have to" y tiempo compuesto.
will, would, can, could, should, must, may, might.
Pasado, -ing, tercera persona -s, plural y posesivo 's.
Pronombres y posesivos.
Negación y contracciones: don't, isn't, can't, I'm, what's, I'll.
Preguntas de sí o no, preguntas WH, tiempo, tema y condicionales (la condición va primero).
Intensidad: very, really, too, so, much.
Expresiones de varias palabras: thank you, how old, look for, get up, a lot of.
Palabras con varios sentidos: like, can, right, light, kind, mean, watch, run, park, present, fall, may. Comprueba qué sentido muestra el clip del diccionario. Si la oración usa otro, no lo muestres como correcto.
6. Fuentes

Principales: Lifeprint

https://www.lifeprint.com/asl101/pages-layout/grammar.htm y las subpáginas que enlaza
https://www.lifeprint.com/asl101/pages-layout/grammar2.htm
https://www.lifeprint.com/asl101/topics/signingnotes.htm
https://www.lifeprint.com/asl101/topics/sentencetypes.htm
https://www.lifeprint.com/asl101/topics/subject-verb-object-asl-sentence-structure.htm
https://www.lifeprint.com/asl101/pages-layout/nonmanualmarkers.htm
https://www.lifeprint.com/asl101/topics/preprositions-asl-preposition-incorporation-or-drop.htm
https://www.lifeprint.com/asl101/topics/modal-verbs-asl.htm
Por palabra: https://www.lifeprint.com/asl101/pages-signs/i/it.htm · https://www.lifeprint.com/asl101/pages-signs/d/do.htm · https://www.lifeprint.com/asl101/pages-signs/w/will.htm · https://www.lifeprint.com/asl101/pages-signs/t/true.htm

Otros autores

Handspeak, preposiciones: https://www.handspeak.com/learn/34/
Reglas de gramática de 2008, secundaria: https://media.asldeafined.com/wp-content/uploads/2017/08/26113538/ASL-Grammar-Rules-1-08.pdf

Videos. Búscalos en el disco por su código. Si no están, no los descargues.

https://www.youtube.com/watch?v=fDV9Al8Fgjk (desde el segundo 45)
https://www.youtube.com/watch?v=rDR3TCT-gzY
https://www.youtube.com/watch?v=i520LPUkpYc
Pronombres y posesivos: TLGGDWCSe2Q

Cómo se usan

Una regla está confirmada por fuentes si coinciden dos autores distintos. Varias páginas de Lifeprint cuentan como un solo autor.
Con un solo autor, la regla se puede usar, marcada "por confirmar".
Si dos autores se contradicen, anota las dos versiones y marca "por confirmar".
Una regla sin fuente no se usa.
Si una página no abre, anótalo y sigue. No inventes lo que dice.

Cada regla de lib/englishToAsl.ts apunta a una fila de docs/GRAMATICA_ASL.md con: regla, explicación con tus palabras, fuentes, si coinciden y si está "por confirmar".

7. Mensajes guía

En inglés, en tono amable y con una frase corta. Toda palabra que no se seña tal cual explica qué pasó y por qué.

Caso    Ejemplo de mensaje
the    ASL usually has no separate sign for "the".
do, en pregunta    "Do" isn't signed here. Raised eyebrows ask the question.
to, en "go to"    "To" is already part of GO.
yesterday    Time usually comes first in ASL.
palabra sin seña    SignSeal doesn't have this sign yet, so it's fingerspelled.
varios sentidos    This word has more than one meaning. This sign may not match yours.
oración sin regla    We don't know the ASL order for this sentence yet, so it's shown word by word.
Di "usually" cuando la fuente no sea tajante.
No digas que algo va en la cara si el avatar no lo hace en ese momento.
"Why?" abre la explicación y el enlace a la fuente. Si la regla está por confirmar, se dice ahí.
Hay guías para la oración entera: demasiado larga, sin regla conocida, con una palabra de varios sentidos y pregunta sin "?".
"Try writing: ..." solo aparece si la frase sugerida conserva el sentido y calza con una regla.
Los mensajes se entienden sin color, con teclado y con lector de pantalla.
8. Banco de 200 oraciones

Créalo antes de cambiar reglas. Son oraciones propias y cotidianas, con al menos 10 por categoría. Una oración puede contar para varias.

Un subagente que no haya visto el código escribe el tratamiento esperado de cada palabra, a partir de las fuentes.
140 son de trabajo. Las otras 60 son la reserva, repartidas entre categorías, en un archivo aparte escrito por el subagente. No lo abras ni lo ejecutes hasta la sección 10.
No cambies una respuesta esperada para que pase la prueba. Solo se corrige con una fuente, y se anota.
El banco mide si el programa sigue las reglas, no si el resultado es buen ASL. Dilo así en el informe.
9. Cada iteración

Hasta 3 categorías relacionadas por iteración, y 24 iteraciones como máximo. Revisa las 16 al menos una vez antes de repetir alguna. Después, elige la que tenga más fallos o menos evidencia.

Lee las fuentes de esas categorías y actualiza docs/GRAMATICA_ASL.md.
Escribe primero la prueba que falla; después, la regla y sus mensajes.
Ejecuta el banco de trabajo y las pruebas. Lo que antes pasaba debe seguir pasando.
Un subagente nuevo inventa 20 oraciones para romper el programa. Los fallos se agregan al banco de trabajo, con su respuesta esperada según las fuentes.
Haz commit y agrega una línea a docs/ITERACIONES_GRAMATICA.md: número, categorías, aciertos antes y después, y qué falta.

Si una categoría falla tres veces con el mismo enfoque, muestra ese caso palabra por palabra con su aviso, anótalo y sigue con otra.

Al final de cada turno, muestra el número de iteración y el estado de los seis puntos de la sección 11.

10. Al final
Ejecuta la reserva una sola vez y publica el resultado tal como salga. Sus fallos se anotan; no se corrigen en esta tarea.
Revisa 20 oraciones en /dev/sentences con los dos avatares, y mira las capturas.
Ejecuta typecheck, las pruebas, la E2E completa y pnpm build:public. Comprueba que el build público no lleva nada privado ni la página de prueba.
Escribe docs/INFORME_GRAMATICA.md, una página en español simple: qué cambió, aciertos por categoría, resultado de la reserva, qué sigue mal y qué señas faltan, ordenadas por uso.
Escribe docs/PREGUNTAS_ASL.md: hasta 25 preguntas para quien domina ASL, de más a menos importante. Cada una lleva una oración, dos opciones de respuesta y la regla que depende de ella.
Haz commit, cierra lo que abriste y deja escrito el comando para ver la página.
11. Meta

La tarea está completa cuando la conversación muestra la salida real de los comandos que prueba los seis puntos:

Las 16 categorías fueron revisadas, y cada regla tiene dos autores distintos o la marca "por confirmar".
El banco de trabajo pasa completo, ninguna palabra se pierde y ninguna missing aparece como skipped.
Dos rondas seguidas de 20 oraciones nuevas no encuentran un tipo de fallo nuevo.
La reserva de 60 se ejecutó una sola vez y se muestra su resultado, sea cual sea.
Typecheck, pruebas, E2E completa y build:public terminan bien.
Existen docs/INFORME_GRAMATICA.md y docs/PREGUNTAS_ASL.md, y git status está limpio.

Si llegas a 24 iteraciones sin cumplirlos, haz la sección 10, di qué quedó pendiente y termina.

Línea para pegar en Claude Code:

text
/goal Si en ~/Downloads o ~/Descargas hay un TAREA_GRAMATICA*.md, copia el más reciente a docs/TAREA_GRAMATICA.md en la rama sentences-piloto y haz commit. Luego completa docs/TAREA_GRAMATICA.md, iteración tras iteración, sin preguntarme nada y respetando sus límites. La meta se cumple solo cuando la conversación muestre la salida real de los comandos que prueba los seis puntos de su sección 11: 16 categorías revisadas y cada regla con dos autores distintos o "por confirmar"; banco de trabajo completo, sin palabras perdidas ni missing mostradas como skipped; dos rondas seguidas de 20 oraciones nuevas sin un tipo de fallo nuevo; reserva de 60 ejecutada una sola vez y con su resultado a la vista; typecheck, pruebas, E2E completa y build:public bien; informe y preguntas escritos, y git status limpio. Al final de cada turno muestra la iteración y el estado de los seis puntos. Termina también si llegas a 24 iteraciones, después de hacer la sección 10 y decir qué quedó pendiente, o si la tarea indica detenerse por el punto de partida o por falta de espacio.
