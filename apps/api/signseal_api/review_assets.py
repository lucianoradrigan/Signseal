"""
Qué se sirve ahora mismo y con qué hash (I8, T19; D-I8-63): de aquí sale si una aprobación sigue valiendo.

Repite las reglas con que la app elige cada archivo: `conI8` de apps/web/src/lib/{lifeprint,playerPoses}.ts y los GLB de SignPlayer.tsx.
`test_review_assets.py` comprueba que da los mismos hashes que el banco (docs/audit/fidelidad_medida.json), que usa el código de la app.
"""
import hashlib
import json
import re
from pathlib import Path

LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
GLB = {"woman": "models/avatar_asl_mujer_r4b.glb", "man": "models/avatar_asl_hombre_r4b.glb"}  # los activos (D-I8-92)
# lo que cambia cómo se ve un mismo .f16, en el orden en que se escribe para el hash
PLAYBACK = ("fps", "aspect", "touch", "steps", "skin", "hands")


def _num(x: float) -> str:
    """un número como lo escribe JavaScript"""
    if x == 0:
        return "0"
    if x != x or x in (float("inf"), float("-inf")):
        return "null"
    m, _, e = repr(abs(x)).partition("e")
    whole, _, frac = m.partition(".")
    frac = "" if frac == "0" else frac
    digits, point = whole + frac, len(whole) + int(e or 0)
    lead = len(digits) - len(digits.lstrip("0"))
    digits, point = digits[lead:].rstrip("0"), point - lead
    k = len(digits)
    if k <= point <= 21:
        out = digits + "0" * (point - k)
    elif 0 < point <= 21:
        out = f"{digits[:point]}.{digits[point:]}"
    elif -6 < point <= 0:
        out = "0." + "0" * -point + digits
    else:
        out = digits[0] + (f".{digits[1:]}" if k > 1 else "") + f"e{point - 1:+d}"
    return ("-" if x < 0 else "") + out


def js_json(v) -> str:
    """JSON.stringify: el hash de una letra es el de este texto"""
    if isinstance(v, float):
        return _num(v)
    if isinstance(v, dict):
        return "{" + ",".join(f"{json.dumps(k, ensure_ascii=False)}:{js_json(x)}" for k, x in v.items()) + "}"
    if isinstance(v, list):
        return "[" + ",".join(map(js_json, v)) + "]"
    return json.dumps(v, ensure_ascii=False)


def _sha(b: bytes | str) -> str:
    return hashlib.sha256(b.encode() if isinstance(b, str) else b).hexdigest()


class Assets:
    """`public_dir`: la carpeta que sirve la web. `templates()`: sign_id → plantilla del diccionario, en `templates_dir`"""

    def __init__(self, public_dir: Path, templates, templates_dir: Path):
        self.root, self.templates, self.templates_dir = Path(public_dir), templates, Path(templates_dir)
        self._cache: dict[tuple[str, str], tuple] = {}

    def _read(self, p: Path, kind: str, fn):
        """fn(bytes), repetido solo si el archivo cambió; None si no está"""
        try:
            st = p.stat()
        except OSError:
            self._cache.pop((str(p), kind), None)
            return None
        sig = (st.st_ino, st.st_size, st.st_mtime_ns, st.st_ctime_ns)
        hit = self._cache.get((str(p), kind))
        if hit is None or hit[0] != sig:
            hit = self._cache[(str(p), kind)] = (sig, fn(p.read_bytes()))
        return hit[1]

    def file_sha(self, p: Path) -> str | None:
        return self._read(p, "sha", _sha)

    def _json(self, rel: str):
        def load(b):
            try:
                return json.loads(b)
            except ValueError:
                return None
        return self._read(self.root / "avatars" / rel, "json", load) or {}

    def _clips(self, rel: str) -> dict[str, str]:
        """hash de cada clip de un clips.json"""
        def load(b):
            try:
                return {k: _sha(js_json(c)) for k, c in json.loads(b).get("clips", {}).items()}
            except (ValueError, AttributeError):
                return {}
        return self._read(self.root / "avatars" / rel, "clips", load) or {}

    def _entries(self, rel: str) -> list[dict]:
        def load(b):
            try:
                return [{**{k: e.get(k) for k in ("glosa", "file")}, "play": {k: e[k] for k in PLAYBACK if e.get(k) is not None}} for e in json.loads(b).get("senas", [])]
            except (ValueError, AttributeError):
                return []
        return self._read(self.root / "avatars" / rel, "entries", load) or []

    def avatars(self) -> dict[str, dict]:
        files = GLB if all((self.root / f).is_file() for f in GLB.values()) else {}
        if not files:      # sin los dos GLB de esta máquina, la app muestra los públicos
            for e in self._json("index.json").get("avatars", []):
                if e.get("id") in GLB:
                    files.setdefault(e["id"], f"avatars/{e['file']}")
        return {q: {"file": files.get(q), "sha256": self.file_sha(self.root / files[q]) if q in files else None} for q in GLB}

    def _letters(self, active: dict) -> dict:
        clips = {**self._clips("clips.json"), **self._clips("private/letras/clips.json")}
        out = {("letter", x): {"clip_sha256": clips[f"letter_{x}"], "playback_sha256": None, "i8": False} for x in LETTERS if f"letter_{x}" in clips}
        for x, f in (active.get("letras") or {}).items():
            if re.fullmatch(r"[A-Z]", x) and isinstance(f, str) and re.fullmatch(r"letras/[\w-]+\.json", f, re.A):
                sha = self._clips(f"private/i8/{f}").get(f"letter_{x}")
                if sha:
                    out[("letter", x)] = {"clip_sha256": sha, "playback_sha256": None, "i8": True}
        return out

    def _words(self, active: dict) -> dict:
        lp = {}
        for rel in ("private/lifeprint/index.json", "private/lhts/index.json"):
            for e in self._entries(rel):
                lp.setdefault(e["glosa"], {**e, "i8": False})
        if lp:
            chosen = [(g, f) for g, f in (active.get("palabras") or {}).items() if isinstance(f, str) and re.fullmatch(r"palabras/[\w-]+\.json", f, re.A)]
            index = {f: {e["glosa"]: e for e in self._entries(f"private/i8/{f}")} for f in {f for _, f in chosen}}
            for g, f in chosen:
                e = index[f].get(g)
                if e and re.fullmatch(r"i8/palabras/[\w-]+\.f16", e["file"] or "", re.A):
                    old = lp.get(g, {"play": {}})
                    lp[g] = {**e, "play": {**old["play"], **e["play"]}, "i8": True}
        out = {}
        for g, e in lp.items():
            sha = self.file_sha(self.root / "avatars/private" / e["file"])
            if sha:
                play = {k: e["play"][k] for k in PLAYBACK if k in e["play"]}
                out[("sign", f"LP:{g}")] = {"clip_sha256": sha, "playback_sha256": self._play_sha(play), "i8": e["i8"]}
        return out

    def _play_sha(self, play: dict) -> str:
        return _sha(js_json(play))

    def _dictionary(self) -> dict:
        clean, out = self._clips("clips.json"), {}
        for sid, t in self.templates().items():
            sha = self.file_sha(self.templates_dir / t["archivo"])
            if sha:         # si la seña tiene un clip limpio, es lo que se ve
                out[("sign", sid)] = {"clip_sha256": sha, "playback_sha256": clean.get(f"sign_{sid}"), "i8": False}
        return out

    def items(self) -> dict[tuple[str, str], dict]:
        active = self._json("private/i8/activos.json")
        active = active if isinstance(active, dict) else {}
        return {**self._letters(active), **self._words(active), **self._dictionary()}
