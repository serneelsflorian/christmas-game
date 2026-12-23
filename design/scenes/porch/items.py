"""Item models of the porch. Each stands on z = 0 at the origin and faces -y; scene_items.py bakes them into their boxes of
targets.json. Motifs: motifs.py, shared with the cues in the room. The big present is the living room's."""
import math, os, random, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import motifs as mo
from motifs import BERRY, BLUE, CREAM, GOLD, GREEN, PAIRS, RED
import bpy
from mathutils import Vector
from lib import GLD, ball, box, cyl, extr, fin, gold, group, lathe, mat, tor, tube, wood, woodv, wool
import lib
sys.path.append(os.path.join(HERE, '../living-room'))
from patterns import big_bow, candle_model, gift_model, holly, on_ball, patch, snowflake
PI = math.pi
IRON = lambda: mat('#3A404C', .4, .05, .03)
WHITE = lambda: mat('#FAF8F3', .5, .03, .02)


def curve(pts, t):
    """Smooth path through pts, t in 0..1."""
    q = t * (len(pts) - 1); i = max(0, min(int(q), len(pts) - 2)); f = q - i; g = lambda j: Vector(pts[max(0, min(len(pts) - 1, j))]); a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
    return .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3)


def gift_final(): gift_model(.72, .46, .40, lib.RED, GLD)


# ---------- look-alikes: mittens, wellies, baubles
def mitten(kind):
    """Thick knitted mitten hanging from its cuff: ribbed cream cuff on top, a thumb that stands well clear, the motif on its back."""
    m = wool(PAIRS[kind][0]); c = wool(CREAM); th = .13
    extr([(-.092, .39, 1), (.060, .39, 1), (.066, .22), (.060, .12), (.030, .062), (-.016, .05), (-.062, .068), (-.092, .13), (-.096, .26)], th, m, bev=.056)      # the bevel makes both .05 fatter all round
    extr([(.045, .350, 1), (.105, .335), (.175, .285), (.222, .232), (.225, .200), (.195, .200), (.140, .238), (.040, .270, 1)], th * .80, m, (0, -.014, 0), bev=.042)
    n = 8
    for i in range(n): x = -.016 + (i - (n - 1) / 2) * .0345; q = math.sqrt(1 - ((x + .016) / .16) ** 2); [tube([(x, s * .066 * q, .375), (x, s * .073 * q, .43), (x, s * .066 * q, .49)], .0195, c) for s in (-1, 1)]
    box((-.016, 0, .432), (.235, .11, .11), c, .045)
    with group((-.018, -th / 2 - .001, .205)): mo.motif(kind, .190, .190, wool(PAIRS[kind][1]), -.004, .020)


def boot(col, kind, flip=False):
    """One rubber boot, toe to the right (flip: to the left): tall shaft with one band of its pattern, thick light sole with a heel."""
    m = mat(col, .18, .03, 0); s = mat('#F6E6C4', .6, .04, .05); dark = mat('#1E1A22', .9, 0, 0); H = .56
    prof = [(.080, .10), (.078, .17), (.088, .28), (.102, .44), (.110, H)]; lathe((0, 0, 0), prof, m); rad = lambda z: curve([(r, q, 0) for r, q in prof], max(0, min(1, (z - .10) / (H - .10)))).x
    tor((0, 0, H), .106, .016, s); cyl((0, 0, H - .006), .102, .006, dark, bev=0)
    with group((0, 0, 0), (0, 0, PI if flip else 0)):
        extr([(-.036, .085, 1), (-.036, .15), (.0, .165), (.05, .135), (.10, .110), (.17, .108), (.215, .092), (.215, .080, 1), (.10, .078)], .150, m, bev=.050)
        extr([(-.092, .030, 1), (-.092, .064, 1), (.262, .064), (.276, .048), (.262, .026, 1), (.06, .026, 1), (.045, .040, 1), (.02, .040, 1), (.012, .000, 1), (-.092, .0, 1)], .176, s, bev=.010)
    def f():
        with group((0, 0, .375)):
            if kind == 'checks': mo.motif(kind, .30, .20, y=-.001, t=.012)
            elif kind == 'zigzag': mo.motif(kind, .36, .17, y=-.001, t=.012)
            else: mo.motif(kind, .20, .23, y=-.001, t=.012)
    mo.wrap(f, lambda z: rad(z) + .001)


def welly(kind, dx=.16, dy=.19):
    """A pair of wellies, the second one a step further and behind the first."""
    c = PAIRS[kind][0]
    with group((-dx / 2, -dy / 2, 0)): boot(c, kind)
    with group((dx / 2, dy / 2, 0)): boot(c, kind)


