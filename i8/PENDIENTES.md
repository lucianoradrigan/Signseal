# Pendientes para la persona

Cada punto dice qué se eligió mientras tanto, cómo revertirlo y qué cambia si la respuesta es otra.

## P-01 (T01). ¿Se amplía el respaldo a los generadores y a los landmarks?

- **Situación:** los programas que crean las letras y los clips privados no están en el repo ni en el respaldo del
  ejecutor. Están en `/mnt/datos/asl-datset/derived/*/scripts`, y una parte (los `*.test.ts` de ajuste) se ejecuta desde
  `/tmp`, que se borra al reiniciar.
- **Elegido:** copiar solo los programas y sus datos pequeños (3,6 MB, 61 archivos, con `SHA256SUMS`) a
  `~/signseal_respaldo_i8/generadores_T01_20261223/`. No se copió nada más.
- **Revertir:** borrar esa carpeta.
- **Si se quiere más:** los landmarks y clips intermedios ocupan unos 16 GB (`learnhowtosign` 14 GB, `refinado_manos`
  1 GB, `lifeprint_signs` 0,9 GB) y existen en un solo disco. Rehacerlos exige los videos y horas de cálculo.
- **DECIDIDO por la persona (2026-12-23):** sí, pero solo en un disco externo, y preguntándole antes de copiar. Nunca en el mismo disco ni en la nube.
- **Estado:** pendiente. El 2026-12-23 no había ningún disco externo conectado, solo los dos internos. No se copió nada.

## P-02 (T01). ¿Pueden estar los clips privados en el build local?

- **Situación:** `pnpm build` copia `avatars/private/` y los GLB privados a `apps/web/dist`, y de ahí pasan a
  `https://localhost`. Con `--lan` quedarían accesibles en la red local.
- **Elegido:** no cambiar nada en T01. El sitio escucha solo en `127.0.0.1`. T18 debe resolverlo.
- **Mientras tanto:** no usar `pnpm start --lan` ni compartir `dist`.
- **Si se quiere usar `--lan` antes:** hay que excluir esa carpeta del build primero.
- **DECIDIDO por la persona (2026-12-23):** los clips privados se quedan en el build local. No deben quedar accesibles con `--lan` ni en un build para
  publicar.
- **Para T18:** su "Listo cuando" dice que ningún clip privado queda en el build. Manda esta decisión: en el build local sí se permiten.
- **Hecho en T18 (D-I8-62):** los clips siguen en `pnpm build` y en `https://localhost`. Por la red local, todo lo de `/avatars/private/` responde 404, también en los servidores de Vite. Para publicar hay un build aparte, `pnpm build:public`, que solo lleva lo que está en git.
- **Estado:** cerrado.

## P-03 (T01). ¿Qué hacer con los 900 clips de Learn How to Sign recortados a 3 segundos?

- **Situación:** el generador corta el tramo con la mano en alto a 3,0 s como máximo (`clips_avatar.py`:
  `i1 = min(i1, i0 + int(3.0 * fps))`). 900 de los 1 575 clips de esa fuente llegaron a ese tope (96 o 97 cuadros con
  los márgenes) y en todos la mano sigue visible al final. No se sabe cuántas señas quedaron cortadas y en cuántas solo
  se cortó una repetición o la mano en espera: hay que mirarlas contra el video.
- **Elegido:** no tocarlos. Se clasifican en T10.
- **Si alguna está cortada:** se vuelve a recortar en `private/i8/`, sin modificar el clip actual. Los landmarks
  completos están en `/mnt/datos/asl-datset/derived/learnhowtosign/landmarks`.
- **DECIDIDO por la persona (2026-12-23):** es la prioridad de T10. Detectar los que terminan con la mano aún en movimiento o antes de completar la seña.
  Si el video original está en la máquina, volver a extraerlos completos en `private/i8/`, sin tocar los actuales. Si no está, marcarlos ROJA con su
  causa. Informar cuántos estaban cortados.
- **Estado: hecho en T10.** De los 900, dos terminaban solos y 898 llegaban al tope. Estaban cortados 419: se rehicieron 408 y se activaron 330. Quedan 89 ROJA por esta causa: 78 cuyo clip nuevo empeora otra
  medida y 11 sin pausa antes de 8 s. Lista en `docs/audit/clips_rehechos.json`. Para volver atrás, borrar `palabras` de `private/i8/activos.json`.
- **T11** activó, ajustadas, 17 más con la regla de D-I8-33 (P-24) y otras en lotes comunes. Quedan 58 ROJA con esta causa: 47 cuyo clip completo no cumple y 11 sin pausa.

## P-04 (T01). ¿THANK YOU debe volver al diccionario?

- **Situación:** la regla actual muestra solo palabras con video, más las preguntas WH. THANK YOU no tiene clip de video,
  así que Look up la deletrea, aunque existe uno de los 10 clips limpios de I4 para ella.
- **Elegido:** no cambiar la regla, porque la decidió la persona el 19-12. La prueba `lookup.spec.ts` que la espera como
  seña fallaba por esto. T04 la separó en dos: con el diccionario original es una seña; con los videos, se deletrea.
- **Si la respuesta es sí:** basta añadirla como excepción, igual que las preguntas WH, en `apps/web/src/lib/lifeprint.ts`.
- **DECIDIDO por la persona (2026-12-23):** debe volver como seña. Buscar primero un movimiento ya disponible en la máquina, medirlo y revisarlo en
  imagen. Si ninguno sirve, seguir deletreándola y proponer una fuente, sin descargar nada. Reemplaza, solo para esta palabra, la regla del 19-12.
- **Estado: hecho en T10.** Se muestra como seña, con un video de Lifeprint que ya estaba en la máquina. Sale con "Low accuracy" porque las yemas llegan al borde de la barbilla y no a los labios. Falta que lo mire alguien que domine ASL.
  Para volver atrás, quitar `thank you` de `private/i8/activos.json`: se deletrea.
- **T11 (lote 12):** las yemas ya tocan el mentón en los dos avatares, y pasa a AMARILLA: sale con "Not reviewed yet". En el video llegan más arriba, a los labios. Sigue faltando esa mirada.

## P-05 (T02). ¿Look up debe mostrar la letra cuando se busca una sola letra?

- **Situación:** el diccionario privado tiene 24 "palabras" de una letra (`c` a `z`, de Learn How to Sign). Al buscar "j",
  Look up muestra ese clip de video y no la J de Spelling, así que tampoco sale el aviso de letra con movimiento. No se
  comprobó si esos videos muestran la letra u otra seña.
- **Elegido:** no cambiarlo. En palabras deletreadas y en Spelling se usa siempre la letra.
- **Si la respuesta es sí:** que Look up deletree las entradas de una letra y quitarlas de Words. Encaja en T10.
- **DECIDIDO por la persona (2026-12-23):** Look up con una sola letra muestra la letra de Spelling, no el video del diccionario. Añadir una prueba.
- **Estado: hecho en T10**, con prueba unitaria y E2E. Dos cosas que no estaban decididas, y lo que elegí:
  - "I" dentro de una frase sigue siendo la seña ME, porque ahí es un pronombre. Sola, es la letra.
  - Words sigue listando las 24 entradas de una letra. Cuatro muestran otra cosa (M, R, T y V). Si sobran, se quitan junto con las de P-21.

## P-06 (T04). ¿Cuándo se actualiza el sitio de `https://localhost`?

- **Situación:** los cambios de T02 a T04 están en el código, pero `https://localhost` sigue con el build anterior y sin
  Content-Security-Policy. Aplicarla exige recrear el contenedor `signseal-caddy-1`, que ya estaba en marcha.
