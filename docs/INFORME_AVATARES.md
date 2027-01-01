# Avatares de realismo: qué cambió, qué falta y cómo volver atrás

Dos rondas del 2026-12-31 (14:12 y 19:17), en la rama local `avatares-realismo` (sin subir). Criterios escritos antes: D-I8-72 y D-I8-73. Paso a paso, con la hora: `docs/AVATARES_ITERACIONES.md`.

**Activados el 2027-01-01 por decisión de la persona (D-I8-76), sin el voto a ciegas.** Salen en todas las páginas; con `?realismo=0` vuelven los anteriores. Lo que sigue se escribió antes de activarlos.

## Cómo verlo

1. `pnpm dev` y abrir `http://localhost:5173/dev/avatares`. Son 20 comparaciones; se puede parar y seguir otro día. Muestra las dos versiones al azar, sin decir cuál es cuál, con el video, velocidad lenta, zoom y tres ángulos.
2. Se responde «A is better», «B is better» o «Same» (iguales). El resultado sale solo al terminar las 20. Los votos quedan en `/mnt/datos/signseal_verificacion/avatares_realismo/votos.jsonl`, en este equipo.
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
| Recorrido de Man sobre el pecho (1,0 es el video) | 0,89 | 0,90 |
| Señas de Man con recorrido corto (menos de 0,81) | 414 de 1 833 | 377 |
| Barba de Man que asoma por la mano (GRASS, en píxeles) | 1 156 | 402 |
| Codo | Se curvaba como una manguera | Dobla y gira como un codo: en su plano, con la punta marcada y el antebrazo torcido a lo largo (D-I8-75) |
| Arranque y freno | De golpe | Suaves; los cuadros de la seña no cambian |

## Un solo par de avatares

- Los `_r2` llevan todo lo nuevo y las cejas más marcadas de las oraciones. Con `?realismo=1` los usan todas las páginas, también `/dev/sentences?realismo=1`. Sin él, las oraciones siguen con sus copias.
- **Cejas:** las 52 expresiones son iguales a las de las copias (diferencia menor de 0,001 mm). En Man se leen mejor, porque ya no salen dobles.
- **Manos, ropa y texturas:** iguales byte a byte a las de la primera ronda. La luz es la misma.
- En las seis oraciones, las señas y las posturas son las mismas antes y después.
- En el diccionario las cejas también se mueven más que hoy: es el efecto de tener un solo par.

## Las medidas

**Fidelidad** (2 021 palabras y 26 letras). Ninguna seña de las que se ven empieza a fallar.

- Respecto de `main`, Woman deja de fallar en 6 medidas y Man, en 9. De esas, 5 y 3 ya estaban corregidas en `sentences-piloto` por el arreglo del antebrazo.
- **Corrección:** la primera versión de este informe decía 14 y 35. Sumaba clips antiguos que la app ya no muestra.
- En esos clips antiguos, que no se ven, empiezan a fallar 1 en Woman y 23 en Man, casi todos por la barba.
- Ninguna seña que estaba en 1,21 o menos lo pasa, tampoco contra las cifras de `main`.

**Partes visibles** (palabras en las que falta algo; `visibles.ts`):

| Causa | Woman | Man |
|---|---|---|
| Mano tapada por el tronco | 16 → 13 | 6 → 6 |
| Mano tapada por un brazo | 28 → **30** | 25 → 19 |
| Mano tapada por la otra | 39 → 39 | 47 → 47 |
| Dedo tapado por su misma mano | 238 → 237 | 222 → 220 |
| Dedo tapado por otra cosa | 44 → 38 | 53 → 53 |
| Mano fuera del cuadro | 0 → 0 | 33 → 31 |
| Brazo que cuelga | 0 → 0 | 10 → 8 |
| El video perdió la mano | 0 → 0 | 57 → 53 |
| Pliegue de la manga visto por dentro | 0 → **47** | 0 → 0 |

Esta tabla es anterior al codo nuevo (D-I8-75), que enseña además una esquirla de tela en unas 470 señas de Woman; sus cifras están en esa decisión.

La última fila **empeora** en la cuenta, pero no a la vista. Miré esas 24 señas y GROUP RATES (la única nueva en el puño) de frente, a 45° y en el zoom, en su peor cuadro. La rayita oscura entre la manga y el hombro izquierdo sale igual en los avatares de hoy, y en el zoom no se ve. No se tocó.
En 31 de Man «fuera» casi siempre es la mano que no seña, colgando junto al cuerpo. En Man, el tronco también se ve por dentro en 3 señas; antes, en 4; en Woman, en 2 020, igual que antes.

