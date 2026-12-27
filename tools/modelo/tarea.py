"""
N10 (D-PN-21): la receta de M2 v4 (red, pérdida, negativos y aumentos, importados de los scripts sin copiarlos) y los cambios que se prueban, cada uno con su interruptor.

  versiones   en cada época, cada intento toma al azar la versión `base` o una de estas (datos.py)
  vista       giros del cuerpo, distancia a la cámara y proporción de la imagen, con la profundidad que da MediaPipe, y se vuelve a normalizar como la app
  velocidad   de 0,5 a 1,8 veces, y no uniforme dentro de la seña (M2: de 0,7 a 1,3, uniforme)
  dificiles   las 22 señas difíciles, el doble de veces y con más margen
  declarada   la mano que firma, por intento y no por persona, como la declara quien practica
"""
import json
import math
import os
import sys
from pathlib import Path

REPO = Path(os.environ.get("ASL_REPO", "/home/seven/asl"))
D = Path(os.environ.get("ASL_DATA_ROOT", "/mnt/datos/asl-datset"))
SALIDA = D / "derived" / "modelos-candidatos"
os.environ.setdefault("ASL_EXPERIMENTS", str(SALIDA / "entrenamiento"))
sys.path.insert(0, str(REPO / "scripts"))
sys.path.insert(0, str(REPO / "scripts" / "train"))
sys.path.insert(0, str(Path(__file__).resolve().parent))

import numpy as np  # noqa: E402
import pandas as pd  # noqa: E402
import torch  # noqa: E402
import yaml  # noqa: E402

import cache as C  # noqa: E402
import datos  # noqa: E402
import feats  # noqa: E402
import m2 as M  # noqa: E402
import unified_v2 as U  # noqa: E402
from seqdata import SeqStore  # noqa: E402

CLASES = datos.CLASES
C.seed_vocabulary = lambda: CLASES[:-1]                        # el vocabulario del paquete: no hace falta abrir otros conjuntos
U.DOMAINS = ("asl_signs",)                                     # sin ASL Citizen ni WLASL (D-PN-21.2)
DIFICILES = [x["sign_id"] for x in json.loads((datos.PKG / "datos/limitaciones.json").read_text())]
NOHANDS, ESPEJO = 1, 2
LH, RH, POSE, CARA = slice(0, 21), slice(21, 42), slice(42, 67), slice(67, 132)


class Almacen(SeqStore):
    """Los cuadros de `base`, de las versiones y de las lecturas de la app, seguidos en la memoria de la tarjeta, y uno vacío al final."""

    def __init__(self, versiones=(), lecturas=None, device="cuda"):
        m = pd.read_parquet(datos.CACHE / "base" / "meta.parquet")
        partes = [np.load(datos.CACHE / "base" / "frames.npy", mmap_mode="r")]
        off, self.alt = len(partes[0]), []
        ntr = int((m.split == "train").sum())
        assert (m.split.iloc[:ntr] == "train").all()
        for v in versiones:
            a = pd.read_parquet(datos.CACHE / v / "meta.parquet")
            assert (a.sample_id.to_numpy() == m.sample_id.to_numpy()[:ntr]).all()
            partes.append(np.load(datos.CACHE / v / "frames.npy", mmap_mode="r"))
            self.alt.append((a.start.to_numpy() + off, a.length.to_numpy()))
            off += len(partes[-1])
        self.lecturas = {}
        for k, (fr, meta) in (lecturas or {}).items():
            self.lecturas[k] = meta.assign(start=meta.start + off)
            partes.append(fr)
            off += len(fr)
        t = torch.empty((off + 1, 174, 3), dtype=torch.float16, device=device)
        i = 0
        for p in partes:
            for j in range(0, len(p), 400_000):
                b = np.ascontiguousarray(p[j:j + 400_000])
                t[i:i + len(b)] = torch.from_numpy(b).to(device)
                i += len(b)
        t[off] = float("nan")
        self.frames, self.pad = t, off
        self.hand_cols = torch.as_tensor(list(range(42)) + list(range(132, 174)), device=device)
        # la mano de cada persona es la mayoritaria, como en v4; `giro`: intentos en que firmó con la otra
        e = m[m.mano.isin(["left", "right"])]
        zurda = m.signer_id.map(e.groupby("signer_id").mano.agg(lambda s: (s == "left").mean() > .5)).to_numpy(bool)
        self.meta = m.assign(dataset="asl_signs", kind="sign", zurda=zurda, giro=m.mano.isin(["left", "right"]) & ((m.mano == "left") != zurda))
        # como v4: los intentos de una persona zurda se guardan reflejados
        marca = np.zeros(off, bool)
        for a, n in [(m.start.to_numpy(), m.length.to_numpy())] + self.alt:
            for i in np.flatnonzero(zurda[:len(a)]):
                marca[a[i]:a[i] + n[i]] = True
        ix = torch.as_tensor(np.flatnonzero(marca), device=device)
        for j in range(0, len(ix), 200_000):
            k = ix[j:j + 200_000]
            t[k] = feats.mirror_seq(t[k][None].float())[0].half()
        self.info = {"data_hash": {v: json.loads((datos.CACHE / v / "info.json").read_text())["sha256"] for v in ("base", *versiones)}}

    def gather(self, start, length, flags=None, T=96):
        x, v = super().gather(start, length, flags, T)
        if flags is not None:
            g = (flags & ESPEJO).bool()
            if g.any():
                x = torch.where(g[:, None, None, None], feats.mirror_seq(x), x)
        return x, v