- **Elegido:** no tocarlo. La configuración nueva se probó en un Caddy aparte (puerto 8443), ya cerrado.
- **Para actualizarlo:** `pnpm start --no-open`. Hasta entonces, `pnpm smoke` falla solo en la línea "Content-Security-Policy is
  missing".

## P-07 (T04). ¿BEFORE debe mostrarse con el video de PAST?

- **Situación:** la palabra visible "before" usa el clip de Lifeprint titulado "past", porque el índice enlaza ambos a la misma
  entrada del diccionario (`ASLLEX:G_02_053`). En ASL hay más de una forma de BEFORE. No se comparó con el video.
- **Elegido:** no cambiarlo. T10 lo revisó: el título original del video es "PAST, was, were, ago, before", así que su autor lo da también para BEFORE. En la máquina hay otros dos videos de BEFORE por si se prefieren.
- **Si la respuesta es no:** quitar ese enlace en una copia del índice dentro de `private/i8/`.

## P-08 (T05). ¿Qué hacer con los clips donde el video no muestra una seña limpia?

- **Situación:** al mirar láminas aparecieron palabras visibles cuyo clip tiene otro problema que el avatar. SNEAKERS es una
  pantalla partida con dos personas, SANTA SAYS GOODBYE tiene a dos personas conversando y MOTOR MOUTH empieza con la
  presentación de la frase. Solo se miraron 12 palabras, así que habrá más. El banco no los detecta.
- **T06 vio otra:** en ANSWERS la persona parece conversar, no hacer la seña.
- **Elegido:** no quitar ninguno.
- **T10 miró las 1 949 palabras con video:** 137 no sirven de referencia. Sigue en P-21. SNEAKERS sí sirve: el clip sigue a quien hace la seña ASL.
- **Si la respuesta es quitarlos:** retirarlos en una copia del índice dentro de `private/i8/`; la palabra se deletrea.

## P-09 (T06). ¿Los límites de las letras son demasiado estrictos?

- **Situación:** al validarlos con 21 letras nuevas, el banco y la revisión a ojo coincidieron en 8. En las otras 13 (F G H M N O Q R S V X Y Z) el
  banco marca ROJA y a ojo se leían como la letra. En una de ellas, la R, el banco tenía razón. La revisión la hizo Claude, que no domina ASL.
- **Elegido:** no aflojarlos. Esas 13 quedan ROJA y muestran "Low accuracy" (D-I8-14).
- **Qué ayudaría:** que alguien que domine ASL mire esas 13 láminas en `tools/audit/out/laminas/letra_*.jpg`; se crean con
  `pnpm audit:fidelity --letra F,G,H,M,N,O,Q,R,S,V,X,Y,Z`.
- **Si alguna está bien:** se cambia su límite en `apps/web/audit/rasgos.ts`, se anota en `DECISION_LOG.md` y se repiten `--todo` y `pnpm audit:states`.
- **T08:** las 13 tienen versión nueva y ya no quedan ROJA, sin aflojar ningún límite. La pregunta sigue abierta solo para las versiones de antes.

## P-10 (T06). ¿Qué hacer mientras casi todo sale con "Low accuracy"?

- **Situación:** 1 592 de 1 951 palabras son ROJA (T10; 1 559 de 1 950 en T06). La interfaz las muestra con el aviso "Low accuracy". Las letras también
  lo tenían (22 de 26 en T06); desde T08, ninguna.
- **Elegido:** avisar y no ocultar nada, que es lo que ya hacía la interfaz (D-I8-09).
- **Alternativas:** ocultar el avatar en las ROJA y mostrar el deletreo, u ofrecer primero las 359 AMARILLA. Se decide en `fidelity.ts` y
  `SignPlayer.tsx`.
- **Para volver al aviso anterior:** dejar vacíos `letters` y `signs` en `apps/web/src/lib/fidelity.json`; la prueba de estados fallará a propósito.

## P-11 (T07). ¿Las nueve letras nuevas están bien?

- **Situación:** B D F I J R S T U tienen versión nueva y es la que se ve. Cumplen §6 en las medidas y yo las leí como la letra, pero no domino ASL. T, U, R y J
  responden a correcciones tuyas, así que conviene que las mires de nuevo.
- **Dónde mirar:** `tools/audit/out/laminas/antes_despues.jpg` y `antes_despues_trazo_J.jpg` (se rehacen con `node tools/audit/cargador.mjs antes_despues.ts`), o
  Spelling en la app.
- **Elegido:** activarlas, porque corrigen fallas y ningún rasgo que pasaba dejó de pasar. Quedan AMARILLA ("Not reviewed yet").
- **Qué empeoró dentro del límite:** el error de yemas contra el video sube en B (0,07 → 0,12 palmas) y en D (0,11 → 0,16); el máximo es 0,18. En B, los dedos juntos
  convergen más que en el video. M1 lee la S con menos seguridad (0,93 → 0,71). Leí "no empeora en ningún rasgo" como "ninguno deja de cumplirse" (D-I8-15).
- **Revertir una:** quitar su línea de `apps/web/public/avatars/private/i8/activos.json`. **Todas:** borrar ese archivo. Después, `pnpm audit:fidelity --todo --json
  docs/audit/fidelidad_medida.json` y `pnpm audit:states`.
- **Aprobar una:** ponerla VERDE en `letters_i8` de `apps/web/src/lib/fidelity.json` y correr `pnpm audit:states`.

## P-12 (T07). ¿Se acepta la ranura que queda en la base de la U y la B?

- **Situación:** pediste la U sin separación. Índice y medio se tocan desde la mitad del dedo hasta la punta, pero de frente queda una ranura fina junto a los
  nudillos (~0,055 palmas), más visible en Man. Los nudillos están a 0,28 palmas y cada dedo mide 0,22 de ancho en la base: ninguna pose la cierra.
- **Elegido:** dejarla, como ya preveía la Fase 3 de la rutina ("es de la malla, Fase 5"). El límite del banco mide desde la segunda falange, por eso no la marca.
- **Para cerrarla:** engrosar la base de los dedos o acercar los nudillos en el GLB (T16). Ahí también se corrigen las membranas entre dedos de Woman, que se ven en
  F, I, R y U y que ya existían.

## P-13 (T07). ¿Se corrigen también B, D, F y S en la biblioteca pública?

- **Situación:** los archivos públicos (`tools/avatars/handshapes.json` y `avatars/clips.json`) conservan esos defectos. En esta máquina no se ven, porque las letras
  privadas los tapan; en un clon sin archivos privados, sí. T07 pedía los activos reales.
- **Elegido:** no tocarlos. Esas formas también las usan las 10 palabras limpias, y cambiarlas obligaría a volver a medirlas.
- **Si la respuesta es sí:** copiar los ángulos de `tools/avatars/letras_i8.json` a la biblioteca y rehacer esas cuatro letras de `clips.json`, sin regenerar las palabras. Antes hay que
  mirarlas en los avatares públicos: el ajuste se hizo sobre la malla de los activos.

## P-14 (T08). ¿El alfabeto completo está bien?

- **Situación:** ninguna letra queda ROJA. Las 26 cumplen §6 en las medidas y las leí como la letra, pero no domino ASL: están AMARILLA ("Not reviewed yet").
- **Dónde mirar:** `tools/audit/out/laminas/alfabeto_mano.jpg` (junto al video), `alfabeto_lados.jpg` y `alfabeto_cuerpo.jpg`. Se rehacen con
  `node tools/audit/cargador.mjs alfabeto.ts` (~20 s). Antes y después: `antes_despues_T08.jpg` y `antes_despues_trazo_Z.jpg`.
