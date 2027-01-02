# Informe de la noche del 2 de enero de 2027

De 01:49 a 07:51. Nada se activó, se subió ni cambió de estado. Todo está en dos ramas locales: `avatares-r4` (los `_r4b`) y `noche-revision` (lo demás).

## Qué mejoró

- **Avatares `_r4b`.** Frente a los `_r3`, los brazos se atraviesan mucho menos. Las señas donde una parte entra más de 2 cm bajan de 101 a 31 en Woman y de 133 a 52 en Man. Entran algo más que los `_r4` (28 y 48) porque volví al orden de los brazos del video donde los `_r4` no acertaban.
- **Abrir una seña con cruce.** La página se paraba entre 0,9 y 2,6 s; ahora, entre 0,13 y 0,18 s (procesador frenado 4 veces, con tarjeta gráfica). El movimiento es idéntico. En la práctica la mejora es solo parcial: mira abajo.
- **Oraciones.** Miré 30 en Woman y Man. El brazo que no seña ya no se asoma ni cae de golpe. BIG, COFFEE, TEXAS, MORNING y TEACHER se hacen una vez y sin saltos. La palabra destacada cambia a la vez que la seña.
- **`/review`** deja elegir entre los avatares medidos y los de la app, y siempre dice cuáles se ven.
- **`docs/REVISION_ASL.md`:** 100 señas, 20 oraciones y las preguntas pendientes, con enlaces.
- **Quedarse quieto en la práctica.** Tarda 2,1 s como mucho con el procesador frenado 4 veces; el límite era 5 s. Con el equipo muy cargado podía tardar más, y eso está corregido.

## Qué sigue mal

- **`_r4b`:** STAGE y WORSE (Man) hunden la tela, y JUNGLE (Woman) deja una rendija mínima en el hombro. PENALTY (Woman) entra 3 mm más que en los `_r3`; a la vista está limpio. La lista entera de lo que empeora está en `docs/audit/r4b_diccionario.md`, en `avatares-r4`.
- **DOCTOR** salta 17 cm a mitad de la seña en las oraciones (antes 23–25). El defecto es del clip: hay que capturarlo otra vez.
- **PHONE** baja de la oreja muy rápido al final. **WE** y **HE/SHE/IT** apuntan abajo y afuera.
- **BREAD**, en una oración, mete la mano 2 cm más que antes en el antebrazo. En las imágenes se ve igual.
- **Abrir una seña dentro de la práctica** todavía puede parar la página. Ahí solo repartí el cálculo de los brazos. Repartir también el primer dibujo pisaba la cuenta atrás y hacía fallar 6 pruebas, así que eso quedó como estaba. No medí esa pausa por separado.
- **Sin tarjeta gráfica**, abrir LOVE o HUG para la página 0,22–0,23 s, apenas sobre los 0,2 s pedidos.
- **Disco:** `/home` tiene 1,5 GB libres. Qué ocupa más y qué se puede volver a generar está en `docs/NOCHE_ESTADO.md`.

## Comprobaciones finales

Última tanda de cada rama, una detrás de otra. Ninguna prueba falló.

| | `noche-revision` | `avatares-r4` |
|---|---|---|
| typecheck | bien | bien |
| Pruebas | 2 753 pasan, 3 omitidas | 2 753 pasan, 3 omitidas |
| E2E completa | 527 pasan, 6 omitidas (40,9 min) | 525 pasan, 6 omitidas (42,5 min) |
| E2E de rendimiento | 11 pasan | 11 pasan |
| build y build:public | bien | bien |

Hicieron falta tres tandas en `noche-revision`: la primera tuvo 7 fallos y la segunda 1. `practica_movimiento:90` todavía puede fallar con el equipo muy cargado (con 8 copias a la vez pasan 8 de 16). No cambié ninguna espera ni quité pruebas.

## Qué no se ejecutó

- Ninguna persona que domine ASL vio nada de esto. "Mejor" quiere decir mejor en las medidas y en las imágenes que miré.
- No medí tiempos en un teléfono ni en otro equipo: el procesador lento es simulado.
- No uní las dos ramas. Las dos cambian `armPlan.ts` y `controller.ts`, así que al unirlas habrá que revisar esos dos archivos.
- SAM 3D Body sigue en espera: necesita que pidas el acceso a los pesos.

## Qué decides tú

1. **¿Activar los `_r4b`?** Recomiendo que sí, después de mirar las señas de abajo.
2. **¿Pasar `noche-revision` a main?** Recomiendo que sí. Los enlaces a oraciones de `REVISION_ASL.md` funcionan cuando esté en main.
3. **¿Medir el banco con los avatares de la app?** Hoy mide los anteriores. Cambiarían de estado 42 señas: 37 pasarían de roja a amarilla y GEOMETRY de amarilla a roja.
4. **Qué borrar del disco.**

**Para comparar `_r3` y `_r4b`** (con el servidor de `avatares-r4` abierto en el puerto 5174):

| Seña | De `_r3` a `_r4b` | Enlaces |
|---|---|---|
| HUG | entra 43 → 14 mm en Woman y 49 → 16 en Man | [Woman](http://localhost:5174/dev/avatares?comparar=r4b&word=hug&avatar=woman) · [Man](http://localhost:5174/dev/avatares?comparar=r4b&word=hug&avatar=man) |
| WEEKEND | entra 34 → 0 mm; el video confirma el orden nuevo | [Woman](http://localhost:5174/dev/avatares?comparar=r4b&word=weekend&avatar=woman) |
| ROCK | entra 23 → 2 mm en Woman y 42 → 13 en Man | [Woman](http://localhost:5174/dev/avatares?comparar=r4b&word=rock&avatar=woman) · [Man](http://localhost:5174/dev/avatares?comparar=r4b&word=rock&avatar=man) |
| LAUNDRY ROOM | el hueco del hombro desaparece (16 cuadros → 0) | [Woman](http://localhost:5174/dev/avatares?comparar=r4b&word=laundry%20room&avatar=woman) |
| GRAPES | el codo; las medidas no distinguen las dos versiones | [Woman](http://localhost:5174/dev/avatares?comparar=r4b&word=grapes&avatar=woman) |
| BAT | entra 50 → 36 mm | [Man](http://localhost:5174/dev/avatares?comparar=r4b&word=bat&avatar=man) |
| TOGETHER | corregida esta noche: 24 → 8 mm | [Man](http://localhost:5174/dev/avatares?comparar=r4b&word=together&avatar=man) |
| MEMORIAL DAY | corregida esta noche: 46 → 28 mm | [Man](http://localhost:5174/dev/avatares?comparar=r4b&word=memorial%20day&avatar=man) |
| STAGE | sigue mal: 49 → 42 mm | [Man](http://localhost:5174/dev/avatares?comparar=r4b&word=stage&avatar=man) |
| WORSE | sigue mal: 42 → 38 mm | [Man](http://localhost:5174/dev/avatares?comparar=r4b&word=worse&avatar=man) |
| JUNGLE | peor: rendija nueva en el hombro, 6 cuadros | [Woman](http://localhost:5174/dev/avatares?comparar=r4b&word=jungle&avatar=woman) |
| PENALTY | peor en 3 mm: 117 → 120; a la vista, limpio | [Woman](http://localhost:5174/dev/avatares?comparar=r4b&word=penalty&avatar=woman) |
