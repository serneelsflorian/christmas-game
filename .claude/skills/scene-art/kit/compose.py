"""Composes a scene from its render.json, as the game draws it.
python compose.py <repo> <scene id> <out.png> [state=start|half|tidy] [mode=normal|easy] [w=390] [h=844] [px=2] [debug=0]"""
import sys, json, os
from PIL import Image, ImageDraw
repo, sid, out = sys.argv[1:4]; kw = dict(a.split('=') for a in sys.argv[4:])
state, mode = kw.get('state', 'start'), kw.get('mode', 'normal'); W, H, px = int(kw.get('w', 390)), int(kw.get('h', 844)), float(kw.get('px', 2))
sc = f'{repo}/design/scenes/{sid}'; cfg = json.load(open(f'{sc}/scene.json')); T = json.load(open(os.path.join(sc, cfg['layout']))); R = f'{sc}/render'; M = json.load(open(f'{R}/render.json'))
if M.get('layout'): T = json.load(open(f"{R}/{M['layout']}"))
s = min(W / 390, H / 844); ox, oy = (W - 390 * s) / 2, (H - 844 * s) / 2; k = s * px
C = Image.new('RGBA', (round(W * px), round(H * px)), M.get('edge', '#caa57f'))
def put(e, x=0, y=0, a=1.0):
    if not e: return
    im = Image.open(f"{R}/{e['src']}").convert('RGBA'); r = e['rect']
    im = im.resize((max(1, round(r[2] * k)), max(1, round(r[3] * k))), Image.LANCZOS)
    if a < 1: im.putalpha(im.getchannel('A').point(lambda v: round(v * a)))
    L = Image.new('RGBA', C.size, (0, 0, 0, 0)); L.paste(im, (round((ox + (x + r[0]) * s) * px), round((oy + (y + r[1]) * s) * px))); C.alpha_composite(L)
items = [i for i in T['items'] if mode in i['modes'] or (mode == 'easy' and i.get('easy', {}).get('decor'))]
play = [i for i in items if mode in i['modes']]
order = sorted(play, key=lambda i: bool(i.get('last')))
n = {'start': 0, 'half': len(play) // 2, 'tidy': len(play)}[state]
placed = {i['id'] for i in order[:n]} | {i['id'] for i in items if i not in play}; p = n / len(play)
def layer(name):
    e = M.get(name)
    if e: put({'src': e['off'], 'rect': e['rect']}); put({'src': e['on'], 'rect': e['rect']}, a=p) if p else None
layer('room')
for f in M.get('flames', []):      # above the room pictures, below everything else; full opacity, growing with progress
    if n and p >= f.get('from', 0):
        r = f['rect']; g = .35 + .65 * (p - f['from']) / (1 - f['from']) if f.get('grow') else 1; o = f.get('origin', [r[0] + r[2] / 2, r[1] + r[3]])
        put({'src': f['src'], 'rect': [o[0] + (r[0] - o[0]) * g, o[1] + (r[1] - o[1]) * g, r[2] * g, r[3] * g]})
slots = iter(T['basket']['slots'])
def draw(i):
    m = M['items'][i['id']]; t = i['target']
    if i['id'] in placed:
        if i.get('decoy'):
            b = next(slots); put(m['upright'], b['x'] + b['width'] / 2 - i['width'] / 2, b['y'] + b['height'] / 2 - i['height'] / 2)
        else:
            put(m.get('shadow'), t['x'], t['y']); put(m['upright'], t['x'], t['y'])
            if t.get('lit'): put(M['lit'][t['lit']])
    else:
        z = i['easy']['start'] if mode == 'easy' else i['start']
        put(m.get('looseEasy') if mode == 'easy' else m['loose'], z['x'], z['y'])
def back(i): return (i.get('decoy') or i['target'].get('layer') == 'back' if i['id'] in placed else (i['easy']['start'] if mode == 'easy' else i['start']).get('layer') == 'back')
for i in items:
    if back(i): draw(i)
layer('front')
for w in (True, False):
    for i in items:
        if not back(i) and (i['id'] in placed) == w: draw(i)
if kw.get('debug') == '1':
    d = ImageDraw.Draw(C)
    def bx(r, c): d.rectangle([(ox + r[0] * s) * px, (oy + r[1] * s) * px, (ox + (r[0] + r[2]) * s) * px, (oy + (r[1] + r[3]) * s) * px], outline=c, width=2)
    for i in items: t = i['target']; bx([t['x'], t['y'], t['width'], t['height']], '#00ffff')
    for c in T['cues']: bx(c['rect'], '#ff00ff')
    for o in T['occluders']:
        for r in o['rects']: bx(r, '#ffff00')
C.convert('RGB').save(out)
