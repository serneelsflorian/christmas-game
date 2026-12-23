"""Item models of the kids' bedroom. Each stands on z = 0 at the origin and faces -y; scene_items.py bakes them into their boxes of
targets.json. Motifs, plush toys and ornaments: motifs.py, shared with the cues in the room. The big present is the living room's."""
import importlib.util, math, os, random, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import motifs as mo
from motifs import BERRY, BLUE, CREAM, GOLD, GREEN, PAIRS, RED
import bpy
from mathutils import Vector
from lib import GLD, ball, box, cyl, extr, fin, gold, group, hexc, lathe, mat, tor, tube, wood, woodv, wool
import lib
from patterns import gift_model, patch, star_emblem
def _load(name, path): s = importlib.util.spec_from_file_location(name, os.path.join(HERE, path)); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m
_lr = _load('living_room_items', '../living-room/items.py'); teddy = _lr.teddy
PI = math.pi
PAGE = lambda: mat('#FFF3D6', .9, .06, .1, 60)


def curve(pts, t):
    """Smooth path through pts, t in 0..1."""
    q = t * (len(pts) - 1); i = max(0, min(int(q), len(pts) - 2)); f = q - i; g = lambda j: Vector(pts[max(0, min(len(pts) - 1, j))]); a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
    return .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3)


def gift_final(): gift_model(.72, .46, .40, lib.RED, GLD)


# ---------- books
def book(kind, H):
    """Standing on the shelf, its rounded spine to the front with ridges and the label plate on it, cream pages in view on top. H: height for its box."""
    w, d = .235, .26; m = mat(PAIRS[kind][0], .5, .06, .08, 40); t = .036; sp = lambda u, z, e=0: ((u - .5) * w * .95, -d / 2 - .036 * math.cos((u - .5) * PI) + .012 - e, z)
    for s in (-1, 1): box((s * (w / 2 - t / 2), 0, H / 2), (t, d, H), m, .014)
    patch(lambda u, v: sp(u, v * H * .985 + H * .0075), 14, 1, m, .035); box((0, .012, H / 2 - .004), (w - t * 1.7, d - .03, H - .03), PAGE(), .006); [box((i * w * .13, .012, H - .0185), (.007, d - .035, .012), mat('#C9AD7F', .9, 0, 0), 0) for i in (-2, -1, 0, 1, 2)]
    for z in (.045, .955): patch(lambda u, v, z=z: sp(u, H * z + (v - .5) * .022, .018), 14, 1, gold(), .016)
    with group((0, -d / 2 - .040, H / 2)): mo.book_label(kind, w * .84, H * .76)


def book_flat(kind, H, up=1, W=.33, T=.092):
    """Lying on its back, as if seen a little from the open side: rounded spine with ridges on the left, the label as a small plate on the cover, the thick
    cream page block in view on the right and at the top (up = 1) or bottom (-1), the cover a little open, a ribbon sticking out from between the pages."""
    m = mat(PAIRS[kind][0], .5, .06, .08, 40); d = mat({'dots': '#84201E', 'bands': '#1D5C3E', 'stars': '#2C5F94'}[kind], .5, .06, .08, 40); pg, ln = PAGE(), mat('#B99B6C', .9, 0, 0); K, Z = .72, .55; g = gold()
    at = lambda q: (K * (q + T), up * Z * (q + T))                          # a layer at depth q (-T: the front cover) slides away from the viewer
    def slab(q, th, x0, x1, inset, mt, bev=.002): x, z = at(q); box(((x0 + x1) / 2 + x, q, H / 2 + z), (x1 - x0, th, H - 2 * inset), mt, bev)
    slab(-.009, .018, -W / 2, W / 2, 0, m, .005); n = 9; q0, q1 = -T + .028, -.018; dq = (q1 - q0) / n
    for i in range(n): slab(q0 + dq * (i + .5), dq * 1.02, -W / 2 + .01, W / 2 - .014, .012, ln if i % 3 == 1 else pg, .0005)
    x, z = at(-.009); R = T * .56                                           # the spine: a half round, slanting like the layers
    def spine(u, v, e=0): a = PI * u; q = -T / 2 - T / 2 * math.cos(a); o = at(q); return -W / 2 + o[0] - (R * .62 + e) * math.sin(a), q - e * math.cos(a) * .6, H * v + o[1]
    patch(spine, 20, 1, d, .012)
    for v0 in (.10, .30, .70, .90): patch(lambda u, v: spine(u, v0 + (v - .5) * .045, .012), 20, 1, g if v0 in (.10, .90) else d, .012)
    e = 1 if up == 1 else 0; p = Vector((W * .02 + at(-T * .55)[0], -T * .55, H * e + at(-T * .55)[1]))      # the ribbon
    rb = mat('#F2B632' if kind != 'bands' else '#D9302B', .4, .03, 0)
    def rib(u, v): c = v * (1 - .28 * (1 - abs(u * 2 - 1)) * (v > .9)); return p + Vector(((u - .5) * .038 + .020 * math.sin(c * 3), -.030 - .02 * c, up * (.135 * c - .02)))
    patch(rib, 4, 14, rb, .005)
    with group((-W / 2, -T, 0), (0, 0, -.11)):                              # the front cover, a little open
        box((W / 2 + .004, 0, H / 2), (W + .008, .018, H), m, .006); box((.034, -.010, H / 2), (.010, .006, H), d, .002)
        with group((W / 2 + .022, -.024, H / 2)): mo.book_label(kind, W * .56, H * .62, .014)


