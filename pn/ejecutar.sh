#!/usr/bin/env bash
# Palabras y números: ejecuta las tareas N01–N11 con Claude Code, sin supervisión. Una sesión nueva por tarea.
#   bash pn/ejecutar.sh              ejecuta o reanuda
#   bash pn/ejecutar.sh --revisar    comprueba los requisitos; no cambia nada
#   bash pn/ejecutar.sh --estado     muestra el avance
#   PN_REINTENTAR=1 bash pn/ejecutar.sh   repite las que quedaron parciales
# Variables: PN_HASTA=N03 · PN_HORAS=8 (máximo por intento) · PN_USD=20 (tope estimado por intento) · PN_MODELO · SIGNSEAL_MODELS_DIR
set -uo pipefail
cd "$(dirname "$0")/.." || exit 1
RAIZ="$(pwd)"; DOC=CLAUDE_SIGNSEAL_PALABRAS_Y_NUMEROS.md; RAMA=palabras-y-numeros
REG="$RAIZ/pn/registro"; EST="$RAIZ/pn/estado"
MODELO="${PN_MODELO:-claude-opus-5-6}"; HORAS="${PN_HORAS:-8}"
DATOS="${ASL_DATA_ROOT:-/mnt/datos/asl-datset}"; REL="${SIGNSEAL_MODELS_DIR:-$DATOS/release/modelos-v1.0.1}"
VIDEOS=(Y4stD_ypaAI hFCXyB6q2nU 6r8HDsBMk1E jjvzIgFNY9Q)   # números: los eligió la persona; solo referencia local
PY=/home/seven/asl/.venv/bin/python
PRIV=(apps/web/public/avatars/private apps/web/public/models)
# archivos de git que ninguna tarea puede cambiar
VETADOS='^(packages/asl-core/(src|test)/|packages/contracts/|apps/api/signseal_api/(config|contributions|db|main|review|review_cli)\.py|apps/web/public/avatars/|apps/web/src/avatar/|apps/web/src/routes/(capture|review)/|apps/web/csp\.ts|docs/audit/aprobaciones\.json|i8/|ml/|infra/|tools/avatars/)'
# id | esfuerzo | tipo (critica: si no queda HECHA, la serie se detiene) | título
TAREAS='N01|high|critica|Línea base, inventario de datos y videos
N02|xhigh|normal|Reconocimiento de palabras: medición y diagnóstico
N03|xhigh|normal|Reconocimiento de palabras: mejoras sin reentrenar
N04|high|normal|Menú con engranaje e inicio con el estado del proyecto
N05|high|normal|Words por categorías, con las preguntas primero
N06|xhigh|normal|Señas de las preguntas
N07|xhigh|normal|Señas de los números
N08|high|normal|Sección Numbers: aprender a contar
N09|xhigh|normal|Números con la cámara
N10|xhigh|normal|Reconocimiento de palabras: modelo candidato
N11|high|normal|Validación e informe'
for n in "$HOME"/.local/node/node-v2[4-9]*/bin; do [ -d "$n" ] && PATH="$n:$PATH"; done; export PATH
decir() { mkdir -p "$REG"; printf '%s  %s\n' "$(date '+%F %T')" "$*" | tee -a "$REG/progreso.log"; }
parar() { decir "DETENIDO: $*"; exit 1; }
estado() { [ -f "$EST/$1.md" ] && head -1 "$EST/$1.md" | tr -d '\r' | sed -n 's/^ESTADO: *\([A-Z]*\).*/\1/p'; }
avance() { while IFS='|' read -r id _ _ titulo; do printf '%s  %-10s %s\n' "$id" "$(estado "$id" | grep . || echo pendiente)" "$titulo"; done <<< "$TAREAS"; }
[ "${1:-}" = "--estado" ] && { avance; exit 0; }

