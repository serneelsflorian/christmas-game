"""Item models of the office. Each stands on z = 0 at the origin and faces -y; scene_items.py bakes them into their boxes
of render/targets.json. Motifs: motifs.py, shared with the cues in the room. The big present is the living room's."""
import math, os, random, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import motifs as mo
from motifs import BLUE, CREAM, GREY, ORANGE, PAIRS
import bpy
from mathutils import Vector
from lib import GLD, RED, ball, box, cyl, extr, fin, group, hexc, lathe, mat, tor, tube, wool, woodv
sys.path.append(os.path.join(HERE, '../living-room'))
from patterns import gift_model, patch, star_emblem
PI = math.pi
METAL = lambda: mat('#D5D8DC', .3, 0, 0, metal=.7)
DARK = lambda: mat('#2B2E35', .4, .03, 0)
WHITE = lambda: mat('#FAF8F3', .4, .03, .02)
PAPER = lambda: mat('#FFFFFF', .85, .02, .05)


def curve(pts, t):
    """Smooth path through pts, t in 0..1."""
    q = t * (len(pts) - 1); i = min(int(q), len(pts) - 2); f = q - i; g = lambda j: Vector(pts[max(0, min(len(pts) - 1, j))]); a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
    return .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3)


def gift_final(): gift_model(.72, .46, .40, RED, GLD)


def binder(kind):
    """Lever-arch file: thick spine with a label and a finger ring, stiff covers, a thick block of paper and the metal arch in view at the top."""
    c = mat(PAIRS[kind][0], .5, .06, .08, 40); w, h, d, t = .27, .455, .29, .024; m = METAL()
    for s in (-1, 1):
        box((s * (w - t) / 2, 0, h / 2), (t, d, h), c, .008)
        for y in (-1, 1): box((s * (w - t) / 2, y * (d / 2 - .018), .010), (t + .008, .044, .028), m, .006)
    box((0, -d / 2 + t / 2, h / 2), (w, t, h), c, .008)
    box((0, .022, h / 2 - .004), (w - 2 * t - .006, d - .075, h - .016), mat('#FFFDF6', .9, .03, .1, 60), .004)
    for i in range(-3, 4): box((i * .029, .022, h - .011), (.004, d - .08, .004), mat('#C9C2B2', .9, 0, 0), 0)
    for i, q in ((-2, '#FFC93A'), (0, '#4FB286'), (2, '#F2857C')): box((i * .038, .02 + .05 * i / 2, h + .012), (.010, .085, .05), mat(q, .7, .02, 0), .003)      # index tabs
    tor((0, -.075, h - .03), .066, .012, mat('#9BA1AA', .3, 0, 0, metal=.6), (PI / 2, 0, 0))
    y = -d / 2
    with group((0, y - .006, h * .635)): mo.label(kind, w * .84, h * .62)
    cyl((0, y, h * .155), .040, .016, mat('#17181C', .8, 0, 0), (PI / 2, 0, 0), 0); tor((0, y - .006, h * .155), .043, .013, m, (PI / 2, 0, 0))


def mug(kind):
    """Fat mug, cream inside, thick handle, the motif bent round its belly."""
    m = mat(PAIRS[kind][0], .22, .03, 0); w = mat(CREAM, .25, .03, 0)
    lathe((0, 0, 0), [(0, 0), (.125, 0), (.15, .018), (.165, .06), (.168, .285), (.163, .297)], m); lathe((0, 0, 0), [(.163, .297), (.156, .30), (.147, .29), (.14, .06), (.11, .035), (0, .035)], w)
    tor((.197, 0, .155), .082, .031, m, (PI / 2, 0, 0), (1, 1.12, 1))
    def f():
        with group((-.012, 0, .152)): mo.motif(kind, .23, .215, y=-.002, t=.012)
    mo.wrap(f, .167)


