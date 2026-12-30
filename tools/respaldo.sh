#!/usr/bin/env bash
# respaldo.sh: copia de SignSeal en un disco externo, comprobada y restaurable. Nunca borra ni sobrescribe copias anteriores.
#   bash tools/respaldo.sh estado            qué cambió desde la última copia y cuántos días tiene
#   bash tools/respaldo.sh copiar <disco>    un .tar por bloque; los que no cambiaron no se repiten; si se corta, se vuelve a ejecutar y sigue
#   bash tools/respaldo.sh probar <disco>    extrae todo en una carpeta temporal, compara cada archivo, arma el proyecto y corre sus pruebas
# <disco> es la carpeta donde está montado, por ejemplo /media/seven/RESPALDO.
# No copia claves (.env, *.key), grabaciones de /capture ni lo que se vuelve a descargar o generar: la lista está en LEEME.md, en el disco.
# RESPALDO_INTERNO=1 permite usar un disco interno, solo para lo que vive en otro disco físico. No cuenta como respaldo.
# RESPALDO_BLOQUES=archivo.json cambia los bloques, para probar el script con una carpeta pequeña.
set -euo pipefail
export RESPALDO_SCRIPT="$(realpath "$0")"
exec 3<<'PY'
import fnmatch, glob, gzip, hashlib, io, json, os, re, shutil, sqlite3, stat, subprocess, sys, tarfile, tempfile, time
from pathlib import Path

CASA = Path(os.environ.get("RESPALDO_CASA", "/home/seven")); ASL = CASA / "asl"; PROY = ASL / "signseal"; DISCO2 = Path("/mnt/datos"); DAT = DISCO2 / "asl-datset"
INTERNO = os.environ.get("RESPALDO_INTERNO") == "1"; PRUEBA = os.environ.get("RESPALDO_BLOQUES")
ESTADO = Path(os.environ.get("RESPALDO_ESTADO", CASA / ".local/state/signseal")); CAJA = "SIGNSEAL_RESPALDO"; MB = 1 << 20
FORMATOS = {"ext4", "ext3", "xfs", "btrfs", "exfat", "ntfs", "ntfs3", "hfsplus", "apfs", "f2fs"}          # vfat (FAT32) no admite más de 4 GB por archivo
CLAVES = [".env", ".env.*", "*.key", "kaggle.json", "id_rsa*", "id_ed25519*"]                               # nunca se copian
REHACE = {"node_modules", ".venv", "__pycache__", ".pytest_cache", ".vite"}                                  # carpetas que se vuelven a instalar

def bloques():
    """nombre → rutas que lleva y rutas que no. Las que faltan son un error: una copia a medias no sirve"""
    if PRUEBA: return json.loads(Path(PRUEBA).read_text())
    P, D = str(PROY), str(DAT)
    resp = [f"{DISCO2}/signseal_respaldos/anteriores"]          # sin las que hizo este script
    return {
        "proyecto": {"rutas": [P], "sin": [f"{P}/{x}" for x in ("apps/web/dist", "apps/web/dist-public", "apps/web/test-results", "apps/api/var", "infra/var", "tools/audit/out", "tools/avatars/gen")]},
        "bases": {"generado": "bases"},
        "notas": {"rutas": [str(CASA / ".claude/projects/-home-seven-asl-signseal/memory"), *sorted(glob.glob(f"{CASA}/Desktop/SIGNSEAL_*.md")), str(CASA / ".local/bin/i8-avance"), *sorted(glob.glob(f"{DISCO2}/gen3d/*/shim"))], "generado": "notas"},
        "asl_codigo_y_modelos": {"rutas": [str(ASL)], "sin": [P]},
        "avatares_intermedios": {"rutas": [f"{P}/tools/avatars/gen"]},
        "laminas": {"rutas": [f"{P}/tools/audit/out"]},
        "respaldo_i8": {"rutas": [str(CASA / "signseal_respaldo_i8")]},
        "datos_base": {"rutas": [D], "sin": [f"{D}/{x}" for x in ("raw", "derived", "referencias", "videos", "landmarks")]},
        "datos_derivados": {"rutas": [f"{D}/derived"], "sin": [f"{D}/derived/chicagofswild", f"{D}/derived/surrey_fs"]},
        "videos": {"rutas": [f"{D}/videos"]},
        "referencias": {"rutas": [f"{D}/referencias"]},
        "landmarks": {"rutas": [f"{D}/landmarks"]},
        "raw_irrepetible": {"rutas": [f"{D}/raw/{x}" for x in ("wlasl_local", "alphabet_local", "asllex", "ieee_static_asl")] + sorted(glob.glob(f"{D}/raw/*.log"))},
        "xodec_datos": {"rutas": [str(DISCO2 / "xodec_datos")], "sin": [str(DISCO2 / "xodec_datos/adquisicion_20261013_001/fleurs_asl_evaluacion")]},
        "verificacion": {"rutas": [str(DISCO2 / "signseal_verificacion")]},
        "ciclo_privado": {"rutas": [str(DISCO2 / "signseal_ciclo_privado")]},
        "respaldos_anteriores": {"rutas": resp},
    }
NUCLEO = ["proyecto", "bases", "notas", "asl_codigo_y_modelos", "datos_base", "datos_derivados", "videos", "referencias"]   # lo que hace falta para armar el proyecto

def di(*a): print(*a, flush=True)
def sal(m): sys.exit(f"✗ {m}")
def tam(n): return f"{n / 1e9:.1f} GB" if n >= 1e9 else f"{n / 1e6:.1f} MB"
def corre(*a): return subprocess.run(a, capture_output=True, text=True)