# ---------- requisitos
malo=0; falta() { echo "FALTA: $*"; malo=1; }; bien() { echo "ok:    $*"; }
for c in git node pnpm claude sha256sum timeout flock; do command -v "$c" >/dev/null || falta "el comando $c"; done
[ "$malo" = 1 ] && exit 1
[ "$(node -p 'process.versions.node.split(".")[0]')" -ge 24 ] && bien "Node $(node -v)" || falta "Node 24 o superior (hay $(node -v))"
V="$(claude --version 2>/dev/null | grep -oE '[0-9]+\.[0-9]+\.[0-9]+' | head -1)"
[ -n "$V" ] && [ "$(printf '%s\n2.1.302\n' "$V" | sort -V | head -1)" = 2.1.302 ] && bien "Claude Code $V" || falta "Claude Code 2.1.302 o superior (hay ${V:-ninguno}): claude update"
grep -q '"name": "signseal"' package.json 2>/dev/null && [ -f "$DOC" ] && bien "repo Signseal y $DOC" || falta "$DOC en la raíz del repo Signseal"
[ -f "$REL/manifest.json" ] && bien "modelos en $REL" || falta "modelos-v1.0.1 en $REL (usa SIGNSEAL_MODELS_DIR)"
[ -d node_modules ] && bien "dependencias" || falta "dependencias: pnpm install"
sucio="$(git status --porcelain | grep -vE "^\?\? (pn/|$DOC)" || true)"
if [ -z "$sucio" ] || [ "$(git branch --show-current)" = "$RAMA" ]; then bien "git listo"; else falta "guardar tus cambios (git commit o git stash):"$'\n'"$sucio"; fi
git merge-base --is-ancestor eb33d76 HEAD 2>/dev/null && bien "código al día" || falta "la versión de main del 26 de diciembre (eb33d76): git switch main && git pull"
for p in 5173 8787; do (exec 3<>"/dev/tcp/127.0.0.1/$p") 2>/dev/null && falta "liberar el puerto $p: cierra tu servidor de Signseal"; done
ytdlp() { if command -v yt-dlp >/dev/null; then yt-dlp "$@"; else "$PY" -m yt_dlp "$@"; fi; }
video() { find -L "$DATOS/videos" "$DATOS/derived/learnhowtosign" -type f -name "*$1*" \( -name '*.mp4' -o -name '*.mkv' -o -name '*.webm' \) -print -quit 2>/dev/null | grep .; }
for v in "${VIDEOS[@]}"; do if video "$v" >/dev/null; then bien "video $v ya está"; else ytdlp --version >/dev/null 2>&1 && bien "video $v: se descargará" || echo "AVISO: falta el video $v y no hay yt-dlp; los números usarán lo que ya tienes"; fi; done
[ "$(df -Pk "$DATOS" | awk 'NR==2{print int($4/1048576)}')" -ge 20 ] && bien "espacio en disco" || falta "20 GB libres en $DATOS"
[ "$malo" = 1 ] && { echo; echo "Corrige lo anterior y vuelve a ejecutar."; exit 1; }
[ "${1:-}" = "--revisar" ] && { echo; echo "Todo listo."; exit 0; }
mkdir -p "$REG" "$EST"
exec 9>"$REG/.candado"; flock -n 9 || { echo "Ya hay una ejecución en curso."; exit 1; }
for s in i8:8 ml:7; do f="${s%:*}/registro/.candado"; [ -e "$f" ] || continue; eval "exec ${s#*:}<\"$f\""; flock -n "${s#*:}" || parar "la serie ${s%:*} está en curso; espera a que termine"; done

# ---------- preparación, una sola vez
if [ "$(git branch --show-current)" != "$RAMA" ]; then
  if git show-ref -q --verify "refs/heads/$RAMA"; then git switch -q "$RAMA"; else git switch -q -c "$RAMA"; fi || parar "no se pudo cambiar a la rama $RAMA"
fi
[ -f "$REG/base.commit" ] || git rev-parse HEAD > "$REG/base.commit"
printf 'registro/\nuso/\n' > pn/.gitignore; [ -f pn/PENDIENTES.md ] || printf '# Pendientes para la persona\n' > pn/PENDIENTES.md
git add "$DOC" pn && { git diff --cached --quiet || git commit -q -m "Palabras y números: instrucciones y ejecutor" || parar "no se pudo hacer el commit inicial"; }
if [ ! -f "$REG/videos.tsv" ]; then
  if ! grep -q "${VIDEOS[0]}" APROBACIONES.md; then
    printf '| %s | Palabras y números (referencia de los números) | Videos de YouTube `%s`, mp4 ≤720p, con info JSON y subtítulos | https://www.youtube.com/watch?v=%s y los otros tres | — | Sin licencia comprobada: se tratan como todos los derechos reservados. Fuera de la lista: **pedido explícito de la persona** (2026-12-26), mismo trato que Lifeprint: solo referencia local; ni los videos ni lo derivado van a git, a un sitio público o a entrenamiento | — | `%s/videos/Numbers/` | Ver `pn/estado/N01.md` |\n' "$(date '+%F %H:%M')" "${VIDEOS[*]}" "${VIDEOS[0]}" "$DATOS" >> APROBACIONES.md
    git add APROBACIONES.md && git commit -q -m "Registro de los videos de números" || parar "no se pudo registrar la descarga"
  fi
  mkdir -p "$DATOS/videos/Numbers"; : > "$REG/videos.tmp"
  for v in "${VIDEOS[@]}"; do
    f="$(video "$v")" || { decir "Descargando el video $v…"; ytdlp --no-playlist --restrict-filenames --write-info-json --write-subs --write-auto-subs --sub-langs en -S 'res:720,vcodec:h264' --merge-output-format mp4 -o "$DATOS/videos/Numbers/%(upload_date)s - %(title)s [%(id)s].%(ext)s" "https://www.youtube.com/watch?v=$v" >> "$REG/videos.log" 2>&1; f="$(video "$v")"; } || decir "No se pudo descargar $v (ver pn/registro/videos.log); sigo sin él"
    printf '%s\t%s\n' "$v" "${f:-NO DISPONIBLE}" >> "$REG/videos.tmp"
  done; mv "$REG/videos.tmp" "$REG/videos.tsv"
