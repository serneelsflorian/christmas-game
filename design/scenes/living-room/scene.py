"""The living room: the complete set, in two light states and two layers, from one model.

python scene.py state=on|off pass=room|front|fire px=2.5 samples=128 out=<dir> [crop=x,y,w,h]     renders <dir>/<pass>-<state>.png
python scene.py publish=<dir> [q=82]     PNGs of <dir> -> render/*.webp, the thumb and the room's keys of render/render.json

All positions follow design/targets.json: a number in a comment such as "ry 316" is a room coordinate.
Items are not in the picture; the items agent's bake lays them on top. Kit: .claude/skills/scene-art/kit.
"""
import json, math, os, random, shutil, sys, time
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, '../../../.claude/skills/scene-art/kit')]
import bpy
from mathutils import Vector
import bake, lib
import patterns as pt
from lib import BLU, CA, CRM, F, GLD, GRN, P, RED, SA, ball, box, cyl, extr, fin, gold, group, hexc, lathe, light, mat, star, tor, tube, wood, woodv, wool

RECT = [-120, -60, 630, 964]           # room rect with bleed
EDGE = '#5C4B3E'                       # the page around the picture; the outer FADE units blend into it
FADE = 44
FRONT = [-122, 560, 510, 330]          # everything of the front layer lies inside
FIRE = [234, 405, 120, 145]            # the flames
PI, V = math.pi, Vector
TOWARD = V((0, -CA, SA))               # to the camera
FACING = (-lib.A, 0, 0)                # turns a thing that faces -y straight at the camera
FRONT_OBJECTS, FLAMES = set(), set()    # front layer; the fire, a picture of its own

# strength of every light per state
STATES = {
    'on': dict(sun=2.35, sun_col='#FFEFD6', fill=85, fill_col='#FFD2A0', amb=.40, amb_col='#F0D3C4', moon=.5, sky=.72, sky_cols=('#B4CCE8', '#6E9AD0', '#34639F'), sill='#FFF8EC', window=10,
               fire=1.0, bulbs=2.4, lamp=1.0, candle=1.0, embers=1.6, expo=.19),
    'off': dict(sun=.80, sun_col='#D0DAF0', fill=112, fill_col='#FFB26A', amb=.52, amb_col='#B9BED4', moon=1.7, sky=.50, sky_cols=('#8FB2DE', '#4470B0', '#1B3A78'), sill='#C3C3C4', window=30,
                fire=0, bulbs=0, lamp=0, candle=0, embers=1.4, expo=.16),
}
S = STATES['on']


# ---------- helpers
def z_at(ry, y):
    """Height of the point at depth y that is drawn at room y `ry`."""
    return P(0, ry, y).z


class front_layer:
    """Everything made inside also goes into the front pass."""
    def __enter__(s): s.old = set(bpy.data.objects)
    def __exit__(s, *a): FRONT_OBJECTS.update(set(bpy.data.objects) - s.old)


def fit(fn, rect, y=None, z=None, stretch=False, rot=(0, 0, 0)):
    """Builds fn() so that its silhouette fills the room rect [x, y, w, h], bottom centred.
    Give the depth y, or the height z of the surface it stands on."""
    with group((0, 0, 0), rot) as g: fn()
    b = bake.screen_bounds(g); kx, kz = rect[2] / (b[2] - b[0]), rect[3] / (b[3] - b[1])
    if not stretch: kx = kz = min(kx, kz)
    g.scale = (kx, kz, kz); bottom = rect[1] + rect[3] - kz * b[3]
    if z is None: z = z_at(bottom, y)
    else: y = ((lib.FLOOR - bottom) / 100 - z * CA) / SA
    g.location = ((rect[0] + rect[2] / 2 - kx * (b[0] + b[2]) / 2) / 100, y, z)
    return g


def mesh(name, v, f, m, smooth=True):
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f)
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); return fin(o, m, smooth)


class Nodes:
    """Short notation for shader maths."""
    def __init__(s, name):
        s.m = bpy.data.materials.new(name); s.m.use_nodes = True; s.t = s.m.node_tree; s.t.nodes.clear()
        s.out = s.t.nodes.new('ShaderNodeOutputMaterial')
    def add(s, kind, *inputs, **props):
        n = s.t.nodes.new('ShaderNode' + kind)
        for k, v in props.items(): setattr(n, k, v)
        for i, v in enumerate(inputs):
            if v is not None: s.set(n.inputs[i], v)
        return n
    def set(s, sock, v):
        if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, sock)
        else: sock.default_value = v
    def math(s, op, a, b=None, c=None): return s.add('Math', a, b, c, operation=op).outputs[0]
    def ramp(s, fac, stops, mode='LINEAR'):
        n = s.add('ValToRGB', fac); e = n.color_ramp.elements; n.color_ramp.interpolation = mode
        while len(e) < len(stops): e.new(1)
        for q, (p, c) in zip(e, stops): q.position = p; q.color = hexc(c) if isinstance(c, str) else (c, c, c, 1)
        return n.outputs[0]
    def mix(s, fac, a, b):
        n = s.add('Mix', data_type='RGBA'); s.set(n.inputs[0], fac); s.set(n.inputs[6], a); s.set(n.inputs[7], b); return n.outputs[2]
    def done(s, shader): s.t.links.new(shader, s.out.inputs[0]); return s.m
    def principled(s, col, rough=.6, normal=None, **kw):
        n = s.add('BsdfPrincipled'); s.set(n.inputs['Base Color'], col); s.set(n.inputs['Roughness'], rough)
        if normal: s.set(n.inputs['Normal'], normal)
        for k, v in kw.items(): s.set(n.inputs[k.replace('_', ' ')], v)
        return n.outputs[0]


def glow_mat(col, strength):
    """Emission that adds light over what is behind it, fading out to the edge of a disc of radius 1."""
    n = Nodes('glow'); r = n.add('VectorMath', n.add('TexCoord').outputs['Object'], operation='LENGTH').outputs['Value']
    f = n.math('POWER', n.math('MAXIMUM', n.math('SUBTRACT', 1.0, r), 0.0), 2.4)
    return n.done(n.add('AddShader', n.add('Emission', hexc(col), n.math('MULTIPLY', f, strength)).outputs[0], n.add('BsdfTransparent').outputs[0]).outputs[0])


GLOWS = {}
def halo(c, r, col, strength, towards=.12):
    """Soft glow around a lamp: only the camera sees it, it lights nothing."""
    if strength <= 0: return
    m = GLOWS.get((col, strength)) or GLOWS.setdefault((col, strength), glow_mat(col, strength))
    o = lib.prim('halo', lambda bm: lib.bmesh.ops.create_circle(bm, cap_ends=True, segments=32, radius=1), m)
    o.location = V(c) + TOWARD * towards; o.rotation_euler = (PI / 2 - lib.A, 0, 0); o.scale = (r, r, r)
    for k in ('diffuse', 'glossy', 'transmission', 'shadow', 'volume_scatter'): setattr(o, 'visible_' + k, False)


def lit_mat(name, col, strength, off_col):
    """A bulb, shade or ember: glows when its lamp is on, else plain."""
    return mat(col, .4, 0, 0, emit=strength) if strength > 0 else mat(off_col, .3, .05, 0)


def contact(x, y, a, b, z=.003, k=.5):
    """Soft contact shadow under a thing that stands at x, y: an ellipse that darkens what lies below it. Room picture only."""
    n = Nodes('contact'); d = n.add('VectorMath', n.add('TexCoord').outputs['Object'], operation='LENGTH').outputs['Value']
    o = lib.prim('contact', lambda bm: lib.bmesh.ops.create_circle(bm, cap_ends=True, segments=48, radius=1), n.done(n.add('BsdfTransparent', n.ramp(d, ((.45, 1 - k), (.72, 1 - k * .42), (1, 1.0)))).outputs[0]))
    o.location = (x, y, z); o.scale = (a, b, 1)
    for q in ('diffuse', 'glossy', 'transmission', 'shadow'): setattr(o, 'visible_' + q, False)


# ---------- architecture
FX = 2.94                              # centre of the fireplace
HOLES = [(.36, 1.46, z_at(244, 0), z_at(120, 0)), (FX - .56, FX + .56, 0, 1.75)]       # window, firebox


def wallpaper(a, b, dot, name):
    n = Nodes(name); x = n.add('SeparateXYZ', n.add('TexCoord').outputs['Object']); X, Z = x.outputs[0], x.outputs[2]
    fr = n.math('FRACT', n.math('ADD', n.math('DIVIDE', X, .36), .5)); d = n.math('ABSOLUTE', n.math('SUBTRACT', fr, .5))
    stripe = n.ramp(d, ((.185, 1.0), (.2, 0.0)))
    pin = n.ramp(n.math('ABSOLUTE', n.math('SUBTRACT', d, .235)), ((.008, 1.0), (.016, 0.0)))
    dx = n.math('MULTIPLY', n.math('SUBTRACT', .5, d), .36)
    row = n.math('MULTIPLY', n.math('SUBTRACT', n.math('FRACT', n.math('DIVIDE', Z, .34)), .5), .34)
    r = n.math('ADD', n.math('ABSOLUTE', dx), n.math('MULTIPLY', n.math('ABSOLUTE', row), .72))
    c = n.mix(stripe, hexc(a), hexc(b)); c = n.mix(n.math('MULTIPLY', pin, .6), c, hexc(b)); c = n.mix(n.ramp(r, ((.024, 1.0), (.03, 0.0))), c, hexc(dot))
    z = n.add('TexNoise', None, None, 60.0, 3.0); bump = n.add('Bump', .12, .01); n.set(bump.inputs['Height'], z.outputs[0])
    return n.done(n.principled(c, .9, bump.outputs[0]))


