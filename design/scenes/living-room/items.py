"""Item models of the living room. Each stands on z = 0 at the origin and faces -y; scene_items.py bakes them."""
import math, random
from patterns import *
import bpy, bmesh
from mathutils import Vector
from lib import ball as lib_ball, wood



def gift_final(): gift_model(.72, .46, .40, RED, GLD)
def gift_small(): gift_model(.48, .34, .27, BLU, CRM, 1.05)


def gift_open_parts():
    """The big present opened, same size and place as gift_final: (static) box, tissue, note, lid behind, bow on the floor."""
    w, d, h = .72, .46, .40; m = mat(RED, .45, .1, .08, 30); dark = mat('#7E1A1C', .7, .05, .05); r = satin(); W, D, H = w * .92, d * .92, h * .78; t = .035
    box((0, 0, .03), (W, D, .06), m, .02)
    for s in (-1, 1):
        box((s * (W - t) / 2, 0, H / 2), (t, D, H), m, .014); box((0, s * (D - t) / 2, H / 2), (W, t, H), m, .014)
    box((0, 0, H * .62), (W - t * 2, D - t * 2, .02), dark, 0)
    for s in (-1, 1): box((0, s * D / 2, H / 2), (w * .17, .018, H + .01), r, .008); box((s * W / 2, 0, H / 2), (.018, d * .17, H + .01), r, .008)
    rnd = random.Random(4); tis = mat('#FFF6E6', .85, .04, .1, 20)
    for i in range(17):                 # tissue: crumpled tongues of paper standing out of the box
        a = i / 17 * 2 * PI; x, y = math.cos(a) * W * .36, math.sin(a) * D * .32; o = rnd.uniform(-.3, .3); hh = rnd.uniform(.1, .17) + (.05 if y > 0 else 0)
        with group((x, y, H * .72), (math.sin(a) * -.55, math.cos(a) * .55, o)):
            patch(lambda u, v, p=rnd.random() * 6: ((u - .5) * .24 * (1 - v * .6), .025 * math.sin(u * 9 + p) * v, v * (hh + .06)), 8, 5, tis, .008)
    for x in (-.2, -.08, .1, .22): ball((x, 0, H * .78), .1, tis, (1, 1, .6))
    with group((.05, .04, H * .8), (-.12, .2, .06)):        # note with a gold star
        box((0, 0, .15), (.25, .014, .34), paper('#FFFDF6'), .004); star_emblem(.062, mat(GLD, .4, .03, 0), (0, -.012, .235), .016)
        for z, q in ((.14, .16), (.1, .12)): box((0, -.01, z), (q, .004, .012), paper('#C9B79A'), .002)
    with group((.3, d * .5 + .1, .0), (math.radians(-24), math.radians(16), .1)):      # lid on its edge behind the box
        box((0, 0, w * .33), (w, .12, d), m, .03); box((0, 0, w * .33), (w * .15, .135, d + .015), r, .008); box((0, 0, w * .33), (w + .015, .135, d * .17), r, .008)
    with group((-.4, -.3, .012), (0, 0, .35)): big_bow((0, 0, 0), r, .24)


def teddy():
    k = mat('#22140F', .2, 0, 0); f, l, g = '#B26D38', '#EBC190', GRN
    def ball(c, r, m, *a):              # short fur: the grain of the stockings' wool, whatever the size of the part
        return lib_ball(c, r, mat(m, .95, .2, 1, round(70 * r), sheen=.6) if isinstance(m, str) else m, *a)
    ball((0, 0, .15), .15, f, (1.02, .9, 1.02)); ball((0, -.085, .145), .1, l, (1, .6, 1.05))
    ball((0, -.01, .385), .15, f, (1.12, .95, .95)); ball((0, -.13, .35), .07, l, (1.15, .8, .85))
    for s in (-1, 1):
        ball((s * .125, 0, .5), .06, f, (1, .6, 1)); ball((s * .125, -.03, .498), .036, l, (1, .5, 1))
        ball((s * .13, -.13, .06), .078, f, (1, 1.25, .95)); ball((s * .13, -.222, .068), .05, l, (1, .35, 1))
        ball((s * .185, -.05, .2), .062, f, (.85, .95, 1.55), (0, s * .75, 0)); ball((s * .058, -.142, .42), .019, k); ball((s * .1, -.128, .355), .022, '#E58D6A', (1, .4, .8))
        ball((s * .062, -.145, .253), .044, g, (1.35, .6, 1), (0, s * .35, 0))
    ball((0, -.19, .378), .027, k, (1.35, .8, .9)); ball((0, -.16, .253), .026, g)
    tube([(-.03, -.186, .335), (0, -.194, .322), (.03, -.186, .335)], .006, k)


