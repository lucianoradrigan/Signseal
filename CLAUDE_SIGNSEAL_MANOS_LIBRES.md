# Signseal: práctica manos libres y renovación visual

Documento único para Claude Code, en la máquina local. Escrito sobre `main` en `0e37eab` (2026-12-25). Reúne y corrige los dos prompts de la persona: práctica manos libres y mejora visual.

**Objetivo.** Practicar letras, velocidad y palabras deletreadas sin tocar el mouse, en una interfaz clara y con carácter propio: la persona ajusta el recuadro a su cámara, empieza con un botón o una seña, entiende de un vistazo si la app busca, sostiene o acierta, y avanza sola.

**No incluye:** avatares, clips, estados de fidelidad, umbrales ni modelos. No ejecuta T21 ni T22 de I8.

---

## 1. Dejarlo trabajando solo

**Para la persona.** Copia este archivo a la raíz del repo y ejecuta:

```bash
cd /home/seven/asl/signseal
mkdir -p ml && sed -n '/^#!\/usr\/bin\/env bash$/,/^# FIN ejecutar.sh$/p' CLAUDE_SIGNSEAL_MANOS_LIBRES.md > ml/ejecutar.sh
bash ml/ejecutar.sh --revisar
```

Si dice "Todo listo", déjalo corriendo:

```bash
nohup systemd-inhibit --what=sleep:idle bash ml/ejecutar.sh > /dev/null 2>&1 &
```

| Para | Comando |
|---|---|
| Probar antes con la primera tarea | `ML_HASTA=M01 bash ml/ejecutar.sh` |
| Ver el avance | `bash ml/ejecutar.sh --estado` y `tail -f ml/registro/progreso.log` |
| Reanudar después de un corte | El mismo comando de inicio |
| Repetir las tareas parciales | `ML_REINTENTAR=1 bash ml/ejecutar.sh` |
| Verlo al terminar | `pnpm dev`, en la rama `practica-manos-libres` |

- Son 11 sesiones, y más si hay reintentos: puede agotar el límite de tu plan. Ante un límite, espera y sigue. `ML_USD=20` pone un tope estimado por intento.
- No uses Signseal en esa máquina mientras corre: ocupa los puertos 5173 y 8787, y cambia de rama la carpeta del repo.
- Ejecutarlo aprueba una sola descarga: la fuente (licencia OFL, unos 150 KB, desde npm).
- No hace `push`, no toca `main` y no actualiza `https://localhost`. Eso lo decides tú al revisar.

**Para Claude Code.** El ejecutor te da una tarea por sesión. Haz solo esa. Si una persona te pide el trabajo a mano, hazlo igual: una tarea por sesión, en el orden de §7.

---

## 2. Qué pantalla es cada una

"Practice speech" y "Practice writing" no existen en la app, y no hay reconocimiento de voz ni de escritura. Se interpretan así:

| En el pedido | Pantalla | Ruta | Archivo |
|---|---|---|---|
| Practice letters | Practice letters | `/practice/letters` | `routes/PracticeLetters.tsx` |
| Practice speech | **Letter speed** | `/practice/speed` | `routes/PracticeSpeed.tsx` |
| Practice writing, words con metrónomo | **Practice words** (deletreo) | `/practice/spell` | `routes/PracticeSpell.tsx` |
| — | Word practice (señas completas, otro modelo) | `/practice/words` | `routes/PracticeWords.tsx` |

Rutas relativas a `apps/web/src/`. Las cuatro vistas se reutilizan en `routes/TestDrive.tsx`.

Otras piezas: `machines/practice.ts` (XState), `components/CameraStage.tsx`, `lib/{useRuntime,useLetters,logBuilders,progress,attemptLog}.ts`, `store/settings.ts`, `packages/vision/src/{camera,runtime,letters,vision.worker}.ts` y `packages/asl-core/src/letters.ts`.

---

## 3. Hallazgos

"Comprobado" significa que se ejecutó el código del repo; "leído", que sale del código. Reprodúcelos antes de corregir. Si uno no se reproduce, regístralo y sigue.

| # | Hallazgo | Dónde | Estado |
|---|---|---|---|
| H1 | **El recuadro es solo un dibujo.** Es un rectángulo fijo; el modelo recibe la imagen completa y reconoce la mano en cualquier parte. | `CameraStage.tsx` (`Silhouette`), `runtime.ts` (`FramePump`) | Leído |
| H2 | **El verde significa "bien encuadrado", no "acierto".** Se enciende con solo ver una mano. | `CameraStage.tsx` (`ok`) | Leído |
| H3 | **Practice letters exige un clic por letra** ("Next"). Letter speed ya avanza sola a los 900 ms. | `PracticeLetters.tsx`, `PracticeSpeed.tsx` | Leído |
| H4 | **El acierto llega en 5 cuadros (0,17 s).** No alcanza para que se note que la app está reconociendo. | `letterPracticeDecision`, `n_frames: 5` | Leído |
| H5 | **El metrónomo no marca el avance.** El pulso es un `setInterval` propio; las letras cierran por cuadros de cámara. En CAT rápido, las letras cerraron en los cuadros 5, 10 y 19, y los pulsos van en 17, 34 y 51. | `PracticeSpell.tsx`, `HeldLetterTracker` | Comprobado |
| H6 | **Las letras dobles se aceptan con una sola pose.** En BOOK, una O sostenida 10 cuadros vale por las dos. Afecta también a HELLO, COFFEE, HAPPY y otras. | `HeldLetterTracker` | Comprobado |
| H7 | **Con "reducir movimiento" el pulso desaparece:** la regla global deja la animación en 0,01 ms. Tampoco hay sonido. | `styles/app.css` | Leído |
| H8 | **Al terminar una palabra no pasa a la siguiente** ni hay cuenta previa. | `PracticeSpell.tsx` | Leído |
| H9 | **No se puede medir la mejora.** Letter speed guarda solo el mejor tiempo; `progress.ts`, solo conteos; el registro de intentos está apagado por defecto. | `settings.ts`, `progress.ts` | Leído |
| H10 | **Repetir una letra sin bajar la mano la aprueba al instante.** Con "Try again" daría una mejor marca falsa. | `PracticeLetters.tsx` (`RETRY`) | Leído |
| H11 | **Cuadros viejos en el intento nuevo.** `attempt()` cambia el objetivo mientras un cuadro anterior espera al modelo, y ese cuadro entra en la ventana nueva. | `LettersEngine.step` | Leído |
| H12 | **Fugas al salir durante el arranque.** Si `video.play()` falla, el stream queda abierto. Si se sale mientras se pide el Wake Lock, nadie lo libera. | `camera.ts` (`openCamera`), `useRuntime.ts`, `CameraCheck.tsx` | Leído |
| H13 | **El temporizador de la ronda de 30 s no se cancela** al salir. | `PracticeSpeed.tsx` (`startRound`) | Leído |
| H14 | **Con la pestaña oculta siguen corriendo los tiempos límite**, aunque no lleguen cuadros. | `machines/practice.ts` | Leído |
| H15 | El botón dice "Start camera", pero la cámara ya está encendida. | `i18n/en.ts` (`practice.start`) | Leído |
| H16 | En el reproductor angosto, el selector "Woman" tapa "Letter F". | `SignPlayer.tsx` | Visto en la captura |
| H17 | **Las fuentes nunca se cargan.** El CSS pide Inter y Fraunces, pero no hay archivos ni `@font-face`: cada equipo muestra la suya. En la captura, la F sale en una fuente tipo Times. | `styles/app.css` | Comprobado |
| H18 | Ningún número usa ancho fijo: tiempos y contadores bailan al cambiar. | `apps/web/src` | Comprobado |
| H19 | En vertical, el escenario 16:9 recorta casi toda la imagen de la cámara. | `CameraStage.tsx` | Leído |
| H20 | Los controles del reproductor compiten con la práctica: vistas, zoom, barra y ocho botones junto a la letra. | `SignPlayer.tsx` | Visto en la captura |

