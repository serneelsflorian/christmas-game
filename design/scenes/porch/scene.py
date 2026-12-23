"""The snowy front porch at blue hour: the complete set, in two light states and two layers, from one model.

python scene.py state=on|off pass=room|front px=2.5 samples=128 out=<dir> [crop=x,y,w,h] [threads=2]     renders <dir>/<pass>-<state>.png

One function per piece. Every spot, cue and occluder follows targets.json (SPOT, CUE); a number in a comment such as "ry 318" is a room coordinate.
Camera, bleed and helpers are the living room's (../living-room/scene.py, imported as lr). Kit: .claude/skills/scene-art/kit. Patterns: motifs.py.

Depths (y): garden 0 at ry 560, deck edge .83, house wall 2.23. Heights: garden 0, deck .56.
"""
import importlib.util, json, math, os, random, sys, time
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, '../../../.claude/skills/scene-art/kit')]
import bpy
from mathutils import Vector, noise
import bake, lib
import motifs as mo
from lib import CA, F, P, SA, ball, box, cyl, extr, gold, group, hexc, lathe, light, mat, tor, tube, wood, woodv, wool


def _living_room():
    old = list(sys.path); spec = importlib.util.spec_from_file_location('living_room_scene', os.path.join(HERE, '../living-room/scene.py'))
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); sys.path[:] = old; return m


lr = _living_room()
RECT = lr.RECT
FRONT = [-122, 366, 632, 480]          # everything of the front layer lies inside
PI, V, FACING, z_at, mesh, Nodes, halo, front_layer = lr.PI, lr.V, lr.FACING, lr.z_at, lr.mesh, lr.Nodes, lr.halo, lr.front_layer
LAYOUT = json.load(open(os.path.join(HERE, 'targets.json')))
SPOT = {i['id']: i['target'] for i in LAYOUT['items']}
CUE = {c['id']: c['rect'] for c in LAYOUT['cues']}

# strength of every light per state
STATES = {
    'on': dict(sky=1.0, amb=.36, amb_col='#5F80CC', key=.46, key_col='#A9C2F4', fill=26, fill_col='#FFC790', bulbs=2.6, window=.95, fan=1.10, globe=1.7, fir=1, spill=1.12, expo=.56),
    'off': dict(sky=.80, amb=.36, amb_col='#6F88C8', key=.52, key_col='#A8BDEC', fill=26, fill_col='#E8B9A0', bulbs=0, window=.40, fan=.42, globe=.80, fir=0, spill=.42, expo=.60),
}
S = STATES['on']
WALL, DECK, HD, STEP = 2.23, .83, .56, (.14, .30)      # wall depth, deck edge depth, deck height, riser and tread
WHITE, OAK, OAK_D, SIDING, DOOR = '#F4EEE2', '#A97C50', '#7A5535', '#D9CBB2', '#3C6468'
SNOWMAN = (3.40, -2.44)                 # x, depth
FIR = (.66, -1.72)
BASKET = (3.38, -5.10)
X0, X1 = -1.7, 5.6
white = lambda: mat(WHITE, .5, .04, .04)
iron = lambda: mat('#2C2F36', .45, .04, .03, metal=.4)
mid = lambda b: (b['x'] + b['width'] / 2, b['y'] + b['height'] / 2)
foot = lambda b: b['y'] + b['height']


def plane(ry, z):
    """Depth y of the point on a horizontal surface of height z that is drawn at ry."""
    return ((lib.FLOOR - ry) / 100 - z * CA) / SA


def bar(x0, x1, y0, y1, z0, z1, m, bev=.02):
    """Box from its edges."""
    return box(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), (x1 - x0, y1 - y0, z1 - z0), m, bev)


def smooth(t): t = min(1, max(0, t)); return t * t * (3 - 2 * t)
def bump_(d, r): return math.exp(-(d / r) ** 2)


# ---------- snow
def snow_mat(alpha=False):
    """Thick soft snow: blue in its depth, grainy, a few sparkles. alpha: fades with the attribute 'mask' (front layer)."""
    n = Nodes('snow_a' if alpha else 'snow'); g = n.add('NewGeometry').outputs['Position']
    soft, grain = n.add('TexNoise', g, None, 5.0, 3.0).outputs[0], n.add('TexNoise', g, None, 70.0, 2.0).outputs[0]
    b1 = n.add('Bump', .35, .05); n.set(b1.inputs['Height'], soft); b2 = n.add('Bump', .30, .010); n.set(b2.inputs['Height'], grain); n.set(b2.inputs['Normal'], b1.outputs[0])
    v = n.add('TexVoronoi', g, None, 15.0); size = n.math('LESS_THAN', v.outputs['Distance'], .085); pick = n.math('GREATER_THAN', n.add('SeparateXYZ', v.outputs['Color']).outputs[0], .80)
    s = n.principled(hexc('#EAF1FF'), .72, b2.outputs[0], Subsurface_Weight=.35, Subsurface_Radius=(.05, .08, .14), Subsurface_Scale=.6, Emission_Color=hexc('#EAF4FF'), Emission_Strength=n.math('MULTIPLY', n.math('MULTIPLY', size, pick), .75))
    if alpha: s = n.add('MixShader', n.add('Attribute', attribute_name='mask').outputs['Fac'], n.add('BsdfTransparent').outputs[0], s).outputs[0]
    return n.done(s)


SNOW = {}
def snow(alpha=False):
    if alpha not in SNOW: SNOW[alpha] = snow_mat(alpha)
    return SNOW[alpha]


def roll(x0, x1, prof, seed, lump=.05, step=.05, ends=True):
    """Lumpy strip of snow along x: prof = [(y, z)] from its front foot over the top to the back."""
    n = round((x1 - x0) / step); v, f, k = [], [], len(prof); cy = sum(p[0] for p in prof) / k; z0 = min(p[1] for p in prof)
    for i in range(n + 1):
        x = x0 + (x1 - x0) * i / n; e = min(1, math.sqrt(max(0, min(i, n - i) * step / .10))) if ends else 1; e = .15 + .85 * e
        for y, z in prof: a = noise.noise(V((x * 2.1, y * 3 + seed, seed * 7.3))); v.append((x, cy + (y - cy) * e * (1 + .25 * a), z0 + (z - z0) * e * (1 + lump * 9 * a)))
    f = [(i * k + j, i * k + j + 1, (i + 1) * k + j + 1, (i + 1) * k + j) for i in range(n) for j in range(k - 1)]
    return mesh('snowroll', v, [tuple(reversed(q)) for q in f], snow())


def cap(x0, x1, y0, y1, z, h, seed=1):
    """Cushion of snow on a flat top."""
    d = y1 - y0; return roll(x0, x1, [(y0 + d * .04, z - .012), (y0 - .012, z + h * .30), (y0 + d * .10, z + h * .80), (y0 + d * .35, z + h), (y0 + d * .7, z + h), (y1 - d * .05, z + h * .7), (y1, z)], seed, .03, .03)


PATH = lambda y: (.62 + max(0, -y) * .062, 1.95 - .0 * y)       # half width and centre of the cleared path
STEPS_SEEN = []
def footprints():
    out = []
    for i in range(9):
        t = i / 8; x = 18 + 118 * t + 10 * math.sin(t * 3); ry = 838 - 196 * t; p = F(x, ry); d = V((1.18, 3.92, 0)).normalized(); s = .085 if i % 2 else -.085; out.append((p.x + d.y * s, p.y - d.x * s, d))
    return out