def welly_loose(kind):
    """The pair fallen apart: two boots in a loose V, toes outwards, a gap between them."""
    c = PAIRS[kind][0]
    with group((-.150, .0, .03), (0, -.20, 0)): boot(c, kind, True)
    with group((.150, -.02, .0), (0, .20, 0)): boot(c, kind)


def ornament(kind):
    """Glass ball with a brass cap and ring, the motif large on its front."""
    r = .17; c = (0, 0, r); ball(c, r, mat(PAIRS[kind][0], .14, .03, 0, sss=0)); p = mat(PAIRS[kind][1], .4, .03, 0)
    cyl((0, 0, r * 2.04), .066, .085, mat('#C98A22', .3, .03, 0, metal=.6), bev=.010); [tube([(.067 * math.cos(a), .067 * math.sin(a), r * 2.04 - .038), (.067 * math.cos(a), .067 * math.sin(a), r * 2.04 + .034)], .006, gold()) for a in [2 * PI * i / 14 for i in range(14)]]; tor((0, 0, r * 2.04 + .086), .048, .014, gold(), (PI / 2, 0, 0))
    at = lambda a, e, k=1.0: (r * k * math.cos(e) * math.sin(a), -r * k * math.cos(e) * math.cos(a), r + r * k * math.sin(e))
    if kind == 'flake': snowflake(.158, p, r=.019, warp=on_ball(r, math.radians(6), c)); snowflake(.12, p, r=.015, warp=lambda x, z, w=on_ball(r, .2, (0, 0, 0)): Vector((-w(x, z).x, -w(x, z).y, w(x, z).z)) + Vector(c))
    if kind == 'stripes':
        for i in range(8): a0 = 2 * PI * i / 8; patch(lambda u, v: at(a0 + (u - .5) * .36 + (v - .5) * 1.0, (v - .5) * 2.5, 1.006), 6, 20, p, .008)
    if kind == 'dots':                                                      # big round dots in three staggered rows: two, three, two in view
        for n, e, o in ((6, .66, .5), (8, 0, 0), (6, -.66, .5), (1, -PI / 2 + .001, 0)):
            for i in range(n):
                def dot(u, v, a=2 * PI * (i + o) / n, e=e): t = 2 * PI * u; q = .235 * v; c = Vector(at(a, e)) - Vector((0, 0, r)); c.normalize(); x = c.orthogonal().normalized(); d = c * math.cos(q) + (x * math.cos(t) + c.cross(x) * math.sin(t)) * math.sin(q); return d * r * 1.008 + Vector((0, 0, r))
                patch(dot, 28, 4, p, .010)


# ---------- the snowman's things
def carrot(greens=False):
    """Fat carrot, tip to the right, with grooves round it. greens: the tuft, which is inside the snowman's head when it is placed."""
    o = mat('#F47A1F', .5, .08, .06, 20); d = mat('#C4540F', .7, 0, 0); L = .42; rad = lambda t: .118 * (1 - t) ** .62 * (1 if t > .06 else .72 + .28 * (t / .06) ** .5) + .004
    with group((0, 0, .12), (0, PI / 2 + .08, 0)):
        lathe((0, 0, -L * .5), [(0, 0)] + [(rad(i / 30) * (1 + .025 * math.sin(i * 2.1)), L * i / 30) for i in range(31)] + [(0, L)], o)
        for t, a, w in ((.12, .3, 1.7), (.22, -1.0, 1.3), (.31, .6, 1.5), (.43, -.5, 1.5), (.55, .4, 1.4), (.68, -.4, 1.6), (.80, .2, 1.8)): tor((0, 0, -L * .5 + L * t), rad(t) * .995, .0045, d, (.06 * a, .05 * w, 0))
        if greens:
            g, g2 = mat('#3F9A3C', .6, .1, .1), mat('#6DB84A', .6, .1, .1)
            for i, (x, y, l) in enumerate(((0, -.02, .15), (.075, .0, .125), (-.075, .01, .125), (.035, .03, .15), (-.04, -.03, .14), (.105, -.02, .09), (-.105, -.02, .09))):
                p0 = Vector((x * .25, y * .4, -L * .5 + .01)); p1 = Vector((x, y, -L * .5 - l)); tube([p0, (p0 + p1) / 2 + Vector((x * .1, 0, 0)), p1], .010, g)
                for k in (.45, .7, .95): q = p0.lerp(p1, k); [ball(q + Vector((s * .018, 0, 0)), .018, g2 if i % 2 else g, (.75, .6, 1.25), (0, s * .6, 0)) for s in (-1, 1)]