def slab_with_holes(x0, x1, z0, z1, holes, y0, y1, m, name):
    """Wall panel between y0 (front) and y1 (back) with rectangular openings."""
    xs = sorted({x0, x1, *[v for h in holes for v in h[:2]]}); zs = sorted({z0, z1, *[min(max(v, z0), z1) for h in holes for v in h[2:]]}); v, f = [], []
    inside = lambda x, z: any(h[0] < x < h[1] and h[2] < z < h[3] for h in holes)
    def quad(*p): k = len(v); v.extend(p); f.append((k, k + 1, k + 2, k + 3))
    for a, b in zip(xs, xs[1:]):
        for c, d in zip(zs, zs[1:]):
            if inside((a + b) / 2, (c + d) / 2): continue
            quad((a, y0, c), (b, y0, c), (b, y0, d), (a, y0, d)); quad((a, y1, c), (a, y1, d), (b, y1, d), (b, y1, c))
    for a, b, c, d in holes:
        quad((a, y0, c), (a, y0, d), (a, y1, d), (a, y1, c)); quad((b, y0, c), (b, y1, c), (b, y1, d), (b, y0, d))
        quad((a, y0, c), (a, y1, c), (b, y1, c), (b, y0, c)); quad((a, y0, d), (b, y0, d), (b, y1, d), (a, y1, d))
    return mesh(name, v, f, m, False)


def architecture():
    white = mat('#FBF3E4', .5, .03, .04); x0, x1 = -1.7, 5.6
    slab_with_holes(-12, 16, -.4, 18, HOLES, 0, .22, wallpaper('#E8D9BC', '#DAC6A1', '#BFA47C', 'wallpaper'), 'wall')
    box(((x0 + x1) / 2, -.004, z_at(68, 0) + 1), (x1 - x0, .02, 2), mat('#E2D0AE', .9, .04, .08, 30), 0)       # plain frieze above the rail, behind the HUD
    for z, d, h in ((68, .16, .10), (75, .11, .07)): box(((x0 + x1) / 2, -d / 2, z_at(z, -d)), (x1 - x0, d, h), white, .025)
    for a, b in ((x0, FX - .80), (FX + .80, x1)):
        box(((a + b) / 2, -.035, .17), (b - a, .07, .34), white, .02); box(((a + b) / 2, -.05, .355), (b - a, .1, .05), white, .02)
    rnd = random.Random(3); planks = ['#BD9771', '#B58F69', '#C49F7A', '#B08A65', '#BB946E']
    mesh('subfloor', [(x0, 0, -.06), (x1, 0, -.06), (x1, -7.6, -.06), (x0, -7.6, -.06)], [(0, 3, 2, 1)], mat('#8A6442', .9, 0, 0))
    for r in range(17):
        x = x0 - rnd.random() * 1.5
        while x < x1:
            L = 1.9 + rnd.random() * 1.3
            box((x + L / 2, -.2 - r * .44, -.05 + rnd.uniform(-.003, .003)), (L - .004, .431, .1), mat(rnd.choice(planks), .68, .12, .1, 4, stretch=(.8, 7, 7)), .012); x += L


def window():
    x0, x1, z0, z1 = HOLES[0]; cx, w, h = (x0 + x1) / 2, x1 - x0, z1 - z0; white = mat('#FFF8EC', .45, .03, .04); on = S['sky']
    n = Nodes('sky'); z = n.add('SeparateXYZ', n.add('TexCoord').outputs['Object']).outputs[2]
    col = n.ramp(n.math('DIVIDE', n.math('SUBTRACT', z, 2.6), 2.4), tuple(zip((0, .45, .9), S['sky_cols'])))
    mesh('sky', [(cx - 2, 1.5, 1.5), (cx + 2, 1.5, 1.5), (cx + 2, 1.5, 6), (cx - 2, 1.5, 6)], [(0, 1, 2, 3)], n.done(n.add('Emission', col, on).outputs[0]))
    snow, dim = mat('#EAF2FC', .9, .03, .1, emit=.55 * on), mat('#C3D6EE', .9, .03, .1, emit=.5 * on)
    ball((cx + .5, 1.3, z_at(262, 1.3)), .8, dim, (1.5, .1, .6)); ball((cx - .45, 1.0, z_at(270, 1.0)), .8, snow, (1.5, .1, .55))
    mx, mz = cx - .27, z_at(158, 1.3); m = Nodes('moon'); d = m.add('VectorMath', m.add('TexCoord').outputs['Object'], operation='LENGTH').outputs['Value']
    m = m.done(m.add('MixShader', m.ramp(d, ((.80, 1.0), (1, 0.0))), m.add('BsdfTransparent').outputs[0], m.add('Emission', hexc('#FFF4D6'), 1.25).outputs[0]).outputs[0])
    o = lib.prim('moon', lambda bm: lib.bmesh.ops.create_circle(bm, cap_ends=True, segments=48, radius=1), m); o.location = (mx, 1.3, mz); o.rotation_euler = (PI / 2 - lib.A, 0, 0); o.scale = (.115,) * 3
    halo((mx, 1.3, mz), .5, '#CFE0FF', .34, .3)
    def fir(haze):                                     # hazy firs with snow on the upper half of every tier, softly shaded, no outline
        n = Nodes('fir'); t = n.add('TexCoord'); z = n.add('SeparateXYZ', t.outputs['Generated']).outputs[2]; w = n.add('TexNoise', t.outputs['Object'], None, 9.0, 1.0).outputs[0]
        f = n.ramp(n.math('ADD', z, n.math('MULTIPLY', n.math('SUBTRACT', w, .5), .35)), ((.36, 0.0), (.44, 1.0)))
        g = n.add('VectorMath', n.add('NewGeometry').outputs['Normal'], (-.62, -.62, .48), operation='DOT_PRODUCT').outputs['Value']; g = n.ramp(g, ((.1, 0.0), (1, 1.0)))
        tree_ = n.mix(g, hexc('#3F6F90'), hexc('#5F93A8')); cap = n.mix(g, hexc('#A9C2E2'), hexc('#F2F7FF')); sky = hexc(S['sky_cols'][0])
        return n.done(n.add('Emission', n.mix(haze, n.mix(f, tree_, cap), sky), on * 1.15).outputs[0])
    for x, ry, k_, y, haze in ((.36, 243, .38, .75, .12), (.12, 238, .27, .9, .34), (-.36, 236, .25, .9, .34)):
        z = z_at(ry, y); m = fir(haze)
        for k in range(3): cyl((cx + x, y - .02 * k, z + k_ * (.3 + k * .42)), k_ * (.52 - .12 * k), k_ * .66, m, r2=0, bev=0)
    rnd = random.Random(5)
    for i in range(34): ball((cx + rnd.uniform(-.5, .5), .35, z_at(rnd.uniform(122, 232), .35)), rnd.uniform(.008, .017), snow)
    # frame: reveal, casing, glazing bars
    for s in (-1, 1):
        box((cx + s * (w / 2 + .05), -.03, (z0 + z1) / 2), (.13, .1, h + .2), white, .025); box((cx + s * (w / 2 - .02), .07, (z0 + z1) / 2), (.05, .1, h), white, .015)
    box((cx, -.03, z1 + .05), (w + .24, .1, .13), white, .025); box((cx, .07, z1 - .02), (w, .1, .05), white, .015); box((cx, .07, z0 + .03), (w, .1, .06), white, .015)
    box((cx, .07, (z0 + z1) / 2), (.045, .07, h), white, .015); box((cx, .07, z0 + h * .56), (w, .07, .045), white, .015)
    # sill: cards stand at ry 244, y -.36, clear of the curtains
    zs = z_at(244, -.36); box((cx, -.23, zs - .045), (1.56, .50, .09), mat(S['sill'], .5, .03, .04), .03); box((cx, -.06, zs - .13), (1.36, .16, .09), white, .025)
    for kind, r in (('snow', (27, 218, 22, 26)), ('tree', (76, 220, 21, 24)), ('star', (136, 216, 22, 28))): fit(lambda: pt.card_model(kind), r, z=zs, stretch=True)
    # curtains to the sill, held by a tie, on a brass rod
    zr = z_at(112, -.12); rod = gold(); tube([(.12, -.12, zr), (cx, -.12, zr), (1.7, -.12, zr)], .018, rod)
    for x in (.12, 1.7): ball((x, -.12, zr), .04, rod)
    cloth = mat('#7E9F8C', .95, .1, .5, 60, sheen=.4); ztop, zend, ztie = zr + .05, zs + .015, zr - .9
    for s in (-1, 1):
        nu, nv, v = 44, 40, []
        for j in range(nv + 1):
            t = j / nv; z = ztop + (zend - ztop) * t; tie = math.exp(-((z - ztie) / .17) ** 2); wd = .30 * (1 - .42 * tie) + .02 * t
            for i in range(nu + 1):
                u = i / nu; a = u * 2 * PI * 4.5; edge = cx + s * (.80 - u * wd - .0 * tie)
                v.append((edge + .008 * math.sin(a * 2), -.095 - .032 * math.cos(a) * (1 - .55 * tie) - .015 * tie, z))
        f = [(j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i) for j in range(nv) for i in range(nu)]
        o = mesh('curtain', v, f, cloth); q = o.modifiers.new('s', 'SOLIDIFY'); q.thickness = .02
        tor((cx + s * .714, -.11, ztie), .1, .02, wool(CRM), (0, 0, 0), (1, .75, 1.3))
        for i in range(4): tor((cx + s * (.77 - i * .07), -.12, zr), .034, .008, rod, (0, PI / 2, 0))


