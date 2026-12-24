"""Item models of Santa's workshop. Each stands on z = 0 at the origin and faces -y; scene_items.py bakes them into their boxes of
targets.json. Motifs: motifs.py, shared with the cues in the room."""
import math, os, random, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import motifs as mo
from motifs import CREAM
import bmesh, bpy
from mathutils import Vector
from lib import ball, box, cyl, extr, fin, gold, group, hexc, lathe, mat, tor, tube, wood, woodv, wool
import lib
from patterns import big_bow, patch, star_emblem
PI = math.pi
STEEL = lambda: mat('#C3CCD6', .26, .02, 0, metal=.45)
IRON = lambda: mat('#59667A', .34, .03, 0, metal=.35)
BRASS = lambda: mat('#F0B32E', .24, .02, 0, metal=.45)


def curve(pts, t):
    """Smooth path through pts, t in 0..1."""
    q = t * (len(pts) - 1); i = max(0, min(int(q), len(pts) - 2)); f = q - i; g = lambda j: Vector(pts[max(0, min(len(pts) - 1, j))]); a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
    return .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3)


def wrapped(fn, R, step=.018, Ry=None):
    """Bends the flat things fn() builds (faces -y, centred on x = 0) round an upright cylinder of radius R at the origin. Ry: laid on an oval one instead, R wide and Ry deep."""
    before = set(bpy.data.objects); old = lib.PARENT[0]; lib.PARENT[0] = None; fn(); lib.PARENT[0] = old; bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); new = [o for o in bpy.data.objects if o not in before]; out = []
    for o in new:
        if o.type not in ('MESH', 'CURVE'): continue
        e = o.evaluated_get(dg); me = bpy.data.meshes.new_from_object(e); mw = e.matrix_world.copy(); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.triangulate(bm, faces=bm.faces[:]); bmesh.ops.transform(bm, matrix=mw, verts=bm.verts)
        for _ in range(5):
            long = [q for q in bm.edges if abs(q.verts[0].co.x - q.verts[1].co.x) > step]
            if not long: break
            bmesh.ops.subdivide_edges(bm, edges=long, cuts=1); bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
        for v in bm.verts if Ry else (): v.co.y -= Ry * math.sqrt(max(.01, 1 - (v.co.x / R) ** 2))
        for v in () if Ry else bm.verts: a = v.co.x / R; r = R - v.co.y; v.co = Vector((r * math.sin(a), -r * math.cos(a), v.co.z))
        bm.to_mesh(me); bm.free(); out.append((me, o.data.materials[0] if o.data.materials else None))
    for o in new: bpy.data.objects.remove(o)
    for me, m in out:
        o = bpy.data.objects.new('wrap', me); bpy.context.collection.objects.link(o)
        if not me.materials and m: me.materials.append(m)
        for p in me.polygons: p.use_smooth = False
        if lib.PARENT[0]: o.parent = lib.PARENT[0]


def welded(o):
    """Closes the seam of a patch() that runs all the way round."""
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-5); bm.to_mesh(o.data); bm.free(); return o


# ---------- look-alikes: paint tins, elf boots, paper rolls, dolls
def tin(kind):
    """Steel paint tin: wire handle up, a pressed lid, paint of its own colour run over the edge; round the body a broad label with the pattern."""
    s, d = STEEL(), IRON(); g, p = mo.COL[kind]; c = mat(g, .16, .02, 0); R, H = .168, .305; W = .290
    cyl((0, 0, H / 2), R, H, s, bev=.006); tor((0, 0, .012), R, .013, s); tor((0, 0, H), R, .016, s); cyl((0, 0, H + .004), R - .012, .012, d, bev=.002); cyl((0, 0, H + .008), R - .045, .016, s, bev=.005)
    lz = .128; lh = .200; cyl((0, 0, lz), R + .004, lh, mat(g, .45, .02, 0), bev=.003)
    for a in (0, 2 * PI / 3, -2 * PI / 3):
        with group((0, 0, lz), (0, 0, a)): wrapped(lambda: mo.motif(kind, W if kind == 'zigzag' else W * .9, lh * (1.2 if kind == 'zigzag' else .98), y=-.008, t=.012), R)
    patch(lambda u, v: ((R * (.35 + .75 * v)) * math.sin(-.95 + 1.9 * u), -(R * (.35 + .75 * v)) * math.cos(-.95 + 1.9 * u), H + .021 - .006 * v), 24, 8, c, .012)                   # wet paint over the lid's edge
    for a, l, r in ((-.90, .070, .019), (-.60, .042, .018), (-.28, .022, .017), (.04, .030, .019), (.36, .022, .017), (.66, .078, .021), (.92, .044, .017)): x, y = (R + .012) * math.sin(a), -(R + .012) * math.cos(a); tube([(x, y, H + .012), (x, y, H - l)], r, c); ball((x, y, H - l), r * 1.12, c)
    tube([(-R - .010, 0, H - .035), (-R - .012, .012, H + .030), (-R * .66, .018, H + .088), (0, .02, H + .110), (R * .66, .018, H + .088), (R + .012, .012, H + .030), (R + .010, 0, H - .035)], .0100, d)
    cyl((0, .02, H + .109), .021, .110, wood('#C98544'), (0, PI / 2, 0), .006)
    for x in (-1, 1): ball((x * (R + .010), 0, H - .040), .024, s, (.6, 1, 1))


