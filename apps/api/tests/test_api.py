import json
import sqlite3
import subprocess
import os
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from signseal_api.contributions import purge
from signseal_api.main import create_app
from tests.conftest import KEY, MODELS, files_for, item, manifest, post, session_v2, settings, lm


def test_health_y_modelos(client):
    assert client.get("/api/v1/health").json()["ok"] is True
    r = client.get("/api/v1/models")
    assert r.status_code == 200
    j = r.json()
    assert j["package"] == "modelos-v1.0.1" and j["nc_enabled"] and j["capture_enabled"]
    assert {m["id"] for m in j["modos"]} >= {"letras", "palabras", "turnos"}
    man = manifest()
    for m in j["modelos"]:
        f = MODELS / man["modelos"][m["id"]]["file"]
        assert m["bytes"] == f.stat().st_size and 0 < m["bytes_br"] < m["bytes"] and 0 < m["bytes_gzip"] < m["bytes"]
        assert m["sha256"] == man["modelos"][m["id"]]["sha256"]
    assert r.headers["cross-origin-resource-policy"] == "same-origin"


def test_manifiesto_y_archivo(client):
    j = client.get("/api/v1/models/m1_letras_v4/manifest").json()
    assert j["preproc_version_paquete"] == "asl_preproc online/1" and j["comercial"] is True and len(j["classes"]) == 24
    r = client.get("/api/v1/models/m1_letras_v4/file", follow_redirects=False)
    assert r.status_code == 307 and r.headers["location"].endswith(f"m1_letras_v4.onnx?sha256={j['sha256']}")
    assert client.get("/api/v1/models/no_existe/manifest").status_code == 404


def test_lexico(client):
    s = client.get("/api/v1/signs").json()["senas"]
    assert len(s) == 205
    d = client.get(f"/api/v1/signs/{s[0]['sign_id']}").json()
    assert d["validated_reference"] is False and d["fonologia"] is not None
    t = client.get(f"/api/v1/signs/{s[0]['sign_id']}/template")
    shape = [int(v) for v in t.headers["x-template-shape"].split(",")]
    assert len(t.content) == shape[0] * 132 * 4 * 2 and t.headers["x-reference-validated"] == "false"
    assert client.get(f"/api/v1/signs/{s[0]['sign_id']}/contrasts").status_code == 200
    assert client.get("/api/v1/fingerspelling/dictionary").status_code == 200
    assert len(client.get("/api/v1/alphabet").json()) == 26
    assert len(client.get("/api/v1/limitations").json()) == 22
    assert client.get("/api/v1/signs/ASLLEX:NO").status_code == 404


def test_nc_apagado(client_nc_off):
    c = client_nc_off
    j = c.get("/api/v1/models").json()
    assert j["nc_enabled"] is False
    assert {m["id"] for m in j["modos"]} == {"letras"}
    assert {m["id"] for m in j["modelos"]} == {"m1_letras_v4"}
    assert {m["id"] for m in j["extractor"]} == {"hand"}
    sid = c.get("/api/v1/signs").json()["senas"][0]["sign_id"]
    assert c.get(f"/api/v1/signs/{sid}/contrasts").status_code == 404
    assert c.get("/api/v1/fingerspelling/dictionary").status_code == 404
    assert c.get("/api/v1/models/m2_palabras_v4/manifest").status_code == 404
    assert c.get("/api/v1/models/holistic_task/file", follow_redirects=False).status_code == 404
    assert "fonologia" not in c.get(f"/api/v1/signs/{sid}").json()


def test_clave_de_captura(client, tmp_path):
    s = session_v2()
    assert post(client, s, files_for(s), key=None).status_code == 403
    assert post(client, s, files_for(s), key="otra").status_code == 403
    assert client.post("/api/v1/capture/check", headers={"X-Capture-Key": KEY}).status_code == 204
    with TestClient(create_app(settings(tmp_path / "b", capture_key=None))) as c2:
        assert post(c2, s, files_for(s)).status_code == 403
        assert c2.get("/api/v1/models").json()["capture_enabled"] is False


