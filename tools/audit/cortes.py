"""Clips de Learn How to Sign que llegaron al tope de 3 s: cuáles quedaron cortados (D-I8-21, puntos 2 y 3).

Lee los landmarks del capítulo completo y dice, por clip, si termina en movimiento, si le falta seña o si está completo, y dónde
terminaría bien. No escribe nada en las carpetas de datos.
  python -I tools/audit/cortes.py --json <salida.json>     (fuera de git: lleva identificadores de los videos)"""
import argparse, json, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
from scipy.signal import savgol_filter

RAIZ = Path(__file__).resolve().parents[2]; PRIV = RAIZ / "apps/web/public/avatars/private"; D = Path("/mnt/datos/asl-datset/derived/learnhowtosign")
sys.path.insert(0, str(D / "scripts"))
from tramos import actividad, bloques                                              # los mismos bloques con que se recortó
P, YEMAS, PROP = 42, [4, 8, 12, 16, 20], 0.29                                      # PROP: largo de palma / hombros del canal (D-I8-10)
QUIETA, PAUSA, IGUAL, LARGA, MAXIMO, COLA = 2.5, 0.2, 0.5, 6.0, 8.0, 0.3            # palmas/s, s, palmas, s, s, s (D-I8-21 y D-I8-22)

def puntos(a, asp):
    """por cuadro: muñeca respecto a los hombros y yemas respecto a la muñeca, de cada mano, en palmas; NaN si no se ve"""
    xy = a[:, :, :2] * np.array([asp, 1.0], np.float32); s1, s2 = xy[:, P + 11], xy[:, P + 12]
    ancho = np.linalg.norm(s1 - s2, axis=1); pal = PROP * np.nanmedian(ancho); c = (s1 + s2) / 2; out = []
    for h, m in ((0, 15), (21, 16)):
        w = np.where(np.isfinite(xy[:, h, :1]), xy[:, h], xy[:, P + m])
        out.append((w - c) / pal); out += [(xy[:, h + j] - xy[:, h]) / pal for j in YEMAS]
    return np.stack(out, 1), c, ancho                                                # [T, 12, 2]

def rapidez(q, fps):
    """mayor rapidez entre muñecas y yemas (posición en la imagen), en palmas por segundo"""
    abs_ = q.copy(); abs_[:, 1:6] += q[:, :1]; abs_[:, 7:12] += q[:, 6:7]; v = np.zeros(len(q))
    for k in range(12):
        x = abs_[:, k]; ok = np.isfinite(x[:, 0]); idx = np.where(ok)[0]
        for r in np.split(idx, np.where(np.diff(idx) > 1)[0] + 1):
            if len(r) < 5: continue
            s = savgol_filter(x[r], 5, 2, axis=0); d = np.linalg.norm(np.gradient(s, axis=0), axis=1) * fps
            v[r] = np.maximum(v[r], d)
    return v

def parecido(R, C):
    """error medio (palmas) de R sobre el trozo del clip que más se le parece: DTW con principio y final libres en C"""
    n, m = len(R), len(C); E = np.zeros((n, m))
    d = np.linalg.norm(R[:, None] - C[None], axis=3); ok = np.isfinite(d); cu = ok.sum(2); E = np.where(cu >= 3, np.where(ok, d, 0).sum(2) / np.maximum(cu, 1), 1.0)
    A = np.full((n, m), np.inf); L = np.ones((n, m)); A[0] = E[0]
    for i in range(1, n):
        for j in range(m):
            op = [(A[i - 1, j], L[i - 1, j])] + ([(A[i - 1, j - 1], L[i - 1, j - 1]), (A[i, j - 1], L[i, j - 1])] if j else [])
            a, l = min(op, key=lambda t: t[0] / t[1]); A[i, j] = a + E[i, j]; L[i, j] = l + 1
    return float((A[-1] / L[-1]).min())

def analizar(e):
    a = np.load(D / "landmarks" / f"{e['clip']}.npy").astype(np.float32); fps = e["fps"]; T = len(a)
    act = actividad(a); act[: int(0.2 * fps)] = False; b0, b1 = [b for b in bloques(act, fps, 0.25) if (b[1] - b[0]) / fps >= 0.5][0]
    corte = b0 + int(3.0 * fps)
    if b1 <= corte: return None                                                     # no llegó al tope: el bloque terminó solo
    i0 = max(0, b0 - 3)
    if i0 + e["n"] < corte + 4: return None                                          # ya se había cortado en un cambio de toma
    q, c, ancho = puntos(a, e["aspect"]); v = rapidez(q, fps)
    salto = np.linalg.norm(np.diff(c / np.array([e["aspect"], 1.0]), axis=0), axis=1); esc = np.abs(np.log(ancho[1:] / ancho[:-1]))
    cambios = np.where((np.nan_to_num(salto, nan=9) > 0.06) | (np.nan_to_num(esc, nan=9) > 0.14))[0] + 1; cambios = cambios[cambios > b0 + int(0.8 * fps)]
    toma = int(cambios[0]) if len(cambios) else T; por = "cambio de toma" if len(cambios) and toma <= b1 else "mano abajo" if b1 < T - 2 else "fin del capítulo"
    fin = min(b1, toma, T); k = max(2, int(round(PAUSA * fps))); quieta = v < QUIETA
    pausa = lambda t: quieta[max(0, t - k):t].all()
    f = i0 + e["n"]; en_corte = float(np.median(v[max(0, f - 2):f + 4]))              # el final real del clip, con su margen (D-I8-22)
    r = {"clip": e["clip"], "glosa": e["glosa"], "fps": fps, "i0": i0, "n": e["n"], "corte": f, "toma": int(fin), "por": por, "toma_s": round((fin - i0) / fps, 2), "v_corte": round(en_corte, 2)}
    if (fin - f) / fps <= COLA: r["clase"] = "completo"; r["resto"] = 0.0; return r    # la toma se acaba ahí mismo: la mano ya baja o cambia la cámara
    corte = f; mueve = np.where(~quieta[corte:fin])[0]; r["resto"] = round(float(v[corte:fin].sum() / fps), 2)
    r["nuevo"] = None if not len(mueve) else round(parecido(q[corte:fin][mueve[0]:mueve[-1] + 1][:240], q[i0:corte]), 2)
    r["clase"] = "en movimiento" if en_corte >= QUIETA else "sin completar" if len(mueve) >= 3 and r["nuevo"] > IGUAL else "completo"
    if r["clase"] == "completo": return r
    if (fin - i0) / fps <= LARGA: r["hasta"], r["final"] = int(fin), por
    else:
        s = next((t for t in range(corte + k, min(fin, i0 + int(MAXIMO * fps))) if pausa(t)), None)
        if s is not None: r["hasta"], r["final"] = int(s), "pausa"
        elif (fin - i0) / fps <= MAXIMO: r["hasta"], r["final"] = int(fin), por
        else: r["hasta"], r["final"] = None, "sin pausa en 8 s"
    return r

if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("--json", required=True); A = ap.parse_args()
    S = json.load(open(PRIV / "lhts/index.json"))["senas"]
    with ProcessPoolExecutor(8) as ex: R = [r for r in ex.map(analizar, S, chunksize=16) if r]
    json.dump(R, open(A.json, "w"), indent=0)
    print("llegaron al tope", len(R))                                                # el reparto por clase no se imprime: --resumen
