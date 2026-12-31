"""Piloto de Sentences: captura oraciones enteras y señas candidatas de videos que ya están en esta máquina. SOLO uso local: los clips van a
apps/web/public/avatars/private/sentences/, que git ignora, y los videos cortados y los puntos, a derived/oraciones_piloto/. No activa nada.
Copia del camino de palabra_nueva.py (Holistic, refinado de manos y reposo()) para un tramo cualquiera de un video largo: ahí solo se puede
partir de clips ya cortados. `neutro` guarda además la cara en reposo de la misma toma, para medir las cejas contra ella.
`espejo`: quien seña usa la izquierda como mano principal; el video se da vuelta para que el avatar la haga con la derecha.
Uso: /home/seven/asl/.venv/bin/python -I tools/audit/oracion.py [id …]   # sin id, todas; las que ya están no se rehacen (--rehacer)"""
import glob, json, os, subprocess, sys
from pathlib import Path
RAIZ = Path(__file__).resolve().parents[2]; SAL = RAIZ / "apps/web/public/avatars/private/sentences"; DATOS = Path("/mnt/datos/asl-datset"); DER = DATOS / "derived"; TMP = DER / "oraciones_piloto"

IA = DATOS / "referencias_abiertas/asl_dictionary"   # The ASL Dictionary, Internet Archive: dominio público, un archivo por seña

def video(v):
    if (IA / f"{v}.mp4").exists(): return str(IA / f"{v}.mp4")
    f = glob.glob(f"{DATOS}/referencias/learnhowtosign/videos/*_{v}.mp4") or glob.glob(f"{DATOS}/videos/Signs/*[[]{glob.escape(v)}[]].mp4")
    if len(f) != 1: raise SystemExit(f"{v}: {len(f)} videos")
    return f[0]
def main():
    rehacer = "--rehacer" in sys.argv; pide = {a for a in sys.argv[1:] if not a.startswith("--")}
    subprocess.run(["git", "-C", str(RAIZ), "check-ignore", "-q", str(SAL / "x.f16")], check=True)
    SAL.mkdir(parents=True, exist_ok=True); (TMP / "x").mkdir(parents=True, exist_ok=True); os.environ["REF_OUT"] = str(TMP); os.environ.setdefault("GLOG_minloglevel", "2")
    sys.path[:0] = [str(DER / "refinado_manos/scripts"), str(RAIZ / "tools/lifeprint"), "/home/seven/asl/scripts"]
    import numpy as np, refinar
    from extraer import reposo
    refinar._init(); ex = None; P = 42; lista = json.load(open(RAIZ / "tools/audit/oraciones_piloto.json"))["tomas"]
    def puntos(clave, v, t0, t1, espejo=False):
        nonlocal ex
        mp4, npy = TMP / f"{clave}.mp4", TMP / f"{clave}.npy"
        if rehacer or not npy.exists():
            subprocess.run([refinar.FF, "-v", "error", "-y", "-ss", str(t0), "-t", str(round(t1 - t0, 3)), "-i", video(v), "-vf", "scale=1280:720" + (",hflip" if espejo else ""), "-c:v", "libx264", "-preset", "veryfast", "-crf", "14", "-an", str(mp4)], check=True)
            from pose_extractor import MediaPipeHolisticExtractor
            ex = MediaPipeHolisticExtractor()                      # uno por toma: conserva estado entre videos
            s = ex.extract_video(mp4); np.save(npy, np.asarray(s.landmarks, np.float16)); json.dump({"fps": s.fps, "w": s.width, "h": s.height}, open(npy.with_suffix(".json"), "w"))
        return mp4, npy, np.load(npy).astype(np.float32), json.load(open(npy.with_suffix(".json")))
    for t in lista:
        if pide and t["id"] not in pide: continue
        mp4, npy, a, m = puntos(t["id"], t["video"], t["t0"], t["t1"], t.get("espejo", False)); fps = float(m["fps"] or 30); z = TMP / "x" / f"{t['id']}.npy"
        if rehacer: z.unlink(missing_ok=True)      # refinar.tarea no rehace lo que ya está
        if rehacer or not z.exists():
            r = refinar.tarea({"clave": t["id"], "video": str(mp4), "i0": 0, "n": len(a), "fps": fps, "npy": str(npy), "glosa": t["glosa"]}, "x")
            if r[1].startswith("error"): raise SystemExit(f"{t['id']}: {r[1]}")
        np.asarray(reposo(np.load(z).astype(np.float32)), np.float16).tofile(SAL / f"{t['id']}.f16")
        if t.get("neutro"): np.asarray(puntos(f"{t['id']}_neutro", t["video"], *t["neutro"])[2], np.float16).tofile(SAL / f"{t['id']}_neutro.f16")
        manos = [float(np.isfinite(a[:, h, 0]).mean().round(2)) for h in (0, 21)]
        print(t["id"], len(a), "cuadros,", round(fps, 2), "fps; manos vistas (izq, der):", manos, flush=True)
    idx = [{"id": t["id"], "tipo": t["tipo"], "glosa": t["glosa"], "file": f"sentences/{t['id']}.f16", **({"neutro": f"sentences/{t['id']}_neutro.f16"} if t.get("neutro") else {}), "n": len(np.load(TMP / f"{t['id']}.npy", mmap_mode="r")),
            "fps": float(json.load(open(TMP / f"{t['id']}.json"))["fps"] or 30), "aspect": 16 / 9, "video_id": t["video"], "t0": t["t0"], "t1": t["t1"], **{k: t[k] for k in ("steps", "cut", "folds", "joined") if k in t}} for t in lista if (SAL / f"{t['id']}.f16").exists()]
    json.dump({"fuente": "Learn How to Sign y Lifeprint (derechos reservados) y The ASL Dictionary (dominio público): solo uso local", "tomas": idx}, open(SAL / "index.json", "w"), indent=0, ensure_ascii=False)
if __name__ == "__main__": main()
