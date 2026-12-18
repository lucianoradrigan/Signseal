# Tokens de color y contraste (I3, D-I3-05)

La paleta es blanco, morado y amarillo. Los tokens están en `apps/web/src/styles/app.css` (`@theme`). Los nombres de
I1 e I2 (`teal-*`, `amber-*`, `rose-*`, `moss-*`) quedan como **alias** de los tokens nuevos. Así no hubo que tocar
cada componente, y los colores fijos en hexadecimal se cambiaron por tokens.

| Token | Valor | Uso |
|---|---|---|
| `paper` / `card` | #ffffff | Fondo de página y tarjetas |
| `surface` | #f7f6fb | Superficies |
| `line` | #e4e0ef | Bordes suaves |
| `ink` | #1b1530 | Texto |
| `muted` | #5a5470 | Texto secundario |
| `brand-950` | #24124f | Texto de marca y QR |
| `brand-900` | #3d1d86 | Acción principal, con texto blanco |
| `brand-700` | #5b2dc4 | Navegación activa, foco y progreso |
| `brand-200` / `brand-100` / `brand-50` | #ddd2f7 / #eee8fb / #f6f3fd | Hover y estados seleccionados |
| `hl-100` / `hl-300` / `hl-500` | #fff4c2 / #ffe066 / #f2c200 | **Resaltado educativo** ("What to watch", avisos); `hl-500` solo para bordes |
| `hl-ink` | #4a3800 | Texto sobre amarillo |
| `ok-700` / `ok-100` | #2f6a1d / #e3f1d8 | Acierto |
| `bad-700` / `bad-100` | #b4233c / #fbe3e7 | Error |
| `neutral-100` | #ecebf0 | Neutro |

- **Foco:** contorno `brand-700`, de 3 px.
- **Clase `.hl`:** fondo `hl-100`, borde izquierdo `hl-500` y texto `hl-ink`.
- **Avatares:** la camiseta de Woman es #5b2dc4 (brand-700) y la de Man #3d1d86 (brand-900).

## Verificación AA (`pnpm contrast`, `tools/contrast-check/check.mjs`)

| Primer plano | Fondo | Hex | Contraste | Mínimo | AA | Uso |
|---|---|---|---|---|---|---|
| ink | paper | #1b1530 / #ffffff | 17.55:1 | 4.5:1 | sí | texto principal sobre blanco |
| ink | surface | #1b1530 / #f7f6fb | 16.32:1 | 4.5:1 | sí | texto sobre superficie |
| muted | paper | #5a5470 / #ffffff | 7.15:1 | 4.5:1 | sí | texto secundario sobre blanco |
| muted | surface | #5a5470 / #f7f6fb | 6.65:1 | 4.5:1 | sí | texto secundario sobre superficie |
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
| ok-700 | ok-100 | #2f6a1d / #e3f1d8 | 5.57:1 | 4.5:1 | sí | resultado correcto (con ícono y texto) |
| bad-700 | bad-100 | #b4233c / #fbe3e7 | 5.31:1 | 4.5:1 | sí | error / revisar |
| paper | bad-700 | #ffffff / #b4233c | 6.47:1 | 4.5:1 | sí | botón de peligro |
| ink | neutral-100 | #1b1530 / #ecebf0 | 14.80:1 | 4.5:1 | sí | sin evidencia |
| ink | hl-100 | #1b1530 / #fff4c2 | 15.86:1 | 4.5:1 | sí | texto principal dentro de una pista |

Prohibido (texto amarillo sobre blanco): hl-500 1.68:1, hl-300 1.3:1

Además, axe (`e2e/a11y.spec.ts`) recorre todas las rutas sin violaciones serias ni críticas; forma parte de los 64 E2E que pasan.
