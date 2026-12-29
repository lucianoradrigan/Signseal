"""Compone las tomas de mirar.ts: por variante, video, Woman y Man; a la izquierda de cerca, en el medio de cuerpo y a la derecha el recorrido de cada muñeca (forma, altura y lado en el tiempo). Uso: mirar.py <carpeta> [variantes por hoja]. Queda fuera de git."""
import json, sys
from pathlib import Path
import cv2
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, str(Path(__file__).parent))
from lamina import recorte, torso
K, KC = 170, 130
d, por = Path(sys.argv[1]), int(sys.argv[2]) if len(sys.argv) > 2 else 3
P = sorted((json.loads(f.read_text()) for f in d.glob("[0-9]*.json")), key=lambda p: p["n"]); f = ImageFont.load_default(size=16); ALTO = 3 * K + 24
COL = {"video": (20, 20, 20), "woman": (214, 96, 20), "man": (30, 100, 210)}; W, X0 = 330, 6 * K + 6 * KC + 16
def recorrido(dr, R, x0, y0):
    """por mano: el camino visto de frente (el punto es el inicio), la altura y la posición lateral en el tiempo; misma escala en las tres"""
    for m, nombre in enumerate(("mano derecha", "mano izquierda")):
        y = y0 + m * (ALTO // 2 - 6); T = [p for q in COL for p in R[q][m] if p]; dr.text((x0, y), nombre, fill="gray", font=f)
        if len(T) < 6: dr.text((x0, y + 24), "sin datos en el video", fill="gray", font=f); continue
        c = [(max(p[e] for p in T) + min(p[e] for p in T)) / 2 for e in (0, 1)]; s = max(0.5, max(max(p[e] for p in T) - min(p[e] for p in T) for e in (0, 1))); L = 190; n = len(R["video"][m]); esc = lambda v, e: (v - c[e]) / s * (L - 16)
        dr.rectangle((x0, y + 20, x0 + L, y + 20 + L), outline="lightgray")
        for j, t in enumerate(("altura", "lado")): dr.rectangle((x0 + L + 6, y + 20 + j * 96, x0 + W - 4, y + 114 + j * 96), outline="lightgray"); dr.text((x0 + L + 8, y + 20 + j * 96), t, fill="gray", font=ImageFont.load_default(size=11))
        for q, col in COL.items():
            ant = None
            for i, p in enumerate(R[q][m]):
                if p:
                    a = (x0 + L / 2 + esc(p[0], 0), y + 20 + L / 2 - esc(p[1], 1)); tx = x0 + L + 8 + i / max(1, n - 1) * (W - L - 16); b = [(tx, y + 67 - esc(p[1], 1) * 0.46), (tx, y + 163 - esc(p[0], 0) * 0.46)]
                    if ant: dr.line((ant[0], a), fill=col, width=2); [dr.line((ant[1][k], b[k]), fill=col, width=2) for k in (0, 1)]
                    else: dr.ellipse((a[0] - 4, a[1] - 4, a[0] + 4, a[1] + 4), fill=col)
                ant = (a, b) if p else None
for h in range(0, len(P), por):
    H = P[h:h + por]; im = Image.new("RGB", (X0 + W, ALTO * len(H)), "white")
    for y, p in enumerate(H):
        ImageDraw.Draw(im).text((4, y * ALTO + 3), f"{p['nombre']}   cuadros del clip: {', '.join(str(x['clip']) for x in p['plan'])}", fill="black", font=f)
        if "recorrido" in p: ImageDraw.Draw(im).text((X0, y * ALTO + 3), "recorrido: negro video, naranja Woman, azul Man", fill="black", font=ImageFont.load_default(size=12)); recorrido(ImageDraw.Draw(im), p["recorrido"], X0, y * ALTO + 24)
        for k, x in enumerate(p["plan"]):
            v = cv2.imread(str(d / f"{p['n']}_{k}_v.png"))
            for vista, lado, x0 in (("m", K, k * K), ("c", KC, 6 * K + 8 + k * KC)):
                y0 = y * ALTO + 24
                if v is not None:
                    w = cv2.cvtColor(v, cv2.COLOR_BGR2RGB); w = recorte(w, x["mano"], x["palma"]) if vista == "m" else torso(w, x["cuerpo"])
                    if w is not None: im.paste(Image.fromarray(w).resize((lado, lado), Image.LANCZOS), (x0, y0))
                for r, q in enumerate(("woman", "man")): im.paste(Image.open(d / f"{p['n']}_{k}_{q}_{vista}.png").convert("RGB").resize((lado, lado), Image.LANCZOS), (x0, y0 + (r + 1) * K))
    im.save(d / f"hoja_{h // por + 1:02d}.jpg", quality=88)
