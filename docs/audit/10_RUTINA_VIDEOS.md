# Rutina: cada palabra contra su video

Sirve para comprobar que los dos avatares hacen cada seña como en su video de referencia. Criterios en D-DIC-02.

## Los pasos

1. `pnpm audit:videos`: cuántas palabras están revisadas, cuántas faltan y cuáles cambiaron desde que se miraron.
2. `pnpm audit:videos siguiente 12`: prepara las láminas del próximo grupo. Con `--palabras eat,water`, solo esas.
3. Mirar cada lámina. Arriba el video, en el medio Woman y abajo Man, en los mismos seis instantes. A la derecha, el recorrido de cada muñeca: negro el video, naranja Woman, azul Man.
4. Escribir un juicio por palabra y guardarlo: `pnpm audit:videos anotar <carpeta> <juicios.json>`.
5. `pnpm audit:videos lista mal`: lo que hay que arreglar, con su nota.
6. Arreglar por lotes, mostrar el antes y el después a la persona y, si lo aprueba, `node tools/audit/lotes.mjs adoptar`.
7. La palabra arreglada vuelve sola a la lista de pendientes, porque cambió. Se mira otra vez.

## Qué se mira

| Aspecto | Pregunta |
|---|---|
| `forma` | ¿Los mismos dedos abiertos, cerrados o juntos? |
| `palma` | ¿La palma mira hacia el mismo lado? |
| `lugar` | ¿La mano está en la misma parte del cuerpo? |
| `movimiento` | ¿El mismo recorrido, la misma dirección y las mismas repeticiones? |
| `contacto` | ¿Toca lo que toca en el video, y nada más? |

Cada uno lleva 0 (igual), 1 (diferencia menor) o 2 (mal). Manda el peor aspecto y el peor avatar. Con un 1 o un 2, la nota es obligatoria.

## Cómo leer el recorrido

Los avatares tienen otra cabeza y otros brazos: que toda la línea vaya un poco más abajo no es un defecto. Sí lo es que cambie la forma del camino, que falte o sobre una vuelta, o que una línea se quede quieta. El lugar se juzga en las fotos.

## Límites

- Son seis instantes y una línea: un gesto muy breve puede escaparse. Ante la duda, usar el comparador de la app.
- Los cortes de la línea son momentos en que el video no deja leer la mano.
- No mira la expresión de la cara.
- La hace Claude, que no domina ASL. No marca nada como VERDE ni VALIDADA.
- Las láminas tienen fotogramas con derechos reservados: quedan en `tools/audit/out/rutina/`, fuera de git.
