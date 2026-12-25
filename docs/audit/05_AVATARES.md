# 05. Avatares: malla y deformación (T15, Fase 5, puntos 1 y 2)

Fecha: 2026-12-25. Criterios fijados antes de medir en D-I8-66.

> **Desde D-I8-69 (2026-12-25) los activos son los de T16.** Aquí, "activo" es el anterior (`?activos=antes`) y "candidato", el de hoy.

Esta parte describe los avatares **anteriores**. Lo corregido en los candidatos está en "[Candidatos de T16](#candidatos-de-t16)", al final.

| Avatar | Archivo activo (`apps/web/public/models/`) | SHA-256 |
|---|---|---|
| Woman | `avatar_asl_mujer.glb` | `660a4cf79e52a27413db373688ebc03d7a96118d9f2104c1ba2afe8ce9423587` |
| Man | `avatar_asl_hombre.glb` | `53e16950ee3fe0abe2cbf4f5fa1b9de73be48725c5e92feda7400f37c7a4a26a` |

## En resumen

- **Los dos GLB son válidos** (0 errores en el validador de Khronos) y están dentro del presupuesto. Los dedos cierran y no se atraviesan en ninguna letra.
- **Hay 17 defectos: 8 de prioridad alta, 5 media y 4 baja.** Casi todos los altos están en la mano y la muñeca, que es lo que se mira al aprender.
- **El más grave es la muñeca.** Se adelgaza hasta parecer un hilo, y en SMART la mano se ve separada del brazo. No es por doblarla, sino por **girarla**: el hueso de la mano se lleva casi todo el giro del antebrazo.
- **Woman está peor que Man en las manos.** Sus pesos se hicieron con otro método: tiene aletas de piel entre los dedos (V, W, F, Y) y rajas en el dorso (B, K, M, N). Man no tiene ninguna de las dos.
- **Las imágenes no están en git**, porque salen de GLB que tampoco lo están. Se rehacen con las órdenes del final.

## Defectos

Las láminas están en `tools/audit/out/t15/defecto_<n>_*.jpg`, con el mismo número que la tabla. "Medido" es la peor cifra.

### Prioridad alta: se ve de frente o en el zoom, a tamaño normal

| N.º | Defecto | Avatar | Dónde se ve | Medido | Causa |
|---|---|---|---|---|---|
| 06 | **La muñeca se adelgaza hasta un hilo** | Los dos | SMART y CHICKEN; menos marcado en 18 letras de Woman y 10 de Man | Queda en 0,14 de su grosor (Woman) y 0,34 (Man). Bajo 0,60 en 45 y 26 de 200 palabras | El giro del antebrazo va casi entero al hueso de la mano, y los pesos lineales no aguantan un giro grande: 80 palabras pasan de 90° en Woman y 77 en Man. La relación del hundimiento con el giro es −0,89 y −0,86; con el doblez, −0,15 |
| 04 | **La boca de la manga enseña rayos y anillos** | Los dos | Junto a la mano, de frente, en casi todas las letras | Unos 45 triángulos por manga en Woman y 19 en Man cruzan más del 15 % de la textura; el peor, el 87 % | `e8b_cierres.py` tapa el puño con un abanico: cada punto del borde usa su sitio en la textura y el centro usa otro. El triángulo recorre todo lo que hay en medio |
| 05 | **La mano se despega de la manga** y asoma su borde abierto | Los dos, más Man | CHICKEN de frente; S desde su derecha | En Man, 2 290 píxeles del revés en S y 4 572 con la muñeca a 80° | La mano entra solo entre 1,4 y 1,9 cm en la manga. Su borde se mueve en parte con la mano (17 a 25 %) y el de la manga, nada, así que se separan |
| 01 | **Aletas de piel entre los dedos** | Woman | V, W, F e Y de frente. Cambian la silueta de la mano | Hasta 39 triángulos estirados (V y W); 10 o más en 85 de 200 palabras. Man: 0 | `e6_ensamblar.py` (`pesos_mano`) da a cada vértice los 2 huesos más cercanos, aunque sean de **otro dedo**. 124 aristas unen dedos distintos; en Man, 31 |
| 02 | **Rajas en el dorso**, en la base del pulgar y el nudillo del meñique | Woman | B, K, M y N por detrás | 1 548 píxeles del revés en B | La misma que 01 |
| 03 | **Puntas de los dedos con un escalón**, como un lápiz, y uñas con el borde levantado | Los dos | Todas las letras, en el zoom | Del 12 al 16 % de la piel de la última falange está metida hacia dentro. En el pulgar, el 2 % o menos | `e3_hands.py`: el último anillo se pone en `L − 0.06*H*rad/0.06`, que es `L − rad·H` y cae **antes** que el anillo anterior. El dedo se pliega como un calcetín. El pulgar usa otra cuenta |
| 07 | **Barba y mentón partidos** al abrir la boca | Man | 100 de 196 palabras abren la boca más de 0,3 | Franja marrón entre el labio y la barba desde 0,3 | Dos: el "núcleo de cuello" de `e8b_cierres.py` llega hasta el mentón y asoma cuando este baja; y un trozo de barba quedó en la malla del cuerpo (91 vértices del hueso `jaw`), que no se mueve con la expresión |
| 09 | **Parches claros en el cuello** | Woman | Siempre, de frente | Borde abierto de 3,8 m alrededor del cuello | Restos de la cabeza original en la malla del cuerpo, con otro tono de piel, por encima del cuello nuevo |

