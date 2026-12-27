# 08. Reconocimiento de palabras: diagnóstico (N02) y mejoras (N03)

Fecha: 2026-12-26. Criterios en D-PN-13 y D-PN-14, escritos antes de medir. Cifras, en esta carpeta: `palabras_medidas.json` y `palabras_navegador.json` (N02), `palabras_n03.json` y `palabras_hoy.json` (N03).

**Todas las cifras son de validación y optimistas:** 4 personas en asl-signs, ya usadas al ajustar M2. Los intervalos son del 95 % por personas. **No dicen cuánto acertará una persona frente a su webcam.**

# N03: qué cambió

**Word practice acierta más con el mismo modelo.** Con 15 cuadros por segundo, en las 2 personas reservadas para comprobar, pasa de 50,2 a 63,4 %: **+13,2 puntos [9,9 a 17,9]**. En los intentos de 0,5 s o más, +8,5 [7,2 a 8,9]. Se midió una sola vez, con todo ya elegido.

Se adoptaron cuatro cambios. `?palabras=antes` los apaga todos.

1. **La rejilla ya no borra la mano** cuando falta en uno de los dos cuadros vecinos.
2. **Se lee también una seña que el segmentador no detectó,** si se vio la mano en 3 cuadros o más.
3. **Dos procesos de MediaPipe se turnan los cuadros** en equipos con 8 núcleos o más.
4. **La app dice qué corregir:** borde del cuadro, poco sitio abajo, distancia, o mano que no se ve.

## Antes y ahora

Las 4 personas, 14 609 intentos. **Incluye a las 2 con las que se eligió,** así que es algo más optimista que la cifra de arriba.

| Cuadros/s | Acierto antes | Acierto ahora | 0,5 s o más, antes | 0,5 s o más, ahora | Sin seña detectada |
|---|---|---|---|---|---|
| 30 | 62,0 [53,0 a 74,6] | 70,1 [60,9 a 80,4] | 69,3 | 73,9 [64,0 a 84,1] | 13 → 0,1 % |
| **15** | **56,9 [47,0 a 70,8]** | **66,9 [58,0 a 78,1]** | **65,2** | **71,7 [61,7 a 82,6]** | 18 → 2 % |
| 8 | 49,9 [40,2 a 64,1] | 62,8 [54,4 a 74,6] | 58,5 | 69,0 [59,8 a 81,0] | 27 → 6 % |

- **El techo de M2 es 72,6 %,** el intento entero sin la app. A 30 cuadros por segundo quedan 2,5 puntos hasta él; a 15, 5,7.
- **Aceptación equivocada a 15:** parecidas, de 1,5 a 1,8 %; cualquiera, 0,1 % igual.
- **De las 205 señas, 202 suben, 2 quedan igual y una baja:** BROWN, 1 punto. Siguen bajo 35 %: THERE (14), HEAR (21), GO, FAST, CLOUD, AFTER y QUIET.

## Cada candidata

Puntos de acierto a 15 cuadros por segundo. "Elige" y "comprueba" son las dos mitades de personas; una descartada al elegir no llegó a comprobarse.

| Candidata (§6 de N03) | Elige | Comprueba | Decisión |
|---|---|---|---|
| **Rejilla** que no borra (nueva, de N02) | +4,6 [4,4 a 4,8] | +7,8 [7,3 a 8,5] | **Adoptada** |
| **Fin de la seña:** leer lo que no abrió ningún tramo | +1,8 [1,1 a 2,5] | +3,4 [1,7 a 5,8] | **Adoptada** |
| Las dos juntas | +7,1 [6,3 a 8,1] | **+13,2 [9,9 a 17,9]** | |
| Fin de la seña: un tramo muy corto no termina el intento | 0,0 | — | Descartada: no cambia nada |
| Fin de la seña: esperar 5, 9 o 15 cuadros por si la mano vuelve | +0,1 · +0,1 · +0,3 | — | Descartada: retrasa cada respuesta hasta 0,5 s |
| Rellenar huecos de la mano de 6, 9 o 15 cuadros | −0,1 · 0,0 · 0,0 | — | Descartada |
| **Regla (R4):** vale la seña pedida con p ≥ 0,15 | +2,3 [1,7 a 3,0] | +2,1 [1,6 a 2,4] | **Descartada por poco** (abajo) |
| **Mirar de cerca (R1)**, cámara de hoy | −4,2 y −16,7 | — | Descartada |
| Mirar de cerca, cámara de 1 920 | +4,2 y −4,2 | — | Descartada |
| Perder menos la mano: bajar la confianza de MediaPipe a 0,3 o 0,1 | 0,0 | — | Descartada: da los mismos puntos, bit a bit |
| **Lectura especial (R2)** | +0,05 | — | Descartada en N02. El paquete tampoco la define |
| **Dos procesos de visión** | +1,3 [0,0 a 3,9], en PopSign | +1,8 de 17 a 25 cuadros/s; +3,9 de 8 a 12 | **Adoptada** (abajo) |
| Avatar quieto mientras se firma | +11 y +15 % de cuadros | — | Descartada: hacía falta 25 % |

