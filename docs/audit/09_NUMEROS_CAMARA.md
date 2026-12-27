# 09. Números con la cámara (N09)

Fecha: 2026-12-27. Criterios en D-PN-20, escritos antes de medir. Cifras en `numeros_camara.json`, en esta carpeta.

**La cámara revisa del 2 al 9. El 1 no llegó a la meta y no se pide.** Hay que mostrar la palma: el dorso no se pudo medir.

**Estas cifras no dicen cuánto acertará una persona frente a su webcam.** Salen de fotos de 8 personas, con la mano quieta y bien puesta. Nadie más las ha probado.

## Resultado

Cada persona se midió con un modelo que no la había visto. Fotos en las que la mano mide 200 px, en porcentaje.

| Número | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 |
|---|---|---|---|---|---|---|---|---|---|
| Acierto (meta: 80) | **77,5** | 100 | 100 | 100 | 100 | 100 | 99,4 | 100 | 97,9 |
| ¿Se pide? | No | Sí | Sí | Sí | Sí | Sí | Sí | Sí | Sí |

| Persona (meta: 90) | P1 | P2 | P3 | P4 | P6 | P7 | P8 | P9 |
|---|---|---|---|---|---|---|---|---|
| Del 2 al 9, lo que se pide | 100 | 100 | 97,3 | 100 | 100 | 100 | 100 | 100 |
| Con el 1 | 100 | 100 | 94,9 | 100 | 93,8 | 100 | **88,9** | 100 |

- **Otro número casi nunca da verde:** 0 % en total. La peor pareja es pedir el 4 y mostrar el 7: 0,13 % (límite: 5).
- **Ninguna de las 15 letras probadas se toma por un número.**
- **Con la izquierda** (fotos reflejadas), las conclusiones son las mismas. Lo más flojo es el 7: 92,3 % en total, y 38 % en P3.
- **Más cerca o más lejos** (manos de 320 y 130 px), del 2 al 9 todos quedan sobre 96 %.

## Por qué el 1 no entra

En cinco personas acierta siempre. En P8, nunca; en P6, el 44 % de las veces; en P3, el 76 %, porque en algunas fotos MediaPipe no encuentra la mano. P6 y P8 dejan el pulgar al lado del índice, y no sobre los dedos.

**Hacen falta manos nuevas, no otra receta.** La regla permitía un solo cambio y se usó. Con otra semilla saldría 80,6 %, pero escoger la que pasa sería ajustar la cifra. La red conserva la salida del 1, así que mostrar un 1 en lugar de otro número no da verde.

## La palma

En ASL, del 1 al 5 se cuenta con la palma hacia quien seña; la cámara ve entonces el dorso. **En las 28 424 lecturas con mano se ve la palma:** ASL-HG no tiene dorsos. Con los puntos girados por cálculo acierta 95,8 %, pero un giro calculado no prueba nada sobre una foto real, y no se usó para decidir.

Por eso la práctica pide la palma en todos, dice que al contar no es así, enseña la mano ya girada y avisa si ve el dorso.

## Cómo se hizo

- **Datos:** ASL-HG (CC BY 4.0), 100 fotos por persona y dígito. P5 y P10 no se leyeron. Tras quitar 158 copias exactas quedaron 11 900, de números y de letras; no hay ninguna repetida entre personas ni entre números.
- **Puntos:** los da el MediaPipe del navegador, por el mismo camino que la app.
- **Red:** 21 puntos → 32 → 10 salidas (1 a 9 y "ninguno"), 17 KB. Corre sin ONNX, en menos de una décima de milisegundo.
- **Antes de la red, dos reglas:** si la mano está de dorso o a más de 45° de la vertical, no se lee y se dice por qué. Una G es un 1 acostado; una H, un 2.
- **La receta cambió una vez.** La primera dio 78,4 % en el 1 y 88,9 % en P6 (D-PN-20.12). El cambio se eligió viendo ese fallo, así que las cifras de arriba son algo optimistas.
- **El modelo que se entrega** se entrenó después con las 8 personas. No quedó nadie para medirlo a él.

## Repetirlo

```bash
node tools/audit/numeros_camara.mjs                                   # puntos de las fotos (~22 min)
/home/seven/asl/.venv/bin/python tools/audit/numeros_camara.py entrenar   # 27 modelos (~75 s)
node tools/audit/cargador.mjs numeros_camara.ts                       # escribe numeros_camara.json (~10 s)
```

Los puntos y los modelos quedan fuera de git, en `/mnt/datos/asl-datset/derived/numeros_n09/`. Los pesos que usa la app están en `packages/vision/src/numbers.weights.json`.

**Para volver a pedir el 1:** medirlo con manos nuevas y las metas de D-PN-20 y, si llega, añadirlo a `CHECKED_NUMBERS` (`packages/vision/src/numbers.ts`). **Para el dorso:** hacen falta fotos o videos de personas que cuenten con la palma hacia ellas, con licencia que permita usarlos.
