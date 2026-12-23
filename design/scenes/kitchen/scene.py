"""The country kitchen on christmas eve: the complete set, in two light states and two layers, from one model.

python scene.py state=on|off pass=room|front px=2.5 samples=128 out=<dir> [crop=x,y,w,h] [threads=2]     renders <dir>/<pass>-<state>.png
python scene.py publish=<dir> [q=82] [to=<render dir>]     PNGs of <dir> -> room and front WebP, the thumb and the room's keys of render.json
python scene.py thumb=<composed 390 x 844 picture of the tidy room> [to=<render dir>]

One function per piece of furniture. Every spot and cue follows targets.json (SPOT, CUE); a number in a comment such as "ry 318" is a room coordinate.
Camera, bleed and helpers are the living room's (../living-room/scene.py, imported as lr). Kit: .claude/skills/scene-art/kit. Patterns: motifs.py, shared with the items.

Depths (y): wall 0, worktop front -.62, fridge -.78, crate -1.04..-1.60, table -2.60..-3.40, chair -3.58..-4.20. Heights: worktop 1.744, table 1.108, seat 1.0.
"""
import importlib.util, json, math, os, random, sys, time
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, '../../../.claude/skills/scene-art/kit')]
import bpy
from mathutils import Vector
import bake, lib
import motifs as mo
from lib import CA, F, P, SA, ball, box, cyl, extr, gold, group, hexc, lathe, light, mat, tor, tube, wood, woodv, wool


def _load(name, path):
    old = list(sys.path); spec = importlib.util.spec_from_file_location(name, os.path.join(HERE, path))
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); sys.path[:] = old; return m


lr = _load('living_room_scene', '../living-room/scene.py')
RECT, EDGE = lr.RECT, lr.EDGE
FRONT = [-122, 560, 632, 260]          # everything of the front layer lies inside
PI, V, FACING, z_at, mesh, Nodes, halo, contact, front_layer = lr.PI, lr.V, lr.FACING, lr.z_at, lr.mesh, lr.Nodes, lr.halo, lr.contact, lr.front_layer
LAYOUT = json.load(open(os.path.join(HERE, 'targets.json')))
SPOT = {i['id']: i['target'] for i in LAYOUT['items']}
CUE = {c['id']: c['rect'] for c in LAYOUT['cues']}

# strength of every light per state (names as in the living room, so that its helpers work)
STATES = {
    'on': dict(sun=1.02, sun_col='#FFE9C8', fill=42, fill_col='#FFDCB4', amb=.36, amb_col='#D3C8C4', moon=.30, sky=.74, window=8, bulbs=2.2, wash=40, strip=1.8, oven=1.0, spill=17, house=1.0, expo=.12),
    'off': dict(sun=.45, sun_col='#DDD9DA', fill=71, fill_col='#FFCDA6', amb=.43, amb_col='#B4B4C2', moon=.70, sky=.55, window=23, bulbs=0, wash=0, strip=0, oven=.22, spill=5, house=0, expo=.09),
}
S = STATES['on']
OAK, OAK_D, WHITE, SAGE, SAGE_D, CREAM, LINEN = '#BC8648', '#7A5231', '#F6EFE2', '#A3B294', '#7F8B75', '#F1E6D0', '#F5EDDD'
COUNTER, CD = 1.744, .62               # worktop height and depth: ry 409 (wall) to 440 (front edge)
TABLE, TY = 1.108, (-3.40, -2.60)      # table height, front and back: ry 594 to 634
FR = (2.98, 4.02, -.78)                # fridge: x0, x1, front
X0, X1 = -1.7, 5.6
calm = lambda h, v=False: mat(h, .55, .10, .05, 4, stretch=(5, 5, 1) if v else (1, 5, 5))          # quiet painted-looking wood for big background pieces
white = lambda: mat(WHITE, .5, .03, .03)
brass = lambda: mat('#D8A23C', .3, .04, 0, metal=.8)
steel = lambda: mat('#C9CDD0', .28, .02, 0, metal=.55)
mid = lambda b: (b['x'] + b['width'] / 2, b['y'] + b['height'] / 2)
foot = lambda b: b['y'] + b['height']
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


def slab(key, s, m, bev):
    """Shared bevelled box of size s, for tiles."""
    def fn(bm):
        lib.bmesh.ops.create_cube(bm, size=1); lib.bmesh.ops.scale(bm, vec=s, verts=bm.verts); lib.bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bev, segments=3, affect='EDGES', profile=.6)
    return lib.prim(key, fn, m)


def gingham(name, a, b, step, band=None, ground=LINEN, rough=.95):
    """Woven check in world x and z. band: (z0, z1), the check only there, on plain linen."""
    n = Nodes(name); q = n.add('SeparateXYZ', n.add('NewGeometry').outputs['Position']); X, Z = q.outputs[0], q.outputs[2]
    on = lambda v: n.math('GREATER_THAN', n.math('FRACT', n.math('DIVIDE', v, step)), .5)
    k = n.math('MULTIPLY', n.math('ADD', on(X), on(Z)), .5); c = n.mix(k, hexc(a), hexc(b))
    if band:
        c = n.mix(n.math('MULTIPLY', n.math('GREATER_THAN', Z, band[0]), n.math('LESS_THAN', Z, band[1])), hexc(ground), c)
        for e in band: c = n.mix(n.math('LESS_THAN', n.math('ABSOLUTE', n.math('SUBTRACT', Z, e)), .008), c, hexc(b))
    w = n.add('TexNoise', None, None, 70.0, 2.0); bump = n.add('Bump', .25, .01); n.set(bump.inputs['Height'], w.outputs[0])
    return n.done(n.principled(c, rough, bump.outputs[0]))


# ---------- architecture
WIN = (.24, 1.34, z_at(228, 0), z_at(126, 0))              # x0, x1, z0, z1 of the window opening
SILL = z_at(234, -.17)                                     # sill top: ry 226 to 247


def architecture():
    """Warm cream plaster, calm cream wall tiles behind the worktop (ry 254 to 409), a floor of muted stone tiles."""
    lr.slab_with_holes(-12, 16, -.4, 18, [WIN], 0, .22, mat('#EEDDB9', .93, .015, .10, 26), 'wall')
    bar(X0, X1, -.02, .016, z_at(68, 0), z_at(68, 0) + 2, mat('#E2D0AE', .9, .04, .08, 30), 0)       # plain frieze and rail as in the living room
    for z, d, h in ((68, .16, .10), (75, .11, .07)): box(((X0 + X1) / 2, -d / 2, z_at(z, -d)), (X1 - X0, d, h), mat('#FBF3E4', .5, .03, .04), .025)
    rnd = random.Random(5); zt = z_at(256, 0); tiles = [mat(h, .30, .03, .03, 6) for h in ('#F6EAD0', '#F2E4C8', '#F8EED7', '#EFE0C2')]
    bar(X0, X1, -.010, 0, .2, zt, mat('#CFC3AD', .9, 0, 0), 0); w, h = .30, .1515; n = math.ceil((zt - .2) / h)
    for j in range(n):
        for i in range(round((X1 - X0) / w) + 1):
            if zt - (j + 1) * h < COUNTER - .2 and X0 + (i + .5 * (j % 2)) * w < 2.7: continue
            o = slab('tile', (w - .012, .03, h - .012), rnd.choice(tiles), .007); o.location = (X0 + (i + .5 * (j % 2)) * w, -.012 + rnd.uniform(-.002, .002), zt - (j + .5) * h); o.rotation_euler = (rnd.uniform(-.012, .012), 0, 0)
    bar(X0, X1, -.045, 0, zt, zt + .035, mat('#E3D7BF', .35, .03, 0), .012)
    mesh('subfloor', [(X0, 0, -.012), (X1, 0, -.012), (X1, -7.6, -.012), (X0, -7.6, -.012)], [(0, 3, 2, 1)], mat('#A08D79', .9, 0, 0))
    a = [mat(h, .62, .10, .10, 5) for h in ('#C6AB8A', '#C2A685', '#CAB091')]; b = [mat(h, .62, .10, .10, 5) for h in ('#B69472', '#B28F6D', '#BA9A79')]; w = .62
    for r in range(13):
        for c in range(13): o = slab('stone', (w - .010, w - .010, .1), rnd.choice((a, b)[(r + c) % 2]), .012); o.location = (X0 + (c + .5) * w - .2, .1 - (r + .5) * w, -.05 + rnd.uniform(-.002, .002))


