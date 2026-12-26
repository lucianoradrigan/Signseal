# Informe: práctica manos libres y renovación visual

26 de diciembre de 2026 · rama `practica-manos-libres`, 11 tareas sobre `main` (`0e37eab`) · sin publicar

## En resumen

- **Las cuatro prácticas funcionan sin tocar el mouse:** empiezan con un botón, la barra espaciadora o la mano abierta, avanzan solas y terminan con un resumen. La app tiene letra, colores e ícono nuevos.
- **Pasan todas las pruebas automáticas, pero ninguna persona lo ha probado con una cámara.** Las pruebas usan manos sintéticas en lugar de la cámara. Lo más incierto es la mano abierta, el recuadro inicial y cuánto hay que sostener cada letra.
- **No cambió** ningún modelo, umbral, avatar ni seña. `https://localhost` sigue con la versión anterior.

**Qué necesito de ti:** probar la lista del final (unos 30 minutos) y decidir los cuatro puntos de "Decisiones". Recomiendo no pasar esto a `main` antes de probarlo.

## Cómo verlo

```bash
cd /home/seven/asl/signseal && git switch practica-manos-libres && pnpm dev
```

Abre http://localhost:5173 (con `?debug=1` se ven los datos de la cámara). Capturas, en `ml/registro/capturas/`:

| Carpeta | Qué muestra |
|---|---|
| `antes/` y `despues/` | Nueve pantallas en cuatro tamaños, con los mismos nombres de archivo |
| `despues-sesion/`, `despues-velocidad/` | Una sesión completa de Practice letters y de Letter speed |
| `m08/`, `m09/` | Practice words y Word practice. Son anteriores al último repaso visual: algún título cambió |
| `m04-estados/` | Los estados de la cámara sobre blanco, negro y detalle |

## Qué cambió en cada pantalla

| Pantalla | Antes | Ahora |
|---|---|---|
| **Practice letters** | Un clic por letra; bastaban 0,17 s para acertar | 10 letras seguidas. Hay que sostener cada una 0,4 s. Las falladas vuelven una vez |
| **Letter speed** | Solo guardaba tu mejor tiempo | 5 letras, y te dice si fuiste más rápido que lo habitual |
| **Practice words** (deletreo) | El metrónomo no marcaba el avance, y una sola O valía por las dos de BOOK | 5 palabras seguidas. A 30, 60 o 106 letras por minuto, la letra cambia en el pulso, con sonido opcional. A tu ritmo, las letras repetidas hay que soltarlas |
| **Word practice** (señas) | Un clic por seña | 5 señas seguidas. La seña y los avisos se ven en grande sobre la cámara |
| **La cámara, en las cuatro** | El recuadro era un dibujo, y el verde solo decía que se veía la mano | En letras y deletreo, el recuadro se ajusta, se recuerda por cámara y lo de afuera no cuenta. El verde es solo del acierto. La letra se ve grande dentro de la cámara |
| **My progress** | Aciertos por letra | También tiempos, que puedes borrar |
| **Inicio, bienvenida, Spelling, Words, Look up, Settings y 404** | Cada equipo mostraba una letra distinta | Misma letra en todos, colores ordenados, la foca, y aviso cuando una búsqueda no encuentra nada |
| **Prueba guiada** | — | Sigue con botones, con el aspecto nuevo |

En ventanas de 1366×768 o más se ven a la vez cámara, letra y avatar. En el celular, el avatar está en "Show me how".

## Qué quedó parcial

Las 11 tareas quedaron hechas. Esto es lo que no está completo:

- **Mano izquierda:** la letra tapa parte del recuadro. El documento fija la letra abajo a la izquierda (P-ML-08).
- **Prueba guiada:** con la pestaña oculta el tiempo sigue corriendo, "Try again" acepta la letra sin bajar la mano, y no avisa si la cámara deja de mandar imagen (P-ML-56).
- **Recortar la imagen al recuadro (`?roi=crop`)** no se hizo: era opcional. No había nada que medir.
- **Registro de uso** (apagado por defecto): si pausas una palabra, guarda solo los puntos de la mano posteriores a la última pausa.
- **Lector de pantalla:** no se probó con uno real; la letra nueva podría no leerse siempre.

## Rendimiento

Mediana de tres corridas de cada versión, alternadas, en un navegador sin tarjeta gráfica (el peor caso). El límite era empeorar un 5 %.

| | Cuadros por segundo | Tiempo hasta decidir |
|---|---|---|
| Letras | 7,6 → 24,5 | 136 → 31 ms |
| Señas | 8,6 → 8,2 (−4,9 %) | 75 → 76 ms (+1,8 %) |
| Turnos (Labs) | 16,7 → 16,9 | 32 → 27 ms |

- **Letras** mejora porque el avatar quieto ya no se vuelve a dibujar. La cifra es orientativa: la prueba cambió, porque antes hacía un clic por letra y ahora la sesión avanza sola.
- **Señas** cumple, pero casi en el límite. Si en tu equipo se siente lento, lo primero que quitaría es la mano de cerca (P-ML-14).
- Con tarjeta gráfica no se midió. Datos en `ml/rendimiento_m11.json`.

## Validación

