"""Vuelve a extraer, completos, los clips que `cortes.py` da por cortados (T10, D-I8-21 a D-I8-23). SOLO uso local: lo que escribe
sale de videos con derechos reservados y queda en apps/web/public/avatars/private/i8/palabras/, que git ignora. No toca los clips
actuales ni activa nada: eso lo hace `tools/audit/cargador.mjs palabras_i8.ts`.

Mismo inicio que el clip actual, final nuevo, el mismo refinado de manos (refinar.py) y la misma variante que ese clip tenía elegida.
Escribe <clip>.f16 (lo que carga la app), ref/<clip>.npy (segunda detección, para el banco) e indice.json.
Uso: /home/seven/asl/.venv/bin/python -I tools/audit/rehacer_cortados.py tools/audit/out/t10/cortes.json [--workers 4]"""
import argparse, json, os, subprocess, sys, tempfile
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]; SAL = RAIZ / "apps/web/public/avatars/private/i8/palabras"
DER = Path("/mnt/datos/asl-datset/derived"); LH = DER / "learnhowtosign"

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("cortes"); ap.add_argument("--workers", type=int, default=4); A = ap.parse_args()
    subprocess.run(["git", "-C", str(RAIZ), "check-ignore", "-q", str(SAL / "x.f16")], check=True)   # si git no lo ignora, no se escribe
    (SAL / "ref").mkdir(parents=True, exist_ok=True)
    tmp = Path(os.environ.get("TRABAJO_T10", tempfile.gettempdir() + "/t10/refinado")); (tmp / "lhts").mkdir(parents=True, exist_ok=True)
    os.environ["REF_OUT"] = str(tmp)
    sys.path[:0] = [str(DER / "refinado_manos/scripts"), str(RAIZ / "tools/lifeprint")]
    import numpy as np, refinar
    from extraer import reposo
    idx = {e["clip"]: e for e in json.load(open(RAIZ / "apps/web/public/avatars/private/lhts/index.json"))["senas"]}
    ele = json.load(open(DER / "refinado_manos/eleccion_lhts.json"))
    C = [c for c in json.load(open(A.cortes)) if c["clase"] != "completo" and c.get("hasta")]
    T = [{"clave": c["clip"], "video": str(LH / "clips" / f"{c['clip']}.mp4"), "i0": c["i0"], "n": c["hasta"] - c["i0"], "fps": c["fps"],
          "npy": str(LH / "landmarks" / f"{c['clip']}.npy"), "glosa": c["glosa"]} for c in C]
    malos = []
    with ProcessPoolExecutor(A.workers, initializer=refinar._init) as ex:
        for i, (c, st, _) in enumerate(ex.map(refinar.tarea, T, ["lhts"] * len(T), chunksize=2)):
            if st.startswith("error"): malos.append(c); print(c, st, flush=True)
            if i % 50 == 0: print(i, "de", len(T), flush=True)
    out = []
    for c in C:
        k = c["clip"]; ref = tmp / "lhts" / f"{k}.npy"
        if not ref.exists(): continue
        z = np.load(ref); v = ele[k]
        a = {"zmundo": lambda: z, "sinz": lambda: np.load(tmp / "lhts" / f"{k}.sinz.npy"),
             "orig": lambda: np.load(LH / "landmarks" / f"{k}.npy")[c["i0"]: c["i0"] + len(z)]}[v]().astype(np.float32)
        np.save(SAL / "ref" / f"{k}.npy", z); np.asarray(reposo(a.copy()), np.float16).tofile(SAL / f"{k}.f16")
        e = idx[k]; n = len(a)
        out.append({"glosa": e["glosa"], "clip": k, "file": f"i8/palabras/{k}.f16", "n": n, "fps": e["fps"], "aspect": e["aspect"], "i0": c["i0"],
                    "variante": v, "clase": c["clase"], "final": c["final"], "n_antes": e["n"], "video_id": e["video_id"], "t0": e["t0"], "t1": round(e["t0"] + n / e["fps"], 2)})
    json.dump({"fuente": "Learn How to Sign (derechos reservados): solo uso local", "senas": out}, open(SAL / "indice.json", "w"), indent=0)
    print("rehechos", len(out), "de", len(C), "| con error", malos)

if __name__ == "__main__": main()