def top_hat():
    """Tall black hat, wide curled brim, red band with holly."""
    k = mat('#2E313B', .55, .05, .25, 60, sheen=.6); r = mat(RED, .5, .05, .1, 60)
    lathe((0, 0, 0), [(0, .012), (.18, .010), (.255, .022), (.268, .038), (.255, .050), (.19, .034), (.158, .045)], k)
    lathe((0, 0, 0), [(.158, .03), (.150, .12), (.150, .20), (.160, .30), (.166, .325), (.155, .338), (.13, .336), (0, .330)], k)
    lathe((0, 0, 0), [(.156, .046), (.162, .050), (.1555, .115), (.150, .118)], r)
    def f():
        with group((.03, 0, .092)): holly(.075, mat('#3E9B52', .5, .05, .05), mat('#F0453A', .3, 0, 0), (0, -.012, .012), .016)
    mo.wrap(f, .158)


BUTTONS = ((.004, .355), (-.006, .2), (.005, .05))


def button(seed, R=.074):
    """A flat round charcoal button: a thin raised rim, four holes sewn crosswise with cream thread. Faces -y."""
    k, k2, h, t = mat('#5C6270', .5, .10, .12, 26), mat('#7A8190', .45, .06, .08, 26), mat('#15161B', .9, 0, 0), mat('#FFF0D0', .8, 0, 0); q = R * .30
    cyl((0, 0, 0), R, .020, k, (PI / 2, 0, 0), .006); tor((0, -.011, 0), R * .90, R * .075, k2, (PI / 2, 0, 0))
    for x in (-1, 1):
        for z in (-1, 1): cyl((x * q, -.0105, z * q), R * .15, .003, h, (PI / 2, 0, 0), 0)
    for s in (-1, 1): tube([(-q, -.010, -s * q), (0, -.019 - .003 * s, 0), (q, -.010, s * q)], R * .075, t)


def coal_buttons():
    """Three big black buttons in a column, as they sit on the snowman."""
    for i, (x, z) in enumerate(BUTTONS):
        with group((x, 0, z + .025), (0, .4 * i, 0)): button(i + 3)


def button_pile():
    """The three lying side by side, their edges just overlapping."""
    for (x, y, z), r in (((-.092, .0, .10), (.0, .3, .0)), ((.094, .0, .085), (.0, -.2, .0)), ((.010, -.020, .245), (-.10, .5, .0))):
        with group((x, y, z), r): button(1, .096)


TEAL, SAND = '#1F7F8C', '#FFF3DC'


def _knit(f, L, m, w=.0, nv=10):
    """A band of knitting: f(u, v), stripes along u, alternating the two wools of m."""
    n = max(3, round(L / .062))
    for i in range(n): patch(lambda u, v, i=i: f((i + u) / n, v), 6, nv, m[i % 2], .034)


def scarf():
    """Striped scarf as the snowman wears it: only its front, hugging the neck (the back is behind the head), knotted, two fringed ends hanging down."""
    m = (wool(TEAL), wool(SAND)); R, S = .315, .165; ring = lambda u, v: (lambda a: (R * math.sin(a), -S * math.cos(a), .335 + (v - .5) * .135 * (1 - .25 * abs(u * 2 - 1) ** 3) * math.sqrt(max(.03, 1 - abs(u * 2 - 1) ** 10)) - .055 * math.cos(a) + .006 * math.cos(v * 9)))((u - .5) * PI * 1.04)
    _knit(ring, .80, m)
    for x0, x1, z1, y in ((-.075, -.13, .04, -.205), (-.030, .045, .01, -.22)):
        _knit(lambda u, v: (x0 + (x1 - x0) * u + (v - .5) * .115, y - .012 * math.sin(PI * v) + .02 * u, .30 + (z1 - .30) * u), .26, m, nv=6)
        for i in range(5): x = x1 + (i - 2) * .026; tube([(x, y + .02, z1 + .01), (x + .004 * (i - 2), y + .015, z1 - .055)], .0095, m[1])
    ball((-.055, -.200, .305), .072, m[0], (1.0, .75, .95))


def scarf_loose():
    """The same scarf thrown down in an S, both fringed ends in view."""
    m = (wool(TEAL), wool(SAND))
    P_ = [(-.29, 0, .10), (-.10, 0, .045), (.12, 0, .07), (.235, 0, .17), (.13, 0, .265), (-.05, 0, .245), (-.18, 0, .29), (-.265, 0, .385)]; W = .135
    def f(u, v):
        c = curve(P_, u); d = (curve(P_, min(1, u + .01)) - curve(P_, max(0, u - .01))).normalized(); return c + Vector((-d.z, 0, d.x)) * (v - .5) * W + Vector((0, -.02 - .012 * math.sin(PI * v) - .012 * math.sin(u * 14), 0))
    _knit(f, 1.05, m, nv=8)
    for u0, s in ((0, -1), (1, 1)):
        d = (curve(P_, .02) - curve(P_, 0)).normalized() if u0 == 0 else (curve(P_, 1) - curve(P_, .98)).normalized()
        for i in range(5): p = f(u0, .1 + .2 * i); tube([p, p + d * s * .038 + Vector((0, .004, 0)), p + d * s * .068 + Vector((.006 * (i - 2), .012, .006 * (i - 2)))], .010, m[0])


