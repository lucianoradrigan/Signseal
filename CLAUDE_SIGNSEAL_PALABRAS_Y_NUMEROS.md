# Signseal: reconocimiento de palabras, Numbers y categorías

Documento único para Claude Code, en la máquina local. Escrito sobre `main` en `eb33d76` (2026-12-26), después de leer el código y `docs/INFORME_PLATAFORMA.md`.

**Objetivo.** Lo que pidió la persona, en su orden de importancia:

1. que la cámara reconozca mejor las palabras;
2. Words organizada por categorías, con las preguntas (WHO, WHAT, WHERE…) primero;
3. Settings como un engranaje;
4. una página de inicio que diga qué funciona, qué está en curso y qué viene después;
5. una sección **Numbers**, entre Spelling y Words, para aprender a contar.

**No incluye:** corregir los 1 033 avisos de poca precisión del avatar (salvo preguntas y números), Sentences, traducir la interfaz, publicar ni ejecutar T21 y T22 de I8. N02 cubre la parte de palabras de T21.

---

## 1. Dejarlo trabajando solo

**Para la persona.** Copia este archivo a la raíz del repo y ejecuta:

```bash
cd /home/seven/asl/signseal
mkdir -p pn && sed -n '/^#!\/usr\/bin\/env bash$/,/^# FIN ejecutar.sh$/p' CLAUDE_SIGNSEAL_PALABRAS_Y_NUMEROS.md > pn/ejecutar.sh
bash pn/ejecutar.sh --revisar
```

Si dice "Todo listo":

```bash
setsid nohup env -u CLAUDECODE -u CLAUDE_CODE_ENTRYPOINT systemd-inhibit --what=sleep:idle bash pn/ejecutar.sh > pn/lanzamiento.log 2>&1 < /dev/null &
```

| Para | Comando |
|---|---|
| Probar antes con la primera tarea | `PN_HASTA=N01 bash pn/ejecutar.sh` |
| Ver el avance | `bash pn/ejecutar.sh --estado` y `tail -f pn/registro/progreso.log` |
| Reanudar después de un corte | El mismo comando de inicio |
| Repetir las tareas parciales | `PN_REINTENTAR=1 bash pn/ejecutar.sh` |
| Verlo al terminar | `pnpm dev`, en la rama `palabras-y-numeros` |

**Opcional, y lo que más ayuda al punto 1: 15 minutos tuyos antes de empezar.** Las cifras de hoy vienen de otras personas y otras cámaras. En Settings enciende el registro de uso, con la casilla de los puntos; haz 4 o 5 sesiones de Word practice con tu cámara y luz normales; exporta el zip y déjalo en `pn/uso/`. Ahí lo ignora git y no sale de tu máquina. Contiene puntos de tu cara y tu cuerpo, no video. Sin eso el trabajo sigue igual, pero nadie sabrá si mejora **contigo**.

- Son 11 sesiones, y más si hay reintentos: puede agotar el límite de tu plan. Ante un límite, espera y sigue.
- No uses Signseal con `pnpm dev` en esa máquina mientras corre. `https://localhost` sí se puede usar: no cambia.
- Ejecutarlo aprueba una descarga: los cuatro videos de números que elegiste. YouTube no permite en general descargar sin autorización; quedan solo en tu máquina, como Lifeprint.
- No hace `push`, no toca `main`, no cambia el modelo activo y no publica nada.

**Para Claude Code.** El ejecutor te da una tarea por sesión. Haz solo esa.

---

## 2. Hallazgos

"Comprobado" sale de los datos o del código ejecutado; "leído", del código; "sospecha" hay que confirmarla. Reprodúcelos antes de corregir. Si uno no se reproduce, regístralo y sigue.

### Reconocimiento de palabras

| # | Hallazgo | Dónde | Estado |
|---|---|---|---|
| R1 | **Las letras mejoraron mirando de cerca; las palabras no lo tienen.** El recorte alrededor de la mano subió letras lejanas de 5 a 95 % (D-ML-15). Word practice manda a Holistic el cuadro entero, achicado a 960 o 640 px. | `packages/vision/src/{letters,words,ladder}.ts` | Leído |
| R2 | **Hay una segunda lectura que la app nunca usa.** `practiceDecisionV4` acepta una "lectura especial" para ciertas señas, y tiene casos dorados. `WordsEngine` la llama sin ella. Puede ser justo la de las 22 señas que aciertan cerca del 34 %, o puede que el paquete no la recomiende. | `asl-core/src/words.ts`, `vision/src/words.ts` | Leído; el efecto, sospecha |
| R3 | **Pocos cuadros.** Sin tarjeta gráfica van a ~8 por segundo; en reposo, a 16,5. La meta es 20. A 15, el resultado coincidió con el de 30 en 18 de 20 videos, muestra muy chica. | `docs/decisiones.md` (D-I2-03), `ml/rendimiento_m11.json` | Medido antes |
| R4 | **La práctica exige ser la primera de 206 opciones,** aunque ya se sabe qué seña se pidió. Verificar una seña es más fácil que adivinarla, si no sube la cantidad de señas equivocadas aceptadas. | `GANA_EL_OBJETIVO` | Leído |
| R5 | **M2 es inestable con el mismo video:** BOOK dio 3 aciertos de 8 corridas iguales. | `ml/estado/M09.md` | Medido antes |
| R6 | **No queda ningún conjunto de prueba sin usar.** Toda cifra nueva será de validación y saldrá optimista. | Informe §3 | Medido antes |

### Words, preguntas y números

