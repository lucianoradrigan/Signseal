"""Configuración por variables de entorno (sin valores secretos por defecto)."""
import os
from dataclasses import dataclass, field
from pathlib import Path

HERE = Path(__file__).resolve().parent


def _bool(v: str | None, default: bool) -> bool:
    if v is None:
        return default
    return v.strip().lower() in ("1", "true", "yes", "on")


@dataclass
class Settings:
    models_dir: Path = field(default_factory=lambda: Path(os.environ.get(
        "SIGNSEAL_MODELS_DIR", Path(os.environ.get("ASL_DATA_ROOT", "/mnt/datos/asl-datset")) / "release" / "modelos-v1.0.1")))
    data_dir: Path = field(default_factory=lambda: Path(os.environ.get("SIGNSEAL_DATA_DIR", HERE.parent / "var")))
    nc_enabled: bool = field(default_factory=lambda: _bool(os.environ.get("SIGNSEAL_NC_ENABLED"), True))
    capture_key: str | None = field(default_factory=lambda: os.environ.get("SIGNSEAL_CAPTURE_KEY") or None)
    max_upload_mb: int = field(default_factory=lambda: int(os.environ.get("SIGNSEAL_MAX_UPLOAD_MB", "50")))
    max_upload_video_mb: int = field(default_factory=lambda: int(os.environ.get("SIGNSEAL_MAX_UPLOAD_VIDEO_MB", "500")))
    # URL en la red local (pnpm start --lan); la página de inicio muestra un QR. Nunca una dirección pública.
    lan_url: str | None = field(default_factory=lambda: os.environ.get("SIGNSEAL_LAN_URL") or None)
    artifacts_url: str = field(default_factory=lambda: os.environ.get("SIGNSEAL_ARTIFACTS_URL", "/artifacts"))
    cache_dir: Path | None = field(default_factory=lambda: Path(os.environ["SIGNSEAL_CACHE_DIR"]) if os.environ.get("SIGNSEAL_CACHE_DIR") else None)
    retention_days: int = field(default_factory=lambda: int(os.environ.get("SIGNSEAL_RETENTION_DAYS", "30")))
