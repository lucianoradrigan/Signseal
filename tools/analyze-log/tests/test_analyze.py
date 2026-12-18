"""Analizador sobre un registro simulado (sin datos de personas)."""
import json
import sys
import zipfile
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import analyze  # noqa: E402


def fake_log(tmp: Path) -> Path:
    rng = np.random.default_rng(0)
    base = {"app_version": "0.1.0", "package": "modelos-v1.0.1", "dominant_hand": "right", "session": None}
    att = []
    for i, (mode, target, res, top) in enumerate([("letters", "A", "correcto", "A"), ("letters", "M", "se_parecio_a_otra", "N"),
                                                   ("letters", "I", "casi", "Y"), ("speed", "B", "correcto", "B"),
                                                   ("words", "ASLLEX:A_01_002", "sin_evidencia", None), ("turns", None, "deletreo", None)]):
        a = {**base, "id": f"t{i:05d}-abc", "ts": "2026-12-18T10:00:00.000Z", "mode": mode, "target": target, "target_label": target,
             "result": res, "reason": "Keep your face in view" if res == "sin_evidencia" else None,
             "other": "N" if res == "se_parecio_a_otra" else None, "output": "CAT" if mode == "turns" else None,
             "top5": [{"label": top, "p": 0.6}, {"label": "Q", "p": 0.1}] if top else [], "target_rank": 1 if top == target else (2 if top else None),
             "temperature": 1.0, "thresholds": {"tau_ok": 0.3}, "metrics": {"fps": 24.0 if mode != "words" else 12.0, "face_rate": 0.4 if mode == "words" else None,
             "vision_ms": 30.0, "model_ms": 2.0, "decision_ms": 40.0, "latency_ms": None, "frames": 30, "seconds": 1.2, "ladder": 0},
             "hand_alert": False, "report": None, "landmarks": None}
        att.append(a)
    att[1]["report"] = {"kind": "app_wrong", "comment": "I did M", "ts": "2026-12-18T10:01:00.000Z"}
    X = rng.random((10, 132, 4)).astype("<f4")
    att[0]["landmarks"] = {"file": f"landmarks/{att[0]['id']}.f32", "shape": [10, 132, 4], "fps": 30, "width": 640, "height": 480, "source": "hand",
                           "window": [2, 10], "probs": [[1 / 24] * 24] * 8}
    doc = {"schema": analyze.SCHEMA, "exported_at": "2026-12-18T11:00:00.000Z", "app_version": "0.1.0", "package": "modelos-v1.0.1",
           "device": {"user_agent": "test", "platform": "Linux", "cores": 8, "memory_gb": 8, "screen": "1920x1080@1", "phone_like": False, "isolated": True},
           "test_drive": {"rating_text_to_sign": 4}, "attempts": att}
    p = tmp / "x.signseal-log.zip"
    with zipfile.ZipFile(p, "w") as z:
        z.writestr("signseal-log.json", json.dumps(doc))
        z.writestr(att[0]["landmarks"]["file"], X.tobytes())
    return p


def test_schema_and_report(tmp_path):
    p = fake_log(tmp_path)
    doc, lms = analyze.load(p)
    assert analyze.validate(doc) == []
    assert lms[doc["attempts"][0]["landmarks"]["file"]].shape == (10, 132, 4)
    md = analyze.report(doc, lms)
    for s in ("## Precisión por modo", "## Matriz de confusión", "| M |", "I did M", "Keep your face in view", "cara 0.40", "fps 12.0", "rating_text_to_sign"):
        assert s in md, s


def test_schema_rejects_video_fields(tmp_path):
    doc, _ = analyze.load(fake_log(tmp_path))
    doc["attempts"][0]["video"] = "x"
    assert analyze.validate(doc), "additionalProperties debe impedir campos no previstos"


def test_cli(tmp_path):
    p = fake_log(tmp_path)
    out = tmp_path / "informe_uso.md"
    assert analyze.main([str(p), "-o", str(out), "--replay-dir", str(tmp_path / "npy")]) == 0
    assert out.read_text().startswith("# Informe de uso de SignSeal")
    assert len(list((tmp_path / "npy").glob("*.npy"))) == 1