- **Conviene empezar por estas:**
  - **M y N** se parecen mucho de frente; cambia sobre todo la altura del anular. En el video se distinguen mejor.
  - **G y H** tienen la mano más tumbada que en el video. En la G, de frente, el índice tapa el pulgar.
  - **P y Q:** el índice de la P baja más que en el video, y la mano de la Q queda en diagonal.
  - **K:** el medio va más hacia el frente que en el video y de frente se ve corto.
  - **W:** el pulgar llega a la yema del meñique, pero no la cubre.
- **Elegido:** activarlas, porque corrigen fallas y ningún rasgo que pasaba dejó de cumplirse.
- **Revertir o aprobar una:** igual que en P-11.

## P-15 (T08). ¿G y H con la muñeca como en el video?

- **Situación:** en el video los nudillos se doblan unos 55° y la palma queda casi vertical. El banco acepta un
  dedo como recto hasta 45° de nudillo, así que se inclinó la muñeca.
- **Elegido:** no abrir ese límite, que está congelado y vale para todas las letras con dedos rectos (D-I8-13 y D-I8-17).
- **Si se prefiere como en el video:** subir a unos 60° `nudilloRecto` solo en esas dos letras (`apps/web/audit/rasgos.ts`), anotarlo en
  `DECISION_LOG.md`, cambiar su palma en `apps/web/audit/letras.ts` y volver a ajustarlas.

## P-16 (T08). ¿Se puede copiar `private/i8/` al respaldo?

- **Situación:** los trazos de J y Z (`private/i8/letras/trazo_{J,Z}.json`) derivan del video, no van a git y no están en el respaldo del ejecutor. El de la Z se puede
  rehacer con el video; el de la J no tiene un comando que lo rehaga.
- **Elegido:** no tocar la carpeta de respaldo, que es del ejecutor.
- **Para resguardarlos:** `cp -r apps/web/public/avatars/private/i8 <carpeta de respaldo>/`.
- **T10** añadió `private/i8/palabras/` (unos 115 MB con sus referencias). Se rehace con `tools/audit/rehacer_cortados.py` y `palabra_nueva.py`, siempre que sigan los videos y los landmarks.
- **T11** la dejó en 262 MB. Ahora importa más: rehacer las 1 243 palabras ajustadas pide repetir los 106 lotes.
- **Copia hecha (2026-12-24), por pedido de la persona:** `~/signseal_respaldo_i8/private_i8_20261224-134151/`, 3 109 archivos y 324 MB, comprobada por hash (`SHA256SUMS`). Es de antes de P-25. **Otra, tras T13:** `private_i8_20261224-144451/`, 3 142 archivos, también verificada. **La de cierre de T14:** `private_i8_20261224-161623/`, 3 142 archivos y 327 MB, verificada por hash.

## P-17 (T08). ¿Se corrige la guía "What to watch" en G, H, P y Q?

- **Situación:** en Spelling, la guía dice "Palm: Toward the viewer" en todas las letras quietas. En G, H, P y Q la palma mira hacia un lado o hacia abajo. Ya pasaba antes de T08.
- **Elegido:** no tocarlo. Es un texto de la interfaz, fuera de esta tarea, y conviene que lo confirme alguien que domine ASL.
- **Si la respuesta es sí:** dar a cada letra su propio texto de palma en `LETTER_MOTION`, que usa `apps/web/src/components/SignPlayer.tsx`.

## P-18 (T09). Los esqueletos de Woman y Man no son simétricos

- **Situación:** en Woman el brazo derecho mide 282 + 250 mm y el izquierdo 287 + 254. En Man, 301 + 267 y 304 + 270, y la palma derecha 102 mm frente a 97 la izquierda. Por eso, en modo zurdo la mano queda
  hasta 5,8 mm (Woman) y 7,3 mm (Man) lejos del reflejo exacto; el límite que me había puesto era 5 mm (D-I8-19).
- **Qué no afecta:** las 26 letras zurdas cumplen los mismos rasgos que las diestras y su forma es el reflejo a 0,2 mm. A la vista no lo noté.
- **Elegido:** dejar el límite como está, darlo por no cumplido y no tocar los GLB. Corresponde a T15/T16, que los rehacen.
- **Si se prefiere aceptarlo:** subir `reflejo` a 8 en `tools/audit/deletreo.mjs` y anotarlo en `DECISION_LOG.md`.

## P-19 (T09). ¿El deletreo y el modo zurdo se ven bien?

- **Situación:** todo lo medido cumple, salvo P-18, pero nadie que domine ASL lo ha mirado.
- **Dónde mirar:** Spelling → Words, a "Native" y con Mirror puesto. Láminas: `tools/audit/out/laminas/deletreo_*.jpg` (se rehacen con `node tools/audit/cargador.mjs laminas_deletreo.ts`, ~20 s).
- **Conviene mirar:**
  - **Letras dobles:** la segunda se corre unos 3 cm hacia afuera, sin rebote. ¿Se prefiere otro gesto en alguna, por ejemplo reabrir la mano?
  - **Entrada y salida:** el brazo tarda 0,67 s en subir y en bajar, también en bucle.
  - **FISH, FATHER y SCHOOL a 4 por segundo:** una letra queda en 3 cuadros completos, el mínimo, porque el pulgar todavía suelta la F o la O.
- **Para cambiarlo:** `SLIDE` y `REST` en `apps/web/src/lib/playerPoses.ts`; después, `pnpm audit:spelling`.

## P-20 (T10). ¿Se activa la limpieza nueva de los clips de video?

- **Situación:** se probó pasar los videos por los pasos de los clips limpios (H5). Tal como estaban, empeoran. Una variante (filtro más suave y contacto solo en profundidad) mejora casi todo: en las 1 950 palabras, 68 dejan de fallar y 7
  empiezan a fallar, y los contactos con la cara perdidos bajan de 606 a 341. Pero acorta el recorrido más de lo permitido: JOURNALISM queda en 0,924 y el mínimo era 0,95.
- **Elegido:** no activarla (D-I8-25). La regla se escribió antes de medir.
- **Si la respuesta es sí:** poner `soft` y `depth` en `true` en `VIDEO_STEPS` (`packages/asl-core/src/rig/clips.ts`) y repetir `--todo` y `pnpm audit:states`.
- **Antes de decidir:** T11 puede buscar dónde se pierde el recorrido; parece que es al llevar la pose al GLB.
- **DECIDIDO por la persona (2026-12-24):** no activar.
- **Estado:** cerrado.

## P-21 (T10). ¿Qué se muestra en las palabras cuyo video no es la seña?

- **Situación:** 137 palabras de Learn How to Sign no sirven de referencia (`docs/audit/referencias.json`). Hoy el avatar reproduce lo que hay en el video, con "Low accuracy". Las más graves enseñan otra cosa:
  - **APARTMENT, CRIB, EXCUSE ME, GOOD AFTERNOON y GOOD NIGHT muestran la seña británica (BSL).**
  - 42 muestran otra seña, casi siempre la anterior del video: CLEAN muestra PLEASE, NEVER muestra MAYBE y HOT DOG muestra MOUNTAIN.
  - En 57 la persona solo habla. Unas 30 ni siquiera son palabras, sino títulos de capítulo: TIPS, GROUP RATES, CLOSING THOUGHTS.