---

## 4. Decisiones por defecto

Son las decisiones de la persona o, donde no opinó, las elegidas para no detener el trabajo. Anótalas en `docs/audit/DECISION_LOG.md` como `D-ML-01`, `D-ML-02`…

| Tema | Por defecto |
|---|---|
| Seña de inicio | **Mano abierta, dedos separados ("5")**, sostenida 0,8 s |
| Pausa con la mano | La misma mano abierta, 1,5 s. Para seguir, 0,8 s |
| Sesión de letras | 10 letras; las falladas vuelven una vez al final |
| Tiempo límite por letra | 7 s, como hoy |
| Sostén para confirmar | 0,4 s en Practice letters; ninguno en Letter speed |
| Verde antes de avanzar | 0,7 s. Mensaje de fallo: 1,5 s |
| Metrónomo | Slow 30, Medium 60 y Fast 106 letras/min. Fast es el ritmo actual (17 cuadros a 30 fps) |
| Sonido | Apagado; se enciende con un botón |
| Recorte de la imagen | Apagado hasta medirlo (§5.1) |
| Sesión de palabras | 5 palabras, con 2 s entre una y otra |
| Fuente | Atkinson Hyperlegible Next, una sola familia (§6.1) |
| Ícono y mascota | Una foca que saluda con la aleta (§6.3) |
| Marca | Se conservan el fondo claro y el violeta |
| Modo oscuro | No |

---

## 5. Contratos

### 5.1 Recuadro

`lib/roi.ts`, funciones puras, y un store propio (`signseal.roi.v1`).

- **Una sola fuente de verdad:** `{x, y, w, h}` en `[0, 1]` sobre el **cuadro original de la cámara, sin espejo**. El motor lo usa tal cual; la pantalla lo convierte.
- **Conversión a pantalla.** El video usa `object-cover`, así que una cámara 4:3 o vertical se ve recortada. Con cuadro `W×H` y escenario `SW×SH`: `s = max(SW/W, SH/H)`, `px = (SW − W·s)/2 + x·W·s`, y lo mismo en vertical. Con "Mirror view", `px' = SW − px − ancho`. Escribe también la inversa, para arrastrar.
- **Límites:** dentro del cuadro; lado mínimo, 25 % del lado menor.
- **Preajustes** Laptop, Webcam y Mobile: por centro y tamaño relativo al lado menor, del lado de la mano dominante. Son puntos de partida: ajústalos con capturas reales. Reset vuelve al preajuste de esa cámara.
- **Clave guardada:** `deviceId | horizontal o vertical | mano dominante`. Sin `deviceId`, usa `facingMode`. El `deviceId` no se registra ni se exporta. Lectura y escritura con `try/catch`.
- **Uso en el reconocimiento:** cuenta la mano cuyo centro de palma (promedio de los puntos 0, 5, 9, 13 y 17) cae en el recuadro ampliado 15 %. Fuera de él, el cuadro vale como "sin mano" para la decisión, con el motivo `fuera_del_recuadro`. El registro conserva la mano original.
- **Recorte real (opcional, `?roi=crop`).** Recortar antes de MediaPipe cambia lo que ve el detector. Si se hace, devuelve los puntos al cuadro completo antes de `handIso`: `x = rx + x'·rw`, `y = ry + y'·rh`, `z = z'·rw`, y manda siempre `w` y `h` del cuadro completo. Se enciende por defecto solo si, en los mismos videos, detecta más y no empeora las decisiones.
- Mientras se ajusta el recuadro, la sesión está en pausa. Al terminar, reinicia el remuestreador y el intento.

### 5.2 Seña de inicio

M1 solo conoce 24 letras y siempre elige alguna: **no sirve para detectar "inicio"**. Usa la geometría de los 21 puntos, en largos de palma (`p` = distancia 0–9):

- cada yema (8, 12, 16, 20) más lejos de la muñeca que su nudillo medio (6, 10, 14, 18): razón > 1,15;
- yemas vecinas separadas ≥ 0,25·p;
- **pulgar lejos del meñique:** distancia 4–17 > 1,1·p.

La tercera condición es indispensable: sin ella, la B de `handshapes.json` activaba el inicio. Medido en las bibliotecas de manos del repo, la "5" da 1,32 y la B 0,32–0,64; con las tres condiciones no se activa ninguna de las 24 letras. Falta comprobarlo con manos reales.

Sostén: 80 % de los cuadros durante 0,8 s. Después de dispararse, no vuelve a armarse hasta ver 0,5 s sin mano abierta.

### 5.3 Máquina de sesión

`machines/session.ts`, nueva. `practice.ts` sigue sirviendo a la prueba guiada.

| Estado | Entra | Sale |
|---|---|---|
| `idle` | Cámara o modelos no listos | `READY` → `armed` |
| `armed` | Lista para empezar | Botón, Espacio o mano abierta → `countdown` |
| `countdown` | 3-2-1 | → `attempting` |
| `attempting` | Se muestra la letra y empieza el tiempo | Sostén completo → `success`; límite → `miss` |
| `success` | Verde, 0,7 s | → `attempting` o `summary` |
| `miss` | Mensaje, 1,5 s | → `attempting` o `summary` |
| `paused` | Botón, Espacio, mano abierta, pestaña oculta, cámara cortada o ajuste del recuadro | Reanudar → `countdown`, misma letra |
| `summary` | Sesión terminada | Botón o mano abierta → `countdown` |