### Prioridad media: se ve al girar la cámara o en pocos momentos

| N.º | Defecto | Avatar | Causa |
|---|---|---|---|
| 11 | Trozos de pelo sueltos en hombros y espalda, que flotan al levantar el brazo. En Man, una banda oscura y piezas sueltas detrás del cuello | Los dos | El cuerpo se generó con cabeza y pelo. `e8b_cierres.py` quita solo una parte: en Woman quedan 5 piezas sueltas y un borde deshilachado en los hombros |
| 10 | Axila rota al levantar el brazo; escalón en el hombro. A los costados, la tela sale borrosa o con franjas | Woman; la tela, los dos | Huecos de 3 a 6 aristas bajo el pecho y la axila, que se estiran. `e2_project.py` proyecta la textura de frente y por detrás, y rellena los costados con un promedio |
| 08 | Párpados cerrados como discos planos de otro color, y un hueco junto al globo del ojo a 45° | Woman; en Man es leve | `e8_cara.py` los añade como piezas de un solo color, sin unir a la cuenca. Las señas no cierran los ojos: solo se ve en el parpadeo de 0,15 s en reposo |
| 13 | A 45°, líneas de los lentes pintadas en la mejilla y trozos oscuros detrás del cristal. En Woman, líneas finas en la frente | Man; Woman leve | **Probable, sin confirmar:** la textura de la cara sale de 6 vistas que ya traían los lentes y el pelo, y quedaron pintados en la piel de detrás (`e5t_bake.py`) |
| 17 | Vistos por detrás, los dos casi negros. Se ve en la lámina 11 | Los dos | Luces (`apps/web/src/avatar/scene.ts`): detrás hay una sola, alta y cálida; delante hay dos. Es el punto 4 de la Fase 5 |

### Prioridad baja: muy de cerca, o técnico

| N.º | Defecto | Avatar | Causa y nota |
|---|---|---|---|
| 15 | La articulación media se aplana con el dedo cerrado (0,59 a 0,75) | Los dos | Pesos lineales. En la imagen el puño se lee bien. En 6 palabras de Woman y 4 de Man también se hunde la del pulgar; la peor, COVID |
| 12 | El codo muy doblado se pellizca por dentro | Los dos | Pesos lineales. No se nota a tamaño normal |
| 14 | La mano derecha es un 5 % más grande que la izquierda (P-18) | Man | `e3_hands.py` mide el largo de cada mano por separado. En Woman no pasa, porque `e6` las llevó al mismo largo |
| 16 | Ranura fina en la base de la U (P-12) | Man | 0,028 palmas, bajo el límite de 0,04, pero en el zoom se ve. Nudillos separados y dedos finos. En Woman no se ve |

**Técnico, sin efecto a la vista:** los 4 avisos de Khronos por archivo (`NODE_SKINNED_MESH_NON_ROOT`), las aristas compartidas por más de dos caras (10 en cada mano, 128 y 57 en las cabezas), y 302 triángulos sin área en la cabeza de Woman y 4 en la de Man.

## Bordes abiertos

Un borde abierto no es un defecto si nunca se ve. Clasificados por lugar y mirando las láminas:

| Dónde | Woman (contornos · aristas) | Man | ¿Es un defecto? |
|---|---|---|---|
| Ojos: cuencas, párpados y globos | 6 · 426 | 8 · 465 | Normales de frente. En Woman se abre un hueco a 45° (08) |
| Boca | 9 · 53 | 10 · 66 | Normales: es el corte entre los labios |
| Cabeza: borde bajo del cuello y puntas de pelo | 36 · 624 | 1 · 104 | Normal en las puntas de pelo. En el cuello, sí (09 y 11) |
| Cuerpo: cuello, hombros y restos de pelo | 15 · 461 | 1 · 44 | **Sí** (09 y 11) |
| Cuerpo: huecos chicos bajo el pecho o la axila | 6 · 27 | ninguno | **Sí** (10) |
| Muñeca de las manos | 2 · 66 | 2 · 66 | Normal dentro de la manga. **Sí** cuando la mano gira y asoma (05) |

## Lo que está bien

| Qué | Resultado |
|---|---|
| Dedos que se atraviesan, 26 letras | Ninguno pasa el límite de 0,05; el mayor, 0,036 |
| Dedos que no cierran, en S y A | Ninguno: 0,151 el peor, con límite 0,17 |
| Piel estirada en Man | 0 en las 26 letras y en las 200 palabras |
| Revés a la vista en el zoom de Man | 42 de 104 imágenes, todas con manchas pequeñas (228 píxeles la mayor) junto a uñas y pliegues. En Woman, 92 de 104, y 10 pasan de 500 |
| Pesos | Todos los vértices suman 1 |

## Presupuesto

| | Woman hoy | Man hoy | Techo de la especificación | Pedido a los `*_i8.glb` de T16 |
|---|---|---|---|---|
| Peso | 4,97 MB | 5,04 MB | 15 MB | 6 MB cada uno |
| Triángulos | 52 884 | 58 660 | 60 000 | Woman 56 000 · Man 60 000 |
| Por mano | 5 379 | 5 379 | | 6 500 |
| Cuerpo · cabeza | 13 290 · 28 836 | 14 420 · 33 482 | | |
| Materiales · dibujos por cuadro | 4 · 5 | 4 · 5 | 8 · 12 | igual |
| Texturas | 2 048 px, 1,8 MB | 2 048 px, 1,4 MB | 2 048 px | igual |
| Huesos · expresiones | 57 · 52 | 56 · 52 | | los mismos nombres |

**A Man le quedan 1 340 triángulos.** Si T16 necesita más en sus manos, tendrá que quitarlos de la cabeza.

## Qué puede hacer T16, por orden

1. **Repartir el giro de la muñeca (06).** Lo ensayé solo en el banco: si el antebrazo se lleva la mitad del giro, las muñecas hundidas bajan de 54 a 2 en Woman y de 35 a 2 en Man (400 manos medidas en cada una), **y la mano no se mueve ni cambia de orientación**. El costo es que el peor codo empeora de 0,48 a 0,26 en Woman y de 0,43 a 0,32 en Man: hay que mirarlo. Es un
   cambio en `controller.ts`, no en el GLB. El reparto 60/40 ya existe ahí (`solveArm`), pero las señas no pasan por él (P-44).
2. **Pesos de la mano de Woman (01 y 02).** Usar el método de Man, o pasar sus pesos por cercanía. No se pueden copiar uno a uno: los vértices están en otro orden.
3. **Puntas de los dedos (03).** Corregir esa línea en una copia de `e3_hands.py`. Cambia el largo visible del dedo: hay que volver a medir las letras con contacto.
4. **Puño (04 y 05).** Un solo color en toda la tapa, y la mano más adentro de la manga.
5. **Mentón de Man y cuello de Woman (07 y 09).** Bajar el núcleo de cuello y quitar del cuerpo los restos de la cabeza.

Los scripts están en `assets_src/avatar_asl/scripts/` y no se editan: se trabaja en copias `_i8`. Blender 4.5.18 está instalado, y las etapas `stages/e1` a `e9` existen para los dos.

## Cómo se midió