def outside():
    """Evening behind the glass: dusk sky, snowy hills, hazy firs, one cottage with lit windows. Emission only."""
    x0, x1, z0, z1 = WIN; cx = (x0 + x1) / 2; on = S['sky']; em = lambda h, k=1.0: mat(h, .9, 0, 0, emit=k * on)
    n = Nodes('sky'); z = n.add('SeparateXYZ', n.add('NewGeometry').outputs['Position']).outputs[2]; q = n.math('DIVIDE', n.math('SUBTRACT', z, z_at(222, 2.4)), z_at(124, 2.4) - z_at(222, 2.4))
    mesh('sky', [(cx - 2, 2.4, 1), (cx + 2, 2.4, 1), (cx + 2, 2.4, 6), (cx - 2, 2.4, 6)], [(0, 1, 2, 3)], n.done(n.add('Emission', n.ramp(q, ((0, '#D9A9A8'), (.22, '#A99AC0'), (.55, '#5F78B4'), (1, '#2B447F'))), on).outputs[0]))
    rnd = random.Random(8)
    for i in range(14): ball((rnd.uniform(x0, x1), 2.2, z_at(rnd.uniform(134, 178), 2.2)), rnd.choice((.006, .009)), em('#FFF3D8', 1.4))
    ball((cx - .55, 1.7, z_at(232, 1.7)), .8, em('#8FA3CF', .9), (1.3, .1, .48)); ball((cx + .50, 1.5, z_at(238, 1.5)), .8, em('#A9BCE0', .95), (1.2, .1, .50)); ball((cx - .1, 1.0, z_at(250, 1.0)), .9, em('#D3DFF4', .95), (1.4, .1, .42))
    for x, ry, k, m1, m2 in ((-.44, 208, .30, '#4D6A96', '#A9BEE2'), (-.26, 212, .22, '#4D6A96', '#A9BEE2'), (.48, 210, .30, '#3F5C86', '#B8CAE8')):
        for i in range(3): p = (cx + x, 1.2 - .02 * i, z_at(ry, 1.2) + k * (.25 + .40 * i)); cyl(p, k * (.46 - .11 * i), k * .60, em(m1, .9), r2=0, bev=0); cyl((p[0], p[1] - .03, p[2] + k * .13), k * (.25 - .06 * i), k * .32, em(m2, .95), r2=0, bev=0)
    hx, hz = cx + .20, z_at(212, 1.1); bar(hx - .13, hx + .13, 1.1, 1.15, hz, hz + .15, em('#5B557A', 1.0), .004)                            # cottage
    extr([(-.17, .13, 1), (.17, .13, 1), (0, .29, 1)], .05, em('#E6ECF8', .95), (hx, 1.12, hz), bev=.006)
    for s in (-1, 1): bar(hx + s * .06 - .026, hx + s * .06 + .026, 1.085, 1.1, hz + .045, hz + .105, em('#FFC56A', 1.9), .004)
    for i in range(26): ball((rnd.uniform(x0, x1), .35, z_at(rnd.uniform(130, 222), .35)), rnd.choice((.007, .010, .014)), em('#FFFFFF', 1.0))


def window():
    """White window with a deep sill, a short sage gingham valance and a small wreath; the lace doily is the candy jar's spot."""
    x0, x1, z0, z1 = WIN; cx = (x0 + x1) / 2; w = white(); outside()
    for x in (x0, x1): bar(x - .06, x + .06, -.05, .06, z0 - .02, z1 + .05, w)
    bar(x0 - .06, x1 + .06, -.06, .06, z1 - .02, z1 + .08, w); bar(cx - .02, cx + .02, .05, .10, z0, z1, w, .01); zb = z0 + (z1 - z0) * .50; bar(x0, x1, .05, .10, zb - .017, zb + .017, w, .01)
    for x in (x0 + .02, x1 - .02): bar(x - .022, x + .022, .04, .11, z0, z1, w, .01)
    bar(.05, 1.44, -.44, .05, SILL - .065, SILL, calm('#A87B4C'), .024); bar(x0 - .02, x1 + .02, -.12, 0, SILL - .13, SILL - .065, w, .016)
    # valance on a brass rod: ry 116 to 142
    zr = z_at(117, -.13); tube([(.08, -.13, zr), (cx, -.13, zr), (1.49, -.13, zr)], .016, brass())
    for x in (.08, 1.49): ball((x, -.13, zr), .032, brass())
    nu, nv, v = 180, 10, []
    for j in range(nv + 1):
        for i in range(nu + 1): t, u = j / nv, i / nu; a = u * 2 * PI * 12; v.append((.13 + 1.31 * u, -.14 - .026 * math.cos(a) * (.6 + .4 * t), zr + .045 - (.30 + .018 * math.cos(u * 2 * PI * 12)) * t))
    o = mesh('valance', v, [(j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i) for j in range(nv) for i in range(nu)], gingham('valance', '#F3EBDA', '#8FA08A', .075)); q = o.modifiers.new('s', 'SOLIDIFY'); q.thickness = .012
    doily(); wreath()


def doily():
    """Round lace doily, flat on the sill and foreshortened like it, clear of the window frame; the jar stands in its middle, one lace tip is folded over the edge (ry 229 to 251)."""
    r = CUE['doily']; x = rmid(r)[0] / 100; m = mat('#EADCBE', .95, .02, .15, 60, sss=0); R, y, ye = .190, -.258, -.443; z = SILL + .004; N = 120; v = [(x, y, z)]
    contact(x, y, R * 1.10, R * 1.08, SILL + .001, .34)
    for i in range(N): a = 2 * PI * i / N; k = .925 + .075 * abs(math.sin(a * 7)); v.append((x + R * k * math.cos(a), max(y + R * k * math.sin(a), ye), z))
    mesh('doily', v, [(0, 1 + i, 1 + (i + 1) % N) for i in range(N)], m, False); hole = mat('#A98F68', .9, 0, 0)
    for k, n, q in ((.84, 21, .010), (.60, 14, .012), (.34, 8, .010)):
        for i in range(n): a = 2 * PI * (i + .5) / n; p = y + R * k * math.sin(a); p > ye + .02 and cyl((x + R * k * math.cos(a), p, z), q, .003, hole, bev=0)
    f = -.4455; extr([(-.074, .004, 1), (.074, .004, 1), (.060, -.016), (.030, -.026), (0, -.046), (-.030, -.026), (-.060, -.016)], .007, m, (x, f, SILL), bev=.002)          # the tip over the edge
    for q, h in ((-.036, -.010), (0, -.022), (.036, -.010)): cyl((x + q, f - .004, SILL + h), .008, .003, hole, (PI / 2, 0, 0), 0)


def wreath():
    rnd = random.Random(4); c = P(79, 178, -.10); R = .125
    for ring, k in ((0, 30), (1, 30), (2, 26)):
        for i in range(k): a = 2 * PI * i / k + ring * .1; o = V((math.cos(a), 0, math.sin(a))); t = V((-math.sin(a), 0, math.cos(a))); lr.put_sprig(rnd, c + o * R + V((0, -.02 - ring * .025, 0)), t + o * rnd.uniform(-.55, .6) + V((0, -.25 * ring - .1, 0)), .125, 'wreath', 1.35)
    tube([c + V((0, 0, R)), P(79, 146, -.10)], .008, wool('#B9635A'))
    for i in range(7): a = PI / 2 + 2 * PI * (i + .5) / 7; lr.bulb(c + V((R * math.cos(a), -.15, R * math.sin(a) + .05)), r=.020, glow=False) if abs(a - 1.5 * PI) > .3 else None
    if S['bulbs']: halo(c, .30, '#FFA63A', .22, .3)
    with group(c + V((0, -.25, -R + .05)), FACING): lr.pt.big_bow((0, 0, -.02), mat('#B8544B', .7, .08, .1, 40), .125)


KEEP = []                               # things whose colour must hold beside the bulbs


def own(h, k):
    """A colour that holds next to a bulb: half its own faint light, half dark paint, so that the bulb cannot bleach it."""
    n = Nodes('own'); return n.done(n.add('AddShader', n.principled(n.mix(.68, hexc(h), hexc('#1A0C04')), .7), n.add('Emission', hexc(h), k * (1.0 if S['bulbs'] else .62)).outputs[0]).outputs[0])


def garland():
    """The living room's garland, with dried orange slices on a thread between the bows."""
    old = set(bpy.data.objects); lr.garland_top()
    for o in set(bpy.data.objects) - old: o.visible_shadow = bool(o.data and o.data.users < 9 and False)          # its broken shadow made patches on the plaster above the rack
    KEEP[:] = [o for o in set(bpy.data.objects) - old if o.data and any(m and m.name.startswith('#B4453C') for m in getattr(o.data, 'materials', []))]
    peel, flesh, pith = own('#A84E08', .22), own('#DC7410', .30), own('#E6C084', .20)
    for x, ry in ((-94, 108), (156, 110), (204, 118), (262, 110), (420, 112)):
        p = P(x, ry, -.62); old = set(bpy.data.objects); tube([p, P(x, 88, -.50)], .005, mat('#8C6B42', .8, 0, 0))
        with group(p, FACING):
            cyl((0, 0, 0), .082, .026, peel, (PI / 2, 0, 0), .008); cyl((0, -.006, 0), .072, .022, pith, (PI / 2, 0, 0), .002)
            for i in range(8): a = 2 * PI * i / 8; b = .30; extr([(.012 * math.cos(a), .012 * math.sin(a), 1), (.064 * math.cos(a - b), .064 * math.sin(a - b)), (.064 * math.cos(a + b), .064 * math.sin(a + b))], .012, flesh, (0, -.016, 0), bev=.002)
        for o in set(bpy.data.objects) - old: o.visible_shadow = False; o.type != 'EMPTY' and KEEP.append(o)


# ---------- wall: utensil rail, spice rack, pegboard, rolling-pin brackets
RING = {'spoon': (10.95, 4.8), 'spatula': (10.95, 6.2), 'whisk': (10.95, 6.2), 'mitts': (18.9, 6.2)}      # middle of the hole in the hanging ring, in the item's box


def hook(item, ry0, y, m, r=.0105):
    """Hook from ry0 down; its bend lies in the ring of the hung thing, its short tip ends just above it."""
    b = SPOT[item]; x, ry1 = (b['x'] + RING[item][0]) / 100, b['y'] + RING[item][1]; q = lambda dx, ry: V((x + dx, y, z_at(ry, y)))
    tube([q(-.004, ry0), q(-.004, ry1 - 2.4), q(.001, ry1 - .2), q(.012, ry1 + .3), q(.022, ry1 - .5), q(.026, ry1 - 3.0)], r, m)