def test_contribucion_valida_y_token(client):
    s = session_v2()
    r = post(client, s, files_for(s))
    assert r.status_code == 202, r.text
    j = r.json()
    assert len(j["token_retiro"]) >= 22 and j["estado"] == "recibida"
    root = client.app_.state.settings.data_dir
    d = root / "contributions" / j["id"]
    assert (d / "session.json").exists() and (d / "items" / "A01.f32").stat().st_size == 10 * 132 * 16
    raw = (root / "signseal.db").read_bytes() + b"".join(p.read_bytes() for p in root.glob("signseal.db*"))
    assert j["token_retiro"].encode() not in raw                 # solo el hash con sal
    con = sqlite3.connect(root / "signseal.db")
    assert "pseudonym" not in [r[1] for r in con.execute("PRAGMA table_info(contributions)")]
    assert r.headers["cache-control"] == "no-store"


@pytest.mark.parametrize("caso", ["video_sin_consentimiento", "cara_sin_consentimiento", "bloque_D_sin_cara", "ts_no_crecientes",
                                  "parte_no_declarada", "tamano_incorrecto", "menor_v1", "reposo_sin_consentimiento", "sin_edad_adulta"])
def test_rechazos(client, caso):
    s, files = session_v2(), None
    if caso == "video_sin_consentimiento":
        s["items"][1]["video"] = "video/D01.webm"
        files = files_for(s) + [("video/D01.webm", b"\x1aE\xdf\xa3")]
    elif caso == "cara_sin_consentimiento":
        s = session_v2(items=[item("A01", "A", "letra", "hand", 10)], cara=False)
        files = files_for(s, face=True)
    elif caso == "bloque_D_sin_cara":
        s = session_v2(cara=False)
        files = files_for(s, face=False)
    elif caso == "ts_no_crecientes":
        files = files_for(s, ts_override=None)
        files[1] = (files[1][0], json.dumps([0] * 10).encode())
    elif caso == "parte_no_declarada":
        files = files_for(s) + [("items/Z99.f32", b"\0" * 16)]
    elif caso == "tamano_incorrecto":
        files = files_for(s)
        files[0] = (files[0][0], files[0][1][:-16])
    elif caso == "menor_v1":
        s1 = json.loads(json.dumps(s))
        s1["format"] = "asl-t3-session/1"
        s1["consent"] = {"version": "t3-consent/1", "landmarks": True, "face": True, "video": False, "publish": False, "minor": True,
                         "timestamp_utc": "2026-10-01T00:00:00Z"}
        for k in ("consentimiento", "nivel", "orden", "continuacion_de", "parte", "tasa_cara"):
            s1.pop(k, None)
        for it in s1["items"]:
            it["block"] = it.pop("bloque")
            for k in ("reposo_intervalo", "repeticion", "tasa_cara"):
                it.pop(k, None)
        s, files = s1, files_for(s)
    elif caso == "reposo_sin_consentimiento":
        s = session_v2(items=[item("A01", "A", "letra", "hand", 10), item("R01", "R", "reposo", "holistic", 8)])
        files = files_for(s)
    elif caso == "sin_edad_adulta":
        s["consentimiento"]["edad_adulta"] = False
        files = files_for(s)
    r = post(client, s, files)
    assert r.status_code == 422, (caso, r.text)


def test_migracion_v1(client):
    s = session_v2()
    s1 = {k: v for k, v in s.items() if k not in ("consentimiento", "nivel", "orden", "continuacion_de", "parte", "tasa_cara")}
    s1["format"] = "asl-t3-session/1"
    s1["consent"] = {"version": "t3-consent/1", "landmarks": True, "face": True, "video": False, "publish": False, "minor": False,
                     "timestamp_utc": "2026-10-01T00:00:00Z"}
    s1["items"] = [{**{k: v for k, v in it.items() if k not in ("bloque", "reposo_intervalo", "repeticion", "tasa_cara")}, "block": it["bloque"]}
                   for it in s["items"]]
    r = post(client, s1, files_for(s))
    assert r.status_code == 202, r.text