def toy_soldier():
    r = mat(RED, .35); k = mat('#26222E', .3); g = gold(); s = mat('#F6C9A4', .5); w = paint(); b = mat(DEEP, .4)
    cyl((0, 0, .025), .135, .05, wood('#C88A4E'), bev=.015)
    for x in (-1, 1):
        cyl((x * .05, 0, .15), .043, .17, b); ball((x * .05, -.015, .075), .05, k, (1, 1.25, .75))
        with group((x * .105, 0, .37), (0, -x * .2, 0)): cyl((0, 0, -.075), .034, .16, r, bev=.015); ball((0, 0, -.165), .034, s); cyl((0, 0, -.13), .037, .025, w, bev=.006)
        ball((x * .1, 0, .372), .042, g, (1.15, 1, .6)); ball((x * .03, -.077, .455), .013, k); ball((x * .052, -.068, .428), .017, mat('#E88A72', .6), (1, .5, .8))
    cyl((0, 0, .29), .088, .18, r, r2=.1); cyl((0, 0, .215), .093, .03, k, bev=.008); box((0, -.093, .215), (.045, .02, .035), g, .006)
    for x in (-1, 1): box((0, -.098, .3), (.03, .014, .19), w, .005, (0, x * .62, 0))
    ball((0, -.108, .3), .02, g); ball((0, 0, .445), .085, s, (1, .95, .92))
    extr([(-.045, .412), (0, .424), (.045, .412), (.0, .402)], .03, k, (0, -.076, 0), bev=.008)      # moustache
    cyl((0, 0, .575), .088, .17, k, bev=.03, r2=.098); tor((0, 0, .495), .087, .015, g); box((0, -.075, .478), (.12, .07, .016), k, .007, (.25, 0, 0)); star_emblem(.045, g, (0, -.098, .575), .02)
    ball((0, -.02, .685), .034, r, (1, 1, 1.35))


def paper_ball():
    """Wrapping paper: a thick short roll of light kraft with big white stars, its open end with the paper spiral towards the
    viewer, the last bit of paper unrolled beside it with a cut corner. (The id is older than the object.)"""
    R, L = .088, .40; k = mat('#E2AC5A', .75, .05, .06, 30); inner = paper('#FFF6E2'); w = mat('#FFFFFF', .7, .01, 0); dark = mat('#3A2012', .9, 0, 0)
    def star_on(f, u0, z0, r):          # a star that follows the paper; f(s, z, lift) -> point
        def p(u, v):
            t = u * 10; i = int(t) % 10; q = t - int(t); a0, a1 = PI / 2 + i * PI / 5, PI / 2 + (i + 1) * PI / 5; r0, r1 = (r, r * .5) if i % 2 == 0 else (r * .5, r)
            return f(u0 + v * ((1 - q) * r0 * math.cos(a0) + q * r1 * math.cos(a1)), z0 + v * ((1 - q) * r0 * math.sin(a0) + q * r1 * math.sin(a1)), .004)
        patch(p, 30, 4, w, .004)
    tube_ = lambda s, z, e=0: ((R + e) * math.sin(s / R), -(R + e) * math.cos(s / R), z)
    def sheet(s, z, e=0):               # leaves the roll to the right, sags, and curls up at its end
        a = s / .2; return (R * .55 + s, -R * .84 - .03 * math.sin(a * PI) - e + .02 * a - (.05 * max(0, a - .72) / .28), z)
    with group((0, 0, 0), (math.radians(34), math.radians(38), 0)):
        patch(lambda u, v: tube_(2 * PI * R * u, L * v), 48, 2, k, .008)
        cyl((0, 0, L - .012), R * .97, .01, inner, bev=0); cyl((0, 0, .006), R * .97, .01, inner, bev=0); cyl((0, 0, L - .005), R * .4, .012, dark, bev=0)
        tube([(r * math.cos(t), r * math.sin(t), L - .004) for t, r in ((.5 + i * PI / 5, R * (.56 + .36 * i / 17)) for i in range(18))], .0065, mat('#A8703A', .9, 0, 0))
        def cut(u, v): s_ = .2 * u; return s_, L * (.012 + .97 * v) * (1 - (.42 * max(0, u - .6) / .4) * v)       # the upper corner is cut off
        patch(lambda u, v: sheet(*cut(u, v)), 16, 8, k, .008)
        for s_, z, r in ((-.02, .3, .07), (-.075, .165, .07), (.0, .055, .062)): star_on(tube_, s_, z, r)
        star_on(sheet, .115, .1, .07)