# ---------- things of the child
def gown(spread=0):
    """Warm dressing gown on its loop: a broad cream shawl collar crossing in a V over a dark lining, a belt with one bow, cream cuffs. spread: how far the sleeves swing out."""
    with group((0, 0, 0)) as g: _gown(spread)
    g.scale = (.86, .95, 1.16 if not spread else 1.08)


def _gown(spread):
    f, c, d = wool('#3B9A84'), wool('#FFF3DC'), wool('#1F5C50'); H = 1.02
    prof = [(0.0, .225), (.25, .205), (.55, .165), (.64, .150), (.80, .172), (.92, .150), (1.0, .062)]; half = lambda v: curve([(a, b, 0) for a, b in prof], _at(prof, v)).y
    def body(u, v): a = (u - .5) * PI; fold = .014 * math.sin(u * 26) * max(0, .62 - v) * 1.6; return half(v) * math.sin(a), -(.085 + .03 * (1 - v)) * math.cos(a) - fold, H * v * .96
    patch(body, 60, 40, f, .020); patch(lambda u, v: (half(v) * .97 * (u * 2 - 1), .01, H * v * .96), 8, 24, d, .01)
    for s in (-1, 1):
        q = [(s * .125, -.01, .905), (s * (.200 + .03 * spread), -.02, .80), (s * (.228 + .10 * spread), -.04, .64), (s * (.236 + .17 * spread), -.055, .49)]
        def sl(u, v, e=0): p = curve(q, v); a = 2 * PI * u; r = .062 + .014 * v + e; return p.x + r * math.cos(a), p.y + r * .85 * math.sin(a), p.z + r * (.25 + .30 * spread) * math.cos(a) * s
        patch(sl, 24, 16, f, .010); patch(lambda u, v: sl(u, .84 + .18 * v, .010), 24, 3, c, .014)
    extr([(-.070, .985, 1), (.070, .985, 1), (.095, .90, 1), (.0, .655, 1), (-.095, .90, 1)], .020, d, (0, -.104, 0), bev=.004)      # the lining in the V
    for s, y in ((1, -.122), (-1, -.134)):                                  # the collar, left over right
        k = [(s * .055, y + .055, 1.000), (s * .108, y + .012, .905), (s * .068, y, .785), (-s * .012, y, .635)]
        patch(lambda u, v: curve(k, v) + Vector(((u - .5) * (.052 + .030 * math.sin(PI * min(1, v * 1.1))), -.012 * math.sin(u * PI), 0)), 6, 24, c, .022)
    tube([(.012, -.126, .58), (.010, -.120, .30), (.008, -.120, .02)], .007, d)
    patch(lambda u, v: (lambda a: (.166 * math.sin(a), -.118 * math.cos(a) - .016, .570 + .060 * v))((u - .5) * PI * 1.02), 30, 3, c, .020)
    for s in (-1, 1):                                                       # one bow, two ends
        patch(lambda u, v: (lambda t: (s * (.010 + .100 * math.sin(PI * u) ** .8), -.150 - .030 * math.cos(2 * PI * u) * .5, .605 + (.034 * math.sin(2 * PI * u)) + (v - .5) * .022 + .010 * math.sin(PI * u)))(0), 24, 3, c, .014)
        patch(lambda u, v: (s * (.012 + .058 * v) + (u - .5) * .036, -.146 - .006 * math.sin(v * 5), .590 - .20 * v), 4, 10, c, .014)
    ball((0, -.160, .602), .024, c, (1, .8, 1.1)); box((.110, -.108, .33), (.100, .016, .110), d, .012); box((.110, -.114, .378), (.108, .018, .024), c, .008); tor((0, .0, 1.022), .036, .012, c, (PI / 2, 0, 0))


