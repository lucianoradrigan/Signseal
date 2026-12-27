# Pendientes para la persona

Nada de esto detiene la serie. Entre paréntesis, la tarea que lo anotó.

## Qué puedes aportar

- **15 minutos con tu cámara, lo que más ayuda** (N01). `pn/uso/` está vacío. Enciende el registro de uso en Settings, con la casilla de los puntos; haz 4 o 5 sesiones de Word practice y deja el zip en `pn/uso/`. Sin eso, nadie sabrá si las palabras mejoran contigo: para medir solo hay 4 personas, y ya se usaron al ajustar el modelo. **N02 añade dos motivos:** no se sabe con qué frecuencia tus manos salen del cuadro (cuando pasa, se pierden hasta 28 puntos de acierto) ni a cuántos cuadros por segundo va tu computador (de 30 a 8 se pierden 12).
- **Un video de WHOSE** (N01). N06 volvió a buscar en Lifeprint y Learn How to Sign y no hay ninguno; sin él, esa pregunta no aparece.
- **Mirar las siete preguntas nuevas** (N06). Ninguna medida dice si una seña está bien, y las miré yo, que no domino ASL. Ábrelas en Words y pulsa "Reference video", que está en "More controls"; o pídeselo a alguien que domine ASL.
- **Mirar los números, empezando por 13, 66, 77, 88, 99 y 0** (N07). Son los más dudosos: el 13 lo confundió uno de tres lectores, y los cuatro dobles se parecen a 16, 17, 18 y 19. La tabla completa está en `pn/NUMEROS.md`. Como con las preguntas, lo ideal es alguien que domine ASL.

- **Mirar las indicaciones de Numbers** (N08). Cada número dice en qué fijarse ("Turn the palm out and touch your thumb to your ring finger"). Las escribí mirando los clips activos, y no domino ASL. Se corrigen en `HINTS` y `hintOf`, en `apps/web/src/lib/numbers.ts`.
- **Tu mano haciendo el 1, con el pulgar de las dos maneras** (N09). La cámara no pide el 1 porque falla con quien deja el pulgar al lado del índice, y no sobre los dedos. Con más recetas no se arregla: hacen falta manos nuevas. Sirven fotos o videos cortos tuyos y de dos o tres personas más, con su permiso.
- **Los números del 1 al 5 con la palma hacia ti, como se cuenta de verdad** (N09). Las fotos que hay solo muestran la palma, así que no sé si la cámara reconocería el dorso y la práctica pide girar la mano. Las mismas grabaciones, hechas de los dos lados, servirían para medirlo.
- **Probar Practice en Numbers** (N09): `/numbers/practice`, un par de sesiones. Las cifras salen de fotos de 8 personas, no de una webcam.

## Qué debes confirmar

- **Licencia de asl-signs** (N01). La copia local dice CC BY 4.0, con el aviso de confirmarla en las reglas de Kaggle, que piden iniciar sesión: https://www.kaggle.com/competitions/asl-signs/rules. Importa sobre todo si algún día se publica un modelo reentrenado (N10).
  **N10 ya hizo ese modelo** y no está activo ni publicado. Aunque se confirme, seguiría sin ser de uso comercial, por las etiquetas de ASL-LEX.

## Decisiones tomadas en tu lugar, y cómo cambiarlas