# ---------- porch and garden
def bird_feeder():
    """Bird feeder like a little house: a pointed blue roof, light inside, a tray heaped with yellow seed, a big red bird in front, seen from its side."""
    w, w2 = wood('#EBB878'), wood('#B0713A'); r, r2 = mat('#2F74B5', .5, .05, .06), mat('#8CC0EA', .5, .03, .04); k = IRON(); seed = [mat(c, .6, .05, .05) for c in ('#FFC42E', '#8A5A2C', '#FFE2A0')]
    box((0, .0, .025), (.46, .30, .045), w2, .012); box((0, -.150, .044), (.46, .026, .046), w, .010); [box((s * .22, 0, .044), (.026, .30, .046), w, .010) for s in (-1, 1)]
    extr([(-.170, .04, 1), (.170, .04, 1), (.170, .315, 1), (0, .475, 1), (-.170, .315, 1)], .020, mat('#F6DDAE', .7, .05, .05), (0, .075, 0), bev=.003)       # the light back wall
    for s in (-1, 1): box((s * .168, .0, .175), (.034, .17, .27), w, .010)
    extr([(-.180, .305, 1), (.180, .305, 1), (0, .470, 1)], .022, w, (0, -.090, 0), bev=.004); cyl((0, -.104, .362), .024, .006, mat('#6E4322', .8, 0, 0), (PI / 2, 0, 0), 0)
    for s in (-1, 1):
        with group((0, 0, .490), (0, s * .76, 0)): box((s * .150, 0, 0), (.345, .36, .036), r, .010); box((s * .150, -.182, .0), (.350, .022, .044), r2, .008)
    rnd = random.Random(6); A = Vector((.185, .125, .085)); patch(lambda u, v: (A.x * math.cos(2 * PI * u) * math.cos(v * PI / 2), -.02 + A.y * math.sin(2 * PI * u) * math.cos(v * PI / 2), .05 + A.z * math.sin(v * PI / 2)), 32, 10, seed[0], .004)
    for i in range(210):
        a, b = i * 2.39996, math.asin((i + .5) / 210); p = Vector((A.x * math.cos(a) * math.cos(b), -.02 + A.y * math.sin(a) * math.cos(b), .05 + A.z * math.sin(b))); ball(p, .0145, seed[rnd.choice((0, 0, 0, 0, 2, 2, 1))], (1, .7, 1.35), (rnd.uniform(-1, 1), rnd.uniform(-1, 1), 0))
    red = mat('#E0342A', .6, .05, .05)
    with group((.020, -.165, .185), (0, 0, 0), 1.38):                       # the bird
        ball((0, 0, 0), .068, red, (1.2, .80, .92), (0, .30, 0)); ball((-.056, -.004, .060), .048, red); ball((-.020, -.028, -.016), .047, mat('#FFE9CF', .6, .03, .03), (1.0, .72, .8))
        extr([(0, .020, 1), (0, -.020, 1), (-.058, -.006, 1)], .026, mat('#F2A21E', .4, 0, 0), (-.096, -.010, .058), bev=.004); ball((-.070, -.043, .070), .0115, mat('#17131A', .2, 0, 0))
        extr([(.0, .026, 1), (.120, .078, 1), (.138, .036, 1), (.0, -.028, 1)], .028, mat('#A8211C', .6, .05, .05), (.050, .0, .004), bev=.006); ball((.018, -.046, .006), .038, mat('#B8261F', .6, .05, .05), (1.25, .35, .72), (0, .35, 0))
        for x in (-.012, .02): tube([(x, -.01, -.05), (x, -.01, -.078)], .007, k)
    tube([(0, 0, .49), (0, 0, .535)], .012, k); tor((0, 0, .575), .042, .013, k, (PI / 2, 0, 0))


def sled():
    """Wooden sled leaning upright: three long slats on cross bars between two runners that curl over at the top, a rope."""
    w, w2 = woodv('#DB9A55'), wood('#A35F2E'); m = mat('#C23B2C', .35, .03, 0); H = .94
    for i in (-1, 0, 1): box((i * .088, -.035, .40), (.074, .026, .70), w, .010)
    for z in (.12, .40, .68): box((0, -.008, z), (.30, .034, .05), w2, .010)
    for z in (.12, .40, .68):
        for i in (-1, 0, 1): ball((i * .088, -.050, z), .0095, mat('#6B4A36', .4, 0, 0))
    for s in (-1, 1): tube([(s * .145, .055, .0), (s * .145, .055, .30), (s * .145, .055, .74), (s * .145, .035, .85), (s * .145, -.04, .915), (s * .145, -.105, .87), (s * .145, -.105, .81)], .019, m); [box((s * .145, .025, z), (.026, .07, .035), w2, .006) for z in (.12, .40, .68)]
    cyl((0, -.04, .915), .015, .29, w2, (0, PI / 2, 0), .004)
    tube([(-.115, -.055, .912), (-.11, -.085, .80), (-.05, -.085, .66), (.02, -.085, .62), (.08, -.085, .70), (.112, -.085, .82), (.115, -.055, .912)], .0125, mat('#FFF1D2', .9, .05, .2, 60))


