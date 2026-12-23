"""Bakes the items of the living room into render/ and merges them into render/render.json.

python scene_items.py [id ...] [samples=112] [px=3] [only=upright,loose,shadow]
Without ids: all items, the open present ("open") and the candle flame ("lit"). Several processes may run at once
with different ids. Only the keys "items" and "lit" of the manifest are touched.
"""
import fcntl, json, math, os, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import items as I
import bake, lib
import bpy
from mathutils import Vector
from PIL import Image, ImageChops, ImageEnhance, ImageFilter

OUT = os.path.join(HERE, 'render'); T = {i['id']: i for i in json.load(open(os.path.join(HERE, '../../targets.json')))['items']}
bake.SHADOW = ((62, 30, 12), .72)


def merge(section, key, data):
    """Read, change one entry, write: under a lock and with an atomic replace."""
    p = os.path.join(OUT, 'render.json')
    with open(os.path.join(tempfile.gettempdir(), 'living-room-render.lock'), 'w') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        m = json.load(open(p)) if os.path.exists(p) else {}
        s = m.setdefault(section, {}); s[key] = data if section == 'lit' else {**s.get(key, {}), **data}
        order = {k: n for n, k in enumerate(T)}; m[section] = dict(sorted(s.items(), key=lambda e: order.get(e[0], 99)))
        bake.write_manifest(p + '.items', m); os.replace(p + '.items', p)


def rig(kind=None):
    """The item light of the kit. low: the sun closer to the viewer, so shadows stay near the thing. hero: a warm rim from behind."""
    def f(warm=1.0):
        t, u, r = bake.TOWARD, bake.UP, Vector((1, 0, 0))
        if kind == 'low':
            lib.light('SUN', (t * 1.6 + u * .62 - r * .5) * 10, 2.7, '#FFF0D8', .22, (0, 0, 0)); lib.light('AREA', (t * .8 - u * .1 + r * .9) * 7, 120, '#FFD9B0', 5, (0, 0, 0)); lib.ambient('#E9CFD8', .5)
        else: lib.area_rig(warm)
        if kind == 'hero':
            for x, e in ((1, 150), (-1, 90)): lib.light('AREA', (u * 1.0 - t * .75 + r * x * .8) * 4, e, '#FFC878', 1.2, (0, 0, .2))
            lib.light('AREA', (t * .9 + u * 1.1 - r * .5) * 3, 28, '#FFF6E0', .7, (0, 0, .3))
    return f


def shade_shelf(path):
    """Books: darker towards the top, like the other books in the shade of the shelf."""
    im = Image.open(path).convert('RGBA'); h = im.height; g = Image.new('L', (1, h)); g.putdata([round(255 * (.80 + .2 * min(1, i / h / .75))) for i in range(h)]); g = g.resize(im.size)
    warm = Image.merge('RGB', [g.point(lambda v, k=k: round(255 - (255 - v) * k)) for k in (.6, 1.0, 1.65)]); a = im.getchannel('A'); im = ImageChops.multiply(im.convert('RGB'), warm); im.putalpha(a); im.save(path, 'WEBP', quality=88, method=6, alpha_quality=90)


def soft_shadow(e, path, out, right, down, blur, strength, limit=99, w=0):
    """Shadow of a hanging thing or a book on the wall close behind it: its own outline, moved to the lower right and blurred.
    It fades out `limit` units to the right of the item box (width w), where the next thing stands."""
    k = 2; m = 14; x, y, rw, rh = e['rect']; a = Image.open(path).convert('RGBA').getchannel('A').resize((round(rw * k), round(rh * k)), Image.LANCZOS)
    im = Image.new('L', (a.width + 2 * m * k, a.height + 2 * m * k)); im.paste(a, (round((m + right) * k), round((m + down) * k))); im = im.filter(ImageFilter.GaussianBlur(blur * k))
    edge = Image.new('L', (im.width, 1)); edge.putdata([round(255 * strength * max(0, min(1, (w + limit - (x - m + i / k)) / 3))) for i in range(im.width)])
    im = ImageChops.multiply(im, edge.resize(im.size)).point(lambda v: 0 if v < 3 else v); bb = im.getbbox(); c = Image.new('RGBA', im.size, (*bake.SHADOW[0], 0)); c.putalpha(im); c.crop(bb).save(out, 'WEBP', quality=60, method=6, alpha_quality=80)
    return [round(v, 2) for v in (x - m + bb[0] / k, y - m + bb[1] / k, (bb[2] - bb[0]) / k, (bb[3] - bb[1]) / k)]


