"""Item models of the office. Each stands on z = 0 at the origin and faces -y; scene_items.py bakes them into their boxes
of render/targets.json. Motifs: motifs.py, shared with the cues in the room. The big present is the living room's."""
import math, os, random, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import motifs as mo
from motifs import BLUE, CREAM, GREY, ORANGE, PAIRS
import bpy
from mathutils import Vector
from lib import GLD, PARENT, RED, ball, box, cyl, extr, fin, group, hexc, lathe, mat, tor, tube, wool, woodv
sys.path.append(os.path.join(HERE, '../living-room'))
from patterns import gift_model, patch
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


def plate(w, h, th, m, hole, r, c=(0, 0, 0), wide=1.0):
    """Upright plate, facing -y, centred on x, with a round hole at height `hole`."""
    cu = bpy.data.curves.new('plate', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; cu.extrude = th / 2 - .003; cu.bevel_depth = .003
    for pts in ([(-w / 2, 0), (w / 2, 0), (w / 2, h), (-w / 2, h)], [(wide * r * math.cos(-2 * PI * i / 36), hole + r * math.sin(-2 * PI * i / 36)) for i in range(36)]):
        p = cu.splines.new('POLY'); p.points.add(len(pts) - 1); p.use_cyclic_u = True
        for q, (x, z) in zip(p.points, pts): q.co = (x, z, 0, 1)
    o = bpy.data.objects.new('plate', cu); bpy.context.collection.objects.link(o); cu.materials.append(m); o.location = c; o.rotation_euler = (PI / 2, 0, 0)
    if PARENT[0]: o.parent = PARENT[0]
    return o


def binder(kind):
    """Lever-arch file standing closed on the shelf: full spine, flat top, a label and a metal-ringed finger hole."""
    c = mat('#A3ABB7' if kind == 'checks' else PAIRS[kind][0], .5, .05, .06, 40); w, h, d, t = .235, .47, .30, .020; m = METAL(); y = -d / 2; hz, hr = h * .15, .042
    for s in (-1, 1): box((s * (w - t) / 2, 0, h / 2), (t, d, h), c, .006); box((s * (w - t) / 2, y + .02, .010), (t + .006, .04, .024), m, .005)
    plate(w, h, t, c, hz, hr, (0, y + t / 2, 0)); box((0, .01, h - .012), (w - .012, d - .02, .020), c, .004); box((0, .02, .10), (w - 2 * t, d - .10, .18), PAPER(), 0)
    with group((0, y - .006, h * .625)): mo.label(kind, w * .92, h * .62)
    tor((0, y - .002, hz), hr + .004, .010, m, (PI / 2, 0, 0), (1, 1, .7))


def binder_flat(kind, side=-1, H=.46, W=.355, T=.12, k=1.2):
    """The same file lying on its back cover, the big front cover up. As if seen from above: the spine slopes outwards (k) and shows as a narrow
    strip on one side (side: -1 left, 1 right), the white paper sticks out from between the covers on the others. Faces -y, back at +y."""
    grey = kind == 'checks'; c = mat('#B4BBC6' if grey else PAIRS[kind][0], .5, .05, .06, 40); sc = mat('#59616D', .5, .05, .06, 40) if grey else c; m = METAL(); t = .016
    def slab(q, th, inset, out, mt, bev):          # a layer at depth q; inset: at the spine and the short sides, out: how far past the front cover on the long open side
        a = side * (W / 2 + k * (q + T / 2) - inset); b = -side * (W / 2 + out); box(((a + b) / 2, q, H / 2), (abs(a - b), th, H - (.004 if inset else 0)), mt, bev)
    slab(-T / 2, t, 0, 0, c, .006); slab(T / 2, t, 0, .022, c, .006); n = 7; dq = (T - t) / n
    for i in range(n): q = -T / 2 + t / 2 + dq * (i + .5); slab(q, dq * .74, .012, .006 + .012 * i / n, PAPER(), .001); slab(q, dq, .02, .000 + .012 * i / n, mat('#A9AFBA', .9, 0, 0), 0)
    L = T * math.hypot(1, k) + .012; a = side * math.atan2(1, k); hz, hr = H * .15, .038
    with group((side * (W / 2 + k * T / 2), 0, 0), (0, 0, a)):
        plate(L, H, t, sc, hz, hr, (0, 0, 0), 1.35); tor((0, -t / 2 - .002, hz), hr + .003, .009, m, (PI / 2, 0, 0), (1.35, 1, .7))
        with group((0, -t / 2 - .006, H * .62)): mo.label(kind, L * .84, H * .60)
    y = -T / 2 - t / 2
    with group((-side * .012, y - .006, H * .53)): mo.label(kind, W * .78, H * .74)
    for z in (0, 1): extr([(0, 0, 1), (.052, 0, 1), (0, .052, 1)] if z == 0 else [(0, 0, 1), (0, -.052, 1), (.052, 0, 1)], .006, m, (-W / 2 - .001, y - .002, z * H), bev=.001) if side == 1 else extr([(0, 0, 1), (0, .052, 1), (-.052, 0, 1)] if z == 0 else [(0, 0, 1), (-.052, 0, 1), (0, -.052, 1)], .006, m, (W / 2 + .001, y - .002, z * H), bev=.001)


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


def cactus():
    """Chubby ribbed cactus with two arms, cream spines on its ribs, one pink flower, in a glazed pot."""
    pot = mat('#6FA9E8', .15, .05, 0); g = mat('#3F9A4C', .55, .10, .05, 20); sp = mat('#FFF6DC', .5, 0, 0)
    lathe((0, 0, 0), [(0, 0), (.095, 0), (.105, .008), (.128, .125), (.142, .13), (.145, .165), (.132, .17), (.122, .15), (0, .15)], pot); cyl((0, 0, .146), .124, .012, mat('#5A3A26', .9, .2, .3), bev=0)
    def limb(pts, R, n, seed):          # a ribbed sausage along a path in the x/z plane, with a round top; spines on the ribs
        P_ = [(x, 0, z) for x, z in pts]; L = sum((Vector(b) - Vector(a)).length for a, b in zip(P_, P_[1:])); ph = .5
        def at(u, a, e=0.0):
            c = curve(P_, u); d = (curve(P_, min(1, u + .02)) - curve(P_, max(0, u - .02))).normalized(); q = max(0, 1 - (1 - u) * L / R); r = R * math.sqrt(max(0, 1 - q * q)) * (.90 + .13 * abs(math.cos((a + ph) * n / 2)) ** .7) + e; s = Vector((d.z, 0, -d.x)); return c + s * (r * math.sin(a)) + Vector((0, -1, 0)) * (r * math.cos(a))
        patch(lambda u, v: at(1 - (1 - v) ** 1.6, 2 * PI * u), n * 8, 36, g, .004)
        k = max(2, round(L / .062))
        for i in range(n):
            a = 2 * PI * i / n - ph
            if math.cos(a) < -.3: continue
            for j in range(k):
                u = (j + .5 + .5 * (i % 2)) / (k + .4); p = at(u, a, .002)
                if u > .97: continue
                out = (p - curve(P_, u)).normalized()
                for w in (-1, 0, 1): t = out + Vector((w * .8, 0, .55 * (1 - abs(w) * 1.6))); tube([p, p + t.normalized() * .026], .0042, sp)
    limb([(0, .13), (0, .25), (0, .38), (0, .515)], .092, 10, 1); limb([(-.06, .25), (-.125, .245), (-.165, .28), (-.172, .335), (-.172, .395)], .05, 8, 2); limb([(.06, .30), (.12, .295), (.16, .325), (.168, .38), (.168, .455)], .048, 8, 3)
    with group((.01, -.03, .51), (.75, .1, 0)):                       # flower: two rings of petals, open to the viewer
        for n, L, t, tilt, m in ((7, .062, 0, .35, mat('#F0609E', .5, .05, 0)), (6, .042, .4, .75, mat('#FF9CC4', .5, .05, 0))):
            for i in range(n):
                a = 2 * PI * i / n + t; d = Vector((math.cos(a) * math.cos(tilt), math.sin(a) * math.cos(tilt), math.sin(tilt))); ball(d * L * .6 + Vector((0, 0, .012)), L * .55, m, (1, .55, .25), (0, -tilt, a))
        ball((0, 0, .035), .016, mat('#FFD23C', .4, 0, 0))


def cactus_tipped():
    """Fallen over: crumbs of soil in front of the rim of the pot."""
    cactus(); m = mat('#5A3A26', .9, .2, .3)
    for x, y, z, r in ((.13, .10, .205, .020), (.17, .12, .19, .014), (.10, .11, .235, .013), (.20, .125, .225, .016), (.155, .12, .25, .011), (.235, .13, .20, .011)): ball((x, y, z), r, m, (1, .8, .9))


def desk_lamp():
    """Jointed arm on a round foot, a big cone shade with its bulb in view."""
    o, k = mat(ORANGE, .35, .04, 0), mat('#4A505B', .4, 0, 0); cyl((-.05, 0, .02), .15, .042, o); cyl((-.05, 0, .05), .05, .04, o)
    a, b, c = (-.05, 0, .06), (-.19, 0, .33), (.03, 0, .575)
    for y in (-.02, .02): tube([(p[0], y, p[2]) for p in (a, b)], .015, k); tube([(p[0], y, p[2]) for p in (b, c)], .015, k)
    for p in (b, c): cyl(p, .036, .085, DARK(), (PI / 2, 0, 0), .008)
    with group(c, (.55, 2.5, 0)):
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
    """Wireless mouse: white, two buttons with a wide dark split, a dark scroll wheel, a darker band round its side."""
    with group((0, 0, 0), (.45, 0, 0)):
        k = mat('#23262D', .5, 0, 0); band = mat('#5E6878', .45, 0, 0); L, W, H = .175, .115, .10
        rim = lambda a: ((W * (1 + .07 * math.sin(a) ** 2)) * math.sin(a), -L * math.cos(a))
        def shell(a, e, s=1.0, z=.0): x, y = rim(a); q = math.cos(e) ** .8; return x * q * s, y * q * s, H * s * math.sin(e) + .04 + z
        patch(lambda u, v: (lambda p: (p[0] * (1.0 - .06 * abs(v * 2 - 1)), p[1] * (1.0 - .06 * abs(v * 2 - 1)), .002 + .044 * v))(rim(2 * PI * u)), 56, 6, band, .008)
        patch(lambda u, v: shell(2 * PI * u, PI / 2 * v * .999), 56, 16, band, .004)                                   # darker core: the band round the side and the gaps
        surf = lambda x, y, e=.0: (x, y, .040 + e + H * max(0, 1 - ((x / (W * 1.07)) ** 2 + (y / L) ** 2)) ** .5)
        half = lambda y: W * 1.07 * math.sqrt(max(0, 1 - (y / L) ** 2)); w = mat('#FFFFFF', .35, .01, 0)
        patch(lambda u, v: (lambda y: surf(half(y) * (u * 2 - 1) * .90, y, .006))(-L * .95 + (L * .95 + .018) * v), 28, 22, w, .010)       # palm rest
        for q in (-1, 1): patch(lambda u, v, q=q: (lambda y: surf(q * (.011 + (half(y) * .90 - .011) * u), y, .006))(.036 + (L * .93 - .036) * v), 16, 16, w, .010)
        with group(surf(0, .098, .008), (-.45, 0, 0)): cyl((0, 0, 0), .040, .036, k, (0, PI / 2, 0), .008); [box((0, .040 * math.sin(a), .040 * math.cos(a)), (.030, .007, .006), mat('#7C8696', .5, 0, 0), 0, (-a, 0, 0)) for a in (-.8, -.4, 0, .4, .8)]


def glass():
    """Clear glass in front of something: see-through, whiter towards its outline, with sharp highlights."""
    m = bpy.data.materials.get('jugglass')
    if m: return m
    m = bpy.data.materials.new('jugglass'); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; n.clear(); new = n.new
    t = new('ShaderNodeBsdfTransparent'); t.inputs[0].default_value = (.93, .97, 1, 1); g = new('ShaderNodeBsdfPrincipled'); g.inputs['Base Color'].default_value = hexc('#DDF0F8'); g.inputs['Roughness'].default_value = .08
    f = new('ShaderNodeLayerWeight'); f.inputs[0].default_value = .35; r = new('ShaderNodeMath'); r.operation = 'MULTIPLY_ADD'; r.inputs[1].default_value = .5; r.inputs[2].default_value = .08; l.new(f.outputs['Facing'], r.inputs[0])
    x = new('ShaderNodeMixShader'); l.new(r.outputs[0], x.inputs[0]); l.new(t.outputs[0], x.inputs[1]); l.new(g.outputs[0], x.inputs[2]); o = new('ShaderNodeOutputMaterial'); l.new(x.outputs[0], o.inputs[0]); return m


def coffee_jug():
    """Glass jug of a filter machine: big round belly of clear glass, half full of brown coffee, a bright rim, small black lid and handle, a spout."""
    pr = [(.135, 0), (.178, .035), (.198, .10), (.190, .175), (.158, .245), (.128, .295), (.132, .325)]; k = DARK(); at = lambda z, e=0: curve([(r, q, 0) for r, q in pr], tz(z)).x + e
    def tz(z):                          # parameter of the profile at height z
        lo, hi = 0, 1
        for _ in range(18): mid = (lo + hi) / 2; lo, hi = (mid, hi) if curve([(r, q, 0) for r, q in pr], mid).y < z else (lo, mid)
        return lo
    zs = [i * .32 / 32 for i in range(33)]; top = .13; pale = mat('#F2FAFD', .1, 0, 0, emit=.15); ring = lambda a, b, m: lathe((0, 0, 0), [(at(z), z) for z in zs if a <= z <= b], m)
    cyl((0, 0, .002), at(0) - .012, .004, mat('#5E2F13', .2, 0, 0), bev=0); tor((0, 0, .004), at(0) - .004, .009, pale); ring(0, .0201, mat('#7A3F1A', .12, .05, 0)); ring(.0199, top + .0001, mat('#7A3F1A', .12, .05, 0))
    cyl((0, 0, top - .006), at(top) - .004, .012, mat('#B47A45', .25, .05, 0), bev=0)
    patch(lambda u, v: (lambda z, a: (at(z, -.004) * math.sin(a), at(z, -.004) * math.cos(a), z))(top - .005 + .195 * v, PI * (u - .5) * 1.1), 32, 14, mat('#C6E2EE', .3, 0, 0, emit=.05), .004)      # the far side, seen through the glass
    ring(top - .0001, .3201, glass()); tor((0, 0, .325), .131, .010, pale)
    for a in (-PI / 2 - .12, PI / 2 + .12): tube([(at(z, .001) * math.sin(a), -at(z, .001) * math.cos(a), z) for z in (.14, .17, .20, .23, .26, .29)], .007, pale)        # the bright outline of thick glass
    for a, w, z0, z1 in ((-.62, .13, .04, .24),): patch(lambda u, v: (lambda z, b: (at(z, .003) * math.sin(b), -at(z, .003) * math.cos(b), z))(z0 + (z1 - z0) * v, a + (u - .5) * w * math.sin(PI * (v * .9 + .05))), 6, 14, mat('#FFFFFF', .2, 0, 0, emit=.5), .003)
    cyl((0, 0, .335), .112, .028, k, bev=.012); ball((0, 0, .358), .032, k, (1, 1, .7)); extr([(-.10, .30, 1), (-.165, .335, 1), (-.10, .332, 1)], .075, pale, bev=.010)
    tor((0, 0, .285), at(.285) + .002, .011, k); tube([(.13, 0, .287), (.22, 0, .305), (.285, 0, .265), (.285, 0, .17), (.245, 0, .105), (.195, 0, .09)], .025, k)


def calendar():
    """Wall calendar: spiral binding and a hanger at the top, a snowy landscape above, a month grid below with one day ringed in orange."""
    w, h, top = .44, .60, .585; paper_ = mat('#FFFDF6', .7, .01, .02); rnd = random.Random(2)
    for i in range(3): box((.004 * (1 - i), .012 - i * .010, h / 2 - .006 * i + .006), (w, .008, h - .012), mat(('#C9CDD6', '#E6E4DD', '#FFFDF6')[i], .7, .01, 0), .003)
    y = -.014; W, H, zb = w * .90, .245, .31                               # the picture
    shape = lambda pts, m, d: extr([(x * W / 2, zb + z * H, 1) for x, z in pts], .004, m, (0, y - d, 0), bev=.001); wave = lambda f, d, m: shape([(-1, 0), (1, 0)] + [(1 - i / 10, f(1 - i / 10)) for i in range(21)], m, d)
    box((0, y, zb + H / 2), (W, .004, H), mat('#5E9FE0', .6, .02, 0), 0); ball((.10, y - .003, zb + H * .76), .032, mat('#FFE9A0', .5, 0, 0, emit=.2), (1, .12, 1))
    shape([(-.95, .2), (-.42, .86), (.02, .3)], mat('#A9C8EA', .7, 0, 0), .004); shape([(-.59, .65), (-.42, .86), (-.27, .67), (-.36, .60), (-.45, .67)], mat('#FFFFFF', .7, 0, 0), .007)
    wave(lambda x: .40 + .10 * math.sin(x * 2.6 + .6), .009, mat('#DDEBFA', .7, 0, 0)); wave(lambda x: .22 + .08 * math.sin(x * 3 + 3), .013, mat('#FFFFFF', .7, 0, 0))
    for x, z, k in ((-.62, .22, 1.0), (-.34, .17, .72), (.62, .27, .85)):
        for j, (b, q) in enumerate(((0, .052), (.030, .042), (.058, .030))): extr([(-q * k, b * k, 1), (q * k, b * k, 1), (0, (b + .048) * k, 1)], .004, mat('#23694A', .6, .03, 0), (x * W / 2, y - .017 - .001 * j, zb + z * H), bev=.001)
    cw, ch = W / 7, .050; cell, we = mat('#AEB9CA', .6, 0, 0), mat('#7FA6DE', .6, 0, 0)                    # the month: five rows of day boxes under a blue bar
    box((0, y, .278), (W, .004, .024), mat('#3E78F2', .5, 0, 0), 0)
    for r in range(5):
        for i in range(7):
            if (r == 0 and i < 2) or (r == 4 and i > 4): continue
            box(((i - 3) * cw, y, .236 - r * ch), (cw * .70, .004, ch * .66), we if i > 4 else cell, .001)
    tor(((3 - 3) * cw + cw, y - .008, .236 - 3 * ch), .038, .0085, mat(ORANGE, .5, 0, 0), (PI / 2, 0, 0))
    k = mat('#3A3F49', .35, 0, 0)
    for i in range(11): x = (i - 5) * w * .088; cyl((x, y - .001, h - .034), .009, .006, k, (PI / 2, 0, 0), 0); tor((x, -.002, h - .012), .026, .0065, k, (0, PI / 2, 0))
    tube([(-.075, 0, h + .012), (-.045, 0, h + .022), (0, 0, h + .062), (.045, 0, h + .022), (.075, 0, h + .012)], .007, k)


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
    """A flat, wide pile of A4 sheets, a little fanned so that corners stick out, held by a narrow blue paper band round its middle."""
    rnd = random.Random(3); w = PAPER(); e = mat('#8F97A6', .9, 0, 0); W, D, H = .58, .42, .135; n = 9; b = mat('#3E78F2', .55, .04, .04, 20)
    box((0, 0, H / 2), (W - .012, D - .012, H - .006), e, 0)
    fan = {1: -5, 3: 4, 4: -3, 5: 8, 6: -4, 7: -9}
    for i in range(n): box((rnd.uniform(-.004, .004), rnd.uniform(-.003, .003), .006 + i * H / n), (W, D, H / n * .62), w, .0015, (0, 0, math.radians(fan.get(i, rnd.uniform(-.6, .6)))))
    box((0, 0, H + .001), (W, D, .005), w, .001, (0, 0, math.radians(1.2)))
    y, t = D / 2 + .012, .007
    box((0, 0, H + .008), (.062, 2 * y, t), b, .002); [box((0, q * y, H / 2 + .004), (.062, t, H + .012), b, .002) for q in (-1, 1)]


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
    """White paper: thin, faint blue writing lines where the UV's v is whole, one red margin line at u = 0."""
    m = bpy.data.materials.get('ruled')
    if m: return m
    m = bpy.data.materials.new('ruled'); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; b = next(x for x in n if x.type == 'BSDF_PRINCIPLED'); b.inputs['Roughness'].default_value = .85
    def mth(op, a, v=None, z=None):
        q = n.new('ShaderNodeMath'); q.operation = op; l.new(a, q.inputs[0])
        for k, x in ((1, v), (2, z)):
            if x is not None: q.inputs[k].default_value = x
        return q.outputs[0]
    uv = n.new('ShaderNodeUVMap'); x = n.new('ShaderNodeSeparateXYZ'); l.new(uv.outputs[0], x.inputs[0]); line = mth('LESS_THAN', mth('FRACT', x.outputs[1]), .13); red = mth('LESS_THAN', mth('ABSOLUTE', x.outputs[0]), .085)
    def mix(f, a, c):
        q = n.new('ShaderNodeMix'); q.data_type = 'RGBA'; l.new(f, q.inputs['Factor']);
        A, B = [i for i in q.inputs if i.type == 'RGBA']; B.default_value = hexc(c)
        if isinstance(a, str): A.default_value = hexc(a)
        else: l.new(a, A)
        return [o for o in q.outputs if o.type == 'RGBA'][0]
    l.new(mix(red, mix(line, '#FFFFFF', '#86A9EE'), '#EE5A50'), b.inputs['Base Color']); return m


def paper_crumple():
    """A sheet of ruled paper crumpled into a ball: big sharp facets with hard creases; one torn corner of it sticks out flat, its lines still straight."""
    import bmesh
    rnd = random.Random(3); R = .165; jit = lambda k: rnd.uniform(-k, k); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=4, radius=1); L = bm.loops.layers.uv.new('UVMap'); cells = []
    for i in range(24):                 # every cell is one flat facet: its plane is tilted, so that neighbours meet in steps and creases
        b, a = math.acos(1 - 2 * (i + .5) / 24), i * 2.39996 + jit(.5); p = Vector((math.sin(b) * math.cos(a), math.sin(b) * math.sin(a), math.cos(b))); cells.append((p, (p + Vector((jit(.42), jit(.42), jit(.42)))).normalized(), rnd.uniform(.80, 1.02), jit(.38), jit(.5)))
    near = lambda d: min(cells, key=lambda c: (d - c[0]).length)
    uv = {}
    for f in bm.faces:
        c = near(f.calc_center_median().normalized())
        for lo in f.loops: d = lo.vert.co.normalized(); uv[lo] = ((d.x + .35) * 2.6 + d.z * c[3], (d.z * math.cos(c[3]) - d.x * math.sin(c[3])) * 3.0 + c[4])
    for f in bm.faces:
        for lo in f.loops: lo[L].uv = uv[lo]
    for v in bm.verts: d = v.co.normalized(); c = near(d); v.co = d * max(.66, min(1.2, c[2] * c[0].dot(c[1]) / max(.3, d.dot(c[1])))) * R + Vector((0, 0, R))
    me = bpy.data.meshes.new('crumple'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('crumple', me); bpy.context.collection.objects.link(o); fin(o, ruled(), False)
    tear = [(-.10, -.10), (.075, -.09), (.062, -.06), (.082, -.03), (.064, .0), (.084, .03), (.07, .06), (.08, .085), (-.06, .095)]      # the flat corner: straight edge above, torn at the right
    me = bpy.data.meshes.new('corner'); me.from_pydata([(x, 0, z) for x, z in tear], [], [tuple(range(len(tear)))]); u = me.uv_layers.new(name='UVMap')
    for lo in me.loops: x, z = tear[lo.vertex_index]; u.data[lo.index].uv = ((x + 9) * 16, (z + .1) * 21)
    o = bpy.data.objects.new('corner', me); bpy.context.collection.objects.link(o); o.location = (.085, -.135, .235); o.rotation_euler = (-.4, -.45, .25); k = o.modifiers.new('s', 'SOLIDIFY'); k.thickness = .006; fin(o, ruled(), False)


MODELS = {**{f'binder-{k}': (lambda k=k: binder(k)) for k in ('dots', 'slash', 'checks')}, **{f'mug-{k}': (lambda k=k: mug(k)) for k in ('flake', 'fir', 'waves')},
          **{f'hat-{k}': (lambda k=k: hat(k)) for k in ('bands', 'hearts', 'diamonds')},
          'cactus': cactus, 'desk-lamp': desk_lamp, 'keyboard': keyboard, 'mouse': mouse, 'coffee-jug': coffee_jug, 'calendar': calendar, 'wall-clock': wall_clock,
          'headphones': headphones, 'paper-ream': paper_ream, 'umbrella': umbrella, 'banana-peel': banana_peel, 'apple-core': apple_core, 'crushed-can': crushed_can, 'paper-crumple': paper_crumple, 'gift-final': gift_final}
def at_scale(fn, like):
    """A separate model for the loose pose, baked at the scale of `like` in its box: it may stick out of the box."""
    def f(): fn()
    f.like = like; return f


LOOSE_MODELS = {**{f'binder-{k}': at_scale(lambda k=k, s=s: binder_flat(k, s), MODELS[f'binder-{k}']) for k, s in (('dots', -1), ('slash', -1), ('checks', 1))}, 'cactus': at_scale(cactus_tipped, cactus)}      # on their back, the cover up; side: the spine away from the viewer
# how a thing lies: pitch tips its top towards the camera (30 = as in the upright view), 'stand' = on its own base
POSE = {'gift-final': dict(pose='stand'), **{f'mug-{k}': dict(pitch=30) for k in ('flake', 'fir', 'waves')}, **{f'binder-{k}': dict(pitch=0) for k in ('dots', 'slash', 'checks')}, **{f'hat-{k}': dict(pitch=26) for k in ('bands', 'hearts', 'diamonds')},
        'keyboard': dict(pitch=62), 'mouse': dict(pitch=62), 'paper-ream': dict(pitch=86), 'cactus': dict(pitch=14), 'banana-peel': dict(pitch=34), 'crushed-can': dict(pitch=46), 'coffee-jug': dict(pitch=32), 'apple-core': dict(pitch=8), 'desk-lamp': dict(pitch=22)}
SHADOW = ('desk-lamp', 'keyboard', 'mouse', 'coffee-jug', 'cactus', 'paper-ream', 'gift-final')      # stand on a table top, a sill or the floor
# hang or stand close to a wall behind them: shadow to the right, down, blur, strength (and how far it may reach past the box)
SOFT = {**{f'hat-{k}': (2.8, 4, 3, .6) for k in ('bands', 'hearts', 'diamonds')}, **{f'mug-{k}': (2.4, 3.2, 2.4, .6) for k in ('flake', 'fir', 'waves')},
        **{f'binder-{k}': (3.4, .8, 1.8, .7, 6) for k in ('dots', 'slash', 'checks')}, 'wall-clock': (2.6, 3.8, 2.8, .6), 'calendar': (2.6, 3.4, 2.6, .6)}
FACING = {'wall-clock'}      # upright, these face the camera squarely instead of the room, so that a round thing is round
INSET, LOW = {}, set()
TURN = {'cactus': (104, 98)}      # start and easy start: lies on its side, whatever the angle in targets.json