def utensil_rail():
    y = -.10; g = brass(); z = z_at(268, y); tube([(.09, y, z), (.75, y, z), (1.42, y, z)], .020, g)
    for x in (.09, 1.42): ball((x, y, z), .034, g)
    for x in (.50, 1.02): tube([(x, 0, z), (x, y, z)], .016, g); cyl((x, -.03, z), .035, .012, g, (PI / 2, 0, 0), .003)
    for k, u in (('stripes', 'spoon'), ('holly', 'spatula'), ('flake', 'whisk')):
        x, ry = rmid(CUE[f'medal-{u}']); hook(u, ry + 6, y - .02, g)
        with group(P(x, ry, y - .055), FACING): mo.rail_medal(k)


RACK = (1.48, 2.92, .36)


def spice_rack():
    """Oak wall box with a flat top board (ry 148 to 166) and a deep free shelf with a light back, so that the glass of the jars shows; the label
    plates sit on the shelf's front board, a warm strip light runs under it (ry 238)."""
    x0, x1, d = RACK; oak = calm(OAK); zt = z_at(166, -d); zs = z_at(218, -.20)
    bar(x0, x1, -.04, 0, zs, zt, calm('#C9A67C'), 0); bar(x0 - .03, x1 + .02, -d, 0, zt - .075, zt, oak, .020)
    for x in (x0 + .02, x1 - .03): bar(x - .03, x + .03, -d + .02, 0, zs, zt - .05, calm(OAK, True), .014)
    bar(x0 - .02, x1 + .01, -d + .01, 0, zs - .06, zs, oak, .014); zp = z_at(228, -d)
    bar(x0 - .03, x1 + .02, -d - .02, -d + .03, zp - .105, zs + .010, oak, .016)
    k = S['strip']; n = Nodes('strip'); m = n.done(n.add('Emission', hexc('#FFC860'), 1.5).outputs[0]) if k else mat('#EFE0C0', .4, 0, 0)
    zl = zp - .125; cyl(((x0 + x1) / 2, -d + .04, zl), .020, x1 - x0 - .26, m, (0, PI / 2, 0), .004)
    for x in (x0 + .11, x1 - .12): cyl((x, -d + .04, zl), .027, .05, brass(), (0, PI / 2, 0), .006)
    if k: [halo((x0 + (x1 - x0) * q, -d, zl), .26, '#FFB850', .10, .1) for q in (.2, .4, .6, .8)]
    for k, j in (('star', 'cinnamon'), ('zigzag', 'ginger'), ('dots', 'cloves')):
        x, ry = rmid(CUE[f'plate-{j}']); contact(x / 100 + .02, -.17, .15, .13, zs + .002, .35)
        with group(P(x, ry, -d - .075), FACING): mo.jar_plate(k)


def pegboard():
    """Pale pine board with the painted outlines of the three cutters, a small brass peg at the top of each."""
    x0, x1 = 1.49, 2.90; z0, z1 = z_at(314, -.05), z_at(261, -.05); rim = calm(OAK); y = -.05
    bar(x0, x1, y, 0, z0, z1, mat('#E2D3B4', .7, .05, .06, 9), .012)
    for a, b, c, d in ((x0 - .02, x1 + .02, z1 - .03, z1 + .025), (x0 - .02, x1 + .02, z0 - .025, z0 + .03), (x0 - .02, x0 + .035, z0, z1), (x1 - .035, x1 + .02, z0, z1)): bar(a, b, y - .025, 0, c, d, rim, .012)
    for k, e, dx, dy in (('star', .94, -1.25, -1.5), ('tree', .90, -2, -1.75), ('bell', .86, 0, 0)):          # size and shift: the outline stays behind the cutter, which is seen from the side
        x, ry = rmid(CUE[f'sil-{k}']); x += dx; ry += dy
        with group(P(x, ry, y), (0, 0, 0)) as g: mo.cutter_sil(k)
        g.scale = (e, 1, e / CA)
        p = P(x, ry - 11.5 if k != 'star' else ry - 10, y); cyl(p + V((0, -.03, 0)), .013, .06, brass(), (PI / 2, 0, 0), .003); ball(p + V((0, -.06, 0)), .018, brass())


def pin_brackets():
    """Holder of the rolling pin, one piece: a slim strip on the wall, at each end a back plate and an arm that ends in a shallow cup, open to the top (ry 334 to 350)."""
    m, d = calm('#9A6A3E'), calm('#7A4E2B'); xs = [rmid(CUE[f'bracket-{k}'])[0] / 100 for k in ('left', 'right')]; ry = rmid(CUE['bracket-left'])[1]
    bar(xs[0] - .02, xs[1] + .02, -.030, 0, z_at(ry + 5, 0), z_at(ry - 3, 0), m, .012)
    for x in xs:
        with group(P(x * 100, ry - 5, -.022), (0, 0, 0)): extr(rounded(.14, .21, .03), .044, m, bev=.012)
        for s in (-1, 1): ball(P(x * 100, ry - 5 + s * 6.6, -.046), .013, brass(), (1, .5, 1))
        bar(x - .035, x + .035, -.20, 0, z_at(ry + 6, -.1), z_at(ry + 2, -.1), d, .012); w = .095; arc = [(w * .86 * math.cos(a), .062 - .058 * math.sin(a), 1) for a in [PI * i / 14 for i in range(15)]]
        with group(P(x * 100, ry + 1, -.20), FACING): extr([(w, .066, 1), (w * .97, .0), (w * .62, -.052), (0, -.074), (-w * .62, -.052), (-w * .97, .0), (-w, .066, 1)] + arc[::-1], .065, d, (0, 0, 0), bev=.010)


# ---------- worktop, cabinets, oven
OV = (1.50, 2.62)                      # oven x0, x1


def door(x0, x1, z0, z1, y, m, knob):
    """Framed door or drawer front with a brass knob."""
    bar(x0, x1, y, y + .04, z0, z1, m, .010); e = .055 if z1 - z0 > .4 else .035
    for a, b, c, d in ((x0, x0 + e, z0, z1), (x1 - e, x1, z0, z1), (x0, x1, z0, z0 + e), (x0, x1, z1 - e, z1)): bar(a, b, y - .024, y, c, d, m, .010)
    if knob is not None: ball((knob[0], y - .055, knob[1]), .026, brass()); cyl((knob[0], y - .03, knob[1]), .012, .05, brass(), (PI / 2, 0, 0), 0)


def cabinets():
    """Sage cabinets with an oak worktop, off the left edge, and beside the fridge out to the bleed."""
    m = mat(SAGE, .58, .05, .05, 8); in_ = mat('#6C7664', .8, 0, 0); top = mat('#C58D4E', .5, .17, .10, 5, stretch=(1, 7, 7)); y = -CD + .05; zt = COUNTER - .08
    for x0, x1 in ((X0, OV[0] - .02), (OV[1] + .02, 2.94)):
        bar(x0, x1, y + .03, -.02, .11, zt, in_, .0); bar(x0, x1, y + .09, -.02, 0, .12, mat('#4E4438', .8, 0, 0), 0)
    bar(X0, 2.95, -CD - .02, 0, COUNTER - .08, COUNTER, top, .024); bar(3.98, X1, -.05, 0, 0, .26, white(), .018)          # right of the fridge: plain wall with a skirting board
    zd = zt - .34
    for a, b in ((-1.66, -.98), (-.98, -.30), (-.30, .59), (.59, 1.48)):
        c = (a + b) / 2; door(a + .012, b - .012, zd + .012, zt - .012, y, m, None); door(a + .012, b - .012, .13, zd - .012, y, m, (b - .075 if a < .5 and a > -.5 or a in (-1.66, 4.16) else a + .075, zd - .14))
        tube([(c - .11, y - .02, zd + .18), (c - .10, y - .065, zd + .175), (c + .10, y - .065, zd + .175), (c + .11, y - .02, zd + .18)], .014, brass())
    door(OV[1] + .03, 2.93, .13, zt - .012, y, m, (OV[1] + .085, zt - .30)); contact(.0, -CD / 2 - .02, 1.75, .44, k=.5)


