"""Item models of the kitchen. Each stands on z = 0 at the origin and faces -y; scene_items.py bakes them into their boxes of
targets.json. Motifs: motifs.py, shared with the cues in the room. The big present is the living room's."""
import math, os, random, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import motifs as mo
from motifs import BERRY, BLUE, CREAM, GOLD, GREEN, PAIRS, RED
import bpy
from mathutils import Vector
from lib import GLD, ball, box, cyl, extr, fin, gold, group, hexc, lathe, mat, tor, tube, wood, woodv, wool
import lib
from patterns import big_bow, gift_model, patch
PI = math.pi
STEEL = lambda: mat('#DCE3EA', .28, .02, 0, metal=.45)
DOUGH = lambda: mat('#C67A35', .7, .08, .08, 30)
ICING = lambda: mat('#FFFAF0', .5, .02, .02)


def curve(pts, t):
    """Smooth path through pts, t in 0..1."""
    q = t * (len(pts) - 1); i = max(0, min(int(q), len(pts) - 2)); f = q - i; g = lambda j: Vector(pts[max(0, min(len(pts) - 1, j))]); a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
    return .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3)


def glass():
    """Clear glass: see-through, whiter towards its outline."""
    m = bpy.data.materials.get('jarglass')
    if m: return m
    m = bpy.data.materials.new('jarglass'); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; n.clear(); new = n.new
    t = new('ShaderNodeBsdfTransparent'); t.inputs[0].default_value = (.96, .985, 1, 1); g = new('ShaderNodeBsdfPrincipled'); g.inputs['Base Color'].default_value = hexc('#E6F4FA'); g.inputs['Roughness'].default_value = .08
    f = new('ShaderNodeLayerWeight'); f.inputs[0].default_value = .3; r = new('ShaderNodeMath'); r.operation = 'MULTIPLY_ADD'; r.inputs[1].default_value = .55; r.inputs[2].default_value = .03; l.new(f.outputs['Facing'], r.inputs[0])
    x = new('ShaderNodeMixShader'); l.new(r.outputs[0], x.inputs[0]); l.new(t.outputs[0], x.inputs[1]); l.new(g.outputs[0], x.inputs[2]); o = new('ShaderNodeOutputMaterial'); l.new(x.outputs[0], o.inputs[0]); return m


def flat(fn, d):
    """fn() with its depth scaled: a round thing made a little oval, so that it fills its box."""
    with group((0, 0, 0)) as g: fn()
    g.scale = (1, d, 1)


def gift_final(): gift_model(.72, .46, .40, lib.RED, GLD)


# ---------- look-alikes: jars, bowls, cutters, utensils
def glass_edges(R, H, z1, k=1.0):
    """The bright outlines of thick glass: base, both sides, a long highlight on the left."""
    pale = mat('#F1FAFD', .1, 0, 0, emit=.22); tor((0, 0, .012), R - .010, .013 * k, pale)
    for a in (-PI / 2 - .05, PI / 2 + .05): tube([(R * .985 * math.sin(a), -R * .985 * math.cos(a), z) for z in (.014, H * .4, z1)], .0085 * k, pale)
    patch(lambda u, v: (lambda a: (R * 1.012 * math.sin(a), -R * 1.012 * math.cos(a), .035 + (z1 - .045) * v))(-.98 + (u - .5) * .22), 4, 8, mat('#FFFFFF', .2, 0, 0, emit=.5), .004)
    return pale


