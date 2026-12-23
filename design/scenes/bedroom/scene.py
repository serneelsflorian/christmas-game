"""The kids' bedroom at bedtime on christmas eve: the complete set, in two light states and two layers, from one model.

python scene.py state=on|off pass=room|front px=2.5 samples=128 out=<dir> [crop=x,y,w,h] [threads=2]     renders <dir>/<pass>-<state>.png
python scene.py publish=<dir> [q=82] [to=<render dir>]     PNGs of <dir> -> room and front WebP, the thumb and the room's keys of render.json
python scene.py thumb=<composed 390 x 844 picture of the tidy room> [to=<render dir>]

One function per piece of furniture. Every spot and cue follows targets.json (SPOT, CUE); a number in a comment such as "ry 318" is a room coordinate.
Camera, bleed and helpers are the living room's (../living-room/scene.py, imported as lr). Kit: .claude/skills/scene-art/kit. Patterns: motifs.py, shared with the items.
Home(id) says where every point of a placed thing is drawn, so that hooks end in its ring and shapes stay behind it.

Here the wall meets the floor at ry 530. Depths (y): wall 0, shelf -.30, sill -.50, nightstand -.50, desk -.46, bed 0..-1.12, toy chest -1.44..-1.72, bin -2.62..-3.16.
Heights: nightstand 1.58, desk 1.63, footboard 1.22, chest .62, bin .66.
"""
import importlib.util, json, math, os, random, sys, time
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, '../../../.claude/skills/scene-art/kit')]
import bpy
from mathutils import Vector
import bake, lib
lib.FLOOR = 530
import motifs as mo
from lib import CA, F, P, SA, ball, box, cyl, extr, gold, group, hexc, lathe, light, mat, tor, tube, wood, woodv, wool


def _load(name, path):
    old = list(sys.path); spec = importlib.util.spec_from_file_location(name, os.path.join(HERE, path))
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); sys.path[:] = old; return m


lr = _load('living_room_scene', '../living-room/scene.py'); it = _load('bedroom_items', 'items.py')
RECT, EDGE = lr.RECT, lr.EDGE
FRONT = [-10, 450, 410, 250]           # everything of the front layer lies inside
PI, V, FACING, z_at, mesh, Nodes, halo, contact, front_layer = lr.PI, lr.V, lr.FACING, lr.z_at, lr.mesh, lr.Nodes, lr.halo, lr.contact, lr.front_layer
LAYOUT = json.load(open(os.path.join(HERE, 'targets.json')))
ITEM = {i['id']: i for i in LAYOUT['items']}; SPOT = {k: i['target'] for k, i in ITEM.items()}
CUE = {c['id']: c['rect'] for c in LAYOUT['cues']}

# strength of every light per state (names as in the living room, so that its helpers work)
STATES = {
    'on': dict(sun=.95, sun_col='#F1EEF2', fill=40, fill_col='#F6DDC4', amb=.42, amb_col='#A3BAE8', moon=.45, sky=.80, window=10, bulbs=2.2, lamp=1.0, bed=1.0, top=1.0, expo=.10),
    'off': dict(sun=.42, sun_col='#C9D4F0', fill=44, fill_col='#C9CCE2', amb=.44, amb_col='#A3B2D6', moon=1.1, sky=.62, window=36, bulbs=0, lamp=.15, bed=0, top=0, expo=.18),
}
S = STATES['on']
WALL, WHITE, HONEY, HONEY_D, NAVY, CREAM, SAGE = '#92B8DE', '#F3EEE2', '#CB9854', '#8F6238', '#34507A', '#FFF3DC', '#7F9F8B'
SHELF = '#A67C52'                                          # the bed, desk and nightstand top are honey, the wall shelves darker
X0, X1 = -1.7, 5.6
calm = lambda h, v=False: mat(h, .55, .06, .05, 9, stretch=(5, 5, 1) if v else (1, 5, 5))
painted = lambda h='#EDE4D0': mat(h, .42, .05, .07, 7, stretch=(1, 9, 9))          # brushed paint, the grain of the wood just visible
white = lambda: mat(WHITE, .5, .03, .03)
brass = lambda: mat('#D8A23C', .3, .04, 0, metal=.8)
felt = lambda h=NAVY: mat(h, .95, .04, .2, 60, sss=0)
rmid = lambda r: (r[0] + r[2] / 2, r[1] + r[3] / 2)
FLAT = (-PI / 2, 0, 0)


def plane(ry, z):
    """Depth y of the point on a horizontal surface of height z that is drawn at ry."""
    return ((lib.FLOOR - ry) / 100 - z * CA) / SA


def bar(x0, x1, y0, y1, z0, z1, m, bev=.02):
    """Box from its edges."""
    return box(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), (x1 - x0, y1 - y0, z1 - z0), m, bev)


def rounded(w, h, r, n=6):
    """Outline of a rounded rectangle for extr()."""
    out = []
    for X, Y, a0 in ((1, 1, 0), (-1, 1, PI / 2), (-1, -1, PI), (1, -1, 1.5 * PI)):
        for k in range(n): a = a0 + PI / 2 * k / (n - 1); out.append((X * (w / 2 - r) + r * math.cos(a), Y * (h / 2 - r) + r * math.sin(a), 1))
    return out


class Home:
    """Where a placed thing is drawn: its scale k and the room coordinates (x, y) of its model's origin, exactly as the bake puts it in its box."""
    def __init__(s, id):
        old = set(bpy.data.objects); i = ITEM[id]; t = i['target']
        with group((0, 0, 0)) as g: it.MODELS[id]()
        b = bake.screen_bounds(g); s.k = min(i['width'] / (b[2] - b[0]), i['height'] / (b[3] - b[1])); s.x = t['x'] + i['width'] / 2 - s.k * (b[0] + b[2]) / 2; s.y = t['y'] + i['height'] / 2 - s.k * (b[1] + b[3]) / 2
        for o in set(bpy.data.objects) - old: bpy.data.objects.remove(o)
    def at(s, x, y, z): return s.x + x * s.k * 100, s.y - (z * CA + y * SA) * s.k * 100
    def foot(s, z): return V((s.x / 100, plane(s.y, z), z))                   # the origin on a surface of height z


def outline(id, px, m):
    """The outline of a placed thing as a mask, px dots per room unit, m units of margin round its box."""
    from PIL import Image, ImageDraw
    h = Home(id); t = SPOT[id]; w, hh = ITEM[id]['width'], ITEM[id]['height']; old = set(bpy.data.objects); im = Image.new('L', (round((w + 2 * m) * px), round((hh + 2 * m) * px))); d = ImageDraw.Draw(im)
    with group((0, 0, 0)) as g: it.MODELS[id]()
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
    for o in g.children_recursive:
        if o.type not in ('MESH', 'CURVE'): continue
        e = o.evaluated_get(dg); me = e.to_mesh(); q = [h.at(*(e.matrix_world @ v.co)) for v in me.vertices]; q = [((x - t['x'] + m) * px, (y - t['y'] + m) * px) for x, y in q]; [d.polygon([q[i] for i in p.vertices], fill=255) for p in me.polygons]; e.to_mesh_clear()
    for o in set(bpy.data.objects) - old: bpy.data.objects.remove(o)
    return im


def decal(name, rgba, x, ry, w, h, y):
    """A picture (H x W x 4, 0..1) on a wall of depth y, its top left corner at (x, ry), w x h room units."""
    import numpy as np
    H, W = rgba.shape[:2]; im = bpy.data.images.new(name, W, H, alpha=True); im.pixels.foreach_set(np.ascontiguousarray(rgba[::-1], dtype='float32').ravel()); im.update(); n = Nodes(name); t = n.add('TexImage', image=im)
    o = mesh(name, [P(x, ry + h, y), P(x + w, ry + h, y), P(x + w, ry, y), P(x, ry, y)], [(0, 1, 2, 3)], n.done(n.add('MixShader', t.outputs['Alpha'], n.add('BsdfTransparent').outputs[0], n.principled(t.outputs['Color'], .95)).outputs[0]), False)
    for l, c in zip(o.data.uv_layers.new().data, ((0, 0), (1, 0), (1, 1), (0, 1))): l.uv = c
    o.visible_shadow = False; return o


