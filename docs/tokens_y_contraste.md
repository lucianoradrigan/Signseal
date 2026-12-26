# Sistema visual: tokens y contraste (I3, D-I3-05; M03, D-ML-04)

Todo sale de variables en `apps/web/src/styles/app.css`. La paleta es blanco, morado y amarillo, más cuatro colores de estado. Los nombres de
I1 e I2 (`teal-*`, `amber-*`, `rose-*`, `moss-*`) y `ok-*` siguen como **alias**; el código nuevo usa los de estas tablas.

## Color

| Token | Valor | Uso |
|---|---|---|
| `page` | #f4f2fa | Fondo de página (D-ML-17) |
| `paper` / `card` | #ffffff | Encabezado, campos, grupos y tarjetas |
| `surface` | #f7f6fb | Superficies |
| `line` | #e4e0ef | Borde de lo que está fijo: tarjetas, cámara, visor, grupos |
| `field` | #77708c | Borde de campos y opciones; interruptor apagado |
| `ink` / `muted` | #1b1530 / #5a5470 | Texto y texto secundario |
| `brand-950` | #24124f | Texto de marca y QR |
| `brand-900` | #3d1d86 | Acción principal, con texto blanco. Una sola llena por zona |
| `brand-700` | #5b2dc4 | Foco y progreso |
| `brand-200` / `brand-100` / `brand-50` | #ddd2f7 / #eee8fb / #f6f3fd | Hover y fondos suaves |
| `hl-100` / `hl-300` / `hl-500` / `hl-ink` | #fff4c2 / #ffe066 / #f2c200 / #4a3800 | **Resaltado educativo** y avisos; `hl-500` solo para bordes |
| `bad-700` / `bad-100` | #b4233c / #fbe3e7 | **Solo errores y borrar datos** |
| `neutral-100` | #ecebf0 | Neutro |

| Estado | Texto (`-ink`) | Fondo (`-bg`) | Borde (`-line`) | Sobre la cámara (`-video`) |
|---|---|---|---|---|
| `active`: marca, elegido | #24124f | #eee8fb | #5b2dc4 | #c9b6ff |
| `detect`: detectando | #7a4d00 | #fff4c2 | #a86a00 | #ffc93d |
| `success`: acierto | #0b6b3a | #dcf5e6 | #12834a | #5ee08f |
| `retry`: reintento, baja fidelidad | #9a3a22 | #fdeae4 | #c65a3f | #ffab95 |
| `idle`: sin mano o en espera | — | — | — | #ffffff |
| `paused`: en pausa | — | — | — | #cdc8db |

- **Sobre la cámara**, siempre encima de `scrim`, `rgb(20 10 46 / .78)`. Con la imagen blanca detrás queda en #48405c. `pnpm contrast` calcula ese
  peor caso desde el token: si alguien baja la opacidad, falla.
- **Recuadro de la mano:** línea del color `-video` sobre una orilla `brand-950`, para que se lea con cualquier imagen detrás. Cada estado cambia
  también de ícono, texto y tipo de borde (`LOOK`, en `components/CameraStage.tsx`). El verde es solo del acierto. Se ven todos en `/dev/stage`.
- **Elegido dentro de un grupo:** `CHOSEN` (`components/ui/button.tsx`), fondo `active-bg` y borde `active-line`. No va lleno.
- **Foco:** contorno `brand-700`, de 3 px. **Clase `.hl`:** fondo `hl-100`, borde izquierdo `hl-500` y texto `hl-ink`.
- **Avatares públicos:** la camiseta de Woman es #5b2dc4 y la de Man #3d1d86.

## Letra

Atkinson Hyperlegible Next 5.3.1, una sola familia, servida desde el mismo origen (`latin` y `latin-ext`, sin cursivas). Licencia en `ASSETS.md`.

