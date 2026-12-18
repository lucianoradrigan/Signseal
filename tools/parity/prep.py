#!/usr/bin/env python
"""
Paridad del extractor (b)/(c) — preparación. Decodifica cada vídeo UNA vez con el código del entrenamiento (OpenCV;
`pose_extractor._resize` ≤ 960 px para Holistic), guarda los frames PNG (sin pérdida) en un directorio TEMPORAL y corre
MediaPipe Python (c) sobre esos mismos frames. El navegador (b) recibe exactamente esos píxeles (`run.mjs`).

No escribe nada en asl-datset/. Los frames (con personas) van a --frames, que el llamador borra al terminar (ci.sh).
Uso (con el .venv del repo de scripts):
  python tools/parity/prep.py --frames <tmp> [--list <videos_ci_distribuibles.json>] [--video <ruta.webm> --task holistic]
"""
import argparse
import hashlib
import json
import os
import sys
import tarfile
import tempfile
import zipfile
from pathlib import Path

os.environ.setdefault("GLOG_minloglevel", "2")
import cv2  # noqa: E402
import numpy as np  # noqa: E402

SCRIPTS = Path(os.environ.get("ASL_REPO", "/home/seven/asl")) / "scripts"
sys.path.insert(0, str(SCRIPTS))
from data_root import DATA_ROOT, XODEC_DATA  # noqa: E402
from pose_extractor import MediaPipeHolisticExtractor, _resize  # noqa: E402

HERE = Path(__file__).resolve().parent
PKG = Path(os.environ.get("SIGNSEAL_MODELS_DIR", DATA_ROOT / "release" / "modelos-v1.0.1"))


def read_bytes(path: str, root: Path) -> bytes:
    if "::" not in path:
        p = Path(path)
        return (p if p.is_absolute() else root / p).read_bytes()
    arch, member = path.split("::", 1)
    a = Path(arch) if Path(arch).is_absolute() else root / arch
    if a.suffix == ".zip":
        with zipfile.ZipFile(a) as z:
            return z.read(member)
    with tarfile.open(a) as t:
        return t.extractfile(member).read()


def decode(data: bytes, suffix: str, resize: bool):
    with tempfile.NamedTemporaryFile(suffix=suffix, dir="/dev/shm" if Path("/dev/shm").exists() else None) as f:
        f.write(data)
        f.flush()
        cap = cv2.VideoCapture(f.name)
        fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
        frames, ts, last, t = [], [], -1, 0
        while True:
            ok, fr = cap.read()
            if not ok:
                break
            if resize:
                s = int(max(int(cap.get(cv2.CAP_PROP_POS_MSEC)), last + 1))
                fr = _resize(fr)
            else:
                s = int(t * 1000 / fps)
            last = s
            t += 1
            frames.append(fr)
            ts.append(s)
        cap.release()
    return frames, ts, float(fps)


def python_hand(frames, ts):
    import mediapipe as mp
    from mediapipe.tasks.python import BaseOptions, vision
    opts = vision.HandLandmarkerOptions(base_options=BaseOptions(model_asset_path=str(PKG / "extractor" / "hand_landmarker.task")),
                                        running_mode=vision.RunningMode.VIDEO, num_hands=1)
    out = []
    with vision.HandLandmarker.create_from_options(opts) as lm:
        for fr, s in zip(frames, ts):
            res = lm.detect_for_video(mp.Image(image_format=mp.ImageFormat.SRGB, data=cv2.cvtColor(fr, cv2.COLOR_BGR2RGB)), s)
            out.append([[p.x, p.y, p.z] for p in res.hand_landmarks[0]] if res.hand_landmarks else np.full((21, 3), np.nan))
    return np.asarray(out, np.float32)


def main(a):
    fd = Path(a.frames)
    fd.mkdir(parents=True, exist_ok=True)
    py_out = Path(a.out) / "python"
    py_out.mkdir(parents=True, exist_ok=True)
    if a.video:
        vids = [{"id": Path(a.video).stem, "source": "local", "task": a.task, "path": str(Path(a.video).resolve()), "license": "local"}]
        root = Path("/")
    else:
        lst = json.loads(Path(a.list).read_text())
        vids = [{**v, "path": v["path_xodec"]} for v in lst["videos"]][: a.n or None]
        root = XODEC_DATA
    done = []
    for v in vids:
        data = read_bytes(v["path"], root)
        sha = hashlib.sha256(data).hexdigest()
        if v.get("video_sha256") and v["video_sha256"] != sha:
            raise SystemExit(f"{v['id']}: SHA-256 del vídeo distinto del de la lista")
        frames, ts, fps = decode(data, Path(v["path"].split("::")[-1]).suffix, v["task"] == "holistic")
        d = fd / v["id"]
        d.mkdir(exist_ok=True)
        for i, fr in enumerate(frames):
            cv2.imwrite(str(d / f"{i:05d}.png"), fr, [cv2.IMWRITE_PNG_COMPRESSION, 1])
        lm = MediaPipeHolisticExtractor()._run_video(zip(frames, ts)).astype(np.float32) if v["task"] == "holistic" else python_hand(frames, ts)
        np.save(py_out / f"{v['id']}.npy", lm)
        done.append({k: x for k, x in v.items() if k not in ("path", "path_xodec", "path_v1_0")} |
                    {"video_sha256": sha, "n_frames": len(frames), "ts": ts, "fps": fps, "width": int(frames[0].shape[1]), "height": int(frames[0].shape[0])})
        print(v["id"], len(frames), done[-1]["width"], done[-1]["height"], flush=True)
    (fd / "videos.json").write_text(json.dumps(done))
    (Path(a.out) / "videos.json").write_text(json.dumps([{k: x for k, x in v.items() if k != "ts"} for v in done], indent=1))


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--frames", required=True, help="directorio temporal (se borra al terminar)")
    ap.add_argument("--out", default=str(HERE / "out"))
    ap.add_argument("--list", default=str(PKG / "paridad" / "videos_ci_distribuibles.json"))
    ap.add_argument("--n", type=int, default=0, help="solo los primeros n vídeos (0 = todos)")
    ap.add_argument("--video", help="un vídeo local (p. ej. de una contribución T3 con consentimiento de vídeo)")
    ap.add_argument("--task", default="holistic", choices=["holistic", "hand"])
    main(ap.parse_args())
