"""Qué brazo va delante en cada cruce, según SAM 3D Body (D-I8-84). Solo prepara datos, en esta máquina: ni los videos ni lo que sale de ellos van a git o a la red. Nada del modelo entra en los avatares.

  /mnt/datos/herramientas_avatares/sam3dbody/env/bin/python tools/audit/orden_sam.py <entradas.json> <salida.json> [palabra,palabra] [--parte 0/2] [--ver carpeta] | --probar

Mismas zonas y misma salida que orden_video.py (A, la mano izquierda con el brazo derecho; B, la derecha con el izquierdo), pero la cercanía va en metros: + el izquierdo delante, − el derecho.
Los pesos piden aceptar la licencia en Hugging Face con la cuenta de la persona; se esperan en sam3dbody/pesos/ (model.ckpt, model_config.yaml, assets/mhr_model.pt).
"""
import json
import sys
import time
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from orden_video import leer, linea  # noqa: E402

H = Path("/mnt/datos/herramientas_avatares/sam3dbody"); ALTO, CUADROS = 512, 10
PUNTOS = ("shoulder", "elbow", "wrist", "middle-finger-third-joint", "middle-finger4")


def zonas(K2, K3, idx):
    """por zona, cercanía (−z, en metros) del brazo izquierdo y del derecho donde más se acercan en la imagen; None si ahí no se cruzan"""
    Q = {}
    for s in ("left", "right"): X, L = linea(list(K2[idx[s]])); Z, _ = linea(list(K3[idx[s]])); Q[s] = X, L, -Z[:, 2]
    (Xl, Ll, zl), (Xr, Lr, zr) = Q["left"], Q["right"]; R = 0.13 * np.linalg.norm(K2[idx["left"][0]] - K2[idx["right"][0]]); d0 = np.linalg.norm(Xl[:, None] - Xr[None], axis=2); S = []
    for z in (0, 1):
        m = ((Ll[:, None] > Lr[None]) if z == 0 else (Ll[:, None] <= Lr[None])) & (np.maximum(Ll[:, None], Lr[None]) > 0.5) & (np.minimum(Ll[:, None], Lr[None]) > -0.6); d = np.where(m, d0, 1e9); i, j = np.unravel_index(d.argmin(), d.shape)
        S.append([round(float(zl[i]), 4), round(float(zr[j]), 4), 0.0] if d[i, j] < R else None)
    return S


def probar():
    """una equis con el brazo izquierdo 5 cm por delante, la misma al revés, y los brazos abiertos"""
    idx = {"left": np.arange(5), "right": np.arange(5, 10)}
    def pose(dl, dr, cruza=True):
        k = 1 if cruza else -1; I = np.array([[.2, 0, 2], [.25, .3, 1.9], [-.1 * k + (.4 if not cruza else 0), .15, 1.7 + dl], [-.15 * k + (.4 if not cruza else 0), .1, 1.7 + dl], [-.2 * k + (.4 if not cruza else 0), .05, 1.7 + dl]]); D = I * [-1, 1, 1]; D[2:, 2] += dr - dl; return np.concatenate([I, D])
    for (dl, dr, c), signo in (((-.05, 0, True), 1), ((0, -.05, True), -1), ((0, 0, False), None)):
        K3 = pose(dl, dr, c); S = zonas(K3[:, :2] / K3[:, 2:] * 800, K3, idx); v = [None if s is None else int(np.sign(round(s[0] - s[1], 3))) for s in S]; print(v)
        assert (v == [None, None]) if signo is None else all(x == signo for x in v if x is not None) and any(x is not None for x in v), (v, signo)
    print("autoprueba bien")


def main():
    if "--probar" in sys.argv: return probar()
    import contextlib
    import io

    import torch
    sys.path.insert(0, str(H / "repo")); from sam_3d_body import SAM3DBodyEstimator, load_sam_3d_body; from sam_3d_body.metadata.mhr70 import pose_info
    nombre = {v["name"].replace("_", "-"): int(k) for k, v in pose_info["keypoint_info"].items()}; busca = lambda s, p: nombre[f"{s}-{p}"]
    op = lambda k: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else None; args = [a for k, a in enumerate(sys.argv[1:], 1) if not a.startswith("--") and not sys.argv[k - 1].startswith("--")]
    E = json.load(open(args[0])); sal = Path(args[1]); ver = op("--ver"); idx = {s: np.array([busca(s, p) for p in PUNTOS]) for s in ("left", "right")}
    if len(args) > 2: E = [e for e in E if e["glosa"] in args[2].replace("_", " ").split(",")]
    if op("--parte"): i, n = map(int, op("--parte").split("/")); E = E[i::n]
    m, cfg = load_sam_3d_body(str(H / "pesos/model.ckpt"), device="cuda", mhr_path=str(H / "pesos/assets/mhr_model.pt")); est = SAM3DBodyEstimator(m, cfg); R = {}; t0 = time.time(); N = 0
    for e in E:
        a, b = max(0, min(t[0] for t in e["tramos"]) - 3), min(e["n"] - 1, max(t[1] for t in e["tramos"]) + 3); F = leer(e["video"], e["t0"], e["fps"], e["n"], a, b, ALTO)
        if len(F) < 2: print("sin cuadros", e["glosa"]); continue
        I = np.unique(np.linspace(0, len(F) - 1, min(CUADROS, len(F))).astype(int)); S = [[None, None] for _ in F]; fila = []
        for t in I:
            with contextlib.redirect_stdout(io.StringIO()): o = est.process_one_image(F[t].copy(), bboxes=np.array([[0, 0, F.shape[2], F.shape[1]]], np.float32), inference_type="full" if ver else "body")
            if not o: continue
            K2, K3 = o[0]["pred_keypoints_2d"][:, :2], o[0]["pred_keypoints_3d"] + o[0]["pred_cam_t"]; S[t] = zonas(K2, K3, idx); N += 1
            if ver:
                import cv2
                q = F[t].copy()
                for s, col in (("left", (255, 160, 0)), ("right", (0, 220, 255))): cv2.polylines(q, [K2[idx[s]].astype(np.int32)], False, col, 3)
                cv2.putText(q, " ".join("-" if x is None else f"{(x[0] - x[1]) * 100:+.0f}cm" for x in S[t]), (6, 24), 0, .7, (255, 0, 0), 2); fila.append(q)
        R[e["clave"]] = {"glosa": e["glosa"], "a": a, "paso": 2, "n": e["n"], "tramos": e["tramos"], "z": S}
        if ver:
            Path(ver).mkdir(parents=True, exist_ok=True); cv2.imwrite(f"{ver}/{e['glosa'].replace(' ', '_')}.jpg", np.hstack(fila)[:, :, ::-1])
        sal.write_text(json.dumps(R))
    print(len(R), "clips", N, "cuadros", round(time.time() - t0), "s")


if __name__ == "__main__": main()
