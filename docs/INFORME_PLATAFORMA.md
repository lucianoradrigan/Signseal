# Informe de la plataforma SignSeal

27 de diciembre de 2026 · rama `palabras-y-numeros`, con las tareas N01 a N11 · se ve con `pnpm dev`; **`https://localhost` sigue con la versión del 26 de diciembre** · Qué cambió en esta serie: `pn/INFORME.md`

## 1. En resumen

SignSeal es una web para aprender lengua de señas americana (ASL). Un avatar 3D muestra letras, números y palabras, y la cámara revisa cómo las haces. Todo el reconocimiento ocurre en el navegador: al practicar no se envía video ni puntos de la mano.

| Parte | Estado | Lo más importante |
|---|---|---|
| Página y prácticas | Funciona | Falta más prueba con cámaras y personas reales |
| Reconocimiento de letras | Bueno | 24 letras; J y Z se muestran, pero no se revisan |
| Reconocimiento de números | Nuevo, sin probar con una webcam | Del 2 al 9, con la palma hacia la cámara. El 1 no llegó a la meta |
| Reconocimiento de palabras | Aceptable para practicar, y mejor que antes en validación | 205 señas, solo en laptop y para uso no comercial |
| Avatar: letras | Sin fallas en las mediciones | Nadie que domine ASL las ha aprobado |
| Avatar: números | Sin fallas en las mediciones | 0 a 100, 1 000 y 1 000 000. Nadie que domine ASL los ha revisado |
| Avatar: palabras | **Lo más débil** | 1 015 de 1 986 (51 %) llevan aviso de poca precisión |
| Privacidad | Buena | Lo privado queda bloqueado en la red, en las pruebas hechas desde este equipo |
| Publicación | No está lista | Faltan la revisión de una persona que domine ASL, resolver las licencias y un servidor |

**Conclusión:** sirve para practicar letras, empezar con los números y mostrar el proyecto en este equipo. Todavía no conviene presentarla como fuente confiable de señas. Lo que más valor agrega ahora no es más código, sino que una persona que domine ASL revise las señas.

## 2. Qué puede hacer una persona

| Sección | Qué ofrece |
|---|---|
| **Inicio y bienvenida** | Entrada a todo, y qué funciona hoy, qué está en curso y qué viene. La bienvenida pregunta la mano dominante y prueba la cámara |
| **Spelling → Alphabet** | El avatar deletrea de la A a la Z, de 1 a 4 letras por segundo |
| **Spelling → Words** | Deletrea 20 palabras de ejemplo o la que escribas |
| **Practice letters** | 10 letras seguidas sin tocar el mouse. Hay que sostener cada una; las falladas vuelven una vez |
| **Letter speed** | 5 letras contra el reloj, comparadas con tu tiempo habitual |
| **Practice words** | Deletrear 5 palabras, a tu ritmo o con metrónomo |
| **Numbers** | Learn (0 a 100, 1 000 y 1 000 000), Count (cuenta contigo a tres ritmos), Guess (adivinar el número) y Practice (la cámara revisa del 2 al 9) |
| **Words** | Diccionario de 1 986 palabras: primero nueve preguntas, luego 23 categorías, y búsqueda. Con la mano de cerca desde cinco vistas |
| **Word practice** | 5 señas seguidas frente a la cámara, de un vocabulario de 205 |
| **Sentences y Look up** | Escribes en inglés y el avatar lo muestra palabra por palabra. **No es gramática de ASL**; las oraciones están pendientes |
| **My progress** | Aciertos y tiempos, guardados solo en el equipo |
| **Settings** (el engranaje) | Mano, espejo, descargas, registro de uso y borrado de datos |
| **Labs** (beta) | Reconocimiento libre de una seña o un deletreo |
| **`/review`** | Una persona aprueba o corrige señas. Requiere clave y solo funciona en este equipo |
| **`/capture`** | Grabación para investigación, con clave y consentimiento. Es lo único que puede enviar datos de la cámara |

En un celular se puede practicar letras y números; las palabras piden laptop.

## 3. Reconocimiento con la cámara

Primero, MediaPipe ubica la mano y el cuerpo. Después, un modelo propio decide qué letra o seña es.

| Modelo | Para qué | Resultado medido | Uso comercial |
|---|---|---|---|
| **M1**, letras | 24 letras quietas | 91 % y 79 % de acierto en dos conjuntos de prueba. Más difíciles de sostener: P, O, Q, N y S | Permitido |
| **M2**, palabras | 205 señas | Acierta a la primera entre 57 % y 82 %, según el conjunto | **No** |
| **Números** | Del 2 al 9 | De 97,9 % a 100 % por número, en fotos de 8 personas. El 1 dio 77,5 % y no se pide | Permitido |
| **Único**, Labs | Letra o seña libre | Entre 58 % y 82 % en señas | **No** |
| **CTC**, Labs | Deletreo libre | 38 % de palabras exactas; se salta letras cuando es rápido | **No** |