- Los tiempos son `after` de XState: se cancelan solos al salir del estado.
- Cada intento lleva un `attemptId`. El motor lo adjunta a cada cuadro **al recibirlo**, antes de esperar al modelo, y la máquina ignora los de otro intento (H11).
- Espacio ya reproduce o pausa al avatar cuando el foco está en `SignPlayer`: ahí manda el reproductor, y fuera de él, la sesión.
- La confianza del modelo no llega a la máquina ni a la pantalla. El progreso muestra **tiempo sostenido**, nunca probabilidad.
- Si la letra se repite, primero hay que soltarla: 5 cuadros sin mano, sin esa letra o con la muñeca desplazada (H10).

### 5.4 Estados visibles

Color, ícono, texto y tipo de borde a la vez; nunca solo color. Borde doble, claro y oscuro, para que se lea sobre cualquier fondo.

| Estado | Recuadro | Texto (interfaz en inglés) |
|---|---|---|
| Sin mano en el recuadro | Neutro, discontinuo | Show your hand in the box |
| Listo para empezar | Violeta, con barra de avance | Show an open hand to start |
| Buscando | Ámbar continuo | Looking for F… |
| Sosteniendo | Ámbar, con barra que se llena | Hold it… |
| Acierto | **Verde**, con ✓ | Got it! |
| Se acabó el tiempo | Coral suave, sin rojo intenso | Not this time. Next one coming up |
| En pausa | Gris, atenuado | Paused. Show an open hand to continue |

- El verde queda reservado para el acierto. "You're well framed" pasa a un tono neutro.
- La letra objetivo y el estado van **dentro de la cámara**, en tamaño legible a 2 m.
- Con "reducir movimiento", la barra avanza por pasos y no hay desplazamientos ni pulsos de tamaño.
- `aria-live` solo en cambios de estado, no en cada cuadro.
- Colores de §6.2. Sobre el video, siempre con fondo oscuro translúcido.

### 5.5 Metrónomo

- **Un solo reloj.** Una rejilla de pulsos define a la vez el avance de letra, el pulso visual y el sonido. Sin `setInterval` como reloj.
- La letra cambia **en el pulso**. Si se acierta antes, queda verde hasta el siguiente. Si no, se marca y se sigue.
- Cada cuadro se asigna a una letra por su **hora de captura** (`FramePump.sentAt`), no por la de llegada. Cierra el resultado 250 ms después del pulso, para recibir los cuadros en camino.
- Cuenta previa de 3 pulsos; pausa y reanudación con la misma cuenta.
- Sonido con Web Audio y osciladores, sin archivos. El navegador exige un clic para permitirlo, y la seña de inicio no cuenta como clic: actívalo en el botón de sonido. Si queda bloqueado, el metrónomo sigue sin sonido y la pantalla lo dice.
- Modo sin metrónomo: letra a letra, como hoy, con la regla de soltar en las dobles (H6). Con metrónomo no hace falta: cada letra tiene su propio pulso.
- No cambies `HeldLetterTracker` ni `letterPracticeDecision`: están atados a los casos dorados. La regla va en la capa de sesión.

### 5.6 Tiempos y mejora

Base IndexedDB propia, `signseal-timings`. No subas la versión de `signseal-progress`: su `onupgradeneeded` crea el almacén sin comprobar si existe y fallaría.

- **Se guarda:** letra, modo, mano, resultado, `latency_ms`, si el avatar estaba visible y fecha. Tope de 200 por letra y modo. Sin landmarks, imágenes ni probabilidades.
- **Latencia:** desde que aparece la letra hasta el final de la **primera** ventana correcta (`engine.elapsed`). El sostén y el verde no cuentan.
- **Comparación:** contra la mediana de los 5 aciertos anteriores de la misma letra, modo y mano. Con menos de 3, muestra "Building your baseline". La mejor marca va aparte.
- Un fallo no tiene tiempo: cuenta en el porcentaje de aciertos, nunca como "7 s".
- `speedBest` se conserva. "My progress" y "Reset local data" borran también esta base.

---

## 6. Sistema visual

Todo sale de variables en `styles/app.css` (`@theme`). Sin dependencias nuevas, salvo la fuente ya instalada. Los nombres antiguos (`teal-*`, `amber-*`, `moss-*`, `rose-*`) siguen como alias; el código nuevo usa los semánticos.

### 6.1 Letra

**Atkinson Hyperlegible Next** para toda la interfaz. Se eligió comparándola con Bricolage, Fraunces, Inter y Lexend: distingue I, l y 1, que aquí es parte del contenido, tiene números de ancho fijo y el archivo principal pesa 34 KB.

- `@font-face` propio con los archivos `latin` y `latin-ext` del paquete, `font-weight: 200 800` y `font-display: swap`. No importes el CSS del paquete ni incrustes la fuente como `data:`: la Content-Security-Policy lo bloquea.
- Está fijada en la 5.3.1, publicada el 2026-12-06. No subas a la 6.0.0: salió el 2026-12-25 y pnpm tendría que saltarse su espera de seguridad para paquetes nuevos.
- `--font-sans` y `--font-display` apuntan a ella, con `system-ui` de respaldo. Quita Inter y Fraunces. Registra la licencia en `ASSETS.md`.

| Variable | Tamaño / interlineado | Peso | Uso |
|---|---|---|---|
| `--text-target` | `clamp(5rem, 3.5rem + 7vw, 10rem)` / 1 | 800 | Letra que hay que hacer |
| `--text-word` | `clamp(2.25rem, 1.5rem + 3vw, 4rem)` / 1,05 | 750 | Palabra que hay que hacer |
| `--text-title` | `clamp(1.75rem, 1.4rem + 1.2vw, 2.5rem)` / 1,15 | 700 | Título de página |
| `--text-heading` | 1,25rem / 1,3 | 650 | Sección |
| `--text-body` | 1rem / 1,55 | 400 | Texto |
| `--text-label` | 0,875rem / 1,4 | 550 | Botones pequeños y etiquetas |

- La letra objetivo va centrada en una caja de ancho fijo (`1.1em`): pasar de I a W no mueve nada.
- `font-variant-numeric: tabular-nums` en tiempos, diferencias, ritmo, contadores y porcentajes.
- Nada por debajo de 0,875rem en las pantallas de práctica.

### 6.2 Color y superficies

| Estado | Texto / fondo, sobre claro | Borde, sobre claro | Sobre video |
|---|---|---|---|
| Marca, activo | `#24124f` / `#eee8fb` | `#5b2dc4` | `#c9b6ff` |
| Detectando | `#7a4d00` / `#fff4c2` | `#a86a00` | `#ffc93d` |
| Acierto | `#0b6b3a` / `#dcf5e6` | `#12834a` | `#5ee08f` |
| Reintento | `#9a3a22` / `#fdeae4` | `#c65a3f` | `#ffab95` |

