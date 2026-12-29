"""Busca arreglo para un grupo de palabras con lo que ya está en el disco (D-DIC-04). No activa nada.
  python tools/audit/buscar_arreglo.py tomas <carpeta> <palabra,palabra,…>        prepara hasta tres tomas por palabra y el pedido de medidas
  python tools/audit/buscar_arreglo.py medir <carpeta>                            mide todos los ajustes (6 procesos)
  python tools/audit/buscar_arreglo.py elegir <carpeta> [folds.json]              descarta lo que incumple la regla y arma variantes.json: hoy y las dos mejores
  python tools/audit/buscar_arreglo.py candidatas <carpeta> <eleccion.json>       {"palabra": "a" | "b"}: escribe el índice que activa `lotes.mjs adoptar`
  python tools/audit/buscar_arreglo.py dedos <carpeta> <folds.json>                solo cierra dedos en el clip de hoy: mide y arma variantes.json con las que cumplen
folds.json: {"palabra": [["right", "MRL", desde, hasta]]}; desde y hasta, en fracción del clip; un quinto dato, si lo hay, es la forma (FOLD_SHAPES, D-DIC-06). Deja fuera las del conjunto fijo y las de P-25."""
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

R = Path(__file__).resolve().parents[2]
PRIV = R / 'apps/web/public/avatars/private'
PAL = PRIV / 'i8/palabras'
LH = Path('/mnt/datos/asl-datset/derived/learnhowtosign')
PY = '/home/seven/asl/.venv/bin/python'
AJUSTES = (1, 4, 6, 10)
AV = ('woman', 'man')


def leer(p):
    return json.loads(Path(p).read_text())


def hoy():
    """entrada que se ve hoy, por palabra"""
    e = {}
    for d in ('lhts', 'lifeprint'):   # como en lifeprint.ts: si está en los dos, manda Lifeprint
        for x in leer(PRIV / d / 'index.json')['senas']:
            e[x['glosa']] = {**x, 'fuente': x.get('fuente', d)}
    act = leer(PRIV / 'i8/activos.json')['palabras']
    for f in set(act.values()):
        for x in leer(PRIV / 'i8' / f)['senas']:
            if act.get(x['glosa']) == f:
                b = e.get(x['glosa'], {})
                e[x['glosa']] = {**{k: b[k] for k in ('fuente', 'clip', 'archivo', 'video_id', 't0', 't1') if k in b}, **x}   # algunas entradas viejas no dicen de dónde salen
    return e


def tomas(d, palabras):
    d.mkdir(parents=True, exist_ok=True)
    fijas = protegidas()
    T, E = leer(LH / 'tramos.json'), hoy()

    def una(w):
        if w in fijas:
            return w, [], 'protegida'
        x, q = E.get(w), []
        if not x:
            return w, [], 'no está'
        if x.get('fuente') == 'lifeprint':
            q.append(f"lifeprint:{x['video_id']}")
        L = [t for t in T if t['ok'] and w in re.split(r'\||,|/', t['glosa'].lower())]
        L.sort(key=lambda t: (t['clip'] != x.get('clip'), -t['deteccion_mano']))
        for t in L[:3 - len(q)]:
            fps = t['fps']
            q.append(f"lhts:{t['clip']}@{t['i0'] / fps:.4f}-{t['i1'] / fps:.4f}")
        f = f'busca_{d.name}_{w.replace(" ", "_")}.json'
        env = {**os.environ, 'TRABAJO_T10': str(d / 'tmp' / w.replace(' ', '_'))}
        r = subprocess.run(['nice', PY, '-I', str(R / 'tools/audit/palabra_nueva.py'), f, w, '-', *q], env=env, capture_output=True, text=True)
        (d / f'tomas_{w.replace(" ", "_")}.log').write_text(r.stdout + r.stderr)
        if r.returncode:
            return w, [], 'error al preparar'
        return w, [(f, s['origen']) for s in leer(PAL / f)['senas']], ''
    pedido = []
    with ThreadPoolExecutor(5) as ex:
        for w, q, m in ex.map(una, palabras):
            print(w, m or [o for _, o in q])
            for f, o in q:
                for a in AJUSTES:
                    pedido.append({'glosa': w, 'indice': f, 'origen': o, 'base': 'otro video', 'otra': True, 'ajuste': a, **({'previo': 4} if a >= 5 else {})})
    (d / 'pedido.json').write_text(json.dumps({'salida': str(d), 'sinTomas': True, 'palabras': pedido}))
    print(len(pedido), 'pruebas')


