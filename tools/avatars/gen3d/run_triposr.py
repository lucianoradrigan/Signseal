#!/usr/bin/env python
"""I5 F2: TripoSR (MIT, VAST-AI/Stability) imagen → forma + color de vértice (línea base). venv de ~/.local/gen3d/triposr.
Sin rembg (las entradas traen alfa); torchmcubes sustituido por skimage (shim). TripoSR no usa semilla: las 3 variantes
son 3 encuadres (foreground_ratio), que cambian la resolución efectiva de la figura en el triplano.
Uso: run_triposr.py --job nombre:imagen.png:dir --ratios 0.85,0.75,0.95 --mc 384 --log x.jsonl [--device cpu]"""
import argparse
import json
import sys
import time
from pathlib import Path

G = Path.home() / ".local/gen3d/triposr"
sys.path[:0] = [str(G / "shim"), str(G / "src")]
import numpy as np  # noqa: E402
import torch  # noqa: E402
from omegaconf import OmegaConf  # noqa: E402
from PIL import Image  # noqa: E402
from tsr.system import TSR  # noqa: E402
from tsr.utils import resize_foreground  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument("--job", action="append", required=True)
ap.add_argument("--ratios", default="0.85,0.75,0.95")
ap.add_argument("--mc", type=int, default=384)
ap.add_argument("--device", default="cpu")
ap.add_argument("--threads", type=int, default=8)
ap.add_argument("--log", required=True)
A = ap.parse_args()
torch.set_num_threads(A.threads)
cfgp = G / "weights/config_local.yaml"
cfg = OmegaConf.load(G / "weights/config.yaml")
# facebook/dino-vitb16 (Apache-2.0): solo se baja su config.json (los pesos van dentro de model.ckpt)
OmegaConf.save(cfg, cfgp)
model = TSR.from_pretrained(str(G / "weights"), config_name="config_local.yaml", weight_name="model.ckpt")
model.renderer.set_chunk_size(8192)
model.to(A.device)
commit = (G / "src.commit").read_text().strip()
for job in A.job:
    name, img, outdir = job.split(":")
    Path(outdir).mkdir(parents=True, exist_ok=True)
    for r in [float(x) for x in A.ratios.split(",")]:
        t0 = time.time()
        if A.device == "cuda":
            torch.cuda.reset_peak_memory_stats()
        im = resize_foreground(Image.open(img).convert("RGBA"), r)
        a = np.asarray(im).astype(np.float32) / 255
        a = a[..., :3] * a[..., 3:4] + (1 - a[..., 3:4]) * 0.5
        im = Image.fromarray((a * 255).astype(np.uint8))
        with torch.no_grad():
            codes = model([im], device=A.device)
            mesh = model.extract_mesh(codes, True, resolution=A.mc)[0]
        var = f"{name}_fr{int(r * 100)}"
        f = Path(outdir) / f"{var}.glb"
        mesh.export(f)
        rec = {"variante": var, "herramienta": "TripoSR", "commit": commit, "entrada": Path(img).name, "semilla": None,
               "foreground_ratio": r, "mc_resolucion": A.mc, "dispositivo": A.device, "tiempo_s": round(time.time() - t0, 1),
               "vram_max_gb": round(torch.cuda.max_memory_allocated() / 2**30, 2) if A.device == "cuda" else None,
               "triangulos": int(len(mesh.faces)), "archivo": str(f)}
        print(json.dumps(rec), flush=True)
        with open(A.log, "a") as fh:
            fh.write(json.dumps(rec) + "\n")
