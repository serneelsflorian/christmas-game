"""Shared pattern models of the kitchen: a thing and its cue in the room use the SAME function, so they match exactly.

Flat motifs lie in the x/z plane, centred on (0, 0, 0), and face -y. (w, h) = the panel they fill. Units: 1 = 100 room px.
  jars  star  zigzag  dots      utensils  stripes  holly  flake      bowls (a row of n)  checks  diamonds  bars      mitts  heart
motif(kind, w, h)            the motif alone, raised
Cues, in the size of their rects in ../targets.json:
  jar_plate(kind)            label plate under a slot of the spice rack, faces -y, centred, back at y = .03
  rail_medal(kind)           enamel medallion of the utensil rail; rail_medal('heart') is the magnet of the mitts' hook. Same axes
  bowl_mat(kind)             oval mat, lies on z = 0; MATS has its width. The row of its pattern lies in front of the middle
  cutter_sil(kind)           painted silhouette on the pegboard, .30 x .30, centred, back at y = 0
  cookie_tin()               the open tin without biscuits, on z = 0 (TIN = width, depth, height); tin_lid() fits it
wrap(fn, radius)             builds fn() and bends it round a jar or a bowl (radius: number or function of z)
"""
import importlib.util, math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.append(os.path.join(HERE, '../../../.claude/skills/scene-art/kit')); sys.path.append(os.path.join(HERE, '../living-room'))
from lib import ball, box, cyl, extr, gold, group, lathe, mat, tor, tube
from patterns import holly, patch, star_emblem
_s = importlib.util.spec_from_file_location('porch_motifs', os.path.join(HERE, '../porch/motifs.py')); _m = importlib.util.module_from_spec(_s); _s.loader.exec_module(_m)
wrap, paint = _m.wrap, _m.paint
PI = math.pi

RED, GREEN, GOLD, BLUE, CREAM, BERRY = '#C9302C', '#2A7D55', '#F6B93B', '#3F7FBF', '#FFF6E6', '#8A1B22'
PAIRS = {                              # kind: (ground, motif)
    'star': (RED, CREAM), 'zigzag': (GOLD, BERRY), 'dots': (GREEN, CREAM),
    'stripes': (RED, CREAM), 'holly': (GREEN, CREAM), 'flake': (BLUE, CREAM),
    'checks': (CREAM, '#2F6BA8'), 'diamonds': (CREAM, '#2F6BA8'), 'bars': (CREAM, '#2F6BA8'), 'heart': (RED, CREAM),
}
JARS, UTENSILS, BOWLS, CUTTERS = ('star', 'zigzag', 'dots'), ('stripes', 'holly', 'flake'), ('checks', 'diamonds', 'bars'), ('star', 'tree', 'bell')
MATS = {'checks': .46, 'diamonds': .36, 'bars': .26}      # large, medium, small


def motif(kind, w, h, m=None, y=-.01, t=.02, n=None):
    """The motif alone. m: its material (default: painted in its own colour). n: how many times a bowl pattern repeats."""
    own = PAIRS[kind][1]; m = m or paint(own); r = min(w, h) / 2
    if kind in ('star', 'flake', 'heart'): _m.motif(kind, w, h, m, y, t)
    if kind == 'zigzag':                                                    # one bold zigzag: down, up, down, up
        p = [(w * x, h * z) for x, z in ((-.50, .24), (-.25, -.24), (0, .24), (.25, -.24), (.50, .24))]; b = h * .22; extr([(x, z + b, 1) for x, z in p] + [(x, z - b, 1) for x, z in reversed(p)], t, m, (0, y, 0), bev=.002)
    if kind == 'dots':                                                      # four big dots, two by two
        for x in (-1, 1):
            for z in (-1, 1): cyl((x * w * .23, y, z * h * .26), r * .36, t, m, (PI / 2, 0, 0), .003)
    if kind == 'stripes':                                                   # slanted candy stripes
        k = max(3, round(h / w * 2.2)); b = h / k * .27; e = w * .30
        for i in range(k): c = (i - (k - 1) / 2) * h / k; extr([(-w / 2, c - e - b, 1), (w / 2, c + e - b, 1), (w / 2, c + e + b, 1), (-w / 2, c - e + b, 1)], t, m, (0, y, 0), bev=.002)
    if kind == 'holly': holly(r * 1.12, m, mat('#E8362C', .35, .03, 0), (0, y, r * .24), t)
    if kind in BOWLS:
        n = n or 5; s = w / n
        for i in range(n):
            x = (i - (n - 1) / 2) * s
            if kind == 'checks':                                            # two rows of squares
                box((x - s / 4, y, h / 4), (s / 2, t, h / 2), m, .001); box((x + s / 4, y, -h / 4), (s / 2, t, h / 2), m, .001)
            if kind == 'diamonds': extr([(x, h * .48, 1), (x + s * .40, 0, 1), (x, -h * .48, 1), (x - s * .40, 0, 1)], t, m, (0, y, 0), bev=.002)
            if kind == 'bars': box((x, y, 0), (s * .46, t, h * .96), m, .002)


def jar_plate(kind, w=.18, h=.16, rim=.011):
    box((0, .012, 0), (w, .034, h), paint(CREAM), .012); box((0, -.006, 0), (w - 2 * rim, .02, h - 2 * rim), paint(PAIRS[kind][0]), .004)
    motif(kind, w - 2.4 * rim, h - 2.4 * rim, y=-.018, t=.012)