- **Los tiempos de cada número no están en git** (N01, D-PN-11), porque salen de videos con derechos reservados. Para cambiarlo, copia `/mnt/datos/asl-datset/derived/numeros/fuentes.json` a `pn/`.
- **La muestra `test` de PopSign no decide nada** (N01, D-PN-12). Para usarla también, edita D-PN-12 en `docs/audit/DECISION_LOG.md` antes de N02.
- **Los clips de menos de 0,5 s se informan aparte** (N02, D-PN-13.21). Es una decisión tomada después de ver los resultados. La cifra principal sigue siendo con todos, y N03 debe mejorar en las dos cuentas. Para quitarla, borra el punto 21 antes de N03.
- **Word practice reconoce distinto desde N03** (D-PN-14). Para comparar, abre `/practice/words?palabras=antes`: apaga todo y se recuerda en la pestaña; con `?palabras=ahora` vuelve. Para dejarlo apagado siempre, pon `WORDS_BEFORE`, `lanes: 1` y `advice: false` en la última línea de `apps/web/src/lib/wordTuning.ts`.
- **La regla de aceptar más quedó fuera por 0,05 puntos** (N03, D-PN-14.21). Daría 3 puntos más de acierto, y la app aceptaría una seña parecida el 2,4 % de las veces en vez del 1,9 % (antes de N03, 1,3 %). El límite era tuyo (§4.1: 1 punto) y no lo moví. Si prefieres aceptar más, dilo y se añade: es una línea.
- **Dos procesos de visión en equipos con 8 núcleos o más** (N03). Dan entre 46 y 71 % más cuadros por segundo y usan 140 a 200 MB más. Si tu computador se calienta o va lento, cambia `lanes()` por `1` en ese mismo archivo.
- **El inicio ya no tiene la tarjeta con My progress, Test drive y Labs** (N04, D-PN-15). Las tres están en "Available now". Lo que dice cada columna se cambia en `apps/web/src/lib/roadmap.ts`.
- **En qué categoría está cada palabra** (N05, D-PN-16). Si buscas una donde no está, cámbiala en `apps/web/src/lib/categories.json`: la primera categoría es la principal y puede llevar tres.
- **Words ya no se abre en WHAT ni muestra las 1 916 palabras seguidas** (N05). Se llega por una pregunta, una categoría o la búsqueda. No hay botón para verlas todas; si lo quieres, dilo.
- **Cuatro preguntas cambiaron de video aunque una regla anterior las dejaba fijas** (N06, D-PN-17.8). WHEN era de un grupo de control; WHICH, HOW y WHY habían vuelto a su clip anterior por P-25. Para deshacer cualquiera, quítala de `palabras` en `apps/web/public/avatars/private/i8/activos.json`; los clips anteriores siguen ahí. Los pasos completos están en D-PN-17.21.
- **HOW MUCH se ve igual que HOW MANY** (N06). La tarjeta lo dice. Hay otra versión, de una mano, que se distingue mejor, pero el avatar la hace mal: suma 3 fallas.
- **Ocho números cambiaron aunque ya no tenían aviso** (N07, D-PN-18, puntos 7, 15, 20 y 26). 7, 8 y 100 se leían como otro número en el avatar; 55 incluía la palabra CHILDREN; 22, 26, 70 y 90 empezaban con el final de una repetición: se veía 0 y luego 70. También cambiaron 6, 9, 10, 17 y 20, fijos por P-25 como el 8, porque la tarea pedía rehacerlos.
- **1 000 000 es ahora `one million`, con el 1 delante** (N07). `million` sigue en Words como palabra. Si prefieres una sola, dilo.
- **Los números salen de dos docentes:** 35 de Learn How to Sign y 68 de AASD, una escuela para sordos (N07). La mayoría de los que faltaban solo están en el video de AASD. Al pasar de uno a otro puede cambiar un poco la altura o la velocidad.
- **Para deshacer un número,** los pasos exactos están en D-PN-18.28 (N07).
- **Numbers tiene un grupo más de los que pediste: 31–99** (N08, D-PN-19.4). N07 dejó también esos números. Para quitarlo, borra la línea `31-99` de `GROUPS` en `apps/web/src/lib/numbers.ts`. Guess con todos los números los seguiría preguntando: para quitarlos también de ahí, borra `all` de `LEVELS`.
- **Count no es un metrónomo** (N08, D-PN-19.5). Cada seña dura lo suyo, de 0,8 a 4,1 s, y luego se sostiene: 1,5 s en Slow, 0,8 en Medium y 0,25 en Fast. Se cambia en `PACES`, en ese mismo archivo.
- **Guess tiene tres tamaños: 0–10, 0–20 y todos** (N08). Empieza en 0–10. Se cambia en `LEVELS`.
- **En Guess no hay "Reference video"** (N08): los videos llevan el número escrito. Está en Learn y en Count.
- **La cámara revisa del 2 al 9; el 1 quedó fuera** (N09, D-PN-20.16). Acertó el 77,5 % y la meta era 80. No la moví, ni usé otra versión del modelo que daba 80,6 %: sería escoger la cifra. Si prefieres pedirlo igual, cambia `CHECKED_NUMBERS` a `NUMBERS9` en `packages/vision/src/numbers.ts`, y los textos que dicen "2 to 9"; a algunas personas nunca se lo dará por bueno.
- **Todos los números se piden con la palma hacia la cámara** (N09), también del 1 al 5, que al contar llevan la palma hacia quien seña. La pantalla lo explica y enseña la mano girada. Si lo ves confuso para aprender, dímelo: la alternativa es quitar del 2 al 5 hasta tener dorsos.
- **Cuando se pide el 5, la mano abierta no pausa** (N09, D-PN-20.9 a 11): se pausa con el botón o la barra espaciadora. El 5 nunca abre la sesión, salvo que lo elijas.
- **La práctica de números no queda en el registro de uso de Settings** (N09). Su formato no admite ese modo y está en `packages/contracts`, que esta serie no toca. Los tiempos sí se ven en "My progress".
- **En el sitio público, Numbers dice que no está en esa versión** (N08). Todos los clips vienen de videos con derechos reservados y no se publican.

