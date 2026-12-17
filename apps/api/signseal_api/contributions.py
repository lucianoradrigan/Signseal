"""
Contribuciones T3: validación (mismas reglas que scripts/t3_ingest.validate), migración /1 → /2, almacenamiento con
la estructura de carpeta que ingiere t3_ingest.py y token de retiro (≥ 128 bits; solo se guarda SHA-256 con sal).
"""
import hashlib
import hmac
import json
import os
import re
import secrets
import shutil
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path

import jsonschema
import numpy as np

K = 132
FACE_SLOTS = list(range(42, 53)) + list(range(67, 132))
BLOQUES_SIN_CARA = {"A", "B"}
PART_RE = re.compile(r"^(items/[A-Za-z0-9_-]+\.(f32|ts\.json)|video/[A-Za-z0-9_-]+\.webm)$")


class Rejected(Exception):
    def __init__(self, msg: str, status: int = 422):
        super().__init__(msg)
        self.status = status


def now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def face_rate(x: np.ndarray):
    if not len(x):
        return None
    return float((~np.isnan(x[:, 67:132, 0])).any(1).mean())


def migrate_v1_to_v2(sj: dict, files: dict[str, bytes], schema_v1: dict) -> dict:
    """Puerto de t3_ingest.migrar_v1_a_v2 (mismo resultado; rechaza menores)."""
    if sj.get("format") != "asl-t3-session/1":
        return sj
    try:
        jsonschema.validate(sj, schema_v1)
    except jsonschema.ValidationError as e:
        raise Rejected(f"esquema /1: {e.message}")
    c = sj["consent"]
    if c.get("minor"):
        raise Rejected("sesión /1 de una persona menor: T3 v1.1 solo admite adultos")
    out = {k: v for k, v in sj.items() if k not in ("format", "consent", "items")}
    out["format"] = "asl-t3-session/2"
    out["consentimiento"] = {"version": c["version"], "landmarks": c["landmarks"], "cara": c["face"], "video": c["video"],
                             "publicar": c["publish"], "edad_adulta": True, "reposo_entre_items": False,
                             "timestamp_utc": c["timestamp_utc"], "migrado_de": "asl-t3-session/1"}
    out["nivel"] = "celular" if sj["device"]["type"] == "phone" else "completo"
    out.setdefault("continuacion_de", None)
    out.setdefault("parte", 1)
    out["orden"] = {"semilla": 0, "protocolo": "v1.0"}
    items, num, den = [], 0, 0
    for it in sj["items"]:
        n = {k: v for k, v in it.items() if k != "block"}
        n["bloque"] = it["block"]
        n["reposo_intervalo"] = False
        n.setdefault("repeticion", 1)
        n["tasa_cara"] = None
        b = files.get(it["landmarks"])
        if it["extractor"] == "holistic" and c["face"] and b is not None and len(b) % (K * 16) == 0:
            x = np.frombuffer(b, np.float32).reshape(-1, K, 4)
            n["tasa_cara"] = face_rate(x)
            num += (n["tasa_cara"] or 0) * len(x)
            den += len(x)
        items.append(n)
    out["items"] = items
    out["tasa_cara"] = (num / den) if den else None
    return out


