"""Papers of the UI (V8, #74): cotton paper with deckled edges, the embossed green card front with its foil border.
Computed as height fields lit from the top left, like the rooms: python paper.py. Sizes in CSS px. Output: design/ui/*.webp"""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
HERE = os.path.dirname(os.path.abspath(__file__)); rng = np.random.default_rng(74)


def noise(h, w, cell, octaves=4, gain=.55):
    out = np.zeros((h, w)); amp = 1; tot = 0
    for _ in range(octaves):
        g = rng.random((max(2, int(h / cell) + 2), max(2, int(w / cell) + 2)))
        out += amp * np.asarray(Image.fromarray((g * 255).astype('uint8')).resize((w, h), Image.BICUBIC), float) / 255; tot += amp; amp *= gain; cell = max(1, cell / 2)
    return out / tot


def fibres(h, w, n, length, width=1):
    im = Image.new('L', (w, h), 0); d = ImageDraw.Draw(im)
    for _ in range(n):
        x, y, a = rng.random() * w, rng.random() * h, rng.random() * 6.28; pts = [(x, y)]
        for _ in range(6): a += rng.normal(0, .45); x += np.cos(a) * length / 6; y += np.sin(a) * length / 6; pts.append((x, y))
        d.line(pts, fill=int(90 + rng.random() * 165), width=width)
    return np.asarray(im.filter(ImageFilter.GaussianBlur(.6)), float) / 255


def shade(z, k):
    """Light from the top left on a height field."""
    gy, gx = np.gradient(z); return np.clip(1 + k * (gx * .75 + gy), .55, 1.4)


def hexa(c): return np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)], float)


def deckle(h, w, inset, rough, scale):
    """Coverage 0..1 of a sheet with torn-soft edges."""
    y, x = np.mgrid[0:h, 0:w]; d = np.minimum(np.minimum(x, w - 1 - x), np.minimum(y, h - 1 - y)).astype(float)
    n = (noise(h, w, 9 * scale, 4, .6) - .5) * 2 * rough + (noise(h, w, 60 * scale, 1) - .5) * rough * 1.2
    return d - inset + n


def save(name, rgb, a, q=80):
    im = np.dstack([np.clip(rgb, 0, 255), np.clip(a, 0, 1) * 255]).astype('uint8'); p = os.path.join(HERE, name + '.webp')
    Image.fromarray(im, 'RGBA').save(p, 'WEBP', quality=q, method=6, alpha_quality=80); print(name, im.shape, os.path.getsize(p))


def sheet(name, w, h, px, col, q, rough=.9, grain=1.0, cut=None, relief=1.0):
    """cut: where the CSS cuts the sheet in nine (CSS px); the paper is plain there, so the stretched parts meet unseen."""
    W, H = round(w * px), round(h * px)
    d = deckle(H, W, 1.1 * px, rough * px, px)
    z = noise(H, W, 5 * px, 4, .7) * 2.2 * grain + fibres(H, W, int(W * H / 900), 16 * px) * .5 * grain
    lift = np.clip(d / (2.2 * px), 0, 1); lift = 1 - (1 - lift) ** 2                 # the feathered edge is thinner
    lit = shade(z + lift * 1.6 * px * relief, .055)
    tone = 1 + (noise(H, W, 90 * px, 2) - .5) * .045
    if cut:
        y, x = np.mgrid[0:H, 0:W] / px; k = np.ones((H, W))
        for v, L in ((x, w), (y, h)): k *= np.clip((np.minimum(np.abs(v - cut), np.abs(v - (L - cut))) - .8) / 3, 0, 1)
        tone = 1 + (tone - 1) * k; rim = np.clip(1 - d / (5 * px), 0, 1); lit = 1 + (lit - 1) * np.maximum(k, rim)
    rgb = hexa(col)[None, None] * (lit * tone)[..., None]
    edge = np.clip(1 - d / (5 * px), 0, 1)[..., None] ** 2; rgb = rgb * (1 - edge * np.array([.04, .075, .13]))
    save(name, rgb, np.clip(d / (.7 * px) + .5, 0, 1), q)


def draw(W, H, px, fn):
    s = 3; im = Image.new('L', (W * s, H * s), 0); fn(ImageDraw.Draw(im), px * s); return np.asarray(im.resize((W, H), Image.LANCZOS), float) / 255


