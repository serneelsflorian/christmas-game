"""Shared pattern models of Santa's workshop: a thing and its cue in the room use the SAME function, so they match exactly.

Units: 1 = 100 room px. Flat motifs lie in the x/z plane, centred on (0, 0, 0), and face -y. (w, h) = the panel they fill.
  tins   star  zigzag  dots          motif(kind, w, h)     TINS
  boots  stripes  flake  checks      motif(kind, w, h)     BOOTS
  rolls  holly  candy  trees         motif(kind, w, h)     ROLLS    (candy = diagonal stripes, cream on red)
Ground and motif colour: COL[kind]. panel(kind, w, h) = the coloured ground with its motif on it.
Cues, centred, back at y = .03, any size (the defaults are the smallest that still reads):
  tin_card(kind, w, h)      cream card, bent edge, the tin's ground and motif
  boot_tag(kind, w, h)      tag in the boot's own colour with its exact motif, a thin cream edge
  roll_swatch(kind, w, h)   piece of the paper with a zigzag cut lower edge on a cream card
  crate_sign(w, h)          cream card with a dark edge and three leftovers in low relief, in their own colours (.70 x .34)
  marks(id, place, m, r)    the pale inner lines of a silhouette: 1, 2 or 3 flowers on the dolls, brim and bobble of the hat, glass, cap and
                            base of the lantern. place(x, y, z) turns a point of the model into the point where it is to be drawn, in the
                            room for instance  h = Home(id); mo.marks(id, lambda *q: P(*h.at(*q), y))
  sil(id, w, h, m, k)       any thing of items.py as one flat piece, for silhouettes, recesses and pale patches. (w, h) = its box in
                            targets.json (room units): it gets exactly the size of the placed thing. Stands on z = 0, centred on x, back
                            at y = 0. k > 1 makes it larger (1.08 for a rim or the hole itself). Its material needs sss=0.
                            It has its marks() on it (inner=False: not). Returns (object, width, height on screen in room units)
                            The picture of a placed thing is CENTRED in its box: put the lower edge of the sil (or the surface it
                            stands on) at box centre + height / 2, not at the lower edge of the box
"""
import importlib.util, math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.append(os.path.join(HERE, '../../../.claude/skills/scene-art/kit')); sys.path.append(os.path.join(HERE, '../living-room'))
from lib import CA, ball, box, cyl, extr, group, mat, tor, tube, wood
from patterns import holly, star_emblem
_s = importlib.util.spec_from_file_location('bedroom_motifs', os.path.join(HERE, '../bedroom/motifs.py')); _m = importlib.util.module_from_spec(_s); _s.loader.exec_module(_m)
flat_like, paint = _m.flat_like, _m.paint
PI = math.pi

RED, GREEN, BLUE, CREAM = '#C9302C', '#23774F', '#2F6FB5', '#FFF6E6'
COL = {'star': (BLUE, CREAM), 'zigzag': ('#7B4AA6', CREAM), 'dots': (GREEN, CREAM),            # kind: (ground, motif)
       'stripes': (RED, CREAM), 'flake': (BLUE, CREAM), 'checks': (GREEN, CREAM),
       'holly': (CREAM, '#1E7A46'), 'candy': (RED, CREAM), 'trees': (BLUE, CREAM)}
TINS, BOOTS, ROLLS = ('star', 'zigzag', 'dots'), ('stripes', 'flake', 'checks'), ('holly', 'candy', 'trees')


def fir(s, m, y=0, t=.02):
    """Fir tree of three tiers with a trunk, s high."""
    box((0, y, -s * .43), (s * .13, t, s * .16), m, .001)
    for w, b, h in ((.36, -.37, .38), (.29, -.12, .34), (.20, .12, .38)): extr([(-w * s, b * s, 1), (w * s, b * s, 1), (0, (b + h) * s, 1)], t, m, (0, y, 0), bev=.001)