def recess(id, y, rim_=False):          # the penguin's felt is darker: the dim bedside lamp shines on it
    """A shallow hollow in the shape of a placed thing, lined with mid-blue felt: shade under its upper edge, light on the lower one; rim_: with a pale rim. All of it lies inside the thing's outline, so nothing peeks out."""
    import numpy as np
    from PIL import ImageChops, ImageFilter
    px, m = 10, 3; a = outline(id, px, m); er = lambda i, u: i.filter(ImageFilter.MinFilter(2 * round(u * px) + 1)); thick = er(a, .9 if rim_ else .6); soft = lambda i: i.filter(ImageFilter.GaussianBlur(1.5)).point(lambda v: max(0, min(255, (v - 85) * 3)))
    k = soft(ImageChops.lighter(thick, ImageChops.subtract(er(a, .3 if rim_ else .1), thick.filter(ImageFilter.MaxFilter(2 * round((1.2 if rim_ else .9) * px) + 1))))); rim = soft(er(a, .1)) if rim_ else k; f = lambda i: np.asarray(i, float)[..., None] / 255
    shade = f(ImageChops.offset(k, round(.7 * px), round(1.5 * px)).filter(ImageFilter.GaussianBlur(.55 * px))); low = 1 - f(ImageChops.offset(k, 0, -round(.8 * px)).filter(ImageFilter.GaussianBlur(.2 * px))); rnd = np.random.default_rng(4).normal(1, .045, (a.height, a.width, 1))
    hx = lambda h: np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]); felt_ = hx('#2A4A74' if id == 'plush-penguin' else '#3E6AA3') * (.50 + .50 * shade) * rnd; felt_ = felt_ + (hx('#9CC0E6') - felt_) * low * shade * .85
    c = hx('#F4EFE2') * (1 - f(k)) + felt_ * f(k); t = SPOT[id]; decal('recess', np.concatenate([c.clip(0, 1), np.maximum(f(k), f(rim))], 2), t['x'] - m, t['y'] - m, ITEM[id]['width'] + 2 * m, ITEM[id]['height'] + 2 * m, y)


def hook(rx, ry0, ring, y, m, r=.0110):
    """Hook from ry0 down; its bend lies in the ring (room coordinates) of the hung thing, its short tip ends just above it."""
    q = lambda dx, ry: V(((ring[0] + dx) / 100, y, z_at(ry, y)))
    tube([V((rx / 100, y, z_at(ry0, y))), q(-.5, ring[1] - 2.2), q(0, ring[1] + .1), q(1.2, ring[1] + .6), q(2.2, ring[1] - .3), q(2.5, ring[1] - 2.8)], r, m)


# ---------- architecture
WIN = (1.42, 2.48, z_at(306, 0), z_at(92, 0))              # x0, x1, z0, z1 of the window opening
SILL = z_at(318, -.50)                                     # sill top: ry 293 to 318


def architecture():
    """Plain powder-blue wall, a painted border and white panelling below, warm boards."""
    lr.slab_with_holes(-12, 16, -.4, 18, [WIN], 0, .22, mat(WALL, .93, .015, .08, 26), 'wall')
    bar(X0, X1, -.02, .016, z_at(68, 0), z_at(68, 0) + 2, mat('#E9E0CC', .9, .03, .06, 30), 0)
    for z, d, h in ((68, .16, .10), (75, .11, .07)): box(((X0 + X1) / 2, -d / 2, z_at(z, -d)), (X1 - X0, d, h), white(), .025)
    zd = z_at(452, 0); pan = mat('#DDE2E0', .55, .02, .03); n = 52; w = (X1 - X0) / n
    for i in range(n): bar(X0 + i * w + .003, X0 + (i + 1) * w - .003, -.028, 0, .0, zd, pan, .010)
    bar(X0, X1, -.060, 0, zd, zd + .055, white(), .018); bar(X0, X1, -.055, 0, 0, .17, white(), .018)
    for a, h in ((443.0, NAVY), (438.6, '#F3E7CC')): bar(X0, X1, -.004, 0, z_at(a, 0) - .010, z_at(a, 0) + .010, mat(h, .9, .02, .02), 0)          # the painted border: two thin lines
    rnd = random.Random(3); mesh('subfloor', [(X0, 0, -.06), (X1, 0, -.06), (X1, -7.6, -.06), (X0, -7.6, -.06)], [(0, 3, 2, 1)], mat('#7E5F44', .9, 0, 0))
    for r in range(17):
        x = X0 - rnd.random() * 1.5
        while x < X1: L = 1.9 + rnd.random() * 1.3; box((x + L / 2, -.2 - r * .44, -.05 + rnd.uniform(-.003, .003)), (L - .004, .431, .1), mat(rnd.choice(('#B58D68', '#AF8762', '#BB946F', '#AA835F')), .68, .10, .08, 4, stretch=(.8, 7, 7)), .012); x += L


def outside():
    """Night behind the glass: deep blue sky, moon and stars, snowy hills, hazy firs. Emission only."""
    x0, x1, z0, z1 = WIN; cx = (x0 + x1) / 2; on = S['sky']; em = lambda h, k=1.0: mat(h, .9, 0, 0, emit=k * on)
    n = Nodes('sky'); z = n.add('SeparateXYZ', n.add('NewGeometry').outputs['Position']).outputs[2]; q = n.math('DIVIDE', n.math('SUBTRACT', z, z_at(300, 2.4)), z_at(92, 2.4) - z_at(300, 2.4))
    mesh('sky', [(cx - 2, 2.4, 0), (cx + 2, 2.4, 0), (cx + 2, 2.4, 7), (cx - 2, 2.4, 7)], [(0, 1, 2, 3)], n.done(n.add('Emission', n.ramp(q, ((0, '#8C93C4'), (.35, '#4C66A8'), (1, '#1C3068'))), on).outputs[0]))
    rnd = random.Random(8)
    for i in range(26): ball((rnd.uniform(x0, x1), 2.2, z_at(rnd.uniform(94, 172), 2.2)), rnd.choice((.007, .011)), em('#FFF3D8', 1.5))
    c = P(210, 126, 1.6); m = Nodes('moon'); m = m.done(m.add('Emission', hexc('#FFF1CC'), 1.25).outputs[0]); o = lib.prim('moon', lambda bm: lib.bmesh.ops.create_circle(bm, cap_ends=True, segments=48, radius=1), m); o.location = c; o.rotation_euler = (PI / 2 - lib.A, 0, 0); o.scale = (.10,) * 3; halo(c, .44, '#CFE0FF', .32, .3)
    ball((cx - .5, 1.7, z_at(238, 1.7)), .8, em('#8FA4D6', .95), (1.2, .1, .6)); ball((cx + .45, 1.4, z_at(243, 1.4)), .9, em('#B4C5EA', .95), (1.1, .1, .6))
    for x, ry, k in ((214, 197, .19), (223, 199, .25), (165.5, 200, .16)):                                    # firs with snow on them
        for i in range(3): p = P(x, ry, 1.2) + V((0, -.02 * i, k * (.25 + .40 * i))); cyl(p, k * (.46 - .11 * i), k * .60, em('#3D588C', .9), r2=0, bev=0); cyl((p[0], p[1] - .03, p[2] + k * .13), k * (.25 - .06 * i), k * .32, em('#C9D8F4', .95), r2=0, bev=0)
    h = P(174, 183, 1.1); box(h, (.15, .02, .16), em('#5C74AC', .9), 0); extr([(-.115, 0, 1), (.115, 0, 1), (0, .115, 1)], .03, em('#DCE7FB', 1.0), h + V((0, -.02, .075)), bev=.004); box(h + V((0, -.03, .0)), (.040, .01, .055), em('#FFC568', 1.2), 0)       # a neighbour's snowy roof