def shovel():
    """Snow shovel: D grip at the top, wooden shaft, a wide bowed blade with ribs and a bright metal edge."""
    w = woodv('#C98647'); b = mat('#2B78C2', .35, .04, 0); k = mat('#E9A42B', .4, .03, 0); e = mat('#DDE3EA', .3, 0, 0, metal=.5); s = .155
    cyl((0, .0, .78), .024, .92, w, bev=.004)
    tube([(0, 0, 1.225), (-.05, 0, 1.25), (-.088, 0, 1.30), (-.092, 0, 1.355), (-.070, 0, 1.375), (0, 0, 1.377), (.070, 0, 1.375), (.092, 0, 1.355), (.088, 0, 1.30), (.05, 0, 1.25), (0, 0, 1.225)], .023, k); cyl((0, 0, 1.215), .034, .06, k, bev=.010)      # an open D: the hook shows through it
    def blade(u, v): x = (u * 2 - 1); z = .40 * v; return x * s * (1 - .05 * v), -.075 * (1 - v) ** 1.5 - .05 * (abs(x) ** 2.4) + .03, z + (.035 * (1 - x * x) if v > .98 else 0)
    patch(blade, 20, 16, b, .022)
    for x in (.24, .5, .76): tube([Vector(blade(x, v)) + Vector((0, -.014, 0)) for v in (.12, .35, .6, .88)], .0095, mat('#6FB0E8', .35, 0, 0))
    patch(lambda u, v: Vector(blade(u, .09 * v)) + Vector((0, -.006, -.006)), 20, 2, e, .026)
    cyl((0, -.0, .42), .040, .15, b, bev=.015, r2=.030)


def wreath():
    """Thick fir wreath with red berries and a red bow at the bottom."""
    rnd = random.Random(9); R = .165; g = [mat(c, .7, .1, .1) for c in ('#1F6B3F', '#2E8A50', '#4BA562')]; c0 = Vector((0, 0, .25)); tor(c0, R, .042, g[0], (PI / 2, 0, 0))
    for i in range(420):
        a = 2 * PI * i / 420 * 7 + rnd.uniform(-.1, .1); b = rnd.uniform(-PI, PI); rad = Vector((math.sin(a), 0, math.cos(a))); o = rad * math.cos(b) + Vector((0, -1, 0)) * math.sin(b)
        if o.y > .35: continue
        tang = Vector((math.cos(a), 0, -math.sin(a))); d = (o * .85 + tang * .95 + Vector([rnd.uniform(-.25, .25) for _ in range(3)])).normalized(); p = c0 + rad * R + o * .036; ball(p + d * .032, .034, g[rnd.choice((0, 1, 1, 2))], (.24, .24, 1.25), d.to_track_quat('Z', 'Y').to_euler())
    red = mat('#D9281F', .25, .03, 0)
    for a in (-2.35, -1.75, -1.1, -.45, .25, .9, 1.55, 2.2):
        p = c0 + Vector((math.sin(a), 0, math.cos(a))) * R + Vector((0, -.075, 0))
        for k in range(3): ball(p + Vector((.021 * math.cos(k * 2.1 + a), -.004, .021 * math.sin(k * 2.1 + a))), .0175, red)
    with group((0, -.075, .055), (PI / 2 - 1.35, 0, 0)): big_bow((0, 0, -.03), mat('#C8231F', .4, .04, .03), .135)


