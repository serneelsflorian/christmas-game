"""Shared pattern and prop models of the living room: the items and their cues in the room use the SAME functions.

Units: 1 = 100 room px. Flat patterns lie in the x/z plane, are centred on `c` and face -y (towards the camera);
put them somewhere else with lib.group((x, y, z), rot, scale). Props stand on z = 0, centred on x/y, facing -y.

  emblems   snowflake holly star_emblem tree_emblem diamond zigzag
  cues      medal(kind)   bauble cue disc     kinds: red gold frost snow
            stud(kind)    stocking cue disc   kinds: red frost green
            coaster(kind) mug cue, lies flat  kinds: cocoa candy
            stocking_cuff_patch(kind), mug_strip(kind)   the same patterns on a small rectangle
  props     bauble_model(kind) stocking_model(kind) mug_model(kind) book_model(col, emblem) card_model(kind)
            candle_model() gift_model() photo_frame_model()
"""
import math, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../.claude/skills/scene-art/kit'))
import bpy
from mathutils import Vector
from lib import (RED, GRN, CRM, BLU, GLD, ball, box, cyl, extr, fin, gold, group, hexc, lathe, mat, star, tor, tube, wool, woodv)

BERRY = '#A81E3C'       # the band of the gold bauble and the cocoa mug, the candy mug
DEEP = '#2F6FA8'        # deep blue: the snowflake on cream
PI = math.pi

paper = lambda h: mat(h, .8, .06, .08, 30)
paint = lambda h=CRM: mat(h, .4, .03, .04)
clay = lambda h: mat(h, .22, .03, 0)
felt = wool


# ---------- helpers
def patch(fn, nu, nv, m, th=.012):
    """A sheet fn(u, v) -> (x, y, z) for u, v in 0..1, given a thickness: stripes and labels on curved things."""
    v = [tuple(fn(i / nu, j / nv)) for j in range(nv + 1) for i in range(nu + 1)]; w = nu + 1
    f = [(j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i) for j in range(nv) for i in range(nu)]
    me = bpy.data.meshes.new('patch'); me.from_pydata(v, [], f)
    o = bpy.data.objects.new('patch', me); bpy.context.collection.objects.link(o)
    s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = th; s.offset = 0
    return fin(o, m)


def on_ball(r, up=0.0, c=(0, 0, 0)):
    """warp for snowflake(): wraps a flat pattern on the front of a ball of radius r, centred `up` radians above its equator."""
    def w(x, z):
        d = math.hypot(x, z); a = d / r; k = math.sin(a) / d if d > 1e-6 else 1 / r
        p = Vector((x * k, -math.cos(a), z * k)); cu, su = math.cos(up), math.sin(up)
        return Vector((p.x, p.y * cu + p.z * su, -p.y * su + p.z * cu)) * r + Vector(c)
    return w


def _flat(c):
    return lambda x, z: Vector((x + c[0], c[1], z + c[2]))


# ---------- emblems, R = outer radius
def snowflake(R, m, c=(0, 0, 0), r=None, warp=None):
    """Six arms with one V each. r: thickness of the arms. warp: see on_ball."""
    w = warp or _flat(c); r = r or R * .1
    for i in range(6):
        a = PI / 2 + i * PI / 3; d = (math.cos(a), math.sin(a)); q = lambda s, t=0: w(d[0] * s - d[1] * t, d[1] * s + d[0] * t)
        tube([q(0), q(R * .5), q(R * .93)], r, m)
        for k in (-1, 1): tube([q(R * .45), q(R * .58, k * R * .14), q(R * .72, k * R * .28)], r * .85, m)


def _leaf(L, W, m, c, ang, th):
    """Holly leaf from c outwards; ang = degrees, 0 is to the right."""
    n = 3; p = [(0, 0, 1)]
    for s in (1, -1):
        row = []
        for i in range(n):
            t = (i + .7) / (n + .35); w = W * math.sin(PI * min(1, t * .95 + .05)) ** .6
            row += [(L * (t - .5 / (n + .35)), s * w * .66), (L * (t + .02), s * w, 1)]
        p += row + [(L * .93, s * W * .22), (L, 0, 1)] if s == 1 else list(reversed(row))[0:]
        if s == 1: p.append((L * .93, -W * .22))
    return extr(p, th, m, c, (0, -math.radians(ang), 0), th * .3)


