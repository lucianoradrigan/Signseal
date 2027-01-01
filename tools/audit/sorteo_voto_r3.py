"""Las 20 comparaciones a ciegas de `_r2` contra `_r3` en /dev/avatares (rutina R3): 10 por avatar, la mitad con cruce de brazos, por hash. Fuera las 20 palabras apartadas, las que no se enseñan y las deletreadas.
Uso: python tools/audit/sorteo_voto_r3.py <cruces_r2.json>. No sobrescribe una tanda ya sorteada."""
import hashlib, json, sys
from pathlib import Path
AQUI = Path(__file__).parent; SAL = AQUI / "voto_avatares_r3.json"; assert not SAL.exists(), "ya hay una tanda: los votos hechos son de esa"
R = {(x["glosa"], x["q"]): x for x in json.load(open(sys.argv[1]))}; lejos = set(json.load(open(AQUI / "r3_muestra.json"))["apartadas"]); f = json.load(open(AQUI.parents[1] / "apps/web/src/lib/fidelity.json")); E = {**f["signs"], **f["signs_i8"]}
inv = json.load(open(AQUI.parents[1] / "docs/audit/inventario_visible.json")); fuera = {s["glosa"].lower() for s in inv["palabras"] if s.get("fuera")}
ven = lambda w: any(k in E.get(f"LP:{w}", "") for k in ("ROJA", "AMARILLA", "VERDE", "VALIDADA")) and w not in lejos and w not in fuera; usadas, pares = set(), []
for q in ("woman", "man"):
    for con in (True, False):
        L = sorted((w for w, p in R if p == q and ven(w) and (R[w, p]["cruza"] * 2 >= 3) == con), key=lambda w: hashlib.sha256(f"voto_r3:{q}:{w}".encode()).hexdigest()); L = [w for w in L if w not in usadas][:5]; usadas |= set(L); pares += [{"word": w, "avatar": q} for w in L]
SAL.write_text(json.dumps({"_": "Tanda del voto a ciegas de la rutina R3: `_r2` contra `_r3`, la mitad con cruce. La escribe sorteo_voto_r3.py; no cambiarla a mano", "id": "voto_r3", "regla": {"nueva_al_menos": 12, "anterior_como_mucho": 4}, "pares": pares}, indent=1, ensure_ascii=False) + "\n"); print(pares)
