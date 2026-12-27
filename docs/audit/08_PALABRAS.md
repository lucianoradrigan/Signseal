# 08. Reconocimiento de palabras: medición y diagnóstico (N02)

Fecha: 2026-12-26. Criterios en D-PN-13, escritos antes de medir. Cifras: `palabras_medidas.json` y `palabras_navegador.json`, en esta carpeta.

**Todas las cifras son de validación y optimistas:** 4 personas en asl-signs, ya usadas al ajustar M2. Los intervalos son del 95 % por personas.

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
pnpm audit:words                                                          # muestra fija de 820 intentos (~1 min)
pnpm audit:words --completo                                               # todo; escribe palabras_medidas.json (~7 min)
/home/seven/asl/.venv/bin/python tools/audit/palabras_datos.py --acuerdo tools/audit/out/palabras/completo      # contra el volcado de v4
node tools/audit/palabras_navegador.mjs                                   # Chromium de verdad (~4 min); con --por-grupo 0, solo R5
node tools/audit/cargador.mjs palabras_comprobar.ts navegador <carpeta>   # el banco repite lo que hizo Chromium
```

El uso de `fases` y `juntar` está al inicio de `apps/web/audit/palabras_comprobar.ts`.