def holly(R, m_leaf, m_berry, c=(0, 0, 0), th=None):
    """Two spiky leaves and three berries."""
    th = th or R * .2
    for a in (28, 152): _leaf(R * 1.04, R * .46, m_leaf, (c[0], c[1], c[2] - R * .12), a, th)
    for x, z in ((-.2, -.22), (.2, -.22), (0, -.53)):
        ball((c[0] + x * R, c[1] - th * .6, c[2] + z * R + R * .02), R * .22, m_berry)


def star_emblem(R, m, c=(0, 0, 0), th=None):
    """Chubby five-pointed star."""
    p = []
    for i in range(10):
        r = R if i % 2 == 0 else R * .54; a = PI / 2 + i * PI / 5; p.append((r * math.cos(a), r * math.sin(a), 1))
    th = th or R * .3
    return extr(p, th, m, c, (0, 0, 0), th * .35)


def tree_emblem(R, m, m_trunk, c=(0, 0, 0), th=None, m_star=None):
    """Little fir of three tiers, height 2R."""
    th = th or R * .2; x, y, z = c
    box((x, y, z - R * .84), (R * .26, th, R * .3), m_trunk, th * .2)
    for i, (w, h, b) in enumerate(((.74, .8, -.72), (.6, .72, -.28), (.42, .66, .14))):
        extr([(-w * R, b * R, 1), (w * R, b * R, 1), (0, (b + h) * R, 1)], th * (1 + .25 * i), m, c, (0, 0, 0), th * .3)
    if m_star: star_emblem(R * .3, m_star, (x, y - th * .4, z + R * .9), th)


def diamond(R, m, c=(0, 0, 0), th=None):
    th = th or R * .2
    return extr([(0, R, 1), (R * .72, 0, 1), (0, -R, 1), (-R * .72, 0, 1)], th, m, c, (0, 0, 0), th * .3)


def zigzag(w, h, m, c=(0, 0, 0), n=3, r=None):
    """n full waves over width w, peak to peak height h."""
    r = r or h * .22; k = n * 2
    p = [(c[0] - w / 2 + w * i / k, c[1], c[2] + (h / 2 if i % 2 else -h / 2)) for i in range(k + 1)]
    for a, b in zip(p, p[1:]): tube([a, b], r, m)


# ---------- cue discs: stand upright, face -y, centred on c, radius R
def _disc(R, col, c, rim):
    cyl(c, R, R * .3, mat(col, .4, .05, .04), (PI / 2, 0, 0), R * .08)
    if rim: tor(c, R, R * .1, gold(), (PI / 2, 0, 0))
    return c[1] - R * .17


def medal(kind, R=.08, c=(0, 0, 0), rim=True):
    """Bauble cue: the ball's colour and pattern on a small medal."""
    w = paint(); y = _disc(R, {'red': RED, 'gold': GLD, 'frost': BLU, 'snow': CRM}[kind], c, rim); x, _, z = c
    if kind == 'red': zigzag(R * 1.5, R * .55, w, (x, y, z), 2, R * .13)
    if kind == 'gold':
        box((x, y, z), (R * 1.84, R * .08, R * .72), mat(BERRY, .4, .05, .04), R * .03)
        for i in (-1, 0, 1): ball((x + i * R * .56, y - R * .04, z), R * .2, w, (1, .5, 1))
    if kind == 'frost':
        for k in (-1, 0, 1): tube([(x + k * R * .14, y, z + R * .86), (x + k * R * .56, y, z), (x + k * R * .14, y, z - R * .86)], R * .115, w)
    if kind == 'snow': snowflake(R * .82, paint(DEEP), (x, y, z), R * .1)


def stud(kind, R=.08, c=(0, 0, 0), rim=True):
    """Stocking cue: the stocking's colour and pattern on a small medal."""
    w = paint(); y = _disc(R, {'red': RED, 'frost': BLU, 'green': GRN}[kind], c, rim); x, _, z = c
    if kind == 'red':
        for a, b in _dots5(R * .5): ball((x + a, y, z + b), R * .2, w, (1, .5, 1))
    if kind == 'frost': snowflake(R * .82, w, (x, y, z), R * .1)
    if kind == 'green': holly(R * .8, w, mat(RED, .35, .03, 0), (x, y, z + R * .12), R * .12)