# ---------- discos ----------
def fisicos(ruta):
    """discos físicos que hay debajo de una ruta (sirve también con cifrado o LVM)"""
    f = corre("findmnt", "-n", "-o", "SOURCE", "-T", str(ruta)).stdout.strip().split("[")[0]
    r = corre("lsblk", "-s", "-n", "-r", "-o", "NAME,TYPE", f).stdout.split("\n")
    d = {x.split()[0] for x in r if x.endswith(" disk")}
    if not d: sal(f"no sé en qué disco físico está {ruta} ({f})")
    return d
def internos():
    s = fisicos("/") | fisicos(CASA)
    for l in Path("/etc/fstab").read_text().split("\n"):                 # el segundo disco es interno aunque hoy se monte en /run/media
        p = l.split()
        if len(p) > 2 and not l.startswith("#") and (p[0].startswith("UUID=") or p[0].startswith("/dev/")):
            f = corre("findfs", p[0]).stdout.strip() if p[0].startswith("UUID=") else os.path.realpath(p[0])
            if f and os.path.exists(f): s |= {x.split()[0] for x in corre("lsblk", "-s", "-n", "-r", "-o", "NAME,TYPE", f).stdout.split("\n") if x.endswith(" disk")}
    for l in corre("lsblk", "-d", "-n", "-r", "-o", "NAME,TYPE,TRAN,HOTPLUG,RM").stdout.split("\n"):
        p = l.split(" ")
        if len(p) >= 5 and p[1] == "disk" and p[2] in ("sata", "nvme", "ata") and p[3] == "0" and p[4] == "0": s.add(p[0])
    return s
def destino(arg):
    d = Path(arg).resolve()
    if not d.is_dir(): sal(f"no existe la carpeta {d}")
    f = fisicos(d); dentro = f & internos()
    if dentro and not INTERNO: sal(f"{d} está en un disco interno de este computador ({', '.join(sorted(dentro))}). Conecta un disco externo.")
    if not dentro and not os.path.ismount(d): sal(f"{d} no es la carpeta donde está montado el disco: usa {corre('findmnt', '-n', '-o', 'TARGET', '-T', str(d)).stdout.strip()}")
    fs = corre("findmnt", "-n", "-o", "FSTYPE", "-T", str(d)).stdout.strip()
    if fs == "fuseblk": fs = corre("lsblk", "-n", "-o", "FSTYPE", corre("findmnt", "-n", "-o", "SOURCE", "-T", str(d)).stdout.strip()).stdout.strip()
    if fs not in FORMATOS: sal(f"el formato del disco es {fs or 'desconocido'} y no admite archivos de más de 4 GB. No lo formateo: usa otro disco, o formatéalo tú en exFAT o ext4.")
    if not os.access(d, os.W_OK): sal(f"no puedo escribir en {d}")
    return d, f, fs

# ---------- qué lleva cada bloque ----------
class Vetado(Exception): pass
def recorre(b):
    """(ruta, stat, destino del enlace) de todo lo que lleva el bloque, en orden; no sigue enlaces"""
    fuera, omit, sal_ = set(b.get("sin", [])), [], []
    def entra(p, nombre):
        if p in fuera or nombre in REHACE: return
        if any(fnmatch.fnmatch(nombre, c) for c in CLAVES): omit.append(p); return
        s = os.lstat(p)
        if stat.S_ISLNK(s.st_mode): sal_.append((p, s, os.readlink(p)))
        elif stat.S_ISDIR(s.st_mode):
            if nombre == "contributions" and os.listdir(p): raise Vetado(f"hay grabaciones de /capture en {p}: no se copian. Decide tú qué hacer con ellas")
            sal_.append((p, s, None)); [entra(f"{p}/{n}", n) for n in sorted(os.listdir(p))]
        elif stat.S_ISREG(s.st_mode): sal_.append((p, s, None))
    for r in b.get("rutas", []):
        if not os.path.lexists(r): raise Vetado(f"falta {r}")
        entra(r, os.path.basename(r))
    return sal_, omit
def huella(L, extra):
    h = hashlib.sha256()
    for p, s, l in L:
        d = stat.S_ISDIR(s.st_mode)                                      # de una carpeta solo importa que exista
        h.update(f"{p}\0{'' if d else s.st_size}\0{'' if d else s.st_mtime_ns}\0{s.st_mode}\0{l or ''}\n".encode(errors="surrogateescape"))
    for n, x in sorted(extra.items()): h.update(n.encode() + hashlib.sha256(x).digest())
    return h.hexdigest()