# ---------------------------------------------------------------- aumentos nuevos
def _u(gen, B, lo, hi, dev):
    return torch.rand(B, generator=gen, device=dev) * (hi - lo) + lo


def _med(x, valid):
    """Mediana en el tiempo de los cuadros con dato; 0 si no hay ninguno. x [B, T, k]"""
    return torch.nan_to_num(torch.where(valid[..., None], x, torch.full_like(x, float("nan"))).nanmedian(1).values)


def vista(x, valid, gen, p=.7):
    """La misma seña vista por otra cámara: x [B, T, 174, 3] normalizado, NaN = ausente."""
    B, dev = len(x), x.device
    e = lambda lo, hi: _u(gen, B, lo, hi, dev)[:, None, None]                                   # noqa: E731
    g = x[:, :, :132].clone()
    kp = e(.15, .35)                                          # la profundidad de la pose de MediaPipe sale unas 4 veces mayor que la real
    zp = torch.nan_to_num(x[:, :, POSE, 2])
    ref = zp[:, :, 11:13].mean(-1, keepdim=True)
    dep = torch.nan_to_num(g[..., 2])
    ini = {0: (LH, 15), 1: (RH, 16), 2: (CARA, 0)}
    dep[:, :, POSE] = (zp - ref) * kp
    for sl, j in ini.values():
        dep[:, :, sl] = dep[:, :, sl] + (zp[:, :, j:j + 1] - ref) * kp
    q = torch.stack([g[..., 0] * torch.exp(e(math.log(.87), math.log(1.15))), g[..., 1], dep], -1)
    d = math.pi / 180
    R = feats.rotation_matrices(_u(gen, B, -8, 8, dev) * d, _u(gen, B, -20, 20, dev) * d, _u(gen, B, -30, 30, dev) * d)
    q = torch.einsum("bij,btnj->btni", R, q)
    s = (1 / (1 + e(-.35, .15) * q[..., 2]).clamp(min=.2)).clamp(.6, 1.6)                       # cerca, las manos se ven más grandes que el cuerpo
    c = torch.stack([_u(gen, B, -.5, .5, dev), _u(gen, B, -.6, .4, dev)], -1)[:, None, None]
    xy = (q[..., :2] - c) * s[..., None] + c
    # temblor de una persona lejos: MediaPipe ubica peor los puntos
    lejos = torch.where(torch.rand(B, generator=gen, device=dev) < .3, torch.exp(_u(gen, B, math.log(.005), math.log(.03), dev)), torch.zeros(B, device=dev))
    xy = xy + torch.randn(xy.shape, generator=gen, device=dev) * lejos[:, None, None, None]
    a, b = xy[:, :, 53], xy[:, :, 54]                         # se normaliza otra vez: centro y ancho de hombros
    mid, w = _med((a + b) / 2, valid), _med((a - b).norm(dim=-1, keepdim=True), valid)
    w = torch.where(w > .2, w, torch.ones_like(w))
    xy = (xy - mid[:, None, None]) / w[:, None, None]
    z = q[..., 2] / w[:, None]
    zo = z.clone()
    zo[:, :, POSE] = z[:, :, POSE] / kp + ref
    for sl, j in ini.values():
        zo[:, :, sl] = z[:, :, sl] - z[:, :, POSE][:, :, j:j + 1]
    n = torch.cat([xy, zo[..., None]], -1)
    out = x.clone()
    out[:, :, :132] = torch.where(torch.isnan(x[:, :, :132]), x[:, :, :132], n)
    for i, sl in enumerate((LH, RH)):
        h = out[:, :, sl]
        t = (h[:, :, 9, :2] - h[:, :, 0, :2]).norm(dim=-1)
        lo = (h - h[:, :, :1]) / t.clamp(min=1e-4)[..., None, None]
        k = slice(132 + 21 * i, 153 + 21 * i)
        out[:, :, k] = torch.where((torch.isnan(t) | (t < .02))[..., None, None] | torch.isnan(x[:, :, k]), x[:, :, k], lo)
    on = torch.rand(B, generator=gen, device=dev) < p
    return torch.where(on[:, None, None, None], out, x)


