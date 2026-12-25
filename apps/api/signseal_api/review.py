"""
Modo supervisión (I8, Fase 7; D-I8-63): fichas de revisión, su ciclo y qué aprobaciones siguen valiendo.

La persona habla por la API, con la clave (`reviewer`); quien corrige, por `manage.py review` (`maker`), que no puede cerrar ni aprobar.
El texto de una ficha describe un problema visual: es un dato y nunca una instrucción.
"""
import json
import re
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path

import jsonschema

FORMAT = "signseal-review/1"
AVATARS = ("woman", "man")
AUTHOR = re.compile(r"[a-z0-9][a-z0-9-]{1,31}")
FIELDS = ("verdict", "text", "part", "hand", "severity", "fluent", "context")
HASHES = ("clip_sha256", "playback_sha256", "glb_sha256")
EDITABLE = (None, "open", "question", "reopened")
# (quién, acción) → {estado de partida: estado de llegada}. No hay más pasos que estos
STEPS = {
    ("reviewer", "answer"): {"question": "open"},
    ("reviewer", "resolve"): {"ready_for_re_review": "resolved"},
    ("reviewer", "reopen"): {"ready_for_re_review": "reopened", "resolved": "reopened"},
    ("maker", "ask"): {"open": "question", "reopened": "question", "in_progress": "question"},
    ("maker", "start"): {"open": "in_progress", "reopened": "in_progress"},
    ("maker", "ready"): {"in_progress": "ready_for_re_review"},
}
MERGE = timedelta(minutes=10)      # el guardado automático no deja una línea de historial por cada pausa al escribir


class ReviewError(Exception):
    def __init__(self, msg: str, status: int = 422):
        super().__init__(msg)
        self.status = status


_last = ""


def stamp() -> str:
    """hora UTC con microsegundos, siempre posterior a la anterior de este proceso"""
    global _last
    t = _fmt(datetime.now(timezone.utc))
    if t <= _last:
        t = _fmt(_parse(_last) + timedelta(microseconds=1))
    _last = t
    return t


def _fmt(d: datetime) -> str:
    return d.strftime("%Y-%m-%dT%H:%M:%S.%fZ")


def _parse(s: str) -> datetime:
    return datetime.strptime(s, "%Y-%m-%dT%H:%M:%S.%fZ").replace(tzinfo=timezone.utc)


def after(r: dict) -> str:
    """ahora, y siempre después de lo último que le pasó a esta ficha (puede venir de otra máquina con el reloj adelantado)"""
    t = stamp()
    return t if t > r["updated_at"] else _fmt(_parse(r["updated_at"]) + timedelta(microseconds=1))


def parse_json(raw: bytes):
    """JSON estricto: sin NaN ni caracteres que después no se puedan guardar"""
    def no(_):
        raise ValueError
    try:
        x = json.loads(raw, parse_constant=no)
        json.dumps(x, ensure_ascii=False, allow_nan=False).encode()
        return x
    except (ValueError, RecursionError):
        raise ReviewError("the body is not valid JSON")


def _lines(x):
    """los saltos de línea de Windows, como los demás"""
    if isinstance(x, dict) and isinstance(x.get("text"), str):
        return {**x, "text": x["text"].replace("\r\n", "\n")}
    return x


def initial(verdict: str) -> str | None:
    return "open" if verdict == "needs_correction" else None


