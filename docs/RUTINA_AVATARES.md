# Rutina larga de avatares: brazos, cruces, mallas y texturas

Para Claude Code, sin supervisión. Dura **5 horas como máximo**, con el cierre incluido.
Escrita el 2027-01-01 a partir de `main` en `6de36da`. `CLAUDE.md` manda sobre este archivo, salvo en los permisos de la sección 2, que la persona da al lanzar la rutina.

## 1. Qué se quiere

Quien usa SignSeal aprende mirando al avatar. Tiene que entender **sin dudas** qué hace cada mano, qué brazo va delante y por dónde pasa.

Lo que la persona ve mal hoy, con los avatares `_r2` ya activos (D-I8-76):

1. **Al cruzarse los brazos, desaparecen partes** de brazos, mangas y manos.
2. **Los brazos parecen mangueras**, no hombro, codo, muñeca y mano articulados.
3. **Movimientos raros**: saltos y giros que una persona no haría.
4. **Zonas huecas**: se ve el interior de la ropa o el fondo.
5. **Zonas borrosas** o sin detalle en la ropa, la piel y las manos.

No respondas que algo «ya está corregido»: reprodúcelo y míralo. Si no logras verlo, dilo y muestra las imágenes.

El objetivo es parecerse más a una persona y al video, **nunca exagerar**.

## 2. Permisos y límites

La persona autoriza, solo para esta rutina:

- **Commits pequeños** en la rama `avatares-r3`. Sin push y sin tocar `main`.
- **Descargar e instalar** las herramientas de la lista A (sección 6), desde su sitio oficial, hasta **6 GB en total**, en `/mnt/datos/herramientas_avatares/` y con entornos propios. Antes de cada una, comprueba su licencia en la fuente y anótala en `APROBACIONES.md` y en `docs/licencias_herramientas.md`, con versión, tamaño y SHA-256.

No está autorizado:

- usar `sudo`, crear cuentas, aceptar condiciones, pagar o usar claves;
- descargar algo que no esté en la lista A. Lo que parezca útil se anota en el informe;
- **subir a ninguna web, demo o API** los videos de referencia, sus fotogramas ni nada que salga de ellos. Todo se procesa en este equipo;
- usar esos videos para entrenar;
- leer los conjuntos reservados T1 a T5;
- bajar umbrales, quitar pruebas, o marcar algo VERDE o VALIDADA;
- borrar o sobrescribir GLB, clips o la release;
- detener procesos ajenos (ollama, FirmLab) o usar el puerto 8000. Una sola tarea de tarjeta gráfica a la vez.

Si el sistema niega un permiso, no busques otra vía: anótalo y sigue con lo demás.

**Lo nuevo es aparte.** Los GLB se llaman `avatar_asl_{mujer,hombre}_r3.glb` y se ven con `?realismo=3`. Hoy `aslParam.ts` solo recuerda el valor `0`, así que hay que añadirlo. Todo movimiento nuevo se enciende con la marca que lleva el GLB, como ya se hace con `signseal_realismo`: con los `_r2` y los anteriores nada puede cambiar. **Activar los `_r3` lo decide la persona.**

## 3. Lo que ya se sabe del código

Compruébalo antes de usarlo. Estas pistas ahorran tiempo, pero no son la conclusión.

**Cruces**
- `clearForearms` y `trunkFront` (`controller.ts`, `trunk.ts`) apartan la mano y el antebrazo **de la ropa del tronco**. No hay nada que revise un antebrazo contra el otro, ni una mano contra la manga del otro brazo.
- `joinHands` evita que las manos se atraviesen, pero solo en los clips que llevan `hands`.
- `visibles.ts` cuenta solo **manos y dedos**. Una manga o un antebrazo que desaparece no sale en ningún informe. Sus partes 22 a 25 ya distinguen brazo y antebrazo de cada lado: falta contarlas.
- El último conteo publicado (con los `_r2` de D-I8-74, antes del codo nuevo) ya avisaba: mano tapada por un brazo en 30 palabras de Woman y 19 de Man; por la otra mano, en 39 y 47.
- La profundidad del video casi no se usa: `solve.ts` multiplica por 0,2 la del codo. El orden «cuál va delante» puede salir al revés o cambiar de un cuadro a otro.