| # | Hallazgo | Estado |
|---|---|---|
| W1 | **5 de las 7 preguntas tienen "Low accuracy":** WHO, WHEN, WHY, WHICH y HOW. Solo WHAT y WHERE pasan las medidas. Ponerlas primero sin mejorarlas enseñaría mal lo fundamental. | Comprobado en `FIDELIDAD.md` |
| W2 | WHO no tiene video: usa una plantilla del diccionario. No aparecen WHOSE, HOW MANY ni HOW MUCH. | Comprobado |
| W3 | Words es una sola lista alfabética de 1 916 palabras, sin categorías. | Leído |
| N1 | **Casi todos los números del 1 al 29 ya existen como palabras,** de Learn How to Sign: 15 pasan las medidas y 14 no (1, 6, 9, 10, 14, 15, 17, 18, 20, 21, 25, 27, 28 y 29). También están 30, 40, 55, 70, 90, 100, millón, billón y trillón. Faltan el 0, 50, 60, 80, mil y casi todos los compuestos. | Comprobado |
| N2 | 27, 28 y 29 fallan por "contacto con la cara", que un número no tiene. Revisar si la referencia o la medida está mal. | Comprobado; la causa, sospecha |
| N3 | **M1 no conoce números.** Varios comparten forma con letras: 2 con V, 6 con W, 9 con F. | Leído |
| N4 | **Hay datos con licencia abierta para reconocerlos:** ASL-HG (CC BY 4.0), ya usado en el proyecto, trae los dígitos 0–9 además de las letras. Su 0 se hace con dos manos y no sirve aquí. | Descripción del conjunto |
| N5 | `Y4stD_ypaAI` es la lección de números de Learn How to Sign; quizá ya esté en el disco. Otros dos los cita una guía para contar hasta 100. No pude abrir ninguno: **identifica cada uno en N01**. | Parcial |

---

## 3. Decisiones por defecto

Anótalas en `docs/audit/DECISION_LOG.md` como `D-PN-01`, `D-PN-02`…

| Tema | Por defecto |
|---|---|
| "Mejorar la precisión de las palabras" | Lo que reconoce la **cámara**. El avatar, solo en preguntas y números |
| Menú | Spelling · **Numbers** · Words · Sentences · Progress · Labs, y el engranaje a la derecha |
| Entrada a Words | Las preguntas y las categorías; la búsqueda, siempre visible |
| Preguntas | WHO, WHAT, WHERE, WHEN, WHY, WHICH y HOW. Se añaden WHOSE, HOW MANY y HOW MUCH solo si hay un video que las muestre |
| Hasta dónde contar | 0 a 100, más 1 000 y 1 000 000, según lo que muestren los videos |
| Número sin referencia | Se dice que falta. **Nunca se inventa ni se arma juntando otros dos** |
| Números con la cámara | 1 a 9. Los demás tienen movimiento: solo se miran y se adivinan |
| Modelo nuevo de palabras | Queda como candidato, detrás de `?m2=candidato`. Lo activa la persona |
| Cambios sin reentrenar que cumplan la regla de §4.1 | Se activan, con un interruptor para volver atrás |

---

## 4. Contratos

### 4.1 Medir el reconocimiento

**Primero se escribe la regla en `DECISION_LOG.md`; después se mira el resultado.**

- **Datos permitidos:** validación de asl-signs y PopSign (CC BY 4.0), y lo que haya en `pn/uso/`. **Prohibidos:** T1–T5, los vetados en el anexo A de `reporte_i1_para_claude.md`, y todo lo de Lifeprint, Learn How to Sign y los videos de números, también para calibrar.
- **Tres medidas, siempre juntas:**
  - *acierto:* la persona hace la seña pedida y la app dice "correcto";
  - *aceptación equivocada:* hace **otra** seña y la app dice "correcto". Prueba cada intento contra su objetivo, contra las señas que M2 más confunde con él y contra otras al azar;
  - *top-1 y top-5* entre las 205, con promedio por seña.
- **Por separado:** las 22 señas difíciles, cada mano, y cuadros por segundo de 30, 15 y 8.
- **Intervalos de confianza del 95 %** por remuestreo de **personas**, no de clips. Comparaciones pareadas: los mismos intentos con lo de hoy y con el cambio.
- **Un cambio se adopta si:** (a) el acierto sube y el intervalo de la diferencia no incluye el cero; (b) la aceptación equivocada no sube más de 1 punto; (c) ninguna seña con 10 intentos o más pierde más de 15 puntos; y (d) la decisión sigue bajo 20 ms y los cuadros por segundo no bajan más de 5 %.
- **Elegir y comprobar por separado:** parte las personas de validación en dos mitades, por hash. Las opciones se eligen con una y la regla se comprueba, una vez, con la otra.
- Los datos de la persona son de una sola: se informan aparte y nunca deciden solos.
- Las cifras se presentan como "en validación". No escribas en la interfaz un porcentaje como promesa.

### 4.2 Categorías

- `apps/web/src/lib/categories.ts`: orden, nombre e ícono de cada categoría. `categories.json`: palabra → una categoría principal y hasta dos más. Asignadas leyendo cada palabra, por lotes; no por coincidencia de texto. No uses datos de ASL-LEX: no son comerciales.
- **Orden:** Question words · Greetings & basics · People & family · Feelings · Time & calendar · Numbers & money · Colors & shapes · Food & drink · Home & objects · Clothing & looks · Body & health · Actions · Describing · School & learning · Work & jobs · Places & travel · Animals · Nature & weather · Sports & hobbies · Technology & media · Holidays & religion · Society & law · Deaf culture & ASL · Names & brands · Other.
- Palabras con dos sentidos (FALL, ORANGE, WATCH): mira a qué seña corresponde el video.
- Una prueba falla si una palabra visible queda sin categoría, si una categoría tiene menos de 5 palabras (salvo Question words) o si "Other" pasa del 3 %.
- Una palabra nueva sin categoría cae en "Other" y no rompe la página.