FOOT = footprints()
def ground(x, y):
    """Height of the garden snow at x, y."""
    z = .045 * noise.noise(V((x * .9, y * .9, 3.1))) + .020 * noise.noise(V((x * 2.6, y * 2.6, 8.2)))
    w, c = PATH(y); edge = abs(x - c) + .035 * noise.noise(V((x * 3, y * 3, 5))); inside = 1 - smooth((edge - w + .04) / .16)
    z = z * (1 - .7 * inside) - .085 * inside + .055 * bump_(edge - w - .14, .12) * smooth((-y) / .4)       # cleared trough with thrown-up rims
    z += .26 * smooth((y - .25) / .55) * (1 - inside) * (1 + .5 * noise.noise(V((x * 1.4, 2, 1))))            # drift against the skirting
    z += .30 * math.exp(-(((x - SNOWMAN[0]) / .62) ** 2 + ((y - SNOWMAN[1] - .02) / .5) ** 2))               # the snowman stands on a mound
    dx = x - 3.50; dx = dx / .80 if dx < 0 else dx / 1.7; dy = y + 3.00; dy = dy / (.22 if dy > 0 else .42); z += .40 * math.exp(-(abs(dx) ** 3) - dy * dy) * (1 + .35 * noise.noise(V((x * 1.9, 4, 4))))      # the drift in front of it: crest ry 670
    d = math.hypot((x - FIR[0]) / 1.0, (y - FIR[1]) / 1.0); z += .06 * bump_(d - .56, .14) - .03 * bump_(d, .4)
    d = math.hypot(x - BASKET[0], (y - BASKET[1]) * 1.12); z += -.10 * (1 - smooth((d - .36) / .22)) + .06 * bump_(d - .64, .16)              # hollow round the basket
    for a, b, u in FOOT:
        p = V((x - a, y - b, 0))
        if abs(p.x) < .3 and abs(p.y) < .3: q = p.dot(u) / .125; r = (p.x * u.y - p.y * u.x) / .070; e = math.sqrt(q * q + r * r); z += -.075 * (1 - smooth((e - .7) / .5)) + .018 * bump_(e - 1.45, .3)
    r = CUE['sled-mark']; z += sum(-.045 * (1 - smooth((abs(x - gx) - .022) / .030)) * smooth((y - F(0, 604).y) / .06) * smooth((F(0, 583).y - y) / .06) for gx in (r[0] / 100 + .04, (r[0] + r[2]) / 100 - .04))      # two runner grooves
    return z


def garden():
    """Snow ground, ry 518 at the skirting to far below the picture; the front of the drift goes into the front layer too."""
    def grid(x0, x1, y0, y1, s, name, m, mask=None):
        nx, ny = round((x1 - x0) / s), round((y1 - y0) / s); v = [(x0 + s * i, y0 + s * j, ground(x0 + s * i, y0 + s * j)) for j in range(ny + 1) for i in range(nx + 1)]
        f = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(ny) for i in range(nx)]; o = mesh(name, v, f, m)
        if mask: o.data.attributes.new('mask', 'FLOAT', 'POINT').data.foreach_set('value', [mask(*p) for p in v])
        return o
    grid(X0 - .3, X1 + .3, -7.6, DECK + .02, .028, 'garden', snow())
    with front_layer():
        fade = lambda x, y, z: smooth((x - 2.60) / .22) * smooth((y + 3.56) / .26)
        grid(X0 - .3 + .028 * 164, X1 + .3, -7.6 + .028 * 144, -2.92, .028, 'drift', snow(True), fade)      # same lattice as the garden
    r = CUE['sled-mark']; blue = mat('#6F8CC4', .9, .05, 0)
    for gx in (r[0] / 100 + .04, (r[0] + r[2]) / 100 - .04):
        q = [(gx + d * .024, yy, ground(gx, yy) + .010) for yy in (F(0, 601).y, F(0, 596).y, F(0, 590).y, F(0, 585.5).y) for d in (-1, 1)]; mesh('groove', q, [(0, 1, 3, 2), (2, 3, 5, 4), (4, 5, 7, 6)], blue)
    paving()


def stone(h):
    """Rough flagstone with a dusting of snow left in patches."""
    n = Nodes('stone'); g = n.add('NewGeometry').outputs['Position']; a, b = n.add('TexNoise', g, None, 9.0, 4.0).outputs[0], n.add('TexNoise', g, None, 2.6, 4.0).outputs[0]
    col = n.mix(n.ramp(a, ((.3, 0.0), (.7, 1.0))), hexc(h), [v * .62 for v in hexc(h)[:3]] + [1]); d = n.ramp(n.math('ADD', b, n.math('MULTIPLY', a, .25)), ((.665, 0.0), (.76, .92)))
    u = n.add('Bump', .5, .02); n.set(u.inputs['Height'], n.math('ADD', a, d)); return n.done(n.principled(n.mix(d, col, hexc('#E6EEFF')), .8, u.outputs[0]))


def paving():
    """Irregular flagstones, sunk into the snow of the cleared path: cells round scattered points, shrunk and rounded, no two alike."""
    rnd = random.Random(12); pts, tries = [], 0; cols = [stone(h) for h in ('#9A9596', '#A7A099', '#8D8A92', '#B0A79C')]
    while tries < 9000:
        tries += 1; y = rnd.uniform(-7.4, -.14); w, c = PATH(y); x = rnd.uniform(c - w + .17, c + w - .17)
        if all(math.hypot(x - a, (y - b) * .82) > .37 for a, b in pts): pts.append((x, y))
    for x, y in pts:
        w, c = PATH(y); poly = [(max(c - w - .02, x - .42), y - .42), (min(c + w + .02, x + .42), y - .42), (min(c + w + .02, x + .42), min(-.09, y + .42)), (max(c - w - .02, x - .42), min(-.09, y + .42))]
        for a, b in pts:                                                                  # clip by the half-planes to the neighbours, less the joint
            nx, ny = a - x, b - y; L = math.hypot(nx, ny)
            if not 0 < L < 1.3: continue
            nx, ny = nx / L, ny / L; lim = L / 2 - .038; out = []
            for (px, py), (qx, qy) in zip(poly, poly[1:] + poly[:1]):
                dp, dq = (px - x) * nx + (py - y) * ny - lim, (qx - x) * nx + (qy - y) * ny - lim
                if dp <= 0: out.append((px, py))
                if dp * dq < 0: t = dp / (dp - dq); out.append((px + (qx - px) * t, py + (qy - py) * t))
            poly = out
            if len(poly) < 3: break
        if len(poly) < 3 or rnd.random() < .06: continue
        if abs(sum(px * qy - qx * py for (px, py), (qx, qy) in zip(poly, poly[1:] + poly[:1]))) / 2 < .060: continue           # no slivers
        for _ in range(2): poly = [(px * k + qx * (1 - k), py * k + qy * (1 - k)) for (px, py), (qx, qy) in zip(poly, poly[1:] + poly[:1]) for k in (.76, .24)]      # round the corners
        extr([(px - x, py - y) for px, py in poly[::-1]], .08, rnd.choice(cols), (x, y, -.082 + rnd.uniform(-.012, .010)), (-PI / 2 + rnd.uniform(-.04, .04), rnd.uniform(-.04, .04), 0), .022)


