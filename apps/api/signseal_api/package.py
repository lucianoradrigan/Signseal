"""Paquete de modelos (manifest.json, datos/, t3/): lectura, verificación de versión y tamaños comprimidos reales."""
import gzip
import hashlib
import json
from functools import cached_property
from pathlib import Path

import brotli

PREPROC_VERSION = "asl_preproc online/1"
NC_MODES = {"palabras", "turnos", "continuo"}


class ModelPackage:
    def __init__(self, root: Path, cache_dir: Path):
        self.root = Path(root)
        self.cache_dir = Path(cache_dir)
        m = json.loads((self.root / "manifest.json").read_text())
        if m.get("format") != "asl-model-manifest/5":
            raise RuntimeError(f"manifiesto desconocido: {m.get('format')}")
        if m.get("preproc_version") != PREPROC_VERSION:
            raise RuntimeError(f"preproc_version {m.get('preproc_version')} ≠ {PREPROC_VERSION}: paquete incompatible")
        self.manifest = m
        self.name = m["package"]
        self.version = m["version"]
        self.checksums = {}
        cs = self.root / "CHECKSUMS.sha256"
        if cs.exists():
            for line in cs.read_text().splitlines():
                if line.strip():
                    sha, rel = line.split(maxsplit=1)
                    self.checksums[rel.strip().lstrip("*").removeprefix("./")] = sha

    def datos(self, name: str):
        return json.loads((self.root / "datos" / name).read_text())

    @cached_property
    def lexico(self):
        return self.datos("lexico.json")

    @cached_property
    def lexico_by_id(self):
        return {s["sign_id"]: s for s in self.lexico["senas"]}

    @cached_property
    def fonologia_nc(self):
        d = self.datos("lexico_asllex_nc.json")
        return {"licencia": d["licencia"], "por_id": {s["sign_id"]: s for s in d["senas"]}}

    @cached_property
    def plantillas(self):
        return {p["sign_id"]: p for p in self.datos("plantillas_index.json")}

    @cached_property
    def pares_nc(self):
        d = self.datos("pares_minimos_nc.json")
        out: dict[str, list] = {}
        for p in d["pares"]:
            out.setdefault(p["sign_id"], []).append(p)
        return {"licencia": d["licencia"], "uso": d["uso"], "por_id": out}

    def schema(self, version: int):
        return json.loads((self.root / "t3" / ("session.schema.json" if version == 2 else "session.schema.v1.json")).read_text())

    def file_sizes(self, rel: str) -> dict:
        """bytes, gzip y Brotli reales de un archivo del paquete (caché en data_dir, por SHA-256)."""
        p = self.root / rel
        sha = self.checksums.get(rel) or hashlib.sha256(p.read_bytes()).hexdigest()
        cache = self.cache_dir / "sizes.json"
        db = json.loads(cache.read_text()) if cache.exists() else {}
        if sha not in db:
            b = p.read_bytes()
            db[sha] = {"bytes": len(b), "gzip": len(gzip.compress(b, 9)), "br": len(brotli.compress(b, quality=11))}
            cache.parent.mkdir(parents=True, exist_ok=True)
            cache.write_text(json.dumps(db))
        return {"sha256": sha, **db[sha]}

    def task_sha(self):
        e = self.manifest["extractor"]
        return {"holistic": e["holistic_task"]["sha256"], "hand": e["hand_task"]["sha256"]}