### 4.3 Números

- `apps/web/src/lib/numbers.ts`: por número, su clip, su origen y su estado. Los clips privados siguen las reglas de los demás: bajo `private/i8/`, elegidos por `activos.json`, medidos por el banco y con su aviso.
- Los números **siguen** en Words, en "Numbers & money", con el mismo clip. Un número no tiene dos versiones.
- **Qué mirar en cada referencia:** orientación de la palma, contacto del pulgar, movimiento y dirección. Como guía: al contar, del 1 al 5 y del 11 al 15 la palma mira hacia quien seña; del 6 al 9, hacia afuera. **Manda el video.**
- Si dos videos muestran variantes, usa la de Learn How to Sign, que ya es la fuente de los demás, y anota la otra.
- Sin los archivos privados, como en el build público, la sección funciona y dice qué números no están disponibles. No muestra un avatar vacío.

### 4.4 Estado del proyecto

- `apps/web/src/lib/roadmap.ts` es la única fuente. Cada elemento lleva nombre, una frase, estado (`available`, `in_progress`, `planned`) y, si está disponible, su ruta.
- **Available now** solo si se puede usar hoy. **In progress**, si hay trabajo empezado. **Planned**, si no. Sin fechas ni porcentajes.
- Dice también los límites: ninguna seña está aprobada por una persona que domine ASL, las palabras con cámara piden laptop, y J y Z no se revisan.
- Una prueba comprueba que toda ruta "available" existe. N11 lo pone al día con lo que quedó de verdad.

---

## 5. Diseño

Rige el sistema visual de `docs/tokens_y_contraste.md` y de §6 de `CLAUDE_SIGNSEAL_MANOS_LIBRES.md`. Sin dependencias nuevas; los íconos son de `lucide-react`.

- **Engranaje:** ícono `Settings` a la derecha del menú, de 48 px, con `aria-label="Settings"`, texto al pasar el cursor y marca de página activa. En el menú del celular, ícono y palabra.
- **Inicio:** las tarjetas son Spelling, Numbers y Words. Sentences pasa a "Planned". Debajo, tres columnas: *Available now*, *In progress* y *Planned*; en un celular, una bajo otra. La portada y el aviso de alcance se quedan.
- **Words:** arriba, la búsqueda. Después, **Question words** en un bloque destacado, con una tarjeta por pregunta, su significado y un ejemplo corto en inglés. Luego, las categorías con ícono y cantidad. Al entrar en una, la lista y el reproductor de siempre.
  - `/words?w=…` sigue abriendo la palabra. `/words?c=food-drink` abre la categoría. El botón Atrás del navegador funciona.
  - La búsqueda mira en todas las palabras y dice la categoría de cada resultado.
  - Un consejo junto a las preguntas: en ASL, las preguntas WH suelen ir con las **cejas bajas**. Si el avatar no lo muestra, se dice.
- **Numbers** (`/numbers`), con el patrón de Spelling:

| Pestaña | Qué hace |
|---|---|
| **Learn** | Cuadrícula por grupos: 0–10, 11–19, 20–29, decenas y grandes. Al elegir uno, avatar, mano de cerca y una indicación de una frase |
| **Count** | El avatar cuenta en orden un tramo, a tres ritmos, con pausa. Muestra el número en grande |
| **Guess** | El avatar hace un número y la persona elige entre cuatro. 10 preguntas y resumen. No usa cámara |
| **Practice** | Con la cámara, del 1 al 9: la misma sesión manos libres de Practice letters |

- El título del número es la cifra, con su nombre debajo: **7** · *seven*.
- La foca, solo en resúmenes y vacíos, nunca junto al avatar ni sobre la cámara.

---

## 6. Tareas

"Listo cuando" se cumple completo o la tarea queda `PARCIAL`. Si dependes de una que quedó parcial, haz lo que se pueda con lo que hay y dilo.

### N01. Línea base, inventario de datos y videos

1. Ejecuta typecheck, unitarias, contraste, build y las E2E `letters`, `testdrive`, `a11y`, `routes`, `lookup`, `presentacion` y `practica`. Anota fallas y omitidas. Tres corridas de `perf.people.spec.ts`, con la mediana en `pn/rendimiento.json`.
2. Inventaria, sin abrir los conjuntos prohibidos: datos de entrenamiento y validación de M2, código y configuración con que se entrenó, fichas, y si el manifiesto define la "lectura especial" (R2). Rutas, licencias, personas por conjunto y cantidad de intentos.
3. Identifica los videos con `pn/registro/videos.tsv` y sus JSON: título, canal, duración, licencia declarada y qué números muestra cada uno, con tiempos. Completa la fila de `APROBACIONES.md`.
4. Lista qué prueba o herramienta asume el menú, la lista plana de Words o la portada actual.
5. Capturas de inicio, Words, Spelling y Settings en 1440×900, 1366×768 y 390×844, en `pn/registro/capturas/antes/`.

**Listo cuando:** `pn/INVENTARIO.md` permite empezar N02 y N07 sin volver a buscar.

### N02. Reconocimiento de palabras: medición y diagnóstico

