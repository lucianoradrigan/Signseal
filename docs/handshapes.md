# Biblioteca de configuraciones de mano (I4, F2)

Archivo: `tools/avatars/handshapes.json`. Código: `packages/asl-core/src/rig/handshape.ts` (`applyHandshape`).
Ángulos en grados. **Dedos**: `[flexión MCP, abducción, flexión PIP, flexión DIP]` (flexión positiva = hacia la palma).
**Pulgar**: `[flexión CMC, abducción CMC, giro (oposición), flexión MCP, flexión IP]`.

## Letras (24 estáticas, ajustadas contra M1)

Inicio: prior escrito a mano (A, S, T, M, N, E: `tools/avatars/handshape_priors.json`) o ángulos del solver de I3 sobre la mano ASL-HG; luego búsqueda por coordenadas que maximiza p(letra) de M1 con regularización (±20°/±30° del inicio), límites anatómicos y penalización de interpenetración (cápsulas de 7,5 mm).

| Letra | Inicio | Antes: top-1 (p) | Después: top-1 (p) | Contactos dedo-dedo | Índice | Medio | Anular | Meñique | Pulgar |
|---|---|---|---|---|---|---|---|---|---|
| A | prior | A (0.93) | **A** (0.93) | 0 | [87, 0, 100, 45] | [85, 0, 100, 45] | [85, 0, 100, 45] | [85, 0, 100, 45] | [-7, -8, 0, 8, 0] |
| B | prior | H (0.05) | **B** (0.86) | 0 | [0, -4, 3, 0] | [20, 25, 0, 0] | [-5, 16, -2, 0] | [12, 25, 5, 2] | [28, -37, 3, 20, 20] |
| C | solver | C (0.92) | **C** (0.92) | 0 | [5, -21, 62, 23] | [1, -23, 71, 35] | [3, -21, 68, 36] | [12, -15, 47, 32] | [17, 10, 0, 22, -14] |
| D | solver | L (0.02) | **D** (0.91) | 0 | [3, -7, 7, -5] | [21, -20, 110, 10] | [16, -23, 110, 38] | [3, -14, 110, 57] | [2, 13, 8, 46, 31] |
| E | prior | E (0.92) | **E** (0.93) | 0 | [33, 0, 100, 75] | [37, 0, 100, 75] | [33, 0, 100, 75] | [35, 0, 100, 75] | [42, 35, 28, 45, 45] |
| F | solver | F (0.93) | **F** (0.93) | 0 | [28, -12, 89, 34] | [10, -10, 10, -2] | [8, -9, 4, -2] | [3, -4, -4, 2] | [0, 15, 0, 26, 31] |
| G | solver | G (0.94) | **G** (0.94) | 0 | [2, -22, 1, -3] | [40, -15, 110, 6] | [69, -18, 96, 24] | [80, 6, 78, 24] | [-9, -4, 0, 13, -15] |
| H | solver | H (0.89) | **H** (0.92) | 0 | [5, -11, 2, -4] | [5, -12, 4, -5] | [41, -19, 110, 19] | [50, 1, 110, 22] | [-4, -7, 0, 23, -17] |
| I | corrección I8 | — | sin ajustar | — | [90, 0, 105, 60] | [90, 0, 105, 60] | [90, 0, 105, 60] | [4, -8, 0, 0] | [36, 8, 60, 12, 90] |
| K | solver | K (0.84) | **K** (0.93) | 0 | [12, 12, -1, -5] | [16, -7, 3, -5] | [49, -16, 110, 25] | [42, -10, 110, 25] | [-7, -15, 0, 17, -11] |
| L | solver | L (0.92) | **L** (0.92) | 0 | [6, -17, -1, -3] | [37, -25, 110, 6] | [34, -25, 110, 29] | [28, -25, 110, 29] | [-8, 20, 0, 2, 12] |
| M | prior | E (0.02) | **M** (0.92) | 0 | [55, 0, 85, 40] | [73, 0, 83, 38] | [57, 0, 80, 38] | [88, 2, 98, 45] | [40, 35, 40, 32, 25] |
| N | prior | E (0.05) | **N** (0.93) | 0 | [67, -2, 85, 40] | [57, 0, 85, 40] | [95, 2, 95, 43] | [87, 0, 100, 45] | [40, 24, 35, 27, 20] |
| O | solver | O (0.92) | **O** (0.93) | 0 | [27, -22, 84, 25] | [21, -21, 85, 32] | [16, -15, 95, 31] | [14, -5, 80, 35] | [13, 3, 0, 19, -21] |
| P | solver | P (0.93) | **P** (0.93) | 0 | [13, -8, -1, -5] | [59, -2, 40, 12] | [62, 8, 31, -1] | [63, 7, 14, 9] | [11, -6, 0, 28, -11] |
| Q | solver | Q (0.95) | **Q** (0.95) | 3 | [58, -23, 4, -5] | [79, -19, 86, 29] | [81, 25, 70, 62] | [73, 25, 61, 44] | [34, 0, 0, 32, 8] |
| R | corrección I8 | — | sin ajustar | — | [16, -5, 0, 0] | [34, 25, 0, 4] | [90, 0, 105, 60] | [90, 0, 105, 60] | [28, -4, 46, 30, 52] |
| S | prior | E (0.08) | **S** (0.93) | 0 | [81, -2, 98, 45] | [90, 2, 103, 47] | [87, 0, 100, 45] | [79, -2, 102, 47] | [28, 25, 36, 35, 20] |
| T | corrección I8 | — | sin ajustar | — | [63, 12, 88, 35] | [95, 6, 100, 50] | [90, 0, 105, 60] | [90, 0, 105, 60] | [4, -10, 42, 24, -1] |
| U | corrección I8 | — | sin ajustar | — | [4, -6, 0, 0] | [4, 5, 0, 0] | [90, 0, 105, 60] | [90, 0, 105, 60] | [25, 1, 46, 32, 58] |
| V | solver | V (0.57) | **V** (0.92) | 0 | [10, 8, 0, -4] | [7, -22, 1, -5] | [30, -25, 110, 21] | [37, -17, 110, 15] | [4, -4, 3, 46, -9] |
| W | solver | W (0.93) | **W** (0.93) | 0 | [0, 5, 5, 0] | [-3, -2, 12, -2] | [10, -14, 14, -5] | [47, -15, 93, 10] | [2, -24, 0, 39, -8] |
| X | solver | X (0.95) | **X** (0.95) | 0 | [19, 4, 42, 10] | [49, -22, 108, 37] | [61, -18, 106, 46] | [68, -16, 100, 37] | [10, -5, 0, 18, -11] |
| Y | solver | Y (0.92) | **Y** (0.92) | 0 | [24, 17, 110, 39] | [34, 17, 110, 11] | [39, 10, 110, 16] | [8, -20, -5, -5] | [-16, 11, 0, 2, -12] |

