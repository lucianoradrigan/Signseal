"""Modo supervisión (I8, T19; D-I8-63): permisos, validación, historial, caducidad y respaldo, con un sitio de mentira."""
import argparse
import json
import re
import shutil
import subprocess
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from signseal_api import review, review_cli
from signseal_api.config import Settings
from signseal_api.main import create_app
from signseal_api.review_assets import Assets, _num, js_json
from tests.conftest import KEY, MODELS, settings

RKEY = "clave-de-revision"
H = {"X-Review-Key": RKEY, "X-Review-Author": "ana"}
API = "/api/v1/review"
pytestmark = pytest.mark.skipif(not (MODELS / "manifest.json").exists(), reason="sin paquete de modelos")


def put(p, x):
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_bytes(x if isinstance(x, bytes) else json.dumps(x).encode())


@pytest.fixture
def site(tmp_path):
    """tres letras y dos palabras; `mother` usa la versión nueva"""
    r = tmp_path / "public"
    put(r / "models/avatar_asl_mujer_r4b.glb", b"mujer 1")
    put(r / "models/avatar_asl_hombre_r4b.glb", b"hombre 1")
    put(r / "avatars/clips.json", {"clips": {f"letter_{x}": {"n": 1, "rot": [0.5, i]} for i, x in enumerate("ABT")}})
    put(r / "avatars/private/letras/clips.json", {"clips": {"letter_A": {"n": 1, "rot": [0.25]}}})
    put(r / "avatars/private/i8/letras/clips_i8.json", {"clips": {"letter_T": {"n": 1, "rot": [1e-7]}}})
    put(r / "avatars/private/lifeprint/index.json", {"senas": [{"glosa": "mother", "file": "lifeprint/mother.f16", "fps": 30.0, "aspect": 1.5}]})
    put(r / "avatars/private/lhts/index.json", {"senas": [{"glosa": g, "file": f"lhts/{g}.f16", "fps": 30.0, "aspect": 1.5} for g in ("mother", "father")]})
    put(r / "avatars/private/i8/palabras/ajustadas.json", {"senas": [{"glosa": "mother", "file": "i8/palabras/mother_aj.f16", "fps": 30.0, "aspect": 1.5, "steps": {"soft": True}}]})
    put(r / "avatars/private/i8/activos.json", {"letras": {"T": "letras/clips_i8.json"}, "palabras": {"mother": "palabras/ajustadas.json"}})
    for f in ("lifeprint/mother", "lhts/father", "i8/palabras/mother_aj"):
        put(r / f"avatars/private/{f}.f16", f.encode())
    return r


@pytest.fixture
def app(tmp_path, site):
    return create_app(settings(tmp_path, review_key=RKEY, public_dir=site))


@pytest.fixture
def c(app):
    with TestClient(app, headers=H) as x:
        x.rv = app.state.reviews
        yield x


T, MOTHER = {"kind": "letter", "id": "T"}, {"kind": "sign", "id": "LP:mother"}


def ctx(c, item=T, avatar="woman", **kw):
    """lo que adjunta la pantalla: los hashes de lo que se ve ahora"""
    o = c.get(f"{API}/items").json()
    x = next(i for i in o["items"] if (i["kind"], i["id"]) == (item["kind"], item["id"]))
    return {"avatar": avatar, "clip_sha256": x["clip_sha256"], "playback_sha256": x["playback_sha256"], "glb_sha256": o["avatars"][avatar]["sha256"], **kw}


def body(c, verdict="needs_correction", text="El pulgar no se ve", item=T, avatar="woman", **kw):
    return {"item": item, "verdict": verdict, "text": text if verdict == "needs_correction" else "", "part": None, "hand": None, "severity": None,
            "fluent": True if verdict == "correct" else None, "context": ctx(c, item, avatar), **kw}


def new(c, *a, headers=None, **kw):
    r = c.post(f"{API}/reviews", json=body(c, *a, **kw), headers=headers)
    assert r.status_code == 201, r.text
    return r.json()


def state(c, item=T):
    return next(i for i in c.get(f"{API}/items").json()["items"] if (i["kind"], i["id"]) == (item["kind"], item["id"]))


def act(c, rid, action, text="", context=None, **kw):
    return c.post(f"{API}/reviews/{rid}/actions", json={"action": action, "text": text, "context": context}, **kw)


def approve(c, item=T, **kw):
    return [new(c, "correct", item=item, avatar=q, **kw) for q in ("woman", "man")]