def oven():
    """Cream enamel oven under the worktop: knobs ry 452, brass bar ry 468 (the tea towel's spot), a big glowing window with gingerbread stars baking, a drawer."""
    x0, x1 = OV; y = -CD - .015; en = mat('#EFE4CD', .28, .03, 0); dk = mat('#3B3230', .4, .03, 0); zt = COUNTER - .085; za = z_at(461, y); k = S['oven']
    w0, w1, wz0, wz1 = x0 + .17, x1 - .17, z_at(545, y), z_at(483, y); zb = z_at(556, y)
    bar(x0, x1, y, -.05, za + .012, zt, en, .018); bar(x0, x1, y + .02, -.05, .0, .10, dk, .0)                                                      # panel with knobs, foot
    for i, f in enumerate((.14, .31, .5, .69, .86)):
        p = V((x0 + (x1 - x0) * f, y - .02, (za + zt) / 2 + .006))
        if i == 2: ball(p + V((0, .012, 0)), .020, mat('#FF9A3C', .3, 0, 0, emit=.8 + 1.8 * k), (1, .5, 1)); continue
        cyl(p, .036, .045, mat('#D9CCB4', .35, .02, 0), (PI / 2, 0, 0), .010); bar(p.x - .006, p.x + .006, p.y - .028, p.y - .02, p.z, p.z + .03, dk, .002)
    for a, b, c, d in ((x0, w0, zb, za), (w1, x1, zb, za), (w0 - .01, w1 + .01, wz1, za), (w0 - .01, w1 + .01, zb, wz0)): bar(a, b, y, y + .10, c, d, en, .012)      # door frame round the window
    with group(((w0 + w1) / 2, y - .004, (wz0 + wz1) / 2)): tube([(a, 0, b) for a, b, _ in rounded(w1 - w0 + .03, wz1 - wz0 + .03, .05)], .020, dk, True)
    bar(x0, x1, y, -.05, .11, zb - .014, en, .018)
    zg = zb - .070; extr(rounded(.40, .058, .028), .016, mat('#4A3E36', .7, 0, 0), ((x0 + x1) / 2, y - .002, zg), bev=.003); extr(rounded(.40, .020, .009), .022, mat('#F8F0DE', .35, 0, 0), ((x0 + x1) / 2, y - .006, zg - .030), bev=.005)          # recessed grip, no bar: nothing hangs here
    n = Nodes('oven'); q = n.add('SeparateXYZ', n.add('TexCoord').outputs['Generated']); d = n.math('ADD', n.math('POWER', n.math('MULTIPLY', n.math('SUBTRACT', q.outputs[0], .5), 1.5), 2.0), n.math('POWER', n.math('SUBTRACT', q.outputs[2], .62), 2.0))
    glow = n.done(n.add('Emission', n.ramp(d, ((0, '#FFC200'), (.20, '#FF9E00'), (.62, '#E46800'))), .05 + 1.05 * k).outputs[0]); wall = mat('#6B3418', .7, .05, 0, emit=.08 + .22 * k)
    yb = y + .42; bar(w0 - .06, w1 + .06, yb, yb + .02, wz0 - .1, wz1 + .1, glow, 0); bar(w0 - .06, w1 + .06, y + .10, yb, wz0 - .08, wz0 - .02, wall, 0)
    for a in (w0 - .05, w1 + .03): bar(a, a + .02, y + .10, yb, wz0 - .06, wz1 + .05, wall, 0)
    bar(w0, w1, y + .004, y + .11, wz0 - .006, wz0 + .008, dk, .002)
    zr = wz0 + .20; rod = mat('#C9A071', .35, 0, 0, metal=.4, emit=.04 + .10 * k)                                                                     # rack with three big gingerbread stars lying on it
    for q in (.11, .19, .27, .35): tube([(w0 - .03, y + q, zr), (w1 + .03, y + q, zr)], .011, rod)
    for i in range(9): a = w0 + .04 + i * (w1 - w0 - .08) / 8; tube([(a, y + .11, zr - .008), (a, y + .36, zr - .008)], .006, rod)
    dough = mat('#A85E22', .65, .10, .1, 20, emit=.05 + .10 * k); ice = mat('#FFE9C4', .5, 0, 0, emit=.12 + .22 * k)
    for x, turn in ((w0 + .135, .25), ((w0 + w1) / 2, -.42), (w1 - .135, .70)):
        with group((x, y + .235, zr + .055), (-1.02, 0, 0)):
            with group((0, 0, 0), (0, turn, 0)):
                q = [((.136 if j % 2 == 0 else .078) * math.cos(PI / 2 + j * PI / 5), (.136 if j % 2 == 0 else .078) * math.sin(PI / 2 + j * PI / 5)) for j in range(10)]
                extr(q, .040, dough, bev=.014); tube([(a * .74, -.023, b * .74) for a, b in q], .0085, ice, True); ball((0, -.023, 0), .017, ice)
    g = brass(); r = CUE['oven-bar']; ry = 467; yy = y - .10; z = z_at(ry, yy); a, b = r[0] / 100 + .01, (r[0] + r[2]) / 100 - .01; tube([(a, yy, z), ((a + b) / 2, yy, z), (b, yy, z)], .022, g)
    for x in (a + .05, b - .05): tube([(x, y, z), (x, yy, z)], .017, g); ball((x + (-.05 if x < 2 else .05), yy, z), .028, g)
    c = V(((x0 + x1) / 2, y - .1, (wz0 + wz1) / 2)); halo(c, .80, '#FF9A1E', .045 * k, .1)


TIN_K = .90                            # the lid's picture is 42 wide: the tin's rim stays behind it


def dusting():
    for a in ((104, 434, .24, .09, COUNTER), (60, 436, .10, .05, COUNTER), (176, 434, .12, .06, COUNTER), (228, 819, .15, .10, 0, .5), (276, 812, .10, .07, 0, .5), (342, 692, .15, .12, 0, .5)): flour(*a)


def worktop_things():
    """The spots on the worktop: three oval mats, the wire cooling rack, the open cookie tin."""
    z = COUNTER
    for k, s in (('checks', 'large'), ('diamonds', 'medium'), ('bars', 'small')):
        r = CUE[f'mat-{s}']; x = rmid(r)[0] / 100; y = plane(rmid(r)[1] - 1, z); contact(x, y, r[2] / 200 + .03, r[2] / 200 * .6 + .04, z + .001, .4)
        with group((x, y, z)): mo.bowl_mat(k)
    r = CUE['cooling-rack']; a, b = r[0] / 100 + .02, (r[0] + r[2]) / 100 - .02; h = .095; yf = plane(415, z + h); yb = -.035; m = mat('#E6E9EB', .22, 0, 0, metal=.35)     # wire rack: a flat grid going back, its front rail right under the tray's edge (ry 414)
    contact((a + b) / 2, (yf + yb) / 2 - .03, .43, .20, z + .001, .5); q = [(a, yf), (b, yf), (b, yb), (a, yb)]
    for p, o in zip(q, q[1:] + q[:1]): tube([(*p, z + h), (*o, z + h)], .0125, m)
    for i in range(1, 3): y = yf + (yb - yf) * i / 3; tube([(a, y, z + h - .008), (b, y, z + h - .008)], .007, m)
    for i in range(1, 10): x = a + (b - a) * i / 10; tube([(x, yf, z + h), (x, yb, z + h)], .0065, m)
    for x, s in ((a + .05, 1), (b - .05, -1)): tube([(x - .02, yf, z + h), (x - .02, yf - .01, z + .012), (x + .02, yf - .01, z + .012), (x + .02, yf, z + h)], .010, m); tube([(x, yb, z + h), (x, yb, z)], .009, m)
    r = CUE['cookie-tin']; x = rmid(r)[0] / 100; W, D, H = (v * TIN_K for v in mo.TIN); y = plane(r[1] + r[3] - 1, z) + D / 2; contact(x + .02, y, W / 2 + .06, D / 2 + .06, z + .001, .55)
    with group((x, y, z), sc=TIN_K):
        H = mo.TIN[2]; mo.cookie_tin(); dough, choc = mat('#CF9250', .8, .16, .4, 20), mat('#5B351F', .5, 0, 0); rnd = random.Random(9)
        for i in range(9):
            q = V((rnd.uniform(-.135, .135), rnd.uniform(-.06, .07), H - .085 + .006 * i)); ball(q, .066, dough, (1, 1, .32), (rnd.uniform(-.5, .5), rnd.uniform(-.4, .4), 0))
            for j in range(3): ball(q + V((.03 * math.cos(j * 2.1 + i), .03 * math.sin(j * 2.1 + i), .021)), .009, choc)


# ---------- fridge
def magnet(x, ry, col, r=.026): cyl(P(x, ry, FR[2] - .02), r, .024, mat(col, .3, .02, 0), (PI / 2, 0, 0), .006)


def paper(x, ry, w, h, rot, m):
    """Sheet on the fridge door; returns its group for the drawing on it (x right, z up, facing -y)."""
    g = group(P(x, ry, FR[2] - .008), (0, rot, 0)); g.__enter__(); box((0, 0, 0), (w, .008, h), m, .002); return g