# ---------- greenery
SPRIGS = {}
def sprig(size='tree'):
    """Fir twig along +z, length 1, needles all around it; a few shared meshes, coloured dark at the stem, light at the tips."""
    if not SPRIGS:
        def needles(lo, hi, tip0, tip1):
            n = Nodes('needles'); t = n.add('Attribute', attribute_name='tip').outputs['Fac']; r = n.add('ObjectInfo').outputs['Random']
            return n.done(n.principled(n.mix(t, n.mix(r, hexc(lo), hexc(hi)), n.mix(r, hexc(tip0), hexc(tip1))), .62, Subsurface_Weight=.05, Subsurface_Scale=.05))
        green, light_green = needles('#14502F', '#1F623C', '#338A57', '#54A664'), needles('#2A7046', '#357D4C', '#5BAA6A', '#7FC07E')
        for kind, count, seeds, m in (('tree', 58, 4, green), ('fine', 40, 3, green), ('wreath', 40, 3, light_green)):
            for q in range(seeds):
                rnd = random.Random(20 + q); v, f, tips = [], [], []
                def needle(b, d, L, r):
                    e = d.to_track_quat('Z', 'Y'); k = len(v)
                    for h, w, c in ((0, .6, .0), (.45, 1, .5), (.85, .62, .95)):
                        for i in range(5): v.append(b + d * L * h + e @ V((r * w * math.cos(i * 1.2566), r * w * math.sin(i * 1.2566), 0))); tips.append(c)
                    v.append(b + d * L); tips.append(1)
                    for j in range(2):
                        for i in range(5): f.append((k + j * 5 + i, k + j * 5 + (i + 1) % 5, k + j * 5 + 5 + (i + 1) % 5, k + j * 5 + 5 + i))
                    for i in range(5): f.append((k + 10 + i, k + 10 + (i + 1) % 5, k + 15))
                for i in range(count):
                    h = i / count; a = i * 2.39996 + rnd.uniform(-.3, .3); spread = rnd.uniform(.62, .95) * (1 - .45 * h)
                    d = V((math.cos(a) * math.sin(spread), math.sin(a) * math.sin(spread), math.cos(spread)))
                    needle(V((0, 0, h * .78)), d, (.40 - .14 * h) * rnd.uniform(.85, 1.1), .034)
                needle(V((0, 0, .74)), V((0, 0, 1)), .28, .036)
                me = bpy.data.meshes.new('sprig'); me.from_pydata(v, [], f); me.materials.append(m)
                me.attributes.new('tip', 'FLOAT', 'POINT').data.foreach_set('value', tips)
                for p in me.polygons: p.use_smooth = True
                SPRIGS.setdefault(kind, []).append(me)
    return SPRIGS[size]


def put_sprig(rnd, c, d, L, kind='tree', fat=1):
    o = bpy.data.objects.new('sprig', rnd.choice(sprig(kind))); bpy.context.collection.objects.link(o)
    o.location = c; o.scale = (L * fat, L * fat, L); q = V(d).to_track_quat('Z', 'Y').to_euler(); q.rotate_axis('Z', rnd.uniform(0, 6)); o.rotation_euler = q


def bulb(p, up=False, r=.031, glow=True):
    """Glass fairy light with a brass cap."""
    s = -1 if up else 1; b = S['bulbs']
    ball(p, r, mat('#FFC96B', .4, 0, 0, emit=b) if b else mat('#F0C98A', .15, .03, 0), (1, 1, 1.35)); cyl((p[0], p[1], p[2] + s * r * 1.5), r * .55, r * .9, gold(), bev=0)
    if b and glow: halo(p, r * 6.5, '#FFA63A', .42, .1)


def along(pts, step):
    """Points every `step` along a polyline."""
    out, rest = [], 0
    for a, b in zip(pts, pts[1:]):
        d = (b - a).length; t = rest
        while t < d: out.append(a.lerp(b, t / d)); t += step
        rest = t - d
    return out


WIRE = lambda: mat('#3B4A2C', .6, 0, 0)


def garland_top():
    rnd = random.Random(11); xs = [-1.75 + .05 * i for i in range(150)]
    line = [P(x * 100, 80 + 17 * abs(math.sin((x - .15) * PI / 1.10)) ** .9, -.24) for x in xs]
    for p in along(line, .036):
        a = rnd.uniform(0, 2 * PI); s = rnd.choice((-1, 1)); put_sprig(rnd, p, (s * .9, -.45 + .35 * math.cos(a), .6 * math.sin(a)), rnd.uniform(.17, .23), 'fine', 1.15)
    lights = along([p + V((0, -.12, -.03)) for p in line], .30)
    tube([p + V((0, .0, .02 + .015 * (i % 2))) for i, p in enumerate(lights)], .007, WIRE())
    for i, p in enumerate(lights): bulb(p + V((0, -.02, -.045)), r=.034)
    for k in range(-1, 6):                             # wooden berries and a knot where it is pinned up
        x = .15 + 1.10 * k; p = P(x * 100, 79, -.40)
        for a, b in ((-.05, 0), (.045, .015), (0, -.05)): ball(p + V((a, 0, b)), .036, mat('#B4453C', .35, .05, 0))


def wreath():
    rnd = random.Random(4); c = P(187, 204, -.1); R = .15
    for ring, k in ((0, 34), (1, 34), (2, 30)):
        for i in range(k):
            a = 2 * PI * i / k + ring * .1; o = V((math.cos(a), 0, math.sin(a))); tan = V((-math.sin(a), 0, math.cos(a)))
            put_sprig(rnd, c + o * R + V((0, -.02 - ring * .03, 0)), tan + o * rnd.uniform(-.55, .6) + V((0, -.25 * ring - .1, 0)), .15, 'wreath', 1.35)
    for i in range(5):                                  # berries in pairs
        a = PI / 2 + 2 * PI * i / 5 + (.63 if i else .63)
        if abs(a - 1.5 * PI) > .3:
            for k in (-1, 1): ball(c + V(((R + .012 * k) * math.cos(a + .13 * k), -.19, (R + .012 * k) * math.sin(a + .13 * k) + .06)), .026, mat('#D0493E', .3, .05, 0))
    tube([c + V((0, -.01, R)), P(187, 172, -.03)], .008, wool('#B4453C')); ball(P(187, 172, -.03), .016, gold())
    with group(c + V((0, -.32, -R + .06)), FACING): pt.big_bow((0, 0, -.03), mat('#D0493E', .7, .08, .1, 40), .155)


# ---------- pattern cues: the patterns of the items, bold enough to read at 1 px per unit
CREAM = lambda: mat('#FFF8E8', .5, .02, 0)
SEA = '#3677B4'                        # the frost blue, deep enough to carry cream lines in greyscale


def tag(kind, R=.11):
    """Round enamel tag with a cream rim, facing -y, R with the rim. Tree: red gold frost snow; mantel: dots flake holly."""
    w = CREAM(); r = R * .86; y = -.026
    col = {'red': '#B81D1E', 'gold': '#DB920F', 'frost': SEA, 'snow': '#FFF8E8', 'dots': '#B81D1E', 'flake': SEA, 'holly': '#23734C'}[kind]
    cyl((0, .012, 0), R * .97, .036, w, (PI / 2, 0, 0), .008); cyl((0, -.004, 0), r, .036, mat(col, .5, .04, .03), (PI / 2, 0, 0), .003)
    tor((0, -.018, 0), R * .905, R * .095, w, (PI / 2, 0, 0))
    if kind == 'red':                                  # runs from rim to rim, so that it is a band and not a letter
        z = [V((r * (-.95 + .38 * i), y, r * (.27 if i % 2 else -.27))) for i in range(6)]
        for a, b in zip(z, z[1:]): tube([a, b], r * .135, w)
    if kind == 'gold':
        berry = mat('#8E1832', .5, .04, .03); h = r * .44; e = math.sqrt(r * r - h * h)
        extr([(-e, -h, 1), (e, -h, 1), (r * .97, 0), (e, h, 1), (-e, h, 1), (-r * .97, 0)], .014, berry, (0, y + .002, 0), bev=.003)
        for i in (-1, 0, 1): ball((i * r * .56, y - .006, 0), r * .23, w, (1, .4, 1))
    if kind == 'frost':
        for k in (-1, 0, 1): tube([(k * r * .12, y, r * .84), (k * r * .56, y, 0), (k * r * .12, y, -r * .84)], r * .13, w)
    if kind == 'snow': pt.snowflake(r * .86, mat('#2563A0', .5, .03, 0), (0, y, 0), r * .13)
    if kind == 'flake': pt.snowflake(r * .84, w, (0, y, 0), r * .13)
    if kind == 'dots':
        for a, b in ((0, 0), (-.46, .42), (.46, .42), (-.46, -.42), (.46, -.42)): ball((a * r, y + .003, b * r), r * .215, w, (1, .45, 1))
    if kind == 'holly': pt.holly(r * .84, w, mat('#D23A34', .4, .03, 0), (0, y, r * .12), r * .12)


