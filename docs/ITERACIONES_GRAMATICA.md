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
| 1 | 13, 8 y 9 (preguntas y tiempo, have, auxiliares); de paso, la base de todas | El programa anterior no tenía estos estados: no se podía medir | Primera medida del programa nuevo: 107 de 140. Al cerrar: 140 de 140 | Oraciones que nadie haya visto; mirar las caras nuevas en el avatar |

**Reserva:** SHA-256 `2f5ebdd4a105a2440106113507883ca04d79aa93faecfa6ea8374247f44dd220`, tal como la entregó el subagente. No se abre ni se ejecuta hasta el final.


## Notas

- **Respuesta esperada corregida (t095, "I saw many birds"):** el banco decía `signed` porque "saw" está en la lista de señas. Esa seña es CUT (video `j80H39I-yG4`, "CUT"), así que es
  `changed` (SEE), por G05.
- **"replaced" y "changed" no son lo mismo:** `changed` es la forma base de la misma palabra (went → GO); `replaced`, la seña de otra (will → FUTURE). Se dejan los dos.
- **Pruebas del piloto que cambiaron de respuesta** porque la tarea define estados nuevos: "to" en "go to" pasa de omitida a `inside`; "Do" y "Are" al preguntar, a `face`; "Last" y "My" en NAME, a
  `replaced`; y lo que falta ahora se deletrea.
- **Para Look up, sin tocar nada:** "saw" muestra CUT; "flat", APARTMENT; "electric", BATTERY; "stuffed", FULL. Aquí están bloqueadas.