def window():
    """White window, a deep sill of its own, cream curtains with a thin blue stripe, tied back; they hang behind the ends of the sill."""
    x0, x1, z0, z1 = WIN; cx = (x0 + x1) / 2; w = white(); outside()
    for x in (x0, x1): bar(x - .06, x + .06, -.05, .06, z0 - .02, z1 + .05, w)
    bar(x0 - .06, x1 + .06, -.06, .06, z1 - .02, z1 + .08, w); bar(cx - .02, cx + .02, .05, .10, z0, z1, w, .01); zb = z_at(158, .08); bar(x0, x1, .05, .10, zb - .02, zb + .02, w, .01)
    bar(1.02, 2.88, -.50, .05, SILL - .085, SILL, w, .026); bar(1.16, 2.74, -.14, 0, SILL - .20, SILL - .085, w, .018)
    zr = z_at(88, -.13); tube([(1.30, -.13, zr), (cx, -.13, zr), (2.60, -.13, zr)], .018, brass()); [ball((x, -.13, zr), .036, brass()) for x in (1.30, 2.60)]
    cloth, thread = mat('#FBF5E8', .95, .04, .3, 60, sheen=.3), mat('#94B4D6', .95, .04, .3, 60, sheen=.3); ztie = z_at(232, -.13)
    for s in (-1, 1):
        nu, nv, v = 60, 50, []
        for j in range(nv + 1):
            t = j / nv; z = zr + .05 + (SILL + .01 - zr - .05) * t; tie = math.exp(-((z - ztie) / .26) ** 2); wd = .33 - .16 * tie - .02 * t
            for i in range(nu + 1): u = i / nu; a = u * 2 * PI * 4; v.append((cx + s * (.62 - u * wd), -.105 - .024 * math.cos(a) * (1 - .5 * tie) - .012 * tie, z))
        o = mesh('curtain', v, [(j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i) for j in range(nv) for i in range(nu)], cloth); o.data.materials.append(thread); q = o.modifiers.new('s', 'SOLIDIFY'); q.thickness = .02
        for p in o.data.polygons: p.material_index = int(p.index % nu % 15 in (3,))
        tor((cx + s * .525, -.11, ztie), .100, .022, wool('#5E83A8'), (0, 0, 0), (1, .62, 1.3))


# ---------- the little tree on the sill
TX, TY, TT = 1.95, -.30, 178                               # its middle, its depth, ry of the tip of the foliage


def tree_r(t): return .60 * t ** .62                       # outer radius, t = 0 at the tip, 1 at the lowest branches


def tree():
    """A small, round fir in a glazed pot: full foliage, a few bulbs, three wooden tags; the tree stays the bigger shape."""
    rnd = random.Random(8); zf = SILL + .55; zt = z_at(TT, TY); H = zt - zf; contact(TX, TY, .30, .20, SILL + .002, .6)
    lathe((TX, TY, SILL), [(0, 0), (.135, 0), (.170, .17), (.185, .175), (.185, .225), (.16, .225), (0, .20)], mat('#C9574B', .35, .04, .03)); cyl((TX, TY, SILL + .42), .035, .6, woodv('#7A4E30'))
    core = mat('#0E3B26', .95, 0, 0); n = 7
    for i in range(n): a, b = (i + 1.2) / n, max(.02, (i - .5) / n); cyl((TX, TY, zt - H * (a + b) / 2), tree_r(min(1, a)) * .74, H * (a - b), core, r2=tree_r(b) * .3, bev=0)
    for i in range(12):
        t = (i + .8) / 12; r = tree_r(t); k = int(r * 34 + 7)
        for j in range(k):
            a = 2 * PI * (j + rnd.random() * .6 + .5 * (i % 2)) / k
            if math.sin(a) > .45: continue
            d = V((math.cos(a), math.sin(a), -.42 + rnd.uniform(-.14, .14))).normalized(); L = .17 + .07 * t; lr.put_sprig(rnd, V((TX + r * math.cos(a), TY + r * math.sin(a), zt - H * t)) - d * L * .85, d, L * rnd.uniform(.9, 1.12), 'tree', 1.05)
    for j in range(6): a = 2 * PI * j / 6; lr.put_sprig(rnd, (TX, TY, zt - .13), (math.cos(a) * .45, math.sin(a) * .45, 1), .14)
    front = lambda rx, ry, out=.04: next(V((rx / 100, y, z_at(ry, y))) for y in (TY - .9 + .01 * q for q in range(200)) if (rx / 100 - TX) ** 2 + (y - TY) ** 2 <= (tree_r(max(0, min(1, (zt - z_at(ry, y)) / H))) + out) ** 2 or y > TY)
    boxes = [(SPOT[f'orn-{k}'], CUE[f'tag-orn-{k}']) for k in mo.ORNAMENTS]; free = lambda x, y: all(not (r['x'] - 5 < x < r['x'] + 29 and r['y'] - 34 < y < r['y'] + 33) for r, _ in boxes)
    wire = [(152, 252), (170, 262), (195, 295), (222, 268), (240, 250)], [(144, 284), (168, 298), (196, 304), (226, 298), (247, 282)], [(180, 212), (195, 219), (210, 212)]
    for w in wire:
        pts = [front(x, y if y < 240 else 240 + (y - 240) * .80) for x, y in w]; line = [it.curve(pts, q / 30) for q in range(31)]
        for q in lr.along(line, .17): x, y = q.x * 100, lib.FLOOR - (q.z * CA + q.y * SA) * 100; free(x, y) and lr.bulb(q + V((0, -.03, .02)), True, .024)
    for k in mo.ORNAMENTS:                                                  # the tag, on a string; under it the hook that ends in the ornament's ring
        x, ry = rmid(CUE[f'tag-orn-{k}']); h = Home(f'orn-{k}'); ring = h.at(*{'cone': (0, 0, .475), 'bell': (0, 0, .385), 'bird': (-.030, 0, .442)}[k]); y = min(front(x, ry, .06).y, front(ring[0], ring[1] + 4, .05).y) - .03; e = .88
        with group(P(x, ry - 1.6, y), FACING, e) as g_: mo.orn_tag(k)
        if k == 'cone':                                                     # on the tag the cone is brown all over, with tan edges: snow would vanish on the cream field
            tan = mat('#D2A06A', .7, .02, .1)
            for o in g_.children_recursive:
                if o.type == 'MESH' and o.data.materials and o.data.materials[0] and o.data.materials[0].name.startswith('#FFFFFF'): o.data.materials[0] = tan
        tube([P(x - 5, ry - 12.4, y), P(x, ry - 16.5, y + .05), P(x + 5, ry - 12.4, y)], .006, mat('#EAD9B0', .9, 0, 0)); hook(x, ry + 8.6, ring, y - .01, brass(), .0095)
    x, ry = rmid(CUE['tree-tip']); g = brass(); p = P(x, 187, TY); cyl(p + V((0, 0, .12)), .019, .32, mat('#FFF0CC', .5, .03, 0, emit=.10), bev=.008)                     # the bare tip: a stem in a gold spring, where the star goes
    tube([p + V((.034 * math.cos(q * .9), .034 * math.sin(q * .9), .015 + .0062 * q)) for q in range(29)], .0125, mat('#FFCB52', .35, .02, 0, metal=.25, emit=.08))


# ---------- wall: shelf, gown hook, socket, cubbies
SH = (-.01, 1.34, .30)


def bookshelf():
    """Honey-wood shelf box, three gaps between plain old books; in each gap a label card on the back board, right behind where the book will stand (its foot: ry 236)."""
    x0, x1, d = SH; m = calm(SHELF); zs = z_at(236, -.20); zt = z_at(158, -d)
    bar(x0, x1, -.03, 0, zs, zt, mat('#D9DBD6', .7, .02, .02), 0); bar(x0 - .02, x1 + .02, -d - .01, 0, zt, zt + .07, m, .018); bar(x0 - .02, x1 + .02, -d - .01, 0, zs - .075, zs, m, .018)
    for x in (x0 + .025, x1 - .025): bar(x - .03, x + .03, -d + .01, 0, zs, zt, calm(SHELF, True), .012)
    for a, w, h, q in ((.325, .10, .44, '#B9B4A4'), (.440, .085, .37, '#D7B878'), (.815, .095, .39, '#8FA3B3'), (.920, .080, .46, '#C9BFA9')): _plain(a + w / 2, w, h, zs, q)
    for k in mo.BOOKS:
        x, ry = rmid(CUE[f'label-gap-{k}']); contact(SPOT[f'book-{k}']['x'] / 100 + .11, -.13, .12, .12, zs + .002, .35)
        with group(P(x, ry - .5, -.055), FACING): mo.book_label(k)


def _plain(x, w, h, z, col):
    m = mat(col, .6, .06, .08, 40); bar(x - w / 2, x + w / 2, -.21, -.02, z, z + h, m, .018); bar(x - w / 2 + .016, x + w / 2 - .016, -.19, -.03, z + h - .012, z + h + .004, mat('#F3E7CB', .9, .05, 0), 0); [bar(x - w / 2 - .003, x + w / 2 + .003, -.216, -.15, z + h * q, z + h * q + .014, mat('#EADBB4', .5, 0, 0), .003) for q in (.14, .82)]