def boot(kind):
    """Elf boot from its side: an oval shaft with the pattern on it, a thick fluffy fur cuff round a dark soft opening, a round toe curling up with a big bell, a flat sole."""
    g, p = mo.COL[kind]; m, c = mat(g, .70, .04, .12, 50, sheen=.2), mat('#FFFAEE', .95, .03, .5, 45, sheen=.4); k = mat('#4A2A1E', .5, .03, 0); cx = -.040
    shaft = [(.018, -.196, .150, .112), (.060, -.204, .165, .116), (.120, -.200, .150, .116), (.190, -.192, .124, .114), (.280, -.188, .108, .110), (.400, -.190, .110, .108), (.500, -.194, .114, .108)]     # z, left, right, half depth
    def side(u, v): q = v * (len(shaft) - 1); z = curve([(a[0], a[1], a[2]) for a in shaft], v); d = curve([(a[3], 0, 0) for a in shaft], v).x; a = 2 * PI * u; return (z.y + z.z) / 2 + (z.z - z.y) / 2 * math.sin(a), -d * math.cos(a), z.x
    welded(patch(side, 56, 40, m, .008))
    path = [(-.095, .118, .100), (.020, .116, .100), (.120, .112, .096), (.205, .108, .086), (.280, .122, .066), (.328, .172, .048), (.330, .232, .034), (.294, .272, .024), (.250, .268, .017)]      # foot and toe
    for i in range(80): q = curve(path, i / 79); ball((q.x, 0, q.y), q.z, m, (1, .80, 1))
    n = 28; extr([(.022 + .232 * math.cos(2 * PI * i / n) * (1 if math.cos(2 * PI * i / n) > 0 else .98), .108 * math.copysign(abs(math.sin(2 * PI * i / n)) ** .7, math.sin(2 * PI * i / n))) for i in range(n)], .032, k, (0, 0, .016), (-PI / 2, 0, 0), .008)
    with group((cx, 0, .276)): wrapped(lambda: mo.motif(kind, .244 if kind != 'flake' else .226, .224, y=-.003, t=.014), .152, .012, .117)
    rnd = random.Random(7); N = 24; lathe((0, 0, 0), [(1, .36), (1, .49)], mat('#3A2028', .95, .05, .3, 50)).scale = (.142, .096, 1); bpy.context.collection.objects[-1].location.x = cx; cyl((cx, 0, .500), 1, .006, mat('#33202A', .95, .05, .2, 50), bev=0).scale = (.160, .110, 1)
    for j, (z, R, e) in enumerate(((.476, .043, 0), (.514, .040, .5))):
        for i in range(N): a = 2 * PI * (i + e) / N; ball((cx + .174 * math.sin(a), -.124 * math.cos(a), z + rnd.uniform(-.005, .005)), R * rnd.uniform(.94, 1.06), c)
    b = BRASS(); ball((.232, -.050, .232), .050, b); tor((.232, -.050, .232), .050, .006, b); box((.232, -.099, .222), (.050, .012, .010), k, .002)


def roll(kind):
    """Upright roll of wrapping paper: the pattern big and one above the other, the paper wound in a spiral on top round a dark core, its loose end curling off to the right."""
    g, p = mo.COL[kind]; R, H = .112, .640; m = mat(g, .42, .02, 0); w = mat('#F3E8D2', .7, .02, 0); mm = mat(p, .45, .02, 0); q = .150
    cyl((0, 0, H / 2), R, H, m, bev=.002)
    if kind == 'candy':
        n = 5; pitch = H / n * 2; b = pitch * .25
        for j in range(-3, 6):
            f = lambda u, v, j=j: (lambda a, z: (R * 1.012 * math.sin(a), -R * 1.012 * math.cos(a), min(H - .001, max(.001, z))))(-PI + 2 * PI * u, j * pitch / 2 * 1.0 + u * pitch * 1.5 - .20 + (v - .5) * b * .98 * 1.0)
            if any(0 < j * pitch / 2 + u * pitch * 1.5 - .20 < H for u in (0, .5, 1)): patch(f, 64, 2, mm, .004)
    else:
        for i in range(3):
            for a in (0, PI) if kind == 'holly' else (0, 2.09, -2.09):
                with group((0, 0, H * (i + .5) / 3 + (0 if a == 0 else H / 6 if i < 2 else -9 * 0)), (0, 0, a)): wrapped(lambda: mo.motif(kind, q * 1.16, q * 1.16, mm, y=-.004, t=.008), R)
    for r, mt, z in ((R - .004, w, H), (R * .78, mat('#C9B48F', .8, 0, 0), H + .001), (R * .70, w, H + .002), (R * .52, mat('#C9B48F', .8, 0, 0), H + .003), (R * .44, w, H + .004), (R * .30, mat('#3B2A25', .9, 0, 0), H + .005)): cyl((0, 0, z), r, .006, mt, bev=0)
    def flap(u, v, e=0):                                                    # leaves the roll on its right side and curls to the viewer
        a = u * 2.3; r = .062; x = R * .93 + r * math.sin(a) * 1.05; y = -.045 - r * (1 - math.cos(a)); return x, y, .003 + (H - .006) * v
    patch(flap, 20, 8, w, .007)


