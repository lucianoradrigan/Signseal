# Avatares de realismo: qué cambió, qué falta y cómo volver atrás

Ciclo del 2026-12-31, 14:12 en adelante, en la rama local `avatares-realismo` (sin subir). Criterios escritos antes de medir: D-I8-72. Paso a paso, con la hora: `docs/AVATARES_ITERACIONES.md`.

**Por defecto no cambió nada.** Los avatares nuevos solo se ven si la dirección lleva `?realismo=1`.

## Cómo verlo

1. `pnpm dev` y abrir `http://localhost:5173/dev/avatares`. Muestra las dos versiones lado a lado, al azar y sin decir cuál es cuál, con el video. Hay velocidad lenta, zoom a manos y cara, y tres ángulos.
2. Cada voto se añade a `/mnt/datos/signseal_verificacion/avatares_realismo/votos.jsonl`, en este equipo; ahí sí queda escrito qué lado era cada versión.
3. Para usarlos en cualquier página: `?realismo=1`. Se recuerda en la pestaña; con `?realismo=0` vuelven los de hoy.

## La regla del voto

Escrita el 2026-12-31 a las 19:32, antes de que votes. Son 20 comparaciones a ciegas, 10 por avatar.

- **Se propone activar** si prefieres la nueva en **12 o más** y la anterior en **4 o menos**.
- Si no se cumple, siguen los avatares de hoy.
- «Same» (iguales) no suma a ninguna. Activar lo decides tú en cualquier caso.

Las 20 salen por sorteo entre las palabras en las que cambió el movimiento, no entre las que mejor se ven. La ropa, la luz y la cara cambian en todas.

## Qué mejoró

| Qué | Antes | Después |
|---|---|---|
| Ropa vista de lado | Borrosa o con franjas | Con su tejido, y cuadros en los hombros de Man |
| Cara de Man | Montura con manchas de piel, cejas pintadas dos veces, banda en la nuca | Montura limpia, una sola ceja, nuca de piel |
| Woman | Pelo en serrucho sobre los hombros, hueco negro junto al ojo a 45° | Pelo unido a la cabeza, hueco cerrado |
| Luz | Ninguna luz daba sombra | Sombra suave de las manos sobre la ropa y la cara |
| Recorrido de Man sobre el pecho (1,0 es el video) | 0,89 | 0,91 |
| Señas de Man con recorrido corto (menos de 0,81) | 414 de 1 833 | 355 |
| Arranque y freno | De golpe | Suaves; los cuadros de la seña no cambian |

## Las medidas

**Fidelidad** (2 021 palabras y 26 letras). Ninguna seña de las que se ven empieza a fallar.

- Woman deja de fallar en 14 medidas y Man, en 35; de esas, 21 son de recorrido.
- Tres medidas empiezan a fallar en versiones antiguas que la app ya no muestra: `hungry` en los dos y `change` en Man.
- Los avatares de hoy dan exactamente lo mismo que antes.

**Partes visibles** (palabras en las que falta algo; `visibles.ts`):

| Causa | Woman | Man |
|---|---|---|
| Mano tapada por el tronco | 16 → 13 | 6 → 6 |
| Mano tapada por un brazo | 28 → 25 | 25 → 19 |
| Mano tapada por la otra | 39 → 39 | 47 → 46 |
| Dedo tapado por su misma mano | 238 → 237 | 222 → 219 |
| Dedo tapado por otra cosa | 44 → 38 | 53 → 50 |
| Mano fuera del cuadro | 0 → 0 | 33 → 31 |
| Brazo que cuelga | 0 → 0 | 10 → 8 |
| El video perdió la mano | 0 → 0 | 57 → 53 |
| Pliegue de la manga visto por dentro | 0 → **24** | 0 → 0 |

La última fila **empeora**: es un pliegue pequeño en el hombro de Woman. En las tres señas que miré no se distingue de como estaba.
En 31 de Man «fuera» casi siempre es la mano que no seña, colgando junto al cuerpo. En Man, el tronco también se ve por dentro en 4 señas, las mismas que antes en número; en Woman, en 2 020, igual que antes.