**I8 (T02).** T, U, R e I (y la J, que usa la forma de I) se corrigieron a mano según lo que indicó la persona, no contra M1. No
regenerar con `make_handshapes.py` ni con `handshapes.fit.test.ts`: volverían los defectos. Las formas de `letters` y `shapes` deben
coincidir; lo comprueba `handshapes.test.ts`.

J y Z (con movimiento) usan I y 1 (índice) más una trayectoria: ver `packages/asl-core/src/rig/clips.ts`.

## Configuraciones con nombre

| Nombre | Descripción | Dedos (I, M, A, Me) | Pulgar |
|---|---|---|---|
| 5 | Mano abierta, dedos separados, pulgar afuera | [0, 12, 0, 0] [0, 0, 0, 0] [0, -8, 0, 0] [0, -18, 0, 0] | [5, 35, 0, 5, 0] |
| flat-O | Yemas juntas tocando el pulgar, dedos rectos (O plana) | [50, -6, 30, 10] [50, 0, 30, 10] [50, 6, 30, 10] [50, 12, 30, 10] | [35, -25, 0, 20, 10] |
| bent-5 | 5 con los nudillos doblados ~60°, dedos rectos | [60, 12, 0, 0] [60, 0, 0, 0] [60, -8, 0, 0] [60, -18, 0, 0] | [5, 35, 0, 5, 0] |
| claw-5 | 5 con los dedos en garra | [10, 12, 75, 55] [10, 0, 75, 55] [10, -8, 75, 55] [10, -18, 75, 55] | [10, 25, 0, 30, 30] |
| 1 | Índice extendido, resto en puño con el pulgar sobre el medio | [0, 0, 0, 0] [90, 2, 103, 47] [87, 0, 100, 45] [79, -2, 102, 47] | [30, -25, 0, 20, 20] |
| V | = letra V | [10, 8, 0, -4] [7, -22, 1, -5] [30, -25, 110, 21] [37, -17, 110, 15] | [4, -4, 3, 46, -9] |
| 3 | V con el pulgar extendido | [10, 8, 0, -4] [7, -22, 1, -5] [30, -25, 110, 21] [37, -17, 110, 15] | [5, 35, 0, 5, 0] |
| X | = letra X (índice en gancho) | [19, 4, 42, 10] [49, -22, 108, 37] [61, -18, 106, 46] [68, -16, 100, 37] | [10, -5, 0, 18, -11] |
| open-B | Dedos rectos y juntos, pulgar al costado del índice | [0, -6, 0, 0] [0, 0, 0, 0] [0, 6, 0, 0] [0, 12, 0, 0] | [0, -12, 0, 0, 0] |
| bent-B | B doblada en los nudillos (~80°) | [80, -6, 0, 0] [80, 0, 0, 0] [80, 6, 0, 0] [80, 12, 0, 0] | [30, -35, 0, 20, 20] |
| flat-B | Dedos rectos y juntos, pulgar cruzado sobre la palma (B) | [0, -6, 0, 0] [0, 0, 0, 0] [0, 6, 0, 0] [0, 12, 0, 0] | [30, -35, 0, 20, 20] |
| C | = letra C | [5, -21, 62, 23] [1, -23, 71, 35] [3, -21, 68, 36] [12, -15, 47, 32] | [17, 10, 0, 22, -14] |
| O | = letra O | [27, -22, 84, 25] [21, -21, 85, 32] [16, -15, 95, 31] [14, -5, 80, 35] | [13, 3, 0, 19, -21] |
| baby-O | Índice y pulgar en pinza, resto cerrado | [27, -22, 84, 25] [90, 2, 103, 47] [87, 0, 100, 45] [79, -2, 102, 47] | [13, 3, 0, 19, -21] |
| Y | = letra Y | [24, 17, 110, 39] [34, 17, 110, 11] [39, 10, 110, 16] [8, -20, -5, -5] | [-16, 11, 0, 2, -12] |
| open-H | Índice y medio extendidos juntos, pulgar afuera (NO, apertura) | [0, -3, 0, 0] [0, 3, 0, 0] [87, 0, 100, 45] [79, -2, 102, 47] | [5, 35, 0, 5, 0] |
| closed-H | Índice y medio cerrados sobre el pulgar (NO, cierre) | [50, -3, 30, 12] [50, 3, 30, 12] [87, 0, 100, 45] [79, -2, 102, 47] | [30, -20, 0, 20, 10] |
| ILY | Y con el índice extendido (I love you) | [0, 0, 0, 0] [34, 17, 110, 11] [39, 10, 110, 16] [8, -20, -5, -5] | [5, 35, 0, 5, 0] |

**Aviso**: el ajuste maximiza lo que M1 reconoce; que la mano *se vea* bien lo decide la revisión visual (capturas `c_manos_*`). Las letras de puño partieron de priors anatómicos para que el ajuste no invente formas raras.