# ---------- sky and roof
def sky():
    """Deep blue evening with a little violet low down, stars, a moon and hazy, snow-laden firs behind the roof."""
    n = Nodes('sky'); z = n.add('SeparateXYZ', n.add('NewGeometry').outputs['Position']).outputs[2]; y = 9; a, b = z_at(90, y), z_at(-60, y)
    c = n.ramp(n.math('DIVIDE', n.math('SUBTRACT', z, a), b - a), ((0, '#8C86B8'), (.28, '#4F68AC'), (.62, '#243F85'), (1, '#12245A')))
    mesh('sky', [(-6, y, a - 3), (10, y, a - 3), (10, y, b + 3), (-6, y, b + 3)], [(0, 1, 2, 3)], n.done(n.add('Emission', c, .62 * S['sky']).outputs[0]))
    rnd = random.Random(5)
    for i in range(70): p = P(rnd.uniform(-120, 510), -58 + 100 * rnd.random() ** 1.3, 8); ball(p, rnd.choice((.007, .009, .015)), mat('#FFF6DC', 1, 0, 0, emit=1.5))
    p = P(306, 30, 8.2); m = mat('#FFF1CC', 1, 0, 0, emit=1.35); R = .16
    outer = [(R * math.cos(t), R * math.sin(t)) for t in [math.radians(60 + 240 * i / 16) for i in range(17)]]; q = V((outer[0][0] + outer[-1][0], outer[0][1] + outer[-1][1], 0)) / 2
    inner = [(.045 + .125 * math.cos(t), .02 + .125 * math.sin(t)) for t in [math.radians(292 - 220 * i / 12) for i in range(13)]]
    with group(p, FACING): extr([(x, z_) for x, z_ in outer + inner], .02, m, bev=.004)
    halo(p, .62, '#9DB8FF', .34, 0)
    for x, ry, h, w, hz in ((-66, 70, .95, .44, .35), (-16, 72, .78, .34, .5), (24, 76, .60, .26, .7), (58, 78, .44, .20, .8), (104, 80, .36, .17, .85), (262, 80, .36, .17, .85), (352, 78, .46, .22, .8), (384, 76, .62, .28, .65), (424, 72, .85, .36, .5), (476, 70, 1.0, .46, .35)):
        p = P(x, ry + 6, 6 + hz); n = Nodes('far fir'); g = n.add('VectorMath', n.add('NewGeometry').outputs['Normal'], (-.45, -.35, .82), operation='DOT_PRODUCT').outputs['Value']
        m = n.done(n.add('Emission', n.mix(hz, n.mix(n.ramp(g, ((.45, 0.0), (.80, .55))), hexc('#1F3A5E'), hexc('#A9BEE6')), hexc('#6F78B2')), .60 * S['sky']).outputs[0])
        for k in range(4): cyl(p + V((0, -.02 * k, h * (.22 + .25 * k))), w * (1 - .22 * k), h * .50, m, r2=0, bev=0)


def roof():
    """Porch roof: a thick pillow of snow (ry 64..100), white fascia (ry 100..114), icicles; it also shades the top of the wall."""
    yf = .72; w = white(); zf, zt = z_at(114, yf - .06), z_at(100, yf - .06)
    bar(X0, X1, yf - .06, yf + .06, zf, zt + .06, w, .02); bar(X0, X1, yf - .10, yf + .04, zt - .02, zt + .05, w, .02)
    roll(X0, X1, [(yf - .02, zt + .03), (yf - .20, zt + .045), (yf - .245, zt + .12), (yf - .20, zt + .21), (yf - .08, zt + .25), (yf + .10, zt + .27), (yf + .30, zt + .25), (yf + .36, zt + .10)], 2, .022, .05, False)
    bar(X0, X1, yf, WALL + .3, zf + .05, zf + .11, mat('#7C6A58', .9, .05, .1), 0).visible_camera = False
    ice = mat('#CFE4FF', .06, 0, 0, trans=.55, sss=0); rnd = random.Random(9)
    for i in range(46):
        x = X0 + .16 * i + rnd.uniform(-.05, .05); L = rnd.choice((.07, .10, .15, .22)); p = V((x, yf - .09, zf + .02))
        lathe(p, [(0, -L), (.006, -L * .9), (.013, -L * .5), (.022, -L * .1), (.026, 0)], ice)


def string_lights():
    """Warm bulbs on a dark cord under the fascia (ry 116..130)."""
    y = .60; line = [P(q * 5, 117 + 9 * abs(math.sin((q * .05 + .10) * PI / .64)), y) for q in range(-34, 114)]; tube(line, .008, mat('#26352C', .6, 0, 0))
    for p in lr.along(line, .20): lr.bulb(p + V((0, -.015, -.052)), r=.034)
    if S['bulbs']: 
        for x in (.4, 2.0, 3.6): light('AREA', (x, y - .1, z_at(130, y)), 7 * S['spill'], '#FFB45C', 1.4, (x, 1.7, 2.0))


# ---------- house front
D = (1.52, 2.38, HD, z_at(214, WALL))   # door x0, x1, foot, top; the fanlight's arch above it up to ry 160
W = (2.66, 3.66, z_at(244, WALL), z_at(152, WALL))         # window glass


def wall():
    """Painted clapboards, each a little tilted, so that every board has its own shadow line."""
    m = mat(SIDING, .8, .05, .10, 9, stretch=(.6, 1, 6)); step = 18 / 100 / CA; z = HD - .02
    while z < z_at(96, WALL): box(((X0 + X1) / 2, WALL + .045, z + step / 2), (X1 - X0, .05, step * 1.12), m, .008, (-.16, 0, 0)); z += step
    bar(X0, X1, WALL - .06, WALL + .05, HD - .02, HD + .06, white(), .015)


