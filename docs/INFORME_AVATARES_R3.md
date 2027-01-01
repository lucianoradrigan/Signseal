# Avatares `_r3`: informe de la rutina (2027-01-01)

> **Después del informe:** la persona los activó el mismo día (D-I8-83). «Hoy» se refiere aquí a los `_r2`, que ahora se ven con `?realismo=2`.

**Nadie que domine ASL ha revisado estos avatares.** Ninguna medida reemplaza esa mirada. Los de hoy (`_r2`) no cambian: las poses de 255 palabras, con los dos avatares, son idénticas con el código de `main`. Los nuevos se ven solo con `?realismo=3`.

## En una frase

Los brazos ya tienen codo, en los cruces se atraviesan bastante menos y se ve qué brazo va delante; **no está resuelto del todo**: en las equis cerradas las mangas siguen entrando una en otra hasta 5 cm, y el hombro y el codo de Woman tienen defectos a la vista.

## Lo que mejora

Todo el diccionario: 2 021 palabras. Número de palabras con el defecto, Woman / Man.

| Lo que veías mal | Medida | Hoy `_r2` | `_r3` |
|---|---|---|---|
| Desaparecen partes al cruzarse | Una parte entra más de 5 mm en la otra | 204 / 219 | **160 / 186** |
| | … más de 50 mm | 71 / 84 | **1 / 8** |
| | El orden de los brazos cambia en pleno cruce | 151 / 182 | **96 / 142** |
| | Mano o dedo tapados por un brazo | 30 / 23 | **6 / 7** |
| | Mano metida en el cuerpo | 13 / 6 | **9 / 1** |
| | Mano izquierda · derecha perdida en el cruce | 58 / 67 · 47 / 41 | **42 / 51** · 41 / **45** |
| Brazos como mangueras | La tela gira más de 25° entre dos cuadros (4 042 combinaciones) | 365 | **105** |
| Zonas huecas | Revés de la manga a la vista | 478 / 7 | **0 / 0** |
| Zonas borrosas | Puntos de textura por píxel en el antebrazo | 0,4 / 0,7 | **1,8 / 1,6** |
| Movimientos raros | Señas que empiezan / dejan de fallar en fidelidad | — | **0 / 12**; las 26 letras, iguales |

**A ciegas.** Un juez (otra instancia de Claude, no una persona) eligió entre `_r2` y `_r3` sin saber cuál era cuál. En las **20 palabras apartadas**, que no se miraron al ajustar: `_r3` gana en 19 en conjunto, en 18 por los brazos y en 12 por el cruce (8 empates); en las manos, empate en 18. Pierde en GRAPES. En otras 19, casi todas usadas al ajustar, ganó en las 19.

También: la mano que descansa en el regazo ya no flota sin antebrazo (COLOR, WHITE, VIDEO GAME), palma y dorso se distinguen, y el punto del suéter se ve nítido en todo el cuerpo.

## Lo que sigue mal

- **No se cumple el criterio que fijé antes de empezar** (D-I8-77): ninguna palabra debía tener una parte que entrara más de 5 mm ni un cambio de orden en el cruce. Quedan 160 / 186 y 96 / 142. Las peores: PENALTY (117 mm en Woman, **peor que hoy**, 88), ONE DAY, FATHERS DAY, BREAKFAST, OVERSLEEP, BAT, HUG, STAGE (cerca de 50 mm).
- **25 combinaciones que hoy no entran, ahora sí** (ROCK, CROCODILE, MOTIVATED, SKY, MONEY, EARN…), y 35 empeoran más de 3 mm; 334 mejoran.
- **Tapado que empeora un poco:** mano derecha de Man 41 → 45; antebrazo izquierdo 6 / 9 → 8 / 11.
- **Codo de Woman:** cuando apunta a la cámara, la punta crema de la manga parece un muñón y el brazo de arriba no se ve (GRAPES, LAUNDRY ROOM).
- **Hombros a 45°:** bulto en Man; pliegues oscuros con dientes en Woman. Axila pellizcada con el brazo en alto.
- **Revés de la tela en la axila:** 72 → 190 palabras en Woman y 0 → 13 en Man; en el tronco de Man, 2 → 21. Lleva el mismo color que el derecho y no lo vi como agujero, pero la cifra es peor que la de hoy y no cumple el criterio.
- **Codo que salta más de 25° entre cuadros:** 45 → 288 de 4 042. Esa medida sigue un punto que en la manga nueva ya no es lo que se ve; lo anoto como peor porque así sale.
- **«Falta el brazo»** sube en la cuenta (Man, izquierdo 319 → 838) porque la manga nueva empieza dentro del hombro. No lo interpreto como mejora ni como daño.
- **Manos:** la forma no cambió. En OVERSLEEP, DECORATE, PENCIL BOX y STAPLE las manos no se tocan o no se ordenan como en el video, ni antes ni ahora.

