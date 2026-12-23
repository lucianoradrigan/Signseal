# Prueba de ida y vuelta (I3)

Medida el 2026-12-23 en el commit `4434d0f`, con la mano reescalada al tamaño de la plantilla. Código de `asl-core` `86fe15c8d59f` · M1 `90c192213462` · M2 `bc8bae3b1a78`.

Mide el solver en vivo sobre las plantillas del diccionario. No es lo que se ve en Words ni en Spelling, que usan clips de video: eso está en
`audit/fidelidad_medida.json` (señal S4). Es una alarma de regresión, no una prueba de que la seña sea correcta.

Se reconstruyen los landmarks desde el avatar y se pasan por los propios modelos, sin cambiar los pesos.

- **M1:** las 24 letras de ASL-HG; se compara la mano original con la mano del avatar.
- **M2:** las 205 plantillas; manos y brazos salen del rig, cabeza y cara son las originales (D-I3-03).

## Letras (M1): original 21/24 · avatar **19/24** · criterio **no cumple**

| Letra | Original top-1 (rango) | Avatar top-1 (rango) | ¿Empeora? |
|---|---|---|---|
| A | A (1) | A (1) |  |
| B | F (3) | W (8) | sí |
| C | C (1) | C (1) |  |
| D | D (1) | D (1) |  |
| E | E (1) | E (1) |  |
| F | F (1) | F (1) |  |
| G | G (1) | G (1) |  |
| H | H (1) | H (1) |  |
| I | I (1) | I (1) |  |
| K | K (1) | K (1) |  |
| L | L (1) | L (1) |  |
| M | M (1) | N (3) | sí |
| N | N (1) | S (2) | sí |
| O | O (1) | O (1) |  |
| P | P (1) | P (1) |  |
| Q | Q (1) | Q (1) |  |
| R | R (1) | R (1) |  |
| S | L (3) | L (15) | sí |
| T | C (8) | B (11) | sí |
| U | U (1) | U (1) |  |
| V | V (1) | V (1) |  |
| W | W (1) | W (1) |  |
| X | X (1) | X (1) |  |
| Y | Y (1) | Y (1) |  |

## Palabras (M2): original 189/205 · avatar **138/205** (73.0 % del original) · criterio **no cumple**

Empeoran (51): dog, cereal, hat, mouse, grass, bed, giraffe, apple, rain, because, bug, eat, mother, drink, wet, time, finish, have, quiet, man, fine, jacket, jump, drop, go, that, shop, old, owl, loud, ear, nut, can, lamp, stuck, gift, cut, yourself, pizza, head, mad, tomorrow, stay, hate, hot, will, child, gum, if, nose, close

Mejoran (0): —

La lista completa por seña está en `ida_y_vuelta_mano_plantilla.json`.