- **Fondo sobre video:** `rgb(20 10 46 / .78)`. Con la imagen totalmente blanca detrás queda en `#48405c`, y todos los colores de la última columna superan 5:1. No bajes esa opacidad.
- Estos pares ya cumplen: texto ≥ 4,5:1 y bordes ≥ 3:1. Añádelos a `tools/contrast-check/check.mjs`, con `#48405c` como fondo del peor caso.
- El verde de acierto reemplaza a `ok-700` y `ok-100`. El rojo `bad-*` queda solo para errores y borrar datos.
- **Radios:** 1rem en tarjetas, cámara y visor; 0,75rem en botones y campos; 0,5rem dentro de un grupo; completo solo en etiquetas de estado y pestañas.
- **Sombras:** ninguna en superficies fijas, que llevan borde `line`; una sola, suave, en lo que flota.
- Un solo elemento lleno de violeta por zona. En práctica, el foco es la cámara con su letra.

### 6.3 La foca

SignSeal se llama así por *seal*, foca. Reemplaza `apps/web/public/favicon.svg` por este dibujo original, probado de 16 a 320 px:

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <clipPath id="a"><rect width="64" height="64" rx="15"/></clipPath>
  <g clip-path="url(#a)">
    <path fill="#3d1d86" d="M0 0h64v64H0z"/>
    <path fill="#c9b6ff" d="M43 58c4-6 5-14 3.500-22-.9-5-2.300-9-3.300-13-.8-3.300 3.200-4.600 4.500-1.500-.5-3.900 4.200-4.700 5.100-.9.400-3.500 4.800-3.300 5.200.3C59 32 60 46 54 60z"/>
    <path fill="#fff" d="M4 60V36c0-14 8.500-23 20.500-23S45 22 45 36v24z"/>
    <ellipse cx="15.500" cy="33" rx="4" ry="4.800" fill="#24124f"/>
    <ellipse cx="33.500" cy="33" rx="4" ry="4.800" fill="#24124f"/>
    <circle cx="16.900" cy="31.200" r="1.500" fill="#fff"/>
    <circle cx="34.900" cy="31.200" r="1.500" fill="#fff"/>
    <path fill="#ddd2f7" d="M24.500 40c4-1.800 12-1 12 4.800 0 4-3.600 5.900-6.900 5.900-2.300 0-4.200-.9-5.100-2.300-.9 1.400-2.800 2.300-5.100 2.300-3.300 0-6.900-1.900-6.900-5.900 0-5.800 8-6.600 12-4.800z"/>
    <path fill="#24124f" d="M19.300 39.600c0-2.100 2.400-2.800 5.200-2.800s5.200.7 5.200 2.800c0 2.600-3.100 4.600-5.200 4.600s-5.200-2-5.200-4.600z"/>
    <path fill="#7c4ee6" d="M0 56c5.300-3.500 10.700-3.500 16 0s10.700 3.500 16 0 10.700-3.500 16 0 10.700 3.500 16 0v8H0z"/>
  </g>