def gown_hook():
    """A wooden peg board under the shelf with one brass hook, below it the dressing gown's shape cut from dark blue felt."""
    h = Home('gown'); ring = h.at(0, 0, 1.022 * 1.16); y = -.09; recess('gown', -.012, True)
    with group(P(64, 257.5, -.02)): extr(rounded(.40, .105, .035), .04, calm(SHELF), bev=.010)
    cyl(P(64, 258, -.06), .022, .06, brass(), (PI / 2, 0, 0), .004); hook(64, 258, ring, y, brass(), .012)


def socket():
    """A round wall socket, just clear of the bed post and wholly behind the night light."""
    x, y0 = rmid(CUE['socket-plate']); x -= 4.6
    with group(P(x, y0 + 1, -.012)):
        q = (PI / 2, 0, 0); cyl((0, 0, 0), .076, .024, mat('#FFFDF6', .35, 0, 0), q, .007); cyl((0, -.008, 0), .054, .012, mat('#C9CCC8', .5, 0, 0), q, .003)
        for s in (-1, 1): cyl((s * .023, -.018, 0), .0125, .008, mat('#2C2F38', .6, 0, 0), q, 0)


CU = (3.00, 3.68, .17)


def cubbies():
    """Tower of three cubbies like a wooden shape puzzle: in each light back board the toy's own outline, lined with dark felt."""
    x0, x1, d = CU; m, mv = calm(SHELF), calm(SHELF, True); feet = [SPOT[f'plush-{k}']['y'] + 40 for k in mo.PLUSH]; yb = -.10; zs = [z_at(f, yb) for f in feet]; zt = z_at(158, -d); bk = mat('#FBF6EA', .7, .02, .02)
    bar(x0, x1, -.03, 0, zs[2], zt, bk, 0); bar(x0 - .035, x1 + .035, -d - .015, 0, zt, zt + .075, m, .020)
    for x in (x0, x1): bar(x - .032, x + .032, -d + .01, 0, zs[2] - .03, zt, mv, .014)
    for z in zs: bar(x0 - .01, x1 + .01, -d, 0, z - .042, z, m, .012)
    for k in mo.PLUSH: recess(f'plush-{k}', -.036)


# ---------- nightstand, desk
def nightstand():
    """Cream painted nightstand with a honey-wood top; doily and coaster are the spots of the cookies and the milk."""
    x0, x1, y, z = .15, 1.13, -.50, 1.58; w = mat('#EFE6D2', .5, .03, .04); top = calm(HONEY); contact(.64, -.30, .60, .36, k=.6)
    bar(x0 + .03, x1 - .03, y + .05, -.02, .16, z - .07, w, .02); bar(x0, x1, y, 0, z - .075, z, top, .024)
    for x in (x0 + .08, x1 - .08): bar(x - .045, x + .045, y + .06, y + .15, 0, .18, w, .012)
    for a, b in ((1.02, z - .12), (.60, .98), (.20, .56)): bar(x0 + .09, x1 - .09, y + .025, y + .06, a, b, painted('#E6DCC6'), .014); bar(x0 + .135, x1 - .135, y + .008, y + .04, a + .045, b - .045, painted('#F0E8D6'), .014); ball(((x0 + x1) / 2, y - .016, (a + b) / 2), .034, calm(HONEY_D))
    r = CUE['doily']; cx = rmid(r)[0] / 100; m = mat('#FFFDF5', .95, .02, .1, 60, sss=0); cy = plane(401, z); N = 120; R, q = .222, .205; v = [(cx, cy, z + .004)]; ye = y - .002          # lace doily, its front edge hangs over the edge of the top
    contact(cx, cy, R * 1.08, q * 1.1, z + .001, .35)
    for i in range(N): a = 2 * PI * i / N; k = .93 + .07 * abs(math.sin(a * 8)); v.append((cx + R * k * math.cos(a), max(cy + q * k * math.sin(a), ye), z + .004))
    mesh('doily', v, [(0, 1 + i, 1 + (i + 1) % N) for i in range(N)], m, False)
    for k, n in ((.82, 22), (.56, 14)): [cyl((cx + R * k * math.cos(a), cy + q * k * math.sin(a), z + .004), .010, .003, mat('#8FA6BC', .9, 0, 0), bev=0) for a in (2 * PI * (i + .5) / n for i in range(n)) if cy + q * k * math.sin(a) > ye + .02]
    r = CUE['coaster']; x, ry = rmid(r); cy = plane(ry - 1, z); contact(x / 100, cy, .155, .155, z + .001, .4); cyl((x / 100, cy, z + .010), .125, .020, mat('#3F6FA4', .5, .03, .03), bev=.006); tor((x / 100, cy, z + .021), .082, .009, mat('#FFF6E6', .5, 0, 0)); contact(x / 100, cy, .03, .03, z + .022, .1)


DK = (2.82, 3.86, -.46, 1.63)


def desk():
    x0, x1, y, z = DK; m, mv = calm(HONEY), calm(HONEY, True); bar(x0, x1, y, 0, z - .075, z, m, .024); bar(x0 + .05, x1 - .05, y + .068, -.02, z - .34, z - .07, m, .012)
    bar(x0 + .22, x1 - .22, y + .035, y + .08, z - .305, z - .105, calm('#C49C72'), .012); ball(((x0 + x1) / 2, y, z - .205), .032, brass())
    for x in (x0 + .09, x1 - .09): bar(x - .045, x + .045, y + .05, y + .14, 0, z - .07, mv, .014); bar(x - .04, x + .04, -.12, -.04, 0, z - .07, mv, .014); contact(x, y + .09, .11, .10, k=.5)
    lamp(); mailbox()


def lamp():
    """Small table lamp between the bed and the desk's free place, low enough to leave wall between it and the shelf."""
    z = DK[3]; x, y = 2.99, -.30; g = mat('#EFE4CE', .3, .04, .03); on = S['lamp']; contact(x, y, .15, .12, z + .002, .4)
    n = Nodes('shade'); q = n.add('SeparateXYZ', n.add('TexCoord').outputs['Generated']).outputs[2]; e = n.math('SUBTRACT', 1.2, n.math('MULTIPLY', n.math('ABSOLUTE', n.math('SUBTRACT', q, .40)), 1.1))
    m = n.done(n.add('AddShader', n.principled(hexc('#F0DDB0'), .9), n.add('Emission', hexc('#FF9A34'), n.math('MULTIPLY', e, .80 * on)).outputs[0]).outputs[0])
    with group((x, y, z), sc=.88):
        lathe((0, 0, 0), [(0, 0), (.095, 0), (.10, .02), (.05, .05), (.035, .09), (.065, .15), (.055, .21), (.018, .25), (.018, .33), (0, .33)], g); lathe((0, 0, .29), [(.168, 0), (.164, .012), (.100, .25), (.096, .25)], m)
        for a, b in ((.29, .167), (.54, .099)): tor((0, 0, a), b, .008, mat('#C79A54', .5, 0, 0))
    if on: halo((x, y - .2, z + .37), .70, '#FFA136', .34 * on ** .7, .2)


def mailbox():
    """Letters to Santa: a small red post box, an open letter tray on its top, an envelope on its front."""
    r = CUE['mailbox']; z = DK[3]; x = rmid(r)[0] / 100; y = plane(403, z); d = .17; m = mat('#B9443B', .4, .04, .03); m2 = mat('#93312C', .4, .03, 0); contact(x, y + d / 2, .20, .15, z + .002, .5); h = .355; w = .30
    bar(x - w / 2 - .012, x + w / 2 + .012, y - .012, y + d + .012, z, z + .040, m2, .010); bar(x - w / 2, x + w / 2, y, y + d, z + .03, z + h, m, .030)
    s = SPOT['letter']; lx = s['x'] / 100 + .17; yl = y - .016; zl = z_at(s['y'] + 23.4, yl); zt = z + h; dark = mat('#1E1214', .8, 0, 0); m3 = mat('#CB5247', .4, .04, .03)          # letter tray: the letter ends exactly at the front lip, as if it stood behind it
    bar(lx - .195, lx + .195, yl, y + d + .010, zt - .03, zt + .006, m2, .008); bar(lx - .175, lx + .175, yl + .010, y + .115, zt + .004, zt + .010, dark, 0)
    bar(lx - .195, lx + .195, yl - .012, yl + .008, zt - .03, zl, m3, .006); bar(lx - .195, lx + .195, y + .110, y + .135, zt - .02, zl + .075, m, .010); [bar(q - .010, q + .010, yl, y + .13, zt - .02, zl + .010, m, .006) for q in (lx - .186, lx + .186)]
    with group(P(x * 100, 388, y - .012), FACING): mo.envelope(.215, .150, .014)