- **Elegido:** marcarlas ROJA y no quitar ninguna, porque no estaba decidido y T11 puede arreglar muchas: la seña correcta suele venir unos segundos después en el mismo video, que ya está en la máquina.
- **Recomendado:** que T11 empiece por volver a extraerlas, y que las que no tengan arreglo se deletreen. Los títulos de capítulo deberían salir de Words.
- **Si la respuesta es quitarlas ya:** hace falta que `conI8` (`apps/web/src/lib/lifeprint.ts`) acepte una lista de palabras retiradas en `activos.json`; hoy solo reemplaza o añade.
- **Conviene confirmar:** la revisión es mía y no domino ASL. Las seguras son las que tienen un rótulo en el video; en LAB, OVERSLEEP, PARK y TRAVEL no pude identificar qué seña se ve.
- **Avance de T11:** 64 de las 137 ya muestran la seña, con otro tramo del mismo video o capítulo donde el rótulo la nombra (lotes 27 a 31 y 91). Entre ellas, EXCUSE ME, GOOD NIGHT, CLEAN, NEVER y HOT DOG.
  Quedan 73, más GAME, que se añadió a `referencias.json` porque el video no parece mostrarla:
  - **APARTMENT, CRIB y GOOD AFTERNOON siguen enseñando la seña británica.** Su tramo en ASL se probó y se rechazó a la vista: el rótulo del video tapa una mano, o los dedos se atraviesan.
  - Otras 19 también se probaron y no se activaron; el motivo de cada una está en `docs/audit/lotes.json`.
  - 51 no se intentaron: casi todas son títulos de capítulo, conversaciones o entradas de una letra (`m`, `r`, `t`, `v`). LETS GET STARTED y ALL TOGETHER también son títulos.
- **Avance de T12:** quedan 59. Otras 15 usan ya un tramo que muestra su seña, entre ellas CRIB, en ASL (lote 147), HAMBURGER, STORM, JEANS y COMFORTABLE. APARTMENT y GOOD AFTERNOON siguen con la británica: el rótulo tapa una mano y todos los intentos se rechazaron a la vista.
- **Sigue sin decidir** si esas palabras se deletrean y si los títulos salen de Words. Recomiendo las dos cosas, en T14.
- **DECIDIDO por la persona (2026-12-24):** sí. Las palabras que sigan con el video equivocado se deletrean, con un aviso de que no hay seña disponible. Ninguna debe mostrar la seña británica ni la de otra palabra. Añadir una prueba.
- **DECIDIDO también (2026-12-24):** los títulos de capítulo, como TIPS, salen de Words.
- **Hecho en T14 (D-I8-55):** 31 palabras se deletrean con el aviso "No sign available for this word yet" y 35 títulos salen de Words, que pasa de 1 951 a 1 916. APARTMENT y GOOD AFTERNOON ya no enseñan la seña británica. Lo comprueba `apps/web/src/lib/noSign.test.ts`.
- **Seis de esas 31 no estaban en la lista:** COMPUTER, YOUTUBE, THIS, AMBULANCE, IX THIS y MACHINE CL mostraban la oración entera del video. La seña de COMPUTER parece estar al principio de su clip: se podría recuperar cortándolo, pero es otro ajuste y no lo hice.
- **Conviene confirmar los 35 títulos** (`"no_sale": true` en `docs/audit/referencias.json`): los elegí yo, leyendo su nombre y mirando el video.
- **Estado:** cerrado.

## P-22 (T11). ¿Las palabras corregidas se ven bien?

- **Situación:** T11 activó 1 243 palabras con la mano ajustada a la imagen de su video. Las medidas mejoran y abrí la lámina de cada una, pero no domino ASL y solo miré tres instantes por palabra. Nadie más las ha visto.
- **Dónde mirar:** Words, en la app, o las láminas `tools/audit/out/lotes/<lote>/hoja_*.jpg` (video, antes y ahora). El lote de cada palabra está en `docs/audit/lotes.json`.
- **Conviene empezar por:** las 64 que ahora usan otro tramo de video (`"desde": "otro video"`), porque cambia la seña y no solo la mano; y las de los lotes 89 a 105, donde el puño y la muñeca se fijan con lo que ya hacía el avatar y no con la imagen.
- **Elegido:** activarlas. Llevan "Not reviewed yet", o "Low accuracy" si alguna medida falla (383 de ellas).
- **Revertir una:** quitar su línea de `palabras` en `apps/web/public/avatars/private/i8/activos.json`. **Todas las de T11:** quitar las que apuntan a `palabras/ajustadas.json`; las que T10 había activado (`palabras/indice.json`) vuelven a
  la versión de antes de T10, salvo que se vuelva a poner ese valor. Después, `pnpm audit:fidelity --todo --json docs/audit/fidelidad_medida.json` y `pnpm audit:states`.
- **T12 añade palabras y vuelve a cambiar muchas de estas:** la lista está en los lotes 107 en adelante de `docs/audit/lotes.json`, y también las revisé yo. Conviene mirar primero las que tocan la cara (lotes con `"ajuste"` 5, 6 y 10) y las que cambian la altura de la mano (12).
- **Revertir una de T12:** si ya estaba activada (lotes con `"ajuste"` 5, 7, 10, 11, 12 o 13), basta con apuntar su línea de `activos.json` a `palabras/ajustadas_antes.json`, que guarda su versión anterior; las más viejas están ahí mismo, en `mas_antes`. Si se activó por primera vez,
  quitar la línea. Después, volver a medir como arriba.
- **DECIDIDO por la persona (2026-12-24):** preparar una lista de revisión en este orden: las palabras que cambiaron de tramo de video, 60 AMARILLA elegidas al azar con semilla fija, y las palabras más comunes. Quien revise ve primero el avatar sin la etiqueta.
- **Además:** aplicar a esas 60 la comprobación independiente de P-25 e informar qué porcentaje la pasa. Las que fallen vuelven a ROJA.
- **AMARILLA nunca se presenta como "correcta"**, ni en los informes ni en la interfaz.
- **Lista hecha en T14:** `docs/audit/revision_p22.json`, 263 palabras: 79 que cambiaron de tramo, 58 de las 60 al azar (las otras 2 ya estaban), 60 comunes según ASL-LEX y 66 "por poco" (P-23).
- **Cómo revisar:** abrir `tools/audit/out/revision/index.html` en el navegador. Muestra el avatar en movimiento; la palabra, el estado y el video aparecen después, con un botón. Las respuestas se guardan en ese navegador y se descargan en un archivo. Es solo para uso local: lleva fragmentos de videos con derechos reservados.
- **Las 60:** pasan 2 (3,3 %) y las otras 58 volvieron a ROJA. Esa cifra tiene un problema: ver P-32.
- **Estado:** falta que alguien que domine ASL haga la revisión.

## P-23 (T11). ¿Se aceptan palabras cuya forma mejora pero que incumplen una regla por poco?

- **Situación:** 274 palabras se probaron y no se activaron: 97 porque a la vista empeoraban, 174 porque una medida empeora y 3 sin clip nuevo. En algunas la regla puede ser demasiado estricta:
  - **Dedos que se atraviesan:** no se acepta un aumento de más de 0,05 palmas, aunque los dedos no lleguen a tocarse. Por eso quedan fuera ALL DONE, DATABASE, HANUKKAH, OXYGEN y TERRIFIED.
  - **Recorrido de la muñeca:** no se acepta que cambie más de un 5 % si no se acerca al del video. Es lo único que deja fuera a 14, entre ellas BLOOD, ENGLISH, FUN, LANGUAGE y WET.
  - **T12 lo confirma:** el recorrido es lo que más palabras deja fuera al corregir contactos. Acercar la mano a la cara o a la otra mano alarga su camino, y la regla no distingue ese cambio de un error. HOUSE, SHARE, CUBICLE, FRESHMAN, STINGRAY, UNIFIED, DECORATE y ROLE ya se
    tocarían como en el video y quedan fuera solo por eso.
- **No las he visto:** solo se sacan láminas de las palabras que cumplen la regla. Que se vean mejor está por comprobar.
- **Elegido:** respetar la regla, que se escribió antes de medir (D-I8-28).
- **Si la respuesta es sí:** anotar la regla nueva en `DECISION_LOG.md` antes de volver a medir, cambiar `regla` en `apps/web/audit/lotes.ts` y preparar un lote con esas palabras (`lotes.mjs preparar N --pedido x.json`). Hay que mirarlas antes de activarlas.
- **DECIDIDO por la persona (2026-12-24):** no aflojar la regla. Esas palabras quedan ROJA y se añaden a la lista de revisión (P-22) como "por poco".
- **Hecho en T14:** "por poco" está definido en D-I8-56 y la lista está en `docs/audit/revision_p22.json`, en el grupo "por poco". Ninguna se activó.
- **Estado:** cerrado.