def doll(size='small'):
    """Nesting doll: raspberry scarf, round face, the seam round its middle, a broad cream apron with one, two or three big flowers for small, medium and large."""
    r, y, c, f = mat('#C22E68', .22, .03, 0), mat('#FFC93C', .3, .02, 0), mat('#FFF3DC', .3, .02, 0), mat('#F9D2B0', .35, 0, 0); k, h, t = mat('#2A1A20', .3, 0, 0), mat('#6E3A1E', .4, 0, 0), mat('#1D8C82', .3, .02, 0)
    prof = [(0, 0), (.120, 0), (.138, .012), (.165, .090), (.172, .160), (.160, .235), (.128, .295), (.118, .325), (.126, .370), (.124, .420), (.098, .470), (.050, .500), (0, .506)]; n = 60; pts = [curve([(a, 0, b) for a, b in prof], i / n) for i in range(n + 1)]
    rad = lambda z: next(a.x + (b.x - a.x) * (z - a.z) / max(1e-6, b.z - a.z) for a, b in zip(pts[8:], pts[9:]) if a.z <= z <= b.z)
    lathe((0, 0, 0), [(max(0, q.x), q.z) for q in pts], r); lathe((0, 0, 0), [(max(0, q.x) * 1.004, q.z) for q in pts if q.z < .150], t); tor((0, 0, .152), .1715, .0075, y)
    ball((0, -.040, .398), .098, f, (1.02, .97, .98))                       # face
    for s in (-1, 1): ball((s * .046, -.078, .458), .054, h, (1.10, .75, .62), (0, s * .62, 0)); ball((s * .037, -.132, .402), .0145, k, (1, .5, 1.25)); ball((s * .058, -.122, .374), .019, mat('#F08C86', .5, 0, 0), (1, .35, .8))
    ball((0, -.136, .362), .015, mat('#D8302B', .3, 0, 0), (1.35, .5, .75))
    for s in (-1, 1): ball((s * .042, -.128, .286), .038, y, (1.25, .55, .80), (0, s * .45, 0))
    ball((0, -.142, .296), .022, y); on = lambda a, z, e: ((rad(z) + e) * math.sin(a), -(rad(z) + e) * math.cos(a), z); Z0, Z1 = .022, .246      # apron: an oval laid on the body
    def apron(u, v, g=1.0, e=.003): b = 2 * PI * u; q = v * g; return on(.92 * q * math.cos(b), (Z0 + Z1) / 2 + (Z1 - Z0) / 2 * q * math.sin(b), e)
    welded(patch(apron, 48, 10, c, .008)); tube([apron(i / 40, 1, 1, .004) for i in range(40)], .0060, y, True)
    for x, z, R in mo.FLOWERS[size]:
        a = math.asin(x / rad(z))
        with group(on(a, z, .010), (math.atan((rad(z + .01) - rad(z - .01)) / .02), 0, a)):
            for i in range(5): b = PI / 2 + i * 2 * PI / 5; ball((R * .72 * math.cos(b), 0, R * .72 * math.sin(b)), R * .47, r, (1, .34, 1))
            ball((0, -.006, 0), R * .36, y, (1, .5, 1))


# ---------- tools and toys
def hammer():
    """Claw hammer, head up: broad face to the left, two bent claws to the right, a pale handle with a blue grip."""
    s, w, b = mat('#8FA0B4', .25, .03, 0, metal=.45), mat('#EBC183', .5, .05, .03), mat('#2F6FB5', .4, .03, .05); z = .520
    extr([(-.030, .0, 1), (.030, .0, 1), (.038, .06), (.031, .20), (.026, .33), (.030, .588, 1), (-.030, .588, 1), (-.026, .33), (-.031, .20), (-.038, .06)], .060, w, bev=.018)
    extr([(-.040, -.004, 1), (.040, -.004, 1), (.047, .06), (.041, .235, 1), (-.041, .235, 1), (-.047, .06)], .078, b, bev=.020)
    box((.004, 0, z), (.110, .088, .100), s, .016); cyl((-.075, 0, z), .038, .070, s, (0, PI / 2, 0), .006); cyl((-.124, 0, z), .062, .056, s, (0, PI / 2, 0), .012)
    for y in (-.024, .024): extr([(.040, z + .046 - .0, 1), (.110, z + .040), (.158, z + .004), (.196, z - .070, 1), (.172, z - .064), (.130, z - .030), (.095, z - .022), (.040, z - .040, 1)], .034, s, (0, y, 0), bev=.008)