# ---------- the bed
BX = (1.17, 2.73, -1.12)               # posts (middle of each), front


def bed():
    """Honey-wood bed: head board with its string of lights, a fat pillow with the teddy's head on it, a puffy quilt with a turned-back sheet."""
    a, b, yf = BX; m, mv = calm(HONEY), calm(HONEY, True); cx = (a + b) / 2; contact(cx, -.60, 1.0, .72, k=.75)
    for x in (a, b): cyl((x, -.09, z_at(338, -.09) / 2), .058, z_at(338, -.09), mv, bev=.012); ball((x, -.09, z_at(335, -.09)), .068, m)
    z0, z1, z2 = .9, z_at(362, -.10), z_at(344, -.10); extr([(a, z0, 1), (b, z0, 1), (b, z1, 1), (b - .30, z1 + .13), (cx, z2 + .03), (a + .30, z1 + .13), (a, z1, 1)], .07, m, (0, -.10, 0), bev=.018)
    bar(a, b, yf + .05, -.06, .72, .80, mat('#3A2C26', .9), 0); [bar(x - .03, x + .03, yf + .05, -.06, .62, .86, m, .012) for x in (a, b)]
    bar(a + .0, b - .0, -.10, -.06, 0, .8, mat('#6A6072', .9, 0, 0), 0)                                                          # the dark under the bed
    hx = .765; Y0, Y1 = -.20, -1.06; top = lambda u, t: (lambda y, ry: V((cx + u * hx, y, z_at(ry, y))))(Y0 + (Y1 - Y0) * t, 388 + 96 * t)
    FOLDS = ((.022, .66, .20, .045, -.45, .40), (.020, .88, -.16, .045, .45, .42))
    folds = lambda u, t: sum(h * (math.exp(-((t - a - b * u) / s) ** 2) - .45 * math.exp(-((t - a - b * u - 1.9 * s) / s) ** 2)) * math.exp(-((u - c) / w) ** 4) for h, a, b, s, c, w in FOLDS)          # soft ridges with a dip beside them
    def quilt(m, t0, t1, lift, puff, nu, nv, name, uw=1.0):
        v = []
        for j in range(nv + 1):
            for i in range(nu + 1):
                u = (i / nu * 2 - 1) * uw; t = t0 + (t1 - t0) * j / nv; p = top(u, t); e = min(1, (1 - abs(u) / uw) / .16); fall = (1 - math.sqrt(max(0, 1 - (1 - e) ** 2))) * .24; q = abs(math.sin((u / uw + 1) / 2 * PI * 6)) * abs(math.sin(PI * (t - t0) / (t1 - t0) * 4)) if puff else 0
                w = .012 * math.sin(u * 7 + t * 9) + .010 * math.sin(u * 13 - t * 15) + (folds(u, t) * max(0, min(1, (t - .39) / .08)) if puff else 0); n_ = V((0, -.42, .90)); v.append(p + n_ * (lift + puff * q ** .50 + w - (.03 * (1 - min(1, min(j, nv - j) / 4)))) - V((0, 0, fall)))
        o = mesh(name, v, [(j * (nu + 1) + i, (j + 1) * (nu + 1) + i, (j + 1) * (nu + 1) + i + 1, j * (nu + 1) + i + 1) for j in range(nv) for i in range(nu)], m); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .03; return o
    quilt(mat('#F6F1E4', .9, .02, .1, 30), .0, .30, .02, 0, 60, 14, 'sheet', 1.0); quilt(mat('#6093C8', .92, .07, .55, 95, sheen=.35), .285, 1.0, .055, .088, 160, 150, 'quilt', 1.02); quilt(mat('#FBF5E6', .9, .02, .12, 30), .15, .285, .125, 0, 60, 10, 'fold', 1.03)
    quilt(mat('#A9C4DE', .92, .04, .2, 50, sheen=.3), .275, .385, .150, 0, 60, 12, 'cuff', 1.035); stitch = mat('#8FB2D6', .9, .02, .2, 60, sss=0)        # the quilt's turned-back edge, its pale lining up; small stars sewn on every other pad
    lie = lambda u, t, h: top(u, t) + V((0, -.42, .90)) * (.055 + h + .012 * math.sin(u * 7 + t * 9) + .010 * math.sin(u * 13 - t * 15) + folds(u, t) * max(0, min(1, (t - .39) / .08)))
    for i in range(1, 6):                                                    # a stitched dimple where four pads meet
        for j in range(1, 4): ball(lie((i / 3 - 1) * 1.02, .285 + .715 * j / 4, .006), .017, mat('#4B739F', .9, 0, .1), (1, .8, .5))
    for r_ in range(1, 4):
        for c_ in range(1, 5):
            if (r_ + c_) % 2: continue
            u, t = ((c_ + .5) / 3 - 1) * 1.02, .285 + .715 * (r_ + .5) / 4
            with group(lie(u, t, .098), (-.96, 0, 0)): mo.star_emblem(.052, stitch, (0, 0, 0), .010)
    r = CUE['pillow']; x, ry = rmid(r); y = -.34                                                                                      # pillow: a fat cushion, turned to the viewer
    with group(P(x, ry - 1, y), (-.62, 0, 0)):
        N, M, v = 60, 30, []; se = lambda c, e: math.copysign(abs(c) ** e, c)
        for j in range(M + 1):
            f = -PI / 2 + PI * j / M
            for i in range(N): a_ = 2 * PI * i / N; c = se(math.cos(f), .9); v.append((.44 * se(math.cos(a_), .42) * c * (1 - .04 * abs(math.sin(a_))), .115 * se(math.sin(f), .9), .185 * se(math.sin(a_), .42) * c))
        mesh('pillow', v, [(j * N + i, j * N + (i + 1) % N, (j + 1) * N + (i + 1) % N, (j + 1) * N + i) for j in range(M) for i in range(N)], mat('#FFF9EC', .92, .02, .12, 24))
        with group((0, -.112, .058), sc=.78): mo.teddy_patch(mat('#8A5630', .95, .08, .3, 55, sss=0))
    pts = [P(x, y, -.17) for x, y in ((134, 349), (145, 357), (161, 353), (178, 350), (195, 353), (212, 350), (229, 353), (245, 357), (256, 349))]; line = [it.curve(pts, q / 80) for q in range(81)]; tube(line[::4], .007, lr.WIRE())
    for q in lr.along(line, .150)[1:]: lr.bulb(q + V((0, -.03, -.035)), r=.026)


def footboard():
    """Front layer: two posts with knobs, an arched panel (ry 480 to 542) and, on the left post, the arm the stocking hangs from."""
    a, b, y = BX; m, mv = calm(HONEY), calm(HONEY, True); zt = z_at(474, y); cx = (a + b) / 2
    for x in (a, b): bar(x - .058, x + .058, y - .05, y + .06, 0, zt, mv, .020); ball((x, y, zt + .035), .066, m)
    zu, zo = z_at(541, y), z_at(484, y); extr([(a, zu, 1), (b, zu, 1), (b, zo, 1), (cx + .35, zo + .035), (cx, zo + .045), (cx - .35, zo + .035), (a, zo, 1)], .075, m, (0, y, 0), bev=.018)
    bar(a + .13, b - .13, y - .048, y - .02, zu + .10, zo - .10, painted('#E3D8C0'), .012); bar(a + .19, b - .19, y - .062, y - .03, zu + .155, zo - .150, painted('#EFE6D2'), .014); mo.star_emblem(.115, painted('#DDD1B8'), (cx, y - .062, (zu + zo) / 2), .012); bar(a, b, y - .055, y + .03, zu - .005, zu + .06, m, .014)
    h = Home('stocking'); ring = h.at(-.095, 0, .745); g = mat('#F2BC44', .28, .02, 0, metal=.35); dk = mat('#6B4312', .5, 0, 0); yy = y - .075; z = z_at(480, yy); arm = [(a - .02, yy + .02, z), (ring[0] / 100 + .06, yy, z), (ring[0] / 100, yy, z)]; tube([V(p) + V((0, .02, -.004)) for p in arm], .031, dk); tube(arm, .024, g); ball((ring[0] / 100, yy, z), .034, g); cyl((a, y - .055, z), .055, .022, g, (PI / 2, 0, 0), .006)
    hook(ring[0], 480, ring, yy + .012, dk, .0195); hook(ring[0], 480, ring, yy - .008, g, .0145); ball(P(ring[0] + 2.5, ring[1] - 3.0, yy - .008), .021, g)