def door():
    """Panelled door in a deep, greyed teal (no red: the present stands in front of it), white frame, arched fanlight. Wreath spot: nail and paler ring."""
    x0, x1, z0, z1 = D; cx = (x0 + x1) / 2; w = white(); y = WALL - .02; R = (x1 - x0) / 2; k = (z_at(161, y) - z1 - .07) / R
    for x in (x0 - .045, x1 + .045): bar(x - .05, x + .05, y - .09, y + .06, z0, z1 + .07, w, .018)
    bar(x0 - .09, x1 + .09, y - .10, y + .04, z1 - .01, z1 + .06, w, .018)
    zc = z1 + .06; arch = [(cx + (R + .045) * math.cos(a), y - .02, zc + (R + .045) * k * math.sin(a)) for a in [PI * i / 24 for i in range(25)]]
    for i in range(24):                                                                    # wedge stones of the arch
        a, b = PI * i / 24, PI * (i + 1) / 24; q = [(cx + r * math.cos(t), yy, zc + r * k * math.sin(t)) for yy in (y - .09, y + .04) for r, t in ((R - .01, a), (R + .09, a), (R + .09, b), (R - .01, b))]
        mesh('arch', q, [(3, 2, 1, 0), (0, 1, 5, 4), (1, 2, 6, 5), (3, 0, 4, 7), (2, 3, 7, 6)], w, False)
    n = Nodes('fanlight'); f = n.math('DIVIDE', n.math('SUBTRACT', n.add('SeparateXYZ', n.add('NewGeometry').outputs['Position']).outputs[2], zc), R * k)
    glass = n.done(n.add('Emission', n.ramp(f, ((0, '#FFD07C'), (.6, '#FFAE46'), (1, '#E5842E'))), S['fan']).outputs[0])
    mesh('fan', [(cx, y + .02, zc)] + [(cx + R * math.cos(PI * i / 24), y + .02, zc + R * k * math.sin(PI * i / 24)) for i in range(25)], [(0, i + 1, i + 2) for i in range(24)], glass, False)
    for a in (PI * .25, PI * .5, PI * .75): tube([(cx + .13 * math.cos(a), y - .01, zc + .13 * k * math.sin(a)), (cx + R * math.cos(a), y - .01, zc + R * k * math.sin(a))], .014, w)
    tube([(cx + .13 * math.cos(PI * i / 10), y - .01, zc + .13 * k * math.sin(PI * i / 10)) for i in range(11)], .014, w)
    m, m2 = mat(DOOR, .5, .06, .08, 7, stretch=(8, 8, 1)), mat('#33565A', .55, .06, .08, 7, stretch=(8, 8, 1))
    bar(x0, x1, y - .02, y + .03, z0, z1, m2, .006)
    for a, b, c, d in ((x0, x0 + .10, z0, z1), (x1 - .10, x1, z0, z1), (cx - .045, cx + .045, z0, z_at(284, y)), (x0, x1, z0, z0 + .14), (x0, x1, z_at(342, y), z_at(332, y)), (x0, x1, z_at(284, y), z1)): bar(a, b, y - .05, y, c, d, m, .012)
    for px in (x0 + .20, x1 - .20):
        for c, d in ((z0 + .20, z_at(348, y)), (z_at(326, y), z_at(290, y))): bar(px - .075, px + .075, y - .042, y, c, d, m, .022)
    b = CUE['door-ring']; c = P(b[0] + b[2] / 2, b[1] + b[3] / 2 + 1, y - .053); tor(c, .155, .062, mat('#7FA5A2', .7, .05, 0), (PI / 2, 0, 0), (1, 1 / CA, .06)).name = 'ring'
    p = P(b[0] + b[2] / 2, SPOT['wreath']['y'] + 3, y - .07); cyl(p, .034, .016, mat('#FFF3DC', .5, 0, 0), (PI / 2, 0, 0), .004); cyl(p + V((0, -.03, 0)), .013, .06, iron(), (PI / 2, 0, 0), .003)
    ball(P(227, 320, y - .10), .042, gold()); cyl(P(227, 320, y - .06), .05, .012, gold(), (PI / 2, 0, 0), .003); bar(cx - .14, cx + .14, y - .062, y - .04, z_at(340, y - .05), z_at(334, y - .05), gold(), .006)
    if S['fan'] > .1: halo((cx, y - .1, zc + .15), .95, '#FFB45A', .20 * S['spill'] + .02, .3)


def window():
    """Lit window with soft curtains and a small tree inside, snow on its head, and a planter box of greens whose soil line is ry 257."""
    x0, x1, z0, z1 = W; cx = (x0 + x1) / 2; w = white(); y = WALL; e = S['window']
    n = Nodes('room'); g = n.add('NewGeometry').outputs['Position']; q = n.add('SeparateXYZ', g); d = n.add('VectorMath', n.add('VectorMath', g, (cx - .1, 0, z1 - .35), operation='SUBTRACT').outputs[0], (1, 0, 1), operation='MULTIPLY').outputs[0]
    mesh('glass', [(x0, y - .035, z0), (x1, y - .035, z0), (x1, y - .035, z1), (x0, y - .035, z1)], [(0, 1, 2, 3)], n.done(n.add('Emission', n.ramp(n.add('VectorMath', d, operation='LENGTH').outputs['Value'], ((0, '#FFD486'), (.45, '#FFB04C'), (1, '#D67A32'))), e).outputs[0]), False)
    dim = lambda h, k: mat(h, .9, 0, 0, emit=k * e)
    for s in (-1, 1):                                                                     # curtains
        for i in range(4): cyl((cx + s * (.47 - .055 * i), y - .035, (z0 + z1) / 2), .034 - .003 * i, z1 - z0, dim('#B4815A', .34), bev=0)
    tx, tz = cx + .13, z0 + .06
    for i in range(3): R = .24 - .055 * i; z = tz + .02 + .17 * i; extr([(-R, 0), (0, -.03), (R, 0), (.03, .30, 1), (-.03, .30, 1)], .02, dim('#34563A', .30), (tx, y - .05, z), bev=.006)
    for a, b in ((-.05, .16), (.09, .12), (.02, .34), (-.07, .42), (.05, .50)): ball((tx + a, y - .07, tz + b), .014, dim('#FFE9B0', 1.6))
    lib.star((tx, y - .06, tz + .69), .06, dim('#FFD46A', 1.4), .02)
    for a, b, c, d in ((x0 - .08, x0 + .01, z0 - .08, z1 + .08), (x1 - .01, x1 + .08, z0 - .08, z1 + .08), (x0, x1, z1 - .01, z1 + .08), (x0, x1, z0 - .08, z0 + .01)): bar(a, b, y - .10, y + .05, c, d, w, .018)
    bar(cx - .022, cx + .022, y - .10, y - .06, z0, z1, w, .008); zc = (z0 + z1) / 2; bar(x0, x1, y - .10, y - .06, zc - .022, zc + .022, w, .008)
    cap(x0 - .09, x1 + .09, y - .16, y + .02, z1 + .08, .085, 3)
    # planter box: soil at ry 257 in its middle
    yb = y - .30; zs = z_at(256, y - .20); m = wood(OAK_D); bar(2.57, 3.75, yb - .03, yb, zs - .20, zs + .03, m, .012); bar(2.57, 2.60, yb, y, zs - .20, zs + .03, m, .008); bar(3.72, 3.75, yb, y, zs - .20, zs + .03, m, .008); bar(2.59, 3.73, yb, y, zs - .2, zs - .02, mat('#3A2A20', .95, .1, .3), 0)
    rnd = random.Random(6)
    for i in range(46): put = lr.put_sprig(rnd, (rnd.uniform(2.62, 3.70), y - .06 - .08 * rnd.random(), zs - .01), (rnd.uniform(-.7, .7), -.35, 1), rnd.uniform(.12, .19), 'fine', 1.1)
    cap(2.56, 3.76, yb - .045, yb + .045, zs + .025, .035, 4)