def saw():
    """Hand saw: a long bright blade with big teeth below, a red wooden grip with a hole on the left."""
    s, w = mat('#D5DEE8', .22, .02, 0, metal=.40), mat('#C4572C', .4, .10, .05, 12); n = 11; x0, x1 = -.16, .50; bot = lambda x: .040 + .070 * (x - x0) / (x1 - x0)
    extr([(x0, .300, 1), (x1, .200, 1), (x1, bot(x1), 1), (x0, bot(x0), 1)], .022, s, bev=.001)
    for i in range(n): a, b = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n; extr([(a, bot(a) + .004, 1), (b, bot(b) + .004, 1), ((a + b) / 2, bot((a + b) / 2) - .046, 1)], .022, s, bev=.001)      # one by one: a single outline is not filled cleanly
    for y in (-1, 1): tube([(-.05, y * .0125, .250), (.44, y * .0125, .186)], .0050, mat('#8493A6', .3, 0, 0))
    out = [(-.120, .300, 1), (-.200, .318), (-.300, .300), (-.350, .250), (-.330, .205), (-.345, .120), (-.360, .060), (-.310, .018), (-.225, .040), (-.120, .040, 1), (-.090, .110), (-.110, .175), (-.085, .240)]; inn = [(-.215, .245), (-.270, .235), (-.285, .160), (-.275, .095), (-.215, .098), (-.190, .165)]
    o = extr(out, .070, w, bev=.018); sp = o.data.splines.new('BEZIER'); sp.bezier_points.add(len(inn) - 1); sp.use_cyclic_u = True
    for b, p in zip(sp.bezier_points, inn): b.co = (*p, 0); b.handle_left_type = b.handle_right_type = 'AUTO'
    for x, z in ((-.140, .250), (-.140, .090)): ball((x, -.036, z), .0175, BRASS(), (1, .5, 1))


def robot():
    """Tin toy robot: square head with two big lamp eyes and an aerial, dials on its chest, claw hands, broad feet, a big brass key in its side."""
    b, s, d, y, r, e = mat('#35A3A6', .25, .03, 0, metal=.15), STEEL(), mat('#25404F', .4, .02, 0), BRASS(), mat('#E2452F', .3, 0, 0, emit=.05), mat('#FFF0B8', .3, 0, 0, emit=.25)
    for x in (-1, 1):
        box((x * .070, -.018, .032), (.112, .165, .064), d, .018); box((x * .066, 0, .110), (.074, .085, .110), s, .010); [box((x * .066, 0, z), (.086, .097, .014), d, .004) for z in (.088, .120)]
        with group((x * .160, 0, .322), (0, -.12 if x < 0 else PI + .42, 0) if x > 0 else (0, .10, 0)):
            ball((0, 0, 0), .044, s); [cyl((0, 0, -.035 - i * .030), .029, .022, s if i % 2 == 0 else d, bev=.006) for i in range(4)]
            tube([(-.012, 0, -.150), (-.040, -.01, -.180), (-.026, -.02, -.225)], .0140, r); tube([(.012, 0, -.150), (.040, -.01, -.180), (.026, -.02, -.225)], .0140, r)
    box((0, 0, .262), (.262, .170, .200), b, .022); box((0, -.088, .270), (.200, .014, .130), mat('#FFF3DC', .35, .02, 0), .006)
    cyl((-.044, -.098, .278), .042, .012, d, (PI / 2, 0, 0), .003); tube([(-.044, -.107, .278), (-.022, -.107, .300)], .0060, r); [ball((.046, -.096, z), .0185, mt, (1, .5, 1)) for z, mt in ((.306, r), (.264, y), (.226, b))]
    cyl((0, 0, .375), .045, .030, d, bev=.005); box((0, 0, .462), (.232, .165, .152), b, .026)
    for x in (-1, 1): cyl((x * .056, -.086, .482), .043, .024, s, (PI / 2, 0, 0), .006); ball((x * .056, -.094, .482), .034, e, (1, .5, 1)); ball((x * .052, -.112, .480), .0145, d, (1, .5, 1)); cyl((x * .124, 0, .470), .034, .026, r, (0, PI / 2, 0), .006)
    box((0, -.084, .418), (.120, .012, .030), d, .004); [box((x * .024, -.091, .418), (.008, .006, .028), s, .001) for x in (-1, 0, 1)]
    tube([(0, 0, .535), (0, 0, .590)], .0080, s); ball((0, 0, .604), .026, r)
    cyl((.150, 0, .225), .015, .080, y, (0, PI / 2, 0), .002)                # the key: two rings, seen flat
    for z in (-1, 1): tor((.226, -.010, .225 + z * .044), .041, .0170, y, (PI / 2, 0, 0))
    ball((.198, -.005, .225), .024, y)


def drum():
    """Toy drum: red shell with gold rims and cream cords in a zigzag, a pale skin, two sticks crossed on top."""
    r, g, c, w = mat('#CC2F2A', .3, .03, 0), BRASS(), mat('#FFF3DC', .5, .02, 0), mat('#FFFBF0', .55, .02, .02); R, H = .205, .225
    cyl((0, 0, H / 2), R, H, r, bev=.004)
    for z in (.022, H - .010): cyl((0, 0, z), R + .014, .042, g, bev=.012)
    cyl((0, 0, H + .008), R - .004, .012, w, bev=.004); n = 12
    p = [((R + .010) * math.sin(2 * PI * i / n), -(R + .010) * math.cos(2 * PI * i / n), (H - .036) if i % 2 else .048) for i in range(n)]
    for a, b in zip(p, p[1:] + p[:1]): m_ = [((R + .010) * (Vector(a) * (1 - t) + Vector(b) * t).xy.normalized().x, (R + .010) * (Vector(a) * (1 - t) + Vector(b) * t).xy.normalized().y, a[2] + (b[2] - a[2]) * t) for t in (0, .33, .67, 1)]; tube(m_, .0110, c)
    k = wood('#D98F45'); q = mat('#A65F28', .4, .03, 0)
    for s, y in ((-1, 0), (1, 0)):
        a, b = Vector((-s * .150, .100, H + .040 + .016 * (s > 0))), Vector((s * .230, -.120, H + .036 + .016 * (s > 0))); tube([a, b], .0145, k); ball(a, .034, q, (1, 1, .95))


