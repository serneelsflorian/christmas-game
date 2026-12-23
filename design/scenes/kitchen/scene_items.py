"""Bakes the things of the kitchen into render/items/ with the living room's bake (../living-room/scene_items.py).

python scene_items.py [id ...] [samples=112] [px=3] [only=upright,loose,shadow] [threads=0] [manifest=render/render.json]
Start angles come from targets.json (or items.TURN). Several processes may run at once with different ids. Only the key "items" of
the manifest is touched. The big present: only its loose poses are baked, the other pictures are the living room's own.
"""
import fcntl, importlib.util, json, os, shutil, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); LR = os.path.join(HERE, '../living-room'); sys.path.insert(0, HERE)
import items as I                                                   # before the living room's script, which then uses these items
import bake, lib
spec = importlib.util.spec_from_file_location('living_room_bake', os.path.join(LR, 'scene_items.py')); B = importlib.util.module_from_spec(spec); spec.loader.exec_module(B)
sys.path.insert(0, HERE); B.OUT = OUT = os.path.join(HERE, 'render'); B.T = T = {i['id']: i for i in json.load(open(os.path.join(HERE, 'targets.json')))['items']}
kw = dict(a.split('=') for a in sys.argv[1:] if '=' in a); ids = [a for a in sys.argv[1:] if '=' not in a] or list(T); MANIFEST = kw.get('manifest', os.path.join(OUT, 'render.json'))


def merge(section, key, data):
    with open(os.path.join(tempfile.gettempdir(), 'kitchen-render.lock'), 'w') as lock:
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


GROUND = {                              # id: (picture, [(dx, dy, blur, strength)]): a tight contact shadow and a short cast one, room units, laid under the loose picture; for the scraps a picture of their own
    'whisk': ('loose', [(.5, 1.1, .7, .62), (1.8, 2.6, 1.6, .34)]), 'spatula': ('loose', [(.5, 1.1, .7, .62), (1.8, 2.6, 1.6, .34)]),
    **{i: ('shadow', [(.6, .9, .9, .50), (1.4, 1.2, 2.0, .34)]) for i in ('egg-carton', 'ribbon-offcut', 'baking-paper', 'paper-crown')},      # in the crate, on the paper shreds
}


def ground(id, px):
    """The shadows of GROUND: laid under the freshly baked loose picture, or (scraps) on their own as the picture "shadow"."""
    from PIL import Image, ImageChops, ImageFilter
    key, soft = GROUND[id]; own = key == 'shadow'; m = json.load(open(MANIFEST))['items'][id]['upright' if own else key]; src = f'items/{id}-shadow.webp' if own else m['src']; path = os.path.join(OUT, src); im = Image.open(os.path.join(OUT, m['src'])).convert('RGBA'); p = 6 * px; k = im.width / m['rect'][2]
    C = Image.new('RGBA', (im.width + 2 * p, im.height + 2 * p)); C.paste(im, (p, p)); solid = C.getchannel('A').point(lambda v: max(0, min(255, (v - 190) * 5))); S = Image.new('L', C.size)
    for dx, dy, blur, w in soft: S = ImageChops.lighter(S, ImageChops.offset(solid, round(dx * k), round(dy * k)).filter(ImageFilter.GaussianBlur(blur * k)).point(lambda v, w=w: round(v * w)))
    U = Image.new('RGBA', C.size, (*bake.SHADOW[0], 0)); U.putalpha(S); own or U.alpha_composite(C); bb = U.getchannel('A').point(lambda v: 255 if v > 5 else 0).getbbox(); U.crop(bb).save(path, 'WEBP', quality=86, method=6, alpha_quality=90)
    x, y = m['rect'][:2]; merge('items', id, {key: {'src': src, 'rect': [round(v, 2) for v in (x + (bb[0] - p) / k, y + (bb[1] - p) / k, (bb[2] - bb[0]) / k, (bb[3] - bb[1]) / k)]}})


def ground_gift(px=3):
    """The big present: a darker, tight contact line under its front edge, added to the shared shadow picture."""
    from PIL import Image, ImageDraw, ImageFilter
    m = json.load(open(MANIFEST))['items']['gift-final']['shadow']; path = os.path.join(OUT, m['src']); im = Image.open(path).convert('RGBA'); k = im.width / m['rect'][2]; q = round(6 * k); C = Image.new('RGBA', (im.width + 2 * q, im.height + 2 * q)); C.paste(im, (q, q)); x, y = m['rect'][0] - q / k, m['rect'][1] - q / k
    U = Image.new('L', C.size); ImageDraw.Draw(U).rounded_rectangle([(4 - x) * k, (56 - y) * k, (69 - x) * k, (65.0 - y) * k], 3 * k, fill=185); U = U.filter(ImageFilter.GaussianBlur(1.3 * k)); L = Image.new('RGBA', C.size, (46, 22, 18, 0)); L.putalpha(U); L.alpha_composite(C); L.save(path, 'WEBP', quality=80, method=6)
    merge('items', 'gift-final', {'shadow': {'src': m['src'], 'rect': [round(v, 2) for v in (x, y, C.width / k, C.height / k)]}})


B.merge, bake._fit, lib.reset, bake.upright = merge, fit, reset, upright
bake.SHADOW = ((58, 30, 26), .68)      # warm, for terracotta and wood
if __name__ == '__main__':
    os.makedirs(f'{OUT}/items', exist_ok=True); fd, tmp = tempfile.mkstemp(suffix='.png'); os.close(fd); only = kw.get('only', 'upright,loose,shadow').split(',')
    for id in ids:
        if id == 'gift-final':
            old = json.load(open(os.path.join(LR, 'render/render.json')))['items'][id]; e = {k: old[k] for k in ('upright', 'ghost', 'shadow', 'open')}; merge('items', id, e)
            for v in e.values(): shutil.copy(os.path.join(LR, 'render', v['src']), f"{OUT}/{v['src']}")
            if 'shadow' in only: ground_gift()
        B.item(id, int(kw.get('samples', 112)), int(kw.get('px', 3)), [k for k in only if k == 'loose'] if id == 'gift-final' else only, tmp)
        if id in GROUND and GROUND[id][0] in only: ground(id, int(kw.get('px', 3)))
    os.remove(tmp)