1. Escribe en `DECISION_LOG.md` la regla de §4.1 con sus detalles, **antes** de medir.
2. `pnpm audit:words`: mide lo de hoy por el mismo camino del navegador (remuestreo, preprocesado en línea, segmentador, `sample96`, M2 y decisión), no con el clip ya recortado. Escribe un JSON versionable, sin puntos ni imágenes.
3. **Valida el banco** con errores a propósito: manos cambiadas, la mitad de los cuadros, inicio cortado y objetivo equivocado. Tiene que notarlos.
4. Separa los fallos por causa, con su peso: persona lejos o mal encuadrada, mano perdida, pocos cuadros, recorte mal hecho, regla de decisión, señas que se confunden y modelo.
5. Prueba R2 y R5. Si hay algo en `pn/uso/`, repite el diagnóstico con eso, aparte.

**Listo cuando:** `docs/audit/08_PALABRAS.md` dice cuánto se pierde en cada etapa, con intervalos, y ordena qué conviene atacar.

### N03. Reconocimiento de palabras: mejoras sin reentrenar

Empieza por lo que más pesa según N02. Candidatas:

1. **Mirar de cerca a la persona** (R1): recorte que siga hombros, cabeza y manos, con margen para que ninguna salga. Los puntos vuelven al cuadro entero antes del preprocesado. Un recorte que tiembla crea movimiento falso: suavízalo y pruébalo con una persona quieta. Necesita video: usa PopSign.
2. **La lectura especial** (R2), si el paquete la define.
3. **Decisión de verificación** (R4): comparar la seña pedida con sus rivales, sin aceptar más señas equivocadas.
4. **Inicio y fin de la seña:** cortes tempranos, manos que ya estaban arriba y repeticiones.
5. **Más cuadros:** qué frena a Holistic, y si conviene no dibujar el avatar durante el intento.
6. **Decir qué corregir.** Cuando falle por encuadre, distancia o una mano que no se ve, que la pantalla lo diga en vez de "try again".

Mide cada una sola y luego juntas. `asl-core` no cambia: lo nuevo va en `packages/vision` o en la app.

**Listo cuando:** cada candidata tiene su resultado en `08_PALABRAS.md`, también las descartadas; las adoptadas cumplen §4.1 en la mitad de comprobación y se apagan con un interruptor; y las pruebas doradas, `words.people` y `privacy.people` pasan.

### N04. Menú con engranaje e inicio con el estado del proyecto

§4.4 y §5. Todavía sin Numbers en el menú: N08 lo añade cuando la sección exista.

**Listo cuando:** Settings se abre con teclado, ratón y lector de pantalla; en 390 y 768 px nada se desborda; el estado sale de `roadmap.ts`; y la persona distingue de un vistazo qué puede usar hoy. Mira las capturas.

### N05. Words por categorías, con las preguntas primero

§4.2 y §5. Actualiza las E2E que asumían la lista plana y explica cada cambio.

**Listo cuando:** toda palabra visible tiene categoría; una E2E entra por una pregunta, por una categoría, por la búsqueda y por enlace directo, y vuelve con Atrás; la página inicial de Words no carga 1 916 elementos; y un repaso al azar de 100 palabras, hecho por un subagente que no vio la asignación, encuentra como máximo 5 mal puestas. Corrige las que encuentre.

### N06. Señas de las preguntas

1. Para WHO, WHEN, WHY, WHICH y HOW: mira el video y el avatar lado a lado, y di qué se ve mal. Una métrica no basta.
2. Busca una referencia mejor en lo que ya está en el disco (Lifeprint y Learn How to Sign). WHO necesita una con video.
3. Rehaz el clip con las herramientas que existen (`palabra_nueva.py`, `lotes.mjs`), con nombre nuevo y las reglas de D-I8-28 en adelante.
4. Busca WHOSE, HOW MANY y HOW MUCH. Si no hay video, no aparecen.
5. Comprueba si las cejas del avatar bajan en las preguntas cuando el video lo muestra. Si exige tocar `apps/web/src/avatar`, déjalo en `PENDIENTES.md`.

**Listo cuando:** cada pregunta tiene su lámina antes y después, mirada; las que mejoran están activas y medidas; y las que siguen fallando conservan su aviso, con la causa escrita. No aflojes un límite para quitar un aviso.

### N07. Señas de los números

1. Con los tiempos de N01, corta un tramo por número. Usa el mismo camino que las demás palabras y guarda lo derivado fuera de git.
2. Empieza por 0–20, sigue con las decenas y 100, después 21–29 y luego el resto hasta 99. Al final, 1 000 y 1 000 000.
3. Repite los 14 que hoy fallan, y revisa N2. Compara las referencias nuevas con las de hoy y quédate con la mejor.
4. Mira cada lámina: palma, pulgar, cantidad de dedos, movimiento y dirección. Un subagente que no sabe el número tiene que leerlo en el avatar; anota los que no.
5. Los números que ya están bien no cambian.

**Listo cuando:** `pn/NUMEROS.md` tiene una fila por número, con origen, estado, lámina mirada y qué falla; 0–20 y las decenas están o consta por qué no; y ningún número muestra otro.

### N08. Sección Numbers: aprender a contar

Learn, Count y Guess, de §5, y Numbers en el menú, entre Spelling y Words, y en el inicio.

- Count usa un solo reloj y avanza al terminar cada seña, no en medio.
- En Guess, las opciones falsas son números parecidos (6, 7, 8 y 9; 13 y 30). Solo entran números sin "Low accuracy".
- "My progress" muestra los aciertos de Guess. Se borran con lo demás y no salen por la red.

**Listo cuando:** una E2E (`pn_numeros.spec.ts`) aprende un número, cuenta del 1 al 10 y completa 10 preguntas; funciona con teclado, en celular, para zurdos y con "reducir movimiento"; y sin los archivos privados no se rompe.