def fridge():
    """Rounded retro fridge in soft powder blue: front ry 152 to 597, freezer door above ry 223, chrome handles at the right edge."""
    x0, x1, y = FR; n = Nodes('fridge'); e = n.math('DIVIDE', n.math('SUBTRACT', n.add('SeparateXYZ', n.add('NewGeometry').outputs['Position']).outputs[0], FR[0]), FR[1] - FR[0])
    c = n.done(n.principled(n.ramp(e, ((0, '#C2DAE8'), (.09, '#E3F1F8'), (.17, '#DFEEF6'), (.34, '#BAD4E3'), (1, '#AFCBDC'))), .26)); z1 = z_at(154, y); zs = z_at(223, y); cx = (x0 + x1) / 2; W = x1 - x0; ch = mat('#DDE1E4', .16, 0, 0, metal=.75)
    contact(cx, y / 2 - .06, W / 2 + .14, .60, k=.72); bar(x0 + .02, x1 - .02, y + .12, -.03, .10, z1 - .02, mat('#9FB0B3', .35, .03, 0), .12)
    for x in (x0 + .12, x1 - .12): cyl((x, y + .14, .05), .045, .1, mat('#4A4541', .5, 0, 0), bev=.01)
    for a, b in ((.12, zs - .014), (zs + .014, z1)): extr(rounded(W - .12, b - a - .12, .09), .17, c, (cx, y + .085, (a + b) / 2), bev=.055)
    bar(x0 + .05, x1 - .05, y + .05, y + .12, zs - .03, zs + .03, mat('#4E5F6B', .7, 0, 0), 0); bar(x0 + .06, x1 - .06, y + .06, y + .14, .02, .15, mat('#54616A', .7, 0, 0), .01)          # door gap and plinth
    for a, b in ((180, 214), (238, 290)):                                                    # chrome handles: a round grip on two feet
        X = 3.80; tube([(X, y - .075, z_at(a, y)), (X, y - .082, z_at((a + b) / 2, y)), (X, y - .075, z_at(b, y))], .024, ch)
        tube([(X - .008, y - .100, z_at(a + 4, y)), (X - .008, y - .106, z_at((a + b) / 2, y)), (X - .008, y - .100, z_at(b - 4, y))], .006, mat('#FFFFFF', .3, 0, 0, emit=.25))
        for q in (a + 3, b - 3): cyl((X, y - .035, z_at(q, y)), .019, .08, ch, (PI / 2, 0, 0), .005); cyl((X, y - .004, z_at(q, y)), .032, .012, ch, (PI / 2, 0, 0), .004)
    # a child's snowman drawing, a christmas card with a fir, a strip of photos: decoration, complete as it is
    pap = mat('#FBF6EA', .85, .02, .02); g = paper(337, 184, .44, .60, .07, pap); blue = mat('#6E98BE', .8, 0, 0); ink = mat('#4B4A55', .8, 0, 0)
    for r, z in ((.115, -.12), (.080, .06)): tor((0, -.006, z), r, .010, blue, (PI / 2, 0, 0))
    tube([(-.19, -.006, -.245), (0, -.006, -.225), (.19, -.006, -.250)], .009, blue); tube([(-.075, -.008, -.018), (0, -.008, -.03), (.075, -.008, -.015)], .013, mat('#C77A6C', .8, 0, 0)); box((0, -.006, .155), (.12, .006, .06), ink, .002); box((0, -.006, .13), (.18, .006, .016), ink, .002)
    for s in (-1, 1): ball((s * .025, -.006, .075), .008, ink)
    g.__exit__(); magnet(338, 160, '#6B8F76')
    g = paper(317, 266, .27, .37, -.06, mat('#DDE6E6', .8, .02, 0))
    for i in range(3): extr([(-.085 + .02 * i, -.10 + .075 * i, 1), (.085 - .02 * i, -.10 + .075 * i, 1), (0, .02 + .065 * i, 1)], .010, mat('#5F8370', .8, 0, 0), (0, -.006 - .003 * i, 0), bev=.002)
    box((0, -.006, -.12), (.025, .008, .04), mat('#8A6242', .8, 0, 0), 0); g.__exit__(); magnet(317, 250, '#D8B25A')
    g = paper(330, 474, .30, .56, .05, pap)
    for i, (sky, hill) in enumerate((('#8FA9C4', '#E9EEF2'), ('#D9B79A', '#8E7B6C'))): z = .125 - .25 * i; box((0, -.005, z), (.24, .006, .20), mat(sky, .5, .05, 0), 0); extr([(-.12, -.10, 1), (.12, -.10, 1), (.12, -.02 - .03 * i, 1), (.02, .02), (-.12, -.04 + .05 * i, 1)], .006, mat(hill, .6, 0, 0), (0, -.009, z), bev=.001)
    g.__exit__(); [magnet(a, b, q, .022) for a, b, q in ((320, 453, '#7C9C88'), (342, 452, '#D8B25A'), (317.5, 495, '#C98F5C'), (340, 496, '#7E9BB0'))]
    g = paper(317, 324, .24, .33, .05, mat('#F3EAD2', .85, .02, 0)); [box((.012, -.005, .085 - .055 * i), ((.12, .15, .10, .14)[i], .004, .013), mat('#8B95A0', .8, 0, 0), 0) for i in range(4)]; [box((-.088, -.005, .085 - .055 * i), (.022, .004, .022), mat('#7C9C88', .8, 0, 0), 0) for i in range(4)]; g.__exit__(); magnet(317, 311, '#C98F5C')
    fridge_spots(); fridge_top(z1)


def fridge_spots():
    """The empty clip of the recipe card (a gingerbread man on it, as on the card) and the hook of the oven mitts."""
    y = FR[2] - .03; g = brass(); x, ry = rmid(CUE['recipe-clip'])
    with group(P(x, 237, y - .03), FACING):                                                       # brass bulldog clip, ry 223 to 251; its cream badge with the gingerbread man stays above the card (ry 248)
        extr([(-.125, -.115, 1), (.125, -.115, 1), (.112, -.070), (.070, .040), (.045, .072), (.062, .110), (.042, .132), (-.042, .132), (-.062, .110), (-.045, .072), (-.070, .040), (-.112, -.070)], .040, g, bev=.010); cyl((0, -.014, -.118), .024, .275, g, (0, PI / 2, 0), .006)
        cyl((0, -.020, .108), .015, .006, mat('#54616A', .7, 0, 0), (PI / 2, 0, 0), 0)
        cyl((0, -.026, -.010), .093, .016, mo.paint(mo.RED), (PI / 2, 0, 0), .003); cyl((0, -.032, -.010), .082, .016, mo.paint(mo.CREAM), (PI / 2, 0, 0), .003)
        with group((0, -.050, -.010)): items().ginger_man(.148)
    x, ry = rmid(CUE['mitt-hook']); hook('mitts', ry + 6, y - .015, g)
    with group(P(x, ry, y - .05), FACING): mo.rail_medal('heart')


ITEMS = []
def items():
    if not ITEMS: ITEMS.append(_load('kitchen_items', 'items.py'))
    return ITEMS[0]


def fridge_top(z):
    """A poinsettia in a cream pot, half behind the header."""
    x, y = 3.40, -.50; contact(x, y, .24, .2, z + .004, .5); lathe((x, y, z), [(0, 0), (.13, 0), (.17, .24), (.185, .25), (.185, .30), (.16, .30), (.15, .25), (0, .24)], mat('#EADFC9', .4, .04, .03)); rnd = random.Random(6)
    for n, r, zz, m in ((9, .30, .33, mat('#4E7A58', .5, .1, .05)), (8, .25, .40, mat('#B50F1C', .55, .04, .05, sss=0)), (6, .16, .45, mat('#CC1A26', .55, .04, .05, sss=0))):
        for i in range(n): a = 2 * PI * i / n + n; d = V((math.cos(a), math.sin(a), .28)).normalized(); o = ball(V((x, y, z + zz)) + d * r * .55, r * .52, m, (.42, .10, 1)); o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    for i in range(5): a = i * 1.26; ball((x + .03 * math.cos(a), y - .06 + .03 * math.sin(a), z + .49), .018, gold())


# ---------- floor: rug, crate, table, chair
def rug():
    """Flat woven runner in cool oatmeal, a coarse visible weave, slate blue bands at the ends and a fringe: rx 20 to 372, ry 706 to 800."""
    x0, x1 = .20, 3.72; ya, yb = F(0, 800).y, F(0, 706).y; n = Nodes('rug'); q = n.add('SeparateXYZ', n.add('NewGeometry').outputs['Position']); X, Y = q.outputs[0], q.outputs[1]; e = n.math('MINIMUM', n.math('SUBTRACT', X, x0), n.math('SUBTRACT', x1, X))
    c = n.ramp(n.math('DIVIDE', e, .8), tuple((p / .8, h) for p, h in ((0, '#D3D5D2'), (.06, '#5E7C97'), (.17, '#D3D5D2'), (.21, '#A9655C'), (.24, '#D3D5D2'), (.28, '#5E7C97'), (.31, '#D5D6D2'))), 'CONSTANT')
    row = n.math('DIVIDE', Y, .052); odd = n.math('MULTIPLY', n.math('MODULO', n.math('FLOOR', n.math('ADD', row, 400.0)), 2.0), .5); wx = n.math('ABSOLUTE', n.math('SINE', n.math('MULTIPLY', n.math('ADD', n.math('DIVIDE', X, .070), odd), PI))); wy = n.math('ABSOLUTE', n.math('SINE', n.math('MULTIPLY', row, PI)))
    knot = n.math('POWER', n.math('MULTIPLY', wx, wy), .5); no = n.add('TexNoise', None, None, 26.0, 3.0).outputs[0]; c = n.mix(n.math('MULTIPLY', n.math('SUBTRACT', 1.0, knot), .13), c, hexc('#7F8790')); c = n.mix(n.math('MULTIPLY', no, .22), c, hexc('#A9ADAE'))
    b = n.add('Bump', .8, .02); n.set(b.inputs['Height'], n.math('ADD', knot, n.math('MULTIPLY', no, .4))); m = n.done(n.principled(c, .95, b.outputs[0]))
    contact((x0 + x1) / 2, (ya + yb) / 2, (x1 - x0) / 2 * 1.12, (yb - ya) / 2 * 1.22, .001, .22); bar(x0, x1, ya, yb, 0, .035, m, .015); rnd = random.Random(2); f = wool('#DAD9D0')
    for s, x in ((-1, x0), (1, x1)):
        for i in range(30): y = ya + .03 + (yb - ya - .06) * i / 29; tube([(x, y, .018), (x + s * .05, y + rnd.uniform(-.01, .01), .014), (x + s * .10, y + rnd.uniform(-.02, .02), .010)], .011, f)


