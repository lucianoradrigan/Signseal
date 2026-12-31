# Informe del ciclo de recursos (Draft)

31 de diciembre de 2026, rama `sentences-piloto`. Todo es borrador y solo se ve en la página de prueba. Words, Numbers, Spelling y Look up no cambiaron.

## Qué mejoró

- **Una palabra con varios sentidos ya no muestra la seña equivocada.** Si la oración no deja claro el sentido, se deletrea y se explica.
- **42 señas nuevas**, de una colección de dominio público: but, with, new, must, still, some, our, their, before, after, since, open, take, wear, use, teach, big, answer, meeting y otras (`SENAS_PILOTO.md`).
- **Cejas más visibles** en dos copias de los avatares que solo usa esta página.
- **Cuatro frases** que salían mal: "have … since", "right now", "is over" y "going to" con verbos menos comunes.

| Cifra | Antes | Después |
|---|---|---|
| Señas disponibles en la página de prueba | 2 018 | 2 060 |
| Palabras sin seña, en 802 oraciones de práctica (6 384 palabras) | 1 008 | 804 |
| Oraciones de práctica sin ninguna palabra faltante | 235 de 802 | 295 de 802 |

## La medición final

60 oraciones escritas por un agente que no vio el programa, ejecutadas una sola vez: **48 de 60 coinciden enteras, y 389 de 402 palabras**. Mide si el programa sigue las reglas, **no si es buen ASL**. En la prueba anterior fallaron 6 de 60, pero eran otras oraciones y otra lista de señas: no se comparan bien.

De las 12 que no coinciden:

- **En cuatro, el programa pierde algo:** "too much homework", "angry with me" y "take a break" se deletrean aunque la seña existe; en "better today than yesterday" los dos días pasan al inicio y se pierde la comparación.
- **En las otras ocho**, las reglas escritas permiten las dos respuestas o solo cambia la etiqueta. Por ejemplo, si va primero TOMORROW o IF. No las corregí ni las conté como aciertos.

## Reglas

- **Nueva:** G75, "have … since" no lleva FINISH.
- **Confirmada:** G27, las fechas van sin "on" ni "in".
- **En duda** al contar unas 2 000 glosas de intérpretes: si el tiempo (G08) y la condición (G61) van siempre primero, "but" (G32) y "may" (G44).

## Qué sigue mal

Actualizado el mismo día (D-SEN-04): ya se muestran this, here, his, her y tonight; could es CAN; "I've never…" y "for two weeks" ya no llevan FINISH. Lo de abajo es como terminó el ciclo.

- Se deletrean todavía THIS, HERE, HIS, HER, "when" sin pregunta, tonight, could, would, people y bed.
- "I've never…" y "for two weeks" muestran FINISH, que quizá sobra.
- "He" y "she" señalan siempre al mismo lado.
- Nadie que domine ASL ha revisado nada de esto.

## Qué debes decidir

1. Quién responde las 40 preguntas de `PREGUNTAS_ASL.md`, de más a menos importante.
2. Si las cejas nuevas se entienden: responde la prueba a ciegas de 10 clips en la página.
3. Si esta rama se guarda en `main` cuando la revises. No se subió nada.

## Cómo volver atrás

`git switch main` deja todo como estaba. Para quitar una seña, borra su línea en `tools/audit/oraciones_piloto.json` y sigue los pasos al final de `SENAS_PILOTO.md`. Las descargas (1,94 GB) están aparte, en `/mnt/datos/asl-datset/referencias_abiertas/`.

**Respaldo:** esta rama y los clips nuevos solo están en este equipo. Nunca se ha hecho una copia en un disco externo.