| Clase | Tamaño / interlineado | Peso | Uso |
|---|---|---|---|
| `text-target` | 5 a 10rem / 1 | 800 | Letra que hay que hacer, centrada en una caja de `1.1em` |
| `text-target-cam`, `text-word-cam` | Lo mismo, hasta 26 % y 10 % del ancho de la cámara | 800 y 750 | La letra o la palabra dentro de la cámara: en una vertical, no llega al recuadro |
| `text-word` | 2,25 a 4rem / 1,05 | 750 | Palabra que hay que hacer |
| `text-title` | 1,75 a 2,5rem / 1,15 | 700 | Título de página |
| `text-heading` | 1,25rem / 1,3 | 650 | Sección |
| `text-body` | 1rem / 1,55 | 400 | Texto |
| `text-state` | 1,125 a 2rem / 1,2 | 650 | Estado dentro de la cámara; crece con ella (`cqw`) |
| `text-label` | 0,875rem / 1,4 | 550 | Botones pequeños y etiquetas |

- `tabular-nums` en tiempos, contadores, ritmos y porcentajes.
- Nada por debajo de 0,875rem, salvo el panel de depuración y `/dev/avatar`.
- Un tamaño nuevo se declara también en `lib/utils.ts`: si no, `cn()` lo toma por un color y borra otro.

## Radios, sombra y movimiento

| Qué | Valor |
|---|---|
| Tarjetas, avisos, cámara y visor | `rounded-2xl`, 1rem |
| Botones y campos | `rounded-xl`, 0,75rem |
| Dentro de un grupo | `rounded-lg`, 0,5rem |
| Etiquetas de estado y pestañas | Redondeado completo. `Badge` usa 1rem: igual en una línea, y sin óvalos cuando el texto ocupa varias |
| Sombra | `shadow-float`, en lo que flota sobre otra cosa; `shadow-card`, muy leve, en las tarjetas (D-ML-17) |
| `--dur-fast` / `--dur-base` / `--dur-slow` | 120 / 200 / 320 ms |
| `--ease-out` | `cubic-bezier(.2,.8,.2,1)` |

Solo se animan `transform` y `opacity`. Los colores cambian de golpe. `e2e/practica_movimiento.spec.ts` lo comprueba en las reglas y en las animaciones en marcha.

| Movimiento | Cómo | Dónde |
|---|---|---|
| Cambio de página y de vista del avatar | Fundido, `--dur-base` | `fade()`, en `lib/motion.ts` |
| Paneles que se abren y resumen de la sesión | `animate-panel`, `--dur-slow` | `styles/app.css` |
| Letra nueva y cambio de pestaña en "Letter times" | `animate-next`, `--dur-base` | `styles/app.css` |
| Acierto | `success-pulse`, una vez, 440 ms. Escala 1,03; si el borde rodea toda la cámara, 0,985, para no salirse | `components/CameraStage.tsx` |
| Carga del avatar | `loading-shape` y `loading-shine`; aparece a los 200 ms, para no parpadear en cargas cortas | `components/SignPlayer.tsx` |

Con "reducir movimiento", el CSS acorta todo a un instante, también la espera inicial, y `fade()` no hace nada. Una animación nueva hecha desde JavaScript tiene que pasar por `lib/motion.ts`.

## Verificación AA (`pnpm contrast`, `tools/contrast-check/check.mjs`)