def velocidad(x, valid, gen, lo=.5, hi=1.8, onda=.5):
    """De `lo` a `hi` veces más rápida, y no uniforme. Si no cabe en T, se submuestrea entera, como hace la app."""
    B, T = valid.shape
    dev = x.device
    L = valid.sum(1)
    f = torch.exp(_u(gen, B, math.log(lo), math.log(hi), dev))
    n = (((L - 1) / f).floor().long() + 1).clamp(min=2, max=T)
    n = torch.where(L < 2, L, n)
    t = torch.arange(T, device=dev)[None].float()
    u = (t / (n - 1).clamp(min=1)[:, None]).clamp(max=1)
    a, ph = _u(gen, B, -onda, onda, dev)[:, None], _u(gen, B, 0, 2 * math.pi, dev)[:, None]
    u = (u + a / (2 * math.pi) * (torch.sin(2 * math.pi * u + ph) - torch.sin(ph))).clamp(0, 1)
    pos = u * (L - 1).clamp(min=0)[:, None]
    i0 = pos.floor().long()
    i1 = torch.minimum(i0 + 1, (L - 1).clamp(min=0)[:, None])
    w = (pos - i0)[..., None, None]
    ix = torch.arange(B, device=dev)[:, None]
    A, Z = x[ix, i0], x[ix, i1]
    y = torch.where(torch.isnan(A) | torch.isnan(Z), torch.where(w < .5, A, Z), A * (1 - w) + Z * w)
    v = t < n[:, None]
    return torch.where(v[..., None, None], y, torch.full_like(y, float("nan"))), v


# ---------------------------------------------------------------- tarea
class Tarea(U.UnifiedTask):
    def preparar(self, cfg):
        dev = "cuda"
        self.vista, self.vel, self.decl = bool(cfg.get("vista")), bool(cfg.get("velocidad")), bool(cfg.get("declarada"))
        self.giro = np.where(self.train_df.giro.to_numpy() & self.decl, ESPEJO, 0)
        S = [(self.train_df.start.to_numpy(), self.train_df.length.to_numpy())] + self.st.alt
        self.S, self.L = np.stack([a for a, _ in S]), np.stack([b for _, b in S])
        d = set(DIFICILES) if cfg.get("dificiles") else set()
        self.extra = np.flatnonzero(self.train_df.label.isin(d).to_numpy())
        self.margen = torch.as_tensor([.1 * 30 if c in d else 0. for c in self.classes], device=dev)
        self.dir, self.mejor = Path(cfg["dir"]) if cfg.get("dir") else None, -1.

    def _version(self, ep, ix, sal):
        k = np.random.default_rng([self.seed, ep, sal]).integers(0, len(self.S), len(ix))
        k = np.where(self.L[k, ix] > 0, k, 0)
        return self.S[k, ix], self.L[k, ix]

    def epoch_plan(self, ep):
        p = super().epoch_plan(ep)
        n = len(self.train_df)
        todo = np.arange(n)
        if len(self.S) > 1:
            p["s"][:n], p["ln"][:n] = self._version(ep, todo, 11)
        p["fl"][:n] = self.giro
        if len(self.extra):
            s, ln = self._version(ep, self.extra, 12)
            for k, a in (("s", s), ("ln", ln), ("fl", self.giro[self.extra]), ("y", p["y"][:n][self.extra]), ("ty", p["ty"][:n][self.extra])):
                p[k] = np.concatenate([p[k], a])
        return p

    def n_steps_per_epoch(self):
        return int(np.ceil((len(self.train_df) * (1 + self.neg_frac) + len(self.extra)) / self.batch_size))

    def augment(self, x, valid, gen):
        if self.vista:
            x = vista(x, valid, gen)
        if self.vel:
            x, valid = velocidad(x, valid, gen)
        return super().augment(x, valid, gen)

    def loss(self, model, batch):
        if not len(self.extra):
            return super().loss(model, batch)
        parts, present, valid, y, ty = batch
        def con_margen(*a):                                    # más margen en las difíciles: su acierto tiene que ser más claro
            o = model(*a)
            m = self.margen[y.clamp(min=0)] * (y >= 0)
            return {**o, "logits": o["logits"] - torch.nn.functional.one_hot(y.clamp(min=0), o["logits"].shape[-1]) * m[:, None]}
        return super().loss(con_margen, batch)

    def probabilidades(self, model, df):
        z = self.predict(model, df)
        return z

    def app(self, model, cond):
        """Acierto por el camino de la app (lecturas volcadas por `pnpm audit:words`): la seña pedida, primera entre las 206. Sin lectura, fallo."""
        d = self.st.lecturas[cond]
        ok = np.zeros(len(d), bool)
        lee = d.length.to_numpy() > 0
        z = self.predict(model, d[lee].assign(flags=0))
        ok[lee] = z.argmax(1) == d.y.to_numpy()[lee]
        return ok, z, lee

    def evaluate(self, model):
        r = super().evaluate(model)
        if "15" in self.st.lecturas:
            ok, _, _ = self.app(model, "15")
            r["val_app15"] = float(ok.mean())
            if self.dir is not None and r["val_app15"] > self.mejor and not model.training:
                self.mejor = r["val_app15"]
                self.dir.mkdir(parents=True, exist_ok=True)
                torch.save({"model": {k: v.detach().cpu() for k, v in model.state_dict().items()}, "app15": self.mejor}, self.dir / "mejor_app.pt")
        return r