def _at(prof, v):
    lo, hi = 0, 1
    for _ in range(18): mid = (lo + hi) / 2; lo, hi = (mid, hi) if curve([(a, b, 0) for a, b in prof], mid).x < v else (lo, mid)
    return lo


def stocking():
    """Red wool stocking, broad cream cuff, cream heel and toe, a loop."""
    m, w = wool('#A02C2A'), wool('#FFF3DC')
    extr([(-.100, .56, 1), (.085, .56, 1), (.092, .29), (.175, .195), (.215, .085), (.13, .012), (-.045, .020), (-.112, .13)], .15, m, bev=.055); box((-.008, 0, .625), (.285, .20, .145), w, .055)
    extr([(.155, .215, 1), (.200, .175), (.226, .085), (.165, .014), (.130, .010, 1), (.128, .10)], .166, w, bev=.055); extr([(-.114, .165, 1), (-.070, .125), (-.036, .060), (-.034, .014, 1), (-.070, .022), (-.122, .10)], .166, w, bev=.055)
    for z in (.485, .435): box((-.006, 0, z), (.200, .160, .020), w, .009)
    tor((-.095, 0, .745), .042, .013, w, (PI / 2, 0, 0))


def slipper(m, d, w):
    """One slipper, toe to the right: sole, a high soft toe cap, a fluffy cream rim round the dark opening, a pompom."""
    mo.sole(d, .42, .165, .034); L = .42
    def cap(u, v): x = -.02 + .235 * v; a = (u - .5) * PI; r = .078 * math.sqrt(max(0, 1 - max(0, (v - .25) / .77) ** 2.6)); return x, r * math.sin(a), .030 + .122 * (1 - .55 * v ** 1.6) * math.cos(a) ** .8 * (1 if v < .97 else .6)
    patch(cap, 24, 18, m, .016); ball((.150, 0, .055), .070, m, (.95, 1.0, .80))
    def back(u, v): a = PI / 2 + PI * u; return -.085 + .115 * math.cos(a), .072 * math.sin(a), .030 + .075 * v
    patch(back, 24, 3, m, .016); [patch(lambda u, v: (-.09 + .08 * u, s * .074, .030 + (.075 + .03 * u) * v), 4, 3, m, .016) for s in (-1, 1)]
    ball((-.08, 0, .042), .066, mat('#7D3B32', .9, .05, .1), (1.4, 1, .12)); rim = [(-.02, -.082, .105), (-.09, -.078, .112), (-.175, -.052, .112), (-.205, 0, .112), (-.175, .052, .112), (-.09, .078, .112), (-.02, .082, .105), (.012, .050, .158), (.020, 0, .172), (.012, -.050, .158)]
    tube(rim, .027, w, True); ball((.085, 0, .165), .043, w)


def slippers():
    """The pair side by side, toes right."""
    m, d, w = wool('#4C86C6'), mat('#2B4A78', .8, .05, .1), wool('#FFF6E8')
    for x, y in mo.SOLES:
        with group((x, y, 0)): slipper(m, d, w)