GLASS = {}
def glass():
    """Clear glass: nothing in its middle, pale at its outline."""
    m = bpy.data.materials.get('glass')
    if m: return m
    m = bpy.data.materials.new('glass'); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; n.clear(); t = n.new('ShaderNodeBsdfTransparent'); g = n.new('ShaderNodeBsdfPrincipled'); g.inputs['Base Color'].default_value = hexc('#EAF4FA'); g.inputs['Roughness'].default_value = .08
    f = n.new('ShaderNodeLayerWeight'); f.inputs[0].default_value = .35; r = n.new('ShaderNodeMath'); r.operation = 'MULTIPLY_ADD'; r.inputs[1].default_value = .70; r.inputs[2].default_value = .10; l.new(f.outputs['Facing'], r.inputs[0]); x = n.new('ShaderNodeMixShader'); l.new(r.outputs[0], x.inputs[0]); l.new(t.outputs[0], x.inputs[1]); l.new(g.outputs[0], x.inputs[2]); o = n.new('ShaderNodeOutputMaterial'); l.new(x.outputs[0], o.inputs[0]); return m


def lantern(lit=False):
    """Green storm lantern: round tank, a fat glass globe between two bent tubes, a chimney cap and a high wire handle. lit: only what shines."""
    g, d, s = mat('#1F7A52', .28, .03, 0), IRON(), STEEL(); z0 = .115; back = mat('#FFB22E', .5, 0, 0, emit=.85) if lit else mat('#C9D3D6', .6, .02, 0)
    prof = [(.062, 0), (.092, .035), (.106, .085), (.098, .140), (.070, .185)]
    lathe((0, 0, z0), [(r * .96, z) for r, z in prof], back)                 # what you see in the glass
    f = mat('#FFFBE0', .5, 0, 0, emit=3.0) if lit else mat('#F4EFE2', .6, 0, 0)
    with group((0, -.112, z0 + .020)): lathe((0, 0, 0), [(0, 0), (.022, .010), (.034, .038), (.026, .076), (.010, .112), (0, .130)] if lit else [(0, 0), (.020, 0), (.020, .050), (.012, .056), (0, .056)], f)
    if lit: return
    lathe((0, 0, 0), [(0, 0), (.128, 0), (.138, .012), (.134, .052), (.100, .082), (.070, .092), (.070, .118), (0, .118)], g); tor((0, 0, .030), .137, .007, d); cyl((.112, -.040, .075), .020, .030, s, bev=.004)
    lathe((0, 0, z0), prof, glass()); tor((0, 0, z0 + .004), .068, .010, s); tor((0, 0, z0 + .182), .074, .010, s); [tube([(.111 * math.sin(a) * k, -.111 * math.cos(a), z0 + .085) for a in [q * .25 - 1.5 for q in range(13)]], .0050, d) for k in (1,)]
    lathe((0, 0, z0 + .182), [(.080, 0), (.084, .014), (.062, .040), (.050, .052), (.050, .074), (.074, .080), (.070, .096), (.030, .118), (0, .122)], g)
    for x in (-1, 1): tube([(x * .118, 0, .050), (x * .168, 0, .110), (x * .172, 0, .230), (x * .140, 0, .325), (x * .050, 0, .345)], .0170, g)
    tube([(-.165, .0, .285), (-.150, .01, .420), (-.085, .01, .500), (0, .01, .525), (.085, .01, .500), (.150, .01, .420), (.165, .0, .285)], .0095, d)


def santa_hat():
    """Santa hat: a thick white fur brim, the red cone leaning over to the right with folds, a big fluffy ball at the end."""
    r, w = mat('#CF2B2B', .9, .08, .35, 45, sheen=.5), mat('#FFFDF6', .95, .03, .5, 45, sheen=.4); P_ = [(-.03, .055, .185), (-.030, .160, .165), (-.010, .280, .132), (.050, .375, .100), (.135, .390, .074), (.200, .325, .054), (.225, .240, .038)]
    n = 40; path = [curve(P_, i / n) for i in range(n + 1)]
    def body(u, v):
        t = v * n; i = min(n - 1, int(t)); a, b = path[i], path[i + 1]; q = a + (b - a) * (t - i); d = Vector((b.x - a.x, 0, b.y - a.y)).normalized(); s = Vector((d.z, 0, -d.x)); an = 2 * PI * u; rr = q.z * (1 + .045 * math.sin(v * 24 + 1.2 * math.cos(an)) * min(1, v * 3)); return Vector((q.x, 0, q.y)) + s * rr * math.cos(an) + Vector((0, 1, 0)) * rr * .82 * math.sin(an)
    patch(body, 48, 80, r, .006); rnd = random.Random(4)
    for i in range(26):
        a = 2 * PI * i / 26; ball((-.030 + .186 * math.sin(a), -.155 * math.cos(a), .055 + rnd.uniform(-.006, .006)), .058, w, (1, 1, rnd.uniform(.95, 1.08)))
    c = Vector((.235, -.02, .185)); ball(c, .068, w)
    for i in range(60): b, a = math.acos(1 - 2 * (i + .5) / 60), i * 2.39996; ball(c + Vector((math.sin(b) * math.cos(a), math.sin(b) * math.sin(a), math.cos(b))) * .062, .0195, w)