def ribbon_spool(lean=True):
    """Wooden spool (lean: tipped over, so that the ribbon shows between the discs in the basket), wound peach ribbon, the loose end curling away."""
    with group((0, 0, 0), (math.radians(28), math.radians(50), 0) if lean else (0, 0, 0)):
        w = wood('#8A4F27'); r = mat('#FFD3B8', .4, .05, .05); e = mat('#FFF4E4', .5, .03, .03)
        for z in (.028, .262): cyl((0, 0, z), .152, .056, w, bev=.02)
        cyl((0, 0, .293), .055, .012, mat('#2E170B', .8, .1, .1), bev=.003)
        lathe((0, 0, 0), [(.05, .05)] + [(.13 + (.006 if i % 2 else 0), .058 + i * .0145) for i in range(13)] + [(.05, .24)], r)
        for z in (.085, .205): tor((0, 0, z), .132, .008, e)
        P_ = [(.02, -.137), (.1, -.15), (.17, -.12), (.25, -.12), (.31, -.19), (.27, -.27), (.19, -.25), (.19, -.19), (.24, -.19)]
        def path(u):
            t = u * (len(P_) - 1); i = min(int(t), len(P_) - 2); f = t - i; g = lambda j: Vector(P_[max(0, min(len(P_) - 1, j))]); a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
            return .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3)
        for lo, hi, m, th in ((0, 1, r, .012), (.1, .2, e, .017), (.8, .9, e, .017)):
            patch(lambda u, v: (path(u).x, path(u).y, .15 - .05 * u + (lo + (hi - lo) * v - .5) * .155), 60, 2, m, th)


def yarn_ball():
    m = wool('#FF7B45'); m2 = wool('#8E3218'); R = .15; c = Vector((0, 0, .15)); ball(c, R * .93, m2)
    for ax, k, js in (((0, .55, 0), .97, range(-4, 5)), ((1.2, .25, .5), 1.0, range(-2, 3)), ((.75, -.95, .2), 1.03, range(-1, 2))):
        for i in js:
            d = i * .034; q = math.sqrt(max(.0004, (R * k) ** 2 - d * d))
            with group(c, ax): tor((0, 0, d), q, .0145, m)
    n = wood('#FFE3B0'); b = wood('#6E3818')
    for s in (-1, 1):
        with group((0, .05 + s * .02, .19), (.1, s * .66, 0)): cyl((0, 0, .02), .023, .5, n, bev=0); cyl((0, 0, -.26), .004, .06, n, bev=0, r2=.023); cyl((0, 0, .275), .046, .042, b, bev=.012)
    tube([(.05, -.14, .06), (.12, -.15, .016), (.17, -.12, .016), (.2, -.15, .016), (.175, -.185, .016)], .0145, m)