| Primer plano | Fondo | Hex | Contraste | Mínimo | AA | Uso |
|---|---|---|---|---|---|---|
| ink | paper | #1b1530 / #ffffff | 17.55:1 | 4.5:1 | sí | texto principal sobre blanco |
| ink | surface | #1b1530 / #f7f6fb | 16.32:1 | 4.5:1 | sí | texto sobre superficie |
| muted | paper | #5a5470 / #ffffff | 7.15:1 | 4.5:1 | sí | texto secundario sobre blanco |
| muted | surface | #5a5470 / #f7f6fb | 6.65:1 | 4.5:1 | sí | texto secundario sobre superficie |
| ink | page | #1b1530 / #f4f2fa | 15.82:1 | 4.5:1 | sí | texto principal sobre el fondo de página |
| muted | page | #5a5470 / #f4f2fa | 6.45:1 | 4.5:1 | sí | texto secundario sobre el fondo de página |
| brand-900 | page | #3d1d86 / #f4f2fa | 11.01:1 | 4.5:1 | sí | botón fantasma / enlaces sobre el fondo de página |
| brand-700 | page | #5b2dc4 / #f4f2fa | 7.23:1 | 3:1 | sí | foco visible sobre el fondo de página |
| field | page | #77708c / #f4f2fa | 4.22:1 | 3:1 | sí | borde de campos sobre el fondo de página |
| brand-100 | brand-900 | #eee8fb / #3d1d86 | 10.23:1 | 4.5:1 | sí | texto secundario en la portada morada |
| muted | brand-100 | #5a5470 / #eee8fb | 5.98:1 | 4.5:1 | sí | texto secundario sobre estado seleccionado |
| paper | brand-900 | #ffffff / #3d1d86 | 12.22:1 | 4.5:1 | sí | botón principal (texto blanco sobre morado) |
| paper | brand-700 | #ffffff / #5b2dc4 | 8.02:1 | 4.5:1 | sí | texto blanco sobre morado medio (pasos, chips activos) |
| brand-900 | paper | #3d1d86 / #ffffff | 12.22:1 | 4.5:1 | sí | botón fantasma / enlaces morados |
| brand-700 | paper | #5b2dc4 / #ffffff | 8.02:1 | 4.5:1 | sí | texto morado medio sobre blanco |
| brand-950 | brand-100 | #24124f / #eee8fb | 13.79:1 | 4.5:1 | sí | badge / aviso morado |
| brand-950 | brand-200 | #24124f / #ddd2f7 | 11.48:1 | 4.5:1 | sí | hover de superficies moradas |
| brand-900 | brand-100 | #3d1d86 / #eee8fb | 10.23:1 | 4.5:1 | sí | botón fantasma en hover |
| brand-700 | paper | #5b2dc4 / #ffffff | 8.02:1 | 3:1 | sí | foco visible (contorno) sobre blanco |
| brand-700 | surface | #5b2dc4 / #f7f6fb | 7.46:1 | 3:1 | sí | foco visible sobre superficie |
| hl-ink | hl-100 | #4a3800 / #fff4c2 | 10.22:1 | 4.5:1 | sí | pista educativa: texto oscuro sobre amarillo |
| hl-ink | hl-300 | #4a3800 / #ffe066 | 8.67:1 | 4.5:1 | sí | resaltado fuerte |
| ok-700 | ok-100 | #0b6b3a / #dcf5e6 | 5.74:1 | 4.5:1 | sí | resultado correcto (con ícono y texto) |
| bad-700 | bad-100 | #b4233c / #fbe3e7 | 5.31:1 | 4.5:1 | sí | error / revisar |
| paper | bad-700 | #ffffff / #b4233c | 6.47:1 | 4.5:1 | sí | botón de peligro |
| ink | neutral-100 | #1b1530 / #ecebf0 | 14.80:1 | 4.5:1 | sí | sin evidencia |
| ink | hl-100 | #1b1530 / #fff4c2 | 15.86:1 | 4.5:1 | sí | texto principal dentro de una pista |
| field | paper | #77708c / #ffffff | 4.69:1 | 3:1 | sí | borde de campos y opciones; interruptor apagado |
| muted | active-bg | #5a5470 / #eee8fb | 5.98:1 | 4.5:1 | sí | texto secundario dentro de la opción elegida |
| active-ink | active-bg | #24124f / #eee8fb | 13.79:1 | 4.5:1 | sí | marca o activo: texto |
| active-ink | paper | #24124f / #ffffff | 16.48:1 | 4.5:1 | sí | marca o activo: texto sobre blanco |
| active-line | paper | #5b2dc4 / #ffffff | 8.02:1 | 3:1 | sí | marca o activo: borde sobre blanco |
| active-line | active-bg | #5b2dc4 / #eee8fb | 6.71:1 | 3:1 | sí | marca o activo: borde sobre su fondo |
| active-video | scrim-blanco | #c9b6ff / #48405c | 5.37:1 | 5:1 | sí | marca o activo: sobre la cámara, con imagen blanca detrás |
| active-video | brand-950 | #c9b6ff / #24124f | 9.12:1 | 3:1 | sí | marca o activo: borde del recuadro, claro sobre su orilla oscura |
| detect-ink | detect-bg | #7a4d00 / #fff4c2 | 6.57:1 | 4.5:1 | sí | detectando: texto |
| detect-ink | paper | #7a4d00 / #ffffff | 7.27:1 | 4.5:1 | sí | detectando: texto sobre blanco |
| detect-line | paper | #a86a00 / #ffffff | 4.44:1 | 3:1 | sí | detectando: borde sobre blanco |
| detect-line | detect-bg | #a86a00 / #fff4c2 | 4.01:1 | 3:1 | sí | detectando: borde sobre su fondo |
| detect-video | scrim-blanco | #ffc93d / #48405c | 6.32:1 | 5:1 | sí | detectando: sobre la cámara, con imagen blanca detrás |
| detect-video | brand-950 | #ffc93d / #24124f | 10.73:1 | 3:1 | sí | detectando: borde del recuadro, claro sobre su orilla oscura |
| success-ink | success-bg | #0b6b3a / #dcf5e6 | 5.74:1 | 4.5:1 | sí | acierto: texto |
| success-ink | paper | #0b6b3a / #ffffff | 6.61:1 | 4.5:1 | sí | acierto: texto sobre blanco |
| success-line | paper | #12834a / #ffffff | 4.80:1 | 3:1 | sí | acierto: borde sobre blanco |
| success-line | success-bg | #12834a / #dcf5e6 | 4.17:1 | 3:1 | sí | acierto: borde sobre su fondo |
| success-video | scrim-blanco | #5ee08f / #48405c | 5.79:1 | 5:1 | sí | acierto: sobre la cámara, con imagen blanca detrás |
| success-video | brand-950 | #5ee08f / #24124f | 9.84:1 | 3:1 | sí | acierto: borde del recuadro, claro sobre su orilla oscura |
| retry-ink | retry-bg | #9a3a22 / #fdeae4 | 6.02:1 | 4.5:1 | sí | reintento: texto |
| retry-ink | paper | #9a3a22 / #ffffff | 6.99:1 | 4.5:1 | sí | reintento: texto sobre blanco |
| retry-line | paper | #c65a3f / #ffffff | 4.25:1 | 3:1 | sí | reintento: borde sobre blanco |
| retry-line | retry-bg | #c65a3f / #fdeae4 | 3.66:1 | 3:1 | sí | reintento: borde sobre su fondo |
| retry-video | scrim-blanco | #ffab95 / #48405c | 5.32:1 | 5:1 | sí | reintento: sobre la cámara, con imagen blanca detrás |
| retry-video | brand-950 | #ffab95 / #24124f | 9.03:1 | 3:1 | sí | reintento: borde del recuadro, claro sobre su orilla oscura |
| idle-video | scrim-blanco | #ffffff / #48405c | 9.71:1 | 5:1 | sí | sin mano o en espera: sobre la cámara, con imagen blanca detrás |
| idle-video | brand-950 | #ffffff / #24124f | 16.48:1 | 3:1 | sí | sin mano o en espera: borde del recuadro, claro sobre su orilla oscura |
| paused-video | scrim-blanco | #cdc8db / #48405c | 5.95:1 | 5:1 | sí | en pausa: sobre la cámara, con imagen blanca detrás |
| paused-video | brand-950 | #cdc8db / #24124f | 10.11:1 | 3:1 | sí | en pausa: borde del recuadro, claro sobre su orilla oscura |
| brand-950 | paper | #24124f / #ffffff | 16.48:1 | 3:1 | sí | orilla oscura del recuadro, con imagen blanca detrás |

Prohibido (texto amarillo sobre blanco): hl-500 1.68:1, hl-300 1.3:1

`scrim-blanco` es el velo de la cámara con la imagen totalmente blanca detrás; ahí se exige 5:1.

Además, axe (`e2e/a11y.spec.ts`) recorre todas las rutas y no encuentra violaciones.
