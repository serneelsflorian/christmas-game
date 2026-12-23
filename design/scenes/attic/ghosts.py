"""Closed shapes for easy mode's outlines: the game dashes an outline with rays from the centre, which turn into a starburst inside a gap (under the sled, in the wreath).
Run after scene_items.py: python ghosts.py (Pillow and numpy, no Blender)."""
import json, os
import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'render'); P = f'{R}/render.json'
CLOSE = {'sled': 5, 'wreath': 2.2}  # room units: gaps up to about twice this wide are closed


def closed(a, r):
    """Grow, fill what is enclosed, shrink again, smooth."""
    pad = 4 * r + 8; m = Image.new('L', (a.width + 2 * pad, a.height + 2 * pad)); m.paste(a.point(lambda v: 255 * (v > 110)), (pad, pad)); s = m
    m = disc(m, r); out = m.copy(); ImageDraw.floodfill(out, (0, 0), 128); m = out.point(lambda v: 0 if v == 128 else 255); m = ImageChops.invert(disc(ImageChops.invert(m), r)); m = ImageChops.lighter(m, s)
    return m.filter(ImageFilter.GaussianBlur(1.6)).point(lambda v: max(0, min(255, round((v - 90) * 3.4)))).crop((pad, pad, pad + a.width, pad + a.height))


def disc(m, r):
    """The mask grown by r px with a round brush."""
    a = np.asarray(m) > 127; o = a.copy()
    for t in np.linspace(0, 2 * np.pi, 48, endpoint=False): o |= np.roll(a, (round(r * np.sin(t)), round(r * np.cos(t))), (0, 1))
    return Image.fromarray((o * 255).astype('uint8'))


M = json.load(open(P))
for id, r in CLOSE.items():
    up = M['items'][id]['upright']; im = Image.open(f"{R}/{up['src']}").convert('RGBA'); k = im.width / up['rect'][2]
    g = Image.new('RGBA', im.size, (255, 255, 255, 0)); g.putalpha(closed(im.getchannel('A'), round(r * k))); src = f'items/{id}-ghost.webp'; g.save(f'{R}/{src}', 'WEBP', quality=60, method=6); M['items'][id]['ghost'] = {'src': src, 'rect': up['rect']}; print(id, os.path.getsize(f'{R}/{src}'))
json.dump(M, open(P, 'w'), indent=1)
