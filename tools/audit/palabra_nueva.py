"""Prepara clips candidatos para una palabra que no tiene (T10, THANK YOU) desde videos que ya están en esta máquina. SOLO uso local:
escribe en apps/web/public/avatars/private/i8/palabras/, que git ignora. No activa nada; se miden con `cargador.mjs candidatos.ts`.
Mismo camino que los demás clips: Holistic (Lifeprint) o los landmarks ya extraídos del video largo (Learn How to Sign y, en los números, AASD), refinado de manos y reposo().
Uso: /home/seven/asl/.venv/bin/python -I tools/audit/palabra_nueva.py <salida.json> <glosa> <sign_id, o - si no está en el diccionario> <lifeprint:ID[@inicio_s-fin_s] | lhts:CLIP@inicio_s[-fin_s] | aasd:CLIP@inicio_s-fin_s | deafining:CLIP@inicio_s-fin_s> …
En Lifeprint el tramo solo hace falta si la seña está dentro de una oración (HOW, N06); sin él se recorta donde se levantan las manos."""
import json, os, re, subprocess, sys, tempfile
from pathlib import Path
RAIZ = Path(__file__).resolve().parents[2]; SAL = RAIZ / "apps/web/public/avatars/private/i8/palabras"; DER = Path("/mnt/datos/asl-datset/derived"); LH = DER / "learnhowtosign"
LARGOS = {"lhts": (LH / "landmarks", LH / "clips"), "aasd": (DER / "numeros/landmarks", DER / "numeros/video"), "deafining": (DER / "preguntas_wh/landmarks", DER / "preguntas_wh/video")}        # puntos y videos de donde sale un tramo (aasd: N07, D-PN-18; deafining: D-WH-01)
VID = Path("/mnt/datos/asl-datset/videos/Signs"); TMP = Path(os.environ.get("TRABAJO_T10", tempfile.gettempdir() + "/t10")) / "nueva"
P = 42

def main():
    sal, glosa, sid, *que = sys.argv[1:]
    subprocess.run(["git", "-C", str(RAIZ), "check-ignore", "-q", str(SAL / "x.f16")], check=True)
    (SAL / "ref").mkdir(parents=True, exist_ok=True); (TMP / "x").mkdir(parents=True, exist_ok=True); os.environ["REF_OUT"] = str(TMP); os.environ.setdefault("GLOG_minloglevel", "2")
    sys.path[:0] = [str(DER / "refinado_manos/scripts"), str(RAIZ / "tools/lifeprint"), "/home/seven/asl/scripts"]
    import numpy as np, refinar
    from extraer import recortar, reposo
    refinar._init(); out = []; ex = None
    for q in que:
        fuente, resto = q.split(":", 1)
        if fuente == "lifeprint":
            resto, _, tramo = resto.partition("@"); video = next(f for f in VID.iterdir() if f.name.endswith(f"[{resto}].mp4")); npy = TMP / f"{resto}.npy"; vid = resto; tit = re.sub(r"^\d{8} - ", "", re.sub(r" \[[\w-]{11}\]\.mp4$", "", video.name))
            h264 = TMP / f"{resto}.mp4"                                                    # OpenCV no lee AV1: se pasa a H.264 fuera del repositorio
            if not h264.exists(): subprocess.run([refinar.FF, "-v", "error", "-y", "-i", str(video), "-c:v", "libx264", "-preset", "veryfast", "-crf", "16", "-an", str(h264)], check=True)
            if not npy.exists():
                if ex is None:
                    from pose_extractor import MediaPipeHolisticExtractor
                    ex = MediaPipeHolisticExtractor()
                s = ex.extract_video(h264); np.save(npy, np.asarray(s.landmarks, np.float16)); json.dump({"fps": s.fps, "w": s.width, "h": s.height}, open(npy.with_suffix(".json"), "w"))
            a = np.load(npy).astype(np.float32); m = json.load(open(npy.with_suffix(".json"))); fps = float(m["fps"] or 30); i0, i1 = (int(round(float(x) * fps)) for x in tramo.split("-")) if tramo else map(int, recortar(a)); archivo, clave = str(h264), f"nueva_{resto}" + (f"_{i0}" if tramo else "")
        else:
            clip, t = resto.split("@"); pts, vids = LARGOS[fuente]; a = np.load(pts / f"{clip}.npy").astype(np.float32); m = json.load(open(pts / f"{clip}.json")); fps = float(m["fps"] or 30)
            t0, _, t1 = t.partition("-"); i0 = int(round(float(t0) * fps)); c = np.nanmean(a[:, [P + 11, P + 12], :2], 1); s = np.linalg.norm(np.diff(c, axis=0), axis=1)
            corte = np.where(np.nan_to_num(s, nan=9) > 0.06)[0] + 1; corte = corte[corte > i0 + int(0.8 * fps)]    # fin de la toma: salto de los hombros, como en cortes.py
            i1 = min(int(corte[0]) if len(corte) else len(a), int(round(float(t1) * fps)) if t1 else len(a), i0 + int(6 * fps)); archivo, clave, npy, vid, tit = str(vids / f"{clip}.mp4"), f"nueva_{clip}_{i0}", pts / f"{clip}.npy", clip[:11], glosa
        r = refinar.tarea({"clave": clave, "video": archivo, "i0": i0, "n": i1 - i0, "fps": fps, "npy": str(npy), "glosa": glosa}, "x")
        if r[1].startswith("error"): print(q, r[1]); continue
        z = np.load(TMP / "x" / f"{clave}.npy"); A = np.load(npy)[i0:i0 + len(z)]                                  # A: la detección original, primera del banco
        np.save(SAL / "ref" / f"{clave}.npy", z); np.save(SAL / "ref" / f"{clave}.holistic.npy", A.astype(np.float16))
        z = z.astype(np.float32)
        if fuente == "aasd":                                                               # una mano en todo el video y el cuadro corta a la cintura: el otro brazo cuelga y MediaPipe lo supone a ratos en el borde
            for h0, pw, pe in ((0, 15, 13), (21, 16, 14)):
                if not np.isfinite(z[:, h0, 0]).any(): z[:, [P + pw, P + pe]] = np.nan
        np.asarray(reposo(z), np.float16).tofile(SAL / f"{clave}.f16")
        out.append({"glosa": glosa, "origen": q, "clip": vid if fuente == "lifeprint" else clip, "file": f"i8/palabras/{clave}.f16", "n": len(z), "fps": fps, "aspect": m["w"] / m["h"], "i0": i0, "sign_id": None if sid == "-" else sid, "titulo": tit, "video_id": vid, "fuente": fuente,
                    "archivo": str(video) if fuente == "lifeprint" else archivo, "t0": round(i0 / fps, 3), "t1": round((i0 + len(z)) / fps, 3)})
        print(q, "cuadros", i0, i1, "de", len(a), "fps", round(fps, 2))
    json.dump({"fuente": "Lifeprint, Learn How to Sign, AASD y DEAFining ASL (derechos reservados): solo uso local", "senas": out}, open(SAL / sal, "w"), indent=0)
if __name__ == "__main__": main()