**Codo**
- `solve.ts` mezcla 70 % del codo del video con 30 % de una dirección fija, cuadro a cuadro.
- `slerpPose` interpola cada hueso por separado: entre dos poses nadie cuida el plano del codo.
- D-I8-75 dejó unas 30 señas con giros de más de 25° entre dos cuadros: MOUNTAIN (113°), MUSTACHE (84°) y HOBBY (66°).
- Con más brazo doblado, limitar el giro del brazo duplicaba el del antebrazo (MOUNTAIN, 170°). Ya se descartó.

**Malla**
- El anillo de piel del codo de Woman tenía solo **2 puntos** al medirlo. Con tan pocos, ningún reparto de pesos dobla bien.
- El codo de D-I8-75 enseña el revés de la manga en unas 469 palabras de Woman y 68 de Man. El arreglo de 11 cm solo se midió en una muestra.
- Man tiene 59 925 triángulos de 60 000.

**Medición**
- El banco y `ASL_MODELS` siguen en los avatares de T16. Para los activos se usa `SIGNSEAL_AVATARES=r2`. Añade `r3`. **Comprueba en cada informe qué GLB mediste**, con su SHA-256.

**Ya descartado. No lo repitas sin una razón nueva escrita:** bajar el hueso del hombro; el filtro de D-I8-24; codo de 4 a 8 cm solo con pesos; repartir la muñeca con el antebrazo sin cambiar la malla; sombras PCF; retirar más de 6 mm la barba de Man.

## 4. Horario

Anota la hora de inicio con `date` en `docs/AVATARES_R3_ESTADO.md` y muéstrala en cada turno. Si una fase se pasa, guarda lo hecho y pasa a la siguiente.

| Fase | Desde | Qué |
|---|---|---|
| 0 | 0:00 | Arranque |
| 1 | 0:10 | Ver y medir los defectos |
| 2 | 0:45 | Explorar herramientas |
| 3 | 1:20 | Cruces de brazos |
| 4 | 2:10 | Movimiento articulado |
| 5 | 2:45 | Manga, codo y huecos |
| 6 | 3:25 | Texturas y detalle de manos y cara |
| 7 | 4:00 | Cierre. **No se empieza nada nuevo** |
| Fin | 5:00 | Parar, aunque falte algo, y decir qué falta |

**Si la sesión se corta**, lee `docs/AVATARES_R3_ESTADO.md` y sigue desde ahí, con la hora de inicio original. Actualiza ese archivo tras cada iteración: fase, último commit, qué funcionó, qué no y el paso siguiente exacto.

## 5. Fases 0 y 1: arrancar y ver

### Fase 0
1. `git status`. Si hay cambios sin guardar que no son tuyos, no los toques: trabaja en otro `git worktree`.
2. Crea `avatares-r3` desde `main`. Si existe `avatares-brazos`, de un intento anterior, léela y aprovecha lo que sirva.
3. Comprueba espacio en disco, tarjeta gráfica libre y que `pnpm typecheck && pnpm -r test` pasa.
4. Lee D-I8-70 a D-I8-76, `docs/INFORME_AVATARES.md` y `docs/AVATARES_ITERACIONES.md`.

### Fase 1
1. **Página `/dev/brazo`**, solo en desarrollo y fuera del build: palabra, avatar, ángulo y cuadro a cuadro, junto al video. Vistas: normal; esqueleto; pesos por hueso; una parte por color; revés de la tela en magenta; y zonas donde una parte entra en otra, en rojo. Con un botón **«Marcar defecto»**, que guarda en un archivo local palabra, avatar, cuadro, ángulo y comentario. Hazla simple: es una herramienta, no un producto.
2. **Medidor `cruces.ts`**, para todo el diccionario y los dos avatares. Por cuadro:
   - cuánto se ve de cada mano, antebrazo y manga respecto de lo que se vería sola, y qué la tapa;
   - cuánto entra un brazo, una manga o una mano en otra parte, en milímetros;
   - cuál va delante en cada cruce y cuántas veces cambia ese orden dentro del mismo cruce.