## P-24 (T11). ¿Vale la regla aparte para los clips que estaban cortados?

- **Situación:** la regla común compara con lo que se ve hoy, y aquí lo de hoy es la seña sin su final. D-I8-33 compara con el mismo clip completo sin ajustar, y añade un tope para los saltos.
- **Elegido:** usarla. Se escribió antes de medir y no baja ningún umbral. Activó 27 palabras: 17 de 67 en los lotes 76 a 79 y 10 en las vueltas posteriores.
- **Si no se acepta:** quitar de `activos.json` esas 27. En `docs/audit/lotes.json` son las activadas con `"desde": "rehecho"` en los lotes con `"regla": "D-I8-33"`.
- **DECIDIDO por la persona (2026-12-24):** mantener la regla aparte e informar esas palabras por separado.
- **Informe aparte, en T14:** son 53 palabras con las que se activaron después en T12. De ellas, 50 están en AMARILLA y 3 en ROJA. La lista está en `docs/audit/revision_p22.json`, en `regla_aparte`.
- **Estado:** cerrado.

## P-25 (T11). ¿Se ajustan también las palabras que ya eran AMARILLA y las 20 de control?

- **Situación:** los lotes solo tocan palabras ROJA. Las AMARILLA sin ajustar pasan las medidas, pero su mano se parece menos al video: el error de las yemas es 0,145 palmas en Woman, contra 0,064 en las ajustadas. No comprobé si la diferencia se nota en la app.
- **Elegido en T11:** no tocarlas. **Elegido en T12:** ajustar las 364 AMARILLA con la misma regla (octava vuelta, D-I8-40), porque se puede deshacer palabra por palabra y ninguna medida puede empeorar. Siguen en AMARILLA: mejora la mano, no el estado.
- **Las 20 de control no se tocan** hasta T14, porque prueban que un lote no cambia lo ajeno. `lotes.mjs` las rechaza a propósito.
- **Revertir:** quitar de `palabras` en `activos.json` las activadas en los lotes con `"ajuste": 8` de `docs/audit/lotes.json`.
- **DECIDIDO por la persona (2026-12-24):** todavía no a todas. Elegir 40 al azar con semilla fija, conservar sus clips y comparar antes y después con señales que el ajuste no optimiza: MediaPipe sobre el avatar dibujado, contactos, amplitud, temblor e imágenes. Extenderlo solo si mejoran sin empeorar ninguna; si no, descartarlo y anotarlo. Esta respuesta reemplaza a D-I8-40.
- **Hecho (2026-12-24, entre T12 y T13):** las 244 AMARILLA que T12 había activado volvieron a su clip anterior (D-I8-47). **La prueba de 40 no pasó** (D-I8-49): MediaPipe mejora en 21 palabras y empeora en 18. Las 244 candidatas quedan descartadas y sus clips no se borran.
- **Para T13 y T14:** no ajustar más AMARILLA. "Revertir", más arriba, ya no hace falta.

## P-26 (T12). ¿Se corrige la medida `dedos`, que da puños por dedos estirados?

- **Situación:** 120 de las palabras activadas siguen en ROJA porque fallan en `dedos`, y casi todas son falsas alarmas. La medida da un dedo por estirado cuando en la imagen mide al menos el 85 % de su largo; un puño visto por el dorso, o una mano más
  cerca de la cámara, también lo cumple. En esos cuadros los landmarks doblan el dedo 96° en la mediana. Lo comprobé en las láminas de 18 palabras (D-I8-38).
- **Elegido:** no tocar la medida, porque U2 está congelado (D-I8-13), y dejar esas palabras en ROJA con "Low accuracy". Probé a contentar la medida y el avatar abría puños: se descartó.
- **Recomendado:** exigir además que los landmarks doblen el dedo menos de 75° entre las dos últimas articulaciones, y volver a medir todo. Hay que escribirlo en `DECISION_LOG.md` antes de medir y decir cuántas palabras cambian de estado por la medida y no
  por el avatar.
- **Si la respuesta es sí:** se cambia el límite del 85 % en `apps/web/audit/proyeccion.ts`, y después `pnpm audit:fidelity --autoprueba`, `--todo` y `pnpm audit:states`.
- **DECIDIDO por la persona (2026-12-24):** sí, corregirla.
- **Hecho en T14 (D-I8-52):** `dedos` pasa de 169 fallas a 23 y 113 palabras dejan de ser ROJA. Ningún clip cambió: es la medida, no el avatar.
- **Estado:** cerrado.

## P-27 (T12). ¿Se añaden al banco tres defectos que hoy no mide?

- **Situación:** los encontré al mirar láminas y tiras de movimiento, y una palabra con ellos puede salir "sin ninguna falla":
  - **Saltos:** la mano o el codo cambian de lugar en un cuadro. Lo mide la regla de los lotes (`Saltos`, `apps/web/audit/lotes.ts`), pero no decide ningún estado.
  - **Brazo que el video no muestra:** corregido en los lotes de la undécima y la decimotercera vuelta (D-I8-44 y D-I8-46). No hay una medida que avise si vuelve a pasar.
  - **Mano plana que apunta a la cámara:** en `shelf`, la palma mira al suelo en el video; en los avatares la mano queda más levantada y se ve la palma. De frente, las dos posturas dejan los puntos casi en el mismo sitio, y el banco solo compara la imagen. No es que el ajuste voltee
    la mano: lo medí en las 2 774 manos ajustadas y solo pasa de forma sostenida en `weapon` y `veterans day`. No sé en cuántas palabras se nota.
- **Elegido:** no tocar el banco. U2 está congelado (D-I8-13) y añadir medidas cambiaría estados sin que cambie el avatar.
- **Recomendado:** añadir los dos primeros en T14, con el umbral escrito antes de medir. Para el tercero hace falta otra señal, como el largo aparente de los dedos o una persona que lo mire.
- **DECIDIDO por la persona (2026-12-24):** sí, medir también los saltos y los brazos que el video no muestra. El tercer defecto (mano plana que apunta a la cámara) sigue sin medida.
- **Hecho en T14 (D-I8-52):** `salto` y `brazo_de_mas` deciden estados y 88 palabras pasan a ROJA. A la vista, 9 de cada 12 avisos son defectos reales.
- **Conviene saber:** `brazo_de_mas` sola cambia una única palabra, CAP, y es una falsa alarma. Leída al pie de la letra, mi regla la dejaba solo como informe; la mantuve porque sus otros avisos aciertan. Para quitarla, hacer que `medida("brazo_de_mas", …)` solo informe, en `apps/web/audit/proyeccion.ts`.
- **Estado:** cerrado, salvo el tercer defecto.

## P-28 (T12). ¿Se acepta que la mano quede algo más baja sobre el pecho, sobre todo en Man?

