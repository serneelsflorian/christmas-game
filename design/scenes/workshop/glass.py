"""The lantern's glass lets the light behind it through. The game draws the lit picture (render/lit/lit-lantern.webp) under
the lantern itself, so the upright picture gets see-through glass where that light burns. Run once after a new bake of
`lantern`:  python glass.py"""
import json, os
import numpy as np
from PIL import Image, ImageFilter
H = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(H, 'render')
m = json.load(open(R + '/render.json')); T = next(i for i in json.load(open(H + '/targets.json'))['items'] if i['id'] == 'lantern')['target']
up = m['items']['lantern']['upright']; lit = m['lit']['lit-lantern']; f = R + '/' + up['src']
im = Image.open(f).convert('RGBA'); x, y, w, h = up['rect']; k = im.width / w
L = Image.open(R + '/' + lit['src']).convert('RGBA'); lx, ly, lw, lh = lit['rect']
L = L.resize((round(lw * k), round(lh * k))); C = Image.new('RGBA', im.size); C.paste(L, (round((lx - T['x'] - x) * k), round((ly - T['y'] - y) * k)))
glow = np.asarray(C.split()[3], float) / 255; a = np.asarray(im, float); rgb = a[..., :3]
grey = (rgb.max(2) - rgb.min(2) < 26) & (rgb.min(2) > 105)  # glass, not the green metal nor the dark wire
mask = Image.fromarray((((glow > .9) & grey) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(.8))
if a[..., 3][(glow > .95) & grey].mean() > 200:
    a[..., 3] *= 1 - .9 * np.asarray(mask, float) / 255
    Image.fromarray(a.round().astype('uint8')).save(f, quality=88, method=6, alpha_quality=95)
    print('glass opened')