def engine():
    """Painted wooden toy engine, seen from its side, chimney in front on the left: green boiler with yellow bands, red cab roof and wheels, a brass hook behind."""
    g, y, r, k, w = mat('#2E8B5E', .35, .04, .03), mat('#F6BE3E', .35, .04, .02), mat('#CF342C', .35, .04, .02), mat('#3A3340', .4, .04, .02), mat('#FFF1D6', .5, .03, .02); q = PI / 2
    box((.005, 0, .125), (.60, .20, .055), k, .014); cyl((-.085, 0, .245), .098, .36, g, (0, q, 0), .020)
    for x in (-.215, -.095, .020): cyl((x, 0, .245), .1015, .024, y, (0, q, 0), .004)
    cyl((-.275, 0, .245), .070, .02, y, (0, q, 0), .006); cyl((-.200, 0, .385), .036, .11, k, bev=.006); cyl((-.200, 0, .455), .046, .055, k, bev=.010, r2=.064); ball((-.055, 0, .350), .044, y, (1, 1, .9))
    box((.185, 0, .195), (.205, .21, .11), g, .012); [box((x, 0, .335), (.030, .21, .19), g, .008) for x in (.098, .272)]; box((.185, .09, .335), (.18, .02, .19), g, .004); box((.185, -.0, .335), (.15, .17, .19), mat('#5A2E22', .9, 0, 0), 0) if 0 else box((.185, .075, .33), (.15, .01, .17), w, 0); box((.185, 0, .445), (.265, .265, .040), r, .016)
    box((.185, -.106, .19), (.13, .010, .05), y, .004)
    for x, R in ((-.215, .062), (-.075, .062), (.175, .088)):
        for s in (-1, 1): cyl((x, s * .118, R), R, .038, r, (q, 0, 0), .010); cyl((x, s * .142, R), R * .55, .012, y, (q, 0, 0), .003); cyl((x, s * .150, R), R * .20, .012, k, (q, 0, 0), .003)
    extr([(-.335, .03, 1), (-.285, .03, 1), (-.285, .135, 1), (-.300, .135, 1)], .19, r, bev=.006); tube([(.305, 0, .125), (.345, 0, .125), (.362, 0, .150), (.352, 0, .172)], .013, gold())


def nightlight(plug=False, lit=False):
    """Night light: a big cream plug-in base, on it a fat glowing moon with a small star. plug: its two metal pins stick out below, for when it lies about. lit: only what shines, for the lit picture."""
    m = mat('#FFBE1E', .4, .03, 0, emit=.12, sss=.1) if not lit else mat('#FFB01C', .4, 0, 0, emit=.8); b = mat('#FFFAF0', .3, .02, 0); a = lambda t: (math.cos(t), math.sin(t)); R, dx, dz = .165, .076, .032; c = .335
    ts = [math.radians(62 + i * 262 / 24) for i in range(25)]; p = [(R * a(t)[0], c + R * a(t)[1], 1) for t in ts]; e0, e1 = Vector((p[0][0] - dx, p[0][1] - c - dz)), Vector((p[-1][0] - dx, p[-1][1] - c - dz)); a0, a1 = math.atan2(e1.y, e1.x) % (2 * PI), math.atan2(e0.y, e0.x) % (2 * PI)
    q0, q1 = e1.length, e0.length; p += [(dx + (q0 + (q1 - q0) * i / 20) * math.cos(a0 + (a1 - a0) * i / 20), c + dz + (q0 + (q1 - q0) * i / 20) * math.sin(a0 + (a1 - a0) * i / 20), 1) for i in range(1, 20)]
    with group((0, 0, c), (0, -.42, 0)): extr([(q[0], q[1] - c, *q[2:]) for q in p], .080, m, (0, -.03, 0), bev=.015); star_emblem(.054, m, (.084, -.035, .027), .045)          # leaning back, so that its two horns end in points and not in one upright line
    if lit: return
    tube([(.066, -.02, .37), (.066, -.02, .26), (.05, -.02, .16)], .009, b); box((0, .0, .095), (.270, .140, .180), b, .040); box((0, -.069, .085), (.120, .010, .070), mat('#D9CDB8', .5, 0, 0), .004)
    if plug: [box((s * .062, .0, -.055), (.036, .022, .150), mat('#EDF1F5', .2, 0, 0, metal=.5), .008) for s in (-1, 1)]


def letter():
    with group((0, 0, .12 / lib.CA)): mo.envelope(.34, .24 / lib.CA)