def sconce():
    """Round globe lamp on a curved iron arm, left of the door: faintly on from the start."""
    y = WALL - .16; c = P(124, 266, y); k = iron(); bar(1.075, 1.135, WALL - .05, WALL, z_at(296, WALL), z_at(270, WALL), k, .012); tube([(1.105, WALL - .04, z_at(288, WALL)), (1.12, y + .03, c.z - .22), (c.x, y, c.z - .20), (c.x, y, c.z - .11)], .017, k); cyl(c + V((0, 0, -.115)), .055, .035, k, bev=.008)
    n = Nodes('globe'); f = n.add('LayerWeight', .35).outputs['Facing']; ball(c, .112, n.done(n.add('Emission', n.mix(f, hexc('#FFE7B4'), hexc('#F6A64C')), S['globe']).outputs[0])); cyl(c + V((0, 0, .11)), .03, .02, k, bev=.005)
    halo(c, .55, '#FFAE50', .32 * min(1, S['globe'] / 1.6), .1); light('POINT', c + V((0, -.24, 0)), 8 * S['globe'], '#FFB45E', .12)


def clothesline():
    """Line from the left post to a screw eye by the door, three pegs, a pattern tag hanging from each (cue of its mitten)."""
    y = 1.86; ly = lambda x: 166 + 8 * math.sin(PI * (x - 8) / 138); rope = mat('#A98E68', .9, .1, .3, 80)
    tube([P(-2, 165, 1.05)] + [P(x, ly(x), y) for x in range(12, 147, 9)] + [P(148, ly(146), WALL - .12)], .009, rope); e = P(149, ly(146), WALL - .10); tor(e, .026, .008, iron(), (PI / 2, 0, 0)); tube([e + V((.02, 0, 0)), e + V((.03, .12, 0))], .008, iron())
    for k in mo.MITTENS:
        r = CUE[f'tag-{k}']; x = SPOT[f'mitten-{k}']['x'] + 13; p = P(x, ly(x), y - .012); oak = woodv('#C79A62')
        for s in (-1, 1): box(p + V((s * .014, 0, -.03)), (.024, .035, .17), oak, .008, (0, s * .06, 0))
        tor(p + V((0, -.02, -.012)), .016, .005, iron(), (PI / 2, 0, 0)); c = P(r[0] + r[2] / 2, r[1] + r[3] / 2, y - .04); tube([p + V((0, 0, -.09)), c + V((0, .02, .11))], .005, rope)
        with group(c, FACING): mo.mitten_tag(k)


def shovel_hook():
    """Paler paint in the shape of the shovel, and a stout iron hook at the top of its box."""
    b = SPOT['shovel']; cx = b['x'] + b['width'] / 2; y = WALL - .055; pts = [(cx - 4, b['y'] + 6), (cx + 4, b['y'] + 6), (cx + 4, b['y'] + 82), (b['x'] + 29, b['y'] + 82), (b['x'] + 29, b['y'] + 110), (cx, b['y'] + 115), (b['x'] + 3, b['y'] + 110), (b['x'] + 3, b['y'] + 82), (cx - 4, b['y'] + 82)]
    for g, col, d in ((1.6, '#B9A98E', 0), (0, '#F5EDDC', .006)):
        q = [(x + (g if x > cx else -g if x < cx else 0), ry + (g if ry > b['y'] + 90 else -g)) for x, ry in pts]; mesh('patch', [P(x, ry, y - d) for x, ry in q], [tuple(range(len(q)))[::-1]], mat(col, .85, 0, 0), False)
    p = lambda dx, ry, d: P(cx + dx, ry, WALL - d); k = iron(); cyl(p(0, 217, .05), .05, .03, k, (PI / 2, 0, 0), .008); tube([p(0, 217, .05), p(0, 222, .12), p(0, 230, .15), p(3, 235, .17), p(8, 234, .17), p(9, 228, .17)], .021, k)


def feeder_bracket():
    """Wooden arm on the right post with an empty hook (ry 266..286); a robin waits on it."""
    b = SPOT['bird-feeder']; x = mid(b)[0]; y = 1.02; m = wood(OAK_D); a = P(x - 9, 272, y); bar(a.x, 3.86, y - .035, y + .035, a.z - .032, a.z + .032, m, .012); tube([P(371, 274, y), P(385, 291, y)], .024, m)
    q = lambda dx, ry: P(x + dx, ry, y - .045); tube([q(0, 268), q(0, 280), q(1.5, 284.5), q(5, 284), q(5.5, 280)], .015, gold())
    brown, r = mat('#7A5A3E', .9, .1, .4, 60), P(368, 261, y); ball(r, .075, brown, (1.1, .9, .95)); ball(r + V((-.03, -.035, -.008)), .058, mat('#D9743A', .9, .08, .4, 60), (1, .8, 1)); ball(r + V((-.035, -.01, .075)), .05, brown)
    box(r + V((.10, 0, .0)), (.11, .035, .02), brown, .008, (0, .5, 0)); ball(r + V((-.055, -.048, .085)), .009, mat('#1B1512', .2, 0, 0)); cyl(r + V((-.092, -.015, .072)), .011, .035, mat('#3A332C', .5, 0, 0), (0, -PI / 2, 0), 0, .001)
    for s in (0, .04): cyl(r + V((s - .01, 0, -.08)), .006, .05, mat('#5A4030', .7, 0, 0), bev=0)


# ---------- porch deck
def deck():
    """Worn oak boards (ry 400..470), a snowy front edge, lattice skirting, three open steps and two newel posts."""
    rnd = random.Random(4); cols = ['#A67B52', '#9C724B', '#AE8359', '#96704C']; n = 5; dd = (WALL - DECK) / n
    for r in range(n):
        x = X0 - rnd.random() * 1.2
        while x < X1: L = rnd.uniform(1.5, 2.6); bar(x, x + L - .008, DECK + r * dd + .004, DECK + (r + 1) * dd - .004, HD - .07, HD, mat(rnd.choice(cols), .6, .16, .14, 5, stretch=(.8, 7, 7)), .012); x += L
    bar(X0, X1, DECK, WALL, HD - .10, HD - .03, mat('#4A3424', .9, 0, 0), 0)
    bar(X0, X1, DECK - .03, DECK + .03, HD - .13, HD - .005, wood(OAK_D), .014)
    bar(X0, X1, DECK + .10, DECK + .14, -.1, HD - .1, mat('#1E1B24', .95, 0, 0), 0); m = woodv('#8A6644')
    for i in range(48):
        x = X0 + i * .155
        for s in (-1, 1): box((x, DECK + .03 + .012 * s, .20), (.028, .014, .70), m, .004, (0, s * .62, 0))
    for a, b, q in ((X0, 1.22, 5), (2.68, X1, 6)): cap(a, b, DECK - .07, DECK + .16, HD, .060, q)
    rise, run = STEP; oak = wood('#9B714A'); side = mat('#6A4B32', .7, .1, .1, 5)
    for i in range(3):
        x0, x1 = 1.50 - .04 * i, 2.40 + .04 * i; zt = HD - rise * (i + 1); y1 = DECK - run * i; y0 = y1 - run; bar(x0 + .03, x1 - .03, y0 + .02, y1, -.1, zt - .045, side, 0); bar(x0, x1, y0 - .025, y1 + .01, zt - .05, zt, oak, .014)
        cap(x0 + .01, x0 + .24 + .05 * i, y0 + .02, y1 - .01, zt, .034, 11 + i); cap(x1 - .30 + .05 * i, x1 - .01, y0 + .02, y1 - .01, zt, .036, 14 + i)      # swept in the middle, snow left in the corners
        roll(x0 + .05, x1 - .05, [(y1 - .075, zt), (y1 - .07, zt + .025), (y1 - .03, zt + .04), (y1, zt + .045)], 20 + i, .03, .03)
    w = white()
    for cx, right in ((1.32, 0), (2.58, 1)):
        y = -.50; zt = z_at(482, y - 0) ; bar(cx - .09, cx + .09, y - .09, y + .09, -.2, zt - .06, w, .016); bar(cx - .11, cx + .11, y - .11, y + .11, -.2, .16, w, .02); bar(cx - .135, cx + .135, y - .135, y + .135, zt - .075, zt - .005, w, .022)
        roll(cx - .17, cx + .15, [(y - .19, -.02), (y - .18, .04), (y - .12, .08), (y - .05, .10)], 30 + right, .03, .03)
        if right:                                                                         # lantern spot: brass plate with a candle ring
            cyl((cx, y, zt + .002), .118, .014, gold(), bev=.004); tor((cx, y, zt + .012), .070, .011, mat('#FFF0C8', .4, 0, 0)); cyl((cx, y, zt + .011), .062, .004, mat('#6E4A1E', .6, 0, 0), bev=0)
            s = lambda dx, ry: P(258 + dx, ry, y - .10); tube([s(8, 530), s(15, 529), s(20, 534), s(19, 541), s(13, 543)], .021, mat('#C9A36A', .9, .15, .5, 90)); cyl(P(266.5, 530, y - .10), .026, .03, iron(), (PI / 2, 0, 0), .006)      # rope loop: the sled's spot
        else: cap(cx - .145, cx + .145, y - .145, y + .145, zt - .01, .085, 8)