def hat(kind):
    """Chunky knitted hat: thick ribs, folded brim, big fluffy pompom."""
    g, p = PAIRS[kind]; m = wool(g); o = wool(p); prof = [(.200, .0), (.205, .1), (.205, .2), (.185, .29), (.135, .365), (.06, .405), (.0, .412)]
    def rad(z):
        for (r0, z0), (r1, z1) in zip(prof, prof[1:]):
            if z0 <= z <= z1: return r0 + (r1 - r0) * (z - z0) / (z1 - z0)
        return prof[0][0]
    n = 20; rib = lambda a: abs(math.cos(a * n / 2)) ** .6
    def body(u, v):
        q = curve([(r, z, 0) for r, z in prof], v); a = 2 * PI * u; r = max(0, q.x) * (.925 + .085 * rib(a)); return r * math.sin(a), -r * math.cos(a), q.y
    patch(body, n * 8, 24, m, .004)
    def brim(u, v):                     # a fat folded roll with its own, wider ribs
        a = 2 * PI * u; b = 2 * PI * v; r = .212 + .024 * math.cos(b) * (.75 + .45 * rib(a)) + .008 * rib(a); return r * math.sin(a), -r * math.cos(a), .062 + .062 * math.sin(b)
    patch(brim, n * 8, 16, o, .004)
    rnd = random.Random(5); c = Vector((0, 0, .48)); R = .098; ball(c, R * .98, o); cyl((0, 0, .03), .2, .03, mat(GREY, .9, 0, 0), bev=0)
    for i in range(330):                # tufts
        b, a = math.acos(1 - 2 * (i + .5) / 330), i * 2.39996; d = Vector((math.sin(b) * math.cos(a), math.sin(b) * math.sin(a), math.cos(b))); k = rnd.uniform(.93, 1.06)
        q = (d + Vector([rnd.uniform(-.5, .5) for _ in range(3)])).to_track_quat('Z', 'Y').to_euler(); ball(c + d * R * k, .0125, o, (.9, .9, 1.9), q)
    lift = lambda z: rad(z) * 1.012
    if kind == 'bands':
        for z in (.18, .285):
            def ring(u, v, z=z): a = 2 * PI * u; zz = z + (v - .5) * .056; r = rad(zz) * (.94 + .085 * rib(a)) + .004; return r * math.sin(a), -r * math.cos(a), zz
            patch(ring, n * 8, 4, o, .012)
    else:
        def f():
            for x in (-.17, 0, .17):
                with group((x, 0, .218)): mo.motif(kind, .15, .165, o, -.004, .016) if kind == 'hearts' else extr([(0, .088, 1), (.062, 0, 1), (0, -.088, 1), (-.062, 0, 1)], .016, o, (0, -.004, 0), bev=.002)
        mo.wrap(f, lift)


def leaf(L, W, m, fold=.25, droop=.12, th=.008):
    """Pointed leaf from the origin along +x, facing -y."""
    def p(u, v): k = v * 2 - 1; w = W * math.sin(PI * min(1, u ** .8)) ** .85; return L * u, abs(k) * -fold * w + droop * L * u * u, k * w
    patch(p, 14, 6, m, th)


def poinsettia():
    """One big red star flower, green leaves round it, in a cream pot."""
    lathe((0, 0, 0), [(0, 0), (.105, 0), (.135, .15), (.155, .152), (.158, .205), (.14, .207), (.13, .18), (0, .18)], mat('#F3EDE2', .45, .04, .03)); cyl((0, 0, .175), .13, .02, mat('#5A3A26', .9, .2, .3), bev=0)
    red, red2, green, rib = mat('#D9221B', .55, .12, .1, 20), mat('#F03A2A', .55, .1, .1, 20), mat('#2C7A45', .55, .15, .1, 20), mat('#8E130F', .6, 0, 0)
    with group((0, -.03, .385), (-.5, 0, 0)):
        def star(n, L, W, m, y, t, r=None, droop=.12):
            for i in range(n):
                with group((0, y, 0), (0, -(2 * PI * i / n + t), 0)):
                    leaf(L, W, m, .25, droop)
                    if r: tube([(L * .15, -.007, 0), (L * .5, droop * L * .25 - .007, 0), (L * .85, droop * L * .72 - .007, 0)], .004, r)
        star(6, .30, .075, green, .045, .0, mat('#8CC07A', .6, 0, 0)); star(6, .255, .072, red, .0, PI / 6, rib); star(5, .165, .052, red2, -.035, .3, rib, .0)
        for i in range(6): a = i * 1.05; ball((.03 * math.cos(a), -.065, .03 * math.sin(a)), .019, mat('#FFD23C', .4, 0, 0))
        ball((0, -.07, 0), .019, mat('#FFD23C', .4, 0, 0))