def jar(kind):
    """Stout glass jar with a dark wooden lid and a dark spice in it; a label with one bold sign leaves the glass in view all round. star: cinnamon sticks, zigzag: ginger root, dots: cloves."""
    R, H = .135, .30; rnd = random.Random(4); zc = .120
    def body():
        cyl((0, 0, .108), .119, .176, mat({'star': '#6B3418', 'zigzag': '#8A5828', 'dots': '#2E1710'}[kind], .9, .15, .3, 30), bev=.02)
        if kind == 'star':
            c = [mat(q, .7, .12, .15, 20) for q in ('#8E4A22', '#74381A', '#A3592C')]; d = mat('#48210E', .9, 0, 0)
            for i, (x, y) in enumerate([(.096 * math.sin(a), -.096 * math.cos(a)) for a in [2 * PI * k / 9 for k in range(9)]] + [(0, .02), (.04, .0), (-.04, .01)]):
                cyl((x, y, .118 + .006 * (i % 3)), .027, .19, c[i % 3], bev=.004); tube([(x - .004, y - .027, .03), (x - .004, y - .027, .20)], .0045, d)
        if kind == 'zigzag':
            g, g2 = mat('#A9713A', .7, .12, .15, 16), mat('#6E431D', .8, .05, .05)
            for p, r, q in (((-.045, -.040, .175), .056, (1.15, .8, .8)), ((.050, -.042, .165), .052, (1.1, .8, .95)), ((.0, -.052, .195), .034, (.9, .8, 1.1)), ((-.070, -.02, .100), .040, (1, 1, 1)), ((.078, .0, .100), .042, (1, 1, 1)), ((0, .0, .090), .085, (1.1, 1.0, .8)), ((.0, .04, .16), .06, (1.4, .8, .8))): ball(p, r, g, q)
            for x, y, z, w in ((-.050, -.082, .180, .033), (.050, -.082, .170, .030), (.0, -.078, .200, .018)): tube([(x - w, y + .008, z + .012), (x, y - .003, z + .004), (x + w, y + .008, z + .012)], .0045, g2)
        if kind == 'dots':
            k, k2 = mat('#4A271A', .8, .1, .1), mat('#8A5233', .7, .1, .1)
            for i in range(80):
                a = i * 2.39996; z = .04 + .155 * ((i * .618) % 1); p = Vector((.116 * math.sin(a), -.116 * math.cos(a), z)); t = rnd.uniform(-1.2, 1.2)
                with group(p, (0, t, a)): tube([(0, 0, -.016), (0, 0, .016)], .0075, k); ball((0, -.002, .020), .0135, k2)
        lathe((0, 0, 0), [(0, .004), (R - .012, .004), (R, .018), (R, H * .74), (R * .94, H * .81), (R * .80, H * .87), (R * .80, H * .94)], glass())
        pale = glass_edges(R, H, H * .74); tor((0, 0, H * .755), R * .985, .006, pale); tor((0, 0, H * .925), R * .81, .014, pale)
        l = mat('#4F2C1C', .5, .08, .06); lathe((0, 0, H * .945), [(0, 0), (R * .88, 0), (R * .92, .010), (R * .92, .050), (R * .86, .062), (0, .066)], l)
        def f():
            with group((0, 0, zc)): box((0, -.004, 0), (.212, .008, .158), mo.paint(CREAM), .002); box((0, -.008, 0), (.194, .008, .140), mo.paint(PAIRS[kind][0]), .001); mo.motif(kind, .186, .126, y=-.013, t=.008)
        mo.wrap(f, R + .001)
    flat(body, .80)


BOWL = {'checks': (.25, .20, 11), 'diamonds': (.20, .175, 10), 'bars': (.15, .155, 12)}      # radius, height, how often the pattern repeats round it


def bowl(kind):
    """Glazed mixing bowl on a foot: blue, cream inside, a broad cream band with its pattern under the rolled rim."""
    R, H, n = BOWL[kind]; b = mat('#5B9BD1', .16, .04, 0); c = mat(CREAM, .2, .02, 0)
    prof = [(R * .46, .0), (R * .48, H * .06), (R * .60, H * .16), (R * .80, H * .38), (R * .925, H * .64), (R * .985, H * .94)]; rad = lambda z: curve([(r, z_, 0) for r, z_ in prof], _tz(prof, z)).x
    def body():
        lathe((0, 0, 0), [(0, .01)] + [(rad(H * i / 20 * .94), H * i / 20 * .94) for i in range(21)], b); zs = [H * (.52 + .41 * i / 8) for i in range(9)]; lathe((0, 0, 0), [(rad(z) + .004, z) for z in zs], c)
        lathe((0, 0, 0), [(rad(H * i / 20 * .94) - .016, H * i / 20 * .94 + .012) for i in range(20, -1, -1)] + [(0, .03)], c); tor((0, 0, H * .955), R * .985, .0155, b)
        def f():
            with group((0, 0, H * .715)): mo.motif(kind, 2 * PI * R * .95, H * (.34 if kind != 'bars' else .32), y=0, t=.010, n=n)
        mo.wrap(f, lambda z: rad(z) + .006)
    flat(body, .74)


