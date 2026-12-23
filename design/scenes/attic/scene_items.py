"""Bakes the things of the attic into render/items/ with the living room's bake (../living-room/scene_items.py).

python scene_items.py [id ... | lit-lantern-star | lit-lantern-heart | lit-lantern-moon] [samples=112] [px=3] [only=upright,loose,shadow] [threads=0] [manifest=render/render.json]
Start angles come from targets.json (or items.TURN). Several processes may run at once with different ids. Only the key "items" of
the manifest is touched. The big present: only its loose poses are baked, the other pictures are the living room's own.
"""
import fcntl, importlib.util, json, math, os, shutil, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); LR = os.path.join(HERE, '../living-room'); sys.path.insert(0, HERE)
import items as I                                                   # before the living room's script, which then uses these items
import bake, lib
from PIL import Image, ImageChops, ImageFilter
spec = importlib.util.spec_from_file_location('living_room_bake', os.path.join(LR, 'scene_items.py')); B = importlib.util.module_from_spec(spec); spec.loader.exec_module(B)
sys.path.insert(0, HERE); B.OUT = OUT = os.path.join(HERE, 'render'); B.T = T = {i['id']: i for i in json.load(open(os.path.join(HERE, 'targets.json')))['items']}
LIT = [t['target']['lit'] for t in T.values() if 'lit' in t['target']]; kw = dict(a.split('=') for a in sys.argv[1:] if '=' in a); ids = [a for a in sys.argv[1:] if '=' not in a] or [*T, *LIT]; MANIFEST = kw.get('manifest', os.path.join(OUT, 'render.json'))


def merge(section, key, data):
    with open(os.path.join(tempfile.gettempdir(), 'attic-render.lock'), 'w') as lock:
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
    """The pitch depends on the angle on the floor, so that every thing is seen as items.NET says."""
    id = os.path.basename(out).split('-loose')[0]; r = _loose(fn, w, h, rot, out, *a, **{**k, **I.pose(id, rot)})
    if id in I.GROUND: ground(out, r[2])
    return r


def ground(path, w):
    """A dark contact shadow close under a lying thing, behind it: its own outline, a little lower and blurred."""
    im = Image.open(path).convert('RGBA'); k = im.width / w; solid = im.getchannel('A').point(lambda v: 255 if v > 235 else 0); s = Image.new('L', im.size); s.paste(solid, (round(1.0 * k), round(2.4 * k)))
    s = s.filter(ImageFilter.GaussianBlur(1.1 * k)).point(lambda v: round(v * .80)); b = Image.new('RGBA', im.size, (24, 18, 30, 0)); b.putalpha(s); b.alpha_composite(im); b.save(path, 'WEBP', quality=84, method=6, alpha_quality=90)


def lit(key, S, px, tmp):
    """lit-lantern-*, shown once that lantern hangs on its hook: its pane and window shining, with a warm glow round it. Absolute room units."""
    t = next(t for t in T.values() if t['target'].get('lit') == key); kind = key.split('-')[-1]; w, h = t['width'], t['height']; x, y = t['target']['x'], t['target']['y']; lib.reset(True); g, k = bake._fit(I.MODELS[t['id']], w, h); g.scale = (k,) * 3; m = 50; bake._camera_at(g, w + 2 * m, h + 2 * m, px)
    for o in list(g.children_recursive): B.bpy.data.objects.remove(o)
    with lib.group((0, 0, 0), sc=k): I.lantern(kind, lit=True)
    lib.area_rig(); bake.render(tmp, S); im = Image.open(tmp).convert('RGBA'); bb = im.getchannel('A').getbbox(); cx, cy = (bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2; R = 46 * px
    glow = Image.new('RGBA', im.size, (255, 196, 104, 0)); al = Image.new('L', im.size); al.putdata([round(150 * max(0, 1 - math.hypot(i % im.width - cx, i // im.width - cy) / R) ** 1.9) for i in range(im.width * im.height)]); glow.putalpha(al); glow.alpha_composite(im)
    bb = glow.getchannel('A').getbbox(); os.makedirs(f'{OUT}/lit', exist_ok=True); glow.crop(bb).save(f'{OUT}/lit/{key}.webp', 'WEBP', quality=84, method=6, alpha_quality=90)
    r = [round(v, 2) for v in (x - m + bb[0] / px, y - m + bb[1] / px, (bb[2] - bb[0]) / px, (bb[3] - bb[1]) / px)]; merge('lit', key, {'src': f'lit/{key}.webp', 'rect': r}); print(key, r, flush=True)


def soft_shadow(e, path, out, *a, _soft=B.soft_shadow, **k):
    """The scarf's shadow starts under its hoop: inside the hoop the neck stays light."""
    r = _soft(e, path, out, *a, **k)
    if 'scarf' in os.path.basename(out):
        im = Image.open(out).convert('RGBA'); u = im.height / r[3]; f = Image.new('L', (1, im.height)); f.putdata([round(255 * max(0, min(1, (r[1] + j / u - 15) / 6))) for j in range(im.height)])
        im.putalpha(ImageChops.multiply(im.getchannel('A'), f.resize(im.size))); im.save(out, 'WEBP', quality=60, method=6, alpha_quality=80)
    return r


B.soft_shadow, B.merge, bake._fit, lib.reset, bake.upright, bake.loose = soft_shadow, merge, fit, reset, upright, loose
bake.SHADOW = ((52, 34, 36), .66)
if __name__ == '__main__':
    os.makedirs(f'{OUT}/items', exist_ok=True); fd, tmp = tempfile.mkstemp(suffix='.png'); os.close(fd); only = kw.get('only', 'upright,loose,shadow').split(',')
    for id in ids:
        if id in LIT: lit(id, int(kw.get('samples', 112)), int(kw.get('px', 3)), tmp); continue
        if id == 'gift-final':
            old = json.load(open(os.path.join(LR, 'render/render.json')))['items'][id]; e = {k: old[k] for k in ('upright', 'ghost', 'shadow', 'open')}; merge('items', id, e)
            for v in e.values(): shutil.copy(os.path.join(LR, 'render', v['src']), f"{OUT}/{v['src']}")
        B.item(id, int(kw.get('samples', 112)), int(kw.get('px', 3)), ['loose'] if id == 'gift-final' else only, tmp)
    os.remove(tmp)