def test_limites_de_tamano(tmp_path):
    with TestClient(create_app(settings(tmp_path, max_upload_mb=1, max_upload_video_mb=2))) as c:
        s = session_v2(items=[item("D01", "D", "palabra", "holistic", 600)])     # 600 × 2112 B ≈ 1,27 MB > 1 MB
        assert post(c, s, files_for(s)).status_code == 413
        s = session_v2(items=[item("D01", "D", "palabra", "holistic", 1200)])    # ≈ 2,5 MB > 2 MB con o sin vídeo
        assert post(c, s, files_for(s)).status_code == 413


def test_borrado_y_retiro(client):
    s = session_v2()
    j = post(client, s, files_for(s)).json()
    root = client.app_.state.settings.data_dir
    assert client.delete(f"/api/v1/contributions/{j['id']}").status_code == 403
    assert client.delete(f"/api/v1/contributions/{j['id']}", headers={"Authorization": "Bearer malo"}).status_code == 403
    assert client.delete(f"/api/v1/contributions/{j['id']}", headers={"Authorization": f"Bearer {j['token_retiro']}"}).status_code == 204
    assert not (root / "contributions" / j["id"]).exists()
    # retiro: el seudónimo solo no basta; con token borra si no estaba ingerida
    j2 = post(client, s, files_for(s)).json()
    assert client.post("/api/v1/consent/withdraw", json={"id": j2["id"], "token_retiro": "pato-azul"}).status_code == 403
    r = client.post("/api/v1/consent/withdraw", json={"id": j2["id"], "token_retiro": j2["token_retiro"]})
    assert r.status_code == 200 and r.json()["estado"] == "retirada" and not (root / "contributions" / j2["id"]).exists()
    # ingerida → queda marcada para t3_ingest.py --retirar
    j3 = post(client, s, files_for(s)).json()
    db = client.app_.state.db
    with db.conn() as c:
        c.execute("UPDATE contributions SET status='ingerida' WHERE id=?", (j3["id"],))
    assert client.delete(f"/api/v1/contributions/{j3['id']}", headers={"Authorization": f"Bearer {j3['token_retiro']}"}).status_code == 409
    r = client.post("/api/v1/consent/withdraw", json={"id": j3["id"], "token_retiro": j3["token_retiro"]})
    assert r.json()["detalle"].startswith("marcada")
    pend = [json.loads(l) for l in (root / "retiros_pendientes.jsonl").read_text().splitlines()]
    assert pend[-1]["seudonimo"] == "pato-azul" and pend[-1]["id"] == j3["id"]


def test_purga_30_dias(client):
    s = session_v2()
    j = post(client, s, files_for(s)).json()
    j2 = post(client, s, files_for(s)).json()
    db, root = client.app_.state.db, client.app_.state.settings.data_dir
    with db.conn() as c:
        c.execute("UPDATE contributions SET created_at='2026-01-01T00:00:00Z' WHERE id=?", (j["id"],))
    assert purge(db, root, 30, dry_run=True) == [j["id"]]
    assert purge(db, root, 30) == [j["id"]]
    assert not (root / "contributions" / j["id"]).exists() and (root / "contributions" / j2["id"]).exists()


T3_INGEST = Path(os.environ.get("ASL_REPO", "/home/seven/asl")) / "scripts" / "t3_ingest.py"
T3_PY = os.environ.get("T3_INGEST_PYTHON") or next((str(p) for p in [T3_INGEST.parents[1] / ".venv/bin/python"] if p.exists()), None)


@pytest.mark.skipif(not T3_PY or not T3_INGEST.exists(), reason="definir T3_INGEST_PYTHON para probar con t3_ingest.py")
def test_t3_ingest_dry_run_acepta_lo_guardado(client):
    s = session_v2()
    j = post(client, s, files_for(s)).json()
    d = client.app_.state.settings.data_dir / "contributions" / j["id"]
    out = subprocess.run([T3_PY, str(T3_INGEST), "--dry-run", str(d)], capture_output=True, text=True)
    assert out.returncode == 0 and "válida (dry-run)" in out.stdout, out.stdout + out.stderr