def boot_tray():
    """Shallow dark tray with three equal places; in each a pattern tile lies flat in front, and the boots stand on its back half."""
    x0, x1 = .02, 1.46; k = mat('#4A4038', .55, .08, .08, 6, stretch=(1, 7, 7)); yb, yf = plane(418, HD), plane(451, HD); z = HD
    bar(x0, x1, yf, yb, z, z + .025, k, .008)
    for a, b, c, d in ((x0, x1, yf - .03, yf + .01), (x0, x1, yb - .01, yb + .03), (x0 - .01, x0 + .03, yf, yb), (x1 - .03, x1 + .01, yf, yb), (.495, .525, yf, yb), (.975, 1.005, yf, yb)): bar(a, b, c, d, z, z + .065, k, .012)
    for q, k_ in zip(('big', 'mid', 'small'), mo.WELLIES):
        r = CUE[f'tag-tray-{q}']; c = V(((r[0] + r[2] / 2) / 100, plane(r[1] + r[3] / 2, z + .04), z + .04))
        with group(c, (-PI / 2, 0, 0)) as g: mo.tray_tag(k_)
        g.scale = (1, .6, 1 / SA)                                                         # lies flat, stretched so that it is seen undistorted


def doormat():
    b = SPOT['gift-final']; y0, y1 = plane(468, HD), plane(446, HD); m = mat('#B08F62', .95, .2, 1.0, 90); bar(1.46, 2.44, y0, y1, HD, HD + .035, m, .012)
    for a, b_, c, d in ((1.50, 2.40, y0 + .03, y0 + .06), (1.50, 2.40, y1 - .06, y1 - .03), (1.50, 1.53, y0 + .03, y1 - .03), (2.37, 2.40, y0 + .03, y1 - .03)): bar(a, b_, c, d, HD + .03, HD + .040, mat('#5D7F6A', .95, .1, .6, 90), .003)


def bench(front):
    """Oak bench against the wall: back with two tie bows (the cushion's spot); seat front, legs and lower rail are the front layer."""
    m, m2 = wood('#9A6E46'), woodv('#8C623D'); ys = 1.91; yb = WALL - .10; zs = z_at(379, ys)
    if front:
        for x in (2.54, 3.66): bar(x, x + .10, ys, ys + .09, HD, zs - .02, m2, .014)
        bar(2.60, 3.70, ys + .02, ys + .06, z_at(407, ys + .02), z_at(398.5, ys + .02), m, .012); bar(2.48, 3.82, ys - .025, ys + .035, z_at(387, ys - .02), z_at(378.5, ys - .02), m, .014); return
    for i in range(3): a = ys + .035 + i * .075; bar(2.49, 3.81, a + .004, a + .071, zs - .035, zs, m, .012)
    for x in (2.56, 3.65): bar(x, x + .09, yb - .05, yb + .02, HD, z_at(319, yb), m2, .014)
    for a, b in ((324, 335), (344, 354)): bar(2.52, 3.78, yb - .085, yb - .045, z_at(b, yb - .08), z_at(a, yb - .08), m, .014)
    c = SPOT['cushion']; t = mat('#C4574A', .85, .06, .3, 60)
    for x in (c['x'] + 7, c['x'] + c['width'] - 7):                                       # tie bows on the lower back rail
        p = P(x, 349, yb - .105); ball(p, .022, t)
        for s in (-1, 1): extr([(s * .01, 0), (s * .055, .045), (s * .075, .0), (s * .055, -.04)], .022, t, p, FACING, .006); tube([p, p + V((s * .02, -.01, -.05)), p + V((s * .035, -.012, -.105))], .010, t)


def posts():
    """Two white porch posts at the deck's front corners, wound with fir garland and small warm lights."""
    rnd = random.Random(21); w = white(); y = .98
    for cx in (-.03, 3.93):
        z1 = z_at(108, y); bar(cx - .11, cx + .11, y - .11, y + .11, HD, z1, w, .02); bar(cx - .14, cx + .14, y - .14, y + .14, HD, HD + .22, w, .025)
        turn = [V((cx + .155 * math.cos(a), y + .155 * math.sin(a), HD + .30 + (z1 - HD - .3) * a / (5.5 * 2 * PI))) for a in [i * .16 for i in range(216)]]
        for p in lr.along(turn, .050):
            if p.y < y + .10: d = V((p.x - cx, p.y - y, 0)).normalized(); lr.put_sprig(rnd, p, d * .55 + V((-d.y, d.x, rnd.uniform(-.3, .5))) * .8, rnd.uniform(.13, .18), 'fine', 1.1)
        for p in lr.along(turn, .42):
            if p.y < y: q = V((p.x - cx, p.y - y, 0)).normalized(); lr.bulb(p + q * .06, True, .024)


# ---------- garden: fir, snowman, basket
def shell(c, prof, m, a0, a1, n=40, name='shell'):
    """Part of a surface of revolution, from angle a0 to a1 (the viewer is at -90 degrees)."""
    k = len(prof); v = [(c[0] + r * math.cos(a), c[1] + r * math.sin(a), c[2] + z) for a in [a0 + (a1 - a0) * i / n for i in range(n + 1)] for r, z in prof]
    return mesh(name, v, [(i * k + j, (i + 1) * k + j, (i + 1) * k + j + 1, i * k + j + 1) for i in range(n) for j in range(k - 1)], m)


