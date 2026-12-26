# Mejoras de la serie I8 (23 al 25 de diciembre de 2026)

Resumen para leer rápido. El detalle está en `docs/audit/RUNBOOK_LOG.md` y las decisiones, en `docs/audit/DECISION_LOG.md`.

## Antes y ahora

| | Al empezar | Ahora |
|---|---|---|
| Letras sin fallas en las mediciones (de 26; Woman y Man) | 4 y 4 | 26 y 26 |
| Palabras sin fallas, Woman | 443 de 1 950 | 1 526 de 1 951 |
| Palabras sin fallas, Man | 457 de 1 950 | 1 556 de 1 951 |
| Pruebas en el navegador | 66 pasan y 10 fallan | 250 pasan y ninguna falla (3 omitidas) |

"Al empezar" es la primera medida con los límites ya fijados (T06). Después se añadieron algunas medidas más, así que la comparación de palabras es aproximada.
**"Sin fallas" no quiere decir "correcta":** solo que ninguna medida automática falla. Nadie que domine ASL ha aprobado todavía ninguna seña.

## Qué se mejoró

- **Letras:** 25 de las 26 tienen versión nueva; la C ya estaba bien. El deletreo llega a cada forma de 1 a 4 letras por segundo, también en modo zurdo.
- **Palabras:** 230 lotes ajustados a su video, más una corrección suelta (PHARMACIST). Se rehicieron clips que terminaban cortados a los 3 segundos.
- **Palabras sin una seña fiable:** 31 se deletrean y lo avisan; 35 títulos de capítulo ya no salen en Words.
- **Avatares:** Woman y Man con malla corregida: sin membranas entre los dedos (F, V, W, Y), sin muñecas hundidas, con mejores puntas de los dedos y un puño en la manga.
- **Mano de cerca:** cinco vistas, zoom, y la mano siempre dentro del cuadro.
- **Comparador:** el video de referencia va al mismo tiempo que el avatar (solo en este equipo).
- **Fluidez:** 60 cuadros por segundo con la tarjeta gráfica de este equipo.
- **Avisos honestos:** cada seña dice si nadie la ha revisado o si es poco precisa.
- **Pantalla `/review`:** para que una persona apruebe o corrija señas. Funciona en las pruebas y falta estrenarla con una persona.
- **Privacidad:** lo privado no sale por la red en las pruebas hechas desde este equipo.

## Estado de las señas

- **26 letras** en "Not reviewed yet".
- **1 916 palabras:** 852 en "Not reviewed yet", 1 033 con aviso de poca precisión y 31 deletreadas. Hay más palabras con aviso que palabras con fallas porque una comprobación aparte, más exigente, también cuenta.

## Lo que falta

1. Que una persona que domine ASL revise las señas (P-41, `docs/GUIA_SUPERVISION.md`).
2. Defectos menores de los avatares: 08, 10 y 12 a 16, restos de 09 y 11, y el puño, que se ve hueco por dentro en algunas señas (`docs/audit/05_AVATARES.md`).
3. Probar el acceso por la red desde un teléfono (P-36).
4. Las preguntas abiertas de `i8/PENDIENTES.md` y las tareas T21 en adelante, sin autorizar.

## Qué no está en GitHub

Los avatares activos y las señas privadas no se suben. Copia: `/mnt/datos/signseal_respaldo_20261225/`, con un `LEEME.md` que explica cómo recuperarlos.