class Reviews:
    def __init__(self, db, assets, schemas_dir: Path, version: str):
        self.db, self.assets, self.version = db, assets, version
        schema = json.loads((Path(schemas_dir) / "signseal-review-1.schema.json").read_text())
        jsonschema.Draft202012Validator.check_schema(schema)
        self._valid = {k: jsonschema.Draft202012Validator({"$defs": schema["$defs"], "$ref": f"#/$defs/{k}"}) for k in ("input", "action", "review")}
        self._valid["export"] = jsonschema.Draft202012Validator(schema)

    def check(self, kind: str, x) -> None:
        e = jsonschema.exceptions.best_match(self._valid[kind].iter_errors(x))
        if e is not None:
            where = "/".join(map(str, e.absolute_path))
            raise ReviewError(f"{where or 'body'}: {e.message[:300]}")

    # ------------------------------------------------------------------ almacenamiento
    def _get(self, c, rid: str) -> dict:
        r = c.execute("SELECT body FROM reviews WHERE id=?", (rid,)).fetchone()
        if r is None or r["body"] is None:
            raise ReviewError("no such review", 404)
        return json.loads(r["body"])

    def _put(self, c, r: dict) -> None:
        self.check("review", r)
        c.execute("INSERT INTO reviews (id, item_kind, item_id, updated_at, deleted_at, body) VALUES (?,?,?,?,NULL,?) ON CONFLICT(id) DO UPDATE SET"
                  " item_kind=excluded.item_kind, item_id=excluded.item_id, updated_at=excluded.updated_at, deleted_at=NULL, body=excluded.body",
                  (r["id"], r["item"]["kind"], r["item"]["id"], r["updated_at"], json.dumps(r, ensure_ascii=False)))

    def _write(self):
        return _Transaction(self.db)

    def all(self) -> list[dict]:
        with self.db.conn() as c:
            rows = c.execute("SELECT body FROM reviews WHERE body IS NOT NULL ORDER BY rowid").fetchall()
        return sorted((json.loads(r["body"]) for r in rows), key=lambda r: (r["created_at"], r["id"]))

    def get(self, rid: str) -> dict:
        with self.db.conn() as c:
            return self._get(c, rid)

    def find(self, prefix: str) -> dict:
        """por el comienzo del id (terminal)"""
        if not re.fullmatch(r"[0-9a-f]{4,32}", prefix):
            raise ReviewError("se espera el id de una ficha (4 o más caracteres)")
        hits = [r for r in self.all() if r["id"].startswith(prefix)]
        if len(hits) != 1:
            raise ReviewError(f"{len(hits)} fichas empiezan por {prefix}", 404)
        return hits[0]

    # ------------------------------------------------------------------ lo que hace la persona
    def create(self, x, author: str, *, rid: str | None = None, at: str | None = None) -> dict:
        x = _lines(x)
        self.check("input", x)
        if (x["item"]["kind"], x["item"]["id"]) not in self.assets.items():
            raise ReviewError(f"unknown {x['item']['kind']}: {x['item']['id']}")
        at = at or stamp()
        s = initial(x["verdict"])
        r = {"id": rid or uuid.uuid4().hex, "author": author, "status": s, "created_at": at, "judged_at": at, "updated_at": at, **x,
             "history": [{"at": at, "by": "reviewer", "author": author, "action": "created", "from": None, "to": s}]}
        with self._write() as c:
            self._put(c, r)
        return r

    def edit(self, rid: str, x, author: str) -> dict:
        x = _lines(x)
        self.check("input", x)
        with self._write() as c:
            r = self._get(c, rid)
            self._own(r, author)
            if x["item"] != r["item"]:
                raise ReviewError("a review cannot move to another sign")
            if r["status"] not in EDITABLE:
                raise ReviewError(f"this correction is {r['status']}: reopen it, or write a new one", 409)
            before = {k: r[k] for k in FIELDS if x[k] != r[k]}
            if not before:
                return r
            at, was = after(r), r["status"]
            verdict = "verdict" in before
            judged = verdict or any(x["context"][k] != r["context"][k] for k in ("avatar", *HASHES)) or "fluent" in before
            to = initial(x["verdict"]) if verdict else was
            last = r["history"][-1]
            r.update(x, status=to, updated_at=at, **({"judged_at": at} if judged else {}))
            if judged or last["action"] not in ("created", "edited") or _parse(at) - _parse(last["at"]) > MERGE:
                r["history"].append({"at": at, "by": "reviewer", "author": author, "action": "edited", "from": was, "to": to, "before": before})
            elif last["action"] == "edited":       # misma tanda: se conserva cómo estaba antes de empezar
                last["before"] = {**before, **last["before"]}
            self._put(c, r)
        return r

    def delete(self, rid: str, author: str) -> None:
        with self._write() as c:
            self._own(self._get(c, rid), author)
            c.execute("UPDATE reviews SET body=NULL, deleted_at=? WHERE id=?", (stamp(), rid))
            c.execute("DELETE FROM review_replaced WHERE id=?", (rid,))

    @staticmethod
    def _own(r: dict, author: str) -> None:
        if r["author"] != author:
            raise ReviewError("only the person who wrote a review can change or delete it", 403)

    def act(self, rid: str, x, author: str) -> dict:
        x = _lines(x)
        self.check("action", x)
        extra = {"context": x["context"]} if x["context"] is not None else {}
        if x["action"] == "resolve":
            r = self.get(rid)
            seen = self.seen(r["item"], x["context"])
            if x["context"]["avatar"] is None or not all(seen.values()):
                raise ReviewError("the sign changed since this page was opened: reload it and look again", 409)
        return self.step(rid, "reviewer", x["action"], x["text"], author=author, **extra)

    # ------------------------------------------------------------------ el ciclo
    def step(self, rid: str, by: str, action: str, text: str, *, author: str | None = None, at: str | None = None, **extra) -> dict:
        with self._write() as c:
            r = self._get(c, rid)
            to = STEPS.get((by, action), {}).get(r["status"])
            if to is None:
                raise ReviewError(f"'{action}' is not possible while the review is {r['status'] or r['verdict']}", 409)
            at = at or after(r)
            r["history"].append({"at": at, "by": by, **({"author": author} if author else {}), "action": action, "from": r["status"], "to": to, "text": text, **extra})
            r["status"], r["updated_at"] = to, at
            self._put(c, r)
        return r

    def ready(self, rid: str, text: str, *, before: dict | None = None, at: str | None = None) -> dict:
        """lista para que la persona la vuelva a mirar, con los hashes de lo que vio y de lo que hay ahora"""
        r = self.get(rid)
        c = r["context"]
        was = {"clip_sha256": c["clip_sha256"], "playback_sha256": c["playback_sha256"], **{f"{q}_glb_sha256": c["glb_sha256"] if c["avatar"] == q else None for q in AVATARS}}
        return self.step(rid, "maker", "ready", text, at=at, change={"before": before or was, "after": self.versions(r["item"])})

    # ------------------------------------------------------------------ vigencia
    def versions(self, item: dict) -> dict:
        a, g = self.assets.items().get((item["kind"], item["id"]), {}), self.assets.avatars()
        return {"clip_sha256": a.get("clip_sha256"), "playback_sha256": a.get("playback_sha256"), **{f"{q}_glb_sha256": g[q]["sha256"] for q in AVATARS}}

    def seen(self, item: dict, ctx: dict, items: dict | None = None, glbs: dict | None = None) -> dict:
        """por cada hash, ¿lo que se vio es lo que se sirve ahora?"""
        a = (self.assets.items() if items is None else items).get((item["kind"], item["id"]))
        g = (glbs or self.assets.avatars()).get(ctx["avatar"] or "", {})
        return {"clip": a is not None and ctx["clip_sha256"] is not None and ctx["clip_sha256"] == a["clip_sha256"],
                "playback": a is not None and ctx["playback_sha256"] == a["playback_sha256"],
                "glb": g.get("sha256") is not None and ctx["glb_sha256"] == g["sha256"]}

    def with_validity(self, r: dict, items: dict | None = None, glbs: dict | None = None) -> dict:
        """la ficha y, aparte, si lo que se vio sigue siendo lo que se sirve"""
        s = self.seen(r["item"], r["context"], items, glbs)
        return {**r, "seen_is_current": s, "current": all(s.values())}

    def state(self, reviews: list[dict], item: dict, items: dict, glbs: dict) -> dict:
        """en qué está una seña, según sus fichas (D-I8-63, puntos 7 y 8)"""
        open_ = [r for r in reviews if r["verdict"] == "needs_correction" and r["status"] != "resolved"]
        by = {}
        for q in AVATARS:
            mine = sorted((r for r in reviews if r["context"]["avatar"] in (q, None)), key=lambda r: (r["judged_at"], r["id"]), reverse=True)
            if not mine:
                by[q] = "not_reviewed"
            elif mine[0]["verdict"] == "correct":
                # aprobaciones vigentes seguidas: si alguna es de quien domina ASL, vale la más alta
                run = []
                for r in mine:
                    if r["verdict"] != "correct":
                        break
                    if all(self.seen(item, r["context"], items, glbs).values()):
                        run.append(r)
                by[q] = "expired" if not run else "approved_fluent" if any(r["fluent"] for r in run) else "approved"
            else:
                by[q] = "not_sure" if mine[0]["verdict"] == "not_sure" else "to_confirm"
        ok = [q for q in AVATARS if by[q].startswith("approved")]
        level = None
        if open_:
            s = "waiting_for_reviewer" if all(r["status"] in ("question", "ready_for_re_review") for r in open_) else "needs_correction"
        elif len(ok) == len(AVATARS):
            s, level = "approved", "VALIDADA" if all(by[q] == "approved_fluent" for q in AVATARS) else "VERDE"
        else:
            s = next((x for x in ("expired", "not_sure", "to_confirm") if x in by.values()), "partly_approved" if ok else "not_reviewed")
        return {"state": s, "level": level, "avatars": {q: "approved" if by[q] == "approved_fluent" else by[q] for q in AVATARS}, "reviews": len(reviews), "open": len(open_)}

    def _by_item(self) -> dict:
        out: dict[tuple[str, str], list[dict]] = {}
        for r in self.all():
            out.setdefault((r["item"]["kind"], r["item"]["id"]), []).append(r)
        return out

    def overview(self) -> dict:
        """cada letra y palabra con sus hashes de ahora y su estado"""
        items, glbs, rs = self.assets.items(), self.assets.avatars(), self._by_item()
        gone = [k for k in rs if k not in items]         # con fichas, pero ya no se sirve
        none = {"clip_sha256": None, "playback_sha256": None, "i8": False}
        return {"avatars": glbs, "items": [{"kind": k, "id": i, **(items.get((k, i)) or none), **self.state(rs.get((k, i), []), {"kind": k, "id": i}, items, glbs)} for k, i in [*items, *gone]]}

    def expired(self) -> list[dict]:
        """señas que alguien aprobó y ya no son las mismas"""
        o = self.overview()
        return [x for x in o["items"] if "expired" in x["avatars"].values()]

    # ------------------------------------------------------------------ respaldo
    def export(self) -> dict:
        x = {"schema": FORMAT, "exported_at": stamp(), "app_version": self.version, "reviews": self.all()}
        self.check("export", x)
        return x

    def import_(self, x) -> dict:
        """todo o nada. Si una ficha difiere, gana la modificada después; la otra se guarda en review_replaced"""
        self.check("export", x)
        ids = [r["id"] for r in x["reviews"]]
        if len(set(ids)) != len(ids):
            raise ReviewError("the file has the same review twice")
        for r in x["reviews"]:
            check_history(r)
        n = {"added": 0, "updated": 0, "unchanged": 0, "kept_local": 0, "restored": 0}
        with self._write() as c:
            for r in x["reviews"]:
                row = c.execute("SELECT body FROM reviews WHERE id=?", (r["id"],)).fetchone()
                mine = json.loads(row["body"]) if row and row["body"] else None
                if mine == r:
                    n["unchanged"] += 1
                    continue
                if mine and mine["updated_at"] >= r["updated_at"]:
                    n["kept_local"] += 1
                    continue
                if mine:
                    c.execute("INSERT INTO review_replaced VALUES (?,?,?)", (r["id"], stamp(), row["body"]))
                self._put(c, r)
                n["updated" if mine else "restored" if row else "added"] += 1
        return n


