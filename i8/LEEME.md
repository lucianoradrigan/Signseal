# Signseal I8: cómo ponerlo a trabajar

Claude Code recorre 22 tareas en orden, una sesión por tarea, y el script comprueba cada una antes de pasar a la siguiente.

## 1. Copiar

Descomprime el ZIP **en la raíz del repo** (donde está `package.json`):

```bash
cd /home/seven/asl/signseal
unzip ~/Descargas/signseal_i8.zip
```

Quedan `CLAUDE_SIGNSEAL_ROUTINE.md` y la carpeta `i8/`. No reemplaza ningún archivo del proyecto.

**No apliques el parche de letras a mano:** lo hace la tarea T02. Si ya aplicaste una versión anterior, deshazla o haz commit antes de empezar.

## 2. Revisar

```bash
bash i8/ejecutar.sh --revisar
```

Dice qué falta, sin cambiar nada. Pide Node 24, Claude Code 2.1.302 o superior con sesión iniciada, los modelos en su ruta, git sin cambios pendientes y espacio para el respaldo.

## 3. Probar con la primera tarea

```bash
I8_HASTA=T01 bash i8/ejecutar.sh
```

Conviene mirar esta: confirma que los permisos y la sesión funcionan.

## 4. Dejarlo trabajando

```bash
nohup bash i8/ejecutar.sh > /dev/null 2>&1 &
```

La computadora debe quedar encendida y sin suspenderse. En Linux con systemd puedes impedir la suspensión:

```bash
nohup systemd-inhibit --what=sleep:idle bash i8/ejecutar.sh > /dev/null 2>&1 &
```

Para ver el avance:

```bash
bash i8/ejecutar.sh --estado
tail -f i8/registro/progreso.log
```

## Si se detiene

Lee la última línea de `i8/registro/progreso.log`, resuelve lo que indique y vuelve a ejecutar el mismo comando: sigue donde quedó. Las tareas parciales no se repiten solas; para reintentarlas:

```bash
I8_REINTENTAR=1 bash i8/ejecutar.sh
```

Ante un límite de uso o un error de red, espera y reintenta.

## Qué protege

- Antes de empezar copia tus archivos privados (avatares, letras, clips y `assets_src/avatar_asl`) a `~/signseal_respaldo_i8/` y verifica la copia.
- Después de cada tarea comprueba que esos archivos y `modelos-v1.0.1` siguen idénticos, que nada privado entró a git y que pasan las pruebas unitarias. Si cambia un original, se detiene.
- Trabaja en la rama `i8-fidelidad`, sin `git push`. Tu rama actual no cambia.
- No reentrena ni activa modelos. Los avatares nuevos quedan como candidatos.

Claude Code usa el modo automático de permisos: un clasificador revisa las acciones y lo que necesitaría tu aprobación se deniega. Reduce el riesgo, pero no lo elimina; por eso existen el respaldo y las comprobaciones.

## Consumo

Son 22 sesiones largas con esfuerzo alto, y pueden ser más si hay reintentos. Puede ocupar varios días y agotar el límite de tu plan. Si pagas por uso, pon un tope estimado por intento, por ejemplo `I8_USD=20 bash i8/ejecutar.sh`.

## Al volver

1. `docs/audit/INFORME_FINAL.md`: qué mejoró y qué sigue mal.
2. `i8/PENDIENTES.md`: decisiones que te esperan.
3. `docs/GUIA_SUPERVISION.md`: cómo revisar y escribir correcciones en `/review`.

Para descartar todo: vuelve a tu rama con `git switch main` y borra `apps/web/public/avatars/private/i8/`.

## Contenido

| Archivo | Para qué |
|---|---|
| `CLAUDE_SIGNSEAL_ROUTINE.md` | Rutina técnica: hallazgos, reglas, medición y fases |
| `i8/TAREAS.md` | Las 22 tareas y cuándo está lista cada una |
| `i8/INSTRUCCIONES_AUTONOMAS.md` | Qué hacer sin nadie que responda |
| `i8/ejecutar.sh`, `i8/tareas.tsv` | Ejecutor y orden de tareas |
| `i8/correccion_letras_v2.patch` | Corrección de T, U, R, I y J |
| `i8/herramientas/` | Medición de letras y de mallas |
| `i8/referencia/` | Imágenes de las letras. En `01_…`, la T y la J son una versión ya reemplazada por `02_…` y `03_…` |