def medir(d, n=6):
    P = [subprocess.Popen(['nice', 'node', str(R / 'tools/audit/cargador.mjs'), 'lotes.ts', 'medir', str(d / 'pedido.json'), str(k), str(n)], stdout=subprocess.DEVNULL, stderr=open(d / f'm{k}.log', 'w')) for k in range(n)]
    malos = [k for k, p in enumerate(P) if p.wait()]
    if malos:
        sys.exit(f'fallaron los procesos {malos}: ver {d}/m*.log')


def cumple(f, h, C):
    """ninguna falla que hoy no esté, y ni el recorrido ni el temblor pasan a ser motivo de ROJA (estados.mjs)"""
    m = []
    for q in AV:
        v, a = f['nuevo'][q]['v'], dict(zip(C, h[q]['valores']))
        m += [f'{x} ({q})' for x in f['nuevo'][q]['f'] if x not in h[q]['fallas']]

        def fuera(z):
            return z is not None and not 0.81 <= z <= 1.21

        def tiembla(z):
            return z.get('temblor') is not None and z.get('temblor_video') is not None and z['temblor'] > z['temblor_video'] + 0.02
        if fuera(v.get('amplitud')) and not fuera(a.get('amplitud')):
            m.append(f"recorrido {v['amplitud']} ({q})")
        if tiembla(v) and not tiembla(a):
            m.append(f'temblor ({q})')
    return m


def elegir(d, folds):
    M = leer(R / 'docs/audit/fidelidad_medida.json')
    C, H = M['columnas_de_valores_en_palabras'], {p['glosa']: p for p in M['palabras']}
    L, n = leer(d / 'pedido.json')['palabras'], 6
    F, c, por = [leer(d / f'filas_{k}.json') for k in range(n)], [0] * n, {}
    for i, w in enumerate(L):
        f = F[i % n][c[i % n]]
        c[i % n] += 1
        por.setdefault(w['glosa'], []).append((w, f))
    V, op = [], {}
    for g, X in por.items():
        B = []
        for w, f in X:
            if f.get('motivo'):
                continue
            o = d / f"{f['clave']}.f16"
            if o.stat().st_size != f['entrada']['n'] * 1056:   # el ajuste 10 toma el clip de hoy y la entrada de la toma nueva: esa prueba no vale (D-DIC-04.9)
                print(f"{g}: descartada {o.name}, tiene {o.stat().st_size / 1056:g} cuadros y su entrada dice {f['entrada']['n']}")
                continue
            m = cumple(f, H[g], C)
            v = [f['nuevo'][q]['v'] for q in AV]
            nota = sum((x.get('posicion') or 0) + (x.get('yemas') or 0) + 3 * (x.get('contacto_cara') or 0) + 3 * (x.get('contacto_manos') or 0) + abs(1 - (x.get('amplitud') or 1)) / 3 for x in v)
            B.append((bool(m), nota, w, f, m))
        B.sort(key=lambda x: x[:2])
        buenas, vistas = [], set()
        for malo, nota, w, f, m in B:
            if not malo and w['origen'] not in vistas and len(buenas) < 2:
                vistas.add(w['origen'])
                buenas.append((w, f, nota))
        dos = sum('left' in str(x) for x in folds.get(g, [])) or (H[g]['woman']['valores'][C.index('contacto_manos')] is not None)
        vista = 'manos' if dos else 'mano'
        print(f"{g}: {len(buenas)} de {len(B)}" + ('' if buenas else f" | la menos mala: {B[0][4] if B else 'sin medidas'}"))
        if not buenas:
            continue
        V.append({'nombre': f'{g.upper()} - HOY', 'glosa': g, 'vista': vista})
        for letra, (w, f, nota) in zip('ab', buenas):
            e = {k: v for k, v in f['entrada'].items() if k != 'i8'}
            o = d / f"{f['clave']}.f16"
            if o.stat().st_size != e['n'] * 1056:   # la entrada es de otra toma: así se activó mal RECENT (D-DIC-04.9)
                sys.exit(f"{g}: la entrada dice {e['n']} cuadros y {o.name} tiene {o.stat().st_size / 1056:g}")
            nom = f"dic_{f['clave']}_{hashlib.sha256(o.read_bytes()).hexdigest()[:8]}.f16"
            if not (PAL / nom).exists():
                shutil.copyfile(o, PAL / nom)
            e['file'] = f'i8/palabras/{nom}'
            if g in folds:
                e['folds'] = cierres(e, folds[g])
            op[f'{g}/{letra}'] = e
            V.append({'nombre': f"{g.upper()} - {letra} ({w['origen'].split(':')[1][:11]} aj{w['ajuste']})", 'glosa': g, 'entrada': e, 'vista': vista})
    (d / 'variantes.json').write_text(json.dumps(V))
    (d / 'opciones.json').write_text(json.dumps(op))