# ---------- floor
def arm_shadow():
    """The stocking arm's soft shadow on the drawers behind it."""
    import numpy as np
    from PIL import Image, ImageDraw, ImageFilter
    ring = Home('stocking').at(-.095, 0, .745); im = Image.new('L', (600, 360)); d = ImageDraw.Draw(im); q = lambda x, y: ((x - 66 + 3) * 10, (y - 470 + 4) * 10); d.line([q(ring[0], ring[1]), q(ring[0], 480), q(113, 480)], fill=255, width=42, joint='curve'); a = np.asarray(im.filter(ImageFilter.GaussianBlur(16)), float) / 255 * .42
    c = np.zeros((360, 600, 4)); c[..., :3] = (.16, .14, .20); c[..., 3] = a; c[:, 460:, 3] = 0; decal('armshadow', c, 66, 470, 60, 36, -.52)


def slipper_mat():
    """Small blue mat with the two soles in cream felt, exactly under the slippers."""
    r = CUE['slipper-mat']; x, ry = rmid(r); c = F(x, ry - 4.5); contact(c.x, c.y, .36, .27, .002, .3); cyl((c.x, c.y, .010), 1, .020, felt('#3F6590'), bev=0).scale = (r[2] / 200, .23, 1); lr.braid(c.x, c.y, r[2] / 200 - .012, .218, .022, wool('#F1E6CC'), .014)
    h = Home('slippers'); o = h.foot(.022)
    for x, y in mo.SOLES:
        with group((o.x + x * h.k, o.y + y * h.k, .020), sc=h.k * .93): mo.sole(felt('#F3E7CB'), h=.012)


def round_rug():
    """Big round braided rug, oatmeal with a calm blue edge."""
    c = F(195, 770); A = 1.86; n = 24; step = A / n; knit = lambda h: mat(h, .95, .08, .7, 34, sheen=.3); contact(c.x, c.y, A * 1.06, A * 1.06, .001, .3); cyl((c.x, c.y, .008), A - step, .016, knit('#D8D2C4'), bev=0)
    ring = {0: '#6A8DAF', 1: '#6A8DAF', 2: '#E6E0D2', 3: '#6A8DAF'}
    for i in range(n): t = A - step * (i + .5); lr.braid(c.x, c.y, t, t, step * .56, knit(ring.get(i, '#DDD7C9' if i % 2 else '#D5CFC0')), .02)


def gift_rug():
    """The present's place: a little oval mat of dark green felt with a cream edge and a flat gold bow."""
    r = CUE['gift-rug']; x, ry = rmid(r); c = F(x, ry); a, b = r[2] / 200, r[3] / 100; contact(c.x, c.y, a * 1.12, b * 1.2, .001, .35); cyl((c.x, c.y, .012), 1, .024, wool('#2F5B4B'), bev=0).scale = (a, b, 1); lr.braid(c.x, c.y, a - .014, b - .014, .026, wool('#EFE0BC'), .016); g = mat('#F4CF77', .45, .02, 0)
    with group((c.x, c.y + .115, .030), FLAT):
        for s in (-1, 1): tube([(s * .02, 0, 0), (s * .09, 0, .080), (s * .20, 0, .072), (s * .21, 0, .0), (s * .10, 0, -.012)], .018, g, True); tube([(0, 0, 0), (s * .08, 0, -.050), (s * .17, 0, -.086)], .017, g)
        ball((0, -.01, .005), .032, g, (1.1, .6, 1))


def track_and_train():
    """A real wooden loop with two grooves; two carriages wait on it, the first one's brass hook held out for the engine."""
    zr = .070; ry0, ry1 = 779, 806; c = F(200, (ry0 + ry1) / 2); R = (ry1 - ry0) / 100; L = 1.50 - R; w = .115; m, d = wood('#D39A58'), mat('#8C6238', .8, 0, 0); N = 140; per = 4 * L + 2 * PI * R
    def path(s, o=0):
        s = s % per; r = R + o
        if s < 2 * L: return V((c.x - L + s, c.y + r, 0))
        s -= 2 * L
        if s < PI * R: a = PI / 2 - s / R; return V((c.x + L + r * math.cos(a), c.y + r * math.sin(a), 0))
        s -= PI * R
        if s < 2 * L: return V((c.x + L - s, c.y - r, 0))
        a = -PI / 2 - (s - 2 * L) / R; return V((c.x - L + r * math.cos(a), c.y + r * math.sin(a), 0))
    def band(o0, o1, z0, z1, mt, nm):
        v = []
        for i in range(N): s = per * i / N; v += [path(s, o0) + V((0, 0, z0)), path(s, o0) + V((0, 0, z1)), path(s, o1) + V((0, 0, z1)), path(s, o1) + V((0, 0, z0))]
        q = mesh(nm, v, [(i * 4 + j, ((i + 1) % N) * 4 + j, ((i + 1) % N) * 4 + j + 1, i * 4 + j + 1) for i in range(N) for j in range(3)], mt, False); b = q.modifiers.new('b', 'BEVEL'); b.width = .008; b.segments = 2; b.limit_method = 'ANGLE'
    band(-w * 1.12, w * 1.12, .026, .026, mat('#5B4634', .9, 0, 0), 'shade'); n_ = 40
    for i in range(n_): p, q = path(per * i / n_), path(per * i / n_ + .02); box(p + V((0, 0, .036)), (.055, w * 2.75, .034), wood('#9A6B3E'), .008, (0, 0, math.atan2(q.y - p.y, q.x - p.x)))          # sleepers
    band(-w, w, .024, .024 + zr, m, 'track'); [band(o - .013, o + .013, .03, .0255 + zr, d, 'groove') for o in (-.062, .062)]
    for s in (0, L, 2 * L, 2 * L + PI * R / 2, 2 * L + PI * R, 3 * L + PI * R, 4 * L + PI * R, 4 * L + 1.5 * PI * R): a, b = path(s, -w), path(s, w); tube([a + V((0, 0, .0265 + zr)), b + V((0, 0, .0265 + zr))], .005, d)
    y = c.y + R - .04; z = .024 + zr; g = brass(); r = CUE['train-coupling']; q = PI / 2; cols = (('#4F86B8', 1.63), ('#E0A53A', 2.12)); wh = mat('#EADBB8', .4, .03, 0); k = mat('#3A3340', .5, 0, 0)
    for n, (h, x) in enumerate(cols):
        mt = mat(h, .4, .04, .03); contact(x, y - .02, .25, .16, z + .002, .4); bar(x - .20, x + .20, y - .09, y + .09, z + .055, z + .095, k, .010); bar(x - .19, x + .19, y - .095, y + .095, z + .09, z + (.20 if n == 0 else .22), mt, .016)
        for a in (-.115, .115):
            for s in (-1, 1): cyl((x + a, y + s * .095, z + .055), .055, .030, wh, (q, 0, 0), .008); cyl((x + a, y + s * .112, z + .055), .018, .008, k, (q, 0, 0), .002)
        if n == 0: [box((x + a, y + b, z + .20 + e / 2), (e, e, e), wood(t), .014, (0, 0, u)) for a, b, e, t, u in ((-.10, 0, .115, '#F0DDB4', .2), (.03, .02, .125, '#6FA88A', -.15), (.125, -.02, .095, '#F0DDB4', .3))]
        else: extr([(-.225, .0, 1), (.225, .0, 1), (.19, .050), (0, .080), (-.19, .050)], .21, mat('#5E8F78', .45, .03, .03), (x, y, z + .215), bev=.016); bar(x - .055, x + .055, y - .100, y - .09, z + .115, z + .19, wh, .004)
    tube([(1.83, y, z + .075), (1.875, y, z + .070), (1.92, y, z + .075)], .014, g); tube([(1.44, y - .03, z + .075), (1.385, y - .04, z + .075), (1.350, y - .045, z + .078), (1.342, y - .045, z + .115), (1.365, y - .045, z + .130)], .0165, g)


