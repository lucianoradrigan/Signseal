"""Lifeprint "Signs" (videos locales del usuario) → clips de seña para el avatar, SOLO de uso local.

Los videos son de Lifeprint / Dr. Bill Vicars (YouTube, todos los derechos reservados). Por decisión del usuario
(2026-12-19) son la referencia ("baseline") del diccionario; lo derivado (landmarks y clips) NO va a git ni a un
sitio público: queda en /mnt/datos/asl-datset/derived/lifeprint_signs/ y en apps/web/public/avatars/private/lifeprint/
(ignorado por git).

Uso: python tools/lifeprint/extraer.py [--workers 6] [--solo hair,see]
  1) elige un video por glosa (títulos de una sola glosa; las 205 del diccionario se cruzan por glosa y variantes)
  2) extrae landmarks con el mismo extractor de la app (MediaPipe Holistic, K=132) → derived/…/<id>.npy (reanudable)
  3) recorta el tramo con las manos arriba y escribe <glosa>.f16 + index.json
"""
import argparse, json, os, re, sys, urllib.request, ssl
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np

VID = Path("/mnt/datos/asl-datset/videos/Signs")
DER = Path("/mnt/datos/asl-datset/derived/lifeprint_signs")
WEB = Path(__file__).resolve().parents[2] / "apps/web/public/avatars/private/lifeprint"
sys.path.insert(0, "/home/seven/asl/scripts")

# cruces revisados a mano (título del video → glosa del diccionario) cuando la glosa no encabeza el título
MANUAL = {"rooms ⧸ ROOM+": "room", "CLOUDS, cloudy": "cloud", "GRAIN ⧸ cereal": "cereal", "handsome, PRETTY": "pretty",
          "person [non-initialized": "person", "BATHROOM THERE": None, "OUTSIDE single movement": "outside",
          "STAY-[version-1]": "stay", "CUT-off [cut": "cut", "HELICOPTER CL： 3-[version]": "helicopter",
          "DRINK – alcohol": None, "PAST NIGHT": None, "ASL shows": None}
# video preferido cuando hay varios (revisado en la comparación visual del 2026-12-19)
PREFER = {"eat": "EAT, (one movement", "hair": "HAIR, medium length-[1h-version]", "outside": "OUTSIDE single movement",
          "man": "MAN, male", "story": "STORY [version 01]", "snow": "SNOW [general version"}
# señas que solo aparecen dentro de una oración: (video, inicio s, fin s), revisado cuadro a cuadro
TRAMOS = {"name": ("cxaH9AKiS5U", 0.95, 1.85)}
# + los revisados de oraciones.py y a mano (derived/lifeprint_signs/tramos.json): {glosa: {video_id, t0, t1, origen}}
_tj = Path("/mnt/datos/asl-datset/derived/lifeprint_signs/tramos.json")
if _tj.exists(): TRAMOS.update({g: (e["video_id"], e["t0"], e["t1"]) for g, e in json.load(open(_tj)).items()})
MALO = re.compile(r"side view|older|legacy|archaic|joke|pun|exaggerated|depiction|classifier|fs-|fingerspell", re.I)

def titulo(f): return re.sub(r"^\d{8} - ", "", re.sub(r" \[[\w-]{11}\]\.mp4$", "", f))
def vid_id(f): m = re.search(r"\[([\w-]{11})\]\.mp4$", f); return m.group(1) if m else None

def glosa_de(t):
    """glosa principal si el título es una seña suelta (no una oración); None si no"""
    for k, g in MANUAL.items():
        if k in t: return g
    h = re.split(r"\s*[\(\[,：:]|\s-\s|\s–\s", t)[0].strip()
    h = re.sub(r"-\s*$", "", h)
    if not re.fullmatch(r"[A-Z][A-Z'\-]*", h) or len(h) < 2: return None
    h = re.sub(r"-(?:version|ver|v)?\d*$", "", h, flags=re.I)
    return h.lower().replace("-", " ")

def elegir(signs):
    dic = {}
    for s in signs:
        for g in [s["glosa"]] + s["variantes_de_glosa"]:
            dic.setdefault(re.sub(r"\d+$", "", g).lower().replace("_", " "), s)
    por = {}
    for f in sorted(os.listdir(VID)):
        if not f.endswith(".mp4") or not vid_id(f): continue   # descargas a medias (.fNNN.mp4) se saltan
        t = titulo(f); g = glosa_de(t)
        if not g: continue
        por.setdefault(g, []).append((bool(MALO.search(t)), len(t), f, t))
    out = []
    for g, c in sorted(por.items()):
        c.sort()
        if g in PREFER: c.sort(key=lambda x: PREFER[g] not in x[3])
        malo, _, f, t = c[0]
        ws = g.split()
        if (malo and g not in PREFER) or len(ws) > 3 or len(g.replace(" ", "")) < 3 or any(len(w) == 1 for w in ws) or len(set(ws)) < len(ws): continue   # solo juegos/variantes raras, o no es glosa
        s = dic.get(g)
        out.append({"glosa": g, "archivo": f, "titulo": t, "video_id": vid_id(f), "alternativas": len(c) - 1,
                    "sign_id": s["sign_id"] if s else None})
    vids = {vid_id(f): f for f in os.listdir(VID) if f.endswith(".mp4") and vid_id(f)}
    for g, (v, t0, t1) in TRAMOS.items():
        if v in vids:
            out = [e for e in out if e["glosa"] != g]
            s = dic.get(g)
            out.append({"glosa": g, "archivo": vids[v], "titulo": titulo(vids[v]), "video_id": v, "alternativas": 0,
                        "sign_id": s["sign_id"] if s else None, "tramo": [t0, t1]})
    return out