3. **Prueba el medidor con errores puestos a propósito:** brazos que se atraviesan, orden invertido y una manga recortada. Si no los detecta, no sirve.
4. **Clasifica cada caso** en una tabla, antes de corregir:

| Causa | Cómo se reconoce | Dónde se corrige |
|---|---|---|
| Se atraviesan | Una parte entra en la otra | Fase 3 |
| Orden al revés o que parpadea | El video muestra delante la otra | Fase 3 |
| Revés de la tela o agujero | Magenta o fondo a la vista | Fase 5 |
| Mismo color, sin borde | La parte está, pero no se distingue | Fase 6 |
| Sale del cuadro | Puntos fuera de la pantalla | Encuadre |
| Tapado de verdad | En el video también se tapa | **No es un defecto** |

5. **Muestras.** La fija de `realismo_muestra.json`; las 40 palabras con peores cruces; MOUNTAIN, MUSTACHE, HOBBY, HELLO, WHO y SON; las 6 oraciones, donde también hay cruces **entre** señas. Aparta además **20 palabras con cruces, sorteadas, que no se miran hasta el cierre**.
6. Guarda las cifras de partida de los `_r2` y de T16. Escribe en `DECISION_LOG.md`, con el siguiente número libre, los criterios de la sección 10 **antes de corregir nada**.

## 6. Fase 2: explorar herramientas (35 minutos como máximo)

La pregunta no es «¿qué herramienta es mejor?», sino **«¿cuál arregla mejor este defecto en nuestros avatares?»**. Prueba cada una con las mismas 6 palabras y mírala. Si en 12 minutos no funciona, descártala y anota por qué.

### Lista A: autorizadas

| Herramienta | Para qué | Nota de licencia |
|---|---|---|
| **Blender 4.5.18 y MPFB**, ya instalados en `~/.local/blender` | Manga con anillos limpios, Corrective Smooth, pesos, horneado de texturas y formas correctivas | No se distribuyen. Recursos de MakeHuman, CC0 |
| **three-mesh-bvh** (npm, solo desarrollo) | Medir cuándo una malla entra en otra | Comprobar |
| **glTF-Transform** y validador de Khronos | Revisar y compactar los GLB | Comprobar |
| **Video-Depth-Anything, solo la versión Small** | Saber qué brazo va delante en el video | Small, Apache-2.0. Base y Large son no comerciales: **no** |
| **SAM 2.1**, versión tiny o small | Silueta de cada brazo y mano, para confirmar el orden | Apache-2.0 |
| **rtmlib con RTMW** | Segunda lectura del codo y la muñeca, aparte de MediaPipe | Comprobar código y modelo |
| **libigl** (Python) | Pesos suaves calculados sobre la malla | Comprobar |
| **Telas de ambientCG o Poly Haven** | Tejido fino y relieve de la ropa | CC0. Comprobar cada archivo |
| **MHR, de Meta** | **Solo mirar** cómo se deforma un codo bien hecho | Código Apache-2.0; la página no aclara la de los datos. No copiar nada de él a los avatares |

Empieza por Blender, que ya está. De los modelos de video, usa primero Video-Depth-Anything Small; los otros dos, solo si no basta.

### Lista B: no usar; proponer si valen la pena
- **SAM 3D Body** (cuerpo y manos en 3D desde una imagen): pide datos personales y aceptar condiciones. Eso lo decide la persona.
- **EgoHand, de NVIDIA** (manos en 3D): está pensado para cámaras en la cabeza, no para alguien de frente.

### Prohibidas en este proyecto
SMPL, SMPL-X, MANO y lo que depende de ellas (HaMeR, WiLoR); Mixamo, Ready Player Me, Character Creator, MetaHuman y Hunyuan3D; y cualquier servicio en línea.

### Resultado
`docs/HERRAMIENTAS_AVATARES.md`, con una fila por herramienta: qué se probó, imagen de antes y después, licencia con enlace, tamaño, tiempo y decisión. Nada pasa al avatar solo por ser nuevo.

## 7. Fases 3 y 4: movimiento