def cookies():
    """Blue-rimmed plate with four thick chocolate chip cookies."""
    c, b, k, d = mat('#FFF8EC', .2, .02, 0), mat('#4C86C6', .2, .02, 0), mat('#4A2414', .5, .05, 0), mat('#D9964C', .8, .08, .12, 26)
    with group((0, 0, 0)) as g: lathe((0, 0, 0), [(0, .012), (.13, .010), (.14, 0), (.15, .012), (.235, .046), (.232, .056), (.15, .026), (0, .024)], c); tor((0, 0, .053), .226, .012, b)
    g.scale = (1, .72, 1); rnd = random.Random(5)
    for (x, y, z), t in (((-.098, .015, .055), (.10, -.10, 0)), ((.095, .030, .055), (.12, .14, 1)), ((.0, -.055, .070), (.30, .0, 2)), ((.005, .040, .105), (.42, .05, 3))):
        with group((x, y, z), t):
            lathe((0, 0, 0), [(0, 0), (.080, .002), (.098, .016), (.098, .028), (.078, .044), (0, .050)], d)
            for i in range(8): a = i * 2.39996; r = .030 + .044 * ((i * .618) % 1); ball((r * math.cos(a), r * math.sin(a), .046 - .006 * (r > .06)), .0155, k, (1, 1, .7))


def milk():
    """Clear tumbler, a good half full of milk: a thick clear foot under the white, clear glass above it."""
    R0, R1, H = .108, .132, .37; rad = lambda z: R0 + (R1 - R0) * z / H; w = mat('#FFFFFF', .3, 0, 0, emit=.16, sss=.1); p = mat('#E6F4FB', .1, 0, 0, emit=.12); z0, z1 = .055, .215
    lathe((0, 0, 0), [(0, z0), (rad(z0) - .012, z0), (rad(z0) - .010, z0 + .01), (rad(z1) - .010, z1), (0, z1)], w); tor((0, 0, z1), rad(z1) - .014, .005, mat('#D9DEE6', .3, 0, 0)); lathe((0, 0, 0), [(0, .003), (R0 - .008, .003), (R0, .012), (rad(H), H)], glass())
    tor((0, 0, .012), R0 - .008, .012, p); tor((0, 0, z0 - .008), rad(z0) - .006, .005, p); tor((0, 0, H), R1, .009, p)
    for a in (-PI / 2 - .05, PI / 2 + .05): tube([(rad(z) * math.sin(a), -rad(z) * math.cos(a), z) for z in (.02, .18, H)], .0065, p)
    for u0, wd, za, zb in ((-.85, .20, .08, .34), (-.55, .08, .23, .34)): patch(lambda u, v: (lambda a, z: ((rad(z) + .003) * math.sin(a), -(rad(z) + .003) * math.cos(a), z))(u0 + (u - .5) * wd, za + (zb - za) * v), 4, 8, mat('#FFFFFF', .2, 0, 0, emit=.4), .003)


def glass():
    """Clear glass: see-through, whiter towards its outline."""
    m = bpy.data.materials.get('milkglass')
    if m: return m
    m = bpy.data.materials.new('milkglass'); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; n.clear(); new = n.new
    t = new('ShaderNodeBsdfTransparent'); t.inputs[0].default_value = (.96, .985, 1, 1); g = new('ShaderNodeBsdfPrincipled'); g.inputs['Base Color'].default_value = hexc('#E6F4FA'); g.inputs['Roughness'].default_value = .08
    f = new('ShaderNodeLayerWeight'); f.inputs[0].default_value = .3; r = new('ShaderNodeMath'); r.operation = 'MULTIPLY_ADD'; r.inputs[1].default_value = .55; r.inputs[2].default_value = .03; l.new(f.outputs['Facing'], r.inputs[0])
    x = new('ShaderNodeMixShader'); l.new(r.outputs[0], x.inputs[0]); l.new(t.outputs[0], x.inputs[1]); l.new(g.outputs[0], x.inputs[2]); o = new('ShaderNodeOutputMaterial'); l.new(x.outputs[0], o.inputs[0]); return m


