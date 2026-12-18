#!/usr/bin/env bash
# pnpm avatars:roundtrip — genera la reconstrucción (TS) y la evalúa con M1/M2 (Python, onnxruntime CPU).
set -euo pipefail
cd "$(dirname "$0")/../.."
OUT="${SIGNSEAL_RT_OUT:-tools/avatars/out/roundtrip}"
mkdir -p "$OUT"
PY="${ASL_PY:-/home/seven/asl/.venv/bin/python}"
# 1) proporciones propias del avatar (criterio principal)
SIGNSEAL_RT_VARIANT="" SIGNSEAL_RT_OUT="$(realpath "$OUT")" pnpm --filter @signseal/asl-core exec vitest run test/roundtrip.gen.test.ts
"$PY" tools/avatars/roundtrip.py "$OUT" "$@"
# 2) diagnóstico: mano reescalada al tamaño de la plantilla (separa proporciones de forma de la mano)
mkdir -p "$OUT-mano"
SIGNSEAL_RT_VARIANT=hand SIGNSEAL_RT_OUT="$(realpath "$OUT-mano")" pnpm --filter @signseal/asl-core exec vitest run test/roundtrip.gen.test.ts
"$PY" tools/avatars/roundtrip.py "$OUT-mano" --out docs/ida_y_vuelta_mano_plantilla
