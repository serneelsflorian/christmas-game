"""Bakes the things of the porch into render/items/ with the living room's bake (../living-room/scene_items.py).

python scene_items.py [id ...] [samples=112] [px=3] [only=upright,loose,shadow] [threads=0] [manifest=render/render.json]
Start angles come from targets.json (or items.TURN). Several processes may run at once with different ids. Only the key "items" of
the manifest is touched. The big present: only its loose poses are baked, the other pictures are the living room's own. Shadows on snow are blue, on the wooden porch neutral (items.on_wood).
"""
import fcntl, importlib.util, json, os, shutil, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); LR = os.path.join(HERE, '../living-room'); sys.path.insert(0, HERE)
import items as I                                                   # before the living room's script, which then uses these items
import bake, lib
spec = importlib.util.spec_from_file_location('living_room_bake', os.path.join(LR, 'scene_items.py')); B = importlib.util.module_from_spec(spec); spec.loader.exec_module(B)
sys.path.insert(0, HERE); B.OUT = OUT = os.path.join(HERE, 'render'); B.T = T = {i['id']: i for i in json.load(open(os.path.join(HERE, 'targets.json')))['items']}
kw = dict(a.split('=') for a in sys.argv[1:] if '=' in a); ids = [a for a in sys.argv[1:] if '=' not in a] or list(T); MANIFEST = kw.get('manifest', os.path.join(OUT, 'render.json'))


def merge(section, key, data):
    with open(os.path.join(tempfile.gettempdir(), 'porch-render.lock'), 'w') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX); m = json.load(open(MANIFEST)) if os.path.exists(MANIFEST) else {}
        s = m.setdefault(section, {}); s[key] = {**s.get(key, {}), **data}; order = {k: n for n, k in enumerate(T)}; m[section] = dict(sorted(s.items(), key=lambda e: order.get(e[0], 99)))
        bake.write_manifest(MANIFEST + '.new', m); os.replace(MANIFEST + '.new', MANIFEST)


def fit(fn, w, h, _fit=bake._fit):
    """A separate loose model keeps the scale of the upright one."""
    if not hasattr(fn, 'like'): return _fit(fn, w, h)
    k = _fit(fn.like, w, h)[1]; lib.reset(True); return bake._build(fn)[0], k


def upright(fn, *a, _up=bake.upright, **k):
    if fn not in [I.MODELS[i] for i in I.FACING]: return _up(fn, *a, **k)
    def f():
        with lib.group((0, 0, 0), (-lib.A, 0, 0)): fn()
    return _up(f, *a, **k)


def reset(film=False, _reset=lib.reset):
    s = _reset(film); n = int(kw.get('threads', 0)); s.render.threads_mode = 'FIXED' if n else 'AUTO'; s.render.threads = n or s.render.threads; return s


def loose(fn, w, h, rot, out, *a, _loose=bake.loose, **k):
    """The shadow has the colour of the ground the thing starts on."""
    easy = out.endswith('-loose-easy.webp'); t = T[os.path.basename(out).split('-loose')[0]]; old = bake.SHADOW; bake.SHADOW = WOOD if I.on_wood(t, t['easy']['start'] if easy else t['start']) else SNOW
    r = _loose(fn, w, h, rot, out, *a, **k); bake.SHADOW = old; return r


SNOW, WOOD = ((46, 54, 92), .62), ((52, 38, 38), .68)
B.merge, bake._fit, lib.reset, bake.upright, bake.loose = merge, fit, reset, upright, loose
if __name__ == '__main__':
    os.makedirs(f'{OUT}/items', exist_ok=True); fd, tmp = tempfile.mkstemp(suffix='.png'); os.close(fd); only = kw.get('only', 'upright,loose,shadow').split(',')
    for id in ids:
        if id == 'gift-final':
            old = json.load(open(os.path.join(LR, 'render/render.json')))['items'][id]; e = {k: old[k] for k in ('upright', 'ghost', 'shadow', 'open')}; merge('items', id, e)
            for v in e.values(): shutil.copy(os.path.join(LR, 'render', v['src']), f"{OUT}/{v['src']}")
        bake.SHADOW = SNOW if id in I.SNOWY else WOOD
        B.item(id, int(kw.get('samples', 112)), int(kw.get('px', 3)), ['loose'] if id == 'gift-final' else only, tmp)
    os.remove(tmp)