fi
huellas() { for d in "${PRIV[@]}"; do [ -e "$d" ] && find -L "$d" -type f ! -path '*/private/i8/*.json' -print0 | sort -z | xargs -0r sha256sum; done; return 0; }   # los índices de private/i8 sí cambian: se respaldan antes de cada tarea
if [ ! -f "$REG/privados.sha256" ]; then
  decir "Calculando huellas de los archivos privados y los modelos…"
  huellas > "$REG/p.tmp"
  (cd "$REL" && find -L . -type f -print0 | sort -z | xargs -0r sha256sum) > "$REG/modelos.sha256"; mv "$REG/p.tmp" "$REG/privados.sha256"
fi
R="/$RAIZ"
cat > "$REG/permisos.json" <<J
{ "permissions": { "deny": [
  "Bash(git push *)", "Bash(git remote add *)", "Bash(git remote set-url *)", "Bash(git reset --hard *)", "Bash(git clean *)",
  "Bash(pnpm up)", "Bash(pnpm update *)", "Bash(sudo *)", "Edit(/$DATOS/release/**)", "Edit(/$DATOS/videos/**)",
  "Edit($R/apps/web/public/avatars/private/lifeprint/**)", "Edit($R/apps/web/public/avatars/private/lhts/**)", "Edit($R/apps/web/public/avatars/private/letras/**)", "Edit($R/apps/web/public/models/**)", "Edit($R/packages/asl-core/**)",
  "Edit($R/$DOC)", "Edit($R/pn/ejecutar.sh)", "Edit($R/pn/registro/*.sha256)", "Edit($R/i8/**)", "Edit($R/ml/**)"
] } }
J

# ---------- comprobación propia: no depende de lo que diga Claude
unitarias() { pnpm typecheck && pnpm -r test && pnpm contrast; }
e2e() { local f=(letters testdrive a11y routes lookup presentacion practica); compgen -G "apps/web/e2e/pn_*.spec.ts" >/dev/null && f+=(pn_); pnpm --filter @signseal/web e2e "${f[@]}" --project=ui; }
pasa() { "$1" >> "$2" 2>&1 < /dev/null || { echo "--- segundo intento de $1" >> "$2"; "$1" >> "$2" 2>&1 < /dev/null; }; }
for k in unitarias e2e; do
  [ -f "$REG/base.$k" ] && continue
  decir "Línea base: $k…"; if pasa $k "$REG/base-$k.log"; then echo ok; else echo falla; fi > "$REG/base.$k"; decir "Línea base: $k $(cat "$REG/base.$k")"
