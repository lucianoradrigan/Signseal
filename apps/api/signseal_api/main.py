"""FastAPI de SignSeal (BACKEND.md de modelos-v1.0.1). La inferencia es local: no hay endpoint de evaluación."""
import hmac
import json
from pathlib import Path
from typing import Annotated, Any

from fastapi import APIRouter, Depends, FastAPI, Header, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse, RedirectResponse, Response
from pydantic import BaseModel, Field

from . import __version__
from .config import Settings
from .contributions import Rejected, check_token, delete_files, now, store, validate
from .db import DB
from .package import NC_MODES, ModelPackage
from .review import AUTHOR, ReviewError, Reviews, parse_json
from .review_assets import Assets

MB = 1_000_000
REVIEW = "/api/v1/review"


class ModeOut(BaseModel):
    id: str
    estado: str
    dispositivos_habilitados: list[str] = []
    requiere_cara: bool = False
    comercial: bool
    licencia: str
    modelos: list[str] = []


class ModelOut(BaseModel):
    id: str
    version: str
    modos: list[str]
    estado: str
    comercial: bool
    licencia: str
    sha256: str
    bytes: int
    bytes_gzip: int
    bytes_br: int
    url: str


class ModelsOut(BaseModel):
    package: str
    version: str
    preproc_version: str
    nc_enabled: bool
    capture_enabled: bool
    aviso_no_comercial: str | None = None
    modos: list[ModeOut]
    modelos: list[ModelOut]
    extractor: list[ModelOut]


class ContributionOut(BaseModel):
    id: str
    token_retiro: str = Field(description="se muestra una sola vez; el servidor solo guarda su hash con sal")
    estado: str
    notas: list[str] = []


class WithdrawIn(BaseModel):
    id: str
    token_retiro: str


class WithdrawOut(BaseModel):
    id: str
    estado: str
    detalle: str