"Mirar de cerca" se midió con 48 videos de PopSign, con los hombros al 20 y al 13 % del ancho. El primer valor es siempre el del 20 %.

**La regla de verificación.** Sola cumplía. Encima de lo demás sumaba 3,1 puntos, pero la aceptación de parecidas subía 1,05 en total y el límite, fijado antes, es 1. Sin ella sube 0,57. Quien la quiera debe decidir ese límite, no repetir la medida.

**PopSign, con el video entero:** +3,2 [0,7 a 6,3]. Con los hombros al 30 % del ancho, en las mismas personas, −0,6: 76,9 y 76,3 %. La mejora no aparece en todas partes.

## Qué frena a la cámara

Holistic tarda unos 70 ms por cuadro, y 115 sin tarjeta gráfica, y los procesaba de uno en uno. Con dos procesos salen más por segundo, aunque cada uno tarde lo mismo.

| App completa en Chromium | Antes | Con dos procesos |
|---|---|---|
| Con tarjeta gráfica, cuadros/s (dos sesiones) | 17,3 · 12,8 | 25,2 · 20,3 |
| Sin tarjeta gráfica, cuadros/s | 7,6 · 7,7 | 12,1 · 13,2 |
| Tiempo de decisión, con tarjeta gráfica | 17 · 20 ms | 15 · 17 ms |
| Memoria de la página, con y sin tarjeta gráfica | 1 030 · 1 380 MB | 1 170 · 1 580 MB |

- **Lo que da en acierto,** en la mitad que comprueba: de 8 a 12 cuadros por segundo, +3,9; de 17 a 25, +1,8.
- **De 17 a 25 no consta que ayude en los intentos de 0,5 s o más:** +0,8 [−0,8 a 1,4]. Donde más sirve es en un equipo lento.
- **Turnarse no estropea el seguimiento:** en PopSign, dos extractores a 30 aciertan 76,9 % y uno solo a 15, 76,3 %.
- Sin tarjeta gráfica, la decisión ya tardaba unos 80 ms antes de N03. Sigue igual.

## Decir qué corregir

Antes de empezar o en pausa, si las manos se van a salir del cuadro, la app avisa y deja practicar igual. Y si una seña no sale y la imagen lo explica, dice eso en vez de "se parecía a otra".

| Videos de PopSign, mitad que comprueba | Con aviso |
|---|---|
| Un hombro en el borde | 90 % |
| Muy abajo en el cuadro | 100 % |
| Bien encuadrados (hombros al 30, 20 y 13 %) | 0 % |
| Video entero, vertical | 0 % |

El último dato salió de un ajuste posterior: al principio avisaba en el 21 %, sin que esas personas acertaran menos (D-PN-14.23).

La mano falta en más de la mitad de la seña en el 52 % de los fallos y en el 15 % de los aciertos: por eso el mensaje dice que la cámara la perdió, no que la seña estuviera mal.

## Qué no cubre N03