- **Matriz:** 26 letras × 2 avatares × 4 vistas del zoom, 208 imágenes en color y 208 del revés. **Miradas todas** las de color.
- **Extremas:** 18 poses × 2 avatares × 5 ángulos.
- **Palabras:** 200 al azar, 6 cuadros, las dos manos.
- **Autoprueba:** la medida detecta un triángulo dado vuelta, un hueco y un nudillo con los pesos cambiados. El giro medido en poses de ±80° da −79° y 81°.
- **"Revés a la vista":** se pinta de magenta la cara interior de la malla. Solo se ve por un hueco o donde la piel se pliega.

```bash
node tools/audit/validar_glb.mjs                                  # validador de Khronos
for q in matriz extremas medidas cara giro defectos autoprueba; do node tools/audit/cargador.mjs auditoria_malla.ts $q; done   # ~1,5 min
for k in 0 1 2 3; do node tools/audit/cargador.mjs auditoria_malla.ts palabras $k 4 & done; wait                              # ~10 s
node tools/audit/cargador.mjs auditoria_malla.ts resumen          # escribe docs/audit/avatares_t15.json
```

## Límites

- **Ninguna persona que domine ASL lo ha mirado.** La prioridad sale de los criterios de D-I8-66 y de mirar las láminas.
- **El codo es orientativo.** Ensanché su anillo de medida, porque en Woman solo tenía 2 puntos. Eso bajó el de Man unas 4 centésimas: la cifra no se compara con el límite de 0,60.
- **El ensayo del giro** usa un cuadro por palabra y no se miró en imagen.
- **Los avatares públicos** (`?avatar=legacy`) no se auditaron: la tarea pedía los activos.
- Las imágenes se dibujaron sin tarjeta gráfica (SwiftShader). La forma es la misma; el suavizado de bordes puede variar.

## Candidatos de T16

Fecha: 2026-12-25. Criterios en D-I8-67, fijados antes de construir. **Son los activos desde D-I8-69,** por decisión de la persona; los anteriores se ven con `?activos=antes`.

| Avatar | Archivo candidato (`apps/web/public/models/`, fuera de git) | SHA-256 |
|---|---|---|
| Woman | `avatar_asl_mujer_i8.glb` | `a546ead9322609afa860ad68682d510a3927b0136148620e17d3739fc5464458` |
| Man | `avatar_asl_hombre_i8.glb` | `7e718d22a88211d5eda92420949026e0c21f820c5b63769fe473488c5a4ab801` |

Los escribe `tools/avatars/avatar_i8.py` a partir de los activos, sin Blender. Las mismas entradas dan los mismos bytes.

### Qué pasó con cada defecto

| N.º | Estado | Cómo |
|---|---|---|
| 01, 02 | **Corregido** | La mano de Woman pasa a ser la de Man a su escala. Era la misma malla, con los pesos mal hechos |
| 03 | **Corregido** | Puntas redondas y uñas nuevas. Los dedos miden lo mismo |
| 04 | **Corregido** | La manga termina en un puño liso y cerrado, con el interior oscuro |
| 05, 06 | **Corregido** | La mano entra 4,3 cm en la manga. La parte que se adelgaza al girar queda dentro del puño, donde no se ve |
| 07 | **Corregido** | La barba vieja del cuerpo se quitó. La nueva va unida a la cara y se mueve con la boca |
| 09 | **Mejor, con restos** | Woman: quedan bordes pequeños junto al escote |
| 17 | **Mejor** | Luz suave desde atrás. De espaldas, los píxeles casi negros bajan del 64 al 47 % en Woman y del 54 al 34 % en Man |
| 11 | **En parte** | Woman: 100 triángulos de pelo suelto menos. Quedan mechones en los hombros y la banda oscura en la nuca de Man |
| 08, 10, 12, 13, 14, 15, 16 | **Pendiente** | Párpados, axila y costados, codo, cara a 45°, mano izquierda de Man, nudillos y ranura de la U |

### Medidas, activo → candidato