_ex = None
def _init():
    global _ex
    os.environ.setdefault("GLOG_minloglevel", "2")
    from pose_extractor import MediaPipeHolisticExtractor
    _ex = MediaPipeHolisticExtractor()

def _extraer(e):
    p = DER / f"{e['video_id']}.npy"
    if p.exists(): return e["video_id"], "ya"
    try:
        seq = _ex.extract_video(VID / e["archivo"])
        if seq.n_frames < 8:   # AV1/VP9 que OpenCV no decodifica: pasar a H.264 en /dev/shm
            import subprocess, tempfile
            with tempfile.NamedTemporaryFile(suffix=".mp4", dir="/dev/shm") as tmp:
                subprocess.run(["ffmpeg", "-v", "0", "-y", "-i", str(VID / e["archivo"]), "-c:v", "libx264", "-preset", "veryfast",
                                "-crf", "18", "-an", tmp.name], check=True)
                seq = _ex.extract_video(tmp.name)
        np.save(p, np.asarray(seq.landmarks, np.float16))
        json.dump({"fps": seq.fps, "w": seq.width, "h": seq.height}, open(p.with_suffix(".json"), "w"))
        return e["video_id"], "ok"
    except Exception as x:
        return e["video_id"], f"error {type(x).__name__}: {x}"

def recortar(a):
    """tramo con alguna muñeca por encima de 3/4 del camino hombros→caderas (más 4 frames de margen)"""
    P = 42
    sh = np.nanmean(a[:, [P + 11, P + 12], 1].astype(np.float32), 1); hp = np.nanmean(a[:, [P + 23, P + 24], 1].astype(np.float32), 1)
    lim = np.nanmedian(sh) + 0.72 * (np.nanmedian(hp) - np.nanmedian(sh))
    wy = np.nanmin(a[:, [P + 15, P + 16], 1].astype(np.float32), 1)
    hand = np.isfinite(a[:, 0:42, 0].astype(np.float32)).any(1)
    act = np.where((wy < lim) | hand)[0]
    if len(act) < 5: return 0, len(a)
    return max(0, act[0] - 4), min(len(a), act[-1] + 5)

def reposo(a):
    """brazo sin mano detectada y muñeca abajo (o fuera de cuadro): sin muñeca de pose → el solver lo deja en reposo.
    En los videos de Lifeprint el cuadro corta a la cintura y MediaPipe inventa el brazo de abajo (salía hacia el costado)."""
    P = 42
    sh = np.nanmedian(a[:, [P + 11, P + 12], 1]); hp = np.nanmedian(a[:, [P + 23, P + 24], 1])
    lim = sh + 0.62 * (hp - sh)
    for h0, pw, pe in ((0, 15, 13), (21, 16, 14)):
        sin_mano = ~np.isfinite(a[:, h0, 0])
        abajo = ~(a[:, P + pw, 1] < min(lim, 0.95))
        m = sin_mano & abajo
        a[m, P + pw] = np.nan; a[m, P + pe] = np.nan
    return a

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--workers", type=int, default=6); ap.add_argument("--solo", default="")
    A = ap.parse_args()
    ctx = ssl.create_default_context(); ctx.check_hostname = False; ctx.verify_mode = ssl.CERT_NONE
    signs = json.load(urllib.request.urlopen("https://localhost/api/v1/signs", context=ctx))["senas"]
    E = elegir(signs)
    if A.solo: E = [e for e in E if e["glosa"] in A.solo.split(",")]
    DER.mkdir(parents=True, exist_ok=True); WEB.mkdir(parents=True, exist_ok=True)
    print("glosas", len(E), "del diccionario", sum(1 for e in E if e["sign_id"]), "nuevas", sum(1 for e in E if not e["sign_id"]))
    with ProcessPoolExecutor(A.workers, initializer=_init) as ex:
        for i, (v, st) in enumerate(ex.map(_extraer, E)):
            if st != "ya" and (i % 25 == 0 or st.startswith("error")): print(i, v, st, flush=True)
    idx = []
    for e in E:
        p = DER / f"{e['video_id']}.npy"
        if not p.exists(): continue
        a = np.load(p); m = json.load(open(p.with_suffix(".json")))
        if e.get("tramo"):
            fps = float(m["fps"] or 30); i0, i1 = int(e["tramo"][0] * fps), int(e["tramo"][1] * fps) + 1
        else: i0, i1 = recortar(a)
        a = reposo(a[i0:i1].astype(np.float32))
        if len(a) < 8: continue
        nombre = re.sub(r"[^a-z0-9]+", "_", e["glosa"]).strip("_") + ".f16"
        np.asarray(a, np.float16).tofile(WEB / nombre)
        fps_ = float(m["fps"] or 30)
        idx.append({**e, "file": f"lifeprint/{nombre}", "n": int(len(a)), "fps": fps_, "aspect": m["w"] / m["h"],
                    "t0": round(i0 / fps_, 3), "t1": round(i1 / fps_, 3)})
    json.dump({"fuente": "Lifeprint / Dr. Bill Vicars, canal 'Signs' (videos locales; derechos reservados): solo uso local",
               "extractor": "MediaPipe Holistic (pose_extractor de la app), K=132", "senas": idx},
              open(WEB / "index.json", "w"), ensure_ascii=False, indent=1)
    print("clips", len(idx), "→", WEB / "index.json")

if __name__ == "__main__":
    main()