def lantern():
    """Square brass candle lantern: four thin posts, open panes (glass would only veil it), a fat yellow candle with a flame, a pointed roof and a carrying ring."""
    k = mat('#C98B25', .3, .04, .03, metal=.12); W, H = .30, .36; e = W / 2 - .012; z0 = .04
    box((0, 0, .020), (W + .04, W + .04, .040), k, .010)
    for x in (-1, 1):
        for y in (-1, 1): box((x * e, y * e, z0 + H / 2), (.030, .030, H), k, .006)
    box((0, 0, z0 + H + .010), (W + .04, W + .04, .030), k, .010)
    box((0, e, z0 + H / 2), (W - .03, .006, H), mat('#4E2C16', .8, .03, 0), 0); box((0, 0, z0 + .004), (W - .02, W - .02, .012), mat('#6B4020', .7, .05, 0), 0)
    cyl((0, -.02, z0 + .085), .080, .16, mat('#FFE27A', .5, .02, .03, emit=.22, sss=.05), bev=.016); tube([(0, -.02, z0 + .16), (0, -.02, z0 + .19)], .008, mat('#3A2A24', .9, 0, 0))
    lathe((0, -.02, z0 + .175), [(0, 0), (.022, .006), (.038, .034), (.036, .062), (.022, .100), (.008, .138), (0, .150)], mat('#FF7B00', .5, 0, 0, emit=.25, sss=0)); lathe((0, -.052, z0 + .180), [(0, 0), (.014, .006), (.020, .026), (.012, .052), (0, .075)], mat('#FFE040', .5, 0, 0, emit=.3, sss=0))
    v = [(x * .160, y * .160, z0 + H + .024) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))] + [(x * .045, y * .045, z0 + H + .115) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    me = bpy.data.meshes.new('roof'); me.from_pydata(v, [], [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7)]); o = bpy.data.objects.new('roof', me); bpy.context.collection.objects.link(o); fin(o, k, False)
    cyl((0, 0, z0 + H + .128), .036, .032, k, bev=.008); tor((0, 0, z0 + H + .188), .058, .0135, k, (PI / 2, 0, 0))


def cushion():
    """Fat square cushion with pinched corners, tartan, a piped edge and a button in the middle."""
    m = wool('#2F8A5F'); c = mat(CREAM, .8, .04, .1, 40); r = mat('#C9302C', .8, .04, .1, 40); S = .225
    def edge(x, z): k = 1 - .085 * (1 - (z / S) ** 2); q = 1 - .085 * (1 - (x / S) ** 2); return x * k, z * q
    def sur(x, z, s=-1, e=0.0):
        a, b = max(0, 1 - (x / S) ** 2), max(0, 1 - (z / S) ** 2); h = .125 * (a * b) ** .42 * (1 - .32 * math.exp(-((x * x + z * z) / .0022))); X, Z = edge(x, z); return X, s * (h + e), Z + S
    for s in (-1, 1): patch(lambda u, v: sur((u * 2 - 1) * S, (v * 2 - 1) * S, s), 36, 36, m, .004)
    for t, w, q in ((-.098, .034, c), (.098, .034, c), (0.0, .012, r)):
        patch(lambda u, v: sur(t + (u - .5) * w, (v * 2 - 1) * S * .99, -1, .003), 3, 40, q, .004); patch(lambda u, v: sur((u * 2 - 1) * S * .99, t + (v - .5) * w, -1, .0035), 40, 3, q, .004)
    rim = [(*edge(x, z),) for x, z in [((i / 8 * 2 - 1) * S, -S) for i in range(8)] + [(S, (i / 8 * 2 - 1) * S) for i in range(8)] + [((1 - i / 8 * 2) * S, S) for i in range(8)] + [(-S, (1 - i / 8 * 2) * S) for i in range(8)]]
    tube([(x, 0, z + S) for x, z in rim], .013, c, True); ball((0, -.082, S), .026, r, (1, .6, 1))


# ---------- rubbish for the basket
def paper_bag():
    """Brown paper carrier bag, a bit crumpled: folded sides, a zigzag-cut top, two twisted handles, open."""
    k, k2, d = mat('#F0DDB8', .8, .05, .10, 12), mat('#DFC697', .8, .05, .10, 12), mat('#6B431F', .9, 0, 0); W, D, H = .45, .22, .42; rnd = random.Random(5); ph = [rnd.uniform(0, 6) for _ in range(6)]
    cr = lambda x, z: .012 * math.sin(x * 17 + z * 11 + ph[0]) + .009 * math.sin(x * -23 + z * 19 + ph[1])
    top = lambda u, n: .016 * abs(((u * n) % 1) * 2 - 1)
    def face(s): return lambda u, v: ((u - .5) * W * (1 + .03 * v), s * (D / 2 + .012 * v) + cr((u - .5) * W, H * v) * (.3 + v), (H + top(u, 9)) * v if v < .999 else H + top(u, 9))
    patch(face(1), 36, 18, k2, .006); patch(face(-1), 36, 18, k, .006)
    for s in (-1, 1): patch(lambda u, v: (s * (W / 2 * (1 + .03 * v) - .05 * v * (1 - abs(u * 2 - 1))), (u - .5) * (D + .02 * v), (H + top(u, 5)) * v), 20, 14, k2, .006)
    box((0, 0, .012), (W, D, .02), k2, .004); box((0, 0, .12), (W * .9, D * .8, .01), d, 0)
    patch(lambda u, v: ((u - .5) * W * .99, -D / 2 - .006 + cr((u - .5) * W, .06) * .4, .055 + .010 * v), 24, 1, k2, .008)      # the fold of the bottom
    a = [(.092 * math.cos(q), .092 * math.sin(q)) for q in [math.radians(58 + 244 * i / 18) for i in range(19)]]; b = [(.040 + .074 * math.cos(q), .074 * math.sin(q)) for q in [math.radians(270 - 180 * i / 14) for i in range(15)]]
    extr(a + b, .034, mat('#6B4A86', .8, 0, 0), (0, -D / 2 - .012, .205), bev=.002)      # one printed mark: a crescent moon, no group of the porch has it
    for s in (-1, 1): y = s * (D / 2 - .004); tube([(-.085, y, H - .05), (-.085, y, H + .06), (-.05, y, H + .125), (.05, y, H + .125), (.085, y, H + .06), (.085, y, H - .05)], .0125, mat('#8E5A2B', .8, .1, .3, 40)); box((0, y - .006, H - .055), (.23, .008, .05), k2, .002)