def bell(c, R, yaw=0):
    b, k = BRASS(), mat('#38200F', .7, 0, 0)
    with group(c, (0, yaw, 0)):
        ball((0, 0, 0), R, b); tor((0, 0, R * .10), R * .99, R * .085, b)
        with group((0, 0, 0), (.06, 0, 0)):
            box((0, -R * .965, -R * .14), (R * 1.15, R * .16, R * .19), k, R * .05)
            for s in (-1, 1): ball((s * R * .56, -R * .82, -R * .14), R * .21, k)


def sleigh_bells():
    """Broad brown leather strap with light stitching, a big red bow and a ring on top, four big round brass bells below one another."""
    l, e, s = mat('#7A3A1E', .55, .08, .10, 30), mat('#F2D7A4', .7, 0, 0), STEEL(); W, H = .140, .640
    extr([(-W / 2, H, 1), (W / 2, H, 1), (W / 2, .060, 1), (W * .28, .0, 1), (-W * .28, .0, 1), (-W / 2, .060, 1)], .034, l, bev=.010)
    for x in (-1, 1): [box((x * W * .42, -.018, .080 + i * .046), (.0080, .004, .028), e, .001) for i in range(11)]
    for i in range(4): bell((0, -.065, .070 + i * .150), .080)
    tor((0, .010, H + .034), .042, .0125, s, (PI / 2, 0, 0))
    with group((0, -.045, H - .010), (.10, 0, 0)): big_bow((0, 0, -.03), mat('#CF2A2A', .4, .03, 0), .150)


def wish_list():
    """Long paper list rolled up at both ends: big green ticks in front of little drawings (ball, star, tree, heart) and a dark line for each."""
    p, b, k, g = mat('#FFF6DF', .75, .03, .03, 30), mat('#EBCF9B', .75, .03, .03), mat('#6B5146', .8, 0, 0), mat('#1E8A4C', .6, 0, 0); W, H = .370, .64; r = .040; y = -.012
    patch(lambda u, v: ((u - .5) * W, y * math.sin(PI * v) - .004 * math.sin(v * 12), r + (H - 2 * r) * v), 6, 40, p, .008)
    for z in (r, H - r):
        cyl((0, -.018, z), r, W + .016, p, (0, PI / 2, 0), .004)
        for x in (-1, 1): cyl((x * (W + .016) / 2, -.018, z), r * .80, .004, b, (0, PI / 2, 0), 0); tor((x * (W + .018) / 2, -.018, z), r * .45, .005, k, (0, PI / 2, 0))
    for i in range(4):
        z = H - .150 - i * .118; Y = -.022
        [tube([a, b], .0125, g) for a, b in (((-.150, Y, z + .004), (-.120, Y, z - .030)), ((-.120, Y, z - .030), (-.066, Y, z + .042)))]
        with group((-.004, Y, z)):
            if i == 0: cyl((0, 0, -.004), .036, .008, mat('#D8302B', .5, 0, 0), (PI / 2, 0, 0), .002)
            if i == 1: star_emblem(.050, mat('#F2A81E', .5, 0, 0), (0, 0, -.004), .010)
            if i == 2: mo.fir(.100, mat('#23774F', .6, 0, 0), 0, .010)
            if i == 3: extr([(a * .042, b_ * .042, *c) for a, b_, *c in ((0, .50, 1), (.30, .86), (.72, .84), (.94, .44), (.64, -.16), (0, -.86, 1), (-.64, -.16), (-.94, .44), (-.72, .84), (-.30, .86))], .010, mat('#3F7FBF', .5, 0, 0), bev=.002)
        box((.108, Y, z), (.095 - .02 * (i % 2), .006, .018), k, .002)


