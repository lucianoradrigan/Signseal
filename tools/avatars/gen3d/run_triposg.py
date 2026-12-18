#!/usr/bin/env python
"""I5 F2: TripoSG (MIT, VAST-AI) imagen → forma. Se ejecuta con el venv de ~/.local/gen3d/triposg.
Sin RMBG (licencia Bria no comercial): las entradas traen alfa válido. Decodificador jerárquico (skimage), sin diso/nvcc.
Uso: run_triposg.py --job nombre:imagen.png:dir_salida [--job ...] --seeds 0,1,2 [--depth 9] [--steps 50] [--cfg 7]"""
import argparse
import json
import sys
import time
from pathlib import Path

G = Path.home() / ".local/gen3d/triposg"
sys.path[:0] = [str(G / "shim"), str(G / "src"), str(G / "src/scripts")]
import numpy as np  # noqa: E402
import torch  # noqa: E402
import trimesh  # noqa: E402
from image_process import prepare_image  # noqa: E402
from triposg.pipelines.pipeline_triposg import TripoSGPipeline  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument("--job", action="append", required=True)
ap.add_argument("--seeds", default="0,1,2")
ap.add_argument("--steps", type=int, default=50)
ap.add_argument("--cfg", type=float, default=7.0)
ap.add_argument("--depth", type=int, default=9)
ap.add_argument("--tokens", type=int, default=2048)
ap.add_argument("--dense", type=int, default=8, help="profundidad de la pasada densa (7 = 128³; se refina hasta --depth cerca de la superficie)")
ap.add_argument("--log", required=True)
ap.add_argument("--device", default="cuda")
ap.add_argument("--threads", type=int, default=8)
A = ap.parse_args()

dev = A.device
dt = torch.float16 if dev == "cuda" else torch.float32
if dev == "cpu":   # I5: la GPU la usa un proceso ajeno → CPU (regla: un solo proceso de GPU a la vez)
    torch.set_num_threads(A.threads)
    torch.Tensor.cuda = lambda self, *a, **k: self
    _zeros = torch.zeros

    def _z(*a, **k):
        if str(k.get("device", "")) == "cuda":
            k["device"] = "cpu"
        if k.get("dtype") == torch.float16:
            k["dtype"] = torch.float32
        return _zeros(*a, **k)
    torch.zeros = _z
pipe = TripoSGPipeline.from_pretrained(str(G / "weights")).to(dev, dt)
commit = (G / "src.commit").read_text().strip() if (G / "src.commit").exists() else "?"
for job in A.job:
    name, img, outdir = job.split(":")
    Path(outdir).mkdir(parents=True, exist_ok=True)
    for seed in [int(s) for s in A.seeds.split(",")]:
        if dev == "cuda":
            torch.cuda.reset_peak_memory_stats()
        t0 = time.time()
        im = prepare_image(img, bg_color=np.array([1.0, 1.0, 1.0]), rmbg_net=None)
        out = pipe(image=im, generator=torch.Generator(device=dev).manual_seed(seed), num_inference_steps=A.steps,
                   guidance_scale=A.cfg, num_tokens=A.tokens, use_flash_decoder=False,
                   dense_octree_depth=A.dense, hierarchical_octree_depth=A.depth).samples[0]
        mesh = trimesh.Trimesh(out[0].astype(np.float32), np.ascontiguousarray(out[1]))
        dtm = time.time() - t0
        var = f"{name}_s{seed}"
        f = Path(outdir) / f"{var}.glb"
        mesh.export(f)
        rec = {"variante": var, "herramienta": "TripoSG", "commit": commit, "entrada": Path(img).name, "semilla": seed,
               "pasos": A.steps, "cfg": A.cfg, "tokens": A.tokens, "octree": A.depth, "octree_denso": A.dense, "decodificador": "jerárquico (skimage)",
               "dtype": str(dt).split(".")[1], "dispositivo": dev, "tiempo_s": round(dtm, 1),
               "vram_max_gb": round(torch.cuda.max_memory_allocated() / 2**30, 2) if dev == "cuda" else None,
               "triangulos": int(len(mesh.faces)), "estanco": bool(mesh.is_watertight), "archivo": str(f)}
        print(json.dumps(rec), flush=True)
        with open(A.log, "a") as fh:
            fh.write(json.dumps(rec) + "\n")
