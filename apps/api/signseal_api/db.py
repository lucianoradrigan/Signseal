"""SQLite (SIGNSEAL_DATA_DIR/signseal.db). Los seudónimos van en una tabla aparte; el token de retiro solo como hash."""
import sqlite3
from contextlib import contextmanager
from pathlib import Path

SCHEMA = """
CREATE TABLE IF NOT EXISTS contributions (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  format TEXT NOT NULL,
  nivel TEXT,
  created_at TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('recibida', 'ingerida', 'rechazada', 'retirada', 'borrada')),
  token_salt BLOB NOT NULL,
  token_hash BLOB NOT NULL,
  bytes INTEGER NOT NULL,
  has_video INTEGER NOT NULL,
  n_items INTEGER NOT NULL,
  withdrawn_at TEXT,
  deleted_at TEXT,
  note TEXT
);
CREATE TABLE IF NOT EXISTS pseudonyms (
  contribution_id TEXT PRIMARY KEY REFERENCES contributions(id),
  pseudonym TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS events (
  at TEXT NOT NULL, contribution_id TEXT, kind TEXT NOT NULL, detail TEXT
);
"""


class DB:
    def __init__(self, path: Path):
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with self.conn() as c:
            c.executescript(SCHEMA)

    @contextmanager
    def conn(self):
        fresh = not self.path.exists()
        if fresh:                                    # borrado bajo el servidor (p. ej. limpieza de pruebas): se recrea vacío
            self.path.parent.mkdir(parents=True, exist_ok=True)
        c = sqlite3.connect(self.path, isolation_level=None)
        c.row_factory = sqlite3.Row
        c.execute("PRAGMA foreign_keys = ON")
        c.execute("PRAGMA journal_mode = WAL")
        if fresh:
            c.executescript(SCHEMA)
        try:
            yield c
        finally:
            c.close()