def flour(x, ry, a, b, z, k=.8):
    """A thin dusting: grainy white that thins out to its edge."""
    n = Nodes('flour'); o = n.add('TexCoord').outputs['Object']; d = n.add('VectorMath', o, operation='LENGTH').outputs['Value']; g = n.add('NewGeometry').outputs['Position']
    grain = n.math('ADD', n.math('MULTIPLY', n.add('TexNoise', g, None, 60.0, 4.0).outputs[0], .6), n.math('MULTIPLY', n.add('TexNoise', g, None, 9.0, 2.0).outputs[0], .7)); f = n.ramp(n.math('SUBTRACT', grain, n.math('MULTIPLY', d, .42)), ((.36, 0.0), (.60, k)))
    q = lib.prim('flour', lambda bm: lib.bmesh.ops.create_circle(bm, cap_ends=True, segments=40, radius=1), n.done(n.add('MixShader', f, n.add('BsdfTransparent').outputs[0], n.add('BsdfDiffuse', hexc('#FFFBF2')).outputs[0]).outputs[0]))
    q.location = (x / 100, plane(ry, z), z + .0025); q.scale = (a, b, 1); q.visible_shadow = False


CR = (3.00, 3.86, -1.60, -1.04, .577)   # crate: x0, x1, front, back, height


def crate(front):
    """Open pine crate: front rim ry 590, back rim ry 562, foot ry 640. front: only the boards towards the viewer."""
    x0, x1, yf, yb, h = CR; m, m2 = calm('#C6A070'), calm('#B48A5A', True); n = 3; b = h / n
    if front:
        for i in range(n): bar(x0, x1, yf, yf + .04, i * b + .006, (i + 1) * b - .006, m, .010)
        for x in (x0 + .05, x1 - .05): bar(x - .045, x + .045, yf - .028, yf, .005, h - .004, m2, .010); [ball((x, yf - .03, (i + .5) * b), .011, mat('#6D665C', .4, 0, 0), (1, .5, 1)) for i in range(n)]
        cx, dk = (x0 + x1) / 2, mat('#5B3C22', .8, 0, 0); z = z_at(613, yf - .05)                                  # cream plate with a crumpled ball of paper: scraps go in here
        extr(rounded(.44, .36, .05), .024, mo.paint(mo.CREAM), (cx, yf - .034, z), bev=.006); [ball((cx + a * .185, yf - .048, z + b * .140), .012, brass(), (1, .5, 1)) for a in (-1, 1) for b in (-1, 1)]
        sheet = [(-.150, .070), (-.092, .104), (-.020, .092), (.060, .118), (.136, .088), (.128, .020), (.150, -.040), (.122, -.098), (.092, -.072), (.066, -.112), (.034, -.080), (.004, -.118), (-.028, -.086), (-.058, -.120), (-.088, -.090), (-.122, -.108), (-.134, -.030)]          # a crumpled sheet of white paper: torn lower edge, a folded corner, three soft facets, a few grey creases
        paper, half, fold, rim, crease = (mat(h, .85, 0, 0) for h in ('#FFFFFF', '#E9E3D6', '#CFC6B4', '#75664F', '#A09684'))
        with group((cx, yf - .050, z), (0, .10, 0)) as q:
            flat = lambda name, p, y, m: mesh(name, [(a, y, b) for a, b in p], [tuple(range(len(p)))], m, False)
            extr([(a * 1.05, b * 1.06, 1) for a, b in sheet], .006, rim, bev=.001); extr([(a, b, 1) for a, b in sheet], .006, paper, (0, -.005, 0), bev=.001)
            flat('facet', [(.018, .010), (.128, .020), (.146, -.036), (.120, -.092), (.092, -.068), (.066, -.106), (.036, -.078)], -.0100, half); flat('facet', [(-.146, .066), (-.040, .020), (.018, .010), (-.060, -.036), (-.132, -.030)], -.0100, half)
            flat('fold', [(.060, .116), (.134, .086), (.129, .034), (.066, .050)], -.0115, fold)
            for l in (((.060, .114), (.066, .050), (.128, .034)), ((-.146, .068), (-.040, .020), (.018, .010), (.124, .018)), ((.018, .010), (.036, -.076)), ((-.040, .020), (-.018, .088)), ((-.130, -.030), (-.060, -.036), (.018, .010))): tube([(a, -.013, b) for a, b in l], .0032, crease)
        q.scale = (1.12, 1, 1.12 / CA)
        with Quad(x0 - .001, x0 + .26, yf - .032, .01, h): pass
        return
    contact((x0 + x1) / 2, (yf + yb) / 2, .56, .42, k=.6); in_ = calm('#94704A'); bar(x0 + .02, x1 - .02, yf + .03, yb, .0, .04, mat('#4B3422', .9), 0)
    for i in range(n): bar(x0, x1, yb - .03, yb, i * b + .006, (i + 1) * b - .006, in_, .010); [bar(x, x + .035, yf + .03, yb, i * b + .006, (i + 1) * b - .006, in_ if i < n - 1 else m, .010) for x in (x0, x1 - .035)]
    rnd = random.Random(12); kraft = [mat(q, .85, .05, .05) for q in ('#BC9560', '#AA8250', '#CBA874', '#987043')]; zb = .44                  # a bed of kraft paper shreds up to ry 576: the scraps lie on it
    bar(x0 + .03, x1 - .03, yf + .035, yb - .03, .04, zb - .02, mat('#8A6438', .95, .15, .3, 20), 0)
    for i in range(330):
        p = V((rnd.uniform(x0 + .09, x1 - .09), rnd.uniform(yf + .08, yb - .06), zb + rnd.uniform(-.025, .035))); a = rnd.uniform(0, 6.3); l = rnd.uniform(.05, .09); d = V((math.cos(a), math.sin(a) * .8, 0)); n = V((-d.y, d.x, 0)); c = lambda v: V((min(x1 - .05, max(x0 + .05, v.x)), min(yb - .045, max(yf + .06, v.y)), v.z))
        tube([c(p - d * l), c(p - d * l * .3 + n * .02 + V((0, 0, .018))), c(p + d * l * .4 - n * .02), c(p + d * l + V((0, 0, .012)))], .0105, rnd.choice(kraft))


class Quad:
    """The table's soft shadow on the crate's front: dark at the left, gone at the right. Front layer."""
    def __init__(s, a, b, y, z0, z1):
        n = Nodes('tableshade'); q = n.math('DIVIDE', n.math('SUBTRACT', n.add('SeparateXYZ', n.add('NewGeometry').outputs['Position']).outputs[0], a), b - a)
        o = mesh('tableshade', [(a, y, z0), (b, y, z0), (b, y, z1), (a, y, z1)], [(0, 1, 2, 3)], n.done(n.add('BsdfTransparent', n.ramp(q, ((0, .40), (.35, .66), (1, 1.0)))).outputs[0]), False)
        for k in ('diffuse', 'glossy', 'transmission', 'shadow'): setattr(o, 'visible_' + k, False)
    def __enter__(s): return s
    def __exit__(s, *a): pass


CORNER = .13                            # radius of the cloth's corners


def cloth_edge(x, x0=.46, x1=3.06):
    """How far the cloth's edge has gone back at x: a round corner at both ends."""
    q = max(0, x - (x1 - CORNER), (x0 + CORNER) - x) / CORNER; return CORNER * (1 - math.sqrt(max(0, 1 - min(1, q) ** 2)))


def table_slab(a, b, z, deep=None):
    """The cloth on the table from x = a to b, in world coordinates, so that two pieces of it look the same."""
    yf, yb = TY; back = lambda x: yb if deep is None else yf - .012 + cloth_edge(x) + deep; xs = [a + (b - a) * i / 90 for i in range(91)]; v = [(x, yf - .012 + cloth_edge(x), z) for x in xs] + [(x, back(x), z) for x in xs] + [(x, yf - .012 + cloth_edge(x), z - .02) for x in xs] + [(x, back(x), z - .02) for x in xs]
    return mesh('cloth-top', v, [f for i in range(90) for f in ((i, i + 1, 92 + i, 91 + i), (182 + i, 183 + i, i + 1, i), (91 + i, 92 + i, 274 + i, 273 + i))] + [(90, 272, 363, 181), (0, 91, 273, 182)], mat(LINEN, .92, .03, .22, 60), False)