def _tz(prof, z):
    lo, hi = 0, 1
    for _ in range(18): mid = (lo + hi) / 2; lo, hi = (mid, hi) if curve([(r, q, 0) for r, q in prof], mid).y < z else (lo, mid)
    return lo


def cutter(kind, yaw=.50, D=.135, r=.0125, dark=False):
    """Cookie cutter: a thin open band of bright tin in the shape, its front edge rolled, seen a little from the side.
    dark: for the lying pose, where the light falls flat on it: the same cool steel as the hung one, a darker inside."""
    m = mat('#B9C7D6', .26, .02, 0, metal=.55) if dark else STEEL(); m2 = mat('#4F5D70', .4, .02, 0, metal=.25) if dark else mat('#8F9BAA', .35, .02, 0, metal=.35); p = mo.cutter_outline(kind); n = len(p); at = lambda u: p[int(round(u * n)) % n]
    with group((0, 0, .15), (0, 0, yaw)):
        patch(lambda u, v: (at(u)[0], (v - .5) * D, at(u)[1]), n, 3, m2, .008)
        tube([(x, -D / 2, z) for x, z in p], r, m, True); tube([(x, D / 2, z) for x, z in p], .006, m, True)


def grip(kind, z0=.40, z1=.62):
    """Fat enamel grip with its motif, a hole ring on top."""
    c = mo.paint(PAIRS[kind][0]); h = z1 - z0; box((0, 0, (z0 + z1) / 2), (.125, .075, h), c, .034); tor((0, 0, z1 + .018), .024, .009, gold(), (PI / 2, 0, 0)); box((0, 0, z0 - .004), (.075, .055, .028), gold(), .010)
    with group((0, -.0375, (z0 + z1) / 2)): mo.motif(kind, .112 if kind != 'stripes' else .118, .150 if kind == 'stripes' else .112, y=-.003, t=.010)


def spoon():
    """Wooden spoon: a big oval bowl, really hollow."""
    w = woodv('#DDA262'); A, B, c = .108, .140, Vector((0, 0, .142)); e = lambda u, q, y: c + Vector((A * q * math.sin(2 * PI * u), y, B * q * math.cos(2 * PI * u)))
    patch(lambda u, v: e(u, v, -.030 + .075 * (1 - v ** 2)), 48, 14, w, .004); patch(lambda u, v: e(u, max(.001, .80 * v), -.034 + .055 * (1 - v ** 2.2)), 48, 14, woodv('#B8783C'), .004)
    patch(lambda u, v: e(u, .80 + .20 * v, -.034 - .010 * math.sin(PI * v)), 48, 6, w, .004)
    tube([(0, .0, .262), (0, 0, .34), (0, 0, .41)], .022, w); ball((0, -.004, .272), .030, w, (1, .8, 1.3)); grip('stripes')


def spatula():
    """Steel turner: a wide square blade with four long slots."""
    s = STEEL(); W, H = .216, .235
    for x in [(i - 2) * (W - .026) / 4 for i in range(5)]: box((x, 0, H / 2), (.026, .018, H - .02), s, .005)
    box((0, 0, .022), (W, .020, .044), s, .006); extr([(-W / 2, H - .055, 1), (W / 2, H - .055, 1), (W / 2, H - .01, 1), (.035, H + .045, 1), (-.035, H + .045, 1), (-W / 2, H - .01, 1)], .020, s, bev=.005); tube([(0, 0, H + .02), (0, 0, .41)], .015, s); grip('holly')


def whisk():
    """Balloon whisk: round wire loops."""
    s = STEEL(); s2 = mat('#B4C0CC', .3, .02, 0, metal=.45)
    for i in range(5):
        a = PI * i / 5 + .15; f = lambda r, z: (r * math.cos(a), r * math.sin(a), z); tube([f(.018, .40), f(.050, .32), f(.108, .16), f(.082, .045), f(0, .006), f(-.082, .045), f(-.108, .16), f(-.050, .32), f(-.018, .40)], .0078, s if i % 2 else s2)
    cyl((0, 0, .385), .026, .05, s, bev=.006); grip('flake')