def cocoa_cup():
    """Paper cup to go: cream cup, corrugated brown sleeve, dark lid with a drinking hole and a drip of cocoa."""
    c = WHITE(); k = mat('#B9783F', .8, .05, .05); l = mat('#5A3524', .35, .03, 0)
    lathe((0, 0, 0), [(0, .01), (.105, .01), (.108, 0), (.112, .012), (.152, .36), (.152, .37)], c)
    n = 44; rad = lambda z: .112 + .040 * z / .35
    patch(lambda u, v: (lambda a, z, r: (r * math.sin(a), -r * math.cos(a), z))(2 * PI * u, .10 + .165 * v, rad(.10 + .165 * v) + .009 + .004 * math.cos(2 * PI * u * n)), n * 6, 2, k, .006)
    lathe((0, 0, 0), [(.150, .345), (.168, .347), (.170, .368), (.160, .376), (.150, .415), (.143, .422), (.130, .418), (.126, .404), (0, .402)], l)
    ball((0, -.088, .405), .024, mat('#1E100A', .8, 0, 0), (1.3, .6, .3)); tube([(.01, -.128, .420), (.013, -.158, .400), (.014, -.170, .355), (.014, -.158, .315)], .0105, mat('#7A4526', .2, 0, 0)); ball((.014, -.157, .308), .0145, mat('#7A4526', .2, 0, 0))


def seashell():
    """Open scallop shell: the peach outside with deep ribs in front, behind it the other half with its pearly inside."""
    a, b, p = mat('#F08A64', .3, .06, .04), mat('#FFD9BF', .3, .04, .03), mat('#F6EEFA', .12, .03, .02); n = 7; A = .80
    def f(u, v, R=.42, d=1.0, y=0.0):   # u across the ribs, v from the hinge outwards
        t = (u * 2 - 1); an = t * A; rib = abs(math.cos(u * n * PI + PI / 2)); r = R * v * (.88 + .12 * math.cos(t * 1.3)) * (1 + .075 * rib * v); dome = .115 * math.sin(PI * min(1, .12 + v * .80)) * math.cos(t * 1.25) ** .5
        return r * math.sin(an), y - d * dome - .058 * rib * v ** .7, .035 + r * math.cos(an)
    patch(lambda u, v: f(u, .05 + .95 * v, .53, -.6, .02), n * 10, 22, p, .016); patch(lambda u, v: Vector(f(u, .955 + .045 * v, .53, -.6, .02)) + Vector((0, -.006, 0)), n * 10, 2, a, .020)
    patch(lambda u, v: f(u, .05 + .95 * v), n * 12, 24, a, .016)
    for v0, w in ((.46, .09), (.86, .11)): patch(lambda u, v: Vector(f(u, v0 + w * v)) + Vector((0, -.007, 0)), n * 12, 3, b, .012)
    for s in (-1, 1): extr([(0, .0, 1), (s * .115, .012, 1), (s * .105, .090, 1), (s * .02, .10, 1)], .045, a, (0, -.03, 0), bev=.012)
    ball((0, -.050, .035), .040, b, (1.2, .8, .8))


def pinecone():
    """Fat open pinecone: rows of woody scales with pale tips, a bit of twig."""
    k, d, t = mat('#8A5229', .6, .15, .1, 20), mat('#4A2A15', .8, .1, .1), mat('#E2B07A', .6, .05, .05); H = .44
    rad = lambda z: .150 * math.sin(PI * min(1, .16 + .80 * (z / H) ** .85)) ** .75; lathe((0, 0, 0), [(0, .02)] + [(rad(H * i / 14) * .72, H * i / 14) for i in range(1, 14)] + [(0, H * .99)], d)
    N = 88
    for i in range(N):
        q = (i + .5) / N; z = H * (.03 + .93 * q); a = i * 2.39996; r = rad(z); L = .062 * (1.1 - .45 * q); lift = -.15 + 1.25 * q
        with group((r * .62 * math.sin(a), -r * .62 * math.cos(a), z), (0, 0, a)):
            with group((0, 0, 0), (-lift, 0, 0)):
                def sc(u, v): x = u * 2 - 1; w = L * .92 * math.sin(PI * (.18 + .62 * v)); return x * w, -(r * .38 + L * .55) * v, .018 * v * v - .016 * x * x * v
                patch(sc, 6, 5, k, .017); patch(lambda u, v: Vector(sc(.12 + .76 * u, .86 + .16 * v)) + Vector((0, 0, .004)), 4, 2, t, .022)
    tube([(0, 0, .02), (.005, 0, -.02), (.02, 0, -.045)], .018, d)