### Fase 3. Cruces: nada desaparece
1. **Decide el orden con el video, para el cruce entero y no cuadro a cuadro.** Compara tres pistas: qué mano se detecta completa, la profundidad de MediaPipe y la de Video-Depth-Anything. Si no coinciden, mira los cuadros. Si aun así hay duda, no lo inventes: conserva el orden de hoy y ponlo en la lista de dudas.
2. **Separa los volúmenes.** Trata mano, antebrazo, manga y brazo como cápsulas con su grosor real. El orden de preferencia es:
   1. girar el codo alrededor de la línea hombro–muñeca, que no mueve la mano;
   2. separar en profundidad, hacia la cámara o lejos de ella, lo mínimo;
   3. nunca mover la mano de lado ni cambiar su forma.
3. **Hazlo una vez por seña**, como ya hace `fitTravel`: calcula el clip completo, suaviza en el tiempo y aplica. Entra y sale poco a poco, sin saltos.
4. **Un solo plan.** Hoy `clearForearms`, `joinHands` y los contactos corrigen por separado y pueden pelearse. El plan debe cumplir a la vez ropa, cara, otro brazo y contactos.
5. **Respeta los contactos:** si las manos se tocan o se entrelazan en el video, siguen tocándose. Si una mano descansa sobre el otro brazo, se apoya en la manga, sin hundirse ni flotar.
6. Repite en las transiciones entre señas de Text to ASL.

### Fase 4. Brazo articulado
1. Con hombro y muñeca fijos, el codo solo puede girar alrededor de la línea que los une. Calcula ese giro **para el clip entero**: cerca del codo del video cuando se ve, suave, y dentro de los límites de `aslSpec.json`.
2. Integra ese cálculo con el plan de la fase 3: el codo es el mismo para los dos.
3. El largo del brazo y del antebrazo no cambia nunca. El antebrazo gira a lo largo, de forma continua, sin dar la vuelta entera.
4. Hombro, codo y muñeca arrancan y frenan en el orden y a la velocidad del video. No agregues rebotes ni movimientos que el video no tiene.
5. En las transiciones, lleva la **mano** por un camino limpio y resuelve el brazo desde ella, en lugar de interpolar cada hueso por su cuenta.
6. Si el salto está en el video porque el detector se equivocó, corrígelo solo con cuadros vecinos confiables. Si falta el dato, no se inventa: a la lista.

## 8. Fase 5: manga, codo y huecos

No sigas ajustando solo pesos. Construye y compara **tres caminos** con las mismas palabras:

- **A. Malla de hoy con formas correctivas** del codo a 60, 90, 120 y 150°, y del hombro con el brazo alto, activadas por el ángulo.
- **B. Manga nueva de anillos limpios:** unos 24 puntos por vuelta, más anillos cerca del codo, puño con fondo y forro interior. La textura se hornea desde la actual. Ya hay precedente: la mano de Woman se reemplazó por una malla mejor.
- **C. Corrective Smooth de Blender como modelo a imitar**, pasado a formas correctivas normales del GLB.

Empieza por B si confirmas que el codo sigue teniendo muy pocos puntos. Evita el skinning de cuaterniones duales salvo que los tres fallen: exige cambiar también la sombra, el zoom de manos y el banco.

Se elige **mirando**, y debe cumplir:
- brazo y antebrazo rectos, con el doblez solo en el codo y la punta marcada;
- el grosor no se pierde al doblar ni al girar;
- la manga no deja ver su interior, el fondo ni el brazo;
- axila, cuello, puño y borde del ojo, cerrados. Los párpados y el ojo, solo si sobra tiempo.

Presupuesto por avatar: 60 000 triángulos, 6 MB y texturas de 2 048 px. En Man, gana triángulos quitando zonas que **nunca** se ven, comprobadas en todo el diccionario y en los tres ángulos.

Recuerda que el controlador mide la nariz, el mentón y la piel en el GLB: tras tocar la malla, corre `candidato.ts comparar`.

## 9. Fase 6: texturas y detalle que ayuda a leer ASL

Primero las manos, después la cara, después la ropa.