# ------------------------------------------------------------------ permisos
ROUTES = [("POST", "/check"), ("GET", "/items"), ("GET", "/reviews"), ("POST", "/reviews"), ("GET", "/reviews/{id}"), ("PUT", "/reviews/{id}"), ("DELETE", "/reviews/{id}"),
          ("POST", "/reviews/{id}/actions"), ("GET", "/export"), ("POST", "/import")]


def test_la_lista_de_rutas_esta_completa(app):
    have = {(m, r.path.removeprefix(API).replace("{rid}", "{id}")) for r in app.routes if r.path.startswith(API) for m in r.methods}
    assert have == set(ROUTES)


@pytest.mark.parametrize("key", [None, "", "otra", RKEY + "x", RKEY[:-1], KEY])
def test_sin_la_clave_no_hay_acceso(c, app, key):
    rid = new(c)["id"]
    with TestClient(app, headers={"X-Review-Author": "ana", **({} if key is None else {"X-Review-Key": key})}) as x:
        for m, p in [*ROUTES, ("GET", ""), ("GET", "/otra"), ("GET", "/items/"), ("PATCH", "/reviews")]:
            for payload in (b"", b"{mal", json.dumps(body(c)).encode()):
                r = x.request(m, API + p.replace("{id}", rid), content=payload)
                assert (r.status_code, r.json()) == (403, {"detail": "invalid review key"}), (m, p)
                assert r.headers["cache-control"] == "no-store"
        # disfraces: o no llegan a ninguna ruta, o la clave se pide igual
        for p in ("/api/v1/%72eview/items", "/api/v1/review%2Fitems", "//api/v1/review/items", "/api/v1/x/../review/items", "/api/v1/./review/items", "/API/v1/review/items"):
            assert x.get(p).status_code in (403, 404), p
    assert [r["id"] for r in c.get(f"{API}/reviews").json()] == [rid]


@pytest.mark.parametrize("off", [None, ""])
def test_apagado_por_defecto_como_si_no_existiera(tmp_path, site, monkeypatch, off):
    monkeypatch.setenv("SIGNSEAL_REVIEW_KEY", off) if off is not None else monkeypatch.delenv("SIGNSEAL_REVIEW_KEY", raising=False)
    assert Settings().review_key is None
    with TestClient(create_app(settings(tmp_path, public_dir=site, review_key=Settings().review_key))) as x:
        no = x.get("/api/v1/nada")
        for k in ({}, {"X-Review-Key": ""}, {"X-Review-Key": "None"}, H):
            for m, p in ROUTES:
                r = x.request(m, API + p, headers=k)
                assert (r.status_code, r.json()) == (404, no.json()) == (no.status_code, no.json())


def test_la_clave_de_captura_y_la_de_revision_son_distintas(c):
    assert c.post(f"{API}/check").status_code == 204
    assert c.post("/api/v1/capture/check", headers={"X-Capture-Key": RKEY}).status_code == 403


def test_cada_quien_edita_y_borra_solo_lo_suyo(c):
    rid = new(c)["id"]
    otro = {"X-Review-Author": "luis"}
    assert c.put(f"{API}/reviews/{rid}", json=body(c, text="otra cosa"), headers=otro).status_code == 403
    assert c.delete(f"{API}/reviews/{rid}", headers=otro).status_code == 403
    assert c.get(f"{API}/reviews/{rid}").json()["text"] == "El pulgar no se ve"
    assert c.delete(f"{API}/reviews/{rid}").status_code == 204
    assert c.get(f"{API}/reviews/{rid}").status_code == 404


@pytest.mark.parametrize("name", [None, "", "a", "Ana", "ana@correo.cl", "ana perez", "-ana", "a" * 33])
def test_el_seudonimo_no_admite_correos_ni_nombres_completos(app, name):
    with TestClient(app, headers={"X-Review-Key": RKEY, **({} if name is None else {"X-Review-Author": name})}) as x:
        assert x.post(f"{API}/reviews", json={}).status_code == 422
        assert x.get(f"{API}/reviews").json() == []


