"""Bakes the things of Santa's workshop into render/items/ with the living room's bake (../living-room/scene_items.py).

python scene_items.py [id ... | lit-lantern] [samples=96] [px=3] [only=upright,loose,shadow] [threads=0] [manifest=render/render.json] [out=render] [targets=targets.json]
Start angles come from targets.json (or items.TURN). Several processes may run at once with different ids. Only the keys "items"
and "lit" of the manifest are touched. This scene has no easy mode: no ghosts, no easy poses, no big present.
"""
import fcntl, importlib.util, json, math, os, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); LR = os.path.join(HERE, '../living-room'); sys.path.insert(0, HERE)
import items as I                                                   # before the living room's script, which then uses these items
import bake, lib
from PIL import Image
spec = importlib.util.spec_from_file_location('living_room_bake', os.path.join(LR, 'scene_items.py')); B = importlib.util.module_from_spec(spec); spec.loader.exec_module(B)
sys.path.insert(0, HERE); kw = dict(a.split('=') for a in sys.argv[1:] if '=' in a); T = {i['id']: {k: v for k, v in i.items() if k != 'easy'} for i in json.load(open(kw.get('targets', os.path.join(HERE, 'targets.json'))))['items']}
LIT = [t['target']['lit'] for t in T.values() if 'lit' in t['target']]; ids = [a for a in sys.argv[1:] if '=' not in a] or [*T, *LIT]
B.T = T; B.OUT = OUT = kw.get('out', os.path.join(HERE, 'render')); MANIFEST = kw.get('manifest', os.path.join(OUT, 'render.json')); S, PX = int(kw.get('samples', 96)), int(kw.get('px', 3))


def merge(section, key, data):
    with open(os.path.join(tempfile.gettempdir(), 'workshop-render.lock'), 'w') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX); m = json.load(open(MANIFEST)) if os.path.exists(MANIFEST) else {}
        s = m.setdefault(section, {}); s[key] = {**s.get(key, {}), **data}; order = {k: n for n, k in enumerate(T)}; m[section] = dict(sorted(s.items(), key=lambda e: order.get(e[0], 99)))
        bake.write_manifest(MANIFEST + '.new', m); os.replace(MANIFEST + '.new', MANIFEST)


def fit(fn, w, h, _fit=bake._fit):
    """A separate loose model keeps the scale of the upright one."""
    if not hasattr(fn, 'like'): return _fit(fn, w, h)
    k = _fit(fn.like, w, h)[1]; lib.reset(True); return bake._build(fn)[0], k


def reset(film=False, _reset=lib.reset):
    s = _reset(film); n = int(kw.get('threads', 0)); s.render.threads_mode = 'FIXED' if n else 'AUTO'; s.render.threads = n or s.render.threads; return s


def loose(fn, w, h, rot, out, *a, _loose=bake.loose, **k):
    """The pitch depends on the angle on the floor, so that every thing is seen as items.NET says."""
    return _loose(fn, w, h, rot, out, *a, **{**k, **I.pose(os.path.basename(out).split('-loose')[0], rot)})


def lit(key, tmp):
    """lit-lantern, shown once the lantern hangs on its hook: its glass shining, with a warm glow round it. Absolute room units."""
    t = next(t for t in T.values() if t['target'].get('lit') == key); w, h = t['width'], t['height']; x, y = t['target']['x'], t['target']['y']; lib.reset(True); g, k = bake._fit(I.lantern, w, h); g.scale = (k,) * 3; m = 50; bake._camera_at(g, w + 2 * m, h + 2 * m, PX)
    for o in list(g.children_recursive): B.bpy.data.objects.remove(o)
    with lib.group((0, 0, 0), sc=k): I.lantern(lit=True)
    lib.area_rig(); bake.render(tmp, S); r, g_, b, al = Image.open(tmp).convert('RGBA').split(); im = Image.merge('RGBA', (r, g_.point(lambda v: round(v * .93)), b.point(lambda v: round(v * .56)), al)); bb = al.getbbox(); cx, cy = (bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2; R = 46 * PX
    glow = Image.new('RGBA', im.size, (255, 196, 104, 0)); al = Image.new('L', im.size); al.putdata([round(150 * max(0, 1 - math.hypot(i % im.width - cx, i // im.width - cy) / R) ** 1.9) for i in range(im.width * im.height)]); glow.putalpha(al); glow.alpha_composite(im)
    bb = glow.getchannel('A').getbbox(); os.makedirs(f'{OUT}/lit', exist_ok=True); glow.crop(bb).save(f'{OUT}/lit/{key}.webp', 'WEBP', quality=84, method=6, alpha_quality=90)
    r = [round(v, 2) for v in (x - m + bb[0] / PX, y - m + bb[1] / PX, (bb[2] - bb[0]) / PX, (bb[3] - bb[1]) / PX)]; merge('lit', key, {'src': f'lit/{key}.webp', 'rect': r}); print(key, r, flush=True)


B.merge, bake._fit, lib.reset, bake.loose = merge, fit, reset, loose
bake.SHADOW = ((52, 34, 36), .66)
if __name__ == '__main__':
    os.makedirs(f'{OUT}/items', exist_ok=True); fd, tmp = tempfile.mkstemp(suffix='.png'); os.close(fd)
    for id in ids:
        if id in LIT: lit(id, tmp)
        else: B.item(id, S, PX, kw.get('only', 'upright,loose,shadow').split(','), tmp)
    os.remove(tmp)