def _dots5(d): return [(0, 0), (-d, d * .8), (d, d * .8), (-d, -d * .8), (d, -d * .8)]


def coaster(kind, R=.19, th=.03, c=(0, 0, 0)):
    """Mug cue: a round coaster lying flat (top at z = th). Its pattern shows around and in front of the mug."""
    x, y, z = c
    with group(c):
        if kind == 'cocoa':
            cyl((0, 0, th / 2), R, th, mat(CRM, .5, .05, .05), bev=th * .3); cyl((0, 0, th * .55), R * .86, th, mat(BERRY, .5, .05, .05), bev=th * .2)
            for i in range(8):
                a = i * PI / 4 + PI / 2
                with group((R * .62 * math.cos(a), R * .62 * math.sin(a), th * 1.08), (-PI / 2, 0, 0)): diamond(R * .22, paint(), th=th * .4)
        else:
            cyl((0, 0, th / 2), R, th, mat(BERRY, .5, .05, .05), bev=th * .3); w = paint()
            for i in range(-2, 3):
                o = i * R * .42; h = math.sqrt(max(0, R * R * .9 - o * o))
                box((0 + o * .707, -o * .707, th), (R * .17, h * 2, th * .5), w, th * .1, (0, 0, -PI / 4))


def stocking_cuff_patch(kind, w=.22, h=.11, c=(0, 0, 0)):
    """Rectangle of the stocking's wool with its pattern (an embroidered label)."""
    x, y, z = c; m = felt(CRM); box(c, (w, .02, h), felt({'red': RED, 'frost': BLU, 'green': GRN}[kind]), .008); y -= .014
    if kind == 'red':
        for i in range(-2, 3): ball((x + i * w * .19, y, z + (h * .18 if i % 2 else -h * .18)), h * .13, m, (1, .4, 1))
    for k in (-1, 1):
        if kind == 'frost': snowflake(h * .4, m, (x + k * w * .24, y, z))
        if kind == 'green': holly(h * .42, m, felt(RED), (x + k * w * .24, y, z + h * .05))


def mug_strip(kind, w=.3, h=.1, c=(0, 0, 0)):
    """Rectangle with the mug's pattern, for a shelf edge or place card."""
    x, y, z = c; box(c, (w, .02, h), mat(BERRY, .4, .05, .04), .006); m = paint(); y -= .012
    if kind == 'cocoa':
        for i in (-1, 0, 1): diamond(h * .4, m, (x + i * w * .3, y, z), .01)
    else:
        for i in range(-1, 2): extr([(i * w * .24 - h * .45 - h * .13, -h * .46, 1), (i * w * .24 - h * .45 + h * .2, -h * .46, 1), (i * w * .24 + h * .45 + h * .13, h * .46, 1), (i * w * .24 + h * .45 - h * .2, h * .46, 1)], .01, m, (x, y, z), bev=.002)
        for s in (-1, 1): box((x + s * (w / 2 + .004), y + .006, z), (.018, .034, h * 1.04), clay(CRM), .004)


# ---------- props
def bauble_model(kind):
    """Ball of 0.34 with cap and ring; about 0.40 high."""
    r = .17; c = (0, 0, r); w = paint(); col = {'red': RED, 'gold': GLD, 'frost': BLU, 'snow': CRM}.get(kind, kind)
    ball(c, r, mat(col, .16, .04, 0, sss=0)); g = gold()
    cyl((0, 0, r * 2.05), .044, .075, mat('#B97A1C', .35, .03, 0, metal=.6), bev=.008); tor((0, 0, r * 2.05 + .068), .04, .0095, g, (PI / 2, 0, 0))
    at = lambda a, e, k=1.0: (r * k * math.cos(e) * math.sin(a), -r * k * math.cos(e) * math.cos(a), r + r * k * math.sin(e))
    if kind == 'red':
        n = 14; p = [at(2 * PI * i / n, math.radians(38 if i % 2 else 2), 1.0) for i in range(n)]
        for i in range(n):
            a, b = p[i], p[(i + 1) % n]; mid = Vector(a) + Vector(b) - Vector((0, 0, 2 * r)); mid = mid.normalized() * r + Vector((0, 0, r))
            tube([a, mid, b], .02, w)
    if kind == 'gold':
        lo, hi = math.radians(-6), math.radians(40)
        patch(lambda u, v: at(2 * PI * u, lo + (hi - lo) * v, 1.012), 48, 6, mat(BERRY, .3, .04, 0), .01)
        for i in range(10): ball(at(2 * PI * i / 10, (lo + hi) / 2, 1.0), .03, w)
    if kind == 'frost':
        for a in (-46, 0, 46):
            a = math.radians(a); tube([at(a, math.radians(e), 1.0) for e in (-84, -50, -15, 20, 50, 82)], .019, w)
    if kind == 'snow': snowflake(.165, paint(DEEP), r=.017, warp=on_ball(r, math.radians(20), c))


