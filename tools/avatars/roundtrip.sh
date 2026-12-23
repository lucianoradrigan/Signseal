#!/usr/bin/env bash
# pnpm avatars:roundtrip — genera la reconstrucción (TS) y la evalúa con M1/M2 (Python, onnxruntime CPU).
set -euo pipefail
cd "$(dirname "$0")/../.."
OUT="${SIGNSEAL_RT_OUT:-tools/avatars/out/roundtrip}"
mkdir -p "$OUT"
PY="${ASL_PY:-/home/seven/asl/.venv/bin/python}"
# dos variantes independientes, a la vez:
#   1) proporciones propias del avatar (criterio principal)
#   2) diagnóstico: mano reescalada al tamaño de la plantilla (separa proporciones de forma de la mano)
variante() {   # <nombre> <directorio> <salida> <descripción>
  mkdir -p "$2"
  SIGNSEAL_RT_VARIANT="$1" SIGNSEAL_RT_OUT="$(realpath "$2")" pnpm --filter @signseal/asl-core exec vitest run test/roundtrip.gen.test.ts
  "$PY" tools/avatars/roundtrip.py "$2" --out "$3" --variante "$4"
}
DOCS="${SIGNSEAL_RT_DOCS:-docs}"
variante "" "$OUT" "$DOCS/ida_y_vuelta" "con las proporciones propias del avatar" & A=$!
variante hand "$OUT-mano" "$DOCS/ida_y_vuelta_mano_plantilla" "con la mano reescalada al tamaño de la plantilla" & B=$!
wait "$A"; wait "$B"