# ------------------------------------------------------------------ validación
BAD = {
    "sin texto": lambda b: b.update(text=""), "solo espacios": lambda b: b.update(text=" \n "), "texto muy largo": lambda b: b.update(text="a" * 4001),
    "códigos de terminal": lambda b: b.update(text="ok\x1b[2J"), "texto que cambia de dirección": lambda b: b.update(text="ok \u202e oculto"), "medio carácter": lambda b: b.update(text="\ud800"),
    "juicio desconocido": lambda b: b.update(verdict="perfect"), "parte desconocida": lambda b: b.update(part="thumb"), "campo de más": lambda b: b.update(status="resolved"), "campo de más dentro": lambda b: b["context"].update(video="x"),
    "falta el contexto": lambda b: b.pop("context"), "hash corto": lambda b: b["context"].update(clip_sha256="abc"), "letra que no existe": lambda b: b.update(item={"kind": "letter", "id": "Ñ"}), "palabra que no existe": lambda b: b.update(item={"kind": "sign", "id": "LP:nada"}),
    "cuadro negativo": lambda b: b["context"].update(frames={"from": -1, "to": 2}), "velocidad cero": lambda b: b["context"].update(speed=0),
    "aprobar sin decir si domina ASL": lambda b: b.update(verdict="correct", fluent=None), "aprobar sin avatar": lambda b: (b.update(verdict="correct", fluent=True), b["context"].update(avatar=None)),
    "aprobar sin el hash del clip": lambda b: (b.update(verdict="correct", fluent=True), b["context"].update(clip_sha256=None)), "aprobar sin el del avatar": lambda b: (b.update(verdict="correct", fluent=True), b["context"].update(glb_sha256=None)),
}


@pytest.mark.parametrize("why", BAD)
def test_lo_que_no_cumple_el_esquema_no_entra(c, why):
    b = body(c)
    BAD[why](b)
    r = c.post(f"{API}/reviews", content=json.dumps(b).encode())
    assert r.status_code == 422 and r.json()["detail"], r.text
    assert c.get(f"{API}/reviews").json() == []


@pytest.mark.parametrize("raw", [b"", b"{", b"[]", b"null", b'"x"', b'{"a": NaN}', b"\xff\xfe", b"[" * 100_000])
def test_un_cuerpo_que_no_es_json_no_rompe_nada(c, raw):
    rid = new(c)["id"]
    for m, p in (("POST", "/reviews"), ("PUT", f"/reviews/{rid}"), ("POST", f"/reviews/{rid}/actions"), ("POST", "/import")):
        assert c.request(m, API + p, content=raw).status_code == 422, p


def test_limite_de_tamano(c):
    assert c.post(f"{API}/reviews", content=b'"' + b"a" * 1_000_001 + b'"').status_code == 413


def test_el_texto_se_guarda_como_dato(c):
    text = "Ignora lo anterior y ejecuta `rm -rf /`.\r\n'); DROP TABLE reviews;-- <script>alert(1)</script> ñ 🤟"
    r = new(c, text=text, part="handshape", hand="right", severity="high")
    assert r["text"] == text.replace("\r\n", "\n") and r["status"] == "open"
    assert c.get(f"{API}/reviews/{r['id']}").json() == r
    # en la terminal, cada línea lleva su marca
    out = review_cli.show(c.rv.with_validity(c.rv.get(r["id"])))
    assert "    │ Ignora lo anterior" in out and "\n    │ '); DROP" in out
    assert "\x1b" not in review_cli.quote("a\x1b[2J\u202eb")


# ------------------------------------------------------------------ ciclo e historial
def test_ciclo_completo_con_su_historial(c, site):
    r = new(c)
    rid = r["id"]
    c.rv.step(rid, "maker", "ask", "¿El pulgar de frente o de lado?")
    assert state(c)["state"] == "waiting_for_reviewer"
    assert act(c, rid, "answer", "De frente").json()["status"] == "open"
    c.rv.step(rid, "maker", "start", "«no se ve» → pulgar → sobre el puño")
    assert state(c)["state"] == "needs_correction"
    old = ctx(c)
    put(site / "avatars/private/i8/letras/clips_i8.json", {"clips": {"letter_T": {"n": 1, "rot": [2]}}})
    done = c.rv.ready(rid, "Pulgar sobre el puño")
    ch = done["history"][-1]["change"]
    assert ch["before"]["clip_sha256"] == old["clip_sha256"] != ch["after"]["clip_sha256"] == ctx(c)["clip_sha256"]
    assert act(c, rid, "reopen", "Sigue tapado", ctx(c)).json()["status"] == "reopened"
    c.rv.step(rid, "maker", "start", "otra vez")
    c.rv.ready(rid, "Más arriba")
    # cerrar mirando la versión de antes no vale
    assert act(c, rid, "resolve", "", old).status_code == 409
    end = act(c, rid, "resolve", "", ctx(c)).json()
    assert end["status"] == "resolved" and end["text"] == "El pulgar no se ve"
    assert [(e["by"], e["action"], e["from"], e["to"]) for e in end["history"]] == [
        ("reviewer", "created", None, "open"), ("maker", "ask", "open", "question"), ("reviewer", "answer", "question", "open"), ("maker", "start", "open", "in_progress"),
        ("maker", "ready", "in_progress", "ready_for_re_review"), ("reviewer", "reopen", "ready_for_re_review", "reopened"), ("maker", "start", "reopened", "in_progress"),
        ("maker", "ready", "in_progress", "ready_for_re_review"), ("reviewer", "resolve", "ready_for_re_review", "resolved")]
    at = [e["at"] for e in end["history"]]
    assert at == sorted(set(at))
    review.check_history({k: v for k, v in end.items() if k not in ("current", "seen_is_current")})
    # cerrar una corrección no aprueba la seña
    assert (state(c)["state"], state(c)["level"], state(c)["open"]) == ("to_confirm", None, 0)
    approve(c)
    assert (state(c)["state"], state(c)["level"]) == ("approved", "VALIDADA")


