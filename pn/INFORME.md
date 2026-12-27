# Informe: palabras, números y categorías

27 de diciembre de 2026 · rama `palabras-y-numeros`, 11 tareas sobre `main` (`eb33d76`) · sin publicar

## En resumen

- **Los cinco puntos que pediste están hechos,** con dos límites: la cámara revisa los números del 2 al 9 y no el 1, y las preguntas siguen sin convencerte (pediste rehacerlas y falta).
- **La cámara acierta más palabras: de 50 a 63 de cada 100,** medido con grabaciones de 2 personas y no contigo. Nadie lo ha probado con una webcam.
- **Ninguna persona que domine ASL ha revisado** los números, las preguntas ni los textos que explican en qué fijarse. Los miré yo, que no domino ASL.

**Qué necesito de ti:** probar la lista del final (unos 40 minutos) y decidir los tres puntos de "Qué debes decidir". Recomiendo no pasar esto a `main` antes de probarlo.

```bash
cd /home/seven/asl/signseal && git switch palabras-y-numeros && pnpm dev      # http://localhost:5173
```

`https://localhost` sigue con la versión anterior.

## Tus cinco puntos

| | Antes | Ahora |
|---|---|---|
| **1. Reconocer mejor las palabras** | Acierta 50,2 % | Acierta 63,4 %, con el mismo modelo. Además, te dice cómo encuadrarte |
| **2. Words por categorías** | Una lista de 1 916 palabras seguidas | Primero nueve preguntas, luego 23 categorías, y una búsqueda siempre a la vista |
| **3. Settings como engranaje** | Una palabra más del menú | Un engranaje a la derecha; en el celular, ícono y palabra |
| **4. Inicio con el estado del proyecto** | No lo decía | Tres listas: qué funciona hoy, qué está en curso y qué viene |
| **5. Numbers** | No existía | Entre Spelling y Words: aprender de 0 a 100, 1 000 y 1 000 000, contar, adivinar y practicar con la cámara |

## Las cifras, antes y después

**Reconocimiento de palabras,** a 15 cuadros por segundo. "Antes" y "Ahora" son los mismos 6 887 intentos; entre corchetes, el intervalo del 95 %.

| | Antes | Ahora | Diferencia |
|---|---|---|---|
| Hace la seña pedida y la app dice "correcto" | 50,2 % | 63,4 % | **+13,2 [9,9 a 17,9]** |
| Hace una seña **parecida** y la app dice "correcto" | 1,3 % | 1,9 % | +0,6 [0,3 a 0,9] |
| Hace **cualquier otra** y la app dice "correcto" | | | +0,04 [0,02 a 0,06] |
| La seña que más pierde | | | −5 |

- **Son 2 personas de validación, y sus grabaciones ya se habían usado al ajustar el modelo.** La cifra es optimista. Con las 4 personas que hay, incluidas las 2 con las que se eligió, va de 56,9 a 66,9 %.
- **No mejora a todas las distancias.** Con dos señas de otro conjunto (PopSign): +3,2 con el video entero, y −0,6 más lejos, con los hombros al 30 % del ancho.
- **Entrené otro modelo y no lo activé.** Acierta 1,4 puntos más [0,8 a 1,9], pero CEREAL pierde 24 y BOOK y NIGHT bajan 6,4 en PopSign. Los límites, fijados antes, eran 15 y 1.

**Números con la cámara,** con fotos de 8 personas y un modelo que no había visto a cada una:

| | Meta | Resultado |
|---|---|---|
| Del 2 al 9, por número | 80 % | De 97,9 a 100 % |
| Del 2 al 9, por persona | 90 % | De 97,3 a 100 % |
| El 1 | 80 % | **77,5 %**: no se pide |

**Señas del avatar:**

| | Antes | Ahora |
|---|---|---|
| Palabras en Words | 1 916 | 1 986 |
| Con "Low accuracy" | 1 033 (54 %) | 1 015 (51 %) |
| De las siete preguntas principales, con "Low accuracy" | 5 | 1: WHEN |
| Números de 0 a 100, 1 000 y 1 000 000 | 35, y 14 de ellos fallaban | 103, sin avisos |
| Aprobadas por una persona | 0 | 0 |

**"Sin aviso" no quiere decir correcta,** solo que ninguna medida automática falló.

## Qué sigue mal

- **Las preguntas, en parte.** *(Actualizado el 27, después de la serie.)* WHO, WHAT, WHERE y WHEN ya salen de uno de tus ocho videos, y ninguna de las siete lleva "Low accuracy"; están en la rama `preguntas-wh`. Las cejas bajan lo que permite el avatar, que es poco, sobre todo en Man. HOW MUCH se ve igual que HOW MANY, y WHOSE no aparece porque no hay video.
- **La mitad de las palabras lleva "Low accuracy".** Esta serie solo tocó preguntas y números.
- **Números dudosos:** 13, 66, 77, 88, 99 y 0. Son los primeros que debería mirar alguien que domine ASL.
- **La cámara falla con el 1** si dejas el pulgar al lado del índice. Y pide todos los números con la palma hacia ella, aunque al contar del 1 al 5 la palma va hacia ti.
- **Algunas señas casi no se reconocen:** THERE y HEAR quedan en 14 y 21 %; GO, FAST, CLOUD, AFTER y QUIET, por debajo de 35 %.
- **En una versión pública no habría números,** y de las nueve preguntas saldrían tres. Las demás vienen de videos con derechos reservados.