</svg>
```

- La usan la pestaña y el encabezado. Añade PNG de 180 px (`apple-touch-icon`), 192 y 512, y un manifiesto web, generados desde el SVG.
- **Mascota,** en componente `Seal` con tres poses hechas con las mismas formas: saluda (inicio y bienvenida), celebra (resumen de sesión) y espera (listas vacías y página no encontrada).
- Nunca aparece sobre la cámara, durante un intento ni junto al avatar: distraería de la seña. **Su aleta no hace señas de ASL ni enseña letras.**
- Los íconos de mano que indican una función (mano dominante, zoom) se quedan.
- Va en `README.md`, arriba del título, y en `ASSETS.md` como dibujo propio del proyecto.

### 6.4 Distribución de la práctica

| Ancho | Distribución |
|---|---|
| ≥ 1024 px | Cámara 3/5, con letra y estado dentro. Debajo, la barra de sesión: avance, último tiempo, pausa y ajuste del recuadro. A la derecha, la referencia |
| 768–1023 px | Cámara a todo el ancho; barra de sesión; referencia debajo |
| < 768 px | Igual, con la referencia plegada en "Show me how" |

- En 1366×768 se ven cámara, letra y referencia sin desplazar la página. La cámara limita su alto con `dvh`.
- Con cámara vertical, el escenario pasa a 3:4 (H19). La conversión de §5.1 sigue valiendo.
- **Zonas fijas sobre la cámara:** estado arriba a la izquierda, letra abajo a la izquierda, ajuste abajo a la derecha. El recuadro puede pasar por debajo, pero sus controles nunca quedan tapados.
- `SignPlayer` recibe una opción nueva, apagada por defecto, para la práctica: deja a la vista reproducir, velocidad y las vistas Front, Side, Palm, Back y Top; lo demás va en "More controls". Words, Look up y `/review` no cambian.

### 6.5 Movimiento

| Variable | Valor | Uso |
|---|---|---|
| `--dur-fast` | 120 ms | Presionar, pasar el cursor, pulso |
| `--dur-base` | 200 ms | Cambio de letra, de estado y de pestaña |
| `--dur-slow` | 320 ms | Paneles y resumen |
| `--ease-out` | `cubic-bezier(.2,.8,.2,1)` | Todo; sin rebote |

- **Solo `transform` y `opacity`.** Nada de `backdrop-filter`, `filter`, sombras ni bordes animados sobre el video: obligan a repintar mientras corre el modelo. Quita también el desenfoque del encabezado.
- **Cambio de color del recuadro:** una capa por estado, y se cruza su opacidad.
- **Cambio de letra:** entra desde `opacity .3` y `translateY(6px)` en 200 ms. Se lee desde el primer cuadro, porque el tiempo ya corre.
- **Sostén:** barra con `scaleX`. Actualiza una variable CSS desde el motor; no renderices React 30 veces por segundo.
- **Acierto:** una sola pulsación del recuadro, de escala 1 a 1,03, dentro de los 0,7 s.
- **Metrónomo:** el punto crece a 1,15 en el pulso exacto. Todos los relojes salen de §5.5.
- **Vistas del avatar:** fundido de 200 ms sobre el lienzo. No interpoles la cámara: hay pruebas de que las yemas nunca salen del cuadro.
- **Carga:** silueta gris con brillo, movido con `transform`.
- **Con "reducir movimiento":** cambios instantáneos de color y opacidad, también en lo que mueve JavaScript.

---

## 7. Tareas

Cada tarea entrega código, pruebas y su registro. "Listo cuando" se cumple completo o la tarea queda `PARCIAL`.

### M01. Línea base y fugas de cámara

1. Ejecuta `pnpm typecheck`, `pnpm test`, `pnpm build` y las E2E `letters`, `testdrive`, `a11y`, `routes` y `spelling`. Anota fallas y omitidas.
2. Mide tres veces `perf.people.spec.ts` con `SIGNSEAL_PERF_OUT` fuera del repo, y guarda la mediana de fps y de latencia en `ml/rendimiento.json`.
3. Captura las cuatro pantallas de práctica, Spelling, Words, Progress, Settings e inicio en 1440×900, 1366×768, 820×1180 y 390×844, con cámara sintética, en `ml/registro/capturas/antes/`.
4. Lista quién usa `CameraStage`, `practiceMachine`, `SignPlayer` y las cuatro vistas.
5. Corrige H12 y H13, con una prueba que falle antes.

**Listo cuando:** la línea base está registrada y, al salir en cualquier momento del arranque, no quedan pistas de cámara ni Wake Lock activos.

### M02. Piezas puras con pruebas

`roi.ts`, mano abierta, sostén, rejilla de pulsos, cálculo de mejora y máquina de sesión, en `apps/web/src/`, sin tocar pantallas.

**Listo cuando** hay pruebas de:

- ida y vuelta del recuadro, cámara ↔ pantalla, en 16:9, 4:3 y vertical, con y sin espejo;
- mano abierta: positiva con "5"; negativa con las 24 letras de `handshapes.json` y las de `letras_i8.json`, en ambas manos;
- cada transición de §5.3, con reloj simulado: sin doble disparo, sin avanzar con un `attemptId` viejo y sin temporizadores activos en pausa;
- rejilla de pulsos con 15, 24 y 30 fps y con cuadros que llegan tarde;
- mediana, línea base insuficiente, mejor marca y fallos sin tiempo.

### M03. Fuente, colores, foca y componentes base

1. §6.1, §6.2 y §6.3, y las variables de §6.5.
2. `Button`, `Card`, `Badge`, `Notice`, `Progress`, `Switch`, pestañas y encabezado con los radios, sombras y colores nuevos.
3. H15, H16 y H18.
4. Actualiza `docs/tokens_y_contraste.md`.

**Listo cuando:** el navegador carga la fuente desde el mismo origen, también en el build con su Content-Security-Policy; `pnpm contrast` incluye los pares nuevos y pasa; la foca se ve en la pestaña y el encabezado; y miraste las capturas de todas las rutas de `a11y.spec.ts` sin textos cortados.

### M04. Recuadro ajustable y estados visibles

1. Botón "Adjust box": arrastrar, cambiar tamaño, preajustes y Reset. Pointer events, controles de al menos 48 px, y teclado: flechas mueven, Shift + flechas cambian el tamaño.
2. Filtro por recuadro en `LettersEngine`, con su motivo.
3. Estados de §5.4 en `CameraStage`, por props opcionales: `Capture`, `CameraCheck` y `Turns` quedan como están.

**Listo cuando:** el recuadro se conserva al recargar, cada cámara guarda el suyo, lo que se ve coincide con lo que filtra el motor (con puntos sintéticos dentro y fuera), y hay capturas de cada estado sobre fondo blanco, negro y con detalle, todas legibles.

### M05. Distribución de las pantallas de práctica

§6.4 en letras, velocidad, palabras y señas, con los controles del reproductor plegados.

**Listo cuando:** en los cuatro tamaños de M01 nada se tapa ni se desborda, en 1366×768 se ven las tres partes sin desplazar, una E2E lo comprueba midiendo posiciones, y `zoom`, `compare`, `lookup` y `spelling` siguen pasando.

### M06. Practice letters manos libres

1. Máquina de sesión, con inicio por botón, Espacio o mano abierta, y avance automático.
2. El sostén de 0,4 s va después de la primera ventana correcta y admite 2 cuadros perdidos.
3. `/practice/letters?letter=F` empieza por F.
4. "Report a problem" pasa al resumen y a la pausa, porque entre letras ya no hay tiempo de usarlo.
5. La prueba guiada (`TestDrive`) sigue en modo manual, con su botón "Next" y sus `data-testid`.
6. Para probar el camino feliz sin manos reales, añade una entrada de cuadros sintéticos al motor solo en desarrollo, y comprueba que no llega al build.

**Listo cuando:** una E2E (`practica_letras.spec.ts`) completa 10 letras sin ningún clic después del inicio, otra empieza con la mano abierta, y ocultar la pestaña pausa la sesión.

### M07. Tiempos, mejora y Letter speed

1. Guardar y mostrar los tiempos de §5.6: al acertar ("1.8 s, 0.4 s faster than usual"), en el resumen y en "My progress".
2. Letter speed usa la misma máquina, sin sostén, con inicio por seña, pausa y salida. La ronda de 30 s de la prueba guiada no cambia.

**Listo cuando:** los tiempos se conservan al recargar, se borran desde la interfaz, y ninguna petición de red los incluye.

### M08. Practice words con metrónomo

1. Metrónomo de §5.5, con tres ritmos, sonido opcional, pausa y cuenta previa.
2. Al terminar una palabra, pasa a la siguiente; al final, un resumen con las letras que fallaron.
3. Regla de soltar en letras dobles, con un aviso breve: "Same letter again: release and repeat".
4. La prueba guiada sigue mostrando una palabra a la vez y avisando con `onDone`.

**Listo cuando:** con reloj simulado, letra, pulso y sonido cambian en el mismo instante (±1 cuadro); sin metrónomo, BOOK no acepta las dos O con una sola pose; y con "reducir movimiento" el pulso se ve como cambio de color.

### M09. Word practice

Misma máquina y mismos estados, sin recuadro de mano: aquí importan cara, torso y ambas manos. El acierto lo da el evento `RESULT` al cerrarse la seña. La mano abierta solo se escucha en `armed`, `paused` y `summary`, porque durante el intento puede ser parte de una seña.

**Listo cuando:** 5 palabras seguidas sin clics, con resultados sintéticos, y `words.people.spec.ts` pasa sin más cambio que el inicio.

### M10. Movimiento y repaso visual de toda la app

1. §6.5 en todo lo construido.
2. Repasa inicio, bienvenida, Spelling, Words, Look up, Progress, Settings y página no encontrada: jerarquía, espacios, estados vacíos y la foca donde toca.
3. Repite las capturas de M01 en `ml/registro/capturas/despues/`, ábrelas y corrige lo que se vea mal.

**Listo cuando:** la mediana de fps y de latencia de `perf.people.spec.ts` empeora como máximo 5 % frente a `ml/rendimiento.json`; una prueba recorre las animaciones activas y solo encuentra `transform` y `opacity`; y con "reducir movimiento" no queda ninguna en marcha.

### M11. Validación e informe

1. `pnpm test`, E2E completa y `pnpm build`, comparados con M01. Define `SIGNSEAL_PERF_OUT` y `SIGNSEAL_PERF_I3_OUT` fuera del repo.
2. Un subagente con contexto limpio revisa el diff contra este documento: requisitos sin cumplir, afirmaciones sin evidencia y regresiones.
3. Mide `?roi=crop` si llegó a hacerse. No lo enciendas.
4. Escribe `ml/INFORME.md`: qué cambió por pantalla, qué quedó parcial, rendimiento antes y después, dónde están las capturas, cómo volver atrás, y la lista de §9 sin marcar.

**Listo cuando:** el informe permite a la persona revisar y decidir sin leer el código.

---

## 8. Reglas y trabajo sin supervisión

1. Rigen las de `CLAUDE.md`. Interfaz en inglés; documentación y commits en español. Rama `practica-manos-libres`, commits pequeños que empiecen con el ID (`M04: …`). Sin `git push`.
2. **Reproduce antes de corregir.** En lo visual, abre la captura y mírala: que pase una prueba no significa que se vea bien.
3. **No toques** `packages/asl-core`, `packages/contracts`, `apps/api`, `apps/web/src/avatar`, los clips, los GLB, `fidelity.json`, `csp.ts`, `infra/Caddyfile`, los JSON de `docs/audit` ni `i8/`. El ejecutor lo comprueba.
4. No cambies umbrales de M1 o M2 ni las funciones con casos dorados.
5. La práctica no envía nada por la red. Las capturas usan solo la cámara sintética, nunca personas, y no van a git.
6. Una prueba que falla no se desactiva ni se le amplía el margen. Si una E2E busca un texto o un control que este documento cambia, actualízala y explica por qué.
7. Las E2E nuevas de práctica se llaman `practica_*.spec.ts`: el ejecutor las repite después de cada tarea.
8. **Si falta una decisión,** elige la opción reversible, anótala en `ml/PENDIENTES.md` con cómo revertirla, y sigue. No borres datos guardados de la persona.
9. Si un permiso se deniega, no busques otra vía: anótalo y sigue. Tras tres intentos fallidos con el mismo enfoque, cámbialo o registra el bloqueo.
10. Cierra por PID los servidores y navegadores que abras. No toques procesos ajenos.

**Al terminar la tarea:**

1. Añade su entrada en `docs/audit/RUNBOOK_LOG.md`: resultado, cambios, evidencia (comando → resultado), pruebas, no cubierto y siguiente paso.
2. Escribe `ml/estado/<ID>.md`. La primera línea es exactamente `ESTADO: HECHA`, `ESTADO: PARCIAL` o `ESTADO: BLOQUEADA`.
3. Haz commit de todo. El árbol queda limpio.

`HECHA` exige evidencia de todos los puntos de "Listo cuando". Un `PARCIAL` honesto sirve; un `HECHA` falso rompe las tareas siguientes.

---

## 9. Lista para probar con la cámara

La hace la persona, con `?debug=1`.

| # | Prueba | Debe pasar |
|---|---|---|
| 1 | Webcam: mover el recuadro, recargar | Sigue donde lo dejaste |
| 2 | Laptop y celular (vertical): elegir el preajuste | La mano cabe cómoda, sin tapar la cara |
| 3 | Letra correcta **fuera** del recuadro | No la cuenta y dice por qué |
| 4 | "Mirror view" encendido y apagado | El recuadro queda sobre la mano en ambos casos |
| 5 | Mano abierta 0,8 s, 10 veces | Empieza las 10, una sola vez cada una |
| 6 | Las 24 letras con la pantalla en "listo", en especial la B | Ninguna empieza la sesión |
| 7 | Saludar, rascarse la cara, tomar agua | No empieza |
| 8 | 10 letras seguidas | Ningún clic; se entiende el ámbar y el verde a 2 m |
| 9 | Hacer otra letra a propósito | No da verde |
| 10 | Cambiar de pestaña a mitad de una letra | Queda en pausa, sin fallos acumulados |
| 11 | CAT y BOOK a 30, 60 y 106 | La letra cambia con el pulso. Sin metrónomo, BOOK pide soltar entre las dos O |
| 12 | Sonido encendido y apagado; "reducir movimiento" | El ritmo se sigue en los tres casos |
| 13 | Salir durante la carga y durante la práctica | La luz de la cámara se apaga |
| 14 | Mano izquierda, cambiando Settings | Recuadro del lado correcto y mismas reglas |
| 15 | Practice letters en la laptop, sin desplazar la página | Se ven cámara, letra y referencia a la vez |
| 16 | Leer la letra a 2 m, con luz fuerte y con poca luz | Se distingue la I de la L, y el estado se lee |
| 17 | La foca en la pestaña del navegador | Se reconoce |

---

## 10. Ejecutor

Lo extrae el comando de §1. Tras cada tarea comprueba por su cuenta la rama, los archivos vetados, las huellas de lo privado y de los modelos, las pruebas unitarias, el contraste y las E2E principales. Claude Code no lo edita.

```bash
#!/usr/bin/env bash
# Práctica manos libres: ejecuta las tareas M01–M11 con Claude Code, sin supervisión. Una sesión nueva por tarea.
#   bash ml/ejecutar.sh              ejecuta o reanuda
#   bash ml/ejecutar.sh --revisar    comprueba los requisitos; no cambia nada
#   bash ml/ejecutar.sh --estado     muestra el avance
#   ML_REINTENTAR=1 bash ml/ejecutar.sh   repite las que quedaron parciales
# Variables: ML_HASTA=M03 · ML_HORAS=6 (máximo por intento) · ML_USD=20 (tope estimado por intento) · ML_MODELO · SIGNSEAL_MODELS_DIR
set -uo pipefail
cd "$(dirname "$0")/.." || exit 1
RAIZ="$(pwd)"; DOC=CLAUDE_SIGNSEAL_MANOS_LIBRES.md; RAMA=practica-manos-libres
REG="$RAIZ/ml/registro"; EST="$RAIZ/ml/estado"
MODELO="${ML_MODELO:-claude-opus-5-6}"; HORAS="${ML_HORAS:-6}"
REL="${SIGNSEAL_MODELS_DIR:-${ASL_DATA_ROOT:-/mnt/datos/asl-datset}/release/modelos-v1.0.1}"
FUENTE=@fontsource-variable/atkinson-hyperlegible-next
PRIV=(apps/web/public/avatars/private apps/web/public/models)
# archivos de git que ninguna tarea puede cambiar
VETADOS='^(packages/asl-core/(src|test)/|packages/contracts/|apps/api/|apps/web/public/avatars/|apps/web/src/avatar/|apps/web/src/lib/(fidelity\.json|avatarFlags\.json|clips\.ts|lifeprint\.ts)|apps/web/csp\.ts|docs/audit/[^/]*\.json|docs/audit/FIDELIDAD\.md|i8/|infra/Caddyfile|tools/avatars/)'
# id | esfuerzo | tipo (critica: si no queda HECHA, la serie se detiene) | título
TAREAS='M01|high|critica|Línea base y fugas de cámara
M02|xhigh|critica|Piezas puras con pruebas
M03|high|critica|Fuente, colores, foca y componentes base
M04|xhigh|critica|Recuadro ajustable y estados visibles
M05|high|normal|Distribución de las pantallas de práctica
M06|xhigh|critica|Practice letters manos libres
M07|high|normal|Tiempos, mejora y Letter speed
M08|xhigh|normal|Practice words con metrónomo
M09|high|normal|Word practice
M10|high|normal|Movimiento y repaso visual de toda la app
M11|high|normal|Validación e informe'
for n in "$HOME"/.local/node/node-v2[4-9]*/bin; do [ -d "$n" ] && PATH="$n:$PATH"; done; export PATH
decir() { mkdir -p "$REG"; printf '%s  %s\n' "$(date '+%F %T')" "$*" | tee -a "$REG/progreso.log"; }
parar() { decir "DETENIDO: $*"; exit 1; }
estado() { [ -f "$EST/$1.md" ] && head -1 "$EST/$1.md" | tr -d '\r' | sed -n 's/^ESTADO: *\([A-Z]*\).*/\1/p'; }
avance() { while IFS='|' read -r id _ _ titulo; do printf '%s  %-10s %s\n' "$id" "$(estado "$id" | grep . || echo pendiente)" "$titulo"; done <<< "$TAREAS"; }
[ "${1:-}" = "--estado" ] && { avance; exit 0; }

