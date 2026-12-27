# Pendientes para la persona

Nada de esto detiene la serie. Entre paréntesis, la tarea que lo anotó.

## Qué puedes aportar

- **15 minutos con tu cámara, lo que más ayuda** (N01). `pn/uso/` está vacío. Enciende el registro de uso en Settings, con la casilla de los puntos; haz 4 o 5 sesiones de Word practice y deja el zip en `pn/uso/`. Sin eso, nadie sabrá si las palabras mejoran contigo: para medir solo hay 4 personas, y ya se usaron al ajustar el modelo. **N02 añade dos motivos:** no se sabe con qué frecuencia tus manos salen del cuadro (cuando pasa, se pierden hasta 28 puntos de acierto) ni a cuántos cuadros por segundo va tu computador (de 30 a 8 se pierden 12).
- **Dos videos que YouTube no dejó descargar** (N01): respondió 403 y 429, y no se insistió. **No hacen falta:** los otros cubren del 0 al 100, 1 000 y 1 000 000. Si quieres sumarlos, ponlos en `/mnt/datos/asl-datset/videos/Numbers/` con estos nombres:
  - `20131111 - Numbers_1_to_30_ASL_-_American_Sign_Language [hFCXyB6q2nU].mp4`
  - `20180403 - ASL_Numbers_1-100_Sign_Language_Numbers [jjvzIgFNY9Q].mp4`
- **Un video de WHOSE** (N01). No hay ninguno en el disco; sin él, esa pregunta no aparece.

## Qué debes confirmar

- **Licencia de asl-signs** (N01). La copia local dice CC BY 4.0, con el aviso de confirmarla en las reglas de Kaggle, que piden iniciar sesión: https://www.kaggle.com/competitions/asl-signs/rules. Importa sobre todo si algún día se publica un modelo reentrenado (N10).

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

## Para tener en cuenta

- **Para que Word practice te entienda mejor** (N02): deja los dos hombros y espacio debajo de las manos dentro del cuadro. Desde N03 la app avisa si no es así. Estar algo lejos importa mucho menos.
- **Otro proyecto ocupaba el procesador durante las medidas de rendimiento** (N01). Las letras dieron 13 cuadros por segundo; el informe anterior dio 24. El código es el mismo y la carga es la causa probable, sin comprobar. Si la máquina está libre, las cifras de N03 y N11 serán más fiables.