def stocking_model(kind):
    """Hanging wool stocking with a loop; about 0.40 x 0.66."""
    col = {'red': RED, 'frost': BLU, 'green': GRN}.get(kind, kind); m = felt(col); w = felt(CRM); a = felt(GLD)
    extr([(-.115, .47, 1), (.085, .47, 1), (.095, .24), (.19, .165), (.225, .06), (.13, 0), (-.05, .015), (-.125, .12)], .15, m, bev=.06)
    box((-.015, 0, .53), (.28, .2, .14), w, .055)
    extr([(.165, .173, 1), (.2, .152), (.23, .065), (.165, .006), (.145, .001, 1), (.14, .09)], .165, a, bev=.06)      # toe and heel
    extr([(-.126, .145, 1), (-.085, .11), (-.05, .05), (-.045, .01, 1), (-.07, .016), (-.132, .09)], .165, a, bev=.06)
    tor((.022, 0, .645), .042, .012, gold(), (PI / 2, 0, 0)); y = -.078      # the loop sits where the hook of the mantel is
    if kind == 'red':
        for x, z in ((-.055, .41), (.04, .36), (-.06, .29), (.03, .235), (-.0, .15), (.085, .13)): ball((x, y, z), .031, paint(), (1, .45, 1))
    if kind == 'frost': snowflake(.108, paint(), (-.012, y, .315), .014)
    if kind == 'green': holly(.12, paint(), mat(RED, .35, .03, 0), (-.012, y, .345))


def mug_model(kind):
    """Mug of cocoa with marshmallows; about 0.42 x 0.38 on screen. Handle on the right."""
    m = clay(CRM if kind == 'cocoa' else BERRY if kind == 'candy' else kind); w = clay(CRM)
    lathe((0, 0, 0), [(0, 0), (.125, 0), (.15, .018), (.165, .06), (.168, .28), (.16, .295), (.147, .28), (.135, .05), (0, .05)], m)
    tor((.195, 0, .155), .078, .029, m, (PI / 2, 0, 0), (1, 1.12, 1)); cyl((0, 0, .25), .148, .02, mat('#5E3018', .3, .1, .1), bev=0)
    R = lambda z: .1655 + .003 * min(1, max(0, (z - .06) / .22))
    if kind == 'cocoa':
        patch(lambda u, v: (R(.15) * math.sin(2 * PI * u), -R(.15) * math.cos(2 * PI * u), .075 + .145 * v), 48, 4, clay(BERRY), .014)
        for a0 in (0, -62, 62, 180):        # diamonds bent round the band
            f = lambda u, v, a0=math.radians(a0): (lambda x, z: (.176 * math.sin(a0 + x / .17), -.176 * math.cos(a0 + x / .17), .1475 + z))((u - v) * .055, (u + v - 1) * .066)
            patch(f, 5, 5, w, .008)
    if kind == 'candy':
        n = 8
        for i in range(n):
            f = lambda u, v, a0=2 * PI * i / n: (lambda a, z: ((R(z) + .002) * math.sin(a), -(R(z) + .002) * math.cos(a), z))(a0 + (u - .5) * .38 + v * 1.0 - .5, .04 + .235 * v)
            patch(f, 5, 12, w, .01)
    for x, y, r in ((-.062, -.03, .4), (.045, -.02, 1), (-.01, .065, .2), (0, -.09, .9)): box((x, y, .285), (.075, .075, .06), mat('#FFFFFF', .8, .02, .05), .025, (.1, .1, r))