def desk_lamp():
    """Jointed arm on a round foot, a big cone shade with its bulb in view."""
    o, k = mat(ORANGE, .35, .04, 0), mat('#4A505B', .4, 0, 0); cyl((-.05, 0, .02), .15, .042, o); cyl((-.05, 0, .05), .05, .04, o)
    a, b, c = (-.05, 0, .06), (-.19, 0, .33), (.03, 0, .575)
    for y in (-.02, .02): tube([(p[0], y, p[2]) for p in (a, b)], .015, k); tube([(p[0], y, p[2]) for p in (b, c)], .015, k)
    for p in (b, c): cyl(p, .036, .085, DARK(), (PI / 2, 0, 0), .008)
    with group(c, (-.6, 2.5, 0)):
        lathe((0, 0, 0), [(0, -.05), (.045, -.05), (.055, -.03), (.06, .03), (.165, .20), (.17, .205)], o); lathe((0, 0, 0), [(.17, .205), (.16, .20), (.05, .04), (0, .03)], mat('#FFF3D4', .5, 0, 0)); ball((0, 0, .15), .068, mat('#FFD873', .4, 0, 0, emit=.5))


def keyboard():
    """Light case, rows of chunky separate keys, long space bar."""
    with group((0, 0, .03), (.3, 0, 0)):
        box((0, 0, .02), (.74, .30, .045), mat('#3A3F49', .5, .03, 0), .02); w, c, b = mat('#F6F3EC', .45, .02, 0), mat(ORANGE, .45, .02, 0), mat('#3E78F2', .45, .02, 0)
        for r in range(4):
            for i in range(10):
                if r == 0 and 1 < i < 8: continue
                if (r, i) == (2, 9): continue
                m = c if (r, i) == (1, 9) else b if (r, i) in ((3, 0),) else w
                box((-.3195 + .071 * i, -.102 + .068 * r + (.034 if m is c else 0), .056), (.056, .052 if m is not c else .12, .04), m, .01)
        box((0, -.102, .056), (.411, .052, .04), w, .01)


def mouse():
    """White mouse, two pale blue buttons with dark gaps round them, orange wheel, short curly cable."""
    with group((0, 0, 0), (.45, 0, 0)):
        k = mat('#3A3F49', .5, 0, 0); L, W, H = .165, .115, .115
        def top(a, e, s=1.0): return (W * s * math.cos(e) * math.sin(a) * (1 + .1 * math.cos(a)), L * s * math.cos(e) * -math.cos(a), H * s * math.sin(e) + .01)
        patch(lambda u, v: top(2 * PI * u, PI / 2 * v), 48, 14, WHITE(), .006); cyl((0, 0, .008), .1, .016, k, bev=0)
        P_ = lambda x, y, e=.004: (x, y, .012 + H * math.sqrt(max(0, 1 - (x / W) ** 2 - (y / L) ** 2)) + e)
        for q in (-1, 1):                   # the two buttons: dark shells on the front half, a white gap between them
            patch(lambda u, v, q=q: (lambda y: P_(q * (.009 + (W * 1.05 * math.sqrt(max(0, 1 - (y / L) ** 2)) - .009) * u * .97), y))(.02 + (.155 - .02) * v), 14, 14, mat('#C3D0E2', .4, 0, 0), .010)
        tube([P_(0, y, .004) for y in (.02, .06, .09, .12, .145, .158)], .0085, k); tube([P_(x, .012, .004) for x in (-.110, -.09, -.05, 0, .05, .09, .110)], .0085, k)
        with group((0, .085, .102), (-.35, 0, 0)): cyl((0, 0, 0), .034, .036, mat(ORANGE, .4, 0, 0), (0, PI / 2, 0), .01); box((0, 0, -.012), (.056, .085, .03), k, .012)
        tube([(0, .155, .03), (0, .215, .03), (.04, .26, .02), (.10, .25, .02), (.135, .20, .02)], .015, k)


def glass():
    """Clear glass in front of something: see-through, whiter towards its outline, with sharp highlights."""
    m = bpy.data.materials.get('jugglass')
    if m: return m
    m = bpy.data.materials.new('jugglass'); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; n.clear(); new = n.new
    t = new('ShaderNodeBsdfTransparent'); t.inputs[0].default_value = (.93, .97, 1, 1); g = new('ShaderNodeBsdfPrincipled'); g.inputs['Base Color'].default_value = hexc('#DDF0F8'); g.inputs['Roughness'].default_value = .08
    f = new('ShaderNodeLayerWeight'); f.inputs[0].default_value = .35; r = new('ShaderNodeMath'); r.operation = 'MULTIPLY_ADD'; r.inputs[1].default_value = .5; r.inputs[2].default_value = .08; l.new(f.outputs['Facing'], r.inputs[0])
    x = new('ShaderNodeMixShader'); l.new(r.outputs[0], x.inputs[0]); l.new(t.outputs[0], x.inputs[1]); l.new(g.outputs[0], x.inputs[2]); o = new('ShaderNodeOutputMaterial'); l.new(x.outputs[0], o.inputs[0]); return m