def base():
    """La configuración de M2 v4 tal cual está en los scripts."""
    c = yaml.safe_load((REPO / "configs/v4/f3_tres.yaml").read_text())
    e = next(x for x in c["experiments"] if x["name"] == "m2_v4")
    return {**c["base"], **{k: v for k, v in e.items() if k != "seeds"}}


def lecturas(mitad="elige", conds=("15", "30", "8")):
    """Lo que la app le dio a M2 en cada intento (palabras.mjs --volcar), como cuadros seguidos."""
    raiz = Path(__file__).resolve().parents[1] / "audit/out/palabras" / f"n10_{mitad}_entradas"
    items = json.loads((D / "derived/palabras_n02/asl_signs.json").read_text())["items"]
    out = {}
    for c in conds:
        fs = sorted(raiz.glob(f"asl_signs.{c}-keep+rescue3.*.entradas.txt"))
        assert fs, f"faltan las lecturas: corre palabras.mjs --n03 {mitad} --solo {c}-keep+rescue3 --volcar --carpeta {raiz.name}"
        filas, fr, o = [], [], 0
        for f in fs:
            p = str(f)[:-len(".entradas.txt")]
            ln = [int(v) for v in f.read_text().split(",")]
            x = np.fromfile(p + ".entradas.f16", np.float16).reshape(-1, 174, 3)
            for (i, *_), n in zip(json.loads(Path(p + ".json").read_text())["filas"], ln):
                filas.append((i, items[i]["persona"], items[i]["y"], items[i]["T"], o, n))
                o += n
            fr.append(x)
        fr = np.concatenate(fr)
        assert len(fr) == o
        out[c] = (fr, pd.DataFrame(filas, columns=["i", "persona", "y", "T", "start", "length"]))
    return out


def montar(cfg, mitad="elige", conds=("15",)):
    """(tarea, red, configuración) de un experimento."""
    cfg = {**base(), **cfg}
    st = Almacen(cfg.get("versiones", ()), lecturas(mitad, conds) if conds else None)
    M._STORE["s"] = st
    tarea, red, cfg = U.setup({k: v for k, v in cfg.items()}, {})
    vh = pd.read_parquet(D / "manifests/v6/val_halves.parquet", columns=["sample_id", "half"])
    quedan = set(vh[vh.half == "eleccion"].sample_id)
    v = tarea.val_sets["asl_signs"]
    v["signs"] = v["signs"][v["signs"].sample_id.isin(quedan)].copy()
    tarea.__class__ = Tarea
    assert list(tarea.classes) == CLASES
    tarea.preparar(cfg)
    return tarea, red, cfg