- Las de M1, M2, Único y CTC salen de sus fichas, no de tu cámara. Esos conjuntos ya se usaron una vez y no queda ninguno nuevo para medir.
- En la práctica se sabe qué seña se pide, y eso es más fácil que reconocer cualquiera.
- 22 de las 205 señas aciertan cerca del 34 %: las que tienen manos distintas o una mano sobre la otra.
- **Word practice reconoce más con el mismo M2:** a 15 cuadros por segundo pasa de 50,2 a 63,4 % (+13,2 puntos [9,9 a 17,9]), en 2 personas de validación ya usadas al ajustar el modelo. Es una cifra optimista: nadie la ha medido frente a una webcam (`docs/audit/08_PALABRAS.md`).
- **Se entrenó otro modelo de palabras y no se activó:** sube 1,4 puntos, pero incumple dos reglas fijadas antes de medir.
- **Mejora de las letras (26 de diciembre):** el detector mira de cerca el recuadro. Con fotos de manos lejanas, el acierto subió de 5 % a 95 %; con manos a distancia media, de 72 % a 98 %. Son casi todas personas con las que se entrenó M1: sirve para comparar, no para prometer ese número.
- **P y O:** de frente, el detector no las lee bien. La guía ahora las muestra giradas. Falta confirmarlo con más manos reales.

## 4. Avatar y calidad de las señas

Hay dos personajes, Woman y Man, hechos para SignSeal. Cada seña lleva un estado visible.

| | Total | "Not reviewed yet" | "Low accuracy" | Se deletrean | Aprobadas por una persona |
|---|---|---|---|---|---|
| Letras | 26 | 26 | 0 | — | **0** |
| Palabras, con los números | 1 986 | 940 | 1 015 | 31 | **0** |

**"Not reviewed yet" no significa correcta:** solo que ninguna medida automática falló.

Los avisos que más se repiten en palabras (una misma puede tener varios):

| Motivo | Palabras |
|---|---|
| El recorrido de la mano tiene un tamaño distinto al del video | 616 |
| Forma de la mano o de los dedos | 161 |
| Un salto brusco en un cuadro | 132 |
| Se ve distinta al compararla a ciegas | 87 |
| Debería tocar la cara y no la toca | 81 |
| Temblor | 74 |

El primer motivo es, por lejos, el mayor. Antes de corregir cientos de clips, conviene que una persona mire unas pocas de esas palabras y diga si la diferencia importa o si la medida es demasiado estricta.

**Avance desde el 23 de diciembre:** las letras sin fallas pasaron de 4 a 26, y las palabras sin fallas en las mediciones principales, en Woman, de 443 a 1 526. Esa cuenta no incluye la comprobación aparte, más exigente, que explica buena parte de los avisos.

**Preguntas y números:** ninguna de las nueve preguntas lleva aviso, ni ningún número. Eso no dice que se vean bien: nadie que domine ASL las ha revisado. WHO, WHAT, WHERE y WHEN se rehicieron con un video que eligió la persona (D-WH-01). Las cejas bajan al preguntar, pero poco.

## 5. Diseño y facilidad de uso

**Bien resuelto:**
- Las prácticas se hacen sin mouse: empiezan con la mano abierta, la barra espaciadora o un botón.
- El verde aparece solo cuando aciertas, y cada estado cambia también de ícono y de texto.
- Los contrastes de color revisados cumplen el nivel AA, y las pruebas automáticas de accesibilidad pasan.
- Desde hoy: portada nueva, controles simples con "More controls" y aviso de versión nueva.

**Por mejorar:**
- "Adjust box" aparece dos veces mientras se pregunta si la mano cabe.
- En el celular, el inicio es más largo que antes, por las tres listas de estado; Spelling también es largo.
- "Sentences" sigue en el menú, aunque está pendiente. En el inicio ya no tiene tarjeta.
- La página está solo en inglés.
- No se ha probado con un lector de pantalla real.

## 6. Cómo está construida

| Pieza | Con qué | Tarea |
|---|---|---|
| Página (`apps/web`) | React, TypeScript y Vite | Pantallas, avatar 3D y prácticas |
| Visión (`packages/vision`) | MediaPipe y ONNX Runtime | Cámara, descarga verificada de modelos y reconocimiento |
| Lógica ASL (`packages/asl-core`) | TypeScript | Decisiones y movimiento del avatar |
| Servidor (`apps/api`) | FastAPI y SQLite | Datos del léxico, revisión de señas y grabaciones con permiso |
| Entrega (`infra`) | Docker y Caddy | Sirve `https://localhost` |
| Medición (`tools/audit`) | Node y Python | Compara el avatar con los videos de referencia |

