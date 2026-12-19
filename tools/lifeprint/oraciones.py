"""Señas del diccionario que en los videos de Lifeprint solo aparecen dentro de una oración: se busca la oración más
corta que las contiene, se divide en señas por las pausas de la mano y se toma el tramo de la palabra.

Salida: /mnt/datos/asl-datset/derived/lifeprint_signs/tramos_auto.json  {glosa: {video_id, t0, t1, sign_id, titulo, glosas}}
(extraer.py lo lee). Las oraciones con deletreo (letras sueltas) se evitan: el número de señas no se puede contar.
Uso: python tools/lifeprint/oraciones.py [--workers 6]
"""
import argparse, json, os, re, ssl, sys, urllib.request
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path(__file__).parent))
import extraer as X

def glosas(f):
    t = X.titulo(f)
    t = re.split(r"\s\(", t)[0]
    t = re.sub(r"\[[^\]]*\]", "", t)
    toks = re.findall(r"[A-Z][A-Z'\-]*(?:-[a-z]+)?|[a-z]+-[A-Z]+|[A-Z]", t)
    return [re.sub(r"-[a-z]+$", "", x) for x in toks], t

def candidatos(signs, hechos):
    F = [f for f in os.listdir(X.VID) if f.endswith(".mp4") and X.vid_id(f)]
    out = {}
    for f in F:
        g, t = glosas(f)
        if len(g) < 2 or len(g) > 7 or any(len(x) == 1 for x in g) or re.search(r"fs-|version|depiction|CL", t): continue
        for s in signs:
            if s["sign_id"] in hechos: continue
            keys = {re.sub(r"\d+$", "", v).upper().replace(" ", "-") for v in [s["glosa"]] + s["variantes_de_glosa"]}
            hit = [i for i, x in enumerate(g) if x in keys]
            if len(hit) == 1: out.setdefault(s["glosa"], []).append((len(g), f, g, hit[0], s["sign_id"]))
    for k in out: out[k].sort()
    return out

def segmentar(a, n, fps):
    """n tramos dentro del tramo activo: cortes en los n-1 mínimos más profundos de la velocidad de las manos"""
    i0, i1 = X.recortar(a); P = 42
    w = a[i0:i1, [P + 15, P + 16], :2].astype(np.float32)
    hand = a[i0:i1, [0, 21], :2].astype(np.float32)
    w = np.where(np.isfinite(hand), hand, w)                      # muñeca de la mano si se detectó
    w = np.nan_to_num(w, nan=np.nanmean(w) if np.isfinite(w).any() else 0)
    v = np.linalg.norm(np.diff(w, axis=0), axis=2).sum(1)
    k = max(1, int(fps * 0.1)); v = np.convolve(v, np.ones(k) / k, "same")
    L = len(v); gap = max(4, int(fps * 0.18)); cuts = []
    order = [i for i in np.argsort(v) if gap <= i < L - gap]
    for i in order:
        if len(cuts) == n - 1: break
        if all(abs(i - c) >= gap for c in cuts): cuts.append(i)
    if len(cuts) < n - 1: return None
    b = [0] + sorted(cuts) + [L]
    return [(i0 + b[j], i0 + b[j + 1]) for j in range(n)]

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--workers", type=int, default=6); A = ap.parse_args()
    ctx = ssl.create_default_context(); ctx.check_hostname = False; ctx.verify_mode = ssl.CERT_NONE
    signs = json.load(urllib.request.urlopen("https://localhost/api/v1/signs", context=ctx))["senas"]
    hechos = {e["sign_id"] for e in X.elegir(signs) if e["sign_id"]}
    C = candidatos(signs, hechos)
    pedidos = {}
    for g, cs in C.items():
        for n, f, gl, i, sid in cs[:2]: pedidos[X.vid_id(f)] = {"archivo": f, "video_id": X.vid_id(f)}
    print("palabras", len(C), "videos a extraer", len(pedidos), flush=True)
    with ProcessPoolExecutor(A.workers, initializer=X._init) as ex:
        for v, st in ex.map(X._extraer, pedidos.values()):
            if st.startswith("error"): print(v, st)
    out = {}
    for g, cs in sorted(C.items()):
        for n, f, gl, i, sid in cs[:2]:
            p = X.DER / f"{X.vid_id(f)}.npy"
            if not p.exists(): continue
            a = np.load(p); m = json.load(open(p.with_suffix(".json"))); fps = float(m["fps"] or 30)
            seg = segmentar(a, n, fps)
            if not seg: continue
            s0, s1 = seg[i]
            out[g] = {"video_id": X.vid_id(f), "t0": round(s0 / fps, 2), "t1": round(s1 / fps, 2), "sign_id": sid,
                      "titulo": X.titulo(f), "glosas": gl, "indice": i}
            break
    json.dump(out, open(X.DER / "tramos_auto.json", "w"), ensure_ascii=False, indent=1)
    print("tramos", len(out), "→", X.DER / "tramos_auto.json")

if __name__ == "__main__":
    main()