- **Una persona real frente a su webcam.** `pn/uso/` sigue vacío.
- **Gestos que no son señas.** Los datos no traen ninguno. Leer lo que el segmentador no detectó podría aceptar alguno; por eso solo cuenta si M2 pone primera la seña pedida.
- **Equipos con menos de 8 núcleos o poca memoria.** Con menos de 8 sigue un solo proceso; con 8 en un portátil no se probó.
- **La mano perdida sigue siendo lo que más pesa:** 17,4 puntos a 8 cuadros por segundo. Ningún cambio probado logra que MediaPipe la vea más.
- **El error a propósito "mitad de los cuadros" ya casi no baja el acierto** (−2,7, y D-PN-13 pedía 5). La app aguanta mejor los cuadros perdidos; con `--antes`, el banco lo sigue notando.

## Qué conviene después

1. **N10, enseñarle a M2 a aguantar manos y cuadros perdidos.** A 30 cuadros por segundo la app está a 2,5 puntos de lo que M2 puede dar.
2. **15 minutos de uso real,** antes de tocar nada más del camino.

# N02: el diagnóstico, con la app de antes

Todo lo que sigue describe la app antes de N03.

## En resumen

- **La app pierde entre 11 y 23 puntos que M2 sí tiene.** Con el intento entero, M2 acierta el 72,6 %. Por el camino de la app, el 62,0 % a 30 cuadros por segundo, el 56,9 % a 15 y el 49,9 % a 8.
- **La causa más clara es una mano que se pierde.** Quitarla a propósito en intentos donde se veía siempre baja el acierto 23,4 puntos.
- **La app empeora esa pérdida.** Su rejilla de 30 cuadros borra la mano si falta en uno de los dos cuadros vecinos: 5,8 puntos a 30. Es lo primero que conviene corregir.
- **La distancia casi no importa; el encuadre, mucho.** Con la persona lejos no se ve una pérdida clara. Con un hombro en el borde, el acierto cae 28,1 puntos y la app no avisa.
- **Casi nunca acepta otra seña:** 1,5 % con las tres más parecidas y 0,1 % con cualquiera.
- **M2 también pesa.** Con la mano a la vista, el intento entero y 0,5 s o más de seña, todavía falla el 15,5 %.

## Cómo leer las cifras

- **asl-signs** da casi todo: 14 609 intentos, 205 señas, 4 personas. Son puntos, sin video. **PopSign** da lo que necesita imagen: 313 videos de BOOK y NIGHT, 8 personas. No está probado que sean ajenas al entrenamiento.
- **Intentos demasiado cortos.** El 22 % de asl-signs dura menos de 0,5 s porque el proveedor recortó los clips. Nadie hace una seña tan rápido, y ahí la app pierde mucho más. Por eso hay una segunda columna, **"0,5 s o más"** (11 443 intentos). Es una lectura decidida **después** de ver los resultados.
- **Reposo añadido.** Los clips no traen reposo, así que se añadió. Si además la mano sube y baja en 0,3 s, como en la vida real, el acierto a 15 mejora 5,1 puntos [1,7 a 10,2]; en los intentos de 0,5 s o más, 2,3. La cifra principal es, entonces, algo pesimista en el recorte.

## Lo de hoy

| | Todos | 0,5 s o más | Sin seña detectada (todos) |
|---|---|---|---|
| Intento entero, sin la app | 72,6 [63,3 a 82,9] | 77,2 [66,9 a 87,2] | — |
| App a 30 cuadros/s | 62,0 [53,0 a 74,6] | 69,3 [59,8 a 80,3] | 13 % |
| **App a 15 (principal)** | **56,9 [47,0 a 70,8]** | **65,2 [56,2 a 77,0]** | 18 % |
| App a 8 | 49,9 [40,2 a 64,1] | 58,5 [48,8 a 71,3] | 27 % |

A 15 cuadros por segundo, con todos los intentos:

| Medida | Valor |
|---|---|
| Top-1 y top-5, promedio por seña | 56,6 [46,0 a 70,3] y 67,9 [56,9 a 79,7] |
| Aceptación equivocada: parecidas · cualquiera | 1,5 [1,3 a 1,8] · 0,1 [0,1 a 0,1] |
| Las 22 difíciles · las demás | 48,0 [33,3 a 59,4] · 58,0 [48,5 a 72,1] |
| Por persona: `18796` · `34503` · `49445` · `61333` | 46 · 48 · 53 · 77 |

