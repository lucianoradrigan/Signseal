# Informe: gramática y mensajes de Text to ASL (borrador)

2026-12-31, rama `sentences-piloto`, sin publicar. **Nadie que domine ASL lo ha revisado.** El banco mide si el programa sigue las reglas escritas en `GRAMATICA_ASL.md`, no si el resultado es buen ASL.

## Qué cambió

- Cada palabra en inglés dice ahora qué le pasó: se seña, cambia de forma, se mueve, va en la cara, se omite, se deletrea o falta. "Why?" explica la regla y enlaza la fuente.
- Una palabra sin seña en SignSeal se deletrea y se avisa. Nunca se presenta como omitida por la gramática.
- Hay 74 reglas. Las que no tienen dos autores distintos llevan la marca "por confirmar", y la página lo dice.
- Si el programa no conoce el orden de una oración, la muestra palabra por palabra y lo avisa.
- No cambió nada de Words, Numbers, Spelling ni Look up.

## Resultados

**Banco de trabajo: 802 de 802 oraciones.** Es lo esperable: cada fallo encontrado se corrigió y se agregó. La página da la misma secuencia que el banco en las 799 oraciones comparadas.

**Reserva, ejecutada una sola vez: 54 de 60 oraciones y 354 de 361 palabras.** Sus fallos no se corrigieron. Tiene un defecto: se midió antes de descubrir que la lista de señas del banco traía 63 que la página
no tiene. El resultado real de la página puede ser algo mejor o algo peor. Es la única cifra con oraciones que no sirvieron para corregir el programa.

| Categoría | Trabajo | Reserva | | Categoría | Trabajo | Reserva |
|---|---|---|---|---|---|---|
| 1 | 226/226 | 5/6 | | 9 | 178/178 | 7/10 |
| 2 | 266/266 | 8/8 | | 10 | 241/241 | 8/8 |
| 3 | 115/115 | 6/6 | | 11 | 145/145 | 8/8 |
| 4 | 139/139 | 7/8 | | 12 | 176/176 | 9/9 |
| 5 | 259/259 | 5/7 | | 13 | 357/357 | 13/14 |
| 6 | 162/162 | 5/6 | | 14 | 81/81 | 7/7 |
| 7 | 116/116 | 4/5 | | 15 | 114/114 | 7/7 |
| 8 | 109/109 | 7/7 | | 16 | 190/190 | 12/15 |

Los números de categoría son los de `TAREA_GRAMATICA.md`. Una oración cuenta en varias.

**Oraciones nuevas:** las dos últimas rondas de 20 (16A y 16B), ya con la lista correcta, acertaron 19 y 19, sin un tipo de fallo nuevo.

## Qué sigue mal

- **Los seis fallos de la reserva:** "light" que no pesa sale como LIGHT de lámpara; "at ten" no pasa al principio; "wolves" no se reconoce como plural; en "I bought this sweater because it is warm" se pierde "it";
  "would … like to" no se lee como WANT; y "watch a movie" muestra el reloj de pulsera.
- **Las palabras con varios sentidos** son el punto más débil: el programa solo mira las palabras de al lado.
- **Sin fuente, así que no hay regla:** "have never" (sale FINISH NEVER), "have been waiting", "should have", "too tired to…", la voz pasiva con "by", las partes con "who" o "that" y "as … as".
- **"Last" y "next" no se ven:** "last night" muestra solo NIGHT, y el aviso lo dice.
- **La cara casi no se nota:** se ve la cabeza que niega, pero muy poco las cejas de las preguntas y de "if".
- El avatar no nombra a una persona en un punto del espacio para señalarla después: "he" y "she" siempre señalan al mismo lado.

## Señas que faltan

Por número de apariciones en las 802 oraciones de trabajo, que son inventadas: orientan, no miden el uso real.

1. **this** (45), **but** (37), **with** (23), **when** dentro de una oración (23), **here** (17), **her** (15), **new** (14), **kids** (14), **his** (13), **take** (13)
2. **could**, **tonight**, **call** por teléfono, **still** (11 cada una); **do**, **some**, **much**, **after** (10); **our**, **turn** (9); **their**, **by**, **before** (8)
3. **wash**, **since**, **out**, **these** (7); **would**, **bed**, **people**, **open**, **closed**, **neighbor**, **sign**, **just** (6)

"This" tiene un video, pero no muestra bien la seña. Con "this", "but", "with", "here" y "new" mejoraría más que con cualquier regla nueva.

## Qué conviene hacer ahora

1. Que alguien que domine ASL responda `PREGUNTAS_ASL.md`: 25 preguntas, de más a menos importante.
2. Conseguir las cinco señas de arriba.
3. Escribir otra reserva de 60, con la lista correcta, antes de volver a cambiar reglas.

Para ver la página: `pnpm dev` y http://localhost:5173/dev/sentences. El detalle de cada iteración está en `ITERACIONES_GRAMATICA.md`.