def motif(kind, w, h, m=None, y=-.01, t=.02):
    m = m or paint(COL[kind][1]); r = min(w, h) / 2
    if kind == 'star': star_emblem(r * 1.02, m, (0, y, -r * .08), t)
    if kind == 'zigzag':                                                    # one bold zigzag line across the panel
        n = 4; p = [(w * (-.49 + .98 * i / n), h * (.22 if i % 2 else -.22)) for i in range(n + 1)]; b = h * .15
        extr([(x, z + b, 1) for x, z in p] + [(x, z - b, 1) for x, z in reversed(p)], t, m, (0, y, 0), bev=.002)
    if kind == 'dots':                                                      # three fat dots in a triangle
        for x, z in ((-.50, .44), (.50, .44), (0, -.46)): cyl((x * r, y, z * r), r * .40, t, m, (PI / 2, 0, 0), .003)
    if kind == 'stripes':                                                   # two broad level stripes: ground, cream, ground, cream, ground
        for j in (-1, 1): box((0, y, j * h * .20), (w, t, h * .20), m, .002)
    if kind == 'flake':
        for i in range(6):
            a = PI / 2 + i * PI / 3; q = lambda s, k=0: (r * (s * math.cos(a) - k * math.sin(a)), y, r * (s * math.sin(a) + k * math.cos(a)))
            tube([q(0), q(.95)], r * .12, m)
            for k in (-1, 1): tube([q(.50), q(.78, k * .30)], r * .10, m)
    if kind == 'checks':                                                    # chessboard, three by three, the corners and the middle cream
        for i in (-1, 0, 1):
            for j in (-1, 0, 1):
                if (i + j) % 2 == 0: box((i * w / 3, y, j * h / 3), (w / 3, t, h / 3), m, .001)
    if kind == 'holly': holly(r * .98, m, mat('#D9281F', .35, 0, 0), (0, y, r * .10), t)
    if kind == 'candy':                                                     # broad diagonal stripes, rising to the right
        s = h * .36; n = 9
        for i in range(-n, n + 1): _band(w, h, i * s * 2, s, m, y, t)
    if kind == 'trees': fir(h * .96 if h < w * 1.3 else w * 1.25, m, y, t)


def _band(w, h, c, b, m, y, t):
    """The part of the stripe c <= z - x < c + b that lies in the panel."""
    p = [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)]
    for f in (lambda q: q[1] - q[0] - c, lambda q: c + b - q[1] + q[0]):
        o = []
        for i, q in enumerate(p):
            a = p[i - 1]; u, v = f(a), f(q)
            if (u < 0) != (v < 0): k = u / (u - v); o.append((a[0] + (q[0] - a[0]) * k, a[1] + (q[1] - a[1]) * k))
            if v >= 0: o.append(q)
        p = o
        if len(p) < 3: return
    extr([(*q, 1) for q in p], t, m, (0, y, 0), bev=.0005)


def panel(kind, w, h, y=0, fill=.84):
    box((0, y, 0), (w, .020, h), paint(COL[kind][0]), .003); full = kind in ('candy', 'checks', 'stripes', 'zigzag')
    motif(kind, w * (1 if full else fill), h * (1 if full and kind != 'zigzag' else fill), y=y - .012, t=.012)


# ---------- the cues
def tin_card(kind, w=.24, h=.20, rim=.013):
    box((0, .012, 0), (w, .034, h), paint(CREAM), .008); panel(kind, w - 2 * rim, h - 2 * rim, -.006)


def boot_tag(kind, w=.26, h=.215, rim=.011):
    """The boot's colour all over with its motif in the boot's own proportions, a thin cream edge."""
    box((0, .012, 0), (w, .034, h), paint(CREAM), .010); box((0, -.006, 0), (w - 2 * rim, .020, h - 2 * rim), paint(COL[kind][0]), .004); q = (h - 2 * rim) * (.86 if kind == 'flake' else .80)
    motif(kind, q * 1.09 if kind != 'flake' else q, q, y=-.018, t=.012)


def roll_swatch(kind, w=.22, h=.24, rim=.012):
    """Piece of the paper on a dark-rimmed cream card, its lower edge cut in teeth."""
    box((0, .014, 0), (w, .030, h), mat('#5A3420', .6, .05, .03, sss=0), .006); box((0, .002, 0), (w - .012, .020, h - .012), paint(CREAM), .004)
    W, H = w - 2 * rim, h - 2 * rim
    with group((0, 0, 0)): panel(kind, W, H, -.008, .90)
    n = 6; c = paint(CREAM); [extr([(-W / 2 + W * i / n, -H / 2 - .002, 1), (-W / 2 + W * (i + 1) / n, -H / 2 - .002, 1), (-W / 2 + W * (i + .5) / n, -H / 2 + W / n * .7, 1)], .006, c, (0, -.030, 0), bev=.0005) for i in range(n)]


def crate_sign(w=.70, h=.34):
    """Cream card, dark edge: broken candy cane, snapped pencil, cracked plank end, each turned so that it fills the height."""
    import items as I
    box((0, .014, 0), (w, .032, h), mat('#4A2C20', .6, .05, .03, sss=0), .012); box((0, -.003, 0), (w - .030, .012, h - .030), paint(CREAM), .006); W = w - .060
    for id, x, q, a in (('candy-broken', -.335, .33, -.62), ('pencil-snapped', -.005, .27, .62), ('offcut', .325, .36, -.30)):
        def fn(id=id, a=a):
            with group((0, 0, 0), (0, a, 0)): I.MODELS[id]()
        with group((x * W, -.010, 0)): _relief(fn, q * W, h - .060)