# ---------- leftovers for the crate
def candy_broken():
    """Candy cane snapped in two: the hook lies askew above its stick, jagged white breaks, crumbs between them."""
    r, w = mat('#D42A2A', .22, .02, 0), mat('#FFFFFF', .25, .02, 0); R = .050
    def stick(path, n0, n1):                                                # white tube with red bands that run round it at a slant
        P_ = [curve(path, i / 60) for i in range(61)]; L = sum((b - a).length for a, b in zip(P_, P_[1:]))
        def f(a, s, e=0):
            t = max(0, min(1, s)) * 60; i = min(59, int(t)); q = P_[i] + (P_[i + 1] - P_[i]) * (t - i); d = (P_[i + 1] - P_[i]).normalized(); n = Vector((d.z, 0, -d.x)); return q + (n * math.cos(a) + Vector((0, -1, 0)) * math.sin(a)) * (R + e)
        patch(lambda u, v: f(2 * PI * u, v), 32, 60, w, .004); N = max(2, round(L / .095))
        for k in range(-1, N + 1): patch(lambda u, v, k=k: f(2 * PI * u, (k + .10 + u * .95 + v * .48) / N, .003), 40, 4, r, .004)
        for s, z in ((0, n0), (1, n1)):
            q = P_[0 if s == 0 else -1]; d = (P_[1] - P_[0]).normalized() * -1 if s == 0 else (P_[-1] - P_[-2]).normalized()
            if z == 'round': ball(q, R * 1.0, w)
            else: [cyl(q + d * .010 + Vector((d.z, 0, -d.x)) * x, .021, .050 + .02 * (j % 2), w, d.to_track_quat('Z', 'Y').to_euler(), 0, .004) for j, x in enumerate((-.030, 0, .030))]
    stick([(-.300, 0, .060), (-.200, 0, .105), (-.105, 0, .155)], 'round', 'break')
    with group((.0, 0, .0)): stick([(-.010, 0, .225), (.060, 0, .290), (.150, 0, .325), (.235, 0, .275), (.245, 0, .180), (.200, 0, .110)], 'break', 'round')
    for x, z, s, a, m in ((-.035, .110, .034, .5, w), (.030, .150, .026, 1.2, r), (.015, .070, .022, .2, w), (.085, .100, .020, .9, w)): box((x, .0, z), (s, s, s * .8), m, .003, (.3, a, .4))


def pencil_snapped():
    """Yellow pencil snapped in the middle: two halves in a wide V, pale splinters at the break, a sharp dark point on the left, a pink rubber on the right."""
    y, o, w, k, p, s = mat('#FFC224', .35, .02, 0), mat('#E08F10', .35, .02, 0), mat('#F3CF9A', .8, .05, .05), mat('#2B2A35', .5, 0, 0), mat('#F0808F', .6, 0, 0), STEEL(); R = .050; q = PI / 2
    def hexa(x, L, m, r=R):
        for i in range(3): box((x + L / 2, 0, 0), (L, r * 2 * .98, r * 1.13), m if i != 1 else o if m is y else m, .003, (i * PI / 3, 0, 0))
    def splint(sg): [cyl((sg * (.018 + .012 * (i % 2)), a, b), .017, .075 + .030 * (i % 3), w, (0, sg * q, 0), 0, .002) for i, (a, b) in enumerate(((0, 0), (-.022, .022), (-.022, -.022), (.022, .020), (.02, -.022), (-.03, 0)))]
    with group((-.040, 0, .055), (0, .60, 0)):
        with group((-.34, 0, 0)): hexa(.105, .215, y); cyl((.052, 0, 0), .054, .110, w, (0, -q, 0), .002, .017); cyl((-.006, 0, 0), .0205, .036, k, (0, -q, 0), 0, .003)
        with group((-.018, 0, 0)): splint(1)
    with group((.040, 0, .055), (0, -.60, 0)):
        with group((.0, 0, 0)): hexa(.020, .210, y); cyl((.260, 0, 0), .053, .065, s, (0, q, 0), .003); [tor((x, 0, 0), .053, .005, IRON(), (0, q, 0)) for x in (.246, .272)]; cyl((.322, 0, 0), .049, .075, p, (0, q, 0), .018)
        with group((.018, 0, 0)): splint(-1)


