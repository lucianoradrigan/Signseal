#!/usr/bin/env python
"""Tareas de mantenimiento de la API de SignSeal.

  python manage.py purge [--days 30] [--dry-run]   borra las sesiones T3 no ingeridas con más de N días
  python manage.py list                            lista las contribuciones (sin seudónimos)
  python manage.py mark-ingested <id>              marca una contribución como ingerida (tras t3_ingest.py)
  python manage.py openapi <salida.json>           escribe el esquema OpenAPI (para packages/contracts)
  python manage.py review pending|show|start|ask|ready|seed|export|approvals   modo supervisión (`pnpm review …`)
"""
import argparse
import json
import sys

from signseal_api.config import Settings
from signseal_api import review_cli
from signseal_api.contributions import now, purge
from signseal_api.db import DB


def main(argv=None):
    ap = argparse.ArgumentParser()
    sp = ap.add_subparsers(dest="cmd", required=True)
    p = sp.add_parser("purge"); p.add_argument("--days", type=int); p.add_argument("--dry-run", action="store_true")
    sp.add_parser("list")
    p = sp.add_parser("mark-ingested"); p.add_argument("id")
    p = sp.add_parser("openapi"); p.add_argument("out")
    review_cli.add_parser(sp)
    a = ap.parse_args(argv)
    s = Settings()
    if a.cmd == "openapi":
        from signseal_api.main import create_app
        open(a.out, "w").write(json.dumps(create_app(s).openapi(), ensure_ascii=False, indent=1))
        return 0
    if a.cmd == "review":
        return review_cli.run(a, s)
    db = DB(s.data_dir / "signseal.db")
    if a.cmd == "purge":
        rows = purge(db, s.data_dir, a.days if a.days is not None else s.retention_days, a.dry_run)
        print(("se borrarían" if a.dry_run else "borradas"), len(rows), "sesiones:", *rows)
    elif a.cmd == "list":
        with db.conn() as c:
            for r in c.execute("SELECT id, session_id, format, nivel, created_at, status, bytes, has_video, n_items FROM contributions ORDER BY created_at"):
                print(dict(r))
    elif a.cmd == "mark-ingested":
        with db.conn() as c:
            n = c.execute("UPDATE contributions SET status='ingerida' WHERE id=? AND status='recibida'", (a.id,)).rowcount
            c.execute("INSERT INTO events VALUES (?,?,?,?)", (now(), a.id, "ingerida", None))
        print("ok" if n else "no encontrada o no está en estado 'recibida'")
        return 0 if n else 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
