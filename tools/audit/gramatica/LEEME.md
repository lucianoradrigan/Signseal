# Banco de gramática (Draft)

Mide si el programa sigue las reglas de `docs/GRAMATICA_ASL.md`. **No mide si el resultado es buen ASL.**

- `trabajo.json`: 140 oraciones y, después, las que se agreguen al buscar fallos.
- `reserva.json`: 60 oraciones. Se ejecuta una sola vez, al final. No se abre antes. Ya se usó.
- `medicion_ciclo.json`: otras 60, escritas y ejecutadas una vez el 2026-12-31 (48 de 60; `docs/INFORME_CICLO.md`). No se corrigen.

## Formato

Una lista de objetos: `{ "id": "t001", "text": "...", "cats": [1, 4], "words": [["I", "signed"], ["went", "changed"], ...], "face": "wh", "first": "yesterday", "last": "where", "note": "G05, G08" }`

- `text`: una sola oración, propia y cotidiana, de 200 caracteres como máximo.
- `cats`: números de las 16 categorías de la sección 5 de la tarea.
- `words`: **todas** las palabras escritas, en su orden y tal como se escribieron, cada una con su estado. Si lleva dos, con `+`: `"changed+moved"`.
  Si las fuentes aceptan dos tratamientos de verdad distintos, con `|`: `"signed|skipped"`. Como mucho en una palabra de cada diez.
- `face` (opcional): `yesno`, `wh`, `neg`, `if` o `topic`. Solo si la regla lo pide.
- `first` y `last` (opcionales): la palabra escrita cuya seña debe abrir o cerrar la oración. Solo si una regla lo pide.
- `note`: las reglas que justifican la respuesta.

## Cómo se separan las palabras

- `I'm` → `I`, `'m`. Igual con `'re`, `'ll`, `'ve`, `'d` y `'s`: `she's` → `she`, `'s`; `sister's` → `sister`, `'s`; `what's` → `what`, `'s`.
- Las negativas son **una** palabra: `don't`, `isn't`, `can't`, `won't`, `didn't`. `cannot` también es una.
- `let's` es una. Un guion separa dos palabras. Los números en cifras son una palabra: `25`.

## Estados

`signed`, `changed`, `moved`, `replaced`, `inside`, `face`, `simplified`, `skipped`, `spelled` y `missing`, con el significado de la sección 4 de la tarea. Para que no haya dudas:

- `changed`: se usa la forma base de la misma palabra (went → GO, wants → WANT). `replaced`: se usa la seña de **otra** palabra (will → FUTURE, last Saturday → PAST SATURDAY, don't → NOT).
- `I`/`me`, `he`/`she`/`it`/`him`/`her` (la persona) son `signed`: señalar es su seña. `us` es `changed` (WE) y `them`, `changed` (THEY).
- `moved` se suma cuando la palabra se seña en otro lugar que el que tendría en inglés: el tiempo que pasa al inicio, una pregunta WH que pasa al final, una condición con "if" que estaba al final. Se marca en todas las palabras señadas del grupo que se mueve, no en las que no se señan. Un grupo que ya está en su sitio no lleva `moved`.
- `simplified`: algo se pierde porque el avatar no hace ese movimiento. Puede tener seña (learning → LEARN) o no tenerla (is, en una afirmación).
- `face` solo vale para am/are/is/was/were/do/does/did al comienzo de una pregunta de sí o no: el avatar inclina la cabeza. En lo demás, el gesto no se nota y es `simplified` o lo que diga la regla.
- `missing`: ASL la seña, pero no está en la lista de señas disponibles; o la lista tiene la palabra con otro sentido (G67). También una palabra común que ninguna regla trata y que no está en la lista. La app la deletrea, pero su estado sigue siendo `missing`.
- `spelled`: solo si deletrear es lo que corresponde: nombres propios, `or` y `did` con énfasis.
- Una palabra en plural con su seña es `simplified`, salvo con un número o una cantidad delante: entonces `changed` (G48).
- Una expresión que está entera en la lista (`thank you`, `get up`, `every day`) es `signed` en todas sus palabras. En `look for`, `look` es `replaced` y `for`, `inside`. En `how old`, `how` es `inside` y `old`, `signed`.
- `have to`: las dos palabras; `have` es `replaced` y `to`, `inside`. `there is`/`there are`: `there` es `replaced` (HAVE) y el verbo, `inside`.
- `have been to`: `have` es `replaced` (FINISH TOUCH), `been` y `to`, `inside`. `will be`: `be` es `inside`.

## Sentido de los clips de SignSeal

La lista solo dice que hay una seña. Estas muestran **un** sentido, mirado en su video:
like = gustar · right = correcto · light = luz · kind = amable · mean = cruel · watch = reloj de pulsera · run = correr · park = el parque (P-A-R-K) · present = "ahora", el presente ·
fall = otoño · may = el mes de mayo · can = poder · call = llamar la atención de alguien, no por teléfono · hard = difícil · play = jugar · work = trabajar o trabajo · break = romper · leave = irse ·
cold = frío · book = libro · fine = bien · free = libre · rock = piedra o música rock · spring = primavera · train = el tren · date = cita romántica · save = guardar · order = pedir · trip = viaje · time = la hora ·
search = buscar · on = "poner encima" (no sirve para un lugar) · there = allí.
Con otro sentido, la palabra es `missing`. Desde el 2026-12-31 hay además señas propias para otros sentidos (call por teléfono, mean = significar, break = descanso, park un auto, long = mucho tiempo…): `docs/SENAS_PILOTO.md`.
