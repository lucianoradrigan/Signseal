#!/usr/bin/env bash
# pnpm avatars:build — construye los dos avatares con Blender + MPFB 2 (headless), los comprime (meshopt) y los publica en
# apps/web/public/avatars con su índice (sha256, bytes). Requisitos (ver docs/versiones.md y docs/assets_3d.md):
#   BLENDER (por defecto ~/.local/blender/blender-4.5.18-linux-x64/blender), extensión MPFB 2.0.18 instalada en
#   BLENDER_USER_RESOURCES, y el paquete CC0 de MakeHuman descomprimido en SIGNSEAL_MH_ASSETS.
set -euo pipefail
cd "$(dirname "$0")/../.."
BLENDER="${BLENDER:-$HOME/.local/blender/blender-4.5.18-linux-x64/blender}"
export BLENDER_USER_RESOURCES="${BLENDER_USER_RESOURCES:-$HOME/.local/blender/user}"
OUT=tools/avatars/out
mkdir -p "$OUT" apps/web/public/avatars
for a in female male; do
  "$BLENDER" -b --factory-startup --python tools/avatars/build.py -- --avatar "$a" --out "$OUT" 2>&1 | grep -E "^\[avatars\]|Error|Traceback" || true
done
for n in woman man; do
  npx -y @gltf-transform/cli@4.5.1 meshopt "$OUT/$n.raw.glb" "$OUT/$n.glb"
  cp "$OUT/$n.glb" apps/web/public/avatars/
done
"${ASL_PY:-/home/seven/asl/.venv/bin/python}" tools/avatars/validate.py