def coffee_jug():
    """Glass jug of a filter machine: round belly more than half full of dark coffee, clear glass above it, black collar, lid and handle, a spout."""
    pr = [(.13, 0), (.165, .03), (.183, .09), (.178, .15), (.15, .215), (.122, .26), (.122, .30)]; k = DARK(); at = lambda z, e=0: (lambda j: pr[j][0] + (pr[j + 1][0] - pr[j][0]) * (z - pr[j][1]) / (pr[j + 1][1] - pr[j][1]) + e)(max(i for i in range(len(pr) - 1) if pr[i][1] <= z))
    zs = [i * .3 / 30 for i in range(30)]; top = .14; pale = mat('#DDEDF3', .12, 0, 0)
    lathe((0, 0, 0), [(0, 0)] + [(at(z), z) for z in zs if z <= .021], pale); lathe((0, 0, 0), [(at(z), z) for z in zs if .019 <= z <= top], mat('#54290F', .12, .05, 0))
    cyl((0, 0, top - .006), at(top) - .004, .012, mat('#8A5430', .25, .05, 0), bev=0)
    patch(lambda u, v: (lambda z, a: (at(z, -.004) * math.sin(a), at(z, -.004) * math.cos(a), z))(.135 + .125 * v, PI * (u - .5) * 1.1), 32, 10, mat('#D3E8F2', .3, 0, 0), .004)      # the far side, seen through the glass
    lathe((0, 0, 0), [(at(z), z) for z in zs if .135 <= z <= .27], glass())
    for a, w, z0, z1 in ((-.72, .2, .05, .235), (-.36, .07, .07, .19)): patch(lambda u, v: (lambda z, b: (at(z, .003) * math.sin(b), -at(z, .003) * math.cos(b), z))(z0 + (z1 - z0) * v, a + (u - .5) * w * math.sin(PI * (v * .9 + .05))), 6, 14, mat('#FFFFFF', .2, 0, 0, emit=.5), .003)
    cyl((0, 0, .275), .134, .042, k, bev=.01); cyl((0, 0, .318), .138, .045, k, bev=.016); ball((0, 0, .352), .04, k, (1, 1, .7))
    extr([(-.10, .30, 1), (-.19, .335, 1), (-.10, .345, 1)], .10, k, bev=.012)
    tube([(.12, 0, .30), (.22, 0, .315), (.275, 0, .27), (.27, 0, .17), (.225, 0, .09), (.17, 0, .075)], .028, k)