# ---------- the inner lines of the silhouettes
FLOWERS = {'small': ((0, .125, .066),), 'medium': ((-.064, .134, .052), (.064, .134, .052)), 'large': ((0, .188, .042), (-.060, .100, .042), (.060, .100, .042))}      # on the doll's apron: x, z, radius of the ring of petals


def _lines(id):
    """[(points in the model's own coordinates, closed)]"""
    ring = lambda x, y, z, R: ([(x + R * math.cos(2 * PI * i / 20), y, z + R / CA * math.sin(2 * PI * i / 20)) for i in range(20)], True)
    if id == 'santa-hat': return [([(-.030 + .205 * math.sin(a), -.160 * math.cos(a), .118) for a in [-1.35 + 2.7 * i / 12 for i in range(13)]], False), ring(.235, -.02, .185, .074)]
    if id == 'lantern':
        g = [(.066, .118), (.095, .155), (.110, .205), (.100, .258), (.074, .300)]; arc = lambda R, z: ([(R * math.sin(a), -R * math.cos(a), z) for a in [-1.5 + 3 * i / 10 for i in range(11)]], False)
        return [([(x, 0, z) for x, z in g] + [(-x, 0, z) for x, z in reversed(g)], True), arc(.080, .302), arc(.074, .378), arc(.134, .052)]
    return []


def marks(id, place, m=None, r=.009):
    from mathutils import Vector
    m = m or mat('#93A2BE', .9, 0, 0, sss=0); q = lambda *a: Vector(place(*a))
    for p, closed in _lines(id): tube([q(*a) for a in p], r, m, closed)
    for x, z, R in FLOWERS.get(id[5:], ()) if id.startswith('doll-') else ():      # filled, with an open middle
        for i in range(5):
            a = PI / 2 + i * 2 * PI / 5; c = q(x + R * .72 * math.cos(a), -.17, z + R * .72 / CA * math.sin(a)); o = q(x + R * .72 * math.cos(a) + R * .46, -.17, z + R * .72 / CA * math.sin(a)); ball(c, (o - c).length, mat('#E8DABD', .9, 0, 0, sss=0), (1, .08, 1))


def _bounds(g):
    import bpy
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); inv = g.matrix_world.inverted(); v = []
    for o in g.children_recursive:
        if o.type in ('MESH', 'CURVE'): e = o.evaluated_get(dg); me = e.to_mesh(); mw = inv @ e.matrix_world; v += [mw @ p.co for p in me.vertices]; e.to_mesh_clear()
    return [f(p[i] for p in v) for i in range(3) for f in (min, max)]


def _relief(fn, w, h):
    """The model itself pressed flat, in its own colours, fitted in w x h, its back at y = 0."""
    from mathutils import Matrix
    with group((0, 0, 0)) as g: fn()
    x0, x1, y0, y1, z0, z1 = _bounds(g); s = min(w / (x1 - x0), h / (z1 - z0)); f = s * .10
    g.scale = (s, f, s); g.location = (-(x0 + x1) / 2 * s, -y1 * f, -(z0 + z1) / 2 * s)


def sil(id, w, h, m=None, k=1.0, th=.012, inner=True):
    import bake
    import items as I
    import lib
    fn = I.MODELS[id]; old = lib.PARENT[0]; lib.PARENT[0] = None; g, b = bake._build(fn); lib.PARENT[0] = old; low = -b[3] / 100
    for o in [g, *g.children_recursive]: bake.bpy.data.objects.remove(o)
    o = flat_like(fn, m or mat('#4A2F22', .9, .05, .1, 40, sss=0), 1.0, th); g = o.parent; v = [p.co for p in o.data.vertices]
    x0, x1, z1 = min(p.x for p in v), max(p.x for p in v), max(p.z for p in v); s = min(w / 100 / (x1 - x0), h / 100 / (z1 * CA)); H = z1 * s
    for p in v: p.x = (p.x - (x0 + x1) / 2) * s * k; p.z = p.z * s * k - (k - 1) * H / 2
    if inner: marks(id, lambda x, y, z: ((x - (x0 + x1) / 2) * s * k, -th - .002, (z * CA + y * .5 - low) / CA * s * k - (k - 1) * H / 2))
    return o, (x1 - x0) * s * 100, H * CA * 100
