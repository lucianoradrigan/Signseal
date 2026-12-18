# Prueba de ida y vuelta (I3)

Se reconstruyen los landmarks desde el avatar y se pasan por los propios modelos, sin cambiar los pesos.

- **M1:** las 24 letras de ASL-HG; se compara la mano original con la mano del avatar.
- **M2:** las 205 plantillas; manos y brazos salen del rig, cabeza y cara son las originales (D-I3-03).

## Letras (M1): original 21/24 · avatar **20/24** · criterio **no cumple**

| Letra | Original top-1 (rango) | Avatar top-1 (rango) | ¿Empeora? |
|---|---|---|---|
| A | A (1) | A (1) |  |
| B | F (3) | W (7) | sí |
| C | C (1) | C (1) |  |
| D | D (1) | D (1) |  |
| E | E (1) | E (1) |  |
| F | F (1) | F (1) |  |
| G | G (1) | G (1) |  |
| H | H (1) | H (1) |  |
| I | I (1) | I (1) |  |
| K | K (1) | K (1) |  |
| L | L (1) | L (1) |  |
| M | M (1) | M (1) |  |
| N | N (1) | S (10) | sí |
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

## Palabras (M2): original 189/205 · avatar **92/205** (48.7 % del original) · criterio **no cumple**

Empeoran (97): night, scissors, wolf, policeman, dog, cereal, orange, water, hat, pencil, carrot, mouse, lion, flower, underwear, clown, grass, bed, giraffe, bath, because, person, father, eat, black, mother, grandfather, sad, wet, cry, have, cute, talk, quiet, man, who, fine, morning, grandmother, see, doll, mouth, jump, red, dirty, no, drop, go, that, now, girl, shop, all, yellow, teeth, bedroom, later, owl, helicopter, car, there, nut, can, lamp, many, airplane, toothbrush, story, gift, not, cut, yourself, pizza, bee, head, in, give, mad, tomorrow, stay, each, hate, hot, ride, will, closet, child, any, gum, hide, if, tongue, touch, nose, close, taste, arm

Mejoran (0): —

La lista completa por seña está en `ida_y_vuelta.json`.
