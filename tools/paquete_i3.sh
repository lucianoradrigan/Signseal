#!/usr/bin/env bash
# Arma docs/paquete_para_claude_i3/ y su zip (I3). Solo documentos, JSON y capturas de avatares/interfaz.
set -euo pipefail
cd "$(dirname "$0")/.."
P=docs/paquete_para_claude_i3
rm -rf "$P" docs/paquete_para_claude_i3.zip
mkdir -p "$P/capturas"
cp docs/reporte_i3_para_claude.md docs/auditoria_i3.md docs/estado_i3.md docs/bitacora_i3.md docs/assets_3d.md \
   docs/avatares_validacion.md docs/avatares_validacion.json docs/ida_y_vuelta.md docs/ida_y_vuelta.json \
   docs/ida_y_vuelta_mano_plantilla.md docs/ida_y_vuelta_mano_plantilla.json docs/contrato_animacion.md \
   docs/tokens_y_contraste.md docs/pruebas.md docs/checklist_visual_i3.md "$P/"
cp docs/rendimiento_i3.json "$P/rendimiento.json"
cp docs/rendimiento_i3_e2e_bajo_carga.json "$P/rendimiento_suite_e2e_bajo_carga.json"
# solo las decisiones D-I3
awk '/^### D-I3-/{on=1} /^### D-[^I]|^### D-I[0-24-9]/{on=0} on' docs/decisiones.md | sed '1i # Decisiones D-I3 (extracto de docs/decisiones.md)\n' > "$P/decisiones_i3.md"
git log --stat --format='%n%h %ad %s' --date=format:'%Y-%m-%d %H:%M' integracion-i2..HEAD > "$P/git_log.txt"
{ echo "# git diff --stat integracion-i2..HEAD"; git diff --stat=200 integracion-i2..HEAD; echo; echo "# archivos nuevos"; git diff --name-status integracion-i2..HEAD | grep '^A'; } > "$P/arbol_cambios.txt"
C=tools/avatars/out/capturas
cp $C/a_poses_*.png $C/b_manos_*.png $C/c_caras*.png $C/d_sena_*.png $C/e_ruta_*.png "$P/capturas/"
cat > "$P/capturas/LEEME.md" <<'X'
# Capturas I3 (solo avatares e interfaz; ninguna persona, ninguna cámara, ningún frame del dataset)
- a_poses_{female,male}.png — poses de prueba en Blender (Cycles CPU): reposo/brazos al frente, puño, pulgar, muñeca ±80°, codo cerrado, brazos arriba; frente, lado y primer plano de la mano.
- b_manos_{woman,man,simple}.png — letras A S T M N I Y K P G Q en el reproductor (cámara Hands, 3/4).
- c_caras.png — cara neutra, cejas arriba, cejas abajo, boca abierta (shape keys ARKit en Blender).
- c_caras_reproductor.png — cámara Face en el reproductor: "where" (Woman, Man) y "thank you" (Woman), 4 fotogramas clave.
- d_sena_{hello,thank_you,where}.png — 3 momentos × Woman, Man, Simple y Classic (maniquí de I2).
- e_ruta_*.png — cada ruta a 1440 px (izquierda) y 390 px (derecha), sin cámara (sin permiso concedido).
X
cat > "$P/00_LEEME.md" <<'X'
# Paquete para Claude — I3 (avatares 3D y reproductor educativo)
Empieza por `reporte_i3_para_claude.md` (acciones de la persona primero). Luego:
- `estado_i3.md`, `bitacora_i3.md` (horas reales), `decisiones_i3.md` (D-I3-01…10)
- `auditoria_i3.md` (diagnóstico del maniquí de I2)
- `contrato_animacion.md` (RigPose, solver, adaptador GLB)
- `assets_3d.md` (fuentes, licencias, SHA-256) · `avatares_validacion.{md,json}`
- `ida_y_vuelta.{md,json}` (proporciones propias) · `ida_y_vuelta_mano_plantilla.{md,json}` (mano a escala de plantilla)
- `tokens_y_contraste.md` · `pruebas.md` · `rendimiento.json` · `checklist_visual_i3.md`
- `git_log.txt`, `arbol_cambios.txt` · `capturas/` (ver su LEEME)
No contiene modelos, datos, frames ni GLB (los GLB están en el repo: apps/web/public/avatars/).
X
(cd docs && zip -qr paquete_para_claude_i3.zip paquete_para_claude_i3)
ls "$P/capturas" | grep -c png
du -h docs/paquete_para_claude_i3.zip
realpath docs/paquete_para_claude_i3.zip
