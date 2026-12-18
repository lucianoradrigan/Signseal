#!/usr/bin/env python
"""I5 cierre: docs/paquete_para_claude_i5.zip (privado: láminas con las hojas de referencia). ≤ 40 MB:
las láminas se reducen a ≤ 1600 px de ancho (PNG optimizado, paleta si hace falta)."""
import io
import subprocess
import zipfile
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
D = ROOT / "docs"
OUT = D / "paquete_para_claude_i5.zip"
LIM = 40 * 1024 * 1024
files = {
    "00_LEEME.md": D / "paquete_i5_LEEME.md",
    "reporte_i5_para_claude.md": D / "reporte_i5_para_claude.md",
    "tabla_variantes.md": D / "tabla_variantes.md",
    "tabla_variantes.json": D / "tabla_variantes.json",
    "licencias_herramientas.md": D / "licencias_herramientas.md",
    "eleccion_personajes.md": D / "eleccion_personajes.md",
    "bitacora_i5.md": D / "bitacora_i5.md",
    "decisiones_i5.md": D / "decisiones_i5.md",
    "versiones_i5.md": D / "versiones_i5.md",
}
log = subprocess.run(["git", "-C", str(ROOT), "log", "--oneline", "-15"], capture_output=True, text=True).stdout


def shrink(p, w):
    im = Image.open(p).convert("RGB")
    if im.width > w:
        im = im.resize((w, int(im.height * w / im.width)), Image.LANCZOS)
    b = io.BytesIO()
    im.save(b, "PNG", optimize=True)
    return b.getvalue()


for width in (1600, 1300, 1100):
    with zipfile.ZipFile(OUT, "w", zipfile.ZIP_DEFLATED) as z:
        for name, p in files.items():
            z.write(p, f"paquete_i5/{name}")
        z.writestr("paquete_i5/git_log.txt", log)
        for p in sorted((ROOT / "tools/avatars/gen/laminas").glob("*.png")):
            z.writestr(f"paquete_i5/laminas/{p.name}", shrink(p, width))
    if OUT.stat().st_size <= LIM:
        break
print(OUT, round(OUT.stat().st_size / 1e6, 1), "MB, ancho láminas", width)
