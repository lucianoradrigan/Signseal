# Recursos abiertos usados por Text to ASL (Draft)

Vistos el 2026-12-31. Los videos, los puntos, las glosas y los clips están fuera de git, en `/mnt/datos/asl-datset/referencias_abiertas/`. En git solo hay cifras, reglas con palabras propias y esta atribución. Cada descarga está en `APROBACIONES.md`. No se entrenó nada con ellos.

| Recurso | Dirección | Licencia | Atribución | Qué se bajó | Para qué |
|---|---|---|---|---|---|
| 2M-Flores ASL | https://huggingface.co/datasets/facebook/2M-Flores-ASL | CC BY-SA 4.0 | 2M-Belebele, Meta; arXiv 2412.08274 | El texto y la glosa de `dev` (999) y `devtest` (1 016), y 14 videos de `dev` (1,90 GB). Nunca el conjunto entero | Contar cuántas veces se cumple cada regla y ver cuándo empieza y termina cada gesto de la cara |
| The ASL Dictionary | https://archive.org/details/asl-dictionary | Public Domain, comprobada en cada ítem | Center for Accessible Technology in Sign | La lista de 26 174 títulos y 98 videos (0,04 GB) | 42 señas nuevas del piloto (`docs/SENAS_PILOTO.md`) |

## Solo se leyó, sin bajar nada

| Recurso | Dirección | Derechos | Para qué |
|---|---|---|---|
| Lifeprint, ASL University (William Vicars) | https://www.lifeprint.com | Reservados | Reglas de gramática y segunda fuente de algunas señas |
| Handspeak | https://www.handspeak.com | Reservados | Reglas de gramática |
| ASL-LEX 2.0, ya en el disco | https://asl-lex.org | CC BY-NC | Segunda fuente: forma de la mano, lugar y movimiento |

Uni-Sign no se usó: no estaba autorizado.

## ¿Podría esta colección dar más señas?

Contando **solo nombres**, tienen algún video de dominio público con el mismo título:

| Parte de SignSeal | Con un título igual |
|---|---|
| Palabras de Words, sin números ni preguntas | 1 383 de 1 914 |
| Números | 38 de 103 |
| Preguntas (who, what, where, when, why, which, how) | 7 de 7 |

**Falta mirarlos.** Un título igual no dice que sea la misma seña ni el mismo sentido. De los 98 videos bajados en este ciclo, elegidos porque su título parecía servir, se aceptaron 42: varios deletrean la palabra, muestran otra seña o no se entienden en el avatar.