def book_model(col=RED, emblem='star', w=.24, h=.475, d=.28, band=True, at=.5):
    """Standing book, spine to the front, cream pages in view at the top. emblem: star | holly | snowflake | None; at: its height on the spine, 0..1."""
    m = mat(col, .5, .1, .15, 40); t = w * .17; bow = w * .13
    for s in (-1, 1): box((s * (w / 2 - t / 2), 0, h / 2), (t, d, h), m, t * .45)
    # rounded spine
    patch(lambda u, v: ((u - .5) * w * .94, -d / 2 - bow * math.cos((u - .5) * PI) + .012, v * h * .985 + h * .0075), 14, 1, m, .035)
    box((0, .012, h / 2 - .004), (w - t * 1.7, d - .03, h - .03), mat('#FFF3D6', .9, .1, .4, 60, stretch=(8, 1, 1)), .006)
    for i in (-1, 0, 1): box((i * w * .15, .012, h - .0195), (.007, d - .035, .012), mat('#C9AD7F', .9, 0, 0), 0)       # lines between the pages
    if band:
        for z in (.085, .15, .85, .915): patch(lambda u, v, z=z: ((u - .5) * w * .97, -d / 2 - bow * math.cos((u - .5) * PI) - .006, h * z + (v - .5) * .018), 14, 1, gold(), .01)
    c = (0, -d / 2 - bow - .012, h * at); R = w * .42
    if emblem == 'star': star_emblem(R * 1.05, mat(GLD, .35, .04, 0), c, .03)
    if emblem == 'holly': holly(R * 1.05, paint(), mat(RED, .35, .03, 0), (0, c[1], c[2] + R * .16), .024)
    if emblem == 'snowflake': snowflake(R, paint(), c, R * .115)
    if emblem == 'dot': ball(c, R * .5, gold(), (1, .3, 1))


def _leaf_panel(x0, x1, z0, z1, th, m, c=(0, 0, 0), r=.022, bev=.003):
    """Upright sheet with rounded corners, thickness along y."""
    p = []
    for cx, cz, a0 in ((x1 - r, z1 - r, 0), (x0 + r, z1 - r, 90), (x0 + r, z0 + r, 180), (x1 - r, z0 + r, 270)):
        p += [(cx + r * math.cos(math.radians(a0 + t)), cz + r * math.sin(math.radians(a0 + t)), 1) for t in (0, 22, 45, 68, 90)]
    return extr(p, th, m, c, bev=bev)


