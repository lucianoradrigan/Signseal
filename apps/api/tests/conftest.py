import json
import os
from pathlib import Path

import numpy as np
import pytest
from fastapi.testclient import TestClient

from signseal_api.config import Settings
from signseal_api.main import create_app

MODELS = Path(os.environ.get("SIGNSEAL_MODELS_DIR", Path(os.environ.get("ASL_DATA_ROOT", "/mnt/datos/asl-datset")) / "release" / "modelos-v1.0.1"))
KEY = "clave-de-prueba"
CACHE = Path(os.environ.get("SIGNSEAL_TEST_CACHE", Path(__file__).resolve().parent.parent / "var" / "test-cache"))
pytestmark = pytest.mark.skipif(not (MODELS / "manifest.json").exists(), reason="sin paquete de modelos")


def settings(tmp_path, **kw):
    s = Settings(models_dir=MODELS, data_dir=tmp_path / "var", nc_enabled=True, capture_key=KEY, cache_dir=CACHE)
    for k, v in kw.items():
        setattr(s, k, v)
    return s


@pytest.fixture
def client(tmp_path):
    app = create_app(settings(tmp_path))
    with TestClient(app) as c:
        c.app_ = app
        yield c


@pytest.fixture
def client_nc_off(tmp_path):
    with TestClient(create_app(settings(tmp_path, nc_enabled=False))) as c:
        yield c


def manifest():
    return json.loads((MODELS / "manifest.json").read_text())


def lm(T, face=True, seed=0):
    """landmarks sintéticos [T,132,4] (aleatorios; no son de ninguna persona)"""
    x = np.random.default_rng(seed).random((T, 132, 4), dtype=np.float32)
    if not face:
        x[:, list(range(42, 53)) + list(range(67, 132)), :] = np.nan
    return x


def session_v2(items=None, cara=True, video=False, reposo=False, **over):
    m = manifest()["extractor"]
    s = {"format": "asl-t3-session/2", "session_id": "ses_prueba_0001", "pseudonym": "pato-azul", "nivel": "basico",
         "continuacion_de": None, "parte": 1,
         "consentimiento": {"version": "t3-consent/1.1", "landmarks": True, "cara": cara, "video": video, "publicar": False,
                            "edad_adulta": True, "reposo_entre_items": reposo, "timestamp_utc": "2026-12-17T20:00:00Z"},
         "participant": {"dominant_hand": "right", "level": "aprendiz"},
         "device": {"type": "laptop", "browser": "Chromium", "orientation": "landscape"},
         "camera": {"width": 960, "height": 540, "fps_nominal": 30, "fps_measured": 29.9},
         "models": {"tasks_vision": "1.1.0", "holistic_task_sha256": m["holistic_task"]["sha256"], "hand_task_sha256": m["hand_task"]["sha256"],
                    "package": "modelos-v1.0.1"},
         "orden": {"semilla": 7, "protocolo": "v1.1"}, "tasa_cara": None,
         "items": items or [item("A01", "A", "letra", "hand", 10), item("D01", "D", "palabra", "holistic", 12)]}
    s.update(over)
    return s


def item(iid, bloque, task, extractor, n, **kw):
    return {"item_id": iid, "bloque": bloque, "task": task, "prompt": {"text": "B", "letter": "B"} if task == "letra" else {"text": "book", "sign_id": "ASLLEX:A_01_002"},
            "extractor": extractor, "n_frames": n, "fps_measured": 30.0, "landmarks": f"items/{iid}.f32", "timestamps": f"items/{iid}.ts.json",
            "reposo_intervalo": bloque == "R", "repeticion": 1, "tasa_cara": None, "video": None, **kw}


def files_for(s, face=True, ts_override=None):
    out = []
    for i, it in enumerate(s["items"]):
        out.append((it["landmarks"], lm(it["n_frames"], face=face, seed=i).tobytes()))
        ts = ts_override or [int(k * 33.3) for k in range(it["n_frames"])]
        out.append((it["timestamps"], json.dumps(ts).encode()))
    return out


def post(client, s, files, key=KEY, raw=None):
    parts = [("session", ("session.json", raw if raw is not None else json.dumps(s).encode(), "application/json"))]
    parts += [(name, (name.split("/")[-1], b, "application/octet-stream")) for name, b in files]
    h = {"X-Capture-Key": key} if key else {}
    return client.post("/api/v1/contributions", files=parts, headers=h)