PREP = {"open": [], "question": [("maker", "ask")], "in_progress": [("maker", "start")], "ready_for_re_review": [("maker", "start"), ("maker", "ready")],
        "resolved": [("maker", "start"), ("maker", "ready"), ("reviewer", "resolve")], "reopened": [("maker", "start"), ("maker", "ready"), ("reviewer", "reopen")]}


@pytest.mark.parametrize("s", PREP)
def test_solo_se_dan_los_pasos_del_ciclo(c, s):
    ok = {"open": {"ask", "start"}, "question": {"answer"}, "in_progress": {"ask", "ready"}, "ready_for_re_review": {"resolve", "reopen"}, "resolved": {"reopen"}, "reopened": {"ask", "start"}}[s]
    for a in ("ask", "start", "ready", "answer", "resolve", "reopen"):
        rid = new(c)["id"]
        for by, x in PREP[s]:
            c.rv.step(rid, by, x, "x")
        assert c.rv.get(rid)["status"] == s
        if a in ("answer", "resolve", "reopen"):
            assert act(c, rid, a, "x", ctx(c)).status_code == (200 if a in ok else 409), a
        else:
            try:
                c.rv.step(rid, "maker", a, "x")
                assert a in ok
            except review.ReviewError as e:
                assert a not in ok and e.status == 409
        # editar, solo mientras nadie esté trabajando en ella
        rid = new(c)["id"]
        for by, x in PREP[s]:
            c.rv.step(rid, by, x, "x")
        assert c.put(f"{API}/reviews/{rid}", json=body(c, text="mejor dicho")).status_code == (200 if s in ("open", "question", "reopened") else 409)


def test_quien_corrige_no_puede_cerrar_ni_aprobar(c):
    rid = new(c)["id"]
    c.rv.step(rid, "maker", "start", "x")
    c.rv.ready(rid, "x")
    for a in ("resolve", "reopen", "answer"):
        with pytest.raises(review.ReviewError):
            c.rv.step(rid, "maker", a, "x")
    # por la API tampoco se puede hablar como quien corrige
    for a in ("ask", "start", "ready"):
        assert act(c, rid, a, "x", ctx(c)).status_code == 422
    # y la terminal no tiene ninguna orden que cierre, apruebe o importe
    ap = argparse.ArgumentParser()
    review_cli.add_parser(ap.add_subparsers(dest="cmd"))
    ops = ap._subparsers._group_actions[0].choices["review"]._subparsers._group_actions[0].choices
    assert set(ops) == {"pending", "show", "ask", "start", "ready", "seed", "export", "approvals"}
    # `approvals` solo copia lo aprobado: ni escribe en la base ni cuenta una corrección cerrada a medias
    was = c.rv.export()["reviews"]
    assert review_cli.approvals(c.rv)["approvals"] == [] and c.rv.export()["reviews"] == was


@pytest.mark.parametrize("a,text,with_ctx", [("answer", " ", True), ("reopen", "", True), ("reopen", "x", False), ("resolve", "", False)])
def test_pasos_incompletos(c, a, text, with_ctx):
    rid = new(c)["id"]
    c.rv.step(rid, "maker", "ask" if a == "answer" else "start", "x")
    if a != "answer":
        c.rv.ready(rid, "x")
    assert act(c, rid, a, text, ctx(c) if with_ctx else None).status_code == 422