def flake(d, x, y, r, k, t):
    for i in range(6):
        a = i * np.pi / 3 + np.pi / 6; c, s = np.cos(a), np.sin(a); d.line([(x * k, y * k), ((x + c * r) * k, (y + s * r) * k)], fill=255, width=round(t * k))
        for q, l in ((.5, .3), (.78, .2)):
            for b in (-.9, .9): d.line([((x + c * r * q) * k, (y + s * r * q) * k), ((x + c * r * q + np.cos(a + b) * r * l) * k, (y + s * r * q + np.sin(a + b) * r * l) * k)], fill=255, width=round(t * k))


def star(d, x, y, r, k):
    """A small five-pointed foil star; under 5 px a foil dot."""
    if r < 5: d.ellipse([(x - r * .42) * k, (y - r * .42) * k, (x + r * .42) * k, (y + r * .42) * k], fill=255); return
    d.polygon([((x + np.sin(i * np.pi / 5) * (r if i % 2 == 0 else r * .48)) * k, (y - np.cos(i * np.pi / 5) * (r if i % 2 == 0 else r * .48)) * k) for i in range(10)], fill=255)


def branch(d, x, y, ang, L, k, flip=1):
    """A fir twig: a stem with needles."""
    px_, py_ = x, y
    for i in range(25):
        t = i / 24; a = ang + flip * t * .55; nx, ny = px_ + np.cos(a) * L / 25, py_ + np.sin(a) * L / 25
        d.line([(px_ * k, py_ * k), (nx * k, ny * k)], fill=255, width=round(1.6 * k)); n = 13 * (1 - t * .55)
        for b in (-1, 1): d.line([(nx * k, ny * k), ((nx + np.cos(a + b * .75) * n) * k, (ny + np.sin(a + b * .75) * n) * k)], fill=255, width=round(1.25 * k))
        px_, py_ = nx, ny