def calendar():
    """Advent calendar: a flat wooden house with snow on its roof and rows of little doors; some stand open with a treat behind."""
    g = mat('#2F7D5B', .55, .08, .05); out = [(-.225, 0, 1), (.225, 0, 1), (.225, .40, 1), (0, .575, 1), (-.225, .40, 1)]; extr(out, .06, g, bev=.008); snow = mat('#FFFFFF', .8, .02, .1)
    box((.13, .01, .53), (.07, .05, .12), mat('#B5532F', .6), .008); box((.13, .008, .595), (.09, .065, .03), snow, .012)
    for s in (-1, 1): extr([(0, .56, 1), (s * .262, .358, 1), (s * .27, .405, 1), (0, .622, 1)], .1, snow, (0, -.01, 0), bev=.018)
    cols = [mat(c, .5, .03, 0) for c in (CREAM, '#F58A3C', '#6FA9E8', '#F2C14E')]; dk = mat('#17402F', .8, 0, 0); in_ = mat('#4A2014', .8, 0, 0); y = -.032
    for r in range(4):
        for i in range(3):
            x, z = (i - 1) * .138, .057 + r * .098; m = cols[(i + r * 2 + r // 2) % 4]; op = (r, i) in ((0, 0), (2, 1), (1, 2)); box((x, y, z), (.118, .006, .084), dk, 0)
            if op:
                box((x, y - .002, z), (.102, .01, .07), in_, 0)
                with group((x - .05, y - .004, z), (0, 0, -1.15)): box((.05, 0, 0), (.1, .012, .072), m, .003)
                if r == 2: star_emblem(.031, mat('#FFD24A', .4, 0, 0), (x + .012, y - .012, z), .01)
                else: ball((x + .015, y - .01, z), .024, mat('#FFD24A' if r else '#F6E9D0', .4, 0, 0), (1, .5, 1))
            else: box((x, y - .008, z), (.104, .02, .072), m, .008)
    with group((0, y - .006, .468)): star_emblem(.045, mat('#FFD24A', .4, 0, 0), (0, 0, 0), .016)


def wall_clock():
    with group((0, 0, .24)):
        k = DARK(); cyl((0, 0, 0), .20, .05, k, (PI / 2, 0, 0), 0); tor((0, -.015, 0), .212, .032, mat('#343A46', .35, .03, 0), (PI / 2, 0, 0)); cyl((0, -.012, 0), .20, .06, mat('#FFFDF6', .5, .01, 0), (PI / 2, 0, 0), 0)
        for i in range(12): a = i * PI / 6; q = i % 3 == 0; L = .052 if q else .03; box(((.178 - L / 2) * math.sin(a), -.045, (.178 - L / 2) * math.cos(a)), (.024 if q else .014, .01, L), k, 0, (0, a, 0))
        for a, L, w in ((-1.02, .098, .034), (1.05, .15, .026)): box((L / 2 * math.sin(a), -.054, L / 2 * math.cos(a)), (w, .012, L), k, .004, (0, a, 0))
        a = PI; box((.045 * math.sin(a), -.062, .045 * math.cos(a)), (.011, .008, .16), mat(ORANGE, .4), 0, (0, a, 0)); ball((0, -.06, 0), .026, mat(ORANGE, .4), (1, .6, 1))


def headphones():
    """Thick padded headband, two big ear cups whose cushions turn a little to the viewer."""
    k, c = mat('#30343D', .6, .04, .05), mat('#3E78F2', .35, .03, 0); arc = lambda r, n=14, a0=0: [(r * math.cos(a0 + (PI - 2 * a0) * i / n), 0, .235 + r * 1.02 * math.sin(a0 + (PI - 2 * a0) * i / n)) for i in range(n + 1)]
    tube(arc(.205), .027, c); tube(arc(.178, 14, .45), .032, k)
    for s in (-1, 1):
        tube([(s * .205, 0, .25), (s * .212, 0, .15)], .021, METAL())
        with group((s * .165, -.01, .125), (0, 0, s * .6)):
            cyl((s * .035, 0, 0), .118, .07, c, (0, PI / 2, 0), .025); cyl((s * .075, 0, 0), .07, .02, WHITE(), (0, PI / 2, 0), .008)
            tor((-s * .02, 0, 0), .083, .042, k, (0, PI / 2, 0)); cyl((-s * .015, 0, 0), .07, .03, mat('#8E949E', .8), (0, PI / 2, 0), 0)


def paper_ream():
    """A pack of printer paper: a thick white stack of sheets, its blue wrapper torn off halfway with a jagged edge, the flap peeled back."""
    rnd = random.Random(3); w = PAPER(); e = mat('#A9AFBA', .9, 0, 0); W, D, H = .56, .43, .165
    box((0, 0, H / 2), (W - .012, D - .012, H - .01), e, 0)
    for i in range(9): box((rnd.uniform(-.003, .003), rnd.uniform(-.003, .003), .009 + i * .0184), (W, D, .0152), w, .002)
    with group((.015, -.015, H + .006), (0, 0, -.08)): box((0, 0, 0), (W * .96, D * .96, .008), w, .002)
    b = mat('#3E78F2', .5, .05, .05, 20); lt = mat('#D5E2FF', .7, .02, 0); x0 = -W / 2 - .008; n = 9; h = H + .018; y = D / 2 + .008; r2 = random.Random(9); edge = [(.03 if i % 2 else -.03) + r2.uniform(-.012, .012) for i in range(n + 1)]
    ex = lambda q: (lambda i, f: edge[i] + (edge[i + 1] - edge[i]) * f)(min(int(q * n), n - 1), q * n - min(int(q * n), n - 1)) - .02
    side = lambda v: ex(0) + (.05 * abs((v * 2) % 1 - .5) - .025) - .04 * v
    patch(lambda u, v: (x0 + (ex(v) - x0) * u, -y + 2 * y * v, h), 6, 54, b, .008); patch(lambda u, v: (x0 + (ex(v) + .018 - x0) * u, -y + 2 * y * v, h - .006), 6, 54, lt, .006)      # with the white fibres of the tear
    for s in (-1, 1): patch(lambda u, v, s=s: (x0 + (side(v) - x0) * u, s * y, h * (1 - v)), 6, 24, b, .008)
    patch(lambda u, v: (x0, -y + 2 * y * u, h * v), 2, 2, b, .008)
    box((-.17, 0, h + .006), (.13, .24, .006), WHITE(), .002); box((-.17, 0, h + .010), (.13, .05, .004), mat(ORANGE, .5), 0); box((-.17, -y - .004, h * .5), (.13, .006, .09), WHITE(), .002)


def umbrella():
    """Rolled umbrella: twisted folds, strap with a button, points of the ribs, a long tip and a big wooden crook."""
    t, t2 = mat('#14907F', .55, .08, .1, 30), mat('#0C5E55', .6, .08, .1, 30); w = woodv('#B9783C'); n = 7; prof = [(.012, .10), (.045, .2), (.078, .34), (.098, .48), (.105, .575), (.085, .60), (.04, .625), (.012, .63)]
    def f(u, v): q = curve([(r, z, 0) for r, z in prof], v); a = 2 * PI * u; k = (a * n / (2 * PI) + v * 1.6) % 1; r = q.x * (.74 + .34 * k ** .8); return r * math.sin(a), -r * math.cos(a), q.y
    patch(f, n * 14, 30, t, .004)
    for i in range(n): a0 = 2 * PI * i / n; p = [f(((i + .97 - v * 1.6) / n) % 1, v) for v in (.12, .3, .5, .66, .78)]; tube(p, .0065, t2)
    for i in range(n): a = 2 * PI * (i + .97 - 1.15) / n; ball((.112 * math.sin(a), -.112 * math.cos(a), .578), .013, METAL())
    cyl((0, 0, .06), .012, .12, METAL(), bev=0, r2=.02); patch(lambda u, v: (.093 * math.sin(2 * PI * u), -.093 * math.cos(2 * PI * u), .375 + .05 * v + .02 * math.sin(2 * PI * u)), 40, 2, mat('#F4B740', .5, .03, 0), .014); ball((.02, -.105, .40), .018, WHITE(), (1, .5, 1))
    cyl((0, 0, .66), .02, .1, METAL(), bev=0); tube([(0, 0, .67), (0, 0, .80), (.012, 0, .865), (.06, 0, .91), (.115, 0, .895), (.14, 0, .845), (.138, 0, .79)], .031, w); cyl((0, 0, .685), .036, .035, mat('#F4B740', .4), bev=.008)


def banana_peel():
    """Peel standing on its spread flaps: yellow outside, cream inside, dark stalk and tips."""
    y, c, k = mat('#FFC81E', .5, .08, .05, 12), mat('#FFF3C6', .7, .03, .05), mat('#5A3A16', .7, .1, .1)
    for a, L, lift in ((-1.45, 1.05, .05), (-.42, .85, .0), (.62, .9, .0), (1.6, 1.0, .10), (2.9, .8, .05)):
        path = [(.015, .25), (.075, .235), (.16, .165), (.225, .065), (.29 * L, .02), (.36 * L, .03 + lift)]
        def fl(u, v, e=0, a=a, path=path):
            q = curve([(r, z, 0) for r, z in path], u); q2 = curve([(r, z, 0) for r, z in path], min(1, u + .02)) - curve([(r, z, 0) for r, z in path], max(0, u - .02)); q2.normalize(); nx, nz = -q2.y, q2.x        # outward normal of the path
            W = .040 + .078 * math.sin(PI * min(1, u * 1.02 + .08)) ** 1.1; W *= 1 if u < .85 else max(.25, 1 - ((u - .85) / .15) ** 2); s = (v * 2 - 1); off = -.45 * W * s * s + e; r, z = q.x + nx * off, q.y + nz * off
            t = s * W; return r * math.sin(a) + t * math.cos(a), -r * math.cos(a) + t * math.sin(a), z
        patch(lambda u, v: fl(u, v), 30, 8, y, .012); patch(lambda u, v: fl(u * .97 + .015, .04 + .92 * v, -.011), 30, 8, c, .008); ball(fl(1, .5), .02, k)
        for vv in (.28, .72): tube([fl(u, vv, .008) for u in (.25, .4, .55, .7, .85)], .0035, mat('#B97F12', .7, 0, 0))
    tube([(0, 0, .23), (0, 0, .29), (.02, 0, .34)], .034, y); ball((.023, 0, .35), .036, k, (1, 1, .7))


def apple_core():
    """Red skin above and below, a deeply bitten cream waist with two pips, a stalk with a leaf."""
    f, r = mat('#FFF1C4', .6, .05, .08), mat('#D8261F', .3, .12, .03, 9); N = 40
    def bite(u, v):                     # scalloped: bite marks of three rows round the waist
        a = 2 * PI * u; z = .075 + .235 * v; q = abs(v * 2 - 1); rr = .052 + .075 * q ** 2.0; rr -= .010 * abs(math.sin(a * 3.5 + (2 if v > .5 else 0))) * q + .004 * abs(math.sin(v * 16)); return rr * math.sin(a), -rr * math.cos(a), z
    patch(bite, 56, 26, f, .004)
    lathe((0, 0, 0), [(0, .03), (.03, .012), (.065, .0), (.1, .012), (.128, .05), (.132, .085), (.122, .098)], r); lathe((0, 0, 0), [(.122, .098), (.09, .092), (0, .085)], f)
    lathe((0, 0, 0), [(.128, .288), (.142, .30), (.148, .335), (.13, .385), (.09, .41), (.045, .405), (.012, .38), (0, .375)], r); lathe((0, 0, 0), [(.128, .288), (.09, .296), (0, .30)], f)
    for x, z, q in ((-.018, .19, .25), (.02, .215, -.25)): ball((x, -.05, z), .02, mat('#3E1F10', .3, 0, 0), (.62, .6, 1.25), (0, q, 0))
    tube([(0, 0, .37), (.008, 0, .44), (.035, 0, .485)], .013, mat('#5C3A1E', .7))
    with group((.012, -.005, .43), (0, -.45, 0)): leaf(.13, .038, mat('#4F9E3A', .5, .1, .05), .2, .0)


def crushed_can():
    """Soft drinks can, dented and kinked in the middle, silver ends, big ring-pull on the top."""
    m, g, s = METAL(), mat('#2F9E63', .3, .03, 0, metal=.25), mat('#FFF6E6', .35, .02, 0); rnd = random.Random(11); nu, nv = 13, 8
    prof = [(.118, .03), (.128, .055), (.126, .10), (.112, .15), (.092, .195), (.108, .24), (.126, .285), (.128, .335), (.118, .36)]
    axis = lambda z: .035 * math.exp(-((z - .2) / .07) ** 2) - .05 * max(0, z - .2); v = []; rows = len(prof)
    for j, (r, z) in enumerate(prof):
        for i in range(nu): a = 2 * PI * (i + (j % 2) / 2) / nu; k = 0 if j in (0, 1, rows - 2, rows - 1) else rnd.uniform(-.2, .13) * (1.25 if j in (3, 4, 5) else .5); q = r * (1 + k); v.append((q * math.sin(a) + axis(z), -q * math.cos(a), z + (0 if j in (0, rows - 1) else rnd.uniform(-.012, .012)) + .22 * max(0, z - .2) * math.sin(a) * .5))
    f, mi = [], []
    for j in range(rows - 1):
        for i in range(nu):
            a, b, c, d = j * nu + i, j * nu + (i + 1) % nu, (j + 1) * nu + i, (j + 1) * nu + (i + 1) % nu
            f += [(a, b, c), (b, d, c)] if j % 2 == 0 else [(a, b, d), (a, d, c)]; mi += [1 if j in (4, 5) else 0] * 2
    me = bpy.data.meshes.new('can'); me.from_pydata(v, [], f); o = bpy.data.objects.new('can', me); bpy.context.collection.objects.link(o); fin(o, g, False); me.materials.append(s)
    for p, k in zip(me.polygons, mi): p.material_index = k
    lathe((0, 0, 0), [(0, .012), (.08, .012), (.095, 0), (.105, .004), (.119, .032)], m)
    with group((axis(.36), 0, .365), (0, -.12, 0)):
        lathe((0, 0, 0), [(.121, -.012), (.108, .02), (.112, .034), (.102, .038), (.094, .018), (0, .018)], m)
        ball((0, -.045, .022), .04, mat('#15161A', .7, 0, 0), (1.05, .85, .15))
        tor((0, .02, .058), .043, .0125, mat('#8E959F', .25, 0, 0, metal=.6), (.65, 0, 0), (1, 1.2, 1)); ball((0, -.012, .034), .014, mat('#A9AFB8', .25, 0, 0, metal=.7), (1.2, 1, .6))


def ruled():
    """White paper with blue writing lines along the UV's v and a red margin."""
    m = bpy.data.materials.get('ruled')
    if m: return m
    m = bpy.data.materials.new('ruled'); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; b = next(x for x in n if x.type == 'BSDF_PRINCIPLED'); b.inputs['Roughness'].default_value = .85
    uv = n.new('ShaderNodeUVMap'); x = n.new('ShaderNodeSeparateXYZ'); l.new(uv.outputs[0], x.inputs[0]); q = n.new('ShaderNodeMath'); q.operation = 'FRACT'; l.new(x.outputs[1], q.inputs[0])
    r = n.new('ShaderNodeValToRGB'); r.color_ramp.interpolation = 'CONSTANT'; r.color_ramp.elements[0].color = hexc('#2F6BEB'); r.color_ramp.elements[1].position = .25; r.color_ramp.elements[1].color = hexc('#FFFFFF'); l.new(q.outputs[0], r.inputs[0]); l.new(r.outputs[0], b.inputs['Base Color']); return m


def paper_crumple():
    """A sheet of ruled paper crumpled into a ball: sharp facets, the blue lines break at every crease, one corner sticks out."""
    import bmesh
    rnd = random.Random(8); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1); L = bm.loops.layers.uv.new('UVMap'); R = .165; uv = {}
    jit = lambda k: rnd.uniform(-k, k)
    seeds = [(Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))).normalized(), rnd.uniform(.74, 1.18)) for _ in range(26)]
    for v in bm.verts:
        d = v.co.normalized(); uv[v] = (d.x * 3, d.z * 2.5 + d.x * .7 + jit(.12)); s = sorted(((d - p).length, k) for p, k in seeds)[:2]; k = s[0][1] - .10 * (1 - min(1, (s[1][0] - s[0][0]) / .22)); v.co = (d * k + Vector((jit(.045), jit(.045), jit(.045)))) * R + Vector((0, 0, R))
    for f in bm.faces:
        for lo in f.loops: lo[L].uv = uv[lo.vert]
    me = bpy.data.meshes.new('crumple'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('crumple', me); bpy.context.collection.objects.link(o); fin(o, ruled(), False)
    for c, rot, s in (((.09, -.09, .235), (.2, .15, -.35), .15),):        # a corner of the sheet, folded once
        pts = [(-.6, 0, -.3), (.1, -.12, -.55), (.75, .0, .55), (-.35, -.05, .6), (.1, -.16, .1)]; me = bpy.data.meshes.new('corner'); me.from_pydata([Vector(p) * s for p in pts], [], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)]); u = me.uv_layers.new(name='UVMap')
        for p in me.polygons:
            for li, vi in zip(p.loop_indices, p.vertices): u.data[li].uv = (pts[vi][0], pts[vi][2] * 2.6 + pts[vi][0] * .6)
        o = bpy.data.objects.new('corner', me); bpy.context.collection.objects.link(o); o.location = c; o.rotation_euler = rot; fin(o, ruled(), False)


