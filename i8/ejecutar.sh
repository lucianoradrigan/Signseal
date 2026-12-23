#!/usr/bin/env bash
# Ejecuta la serie de tareas I8 con Claude Code, sin supervisión. Una sesión nueva por tarea.
#   bash i8/ejecutar.sh              ejecuta o reanuda
#   bash i8/ejecutar.sh --revisar    solo comprueba los requisitos; no llama a Claude ni cambia nada
#   bash i8/ejecutar.sh --estado     muestra el avance
#   I8_REINTENTAR=1 bash i8/ejecutar.sh   repite las tareas que quedaron parciales o bloqueadas
# Variables: I8_DESDE=T07 · I8_HASTA=T09 · I8_HORAS=8 (máximo por intento) · I8_USD=20 (tope estimado por intento)
#            I8_MODELO · SIGNSEAL_MODELS_DIR · I8_RESPALDO (carpeta de respaldo)
set -uo pipefail
cd "$(dirname "$0")/.." || exit 1
RAIZ="$(pwd)"; REG="$RAIZ/i8/registro"; EST="$RAIZ/i8/estado"; mkdir -p "$REG" "$EST"
MODELO="${I8_MODELO:-claude-opus-5-6}"; HORAS="${I8_HORAS:-8}"; RAMA=i8-fidelidad
REL="${SIGNSEAL_MODELS_DIR:-${ASL_DATA_ROOT:-/mnt/datos/asl-datset}/release/modelos-v1.0.1}"
RESP="${I8_RESPALDO:-$HOME/signseal_respaldo_i8}"
PRIV=(apps/web/public/avatars/private apps/web/public/models assets_src/avatar_asl)
for n in "$HOME"/.local/node/node-v2[4-9]*/bin; do [ -d "$n" ] && PATH="$n:$PATH"; done; export PATH
decir() { printf '%s  %s\n' "$(date '+%F %T')" "$*" | tee -a "$REG/progreso.log"; }
parar() { decir "DETENIDO: $*"; exit 1; }
estado() { [ -f "$EST/$1.md" ] && head -1 "$EST/$1.md" | tr -d '\r' | sed -n 's/^ESTADO: *\([A-Z]*\).*/\1/p'; }

if [ "${1:-}" = "--estado" ]; then
  while IFS=$'\t' read -r id _ _ titulo; do printf '%s  %-10s %s\n' "$id" "$(estado "$id" | grep . || echo pendiente)" "$titulo"; done < i8/tareas.tsv
  exit 0
fi

# ---------- requisitos
malo=0; falta() { echo "FALTA: $*"; malo=1; }; bien() { echo "ok:    $*"; }
for c in git node pnpm claude sha256sum timeout flock; do command -v "$c" >/dev/null || falta "el comando $c"; done
[ "$malo" = 1 ] && exit 1
[ "$(node -p 'process.versions.node.split(".")[0]')" -ge 24 ] && bien "Node $(node -v)" || falta "Node 24 o superior (hay $(node -v))"
V="$(claude --version 2>/dev/null | grep -oE '[0-9]+\.[0-9]+\.[0-9]+' | head -1)"
[ -n "$V" ] && [ "$(printf '%s\n2.1.302\n' "$V" | sort -V | head -1)" = 2.1.302 ] && bien "Claude Code $V" || falta "Claude Code 2.1.302 o superior (hay ${V:-ninguno}): claude update"
[ -f package.json ] && grep -q '"name": "signseal"' package.json && bien "raíz del repo Signseal" || falta "descomprimir en la raíz del repo Signseal"
[ -f CLAUDE_SIGNSEAL_ROUTINE.md ] && bien "rutina" || falta "CLAUDE_SIGNSEAL_ROUTINE.md en la raíz"
[ -f "$REL/manifest.json" ] && bien "modelos en $REL" || falta "modelos-v1.0.1 en $REL (usa SIGNSEAL_MODELS_DIR)"
[ -d node_modules ] && bien "dependencias" || falta "dependencias: pnpm install"
sucio="$(git status --porcelain | grep -vE '^\?\? (i8/|CLAUDE_SIGNSEAL_ROUTINE\.md)' || true)"
if [ "$(git branch --show-current)" != "$RAMA" ]; then
  [ -z "$sucio" ] && bien "sin cambios pendientes en git" || falta "guardar tus cambios (git commit o git stash):"$'\n'"$sucio"
fi
if [ ! -f "$REG/respaldo.txt" ]; then
  usa=0; for d in "${PRIV[@]}"; do [ -e "$d" ] && usa=$((usa + $(du -sLk "$d" | cut -f1))); done
  p="$RESP"; while [ ! -d "$p" ]; do p="$(dirname "$p")"; done
  libre=$(df -Pk "$p" | awk 'NR==2{print $4}')
  [ $((libre - usa)) -gt 10485760 ] && bien "respaldo: $((usa / 1024)) MB en $RESP" || falta "espacio: el respaldo debe dejar 10 GiB libres en $p (prueba otra carpeta con I8_RESPALDO)"
