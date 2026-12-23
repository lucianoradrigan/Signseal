# Fidelidad de letras y palabras

Estados definidos en §5 de `CLAUDE_SIGNSEAL_ROUTINE.md`: ROJA, AMARILLA, VERDE y VALIDADA. Sin una persona que revise,
el máximo es AMARILLA.

**Todavía no hay estados.** T01 hizo el inventario y T04 preparó los avisos de la interfaz. T05 construye el banco de medición y T06 asigna el estado
inicial de las 26 letras y las 1 950 palabras visibles, que están en `inventario_visible.json`.

| Conjunto | Total | Sin medir | ROJA | AMARILLA | VERDE | VALIDADA |
|---|---|---|---|---|---|---|
| Letras | 26 | 26 | — | — | — | — |
| Palabras | 1 950 | 1 950 | — | — | — | — |

"Sin medir" no significa correcta. La interfaz ya avisa "Reference not yet validated by a Deaf signer".

## Cómo llega a la interfaz

La app lee los estados de `apps/web/src/lib/fidelity.json`. Al cambiar un estado hay que escribirlo ahí **y** actualizar los
totales de la tabla: `fidelity.test.ts` falla si no coinciden.

| Estado | Lo que ve la persona |
|---|---|
| Sin medir o AMARILLA | "Not reviewed yet" |
| ROJA | "Low accuracy" sobre el avatar y, debajo, cuáles son: "The 3D signer may show this one wrong" |
| VERDE o VALIDADA | Sin aviso de fidelidad. "Not yet validated by a Deaf signer" sigue hasta T20 |

La clave es el id del clip que se reproduce: `LP:<glosa>` si sale de un video y `ASLLEX:…` si sale del diccionario. Una misma
palabra puede tener las dos, porque `/practice/words` usa el diccionario y Words el video. La fila "Palabras" cuenta las `LP:`.