| Medida | Woman | Man | ¿Cumple? |
|---|---|---|---|
| Letras sin fallas, de 26 | 26 → 26 | 26 → 26 | Sí |
| Palabras sin fallas, de 1 951 | 1 516 → 1 526 | 1 555 → 1 556 | |
| Palabras que **empiezan** a fallar | 0 (PHARMACIST se corrigió aparte) | 0 | Sí |
| Medidas que fallan en más señas | ninguna | ninguna | Sí |
| M1 y M2 | aciertan igual | aciertan igual | Sí |
| Piel estirada: peor letra · palabras con 10 o más | 39 → 0 · 85 → 0 | 0 → 0 · 0 → 0 | Sí |
| Revés a la vista: imágenes de 104 · peor | 92 → 27 · 1 548 → 149 px | 42 → 22 · 228 → 100 px | Sí |
| Muñeca bajo 0,75 · bajo 0,60, en 200 palabras | 106 → 0 · 45 → 0 | 78 → 0 · 26 → 0 | Sí |
| Otras articulaciones: la que más baja | base del índice, 0,916 → 0,900 | punta del meñique, 0,744 → 0,738 | Sí |
| Codo, peor valor | 0,456 → 0,456 | 0,412 → 0,412 | Sí |
| Dedos que se atraviesan (límite 0,05) | 0,036 → 0,045 | 0,035 → 0,044 | Sí, con menos margen |
| Dedos que no cierran, S y A (0,17) | 0,151 → 0,135 | 0,148 → 0,136 | Sí |
| Ranura de la U (0,04) | 0,009 → 0,020 | 0,028 → 0,029 | Sí |
| Encuadre del zoom | 0 cuadros fuera | 0 cuadros fuera | Sí |
| Deletreo y modo zurdo | las mismas 2 líneas que hoy (P-18) | | Sí |
| Khronos | 0 errores, 4 avisos | 0 errores, 4 avisos | Sí |
| Peso · triángulos | 5,01 MB · 53 973 | 5,08 MB · 59 925 | Sí |
| Por mano, como mucho (6 500) | 5 597 | 5 629 | Sí |

"Palabras sin fallas" sale del banco oficial, con todas sus medidas. Las letras y palabras viejas, que ya nadie ve, también se midieron: ahí empieza a fallar AWFUL (Woman), otras 5 palabras suman una segunda falla, y `atraviesa` falla en 3 letras más en Woman y en 1 más en Man.

**PHARMACIST.** En el primer intento empezaba a fallar en Woman: las manos quedaban a 28,1 mm, con límite 25. En el avatar activo estaban a 24,7, tampoco se tocaban, y en el video sí se tocan. Se corrigió la seña, no el límite ni el GLB: ahora se tocan en los dos avatares, activos y candidatos (D-I8-68). **Con la versión anterior de la seña, el candidato volvería a fallar ahí.**

### Lo que se probó y se descartó

- **Repartir el giro con el antebrazo**, que era lo recomendado en T15. Ningún reparto cumplió la regla del codo: el peor pasaba de 0,46 a 0,38 en Woman y de 0,41 a 0,34 en Man. Además, la manga saltaba hasta 59–99° de un cuadro a otro. Llevar la muñeca dentro del puño lo resuelve sin tocar el movimiento.
- **Una luz direccional desde atrás.** Hacía brillar el costado de la ropa. Se cambió por una luz ambiente, que no da brillo.
- **Quitar el resto de camisa de la nuca de Man.** Dejaba huecos a la vista.

### Cómo repetirlo

```bash
/home/seven/asl/.venv/bin/python tools/avatars/avatar_i8.py                # construye los dos; --sin paso los apaga por separado
node tools/audit/cargador.mjs candidato.ts comparar                        # anterior contra activo en todo el catálogo (~2 min)
node tools/audit/cargador.mjs candidato.ts mirar salida.jpg "man@antes S en:rightHand:0.2:45"   # imágenes sueltas; `@antes`, el anterior
SIGNSEAL_AVATARES=antes node tools/audit/fidelidad.mjs --todo              # con esa variable, el banco mide los anteriores y escribe en tools/audit/out/t15/
```

`SIGNSEAL_AVATARES=antes` vale también para `auditoria_malla.ts`, `deletreo.mjs` y `encuadre.mjs`. Los números están en `docs/audit/avatares_t16.json`.

### Límites

- **Nadie que domine ASL ha visto los candidatos.** Miré las 208 imágenes del alfabeto y las 16 láminas de defectos.
- La barba de Man conserva el volumen de la vieja, porque las señas que tocan el mentón se ajustaron a ella. De perfil sobresale un poco.
- El puño es de un solo color, sin el tejido de la manga.
- Las imágenes se dibujaron sin tarjeta gráfica (SwiftShader).