def coaster(kind, R=.21, th=.03):
    """Coaster lying flat. cocoa: one cream diamond on the berry band; candy: broad cream stripes on berry."""
    w, berry = CREAM(), mat(pt.BERRY, .5, .05, .04); r = R * .87; cyl((0, 0, th / 2), R, th, w, bev=.008)
    if kind == 'cocoa':
        h = r * .56; arc = [(r * math.cos(a), r * math.sin(a), 1) for a in [math.asin(.56) * (k / 5 - 1) for k in range(11)]]
        extr(arc + [(-x, -z, 1) for x, z, _ in arc], .012, berry, (0, 0, th + .001), (-PI / 2, 0, 0), .003); pt_ = r * .52
        extr([(0, pt_, 1), (pt_ * .95, 0, 1), (0, -pt_, 1), (-pt_ * .95, 0, 1)], .012, w, (0, 0, th + .009), (-PI / 2, 0, 0), .003)
    else:
        cyl((0, 0, th / 2 + .006), r, th, berry, bev=.003)
        for i in (-1, 0, 1):
            o = i * r * .60; h = math.sqrt(r * r * .97 - (abs(o) + r * .13) ** 2)
            box((o * .8, -o * .6, th + .007), (r * .27, h * 2, .012), w, .004, (0, 0, -math.atan2(.6, .8)))


# ---------- tree
TX, TY, TOP = 1.05, -.47, z_at(290, -.47)
TIERS = 7


def tier(i):
    """(z of the branch tips, radius) of tier i, bottom first."""
    t = i / TIERS; return 1.02 + (TOP - 1.10) * (1 - (1 - t) ** 1.12) * .985, .79 * (1 - t) ** .92 + .055


def tree_radius(z):
    """Outer radius of the foliage at height z: a saw tooth of tiers, smoothed."""
    for i in range(TIERS):
        z0, r0 = tier(i); z1, r1 = tier(i + 1) if i < TIERS - 1 else (TOP, .05)
        if z <= z1: t = max(0, (z - z0) / (z1 - z0)); return r0 + (r1 * .86 - r0) * min(1, t)
    return .04


def on_tree(rx, ry, out=.06):
    """Point on the front of the foliage that is drawn at rx, ry."""
    dx = rx / 100 - TX; y = TY
    while y > TY - 1.4:
        r = tree_radius(z_at(ry, y))
        if TY - y >= math.sqrt(max(0, r * r - dx * dx)) + out: break
        y -= .01
    return V((rx / 100, y, z_at(ry, y)))


# tag, its centre, and the top of the bauble's box: no tag reaches into a target box
MEDALS = (('snow', 105, 304.5, 105, 318), ('red', 81.5, 367, 87, 380), ('gold', 135, 415.5, 135, 428), ('frost', 77, 457.5, 77, 470))


def tree():
    rnd = random.Random(8); bark = woodv('#7A4E30')
    # woven pot on the floor, clear of the present in front of it (its back is at y -.85)
    m1, m2 = mat('#C79A62', .8, .15, .4, 30, stretch=(1, 1, 5)), mat('#B3854E', .8, .15, .4, 30, stretch=(1, 1, 5))
    for i in range(6): tor((TX, TY, .04 + .066 * i), .165 + .012 * i, .038, m1 if i % 2 else m2)
    cyl((TX, TY, .2), .19, .38, mat('#5C3B22', .9), bev=0, r2=.2); cyl((TX, TY, .75), .06, 1.0, bark)
    for i in range(TIERS):
        z, R = tier(i); z1, _ = tier(i + 1) if i < TIERS - 1 else (TOP + .05, 0); H = z1 - z; core = mat('#0E3B26', .95, 0, 0)
        cyl((TX, TY, z + H * .78), R * (.80 if i < 5 else .55), H * (1.5 if i < 6 else 1.1), core, r2=R * .06, bev=0)
        for ring in range(5):
            u = ring / 5; r = R * (1 - .72 * u); n = max(5, int(r * 40 + 6 + (i > 4) * 3)); L = (.30 if i < 5 else .22 if i < 6 else .16) * (1 - .12 * u)
            for k in range(n):
                a = 2 * PI * (k + rnd.random() * .7 + .5 * (ring % 2)) / n
                if math.sin(a) > .35: continue
                droop = -.48 + rnd.uniform(-.14, .16) - .1 * (1 - u); d = V((math.cos(a), math.sin(a), droop)).normalized(); tip = V((TX + r * math.cos(a), TY + r * math.sin(a), z + H * 1.15 * u + rnd.uniform(-.02, .02)))
                put_sprig(rnd, tip - d * L * .8, d, L * rnd.uniform(.9, 1.1), 'tree', .92)
    for k in range(7): a = 2 * PI * k / 7; put_sprig(rnd, (TX, TY, TOP - .16), (math.cos(a) * .5, math.sin(a) * .5, 1), .17)
    # string of lights: one swag per tier, wire on the branches, clear of the ornament tags
    clear = lambda p: (lambda x, y: all(math.hypot(x - m[1], y - m[2]) > 24 and math.hypot(x - m[3], y - m[4]) > 13 for m in MEDALS))(p.x * 100, lib.FLOOR - (p.z * CA + p.y * SA) * 100)
    wire = []
    for i in range(TIERS - 1):
        z, R = tier(i); z1, R1 = tier(i + 1); n = 26
        for k in range(n + 1):
            a = (-1.08 + 1.16 * k / n) * PI; a = a if i % 2 else -PI - a; up = .22 + .45 * (k / n); zz = z + (z1 - z) * up; r = (R + (R1 * .86 - R) * up) + .05
            wire.append(V((TX + r * math.cos(a), TY + r * math.sin(a) * 1.0, zz + .035 * math.sin(k * .72 + i * 2))))
    tube(wire, .0075, mat('#C99A4A', .5, 0, 0, metal=.2))
    for p in along(wire, .205):
        if p.y < TY + .12 and clear(p): bulb(p + V((0, -.03, .035)), True, .029)
    # ornament tags with a hook: the cue of each bauble
    for kind, x, y, bx, hook in MEDALS:
        p = on_tree(x, y, .11); yy = min(p.y, on_tree(bx, hook + 3, .06).y)
        with group(p, FACING): tag(kind)
        q = lambda dx, ry: V((bx / 100 + dx, yy, z_at(ry, yy)))
        tube([q(0, y + 10.5), q(0, hook - .5), q(.012, hook + 3.6), q(.036, hook + 3), q(.038, hook - 1)], .0125, gold())
    with group((TX, TY - .1, TOP + .115), FACING):
        R, v, f = .185, [(0, -.085, .07), (0, .05, .07)], []                              # faceted, so that it keeps its shape in every light
        for i in range(10): a = PI / 2 + i * PI / 5; q = R if i % 2 == 0 else R * .47; v.append((q * math.cos(a), 0, .07 + q * math.sin(a)))
        for i in range(10): j = (i + 1) % 10; f += [(0, 2 + i, 2 + j), (1, 2 + j, 2 + i)]
        o = mesh('star', v, f, mat('#F4C82E', .34, .04, .03, metal=.3), False); q = o.modifiers.new('b', 'BEVEL'); q.width = .010; q.segments = 3
        cyl((0, .05, -.08), .035, .13, gold())
    if S['bulbs']: halo((TX, TY - .1, TOP + .12), .42, '#FFB84A', .4, -.3)
    # a few wooden beads and snow-white pine stars would compete with the cues: the tree stays plain


# ---------- fireplace, mantel, shelf
HEARTH, MANTEL_Y = .208, -.70
MANTEL = z_at(318, MANTEL_Y)           # top of the mantel, front edge at ry 318
SHELF_D = .36