### N09. Números con la cámara

1. Un clasificador pequeño del 1 al 9 sobre los 21 puntos, con ASL-HG. Antes, comprueba la licencia de la copia local y sus personas. **No uses P5 ni P10.** Valida dejando fuera una persona cada vez.
2. **La palma importa.** Quien aprende verá del 1 al 5 con la palma hacia sí, y la cámara verá el dorso. Mira cómo están hechas las fotos y mide las dos orientaciones por separado. Si una no se reconoce, la pantalla pide la otra o ese número queda fuera; no la des por buena.
3. Fija antes la meta: acierto ≥ 90 % por persona, y ningún número bajo 80 %. El que no llegue, no entra.
4. Pesos pequeños en git, con la atribución en `ASSETS.md`. M1 y la release no cambian.
5. La pestaña Practice usa la sesión de Practice letters: recuadro, mano abierta, sostén y resumen. **La mano abierta es también el 5:** cuando se pide el 5, no puede pausar ni empezar nada.

**Listo cuando:** una E2E completa del 1 al 9 con manos sintéticas, incluido el 5 sin pausar; una mano con otro número no da verde; y las prácticas de letras miden igual que antes.

### N10. Reconocimiento de palabras: modelo candidato

Solo si N02 dice que el modelo pesa. Si no, escribe por qué y termina: **no reentrenar es un resultado válido.**

1. Escribe antes el plan: qué confusiones ataca, la regla de §4.1, los datos con su licencia y las particiones por persona. Ninguna persona en dos partes.
2. Reproduce M2 con el código de N01. Si no llegas a sus cifras de validación, detente ahí y dilo.
3. Prueba, de a una: pérdida de cuadros y de manos, distancias y giros realistas, velocidad, y las 22 señas difíciles. Mismo tamaño y misma entrada que M2.
4. Tres semillas. Informa la media y la diferencia entre ellas, no la mejor.
5. Una sola tarea de GPU a la vez, sin detener ollama ni FirmLab. Si no hay memoria libre, reduce el lote o espera. Tope: 6 horas de cómputo en total. Una corrida larga guarda avances y se puede reanudar.
6. El candidato, en `/mnt/datos/asl-datset/derived/modelos-candidatos/`, con ficha, hashes, semilla y licencia. Nunca en `release/`. Paridad entre Python y el navegador.
7. `?m2=candidato` lo carga solo en desarrollo, con un aviso visible.

**Listo cuando:** `08_PALABRAS.md` compara M2 con el candidato según §4.1, y dice en una frase si conviene activarlo y cómo.

### N11. Validación e informe

1. Todas las pruebas, la E2E completa y el build, comparados con N01. Comprueba también `pnpm build:public`: ni los números ni las preguntas privadas aparecen ahí.
2. Un subagente con contexto limpio revisa el diff contra este documento: requisitos sin cumplir, afirmaciones sin evidencia y regresiones.
3. Repite las capturas en `pn/registro/capturas/despues/`, ábrelas y corrige lo que se vea mal.
4. Pon al día `roadmap.ts`, `README.md`, `CLAUDE.md` y `docs/INFORME_PLATAFORMA.md`.
5. Escribe `pn/INFORME.md`, que empieza con una página para la persona: qué cambió en cada uno de sus cinco puntos, las cifras antes y después con su intervalo, qué sigue mal, qué debe decidir, cómo volver atrás y la lista de §8 sin marcar.

**Listo cuando:** la persona puede decidir sin leer el código.

---

## 7. Reglas y trabajo sin supervisión

1. Rigen las de `CLAUDE.md`. Interfaz en inglés; documentación y commits en español. Rama `palabras-y-numeros`, commits que empiecen con el ID (`N05: …`). Sin `git push`.
2. **Honestidad con las cifras.** Una mejora que no cumple §4.1 no se anuncia como mejora. Un resultado negativo bien medido completa una tarea.
3. **No cambies** `packages/asl-core`, `packages/contracts`, `apps/web/src/avatar`, `/capture`, `/review`, `csp.ts`, `infra/`, `tools/avatars`, `aprobaciones.json`, `i8/`, `ml/`, la release ni los clips privados que ya existen. Lo nuevo lleva nombre nuevo. El ejecutor lo comprueba. Los índices de `private/i8/` sí cambian: el ejecutor guarda una copia antes de cada tarea en `pn/registro/indices/`.
4. Los estados salen de `pnpm audit:states`. Nadie escribe una VERDE a mano.
5. **Videos de números, Lifeprint y Learn How to Sign:** solo referencia local. Ni ellos ni nada derivado van a git, a un reporte versionado, a un sitio público o a un entrenamiento.
6. Si falta un video, sigue con los otros. **No uses cookies, cuentas ni trucos** para saltar un bloqueo de YouTube: anótalo en `PENDIENTES.md`, con el nombre del archivo que la persona puede poner en `videos/Numbers/`.
7. No descargues nada más. Si hace falta otro conjunto de datos, escribe en `PENDIENTES.md` cuál, con qué licencia y para qué.
8. `pn/uso/` son datos personales: no los copies a git ni a los reportes, y no muestres puntos ni imágenes. Solo cifras.
9. Una prueba que falla no se desactiva ni se le amplía el margen. Si busca algo que este documento cambia, actualízala y explica por qué.
10. Las E2E nuevas se llaman `pn_*.spec.ts`: el ejecutor las repite después de cada tarea.
11. **Si falta una decisión,** elige la opción reversible, anótala en `pn/PENDIENTES.md` con cómo revertirla, y sigue. Si se deniega un permiso, no busques otra vía: anótalo.
12. Tras tres intentos fallidos con el mismo enfoque, cámbialo o registra el bloqueo.
13. Cierra por PID los servidores y procesos que abras. Nada queda corriendo al terminar la sesión.