def validate(sj: dict, files: dict[str, bytes], schema_v2: dict, schema_v1: dict, task_sha: dict) -> tuple[dict, list[str]]:
    if sj.get("format") not in ("asl-t3-session/1", "asl-t3-session/2"):
        raise Rejected(f"formato desconocido: {sj.get('format')!r}")
    sj2 = migrate_v1_to_v2(sj, files, schema_v1)
    try:
        jsonschema.validate(sj2, schema_v2)
    except jsonschema.ValidationError as e:
        raise Rejected(f"esquema: {e.message}")
    cs = sj2["consentimiento"]
    if cs.get("edad_adulta") is not True:
        raise Rejected("falta la declaración de edad adulta")
    notes = []
    for t, k in (("holistic", "holistic_task_sha256"), ("hand", "hand_task_sha256")):
        if sj2["models"][k] != task_sha[t]:
            notes.append(f"{t}.task distinto del de entrenamiento ({sj2['models'][k][:12]}…)")
    expected: set[str] = set()
    ids = set()
    for it in sj2["items"]:
        if it["item_id"] in ids:
            raise Rejected(f"item_id repetido {it['item_id']}")
        ids.add(it["item_id"])
        lm, ts_p = it["landmarks"], it["timestamps"]
        if lm != f"items/{it['item_id']}.f32" or ts_p != f"items/{it['item_id']}.ts.json":
            raise Rejected(f"{it['item_id']}: rutas de archivo no canónicas")
        expected |= {lm, ts_p}
        b = files.get(lm)
        if b is None:
            raise Rejected(f"falta {lm}")
        if len(b) != it["n_frames"] * K * 4 * 4:
            raise Rejected(f"{it['item_id']}: tamaño {len(b)} ≠ n_frames × 132 × 4 × 4")
        if ts_p not in files:
            raise Rejected(f"falta {ts_p}")
        try:
            ts = json.loads(files[ts_p])
        except ValueError:
            raise Rejected(f"{ts_p}: JSON inválido")
        if not isinstance(ts, list) or len(ts) != it["n_frames"] or any(not isinstance(v, (int, float)) for v in ts) \
                or any(b2 <= a for a, b2 in zip(ts, ts[1:])):
            raise Rejected(f"{it['item_id']}: marcas de tiempo no crecientes o de largo distinto")
        if it.get("video"):
            if not cs["video"]:
                raise Rejected(f"{it['item_id']}: vídeo sin consentimiento de vídeo")
            if it["video"] != f"video/{it['item_id']}.webm" or it["video"] not in files:
                raise Rejected(f"{it['item_id']}: falta el vídeo declarado")
            expected.add(it["video"])
        if it.get("reposo_intervalo") and not cs.get("reposo_entre_items"):
            raise Rejected(f"{it['item_id']}: reposo entre ítems sin su consentimiento")
        if not cs["cara"] and it["bloque"] not in BLOQUES_SIN_CARA:
            raise Rejected(f"{it['item_id']}: el bloque {it['bloque']} requiere consentimiento de cara (protocolo v1.1)")
        if not cs["cara"]:
            x = np.frombuffer(b, np.float32).reshape(-1, K, 4)
            if not np.isnan(x[:, FACE_SLOTS, :3]).all():
                raise Rejected(f"{it['item_id']}: hay puntos de cara con consentimiento.cara = false")
    extra = set(files) - expected
    if extra:
        raise Rejected(f"archivos no declarados en session.json: {sorted(extra)[:5]}")
    return sj2, notes


def hash_token(token: str, salt: bytes) -> bytes:
    return hashlib.sha256(salt + token.encode()).digest()


def check_token(token: str | None, salt: bytes, h: bytes) -> bool:
    if not token:
        return False
    return hmac.compare_digest(hash_token(token, salt), h)


def store(db, root: Path, raw_session: bytes, sj_original: dict, sj2: dict, files: dict[str, bytes], notes: list[str]) -> dict:
    cid = uuid.uuid4().hex
    token = secrets.token_urlsafe(24)                  # 192 bits; se muestra una sola vez
    salt = os.urandom(16)
    d = root / "contributions" / cid
    (d / "items").mkdir(parents=True)
    (d / "session.json").write_bytes(raw_session)     # tal cual llegó (/1 o /2); t3_ingest migra al ingerir
    for rel, b in files.items():
        p = d / rel
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_bytes(b)
    total = len(raw_session) + sum(len(b) for b in files.values())
    has_video = any(r.startswith("video/") for r in files)
    with db.conn() as c:
        c.execute("INSERT INTO contributions (id, session_id, format, nivel, created_at, status, token_salt, token_hash, bytes,"
                  " has_video, n_items, note) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
                  (cid, sj2["session_id"], sj_original["format"], sj2["nivel"], now(), "recibida", salt, hash_token(token, salt),
                   total, int(has_video), len(sj2["items"]), "; ".join(notes) or None))
        c.execute("INSERT INTO pseudonyms (contribution_id, pseudonym) VALUES (?, ?)", (cid, sj2["pseudonym"]))
        c.execute("INSERT INTO events VALUES (?,?,?,?)", (now(), cid, "recibida", None))
    return {"id": cid, "token_retiro": token, "estado": "recibida", "notas": notes}


def delete_files(root: Path, cid: str):
    d = root / "contributions" / cid
    if d.exists() and d.parent == root / "contributions":
        shutil.rmtree(d)


def purge(db, root: Path, days: int, dry_run: bool = False) -> list[str]:
    """Borra las sesiones no ingeridas (recibida, rechazada) con más de `days` días."""
    limit = (datetime.now(timezone.utc) - timedelta(days=days)).strftime("%Y-%m-%dT%H:%M:%SZ")
    with db.conn() as c:
        rows = [r["id"] for r in c.execute("SELECT id FROM contributions WHERE status IN ('recibida', 'rechazada') AND created_at < ?", (limit,))]
        if not dry_run:
            for cid in rows:
                delete_files(root, cid)
                c.execute("UPDATE contributions SET status='borrada', deleted_at=? WHERE id=?", (now(), cid))
                c.execute("DELETE FROM pseudonyms WHERE contribution_id=?", (cid,))
                c.execute("INSERT INTO events VALUES (?,?,?,?)", (now(), cid, "purga", f">{days} días"))
    return rows