- **Situación:** la mano se coloca respecto de la nariz hasta bien entrado el pecho. El cuello de Man es corto (su mentón está 0,04 anchos de hombro por encima de los hombros; en quien seña, 0,27), y la mano queda entre 0,11 y 0,15 anchos de hombro más baja que en el video. En Woman, entre 0,02 y 0,07.
- **Elegido:** corregirlo solo en las palabras donde más se nota (paso `high`, D-I8-45). Las demás siguen como estaban.
- **Límite:** en Man queda una diferencia de 0,1 a 0,2 que es de su cuerpo. Subir más la mano la pone sobre la barba: lo probé y se veía mal.
- **Si se quiere en todas:** encender `high` por defecto en `VIDEO_STEPS` cambia todas las palabras a la vez. Hay que volver a medirlas y mirar sus láminas; no lo recomiendo antes de T14.
- **DECIDIDO por la persona (2026-12-24):** aceptada, salvo en señas con contacto o ubicación en cara, cuello o pecho. Si en Man la mano cambia de zona o pierde el contacto, la palabra queda ROJA en Man.
- **Hecho en T14 (D-I8-53):** 9 palabras pasan a ROJA por esto: ACTOR, BELIEVE, BLOUSE, CURIOUS, LOYAL, RECENT, THIRSTY, VAMPIRE y WARM. Solo se pudo juzgar donde se sabe el lugar de la seña (P-31).
- **Estado:** cerrado.

## P-29 (T12). ¿Se corrige el encuadre de Man para poder activar la `hello` ajustada?

- **Situación:** `hello` es la seña de ejemplo de Look up, y la prueba del encuadre (D-I8-08) mide en su cuadro central cuánto lienzo ocupa Man: pide más de 25 %. En T04 ya cumplía casi sin margen (25,1 %). Con la mano ajustada a la imagen (lote 156), la mano se ve algo más de lado y Man ocupa 24,98 %. El encuadre es el mismo; solo cambia la silueta de la mano.
- **Elegido:** no tocar el umbral ni la prueba. `hello` vuelve a su clip de antes (`lhts/g6X4lRA_MFo_01200.f16`), con el que Man ocupa 25,09 %. Sigue AMARILLA y sin fallas, pero su mano se parece menos al video: las yemas quedan a 0,13 y no a 0,05.
- **Cómo activar la ajustada:** el clip sigue en `private/i8/palabras/g6X4lRA_MFo_01200_aj8.f16`. Hay que volver a pasar `hello` por un lote; `retirar` quitó su entrada de `ajustadas.json`.
- **Recomendado:** dar margen al encuadre en `computeFraming` (`apps/web/src/avatar/scene.ts`). Man tiene 12,66 % de aire sobre el pelo y el objetivo es 12 %. Cambia lo que se ve en todas las palabras, así que hay que mirar láminas de los dos avatares, incluidas las de manos altas.
- **DECIDIDO por la persona (2026-12-24):** sí, dar más margen al encuadre de Man para poder usar la HELLO ajustada.
- **Ojo:** esa HELLO se ajustó por D-I8-40, el mismo ajuste que no pasó la prueba de 40 (D-I8-49). El margen se da igual. La HELLO ajustada solo se activa si cumple sola el criterio por palabra de D-I8-48; si no, sigue la de ahora y se informa.
- **Hecho en T14 (D-I8-54):** el aire sobre el pelo de Man baja de 12 % a 11 %. La HELLO ajustada cumple sola el criterio y está activada: Man ocupa 25,57 % del lienzo.
- **Estado:** cerrado.

## P-30 (T13). ¿Se corrige la medida `contacto_cara`, que pide contacto donde el video no toca?

- **Situación:** T13 miró las 98 palabras ROJA que fallaban en `contacto_cara` (`docs/audit/contacto_cara_visto.json`). En 23 el video toca la cara, en 13 no se distingue y en 62 la mano está delante sin tocarla: ahí la falla es una falsa alarma.
- **Otro defecto:** en Woman, la medida no cuenta como cabeza la piel del mentón, y marca unos 3 cm aunque la yema esté encima. Contándola, pasarían 7 de las 97 que fallaban al escribir D-I8-51.
- **Elegido:** no tocar la medida (D-I8-13). Esas palabras siguen ROJA. Lo anotó D-I8-51; esta entrada se escribió en la pausa, porque T13 se detuvo antes.
- **Recomendado:** corregir las dos cosas, con la regla escrita antes de medir. Que Claude haya visto "delante" en tres fotogramas no basta para quitar la falla palabra por palabra: conviene que esas 62 vayan a la lista de revisión.
- **DECIDIDO por la persona (2026-12-24):** corregirla solo si mejora frente a 40 palabras anotadas a ciegas (20 que fallan y 20 que pasan) y sigue detectando contactos quitados a propósito.
- **Hecho (D-I8-58): no se adopta.** En las 34 palabras claras de las 40, las falsas alarmas bajan de 10 a 9, pero los errores no detectados suben de 1 a 4 y la coincidencia baja de 23 a 21. En Man, además, solo detecta 18 de 24 contactos quitados. La medida queda como estaba y ningún estado cambia.
- **Riesgo que queda:** de las 15 palabras claras que hoy marca, 10 son falsas alarmas. Hay palabras ROJA que podrían estar bien.

## P-31 (T14). ¿Quién dice dónde se hace la seña en las palabras que ASL-LEX no conoce?

- **Situación:** la regla de P-28 necesita saber si la seña va en la cara, el cuello o el pecho. ASL-LEX lo dice para 882 de las 1 951 palabras con clip; en las otras 1 069 no se evalúa. Probé a deducirlo de dónde toca Woman y solo acierta el 32 % de las veces.
- **En Woman** la medida solo informa, y 29 de las 275 palabras medidas también se salen de la zona, casi todas de la cara. La decisión de P-28 hablaba de Man, así que no cambié su estado.
- **Elegido:** no juzgar las que no se conocen. Puede haber palabras AMARILLA con la mano fuera de su lugar en Man.
- **Recomendado:** que quien revise la lista de P-22 anote también el lugar de la seña, y aplicar la regla a Woman con el mismo límite.
- **Si la respuesta es sí para Woman:** en `apps/web/audit/zonas.ts`, hacer que `informa` devuelva las medidas sin tocar también en Woman, y repetir `--todo` y `pnpm audit:states`.
- **DECIDIDO por la persona (2026-12-24):** Woman usa la misma regla que Man; la zona correcta la anotará quien revise y, hasta entonces, vale la zona del video.
- **Hecho (D-I8-59):** las 29 de Woman quedan ROJA (12 eran AMARILLA y 17 ya lo eran). La zona del video hace fallar a 29 AMARILLA más, 18 de ellas solo por eso. De 12 que miré, 7 son defectos de verdad y 5 no lo parecen. La página de revisión tiene el campo para la zona.
- **Falta:** que una persona anote las zonas. Después se cambia la zona provisional por la anotada.

## P-32 (T14). ¿Qué se hace con las 58 que no pasaron la comprobación y con las AMARILLA que no se comprobaron?

- **Situación:** de 60 AMARILLA al azar pasan 2. Las otras 58 volvieron a ROJA, como estaba decidido. Pero la señal que más falla, MediaPipe sobre el avatar dibujado, se equivoca sola: en 20 de las 30 palabras donde lo medí, su error al leer una mano cuya posición se conoce ya pasa del límite que fijé. Fue un error mío: puse el límite antes de medir ese ruido.
- **Lo que sí dice la prueba:** 25 de las 60 (42 %) fallan también en señales que no dependen de MediaPipe: el tamaño del recorrido, el temblor o la imagen a ciegas. Las otras 33 fallan solo en MediaPipe o porque no ve la mano. El 42 % lo calculé después de ver los datos: es una orientación.
- **Consecuencia:** es probable que muchas de las 1 445 AMARILLA tengan defectos que el banco no detecta. No se sabe cuáles.
- **Elegido:** aplicar la regla tal como estaba escrita. Las 58 muestran "Low accuracy" y ninguna otra palabra cambió.
- **Opciones:** (a) dejarlo así hasta la revisión humana; (b) repetir la prueba con otras 60, sin usar MediaPipe como condición y con los límites escritos antes; (c) devolver a AMARILLA las 33 que solo fallan en MediaPipe.
- **Recomendado:** (a), y empezar la revisión de P-22 por las 25 que fallan en algo más. No recomiendo (c): sería cambiar el criterio después de ver el resultado.
- **Volver atrás:** borrar `docs/audit/comprobacion_60.json` y ejecutar `pnpm audit:states`; las 58 vuelven a AMARILLA.
- **DECIDIDO por la persona (2026-12-24):** las 58 quedan ROJA y la revisión empieza por las 25 que fallan sin MediaPipe. Las señales que no usan MediaPipe se aplican a todas las AMARILLA, y la que falle es ROJA. MediaPipe solo decide si es fiable sobre el avatar.
- **Hecho (D-I8-60):** 598 AMARILLA pasan a ROJA, contando las de P-31. Quedan 1 038 ROJA, 847 AMARILLA y 31 deletreadas. MediaPipe no es fiable sobre el avatar y queda como dato informativo.
- **Lo más débil:** la imagen a ciegas (83 de esas palabras) apenas distingue los controles malos de los demás; la diferencia puede ser azar. Las 847 AMARILLA siguen sin revisar. En la interfaz dicen "Not reviewed yet".
- **Falta:** la revisión de una persona que domine ASL (P-22).