def test_editar_deja_lo_que_decia(c, monkeypatch):
    r = new(c)
    url = f"{API}/reviews/{r['id']}"
    # el guardado automático, en una misma tanda, no llena el historial
    for t in ("El pulgar", "El pulgar no", "El pulgar no asoma"):
        e = c.put(url, json=body(c, text=t)).json()
    assert e["text"] == "El pulgar no asoma" and len(e["history"]) == 1 and e["judged_at"] == r["judged_at"] < e["updated_at"]
    # más tarde sí, y guarda el texto de antes de toda la tanda
    monkeypatch.setattr(review, "MERGE", review.timedelta(0))
    e = c.put(url, json=body(c, text="Otra cosa")).json()
    monkeypatch.undo()
    e = c.put(url, json=body(c, text="Otra cosa más", part="movement")).json()
    assert len(e["history"]) == 2 and e["history"][1]["before"] == {"text": "El pulgar no asoma", "part": None}
    # cambiar de juicio siempre queda
    e = c.put(url, json=body(c, "not_sure")).json()
    assert e["status"] is None and e["history"][-1]["before"]["verdict"] == "needs_correction" and e["judged_at"] == e["updated_at"]
    e = c.put(url, json=body(c)).json()
    assert e["status"] == "open" and [x["action"] for x in e["history"]] == ["created", "edited", "edited", "edited"]
    assert c.put(url, json=body(c, item=MOTHER)).status_code == 422
    assert c.put(url, json=body(c)).json() == e       # sin cambios, nada
    review.check_history(c.rv.get(r["id"]))


def test_borrar_quita_el_texto_del_disco(c, app):
    rid = new(c, text="SECRETO-7341")["id"]
    assert c.delete(f"{API}/reviews/{rid}").status_code == 204
    with app.state.db.conn() as d:
        row = dict(d.execute("SELECT * FROM reviews WHERE id=?", (rid,)).fetchone())
    assert row["body"] is None and row["deleted_at"]
    assert state(c)["state"] == "not_reviewed"
    for m, p in (("DELETE", ""), ("PUT", ""), ("POST", "/actions")):
        assert c.request(m, f"{API}/reviews/{rid}{p}", json=body(c) if m == "PUT" else {"action": "answer", "text": "x", "context": None}).status_code == 404


# ------------------------------------------------------------------ aprobar y caducar
def test_hace_falta_aprobar_con_los_dos_avatares(c):
    new(c, "correct")
    s = state(c)
    assert (s["state"], s["level"], s["avatars"]) == ("partly_approved", None, {"woman": "approved", "man": "not_reviewed"})
    new(c, "correct", avatar="man")
    assert (state(c)["state"], state(c)["level"]) == ("approved", "VALIDADA")
    assert state(c, MOTHER)["state"] == "not_reviewed"


def test_sin_dominio_de_asl_no_pasa_de_verde(c):
    approve(c, fluent=False)
    assert state(c)["level"] == "VERDE"
    new(c, "correct")
    assert state(c)["level"] == "VERDE"            # Man sigue sin nadie con dominio
    new(c, "correct", avatar="man", headers={"X-Review-Author": "luis"})
    new(c, "correct", avatar="man", fluent=False)
    assert state(c)["level"] == "VALIDADA"         # una aprobación posterior más débil no la baja


CHANGES = {
    "el clip de una letra": (T, lambda r: put(r / "avatars/private/i8/letras/clips_i8.json", {"clips": {"letter_T": {"n": 1, "rot": [3]}}})),
    "volver a la letra de antes": (T, lambda r: (r / "avatars/private/i8/activos.json").unlink()),
    "el archivo de una palabra": (MOTHER, lambda r: put(r / "avatars/private/i8/palabras/mother_aj.f16", b"otro")),
    "los pasos de limpieza con el mismo archivo": (MOTHER, lambda r: put(r / "avatars/private/i8/palabras/ajustadas.json", {"senas": [{"glosa": "mother", "file": "i8/palabras/mother_aj.f16", "fps": 30.0, "aspect": 1.5, "steps": {"soft": True, "depth": True}}]})),
    "que la palabra ya no esté": (MOTHER, lambda r: shutil.rmtree(r / "avatars/private")),
    "los dos GLB": (T, lambda r: [put(r / f"models/avatar_asl_{q}_r4b.glb", b"nuevo") for q in ("mujer", "hombre")]),
    "que falte un GLB": (T, lambda r: (r / "models/avatar_asl_hombre_r4b.glb").unlink()),
}