def item(id, S, px, only, tmp):
    t = T[id]; ix, iy, w, h = I.INSET.get(id, (0, 0, t['width'], t['height'])); cx, cy = (t['width'] - w) / 2, (t['height'] - h) / 2; light = 'hero' if id == 'gift-final' else None; bake.area_rig = rig(light)
    fn = I.MODELS[id]; e = {}; f = lambda suffix: f'{OUT}/items/{id}{suffix}.webp'
    entry = lambda suffix, r, dx=cx, dy=cy: {'src': f'items/{id}{suffix}.webp', 'rect': [round(r[0] + dx, 2), round(r[1] + dy, 2), r[2], r[3]]}
    pose = I.POSE.get(id, {}); lf = I.LOOSE_MODELS.get(id, fn); easy = t.get('easy', {}).get('start'); turn = I.TURN.get(id) or (t['start']['rotation'], easy and easy['rotation'])
    if 'upright' in only:
        e['upright'] = entry('', bake.upright(fn, w, h, f(''), px, S, tmp=tmp), ix, iy)
        if id.startswith('book'): shade_shelf(f(''))
        if easy: e['ghost'] = e['upright']
    if 'loose' in only:
        e['loose'] = entry('-loose', bake.loose(lf, w, h, turn[0], f('-loose'), px, S, tmp=tmp, **pose))
        if (id, 'loose-easy') in I.LOW: bake.area_rig = rig('low')
        if easy: e['looseEasy'] = entry('-loose-easy', bake.loose(lf, w, h, turn[1], f('-loose-easy'), px, S, tmp=tmp, **pose))
    bake.area_rig = rig()
    if 'shadow' in only and id in I.SHADOW: e['shadow'] = entry('-shadow', bake.shadow(fn, w, h, f('-shadow'), 2, S, tmp=tmp), ix, iy)
    if 'shadow' in only and id in I.SOFT:
        up = e.get('upright') or json.load(open(os.path.join(OUT, 'render.json')))['items'][id]['upright']
        e['shadow'] = {'src': f'items/{id}-shadow.webp', 'rect': soft_shadow(up, f(''), f('-shadow'), *I.SOFT[id], w=t['width'])}
    merge('items', id, e)
    print(id, {k: v['rect'] for k, v in e.items()}, flush=True)


def open_present(S, px, tmp):
    """The opened present at exactly the size and place of the closed one. Its own floor shadow is
    baked in: gift-final-shadow is not needed under it."""
    t = T['gift-final']; w, h = t['width'], t['height']; lib.reset(True); g, k = bake._fit(I.MODELS['gift-final'], w, h); g.scale = (k,) * 3
    m = 60; bake._camera_at(g, w + 2 * m, h + 2 * m, px)
    for o in list(g.children_recursive): bpy.data.objects.remove(o)
    with lib.group((0, 0, 0), sc=k): I.gift_open_parts()
    bake._catcher(Vector((0, 0, 1))); rig('hero')(); bake.render(tmp, S)
    out = f'{OUT}/items/gift-final-open.webp'; im = Image.open(tmp).convert('RGBA'); im.putalpha(bake._clean(im, .24)); bake._soften(im).save(tmp)
    r = bake._trim(tmp, out, w + 2 * m, h + 2 * m, px, 84, w, h); merge('items', 'gift-final', {'open': {'src': 'items/gift-final-open.webp', 'rect': r}}); print('open', r, flush=True)


def lit_candle(S, px, tmp):
    """Flame and glow of the pillar candle at its target, in absolute room units."""
    t = T['candle-pillar']; ix, iy, w, h = I.INSET['candle-pillar']; x, y = t['target']['x'] + ix, t['target']['y'] + iy; lib.reset(True); g, k = bake._fit(I.MODELS['candle-pillar'], w, h); g.scale = (k,) * 3
    m = 34; bake._camera_at(g, w + 2 * m, h + 2 * m, px)
    for o in list(g.children_recursive): bpy.data.objects.remove(o)
    with lib.group((0, 0, 0), sc=k): I.flame_model((.014, 0, .27 + .02), .06)
    lib.area_rig(); bake.render(tmp, S); im = ImageEnhance.Color(Image.open(tmp).convert('RGBA')).enhance(1.5); a = im.getchannel('A'); bb = a.getbbox(); cx, cy = (bb[0] + bb[2]) / 2, bb[1] + (bb[3] - bb[1]) * .6
    R = 27 * px; glow = Image.new('RGBA', im.size, (255, 196, 104, 0)); al = Image.new('L', im.size)
    al.putdata([round(150 * max(0, 1 - math.hypot(i % im.width - cx, i // im.width - cy) / R) ** 2.1) for i in range(im.width * im.height)]); glow.putalpha(al); glow.alpha_composite(im)
    bb = glow.getchannel('A').getbbox(); os.makedirs(f'{OUT}/lit', exist_ok=True); glow.crop(bb).save(f'{OUT}/lit/lit-mantel-candle.webp', 'WEBP', quality=84, method=6, alpha_quality=90)
    r = [round(v, 2) for v in (x - m + bb[0] / px, y - m + bb[1] / px, (bb[2] - bb[0]) / px, (bb[3] - bb[1]) / px)]; merge('lit', 'lit-mantel-candle', {'src': 'lit/lit-mantel-candle.webp', 'rect': r}); print('lit', r, flush=True)


if __name__ == '__main__':
    kw = dict(a.split('=') for a in sys.argv[1:] if '=' in a); ids = [a for a in sys.argv[1:] if '=' not in a] or [*T, 'open', 'lit']
    S, px, only = int(kw.get('samples', 112)), int(kw.get('px', 3)), kw.get('only', 'upright,loose,shadow').split(',')
    os.makedirs(f'{OUT}/items', exist_ok=True); fd, tmp = tempfile.mkstemp(suffix='.png'); os.close(fd)
    for id in ids: open_present(S, px, tmp) if id == 'open' else lit_candle(S, px, tmp) if id == 'lit' else item(id, S, px, only, tmp)
    os.remove(tmp)