COPIA_DB = """import sqlite3,sys
c=sqlite3.connect('file:%s?mode=ro',uri=True); m=sqlite3.connect(':memory:'); c.backup(m)
n=m.execute("select count(*) from sqlite_master where name='contributions'").fetchone()[0] and m.execute('select count(*) from contributions').fetchone()[0]
sys.exit(7) if n else sys.stdout.buffer.write(m.serialize())"""
def generado(que):
    """archivos que no se copian tal cual: bases con el método de respaldo de SQLite, y listas de versiones"""
    if not que: return {}
    def saca(quien, *a):
        r = subprocess.run(a, capture_output=True)
        if r.returncode == 7: raise Vetado(f"la base de {quien} tiene grabaciones de /capture: no se copia. Decide tú qué hacer con ellas")
        if r.returncode or not r.stdout.startswith(b"SQLite format 3"): raise Vetado(f"no pude copiar la base de {quien}: {r.stderr.decode()[-200:]}")
        return r.stdout
    if que == "bases":
        S = {}
        for f in ("signseal.db", "gen/signseal.db"): S[f"{PROY}/apps/api/var/{f}"] = saca(f"apps/api/var/{f}", sys.executable, "-I", "-c", COPIA_DB % f"{PROY}/apps/api/var/{f}")
        S[f"{PROY}/apps/api/var/docker/signseal.db"] = saca("Docker", "docker", "exec", "signseal-api-1", "python", "-I", "-c", COPIA_DB % "/data/signseal.db")
        return S
    o = lambda *a, **k: subprocess.run(a, capture_output=True, text=True, **k).stdout.strip()
    v = ASL / ".venv/bin/python"; w = PROY / "apps/api/.venv/bin/python"
    lista = lambda py: o(str(py), "-I", "-c", "import importlib.metadata as m\nprint('\\n'.join(sorted({f\"{d.metadata['Name']}=={d.version}\" for d in m.distributions()})))")
    herr = "\n".join([f"Sistema: {o('uname', '-sr')}", f"Node: {o('node', '--version')}", f"pnpm: {json.loads((PROY / 'package.json').read_text()).get('packageManager', '?')}", f"Python de {v.parent.parent}: {o(str(v), '--version')}", f"Python de {w.parent.parent}: {o(str(w), '--version')}", f"ffmpeg: {o(str(CASA / '.local/bin/ffmpeg'), '-version').splitlines()[:1]}", f"Docker: {o('docker', '--version')}", "", "Imágenes de Docker en uso:", o("docker", "ps", "--filter", "name=signseal", "--format", "{{.Names}} {{.Image}}")]) + "\n"
    V = f"{ASL}/versiones_respaldo"
    return {f"{V}/venv_asl.txt": lista(v).encode() + b"\n", f"{V}/venv_api.txt": lista(w).encode() + b"\n", f"{V}/herramientas.txt": herr.encode()}
def mira(b):
    L, omit = recorre(b); G = generado(b.get("generado")); return L, omit, G, huella(L, G), sum(s.st_size for p, s, l in L if stat.S_ISREG(s.st_mode)) + sum(map(len, G.values()))

# ---------- registro ----------
def lee(p, si): return json.loads(p.read_text()) if p.exists() else si
def escribe(p, t):
    p.parent.mkdir(parents=True, exist_ok=True); q = p.with_name(p.name + ".nuevo")
    with open(q, "w") as f: f.write(t); f.flush(); os.fsync(f.fileno())
    os.replace(q, p)
def anota(c, reg):
    escribe(c / "registro.json", json.dumps(reg, ensure_ascii=False, indent=1))
    escribe(c / "SHA256SUMS", "".join(f"{x[k]}  bloques/{x[n]}\n" for v in reg["bloques"].values() for x in v for k, n in (("sha256", "tar"), ("sha256_inv", "inv"))))
def ultima(reg, b): return next((x for x in reversed(reg["bloques"].get(b, [])) if not x.get("danada")), None)
def local(): return lee(ESTADO / "respaldo.json", {"externo": {}, "interno": {}, "restaurado": None})
def apunta(tipo, **k):
    e = local(); e[tipo] = {**(e.get(tipo) or {}), **k} if isinstance(e.get(tipo), dict) else k; escribe(ESTADO / "respaldo.json", json.dumps(e, ensure_ascii=False, indent=1))

# ---------- escribir y releer ----------
class Hash:
    """archivo que además va sumando el sha256 de lo que pasa"""
    def __init__(s, f): s.f, s.h, s.n = f, hashlib.sha256(), 0
    def write(s, b): s.h.update(b); s.n += len(b); return s.f.write(b)
    def read(s, n=-1): b = s.f.read(n); s.h.update(b); s.n += len(b); return b
def olvida(f):
    os.fsync(f.fileno()); os.posix_fadvise(f.fileno(), 0, 0, os.POSIX_FADV_DONTNEED)      # para releer del disco y no de la memoria
class Origen:
    def __init__(s, f): s.f, s.h = f, hashlib.sha256()
    def read(s, n): b = s.f.read(n); s.h.update(b); return b
def empaqueta(L, G, tmp):
    inv = []
    with open(tmp, "wb", buffering=4 * MB) as f:
        w = Hash(f)
        with tarfile.open(fileobj=w, mode="w|", format=tarfile.PAX_FORMAT, bufsize=4 * MB, copybufsize=4 * MB) as t:
            for p, s, l in L:
                i = tarfile.TarInfo(p.lstrip("/")); i.mode, i.mtime, i.uid, i.gid = stat.S_IMODE(s.st_mode), s.st_mtime_ns / 1e9, s.st_uid, s.st_gid
                e = {"p": i.name}
                if l is not None: i.type, i.linkname = tarfile.SYMTYPE, l; t.addfile(i); e["l"] = l
                elif stat.S_ISDIR(s.st_mode): i.type = tarfile.DIRTYPE; t.addfile(i); e["d"] = 1
                else:
                    i.size = s.st_size
                    with open(p, "rb") as g:
                        o = Origen(g); t.addfile(i, o); a = os.fstat(g.fileno())
                    if (a.st_size, a.st_mtime_ns) != (s.st_size, s.st_mtime_ns): raise Vetado(f"{p} cambió mientras se copiaba. Vuelve a ejecutar")
                    e.update(s=s.st_size, h=o.h.hexdigest())
                inv.append(e)
            for p, x in sorted(G.items()):
                i = tarfile.TarInfo(p.lstrip("/")); i.size, i.mode, i.mtime = len(x), 0o644, int(time.time()); t.addfile(i, io.BytesIO(x)); inv.append({"p": i.name, "s": len(x), "h": hashlib.sha256(x).hexdigest()})
        f.flush(); olvida(f)
    return inv, w.h.hexdigest(), w.n
