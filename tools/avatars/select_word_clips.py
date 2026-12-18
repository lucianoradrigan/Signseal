#!/usr/bin/env python
"""
I4 F3 — elección del clip de origen de cada palabra (solo asl-signs y PopSign, CC BY 4.0; nunca ASL Citizen, WLASL ni
otros no distribuibles, ni siquiera para elegir). Solo split "train" (las reservas de prueba no se tocan).
Por palabra: candidatos con keep, 15–90 frames, los 30 de mejor quality_score → DTW de la trayectoria de las muñecas
(pose, normalizada por los hombros) → orden por centralidad (medoide primero) → el primero que M2 reconoce en top-1
(si ninguno, el de mejor rango en top-5). Salida: tools/avatars/out/words/<sign>.f32 [T,132,4] + clips_origen.json.
Uso: select_word_clips.py [--k 30]
"""
import argparse
import json
import os
import sys
from pathlib import Path

import numpy as np
import pandas as pd

SCRIPTS = Path(os.environ.get("ASL_REPO", "/home/seven/asl")) / "scripts"
sys.path.insert(0, str(SCRIPTS))
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "parity"))
from data_root import DATA_ROOT  # noqa: E402
import landmarks_io as lio  # noqa: E402
from eval import m2_features  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
PKG = Path(os.environ.get("SIGNSEAL_MODELS_DIR", DATA_ROOT / "release" / "modelos-v1.0.1"))
OUT = ROOT / "tools/avatars/out/words"
MAN = DATA_ROOT / "manifests"
ALLOWED = {"asl_signs": "Google asl-signs (Kaggle GISLR) — CC BY 4.0", "popsign_v1_0": "PopSign ASL v1.0 — CC BY 4.0"}
# palabra pedida → glosa del léxico de 205 (sustituciones registradas en D-I4-08)
WORDS = [("hello", "hello"), ("thank you", "thank you"), ("please", "please"), ("yes", "yes"), ("no", "no"),
         ("mom", "mother"), ("dad", "father"), ("love", "happy"), ("eat", "eat"), ("drink", "drink")]


def wrists(arr):
    """trayectoria (T, 4): muñecas de la pose (MediaPipe 15, 16) relativas al centro de hombros / ancho de hombros"""
    P = arr[:, 42:67, :2].astype(np.float64)
    sh = (P[:, 11] + P[:, 12]) / 2
    w = np.nanmedian(np.linalg.norm(P[:, 11] - P[:, 12], axis=-1))
    tr = np.concatenate([(P[:, 15] - sh) / w, (P[:, 16] - sh) / w], axis=1)
    m = ~np.isnan(tr).any(1)
    return tr[m] if m.sum() >= 5 else None


def dtw(a, b):
    n, m = len(a), len(b)
    D = np.full((n + 1, m + 1), np.inf)
    D[0, 0] = 0
    C = np.linalg.norm(a[:, None] - b[None], axis=-1)
    for i in range(1, n + 1):
        for j in range(1, m + 1):
            D[i, j] = C[i - 1, j - 1] + min(D[i - 1, j], D[i, j - 1], D[i - 1, j - 1])
    return D[n, m] / (n + m)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--k", type=int, default=30)
    a = ap.parse_args()
    import onnxruntime as ort
    man = json.loads((PKG / "manifest.json").read_text())
    W = man["modelos"]["m2_palabras_v4"]["classes"]
    s2 = ort.InferenceSession(str(PKG / "modelos" / "m2_palabras_v4.onnx"), providers=["CPUExecutionProvider"])
    lex = {s["glosa"]: s for s in json.loads((PKG / "datos" / "lexico.json").read_text())["senas"]}
    sg = pd.read_parquet(MAN / "signs.parquet", columns=["sample_id", "dataset", "sign_id", "keep", "signer_id", "license", "distributable"])
    sp = pd.read_parquet(MAN / "v4" / "splits_702010.parquet", columns=["sample_id", "split"])
    li = pd.read_parquet(MAN / "landmarks_index.parquet").drop_duplicates("sample_id", keep="last").set_index("sample_id")
    cand_all = sg[sg.dataset.isin(list(ALLOWED)) & sg.keep].merge(sp, on="sample_id")
    cand_all = cand_all[cand_all.split == "train"]
    cand_all["q"] = cand_all.sample_id.map(li.quality_score)
    cand_all["n"] = cand_all.sample_id.map(li.n_frames)
    OUT.mkdir(parents=True, exist_ok=True)
    rows = []
    for asked, gl in WORDS:
        sid = lex[gl]["sign_id"]
        tgt = sid if sid in W else gl
        t = W.index(tgt) if tgt in W else -1
        c = cand_all[(cand_all.sign_id == sid) & cand_all.n.between(15, 90)].sort_values(["q", "sample_id"], ascending=[False, True]).head(a.k)
        arrs, ids = [], []
        for r in c.itertuples():
            try:
                arr, meta = lio.load_with_meta(r.sample_id)
            except Exception:
                continue
            tr = wrists(np.asarray(arr, np.float32))
            if tr is None:
                continue
            arrs.append((np.asarray(arr, np.float32), tr, r))
        n = len(arrs)
        M = np.zeros((n, n))
        for i in range(n):
            for j in range(i + 1, n):
                M[i, j] = M[j, i] = dtw(arrs[i][1], arrs[j][1])
        order = np.argsort(M.sum(1)) if n else []
        best, tried = None, []
        for rank_c, i in enumerate(order[:12]):
            arr, _, r = arrs[i]
            v = {"fps": 30, "width": None, "height": None, "source": r.dataset}
            x, valid = m2_features(arr, v, "right")
            p = s2.run(["probs"], {"features": x, "valid": valid})[0][0]
            o = np.argsort(-p)
            rk = int(np.where(o == t)[0][0]) + 1 if t >= 0 else None
            tried.append({"sample_id": r.sample_id, "centralidad": rank_c + 1, "m2_rank": rk, "m2_top1": W[int(o[0])], "q": float(r.q)})
            if rk == 1:
                best = (arr, r, rk, rank_c + 1)
                break
            if rk is not None and rk <= 5 and (best is None or rk < best[2]):
                best = (arr, r, rk, rank_c + 1)
        row = {"pedida": asked, "glosa": gl, "sign_id": sid, "en_m2": t >= 0, "candidatos": n,
               "datasets_candidatos": sorted(set(x[2].dataset for x in arrs)), "probados": tried}
        if best:
            arr, r, rk, cen = best
            f = OUT / f"{sid.replace(':', '_')}.f32"
            arr.astype(np.float32).tofile(f)
            row.update({"sample_id": r.sample_id, "dataset": r.dataset, "licencia": ALLOWED[r.dataset], "signer_id": r.signer_id,
                        "quality_score": float(r.q), "frames": int(len(arr)), "m2_rank": rk, "centralidad_dtw": cen, "archivo": str(f.relative_to(ROOT))})
        rows.append(row)
        print(asked, gl, sid, "cand", n, "→", row.get("sample_id"), "M2 rank", row.get("m2_rank"), "centralidad", row.get("centralidad_dtw"), flush=True)
    (OUT / "clips_origen.json").write_text(json.dumps(rows, indent=1, ensure_ascii=False))


if __name__ == "__main__":
    main()