1. **Mide la nitidez:** píxeles de textura por píxel de pantalla en manos, cara, mangas, costados y hombros, a tamaño normal y en el zoom. Trabaja donde falta.
2. **Manos.** Que se distingan dedos juntos, cruzados y doblados: pliegues de nudillos y palma, uñas, y sombra suave entre los dedos. Palma y dorso deben diferenciarse a simple vista.
3. **Cruces.** Que una mano se distinga de la manga o de la piel que tiene detrás. Prueba la sombra de contacto y un borde de luz suave. Nada de contornos dibujados.
4. **Cara.** Cejas, párpados y boca legibles a tamaño normal. No cambies la identidad del personaje.
5. **Ropa.** Tejido fino con un mapa de relieve que se repite, sobre un segundo juego de coordenadas: lo admite el GLB normal, sin programa propio. Sin costuras visibles ni dibujo que vibre al moverse.
6. Comprueba que la sombra, el filtro o la compresión no sean lo que emborrona.

Mira cada cambio **en movimiento** y en una pantalla de celular (390 px), no solo ampliado.

## 10. Cómo se trabaja y cuándo se acepta un cambio

**Cada iteración:** un defecto, una causa, un cambio. Mide, mira, decide, anota y haz commit.

- Mira **tiras de 12 cuadros seguidos**, no fotos sueltas, en Woman y Man, de frente, a 45° y de lado, junto al video.
- Un subagente que no sabe qué cambió elige entre antes y después, en orden sorteado.
- Si no mejora a la vista, se revierte, aunque los números suban. Se anota igual en `docs/AVATARES_ITERACIONES.md`.
- Tras tres intentos parecidos sin éxito, cambia de método.
- Deja margen: un resultado simple y estable vale más que uno complicado.

**Criterios, comparados con los `_r2`:**

| Qué | Se acepta si |
|---|---|
| Cruces | En ninguna palabra una parte entra más de 5 mm en otra durante 3 cuadros seguidos, salvo contacto real |
| Orden | Coincide con el video en todos los cruces sin duda, y no cambia dentro del mismo cruce si el video no cambia |
| Partes visibles | Ninguna causa empeora en manos y dedos; antebrazos y mangas mejoran |
| Lugar de la mano | En las señas sin cruce corregido, menos de 0,1 mm. En las corregidas, menos de 3 píxeles en pantalla a tamaño normal |
| Codo | Ninguna palabra pasa de 25° entre dos cuadros, salvo que el video lo muestre |
| Huecos | No más palabras que en los avatares de T16 |
| Fidelidad | Ninguna seña visible empieza a fallar; las 26 letras no cambian |
| Fluidez | 60 cuadros por segundo con tarjeta gráfica, y no más de 10 % de trabajo extra por cuadro |

Si un criterio no se cumple entero, **dilo con la cifra**. No cambies el criterio después de medir.

## 11. Fase 7: cierre

1. `cruces.ts`, `visibles.ts` y `codo.ts` en **todo** el diccionario, con `_r2` y `_r3`. Recuerda que `codo.ts` mira por defecto una de cada ocho palabras: usa `CADA=1`.
2. Ahora sí, mira las 20 palabras apartadas. Se informan tal como salgan.
3. Fidelidad completa, deletreo, encuadre, validador de GLB y fluidez.
4. `pnpm typecheck`, `pnpm test`, E2E completa con `--workers=3` y después las `perf*`; `pnpm build` y `pnpm build:public`, uno después del otro. El build público no puede llevar nada privado, ni `/dev/brazo`.
5. Actualiza `/dev/avatares` con 20 comparaciones nuevas de `_r2` contra `_r3`, sorteadas; la mitad, con cruces. Usa un archivo nuevo para la tanda y otro para los votos.
6. Escribe `docs/INFORME_AVATARES_R3.md`, de una página:
   - qué mejoró, con cifras de antes y después;
   - qué sigue mal, sin suavizarlo;
   - qué herramientas sirvieron y cuáles no;
   - señas con dudas o sin dato en el video;
   - qué debe decidir la persona, y qué propones instalar de la lista B;
   - cómo verlo y cómo volver atrás.
7. Cierra los procesos que abriste y deja `git status` limpio.

Si el tiempo no alcanza para todo, primero van los puntos 1, 3, 4 y 6. Lo que no se ejecutó se declara como no ejecutado.

**Nadie que domine ASL ha revisado estos avatares.** Escríbelo en el informe: ninguna medida reemplaza esa mirada.
