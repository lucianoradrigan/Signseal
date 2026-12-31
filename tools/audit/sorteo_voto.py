"""Las 20 comparaciones a ciegas de /dev/avatares (D-I8-73, punto 4): 10 por avatar, por hash, entre las palabras en que cambió el movimiento.
Uso: python tools/audit/sorteo_voto.py <movimiento_antes.json> <movimiento_despues.json> <visibles.txt: una palabra por línea, sin las que `inventario_visible.json` marca con `fuera` ni las deletreadas>. No sobrescribe una tanda ya sorteada."""
import hashlib, json, sys
from pathlib import Path
SAL = Path(__file__).with_name("voto_avatares.json"); assert not SAL.exists(), "ya hay una tanda: los votos hechos son de esa"
A, B = ({(x["glosa"], x["q"]): x for x in json.load(open(f))} for f in sys.argv[1:3]); ven = set(Path(sys.argv[3]).read_text().split("\n"))
cambia = lambda k: any(A[k][m] is not None and B[k][m] is not None and abs(A[k][m] - B[k][m]) >= 0.02 for m in ("amp", "ay")); usadas, pares = set(), []
for q in ("woman", "man"):
    L = sorted((k[0] for k in A if k[1] == q and k in B and k[0] in ven and cambia(k)), key=lambda w: hashlib.sha256(f"voto1:{q}:{w}".encode()).hexdigest()); print(q, len(L), "palabras cambiaron")
    for w in L:
        if w not in usadas and sum(p["avatar"] == q for p in pares) < 10: usadas.add(w); pares.append({"word": w.lower(), "avatar": q})
SAL.write_text(json.dumps({"_": "Tanda del voto a ciegas (D-I8-73). La escribe sorteo_voto.py; no cambiarla a mano", "id": "voto1", "regla": {"nueva_al_menos": 12, "anterior_como_mucho": 4}, "pares": pares}, indent=1, ensure_ascii=False) + "\n"); print(pares)