def planter(front):
    """Half barrel of oak staves with two dull brass hoops, snow on its rim: rim ry 614..628, foot ry 668."""
    x, y = FIR; hr = .52; z1 = .66; fr = (-PI, 0) if front else (0, PI)
    n = Nodes('staves'); g = n.add('VectorMath', n.add('NewGeometry').outputs['Position'], (x, y, 0), operation='SUBTRACT').outputs[0]; q = n.add('SeparateXYZ', g); a = n.math('ARCTAN2', q.outputs[1], q.outputs[0]); s = n.math('MULTIPLY', a, 22 / (2 * PI)); fr_ = n.math('ABSOLUTE', n.math('SUBTRACT', n.math('FRACT', s), .5))
    tone = n.add('TexWhiteNoise', None, n.math('FLOOR', s), noise_dimensions='1D').outputs[0]; grain = n.add('TexNoise', n.add('VectorMath', g, (9, 9, 1.4), operation='MULTIPLY').outputs[0], None, 5.0, 3.0).outputs[0]
    col = n.mix(n.math('MULTIPLY', n.math('ADD', tone, grain), .5), hexc('#6E4B30'), hexc('#A67A4E')); col = n.mix(n.ramp(fr_, ((.44, 0.0), (.5, 1.0))), col, hexc('#3A2618')); m = n.done(n.principled(col, .6))
    shell((x, y, 0), [(.405, -.06), (.43, .12), (.455, .30), (.478, .48), (.50, .56)], m, *fr); b = mat('#A98238', .4, .06, .05, metal=.7)
    shell((x, y, 0), [(.500, .53), (.522, .535), (.526, .60), (.522, z1), (.50, z1 + .006), (.47, z1), (.465, .60)], m, *fr)
    for z, r in ((.14, .442), (.40, .474)): shell((x, y, z), [(r, 0), (r + .012, .006), (r + .012, .050), (r, .056)], b, *fr)
    v = []; N = 48; prof = [(.535, .0), (.548, .03), (.53, .07), (.49, .085), (.45, .07), (.44, .0)]
    for i in range(N + 1):
        a = fr[0] + PI * i / N; k = 1 + .5 * noise.noise(V((math.cos(a) * 3, math.sin(a) * 3, 2)))
        for r, z in prof: v.append((x + r * math.cos(a), y + r * math.sin(a), z1 - .008 + z * k))
    mesh('rim snow', v, [(i * 6 + j, (i + 1) * 6 + j, (i + 1) * 6 + j + 1, i * 6 + j + 1) for i in range(N) for j in range(5)], snow())
    if not front: cyl((x, y, .56), .47, .06, mat('#2B221D', .95, .1, .2), bev=0)


TIERS = ((.70, .565), (.93, .46), (1.16, .35), (1.38, .24), (1.58, .13)); TOP = 1.72
def fir():
    """Small fir in the barrel: tiers of sprigs, pillows of snow on them, a string of warm lights, a wooden star; three hooks, each with the tag of its bauble above."""
    rnd = random.Random(8); x, y = FIR; cyl((x, y, .7), .05, .5, woodv('#6B4630'))
    radius = lambda z: next((r0 + (r1 - r0) * (z - z0) / (z1 - z0) for (z0, r0), (z1, r1) in zip(TIERS, TIERS[1:] + ((TOP, .03),)) if z <= z1), .03)
    for i, (z, R) in enumerate(TIERS):
        H = (TIERS[i + 1][0] if i < 4 else TOP) - z; cyl((x, y, z + H * .8), R * .80, H * 1.6, mat('#12382A', .95, 0, 0), r2=R * .12, bev=0)
        for ring in range(4):
            u = ring / 4; r = R * (1 - .62 * u); n = max(6, int(r * 46 + 5)); L = (.23 - .025 * i) * (1 - .1 * u)
            for k in range(n):
                a = 2 * PI * (k + rnd.random() * .7) / n
                if math.sin(a) > .4: continue
                d = V((math.cos(a), math.sin(a), -.42 + rnd.uniform(-.14, .14))).normalized(); tip = V((x + r * math.cos(a), y + r * math.sin(a), z + H * 1.1 * u + rnd.uniform(-.02, .02))); lr.put_sprig(rnd, tip - d * L * .8, d, L * rnd.uniform(.9, 1.1), 'tree', .95)
                if ring < 2 and rnd.random() < .42: s = rnd.uniform(.028, .046); ball(tip - d * L * .22 + V((0, 0, .030)), s, snow(), (1.5, 1.3, .62), (rnd.uniform(-.3, .3), -d.z * .3, a))
    tags = {k: CUE[f'tag-fir-{k}'] for k in mo.BAUBLES}
    def on(rx, ry, out):
        yy = y
        while yy > y - 1 and (y - yy) < math.sqrt(max(0, radius(z_at(ry, yy)) ** 2 - (rx / 100 - x) ** 2)) + out: yy -= .01
        return P(rx, ry, yy)
    clear = lambda p: all(not (r[0] - 6 < p.x * 100 < r[0] + r[2] + 6 and r[1] - 6 < lib.FLOOR - (p.z * CA + p.y * SA) * 100 < r[1] + 58) for r in tags.values())
    wire = []
    for i in range(4):
        for k in range(23): a = (-1.05 + 1.10 * k / 22) * PI; a = a if i % 2 else -PI - a; z = TIERS[i][0] + .06 + .16 * k / 22; r = radius(z) + .055; wire.append(V((x + r * math.cos(a), y + r * math.sin(a), z)))
    tube(wire, .006, mat('#2C4A34', .6, 0, 0))
    for p in lr.along(wire, .21):
        if p.y < y + .06 and clear(p): lr.bulb(p + V((0, -.02, .022)), True, .024)
    for k, r in tags.items():
        cx, cy = r[0] + r[2] / 2, r[1] + r[3] / 2; b = SPOT[f'orn-{k}']; hx, hy = mid(b)[0], b['y']; p = on(cx, cy, .13)
        with group(p, FACING): mo.fir_tag(k)
        q = lambda dx, ry: P(hx + dx, ry, p.y + .01); tube([q(0, hy - 6), q(0, hy + 1), q(1.5, hy + 4), q(4.5, hy + 3), q(4.6, hy - .5)], .0125, gold())
    with group(P(66, 487, y - .06), FACING): lib.star((0, 0, 0), .135, mat('#F2C14E', .4, .05, .05, emit=.55 * S['fir']), .05)
    if S['fir']: halo(P(66, 487, y - .1), .36, '#FFB84A', .38, .1); light('POINT', (x - .1, y - .95, 1.25), 3.2, '#FFB866', .25)