def table_top():
    """The table top with its linen cloth, back legs, the present's mat and the gingerbread house (room layer)."""
    yf, yb = TY; x0, x1 = .46, 3.06; table_slab(x0, x1, TABLE)
    for x in (.72, 2.80): bar(x - .05, x + .05, yb - .16, yb - .06, 0, TABLE - .06, woodv(OAK_D), .014); contact(x, yb - .11, .12, .10, k=.5); contact(x, yf + .06, .12, .10, .037, k=.55)
    contact(1.76, -3.05, 1.40, .50, .037, .30); contact(1.76, -3.0, 1.45, .55, .002, .22)
    r = CUE['present-mat']; a, b = r[0] / 100, (r[0] + r[2]) / 100; ya, yy = plane(r[1] + r[3], TABLE), plane(r[1], TABLE) + .06; cx, cy = (a + b) / 2, (ya + yy) / 2          # felt mat with a gold edge and a flat gold bow
    contact(cx, cy, (b - a) / 2 + .05, (yy - ya) / 2 + .05, TABLE + .001, .3); extr(rounded(b - a, yy - ya, .06), .016, wool('#365745'), (cx, cy, TABLE + .009), FLAT, .005); g = mat('#FBE6AE', .45, .02, 0)
    with group((cx, cy, TABLE + .022), FLAT):
        tube([(x, z, -y) for x, y, z in ((p, 0, q) for p, q, _ in rounded(b - a - .05, yy - ya - .05, .04))], .008, g, True) if 0 else tube([(p, 0, q) for p, q, _ in rounded(b - a - .05, yy - ya - .05, .04)], .008, g, True)
        for s in (-1, 1): tube([(s * .02, 0, 0), (s * .09, 0, .085), (s * .19, 0, .075), (s * .20, 0, .0), (s * .10, 0, -.02)], .025, g, True); tube([(0, 0, 0), (s * .07, 0, -.07), (s * .15, 0, -.115)], .023, g)
        ball((0, -.01, .005), .044, g, (1.1, .6, 1))
    lr.fit(gingerbread_house, CUE['gingerbread-house'], z=TABLE); contact(1.12, plane(622, TABLE), .40, .27, TABLE + .002, .5)
    if S['house']: c = P(111, 604, -3.45); light('POINT', P(111, 626, -3.52) + V((0, 0, .06)), .8, '#FFB04A', .05); halo(c, .40, '#FFB040', .16, .1)


def gingerbread_house():
    """The hero of the decoration: turned a little, a roof under a snow of icing with sweets on it, piped icing on every edge, strong amber windows."""
    w, d, h, H = .50, .40, .30, .62; dough = mat('#A9652F', .75, .12, .2, 22); roof = mat('#84451E', .75, .10, .2, 22); ice = mat('#FFFCF6', .45, .02, .04); k = S['house']
    if k: n = Nodes('pane'); z = n.add('SeparateXYZ', n.add('TexCoord').outputs['Generated']).outputs[2]; pane = n.done(n.add('Emission', n.ramp(z, ((0, '#FFB428'), (1, '#FF920A'))), .60 * k).outputs[0])
    else: pane = mat('#7A4A22', .25, .05, 0)
    sweet = [mat(q, .22, .02, 0) for q in ('#C8372F', '#3F8F5C', '#EDB02E', '#F6EBD8', '#4C86B8')]
    cyl((0, 0, .012), .46, .024, mat('#CDB58E', .6, .05, 0), bev=.008).scale = (1, .84, 1); ball((0, 0, .02), .43, ice, (1, .82, .07)); rnd = random.Random(3)
    with group((0, 0, .03), (0, 0, -.30)):
        f = -d / 2; extr([(-w / 2, 0, 1), (w / 2, 0, 1), (w / 2, h, 1), (0, H, 1), (-w / 2, h, 1)], d, dough, (0, 0, 0), bev=.012)
        t = math.atan2(H - h, w / 2); ov = .10; L = (w / 2 + ov) / math.cos(t); y0, y1 = f - .085, -f + .065
        for s in (-1, 1):
            u = V((s * math.cos(t), 0, -math.sin(t))); n = V((s * math.sin(t), 0, math.cos(t))); o = V((0, 0, H + .012)); box(o + u * L / 2 + n * .022, (L, d + .15, .044), roof, .014, (0, s * t, 0))
            M = 8                                                                                                                                              # snow of icing from the ridge, running down in tongues
            for i in range(M):
                a = (.52, .34, .60, .40, .56, .32, .58, .42)[i]; y = y0 + .035 + (y1 - y0 - .07) * i / (M - 1); q = o + u * L * a * .5 + n * .046 + V((0, y, 0)); b = ball(q, 1, ice, (L * a * .54, .062, .020), (0, s * t, 0)); ball(o + u * L * a + n * .050 + V((0, y, 0)), .046, ice, (1, 1.1, .6))
            for i in range(9): ball(o + u * L + n * .012 + V((0, y0 + .01 + i * (y1 - y0 - .02) / 8, -.012 - .016 * (i % 2))), .038, ice, (1, 1, 1.25))              # scalloped eaves
            for i in range(9): ball(o + u * L * (.06 + .115 * i) + n * .030 + V((0, y0 - .008, 0)), .034, ice)                                                    # beads along the gable edge
            for i, (a, b) in enumerate(((.74, .10), (.76, .36), (.72, .62), (.75, .88), (.47, .22), (.46, .50), (.48, .77))): ball(o + u * L * a + n * .058 + V((0, y0 + (y1 - y0) * b, 0)), .034, sweet[(i * 2 + (s > 0)) % 5], (1, 1, .85))
            for q in (0, 1): tube([(s * (w / 2 + .004), f - .004 if q == 0 else -f, 0), (s * (w / 2 + .004), f - .004 if q == 0 else -f, h - .02)], .017, ice)               # corners
        for i in range(7): ball((0, y0 + .01 + i * (y1 - y0 - .02) / 6, H + .060), .042, ice, (1, 1.1, .85))
        ball((0, y0 - .012, H + .062), .040, sweet[0])
        bar(.10, .20, .02, .12, H - .16, H + .08, dough, .012); ball((.15, .07, H + .09), .070, ice, (1, 1, .55)); ball((.11, .02, H + .06), .024, ice, (1, 1, 1.6))                 # chimney
        for x in (-.152, .152): bar(x - .056, x + .056, f - .012, f, .12, .245, pane, .003); tube([(x + a * .058, f - .014, .1825 + b * .064) for a, b in ((-1, -1), (-1, 1), (1, 1), (1, -1))], .0001, ice, True); [tube([(x + a * .056, f - .016, .1825 + b * .063), (x + c * .056, f - .016, .1825 + e * .063)], q, ice) for a, b, c, e, q in ((-1, -1, 1, -1, .013), (-1, 1, 1, 1, .010), (-1, -1, -1, 1, .010), (1, -1, 1, 1, .010), (0, -1, 0, 1, .006), (-1, 0, 1, 0, .006))]
        cyl((0, f - .004, .405), .054, .02, pane, (PI / 2, 0, 0), .003); tor((0, f - .014, .405), .057, .012, ice, (PI / 2, 0, 0))
        for i in range(5): a = PI * (.12 + .19 * i); ball((.105 * math.cos(a), f - .012, .405 + .085 * math.sin(a)), .013, ice) if i != 2 else None
        extr([(-.055, 0, 1), (.055, 0, 1), (.055, .14), (0, .20), (-.055, .14)], .024, mat('#5F2F14', .7, .08, .1), (0, f - .006, 0), bev=.004); tube([(-.064, f - .016, .0), (-.064, f - .016, .13), (0, f - .016, .215), (.064, f - .016, .13), (.064, f - .016, 0)], .014, ice); ball((.030, f - .022, .09), .011, sweet[2])
        for i in range(8): x = -w / 2 + i * w / 7; ball((x, f - .012, .008), .030, ice, (1, 1, .8)) if abs(x) > .08 else None                                       # drifts at the foot
    for i in range(5): a = 3.6 + i * .47; ball((.36 * math.cos(a), .30 * math.sin(a), .055), .028, sweet[i])                                                     # sweets along the path
    for x, y, s in ((-.36, -.10, 1), (.37, -.12, .85)):                                                                                                          # sugar firs
        for i in range(3): cyl((x, y, .06 + .07 * i * s), (.085 - .022 * i) * s, .10 * s, mat('#5F9670', .6, .06, .1), r2=.01, bev=.004); tor((x, y, .025 + .07 * i * s), (.076 - .022 * i) * s, .010, ice)


def table_front():
    """The cloth's drape, ry 632 to 668 with soft folds and a sage gingham band, and the two front legs to ry 727 (front layer)."""
    x0, x1 = .46, 3.06; table_slab(2.86, x1, TABLE + .0006).location.y -= .0012; table_slab(x0, 2.87, TABLE + .0004, .035).location.y -= .0008; y = TY[0] - .012; za, zb = TABLE + .0015, z_at(667, y); nu, nv, v = 260, 16, []
    fold = lambda x: .55 * math.sin(x * 9.2) + .30 * math.sin(x * 15.7 + 1.1) + .15 * math.sin(x * 26 + .4)
    for j in range(nv + 1):
        for i in range(nu + 1):
            u, t = i / nu, j / nv; x = x0 + (x1 - x0) * u; q = t ** .7; e = .018 * abs(math.sin(x * PI / .1625))                                              # scalloped hem
            up = .041 * math.exp(-((x - 2.515) / .20) ** 4) + .022 * math.exp(-((x - 1.37) / .20) ** 4)                                                      # the hem is gathered up a little over the two hidden things
            g = cloth_edge(x) * (1 - .25 * q); w = .040 * q * math.exp(-((x - 2.90) / .050) ** 2) + .030 * q * math.exp(-((x - .63) / .050) ** 2)          # round corner, a soft fold beside it
            v.append((x, y - .002 - .036 * q * (1 + fold(x)) * .8 * (1 - cloth_edge(x) / CORNER) + g - w + .030 * (1 - t) ** 40, za + (zb - za) * t - (e - .012 - up) * t ** 5))
    bz = (z_at(658, y - .03), z_at(649, y - .03)); o = mesh('drape', v, [(j * (nu + 1) + i, (j + 1) * (nu + 1) + i, (j + 1) * (nu + 1) + i + 1, j * (nu + 1) + i + 1) for j in range(nv) for i in range(nu)], gingham('cloth', '#EFE7D6', '#7E947E', .052, bz)); q = o.modifiers.new('s', 'SOLIDIFY'); q.thickness = .016
    for r in ((.65, .75), (2.77, 2.87)): bar(r[0], r[1], -3.40 + .02, -3.40 + .12, .03, TABLE - .24, woodv(OAK_D), .016)


