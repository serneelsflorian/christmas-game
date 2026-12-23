"""Bakes the things of the bedroom into render/items/ with the living room's bake (../living-room/scene_items.py).

python scene_items.py [id ... | lit] [samples=112] [px=3] [only=upright,loose,shadow] [threads=0] [manifest=render/render.json]
Start angles come from targets.json (or items.TURN). Several processes may run at once with different ids. Only the key "items" of
the manifest is touched. The big present: only its loose poses are baked, the other pictures are the living room's own.
"""
import fcntl, importlib.util, json, math, os, shutil, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); LR = os.path.join(HERE, '../living-room'); sys.path.insert(0, HERE)
import items as I                                                   # before the living room's script, which then uses these items
import bake, lib
from PIL import Image, ImageEnhance
spec = importlib.util.spec_from_file_location('living_room_bake', os.path.join(LR, 'scene_items.py')); B = importlib.util.module_from_spec(spec); spec.loader.exec_module(B)
sys.path.insert(0, HERE); B.OUT = OUT = os.path.join(HERE, 'render'); B.T = T = {i['id']: i for i in json.load(open(os.path.join(HERE, 'targets.json')))['items']}
kw = dict(a.split('=') for a in sys.argv[1:] if '=' in a); ids = [a for a in sys.argv[1:] if '=' not in a] or [*T, 'lit']; MANIFEST = kw.get('manifest', os.path.join(OUT, 'render.json'))


def merge(section, key, data):
    with open(os.path.join(tempfile.gettempdir(), 'bedroom-render.lock'), 'w') as lock:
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
    id = os.path.basename(out).split('-loose')[0]; k = {**k, **I.pose(id, rot)}
    return tight(I.FLOOR_AT[id], fn, w, h, rot, out, *a, **k) if id in I.FLOOR_AT else _loose(fn, w, h, rot, out, *a, **k)


def tight(at, fn, w, h, rot, out, px=3, *a, _loose=bake.loose, _catcher=bake._catcher, **k):
    """A thing that lies right in front of a wall: baked without the floor, then a close contact shadow is laid under it, only below at[0] (in its box); the picture moves at[1] down."""
    from PIL import ImageChops, ImageFilter
    bake._catcher = lambda *q, **o: None; r = _loose(fn, w, h, rot, out, px, *a, **k); bake._catcher = _catcher; im = Image.open(out).convert('RGBA'); m = 6 * px; big = Image.new('RGBA', (im.width + 2 * m, im.height + 2 * m)); big.paste(im, (m, m)); al = big.getchannel('A'); y0 = (at[0] - at[1] - r[1]) * px + m
    sh = lambda dx, dy, b, s: ImageChops.offset(al, round(dx * px), round(dy * px)).filter(ImageFilter.GaussianBlur(b * px)).point(lambda v: round(v * s))
    s = ImageChops.lighter(sh(.3, 1.3, .5, .92), sh(1.2, 2.2, 1.5, .60)); ramp = Image.new('L', (1, big.height)); ramp.putdata([round(255 * max(0, min(1, (y - y0) / (1.5 * px)))) for y in range(big.height)]); s = ImageChops.multiply(s, ramp.resize(big.size))
    c = Image.new('RGBA', big.size, (*bake.SHADOW[0], 0)); c.putalpha(s); c.alpha_composite(big); bb = c.getchannel('A').point(lambda v: 255 if v > 5 else 0).getbbox(); c.crop(bb).save(out, 'WEBP', quality=84, method=6, alpha_quality=90)
    return [round(v, 2) for v in (r[0] + (bb[0] - m) / px, r[1] + at[1] + (bb[1] - m) / px, (bb[2] - bb[0]) / px, (bb[3] - bb[1]) / px)]


def lit(S, px, tmp):
    """lit-nightlight, shown once the night light is in its socket: its moon and star shining, with a warm glow on the wall round it. Absolute room units."""
    t = T['nightlight']; w, h = t['width'], t['height']; x, y = t['target']['x'], t['target']['y']; lib.reset(True); g, k = bake._fit(I.MODELS['nightlight'], w, h); g.scale = (k,) * 3; m = 62; bake._camera_at(g, w + 2 * m, h + 2 * m, px)
    for o in list(g.children_recursive): B.bpy.data.objects.remove(o)
    with lib.group((0, 0, 0), sc=k): I.nightlight(lit=True)
    lib.area_rig(); bake.render(tmp, S); im = ImageEnhance.Color(Image.open(tmp).convert('RGBA')).enhance(1.9); a = im.getchannel('A'); bb = a.getbbox(); cx, cy = (bb[0] + bb[2]) / 2, bb[1] + (bb[3] - bb[1]) * .42; R = 58 * px
    glow = Image.new('RGBA', im.size, (255, 172, 62, 0)); al = Image.new('L', im.size); al.putdata([round(190 * max(0, 1 - math.hypot(i % im.width - cx, i // im.width - cy) / R) ** 1.9) for i in range(im.width * im.height)]); glow.putalpha(al); glow.alpha_composite(im)
    bb = glow.getchannel('A').getbbox(); os.makedirs(f'{OUT}/lit', exist_ok=True); glow.crop(bb).save(f'{OUT}/lit/lit-nightlight.webp', 'WEBP', quality=84, method=6, alpha_quality=90)
    r = [round(v, 2) for v in (x - m + bb[0] / px, y - m + bb[1] / px, (bb[2] - bb[0]) / px, (bb[3] - bb[1]) / px)]; merge('lit', 'lit-nightlight', {'src': 'lit/lit-nightlight.webp', 'rect': r}); print('lit', r, flush=True)


B.merge, bake._fit, lib.reset, bake.upright, bake.loose = merge, fit, reset, upright, loose
bake.SHADOW = ((52, 34, 36), .66)
if __name__ == '__main__':
    os.makedirs(f'{OUT}/items', exist_ok=True); fd, tmp = tempfile.mkstemp(suffix='.png'); os.close(fd); only = kw.get('only', 'upright,loose,shadow').split(',')
    for id in ids:
        if id == 'lit': lit(int(kw.get('samples', 112)), int(kw.get('px', 3)), tmp); continue
        if id == 'gift-final':
            old = json.load(open(os.path.join(LR, 'render/render.json')))['items'][id]; e = {k: old[k] for k in ('upright', 'ghost', 'shadow', 'open')}; merge('items', id, e)
            for v in e.values(): shutil.copy(os.path.join(LR, 'render', v['src']), f"{OUT}/{v['src']}")
        B.item(id, int(kw.get('samples', 112)), int(kw.get('px', 3)), ['loose'] if id == 'gift-final' else only, tmp)
    os.remove(tmp)