**Al terminar la tarea:**

1. Añade su entrada en `docs/audit/RUNBOOK_LOG.md`: resultado, cambios, evidencia (comando → resultado), pruebas, no cubierto y siguiente paso.
2. Escribe `pn/estado/<ID>.md`. La primera línea es exactamente `ESTADO: HECHA`, `ESTADO: PARCIAL` o `ESTADO: BLOQUEADA`.
3. Haz commit de todo. El árbol queda limpio.

`HECHA` exige evidencia de todos los puntos de "Listo cuando". Un `PARCIAL` honesto sirve; un `HECHA` falso rompe las tareas siguientes.

---

## 8. Lista para probar con la cámara

La hace la persona.

| # | Prueba | Debe pasar |
|---|---|---|
| 1 | Word practice, 3 sesiones, a tu distancia normal | Aciertas más que antes con las mismas señas |
| 2 | Hacer **otra** seña a propósito, 10 veces | No dice "correcto" |
| 3 | Alejarte dos pasos | Sigue reconociendo, o dice que te acerques |
| 4 | Engranaje, en el computador y en el celular | Lo encuentras sin buscar y abre Settings |
| 5 | Leer el inicio | Se entiende qué funciona, qué está en curso y qué viene |
| 6 | Words: las preguntas y tres categorías | Las palabras están donde las buscarías |
| 7 | Las 7 preguntas junto a su video | Se parecen; las que no, llevan aviso |
| 8 | Numbers → Learn, del 0 al 20, junto al video | Palma, pulgar y movimiento iguales |
| 9 | Numbers → Count, del 1 al 20 | Se puede seguir y repetir al mismo ritmo |
| 10 | Numbers → Guess | Las respuestas correctas lo son |
| 11 | Numbers → Practice, del 1 al 9, con la palma como enseña el avatar | Los reconoce; el 5 no pausa |
| 12 | Practice letters y Letter speed | Igual que antes |

Las pruebas 7 y 8 sirven más con una persona que domine ASL.

---

## 9. Ejecutor

Lo extrae el comando de §1. Tras cada tarea comprueba por su cuenta la rama, los archivos vetados, las huellas de lo privado y de los modelos, las pruebas unitarias, el contraste y las E2E principales. Claude Code no lo edita.

