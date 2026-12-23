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

La clave es el id del clip que se reproduce: `LP:<glosa>` si sale de un video y `ASLLEX:…` si sale del diccionario. Una misma
palabra puede tener las dos, porque `/practice/words` usa el diccionario y Words el video. La fila "Palabras" cuenta las que se ven en
Words: 1 949 con video y WHO, que sale del diccionario. Las demás animaciones del diccionario no tienen estado aquí; sus avisos salen de la
ida y vuelta (`avatarFlags.json`).

## Resultado

<!-- estados:inicio (lo escribe tools/audit/estados.mjs; no editar a mano) -->
<!-- estados:fin -->
