# Registro de decisiones I8

Las decisiones anteriores (D-I1 a D-I7) están en `docs/decisiones.md`. Los umbrales de medición se fijan aquí **antes**
de medir; si después cambian, se anota por qué.

## D-I8-01 — La línea base se mide sobre los activos privados (T01, 2026-12-23)

Los archivos de referencia para comparar "antes y después" son los que se ven hoy en esta máquina, identificados por
SHA-256 en `inventario_visible.json`, no los versionados en git. El avatar público se mide aparte con `?avatar=legacy`.

## D-I8-02 — El inventario versionado no lleva datos de los videos (T01, 2026-12-23)

`inventario_visible.json` guarda glosa, fuente, fps, cuadros, duración, resolución y los 12 primeros caracteres del
SHA-256 de cada clip. No guarda landmarks, títulos ni identificadores de los videos con derechos reservados.

## D-I8-03 — Las mediciones de rendimiento de T01 no reemplazan las de referencia (T01, 2026-12-23)

La E2E completa reescribe `docs/rendimiento.json` y `docs/rendimiento_i3.json`. Esta corrida se hizo con otro proceso
usando la GPU y varios núcleos, así que se restauraron los archivos versionados, igual que en I4.

## D-I8-04 — `touch` se guarda como texto por mano (T02, 2026-12-23)

Un clip lleva `touch: { right: "--ii-m" }`: un carácter por cuadro (`i` índice, `m` medio, `-` nada), y solo si hay algún
contacto. Se eligió por ser compacto y compatible: `version` sigue en 1, los clips sin el campo se leen igual y un carácter
desconocido cuenta como "sin contacto".

## D-I8-05 — `wordClip` no arrastra el contacto de los landmarks (T02, 2026-12-23)

Al conservar `touch`, regenerar los 10 clips limpios habría guardado contactos que hasta ahora se perdían: YES (puño) con
pinza sostenida y NO alternando entre índice y medio, mientras EAT, que sí lo necesita, no tendría ninguno. Como sus dedos
salen de la biblioteca, el contacto medido se descarta. Si una forma debe cerrar con el pulgar, hay que marcarlo en la
biblioteca (T07 y T10).

## D-I8-06 — Los clips se llevan a 30 fps por tiempo, y solo si se nota (T03, 2026-12-23)

Fijado antes de medir. El reproductor sigue trabajando a 30 cuadros por segundo; cada clip de video se remuestrea al entrar
según su `fps`, con interpolación lineal de los landmarks y antes del solver, cuyo suavizado está ajustado a 30 fps.

- **Criterio:** del primer al último cuadro, la duración mostrada a 1× difiere de la del video en 1 cuadro (1/30 s) o menos.
- **Tolerancia:** si el desfase acumulado en todo el clip es menor que medio cuadro, el clip no se toca. A 29,97 fps eso
  incluye cualquier clip de hasta unos 500 cuadros; interpolarlo solo suavizaría la mano sin corregir nada visible.
- **Sin `fps`, o con un valor no válido:** se supone 30, como hasta ahora. Las 205 plantillas asl-signs son de 30.

## Umbrales

Pendientes: se calibran y congelan en T06. Hasta entonces rige la propuesta de §5 de la rutina.