```bash
#!/usr/bin/env bash
# Palabras y números: ejecuta las tareas N01–N11 con Claude Code, sin supervisión. Una sesión nueva por tarea.
#   bash pn/ejecutar.sh              ejecuta o reanuda
#   bash pn/ejecutar.sh --revisar    comprueba los requisitos; no cambia nada
#   bash pn/ejecutar.sh --estado     muestra el avance
#   PN_REINTENTAR=1 bash pn/ejecutar.sh   repite las que quedaron parciales
# Variables: PN_HASTA=N03 · PN_HORAS=8 (máximo por intento) · PN_USD=20 (tope estimado por intento) · PN_MODELO · SIGNSEAL_MODELS_DIR
set -uo pipefail
cd "$(dirname "$0")/.." || exit 1
RAIZ="$(pwd)"; DOC=CLAUDE_SIGNSEAL_PALABRAS_Y_NUMEROS.md; RAMA=palabras-y-numeros
REG="$RAIZ/pn/registro"; EST="$RAIZ/pn/estado"
MODELO="${PN_MODELO:-claude-opus-5-6}"; HORAS="${PN_HORAS:-8}"
DATOS="${ASL_DATA_ROOT:-/mnt/datos/asl-datset}"; REL="${SIGNSEAL_MODELS_DIR:-$DATOS/release/modelos-v1.0.1}"
VIDEOS=(Y4stD_ypaAI hFCXyB6q2nU 6r8HDsBMk1E jjvzIgFNY9Q)   # números: los eligió la persona; solo referencia local
PY=/home/seven/asl/.venv/bin/python
PRIV=(apps/web/public/avatars/private apps/web/public/models)
# archivos de git que ninguna tarea puede cambiar
VETADOS='^(packages/asl-core/(src|test)/|packages/contracts/|apps/api/signseal_api/(config|contributions|db|main|review|review_cli)\.py|apps/web/public/avatars/|apps/web/src/avatar/|apps/web/src/routes/(capture|review)/|apps/web/csp\.ts|docs/audit/aprobaciones\.json|i8/|ml/|infra/|tools/avatars/)'
# id | esfuerzo | tipo (critica: si no queda HECHA, la serie se detiene) | título
TAREAS='N01|high|critica|Línea base, inventario de datos y videos
N02|xhigh|normal|Reconocimiento de palabras: medición y diagnóstico
N03|xhigh|normal|Reconocimiento de palabras: mejoras sin reentrenar
N04|high|normal|Menú con engranaje e inicio con el estado del proyecto
N05|high|normal|Words por categorías, con las preguntas primero
N06|xhigh|normal|Señas de las preguntas
N07|xhigh|normal|Señas de los números
N08|high|normal|Sección Numbers: aprender a contar
N09|xhigh|normal|Números con la cámara
N10|xhigh|normal|Reconocimiento de palabras: modelo candidato
N11|high|normal|Validación e informe'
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
sucio="$(git status --porcelain | grep -vE "^\?\? (pn/|$DOC)" || true)"
if [ -z "$sucio" ] || [ "$(git branch --show-current)" = "$RAMA" ]; then bien "git listo"; else falta "guardar tus cambios (git commit o git stash):"$'\n'"$sucio"; fi
git merge-base --is-ancestor eb33d76 HEAD 2>/dev/null && bien "código al día" || falta "la versión de main del 26 de diciembre (eb33d76): git switch main && git pull"
for p in 5173 8787; do (exec 3<>"/dev/tcp/127.0.0.1/$p") 2>/dev/null && falta "liberar el puerto $p: cierra tu servidor de Signseal"; done
ytdlp() { if command -v yt-dlp >/dev/null; then yt-dlp "$@"; else "$PY" -m yt_dlp "$@"; fi; }
video() { find -L "$DATOS/videos" "$DATOS/derived/learnhowtosign" -type f -name "*$1*" \( -name '*.mp4' -o -name '*.mkv' -o -name '*.webm' \) -print -quit 2>/dev/null | grep .; }
for v in "${VIDEOS[@]}"; do if video "$v" >/dev/null; then bien "video $v ya está"; else ytdlp --version >/dev/null 2>&1 && bien "video $v: se descargará" || echo "AVISO: falta el video $v y no hay yt-dlp; los números usarán lo que ya tienes"; fi; done
[ "$(df -Pk "$DATOS" | awk 'NR==2{print int($4/1048576)}')" -ge 20 ] && bien "espacio en disco" || falta "20 GB libres en $DATOS"
[ "$malo" = 1 ] && { echo; echo "Corrige lo anterior y vuelve a ejecutar."; exit 1; }
[ "${1:-}" = "--revisar" ] && { echo; echo "Todo listo."; exit 0; }
mkdir -p "$REG" "$EST"
exec 9>"$REG/.candado"; flock -n 9 || { echo "Ya hay una ejecución en curso."; exit 1; }
for s in i8:8 ml:7; do f="${s%:*}/registro/.candado"; [ -e "$f" ] || continue; eval "exec ${s#*:}<\"$f\""; flock -n "${s#*:}" || parar "la serie ${s%:*} está en curso; espera a que termine"; done

# ---------- preparación, una sola vez
if [ "$(git branch --show-current)" != "$RAMA" ]; then
  if git show-ref -q --verify "refs/heads/$RAMA"; then git switch -q "$RAMA"; else git switch -q -c "$RAMA"; fi || parar "no se pudo cambiar a la rama $RAMA"
fi
[ -f "$REG/base.commit" ] || git rev-parse HEAD > "$REG/base.commit"
printf 'registro/\nuso/\n' > pn/.gitignore; [ -f pn/PENDIENTES.md ] || printf '# Pendientes para la persona\n' > pn/PENDIENTES.md
git add "$DOC" pn && { git diff --cached --quiet || git commit -q -m "Palabras y números: instrucciones y ejecutor" || parar "no se pudo hacer el commit inicial"; }
if [ ! -f "$REG/videos.tsv" ]; then
  if ! grep -q "${VIDEOS[0]}" APROBACIONES.md; then
    printf '| %s | Palabras y números (referencia de los números) | Videos de YouTube `%s`, mp4 ≤720p, con info JSON y subtítulos | https://www.youtube.com/watch?v=%s y los otros tres | — | Sin licencia comprobada: se tratan como todos los derechos reservados. Fuera de la lista: **pedido explícito de la persona** (2026-12-26), mismo trato que Lifeprint: solo referencia local; ni los videos ni lo derivado van a git, a un sitio público o a entrenamiento | — | `%s/videos/Numbers/` | Ver `pn/estado/N01.md` |\n' "$(date '+%F %H:%M')" "${VIDEOS[*]}" "${VIDEOS[0]}" "$DATOS" >> APROBACIONES.md
    git add APROBACIONES.md && git commit -q -m "Registro de los videos de números" || parar "no se pudo registrar la descarga"
  fi
  mkdir -p "$DATOS/videos/Numbers"; : > "$REG/videos.tmp"
  for v in "${VIDEOS[@]}"; do
    f="$(video "$v")" || { decir "Descargando el video $v…"; ytdlp --no-playlist --restrict-filenames --write-info-json --write-subs --write-auto-subs --sub-langs en -S 'res:720,vcodec:h264' --merge-output-format mp4 -o "$DATOS/videos/Numbers/%(upload_date)s - %(title)s [%(id)s].%(ext)s" "https://www.youtube.com/watch?v=$v" >> "$REG/videos.log" 2>&1; f="$(video "$v")"; } || decir "No se pudo descargar $v (ver pn/registro/videos.log); sigo sin él"
    printf '%s\t%s\n' "$v" "${f:-NO DISPONIBLE}" >> "$REG/videos.tmp"
  done; mv "$REG/videos.tmp" "$REG/videos.tsv"
fi
huellas() { for d in "${PRIV[@]}"; do [ -e "$d" ] && find -L "$d" -type f ! -path '*/private/i8/*.json' -print0 | sort -z | xargs -0r sha256sum; done; return 0; }   # los índices de private/i8 sí cambian: se respaldan antes de cada tarea
if [ ! -f "$REG/privados.sha256" ]; then
  decir "Calculando huellas de los archivos privados y los modelos…"
  huellas > "$REG/p.tmp"
  (cd "$REL" && find -L . -type f -print0 | sort -z | xargs -0r sha256sum) > "$REG/modelos.sha256"; mv "$REG/p.tmp" "$REG/privados.sha256"
fi
R="/$RAIZ"
cat > "$REG/permisos.json" <<J
{ "permissions": { "deny": [
  "Bash(git push *)", "Bash(git remote add *)", "Bash(git remote set-url *)", "Bash(git reset --hard *)", "Bash(git clean *)",
  "Bash(pnpm up)", "Bash(pnpm update *)", "Bash(sudo *)", "Edit(/$DATOS/release/**)", "Edit(/$DATOS/videos/**)",
  "Edit($R/apps/web/public/avatars/private/lifeprint/**)", "Edit($R/apps/web/public/avatars/private/lhts/**)", "Edit($R/apps/web/public/avatars/private/letras/**)", "Edit($R/apps/web/public/models/**)", "Edit($R/packages/asl-core/**)",
  "Edit($R/$DOC)", "Edit($R/pn/ejecutar.sh)", "Edit($R/pn/registro/*.sha256)", "Edit($R/i8/**)", "Edit($R/ml/**)"
] } }
J

# ---------- comprobación propia: no depende de lo que diga Claude
unitarias() { pnpm typecheck && pnpm -r test && pnpm contrast; }
e2e() { local f=(letters testdrive a11y routes lookup presentacion practica); compgen -G "apps/web/e2e/pn_*.spec.ts" >/dev/null && f+=(pn_); pnpm --filter @signseal/web e2e "${f[@]}" --project=ui; }
pasa() { "$1" >> "$2" 2>&1 < /dev/null || { echo "--- segundo intento de $1" >> "$2"; "$1" >> "$2" 2>&1 < /dev/null; }; }
for k in unitarias e2e; do
  [ -f "$REG/base.$k" ] && continue
  decir "Línea base: $k…"; if pasa $k "$REG/base-$k.log"; then echo ok; else echo falla; fi > "$REG/base.$k"; decir "Línea base: $k $(cat "$REG/base.$k")"
done
comprobar() { # $1 = registro
  : > "$1"; local mal=0 v
  [ ! -s "$REG/privados.sha256" ] || sha256sum --quiet -c "$REG/privados.sha256" >> "$1" 2>&1 || parar "cambió o falta un archivo privado que ya existía (ver $1)"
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
  local esperas=0 rc r extra=(); [ -n "${PN_USD:-}" ] && extra=(--max-budget-usd "$PN_USD")
  while :; do
    CLAUDE_CODE_RETRY_WATCHDOG=1 BASH_DEFAULT_TIMEOUT_MS=600000 BASH_MAX_TIMEOUT_MS=3600000 \
      timeout --signal=INT --kill-after=120 "${HORAS}h" \
      claude -p "$4" --model "$MODELO" --effort "$2" --permission-mode auto --permission-prompts none \
        --settings "$REG/permisos.json" --output-format json "${extra[@]}" > "$3" 2> "${3%.json}.err" < /dev/null 7<&- 8<&- 9>&-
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
         decir "$1: error temporal (${r#*$'\t'}); reintento en ${PN_ESPERA:-900} s"; sleep "${PN_ESPERA:-900}" ;;
    esac
  done
}

# ---------- serie
decir "Inicio con $MODELO"
while IFS='|' read -r -u 3 id esfuerzo tipo titulo; do
  [[ -n "${PN_HASTA:-}" && "$id" > "$PN_HASTA" ]] && continue
  [ -f "$REG/$id.ok" ] && continue
  [ -f "$REG/$id.incompleta" ] && [ -z "${PN_REINTENTAR:-}" ] && continue
  buena=0; ok=0; e=""
  for intento in 1 2; do
    decir "$id intento $intento: $titulo"
    [ -d "$REG/indices/$id" ] || { mkdir -p "$REG/indices/$id"; [ -d apps/web/public/avatars/private/i8 ] && (cd apps/web/public/avatars/private/i8 && find . -name '*.json' -exec cp --parents {} "$REG/indices/$id/" \;); }
    previo=""; [ -f "$REG/$id-comprobacion.log" ] && previo="La comprobación del intento anterior falló o quedó incompleta. Últimas líneas:
$(tail -n 40 "$REG/$id-comprobacion.log")"
    llamar "$id" "$esfuerzo" "$REG/$id-$intento.json" "Trabajas sin supervisión. Lee CLAUDE.md y $DOC. Haz solo la tarea $id ($titulo) de su §6, de principio a fin, cumpliendo §7. Termina escribiendo pn/estado/$id.md con su primera línea ESTADO y haciendo commit.
$previo" || true
    e="$(estado "$id")"; decir "$id: comprobando…"
    if comprobar "$REG/$id-comprobacion.log"; then ok=1; else ok=0; decir "$id: la comprobación encontró problemas (pn/registro/$id-comprobacion.log)"; fi
    if [ $ok = 1 ] && [ "$e" = HECHA ]; then buena=1; break; fi
    [ $ok = 1 ] && [ "$e" = BLOQUEADA ] && break
    [ $ok = 1 ] && echo "Estado declarado: ${e:-ninguno}. Completa lo que falta según pn/estado/$id.md." >> "$REG/$id-comprobacion.log"
  done
  if [ $buena = 1 ]; then huellas > "$REG/p.tmp" && mv "$REG/p.tmp" "$REG/privados.sha256"; touch "$REG/$id.ok"; decir "$id: HECHA"; continue; fi
  [ $ok = 1 ] || parar "$id dejó el repo sin pasar la comprobación. Para reanudar, vuelve a ejecutar este script."
  [ "$tipo" = critica ] && parar "$id es imprescindible y quedó ${e:-sin estado}. Lee pn/estado/$id.md"
  touch "$REG/$id.incompleta"; decir "$id: ${e:-SIN ESTADO}; sigo con la siguiente"
done 3<<< "$TAREAS"
decir "Fin de la serie. Lee pn/INFORME.md y pn/PENDIENTES.md"
avance
# FIN ejecutar.sh
```
