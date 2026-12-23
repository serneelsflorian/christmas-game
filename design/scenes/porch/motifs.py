"""Shared pattern models of the porch: a thing and its cue in the room use the SAME function, so they match exactly.

Flat motifs lie in the x/z plane, centred on (0, 0, 0), and face -y. (w, h) = the panel they fill. Units: 1 = 100 room px.
  mittens  heart  diamond  star      wellies  drop  zigzag  checks      baubles  flake  stripes  dots
motif(kind, w, h)           the motif alone, raised
tag(kind, w, h, hole=False) the cue card: cream rim, a panel in the thing's colour, its motif. Front at y = -.02, back at y = .03
fir_tag(kind)  mitten_tag(kind)  tray_tag(kind)   the same card in the size of its cue rects in ../targets.json
wrap(fn, radius)            builds fn() and bends it round a mug, a boot shaft or a hat (radius: number or function of z)
"""
import importlib.util, math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.append(os.path.join(HERE, '../../../.claude/skills/scene-art/kit'))
from lib import box, cyl, extr, group, mat, tube
_s = importlib.util.spec_from_file_location('office_motifs', os.path.join(HERE, '../office/motifs.py')); _m = importlib.util.module_from_spec(_s); _s.loader.exec_module(_m)
wrap = _m.wrap

RED, GREEN, GOLD, BLUE, CREAM, BERRY = '#C9302C', '#2A7D55', '#F0B23C', '#3F7FBF', '#FFF6E6', '#8A1B22'
PAIRS = {                              # kind: (ground, motif)
    'heart': (RED, CREAM), 'diamond': (GREEN, CREAM), 'star': (GOLD, BERRY),
    'drop': (GREEN, CREAM), 'zigzag': (BLUE, CREAM), 'checks': (RED, CREAM),
    'flake': (BLUE, CREAM), 'stripes': (RED, CREAM), 'dots': ('#FFC83A', BERRY),
}
MITTENS, WELLIES, BAUBLES = ('heart', 'diamond', 'star'), ('drop', 'zigzag', 'checks'), ('flake', 'stripes', 'dots')
paint = lambda h: mat(h, .5, .03, 0)


def motif(kind, w, h, m=None, y=-.01, t=.02):
    """The motif alone. m: its material (default: painted in its own colour)."""
    m = m or paint(PAIRS[kind][1]); r = min(w, h) / 2; pi = math.pi
    if kind == 'heart':
        p = [(0, .50, 1), (.30, .86), (.72, .84), (.94, .44), (.64, -.16), (0, -.86, 1), (-.64, -.16), (-.94, .44), (-.72, .84), (-.30, .86)]
        extr([(a[0] * r * .94, a[1] * r * .94, *a[2:]) for a in p], t, m, (0, y, 0), bev=.003)
    if kind == 'diamond': extr([(0, r * .98, 1), (r * .74, 0, 1), (0, -r * .98, 1), (-r * .74, 0, 1)], t, m, (0, y, 0), bev=.003)
    if kind == 'star':
        p = []
        for i in range(10): q = r * (1.0 if i % 2 == 0 else .48); a = pi / 2 + i * pi / 5; p.append((q * math.cos(a), q * math.sin(a) - r * .06, 1))
        extr(p, t, m, (0, y, 0), bev=.003)
    if kind == 'drop':                                                      # one fat raindrop
        c, q = -.30, .64; a0 = math.radians(35); p = [(0, r * 1.0, 1)] + [(r * q * math.cos(a0 - (pi + 2 * a0) * i / 14), r * (c + q * math.sin(a0 - (pi + 2 * a0) * i / 14)), 1) for i in range(15)]
        extr(p, t, m, (0, y, 0), bev=.003)
    if kind == 'zigzag':                                                    # one bold zigzag line
        n = 6; p = [(w * (-.49 + .98 * i / n), h * (.20 if i % 2 else -.20)) for i in range(n + 1)]; b = h * .16
        extr([(x, z + b, 1) for x, z in p] + [(x, z - b, 1) for x, z in reversed(p)], t, m, (0, y, 0), bev=.002)
    if kind == 'checks':                                                    # a band of big checks, two rows
        k = 2; n = max(3, round(w / (h / k))); s = w / n
        for i in range(n):
            for j in range(k):
                if (i + j) % 2 == 0: box(((i - (n - 1) / 2) * s, y, (j - .5) * h / k), (s, t, h / k), m, .002)
    if kind == 'flake':
        for i in range(6):
            a = pi / 2 + i * pi / 3; q = lambda s, k=0: (r * (s * math.cos(a) - k * math.sin(a)), y, r * (s * math.sin(a) + k * math.cos(a)))
            tube([q(0), q(.95)], r * .11, m)
            for k in (-1, 1): tube([q(.48), q(.76, k * .30)], r * .095, m)
    if kind == 'stripes':                                                   # three fat slanted candy stripes
        for i in (-1, 0, 1): c = i * w * .29; e = h * .46; b = w * .085; extr([(c - e * .55 - b, -e, 1), (c - e * .55 + b, -e, 1), (c + e * .55 + b, e, 1), (c + e * .55 - b, e, 1)], t, m, (0, y, 0), bev=.002)
    if kind == 'dots':                                                      # seven round dots: two, three, two
        q = min(w * .30, h * .33)
        for x, z in ((-.5, 1), (.5, 1), (-1, 0), (0, 0), (1, 0), (-.5, -1), (.5, -1)): cyl((x * w * .32, y, z * q), min(w * .115, h * .145), t, m, (pi / 2, 0, 0), .003)


def tag(kind, w=.24, h=.20, hole=False, rim=.020):
    """The cue: a small enamel card with exactly the thing's colour and motif. Faces -y, centred on the origin."""
    box((0, .012, 0), (w, .034, h), paint(CREAM), .014); box((0, -.006, 0), (w - 2 * rim, .02, h - 2 * rim), paint(PAIRS[kind][0]), .004)
    motif(kind, w - 2.7 * rim, h - 2.7 * rim, y=-.018, t=.012)
    if hole: cyl((0, .012, h / 2 + .012), .020, .034, paint(CREAM), (math.pi / 2, 0, 0), .006); cyl((0, -.006, h / 2 + .014), .008, .003, paint('#4A3238'), (math.pi / 2, 0, 0), 0)


def fir_tag(kind): tag(kind, .22, .20)
def mitten_tag(kind): tag(kind, .20, .21, True)
def tray_tag(kind): tag(kind, .24, .20)