def create_app(settings: Settings | None = None) -> FastAPI:
    s = settings or Settings()
    pkg = ModelPackage(s.models_dir, s.cache_dir or s.data_dir)
    db = DB(s.data_dir / "signseal.db")
    reviews = Reviews(db, Assets(s.public_dir, lambda: pkg.plantillas, pkg.root / "datos"), s.schemas_dir, __version__)
    schema_v2, schema_v1 = pkg.schema(2), pkg.schema(1)
    app = FastAPI(title="SignSeal API", version=__version__,
                  description=f"Artefactos de {pkg.name}, léxico y contribuciones T3. La práctica no sube nada.")
    app.state.settings, app.state.pkg, app.state.db, app.state.reviews = s, pkg, db, reviews

    def review_door(request: Request) -> Response | None:
        """modo supervisión: sin clave configurada no existe y con una mala no se pasa. Aquí, antes de leer nada, para que ninguna ruta pueda olvidarlo"""
        p = request.url.path
        if p != REVIEW and not p.startswith(REVIEW + "/"):
            return None
        if s.review_key is None:
            return JSONResponse({"detail": "Not Found"}, status_code=404)
        if not hmac.compare_digest(request.headers.get("x-review-key", "").encode(), s.review_key.encode()):
            return JSONResponse({"detail": "invalid review key"}, status_code=403)
        return None

    @app.middleware("http")
    async def headers(request: Request, call_next):
        r = review_door(request) or await call_next(request)
        r.headers.setdefault("Cross-Origin-Resource-Policy", "same-origin")
        r.headers.setdefault("X-Content-Type-Options", "nosniff")
        if request.url.path.startswith(("/api/v1/contributions", "/api/v1/consent", "/api/v1/capture", REVIEW)):
            r.headers["Cache-Control"] = "no-store"
        return r

    def nc_guard():
        if not s.nc_enabled:
            raise HTTPException(404, "no disponible en este despliegue")

    def model_out(mid: str, e: dict) -> ModelOut:
        z = pkg.file_sizes(e["file"])
        return ModelOut(id=mid, version=pkg.version, modos=e.get("modos", []), estado=e.get("estado", "estable"),
                        comercial=bool(e.get("comercial")), licencia=e.get("licencia", ""), sha256=e["sha256"], bytes=z["bytes"],
                        bytes_gzip=z["gzip"], bytes_br=z["br"], url=f"{s.artifacts_url}/{pkg.name}/{e['file']}")

    @app.get("/api/v1/health")
    def health():
        return {"ok": True, "package": pkg.name, "version": __version__, "nc_enabled": s.nc_enabled,
                "capture_enabled": s.capture_key is not None, "lan_url": s.lan_url}

    @app.get("/api/v1/models", response_model=ModelsOut)
    def models():
        m = pkg.manifest
        modos = []
        for k, v in m["modos"].items():
            if k in NC_MODES and not s.nc_enabled:
                continue
            ids = [v["modelo"]] if "modelo" in v else v.get("modelos", [])
            modos.append(ModeOut(id=k, estado=v.get("estado", ""), dispositivos_habilitados=v.get("dispositivos_habilitados", []),
                                 requiere_cara=bool(v.get("requiere_cara")), comercial=k not in NC_MODES,
                                 licencia="CC BY 4.0" if k not in NC_MODES else "CC BY-NC 4.0 (ASL-LEX)", modelos=ids))
        modelos = [model_out(mid, e) for mid, e in m["modelos"].items() if s.nc_enabled or e.get("comercial")]
        ex = m["extractor"]
        extractor = [model_out(t, {"file": ex[f"{t}_task"]["file"], "sha256": ex[f"{t}_task"]["sha256"], "licencia": "Apache-2.0",
                                   "comercial": True, "modos": ["letras"] if t == "hand" else ["palabras", "turnos"]})
                     for t in ("hand", "holistic") if s.nc_enabled or t == "hand"]
        return ModelsOut(package=pkg.name, version=pkg.version, preproc_version=m["preproc_version"], nc_enabled=s.nc_enabled,
                         capture_enabled=s.capture_key is not None, aviso_no_comercial=m.get("aviso_no_comercial") if s.nc_enabled else None,
                         modos=modos, modelos=modelos, extractor=extractor)

    def model_entry(mid: str) -> dict:
        e = pkg.manifest["modelos"].get(mid)
        if e is None or (not e.get("comercial") and not s.nc_enabled):
            raise HTTPException(404, "modelo desconocido")
        return e

    @app.get("/api/v1/models/{mid}/manifest")
    def model_manifest(mid: str) -> dict[str, Any]:
        e = model_entry(mid)
        return {**e, "package": pkg.name, "preproc_version_paquete": pkg.manifest["preproc_version"]}

    @app.get("/api/v1/models/{mid}/file")
    def model_file(mid: str):
        if mid in ("hand_task", "holistic_task"):
            if mid == "holistic_task" and not s.nc_enabled:
                raise HTTPException(404)
            e = pkg.manifest["extractor"][mid]
        else:
            e = model_entry(mid)
        # los sirve el proxy (inmutables, ETag = SHA-256); la API solo redirige al nombre con hash
        return RedirectResponse(f"{s.artifacts_url}/{pkg.name}/{e['file']}?sha256={e['sha256']}", status_code=307)

    @app.get("/api/v1/signs")
    def signs():
        return {"licencia": pkg.lexico["licencia"], "senas": pkg.lexico["senas"]}

    def sign_or_404(sid: str) -> dict:
        x = pkg.lexico_by_id.get(sid)
        if x is None:
            raise HTTPException(404, "seña desconocida")
        return x

    @app.get("/api/v1/signs/{sid}")
    def sign(sid: str):
        x = sign_or_404(sid)
        p = pkg.plantillas.get(sid)
        out = {**x, "validated_reference": False,
               "plantilla_info": {k: p[k] for k in ("shape", "fps", "fuente", "licencia", "validada_por_senante_sordo")} if p else None,
               "derechos": {"glosa": "hecho (nombre de clase)", "plantilla": p["licencia"] if p else None,
                            "fonologia": "CC BY-NC 4.0 (ASL-LEX 2.0)" if s.nc_enabled else "no disponible en este despliegue"}}
        if s.nc_enabled:
            f = pkg.fonologia_nc["por_id"].get(sid)
            out["fonologia"] = f
            out["fonologia_licencia"] = pkg.fonologia_nc["licencia"]
        return out

    @app.get("/api/v1/signs/{sid}/template")
    def template(sid: str):
        sign_or_404(sid)
        p = pkg.plantillas.get(sid)
        if p is None:
            raise HTTPException(404, "sin plantilla")
        f = pkg.root / "datos" / p["archivo"]
        return FileResponse(f, media_type="application/octet-stream", headers={
            "X-Template-Shape": ",".join(map(str, p["shape"])), "X-Template-Fps": str(p["fps"]), "X-Template-Dtype": p["dtype"],
            "Cache-Control": "public, max-age=31536000, immutable", "X-Reference-Validated": "false"})

    @app.get("/api/v1/signs/{sid}/contrasts", dependencies=[Depends(nc_guard)])
    def contrasts(sid: str):
        sign_or_404(sid)
        return {"licencia": pkg.pares_nc["licencia"], "uso": pkg.pares_nc["uso"], "pares": pkg.pares_nc["por_id"].get(sid, [])}

    @app.get("/api/v1/limitations")
    def limitations():
        return pkg.datos("limitaciones.json")

    @app.get("/api/v1/alphabet")
    def alphabet():
        return pkg.datos("alfabeto.json")

    @app.get("/api/v1/fingerspelling/dictionary", dependencies=[Depends(nc_guard)])
    def fs_dictionary():
        return pkg.datos("diccionario_ctc.json")

    # ------------------------------------------------------------------ contribuciones T3
    def capture_guard(x_capture_key: Annotated[str | None, Header()] = None):
        if s.capture_key is None:
            raise HTTPException(403, "la captura T3 no está habilitada en este despliegue")
        if not x_capture_key or not hmac.compare_digest(x_capture_key.encode(), s.capture_key.encode()):
            raise HTTPException(403, "clave de captura inválida")

    @app.post("/api/v1/capture/check", status_code=204, dependencies=[Depends(capture_guard)])
    def capture_check():
        return Response(status_code=204)

    @app.post("/api/v1/contributions", status_code=202, response_model=ContributionOut, dependencies=[Depends(capture_guard)],
              responses={413: {"description": "demasiado grande"}, 422: {"description": "sesión rechazada"}})
    async def contribute(request: Request):
        cl = int(request.headers.get("content-length") or 0)
        if cl > s.max_upload_video_mb * MB:
            raise HTTPException(413, f"más de {s.max_upload_video_mb} MB")
        form = await request.form(max_files=2000, max_fields=10, max_part_size=1024 * 1024)
        files: dict[str, bytes] = {}
        raw_session = None
        total = 0
        for name, v in form.multi_items():
            if not hasattr(v, "read"):
                raise HTTPException(422, f"parte {name!r}: se esperaba un archivo")
            b = await v.read()
            total += len(b)
            if total > s.max_upload_video_mb * MB:
                raise HTTPException(413, f"más de {s.max_upload_video_mb} MB")
            if name == "session":
                raw_session = b
            elif PART_OK(name):
                if name in files:
                    raise HTTPException(422, f"parte repetida {name}")
                files[name] = b
            else:
                raise HTTPException(422, f"parte desconocida {name!r}")
        await form.close()
        if raw_session is None:
            raise HTTPException(422, "falta session.json")
        if not any(n.startswith("video/") for n in files) and total > s.max_upload_mb * MB:
            raise HTTPException(413, f"más de {s.max_upload_mb} MB sin vídeo")
        try:
            sj = json.loads(raw_session)
            sj2, notes = validate(sj, files, schema_v2, schema_v1, pkg.task_sha())
        except ValueError:
            raise HTTPException(422, "session.json no es JSON válido")
        except Rejected as e:
            raise HTTPException(e.status, str(e))
        return store(db, s.data_dir, raw_session, sj, sj2, files, notes)

    def contribution_auth(cid: str, token: str | None):
        with db.conn() as c:
            r = c.execute("SELECT * FROM contributions WHERE id=?", (cid,)).fetchone()
        # mismo error para id desconocido y token incorrecto: no revela qué ids existen
        if r is None or not check_token(token, r["token_salt"], r["token_hash"]):
            raise HTTPException(403, "id o token de retiro inválidos")
        return r

    @app.delete("/api/v1/contributions/{cid}", status_code=204)
    def delete_contribution(cid: str, authorization: Annotated[str | None, Header()] = None):
        token = authorization[7:] if authorization and authorization.startswith("Bearer ") else None
        r = contribution_auth(cid, token)
        if r["status"] == "ingerida":
            raise HTTPException(409, "ya ingerida: usar POST /api/v1/consent/withdraw")
        if r["status"] in ("borrada", "retirada"):
            return Response(status_code=204)
        delete_files(s.data_dir, cid)
        with db.conn() as c:
            c.execute("UPDATE contributions SET status='borrada', deleted_at=? WHERE id=?", (now(), cid))
            c.execute("DELETE FROM pseudonyms WHERE contribution_id=?", (cid,))
            c.execute("INSERT INTO events VALUES (?,?,?,?)", (now(), cid, "borrada", "DELETE de la persona"))
        return Response(status_code=204)

    @app.post("/api/v1/consent/withdraw", response_model=WithdrawOut)
    def withdraw(body: WithdrawIn):
        r = contribution_auth(body.id, body.token_retiro)
        cid = body.id
        with db.conn() as c:
            if r["status"] in ("retirada", "borrada"):
                return WithdrawOut(id=cid, estado=r["status"], detalle="ya retirada")
            if r["status"] == "ingerida":
                p = c.execute("SELECT pseudonym FROM pseudonyms WHERE contribution_id=?", (cid,)).fetchone()
                with (s.data_dir / "retiros_pendientes.jsonl").open("a") as f:
                    f.write(json.dumps({"utc": now(), "id": cid, "session_id": r["session_id"], "seudonimo": p["pseudonym"] if p else None,
                                        "accion": "python scripts/t3_ingest.py --retirar <seudonimo> --confirmar"}) + "\n")
                detalle = "marcada para t3_ingest.py --retirar"
            else:
                delete_files(s.data_dir, cid)
                c.execute("DELETE FROM pseudonyms WHERE contribution_id=?", (cid,))
                detalle = "datos borrados (no estaba ingerida)"
            c.execute("UPDATE contributions SET status='retirada', withdrawn_at=? WHERE id=?", (now(), cid))
            c.execute("INSERT INTO events VALUES (?,?,?,?)", (now(), cid, "retiro", detalle))
        return WithdrawOut(id=cid, estado="retirada", detalle=detalle)

    # ------------------------------------------------------------------ modo supervisión (I8, T19; D-I8-63)
    rv = APIRouter(prefix=REVIEW, tags=["review"])

    def review_author(x_review_author: Annotated[str | None, Header()] = None) -> str:
        if not x_review_author or not AUTHOR.fullmatch(x_review_author):
            raise ReviewError("a pseudonym is required: 2 to 32 lowercase letters, digits or hyphens")
        return x_review_author

    async def review_body(request: Request) -> Any:
        b, cap = bytearray(), (50 if request.url.path == f"{REVIEW}/import" else 1) * MB
        async for part in request.stream():
            b += part
            if len(b) > cap:
                raise ReviewError(f"more than {cap // MB} MB", 413)
        return parse_json(bytes(b))

    Author, Body = Annotated[str, Depends(review_author)], Annotated[Any, Depends(review_body)]

    @rv.post("/check", status_code=204)
    def review_check():
        return Response(status_code=204)

    @rv.get("/items")
    def review_items() -> dict[str, Any]:
        """cada letra y palabra con los hashes de lo que se sirve ahora y su estado de revisión"""
        return reviews.overview()

    @rv.get("/reviews")
    def review_list(kind: str | None = None, id: str | None = None, status: str | None = None) -> list[dict[str, Any]]:
        items, glbs = reviews.assets.items(), reviews.assets.avatars()
        return [reviews.with_validity(r, items, glbs) for r in reviews.all()
                if (kind is None or r["item"]["kind"] == kind) and (id is None or r["item"]["id"] == id) and (status is None or r["status"] == status)]

    @rv.post("/reviews", status_code=201)
    def review_create(body: Body, author: Author) -> dict[str, Any]:
        return reviews.with_validity(reviews.create(body, author))

    @rv.get("/reviews/{rid}")
    def review_get(rid: str) -> dict[str, Any]:
        return reviews.with_validity(reviews.get(rid))

    @rv.put("/reviews/{rid}")
    def review_edit(rid: str, body: Body, author: Author) -> dict[str, Any]:
        return reviews.with_validity(reviews.edit(rid, body, author))

    @rv.delete("/reviews/{rid}", status_code=204)
    def review_delete(rid: str, author: Author):
        reviews.delete(rid, author)
        return Response(status_code=204)

    @rv.post("/reviews/{rid}/actions")
    def review_act(rid: str, body: Body, author: Author) -> dict[str, Any]:
        """answer, resolve o reopen: los pasos que da la persona"""
        return reviews.with_validity(reviews.act(rid, body, author))

    @rv.get("/export")
    def review_export() -> dict[str, Any]:
        return reviews.export()

    @rv.post("/import")
    def review_import(body: Body) -> dict[str, int]:
        return reviews.import_(body)

    app.include_router(rv)

    @app.exception_handler(ReviewError)
    async def review_error(_r, e: ReviewError):
        return JSONResponse({"detail": str(e)}, status_code=e.status)

    @app.exception_handler(Rejected)
    async def rejected(_r, e: Rejected):
        return JSONResponse({"detail": str(e)}, status_code=e.status)

    return app


def PART_OK(name: str) -> bool:
    from .contributions import PART_RE
    return bool(PART_RE.match(name))


app = None


def get_app():
    global app
    if app is None:
        app = create_app()
    return app
