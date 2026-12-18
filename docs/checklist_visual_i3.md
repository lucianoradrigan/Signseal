# Checklist visual I3 (para la persona, con los dos avatares)

Abrir https://localhost (con `pnpm start`) o http://localhost:5173 (con `pnpm dev`). En **Look up**, el selector de
vista está arriba a la derecha del reproductor. Ir marcando ✓, ✗ o "dudoso", con una nota.

Columna "Auto" = lo que revisé con capturas (`capturas/` del paquete). No reemplaza tu revisión: soy una IA mirando
PNG, no una persona que firma ASL.

## A. Carga y vistas

| # | Comprobación | Woman | Man | Auto |
|---|---|---|---|---|
| A1 | El avatar carga en menos de 2 s y sin aviso de error | ☐ | ☐ | ✓ (headless: 0,7–1,2 s) |
| A2 | Si se renombra `public/avatars/woman.glb`, aparece el aviso y se ve la figura Simple | ☐ | — | ✓ (lógica probada; el caso no se capturó) |
| A3 | El cambio Woman ↔ Man ↔ Simple ↔ Skeleton ↔ Classic se recuerda tras recargar | ☐ | ☐ | ✓ (E2E) |
| A4 | Pelo, cejas y pestañas sin huecos ni parpadeo de transparencia | ☐ | ☐ | dudoso: en reposo se ve bien; la nuca no se revisó |
| A5 | La ropa no atraviesa los brazos al subirlos ("hello", "where") | ☐ | ☐ | ✓ en las capturas; hay estiramiento leve en el hombro |

## B. Manos (cámara **Hands** y Rotate ×2; letras A S T M N I Y K P G Q)

| # | Comprobación | Woman | Man | Auto |
|---|---|---|---|---|
| B1 | A: puño con el pulgar al lado | ☐ | ☐ | dudoso: los nudillos se doblan poco (la plantilla A no es un puño cerrado; MCP ~40°) |
| B2 | S: puño con el pulgar delante | ☐ | ☐ | ✗ (marcada: la ida y vuelta empeora) |
| B3 | T: pulgar entre índice y medio | ☐ | ☐ | ✗ (marcada) |
| B4 | M / N: pulgar bajo 3 / 2 dedos | ☐ | ☐ | M dudoso, N ✗ (marcada) |
| B5 | I / Y: meñique arriba (Y además con el pulgar) | ☐ | ☐ | ✓ legible |
| B6 | K: índice y medio en V, pulgar entre ellos | ☐ | ☐ | ✓ legible |
| B7 | P / G / Q: índice horizontal o hacia abajo | ☐ | ☐ | ✓ |
| B8 | La muñeca no se tuerce de forma imposible (más de 90°) | ☐ | ☐ | ✓ |
| B9 | Los dedos no atraviesan la palma | ☐ | ☐ | dudoso en S y T |

## C. Cara

| # | Comprobación | Woman | Man | Auto |
|---|---|---|---|---|
| C1 | En reposo, la cara es neutra (sin mueca) | ☐ | ☐ | ✓ tras recalibrar (D-I3-08: 60 % y suavizado) |
| C2 | Las cejas suben y bajan cuando la plantilla lo hace (preguntas: "where", "what") | ☐ | ☐ | ✓ shape keys en Blender (`c_caras.png`); en el reproductor es sutil |
| C3 | La boca se abre ("thank you") | ☐ | ☐ | dudoso: es sutil |
| C4 | Los ojos miran al frente | ☐ | ☐ | ✓ |

## D. Señas (3 momentos: "hello", "thank you", "where")

| # | Comprobación | Woman | Man | Auto |
|---|---|---|---|---|
| D1 | La mano llega a la frente en "hello" | ☐ | ☐ | ✓ (ancla de cara, D-I3-09) |
| D2 | La mano parte del mentón o la boca en "thank you" | ☐ | ☐ | ✓ aproximado |
| D3 | La mano activa queda a la izquierda en pantalla (la derecha del avatar), y **Mirror** la cambia | ☐ | ☐ | ✓ |
| D4 | Las velocidades 0,25× y Step by step dejan estudiar cada fase | ☐ | ☐ | ✓ |
| D5 | Aparece el aviso amarillo en las señas marcadas | ☐ | ☐ | ✓ (46 señas y las letras B, N, S, T) |
| D6 | **Woman, Man, Simple y Classic dicen lo mismo** (comparar con Skeleton, que son los datos) | ☐ | ☐ | ✓ en `d_sena_*.png` |

## E. Interfaz (1440 px y 390 px)

| # | Comprobación | Auto |
|---|---|---|
| E1 | La paleta blanco, morado y amarillo es coherente en todas las rutas | ✓ (`e_ruta_*.png`) |
| E2 | En 390 px, la barra del reproductor no se desborda y los botones miden ≥ 44 px | ✓ |
| E3 | Se ve el foco del teclado en todos los controles | ✓ (axe; foco `brand-700`) |
| E4 | El amarillo solo resalta y nunca es texto sobre blanco | ✓ (contraste) |
| E5 | No aparece la cámara ni ninguna persona en las capturas | ✓ |

## F. Rendimiento en tu máquina (sin otros procesos pesados)

| # | Comprobación | Auto (headless, con carga ajena 15–18) |
|---|---|---|
| F1 | El reproductor va fluido con Woman y con Man | 60 fps de rAF en las 4 vistas |
| F2 | En práctica de palabras, los fps con la referencia en Woman son iguales a los de Skeleton | 14,8 frente a 14,8 fps p50. El cuello de botella es MediaPipe (73–77 ms p50), no el avatar |