Son unas 24 000 líneas de código de la aplicación, 4 400 de pruebas en el navegador y 11 000 de herramientas.

**Descargas la primera vez:** letras, 12 MB; palabras, 21 MB más, que se piden con permiso. Después quedan en el equipo.

**Rendimiento medido:**
- **Avatar:** 60 cuadros por segundo con la tarjeta gráfica de este equipo (RTX 5060 Ti).
- **Práctica sin tarjeta gráfica, el peor caso:** 23 cuadros por segundo en letras y 14 en señas (antes de esta serie, 8 o 9). Esa mejora pide un procesador de 8 hilos o más; en un equipo sencillo, Word practice puede sentirse lenta.
- **Memoria:** estable después de 30 señas seguidas.

## 7. Privacidad y seguridad

- La práctica no sube video, imágenes ni puntos de la mano.
- El progreso y los tiempos se guardan solo en el navegador y se pueden borrar.
- El registro de uso está apagado; los puntos de la cara y del cuerpo requieren un segundo permiso.
- La página no carga nada de otros sitios, y cada modelo se verifica antes de usarse.
- El 27 de diciembre se comprobaron 474 peticiones: ninguna entregó por la red lo que es privado.
- **Pendiente:** probar el acceso por red (`--lan`) desde un teléfono. Hasta entonces, no usarlo.
- **Pendiente:** el consentimiento de `/capture` es un borrador sin revisión legal.

## 8. Pruebas

| Prueba | Resultado |
|---|---|
| Código (web, visión y lógica ASL) | 1 441 pasan y 3 se omiten |
| Navegador, suite completa del 27 de diciembre | 505 pasan, ninguna falla y 3 se omiten a propósito |
| Rendimiento en el navegador | 9 de 9 |
| Servidor y analizador | 131 y 5 pasan |

**Lo que las pruebas no cubren:** casi todas usan manos sintéticas. De las 17 comprobaciones con cámara de `ml/INFORME.md` y las 12 de `pn/INFORME.md`, ninguna está marcada como hecha, aunque ya probaste algunas prácticas.

## 9. Riesgos

| Riesgo | Gravedad | Qué hacer |
|---|---|---|
| Alguien aprende una seña equivocada | **Alta** | Revisión de una persona que domine ASL; mantener los avisos |
| Material con derechos reservados (Lifeprint, Learn How to Sign y el video del alfabeto) | **Alta si se publica** | Publicar solo con `pnpm build:public`, que no lo incluye |
| Las palabras usan datos no comerciales | **Alta si se vende** | Apagarlas, o conseguir otros datos o permiso |
| El repositorio no tiene archivo de licencia | Media | Decidir la licencia |
| La rama `palabras-y-numeros` está solo en este equipo, sin push | Media | Autorizar el push |
| No hay copia en un disco externo. Avatares y señas tienen una del 25 de diciembre en el segundo disco de este equipo; los 16 GB de puntos de los videos, ninguna registrada | Media | Conectar un disco externo y copiar |
| Word practice va lenta sin tarjeta gráfica | Media | Medir en una laptop común |

La versión para publicar muestra los avatares públicos y las señas del diccionario público, sin números y con solo tres de las nueve preguntas: **no se verá igual que la de este equipo.**

## 10. Qué recomiendo, en orden

1. **Prueba con tu cámara** las 12 comprobaciones de `pn/INFORME.md` y las 17 de `ml/INFORME.md`, empezando por Word practice.
2. **Prueba piloto con una persona que domine ASL:** 26 letras, las preguntas y los números dudosos en `/review` (guía en `docs/GUIA_SUPERVISION.md`).
3. **Con esa opinión, decidir** qué hacer con las 616 palabras del recorrido, empezando por las más comunes.
4. **Guardar el trabajo:** push de la rama y copia en un disco externo.
5. **Medir en una laptop común** y en un celular.
6. **Decidir el destino:** uso personal, demostración pública gratuita o producto. De eso dependen las licencias, las palabras y el servidor.
7. **Después:** español en la página y, más adelante, oraciones.

## De dónde salen los números

- **Señas:** `docs/audit/FIDELIDAD.md`, `docs/MEJORAS_I8.md` y `docs/audit/aprobaciones.json`.
- **Palabras y números con la cámara:** `docs/audit/08_PALABRAS.md` y `docs/audit/09_NUMEROS_CAMARA.md`.
- **Modelos:** fichas de `modelos-v1.0.1`; las mejoras del detector, D-ML-15 y D-ML-16 en `docs/audit/DECISION_LOG.md`.
- **Rendimiento:** `docs/audit/fluidez_gpu_t16.json`, `docs/audit/memoria_5.json`, `pn/rendimiento_n11.json` y `docs/descarga_medida.json`.
- **Pruebas:** `docs/audit/RUNBOOK_LOG.md`, `pn/INFORME.md` y `ml/INFORME.md`.