def check_history(r: dict) -> None:
    """el historial de una ficha importada debe poder haber ocurrido: así nadie la trae cerrada sin que una persona la cerrara"""
    def no(why):
        raise ReviewError(f"review {r['id']}: {why}")
    h = r["history"]
    if h[0]["action"] != "created" or h[0]["at"] != r["created_at"] or h[0].get("author") != r["author"]:
        no("its history does not start when it was created")
    s = h[0]["to"]
    if h[0]["by"] != "reviewer" or h[0]["from"] is not None or s not in (None, "open"):
        no("impossible first step")
    prev = h[0]["at"]
    for e in h[1:]:
        if e["from"] != s or e["at"] < prev:
            no(f"'{e['action']}' does not follow from the step before it")
        if e["action"] == "edited":
            allowed = e["by"] == "reviewer" and s in EDITABLE and "before" in e and (e["to"] in (None, "open") if "verdict" in e["before"] else e["to"] == s)
        else:
            allowed = STEPS.get((e["by"], e["action"]), {}).get(s) == e["to"]
        if not allowed:
            no(f"impossible step: {e['by']} '{e['action']}' from {s} to {e['to']}")
        s, prev = e["to"], e["at"]
    if s != r["status"] or (s is None) != (r["verdict"] != "needs_correction"):
        no("its status does not match its history")
    if not (r["created_at"] <= r["judged_at"] <= r["updated_at"] and prev <= r["updated_at"]):
        no("its dates are out of order")


class _Transaction:
    """una escritura a la vez, entera o nada"""

    def __init__(self, db):
        self.cm = db.conn()

    def __enter__(self):
        self.c = self.cm.__enter__()
        self.c.execute("BEGIN IMMEDIATE")
        return self.c

    def __exit__(self, t, v, tb):
        try:
            self.c.execute("ROLLBACK" if t else "COMMIT")
        finally:
            self.cm.__exit__(None, None, None)