## P-33 (T17). ¿Qué manos debe enseñar el zoom cuando ASL-LEX y el avatar no coinciden?

- **Situación:** el zoom encuadra las manos que se apartan más de 10 cm del reposo en el 30 % o más de los cuadros. De 855 palabras que ASL-LEX conoce, en 32 enseña una mano y ASL-LEX dice dos (la lista está en `docs/audit/encuadre_zoom.json`, `una_aqui_dos_alli`). Puede que el video muestre otra variante o que al avatar le falte la segunda mano.
- **Elegido:** seguir lo que hace el avatar. La otra mano se ve en el cuerpo entero.
- **Recomendado:** que quien revise P-22 mire esas 32. Si falta una mano, el defecto está en el clip y no en el zoom.
- **Volver atrás o cambiar:** los dos números están en `IN_USE` (`apps/web/src/lib/handView.ts`).

## P-34 (T17). ¿Sirve así el movimiento manual de la cámara?

- **Situación:** la rutina pide un botón para "volver al seguimiento". Al girar, acercar o desplazar, la cámara podía quedarse quieta en el espacio o seguir a la mano con ese cambio sumado.
- **Elegido:** sigue a la mano. Girar conserva todas las yemas dentro; al acercar o desplazar ya no se garantiza y la pantalla lo avisa. "Follow hand" vuelve al encuadre automático en la misma vista.
- **Elegido también:** fuera de Front, Words enseña solo las manos, porque el cuerpo las taparía. El sitio de la seña respecto a la cara se mira en Front.
- **Si se prefiere una cámara fija:** guardar el objetivo en `createHandCamera` (`apps/web/src/avatar/handCamera.ts`) mientras el encuadre no sea automático.

## P-35 (T18). Los fps con GPU — RESUELTA (2026-12-25)

- **Resultado (D-I8-65):** con la RTX 5060 Ti cumple en los 6 casos: mediana de 60 cuadros por segundo y 95 % de los cuadros en 16,7 ms, con cuerpo, zoom y video a la vez.
- **Para repetirla** (~2 min, con la GPU libre): `pnpm --filter @signseal/web preview` en una terminal y `node tools/audit/fluidez.mjs --desglose` en otra.

## P-36 (T18). ¿Está bien lo que se ve desde la red con `--lan`?

- **DECIDIDO (2026-12-25): no usar `--lan` hasta probarlo desde otro equipo.** Lo que hay son pruebas hechas en esta misma máquina, por la dirección de la red. Falta comprobar, desde un teléfono u otro equipo, que ningún clip ni video
  privado se abre, que `/review` no existe y que solo se ven las 205 palabras públicas. Hasta entonces, `pnpm start` sin `--lan`.
- **Probado en parte (2026-12-25), con el sitio y los archivos reales:** desde un contenedor, por la dirección de la red, 314 intentos de llegar a clips, videos y `/review`, y ninguna fuga. Con un navegador de tamaño teléfono: 205 palabras, ningún botón de video y
  `/review` no existe. **Falta lo mismo desde un teléfono u otro equipo.** La puerta quedó cerrada; se abre con `pnpm start --lan` y se cierra con `pnpm run up`.
- **Situación:** sin los clips privados, otra persona en la red ve las 205 palabras del diccionario original, las letras públicas y ningún video. En esta máquina se ven 1 916 palabras.
- **Los avatares nuevos** (`models/avatar_asl_*.glb`) sí se ven con `--lan`. No están en git, pero P-02 solo habla de los clips. En el build para publicar no van: ahí salen los avatares públicos.
- **Elegido:** no ocultar esos dos GLB en la red.
- **Si no deben verse:** añadir `/models/avatar_asl` a la regla `@private` de `infra/Caddyfile` y a `isPrivate` en `apps/web/localReference.ts`.

## P-37 (T18). Actualizar `https://localhost` — HECHO (2026-12-25)

- **Resultado:** el sitio lleva la versión de `a600967`, con el zoom, el comparador y las 1 916 palabras. `pnpm smoke` pasa y los 10 354 archivos comprimidos son iguales a sus originales.
- **`/review` está apagado ahí,** porque no tiene clave. Para encenderlo: `SIGNSEAL_REVIEW_KEY='una clave larga' pnpm run up`.
- **Para actualizarlo otra vez:** `pnpm build && node infra/build-site.mjs && pnpm run up`. Ahora solo comprime lo que cambió, 6 archivos a la vez.

## P-38 (T19). ¿Hay que aprobar cada seña con Woman y con Man?

- **Situación:** el aviso "Not reviewed yet" es uno por seña, pero Woman y Man no se ven iguales: hay palabras que fallan solo en uno.
- **Elegido:** la seña queda aprobada cuando lo está con los dos. Es más trabajo para quien revisa: 26 letras son 52 aprobaciones.
- **Elegido también:** al aprobar se pregunta solo si la persona domina ASL, sí o no. Con sí, la seña es VALIDADA; con no, VERDE. No se pregunta si es sorda, porque es un dato personal.
- **Si basta con un avatar:** en `state` de `apps/api/signseal_api/review.py`, cambiar `len(ok) == len(AVATARS)` por `ok`, y el `all(…)` de esa línea por `any(…)`. Las aprobaciones guardadas siguen sirviendo.

## P-39 (T19). ¿Una aprobación debe caducar también si cambia el código que mueve al avatar?

- **Situación:** la rutina pide que caduque si cambia el clip o el GLB, y así funciona. Pero un cambio en el solver o en el retarget puede mover la mano con los mismos archivos, y la aprobación seguiría valiendo.
- **Elegido:** seguir la rutina. La ficha puede guardar la versión de la app, y `pnpm review ready` avisa cuando ningún archivo cambió.
- **Recomendado:** antes de tocar `packages/asl-core/src/rig/` o `apps/web/src/avatar/` con señas ya aprobadas, comparar las poses de esas señas antes y después, y pedir que se miren otra vez las que cambien.
- **Si debe caducar sola:** añadir al hash de reproducción el de esas dos carpetas. Cualquier retoque del código, aunque no se note, caducaría todas las aprobaciones.

## P-40 (T19). ¿En cuál de los dos sitios va a revisar la persona?

- **Situación:** las fichas del servidor de desarrollo están en `apps/api/var/signseal.db` y las de `https://localhost`, en un volumen de Docker. No se mezclan solas. Las cuatro primeras (T, U, J y R) están cargadas en la primera.
- **Elegido:** no unirlas. `pnpm review:pending --docker` lee las otras, y exportar e importar pasa fichas de una a otra.
- **Recomendado:** revisar siempre en el mismo sitio. Si es `https://localhost`, primero hay que actualizarlo (P-37) y después cargar ahí las cuatro primeras con `pnpm review seed --docker`.
- **Respaldo:** las fichas no están en git ni en el respaldo del ejecutor. Conviene exportarlas de vez en cuando.