def tree_star():
    """Tree-top star: big faceted gold star with a cone-shaped foot that goes over the tip of the tree."""
    g = mat('#F5BE3A', .25, .02, 0, metal=.35); g2 = mat('#D8951C', .3, .02, 0, metal=.35); R, r = .19, .090; c = .255; pts = [((R if i % 2 == 0 else r) * math.cos(PI / 2 + i * PI / 5), (R if i % 2 == 0 else r) * math.sin(PI / 2 + i * PI / 5)) for i in range(10)]
    for i in range(10):                                                     # every point has a light and a dark side
        a, b = pts[i], pts[(i + 1) % 10]
        for s in (-1, 1):
            me = bpy.data.meshes.new('facet'); me.from_pydata([(0, s * .070, c), (a[0], 0, c + a[1]), (b[0], 0, c + b[1])], [], [(0, 1, 2)]); o = bpy.data.objects.new('facet', me); bpy.context.collection.objects.link(o); fin(o, g if i % 2 else g2, False)
    [tube([(a[0], 0, c + a[1]), (b[0], 0, c + b[1])], .0085, g) for a, b in zip(pts, pts[1:] + pts[:1])]; lathe((0, .005, 0), [(.052, 0), (.054, .012), (.030, .16), (0, .17)], g2); tor((0, .005, .010), .050, .012, g)