# ---------- requisitos
malo=0; falta() { echo "FALTA: $*"; malo=1; }; bien() { echo "ok:    $*"; }
for c in git node pnpm claude sha256sum timeout flock; do command -v "$c" >/dev/null || falta "el comando $c"; done
[ "$malo" = 1 ] && exit 1
[ "$(node -p 'process.versions.node.split(".")[0]')" -ge 24 ] && bien "Node $(node -v)" || falta "Node 24 o superior (hay $(node -v))"
V="$(claude --version 2>/dev/null | grep -oE '[0-9]+\.[0-9]+\.[0-9]+' | head -1)"
[ -n "$V" ] && [ "$(printf '%s\n2.1.302\n' "$V" | sort -V | head -1)" = 2.1.302 ] && bien "Claude Code $V" || falta "Claude Code 2.1.302 o superior (hay ${V:-ninguno}): claude update"
grep -q '"name": "signseal"' package.json 2>/dev/null && [ -f "$DOC" ] && bien "repo Signseal y $DOC" || falta "$DOC en la raíz del repo Signseal"
[ -f "$REL/manifest.json" ] && bien "modelos en $REL" || falta "modelos-v1.0.1 en $REL (usa SIGNSEAL_MODELS_DIR)"
[ -d node_modules ] && bien "dependencias" || falta "dependencias: pnpm install"
sucio="$(git status --porcelain | grep -vE "^\?\? (ml/|$DOC)" || true)"
if [ -z "$sucio" ] || [ "$(git branch --show-current)" = "$RAMA" ]; then bien "git listo"; else falta "guardar tus cambios (git commit o git stash):"$'\n'"$sucio"; fi
for p in 5173 8787; do (exec 3<>"/dev/tcp/127.0.0.1/$p") 2>/dev/null && falta "liberar el puerto $p: cierra tu servidor de Signseal"; done
[ "$malo" = 1 ] && { echo; echo "Corrige lo anterior y vuelve a ejecutar."; exit 1; }
[ "${1:-}" = "--revisar" ] && { echo; echo "Todo listo."; exit 0; }
mkdir -p "$REG" "$EST"
exec 9>"$REG/.candado"; flock -n 9 || { echo "Ya hay una ejecución en curso."; exit 1; }
if [ -e i8/registro/.candado ]; then exec 8<i8/registro/.candado; flock -n 8 || parar "la serie I8 está en curso; espera a que termine"; fi

