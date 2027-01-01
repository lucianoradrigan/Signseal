"""Qué brazo va delante en cada cruce, leído en el video con Video Depth Anything Small (rutina R3). Todo en esta máquina; nada sale de ella ni entra en git.

  /home/seven/asl/.venv/bin/python tools/audit/orden_video.py <entradas.json de orden.ts> <salida.json> [palabra,palabra] [--ver carpeta]

Dos zonas por cuadro: A, la mano izquierda sobre el brazo derecho; B, la derecha sobre el izquierdo. En cada una se busca dónde se cruzan los dos brazos en la imagen y se compara la cercanía de cada
uno, tomada a ambos lados del cruce y llevada hasta él (encima del cruce solo se ve el de delante). + el izquierdo delante, − el derecho.
"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np

H = Path("/mnt/datos/herramientas_avatares/vda"); sys.path[:0] = [str(H / "sustitutos"), str(H / "src")]
LADO, PASO = 392, 2   # uno de cada dos cuadros: el orden no cambia más deprisa


def leer(video, t0, fps, n, a, b, alto):
    """los cuadros a..b del clip, a `alto` píxeles"""
    wh = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", video], capture_output=True, text=True).stdout.strip().split(",")[:2]
    w = round(int(wh[0]) * alto / int(wh[1]) / 2) * 2
    o = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{max(0, t0 + a / fps):.4f}", "-i", video, "-frames:v", str(b - a + 1), "-vf", f"scale={w}:{alto}", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True).stdout
    return np.frombuffer(o, np.uint8).reshape(-1, alto, w, 3)[::PASO]


def linea(P):
    """el brazo como polilínea fina: puntos y cuánto recorre (0 codo, 1 muñeca, 2 yema; −1 hombro)"""
    X, L = [], []
    for k in range(4):
        if P[k] is None or P[k + 1] is None: continue
        t = np.linspace(0, 1, 24, endpoint=False)[:, None]; X.append(np.array(P[k]) * (1 - t) + np.array(P[k + 1]) * t); L.append([-1, 0, 1, 1.5][k] + t[:, 0] * [1, 1, .5, .5][k])
    return (np.concatenate(X), np.concatenate(L)) if X else (None, None)


def cuadro(D, c, zona):
    h, w = D.shape; esc = np.array([w, h]); Q = {}
    for s in ("left", "right"):
        P = [None if p is None else np.array(p) * esc for p in c[s]]; X, L = linea(P)
        if X is None or (L > 0).sum() < 20: return None
        Q[s] = (X, L, P)
    sh = [Q[s][2][0] for s in Q]
    if sh[0] is None or sh[1] is None: return None
    ancho = np.linalg.norm(sh[0] - sh[1]); (Xl, Ll, _), (Xr, Lr, _) = Q["left"], Q["right"]; d = np.linalg.norm(Xl[:, None] - Xr[None], axis=2); m = (Ll[:, None] > Lr[None]) if zona == 0 else (Ll[:, None] <= Lr[None]); m &= (np.maximum(Ll[:, None], Lr[None]) > 0.5) & (np.minimum(Ll[:, None], Lr[None]) > -0.6); d = np.where(m, d, 1e9)
    i, j = np.unravel_index(d.argmin(), d.shape); R = 0.13 * ancho
    if d[i, j] > R: return None
    def cerca(X, k, O):   # cercanía del brazo llevada hasta el cruce, con lo que se ve de él a los lados
        s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(X, axis=0), axis=1))]); s = s - s[k]; libre = np.linalg.norm(X[:, None] - O[None], axis=2).min(1) > 0.9 * R; u = libre & (np.abs(s) < 5 * R) & (X[:, 0] > 2) & (X[:, 0] < w - 3) & (X[:, 1] > 2) & (X[:, 1] < h - 3)
        if u.sum() < 4: return None
        z = D[X[u, 1].astype(int), X[u, 0].astype(int)]; x = s[u] / R
        if x.min() < -0.5 and x.max() > 0.5: p = np.polyfit(x, z, 1); return p[1]
        o = np.argsort(np.abs(x))[:8]; return float(np.median(z[o]))
    a, b = cerca(Xl, i, Xr), cerca(Xr, j, Xl)
    if a is None or b is None: return None
    p = (Xl[i] + Xr[j]) / 2; x, y = int(np.clip(p[0], 2, w - 3)), int(np.clip(p[1], 2, h - 3)); z0 = float(np.median(D[y - 2:y + 3, x - 2:x + 3])); return a, b, z0


def main():
    import torch
    from video_depth_anything.video_depth import VideoDepthAnything
    ver = Path(sys.argv[sys.argv.index("--ver") + 1]) if "--ver" in sys.argv else None; args = [a for k, a in enumerate(sys.argv[1:], 1) if a != "--ver" and sys.argv[k - 1] != "--ver"]; E = json.load(open(args[0])); sal = Path(args[1])
    if len(args) > 2: E = [e for e in E if e["glosa"] in args[2].replace("_", " ").split(",")]
    m = VideoDepthAnything(encoder="vits", features=64, out_channels=[48, 96, 192, 384]); m.load_state_dict(torch.load(H / "vits.pth", map_location="cpu", weights_only=True)); m = m.to("cuda").eval(); R = {}
    from concurrent.futures import ThreadPoolExecutor

    def traer(e):
        a, b = max(0, min(t[0] for t in e["tramos"]) - 3), min(e["n"] - 1, max(t[1] for t in e["tramos"]) + 3); return leer(e["video"], e["t0"], e["fps"], e["n"], a, b, LADO)
    pool = ThreadPoolExecutor(3); cola = [pool.submit(traer, e) for e in E[:6]]
    for k, e in enumerate(E):
        if k + 6 < len(E): cola.append(pool.submit(traer, E[k + 6]))
        if k % 50 == 49: sal.write_text(json.dumps(R)); print(k + 1, flush=True)
        a, b = max(0, min(t[0] for t in e["tramos"]) - 3), min(e["n"] - 1, max(t[1] for t in e["tramos"]) + 3); F = cola[k].result(); cola[k] = None
        if len(F) < 2: print("sin cuadros", e["glosa"]); continue
        D, _ = m.infer_video_depth(F, e["fps"] / PASO, input_size=LADO, device="cuda", fp32=False); S = []
        for t in range(len(F)):
            c = e["cuadros"][min(a + t * PASO, e["n"] - 1)]; lo, hi = np.percentile(D[t], [5, 98]); S.append([None if (q := cuadro((D[t] - lo) / max(hi - lo, 1e-6), c, z)) is None else [round(float(x), 4) for x in q] for z in (0, 1)])
        R[e["clave"]] = {"glosa": e["glosa"], "a": a, "paso": PASO, "n": e["n"], "tramos": e["tramos"], "z": S}
        if ver:
            import cv2
            ver.mkdir(parents=True, exist_ok=True); K = np.linspace(0, len(F) - 1, 8).astype(int); fila = []
            for t in K:
                g = np.clip((D[t] - D[t].min()) / (np.ptp(D[t]) + 1e-6) * 255, 0, 255).astype(np.uint8); q = F[t].copy(); txt = " ".join("-" if x is None else f"{x[0] - x[1]:+.2f}" for x in S[t]); cv2.putText(q, txt, (6, 22), 0, .6, (255, 255, 0), 2); fila.append(np.vstack([q, cv2.applyColorMap(g, cv2.COLORMAP_INFERNO)[:, :, ::-1]]))
            cv2.imwrite(str(ver / f"{e['glosa'].replace(' ', '_')}.jpg"), cv2.resize(np.hstack(fila), None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA)[:, :, ::-1])
    sal.write_text(json.dumps(R)); print(len(R), "clips")


if __name__ == "__main__": main()
