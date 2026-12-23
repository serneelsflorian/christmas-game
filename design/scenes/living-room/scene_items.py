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
from PIL import Image, ImageEnhance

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


def item(id, S, px, only, tmp):
    t = T[id]; w, h = t['width'], t['height']; fn = I.MODELS[id]; e = {}; f = lambda suffix: f'{OUT}/items/{id}{suffix}.webp'
    entry = lambda suffix, rect: {'src': f'items/{id}{suffix}.webp', 'rect': rect}
    pose = I.POSE.get(id, {}); lf = I.LOOSE_MODELS.get(id, fn); easy = t.get('easy', {}).get('start'); turn = I.TURN.get(id) or (t['start']['rotation'], easy and easy['rotation'])
    if 'upright' in only:
        e['upright'] = entry('', bake.upright(fn, w, h, f(''), px, S, tmp=tmp))
        if easy: e['ghost'] = e['upright']
    if 'loose' in only:
        e['loose'] = entry('-loose', bake.loose(lf, w, h, turn[0], f('-loose'), px, S, tmp=tmp, **pose))
        if easy: e['looseEasy'] = entry('-loose-easy', bake.loose(lf, w, h, turn[1], f('-loose-easy'), px, S, tmp=tmp, **pose))
    if 'shadow' in only and id in I.STANDS: e['shadow'] = entry('-shadow', bake.shadow(fn, w, h, f('-shadow'), 2, S, tmp=tmp))
    merge('items', id, e)
    print(id, {k: v['rect'] for k, v in e.items()}, flush=True)


def open_present(S, px, tmp):
    """The opened present at exactly the size and place of the closed one. Its own floor shadow is
    baked in: gift-final-shadow is not needed under it."""
    t = T['gift-final']; w, h = t['width'], t['height']; lib.reset(True); g, k = bake._fit(I.MODELS['gift-final'], w, h); g.scale = (k,) * 3
    m = 60; bake._camera_at(g, w + 2 * m, h + 2 * m, px)
    for o in list(g.children_recursive): bpy.data.objects.remove(o)
    with lib.group((0, 0, 0), sc=k): I.gift_open_parts()
    bake._catcher(Vector((0, 0, 1))); lib.area_rig(); bake.render(tmp, S)
    out = f'{OUT}/items/gift-final-open.webp'; im = Image.open(tmp).convert('RGBA'); im.putalpha(bake._clean(im, .24)); bake._soften(im).save(tmp)
    r = bake._trim(tmp, out, w + 2 * m, h + 2 * m, px, 84, w, h); merge('items', 'gift-final', {'open': {'src': 'items/gift-final-open.webp', 'rect': r}}); print('open', r, flush=True)


def lit_candle(S, px, tmp):
    """Flame and glow of the pillar candle at its target, in absolute room units."""
    t = T['candle-pillar']; x, y, w, h = (t['target'][k] for k in ('x', 'y', 'width', 'height')); lib.reset(True); g, k = bake._fit(I.MODELS['candle-pillar'], w, h); g.scale = (k,) * 3
    m = 34; bake._camera_at(g, w + 2 * m, h + 2 * m, px)
    for o in list(g.children_recursive): bpy.data.objects.remove(o)
    with lib.group((0, 0, 0), sc=k): I.flame_model((.014, 0, .27 + .02), .06)
    lib.area_rig(); bake.render(tmp, S); im = ImageEnhance.Color(Image.open(tmp).convert('RGBA')).enhance(1.9); a = im.getchannel('A'); bb = a.getbbox(); cx, cy = (bb[0] + bb[2]) / 2, bb[1] + (bb[3] - bb[1]) * .6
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