# ---------- toy chest, bin (front layer)
def toy_chest():
    """Sage toy chest: lid ry 548 to 562, foot ry 616; rope handles, cream boards. Front layer."""
    x0, x1, yf, yb = 2.86, 3.84, -1.70, -1.44; h = z_at(562, yf); m, w = mat(SAGE, .5, .05, .05, 8), mat('#EFE6D0', .5, .03, .03); bar(x0 + .02, x1 - .02, yf + .02, yb, .02, h - .10, m, .020); bar(x0 - .02, x1 + .02, yf - .02, yb, h - .11, h, mat('#8FB09B', .5, .05, .05, 8), .028)
    for z in (.085, h - .175): bar(x0 + .01, x1 - .01, yf - .002, yf + .03, z - .032, z + .032, w, .010)
    for x in (x0 + .18, x1 - .18): cyl((x, yf + .006, h * .5), .026, .02, calm(HONEY_D), (PI / 2, 0, 0), .004)
    tube([(x0 + .20, yf - .01, h * .50), (x0 + .34, yf - .03, h * .39), (x1 - .34, yf - .03, h * .39), (x1 - .20, yf - .01, h * .50)], .017, mat('#E4CF9E', .9, .1, .4, 60))
    mx = (x0 + x1) / 2; l, l2, g = mat('#8A5836', .6, .08, .12, 30), mat('#6E4228', .6, .05, .1, 30), mat('#F0BC48', .3, .03, 0, metal=.35)          # a leather strap over the lid, held by a padlock: shut
    bar(mx - .062, mx + .062, yf - .034, yb, h - .002, h + .012, l, .005); bar(mx - .062, mx + .062, yf - .036, yf - .015, h - .15, h + .010, l, .006); bar(mx - .062, mx + .062, yf - .024, yf + .002, .10, h - .13, l2, .006)
    tor((mx, yf - .052, h - .175), .040, .012, mat('#C9CED6', .3, 0, 0, metal=.6), (PI / 2, 0, 0), (1, 1.25, 1)); bar(mx - .066, mx + .066, yf - .085, yf - .035, h - .305, h - .185, g, .016); cyl((mx, yf - .087, h - .235), .016, .008, mat('#4A3010', .6, 0, 0), (PI / 2, 0, 0), .001); bar(mx - .006, mx + .006, yf - .090, yf - .084, h - .275, h - .235, mat('#4A3010', .6, 0, 0), .001)


def bin_(front):
    """Woven bin for scraps: rim ry 604 to 634, foot ry 688. front: the wall towards the viewer with a sign, a crumpled sheet. Behind it a bed of torn paper."""
    cx, cy, H = .47, -2.88, .665; a0, a1 = (PI, 2 * PI) if front else (0, PI); m1, m2 = mat('#CDA468', .75, .12, .3, 24), mat('#BB9054', .75, .12, .3, 24)
    size = lambda t: (.275 + .062 * t, .215 + .062 * t); p = lambda a, t, o=0: V((cx + (size(t)[0] + o) * math.cos(a), cy + (size(t)[1] + o) * math.sin(a), H * t)); rows, stakes = 12, 13
    for r in range(rows):
        t = (r + .5) / rows * .94 + .01; n = stakes * 4; [tube([p(a0 + (a1 - a0) * i / n, t + (.016 if s else -.016), .012 * math.cos(PI * i / 4 + PI * (r % 2) + PI * s) - .002) for i in range(n + 1)], .0165, m1 if (r + s) % 2 else m2) for s in (0, 1)]
    for k in range(stakes + 1): a = a0 + (a1 - a0) * k / stakes; tube([p(a, .0), p(a, .5), p(a, .97)], .014, m2)
    for q in range(2): n = 60; tw = lambda i, R: (R * math.cos(i * .75 + PI * q), R * math.sin(i * .75 + PI * q)); tube([p(a0 + (a1 - a0) * i / n, 1, .004 + tw(i, .015)[0]) + V((0, 0, tw(i, .017)[1])) for i in range(n + 1)], .021, m1 if q else m2)
    N, v = 40, []
    for j in range(7):
        for i in range(N + 1): v.append(p(a0 + (a1 - a0) * i / N, j / 6 * .97, -.026 if front else -.012))
    mesh('lining', v, [(j * (N + 1) + i, j * (N + 1) + i + 1, (j + 1) * (N + 1) + i + 1, (j + 1) * (N + 1) + i) for j in range(6) for i in range(N)], mat('#A07A48' if front else '#7A5A38', .95, .15, .4, 20))
    if front:
        with group(P(47, 658, cy - size(.75)[1] - .092), FACING): extr(rounded(.34, .30, .05), .024, mo.paint(mo.CREAM), bev=.006); crumple((-.050, -.016, .022), .092); sweet((.082, -.018, -.068))
        return
    contact(cx, cy, .40, .34, k=.6); rnd = random.Random(12); z = H * .80; mesh('bed', [(cx + .29 * math.cos(2 * PI * i / 40), cy + .23 * math.sin(2 * PI * i / 40), z - .02) for i in range(40)], [tuple(range(40))], mat('#8C877C', .95, .1, .3, 20)); tone = [mat(h, .9, .02, .05) for h in ('#F1ECDF', '#D9D3C4', '#C3CDD6', '#E7D9B8')]
    for i in range(60):                                                     # torn, crumpled bits of paper: the scraps lie on them
        a, r = rnd.uniform(0, 2 * PI), math.sqrt(rnd.random()); q = V((cx + .235 * r * math.cos(a), cy + .175 * r * math.sin(a), z + rnd.uniform(-.01, .035))); n = 5; s = rnd.uniform(.045, .075); pt = [V((s * rnd.uniform(.7, 1.1) * math.cos(2 * PI * j / n), s * rnd.uniform(.7, 1.1) * math.sin(2 * PI * j / n), rnd.uniform(-.02, .02))) for j in range(n)]
        o = mesh('scrap', [V((0, 0, .022))] + pt, [(0, 1 + j, 1 + (j + 1) % n) for j in range(n)], rnd.choice(tone), False); o.location = q; o.rotation_euler = (rnd.uniform(-.5, .5), rnd.uniform(-.5, .5), rnd.uniform(0, 6))


def crumple(c, r):
    """Sign: a sheet of paper crumpled into a ball: a lumpy outline in soft grey and two crease lines."""
    q = ((4, .80), (22, 1.02), (50, 1.0), (66, .80), (84, 1.04), (118, .98), (134, .78), (152, 1.03), (184, 1.0), (201, .80), (222, 1.02), (254, 1.04), (274, .82), (296, 1.02), (330, 1.0)); o = [(r * k * math.cos(math.radians(a)), r * k * math.sin(math.radians(a))) for a, k in q]; e = mat('#66717F', .8, 0, 0); at = lambda *p: [V((x, -.013, z)) for x, z in p]
    with group(c):
        extr([(x * 1.09, z * 1.09, 1) for x, z in o], .010, mat('#56616F', .8, 0, 0), bev=.001); extr([(x * .99, z * .99, 1) for x, z in o], .012, mat('#E4E7EA', .85, .02, .05), (0, -.004, 0), bev=.002)
        n = (-.02 * r, -.06 * r); tube(at(o[6], (-.42 * r, .16 * r), n), .0066, e); tube(at(n, (.36 * r, -.24 * r), o[13]), .0066, e); tube(at(o[3], (.12 * r, .36 * r), n), .0066, e)          # creases that meet


def sweet(c):
    """Sign: a small empty sweet wrapper, pink."""
    with group(c, (0, -.35, 0)):
        e, p = mat('#7A2450', .8, 0, 0), mat('#E8478B', .6, 0, 0)
        for k, y, m in ((1.0, 0, e), (.76, -.004, p)): extr([(x * k, z * k, 1) for x, z in ((-.078, .040), (-.030, .012), (-.030, .032), (.030, .032), (.030, .012), (.078, .040), (.078, -.040), (.030, -.012), (.030, -.032), (-.030, -.032), (-.030, -.012), (-.078, -.040))], .010, m, (0, y, 0), bev=.001)