def relee(tar, sha, inv):
    """lee el .tar del disco una vez: su hash y el de cada archivo. Devuelve los problemas"""
    mal, E = [], {e["p"]: e for e in inv}
    with open(tar, "rb", buffering=0) as f:
        r = Hash(f)
        try:
            with tarfile.open(fileobj=r, mode="r|", bufsize=4 * MB) as t:
                for i in t:
                    e = E.pop(i.name, None)
                    if e is None: mal.append(f"sobra {i.name}")
                    elif i.issym() and e.get("l") != i.linkname: mal.append(f"enlace distinto {i.name}")
                    elif i.isreg():
                        h, g = hashlib.sha256(), t.extractfile(i)
                        while b := g.read(4 * MB): h.update(b)
                        if h.hexdigest() != e.get("h"): mal.append(f"contenido distinto {i.name}")
        except (tarfile.TarError, EOFError, OSError) as x: mal.append(f"no se puede leer: {x}")
        try:
            while r.read(4 * MB): pass
        except OSError as x: mal.append(f"no se puede leer: {x}")
    if r.h.hexdigest() != sha: mal.insert(0, "el hash del .tar no coincide")
    return mal + [f"falta {p}" for p in E]
def sha(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        while b := f.read(4 * MB): h.update(b)
    return h.hexdigest()
def linea(e): return json.dumps(e, ensure_ascii=True) + "\n"                   # los nombres raros van escapados
def leeinv(p): return [json.loads(x) for x in gzip.open(p, "rt")]

# ---------- modos ----------
def dias(t): return (time.time() - time.mktime(time.strptime(t, "%Y-%m-%d_%H%M%S"))) / 86400
def estado():
    e = local(); X = e["externo"].get("bloques", {}); N = e["interno"].get("bloques", {})
    if not X: di("⚠ Nunca se ha hecho una copia en un disco externo.")
    for n, b in bloques().items():
        try: L, omit, G, h, t = mira(b)
        except Vetado as x: di(f"✗ {n}: {x}"); continue
        def dice(R, de):
            if n not in R: return f"sin copia {de}"
            u = R[n]; d = f"hace {dias(u['fecha']):.0f} días"
            if u["huella"] == h: return f"al día {de} ({d})"
            f = ESTADO / "listas" / f"{u['tar']}.gz"
            if not f.exists(): return f"CAMBIÓ {de} ({d})"
            A = dict(x.rstrip("\n").split("\t", 1)[::-1] for x in gzip.open(f, "rt")); B = {json.dumps(p): f"{s.st_size}/{s.st_mtime_ns}" for p, s, l in L if not stat.S_ISDIR(s.st_mode)}
            return f"CAMBIÓ {de} ({d}): {len(B.keys() - A.keys())} nuevos, {sum(B[k] != A[k] for k in B.keys() & A.keys())} distintos, {len(A.keys() - B.keys())} ya no están"
        di(f"{n:24} {tam(t):>9}  {dice(X, 'en disco externo')}" + (f"; {dice(N, 'en el segundo disco')}" if n in N else ""))
        if omit: di(f"{'':24} no se copian, son claves: {', '.join(omit)}")
    r = e.get("restaurado"); di(f"Última restauración probada: {r['fecha']} ({r['disco']})" if r else "⚠ Nunca se ha probado a restaurar: todavía no cuenta como respaldo.")
def copiar(arg):
    d, fis, fs = destino(arg); c = d / CAJA; B = bloques(); reg = lee(c / "registro.json", {"version": 1, "bloques": {}}); ahora = time.strftime("%Y-%m-%d_%H%M%S")
    if INTERNO and not PRUEBA:
        B = {n: b for n, b in B.items() if n in ("bases", "notas") or not any(fisicos(r) & fis for r in b.get("rutas", []))}
        di("Copia en un disco INTERNO: protege si falla el otro disco, no si se pierde el computador.")
    pend, fallas, enlaces, rutas = [], [], [], []
    for n, b in B.items():
        try: L, omit, G, h, t = mira(b)
        except Vetado as x: fallas.append(f"{n}: {x}"); di(f"✗ {n}: {x}"); continue
        for p in omit: di(f"  no copio la clave {p}")
        enlaces += [(p, l) for p, s, l in L if l and l.startswith("/")]; u = ultima(reg, n)
        f = c / "bloques" / u["tar"] if u else None
        if u and u["huella"] == h and f.exists() and f.stat().st_size == u["bytes"]: di(f"= {n}: sin cambios desde {u['fecha']}"); continue
        pend.append((n, b, h, t + 1024 * len(L)))
    falta = sum(x[3] for x in pend); libre = shutil.disk_usage(d).free
    di(f"Por copiar: {len(pend)} bloques, {tam(falta)}. Libre en el disco: {tam(libre)} de {tam(shutil.disk_usage(d).total)}.")
    if falta * 1.02 + 2e9 * (not PRUEBA) > libre: sal(f"no cabe: hacen falta {tam(falta * 1.02 + 2e9)} libres. No borro copias anteriores.")
    (c / "bloques").mkdir(parents=True, exist_ok=True)
    for n, b, h, t in pend:
        t0 = time.time(); base = f"{n}_{ahora}"; T, I = c / "bloques" / f"{base}.tar", c / "bloques" / f"{base}.inventario.gz"; tmp = c / "bloques" / f"{n}.parcial"
        try:
            L, _, G, h, _ = mira(b); di(f"→ {n}: escribiendo {tam(t)}")
            inv, s, nb = empaqueta(L, G, tmp); di("   releyendo del disco")
            mal = relee(tmp, s, inv)
            if mal: raise Vetado(f"la copia no coincide con el original: {'; '.join(mal[:3])}")
            it = I.with_name(f"{n}.inventario.parcial")
            with open(it, "wb") as f:
                with gzip.GzipFile(fileobj=f, mode="wb", mtime=0) as z: z.writelines(linea(e).encode() for e in inv)
                f.flush(); olvida(f)
            if leeinv(it) != inv: raise Vetado("el inventario no coincide al releerlo")
            os.rename(it, I); os.rename(tmp, T)
        except (Vetado, OSError) as x: fallas.append(f"{n}: {x}"); di(f"✗ {n}: {x}"); continue
        u = {"fecha": ahora, "tar": T.name, "inv": I.name, "sha256": s, "sha256_inv": sha(I), "bytes": nb, "archivos": sum("h" in e for e in inv), "huella": h, "verificado": time.strftime("%Y-%m-%d_%H%M%S")}
        reg["bloques"].setdefault(n, []).append(u); anota(c, reg)
        if not PRUEBA:
            (ESTADO / "listas").mkdir(parents=True, exist_ok=True)
            with gzip.open(ESTADO / "listas" / f"{T.name}.gz", "wt") as z: z.writelines(f"{s_.st_size}/{s_.st_mtime_ns}\t{json.dumps(p)}\n" for p, s_, l in L if not stat.S_ISDIR(s_.st_mode))
        di(f"✓ {n}: {u['archivos']} archivos, {tam(nb)}, {time.time() - t0:.0f} s")
    if not PRUEBA:
        k = "interno" if INTERNO else "externo"; apunta(k, disco=str(d), bloques={**local()[k].get("bloques", {}), **{n: {x: u[x] for x in ("fecha", "tar", "huella")} for n in reg["bloques"] if (u := ultima(reg, n))}})
        dentro = [r for b in bloques().values() for r in b.get("rutas", [])]; sin = [s for b in bloques().values() for s in b.get("sin", [])]
        malos = sorted({l for p, l in enlaces if not any(l == r or l.startswith(r + "/") for r in dentro) or any(l == s or l.startswith(s + "/") for s in sin)})
        if malos: di(f"⚠ {len(malos)} enlaces apuntan a algo que no se copia: {', '.join(malos[:5])}")
        for q, f in ((c / "respaldo.sh", Path(os.environ["RESPALDO_SCRIPT"]).read_text()), (c / "recuperar.sh", RECUPERAR), (c / "LEEME.md", LEEME)): escribe(q, f)
    if fallas: sal("Quedó INCOMPLETO:\n  " + "\n  ".join(fallas))
    di("Copia terminada y releída. " + ("No cuenta como respaldo: está en este computador." if INTERNO else "Falta probar la restauración: respaldo.sh probar <disco>"))

def compara(raiz, inv):
    """cada archivo extraído contra el inventario"""
    mal, E = [], {e["p"]: e for e in inv}
    for e in inv:
        p = os.path.join(raiz, e["p"])
        if "l" in e: ok = os.path.islink(p) and os.readlink(p) == e["l"]
        elif "d" in e: ok = os.path.isdir(p)
        else: ok = os.path.isfile(p) and os.path.getsize(p) == e["s"] and sha(p) == e["h"]
        if not ok: mal.append(e["p"])
    return mal
def quita(p, raiz):
    """borra solo dentro de la carpeta temporal que creó esta corrida"""
    assert (raiz / ".prueba_de_respaldo").exists() and Path(p).is_relative_to(raiz)
    for c, ds, _ in os.walk(p): os.chmod(c, 0o700)
    shutil.rmtree(p)
def probar(arg):
    d, fis, fs = destino(arg); c = d / CAJA; reg = lee(c / "registro.json", None)
    if not reg: sal(f"no hay ninguna copia en {c}")
    U = {n: u for n in reg["bloques"] if (u := ultima(reg, n))}; fallas = [n for n in reg["bloques"] if n not in U]; faltan = [n for n in bloques() if n not in reg["bloques"]]
    orden = sorted(U, key=lambda n: (n in NUCLEO, U[n]["bytes"])); base = Path(os.environ.get("RESPALDO_TEMP", DISCO2)); libre = shutil.disk_usage(base).free
    nec = sum(U[n]["bytes"] for n in U if n in NUCLEO) + max([U[n]["bytes"] for n in U if n not in NUCLEO], default=0)
    if nec * 1.05 + 3e9 * (not PRUEBA) > libre: sal(f"para la prueba hacen falta {tam(nec * 1.05 + 3e9)} libres en {base} y hay {tam(libre)}")
    raiz = Path(tempfile.mkdtemp(prefix=f"signseal_prueba_{time.strftime('%Y%m%d')}_", dir=base)); (raiz / ".prueba_de_respaldo").touch(); R = raiz / "restaurado"; di(f"Restauro en {raiz}")
    for n in orden:
        u = U[n]; t = c / "bloques" / u["tar"]; i = c / "bloques" / u["inv"]; donde = R if n in NUCLEO else raiz / f"solo_{n}"; donde.mkdir(exist_ok=True); mal = []
        if not t.exists() or not i.exists(): mal = ["falta el archivo"]
        elif sha(i) != u["sha256_inv"]: mal = ["el inventario está dañado"]
        else:
            with open(t, "rb") as f: olvida(f)
            inv = leeinv(i); mal = relee(t, u["sha256"], inv)
            if not mal:
                with tarfile.open(t) as z: z.extractall(donde, filter="tar")
                mal = [f"restaurado distinto: {x}" for x in compara(donde, inv)]
        if mal:
            fallas.append(n); u["danada"] = time.strftime("%Y-%m-%d_%H%M%S"); anota(c, reg); di(f"✗ {n}: DAÑADO: {'; '.join(mal[:3])}{f' y {len(mal) - 3} más' if len(mal) > 3 else ''}")
        else: di(f"✓ {n}: {u['archivos']} archivos iguales al inventario")
        if n not in NUCLEO: quita(donde, raiz)
    armado = None
    if not PRUEBA and not fallas: armado = arma(R, raiz, [n for n in NUCLEO if n not in U])
    if fallas or armado is False:
        di(f"Dejo {raiz} para mirar qué pasó."); sal("La restauración NO pasó" + (f": {', '.join(fallas)}. La próxima copia rehará esos bloques." if fallas else ": el proyecto no se armó bien."))
    if armado: shutil.move(str(R / "capturas"), str(DISCO2 / f"signseal_respaldos/capturas_{raiz.name}")); di(f"Capturas para mirar: {DISCO2}/signseal_respaldos/capturas_{raiz.name}")
    quita(raiz / "restaurado", raiz) if (raiz / "restaurado").exists() else None; quita(raiz, raiz)
    if faltan and not PRUEBA: di(f"No están en este disco: {', '.join(faltan)}")
    if INTERNO or PRUEBA or faltan: di("Ensayo correcto. No cuenta como restauración del respaldo completo.")
    else: apunta("restaurado", fecha=time.strftime("%Y-%m-%d_%H%M%S"), disco=str(d)); di("Restauración completa y correcta. Falta que alguien mire las capturas.")
def arma(R, raiz, faltan):
    """monta lo restaurado en sus rutas de siempre, con las originales escondidas, y corre tipos, pruebas, build y capturas"""
    if faltan and not INTERNO: di(f"✗ faltan bloques para armar el proyecto: {', '.join(faltan)}"); return False
    cap = R / "capturas"; cap.mkdir(); r = lambda p: str(R / str(p).lstrip("/")); (R / "mnt/datos").mkdir(parents=True, exist_ok=True); prob = Path(r(PROY)); vacio = raiz / "vacio"; vacio.mkdir(exist_ok=True)
    (prob / "respaldo_capturas.mjs").write_text(CAPTURAS); (prob / "ES_LO_RESTAURADO").write_text(raiz.name)
    a = ["bwrap", "--die-with-parent", "--ro-bind", "/", "/", "--dev-bind", "/dev", "/dev", "--proc", "/proc", "--tmpfs", "/tmp", "--ro-bind", str(vacio), str(DISCO2), "--ro-bind", str(vacio), "/run/media"] if Path("/run/media").exists() else ["bwrap", "--die-with-parent", "--ro-bind", "/", "/", "--dev-bind", "/dev", "/dev", "--proc", "/proc", "--tmpfs", "/tmp", "--ro-bind", str(vacio), str(DISCO2)]
    # DISCO2 queda vacío; dentro solo aparece lo restaurado
    (vacio / "asl-datset").mkdir(exist_ok=True); a += ["--bind", r(ASL), str(ASL), "--bind", str(DAT) if "datos_base" in faltan else r(DAT), str(DAT)]
    if "datos_base" in faltan: a[-3] = "--ro-bind"; di("  ENSAYO: los datos de asl-datset son los originales, porque no están en este disco")
    for m in [ASL / ".venv", *[p for p in (PROY, *PROY.glob("apps/*"), *PROY.glob("packages/*"))]]:   # dependencias ya instaladas: se leen, y lo que escriban se descarta
        for x in ([m] if m.name == ".venv" else [m / "node_modules", m / ".venv"]):
            if x.exists(): Path(r(x)).mkdir(parents=True, exist_ok=True); a += ["--overlay-src", str(x), "--tmp-overlay", str(x)]
    # el resto de la carpeta personal, solo lectura; sin las demás copias de SignSeal
    if (CASA / "signseal_respaldo_i8").exists(): a += ["--tmpfs", str(CASA / "signseal_respaldo_i8")]
    a += ["--tmpfs", str(CASA / ".config"), "--setenv", "ASL_DATA_ROOT", str(DAT), "--setenv", "SIGNSEAL_MODELS_DIR", str(DAT / "release/modelos-v1.0.1"), "--setenv", "SALIDA", str(ASL / "signseal/capturas_prueba"), "--chdir", str(PROY)]
    (prob / "capturas_prueba").mkdir(exist_ok=True); PUERTO = os.environ.get("RESPALDO_PUERTO", "4199")
    def paso(n, orden, revisa=lambda t: True):
        t0 = time.time(); L = cap / f"{n}.log"
        with open(L, "w") as f: x = subprocess.run([*a, "bash", "-c", orden], stdout=f, stderr=subprocess.STDOUT)
        t = re.sub(r"\x1b\[[0-9;]*m", "", L.read_text(errors="replace")); ok = x.returncode == 0 and revisa(t); di(f"{'✓' if ok else '✗'} {n} ({time.time() - t0:.0f} s)")
        if not ok: di("   " + "\n   ".join(t.strip().splitlines()[-15:]))
        return ok
    def omitidas(t): n = sum(int(x) for x in re.findall(r"Tests .*?(\d+) skipped", t)); di(f"   omitidas: {n}"); return n == 3
    otros = [p for p in ("spade", "ollama", "signseal_verificacion", "signseal_ciclo_privado") if (DISCO2 / p).exists()]
    pasos = [("originales_escondidos", f'test "$(cat ES_LO_RESTAURADO)" = "{raiz.name}" && for p in {" ".join(otros)}; do test ! -e {DISCO2}/$p || exit 1; done; ls {DISCO2}; findmnt -n -o SOURCE,TARGET -T {DAT}; findmnt -n -o SOURCE,TARGET -T {PROY}', lambda t: True),
             ("tipos_y_build", "pnpm typecheck && pnpm build", lambda t: True), ("pruebas", "pnpm -r test", omitidas), ("api", "cd apps/api && .venv/bin/python -m pytest -q -p no:cacheprovider", lambda t: " passed" in t),
             ("capturas", f"(cd apps/web && exec node_modules/.bin/vite preview --port {PUERTO} --strictPort) & s=$!; (cd apps/api && exec .venv/bin/python -m uvicorn asgi:app --port 8787) & q=$!; for i in $(seq 60); do curl -fs -o /dev/null http://localhost:8787/api/v1/health && break; sleep .5; done; for i in $(seq 60); do curl -fs -o /dev/null http://localhost:{PUERTO}/ && break; sleep .5; done; cp respaldo_capturas.mjs apps/web/; node apps/web/respaldo_capturas.mjs http://localhost:{PUERTO}; c=$?; kill $s $q; exit $c", lambda t: "6 capturas" in t)]
    from concurrent.futures import ThreadPoolExecutor
    ok = paso(*pasos[0])                                                 # si se ven las rutas originales, lo demás no probaría nada
    if ok:
        with ThreadPoolExecutor(3) as x: ok = all(list(x.map(lambda p: paso(*p), pasos[1:4])))
    ok = ok and paso(*pasos[4])
    for f in (prob / "capturas_prueba").iterdir(): shutil.copy2(f, cap)
    if not ok: di(f"Registros en {cap}")
    return ok

CAPTURAS = r"""import { chromium } from "@playwright/test";
const base = process.argv[2], b = await chromium.launch(), errores = [], ajenos = []; let n = 0;
for (const quien of ["woman", "man"]) for (const [nombre, ruta] of [["J", "/look-up?q=J"], ["HELP", "/words?w=LP:help"], ["12", "/numbers?n=12"]]) {
  const p = await b.newPage({ viewport: { width: 1200, height: 900 } }); p.on("pageerror", (e) => errores.push(`${nombre} ${quien}: ${e}`)); const glb = [], clips = [];
  p.on("response", (r) => { const u = r.url().split("?")[0]; if (!u.startsWith(base) && !/^(blob|data):/.test(u)) ajenos.push(u); if (r.status() >= 400 && !u.endsWith("/favicon.ico")) errores.push(`${r.status()} ${u}`); if (u.endsWith(".glb")) glb.push(u.split("/").pop()); if (u.includes(".f16") || u.includes("clips_i8")) clips.push(u.split("/").pop()); });
  await p.addInitScript((v) => localStorage.setItem("signseal.settings.v1", JSON.stringify({ state: { avatarView: v, onboarded: true, controls: true }, version: 0 })), quien);
  await p.goto(base + ruta); await p.locator("[data-testid=sign-player][data-avatar=ready]").first().waitFor({ timeout: 90000 }); await p.waitForTimeout(2500);
  await p.screenshot({ path: `${process.env.SALIDA}/${nombre}_${quien}.png` }); n++; console.log(nombre, quien, glb.join(","), clips.slice(0, 4).join(",")); if (!glb.some((g) => g.includes("_i8"))) errores.push(`${nombre} ${quien}: no cargó el avatar privado`); await p.close();
}
await b.close(); console.log(`${n} capturas`); if (ajenos.length) console.log("pedidos a otros sitios", ajenos); if (errores.length) { console.log(errores.join("\n")); process.exit(1); }
"""
RECUPERAR = r"""#!/usr/bin/env bash
# recuperar.sh: devuelve SignSeal a este computador. Comprueba cada archivo antes de extraerlo y no reemplaza nada que ya exista.
set -euo pipefail; cd "$(dirname "$(realpath "$0")")"
[ "$(id -un)" = seven ] || { echo "Abre la sesión con el usuario «seven»: el proyecto usa rutas dentro de /home/seven."; exit 1; }
[ -d /mnt/datos ] && [ -w /mnt/datos ] || { echo "Falta la carpeta /mnt/datos o no puedes escribir en ella. Mira el paso 2 de LEEME.md."; exit 1; }
python3 - <<'P' > /tmp/bloques_signseal.txt
import json
for v in json.load(open("registro.json"))["bloques"].values():
    s = [x for x in v if not x.get("danada")]
    if s: print(s[-1]["sha256"], s[-1]["tar"])
P
rm -f /tmp/danados_signseal.txt
while read -r h f; do
  echo "Comprobando $f"; echo "$h  bloques/$f" | sha256sum -c --quiet || { echo "DAÑADO: $f. No lo extraigo."; echo "$f" >> /tmp/danados_signseal.txt; continue; }
  echo "Extrayendo $f"; python3 - "bloques/$f" "${RAIZ:-/}" <<'P'
import os, shutil, sys, tarfile
raiz, distintos, n = sys.argv[2], [], 0
with tarfile.open(sys.argv[1], "r|") as t:
    for i in t:
        i = tarfile.tar_filter(i, raiz); p = os.path.join(raiz, i.name)
        if i.isdir(): os.makedirs(p, exist_ok=True); continue
        if os.path.lexists(p):                                    # nunca reemplaza lo que ya hay
            if i.isreg() and (not os.path.isfile(p) or os.path.getsize(p) != i.size): distintos.append(p)
            continue
        os.makedirs(os.path.dirname(p), exist_ok=True)
        if i.issym(): os.symlink(i.linkname, p)
        else:                                                      # nombre temporal: si se corta, no queda un archivo a medias
            q = p + ".a_medias"
            with open(q, "wb") as f: shutil.copyfileobj(t.extractfile(i), f, 4 << 20)
            os.chmod(q, i.mode & 0o755 | 0o600); os.utime(q, (i.mtime, i.mtime)); os.rename(q, p)
        n += 1
print(f"  {n} archivos nuevos")
for d in distintos: print("  Ya existía y es distinto; no lo reemplacé:", d)
P
done < /tmp/bloques_signseal.txt
[ -s /tmp/danados_signseal.txt ] && { echo "Terminé, pero hay bloques dañados:"; cat /tmp/danados_signseal.txt; exit 1; }
echo "Listo. Sigue con el paso 4 de LEEME.md."
"""
LEEME = r"""# Cómo recuperar SignSeal en un computador nuevo

Este disco tiene el código, los avatares, las señas, los modelos y los videos de SignSeal. **Contiene material con derechos reservados y datos de personas: no lo subas a internet ni lo prestes. No está cifrado: guárdalo bajo llave.**

Necesitas un computador con Ubuntu, unos 200 GB libres e internet. Tarda varias horas, casi todo esperando.

## Pasos

**1. Usuario.** Al instalar Ubuntu, llama a tu usuario `seven`. El proyecto usa rutas dentro de `/home/seven`.

**2. Carpeta de datos.** Abre la aplicación **Terminal**, copia esta línea, pégala con Ctrl+Shift+V y pulsa Enter. Te pedirá tu contraseña (al escribirla no se ve nada; es normal):

```bash
sudo mkdir -p /mnt/datos && sudo chown seven:seven /mnt/datos
```

**3. Copiar todo.** Conecta este disco y ábrelo en **Archivos**. Entra en la carpeta `SIGNSEAL_RESPALDO`, pulsa con el botón derecho en un espacio vacío y elige **Abrir en una terminal**. Pega:

```bash
bash recuperar.sh
```

Comprueba cada bloque y luego lo copia a su lugar. No reemplaza nada que ya exista. Si se corta, repite la misma línea. Debe terminar con «Listo».

**4. Programas.** Hay que instalar Node 24, pnpm 12, Python 3.11 (para la API) y 3.14 (para las herramientas), ffmpeg y Docker. Las versiones exactas quedan en `/home/seven/asl/versiones_respaldo`. Lo más fácil: instala Claude Code, ábrelo en `/home/seven/asl/signseal` y escribe:

> Lee LEEME.md del disco de respaldo y CLAUDE.md. Instala lo que falta para que SignSeal funcione en este computador, y dime qué vas a instalar antes de hacerlo.

A mano, desde `/home/seven/asl/signseal`:

```bash
corepack enable && pnpm install
pnpm models:link
cd apps/api && python3.11 -m venv .venv && .venv/bin/pip install -e '.[test]' && cd ../..
pnpm exec playwright install chromium
python3.14 -m venv /home/seven/asl/.venv && /home/seven/asl/.venv/bin/pip install -r /home/seven/asl/versiones_respaldo/venv_asl.txt
```

La última línea solo hace falta para los generadores, las mediciones y el entrenamiento. La app funciona sin ella.

**5. Comprobar.** `pnpm typecheck && pnpm -r test` debe terminar sin fallas y con 3 pruebas omitidas. `pnpm dev` abre la app en http://localhost:5173. Mira la letra J, HELP y el número 12 con los dos avatares.

**6. Docker** (para `https://localhost`): `pnpm build && pnpm site && pnpm run up`. Caddy crea un certificado nuevo: hay que confiar en él, como explica el README. La base de revisión de Docker está en `apps/api/var/docker/signseal.db`: cópiala al contenedor con `docker compose -f infra/docker-compose.yml cp` y reinicia la API.

**7. My progress.** Tu progreso vive en el navegador, no en este disco. La app todavía no tiene un botón para exportarlo ni para cargarlo: en un computador nuevo empieza de cero.

## Qué no está en este disco, y de dónde sale

| Qué | De dónde |
|---|---|
| `node_modules`, entornos de Python, `dist`, el sitio de Docker | Se generan en los pasos 4 a 6 |
| Claves (`.env`, `SIGNSEAL_*_KEY`, claves de Caddy, Kaggle) | Se crean nuevas |
| asl-signs, asl-fingerspelling, asl-alphabet, FLEURS-ASL | Kaggle, con cuenta y reglas aceptadas |
| ASL Citizen | Microsoft Research, aceptando la licencia |
| ASL-HG | Mendeley Data, `j4y5w2c8w9` |
| ChicagoFSWild, Surrey FS, PopSign v1.0 | Sus páginas oficiales; `derived/chicagofswild` y `derived/surrey_fs` se rehacen desde ahí |
| `/mnt/datos/gen3d` (TripoSG, MV-Adapter, TripoSR, BiRefNet) | GitHub y Hugging Face; solo hacen falta para crear avatares nuevos |
| Conversaciones de Claude Code | No se copian; sí sus notas del proyecto |

Los enlaces exactos y las instrucciones de cada conjunto están en `/mnt/datos/asl-datset/registry/datasets.yaml`.

## Conjuntos reservados

Los puntos de los conjuntos T1 a T5 y los vetados van dentro de los bloques, cerrados. No los abras ni los uses para entrenar o elegir modelos: dejarían de servir como prueba.

## Qué hay aquí

- `bloques/`: un `.tar` por bloque y fecha, con su inventario. Si hay varias fechas, `recuperar.sh` usa la última que esté sana.
- `SHA256SUMS`: para comprobar todo a mano, `sha256sum -c SHA256SUMS`.
- `respaldo.sh`: el programa que hizo la copia. `registro.json`: qué se copió y cuándo.
"""

m, *r = sys.argv[1:] or ["", ""]
try:
    if m == "estado" and not r: estado()
    elif m in ("copiar", "probar") and len(r) == 1:
        if os.geteuid() == 0: sal("no lo ejecutes con sudo")
        (copiar if m == "copiar" else probar)(r[0])
    else: sal("uso: respaldo.sh estado | copiar <disco> | probar <disco>")
except Vetado as x: sal(str(x))
except KeyboardInterrupt: sal("cortado. Vuelve a ejecutar lo mismo: sigue donde quedó")
PY
export PATH="$HOME/.local/bin:$HOME/.local/node/node-v24.21.0-linux-x64/bin:$PATH"
exec python3 -I /dev/fd/3 "$@"
