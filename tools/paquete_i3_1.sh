#!/usr/bin/env bash
# Arma docs/paquete_para_claude_i3_1/ y su zip (I3.1). Documentos, salidas de pruebas y capturas de avatares/interfaz.
set -euo pipefail
cd "$(dirname "$0")/.."
P=docs/paquete_para_claude_i3_1
rm -rf "$P" docs/paquete_para_claude_i3_1.zip
mkdir -p "$P/capturas"
cp docs/reporte_i3_1_para_claude.md docs/diagnostico_i3_1.md docs/estado_i3_1.md docs/bitacora_i3_1.md docs/pruebas_i3_1.md \
   docs/ida_y_vuelta_escala_mano.md docs/ida_y_vuelta_escala_mano.json "$P/"
awk '/^## I3.1 /{on=1} on' docs/decisiones.md | sed '1i # Decisiones D-I3.1 (extracto de docs/decisiones.md)\n' > "$P/decisiones_i3_1.md"
git log --stat --format='%n%h %ad %s' --date=format:'%Y-%m-%d %H:%M' integracion-i3..HEAD > "$P/git_log.txt"
git diff --stat=200 integracion-i3..HEAD > "$P/arbol_cambios.txt"
C=tools/avatars/out/capturas_i3_1
cp $C/*.png "$P/capturas/"
cp /tmp/claude-1000/s/213088062442/scratchpad/i31/diag_antes_docker.png "$P/capturas/diag_antes_lienzo_vacio.png" 2>/dev/null || true
cat > "$P/capturas/LEEME.md" <<'X'
# Capturas I3.1 (solo avatares e interfaz; sin cámara, sin personas)
- diag_antes_lienzo_vacio.png — ANTES: build de I3 en Docker con GPU real; lienzo vacío (ventana con interfaz; el texto "arm" y el selector abierto los causó el teclado del escritorio, no la página).
- lookup_{woman,man}_{1440,390}.png — Look up sin texto: el avatar signa "hello" (producción, https://localhost).
- sena_thank_you.png — 3 momentos de "thank you" con Woman y Man.
- error_carga.png — mensaje si el GLB no carga (404 simulado en la prueba).
- status_avatares.png — /status, tarjeta "3D signers" (con el 404 simulado de la captura anterior).
- f4_escala_mano_{woman,man}.png — Fase 4: mano ×1,0 / 1,1 / 1,2 / 1,3 — letra A de frente y de lado, "thank you" en el mentón.
X
cat > "$P/00_LEEME.md" <<'X'
# Paquete para Claude — I3.1 (el avatar tiene que verse y signar; solo Woman y Man)
Empieza por `reporte_i3_1_para_claude.md` (acciones de la persona primero). Luego `diagnostico_i3_1.md` (causa con
evidencia), `decisiones_i3_1.md` (D-I3.1-01…07), `pruebas_i3_1.md` (salidas), `ida_y_vuelta_escala_mano.{md,json}`
(Fase 4), `estado_i3_1.md`, `bitacora_i3_1.md`, `git_log.txt`, `arbol_cambios.txt` y `capturas/` (ver su LEEME).
`paquete_para_claude_i3.zip` es el paquete de I3, incluido por si no se subió.
X
cp docs/paquete_para_claude_i3.zip "$P/" 2>/dev/null || echo "(sin paquete I3)"
(cd docs && zip -qr paquete_para_claude_i3_1.zip paquete_para_claude_i3_1)
ls "$P/capturas" | grep -c png
du -h docs/paquete_para_claude_i3_1.zip
realpath docs/paquete_para_claude_i3_1.zip