- **Cada mano:** izquierda 60,9 y derecha 53,3, pero son personas distintas. Reflejar un intento y declarar la otra mano da la misma respuesta en 2 460 de 2 460: la app no trata peor a una persona zurda.
- **La persona pesa más que la seña:** entre la mejor y la peor hay 31 puntos.

## Cuánto se pierde en cada etapa

Diferencias pareadas, en puntos de acierto. Cada fila parte de la anterior, salvo la última.

| Etapa | Todos | 0,5 s o más |
|---|---|---|
| **M2 y los datos:** de 100 % al intento entero | −27,4 [−36,6 a −17,1] | −22,8 |
| **Recorte del segmentador**, como al entrenar | −0,8 [−1,0 a −0,6] | −1,0 [−1,5 a −0,7] |
| **Segmentar en vivo:** reposo añadido, y se queda con el primer tramo que se cierra | −3,9 [−5,7 a −2,6] | −2,8 [−4,1 a −1,8] |
| **La rejilla** borra detecciones, a 30 | −5,8 [−7,8 a −4,0] | −4,1 [−5,5 a −3,1] |
| **De 30 a 15 cuadros por segundo** | −5,1 [−6,8 a −3,8] | −4,1 [−5,5 a −3,0] |
| De 30 a 8, en lugar de 15 | −12,1 [−15,2 a −9,4] | −10,8 [−14,3 a −8,1] |

**Con video real** (PopSign, 96 videos), repitiendo Holistic con menos cuadros, va en la misma dirección: −4,2 [−10,4 a 1,0] a 15 y −9,4 [−17,7 a −1,0] a 8. A 15, el intervalo incluye el cero.

### La mano perdida atraviesa las etapas

En el 62 % de los intentos de 0,5 s o más falta toda mano en más del 20 % de los cuadros.

| 0,5 s o más | Mano a la vista | Mano perdida | Puntos que cuesta en el total |
|---|---|---|---|
| Intento entero | 84,5 | 72,8 | 5,8 [3,3 a 7,7] |
| App a 30 | 83,8 | 60,5 | 12,7 [9,4 a 16,1] |
| App a 15 | 82,7 | 54,6 | 15,5 [11,5 a 19,6] |
| App a 8 | 79,9 | 45,5 | 19,4 [14,1 a 25,3] |

- **Con la mano a la vista, la app casi no pierde nada:** de 84,5 a 82,7 a 15 cuadros por segundo. Casi todo lo que se pierde por el camino pasa cuando la mano desaparece.
- **Es causa, no solo coincidencia.** A 418 intentos con la mano siempre a la vista se les quitó como le faltó a otro de la misma persona (en promedio, la mitad de los cuadros). El acierto a 15 bajó de 85,7 a 62,2: −23,4 [−25,1 a −20,4].
- **Estos puntos se solapan** con los de la rejilla y los cuadros por segundo: no se suman.

## De quién es cada fallo

Los 7 315 fallos a 8 cuadros por segundo, cada uno en la primera causa que se cumple, en el orden de D-PN-13.17:

| Causa | De cada 100 fallos | Puntos de acierto |
|---|---|---|
| Pocos cuadros: a 30 acierta | 28,9 [23,7 a 34,3] | 14,5 |
| Recorte: con el intento entero acierta | 22,7 [18,3 a 26,8] | 11,4 |
| Mano perdida en más del 20 % de los cuadros | 37,3 [30,5 a 42,8] | 18,7 |
| Regla de decisión: segunda, a menos de 0,1 | 0,1 [0,1 a 0,2] | 0,1 |
| Confusión con una de sus 3 parecidas | 2,1 [1,2 a 3,5] | 1,0 |
| Modelo: el resto | 8,9 [5,3 a 13,3] | 4,5 |

**No leas esta tabla sola.** El orden favorece a las primeras causas, y la mano también se pierde en muchos aciertos. "Recorte" incluye aquí la rejilla: la mitad de esos casos (888 de 1 889, a 30) son intentos sin seña detectada, casi siempre muy cortos.

## Distancia y encuadre

96 videos de PopSign pegados en un cuadro de 960×540, a 30 cuadros por segundo. La diferencia es contra el video entero.