def card_model(kind, w=None, h=None, closed=False):
    """Folded greeting card standing half open like a book: fold on the left, the picture on the front leaf, which swings
    towards the viewer, the cream inside behind it (closed: open only a little, for lying about).
    kind: tall (green, cream tree with a gold star) | wide (red, big moon over hills);
    decor cards: snow (blue, snowflake) | tree (kraft, green tree) | star (cream, red star) | bauble (cream, gold ball)."""
    base = {'tall': (GRN, .23, .30), 'wide': (RED, .37, .215), 'snow': (BLU, .22, .25), 'tree': ('#D9A865', .21, .24), 'star': (CRM, .22, .27), 'bauble': (CRM, .2, .24)}[kind]
    w = w or base[1]; h = h or base[2]; t = .012; wide = kind == 'wide'; col = paper(base[0]); inside = paper('#FFF6DF')
    front = math.radians((15 if wide else 20) if closed else (31 if wide else 40)); back = math.radians(0 if closed else 7)
    with group((-w * .47, 0, 0)):
        with group((0, 0, 0), (0, 0, back)):
            _leaf_panel(0, w * 1.02, 0, h, t, col, (0, t, 0)); _leaf_panel(.004, w * 1.015, .004, h - .004, .006, inside, (0, 0, 0), bev=.001)
            for z, q in ((.62, .3), (.48, .3), (.34, .2)): box((w * (.96 - q / 2), -.005, h * z), (w * q, .003, h * .025), paper('#B99C78'), 0)      # lines of writing
        with group((0, -t * .7, 0), (0, 0, -front)):
            _leaf_panel(0, w, 0, h, t, col); y = -t / 2 - .003; x = w / 2
            if kind == 'tall': tree_emblem(h * .41, paper('#FFF8E6'), paper('#FFF8E6'), (x, y, h * .47), .016, mat(GLD, .4, .04, 0))
            elif wide:
                W, H, e = w * .88, h * .8, h * .1; _leaf_panel(x - W / 2, x + W / 2, e, e + H, .006, paper('#1E3767'), (0, y, 0), .016, .001)
                ball((x + W * .14, y - .003, e + H * .64), H * .26, paper('#FFE9A8'), (1, .14, 1))
                extr([(x - W / 2 + .004, 0, 1), (x + W / 2 - .004, 0, 1), (x + W / 2 - .004, H * .5, 1), (x + W * .2, H * .28), (x - W * .1, H * .16)], .008, paper('#BFD8EE'), (0, y - .007, e + .003), bev=.001)
                extr([(x - W / 2 + .004, 0, 1), (x + W / 2 - .004, 0, 1), (x + W * .2, H * .13), (x - W * .16, H * .42), (x - W / 2 + .004, H * .34, 1)], .008, paper('#FFFFFF'), (0, y - .013, e + .003), bev=.001)
                for px, pz in ((-.36, .82), (-.16, .66), (.42, .84)): ball((x + px * W, y - .002, e + pz * H), .011, paper('#FFFFFF'), (1, .4, 1))
            elif kind == 'snow': snowflake(w * .38, paper(CRM), (x, y, h * .5), w * .042)
            elif kind == 'tree': tree_emblem(h * .36, paper(GRN), paper('#8A5630'), (x, y, h * .48), .012)
            elif kind == 'star': star_emblem(w * .36, paper(RED), (x, y, h * .5), .014)
            elif kind == 'bauble': ball((x, y, h * .42), w * .28, mat(GLD, .4, .05, 0), (1, .2, 1)); box((x, y, h * .42 + w * .3), (.035, .012, .025), paper('#8A5630'), .003); tube([(x, y, h * .42 + w * .3), (x, y, h * .97)], .005, paper('#8A5630'))


def candle_model(w=.22, h=.27, lit=False, band=True):
    """Chubby cream pillar candle with a wick (berry band). lit adds the flame for the room's own candles."""
    r = w / 2; m = mat('#FFF4DC', .55, .05, .05, 8, sss=.25)
    lathe((0, 0, 0), [(0, 0), (r * .96, 0), (r, .015), (r, h - .025), (r * .95, h - .004), (r * .82, h), (r * .7, h - .016), (0, h - .022)], m)
    if band:
        patch(lambda u, v: ((r + .004) * math.sin(2 * PI * u), -(r + .004) * math.cos(2 * PI * u), h * .16 + h * .24 * v), 40, 2, mat(BERRY, .5, .05, .05), .01)
        diamond(h * .11, gold(), (0, -r - .012, h * .28), .012)
    for a, L in ((-50, .075), (-18, .045), (35, .09), (80, .05), (140, .07), (-120, .06)):       # wax drips
        a = math.radians(a); q = lambda k, z: (r * k * math.sin(a), -r * k * math.cos(a), z)
        tube([q(.88, h - .003), q(.99, h - .015), q(1.0, h - L)], .013, m); ball(q(1.0, h - L), .016, m)
    tube([(0, 0, h - .03), (.004, 0, h + .02), (.014, 0, h + .055)], .0135, mat('#3A2A24', .9, 0, 0))
    if lit: flame_model((.014, 0, h + .03), w * .32)


def _flame_mat():
    """One glow from a white-yellow heart at the foot to an orange tip and rim."""
    m = bpy.data.materials.get('flame')
    if m: return m
    m = bpy.data.materials.new('flame'); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; n.clear()
    t = n.new('ShaderNodeTexCoord'); x = n.new('ShaderNodeSeparateXYZ'); l.new(t.outputs['Generated'], x.inputs[0]); f = n.new('ShaderNodeLayerWeight'); f.inputs[0].default_value = .35
    a = n.new('ShaderNodeMath'); a.operation = 'MULTIPLY_ADD'; l.new(f.outputs['Facing'], a.inputs[0]); a.inputs[1].default_value = .42; l.new(x.outputs[2], a.inputs[2])
    c = n.new('ShaderNodeValToRGB'); l.new(a.outputs[0], c.inputs[0]); e = c.color_ramp.elements; e[0].position, e[1].position = .28, 1.0; e[0].color, e[1].color = hexc('#FFF6C8'), hexc('#F26A0A')
    for p, h in ((.48, '#FFDC63'), (.74, '#FFA01E')): e.new(p).color = hexc(h)
    s = n.new('ShaderNodeEmission'); s.inputs[1].default_value = 1.5; l.new(c.outputs[0], s.inputs[0]); o = n.new('ShaderNodeOutputMaterial'); l.new(s.outputs[0], o.inputs[0]); return m


