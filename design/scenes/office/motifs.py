"""Shared pattern models of the office: an item and its cue in the room use the SAME function, so they match exactly.

Flat motifs lie in the x/z plane, centred on (0, 0, 0), and face -y. (w, h) = the panel they fill. Units: 1 = 100 room px.
tag(kind, w, h) is the cue card. Binders carry a cream label with the motif in the binder's colour, and so does their tag;
mugs and hats carry a cream motif on their own colour. wrap() bends a flat motif round a mug or a hat.
  binders  dots  slash  checks       mugs  flake  fir  waves       hats  bands  hearts  diamonds
"""
import math, os, sys
import bpy, bmesh
from mathutils import Vector
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../.claude/skills/scene-art/kit'))
from lib import box, cyl, extr, group, mat, tube

ORANGE, BLUE, GREY, CREAM = '#FF6630', '#2461F0', '#69717D', '#FFF6E6'       # theme accents, a touch softened, and the two neutrals
PAIRS = {                              # kind: (ground, motif)
    'dots': (ORANGE, CREAM), 'slash': (BLUE, CREAM), 'checks': (GREY, CREAM),
    'flake': (BLUE, CREAM), 'fir': (ORANGE, CREAM), 'waves': (GREY, CREAM),
    'bands': (BLUE, CREAM), 'hearts': (ORANGE, CREAM), 'diamonds': (CREAM, GREY),
}
BINDERS = ('dots', 'slash', 'checks')
paint = lambda h: mat(h, .5, .03, 0)


def motif(kind, w, h, m=None, y=-.01, t=.02):
    """The motif alone. m: its material (default: painted)."""
    m = m or paint(PAIRS[kind][1]); r = min(w, h) / 2
    if kind == 'dots':                                                      # five fat dots, like on a die (a grid would look like a keypad)
        q = min(w * .19, h * .15)
        for a, b in ((0, 0), (-1, -1), (-1, 1), (1, -1), (1, 1)): cyl((a * w * .27, y, b * h * .32), q, t, m, (math.pi / 2, 0, 0), 0)
    if kind == 'slash':                                                     # three fat diagonals
        n = 3 if h > w * 1.2 else 2
        for j in range(n): c = (j - (n - 1) / 2) * h / n; extr([(-w * .42, c - h / n * .52, 1), (w * .42, c + h / n * .10, 1), (w * .42, c + h / n * .52, 1), (-w * .42, c - h / n * .10, 1)], t, m, (0, y, 0), bev=.002)
    if kind == 'checks':                                                    # a chessboard, 2 wide
        rows = 4 if h > w * 1.2 else 2
        for j in range(rows): s = min(w * .44, h / rows * .94); box((s / 2 * (1 if j % 2 else -1), y, (j - (rows - 1) / 2) * s), (s, t, s), m, 0)
    if kind == 'flake':
        for i in range(6):
            a = math.pi / 2 + i * math.pi / 3; q = lambda s, k=0: (r * (s * math.cos(a) - k * math.sin(a)), y, r * (s * math.sin(a) + k * math.cos(a)))
            tube([q(0), q(.92)], r * .10, m)
            for k in (-1, 1): tube([q(.5), q(.74, k * .26)], r * .09, m)
    if kind == 'fir':
        for j, (b, k) in enumerate(((-.62, .74), (-.18, .60), (.24, .44))): extr([(-r * k, r * b, 1), (r * k, r * b, 1), (0, r * (b + .68), 1)], t, m, (0, y, 0), bev=.002)
        box((0, y, -r * .76), (r * .24, t, r * .3), m, 0)
    if kind == 'waves':
        for j in (-1, 0, 1): tube([(w * (-.42 + .84 * i / 16), y, h * .28 * j + h * .085 * math.sin(i / 16 * 4 * math.pi)) for i in range(17)], h * .055, m)
    if kind == 'bands':
        for j in (-1, 1): box((0, y, j * h * .23), (w * .96, t, h * .22), m, 0)
    if kind == 'hearts':
        p = [(0, .52, 1), (.30, .84), (.70, .82), (.90, .46), (.62, -.12), (0, -.80, 1), (-.62, -.12), (-.90, .46), (-.70, .82), (-.30, .84)]
        extr([(a[0] * r * .96, a[1] * r * .96, *a[2:]) for a in p], t, m, (0, y, 0), bev=.002)
    if kind == 'diamonds':
        for i in (-1, 0, 1): extr([(0, h * .34, 1), (w * .15, 0, 1), (0, -h * .34, 1), (-w * .15, 0, 1)], t, m, (i * w * .325, y, 0), bev=.002)


def label(kind, w, h, rim=.014):
    """Binder label: cream panel with the motif in the binder's colour, on a rim of that colour. Faces -y, front at y = -.012."""
    c = PAIRS[kind][0]; box((0, .004, 0), (w, .02, h), paint(c), .008); box((0, -.002, 0), (w - 2 * rim, .02, h - 2 * rim), paint(CREAM), .004)
    motif(kind, w - 3 * rim, h - 3.4 * rim, paint(c), y=-.012, t=.008)


def tag(kind, w, h, rim=.018):
    """The cue: a small enamel card with exactly the item's motif. Faces -y, centred on the origin."""
    if kind in BINDERS:
        box((0, .014, 0), (w, .03, h), paint(PAIRS[kind][0]), .014)
        with group((0, -.004, 0)): label(kind, w - .008, h - .008, rim)
        return
    box((0, .012, 0), (w, .03, h), paint(CREAM), .014)
    if PAIRS[kind][0] == CREAM: box((0, .008, 0), (w + .014, .026, h + .014), paint(PAIRS[kind][1]), .014)       # a pale tag gets a dark edge
    box((0, -.004, 0), (w - 2 * rim, .02, h - 2 * rim), paint(PAIRS[kind][0]), .004)
    motif(kind, w - 2.6 * rim, h - 2.6 * rim, y=-.018, t=.012)


def wrap(fn, radius, step=.02):
    """Builds fn() and bends it round the z axis, x = 0 at the front. radius: a number, or a function of z."""
    R = radius if callable(radius) else (lambda z: radius)
    with group((0, 0, 0)) as g: fn()
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); inv = g.matrix_world.inverted()
    for o in list(g.children_recursive):
        if o.type not in ('MESH', 'CURVE'): continue
        e = o.evaluated_get(dg); bm = bmesh.new(); bm.from_mesh(e.to_mesh()); bm.transform(inv @ e.matrix_world); e.to_mesh_clear()
        for ax in (0, 2):                                                   # cut in narrow strips, so that large faces bend too
            v = [p.co[ax] for p in bm.verts]
            for k in range(math.ceil(min(v) / step), math.floor(max(v) / step) + 1):
                n = Vector((0, 0, 0)); n[ax] = 1; bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-5, plane_co=n * k * step, plane_no=n)
        for p in bm.verts: x, y, z = p.co; r = R(z); p.co = ((r - y) * math.sin(x / r), -(r - y) * math.cos(x / r), z)
        me = bpy.data.meshes.new('wrap'); bm.to_mesh(me); bm.free(); q = bpy.data.objects.new('wrap', me); bpy.context.collection.objects.link(q); q.parent = g
        if o.data.materials and not me.materials: me.materials.append(o.data.materials[0])
        bpy.data.objects.remove(o)