def snowman():
    """Round and friendly, like felted snow: bare head, small eyes and smile, nose hole, a neck, three dimples; twig arms."""
    x, y = SNOWMAN; m = snow(); zc = lambda ry: z_at(ry, y); lump = random.Random(3)
    def snowball(ry, r, sz):
        v, f, N, M = [], [], 56, 36; z0 = zc(ry)
        for j in range(M + 1):
            t = PI * j / M
            for i in range(N): a = 2 * PI * i / N; d = V((math.sin(t) * math.cos(a), math.sin(t) * math.sin(a), math.cos(t))); k = r * (1 + .035 * noise.noise(d * 1.7 + V((ry, 0, 0)))); v.append((x + d.x * k, y + d.y * k, z0 + d.z * k * sz))
        for j in range(M):
            for i in range(N): f.append((j * N + i, (j + 1) * N + i, (j + 1) * N + (i + 1) % N, j * N + (i + 1) % N))
        mesh('snowball', v, f, m); return V((x, y, z0))
    base, body, head = snowball(656, .43, 1.0), snowball(596, .315, .93), snowball(548, .240, 1.02)
    def front(c, r, sz, rx, ry, out=0):
        """Point of a snowball's surface drawn at rx, ry."""
        dx = rx / 100 - x; yy = c.y
        while yy > c.y - r and dx * dx + (yy - c.y) ** 2 + ((z_at(ry, yy) - c.z) / sz) ** 2 < (r + out) ** 2: yy -= .004
        return P(rx, ry, yy)
    coal, dent = mat('#25262C', .6, .1, .3, 30), mat('#3E5F9A', .9, 0, 0)
    for s in (-1, 1): ball(front(head, .240, 1.02, 340 + 8 * s, 541.5), .027, coal)
    for i in range(5): a = i - 2; ball(front(head, .240, 1.02, 340 + 4.6 * a, 561.5 - .9 * a * a), .0125, coal)
    disc = lambda p, r, mt, n: cyl(p, r, .010, mt, V(n).to_track_quat('Z', 'Y').to_euler(), 0)
    r = CUE['snowman-nose-hole']; p = front(head, .240, 1.02, r[0] + r[2] / 2, r[1] + r[3] / 2); disc(p, .044, mat('#A9BEE2', .9, 0, 0), p - head); disc(p + (p - head).normalized() * .003, .031, dent, p - head)
    for ry in (614, 630, 646):                                                             # three dimples down the front
        p, c = min(((front(c, rr, sz, 340, ry), c) for c, rr, sz in ((body, .315, .93), (base, .43, 1.0))), key=lambda e: e[0].y); n = (p - c).normalized(); disc(p, .050, mat('#A9BEE2', .9, 0, 0), n); disc(p + n * .003, .036, dent, n)
    dash = mat('#4F74B4', .9, 0, 0)
    for i in range(8): t = (i + .5) / 8 * 2 - 1; ball(front(head, .240, 1.02, 340 + 13 * t, 533.5 - 5 * (1 - t * t) + 1), .0125, dash, (1.6, 1, .8))         # where the hat sits
    for i in range(10): t = (i + .5) / 10 * 2 - 1; a = -PI / 2 + t * 1.25; ball((x + .235 * math.cos(a), y + .235 * math.sin(a), zc(574) + .045), .016, dash, (1.6, 1, .8), (0, 0, a + PI / 2))      # and the scarf
    bark = mat('#5B4030', .85, .2, .6, 20)
    for s in (-1, 1):
        q = lambda dx, ry: P(340 + s * dx, ry, y - .02); tube([q(24, 590), q(38, 580), q(52, 568)], .020, bark); tube([q(43, 576), q(47, 564)], .012, bark); tube([q(47, 572), q(57, 572)], .011, bark)


def basket(front):
    """Wicker basket in a hollow in the snow: opening ry 742..778, foot ry 832."""
    x, y = BASKET; z0, z1 = -.10, .66; ry_ = .86; m1, m2, ink = mat('#D3A56A', .8, .12, .4, 30), mat('#BC8D55', .8, .12, .4, 30), mat('#33241A', .95, 0, 0); a0 = -PI if front else 0; N = 30; rows = 16
    def ring(z, r, t, m, wave=0, ph=0): pts = [V((x + (r + wave * (1 if (i + ph) % 2 else -1)) * math.cos(a), y + ry_ * (r + wave * (1 if (i + ph) % 2 else -1)) * math.sin(a), z)) for i, a in enumerate([a0 + PI * i / N for i in range(N + 1)])]; tube(pts, t, m)
    R = lambda t: .335 + .075 * t
    for i in range(rows): t = (i + .5) / rows; ring(z0 + (z1 - z0) * t, R(t), .027, m1 if i % 2 else m2, .017, i)
    v = [(x + (R(t) - .03) * math.cos(a), y + ry_ * (R(t) - .03) * math.sin(a), z0 + (z1 - z0) * t) for a in [a0 + PI * i / N for i in range(N + 1)] for t in (0, 1)]; mesh('lining', v, [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(N)], ink)
    for k, dz in ((0, 0), (1, .035)): ring(z1 + dz, .425 - .01 * k, .040, m1, .010, k)
    if not front: o = cyl((x, y, z0 + .28), .36, .02, mat('#1C1410', 1, 0, 0), bev=0); o.scale = (1, ry_, 1)


# ---------- light
def lights():
    old = set(bpy.data.objects); k = S['spill']; warm = '#FFB45E'
    lib.ambient(S['amb_col'], S['amb']); light('SUN', (-5, -8, 7.5), S['key'], S['key_col'], .35, (2, 0, 0)); light('AREA', (5.0, -8, 5), S['fill'], S['fill_col'], 5, (2, 0, 1))
    cx = (D[0] + D[1]) / 2
    light('AREA', (cx, WALL - .55, z_at(196, WALL - .55)), 80 * k, '#FFB866', .8, (cx, -1.6, 0))                # fanlight: over the deck, the steps and the path
    light('AREA', (3.16, WALL - .30, z_at(200, WALL)), 80 * k, '#FFB05A', .9, (3.1, -2.2, 0))             # window: over the bench and the snowman
    light('POINT', (1.95, .1, 2.6), 22 * k, warm, .5)
    for o in set(bpy.data.objects) - old: o.visible_camera = False


def build():
    sky(); roof(); wall(); door(); window(); sconce(); clothesline(); shovel_hook(); feeder_bracket(); deck(); boot_tray(); doormat(); bench(False); posts(); string_lights(); garden(); planter(False); fir(); snowman(); basket(False)
    with front_layer(): bench(True); planter(True); basket(True)
    lights()


# ---------- output
def render(state, layer, px, samples, out, crop=None, threads=2):
    global S; S = lr.S = STATES[state]; t = time.time(); SNOW.clear(); lr.SPRIGS.clear(); lr.GLOWS.clear()
    s = lib.reset(); s.view_settings.exposure = S['expo']; s.cycles.max_bounces = 6; s.cycles.transparent_max_bounces = 24
    s.render.threads_mode = 'FIXED'; s.render.threads = threads
    s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = .012; s.cycles.sample_clamp_indirect = 6
    lr.FRONT_OBJECTS.clear(); build(); rect = crop or RECT
    if layer == 'room': bpy.data.objects.remove(bpy.data.objects['drift'])                 # the ground itself carries the drift here
    if layer == 'front': rect = crop or FRONT; bpy.data.objects['garden'].visible_shadow = False; bake.only_visible(lr.FRONT_OBJECTS)
    bake.room_camera(rect, px); print('built', round(time.time() - t, 1), len(bpy.data.objects), flush=True)
    os.makedirs(out, exist_ok=True); bake.render(os.path.join(out, f'{layer}-{state}.png'), samples); print('rendered', layer, state, round(time.time() - t, 1), flush=True)


if __name__ == '__main__':
    a = dict(x.split('=', 1) for x in sys.argv[1:])
    render(a.get('state', 'on'), a.get('pass', 'room'), float(a.get('px', 1)), int(a.get('samples', 24)), a.get('out', '/tmp/porch'), [float(v) for v in a['crop'].split(',')] if 'crop' in a else None, int(a.get('threads', 2)))