# ---------- things with a place of their own
def mitt(m, dark, side):
    """One quilted oven mitt hanging from its cuff, the thumb on `side`."""
    f = lambda p: [(side * q[0], *q[1:]) for q in p]; th = .10; b = .045
    extr(f([(-.075, .40, 1), (.075, .40, 1), (.085, .24), (.075, .12), (.040, .062), (-.005, .05), (-.05, .066), (-.075, .13), (-.082, .26)]), th, m, bev=b)
    extr(f([(.05, .345, 1), (.105, .315), (.150, .255), (.182, .190), (.172, .160), (.140, .165), (.110, .205), (.045, .245, 1)]), th * .85, m, (0, -.010, 0), bev=.036)
    for k in (-1, 1):                                                       # the quilting
        for i in range(-3, 4):
            pts = [(x, (.235 + k * x * 1.0 + i * .085)) for x in [-.10 + .02 * j for j in range(11)]]; pts = [q for q in pts if .06 + abs(q[0]) * .5 < q[1] < .40]
            if len(pts) > 1: tube([(side * pts[0][0], -th / 2 - .001, pts[0][1]), (side * pts[-1][0], -th / 2 - .001, pts[-1][1])], .0042, dark)
    c = mat(CREAM, .8, .04, .2, 50); box((0, 0, .435), (.235, .125, .075), c, .030); tor((0, 0, .505), .034, .010, c, (PI / 2, 0, 0))
    with group((0, -th / 2 - .004, .225)): mo.motif('heart', .155, .155, y=-.004, t=.014)


def mitts(dx=.080):
    """A pair of quilted red oven mitts with hearts, thumbs outwards, on one loop."""
    m, d = mat('#D23A34', .85, .06, .2, 50), mat('#A5282A', .9, 0, 0)
    with group((-dx, .05, .03), (0, .13, .0)): mitt(m, d, -1)
    with group((dx, -.05, .0), (0, -.13, .0)): mitt(m, d, 1)


def rolling_pin():
    """Pale wooden rolling pin, turned dark handles."""
    w, d = woodv('#E8BA82'), woodv('#8F5528'); q = PI / 2
    with group((0, 0, .11), (0, q, 0)):
        lathe((0, 0, 0), [(0, -.335), (.090, -.335), (.106, -.320), (.110, -.30), (.110, .30), (.106, .320), (.090, .335), (0, .335)], w)
        for s in (-1, 1): lathe((0, 0, 0), [(.040, s * .33), (.040, s * .345), (.030, s * .355), (.034, s * .39), (.052, s * .43), (.054, s * .47), (.044, s * .51), (.022, s * .53), (0, s * .532)], d)


def ginger_man(h, y=1.0, m=None):
    """Gingerbread man, h tall, centred, facing -y: icing on wrists and ankles, eyes, a smile, buttons."""
    m = m or DOUGH(); w = ICING(); r = mat('#D8312B', .3, 0, 0)
    with group((0, 0, 0), (0, 0, 0), h) as g:
        with group((0, 0, 0)) as b:
            ball((0, 0, .31), .185, m); ball((0, 0, -.02), .17, m, (1, 1, 1.25))
            for s in (-1, 1): tube([(s * .06, 0, .10), (s * .33, 0, .13)], .085, m); ball((s * .33, 0, .13), .086, m); tube([(s * .06, 0, -.10), (s * .17, 0, -.40)], .095, m); ball((s * .17, 0, -.40), .097, m)
        b.scale = (1, .42, 1)
        for s in (-1, 1):
            tube([(s * .285, -.045, .045), (s * .285, -.052, .13), (s * .285, -.045, .215)], .022, w); tube([(s * .17 - .085, -.045, -.345), (s * .155, -.055, -.335), (s * .17 + .08, -.045, -.325)], .022, w); ball((s * .065, -.085, .345), .026, w)
        tube([(-.075, -.080, .26), (0, -.088, .225), (.075, -.080, .26)], .017, w)
        for z in (.06, -.06): ball((0, -.085, z), .032, r)
    g.scale = (h, h, h * y)


def tray(D=.33, pitch=1.9, h=.27):
    """Dark baking tray with a bright rim, three gingerbread men on it, heads away from the viewer. Lies on z = 0."""
    k = mat('#3E4350', .4, .05, .05); e = mat('#8D95A3', .35, .03, 0, metal=.3); W = .64; box((0, 0, .010), (W, D, .020), k, .006)
    for s in (-1, 1): box((s * (W / 2 - .010), 0, .026), (.022, D, .040), e, .008); box((0, s * (D / 2 - .010), .026), (W, .022, .040), e, .008)
    for i in (-1, 0, 1):
        with group((i * .195, 0, .040), (-PI / 2, 0, 0)): ginger_man(h / pitch, pitch)