done
comprobar() { # $1 = registro
  : > "$1"; local mal=0 v
  [ ! -s "$REG/privados.sha256" ] || sha256sum --quiet -c "$REG/privados.sha256" >> "$1" 2>&1 || parar "cambió o falta un archivo privado que ya existía (ver $1)"
  (cd "$REL" && sha256sum --quiet -c "$REG/modelos.sha256") >> "$1" 2>&1 || parar "cambió modelos-v1.0.1 (ver $1)"
  [ "$(git branch --show-current)" = "$RAMA" ] || { echo "La rama activa no es $RAMA" >> "$1"; mal=1; }
  v="$(git diff --name-only "$(cat "$REG/base.commit")" HEAD | grep -E "$VETADOS" || true)"; [ -z "$v" ] || { printf 'Cambiaste archivos vetados; devuélvelos a como estaban:\n%s\n' "$v" >> "$1"; mal=1; }
  [ -z "$(git status --porcelain)" ] || { { echo "Quedaron cambios sin commit:"; git status --porcelain; } >> "$1"; mal=1; }
  for k in unitarias e2e; do
    pasa $k "$1" && continue
    if [ "$(cat "$REG/base.$k")" = ok ]; then echo "Falla: $k" >> "$1"; mal=1; else echo "Aviso: falla $k, igual que en la línea base" >> "$1"; fi
  done
  return $mal
}
llamar() { # $1 id, $2 esfuerzo, $3 salida, $4 mensaje
  local esperas=0 rc r extra=(); [ -n "${PN_USD:-}" ] && extra=(--max-budget-usd "$PN_USD")
  while :; do
    CLAUDE_CODE_RETRY_WATCHDOG=1 BASH_DEFAULT_TIMEOUT_MS=600000 BASH_MAX_TIMEOUT_MS=3600000 \
      timeout --signal=INT --kill-after=120 "${HORAS}h" \
      claude -p "$4" --model "$MODELO" --effort "$2" --permission-mode auto --permission-prompts none \
        --settings "$REG/permisos.json" --output-format json "${extra[@]}" > "$3" 2> "${3%.json}.err" < /dev/null 7<&- 8<&- 9>&-
    rc=$?
    if [ $rc = 124 ] || [ $rc = 137 ]; then decir "$1: se agotó el tiempo ($HORAS h)"; return 1; fi
    r="$(node -e '
      try { let j = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")); if (Array.isArray(j)) j = j.filter((x) => x.type === "result").pop();
        const t = String(j.result ?? "").slice(0, 300).replace(/\s+/g, " ");
        console.log((/^error_max/.test(j.subtype ?? "") ? "tope" : j.is_error ? (/log ?in|authenticat|api key|credit|billing|model.*(not found|exist|access)/i.test(t) ? "fatal" : "espera") : "ok") + "\t" + t);
      } catch { console.log("espera\tsin respuesta válida"); }' "$3")"
    case "${r%%$'\t'*}" in
      ok) return 0 ;;
      tope) decir "$1: alcanzó el tope por intento"; return 1 ;;
      fatal) parar "Claude Code no puede continuar: ${r#*$'\t'}" ;;
      *) esperas=$((esperas + 1)); [ $esperas -gt 24 ] && parar "$1: 24 errores seguidos: ${r#*$'\t'}"
         decir "$1: error temporal (${r#*$'\t'}); reintento en ${PN_ESPERA:-900} s"; sleep "${PN_ESPERA:-900}" ;;
    esac
  done
}

# ---------- serie
decir "Inicio con $MODELO"
while IFS='|' read -r -u 3 id esfuerzo tipo titulo; do
  [[ -n "${PN_HASTA:-}" && "$id" > "$PN_HASTA" ]] && continue
  [ -f "$REG/$id.ok" ] && continue
  [ -f "$REG/$id.incompleta" ] && [ -z "${PN_REINTENTAR:-}" ] && continue
  buena=0; ok=0; e=""
  for intento in 1 2; do
    decir "$id intento $intento: $titulo"
    [ -d "$REG/indices/$id" ] || { mkdir -p "$REG/indices/$id"; [ -d apps/web/public/avatars/private/i8 ] && (cd apps/web/public/avatars/private/i8 && find . -name '*.json' -exec cp --parents {} "$REG/indices/$id/" \;); }
    previo=""; [ -f "$REG/$id-comprobacion.log" ] && previo="La comprobación del intento anterior falló o quedó incompleta. Últimas líneas:
$(tail -n 40 "$REG/$id-comprobacion.log")"
    llamar "$id" "$esfuerzo" "$REG/$id-$intento.json" "Trabajas sin supervisión. Lee CLAUDE.md y $DOC. Haz solo la tarea $id ($titulo) de su §6, de principio a fin, cumpliendo §7. Termina escribiendo pn/estado/$id.md con su primera línea ESTADO y haciendo commit.
$previo" || true
    e="$(estado "$id")"; decir "$id: comprobando…"
    if comprobar "$REG/$id-comprobacion.log"; then ok=1; else ok=0; decir "$id: la comprobación encontró problemas (pn/registro/$id-comprobacion.log)"; fi
    if [ $ok = 1 ] && [ "$e" = HECHA ]; then buena=1; break; fi
    [ $ok = 1 ] && [ "$e" = BLOQUEADA ] && break
    [ $ok = 1 ] && echo "Estado declarado: ${e:-ninguno}. Completa lo que falta según pn/estado/$id.md." >> "$REG/$id-comprobacion.log"
  done
  if [ $buena = 1 ]; then huellas > "$REG/p.tmp" && mv "$REG/p.tmp" "$REG/privados.sha256"; touch "$REG/$id.ok"; decir "$id: HECHA"; continue; fi
  [ $ok = 1 ] || parar "$id dejó el repo sin pasar la comprobación. Para reanudar, vuelve a ejecutar este script."
  [ "$tipo" = critica ] && parar "$id es imprescindible y quedó ${e:-sin estado}. Lee pn/estado/$id.md"
  touch "$REG/$id.incompleta"; decir "$id: ${e:-SIN ESTADO}; sigo con la siguiente"
done 3<<< "$TAREAS"
decir "Fin de la serie. Lee pn/INFORME.md y pn/PENDIENTES.md"
avance
# FIN ejecutar.sh