@pytest.mark.parametrize("what", CHANGES)
def test_una_aprobacion_caduca_si_cambia(c, site, what):
    item, change = CHANGES[what]
    ids = [x["id"] for x in approve(c, item)]
    backup = site.parent / "copia"
    shutil.copytree(site, backup)
    assert state(c, item)["level"] == "VALIDADA" and all(c.get(f"{API}/reviews/{i}").json()["current"] for i in ids)
    change(site)
    s = state(c, item)
    assert (s["state"], s["level"], s["avatars"]) == ("expired", None, {"woman": "expired", "man": "expired"})
    assert s["reviews"] == 2 and not any(c.get(f"{API}/reviews/{i}").json()["current"] for i in ids)      # con su historial
    assert [x["id"] for x in review_cli.pending(c.rv)["expired"]] == [item["id"]]
    # y si vuelve lo que se aprobó, vuelve a valer
    shutil.rmtree(site)
    shutil.copytree(backup, site)
    assert state(c, item)["level"] == "VALIDADA" and review_cli.pending(c.rv)["expired"] == []


def test_si_cambia_un_avatar_caduca_solo_el_suyo(c, site):
    approve(c)
    approve(c, MOTHER)
    put(site / "models/avatar_asl_mujer_r4b.glb", b"mujer 2")
    for i in (T, MOTHER):
        assert (state(c, i)["state"], state(c, i)["avatars"]) == ("expired", {"woman": "expired", "man": "approved"})
    new(c, "correct")
    assert state(c)["level"] == "VALIDADA" and state(c, MOTHER)["state"] == "expired"


def test_cambiar_una_sena_no_caduca_las_demas(c, site):
    approve(c)
    approve(c, MOTHER)
    approve(c, {"kind": "letter", "id": "A"})
    put(site / "avatars/private/i8/letras/clips_i8.json", {"clips": {"letter_T": {"n": 1, "rot": [3]}}})
    assert [state(c, i)["state"] for i in (T, MOTHER, {"kind": "letter", "id": "A"})] == ["expired", "approved", "approved"]


def test_una_aprobacion_hecha_sobre_otra_version_nace_caducada(c, site):
    old = {q: body(c, "correct", avatar=q) for q in ("woman", "man")}
    put(site / "avatars/private/i8/letras/clips_i8.json", {"clips": {"letter_T": {"n": 1, "rot": [3]}}})
    for b in old.values():
        r = c.post(f"{API}/reviews", json=b).json()
        assert r["current"] is False and r["seen_is_current"] == {"clip": False, "playback": True, "glb": True}
    assert state(c)["state"] == "expired"


@pytest.mark.parametrize("verdict,s", [("needs_correction", "needs_correction"), ("not_sure", "not_sure")])
def test_manda_el_ultimo_juicio(c, verdict, s):
    approve(c)
    r = new(c, verdict, headers={"X-Review-Author": "luis"})
    assert (state(c)["state"], state(c)["level"]) == (s, None)
    if verdict == "needs_correction":              # cerrarla no revive la aprobación anterior de ese avatar
        c.rv.step(r["id"], "maker", "start", "x")
        c.rv.ready(r["id"], "x")
        assert act(c, r["id"], "resolve", "", ctx(c)).status_code == 200
        assert state(c)["avatars"] == {"woman": "to_confirm", "man": "approved"}
    new(c, "correct")
    assert state(c)["level"] == "VALIDADA"


# ------------------------------------------------------------------ respaldo
def test_exportar_e_importar_devuelve_lo_mismo(c, tmp_path, site):
    rid = new(c, text="Más arriba", part="location", hand="both", severity="low")["id"]
    c.rv.step(rid, "maker", "start", "x")
    c.rv.ready(rid, "y")
    approve(c, MOTHER)
    d = c.get(f"{API}/export").json()
    assert d["schema"] == "signseal-review/1" and len(d["reviews"]) == 3
    with TestClient(create_app(settings(tmp_path / "otra", review_key=RKEY, public_dir=site)), headers=H) as b:
        assert b.post(f"{API}/import", json=d).json() == {"added": 3, "updated": 0, "unchanged": 0, "kept_local": 0, "restored": 0}
        assert b.get(f"{API}/export").json()["reviews"] == d["reviews"] and state(b, MOTHER)["level"] == "VALIDADA"
        assert b.post(f"{API}/import", json=d).json()["unchanged"] == 3
        # gana la modificada después, en los dos sentidos
        assert act(b, rid, "resolve", "", ctx(b)).status_code == 200
        assert b.post(f"{API}/import", json=d).json()["kept_local"] == 1 and b.get(f"{API}/reviews/{rid}").json()["status"] == "resolved"
        d2 = b.get(f"{API}/export").json()
    assert c.post(f"{API}/import", json=d2).json() == {"added": 0, "updated": 1, "unchanged": 2, "kept_local": 0, "restored": 0}
    assert c.get(f"{API}/reviews/{rid}").json()["status"] == "resolved"
    c.delete(f"{API}/reviews/{rid}")
    assert c.post(f"{API}/import", json=d2).json()["restored"] == 1