def towel_cloth(f):
    """Cream cloth f(u, v) with green bands and a fringe: v = 1 at the top."""
    c = mat('#FFF8EA', .9, .04, .25, 70); r = mat('#2C7A54', .9, .05, .25, 70); patch(f, 28, 44, c, .012); g = lambda e: (lambda u, v: Vector(f(u, v)) + Vector((0, -e, 0)))
    for a, b in ((.07, .13), (.17, .28), (.32, .38), (.80, .84), (.88, .92)): patch(lambda u, v: g(.005)(u, a + (b - a) * v), 28, 4, r, .010)
    for i in range(12): p = Vector(f((i + .5) / 12, 0)); tube([p + Vector((0, 0, .004)), p + Vector((.002 * (i % 3 - 1), -.002, -.022))], .0075, c)


def towel():
    """Tea towel hung over a bar: its top is a full round roll that shades the cloth under it, then soft vertical folds."""
    f = lambda u, v: ((u - .5) * .30 * (1 - .06 * (1 - abs(v - .5))), -.02 - .016 * math.sin(u * 13) * (1 - .6 * v) - .03 * math.sin(PI * min(1, (1 - v) * 9) / 2), .022 + .46 * v)
    towel_cloth(f); tube([(-.142, -.040, .470), (0, -.041, .471), (.142, -.040, .470)], .044, mat('#FFF8EA', .9, .04, .25, 70))
    patch(lambda u, v: Vector(f(u, .865 + .030 * v)) + Vector((0, -.008, 0)), 28, 3, mat('#B9A98F', .95, 0, 0), .004)


def towel_flat():
    """The same towel dropped: spread out, rumpled, the lower edge swinging out."""
    def f(u, v): x = (u - .5) * (.33 + .035 * math.cos(v * 5)); return x + .030 * math.sin(v * 4.2), -.03 - .020 * math.sin(u * 9 + v * 5) - .014 * math.sin(v * 13 + u * 3), .03 + .46 * v + .022 * math.sin(u * 5.5 + .6)
    towel_cloth(f)


def recipe_card():
    """Recipe card: red head with a gingerbread man, lines of a list below, one corner curling up."""
    W, H = .36, .53; c = mat('#FFF9EC', .8, .02, .03); g = mat('#9A8E86', .8, 0, 0); r = mo.paint(RED)
    def f(u, v, e=0): k = max(0, u - v - .72) / .28; return (u - .5) * W - .02 * k * k, -.012 - .05 * k * k - e, H * v + .035 * k * k
    patch(f, 24, 30, c, .010); patch(lambda u, v: f(u, .60 + .40 * v, .005), 20, 8, r, .008)
    with group((0, -.026, H * .80)): ginger_man(.185, 1.1, mat('#E39A4C', .7, .05, .05))
    for a, b in ((.50, .86), (.385, .76), (.27, .82), (.155, .62)): patch(lambda u, v: f(.24 + (b - .24) * u, a + .035 * v, .007), 10, 1, g, .006); p = Vector(f(.13, a + .018, .010)); ball(p, .014, r, (1, .4, 1.15))