MODELS = {**{f'mitten-{k}': (lambda k=k: mitten(k)) for k in mo.MITTENS}, 'welly-big': lambda: welly('drop'), 'welly-mid': lambda: welly('zigzag'), 'welly-small': lambda: welly('checks'),
          'orn-flake': lambda: ornament('flake'), 'orn-stripes': lambda: ornament('stripes'), 'orn-dots': lambda: ornament('dots'),
          'carrot': carrot, 'top-hat': top_hat, 'coal-buttons': coal_buttons, 'scarf': scarf, 'bird-feeder': bird_feeder, 'sled': sled, 'shovel': shovel, 'wreath': wreath, 'lantern': lantern, 'cushion': cushion,
          'paper-bag': paper_bag, 'cocoa-cup': cocoa_cup, 'seashell': seashell, 'pinecone': pinecone, 'gift-final': gift_final}


def at_scale(fn, like, k=1.0):
    """A separate model for the loose pose, baked at k times the scale of `like` in its box: it may stick out of the box."""
    def f():
        with group((0, 0, 0), (0, 0, 0), k): fn()
    f.like = like; return f


LOOSE_MODELS = {**{f'welly-{i}': at_scale(lambda k=k: welly_loose(k), MODELS[f'welly-{i}'], .92) for i, k in (('big', 'drop'), ('mid', 'zigzag'), ('small', 'checks'))},
                'seashell': at_scale(seashell, seashell, 1.2),
                'carrot': at_scale(lambda: carrot(True), carrot), 'coal-buttons': at_scale(button_pile, coal_buttons), 'scarf': at_scale(scarf_loose, scarf_loose, 1.14)}
# how a thing lies: pitch tips its top towards the camera (30 = as in the upright view), 'stand' = on its own base
POSE = {'gift-final': dict(pose='stand'), **{f'welly-{k}': dict(pitch=26) for k in ('big', 'mid', 'small')}, 'orn-flake': dict(pitch=26), 'orn-stripes': dict(pitch=18), 'orn-dots': dict(pitch=18),
        'top-hat': dict(pitch=24), 'bird-feeder': dict(pitch=32), 'lantern': dict(pitch=24), 'paper-bag': dict(pitch=30), 'cocoa-cup': dict(pitch=28), 'coal-buttons': dict(pitch=0), 'pinecone': dict(pitch=10), 'sled': dict(pitch=10), 'shovel': dict(pitch=10)}
TURN = {'bird-feeder': (35, None), 'lantern': (44, None), 'welly-big': (40, -36), 'welly-mid': (36, None), 'welly-small': (-38, None), 'orn-dots': (-48, None), 'orn-stripes': (62, None)}      # start and easy start: another angle than targets.json, where that one looks unnatural
SHADOW = ('welly-big', 'welly-mid', 'welly-small', 'gift-final')      # stand on a surface; the lantern has its own (scene_items.cap_shadow)
# hang or sit close in front of something: shadow to the right, down, blur, strength
SOFT = {**{f'mitten-{k}': (2.4, 3.2, 2.4, .5) for k in mo.MITTENS}, **{f'orn-{k}': (2.0, 3.0, 2.4, .55) for k in mo.BAUBLES}, 'wreath': (2.4, 3.4, 2.6, .6), 'sled': (4.0, 3.4, 3.0, .50), 'shovel': (3.0, 3.2, 2.4, .5), 'cushion': (2.4, 1.6, 2.2, .55),
        'top-hat': (1.4, 2.6, 2.2, .45), 'carrot': (1.6, 3.4, 2.2, .5), 'scarf': (1.4, 2.8, 2.2, .45), 'coal-buttons': (1.4, 1.8, 1.4, .5)}
SNOWY = ('sled', 'top-hat', 'carrot', 'scarf', 'coal-buttons')      # their place is in the snow or on the snowman: blue shadow
INSET, LOW, FACING = {}, set(), set()


def on_wood(item, start):
    """Starts on the deck, the bench or the window sill (the steps are snowy)."""
    return start['y'] + item['height'] / 2 < 480