def protegidas():
    return {x for g in leer(R / 'docs/audit/control_palabras.json')['grupos'].values() for x in g} | {p['glosa'] for p in leer(R / 'docs/audit/p25.json')['palabras']}


def cierres(e, F):
    return [{'side': s, 'fingers': x, 'from': round(a * (e['n'] - 1)), 'to': round(b * (e['n'] - 1)), **({'shape': f[0]} if f else {})} for s, x, a, b, *f in F]


def dedos(d, folds):
    """el mismo clip, con dedos cerrados: el recorrido no cambia, así que basta con las fallas del banco"""
    d.mkdir(parents=True, exist_ok=True)
    E, fijas, op = hoy(), protegidas(), {}
    for g, F in folds.items():
        if g in fijas or g not in E:
            print(g, 'protegida' if g in fijas else 'no está')
            continue
        e = {k: v for k, v in E[g].items() if k != 'i8'}
        if not e['file'].startswith('i8/'):
            e.setdefault('ajustado_de', {'file': e['file']})   # así el banco y el comparador encuentran su video
            o = PRIV / e['file']   # la app solo acepta clips de i8/palabras: sin la copia, el cambio no se ve (D-DIC-04.11)
            nom = f"dic_{o.stem}_{hashlib.sha256(o.read_bytes()).hexdigest()[:8]}.f16"
            if not (PAL / nom).exists():
                shutil.copyfile(o, PAL / nom)
            e['file'] = f'i8/palabras/{nom}'
        op[f'{g}/a'] = {**e, 'folds': cierres(e, F)}
    (d / 'opciones.json').write_text(json.dumps(op))
    todas = {k.split('/')[0]: 'a' for k in op}
    candidatas(d, todas)
    G = list(todas)
    P = [subprocess.Popen(['nice', 'node', str(R / 'tools/audit/fidelidad.mjs'), '--palabra', ','.join(G), '--sin-laminas', '--procesos', '4', '--json', str(d / 'medida_todas.json')], env={**os.environ, 'SIGNSEAL_ACTIVOS': str(d / 'activos_nuevo.json')}, stdout=subprocess.DEVNULL)]
    if any(p.wait() for p in P):
        sys.exit('falló la medida')
    H = {p['glosa']: p for p in leer(R / 'docs/audit/fidelidad_medida.json')['palabras']}
    N = {p['glosa']: p for p in leer(d / 'medida_todas.json')['palabras']}
    V = []
    for g in G:
        m = sorted({x for q in AV for x in N[g][q]['fallas'] if x not in H[g][q]['fallas']})
        print(g, '✗ ' + ', '.join(m) if m else '✓')
        if not m:
            vista = 'manos' if any(f['side'] == 'left' for f in op[f'{g}/a']['folds']) else 'mano'
            V += [{'nombre': f'{g.upper()} - HOY', 'glosa': g, 'vista': vista}, {'nombre': f'{g.upper()} - a (dedos cerrados)', 'glosa': g, 'entrada': op[f'{g}/a'], 'vista': vista}]
    (d / 'variantes.json').write_text(json.dumps(V))


def candidatas(d, eleccion):
    op, f = leer(d / 'opciones.json'), f'candidatas_{d.name}.json'
    (PAL / f).write_text(json.dumps({'senas': [op[f'{g}/{x}'] for g, x in eleccion.items()]}, indent=1))
    a = leer(PRIV / 'i8/activos.json')
    a['palabras'].update({g: f'palabras/{f}' for g in eleccion})
    (d / 'activos_nuevo.json').write_text(json.dumps(a))
    print(f, ','.join(eleccion))


if __name__ == '__main__':
    orden, carpeta, *resto = sys.argv[1:]
    d = Path(carpeta).resolve()
    if orden == 'tomas':
        tomas(d, resto[0].split(','))
    elif orden == 'medir':
        medir(d)
    elif orden == 'elegir':
        elegir(d, leer(resto[0]) if resto else {})
    elif orden == 'dedos':
        dedos(d, leer(resto[0]))
    elif orden == 'candidatas':
        candidatas(d, leer(resto[0]))
    else:
        sys.exit(__doc__)