## P-41 (T20). Prueba piloto con la persona revisora: 26 letras y 10 palabras

- **Situación:** `/review` está lista y probada con una persona simulada. Falta que la use una persona de verdad. Hasta entonces la puerta de la Fase 7 queda parcial, como dice la rutina, y ninguna seña pasa de AMARILLA.
- **Cómo:** seguir `docs/GUIA_SUPERVISION.md`. Las letras, todas; T, U, J y R salen primero con *Show them*, porque ya tienen un cambio esperando.
- **Palabras propuestas:** MOTHER, FATHER, HELLO, WHAT y FRIEND, que pasan las medidas automáticas, y THANK YOU, EAT, HOUSE, MORE y HELP, que no. Así se ve también si la persona está de acuerdo con las medidas.
- **Qué mirar:** si entiende la página sin ayuda, cuánto tarda por seña, y si lo que escribe basta para corregir.
- **Después:** `pnpm review:pending` y `pnpm review approvals`.

## P-42 (T20). Una VERDE escrita a mano en `fidelity.json` ya no cuenta

- **Situación:** antes, la forma de marcar una seña era escribirla en ese archivo. No decía qué clip se había visto, así que seguía VERDE aunque el clip cambiara. Nadie la había usado.
- **Elegido:** las VERDE y VALIDADA salen solo de lo aprobado en `/review`, con `pnpm review approvals`.
- **Si se quiere seguir pudiendo a mano:** añadir la seña a `docs/audit/aprobaciones.json` con los hashes completos de su clip.
- **Al volver a medir con el banco** hay que correr otra vez esa orden. Un cambio en cómo se reproduce un clip, sin que cambie el archivo, solo se nota al correrla.

## P-43 (T20). ¿Quién quita el aviso "not yet validated by a Deaf signer"?

- **Situación:** la rutina dice que una seña es VALIDADA si la aprueba "una persona sorda o con dominio de ASL", y que entonces se quita ese aviso en Words. Una persona oyente que domina ASL también lo quitaría.
- **Elegido:** seguir la rutina. La página pregunta solo si domina ASL, y no si es sorda, porque es un dato personal (P-38).
- **Si solo debe quitarlo una persona sorda:** la página tendría que preguntarlo, o el aviso cambiar a "not yet validated by a fluent signer".
- Look up y la práctica con cámara enseñan el mismo aviso siempre, aunque la seña esté validada. Falta decidir si también deben quitarlo.

## P-44 (T15). ¿Dónde se corrige la muñeca que se adelgaza: en la app o en los GLB?

- **Situación:** el hueso de la mano se lleva casi todo el giro del antebrazo y la muñeca queda como un hilo (SMART, CHICKEN). T16 habla solo de GLB nuevos, pero los pesos no arreglan un giro de 150°.
- **Elegido:** no tocar nada en T15 y recomendar para T16 el reparto en la app (`controller.ts`): el antebrazo se lleva la mitad del giro. En el ensayo, las muñecas hundidas bajan de 54 a 2 en Woman y de 35 a 2 en Man, y la mano queda en el mismo sitio.
- **Qué cambia si se acepta:** se nota al momento en los avatares activos, sin GLB nuevos. Por eso conviene ponerlo tras una opción, comparar antes y después, y que lo active la persona. El peor codo empeora y hay que mirarlo.
- **Si se prefiere solo en los GLB:** harían falta huesos de giro nuevos en el antebrazo, y el presupuesto de D-I8-66 pide los mismos huesos.
- **Resuelto en T16 dentro de los GLB candidatos, sin huesos nuevos y sin tocar la app.** Repartir el giro empeoraba el codo más de lo permitido. La muñeca queda ahora dentro de un puño nuevo. Se decide junto con P-46.

## P-45 (T15). ¿Están bien las prioridades de los defectos de los avatares?

- **Situación:** `docs/audit/05_AVATARES.md` lista 17 defectos. La prioridad sale de criterios fijados antes de mirar, pero no los vio nadie que domine ASL.
- **Elegido:** que T16 empiece por la muñeca, los pesos de la mano de Woman y las puntas de los dedos.
- **Para opinar:** mirar las láminas `tools/audit/out/t15/defecto_*.jpg` y decir si alguno molesta más o menos. Cambiar una prioridad solo cambia el orden de T16.
- **T16 corrigió en los candidatos los ocho defectos altos** (en el cuello de Woman quedan restos pequeños). Quedan sin tocar 08, 10, 12, 13, 14, 15 y 16.

## P-46 (T16). ¿Se activan los avatares candidatos?

- **RESUELTO (2026-12-25): la persona las activó** (D-I8-69), al ver en la F la aleta entre los dedos. Los anteriores se ven con `?activos=antes`. Lo que sigue es lo que se preguntó.
- **Situación:** hay una versión corregida de Woman y de Man. Mejora la muñeca, las manos de Woman, las puntas de los dedos, la manga, la barba y el cuello. Ninguna seña empieza a fallar.
- **Elegido:** no activarlos. Se ven solo con `?activos=i8`, con el aviso "Preview signer (not final)".
- **Para verlos:** `pnpm dev` y abrir `http://localhost:5173/look-up?activos=i8`. La pestaña lo recuerda; `?activos=no` vuelve a los actuales. Conviene mirar S, V, SMART, CHICKEN y PHARMACIST, y la boca de Man al hablar.
- **Para activarlos** hay que apuntar a los archivos `_i8` en `ASL_MODELS` (`apps/web/src/lib/playerPoses.ts`) y `GLB` (`apps/api/signseal_api/review_assets.py`), y en las listas de `smoke.mjs`, `e2e/avatars.ts` e `inventario.mjs`. Después, medir con `node tools/audit/fidelidad.mjs --todo --json docs/audit/fidelidad_medida.json` y `pnpm audit:states`.
- **Qué cambia:** las aprobaciones de `/review` son por GLB, así que las hechas con los actuales caducan. Conviene decidirlo **antes** de la prueba piloto (P-41).
- **Para volver atrás:** deshacer ese cambio. Los GLB actuales no se tocan.

## P-47 (T16). PHARMACIST fallaba en Woman con el avatar candidato

- **Resuelto en el segundo intento de T16, sin mover el límite (D-I8-68).** En el video las manos se tocan; en Woman quedaban separadas también con el avatar activo. Se encendió en esa palabra el paso que ya junta las manos en otras. Ahora se tocan en los dos avatares, activos y candidatos.
- **Esto cambia lo que se ve hoy en PHARMACIST,** no solo el candidato.
- **Para opinar:** falta un detalle de la seña. El dedo medio derecho no llega a la palma izquierda en la primera parte, y en Man queda más lejos que antes (de 53 a 80 mm). La palabra sigue ROJA y con aviso.
- **Para volver atrás:** en `apps/web/public/avatars/private/i8/activos.json`, apuntar `pharmacist` a `palabras/ajustadas_antes.json`. Está probado: vuelven los valores de antes, y con ellos la falla del candidato.

## P-48 (T16). ¿Gusta el aspecto de los candidatos?

- **Puño:** es liso y de un solo color; antes no había puño. **Barba de Man:** sobresale un poco de perfil, porque conserva el volumen de la vieja, a la que se ajustaron las señas del mentón. **Luz:** de espaldas se ve más clara y menos naranja.
- **Para cambiarlo:** cada parte es un paso de `tools/avatars/avatar_i8.py` y se apaga con `--sin cuello`, `--sin luces`, etc. Tras cualquier cambio hay que repetir `candidato.ts comparar` (~2 min).
