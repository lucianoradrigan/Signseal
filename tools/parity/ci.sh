#!/usr/bin/env bash
# Paridad del extractor sobre los vídeos distribuibles (PopSign piloto, CC BY 4.0). Los frames van a un directorio
# temporal que se borra siempre al salir (trap), también si algo falla. Requiere el servidor de desarrollo de apps/web.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
PY="${ASL_PY:-/home/seven/asl/.venv/bin/python}"
TMP="$(mktemp -d "${TMPDIR:-/tmp}/signseal-parity.XXXXXX")"
trap 'rm -rf "$TMP" "$HERE/out/python" "$HERE/out/navegador"' EXIT   # frames y landmarks intermedios: solo queda paridad.json
"$PY" "$HERE/prep.py" --frames "$TMP" --out "$HERE/out" "$@"
node "$HERE/run.mjs" --frames "$TMP" --out "$HERE/out" --url "${SIGNSEAL_WEB_URL:-http://localhost:5173}"
rc=0; "$PY" "$HERE/eval.py" --out "$HERE/out" || rc=$?      # 1 = no cumple: igual se guarda el informe
cp "$HERE/out/paridad.json" "$HERE/../../docs/paridad_ci${PARITY_DELEGATE:+_$PARITY_DELEGATE}.json"
exit $rc