def chair():
    """Ladder-back chair at the left edge: top rail ry 582, seat ry 652 to 695, front feet ry 770. The seat is free."""
    m, mv = wood('#8A5E39'), woodv('#8A5E39'); yf, yb, z = -4.20, -3.58, 1.0; xa, xb = -.07, .41
    for x in (xa, xb): cyl((x, yb, .87), .042, 1.74, mv, bev=.016); ball((x, yb, 1.76), .046, mv); cyl((x, yf + .03, z / 2 - .03), .042, z - .06, mv, bev=.014)
    for ry, h, e in ((589, .15, .09), (612.5, .10, 0), (634.5, .10, 0)): zz = z_at(ry, yb); extr([(-.24 - e, -h / 2), (0, -h / 2 + .015), (.24 + e, -h / 2), (.24 + e, h / 2), (0, h / 2 + .02), (-.24 - e, h / 2)], .055, m, (.17, yb - .01, zz), bev=.018)
    bar(-.20, .54, yf - .03, yb + .02, z - .13, z - .03, m, .022)
    extr(rounded(.62, .54, .10), .09, wool('#8397A8'), (.17, (yf + yb) / 2 - .015, z + .005), FLAT, .036)
    with group((.17, (yf + yb) / 2 - .015, z + .012), FLAT): tube([(a, 0, b) for a, b, _ in rounded(.62, .54, .10)], .012, wool('#E6DAC2'), True)
    bar(xa, xb, yf + .01, yf + .05, z_at(745, yf), z_at(738, yf), m, .014)
    for x in (xa, xb): bar(x - .02, x + .02, yf + .04, yb - .03, .42, .49, m, .012)


# ---------- light
def spare(lamp):
    """The orange slices and the red berries hang right beside this lamp and would bleach: it does not light them."""
    c = bpy.data.collections.new('spared'); lamp.light_linking.receiver_collection = c
    for o in KEEP: c.objects.link(o)
    for q in c.collection_objects: q.light_linking.link_state = 'EXCLUDE'


def lights():
    """Lamps on: little general light, warmth in pools. The garland on the upper wall, the strip under the spice rack on board and worktop, the oven on the tiles and the table's edge."""
    old = set(bpy.data.objects)
    light('SUN', (-3, -9, 9), S['sun'], S['sun_col'], .2, (2, 0, 0)); light('AREA', (5.5, -7, 6), S['fill'], S['fill_col'], 5, (2, -1, 1)); lib.ambient(S['amb_col'], S['amb'])
    light('SUN', (-.5, 3.4, 8.6), S['moon'], '#A9C8FF', .05, (2.4, -3.4, 0)); light('AREA', (.79, -.7, 4.4), S['window'], '#A8CBFF', 1.0, (1.2, -4, 0))
    k = S['oven']; x = sum(OV) / 2; light('POINT', (x, -.40, 1.10), 2.2 * k, '#FFC44A', .12)                                     # inside the oven
    o = light('AREA', (x, -.86, .80), S['spill'], '#FF9C2E', .62, (x, -2.7, .0)); o.data.spread = math.radians(95)                  # through its window, under the table, onto the tiles
    if S['wash']:
        light('POINT', (x, -.98, 1.02), 5.2, '#FFA040', .20); light('POINT', (2.72, -1.0, 1.10), 1.6, '#FFA445', .15)                                                                      # the oven's glow on its front and the table's far edge
        for q in (.75, 2.15): o = light('AREA', (q, -.85, z_at(98, -.85)), S['wash'] / 3.4, '#FFC47C', .9, (q, .1, z_at(225, 0))); o.data.spread = math.radians(100); spare(o)          # kept off the ceiling
        o = light('AREA', ((RACK[0] + RACK[1]) / 2, -.30, z_at(246, -.30)), 5.5 * S['strip'], '#FFBE6A', .1, ((RACK[0] + RACK[1]) / 2, -.16, COUNTER)); o.data.shape = 'RECTANGLE'; o.data.size, o.data.size_y = 1.2, .05
        light('AREA', (1.2, -.95, z_at(318, -.95)), 5.0 * S['strip'], '#FFC476', .9, (1.1, -.1, COUNTER + .3))
        o = light('AREA', (1.75, -3.35, 2.7), 6.5, '#FFBE6C', .5, (1.75, -3.0, TABLE)); o.data.spread = math.radians(75)              # a warm pool on the cloth, for the house and the present
    for o in set(bpy.data.objects) - old: o.visible_camera = False


def build():
    architecture(); window(); garland(); utensil_rail(); spice_rack(); pegboard(); pin_brackets(); cabinets(); oven(); worktop_things(); dusting(); fridge(); rug(); table_top()
    for x in (-.07, .41): contact(x, -4.17, .10, .09, .037 if x > .2 else .003, .5); contact(x, -3.58, .10, .09, .037 if x > .2 else .003, .5)
    contact(.17, -3.9, .42, .40, .038, .38); crate(False)
    with front_layer(): crate(True); table_front(); chair()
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


def grade(im, state, k=1.10):
    """The lit pictures get a tenth more colour: the view transform takes it out of warm light."""
    from PIL import Image, ImageEnhance
    if state != 'on': return im
    c = ImageEnhance.Color(im.convert('RGB')).enhance(k)
    if im.mode == 'RGBA': c.putalpha(im.getchannel('A'))
    return c


def feather(im, px):
    """Softens the front layer's edge by about a third of a room unit, so that it melts into the same pixels of the room picture."""
    from PIL import ImageFilter
    a = im.getchannel('A'); im.putalpha(a.filter(ImageFilter.GaussianBlur(.3 * px)).point(lambda v: max(0, min(255, round((v - 40) * 255 / 200))))); return tabletop(im, px)


def tabletop(im, px, x0=FRONT[0], y0=FRONT[1]):
    """The strip of tabletop left of the crate (from rx 286, ry 592 to 634) starts softly: a straight cut showed as a line beside the present."""
    import numpy as np
    from PIL import Image
    a = np.array(im); X, Y = x0 + (np.arange(im.width) + .5) / px, y0 + (np.arange(im.height) + .5) / px
    m = np.clip((X - 286) / 12, 0, 1); m = m * m * (3 - 2 * m); zone = np.outer((Y > 592) & (Y < 634), (X > 280) & (X < 298))
    a[..., 3] = np.where(zone, a[..., 3] * m, a[..., 3]).round().astype('uint8'); return Image.fromarray(a, 'RGBA')


def publish(src, q=82, R=None):
    from PIL import Image
    R = R or os.path.join(HERE, 'render'); os.makedirs(R, exist_ok=True); path = os.path.join(R, 'render.json')
    im = {s: grade(Image.open(os.path.join(src, f'room-{s}.png')).convert('RGB'), s) for s in STATES}; px = im['on'].width / RECT[2]
    for s in STATES: lr.fade(im[s], px).save(os.path.join(R, f'room-{s}.webp'), 'WEBP', quality=q, method=6)
    fr = {s: grade(Image.open(os.path.join(src, f'front-{s}.png')).convert('RGBA'), s) for s in STATES}; fx = fr['on'].width / FRONT[2]; fr = {s: feather(i, fx) for s, i in fr.items()}
    bb = fr['on'].getchannel('A').point(lambda a: 255 if a > 2 else 0).getbbox()
    assert FRONT[0] + bb[0] / fx > RECT[0] + lr.FADE and FRONT[0] + bb[2] / fx < RECT[0] + RECT[2] - lr.FADE, 'the front layer reaches the sides where the room picture fades out: fade it too'
    for s in STATES: fr[s].crop(bb).save(os.path.join(R, f'front-{s}.webp'), 'WEBP', quality=q, method=6, alpha_quality=92)
    data = json.load(open(path)) if os.path.exists(path) else {}
    data.update(room={'off': 'room-off.webp', 'on': 'room-on.webp', 'rect': RECT}, edge=EDGE, front={'off': 'front-off.webp', 'on': 'front-on.webp', 'rect': [round(FRONT[0] + bb[0] / fx, 3), round(FRONT[1] + bb[1] / fx, 3), round((bb[2] - bb[0]) / fx, 3), round((bb[3] - bb[1]) / fx, 3)]}, lit={}, thumb='thumb.webp')
    if not os.path.exists(os.path.join(R, 'thumb.webp')): lr.thumb(im['on'], px, R)
    bake.write_manifest(path, data); print({f: os.path.getsize(os.path.join(R, f)) for f in sorted(os.listdir(R)) if f.endswith('.webp')}, data['front'])


if __name__ == '__main__':
    a = dict(x.split('=', 1) for x in sys.argv[1:])
    if 'publish' in a: publish(a['publish'], int(a.get('q', 82)), a.get('to'))
    elif 'thumb' in a:
        from PIL import Image
        im = Image.open(a['thumb']).convert('RGB'); lr.thumb(im, im.width / 390, a.get('to') or os.path.join(HERE, 'render'), (0, 0))
    else: render(a.get('state', 'on'), a.get('pass', 'room'), float(a.get('px', 1)), int(a.get('samples', 24)), a.get('out', '/tmp/kitchen'), [float(v) for v in a['crop'].split(',')] if 'crop' in a else None, int(a.get('threads', 2)))