def spinning_top():
    """Wooden turnip top: fat body, painted rings, handle with a knob, metal point."""
    w = wood('#EDBE82'); dk = wood('#6B361A')
    with group((0, 0, .0), (0, math.radians(-10), 0)):
        body = [(0, .04), (.03, .042), (.06, .075), (.12, .13), (.158, .185), (.166, .215), (.158, .245), (.12, .27), (.06, .285), (.035, .295), (0, .296)]
        lathe((0, 0, 0), body, w); lathe((0, 0, 0), [(0, -.012), (.012, 0), (.03, .045), (0, .05)], mat('#6A5A50', .3, .02, 0, metal=.6))
        lathe((0, 0, 0), [(.1605, .189), (.1705, .2), (.172, .215), (.1705, .23), (.1605, .243)], mat('#F2794A', .4, .04, .04))
        lathe((0, 0, 0), [(.112, .2745), (.107, .284), (.078, .289), (.074, .283)], paint())
        lathe((0, 0, 0), [(.088, .104), (.094, .1), (.121, .124), (.119, .129)], dk)
        lathe((0, 0, 0), [(.036, .29), (.024, .31), (.022, .4), (.03, .412), (0, .42)], dk); ball((0, 0, .435), .05, dk, (1, 1, .85))


MODELS = {
    **{f'bauble-{k}': (lambda k=k: bauble_model(k)) for k in ('red', 'gold', 'frost', 'snow')},
    **{f'stocking-{k}': (lambda k=k: stocking_model(k)) for k in ('red', 'green', 'frost')},
    'mug-cocoa': lambda: mug_model('cocoa'), 'mug-candy': lambda: mug_model('candy'),
    'book-red': lambda: book_model(RED, 'star'), 'book-green': lambda: book_model(GRN, 'holly'), 'book-blue': lambda: book_model(BLU, 'snowflake'),
    'card-tall': lambda: card_model('tall'), 'card-wide': lambda: card_model('wide'), 'candle-pillar': candle_model, 'photo-frame': photo_frame_model,
    'teddy': teddy, 'toy-soldier': toy_soldier, 'gift-small': gift_small, 'gift-final': gift_final,
    'paper-ball': paper_ball, 'ribbon-spool': ribbon_spool, 'yarn-ball': yarn_ball, 'spinning-top': spinning_top,
}
TURN = {'bauble-red': (93, -104), 'gift-small': (-62, -90), 'bauble-gold': (118, -72), 'book-green': (142, 22), 'paper-ball': (6, None)}     # start and easy start: another angle than targets.json, where that one looks unnatural
LOOSE_MODELS = {'card-tall': lambda: card_model('tall', closed=True), 'card-wide': lambda: card_model('wide', closed=True), 'ribbon-spool': lambda: ribbon_spool(False),
                'book-blue': lambda: book_model(BLU, 'snowflake', at=.66)}      # its lower half lies behind the armchair
# how a thing lies: pitch tips its top towards the camera (30 = as in the upright view), 'stand' = on its own base
POSE = {'gift-final': dict(pose='stand'), 'gift-small': dict(pitch=30), 'mug-cocoa': dict(pitch=30), 'mug-candy': dict(pitch=30),
        **{f'book-{k}': dict(pitch=26) for k in ('red', 'green', 'blue')}, **{f'bauble-{k}': dict(pitch=22) for k in ('red', 'gold', 'frost', 'snow')},
        'bauble-gold': dict(pitch=4), 'paper-ball': dict(pitch=30), 'candle-pillar': dict(pitch=24), 'ribbon-spool': dict(pitch=28), 'spinning-top': dict(pitch=18), 'yarn-ball': dict(pitch=15)}
SHADOW = ('mug-cocoa', 'mug-candy', 'gift-small', 'gift-final', 'teddy', 'toy-soldier', 'card-tall', 'card-wide', 'candle-pillar')      # stand on a floor or table top
# close to a wall behind them: shadow to the right, down, blur, strength (and how far it may reach past the box)
SOFT = {**{f'stocking-{k}': (3, 3.5, 2.6, .6) for k in ('red', 'green', 'frost')}, **{f'bauble-{k}': (2.6, 4, 3, .6) for k in ('red', 'gold', 'frost', 'snow')},
        'book-red': (4, .8, 1.8, .7, 9), 'book-green': (4, .8, 1.8, .7, 9), 'book-blue': (3, .8, 1.6, .7, 4)}
INSET = {'candle-pillar': (2, 0, 20, 28.2), 'ribbon-spool': (4, 4, 27, 24)}      # x, y, w, h inside the item box, for things that should not fill it
LOW = {('book-red', 'loose-easy'), ('bauble-gold', 'loose-easy'), ('bauble-red', 'loose-easy')}      # lie in front of something: shorter shadow, so that they do not seem to float