def cane(p0, p1, side, m):
    """Candy cane from p0 up to p1, its hook over to `side`: red and white rings in turn."""
    p0, p1 = Vector(p0), Vector(p1); d = (p1 - p0).normalized(); x = Vector((side, 0, 0)); r = .043; pts = [p0, p0.lerp(p1, .5), p1] + [p1 + x * r * (1 - math.cos(a)) + d * r * 1.2 * math.sin(a) for a in (PI * .25, PI * .5, PI * .75, PI)] + [p1 + x * r * 2 - d * .022]
    seg = [curve(pts, i / 60) for i in range(61)]; L = [0]
    for a, b in zip(seg, seg[1:]): L.append(L[-1] + (b - a).length)
    n = round(L[-1] / .030)
    for k in range(n):
        q = [s for s, l in zip(seg, L) if k / n * L[-1] - .003 <= l <= (k + 1) / n * L[-1] + .003]
        if len(q) > 1: tube([q[0], q[len(q) // 2], q[-1]] if len(q) > 2 else q, .0205, m[k % 2])


def candy_jar():
    """Open glass jar full of candy canes, their hooks well above the rim, a green ribbon round its neck."""
    R, H = .135, .215; m = (mat('#E02B2B', .25, 0, 0), mat('#FFFDF8', .25, 0, 0))
    def body():
        lathe((0, 0, 0), [(0, .006), (R - .01, .006), (R, .02), (R, H * .80), (R * .88, H * .90), (R * .92, H)], glass()); pale = glass_edges(R, H, H * .78, 1.15); tor((0, 0, H), R * .94, .021, pale); tor((0, 0, H * .86), R * .92, .015, mat('#2C8B57', .4, .03, 0))
    flat(body, .8)
    for x0, x1, y, z, s in ((-.060, -.075, .02, .300, -1), (.055, .070, .02, .320, 1), (-.02, -.010, -.050, .265, 1)): cane((x0, y, .03), (x1, y, z), s, m)
    with group((0, -.108, H * .83), (.1, 0, 0)): big_bow((0, 0, -.02), mat('#2C8B57', .4, .03, 0), .085)


# ---------- rubbish for the crate
def egg_box():
    """Open egg box of warm grey-brown pulp: six cups whose round bodies bulge out in front, two cones between them, the lid stands open behind, three low bumps pressed into it. Empty."""
    k = mat('#CDB9A2', .95, .07, .35, 45); d = mat('#3E3027', .95, .05, .3, 45); W, D, H = .44, .27, .085; nx, ny = 3, 2; a_, b_ = W / nx, D / ny; R = b_ * .43
    for i in range(nx):
        for j in range(ny):
            c = Vector(((i - 1) * a_, (j - .5) * b_, 0)); sq = lambda t: 1 / max(abs(math.cos(t)), abs(math.sin(t)))
            patch(lambda u, v: c + Vector(((R + (a_ / 2 * sq(2 * PI * u) - R) * v) * math.cos(2 * PI * u), (R + (b_ / 2 * sq(2 * PI * u) - R) * v) * math.sin(2 * PI * u), H)), 48, 2, k, .010)
            patch(lambda u, v: c + Vector((R * math.cos(v * PI / 2) ** .6 * math.cos(2 * PI * u), R * math.cos(v * PI / 2) ** .6 * math.sin(2 * PI * u), H - .058 * math.sin(v * PI / 2))), 32, 10, d, .005); tor(c + Vector((0, 0, H)), R, .008, k)
            lathe(c, [(0, 0), (.040, 0), (.060, .020), (.069, .055), (.070, H)], k)
    for i in (-.5, .5): lathe((i * a_, 0, H), [(.034, 0), (.026, .030), (.017, .062), (.010, .070), (0, .071)], k)
    with group((0, D / 2 + .004, H - .01), (-.30, 0, 0)):                   # the lid, one piece with its bumps
        L = .135
        def lid(u, v, o=0):
            x, z = (u - .5) * W, L * v; q = max(max(0, 1 - abs((x - i * a_) / .064) ** 4 - abs((z - L * .5) / .054) ** 4) for i in (-1, 0, 1)); return x, -.012 * min(1, q * 1.6) + o, z
        patch(lid, 90, 36, k, .012); box((0, .012, L / 2), (W, .022, L), k, .009)


def ribbon():
    """A cut-off piece of broad satin ribbon: two open loops, then one long wavy tail with a swallowtail cut."""
    p, e = mat('#E8588A', .3, .04, 0), mat('#FFE3EC', .35, .02, 0); w = .110; R = .085; T0 = .60      # the loops take the first part of the length
    def c(t):                           # the band stands on its edge: its width runs into the depth
        if t < T0: a = 2 * PI * (2.0 * t / T0 - .0) - .9 * (1 - t / T0); q = t / T0; return Vector((-.17 + .135 * q * 2 * .62 - R * math.sin(a) * (1 - .12 * q), .16 - .16 * q, R * (1 - math.cos(a))))
        q = (t - T0) / (1 - T0); return Vector((-.003 + .30 * q, -.02 * q, .030 * math.sin(q * 2 * PI) * (.4 + .6 * q)))
    n = 140; cut = lambda u, v: u if u < .9 else .9 + (u - .9) * (1 - .55 * (1 - abs(v * 2 - 1)))
    f = lambda u, v: c(cut(u, v)) + Vector((0, (v - .5) * w, 0)); patch(f, n, 12, p, .007)
    for q in (.06, .94): patch(lambda u, v: f(u, q + (v - .5) * .11), n, 2, e, .013)


def crumpled(f, nu, nv, m, seed, amp, cells=26, th=.006):
    """A sheet f(u, v) with hard paper creases: every cell of a random mosaic is one tilted facet. Returns its height function."""
    rnd = random.Random(seed); c = [(rnd.random(), rnd.random(), rnd.uniform(-1, 1), rnd.uniform(-5, 5), rnd.uniform(-5, 5)) for _ in range(cells)]
    def h(u, v): q = sorted(c, key=lambda k: (k[0] - u) ** 2 + (k[1] - v) ** 2)[:2]; return min(k[2] * .5 + (u - k[0]) * k[3] + (v - k[1]) * k[4] for k in q)
    o = patch(lambda u, v: Vector(f(u, v)) + Vector((0, -amp * h(u, v), 0)), nu, nv, m, th)
    for p in o.data.polygons: p.use_smooth = False
    return h


def baking_paper():
    """Used baking paper: a creased, slightly glossy sheet, its upper edge rolled up towards the viewer, one lower corner curling, the other torn off, a few round stains."""
    c = mat('#F6DDAE', .32, .03, .05); b = mat('#D8A862', .4, .06, .03); W = .38; r0, L = .052, .26
    def f(u, v):
        k = u / .20 + v / .15
        if k < 1: j = 1 - k; g = .55 + .25 * math.sin(u * 95) * math.sin(v * 60 + 1); u, v = u + .20 * j * g, v + .15 * j * g      # the torn corner
        x = (u - .5) * W
        if v < .62: z = L * v / .62; q = max(0, (u - .62) / .38 + (.22 - v) / .22 - .8); return x - .05 * q, -.02 - .012 * math.sin(u * 7 + 1) - .10 * q * q, z + .05 * q
        a = (v - .62) / .38 * 2 * PI * 1.45; r = r0 * (1 - .10 * a / PI); return x * (1 + .03 * math.sin(a)), -.02 - r0 + r * math.cos(a) - .012 * math.sin(u * 7 + 1), L + r * math.sin(a)
    rnd = random.Random(8); cs = [(rnd.random(), rnd.random() * .62, rnd.uniform(-1, 1), rnd.uniform(-5, 5), rnd.uniform(-5, 5)) for _ in range(20)]
    def h(u, v): q = sorted(cs, key=lambda k: (k[0] - u) ** 2 + (k[1] - v) ** 2)[:2]; return min(k[2] * .5 + (u - k[0]) * k[3] + (v - k[1]) * k[4] for k in q) * max(0, min(1, (.60 - v) * 9))
    at = lambda u, v, e=0: Vector(f(u, v)) + Vector((0, -.018 * h(u, v) - e, 0)); o = patch(at, 48, 90, c, .006)
    for x in o.data.polygons: x.use_smooth = x.index >= 48 * 56
    for u0, v0, s in ((.26, .40, .115), (.62, .45, .095), (.46, .17, .11)): patch(lambda u, v: at(u0 + s * v * math.cos(2 * PI * u), v0 + s * .95 * v * math.sin(2 * PI * u), .004), 40, 6, b, .005)


def crown(d=.62, H=.125):
    """Paper crown from a cracker: thin violet tissue, tall points, a crease between every two, a yellow band."""
    p = mat('#B48BE3', .8, .05, .06); R = .185; n = 8
    def f(u, v): a = 2 * PI * (u + .5 / n); t = abs(((u * n) % 1) * 2 - 1); z = v * (.085 + H * (1 - t)); r = R * (1 + .12 * v) + .005 * math.cos(2 * PI * u * n); return r * math.sin(a), -r * d * math.cos(a), z
    patch(f, n * 12, 10, p, .007); patch(lambda u, v: Vector(f(u, .10 + .16 * v)) + Vector((math.sin(2 * PI * (u + .5 / n)), -math.cos(2 * PI * (u + .5 / n)), 0)) * .003, n * 12, 2, mat('#FFD75E', .5, .02, 0), .008)


MODELS = {'jar-cinnamon': lambda: jar('star'), 'jar-ginger': lambda: jar('zigzag'), 'jar-cloves': lambda: jar('dots'), 'bowl-large': lambda: bowl('checks'), 'bowl-medium': lambda: bowl('diamonds'), 'bowl-small': lambda: bowl('bars'),
          'cutter-star': lambda: cutter('star'), 'cutter-tree': lambda: cutter('tree'), 'cutter-bell': lambda: cutter('bell', .30, .125, .0145), 'spoon': spoon, 'spatula': spatula, 'whisk': whisk, 'mitts': mitts, 'rolling-pin': rolling_pin, 'tea-towel': towel, 'recipe-card': recipe_card,
          'tin-lid': mo.tin_lid, 'candy-jar': candy_jar, 'baking-tray': tray, 'egg-carton': egg_box, 'ribbon-offcut': ribbon, 'baking-paper': baking_paper, 'paper-crown': crown, 'gift-final': gift_final}


def at_scale(fn, like, k=1.0):
    """A separate model for the loose pose, baked at k times the scale of `like` in its box: it may stick out of the box."""
    def f():
        with group((0, 0, 0), (0, 0, 0), k): fn()
    f.like = like; return f


LOOSE_MODELS = {'tin-lid': at_scale(lambda: mo.tin_lid(.145, .82, True), mo.tin_lid, 1.05), 'paper-crown': at_scale(lambda: crown(.85), crown, 1.12), **{f'jar-{i}': at_scale(lambda k=k: jar(k), lambda k=k: jar(k), 1.12) for i, k in (('cinnamon', 'star'), ('ginger', 'zigzag'), ('cloves', 'dots'))}, 'candy-jar': at_scale(candy_jar, candy_jar, 1.12), **{f'cutter-{k}': at_scale(lambda k=k: cutter(k, .40, .125, dark=True), lambda k=k: cutter(k), 1.12) for k in ('star', 'tree')}, 'cutter-bell': at_scale(lambda: cutter('bell', .30, .120, .0140, True), lambda: cutter('bell', .30), 1.15), 'ribbon-offcut': at_scale(ribbon, ribbon, 1.3), 'egg-carton': at_scale(egg_box, egg_box, 1.15), 'baking-paper': at_scale(baking_paper, baking_paper, 1.12), 'mitts': at_scale(lambda: mitts(.115), mitts, 1.05), 'tea-towel': at_scale(towel_flat, towel), 'baking-tray': at_scale(lambda: tray(.36, 1.25, .28), tray)}
# how a thing lies: pitch tips its top towards the camera (30 = as in the upright view), 'stand' = on its own base
POSE = {'gift-final': dict(pose='stand'), **{f'jar-{k}': dict(pitch=22) for k in ('cinnamon', 'ginger', 'cloves')}, **{f'bowl-{k}': dict(pitch=48) for k in ('large', 'medium')}, 'bowl-small': dict(pitch=26), 'cutter-star': dict(pitch=42), 'cutter-bell': dict(pitch=40), 'cutter-tree': dict(pitch=-4),
        'candy-jar': dict(pitch=36), 'baking-tray': dict(pitch=62), 'tin-lid': dict(pitch=68), 'egg-carton': dict(pitch=60), 'paper-crown': dict(pitch=64), 'ribbon-offcut': dict(pitch=50), 'rolling-pin': dict(pitch=20)}
TURN = {'jar-cinnamon': (124, 124), 'bowl-small': (118, None), 'cutter-tree': (164, None), 'cutter-star': (44, 23), 'bowl-large': (-26, -20), 'paper-crown': (24, None), 'baking-tray': (-23, -26), 'cutter-bell': (14, None), 'candy-jar': (62, None)}      # start and easy start: another angle than targets.json, where that one looks unnatural. Half a turn more or less keeps the hit box
SHADOW = ('jar-cinnamon', 'jar-ginger', 'jar-cloves', 'bowl-large', 'bowl-medium', 'bowl-small', 'candy-jar', 'baking-tray', 'gift-final')      # stand on a surface
# hang or sit close in front of something: shadow to the right, down, blur, strength
SOFT = {**{f'cutter-{k}': (2.2, 2.6, 1.6, .5) for k in mo.CUTTERS}, **{k: (2.4, 3.0, 2.2, .5) for k in ('spoon', 'spatula', 'whisk')}, 'mitts': (2.6, 3.2, 2.6, .5), 'rolling-pin': (1.6, 3.4, 2.4, .55), 'tea-towel': (2.0, 2.6, 2.4, .5), 'recipe-card': (1.6, 2.2, 1.8, .45)}
INSET, LOW, FACING = {}, set(), set()