## Señas con dudas

El video solo deja claro qué brazo va delante en 123 de los 625 clips con cruce; en 502 no hay dato fiable y **212 zonas dudosas conservan el orden de hoy**. Lista completa: `tools/audit/orden_aplicar.py` sin `--escribir`. Entre ellas: MUSIC, ORNAMENTS, PENCIL BOX, AFTERNOON, BUSY, HARD, DUTY, EVERY MORNING, MOTHERS DAY, BABYSITTER.

## Herramientas

Sirvieron Video Depth Anything Small (qué brazo va delante) y el validador de Khronos (0 errores). No sirvieron aquí Corrective Smooth de Blender, glTF-Transform, three-mesh-bvh ni las telas CC0. Detalle y licencias: `docs/HERRAMIENTAS_AVATARES.md`.

## Comprobaciones

| Comprobación | Resultado |
|---|---|
| Typecheck y pruebas | 0 errores; web 2 236, núcleo 296 (3 omitidas), visión 76 |
| E2E completa | 522 pasan, 3 omitidas, 0 fallan; rendimiento, 11 de 11 |
| `build` y `build:public` | Bien. En la pública, 0 GLB privados y 0 páginas de desarrollo |
| Fluidez | 60 fps y ningún cuadro lento, igual que los de hoy; el procesador no trabaja más por cuadro |
| Encuadre del zoom | 0 yemas fuera |
| Deletreo | 95 de 95 letras alcanzan su forma a todas las velocidades. El espejo para zurdos pasa de 5 mm en 26 letras de Woman y 15 de Man (hasta 5,8 y 7,3 mm), fuera de D-I8-19; los de hoy dan exactamente lo mismo, no es nuevo |
| Peso | 56 844 y 59 089 triángulos; 5,26 y 5,48 MB (tope: 60 000 y 6 MB) |
| Text to ASL | Dos oraciones miradas con los dos avatares: sin saltos ni partes que falten |

**Costo nuevo:** al cargar una seña con cruce se calcula el plan de brazos una vez, hasta 0,23 s en 40 palabras repartidas. Puede notarse como una pausa al abrirla.

**No se ejecutó:** `candidato.ts comparar` (en su lugar, la fidelidad completa, que mide más); tiras de 12 cuadros (fueron de 3 a 6) y la vista de lado en todas; el desplazamiento en píxeles de la mano en las señas corregidas (límite de 3 px): el plan la acerca por la línea de mirada, pero no lo medí en la pantalla; ni repetir en todo el diccionario, con la versión final, cuánto se mueve la mano sin cruce (en una muestra de 82 combinaciones, 0; antes del último cambio, 96 de 4 042, las de la mano en el regazo).

## Qué decides tú

1. **Si los `_r3` pasan a ser los activos.** Yo esperaría: primero, que vote una persona en `/dev/avatares` y que alguien que domine ASL mire los cruces.
2. **Lista B.** Propongo probar **SAM 3D Body** solo para saber qué brazo va delante en los 502 clips sin dato. Exige aceptar sus condiciones; no lo hice. EgoHand no aporta aquí.
3. Si seguimos: codo y hombro de Woman primero, después las equis cerradas, que piden deformar la manga al chocar y no solo mover el brazo.

## Cómo verlo y volver atrás

- Sin parámetros se ven los `_r3`; con `?realismo=2`, los `_r2`; con `?realismo=0`, los de T16. La web recuerda la elección.
- `/dev/avatares`: 20 comparaciones nuevas a ciegas (votos aparte en `votos_r3.jsonl`); `?tanda=1`, la tanda anterior. `/dev/brazo`, para mirar un cruce de cerca.
- Para volver a los `_r2` basta con deshacer el commit de D-I8-83. Los GLB no están en git; se rehacen con `tools/avatars/avatar_r3.py` (1,5 min).
- Decisiones D-I8-77 a D-I8-82; cada intento, en `docs/AVATARES_ITERACIONES.md`.