def paper_ball():
    """A drawing crumpled into a ball: large hard white and grey facets, two corners of the sheet sticking out, on the big one a red star and blue lines."""
    rnd = random.Random(14); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=2, radius=.155); vs = list(bm.verts)
    for v in vs: v.co *= rnd.choice((.84, .96, 1.06, 1.12)); v.co += Vector([rnd.uniform(-.022, .022) for _ in range(3)])
    bmesh.ops.dissolve_limit(bm, angle_limit=.42, verts=bm.verts[:], edges=bm.edges[:]); me = bpy.data.meshes.new('ball'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('ball', me); bpy.context.collection.objects.link(o); o.location = (0, 0, .16)
    for h in ('#FFFFFF', '#DDE1E9', '#B3BAC9'): me.materials.append(mat(h, .85, .02, .02))
    for f in me.polygons: f.material_index = rnd.choice((0, 0, 1, 1, 2)); f.use_smooth = False
    fin(o, None, False)
    p, b = mat('#FFFFFF', .85, .02, .02), mat('#2F6BD0', .8, 0, 0)
    with group((-.110, -.050, .300), (.10, .50, 0), .8): extr([(-.110, -.090, 1), (.080, -.100, 1), (.060, .070, 1), (-.080, .100, 1)], .009, p, bev=.002)
    with group((.075, -.130, .205), (-.12, -.35, .12), .88):
        extr([(-.120, -.115, 1), (.040, -.130, 1), (.130, -.085, 1), (.122, .125, 1), (-.070, .110, 1)], .009, p, bev=.002); star_emblem(.046, mat('#D8302B', .7, 0, 0), (-.020, -.008, .050), .008)
        for z, x0, x1 in ((.070, .040, .105), (.024, .040, .108), (-.036, -.070, .095), (-.084, -.075, .060)): box(((x0 + x1) / 2, -.007, z), (x1 - x0, .004, .022), b, .002)


def offcut():
    """Scrap of a thin flat board, both ends sawn straight, cracked nearly through in its middle with pale splinters in the gap; a dark rusty nail in its edge, bent over, with a broad flat head."""
    w, e, l, n = wood('#EDC082'), mat('#FBE6BE', .85, .03, .03), mat('#CB9A5E', .8, 0, 0), mat('#5A2E22', .5, .12, .1, 30, metal=.15); H, T = .165, .046
    def half(sg, teeth):
        x1 = sg * .225; o = [(x1, 0, 1), (x1, H, 1)] + [(sg * x, z * H, 1) for x, z in teeth]; extr(o if sg < 0 else o, T, w, bev=.003); box((x1 + sg * .001, 0, H / 2), (.006, T - .004, H - .006), e, .001)
        for z, a, b in ((.24, .055, .20), (.50, .060, .21), (.76, .050, .205)): tube([(sg * a, -T / 2 - .0005, z * H), (sg * (a + b) / 2, -T / 2 - .0005, (z + .05) * H), (sg * b, -T / 2 - .0005, z * H)], .0032, l)
    with group((.008, 0, 0), (0, -.17, 0)):
        half(-1, ((.004, 1), (.026, .84), (.000, .70), (.032, .52), (.006, .36), (.040, .22), (.022, 0))); tor((-.135, -T / 2, H * .37), .016, .0045, l, (PI / 2, 0, 0), (1.3, 1, 1))
        with group((-.125, 0, H)): tube([(0, 0, -.02), (.002, 0, .070)], .0160, n); ball((.002, 0, .070), .0163, n); tube([(.002, 0, .070), (.066, 0, .118)], .0160, n); cyl((.072, 0, .123), .050, .018, n, (0, .92, 0), .003)
    with group((-.008, 0, 0), (0, .17, 0)): half(1, ((.002, 1), (.018, .86), (.034, .70), (.008, .54), (.040, .38), (.014, .20), (.036, 0)))
    box((0, 0, .016), (.10, T * .96, .032), w, .004)                       # what still holds
    for x, z, a, L in ((-.004, .150, 1.35, .085), (.006, .112, 1.75, .070), (-.010, .078, 1.25, .066), (.004, .040, 1.70, .060), (.012, .012, 1.1, .055)): cyl((x, -.010, z), .0095, L, e, (0, a, 0), 0, .001)


MODELS = {**{f'tin-{k}': (lambda k=k: tin(k)) for k in mo.TINS}, **{f'boot-{k}': (lambda k=k: boot(k)) for k in mo.BOOTS}, **{f'roll-{k}': (lambda k=k: roll(k)) for k in mo.ROLLS}, **{f'doll-{k}': (lambda k=k: doll(k)) for k in mo.FLOWERS},
          'hammer': hammer, 'saw': saw, 'robot': robot, 'drum': drum, 'lantern': lantern, 'santa-hat': santa_hat, 'sleigh-bells': sleigh_bells, 'wish-list': wish_list,
          'candy-broken': candy_broken, 'pencil-snapped': pencil_snapped, 'paper-ball': paper_ball, 'offcut': offcut}


def at_scale(fn, like, k=1.0):
    """The loose pose at k times the scale of `like` in its box: it may stick out of the box."""
    def f():
        with group((0, 0, 0), (0, 0, 0), k): fn()
    f.like = like; return f


GROW = {'pencil-snapped': 1.25, 'candy-broken': 1.12, 'paper-ball': 1.10, 'offcut': 1.10, 'hammer': 1.08, 'sleigh-bells': 1.05, 'santa-hat': 1.05, 'lantern': 1.05}
LOOSE_MODELS = {i: at_scale(MODELS[i], MODELS[i], k) for i, k in GROW.items()}
# how a thing lies. NET: degrees we look down on it (0 = straight at its front, 30 = as in the upright view), whatever its angle on the floor
NET = {**{f'tin-{k}': 20 for k in mo.TINS}, **{f'boot-{k}': 6 for k in mo.BOOTS}, **{f'roll-{k}': 18 for k in mo.ROLLS}, **{f'doll-{k}': 8 for k in ('small', 'medium', 'large')},
       'hammer': 6, 'saw': 2, 'robot': 10, 'drum': 26, 'lantern': 12, 'santa-hat': 12, 'sleigh-bells': 4, 'wish-list': 4, 'candy-broken': 6, 'pencil-snapped': 6, 'paper-ball': 4, 'offcut': 12}


def pose(id, rot): return dict(pitch=NET[id] + 28 * math.cos(math.radians(rot)))


TURN = {}      # id: (start, None): another lying angle than targets.json
SHADOW = (*(f'tin-{k}' for k in mo.TINS), *(f'roll-{k}' for k in mo.ROLLS), 'doll-small', 'doll-medium', 'doll-large', 'robot', 'drum')      # stand on a surface
# hang close in front of something: shadow to the right, down, blur, strength
SOFT = {**{f'boot-{k}': (2.0, 2.6, 2.0, .5) for k in mo.BOOTS}, 'hammer': (1.8, 2.4, 1.8, .5), 'saw': (1.8, 2.4, 1.8, .5), 'lantern': (2.2, 2.8, 2.4, .4), 'santa-hat': (2.0, 2.6, 2.2, .5), 'sleigh-bells': (1.8, 2.4, 2.0, .5), 'wish-list': (1.4, 2.0, 1.8, .45)}
POSE, INSET, LOW = {}, {}, set()      # not needed here, read by the living room's bake