def rail_medal(kind, R=.08):
    """Round, a cream rim, the grip's colour and motif."""
    cyl((0, .010, 0), R, .034, paint(CREAM), (PI / 2, 0, 0), .010); cyl((0, -.006, 0), R * .84, .016, paint(PAIRS[kind][0]), (PI / 2, 0, 0), .003)
    if kind == 'stripes':
        for i in (-1, 0, 1): L = R * (.74 if i == 0 else .50); box((-i * R * .30, -.014, i * R * .30), (L * 2, .012, R * .22), paint(CREAM), .003, (0, -PI / 4, 0))
    else: motif(kind, R * 1.42, R * 1.42, y=-.016, t=.012)


def bowl_mat(kind, d=.60):
    """A cream oval mat with a blue edge; its front half carries the same row of pattern as the bowl's rim."""
    W = MATS[kind]; R = W / 2; b = paint(PAIRS[kind][1])
    with group((0, 0, 0)) as g: cyl((0, 0, .010), R, .020, b, bev=.006); cyl((0, 0, .014), R * .92, .020, paint(CREAM), bev=.004)
    g.scale = (1, d, 1)
    with group((0, 0, .026), (-PI / 2, 0, 0)): motif(kind, W * .76, .10, y=0, t=.006, n={'checks': 5, 'diamonds': 4, 'bars': 4}[kind])


# ---------- cookie cutters
def cutter_outline(kind, s=.15, k=2):
    """Closed outline as (x, z), within -s..s, its corners a little rounded."""
    if kind == 'star': p = [((1.04 if i % 2 == 0 else .50) * math.cos(PI / 2 + i * PI / 5), (1.04 if i % 2 == 0 else .50) * math.sin(PI / 2 + i * PI / 5) - .10) for i in range(10)]; c = .16
    if kind == 'tree':
        h = [(0, 1.0), (.50, .42), (.26, .40), (.74, -.14), (.42, -.16), (.96, -.72), (.20, -.72), (.20, -1.0)]; p = h + [(-x, z) for x, z in reversed(h[1:])]; c = .14
    if kind == 'bell':                                                      # a knob, a dome, a wide flared rim, a round clapper on its neck
        h = [(.13, 1.02), (.15, .84), (.36, .74), (.50, .50), (.55, .16), (.62, -.16), (.80, -.38), (1.04, -.48), (1.04, -.66), (.13, -.66)] + [(.24 * math.cos(a), -.84 + .20 * math.sin(a)) for a in (.35, -.2, -.75, -1.25)]; p = h + [(-x, z) for x, z in reversed(h)]; c = .22
    for _ in range(k):                                                      # cut the corners
        q = []
        for a, b in zip(p, p[1:] + p[:1]): q += [(a[0] + (b[0] - a[0]) * c, a[1] + (b[1] - a[1]) * c), (b[0] + (a[0] - b[0]) * c, b[1] + (a[1] - b[1]) * c)]
        p = q; c = .25
    return [(x * s, z * s) for x, z in p]


def cutter_sil(kind, m=None):
    extr([(x, z, 1) for x, z in cutter_outline(kind)], .012, m or paint('#5A2E1C'), (0, -.006, 0), bev=.002)


# ---------- the oval cookie tin and its lid: green with a gold star, gold lines
TIN = (.46, .27, .25)


def _oval(fn, d):
    with group((0, 0, 0)) as g: fn()
    g.scale = (1, d, 1)


def cookie_tin():
    W, D, H = TIN; R = W / 2; m = mat(GREEN, .3, .03, 0); g = mat('#F2BE4A', .3, .03, 0)
    _oval(lambda: (lathe((0, 0, 0), [(0, .012), (R * .95, .012), (R * .95, 0), (R * .97, .01), (R * .97, H), (R * .92, H), (R * .92, .03), (0, .03)], m), tor((0, 0, H), R * .945, .010, g), tor((0, 0, .045), R * .97, .008, g)), D / W)
    with group((0, -D / 2 * .97, H * .52)): star_emblem(.075, g, (0, -.004, 0), .016)


def tin_lid(H=.10, d=None, hollow=False):
    """Straight side wall, a rolled gold edge, a gold star on top. d: depth / width. hollow: a dark sliver of the inside under the edge, for a lid that leans."""
    W, D, _ = TIN; R = W / 2; D = W * (d or D / W); m = mat(GREEN, .3, .03, 0); g = mat('#F2BE4A', .3, .03, 0)
    _oval(lambda: (lathe((0, 0, 0), [(R * .93, .0), (R * .985, .0), (R * .985, H * .86), (R * .96, H * .97), (R * .88, H), (0, H)], m), tor((0, 0, .004), R * .985, .0125, g), tor((0, 0, H), R * .84, .006, g)), D / W)
    if hollow: _oval(lambda: cyl((0, -.012, -.026), R * .95, .050, mat('#1D1A1C', .9, 0, 0), bev=.004), D / W)
    e = .120 if d else .108
    with group((0, 0, H * 1.02), (-PI / 2, 0, 0)) as q: star_emblem(e, g, (0, 0, 0), .018)
    q.scale = (1.25 if not d else 1.1, 1, 1)