# ---------- preparación, una sola vez
if [ "$(git branch --show-current)" != "$RAMA" ]; then
  if git show-ref -q --verify "refs/heads/$RAMA"; then git switch -q "$RAMA"; else git switch -q -c "$RAMA"; fi || parar "no se pudo cambiar a la rama $RAMA"
fi
[ -f "$REG/base.commit" ] || git rev-parse HEAD > "$REG/base.commit"
printf 'registro/\n' > ml/.gitignore; [ -f ml/PENDIENTES.md ] || printf '# Pendientes para la persona\n' > ml/PENDIENTES.md
git add "$DOC" ml && { git diff --cached --quiet || git commit -q -m "Práctica manos libres: instrucciones y ejecutor" || parar "no se pudo hacer el commit inicial"; }
if ! grep -q "$FUENTE" apps/web/package.json; then
  printf '| %s | Práctica manos libres (interfaz) | Fuente Atkinson Hyperlegible Next, paquete npm `%s` 5.3.1 | https://www.npmjs.com/package/%s | — | OFL 1.1. Fuera de la lista: **la persona la aprobó al ejecutar `ml/ejecutar.sh`** | ~150 KB | `node_modules/` y el build | Instalada |\n' "$(date '+%F %H:%M')" "$FUENTE" "$FUENTE" >> APROBACIONES.md
  pnpm --filter @signseal/web add "$FUENTE@5.3.1" > "$REG/fuente.log" 2>&1
  if ! grep -q "$FUENTE" apps/web/package.json || [ ! -e "apps/web/node_modules/$FUENTE" ]; then
    git checkout -q -- APROBACIONES.md apps/web/package.json pnpm-lock.yaml; parar "no se pudo instalar la fuente (ver ml/registro/fuente.log)"
  fi
  git add -u && git commit -q -m "Fuente Atkinson Hyperlegible Next (OFL 1.1)" || parar "no se pudo guardar la fuente"
fi
if [ ! -f "$REG/privados.sha256" ]; then
  decir "Calculando huellas de los archivos privados y los modelos…"
  : > "$REG/p.tmp"; for d in "${PRIV[@]}"; do [ -e "$d" ] && find -L "$d" -type f -print0 | sort -z | xargs -0r sha256sum >> "$REG/p.tmp"; done
  (cd "$REL" && find -L . -type f -print0 | sort -z | xargs -0r sha256sum) > "$REG/modelos.sha256"; mv "$REG/p.tmp" "$REG/privados.sha256"
fi
R="/$RAIZ"
cat > "$REG/permisos.json" <<J
{ "permissions": { "deny": [
  "Bash(git push *)", "Bash(git remote add *)", "Bash(git remote set-url *)", "Bash(git reset --hard *)", "Bash(git clean *)",
  "Bash(pnpm up)", "Bash(pnpm update *)", "Bash(sudo *)", "Edit(/$REL/**)",
  "Edit($R/apps/web/public/avatars/**)", "Edit($R/apps/web/public/models/**)", "Edit($R/packages/asl-core/**)",
  "Edit($R/$DOC)", "Edit($R/ml/ejecutar.sh)", "Edit($R/ml/registro/*.sha256)", "Edit($R/i8/**)"
] } }
J