MODELS = {**{f'binder-{k}': (lambda k=k: binder(k)) for k in ('dots', 'slash', 'checks')}, **{f'mug-{k}': (lambda k=k: mug(k)) for k in ('flake', 'fir', 'waves')},
          **{f'hat-{k}': (lambda k=k: hat(k)) for k in ('bands', 'hearts', 'diamonds')},
          'poinsettia': poinsettia, 'desk-lamp': desk_lamp, 'keyboard': keyboard, 'mouse': mouse, 'coffee-jug': coffee_jug, 'calendar': calendar, 'wall-clock': wall_clock,
          'headphones': headphones, 'paper-ream': paper_ream, 'umbrella': umbrella, 'banana-peel': banana_peel, 'apple-core': apple_core, 'crushed-can': crushed_can, 'paper-crumple': paper_crumple, 'gift-final': gift_final}
def turned(fn, a):
    """The same model turned a degrees round its own upright axis, for the loose pose."""
    def f():
        with group((0, 0, 0), (0, 0, math.radians(a))): fn()
    return f


LOOSE_MODELS = {f'binder-{k}': turned(MODELS[f'binder-{k}'], a) for k, a in (('dots', -11), ('slash', -8), ('checks', 11))}      # spine and cover in view, at the scale of the upright one
# how a thing lies: pitch tips its top towards the camera (30 = as in the upright view), 'stand' = on its own base
POSE = {'gift-final': dict(pose='stand'), **{f'mug-{k}': dict(pitch=30) for k in ('flake', 'fir', 'waves')}, **{f'binder-{k}': dict(pitch=43) for k in ('dots', 'slash', 'checks')}, **{f'hat-{k}': dict(pitch=26) for k in ('bands', 'hearts', 'diamonds')},
        'keyboard': dict(pitch=62), 'mouse': dict(pitch=62), 'paper-ream': dict(pitch=48), 'poinsettia': dict(pitch=20), 'banana-peel': dict(pitch=34), 'crushed-can': dict(pitch=46), 'coffee-jug': dict(pitch=14), 'apple-core': dict(pitch=8), 'desk-lamp': dict(pitch=22)}