def flames(c):
    """Chubby tongues of fire grown together into one body, coloured by height and depth: pale core, orange tips. c: the foot."""
    tongues = ((0, .03, .80, .150, .05), (-.165, .0, .56, .115, -.05), (.175, .0, .62, .120, .045), (-.275, .02, .34, .075, -.03), (.055, -.07, .40, .100, -.03))
    N, M, v, f = 28, 24, [], []; axis = lambda i, u: (lambda x, y, h, w, l: (x + l * (1.9 * u * u + .9 * math.sin(u * 4.6)), y, w * (math.sin(PI * min(1, .13 + .87 * u) ** .72) ** .8) * (1 - .12 * u) + .012 + .003 * u))(*tongues[i])
    for i, (x, y, h, w, l) in enumerate(tongues):
        k = len(v)
        for j in range(M + 1):
            u = j / M; ax, ay, rr = axis(i, u); v += [(ax + rr * math.cos(2 * PI * q / N), ay + rr * .62 * math.sin(2 * PI * q / N), h * u) for q in range(N)]
        f += [(k + j * N + q, k + j * N + (q + 1) % N, k + (j + 1) * N + (q + 1) % N, k + (j + 1) * N + q) for j in range(M) for q in range(N)] + [tuple(range(k, k + N))[::-1], tuple(range(k + M * N, k + M * N + N))]
    raw = mesh('raw', v, f, None); q = raw.modifiers.new('r', 'REMESH'); q.mode = 'VOXEL'; q.voxel_size = .011; q = raw.modifiers.new('s', 'SMOOTH'); q.factor = .5; q.iterations = 14
    bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(raw.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(raw)
    heat = []
    for p in me.vertices:                              # heat: 1 at the foot, 0 at the tip of the tongue the point belongs to
        a = b = 0
        for i, t in enumerate(tongues):
            u = max(0, p.co.z / t[2])
            if u < 1.08: ax, ay, rr = axis(i, min(1, u)); g = math.exp(-9 * math.hypot(p.co.x - ax, (p.co.y - ay) * .8) / (rr + .035)); a += g * (1 - min(1, u)); b += g
        heat.append(a / b if b > 1e-9 else 0)
    me.attributes.new('heat', 'FLOAT', 'POINT').data.foreach_set('value', heat)
    n = Nodes('fire'); h = n.add('Attribute', attribute_name='heat').outputs['Fac']; face = n.math('SUBTRACT', 1.0, n.add('LayerWeight', .5).outputs['Facing'])
    x = n.math('ADD', n.math('MULTIPLY', h, .60), n.math('MULTIPLY', n.math('POWER', face, 2.2), .52))
    col = n.ramp(x, ((.10, '#E44A06'), (.34, '#F66E0C'), (.54, '#FF9A1E'), (.70, '#FFC23E'), (.82, '#FFE48C'), (.93, '#FFF8DA')))
    o = bpy.data.objects.new('flames', me); bpy.context.collection.objects.link(o); me.materials.clear(); me.materials.append(n.done(n.add('Emission', col, 1.0).outputs[0])); o.location = c
    for p in me.polygons: p.use_smooth = True
    o.visible_shadow = False; FLAMES.add(o)


def fire():
    y = .24; z = HEARTH; rnd = random.Random(2)
    iron = mat('#2E2A2C', .5, .1, .1, metal=.4)
    for x in (-.24, .24): box((FX + x, y - .02, z + .06), (.035, .5, .035), iron, .01); tube([(FX + x, y - .27, z), (FX + x, y - .28, z + .16), (FX + x, y - .33, z + .22)], .02, iron); ball((FX + x, y - .33, z + .24), .034, iron)
    # ember bed: smooth dark lumps, packed on a glowing core that shows in the cracks between them
    glow = Nodes('ember glow'); q = glow.add('TexNoise', None, None, 5.0, 1.0).outputs[0]; glow = glow.done(glow.add('Emission', glow.ramp(q, ((.35, '#C22A00'), (.65, '#FF9A14'))), S['embers']).outputs[0])
    ball((FX, y - .01, z + .02), 1, glow, (.40, .215, .052)); coal = [mat(h, .85, .12, .15, 9) for h in ('#4A342E', '#5A4038', '#3E2C28')]
    for k, (n, R) in enumerate(((22, 1.0), (17, .74), (10, .45))):
        for i in range(n):
            a = 2 * PI * (i + .5 * (k % 2)) / n + rnd.uniform(-.06, .06); r = rnd.uniform(.043, .056)
            ball((FX + .39 * R * math.cos(a), y - .01 + .21 * R * math.sin(a), z + .026 + .012 * k), r, rnd.choice(coal), (1, .85, .72), (0, 0, rnd.uniform(0, 3)))
    bark, cut = mat('#7B4C2E', .85, .3, .8, 12, stretch=(1, 5, 5)), mat('#D9A871', .7, .12, .1)
    for x, yy, h, r, a in ((-.02, -.10, .145, .07, .05), (.02, .11, .15, .075, -.08), (-.05, .0, .265, .065, .16), (.1, -.03, .36, .05, -.5)):
        L = .62 if a > -.4 else .42; d = V((math.cos(a), 0, math.sin(a))); c = V((FX + x, y + yy, z + h))
        cyl(c, r, L, bark, (0, PI / 2 - a, 0), .012)
        for s in (-1, 1): cyl(c + d * s * L * .495, r * .82, .015, cut, (0, PI / 2 - a, 0), 0)
    if S['fire']: flames((FX, y - .13, z + .165)); halo((FX, y - .2, z + .38), .78, '#FF7A10', .34, .25)


def fireplace():
    rnd = random.Random(6); tones = ['#CFC4B4', '#BFB1A0', '#D9D0C2', '#B5A797', '#C7B8A4', '#C3BBB0']; stone = lambda: mat(rnd.choice(tones), .88, .12, .55, 7)
    mortar = mat('#9A8B7B', .95, .1, .4, 20); yf = -.02; x0, x1 = FX - .81, FX + .81; top = MANTEL - .18; Ra = .47; zc = z_at(420, yf) - Ra      # arch: rx 247..341, ry 420
    arch = [(FX + Ra * math.cos(a), zc + Ra * math.sin(a), 1) for a in [PI * k / 24 for k in range(25)]]
    extr([(x1, .0, 1), (x1, top, 1), (x0, top, 1), (x0, .0, 1), (FX - Ra, .0, 1)] + arch[::-1] + [(FX + Ra, .0, 1)], .11, mortar, (0, yf + .055, 0), bev=.004)
    # firebox: dark brick, open at the front
    soot, joint = [mat(h, .95, .2, .5, 9) for h in ('#5A3A30', '#4A302A', '#634234')], mat('#2A1D1B', .95, 0, 0); yb = .62
    box((FX, yb + .06, .9), (1.3, .1, 2), joint, 0); box((FX, .26, HEARTH - .062), (1.2, .8, .1), mat('#6A5348', .95, .2, .4), .01); box((FX, .3, 1.86), (1.3, .8, .1), joint, 0)
    for s in (-1, 1): box((FX + s * .56, .32, .9), (.06, .66, 2), joint, 0)
    for r in range(13):
        for k in range(-3, 4):
            x = k * .24 + (.12 if r % 2 else 0)
            if abs(x) < .6: box((FX + x, yb, HEARTH + .06 + r * .125), (.222, .05, .108), rnd.choice(soot), .015)
        for s in (-1, 1):
            for k in range(3): box((FX + s * .53, .1 + k * .21 + (.1 if r % 2 else 0), HEARTH + .06 + r * .125), (.05, .195, .108), rnd.choice(soot), .015)
    # stones in rows up to the arch stones
    Ro = Ra + .15; rows = 9; rh = (top - HEARTH) / rows
    for r in range(rows):
        z = HEARTH + (r + .5) * rh; hi = z + rh * .3; dz = max(0, hi - zc); cut = Ro - .06 if hi < zc else math.sqrt(max(0, (Ro - .03) ** 2 - dz * dz))
        for a, b in (((x0, FX - cut), (FX + cut, x1)) if cut > .12 else ((x0, x1),)):
            n = max(1, round((b - a) / .34)); ws = [rnd.uniform(.75, 1.25) for _ in range(n)]; k = (b - a) / sum(ws); x = a
            for w in ws:
                w *= k; box((x + w / 2, yf - .035 - rnd.uniform(0, .02), z), (w - .022, .12, rh - .024), stone(), .045, (0, rnd.uniform(-.012, .012), 0)); x += w
    for k in range(11):                                # arch stones
        a = PI * (k + .5) / 11; key = k == 5; R = Ra + (.085 if key else .07); box((FX + R * math.cos(a), yf - .07, zc + R * math.sin(a)), (.17 if not key else .21, .17, .128 if not key else .15), stone(), .035, (0, -a, 0))
    for s in (-1, 1):
        for j in range(4): h = (zc - HEARTH) / 4; box((FX + s * (Ra + .07), yf - .07, HEARTH + h * (j + .5)), (.17, .17, h - .02), stone(), .035)
    # hearth slab: front edge ry 564
    x = FX - .90; yh = -.44
    for w in (.52, .74, .56): box((x + w / 2, yh / 2 - .02, HEARTH / 2), (w - .014, -yh + .04, HEARTH), mat(rnd.choice(tones[:3]), .85, .1, .4, 7), .035); x += w
    # toy stand: a plain round of wood with a blue rim and a brass post at the back (the soldier's feet at ry 556)
    c = V((3.57, F(0, 555 + HEARTH * CA * 100).y, HEARTH)); cyl(c + V((0, 0, .02)), .138, .04, mat('#3F74A8', .45, .04, .03), bev=.012); cyl(c + V((0, 0, .032)), .114, .024, wood('#C58A50'), bev=.006)
    cyl(c + V((0, .085, .13)), .011, .19, gold(), bev=0); ball(c + V((0, .085, .235)), .021, gold())
    fire()


def mantel():
    oak = wood('#A86C40'); x0, x1 = 1.965, 3.915; cx, w = (x0 + x1) / 2, x1 - x0; h = .19
    box((cx, MANTEL_Y / 2, MANTEL - h / 2), (w, -MANTEL_Y, h), oak, .035); box((cx, -.27, MANTEL - h - .035), (w - .16, .5, .08), wood('#8F5833'), .02)
    for s in (-1, 1): box((FX + s * .70, -.30, MANTEL - .36), (.13, .4, .3), wood('#8F5833'), .04)
    # plaques with the stocking patterns, brass hooks under them (stocking loops at ry 335)
    for kind, x in (('dots', 243), ('flake', 293), ('holly', 343)):
        y = MANTEL_Y - .012; z = z_at(323.4, y)
        with group((x / 100, y, z), FACING): tag(kind)
        q = lambda dx, ry, yy=y - .02: (x / 100 + dx, yy, z_at(ry, yy))
        tube([q(0, 333), q(0, 337), q(.012, 341.5), q(.036, 341), q(.04, 337)], .014, gold())
    # brass dishes: empty at ry 316 left, the same one under the room's own candle right
    y = F(0, 311 + MANTEL * CA * 100).y
    for x in (214, 371):
        lathe((x / 100, y, MANTEL), [(0, .008), (.075, .006), (.10, .012), (.128, .034), (.134, .04), (.128, .044), (.098, .024), (.07, .02), (0, .02)], mat('#D8A23C', .3, .04, 0, metal=.8)); tor((x / 100, y, MANTEL + .02), .062, .006, mat('#D8A23C', .3, .04, 0, metal=.8))
    fit(lambda: pt.candle_model(), (360.5, 286, 21, 29), z=MANTEL + .02)
    if S['candle']:
        p = P(371, 283, y - .02); halo(                                                  # the flame itself is lit/candle-right.webp
            p + V((0, 0, .05)), .36, '#FFB04A', .55)
        light('POINT', p + V((0, -.12, .08)), 1.6, '#FFB866', .05)


def shelf():
    D = SHELF_D; yb = -.30; oak, dark = wood('#A86C40'), woodv('#A97B52'); X0, X1 = 2.14, 3.745; cx = (X0 + X1) / 2
    zm, zb = z_at(210, yb), z_at(282, yb); zt = z_at(143, -D)
    box((cx, -.02, (zt + zb) / 2), (X1 - X0, .04, zt - zb), dark, 0)
    for z in (zt, zm, zb): box((cx, -D / 2, z - .035), (X1 - X0 - (.0 if z != zt else -.08), D + (.05 if z == zt else 0), .07), oak, .018)
    for x in (X0, X1): box((x, -D / 2, (zt + zb) / 2 - .03), (.07, D - .01, zt - zb + .05), woodv('#A86C40'), .018)
    book = lambda x, w, top, foot, col, emb=None, z=zm, band=True: fit(lambda: pt.book_model(col, emb, w=w / 100, h=.4, band=band), (x, top, w, foot - top), z=z, stretch=True)
    book(224, 15, 163, 210, '#C2A24C'); book(239.5, 16, 157, 210, '#D9C6A2', band=False); book(256, 16, 160, 210, RED, 'star'); book(341, 15, 163, 210, '#6F8F80', band=False); book(356.5, 10, 170, 210, '#D9C6A2', band=False)
    book(223, 16, 234, 282, GRN, 'holly', zb); book(332, 16, 232, 282, BLU, 'snowflake', zb); book(349, 15, 240, 282, '#C2A24C', None, zb)
    for i, (w, col) in enumerate(((.27, '#8C6A4C'), (.23, '#B98A64'))):                   # two lying books
        with group((2.855, -.2, zb + i * .085), (0, 0, .06 - .14 * i)): box((0, 0, .04), (w, .2, .078), mat(col, .55, .1, .15, 40), .02); box((.0, -.006, .04), (w - .03, .2, .05), mat('#F3E4C4', .9, .08, .3, 60), .006)
    pine = 2.855                                        # wooden tree on the books
    for k in range(3): cyl((pine, -.2, zb + .235 + k * .07), .075 - .016 * k, .10, mat('#EFE3CC', .6, .05, .05), r2=.01, bev=.004)
    x, y = 3.19, -.19                                   # snow globe
    lathe((x, y, zm), [(0, 0), (.13, 0), (.135, .03), (.115, .07), (.10, .10), (0, .10)], wood('#7A4A2C')); z = zm + .235
    ball((x, y, z - .035), .128, mat('#FFFFFF', .9, .03, .1), (1, 1, .5))
    ball((x, y + .1, z), .15, mat('#8FB9DC', .8, .05, 0), (1, .1, 1))
    for k in range(3): cyl((x, y, z + .01 + .055 * k), .075 - .016 * k, .09, mat('#2F8A5A', .7, .08, .1), r2=.004, bev=0)
    g = Nodes('globe'); lw = g.add('LayerWeight', .25).outputs['Facing']; gl = g.add('BsdfGlossy', hexc('#FFFFFF'), .06).outputs[0]
    o = ball((x, y, z), .152, g.done(g.add('MixShader', g.math('ADD', g.math('MULTIPLY', lw, .45), .04), g.add('BsdfTransparent', hexc('#EAF4FF')).outputs[0], gl).outputs[0])); o.visible_shadow = False
    rnd = random.Random(1)
    for i in range(16): a = rnd.uniform(0, 6.3); r = rnd.uniform(.05, .125); ball((x + r * math.cos(a), y - .06, z + r * math.sin(a) * .8 + .03), .008, mat('#FFFFFF', .9, 0, 0))


def frame_patch():
    """Where the photo frame hung: unfaded wallpaper and a nail."""
    a, b = P(173.5, 278.5, -.002), P(200.5, 243.5, -.002)
    mesh('patch', [(a.x, -.002, a.z), (b.x, -.002, a.z), (b.x, -.002, b.z), (a.x, -.002, b.z)], [(0, 1, 2, 3)], wallpaper('#FBF0D6', '#EEDCB6', '#C6A06A', 'fresh wallpaper'))
    n = Nodes('dust'); q = n.add('SeparateXYZ', n.add('TexCoord').outputs['Object']); w = .03                                                       # dust that settled along the frame
    dx, dz = (n.math('MAXIMUM', n.math('SUBTRACT', n.math('ABSOLUTE', q.outputs[i]), h), 0.0) for i, h in ((0, (b.x - a.x) / 2), (2, (b.z - a.z) / 2)))
    d = n.math('DIVIDE', n.math('SQRT', n.math('ADD', n.math('MULTIPLY', dx, dx), n.math('MULTIPLY', dz, dz))), w); f = n.ramp(d, ((0, '#DCCCB4'), (.4, '#EADFCF'), (1, '#FFFFFF')))
    X, Z = (b.x - a.x) / 2 + w, (b.z - a.z) / 2 + w; o = mesh('dust', [(-X, 0, -Z), (X, 0, -Z), (X, 0, Z), (-X, 0, Z)], [(0, 1, 2, 3)], n.done(n.add('BsdfTransparent', f).outputs[0])); o.location = ((a.x + b.x) / 2, -.001, (a.z + b.z) / 2)
    for k in ('shadow', 'diffuse'): setattr(o, 'visible_' + k, False)
    n = P(187, 246, -.03); cyl(n, .013, .06, gold(), (PI / 2, 0, 0), 0); ball(n + V((0, -.03, 0)), .023, gold(), (1, .5, 1))


# ---------- floor and furniture
def braid(cx, cy, a, b, r, m, z=.0):
    """One oval round of a braided rug."""
    N = 160; pts = 10; v = []
    for i in range(N):
        t = 2 * PI * i / N; c = V((cx + a * math.cos(t), cy + b * math.sin(t), 0)); o = V((math.cos(t) / a, math.sin(t) / b, 0)).normalized()
        for j in range(pts): q = 2 * PI * j / pts; v.append(c + o * r * math.cos(q) + V((0, 0, z + r * .42 * math.sin(q))))
    return mesh('braid', v, [(i * pts + j, ((i + 1) % N) * pts + j, ((i + 1) % N) * pts + (j + 1) % pts, i * pts + (j + 1) % pts) for i in range(N) for j in range(pts)], m)


def rug():
    c = F(200, 719); A, B = 1.80, 1.42; n = 22; step = A / n
    knit = lambda h: mat(h, .95, .12, .9, 34, sheen=.4)
    ring = {0: '#A8564A', 1: '#A8564A', 2: '#EFE2C6', 3: '#5E8468', 4: '#5E8468', 5: '#5E8468', 6: '#EFE2C6', 7: '#D9C194', 8: '#EFE2C6'}
    cyl((c.x, c.y, .008), 1, .016, knit('#E3D3B2'), bev=0).scale = (A - step, B - step, 1)
    for i in range(n): t = A - step * (i + .5); braid(c.x, c.y, t, max(.02, t - (A - B) * (t / A)), step * .56, knit(ring.get(i, '#EBDCBD' if i % 2 else '#E7D7B6')), .02)


TABLE = z_at(660, -2.99)


def table():
    top, leg = wood('#B0713F'), woodv('#96603A'); yf, yb = -2.99, -2.39; zt = TABLE; th = .095
    box((2, (yf + yb) / 2, zt - th / 2), (1.84, yb - yf, th), top, .045)
    for x in (1.28, 2.72):
        for y in (-2.90, -2.48): box((x, y, (zt - th + .05) / 2), (.12, .12, zt - th - .03), leg, .018)
    box((2, -2.90, .165), (1.40, .06, .092), leg, .02)
    y = lambda ry: ((lib.FLOOR - ry) / 100 - zt * CA) / SA
    for kind, x in (('cocoa', 150), ('candy', 246)):
        with group((x / 100, y(648), zt)): coaster(kind)
    c = V((1.98, y(645.5), zt)); white = mat('#FFFBF2', .2, .02, 0)
    lathe(c, [(0, .006), (.09, .006), (.155, .03), (.16, .036), (.152, .04), (.09, .018), (0, .016)], white); tor(c + V((0, 0, .037)), .156, .005, mat('#5E8468', .3, 0, 0))
    dough, choc = mat('#CF9250', .8, .18, .5, 20), mat('#5B351F', .5, 0, 0); rnd = random.Random(9)
    for i, (dx, dy, dz, t) in enumerate(((-.065, .02, .034, .06), (.06, .035, .034, -.05), (.01, -.05, .05, .16), (.0, .03, .072, -.1))):
        with group(c + V((dx, dy, dz)), (t, .06, i)):
            ball((0, 0, 0), .062, dough, (1, 1, .33))
            for k in range(5): a = k * 1.26; ball((.034 * math.cos(a), .034 * math.sin(a), .016), .0095, choc)


def basket(front):
    """Oval wicker basket: rim ellipse ry 563..591 at rx 304..380, foot ry 628. front: only the wall towards the camera."""
    cx, cy, H = 3.42, -1.12, .43; a0, a1 = (PI, 2 * PI) if front else (0, PI); m1, m2 = mat('#CB9C60', .75, .15, .3, 24), mat('#B9874C', .75, .15, .3, 24)
    size = lambda t: (.30 + .062 * t ** .8, .205 + .058 * t ** .8)                     # half width and depth at height t
    p = lambda a, t, o=0: V((cx + (size(t)[0] + o) * math.cos(a), cy + (size(t)[1] + o) * math.sin(a), H * t + .022 * (1 - t)))
    rows, stakes = 9, 13
    for r in range(rows):
        t = (r + .5) / rows * .93 + .015; n = stakes * 4
        for s in (0, 1): tube([p(a0 + (a1 - a0) * i / n, t + (.018 if s else -.018), .012 * math.cos(PI * i / 4 + PI * (r % 2) + PI * s) - .002) for i in range(n + 1)], .0165, m1 if (r + s) % 2 else m2)
    for k in range(stakes + 1): a = a0 + (a1 - a0) * k / stakes; tube([p(a, .0), p(a, .5), p(a, .97)], .014, m2)
    for q in range(2):                                 # twisted rim and foot
        n = 60; tw = lambda i, R: (R * math.cos(i * .75 + PI * q), R * math.sin(i * .75 + PI * q))
        tube([p(a0 + (a1 - a0) * i / n, 1, .004 + tw(i, .015)[0]) + V((0, 0, tw(i, .017)[1] + .0)) for i in range(n + 1)], .021, m1 if q else m2)
        tube([p(a0 + (a1 - a0) * i / n, .03, .008 + tw(i, .01)[0]) + V((0, 0, tw(i, .01)[1])) for i in range(n + 1)], .014, m2)
    N, v = 40, []                                      # lining: closes the gaps between the canes
    for j in range(7):
        for i in range(N + 1): v.append(p(a0 + (a1 - a0) * i / N, j / 6 * .97, -.026 if front else -.012))
    mesh('lining', v, [(j * (N + 1) + i, j * (N + 1) + i + 1, (j + 1) * (N + 1) + i + 1, (j + 1) * (N + 1) + i) for j in range(6) for i in range(N)], mat('#A07040' if front else '#7A5230', .95, .15, .4, 20))
    if not front: mesh('bottom', [p(2 * PI * i / 40, .04, -.01) for i in range(40)], [tuple(range(40))], mat('#5E3D24', .95, .1, .3, 20))


def armchair():
    """Club chair. Seat front ry 770, teddy's foot ry 762, arm rolls rx 57..111 from ry 746, back up to ry 700, feet ry 857."""
    cx = .01; w, seat, pipe = wool('#3F789B'), wool('#5A93B4'), wool('#EADBBB'); foot = woodv('#7A4A2C')
    with group((cx, -5.83, 0)):                                                          # y 0 is the front of the arms
        for x in (-.92, .92):
            for y in (.08, .75): cyl((x, y, .06), .05, .13, foot, r2=.07)
        box((0, .40, .415), (2.04, .82, .69), w, .10); box((0, .685, .80), (1.38, .33, 1.02), w, .13)            # base, back
        box((0, .26, .82), (1.12, .60, .27), seat, .10); q = []                          # seat cushion with piping
        for X, Y, a0 in ((1, 1, 0), (-1, 1, PI / 2), (-1, -1, PI), (1, -1, 1.5 * PI)):
            for k in range(4): a = a0 + PI / 2 * k / 3; q.append((X * .45 + .105 * math.cos(a), .26 + Y * .19 + .105 * math.sin(a)))
        for z in (.92, .72): tube([(x, y, z) for x, y in q], .013, pipe, True)
        for s in (-1, 1):
            x = s * .83; box((x, .28, .55), (.40, .60, .84), w, .09)
            roll = cyl((x, .28, .97), .262, .60, w, (PI / 2, 0, 0), .07); roll.scale = (1.02, .92, 1)
            tor((x, -.012, .97), .20, .013, pipe, (PI / 2, 0, 0), (1.02, .92, 1)); ball((x, -.015, .97), .035, foot, (1, .5, 1))
            for k in (-1, 1): tube([(x + k * .17, -.012, .755), (x + k * .172, -.02, .45), (x + k * .165, -.01, .15)], .012, pipe)
        for x in (-.36, 0, .36): ball((x, .515, 1.12), .026, foot, (1, .5, 1))
        with group((-.26, .42, .95), (-.28, .10, .1)):                                   # knitted cushion
            box((0, 0, .17), (.40, .15, .36), wool('#EFE2C6'), .07); pt.star_emblem(.105, wool('#5E8468'), (0, -.082, .17), .02)


def floor_lamp():
    """Right of the fireplace, only on wide screens in view; its light reaches the room."""
    x, y = 4.19, -.42; g = mat('#B98A3E', .35, .05, 0, metal=.7); cyl((x, y, .03), .17, .06, g, bev=.02); cyl((x, y, 1.4), .02, 2.8, g, bev=0)
    n = Nodes('shade'); z = n.add('SeparateXYZ', n.add('TexCoord').outputs['Generated']).outputs[2]; e = n.math('SUBTRACT', 1.25, n.math('MULTIPLY', n.math('ABSOLUTE', n.math('SUBTRACT', z, .45)), 1.1))
    m = n.done(n.add('AddShader', n.principled(hexc('#F1DDB2'), .9), n.add('Emission', hexc('#FFC27A'), n.math('MULTIPLY', e, 1.15 * S['lamp'])).outputs[0]).outputs[0])
    lathe((x, y, 2.62), [(.245, 0), (.24, .01), (.15, .36), (.145, .36)], m)
    for r, z in ((.245, 0), (.15, .36)): tor((x, y, 2.62 + z), r, .01, mat('#B98A3E', .5))
    if S['lamp']:
        light('POINT', (x, y - .3, 2.75), 24, '#FFB866', .22); halo((x, y - .3, 2.78), .95, '#FFB45A', .28)


def sled():
    """Wooden sled leaning on the wall, left of the picture on wide screens."""
    with group((-.27, -.30, .0), (-.16, 0, 0)):
        slat, run = woodv('#C08A54'), wood('#5E8468')
        for s in (-1, 1): tube([(s * .16, -.03, .03), (s * .165, -.03, .6), (s * .165, -.03, 1.12), (s * .15, -.10, 1.27), (s * .10, -.17, 1.27)], .02, mat('#5E8468', .45, .08, .05))
        for x in (-.105, 0, .105): box((x, -.07, .58), (.088, .03, .98), slat, .014)
        for z in (.2, .58, .96): box((0, -.045, z), (.36, .035, .06), mat('#8F5A36', .5, .1, .1), .012)
        tube([(-.10, -.17, 1.27), (0, -.19, 1.30), (.10, -.17, 1.27)], .017, mat('#8F5A36', .5, .1, .1)); tube([(-.1, -.18, 1.27), (-.05, -.2, 1.0), (.03, -.2, .93), (.1, -.18, 1.27)], .009, wool('#EFE2C6'))


def plant(x, y, k, seed):
    """Rubber plant in a glazed pot, at the outer edges."""
    rnd = random.Random(seed); leaf = [mat(h, .4, .08, .05) for h in ('#3E7A58', '#4C8A62', '#356B4E')]
    with group((x, y, 0), (0, 0, 0), k):
        lathe((0, 0, 0), [(0, 0), (.17, 0), (.21, .05), (.24, .32), (.25, .36), (.225, .36), (.21, .31), (0, .31)], mat('#E8DCC6', .3, .05, .03))
        for s in range(5):
            a = s * 1.26 + .4; lean = .28; h = rnd.uniform(.9, 1.5); stem = [V((.04 * math.cos(a), .04 * math.sin(a), .3)), V((lean * .5 * math.cos(a), lean * .5 * math.sin(a), .3 + h * .5)), V((lean * math.cos(a), lean * math.sin(a), .3 + h))]
            tube(stem, .014, mat('#6B5236', .7))
            for j in range(7):
                t = .25 + .75 * j / 6; p = stem[0].lerp(stem[1], t * 2) if t < .5 else stem[1].lerp(stem[2], t * 2 - 1); b = j * 2.4 + s; d = V((math.cos(b), math.sin(b) * .8 - .3, .55)).normalized()
                o = ball(p + d * .13, .13, rnd.choice(leaf), (.5, .08, 1)); o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()


# ---------- light
def lights():
    old = set(bpy.data.objects)
    light('SUN', (-3, -9, 9), S['sun'], S['sun_col'], .2, (2, 0, 0)); light('AREA', (5.5, -7, 6), S['fill'], S['fill_col'], 5, (2, -1, 1)); lib.ambient(S['amb_col'], S['amb'])
    light('SUN', (-.5, 3.4, 8.6), S['moon'], '#A9C8FF', .05, (2.4, -3.4, 0))                 # moonlight through the window onto the floor
    light('AREA', (.91, -.7, 4.5), S['window'], '#A8CBFF', 1.0, (1.3, -4, 0))             # sky and snow light
    if S['fire']:
        light('POINT', (FX, .16, .62), 17, '#FF8A3A', .14); light('POINT', (FX, -.42, .60), 20, '#FF9A4A', .22)
    else: light('POINT', (FX, .05, .5), 4.5, '#FF6A24', .14); light('POINT', (FX, -.5, .5), 3, '#FF8A40', .2)
    for o in set(bpy.data.objects) - old: o.visible_camera = False


def build():
    architecture(); window(); garland_top(); wreath(); frame_patch(); shelf(); fireplace(); mantel(); tree(); rug(); floor_lamp(); sled(); plant(4.93, -.5, 1.15, 3); plant(-.92, -.55, 1.2, 5)
    contact(3.42, -1.12, .47, .36, k=.55)
    for x in (1.28, 2.72): contact(x, -2.90, .125, .115, .043, .5); contact(x, -2.48, .125, .115, .043, .5)
    for x in (-.91, .93): contact(x, -5.75, .16, .13, k=.5)
    basket(False)
    with front_layer(): basket(True); table(); armchair()
    lights()


# ---------- output
def render(state, layer, px, samples, out, crop=None):
    global S; S = STATES[state]; t = time.time()
    s = lib.reset(); s.view_settings.exposure = S['expo']; s.cycles.max_bounces = 6; s.cycles.transparent_max_bounces = 24
    s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = .012; s.cycles.sample_clamp_indirect = 6
    for q in (FRONT_OBJECTS, FLAMES): q.clear()
    build(); rect = RECT
    if crop: rect = crop                                                                 # a detail, for checks
    if layer == 'front':
        rect = FRONT; bake.only_visible(FRONT_OBJECTS)
    if layer == 'fire':                                                                  # only the flames, uncut because they grow; exact colours
        rect = FIRE; bake.only_visible(FLAMES); s.view_settings.view_transform = 'Standard'; s.view_settings.look = 'None'; s.view_settings.exposure = 0
    else:
        for o in FLAMES: o.visible_camera = False                                        # they still light the hearth
    bake.room_camera(rect, px); print('built', round(time.time() - t, 1), len(bpy.data.objects), flush=True)
    os.makedirs(out, exist_ok=True); bake.render(os.path.join(out, f'{layer}-{state}.png'), samples); print('rendered', layer, state, round(time.time() - t, 1), flush=True)


def publish(src, q=82):
    from PIL import Image
    R = os.path.join(HERE, 'render'); os.makedirs(R, exist_ok=True); path = os.path.join(R, 'render.json')
    im = {s: Image.open(os.path.join(src, f'room-{s}.png')).convert('RGB') for s in STATES}; px = im['on'].width / RECT[2]
    for s in STATES: fade(im[s], px).save(os.path.join(R, f'room-{s}.webp'), 'WEBP', quality=q, method=6)
    fr = {s: Image.open(os.path.join(src, f'front-{s}.png')).convert('RGBA') for s in STATES}; fx = fr['on'].width / FRONT[2]
    bb = fr['on'].getchannel('A').point(lambda a: 255 if a > 2 else 0).getbbox()
    for s in STATES: fr[s].crop(bb).save(os.path.join(R, f'front-{s}.webp'), 'WEBP', quality=q, method=6, alpha_quality=92)
    data = json.load(open(path)) if os.path.exists(path) else {}
    data.update(room={'off': 'room-off.webp', 'on': 'room-on.webp', 'rect': RECT}, edge=EDGE,
                front={'off': 'front-off.webp', 'on': 'front-on.webp', 'rect': [round(FRONT[0] + bb[0] / fx, 3), round(FRONT[1] + bb[1] / fx, 3), round((bb[2] - bb[0]) / fx, 3), round((bb[3] - bb[1]) / fx, 3)]}, thumb='thumb.webp')
    # flames: the fire grows from the logs with progress; the right candle uses the pillar candle's own flame, moved to its wick
    fl = Image.open(os.path.join(src, 'fire-on.png')).convert('RGBA'); k = fl.width / FIRE[2]; bb = fl.getchannel('A').point(lambda a: 255 if a > 2 else 0).getbbox(); os.makedirs(os.path.join(R, 'lit'), exist_ok=True)
    fl.crop(bb).save(os.path.join(R, 'lit/fire.webp'), 'WEBP', quality=88, method=6, alpha_quality=95)
    rect = [round(v, 2) for v in (FIRE[0] + bb[0] / k, FIRE[1] + bb[1] / k, (bb[2] - bb[0]) / k, (bb[3] - bb[1]) / k)]
    data['flames'] = [{'src': 'lit/fire.webp', 'rect': rect, 'origin': [round(FX * 100, 1), round(rect[1] + rect[3] - 1, 2)], 'from': .04, 'grow': True}]
    left = data.get('lit', {}).get('lit-mantel-candle')
    if left:
        shutil.copyfile(os.path.join(R, left['src']), os.path.join(R, 'lit/candle-right.webp')); x, y, w, h = left['rect']
        data['flames'].append({'src': 'lit/candle-right.webp', 'rect': [x + 157, y + 3, w, h], 'from': .5})
    if not os.path.exists(os.path.join(R, 'thumb.webp')) or 'items' not in data: thumb(im['on'], px, R)
    bake.write_manifest(path, data); print({f: os.path.getsize(os.path.join(R, f)) for f in sorted(os.listdir(R)) if f.endswith('.webp')}, data['front'])


def fade(im, px):
    """The outer FADE units on all sides blend into EDGE; phones never show that far out."""
    import numpy as np
    from PIL import Image, ImageColor
    a = np.asarray(im, float); h, w = a.shape[:2]; ease = lambda n: np.clip((np.minimum(np.arange(n), np.arange(n)[::-1])) / (FADE * px) - .04, 0, 1)
    m = np.minimum.outer(ease(h), ease(w)); m = (m * m * (3 - 2 * m))[..., None]
    return Image.fromarray((a * m + np.array(ImageColor.getrgb(EDGE), float) * (1 - m)).round().astype('uint8'), 'RGB')


def thumb(im, px, R, origin=(RECT[0], RECT[1])):
    """128 x 190 at 2x: the middle of the room, from the garland to the table."""
    from PIL import Image
    w, h = 390, 390 * 190 / 128; x, y = 0, 92; b = [round((v - o) * px) for v, o in ((x, origin[0]), (y, origin[1]), (x + w, origin[0]), (y + h, origin[1]))]
    im.crop(b).resize((256, 380), Image.LANCZOS).save(os.path.join(R, 'thumb.webp'), 'WEBP', quality=84, method=6)


if __name__ == '__main__':
    a = dict(x.split('=', 1) for x in sys.argv[1:])
    if 'publish' in a: publish(a['publish'], int(a.get('q', 82)))
    elif 'thumb' in a:                                                                    # thumb=<a composed 390 x 844 picture of the tidy room>
        from PIL import Image
        im = Image.open(a['thumb']).convert('RGB'); thumb(im, im.width / 390, os.path.join(HERE, 'render'), (0, 0))
    else: render(a.get('state', 'on'), a.get('pass', 'room'), float(a.get('px', 1)), int(a.get('samples', 24)), a.get('out', '/tmp/room'),
                [float(v) for v in a['crop'].split(',')] if 'crop' in a else None)