| | Al empezar | Ahora |
|---|---|---|
| Pruebas de la web y del motor de visión | 452 | 1 042 |
| Pruebas de `asl-core`, de la API y del analizador | 293, 131 y 5 | Las mismas; las 3 omitidas también son las mismas |
| Pruebas en el navegador | 106 (cinco archivos) | 381 (todas), 0 fallas y 3 omitidas a propósito |
| Tipos, contraste y build | Pasan | Pasan |

Los archivos privados y los modelos son idénticos a los del comienzo. Los números finales son del código ya corregido.

**La validación encontró siete defectos, ya corregidos.** Un revisor sin contexto previo leyó todo el cambio, y la prueba completa encontró el último:

1. En un equipo lento, el tiempo de una letra podía incluir un momento anterior a que apareciera. Los tiempos que hayas guardado ahí antes de hoy pueden ser algo mayores de lo real.
2. Entre dos palabras (CAT y luego TREE), la mano quieta aprobaba la primera letra de la segunda.
3. En la prueba guiada, con una cámara vertical, la cámara quedaba encendida detrás del aviso "solo laptop".
4. En la ronda de 30 s, ajustar el recuadro justo al terminar anotaba cero letras.
5. Al llegar por una pestaña, la barra espaciadora desplazaba la página en vez de empezar.
6. Al volver de otra pestaña, la pantalla podía apagarse en mitad de la sesión.
7. Una prueba de rendimiento seguía buscando un botón que ya no existe. La app estaba bien.

## Decisiones

Se tomaron 56 decisiones pequeñas para no detener el trabajo. Están en `ml/PENDIENTES.md`, cada una con cómo cambiarla. Estas cuatro son las que más se notan:

| | Hoy | Recomiendo |
|---|---|---|
| P-ML-08, letra con la mano izquierda | Tapa parte del recuadro | Pasarla a la derecha para quienes usan la izquierda |
| P-ML-04, tamaño inicial del recuadro | Calculado, sin cámara | Ajustarlo después de tus pruebas 1 y 2 |
| P-ML-54, pestañas en Word practice | Muestra las de Spelling, sin ninguna marcada | No mostrar las de Spelling ahí |
| P-ML-56, límites de la prueba guiada | Se conservan | Dejarlos, salvo que la uses con otras personas |

## Cómo volver atrás

- **Todo:** `git switch main`. `main` no se tocó, y la rama queda guardada.
- **Una decisión:** la última columna de `ml/PENDIENTES.md`.
- **Una tarea:** hay un commit o dos por tarea (`git log --oneline main..`), pero las últimas dependen de las primeras. Conviene deshacer desde la última hacia atrás, con `git revert`.
- Lo que la app nueva guarda en tu navegador (recuadros y tiempos) no afecta a la anterior.

**Para publicarlo en `https://localhost`,** cuando lo apruebes: `pnpm build && node infra/build-site.mjs`.

## Lista para probar con la cámara

Hazla con `?debug=1`. Sin marcar: nadie la ha hecho.

| Hecho | # | Prueba | Debe pasar |
|---|---|---|---|
| [ ] | 1 | Webcam: mover el recuadro, recargar | Sigue donde lo dejaste |
| [ ] | 2 | Laptop y celular (vertical): elegir el preajuste | La mano cabe cómoda, sin tapar la cara |
| [ ] | 3 | Letra correcta **fuera** del recuadro | No la cuenta y dice por qué |
| [ ] | 4 | "Mirror view" encendido y apagado | El recuadro queda sobre la mano en ambos casos |
| [ ] | 5 | Mano abierta 0,8 s, 10 veces (hazla de frente: de perfil casi no se detecta) | Empieza las 10, una sola vez cada una |
| [ ] | 6 | Las 24 letras con la pantalla en "listo", en especial la B | Ninguna empieza la sesión |
| [ ] | 7 | Saludar, rascarse la cara, tomar agua | No empieza |
| [ ] | 8 | 10 letras seguidas (fíjate en B, S y T: en una muestra de manos, el modelo las confundió con F, L y C) | Ningún clic; se entiende el ámbar y el verde a 2 m |
| [ ] | 9 | Hacer otra letra a propósito | No da verde |
| [ ] | 10 | Cambiar de pestaña a mitad de una letra | Queda en pausa, sin fallos acumulados |
| [ ] | 11 | CAT y BOOK a 30, 60 y 106 | La letra cambia con el pulso. Sin metrónomo, BOOK pide soltar entre las dos O, y también si una palabra empieza con la letra en que terminó la anterior |
| [ ] | 12 | Sonido encendido y apagado; "reducir movimiento" | El ritmo se sigue en los tres casos |
| [ ] | 13 | Salir durante la carga y durante la práctica (también en la prueba guiada) | La luz de la cámara se apaga |
| [ ] | 14 | Mano izquierda, cambiando Settings (la letra tapa parte del recuadro: decide P-ML-08) | Recuadro del lado correcto y mismas reglas |
| [ ] | 15 | Practice letters en la laptop, sin desplazar la página | Se ven cámara, letra y referencia a la vez |
| [ ] | 16 | Leer la letra a 2 m, con luz fuerte y con poca luz | Se distingue la I de la L, y el estado se lee |
| [ ] | 17 | La foca en la pestaña del navegador | Se reconoce |

El detalle de cada tarea está en `ml/estado/`, y el de las decisiones técnicas, en `docs/audit/DECISION_LOG.md` (D-ML-01 a D-ML-12).
