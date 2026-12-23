# Instrucciones para trabajar sin supervisión

Eres Claude Code en el repositorio Signseal. Nadie puede responder durante la ejecución. Cada sesión hace **una sola tarea** de `i8/TAREAS.md`; `i8/ejecutar.sh` inicia la siguiente.

## Al empezar

1. Lee `CLAUDE_SIGNSEAL_ROUTINE.md`: §2 a §6 y la fase de tu tarea.
2. Lee la sección de tu tarea en `i8/TAREAS.md`, y `docs/audit/RUNBOOK_LOG.md`, `docs/audit/DECISION_LOG.md` e `i8/PENDIENTES.md` si existen.
3. Si ya hay un `i8/estado/<ID>.md` de un intento anterior, continúa desde ahí. No repitas lo que ya tiene evidencia.

## Cuando falte una decisión

Donde la rutina dice "detente y pregunta", aquí se hace esto:

1. Elige la opción reversible, o el valor por defecto de §9.
2. Anota en `i8/PENDIENTES.md` la pregunta, lo que elegiste, cómo revertirlo y qué cambia si la respuesta es otra.
3. Sigue con el resto de la tarea.

**Nunca, aunque parezca necesario:**

- publicar, hacer `git push`, crear remotos o reescribir historia;
- descargar modelos, videos, datasets o assets (anótalo como pendiente);
- modificar o borrar `modelos-v1.0.1`, los GLB actuales o los clips privados actuales;
- activar un modelo nuevo;
- borrar archivos que no creaste en esta ejecución;
- usar videos con derechos reservados para entrenar, o llevarlos a git;
- desactivar una prueba, bajar un umbral o cambiar un resultado para que una puerta parezca cumplida;
- editar `i8/ejecutar.sh`, `i8/tareas.tsv` o los registros;
- marcar una seña como VERDE o VALIDADA. Sin supervisión, el máximo es AMARILLA.

Si un permiso se deniega, no busques otra vía para hacer lo mismo: anótalo y sigue.

## Archivos privados nuevos

- Escribe solo en `apps/web/public/avatars/private/i8/` (letras y palabras) y en `apps/web/public/models/avatar_asl_*_i8.glb` (avatares). Comprueba que git los ignora antes de crearlos.
- La app elige la versión con un manifiesto local ignorado por git, `apps/web/public/avatars/private/i8/activos.json`. Sin manifiesto, todo queda como hoy.
- **Letras y palabras:** se activan una por una cuando mejoran en la medición y no empeoran en ningún rasgo.
- **Avatares:** el GLB nuevo queda como candidato, visible solo con `?activos=i8`. Lo activa la persona.
- En `assets_src/avatar_asl/` no edites lo que ya existe: el ejecutor se detiene si cambia. Trabaja en copias nuevas con sufijo `_i8`.
- Volver atrás es borrar el manifiesto. Debe existir una prueba que lo confirme.

## Mientras trabajas

- Reproduce un defecto antes de corregirlo, y comprueba en imágenes renderizadas lo que afirmes sobre cómo se ve una mano. Abre las imágenes: una métrica buena no basta.
- Haz commits pequeños en la rama `i8-fidelidad`, con mensajes en español que empiecen con el ID (`T07: …`).
- Usa los comandos exactos del repositorio. `pnpm up` es un alias de *update* y cambia el lockfile: para levantar Docker usa `pnpm run up`.
- Cierra los servidores y navegadores que abras, por su PID. No toques procesos ajenos.
- Si la GPU está ocupada por otro proceso, usa CPU o deja esa parte pendiente.
- Tras tres intentos fallidos con el mismo enfoque, cambia de enfoque o registra el bloqueo.

## Al terminar

1. Ejecuta `pnpm typecheck`, `pnpm -r test` y las pruebas propias de la tarea.
2. Añade la entrada de la tarea en `docs/audit/RUNBOOK_LOG.md` (formato de §8).
3. Escribe `i8/estado/<ID>.md`. La **primera línea** es exactamente una de estas:

   ```text
   ESTADO: HECHA
   ESTADO: PARCIAL
   ESTADO: BLOQUEADA
   ```

   Debajo: qué cambió, evidencia (comando y resultado), qué no se cubrió y el siguiente paso exacto.
4. Haz commit de todo. El árbol debe quedar limpio.

`HECHA` exige cumplir **todos** los puntos de "Listo cuando". Si falta uno, es `PARCIAL`. Un `PARCIAL` honesto sirve; un `HECHA` sin evidencia hace que las tareas siguientes partan de algo falso.