| Cómo está la persona | Acierto | Diferencia | Cuadros con mano | La app avisa en |
|---|---|---|---|---|
| Hombros al 30 % del ancho (cerca) | 77,1 | −7,3 [−14,6 a −1,0] | 35 % | 0 % |
| Al 20 % (lejos) | 81,2 | −3,1 [−8,3 a 2,1] | 41 % | 0 % |
| Al 13 % (muy lejos) | 81,2 | −3,1 [−9,4 a 3,1] | 41 % | 7 % |
| **Un hombro en el borde** | **56,2** | **−28,1 [−45,8 a −12,5]** | 22 % | **0 %** |
| **Muy abajo en el cuadro** | **69,8** | **−14,6 [−30,2 a −2,1]** | 25 % | **0 %** |

- **Lo que daña es que la mano salga del cuadro.** Incluso estar cerca cuesta más que estar lejos: por debajo de los hombros queda poco espacio.
- **La app no lo nota** porque mira si están los hombros, y Holistic los inventa aunque estén fuera.
- **Límites:** son dos señas de una mano, con video de buena calidad achicado. No imita el ruido ni el desenfoque de una webcam lejana. **No se sabe con qué frecuencia pasa cada caso:** `pn/uso/` está vacío.

## Los hallazgos R1 a R6

| # | Resultado |
|---|---|
| **R1**, mirar de cerca | **No se confirma para la distancia.** Holistic ya recorta la mano a partir del cuerpo; las letras usan otro detector. Queda por probar si ayuda a perder menos la mano |
| **R2**, lectura especial | **Descartada.** Solo 72 de 7 722 intentos de la mitad que elige muestran la segunda mano: la mejor variante suma 0,05 puntos, y 0,1 en las 22 difíciles. Con estos datos no se puede medir más |
| **R3**, pocos cuadros | **Confirmado:** −5,1 puntos a 15 y −12,1 a 8. Chromium, sin dibujar el avatar, dio 14,6 por segundo, con 72 ms por cuadro en Holistic |
| **R4**, exigir ser la primera | **Hay margen, pero justo.** Aceptar la seña pedida si está entre las 3 primeras con p ≥ 0,05 daría +4,8 puntos [3,3 a 6,5] y +0,9 en aceptación de parecidas, casi todo lo que permite la regla (1 punto). Se eligió y midió en las mismas 2 personas: es un techo |
| **R5**, M2 inestable | **En parte, era la prueba.** El video de BOOK va en bucle. Escuchando desde el principio acierta 8 de 8; desde un punto cualquiera, 4 de 8, y las 4 que fallan, todas con FISH, empezaron en la segunda mitad del video. A 8 cuadros por segundo sí hay azar: según qué cuadros se alcancen a ver, acierta 12 de 20 |
| **R6**, sin prueba nueva | Sigue igual |

**Cuánto azar hay.** Repitiendo cada video de PopSign con otros cuadros de la misma cámara, el resultado cambia alguna vez en el 14 % a 15 por segundo y en el 43 % a 8.

## Señas

Bajo 30 % a 15 cuadros por segundo: THERE (14 %), HEAR (16), AFTER, CAR, FAST, CLOUD, BEFORE, NIGHT, EACH, QUIET, GO y ON (28). Cinco son de las 22 difíciles. Otras de esa lista van bien: CHOCOLATE 73, CLOSET 71, TOUCH 69. La tabla completa está en `palabras_medidas.json` → `senas`.

NIGHT da 26 % en asl-signs y 89 % en PopSign, y BOOK, 32 % y 80 %. La fuente cambia mucho el resultado: **ninguna cifra de aquí dice cuánto acertará una persona frente a su webcam.**

## Qué conviene atacar, en orden

