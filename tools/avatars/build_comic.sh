#!/usr/bin/env bash
# pnpm avatars:build:comic [female|male ...] — I4: personajes cómic (Blender + MPFB headless), meshopt, publicación en
# apps/web/public/avatars/{woman,man}_comic.glb y alta en index.json (las entradas de I3 quedan como legacy, ?debug=1).
set -euo pipefail
cd "$(dirname "$0")/../.."
BLENDER="${BLENDER:-$HOME/.local/blender/blender-4.5.18-linux-x64/blender}"
export BLENDER_USER_RESOURCES="${BLENDER_USER_RESOURCES:-$HOME/.local/blender/user}"
OUT=tools/avatars/out/comic
mkdir -p "$OUT"
AV=("${@:-female male}"); [ $# -eq 0 ] && AV=(female male)
for a in "${AV[@]}"; do
  "$BLENDER" -b --factory-startup --python tools/avatars/build_comic.py -- --avatar "$a" --out "$OUT" 2>&1 | grep -E "^\[avatars\]|Error|Traceback" || true
  n=$([ "$a" = female ] && echo woman || echo man)
  npx -y @gltf-transform/cli@4.5.1 meshopt "$OUT/$n.raw.glb" "$OUT/${n}_comic.glb" >/dev/null
  cp "$OUT/${n}_comic.glb" apps/web/public/avatars/
done
"${ASL_PY:-/home/seven/asl/.venv/bin/python}" tools/avatars/comic_index.py