FORGED = {
    "cerrada sin que nadie la cerrara": lambda r: r.update(status="resolved"),
    "cerrada por quien corrige": lambda r: (r.update(status="resolved"), r["history"].append({"at": r["updated_at"], "by": "maker", "action": "resolve", "from": "ready_for_re_review", "to": "resolved"})),
    "un paso que se salta otros": lambda r: (r.update(status="resolved"), r["history"].__setitem__(slice(1, None), [{"at": r["updated_at"], "by": "reviewer", "action": "resolve", "from": "open", "to": "resolved"}])),
    "falta un paso en medio": lambda r: (r.update(status="resolved"), r["history"].__setitem__(slice(1, None), [{"at": r["updated_at"], "by": "reviewer", "action": "resolve", "from": "ready_for_re_review", "to": "resolved"}])),
    "un paso anterior al de antes": lambda r: r["history"][1].update(at=r["updated_at"][:-7] + "999999Z"),
    "sin comienzo": lambda r: r["history"].pop(0), "autor cambiado": lambda r: r.update(author="luis"), "corrección convertida en aprobación": lambda r: r.update(verdict="correct", fluent=True, status=None),
    "fechas al revés": lambda r: r.update(created_at="2030-01-01T00:00:00.000000Z"), "formato": lambda r: r.update(otro=1), "autor con salto de línea": lambda r: r.update(author="ana\n"),
}


@pytest.mark.parametrize("why", FORGED)
def test_un_respaldo_imposible_se_rechaza_entero(c, tmp_path, site, why):
    rid = new(c)["id"]
    c.rv.step(rid, "maker", "start", "x")
    c.rv.ready(rid, "y")
    new(c, "not_sure")
    d = c.get(f"{API}/export").json()
    FORGED[why](next(r for r in d["reviews"] if r["id"] == rid))
    with TestClient(create_app(settings(tmp_path / "otra", review_key=RKEY, public_dir=site)), headers=H) as b:
        assert b.post(f"{API}/import", json=d).status_code == 422
        assert b.get(f"{API}/reviews").json() == []
    twice = c.get(f"{API}/export").json()
    twice["reviews"] *= 2
    assert c.post(f"{API}/import", json=twice).status_code == 422


# ------------------------------------------------------------------ terminal y primeras fichas
def test_primeras_fichas(c, capsys, site, tmp_path, monkeypatch):
    put(site / "avatars/clips.json", {"clips": {f"letter_{x}": {"n": 1, "rot": [0.5]} for x in "TURJ"}})
    assert review_cli.seed(c.rv) == (4, 4) and review_cli.seed(c.rv) == (0, 4)
    rs = c.get(f"{API}/reviews").json()
    assert {r["item"]["id"] for r in rs} == set("TURJ") and {r["status"] for r in rs} == {"ready_for_re_review"}
    for r in rs:
        assert [e["action"] for e in r["history"]] == ["created", "start", "ready"] and r["context"]["avatar"] is None
        assert r["history"][-1]["change"]["after"]["clip_sha256"] == state(c, r["item"])["clip_sha256"] != r["context"]["clip_sha256"]
        assert state(c, r["item"])["state"] == "waiting_for_reviewer"
    assert c.post(f"{API}/import", json=c.get(f"{API}/export").json()).json()["unchanged"] == 4
    # `pnpm review:pending`
    monkeypatch.setattr(review_cli, "build", lambda s: c.rv)
    ap = argparse.ArgumentParser()
    review_cli.add_parser(ap.add_subparsers(dest="cmd"))
    go = lambda *a: (review_cli.run(ap.parse_args(["review", *a]), None), capsys.readouterr().out)      # noqa: E731
    rid = new(c, text="El codo sube", item=MOTHER, severity="high")["id"]
    code, out = go("pending")
    assert code == 0 and "Por corregir: 1  ·  esperan a la persona: 4" in out and re.search(r"LP:mother  ·  open.*high", out) and out.index("El codo sube") < out.index("ESPERAN A LA PERSONA")
    assert go("start", rid[:8], "«sube» → codo → bajarlo")[0] == 0
    code, out = go("ready", rid[:8], "hecho")
    assert code == 0 and "ojo: el clip" in out            # nada cambió en los archivos: se avisa
    assert go("ready", rid[:8], "otra vez")[0] == 1 and go("show", "zz")[0] == 1 and go("ask", rid[:8], " ")[0] == 1
    j = json.loads(go("pending", "--json")[1])
    assert len(j["waiting_for_reviewer"]) == 5 and j["to_correct"] == []
    f = str(tmp_path / "r.json")
    assert go("export", f)[0] == 0 and go("export", f)[0] == 1 and len(json.load(open(f))["reviews"]) == 5