fi
[ -e apps/web/public/models/avatar_asl_mujer.glb ] && bien "avatares privados" || echo "aviso: no están los avatares privados; se trabajará sobre los públicos"
[ "$malo" = 1 ] && { echo; echo "Corrige lo anterior y vuelve a ejecutar."; exit 1; }
[ "${1:-}" = "--revisar" ] && { echo; echo "Todo listo."; exit 0; }
exec 9>"$REG/.candado"; flock -n 9 || { echo "Ya hay una ejecución en curso."; exit 1; }

# ---------- respaldo, hashes y rama (una sola vez, antes de llamar a Claude)
if [ ! -f "$REG/respaldo.txt" ]; then
  D="$RESP/$(date +%Y%m%d-%H%M%S)"; mkdir -p "$D" || parar "no se pudo crear $D"
  for d in "${PRIV[@]}"; do [ -e "$d" ] && { mkdir -p "$D/$(dirname "$d")"; cp -aL "$d" "$D/$d" || parar "falló el respaldo de $d"; }; done
  : > "$REG/privados.sha256"
  for d in "${PRIV[@]}"; do [ -e "$d" ] && find -L "$d" -type f -print0 | sort -z | xargs -0r sha256sum >> "$REG/privados.sha256"; done
  (cd "$D" && sha256sum --quiet -c "$REG/privados.sha256") || parar "el respaldo no coincide con los originales"
  (cd "$REL" && find -L . -type f -print0 | sort -z | xargs -0r sha256sum) > "$REG/modelos.sha256"
  echo "$D" > "$REG/respaldo.txt"; decir "Respaldo verificado en $D"
fi
if [ "$(git branch --show-current)" != "$RAMA" ]; then
  if git show-ref -q --verify "refs/heads/$RAMA"; then git switch -q "$RAMA"; else git switch -q -c "$RAMA"; fi || parar "no se pudo cambiar a la rama $RAMA"
fi
git add CLAUDE_SIGNSEAL_ROUTINE.md i8 && { git diff --cached --quiet || git commit -q -m "I8: rutina y tareas" || parar "no se pudo hacer el commit inicial"; }
# lista protegida: los archivos privados que ya existían
R="/$RAIZ"
cat > "$REG/permisos.json" <<J
{ "permissions": { "deny": [
  "Bash(git push *)", "Bash(git remote add *)", "Bash(git remote set-url *)", "Bash(git reset --hard *)", "Bash(git clean *)",
  "Bash(pnpm up)", "Bash(pnpm update *)", "Bash(sudo *)",
  "Edit(/$REL/**)",
  "Edit($R/apps/web/public/avatars/private/letras/**)", "Edit($R/apps/web/public/avatars/private/lifeprint/**)", "Edit($R/apps/web/public/avatars/private/lhts/**)",
  "Edit($R/apps/web/public/models/avatar_asl_mujer.glb)", "Edit($R/apps/web/public/models/avatar_asl_hombre.glb)",
  "Edit($R/i8/ejecutar.sh)", "Edit($R/i8/tareas.tsv)", "Edit($R/i8/registro/**)"
] } }
J
pruebas() { pnpm typecheck && pnpm -r test; }
if [ ! -f "$REG/base.txt" ]; then
  decir "Pruebas de la línea base…"
  if pruebas > "$REG/base.log" 2>&1; then echo ok; else echo falla; fi > "$REG/base.txt"
  decir "Línea base: $(cat "$REG/base.txt")"
fi