# ---------- comprobación propia: no depende de lo que diga Claude
unitarias() { pnpm typecheck && pnpm -r test && pnpm contrast; }
e2e() { local f=(letters.spec.ts testdrive.spec.ts a11y.spec.ts); compgen -G "apps/web/e2e/practica*.spec.ts" >/dev/null && f+=(practica); pnpm --filter @signseal/web e2e "${f[@]}" --project=ui; }
pasa() { "$1" >> "$2" 2>&1 < /dev/null || { echo "--- segundo intento de $1" >> "$2"; "$1" >> "$2" 2>&1 < /dev/null; }; }
for k in unitarias e2e; do
  [ -f "$REG/base.$k" ] && continue
  decir "Línea base: $k…"; if pasa $k "$REG/base-$k.log"; then echo ok; else echo falla; fi > "$REG/base.$k"; decir "Línea base: $k $(cat "$REG/base.$k")"
done
comprobar() { # $1 = registro
  : > "$1"; local mal=0 v
  [ ! -s "$REG/privados.sha256" ] || sha256sum --quiet -c "$REG/privados.sha256" >> "$1" 2>&1 || parar "cambió un archivo privado (ver $1)"
  (cd "$REL" && sha256sum --quiet -c "$REG/modelos.sha256") >> "$1" 2>&1 || parar "cambió modelos-v1.0.1 (ver $1)"
  [ "$(git branch --show-current)" = "$RAMA" ] || { echo "La rama activa no es $RAMA" >> "$1"; mal=1; }
  v="$(git diff --name-only "$(cat "$REG/base.commit")" HEAD | grep -E "$VETADOS" || true)"; [ -z "$v" ] || { printf 'Cambiaste archivos vetados; devuélvelos a como estaban:\n%s\n' "$v" >> "$1"; mal=1; }
  [ -z "$(git status --porcelain)" ] || { { echo "Quedaron cambios sin commit:"; git status --porcelain; } >> "$1"; mal=1; }
  for k in unitarias e2e; do
    pasa $k "$1" && continue
    if [ "$(cat "$REG/base.$k")" = ok ]; then echo "Falla: $k" >> "$1"; mal=1; else echo "Aviso: falla $k, igual que en la línea base" >> "$1"; fi
  done
  return $mal
}
llamar() { # $1 id, $2 esfuerzo, $3 salida, $4 mensaje
  local esperas=0 rc r extra=(); [ -n "${ML_USD:-}" ] && extra=(--max-budget-usd "$ML_USD")
  while :; do
    CLAUDE_CODE_RETRY_WATCHDOG=1 BASH_DEFAULT_TIMEOUT_MS=600000 BASH_MAX_TIMEOUT_MS=3600000 \
      timeout --signal=INT --kill-after=120 "${HORAS}h" \
      claude -p "$4" --model "$MODELO" --effort "$2" --permission-mode auto --permission-prompts none \
        --settings "$REG/permisos.json" --output-format json "${extra[@]}" > "$3" 2> "${3%.json}.err" < /dev/null 8<&- 9>&-
    rc=$?
    if [ $rc = 124 ] || [ $rc = 137 ]; then decir "$1: se agotó el tiempo ($HORAS h)"; return 1; fi
    r="$(node -e '
      try { let j = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")); if (Array.isArray(j)) j = j.filter((x) => x.type === "result").pop();
        const t = String(j.result ?? "").slice(0, 300).replace(/\s+/g, " ");
        console.log((/^error_max/.test(j.subtype ?? "") ? "tope" : j.is_error ? (/log ?in|authenticat|api key|credit|billing|model.*(not found|exist|access)/i.test(t) ? "fatal" : "espera") : "ok") + "\t" + t);
      } catch { console.log("espera\tsin respuesta válida"); }' "$3")"
    case "${r%%$'\t'*}" in
      ok) return 0 ;;
      tope) decir "$1: alcanzó el tope por intento"; return 1 ;;
      fatal) parar "Claude Code no puede continuar: ${r#*$'\t'}" ;;
      *) esperas=$((esperas + 1)); [ $esperas -gt 24 ] && parar "$1: 24 errores seguidos: ${r#*$'\t'}"
         decir "$1: error temporal (${r#*$'\t'}); reintento en ${ML_ESPERA:-900} s"; sleep "${ML_ESPERA:-900}" ;;
    esac
  done
}

# ---------- serie
decir "Inicio con $MODELO"
while IFS='|' read -r -u 3 id esfuerzo tipo titulo; do
  [[ -n "${ML_HASTA:-}" && "$id" > "$ML_HASTA" ]] && continue
  [ -f "$REG/$id.ok" ] && continue
  [ -f "$REG/$id.incompleta" ] && [ -z "${ML_REINTENTAR:-}" ] && continue
  buena=0; ok=0; e=""
  for intento in 1 2; do
    decir "$id intento $intento: $titulo"
    previo=""; [ -f "$REG/$id-comprobacion.log" ] && previo="La comprobación del intento anterior falló o quedó incompleta. Últimas líneas:
$(tail -n 40 "$REG/$id-comprobacion.log")"
    llamar "$id" "$esfuerzo" "$REG/$id-$intento.json" "Trabajas sin supervisión. Lee CLAUDE.md y $DOC. Haz solo la tarea $id ($titulo) de su §7, de principio a fin, cumpliendo §8. Termina escribiendo ml/estado/$id.md con su primera línea ESTADO y haciendo commit.
$previo" || true
    e="$(estado "$id")"; decir "$id: comprobando…"
    if comprobar "$REG/$id-comprobacion.log"; then ok=1; else ok=0; decir "$id: la comprobación encontró problemas (ml/registro/$id-comprobacion.log)"; fi
    if [ $ok = 1 ] && [ "$e" = HECHA ]; then buena=1; break; fi
    [ $ok = 1 ] && [ "$e" = BLOQUEADA ] && break
    [ $ok = 1 ] && echo "Estado declarado: ${e:-ninguno}. Completa lo que falta según ml/estado/$id.md." >> "$REG/$id-comprobacion.log"
  done
  if [ $buena = 1 ]; then touch "$REG/$id.ok"; decir "$id: HECHA"; continue; fi
  [ $ok = 1 ] || parar "$id dejó el repo sin pasar la comprobación. Para reanudar, vuelve a ejecutar este script."
  [ "$tipo" = critica ] && parar "$id es imprescindible y quedó ${e:-sin estado}. Lee ml/estado/$id.md"
  touch "$REG/$id.incompleta"; decir "$id: ${e:-SIN ESTADO}; sigo con la siguiente"
done 3<<< "$TAREAS"
decir "Fin de la serie. Lee ml/INFORME.md y ml/PENDIENTES.md"
avance
# FIN ejecutar.sh
```