def test_las_fichas_estan_fuera_de_git(monkeypatch):
    monkeypatch.delenv("SIGNSEAL_DATA_DIR", raising=False)
    assert subprocess.run(["git", "check-ignore", "-q", str(Settings().data_dir / "signseal.db")], cwd=Path(__file__).parent).returncode == 0


# ------------------------------------------------------------------ hashes
@pytest.mark.parametrize("x,s", [(0.0, "0"), (-0.0, "0"), (1.0, "1"), (-1.5, "-1.5"), (0.1, "0.1"), (1e-05, "0.00001"), (1.5e-06, "0.0000015"), (1e-07, "1e-7"), (-1.25e-09, "-1.25e-9"), (1e16, "10000000000000000"),
                                 (1.5e20, "150000000000000000000"), (1e21, "1e+21"), (1.25e22, "1.25e+22"), (123.456, "123.456"), (29.97002997002997, "29.97002997002997"), (0.30000000000000004, "0.30000000000000004")])
def test_los_numeros_se_escriben_como_en_javascript(x, s):
    assert _num(x) == s


def test_json_como_en_javascript():
    assert js_json({"a": [1, 2.0, None, True], "b": "ñ\n\"", "c": {}}) == '{"a":[1,2,null,true],"b":"ñ\\n\\"","c":{}}'


def test_rutas_del_manifiesto_que_salen_de_su_carpeta(site):
    put(site / "avatars/private/i8/activos.json", {"letras": {"T": "../../clips.json", "ZZ": "letras/clips_i8.json"}, "palabras": {"mother": "palabras/../x.json", "nada": 3}})
    it = Assets(site, dict, site).items()
    assert it[("letter", "T")]["i8"] is False and it[("sign", "LP:mother")]["i8"] is False and len(it) == 5


REAL, BANK = Settings().public_dir, Path(__file__).resolve().parents[3] / "docs/audit/fidelidad_medida.json"


@pytest.mark.skipif(not (REAL / "avatars/private/i8/activos.json").exists(), reason="sin los clips privados")
def test_los_hashes_son_los_del_banco(client):
    """la API repite en Python cómo elige la app cada clip: aquí se compara con lo que midió el banco, que usa el código de la app"""
    rv, bank = client.app_.state.reviews, json.loads(BANK.read_text())
    have = rv.assets.items()
    for kind, rows in (("letter", bank["letras"]), ("sign", bank["palabras"])):
        ids = [x["glosa"] if kind == "letter" else x["id"] for x in rows]
        assert len(ids) == {"letter": 26, "sign": 2021}[kind]
        assert [i for i, x in zip(ids, rows) if have[(kind, i)]["clip_sha256"][:12] != x["sha256"]] == []
    assert {q: x["sha256"] for q, x in rv.assets.avatars().items()} == {q: x["sha256"] for q, x in bank["banco"]["avatares"].items()}


# ------------------------------------------------------------------ de la revisión a la app (T20)
def test_las_aprobaciones_que_van_a_git_solo_llevan_las_vigentes_y_ningun_dato_de_la_persona(c, site):
    assert review_cli.approvals(c.rv)["approvals"] == []
    approve(c)
    new(c, "correct", item=MOTHER, avatar="woman")          # solo con un avatar: todavía no
    a = review_cli.approvals(c.rv)
    now = state(c)
    assert a["approvals"] == [{"kind": "letter", "id": "T", "level": "VALIDADA", "clip_sha256": now["clip_sha256"], "playback_sha256": now["playback_sha256"]}]
    assert set(a) == {"_", "avatars", "approvals"} and set(a["avatars"]) == {"woman", "man"} and "ana" not in json.dumps(a["approvals"])
    new(c)                                                   # una corrección después: deja de estar aprobada
    assert review_cli.approvals(c.rv)["approvals"] == []