| | Qué | Por qué en este lugar | Tarea |
|---|---|---|---|
| 1 | **Que la rejilla no borre la mano** (`packages/vision/src/resample.ts`): si falta en un cuadro vecino, usar la del más cercano | En la mitad que elige: +4,2 [3,9 a 4,5] a 15 y +3,9 [3,7 a 4,1] a 8; aceptación de parecidas, +0,2 y +0,1. Cambio pequeño y sin costo de tiempo | N03, nueva |
| 2 | **Encuadre: avisar si un hombro o la zona de las manos queda fuera** | Hasta 28 puntos cuando pasa, y hoy no avisa. Falta saber cuánto pasa | N03.6 |
| 3 | **Más cuadros por segundo** | 7 puntos entre 8 y 15; 5 más hasta 30 | N03.5 |
| 4 | **Perder menos la mano:** detectarla otra vez cuando falta | Es lo que más pesa, pero sin solución probada. Solo se mide con PopSign | N03.1, con otro fin |
| 5 | **Regla de verificación** | Techo de +4,8, con la aceptación equivocada al límite | N03.3 |
| 6 | **Inicio y fin de la seña** | −2,8 en intentos de 0,5 s o más, y depende del reposo supuesto | N03.4 |
| 7 | **Modelo candidato** | **M2 sí pesa:** 15,5 % de fallos con la mano a la vista. Lo más prometedor es enseñarle a aguantar manos y cuadros perdidos, no las parecidas | N10 |
| — | Mirar de cerca por la distancia (R1) y la lectura especial (R2) | Sin pérdida clara que recuperar | No seguir |

**Ojo con la mitad que comprueba:** el arreglo de la rejilla (1) y la regla (5) solo se miraron en la mitad que elige. Pero cuánto quita la rejilla a 30 se informó con las 4 personas, así que N03 no parte de cero en ese punto.

## ¿Se puede confiar en el banco?

| Comprobación | Resultado |
|---|---|
| Casos dorados del paquete | 4 de 4: mismo segmento, diferencia de probabilidad ≤ 1,2 × 10⁻⁷ |
| Contra el volcado de v4 (Python y PyTorch) | Misma respuesta en el 99,95 % de los 13 793 intentos con la misma mano declarada |
| Contra Chromium en tiempo real, con los mismos puntos | 50 de 50: misma respuesta y mismo segmento |
| Error: manos cambiadas | −10,4 [−11,5 a −9,3]: lo nota |
| Error: mitad de los cuadros, sin su hora | −7,4 [−9,6 a −5,1]: lo nota |
| Error: inicio cortado | −12,4 [−17,2 a −8,4]: lo nota |
| Error: objetivo equivocado | 0,1 % de acierto: lo nota |

**Lo que no cubre:** de la imagen a los puntos. En los mismos 32 videos, Chromium y Python dan la misma respuesta en 23; aciertan 21 y 18. Con tan pocos no se puede decir que uno sea mejor.

**Tiempo de decisión en Chromium:** mediana de 10 ms y máximo de 33, con otro proyecto ocupando el procesador.

## Repetir

```bash
/home/seven/asl/.venv/bin/python tools/audit/palabras_datos.py            # puntos de validación, fuera de git (~10 s)
/home/seven/asl/.venv/bin/python tools/audit/palabras_video.py            # distancia y encuadre: Holistic sobre PopSign (~10 min)
pnpm audit:words                                                          # la app de hoy: muestra fija de 820 intentos (~1 min)
pnpm audit:words --completo                                               # todo; escribe palabras_hoy.json (~8 min)
pnpm audit:words --completo --antes                                       # la app de N02; escribe palabras_medidas.json
node tools/audit/palabras.mjs --n03 comprueba --solo 15-antes,15-keep+rescue3   # N03: cada ajuste por su nombre (~2 min)
node tools/audit/cargador.mjs palabras_n03.ts tabla comprueba keep,rescue3      # la regla de adopción, con todas las combinaciones
/home/seven/asl/.venv/bin/python tools/audit/palabras_cerca.py --mitad elige    # N03: lo que necesita imagen (~40 min)
/home/seven/asl/.venv/bin/python tools/audit/palabras_datos.py --acuerdo tools/audit/out/palabras/completo      # contra el volcado de v4
node tools/audit/palabras_navegador.mjs                                   # Chromium de verdad (~4 min); con --por-grupo 0, solo R5
node tools/audit/cargador.mjs palabras_comprobar.ts navegador <carpeta>   # el banco repite lo que hizo Chromium
```

Lo descartado al elegir se midió con el motor del commit `38c210a` y sus cambios previos, que ya no están en el código: los nombres `short`, `wait` y `fill` no se pueden repetir hoy. Las cifras quedan en `palabras_n03.json`.

El uso de `fases` y `juntar` está al inicio de `apps/web/audit/palabras_comprobar.ts`.