# ---------- rubbish for the bin
def paper_ball():
    """A written sheet crumpled into a ball: large flat facets at all angles in white and light greys, one corner of the sheet sticking out with three thick blue lines."""
    import bmesh
    rnd = random.Random(14); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=2, radius=.155); vs = list(bm.verts)
    for v in vs: v.co *= rnd.choice((.84, .96, 1.06, 1.12)); v.co += Vector([rnd.uniform(-.022, .022) for _ in range(3)])
    bmesh.ops.dissolve_limit(bm, angle_limit=.42, verts=bm.verts[:], edges=bm.edges[:]); me = bpy.data.meshes.new('ball'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('ball', me); bpy.context.collection.objects.link(o); o.location = (0, 0, .16)
    for h in ('#FFFFFF', '#DDE1E9', '#B3BAC9'): me.materials.append(mat(h, .85, .02, .02))
    for f in me.polygons: f.material_index = rnd.choice((0, 0, 1, 1, 2)); f.use_smooth = False
    fin(o, None, False); b = mat('#2F6BD0', .8, 0, 0)
    with group((.105, -.105, .255), (-.10, -.40, .10), .80):
        extr([(-.120, -.100, 1), (.030, -.115, 1), (.125, -.080, 1), (.120, .115, 1), (-.060, .105, 1)], .009, mat('#FFFFFF', .85, .02, .02), bev=.002)
        for z, x0, x1 in ((.070, -.040, .095), (.012, -.050, .098), (-.046, -.055, .080)): box(((x0 + x1) / 2, -.007, z), (x1 - x0, .004, .025), b, .002)


def crayon(tilt=.22):
    """One orange wax crayon, snapped in two that still lie end to end in a kink: pale wax on both broken ends, the paper sleeve torn there in teeth; a crisp cone with a flat tip, a black stripe at both ends of the sleeve."""
    c, p, k = mat('#E2660F', .35, .03, .02), mat('#F58A2A', .75, .03, .04), mat('#15171F', .6, 0, 0); R = .052; q = PI / 2
    def rod(x0, x1, mt, e=0): cyl(((x0 + x1) / 2, 0, 0), R + e, x1 - x0, mt, (0, q, 0), .003)
    pale, torn = mat('#FFDDB0', .7, .04, .2, 40), mat('#FFF1DC', .9, 0, 0); rnd = random.Random(3)
    def broken(x, s):                                                       # s: which way the broken end looks
        lathe((x, 0, 0), [(R * .98, 0), (R * .96, .014), (R * .70, .026), (R * .45, .018), (0, .034)], pale, (0, s * q, 0))
        for i in range(11): a = 2 * PI * i / 11; L = rnd.uniform(.004, .017); patch(lambda u, v: (x - s * .012 + s * (.012 + L) * v, (R + .007) * math.cos(a + (u - .5) * .60 * (1 - v)), (R + .007) * math.sin(a + (u - .5) * .60 * (1 - v))), 3, 3, torn, .003)
    with group((0, -.02, .13), (0, tilt, 0)):
        with group((-.012, 0, .006), (0, -.27, 0)):                                # the half with the point, to the left
            rod(-.165, -.032, c); rod(-.150, -.036, p, .005); broken(-.032, 1); rod(-.146, -.128, k, .0065)
            lathe((-.165, 0, 0), [(R, 0), (R * .98, .004), (R * .84, .006), (R * .26, .088), (R * .22, .092), (0, .093)], c, (0, -q, 0))
        with group((.012, 0, .006), (0, .27, 0)):                                 # the blunt half
            rod(.032, .190, c); rod(.036, .165, p, .005); broken(.032, -1); rod(.143, .161, k, .0065)


def wrapper():
    """Empty sweet wrapper, untwisted and flat: a creased sheet of silver foil, its striped outside folded back over the lower half, pinked short ends."""
    a, b, s = mat('#E8478B', .16, .03, 0), mat('#FFF1F6', .18, .02, 0), mat('#E3E8EF', .2, .03, 0, metal=.55); L, W = .46, .27; rnd = random.Random(7); cr = [(rnd.uniform(0, 1), rnd.uniform(-1.2, 1.2), rnd.uniform(.006, .014)) for _ in range(9)]
    def f(u, v, e=0):
        x = (u - .5) * L; z = (v - .5) * W; pin = .017 * (abs(((v * 9) % 1) * 2 - 1) - .5); x += pin * (max(0, u - .93) - max(0, .07 - u)) / .07
        y = -.03 - sum(h * max(0, 1 - abs(u - c - (v - .5) * k * .6) * 14) for c, k, h in cr) - .020 * math.sin(u * 5 + v * 2) - .030 * max(0, v - .75) * 2; return x, y - e, .14 + z * (1 + .05 * math.sin(u * 7)) + .018 * math.sin(u * 4.4)
    o = patch(f, 70, 36, s, .005); [setattr(q, 'use_smooth', False) for q in o.data.polygons]; top = lambda u: .50 + .10 * math.sin(u * 5 + .6) + .03 * math.sin(u * 23)
    n = 9
    for i in range(n):
        def st(u, v): w = min(1, max(0, (i + u) / n + .10 * (v - .5) * (0 if i + u in (0, n) else 1))); t = top(w); return f(w, t * v, .010 + .020 * v ** 3)
        patch(st, 8, 20, (a, b)[i % 2], .005)


def balloon():
    """Old balloon with most of its air gone: still a pear, soft and a bit sagging, wrinkled towards a clear knot with a rolled lip; a long loose string."""
    m = mat('#A046DC', .34, .04, .03, 9); d = mat('#7A2DB4', .4, .03, 0); w = mat('#FFF3DC', .8, 0, 0); A = .165
    def body(u, v):                     # v from the far end (left) to the neck (right), u round it
        e = PI * v; a = 2 * PI * u; x = -A * math.cos(e); r = .128 * math.sin(e) ** .8 * (1 - .30 * v * v) * (1 - .32 * max(0, v - .72) / .28); n = max(0, v - .45) / .55
        r *= 1 + .16 * n ** 1.3 * math.cos(9 * a + 2 * math.sin(3 * v)) + .03 * math.sin(4 * a + 6 * v); x += .055 * n ** 2; z = r * math.sin(a); return x, -.75 * r * math.cos(a), z * (1.0 if z < 0 else .93) - .030 * math.cos(e * .9)
    with group((-.02, -.03, .185)):
        patch(body, 120, 60, m, .004); K = Vector(body(0, 1)) + Vector((.012, 0, 0)); ball(K, .026, d, (1.1, .9, .9)); tor(K + Vector((.020, 0, 0)), .024, .013, m, (0, PI / 2, 0)); lathe(K + Vector((.024, 0, 0)), [(.012, 0), (.022, .010), (.048, .034), (.046, .044), (0, .022)], m, (0, PI / 2, 0))
        tube([K + Vector(q) for q in ((.018, -.03, -.012), (.050, -.03, -.070), (.030, -.03, -.130), (-.040, -.03, -.150), (-.090, -.03, -.110), (-.135, -.03, -.135), (-.200, -.03, -.170), (-.260, -.03, -.130), (-.320, -.03, -.150), (-.360, -.03, -.190))], .0095, w)


def on_side(a):
    """The penguin turned about its own long axis: lying on its back, belly and feet up."""
    with group((0, 0, 0), (0, 0, a)): mo.plush_model('penguin')


BH = {'dots': .50, 'bands': .43, 'stars': .36}
MODELS = {**{f'book-{k}': (lambda k=k: book(k, BH[k])) for k in mo.BOOKS}, **{f'plush-{k}': (lambda k=k: mo.plush_model(k)) for k in mo.PLUSH}, **{f'orn-{k}': (lambda k=k: mo.orn_model(k)) for k in mo.ORNAMENTS},
          'gown': gown, 'nightlight': nightlight, 'letter': letter, 'cookies': cookies, 'milk': milk, 'stocking': stocking, 'teddy': teddy, 'tree-star': tree_star, 'slippers': slippers, 'engine': engine,
          'paper-ball': paper_ball, 'crayon': crayon, 'wrapper': wrapper, 'balloon': balloon, 'gift-final': gift_final}


def at_scale(fn, like, k=1.0):
    """A separate model for the loose pose, baked at k times the scale of `like` in its box: it may stick out of the box."""
    def f():
        with group((0, 0, 0), (0, 0, 0), k): fn()
    f.like = like; return f


LOOSE_MODELS = {'plush-penguin': at_scale(lambda: on_side(-.58), lambda: mo.plush_model('penguin'), 1.14), **{f'book-{k}': at_scale(lambda k=k, up=up: book_flat(k, BH[k], up), lambda k=k: book(k, BH[k]), 1.0) for k, up in (('dots', 1), ('bands', -1), ('stars', -1))}, 'nightlight': at_scale(lambda: nightlight(True), nightlight, 1.12),
                'crayon': at_scale(lambda: crayon(0), crayon, 1.25), 'paper-ball': at_scale(paper_ball, paper_ball, 1.12), 'balloon': at_scale(balloon, balloon, 1.25), 'wrapper': at_scale(wrapper, wrapper, 1.12), 'milk': at_scale(milk, milk, 1.12),
                'orn-bird': at_scale(lambda: mo.orn_model('bird'), lambda: mo.orn_model('bird'), 1.2), 'gown': at_scale(lambda: gown(1), gown, 1.0)}
# how a thing lies. NET: degrees we look down on it (0 = straight at its front, 30 = as in the upright view), whatever its angle on the floor
NET = {**{f'book-{k}': 0 for k in mo.BOOKS}, **{f'plush-{k}': 14 for k in mo.PLUSH}, **{f'orn-{k}': 14 for k in mo.ORNAMENTS}, 'gown': 4, 'nightlight': 12, 'letter': 0, 'cookies': 42, 'milk': 26, 'stocking': 8, 'teddy': 14, 'tree-star': 10, 'slippers': 46, 'engine': 20,
       'paper-ball': 30, 'crayon': 16, 'wrapper': 0, 'balloon': 18}


def pose(id, rot): return dict(pose='stand') if id == 'gift-final' else dict(pitch=NET[id] + 28 * math.cos(math.radians(rot)))


TURN = {'milk': (-34, None), 'orn-cone': (-40, -46), 'book-dots': (152, 146), 'book-bands': (34, None), 'book-stars': (46, None)}      # start and easy start: another angle than targets.json, where that one looks unnatural. Half a turn more or less keeps the hit box
POSE = {}      # see pose()
SHADOW = ('plush-bunny', 'plush-reindeer', 'plush-penguin', 'engine', 'cookies', 'milk', 'slippers', 'teddy', 'gift-final')      # stand on a surface
# hang or sit close in front of something: shadow to the right, down, blur, strength (how far at most to the right). Not the star and the letter: nothing is right behind them
SOFT = {**{f'orn-{k}': (1.6, 2.4, 1.8, .5) for k in mo.ORNAMENTS}, 'gown': (2.6, 3.0, 2.8, .45), 'stocking': (2.4, 3.0, 2.4, .5), 'nightlight': (1.6, 2.2, 1.8, .4), **{f'book-{k}': (1.8, .6, 1.4, .45, 3) for k in mo.BOOKS}}
FLOOR_AT = {'plush-penguin': (20, 1.5)}      # lies right in front of a wall: its shadow is a tight one on the floor only, from this height of its box down; and how far the picture moves down
INSET, LOW, FACING = {}, set(), set()