## Qué debes decidir

| | Hoy | Recomiendo |
|---|---|---|
| **¿Pasar esto a `main`?** El repositorio es público | No se pasó | Después de tu prueba. Antes del push, decide si `pn/INVENTARIO.md` puede llevar los minutos en que sale cada tema en los videos con derechos reservados. No hay imágenes ni puntos |
| **¿Aceptar más señas a cambio de más errores?** | La regla que daba 3 puntos más de acierto quedó fuera por 0,05: la app aceptaría una parecida el 2,4 % de las veces, y no el 1,9 % | Dejarla fuera hasta que pruebes. Si la app te rechaza señas que sí hiciste bien, actívala |
| **¿Tocar dos carpetas que esta serie tenía vetadas?** | `packages/asl-core`, para que bajen las cejas, e `infra/`, para que 68 números tengan su video al lado en `https://localhost` | Sí a las dos. Las cejas, solo en las preguntas |

**Lo que más ayudaría:** 15 minutos tuyos de Word practice con el registro de uso encendido (Settings, con la casilla de los puntos). Es la única forma de saber si mejora contigo.

Las decisiones menores que tomé en tu lugar, cada una con cómo cambiarla, están en `pn/PENDIENTES.md`.

## Cómo volver atrás

| Para deshacer | Cómo |
|---|---|
| **Todo** | `git switch main`, y copiar `pn/registro/indices/N01/` sobre `apps/web/public/avatars/private/i8/`. Lo segundo devuelve las señas de antes, que están fuera de git. `main` no se tocó |
| **El reconocimiento de palabras** | Abre `/practice/words?palabras=antes`; con `?palabras=ahora` vuelve |
| **Una pregunta o un número** | D-PN-17.21 y D-PN-18.28, en `docs/audit/DECISION_LOG.md` |
| **Una tarea** | `git log --oneline main..` las muestra por su ID. Deshaz desde la última hacia atrás, con `git revert` |

## Validación

| | Al empezar (N01) | Ahora |
|---|---|---|
| Pruebas de código (web, visión y lógica ASL) | 1 349 | 1 441; las 3 omitidas son las mismas |
| Pruebas en el navegador, los archivos que corrió N01 | 226 | 247 |
| Pruebas en el navegador, la suite completa | No se corrió | 505 pasan, 0 fallan y 3 se omiten a propósito |
| Servidor y analizador | No se corrieron | 131 y 5 |
| Tipos, contraste y build | Pasan | Pasan |

**Velocidad de la cámara,** en cuadros por segundo y sin tarjeta gráfica, el peor caso. Medí las dos versiones alternadas, en la misma sesión:

| | Antes | Ahora |
|---|---|---|
| Word practice | 8,6 | **14,2** |
| Letras | 21,6 | 23,3 |
| Labs | 17,2 | 17,1 |

- **Los archivos privados que ya existían y los modelos no cambiaron.** Nada privado sale por la red (474 de 474 peticiones) ni entra en la versión pública.
- **Un revisor sin contexto previo leyó todo el cambio** y volvió a calcular las cifras principales: cuadran. No encontró nada grave.
- **Entre esa revisión y las capturas salieron siete defectos, ya corregidos.** El que más se notaba: en 2, 7 y 12, el recuadro de la mano mostraba medio cuerpo. El detalle está en D-PN-22.

**Lo que las pruebas no cubren:** usan manos y cuerpos sintéticos, o un video. No reemplazan tu cámara, un celular real ni un lector de pantalla.

## Lista para probar con la cámara

Sin marcar: nadie la ha hecho. Las pruebas 7 y 8 sirven más con una persona que domine ASL.

| Hecho | # | Prueba | Debe pasar |
|---|---|---|---|
| [ ] | 1 | Word practice, 3 sesiones, a tu distancia normal | Aciertas más que antes con las mismas señas. Para comparar, `?palabras=antes` |
| [ ] | 2 | Hacer **otra** seña a propósito, 10 veces | No dice "correcto" |
| [ ] | 3 | Alejarte dos pasos | Sigue reconociendo, o dice que te acerques |
| [ ] | 4 | Engranaje, en el computador y en el celular | Lo encuentras sin buscar y abre Settings |
| [ ] | 5 | Leer el inicio | Se entiende qué funciona, qué está en curso y qué viene |
| [ ] | 6 | Words: las preguntas y tres categorías | Las palabras están donde las buscarías |
| [ ] | 7 | Las 7 preguntas junto a su video ("Reference video", en "More controls") | Se parecen; las que no, llevan aviso |
| [ ] | 8 | Numbers → Learn, del 0 al 20, junto al video | Palma, pulgar y movimiento iguales |
| [ ] | 9 | Numbers → Count, del 1 al 20 | Se puede seguir y repetir al mismo ritmo |
| [ ] | 10 | Numbers → Guess | Las respuestas correctas lo son |
| [ ] | 11 | Numbers → Practice, **del 2 al 9** (el 1 no se pide), con la palma como enseña el avatar | Los reconoce; el 5 no pausa |
| [ ] | 12 | Practice letters y Letter speed | Igual que antes |

El celular se prueba con la pantalla estrecha del navegador: el acceso desde un teléfono (`--lan`) sigue sin probarse.