**Luz** (40 señas). Las manos quedan igual o un poco más claras. Su contraste con lo que tienen detrás sube 3,9 % en Woman y 2,0 % en Man. El cambio de brillo entre cuadros sube 9,8 % y 7,7 %; el límite era 10 %.

**Fluidez**, con la tarjeta gráfica: 60 cuadros por segundo antes y después, que es el máximo de la pantalla. El trabajo del procesador por cuadro sube de unos 0,55 a 0,7 ms. En un equipo sin tarjeta gráfica no se midió.

**Pares parecidos.** Dos subagentes, sin saber la palabra, eligieron entre please/sorry, summer/dry, apple/onion y short/train: 16 de 16 antes y 16 de 16 después. No se perdió nada, pero tampoco demuestra una mejora.

## Qué sigue mal

- **Man aún recorta el recorrido** sobre el pecho (0,90). En la primera ronda llegó a 0,91, pero dos señas pasaban de 1,21 (`japan` y `increase finger dexterity`). El límite general que las corrige también quita un poco a las demás.
- **Barba de Man:** asoma menos, pero no desaparece (FRUSTRATED, DUCK, ROSE). Con 8 mm menos de barba LIGHT deja de tocar la cara, y con 20 mm, diez señas. Por eso se quedó en 6 mm.
- **Hombros encogidos.** Están unos 5 cm más altos que en el modelo. Bajarlos se ve más natural, pero en las siete variantes empezaban a fallar señas. Se descartó.
- **Dedos tapados por la propia mano** (unas 220 palabras): casi siempre es la forma de la seña vista de frente. No se tocó.
- **Man a 45°:** quedan un hueco pequeño junto al ojo y restos oscuros en la mejilla. No le caben más triángulos.
- **Woman muy de lado:** un mechón suelto y el hombro con bultos. El borde del cuello sigue algo dentado.
- **Sin tocar:** los hombros y los párpados cerrados.
- **Codo de Woman:** en 5 señas tapa un poco más la otra mano, y en 47 (antes 24) hay una línea de uno o dos píxeles en el pliegue. En las siete que miré no se distingue.
- **Nadie que domine ASL lo ha visto.** Ninguna medida reemplaza esa mirada.

### Señas en las que falta el dato en el video (no se inventó nada)

El video pierde la mano a mitad de la seña:
air force, associates degree, bachelors degree, banker, bethlehem, black berry, boyfriend, calm, candy cane, cemetery, columbus day, computer, dental assistant, dry, fast food, fathers day, girlfriend, good friday, good night, graduation cap, grandparents day, grocery store, happy mothers day, hopeful, horseback riding, insecure, kitchen, legs, librarian, lunchbox, masters degree, memorial day, milkshake, paramedic, password, play outside, pluto, rancher, robot, roller coaster, santa, santa says goodbye, sky, software engineer, spell again, sunglasses, swimming, texas, thai food, thermometer, water polo, web developer, zoo keeper.

El brazo cuelga: complain, god bless america, legs, mischievous, pantry, possessive pronouns, shiny, tornado siren.

## Pruebas

- `pnpm typecheck`, `pnpm test`, `pnpm build` y `pnpm build:public`: bien. El build público no lleva nada privado ni la página de votos.
- E2E completa, repetida al final: 518 bien, 3 omitidas y 0 fallos. En la primera pasada falló una, la página de voto: el sorteo incluía FUN FACTS, que la app no muestra. Se corrigió la lista, no la prueba.
- E2E de rendimiento, aparte y antes de cambiar esa lista: 11 de 11.
- Deletreo: lo mismo que hoy (95 de 95 letras a todas las velocidades). Los dos GLB pasan el validador de Khronos sin errores.

## Cómo volver atrás

- **Para ver los anteriores:** `?realismo=0`; se recuerda en la pestaña. Otro valor, o una pestaña nueva, vuelve a los activos.
- **Para quitarlo del todo:** deshacer el cambio de D-I8-76 y volver a publicar.
- **Los archivos nuevos** son `apps/web/public/models/avatar_asl_{mujer,hombre}_r2.glb` (fuera de git); los `_r1` son los de la primera ronda y ya no se usan. Los de hoy no se tocaron. Se rehacen con `tools/avatars/avatar_r1.py`; `--sin costados,ojos` deja fuera los pasos que se quieran.

Siguen pendientes la mirada de alguien que domine ASL y, si se quiere, el voto en `/dev/avatares`.