- **El modelo candidato de palabras no se activó** (N10, D-PN-21). Acierta 1,4 puntos más, pero una seña pierde 24 y PopSign baja 6,4, y los límites eran 15 y 1. **Qué decidir antes de otro intento:** si esas dos reglas deben compararse con un solo archivo o con varias semillas de M2. Entre dos M2 iguales ya hay señas que pierden 21 puntos, y en PopSign el M2 de hoy es el mejor de cinco. Para probarlo tú: `pnpm dev` y `/practice/words?m2=candidato`; no guarda esos intentos.
- **Personas nuevas para medir** (N10). Las 4 de validación ya se han mirado en cuatro ocasiones. Otro modelo elegido con ellas diría cada vez menos.

- **Antes del push: los minutos de los videos en `pn/INVENTARIO.md`** (N11). El repositorio es público, y §3.1 y §4 dicen en qué segundos sale cada tema en los videos con derechos reservados. No son los cortes usados, ni hay imágenes ni puntos, pero D-PN-11 pedía dejar fuera de git los de cada número. Si prefieres que no se publiquen, hay que quitarlos también de la historia de la rama: dímelo antes de autorizar el push.
- **WHO perdió el botón "Practice this sign" en Words** (N11). Desde N06 su seña sale de un video, y esas palabras nunca lo han tenido. La cámara sí reconoce WHO: se llega por Word practice. Si quieres el botón en todas las que la cámara conoce, dímelo.

## Por resolver

- **Las cejas del avatar no bajan en las preguntas** (N06). En los videos sí bajan, sobre todo en HOW MANY. El programa toma como reposo la expresión media de cada clip, y en una pregunta esa expresión ya es el ceño bajo. Está en `faceBaseline()`, de `packages/asl-core`, que esta serie no puede tocar.
  **Propuesta:** usar un reposo por persona, sacado de varios videos suyos, y medir de nuevo las 2 021 palabras, porque puede cambiar la cara en todas. Dime si lo autorizas. Mientras tanto, Words avisa de que las cejas casi no se mueven.
- **WHEN conserva "Low accuracy"** (N06). Los índices ya se tocan, y antes quedaban a 4 cm. Lo que falla es el tamaño del recorrido de la mano: un 31 % más grande que en el video en Woman y un 41 % más chico en Man. Probé 17 variantes y ninguna cumple las dos cosas. En Woman, las que dejan bien el recorrido separan las manos; en Man, ninguna lo deja bien. No sé todavía qué lo corregiría.
- **Cuando se actualice `https://localhost`, 68 números no tendrán "Reference video"** (N07). La seña sí se verá; falta el video al lado, porque Docker no monta la carpeta del video de AASD. Se arregla en `infra/`, que esta serie no puede tocar. Con `pnpm dev` funciona. Dime si autorizas ese cambio.

## Para tener en cuenta

- **Rehacer las siete preguntas con tus ocho videos** va después de esta serie, como pediste (N11). El inicio ya lo anuncia en "Planned".

- **Para que Word practice te entienda mejor** (N02): deja los dos hombros y espacio debajo de las manos dentro del cuadro. Desde N03 la app avisa si no es así. Estar algo lejos importa mucho menos.
- **Otro proyecto ocupaba el procesador durante las medidas de rendimiento** (N01). Las letras dieron 13 cuadros por segundo; el informe anterior dio 24. El código es el mismo y la carga es la causa probable, sin comprobar. Si la máquina está libre, las cifras de N03 y N11 serán más fiables.