**Luz** (40 señas). Las manos quedan igual o un poco más claras. Su contraste con lo que tienen detrás sube 3,9 % en Woman y 2,0 % en Man. El cambio de brillo entre cuadros sube 9,8 % y 7,7 %; el límite era 10 %.

**Fluidez**, con la tarjeta gráfica: 60 cuadros por segundo antes y después, que es el máximo de la pantalla. El trabajo del procesador por cuadro sube de unos 0,55 a 0,7 ms. En un equipo sin tarjeta gráfica no se midió.

**Pares parecidos.** Dos subagentes, sin saber la palabra, eligieron entre please/sorry, summer/dry, apple/onion y short/train: 16 de 16 antes y 16 de 16 después. No se perdió nada, pero tampoco demuestra una mejora.

## Qué sigue mal

- **Man aún recorta el recorrido** sobre el pecho (0,91). Dos señas pasan de 1,21, que era el límite: `japan` en Woman (1,14 → 1,24) y `increase finger dexterity` en Man (0,74 → 1,3), donde el video pierde la mano.
- **Hombros encogidos.** Están unos 5 cm más altos que en el modelo. Bajarlos se ve más natural, pero en las siete variantes empezaban a fallar señas. Se descartó.
- **Dedos tapados por la propia mano** (unas 220 palabras): casi siempre es la forma de la seña vista de frente. No se tocó.
- **Man a 45°:** quedan un hueco pequeño junto al ojo y restos oscuros en la mejilla. No le caben más triángulos.
- **Woman muy de lado:** un mechón suelto y el hombro con bultos. El borde del cuello sigue algo dentado.
- **Sin tocar:** el codo, los párpados cerrados y la barba que atraviesa la muñeca.
- **Las seis oraciones del piloto** usan sus propios avatares: no llevan nada de esto.
- **Nadie que domine ASL lo ha visto.** Ninguna medida reemplaza esa mirada.

### Señas en las que falta el dato en el video (no se inventó nada)

El video pierde la mano a mitad de la seña:
air force, associates degree, bachelors degree, banker, bethlehem, black berry, boyfriend, calm, candy cane, cemetery, columbus day, computer, dental assistant, dry, fast food, fathers day, girlfriend, good friday, good night, graduation cap, grandparents day, grocery store, happy mothers day, hopeful, horseback riding, insecure, kitchen, legs, librarian, lunchbox, masters degree, memorial day, milkshake, paramedic, password, play outside, pluto, rancher, robot, roller coaster, santa, santa says goodbye, sky, software engineer, spell again, sunglasses, swimming, texas, thai food, thermometer, water polo, web developer, zoo keeper.

El brazo cuelga: complain, god bless america, legs, mischievous, pantry, possessive pronouns, shiny, tornado siren.

## Pruebas

- `pnpm typecheck`, `pnpm test`, `pnpm build` y `pnpm build:public`: bien. El build público no lleva nada privado ni la página de votos.
- E2E completa: 517 bien, 3 omitidas y **1 falló**, `review.spec.ts` («editar y borrar lo propio»). Pulsó el segundo borrado antes de que se cerrara el primero. Sola, con servidor limpio, pasó 4 de 4, y también su archivo entero (10 de 10). Esta rama no toca esa pantalla. La prueba no se cambió.
- E2E de rendimiento, aparte: 11 de 11.
- Deletreo: lo mismo que hoy (95 de 95 letras a todas las velocidades). Los dos GLB pasan el validador de Khronos sin errores.

## Cómo volver atrás

- **Para dejar de verlo:** `?realismo=0`, o cerrar la pestaña.
- **Para quitarlo del todo:** no unir la rama `avatares-realismo`. `sentences-piloto` y `main` están como estaban.
- **Los archivos nuevos** son `apps/web/public/models/avatar_asl_{mujer,hombre}_r1.glb` (fuera de git). Los de hoy no se tocaron. Se rehacen con `tools/avatars/avatar_r1.py`; `--sin costados,ojos` deja fuera los pasos que se quieran.

**Para activarlos** hace falta que la persona lo decida: después de votar en `/dev/avatares` y, si se puede, con alguien que domine ASL.