def flame_model(c=(0, 0, 0), s=.07):
    """One teardrop flame, s = its radius; the bottom is at c."""
    p = [(0, 0), (.35, .06), (.7, .3), (.95, .75), (.98, 1.15), (.8, 1.75), (.5, 2.4), (.2, 3.05), (0, 3.45)]
    lathe(c, [(r * s, z * s) for r, z in p], _flame_mat())


def satin():
    """Shiny gold ribbon of the big present."""
    return mat('#FFC93A', .24, .04, .03, 20, metal=.3)


def gift_model(w, d, h, col, rib, bow_s=1.0):
    """Present with lid, ribbon and a big bow. w, d: the lid; h: height without the bow."""
    m = mat(col, .45, .1, .08, 30); r = satin() if rib == GLD else mat(rib, .35, .05, .05); b = w * .045
    box((0, 0, h * .39), (w * .92, d * .92, h * .78), m, b); box((0, 0, h * .85), (w, d, h * .3), m, b)
    for z, H, k in ((h * .39, h * .78, .92), (h * .85, h * .3, 1)):
        box((0, 0, z), (w * .17, d * k + .018, H + .012), r, .01); box((0, 0, z), (w * k + .018, d * .17, H + .012), r, .01)
    big_bow((0, 0, h), r, w * .5 * bow_s)


def big_bow(c, m, s):
    """Chubby bow of two flat ribbon loops and tails; s = half its width."""
    with group(c, (0, 0, 0), s):
        for k in (-1, 1):
            def loop(u, v, k=k):
                a = 2 * PI * u - PI; x = .5 * (1 + math.cos(a)); z = .36 * math.sin(a) * (x ** .55)
                return (k * x * .97, (v - .5) * (.16 + .32 * x), .16 + z + .25 * x)
            patch(loop, 28, 3, m, .075)
            patch(lambda u, v, k=k: (k * (.08 + .66 * u), -.1 - .34 * u + (v - .5) * .05, .13 - .1 * math.sin(u * PI / 2) + (v - .5) * .26), 8, 2, m, .05)
        ball((0, -.04, .2), .17, m, (1, 1, .95)); ball((0, -.06, .07), .13, m)


def photo_frame_model():
    """Thick wooden frame, cream mat, a photo of a snowman; about 0.32 x 0.42, hangs."""
    w, h, e = .32, .42, .05; g = mat('#8F5222', .4, .15, .1, 6); mid = h / 2
    box((0, 0, mid), (w - e, .02, h - e), paper('#FFF6E2'), 0)
    for s in (-1, 1): box((s * (w - e) / 2, -.008, mid), (e, .07, h), g, .022); box((0, -.008, mid + s * (h - e) / 2), (w, .072, e), g, .022)
    W, H = w - 2 * e - .056, h - 2 * e - .064; y = -.016
    box((0, y + .004, mid), (W, .012, H), paper('#5D9BD0'), .001); box((0, y, mid - H * .4), (W, .014, H * .2), paper('#FFFFFF'), .001)
    snow, k = paper('#FFFFFF'), mat('#2A2630', .6, 0, 0); q = (1, .22, 1)
    ball((0, y - .008, mid - H * .2), H * .2, snow, q); ball((0, y - .012, mid + H * .1), H * .145, snow, q)
    box((0, y - .02, mid - H * .02), (H * .25, .02, H * .07), paper(RED), .005); box((0, y - .014, mid + H * .23), (H * .34, .016, H * .045), k, .003); box((0, y - .014, mid + H * .32), (H * .2, .016, H * .17), k, .003)
    for x in (-1, 1): ball((x * H * .055, y - .038, mid + H * .135), H * .022, k)
    ball((.008, y - .04, mid + H * .085), H * .033, paper('#F07F2A'), (1.5, .6, .8))