def front(name, w, h, px, q):
    """The inside top panel of the christmas card: pine paper, pressed snow, stars and fir, a foil line."""
    W, H = round(w * px), round(h * px); m = 11
    def pattern(d, k):
        for x, y, r in ((44, 42, 15), (298, 60, 16), (112, 30, 9), (232, 34, 11), (36, 96, 8), (268, 104, 8), (78, 74, 6), (300, 112, 5)): flake(d, x, y, r, k, 1.5)
    def dots(d, k):
        for x, y, r in ((80, 30, 1.6), (140, 52, 1.4), (200, 26, 1.7), (262, 28, 1.4), (60, 66, 1.4), (276, 82, 1.6), (100, 98, 1.5), (246, 72, 1.4), (30, 72, 1.3), (312, 88, 1.3), (170, 34, 1.2), (24, 28, 1.3), (318, 30, 1.4), (120, 72, 1.3)): d.ellipse([(x - r) * k, (y - r) * k, (x + r) * k, (y + r) * k], fill=255)
    def foil(d, k):
        for x, y, r in ((152, 27, 6.5), (206, 58, 4), (90, 50, 5.5), (250, 50, 5), (62, 112, 4.5), (282, 126, 4.5), (178, 20, 3.5), (118, 66, 3.5)): star(d, x, y, r, k)
        r = 10; b = [m * k, m * k, (w - m) * k, (h + 40) * k]
        d.rounded_rectangle(b, radius=r * k, outline=255, width=round(1.5 * k)); d.rounded_rectangle([b[0] + 4 * k, b[1] + 4 * k, b[2] - 4 * k, b[3]], radius=(r - 3) * k, outline=255, width=max(1, round(.6 * k)))
    def fir(d, k):
        for s in (0, 1):
            f = (lambda v: v) if s == 0 else (lambda v: w - v); g = 1 if s == 0 else -1
            for (x, y, a, L) in ((16, h + 4, -1.0, 92), (18, h + 2, -.42, 112), (15, h - 26, -1.3, 62)): branch(d, f(x), y, a if s == 0 else np.pi - a, L, k, g)
    P, D, F, B = (draw(W, H, px, f) for f in (pattern, dots, foil, fir))
    blur = lambda a, r: np.asarray(Image.fromarray((a * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(r * px)), float) / 255
    d = deckle(H + 40, W, 1.1 * px, .8 * px, px)[:H]
    z = noise(H, W, 5 * px, 4, .7) * 1.8 + fibres(H, W, int(W * H / 1000), 14 * px) * .4
    emb = (blur(P, .45) + blur(D, .4)) * 1.5 * px * .8 + blur(B, .5) * 1.4 * px
    lift = np.clip(d / (2.2 * px), 0, 1); lift = 1 - (1 - lift) ** 2
    lit = shade(z + emb + lift * 1.4 * px, .085)
    yy, xx = np.mgrid[0:H, 0:W]; t = yy / H; vig = 1.06 - .16 * np.abs(xx / W - .42) * 2 - .14 * t ** 3
    base = hexa('#1D5C45')[None, None] * (1 - .16 * B[..., None]) * np.array([1, 1, 1]) + (P + D)[..., None] * np.array([26, 30, 24])
    rgb = base * (lit * vig * (1 + (noise(H, W, 80 * px, 2) - .5) * .06))[..., None]
    sheen = .5 + .5 * np.sin(xx / px / 26 + yy / px / 34 + noise(H, W, 50 * px, 2) * 5); ramp = np.array([[150, 101, 38], [214, 165, 80], [255, 231, 168]])
    g = np.where(sheen[..., None] < .5, ramp[0] + (ramp[1] - ramp[0]) * sheen[..., None] * 2, ramp[1] + (ramp[2] - ramp[1]) * (sheen[..., None] * 2 - 1)) * shade(blur(F, .35) * 1.4 * px, .12)[..., None]
    rgb = rgb * (1 - F[..., None]) + g * F[..., None]
    save(name, rgb, np.clip(d / (.7 * px) + .5, 0, 1), q)


def burst(name, size, q):
    """The light out of the open box: uneven soft shafts and a bright heart, warm white on clear."""
    y, x = np.mgrid[0:size, 0:size]; c = (size - 1) / 2; dx, dy = (x - c) / c, (y - c) / c; d = np.hypot(dx, dy); a = np.arctan2(dy, dx)
    rays = np.zeros_like(d)
    for i in range(13):
        a0 = i * 2 * np.pi / 13 + rng.normal(0, .12); w = .1 + rng.random() * .13; k = .35 + rng.random() * .65; L = .7 + rng.random() * .3
        t = (a - a0 + np.pi) % (2 * np.pi) - np.pi; rays = np.maximum(rays, k * np.exp(-(t / w) ** 2) * np.clip(1 - d / L, 0, 1) ** 1.1)
    core = np.exp(-(d / .3) ** 2) * .9; halo = np.clip(1 - d, 0, 1) ** 1.8 * .5
    al = np.clip(core + halo + rays * .5, 0, 1); al *= np.clip((1 - d) / .12, 0, 1)
    t = np.clip(core + .25 * rays, 0, 1)[..., None]; rgb = hexa('#FFCB6E') * (1 - t) + hexa('#FFF8E2') * t
    save(name, rgb, al, q)


def corners(name, w, px, q):
    """Four paper photo corners from an album, cut in nine by the CSS around the print."""
    W = round(w * px); y, x = np.mgrid[0:W, 0:W] / px; u, v = np.minimum(x, w - x), np.minimum(y, w - y)
    d = 21 - (u + v)                                                # inside the corner's triangle
    al = np.clip(d * px * .7 + .5, 0, 1); z = noise(W, W, 4 * px, 3) * 1.5 + np.clip(d / 1.2, 0, 1) * 1.6 * px
    lit = shade(z, .07); fold = np.clip(1 - np.minimum(u, v) / 1.6, 0, 1); line = np.exp(-((d - 3.2) / .45) ** 2)
    rgb = hexa('#1D5C45')[None, None] * (lit * (1 + .22 * fold))[..., None]; rgb = rgb * (1 - .75 * line[..., None]) + hexa('#D9AE5C') * .75 * line[..., None]
    save(name, rgb, al, q)


sheet('sheet', 200, 260, 2, '#FAF0DC', 72, grain=1.9, cut=12)
sheet('slip', 140, 64, 3, '#FAF0DC', 86, rough=.7, grain=.7, cut=12, relief=2)
front('card-front', 334, 150, 2.5, 72)
burst('burst', 420, 50)
corners('corners', 60, 3, 80)