# ---------- comprobación propia después de cada tarea (no depende de lo que diga Claude)
intactos() {
  sha256sum --quiet -c "$REG/privados.sha256" >> "$1" 2>&1 || parar "cambió un archivo privado original (ver $1). Copia intacta en $(cat "$REG/respaldo.txt")"
  (cd "$REL" && sha256sum --quiet -c "$REG/modelos.sha256") >> "$1" 2>&1 || parar "cambió modelos-v1.0.1 (ver $1)"
}
comprobar() { # $1 = registro
  : > "$1"; intactos "$1"
  local mal=0
  [ "$(git branch --show-current)" = "$RAMA" ] || { echo "La rama activa no es $RAMA" >> "$1"; mal=1; }
  git ls-files | grep -E '^apps/web/public/avatars/private/|^apps/web/public/models/avatar_asl|^assets_src/avatar_asl/|^apps/api/var/' >> "$1" && { echo "Hay archivos privados en git" >> "$1"; mal=1; }
  [ -z "$(git status --porcelain)" ] || { { echo "Quedaron cambios sin commit:"; git status --porcelain; } >> "$1"; mal=1; }
  if ! pruebas >> "$1" 2>&1; then
    if [ "$(cat "$REG/base.txt")" = ok ]; then echo "Fallan typecheck o las pruebas unitarias" >> "$1"; mal=1; else echo "Aviso: fallan pruebas, igual que en la línea base" >> "$1"; fi
  fi
  return $mal
}
llamar() { # $1 id, $2 esfuerzo, $3 archivo de salida, $4 mensaje → 0 terminó, 1 error o tiempo agotado
  local esperas=0 rc
  local extra=(); [ -n "${I8_USD:-}" ] && extra=(--max-budget-usd "$I8_USD")
  while :; do
    CLAUDE_CODE_RETRY_WATCHDOG=1 BASH_DEFAULT_TIMEOUT_MS=600000 BASH_MAX_TIMEOUT_MS=3600000 \
      timeout --signal=INT --kill-after=120 "${HORAS}h" \
      claude -p "$4" --model "$MODELO" --effort "$2" --permission-mode auto --permission-prompts none \
        --settings "$REG/permisos.json" --output-format json "${extra[@]}" > "$3" 2> "${3%.json}.err" < /dev/null 9>&-
    rc=$?
    [ $rc = 124 ] || [ $rc = 137 ] && { decir "$1: se agotó el tiempo ($HORAS h)"; return 1; }
    local r; r="$(node -e '
      try { let j = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")); if (Array.isArray(j)) j = j.filter((x) => x.type === "result").pop();
        const t = String(j.result ?? "").slice(0, 300).replace(/\s+/g, " ");
        console.log((/^error_max/.test(j.subtype ?? "") ? "tope" : j.is_error ? (/log ?in|authenticat|api key|credit|billing|model.*(not found|exist|access)/i.test(t) ? "fatal" : "espera") : "ok") + "\t" + t);
      } catch { console.log("espera\tsin respuesta válida"); }' "$3")"
    case "${r%%$'\t'*}" in
      ok) return 0 ;;
      tope) decir "$1: alcanzó el tope por intento"; return 1 ;;
      fatal) parar "Claude Code no puede continuar: ${r#*$'\t'}" ;;
      *) esperas=$((esperas + 1)); [ $esperas -gt 24 ] && parar "$1: 24 errores seguidos: ${r#*$'\t'}"
         decir "$1: error temporal (${r#*$'\t'}); reintento en ${I8_ESPERA:-900} s"; sleep "${I8_ESPERA:-900}" ;;
    esac
  done
}

# ---------- serie
decir "Inicio con $MODELO"
while IFS=$'\t' read -r -u 3 id esfuerzo tipo titulo; do
  [[ -n "${I8_DESDE:-}" && "$id" < "$I8_DESDE" ]] && continue
  [[ -n "${I8_HASTA:-}" && "$id" > "$I8_HASTA" ]] && continue
  [ -f "$REG/$id.ok" ] && continue
  [ -f "$REG/$id.incompleta" ] && [ -z "${I8_REINTENTAR:-}" ] && continue
  buena=0
  for intento in 1 2; do
    decir "$id intento $intento: $titulo"
    previo=""; [ -f "$REG/$id-comprobacion.log" ] && previo="La comprobación del intento anterior falló o quedó incompleta. Últimas líneas:
$(tail -n 40 "$REG/$id-comprobacion.log")"
    llamar "$id" "$esfuerzo" "$REG/$id-$intento.json" "Trabajas sin supervisión. Lee i8/INSTRUCCIONES_AUTONOMAS.md y cúmplelo. Haz solo la tarea $id ($titulo) de i8/TAREAS.md, de principio a fin, y termina escribiendo i8/estado/$id.md con su primera línea ESTADO y haciendo commit.
$previo" || true
    e="$(estado "$id")"
    if comprobar "$REG/$id-comprobacion.log"; then ok=1; else ok=0; decir "$id: la comprobación encontró problemas (i8/registro/$id-comprobacion.log)"; fi
    if [ $ok = 1 ] && [ "$e" = HECHA ]; then buena=1; break; fi
    [ $ok = 1 ] && [ "$e" = BLOQUEADA ] && break
    [ $ok = 1 ] && echo "Estado declarado: ${e:-ninguno}. Completa lo que falta según i8/estado/$id.md." >> "$REG/$id-comprobacion.log"
  done
  if [ $buena = 1 ]; then touch "$REG/$id.ok"; rm -f "$REG/$id.incompleta"; decir "$id: HECHA"; continue; fi
  [ $ok = 1 ] || parar "$id dejó el repo sin pasar la comprobación. Para reanudar, vuelve a ejecutar este script."
  [ "$tipo" = critica ] && parar "$id es imprescindible y quedó ${e:-sin estado}. Lee i8/estado/$id.md"
  touch "$REG/$id.incompleta"; decir "$id: ${e:-SIN ESTADO}; sigo con la siguiente"
done 3< i8/tareas.tsv
decir "Fin de la serie. Lee docs/audit/INFORME_FINAL.md e i8/PENDIENTES.md"
bash "$RAIZ/i8/ejecutar.sh" --estado