def garland_line(): return [P(x * 100, 80 + 19 * abs(math.sin((x - .20) * PI / 1.25)) ** .9, -.24) for x in (-1.75 + .05 * i for i in range(150))]


def fairy_lights():
    """Fir garland under the ceiling rail in long swags, with warm bulbs and a few red berries."""
    rnd = random.Random(11); line = garland_line()
    for p in lr.along(line, .038): a = rnd.uniform(0, 2 * PI); s = rnd.choice((-1, 1)); lr.put_sprig(rnd, p, (s * .9, -.45 + .35 * math.cos(a), .6 * math.sin(a)), rnd.uniform(.15, .20), 'fine', 1.15)
    ls = lr.along([p + V((0, -.12, -.03)) for p in line], .30); tube([p + V((0, 0, .02 + .015 * (i % 2))) for i, p in enumerate(ls)], .007, lr.WIRE()); red = mat('#B4353A', .35, .05, 0)
    for p in ls: lr.bulb(p + V((0, -.02, -.045)), r=.034)
    for k in range(-1, 5): p = P(20 + 125 * k, 79, -.40); [ball(p + V((a, 0, b)), .032, red) for a, b in ((-.045, 0), (.042, .014), (0, -.046))]


# ---------- light
def lights():
    """Lamps on: blue evening everywhere, warmth in pools: the desk lamp, the string over the pillow, the tree, the string under the ceiling."""
    old = set(bpy.data.objects)
    light('SUN', (-3, -9, 9), S['sun'], S['sun_col'], .25, (2, 0, 0)); light('AREA', (5.5, -7, 6), S['fill'], S['fill_col'], 5, (2, -1, 1)); lib.ambient(S['amb_col'], S['amb'])
    light('SUN', (-.3, 3.4, 7.4), S['moon'], '#A9C8FF', .06, (.3, -3.4, 0)); light('AREA', (1.95, -1.15, 2.9), S['window'], '#A8CBFF', 1.0, (1.95, -3.2, 0))
    k = S['lamp']
    if k: light('POINT', (2.99, -.50, DK[3] + .27), 9 * k, '#FFA64C', .12); light('POINT', (2.99, -.30, DK[3] + .62), 1.2 * k, '#FFA84E', .10); light('AREA', (2.9, -1.4, 2.6), 14 * k, '#FFB562', .8, (2.6, -2.6, 0)).data.spread = math.radians(110)
    b = S['bed']; light('AREA', (1.95, -.45, z_at(350, -.45) + .25), 10 * b, '#FFB45E', .9, (1.95, -.75, 1.3)); light('POINT', (1.95, -.80, z_at(300, -.8)), .8 * b, '#FFB45E', .25)
    if S['top']:
        for p in lr.along(garland_line(), .60): light('POINT', p + V((0, -.16, -.12)), 1.1, '#FFA040', .10)                         # pools of amber round the bulbs, the lamp and the night light, blue in the corners
        light('POINT', P(298, 372, -.62), 17, '#FF9130', .25); light('POINT', P(106, 350, -.55), 16, '#FF9130', .22)
        halo(P(106, 352, -.05), 1.05, '#FF9428', .20, .02); halo(P(298, 372, -.05), 1.15, '#FF9428', .20, .02); [halo(P(x, 98, -.05), .75, '#FF9428', .09, .02) for x in range(-90, 500, 62)]
        light('AREA', (1.95, -1.7, z_at(60, -1.7)), 20, '#FFCB88', 2.2, (1.95, 0, z_at(10, 0))).data.spread = math.radians(100)                          # the ceiling
        light('AREA', (1.9, -2.6, 3.4), 46, '#FFBE6A', 1.4, (1.95, -3.8, 0)).data.spread = math.radians(100); light('AREA', (1.95, -4.4, 2.0), 13, '#FFC272', 1.4, (1.95, -1.1, .7)).data.spread = math.radians(80)          # floor and rug; foot of the bed
        light('POINT', (1.95, -1.15, z_at(262, -1.15)), 2.0, '#FFB45E', .3)                          # the tree
    for o in set(bpy.data.objects) - old: o.visible_camera = o.type != 'LIGHT'


def build():
    architecture(); window(); fairy_lights(); tree(); bookshelf(); gown_hook(); socket(); cubbies(); nightstand(); arm_shadow(); desk(); bed(); slipper_mat(); round_rug(); gift_rug(); track_and_train(); bin_(False)
    contact(3.35, -1.57, .60, .26, k=.65); [contact(x, BX[2], .12, .11, k=.55) for x in BX[:2]]
    with front_layer(): footboard(); toy_chest(); bin_(True)
    lights()


# ---------- output
def render(state, layer, px, samples, out, crop=None, threads=2):
    global S; S = lr.S = STATES[state]; t = time.time()
    s = lib.reset(); s.view_settings.exposure = S['expo']; s.cycles.max_bounces = 6; s.cycles.transparent_max_bounces = 24
    s.render.threads_mode = 'FIXED'; s.render.threads = threads
    s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = .012; s.cycles.sample_clamp_indirect = 6
    lr.FRONT_OBJECTS.clear(); build(); rect = crop or RECT
    if layer == 'front': rect = crop or FRONT; bake.only_visible(lr.FRONT_OBJECTS)
    bake.room_camera(rect, px); print('built', round(time.time() - t, 1), len(bpy.data.objects), flush=True)
    os.makedirs(out, exist_ok=True); bake.render(os.path.join(out, f'{layer}-{state}.png'), samples); print('rendered', layer, state, round(time.time() - t, 1), flush=True)


def feather(im, px):
    """Softens the front layer's edge by about a third of a room unit, so that it melts into the same pixels of the room picture."""
    from PIL import ImageFilter
    a = im.getchannel('A'); im.putalpha(a.filter(ImageFilter.GaussianBlur(.3 * px)).point(lambda v: max(0, min(255, round((v - 40) * 255 / 200))))); return im


def publish(src, q=82, R=None):
    from PIL import Image
    R = R or os.path.join(HERE, 'render'); os.makedirs(R, exist_ok=True); path = os.path.join(R, 'render.json')
    im = {s: Image.open(os.path.join(src, f'room-{s}.png')).convert('RGB') for s in STATES}; px = im['on'].width / RECT[2]
    for s in STATES: lr.fade(im[s], px).save(os.path.join(R, f'room-{s}.webp'), 'WEBP', quality=q, method=6)
    fr = {s: Image.open(os.path.join(src, f'front-{s}.png')).convert('RGBA') for s in STATES}; fx = fr['on'].width / FRONT[2]; fr = {s: feather(i, fx) for s, i in fr.items()}
    bb = fr['on'].getchannel('A').point(lambda a: 255 if a > 2 else 0).getbbox()
    for s in STATES: fr[s].crop(bb).save(os.path.join(R, f'front-{s}.webp'), 'WEBP', quality=q, method=6, alpha_quality=92)
    data = json.load(open(path)) if os.path.exists(path) else {}
    data.update(room={'off': 'room-off.webp', 'on': 'room-on.webp', 'rect': RECT}, edge=EDGE, front={'off': 'front-off.webp', 'on': 'front-on.webp', 'rect': [round(FRONT[0] + bb[0] / fx, 3), round(FRONT[1] + bb[1] / fx, 3), round((bb[2] - bb[0]) / fx, 3), round((bb[3] - bb[1]) / fx, 3)]}, thumb='thumb.webp')
    if not os.path.exists(os.path.join(R, 'thumb.webp')): lr.thumb(im['on'], px, R)
    bake.write_manifest(path, data); print({f: os.path.getsize(os.path.join(R, f)) for f in sorted(os.listdir(R)) if f.endswith('.webp')}, data['front'])


if __name__ == '__main__':
    a = dict(x.split('=', 1) for x in sys.argv[1:])
    if 'publish' in a: publish(a['publish'], int(a.get('q', 82)), a.get('to'))
    elif 'thumb' in a:
        from PIL import Image
        im = Image.open(a['thumb']).convert('RGB'); lr.thumb(im, im.width / 390, a.get('to') or os.path.join(HERE, 'render'), (0, 0))
    else: render(a.get('state', 'on'), a.get('pass', 'room'), float(a.get('px', 1)), int(a.get('samples', 24)), a.get('out', '/tmp/bedroom'), [float(v) for v in a['crop'].split(',')] if 'crop' in a else None, int(a.get('threads', 2)))
