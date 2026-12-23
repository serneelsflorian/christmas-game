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
RECT, EDGE = lr.RECT, '#2A3A62'          # EDGE: the page colour beside the picture, dusk blue
lr.EDGE = EDGE
FRONT = [-122, 366, 632, 480]          # everything of the front layer lies inside
PI, V, FACING, z_at, mesh, Nodes, halo, front_layer = lr.PI, lr.V, lr.FACING, lr.z_at, lr.mesh, lr.Nodes, lr.halo, lr.front_layer
LAYOUT = json.load(open(os.path.join(HERE, 'targets.json')))
SPOT = {i['id']: i['target'] for i in LAYOUT['items']}
CUE = {c['id']: c['rect'] for c in LAYOUT['cues']}

# strength of every light per state
STATES = {
    'on': dict(sky=.86, amb=.34, amb_col='#5F7CC4', key=.44, key_col='#9DB8F2', fill=9, fill_col='#FFC79A', bulbs=2.6, window=1.05, fan=.95, globe=2.2, fir=1, spill=.92, near=.30, expo=.50),
    'off': dict(sky=.80, amb=.36, amb_col='#6F88C8', key=.52, key_col='#A8BDEC', fill=26, fill_col='#E8B9A0', bulbs=0, window=.44, fan=.42, globe=.80, fir=0, spill=.42, near=.10, expo=.60),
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
def snow_mat(tint=False):
    """Thick soft snow: white, grainy, blue only through the light of the sky, a few sparkles. tint: the attribute 'dent' (0..1) turns it shadow blue."""
    n = Nodes('snow_t' if tint else 'snow'); g = n.add('NewGeometry').outputs['Position']
    soft, grain, fine = (n.add('TexNoise', g, None, a, b).outputs[0] for a, b in ((5.0, 3.0), (34.0, 3.0), (120.0, 2.0)))
    b1 = n.add('Bump', .14, .05); n.set(b1.inputs['Height'], soft); b2 = n.add('Bump', .34 if tint else .24, .012); n.set(b2.inputs['Height'], n.math('ADD', grain, n.math('MULTIPLY', fine, .5))); n.set(b2.inputs['Normal'], b1.outputs[0])
    v = n.add('TexVoronoi', g, None, 15.0); size = n.math('LESS_THAN', v.outputs['Distance'], .070); pick = n.math('GREATER_THAN', n.add('SeparateXYZ', v.outputs['Color']).outputs[0], .93)
    near = n.ramp(n.math('MULTIPLY', n.add('VectorMath', g, (1.95, .2, .4), operation='DISTANCE').outputs['Value'], .2), ((.25, 1.0), (.75, .12)))                       # few sparkles, most of them near the lamps
    col = n.mix(n.ramp(grain, ((.35, 0.0), (.7, 1.0))), hexc('#E6EAF2'), hexc('#FBFBFC'))
    if tint: col = n.mix(n.add('Attribute', attribute_name='dent').outputs['Fac'], col, hexc('#4A6AA6'))
    return n.done(n.principled(col, .85, b2.outputs[0], Subsurface_Weight=.18, Subsurface_Radius=(.06, .07, .09), Subsurface_Scale=.5, Emission_Color=hexc('#F4F6FF'), Emission_Strength=n.math('MULTIPLY', n.math('MULTIPLY', n.math('MULTIPLY', size, pick), near), 1.3)))


SNOW = {}
def snow(tint=False):
    if tint not in SNOW: SNOW[tint] = snow_mat(tint)
    return SNOW[tint]


def roll(x0, x1, prof, seed, lump=.05, step=.05, ends=True, drip=0):
    """Lumpy strip of snow along x: prof = [(y, z)] from its front foot over the top to the back. drip: how far soft tongues hang down in front."""
    n = round((x1 - x0) / step); v, f, k = [], [], len(prof); cy = sum(p[0] for p in prof) / k; z0 = min(p[1] for p in prof)
    for i in range(n + 1):
        x = x0 + (x1 - x0) * i / n; e = min(1, math.sqrt(max(0, min(i, n - i) * step / .10))) if ends else 1; e = .15 + .85 * e
        g = drip * max(0, noise.noise(V((x * 3.1, seed, 1.7))) + .10) ** 1.2 * 1.9 if drip else 0
        for q, (y, z) in enumerate(prof): a = noise.noise(V((x * 2.1, y * 3 + seed, seed * 7.3))); v.append((x, cy + (y - cy) * e * (1 + .25 * a), z0 + (z - z0) * e * (1 + lump * 9 * a) - g * max(0, 1 - q / 3)))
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
STONES = []            # (x, y, radii): filled by paving_plan(), the snow rises between them
def ground(x, y):
    """Height of the garden snow at x, y."""
    z = .045 * noise.noise(V((x * .9, y * .9, 3.1))) + .020 * noise.noise(V((x * 2.6, y * 2.6, 8.2)))
    w, c = PATH(y); edge = abs(x - c) + .035 * noise.noise(V((x * 3, y * 3, 5))) - .20 * max(0, .35 + noise.noise(V((y * .8, (x > c) * 9, 2.5)))) * smooth((-y - 1.2) / .8); inside = 1 - smooth((edge - w + .04) / .16)
    z = z * (1 - .7 * inside) - .088 * inside + .05 * bump_(edge - w - .20, .20) * smooth((-y) / .4) * max(0, .5 + 1.2 * noise.noise(V((x, y * 1.1, 7))))       # cleared trough with thrown-up rims
    z += .26 * smooth((y - .25) / .55) * (1 - inside) * (1 + .5 * noise.noise(V((x * 1.4, 2, 1))))            # drift against the skirting
    z += .30 * math.exp(-(((x - SNOWMAN[0]) / .62) ** 2 + ((y - SNOWMAN[1] - .02) / .5) ** 2))               # the snowman stands on a mound
    dx = x - 3.50; dx = dx / .80 if dx < 0 else dx / 1.7; dy = y + 3.00; dy = dy / (.22 if dy > 0 else .42); z += .30 * math.exp(-(abs(dx) ** 3) - dy * dy) * (1 + .20 * noise.noise(V((x * 1.9, 4, 4))))      # the drift in front of it: crest ry 673
    z += .13 * math.exp(-((x - 2.99) / .15) ** 2 - ((y + 3.00) / (.20 if y > -3 else .40)) ** 2)                # its left shoulder (ry 675): a bauble is tucked behind it
    for cx_, cy_, rx_, h_, t_ in ((-.30, -3.55, 1.25, .17, .10), (.35, -5.35, 1.10, .15, -.14), (4.9, -4.3, 1.1, .16, .08)):      # broad drifts: long behind, steep and blue in front
        u = (x - cx_) / rx_; q = y - cy_ - t_ * (x - cx_) - .10 * noise.noise(V((x * 1.6, cy_, 1)))
        if abs(u) < 1.6: z += h_ * math.exp(-1.6 * u * u) * math.exp(-(q / (.75 if q > 0 else .24)) ** 2) * (1 - inside)
    for a, b, R in STONES:
        dx, dy = x - a, y - b
        if abs(dx) < .42 and abs(dy) < .42: q = math.atan2(dy, dx) / (2 * PI) * len(R) % len(R); i = int(q); rr = R[i] + (R[(i + 1) % len(R)] - R[i]) * (q - i); z -= .050 * (1 - smooth((math.hypot(dx, dy) - rr + .022) / .045))
    if STONES: z += .042 * inside
    d = math.hypot((x - FIR[0]) / 1.0, (y - FIR[1]) / 1.0); z += .06 * bump_(d - .56, .14) - .03 * bump_(d, .4)
    d = math.hypot(x - BASKET[0], (y - BASKET[1]) * 1.12); z += -.10 * (1 - smooth((d - .34) / .10)) + .13 * bump_(d - .52, .12) * (1 + .5 * noise.noise(V((x * 4, y * 4, 9))))              # the basket is sunk in: a rim of snow against it
    for a, b, u in FOOT:
        w, c = PATH(b)
        if c - w - .24 < a: continue                                                      # none on the edge of the path
        p = V((x - a, y - b, 0))
        if abs(p.x) < .3 and abs(p.y) < .3: 
            l, t_ = p.dot(u), p.x * u.y - p.y * u.x; e = min(math.hypot((l - .045) / .105, t_ / .064), math.hypot((l + .105) / .055, t_ / .050))      # sole and heel, walking to the steps
            z += -.080 * (1 - smooth((e - .7) / .5)) + (.026 + .02 * smooth(l / .12)) * bump_(e - 1.55, .4)
    return z


def garden():
    """Snow ground, ry 518 at the skirting to far below the picture; the front of the drift goes into the front layer too."""
    paving_plan(); r = CUE['sled-mark']; ya, yb = F(0, 640).y, F(0, 570).y; st = .007; x0 = r[0] / 100 - .30
    sink = lambda x, y: .06 if x0 + .09 < x < x0 + 122 * st - .09 and ya + .09 < y < yb - .09 else 0      # room for the finer patch with the sled's grooves
    def grid(x0, x1, y0, y1, s, name, m):
        nx, ny = round((x1 - x0) / s), round((y1 - y0) / s); v = [(x, y, ground(x, y) - sink(x, y)) for x, y in ((x0 + s * i, y0 + s * j) for j in range(ny + 1) for i in range(nx + 1))]
        f = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(ny) for i in range(nx)]; return mesh(name, v, f, m)
    grid(X0 - .3, X1 + .3, -7.6, DECK + .02, .02, 'garden', snow())
    with front_layer():
        grid(X0 - .3 + .02 * 230, X1 + .3, -7.6 + .02 * 202, -2.90, .02, 'drift', snow()).location = (0, -.010, .006)      # same lattice as the garden, a hair in front of it; its soft lower edge is made in fade_drift()
    nx, ny = 122, round((yb - ya) / st); v, f, blue = [], [], []
    for j in range(ny + 1):
        y = ya + st * j; q = F(0, r[1] + r[3]).y - y; bend = 0; dep = smooth((F(0, 583).y - y) / .05) * (1 - smooth((q + .02) / .05))
        for i in range(nx + 1):
            x = x0 + st * i; e = min(abs(x + bend - gx) for gx in (r[0] / 100 + .015, (r[0] + r[2]) / 100 - .015)); tip = math.hypot(e, y - F(0, 599.5).y); a = max(dep * (1 - smooth((e - .014) / .020)), .9 * (1 - smooth((tip - .022) / .026))); rim = max(dep * bump_(e - .052, .024), 1.5 * bump_(tip - .062, .030) * (y < F(0, 598).y))      # the runners' tips rest in a soft dent, snow pushed up before them
            v.append((x, y, ground(x, y) + .003 - .012 * (1 - smooth(min(i, nx - i, j, ny - j) / 12)) - .030 * a + .012 * rim)); blue.append(a)
    for j in range(ny):
        for i in range(nx): f.append((j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i))
    mesh('runners', v, f, snow(True)).data.attributes.new('dent', 'FLOAT', 'POINT').data.foreach_set('value', blue)
    paving()


def stone(h):
    """Flagstone: fine even grain, a few darker veins, a dusting of snow only in places."""
    n = Nodes('stone'); g = n.add('NewGeometry').outputs['Position']; a, b, c = (n.add('TexNoise', g, None, q, 4.0).outputs[0] for q in (42.0, 5.0, 130.0))
    col = n.mix(n.ramp(a, ((.36, 0.0), (.64, 1.0))), hexc(h), [v * .74 for v in hexc(h)[:3]] + [1]); col = n.mix(n.ramp(c, ((.60, 0.0), (.70, .5))), col, hexc('#D9D6D2')); col = n.mix(n.ramp(b, ((.35, .30), (.6, 0.0))), col, hexc('#5E5B66'))
    d = n.math('MULTIPLY', n.ramp(b, ((.62, 0.0), (.74, 1.0))), n.ramp(a, ((.42, 0.0), (.56, .75)))); u = n.add('Bump', .5, .012); n.set(u.inputs['Height'], n.math('ADD', a, n.math('MULTIPLY', c, .4))); return n.done(n.principled(n.mix(d, col, hexc('#EEF2FA')), .85, u.outputs[0]))


def paving_plan():
    """Irregular flagstones, sunk into the snow of the cleared path: cells round scattered points, shrunk and rounded, no two alike."""
    STONES.clear(); rnd = random.Random(12); pts, tries, plan = [], 0, []
    while tries < 9000:
        tries += 1; y = rnd.uniform(-7.4, -.20); w, c = PATH(y); x = rnd.uniform(c - w + .12, c + w - .12)
        if all(math.hypot(x - a, (y - b) * .85) > .36 for a, b in pts): pts.append((x, y))
    def cell(x, y, joint):
        w, c = PATH(y); l, k = max(c - w + .055, x - .40), min(c + w - .055, x + .40); poly = [(l, y - .40), (k, y - .40), (k, min(-.10, y + .40)), (l, min(-.10, y + .40))]
        for a, b in pts:                                                                  # clip by the half-planes to the neighbours, less the joint
            nx, ny = a - x, b - y; L = math.hypot(nx, ny)
            if not 1e-6 < L < 1.3: continue
            nx, ny = nx / L, ny / L; lim = L / 2 - joint; out = []
            for (px, py), (qx, qy) in zip(poly, poly[1:] + poly[:1]):
                dp, dq = (px - x) * nx + (py - y) * ny - lim, (qx - x) * nx + (qy - y) * ny - lim
                if dp <= 0: out.append((px, py))
                if dp * dq < 0: t = dp / (dp - dq); out.append((px + (qx - px) * t, py + (qy - py) * t))
            poly = out
        return poly
    centre = lambda q: (sum(p[0] for p in q) / len(q), sum(p[1] for p in q) / len(q))
    for _ in range(6):                                                                    # even the cells out
        pts = [tuple(.4 * o + .6 * v for o, v in zip(p, centre(q))) if len(q := cell(*p, 0)) > 2 else p for p in pts]
    for x, y in pts:
        q = cell(x, y, .058)
        if len(q) < 3: continue
        cx, cy = centre(q); N, R = 22, []
        for i in range(N):                                                                # a whole, rounded stone: an egg that fits in its cell
            a = 2 * PI * i / N; ux, uy = math.cos(a), math.sin(a); best = 9
            for (px, py), (qx, qy) in zip(q, q[1:] + q[:1]):
                den = ux * (qy - py) - uy * (qx - px)
                if abs(den) > 1e-9: t = ((px - cx) * (qy - py) - (py - cy) * (qx - px)) / den; best = min(best, t) if t > 0 else best
            R.append(min(best, .30) * (1 + .22 * noise.noise(V((ux * 1.3 + cx * 7, uy * 1.3, cy * 5)))))
        for _ in range(4): R = [min(R[i], (R[i - 1] + R[i] * 2 + R[(i + 1) % N]) / 4) * .55 + (R[i - 1] + R[i] + R[(i + 1) % N]) / 3 * .45 for i in range(N)]
        ring = [(R[i] * math.cos(2 * PI * i / N), R[i] * math.sin(2 * PI * i / N)) for i in range(N)]
        for _ in range(4):                                                                # near a drift a stone is smaller, never cut
            if max(ground(cx + a * 1.06, cy + b * 1.06) for a, b in ring) > -.064: R = [q * .92 for q in R]; ring = [(a * .92, b * .92) for a, b in ring]
        if min(R) < .105 or max(R) > 2.3 * min(R) or max(ground(cx + a, cy + b) for a, b in ring) > -.052: continue        # none too thin, none cut by a drift
        plan.append((cx, cy, R))
    STONES.extend(plan)                                                                   # only now: ground() must not see a half-laid path


def paving():
    """The stones: flat, sunk into the snow of the path, whose lip lies over their edges."""
    rnd = random.Random(8); cols = [stone(h) for h in ('#9A9596', '#A7A099', '#8D8A92', '#B0A79C')]
    for cx, cy, R in STONES:
        N = len(R); th = .10; top = -.070 + rnd.uniform(-.004, .004)
        extr([(R[i] * math.cos(2 * PI * i / N), R[i] * math.sin(2 * PI * i / N)) for i in range(N)][::-1], th, rnd.choice(cols), (cx, cy, top - th / 2), (-PI / 2 + rnd.uniform(-.02, .02), rnd.uniform(-.02, .02), 0), .016)


def picture(name, im, corners, strength, tint='#FFFFFF'):
    """A blurred picture as a glowing plane: things far behind glass or haze."""
    import numpy as np
    a = np.asarray(im.convert('RGBA'), dtype='float32')[::-1] / 255; b = bpy.data.images.new(name, im.width, im.height); b.pixels.foreach_set(a.ravel()); b.pack()
    n = Nodes(name); t = n.add('TexImage', n.add('TexCoord').outputs['UV']); t.image = b; o = mesh(name, corners, [(0, 1, 2, 3)], n.done(n.add('Emission', n.add('VectorMath', t.outputs[0], tuple(hexc(tint)[:3]), operation='MULTIPLY').outputs[0], strength).outputs[0]), False)
    o.data.uv_layers.new().data.foreach_set('uv', (0, 0, 1, 0, 1, 1, 0, 1)); return o


# ---------- sky and roof
def sky():
    """Deep blue evening with a little violet low down, stars, a moon and hazy, snow-laden firs behind the roof."""
    from PIL import Image, ImageDraw, ImageFilter
    k, x0, x1, y0, y1 = 4, -220, 610, -90, 110; W_, H_ = (x1 - x0) * k, (y1 - y0) * k; rnd = random.Random(17)      # painted at 4 px a unit, then blurred
    stops = ((-90, (17, 34, 88)), (-20, (30, 56, 120)), (40, (66, 92, 160)), (84, (142, 134, 186))); im = Image.new('RGB', (1, H_))
    for j in range(H_):
        q = y0 + j / k; a, b = next(((a, b) for a, b in zip(stops, stops[1:]) if q <= b[0]), stops[-2:]); t = min(1, max(0, (q - a[0]) / (b[0] - a[0]))); im.putpixel((0, j), tuple(round(u + (v - u) * t) for u, v in zip(a[1], b[1])))
    im = im.resize((W_, H_))
    for base, col, lit_, hmin, hmax, gap, blur in ((78, (88, 102, 162), (108, 122, 180), 36, 50, 25, 5), (88, (50, 68, 124), (92, 112, 170), 36, 58, 36, 3.4)):                # two layers of haze
        L = Image.new('RGBA', (W_, H_), (*col, 0)); d = ImageDraw.Draw(L); x = x0
        while x < x1:
            h = rnd.uniform(hmin, hmax) * (.55 + .45 * min(1, abs(x - 195) / 190)); w = h * rnd.uniform(.62, .74)
            for i in range(5):                                                            # chunky tiers, snow on their left shoulders
                t0, t1 = base - h * (1 - i * .17), base - h * (.70 - i * .175); r_ = w * (.36 + .16 * i); tri = [((x - x0) * k, (t0 - y0) * k), ((x + r_ - x0) * k, (t1 - y0) * k), ((x - x0) * k, (t1 + 2 - y0) * k), ((x - r_ - x0) * k, (t1 - y0) * k)]
                d.polygon(tri, fill=(*col, 255)); d.polygon([tri[0], ((x + r_ * .15 - x0) * k, (t0 * .45 + t1 * .55 - y0) * k), ((x - r_ * .45 - x0) * k, (t1 - 1 - y0) * k), tri[3]], fill=(*lit_, 255))
            x += gap * rnd.uniform(.7, 1.5)
        d.rectangle((0, (base - 6 - y0) * k, W_, H_), fill=(*col, 255)); L = L.filter(ImageFilter.GaussianBlur(blur)); im.paste(L, (0, 0), L)
    y = 9; picture('sky', im, [P(x0, y1, y), P(x1, y1, y), P(x1, y0, y), P(x0, y0, y)], .80 * S['sky'])
    rnd = random.Random(5)
    for i in range(70): p = P(rnd.uniform(-120, 510), -58 + 100 * rnd.random() ** 1.3, 8); ball(p, rnd.choice((.007, .009, .015)), mat('#FFF6DC', 1, 0, 0, emit=1.5))
    p = P(306, 30, 8.2); m = mat('#FFF1CC', 1, 0, 0, emit=1.35); R = .16
    r_, dx, dz = .132, .056, .018; d = math.hypot(dx, dz); a = (R * R - r_ * r_ + d * d) / (2 * d); h = math.sqrt(R * R - a * a); u, v_ = dx / d, dz / d; tips = [math.atan2(a * v_ + s_ * h * u, a * u - s_ * h * v_) for s_ in (1, -1)]      # both arcs end in the same two tips
    arc = lambda cx_, cz_, rr, t0, t1, n_: [(cx_ + rr * math.cos(t0 + (t1 - t0) * i / n_), cz_ + rr * math.sin(t0 + (t1 - t0) * i / n_)) for i in range(n_ + 1)]
    it = [math.atan2(R * math.sin(t) - dz, R * math.cos(t) - dx) for t in tips]; outer = arc(0, 0, R, tips[0], tips[1] + 2 * PI, 40); inner = arc(dx, dz, r_, it[1] + 2 * PI, it[0], 34)[1:-1]
    with group(p, FACING): extr([(x, z_) for x, z_ in outer + inner], .02, m, bev=.004)
    halo(p, .62, '#9DB8FF', .34, 0)


def roof():
    """Porch roof: a thick pillow of snow (ry 64..100) with soft tongues hanging over the edge, white fascia (ry 100..114), icicles; it also shades the top of the wall."""
    yf = .72; w = white(); zf, zt = z_at(114, yf - .06), z_at(100, yf - .06)
    bar(X0, X1, yf - .06, yf + .06, zf, zt + .06, w, .02); bar(X0, X1, yf - .10, yf + .04, zt - .02, zt + .05, w, .02)
    roll(X0, X1, [(yf - .06, zt + .02), (yf - .20, zt - .010), (yf - .285, zt + .055), (yf - .27, zt + .15), (yf - .19, zt + .22), (yf - .08, zt + .25), (yf + .10, zt + .27), (yf + .30, zt + .25), (yf + .36, zt + .10)], 2, .022, .03, False, .20)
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
        for x in (.4, 2.0, 3.6): light('AREA', (x, y - .1, z_at(130, y)), 4 * S['spill'], '#FFB45C', 1.4, (x, 1.7, 2.0))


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
    glass = n.done(n.add('Emission', n.ramp(f, ((0, '#FFC650'), (.6, '#FFA224'), (1, '#DA720E')) if S['fir'] else ((0, '#FFD07C'), (.6, '#FFAE46'), (1, '#E5842E'))), S['fan']).outputs[0])
    mesh('fan', [(cx, y + .02, zc)] + [(cx + R * math.cos(PI * i / 24), y + .02, zc + R * k * math.sin(PI * i / 24)) for i in range(25)], [(0, i + 1, i + 2) for i in range(24)], glass, False)
    for a in (PI * .25, PI * .5, PI * .75): tube([(cx + .13 * math.cos(a), y - .01, zc + .13 * k * math.sin(a)), (cx + R * math.cos(a), y - .01, zc + R * k * math.sin(a))], .014, w)
    tube([(cx + .13 * math.cos(PI * i / 10), y - .01, zc + .13 * k * math.sin(PI * i / 10)) for i in range(11)], .014, w)
    m, m2 = mat(DOOR, .5, .06, .08, 7, stretch=(8, 8, 1)), mat('#33565A', .55, .06, .08, 7, stretch=(8, 8, 1))
    bar(x0, x1, y - .02, y + .03, z0, z1, m2, .006)
    for a, b, c, d in ((x0, x0 + .10, z0, z1), (x1 - .10, x1, z0, z1), (cx - .045, cx + .045, z0, z_at(284, y)), (x0, x1, z0, z0 + .14), (x0, x1, z_at(342, y), z_at(332, y)), (x0, x1, z_at(284, y), z1)): bar(a, b, y - .05, y, c, d, m, .012)
    for px in (x0 + .20, x1 - .20):
        for c, d in ((z0 + .20, z_at(348, y)), (z_at(326, y), z_at(290, y))): bar(px - .075, px + .075, y - .042, y, c, d, m, .022)
    b = CUE['door-ring']; c = P(b[0] + b[2] / 2, b[1] + b[3] / 2 + 1, y - .053); tor(c, .138, .052, mat('#7FA5A2', .7, .05, 0), (PI / 2, 0, 0), (1, 1 / CA, .06)).name = 'ring'
    p = P(b[0] + b[2] / 2, SPOT['wreath']['y'] + 3, y - .07); cyl(p, .034, .016, mat('#FFF3DC', .5, 0, 0), (PI / 2, 0, 0), .004); cyl(p + V((0, -.03, 0)), .013, .06, iron(), (PI / 2, 0, 0), .003)
    ball(P(227, 320, y - .10), .042, gold()); cyl(P(227, 320, y - .06), .05, .012, gold(), (PI / 2, 0, 0), .003); bar(cx - .14, cx + .14, y - .062, y - .04, z_at(340, y - .05), z_at(334, y - .05), gold(), .006)
    if S['fan'] > .1: halo((cx, y - .1, zc + .15), .95, '#FFB45A', .20 * S['spill'] + .02, .3)


def window():
    """Lit window with soft curtains and a small tree inside, snow on its head, and a planter box of greens whose soil line is ry 257."""
    x0, x1, z0, z1 = W; cx = (x0 + x1) / 2; w = white(); y = WALL; e = S['window']
    from PIL import Image, ImageDraw, ImageFilter
    k = 5; w_, h_ = round((x1 - x0) * 100 * k), 92 * k; rnd = random.Random(3); im = Image.new('RGB', (w_, h_), (226, 150, 74)); d = ImageDraw.Draw(im)
    for i in range(24, 0, -1): t = i / 24; d.ellipse((w_ * .5 - w_ * .75 * t, h_ * .30 - h_ * .95 * t, w_ * .5 + w_ * .75 * t, h_ * .30 + h_ * .95 * t), fill=tuple(round(a + (b - a) * t) for a, b in zip((255, 216, 142), (214, 134, 62))))
    d.rectangle((0, h_ * .84, w_, h_), fill=(150, 92, 52)); im = im.filter(ImageFilter.GaussianBlur(3 * k)); cx_ = w_ * .62; top, bot = h_ * .16, h_ * 1.02; d = ImageDraw.Draw(im)
    for i in range(900):                                                                  # a fir of soft dabs, lighter towards its edge and top left
        t = rnd.random() ** .62; r_ = (.035 + .235 * t) * w_ * (.80 + .20 * ((t * 5) % 1)); u = rnd.uniform(-1, 1); x, y_ = cx_ + r_ * u, top + (bot - top) * t; q = rnd.uniform(1.6, 3.4) * k * .8; g_ = max(0, min(1, .45 - .35 * u + rnd.uniform(-.25, .25)))
        d.ellipse((x - q * 1.3, y_ - q * .7, x + q * 1.3, y_ + q * .7), fill=tuple(round(a + (b - a) * g_) for a, b in zip((44, 70, 44), (128, 138, 74))))
    im = im.filter(ImageFilter.GaussianBlur(1.5 * k)); L = Image.new('RGB', (w_, h_)); d = ImageDraw.Draw(L)
    for i in range(17):
        t = .10 + .88 * (i + .5) / 17; r_ = (.02 + .20 * t) * w_; x, y_ = cx_ + r_ * math.sin(i * 2.4) * .9, top + (bot - top) * t; q = 1.5 * k; d.ellipse((x - q, y_ - q, x + q, y_ + q), fill=(255, 214, 128))
    q = 3.6 * k; d.ellipse((cx_ - q, top - q * 1.3, cx_ + q, top + q * .7), fill=(255, 216, 120)); from PIL import ImageChops
    im = ImageChops.screen(ImageChops.screen(im, L.filter(ImageFilter.GaussianBlur(.55 * k))), L.filter(ImageFilter.GaussianBlur(2.2 * k))); d = ImageDraw.Draw(im, 'RGBA')
    for s_ in (0, 1):                                                                     # curtains with soft folds
        for i in range(48): t = i / 48; x = t * w_ * .19; f_ = .5 + .5 * math.cos(t * 5 * 2 * PI); c_ = tuple(round(a + (b - a) * f_) for a, b in zip((150, 88, 52), (214, 146, 92))); x = w_ - x if s_ else x; d.rectangle((x - w_ * .003, 0, x + w_ * .003, h_), fill=(*c_, 255))
    im = im.filter(ImageFilter.GaussianBlur(.5 * k)); picture('room', im, [(x0, y - .035, z0), (x1, y - .035, z0), (x1, y - .035, z1), (x0, y - .035, z1)], e * 1.05, '#FFD878' if S['fir'] else '#FFFFFF')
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
    if S['fir']: halo(c, 1.05, '#FFA848', .30, .12); light('POINT', c + V((0, -.10, -.22)), 7, '#FFA850', .06)      # the pool on the boards


def clothesline():
    """Line from the left post to a screw eye by the door, three pegs, a pattern tag hanging from each (cue of its mitten)."""
    y = 1.86; ly = lambda x: 166 + 8 * math.sin(PI * (x - 8) / 138); rope = mat('#A98E68', .9, .1, .3, 80)
    tube([P(-2, 165, 1.05)] + [P(x, ly(x), y) for x in range(12, 147, 9)] + [P(148, ly(146), WALL - .12)], .009, rope); e = P(149, ly(146), WALL - .10); tor(e, .026, .008, iron(), (PI / 2, 0, 0)); tube([e + V((.02, 0, 0)), e + V((.03, .12, 0))], .008, iron())
    for k in mo.MITTENS:
        r = CUE[f'tag-{k}']; x = SPOT[f'mitten-{k}']['x'] + 13; p = P(x, ly(x), y - .012); oak = woodv('#C79A62')
        zb, zt_ = z_at(184, y - .012), p.z + .055
        for s in (-1, 1): box((p.x + s * .014, p.y, (zb + zt_) / 2), (.024, .035, zt_ - zb), oak, .008, (0, s * .05, 0))      # peg: ends at the mitten's cuff
        tor(p + V((0, -.02, -.012)), .016, .005, iron(), (PI / 2, 0, 0)); c = P(r[0] + r[2] / 2 - 4, r[1] + r[3] / 2 + 5, y - .04); tube([p + V((0, 0, -.13)), c + V((0, .02, .11))], .005, rope)
        with group(c, FACING): mo.mitten_tag(k)


def shovel_hook():
    """Paler paint in the shape of the shovel, and a stout iron hook at the top of its box."""
    b = SPOT['shovel']; cx = b['x'] + b['width'] / 2; y = WALL - .055; pts = [(cx - 4, b['y'] + 6), (cx + 4, b['y'] + 6), (cx + 4, b['y'] + 82), (b['x'] + 29, b['y'] + 82), (b['x'] + 29, b['y'] + 113), (b['x'] + 3, b['y'] + 113), (b['x'] + 3, b['y'] + 82), (cx - 4, b['y'] + 82)]
    for g, col, d in ((1.6, '#B9A98E', 0), (0, '#F5EDDC', .006)):
        q = [(x + (g if x > cx else -g if x < cx else 0), ry + (g if ry > b['y'] + 90 else -g)) for x, ry in pts]; mesh('patch', [P(x, ry, y - d) for x, ry in q], [tuple(range(len(q)))[::-1]], mat(col, .85, 0, 0), False)
    p = lambda dx, ry, d: P(cx + dx, ry, WALL - d); k = iron(); cyl(p(0, 217, .05), .05, .03, k, (PI / 2, 0, 0), .008); tube([p(0, 217, .05), p(0, 222, .12), p(0, 230, .15), p(3, 235, .17), p(8, 234, .17), p(9, 228, .17)], .021, k)


def feeder_bracket():
    """Wooden arm on the right post with an empty hook (ry 266..286); a robin waits on it."""
    b = SPOT['bird-feeder']; x = mid(b)[0]; y = 1.02; m = wood(OAK_D); a = P(x - 9, 272, y); bar(a.x, 3.86, y - .035, y + .035, a.z - .032, a.z + .032, m, .012); tube([P(371, 274, y), P(385, 291, y)], .024, m)
    q = lambda rx, ry: P(rx, ry, y - .045); tube([q(343.2, 268), q(343.2, 281), q(343.4, 286.5), q(344.6, 289), q(346.6, 289.2), q(348, 287.4), q(348, 285.4)], .014, iron())      # its bowl carries the feeder's ring at (345, 288)
    brown, r = mat('#7A5A3E', .9, .1, .4, 60), P(368, 261, y); ball(r, .075, brown, (1.1, .9, .95)); ball(r + V((-.03, -.035, -.008)), .058, mat('#D9743A', .9, .08, .4, 60), (1, .8, 1)); ball(r + V((-.035, -.01, .075)), .05, brown)
    box(r + V((.10, 0, .0)), (.11, .035, .02), brown, .008, (0, .5, 0)); ball(r + V((-.055, -.048, .085)), .009, mat('#1B1512', .2, 0, 0)); cyl(r + V((-.092, -.015, .072)), .011, .035, mat('#3A332C', .5, 0, 0), (0, -PI / 2, 0), 0, .001)
    for s in (0, .04): cyl(r + V((s - .01, 0, -.08)), .006, .05, mat('#5A4030', .7, 0, 0), bev=0)


# ---------- porch deck
def deck():
    """Worn oak boards (ry 400..470), a snowy front edge, lattice skirting, three open steps and two newel posts."""
    rnd = random.Random(4); cols = ['#8A6E54', '#80664E', '#90745A', '#7B634D']; n = 5; dd = (WALL - DECK) / n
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
        v, f, nx, ny = [], [], 90, 26                                                      # one soft blanket: swept in the middle, snow left at the back and in the corners
        for b in range(ny + 1):
            for a in range(nx + 1):
                px, py = x0 + .005 + (x1 - x0 - .01) * a / nx, y0 - .015 + (y1 - y0 + .015) * b / ny; n_ = noise.noise(V((px * 5, py * 6, i * 3.7)))
                side_ = 1 - smooth((min(px - x0, x1 - px) - .11 + .07 * n_) / .15); back = 1 - smooth((y1 - py - .035 + .03 * n_) / .08); e = min(1, min(px - x0, x1 - px, py - y0 + .015) / .035); h = min(1, side_ + back) * math.sqrt(max(0, 1 - (1 - e) ** 2))
                v.append((px, py, zt - .010 + .062 * h * (1 + .25 * n_)))
        for b in range(ny):
            for a in range(nx): q = b * (nx + 1) + a; f.append((q, q + 1, q + nx + 2, q + nx + 1))
        mesh('step snow', v, f, snow())
    w = white()
    for cx, right in ((1.32, 0), (2.58, 1)):
        y = -.50; zt = z_at(482, y - 0) ; bar(cx - .09, cx + .09, y - .09, y + .09, -.2, zt - .06, w, .016); bar(cx - .11, cx + .11, y - .11, y + .11, -.2, .16, w, .02); bar(cx - .135, cx + .135, y - .135, y + .135, zt - .075, zt - .005, w, .022)
        roll(cx - .17, cx + .15, [(y - .19, -.02), (y - .18, .04), (y - .12, .08), (y - .05, .10)], 30 + right, .03, .03)
        if right:                                                                         # lantern spot: square brass tray with a low rim
            brass_, rim_ = mat('#B5832F', .42, .06, .04, metal=.5), mat('#D9A548', .35, .03, 0, metal=.5); h_ = .132; bar(cx - h_, cx + h_, y - h_, y + h_, zt - .004, zt + .010, brass_, .003)
            for a_, b_, c_, d_ in ((-h_, h_, -h_, -h_ + .022), (-h_, h_, h_ - .022, h_), (-h_, -h_ + .022, -h_, h_), (h_ - .022, h_, -h_, h_)): bar(cx + a_, cx + b_, y + c_, y + d_, zt, zt + .026, rim_, .005)
            s = lambda dx, ry: P(258 + dx, ry, y - .12); k_ = iron(); cyl(s(9, 531), .040, .022, k_, (0, PI / 2, 0), .005); tube([s(8, 531), s(14, 531), s(16.6, 529.5), s(17.2, 526), s(17.2, 519.5)], .019, k_); ball(s(17.2, 519.5), .023, k_)      # short iron peg: the sled's top bar hangs behind its tip
        else: cap(cx - .145, cx + .145, y - .145, y + .145, zt - .01, .085, 8)


def boot_tray():
    """Low rack: a shelf at the height of the boots' soles (front edge ry 436), three places on it, and on its front face the three pattern cards."""
    x0, x1 = .02, 1.46; k, k2 = wood('#4E3827'), mat('#33261C', .8, .08, .08, 6); yf = plane(452, HD); zt = z_at(436, yf); yb = plane(416, zt)
    bar(x0, x1, yf, yb, zt - .035, zt, k, .008); bar(x0 + .02, x1 - .02, yf + .02, yb - .02, HD, zt - .03, k2, 0)
    bar(x0 - .01, x1 + .01, yf - .012, yf + .02, zt - .045, zt + .004, k, .008); bar(x0 - .01, x1 + .01, yf - .008, yf + .02, HD, HD + .035, k, .008); bar(x0, x1, yb - .01, yb + .02, zt, zt + .045, k, .008)
    for x in (x0, .51, .99, x1): bar(x - .018, x + .018, yf - .010, yf + .03, HD, zt, k, .008); bar(x - .012, x + .012, yf + .02, yb, zt, zt + .020, k, .006)
    for q, k_ in zip(('big', 'mid', 'small'), mo.WELLIES):
        r = CUE[f'tag-tray-{q}']
        with group(P(r[0] + r[2] / 2, r[1] + r[3] / 2, yf - .075), FACING): mo.tray_tag(k_)


def doormat():
    b = SPOT['gift-final']; y0, y1 = plane(468, HD), plane(446, HD); m = mat('#B08F62', .95, .2, 1.0, 90); bar(1.46, 2.44, y0, y1, HD, HD + .035, m, .012)
    for a, b_, c, d in ((1.50, 2.40, y0 + .03, y0 + .06), (1.50, 2.40, y1 - .06, y1 - .03), (1.50, 1.53, y0 + .03, y1 - .03), (2.37, 2.40, y0 + .03, y1 - .03)): bar(a, b_, c, d, HD + .03, HD + .040, mat('#5D7F6A', .95, .1, .6, 90), .003)


def bench(front):
    """Oak bench against the wall: back with two tie bows (the cushion's spot); seat front, legs and lower rail are the front layer."""
    m, m2 = wood('#9A6E46'), woodv('#8C623D'); ys = 1.91; yb = WALL - .10; zs = z_at(379, ys)
    if front:
        for x in (2.54, 3.66): bar(x, x + .10, ys, ys + .09, HD, zs - .02, m2, .014)
        bar(2.60, 3.70, ys + .02, ys + .06, z_at(404, ys + .02), z_at(400, ys + .02), m, .012); bar(2.48, 3.82, ys - .025, ys + .035, z_at(387, ys - .02), z_at(378.5, ys - .02), m, .014); return
    for i in range(3): a = ys + .035 + i * .075; bar(2.49, 3.81, a + .004, a + .071, zs - .035, zs, m, .012)
    for x in (2.56, 3.65): bar(x, x + .09, yb - .05, yb + .02, HD, z_at(319, yb), m2, .014)
    for a, b in ((324, 335), (344, 354)): bar(2.52, 3.78, yb - .085, yb - .045, z_at(b, yb - .08), z_at(a, yb - .08), m, .014)
    c = SPOT['cushion']; t, rim = mat('#A82A20', .85, .06, .3, 60), mat('#F6EAD2', .85, .05, .3, 60)
    for x in (c['x'] + 11, c['x'] + c['width'] - 11):                                       # tie bows on the lower back rail
        p = P(x, 349, yb - .105); q = p + V((0, .016, 0)); K = .72; ball(p, .017, t)
        for s in (-1, 1):
            w_ = lambda pts: [(s * a_ * K, b_ * K) for a_, b_ in pts]; extr(w_([(.01, 0), (.055, .045), (.075, 0), (.055, -.04)]), .020, t, p, FACING, .005); tube([p, p + V((s * .014, -.01, -.036)), p + V((s * .025, -.012, -.076))], .008, t)
            extr(w_([(0, .016), (.056, .072), (.103, 0), (.056, -.067), (0, -.016)]), .014, rim, q, FACING, .005); tube([q, q + V((s * .014, -.01, -.036)), q + V((s * .027, -.012, -.085))], .017, rim)      # cream piping: readable on the dark rail


def posts():
    """Two white porch posts at the deck's front corners, wound with fir garland and small warm lights."""
    rnd = random.Random(21); w = white(); y = .98
    for cx in (-.03, 3.93):
        z1 = z_at(108, y); bar(cx - .11, cx + .11, y - .11, y + .11, HD, z1, w, .02); bar(cx - .14, cx + .14, y - .14, y + .14, HD, HD + .22, w, .025)
        turn = [V((cx + .155 * math.cos(a), y + .155 * math.sin(a), HD + .30 + (z1 - HD - .3) * a / (5.5 * 2 * PI))) for a in [i * .16 for i in range(216)]]
        for p in lr.along(turn, .050):
            ry = lib.FLOOR - (p.z * CA + p.y * SA) * 100
            if p.y < y + .10 and not (p.x > .02 and p.x < 1 and (ry > 396 or 184 < ry < 220)): d = V((p.x - cx, p.y - y, 0)).normalized(); lr.put_sprig(rnd, p, d * .55 + V((-d.y, d.x, rnd.uniform(-.3, .5))) * .8, rnd.uniform(.13, .18), 'fine', 1.1)
        for p in lr.along(turn, .42):
            ry = lib.FLOOR - (p.z * CA + p.y * SA) * 100
            if p.y < y and not (.02 < p.x < 1 and 184 < ry < 220): q = V((p.x - cx, p.y - y, 0)).normalized(); lr.bulb(p + q * .06, True, .024)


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
    v = []; N = 48; prof = [(.532, -.01), (.560, .03), (.548, .085), (.50, .115), (.44, .105), (.40, .0)]
    for i in range(N + 1):
        a = fr[0] + PI * i / N; k = 1 + .5 * noise.noise(V((math.cos(a) * 3, math.sin(a) * 3, 2)))
        for r, z in prof: v.append((x + r * math.cos(a), y + r * math.sin(a), z1 - .008 + z * k))
    mesh('rim snow', v, [(i * 6 + j, (i + 1) * 6 + j, (i + 1) * 6 + j + 1, i * 6 + j + 1) for i in range(N) for j in range(5)], snow())
    if not front: cyl((x, y, .56), .47, .06, mat('#2B221D', .95, .1, .2), bev=0); ball((x, y, z1 + .01), .47, snow(), (1, 1, .20))


TIERS = ((.84, .555), (.96, .46), (1.16, .35), (1.38, .24), (1.58, .13)); TOP = 1.72
FROST = []
def frost(rnd, c, d, L):
    """Snow lying on a branch: the same twig, white, thicker and a little higher."""
    if not FROST:
        for me in lr.sprig('tree'): q = me.copy(); q.materials.clear(); q.materials.append(snow()); FROST.append(q)
    o = bpy.data.objects.new('frost', rnd.choice(FROST)); bpy.context.collection.objects.link(o); o.location = c; o.scale = (L * .86, L * .86, L); o.rotation_euler = V(d).to_track_quat('Z', 'Y').to_euler()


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
                if rnd.random() < (.62, .5, .35, .2)[ring]: frost(rnd, tip - d * L * .80 + V((0, 0, .022)), d + V((0, 0, .06)), L * .92)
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
    if S['fir']: halo(P(66, 487, y - .1), .36, '#FFB84A', .38, .1); light('POINT', (x - .1, y - .95, 1.05), 5.5, '#FFB05A', .2)


def snowman():
    """Round and friendly, rolled from grainy snow, a little irregular. His guides are pressed into the snow: a groove where the hat sits,
    one for the scarf, a hole for the nose, three dimples down the front. Coal eyes and smile, twig arms, snow piled at his feet."""
    x, y = SNOWMAN; zc = lambda ry: z_at(ry, y); BALLS = ((656, .43, 1.0), (596, .315, .93), (548, .240, 1.02), (569, .268, .34))      # the last is his thick neck: as wide as the scarf's loop, so that its ends vanish round the sides
    r = CUE['snowman-nose-hole']; hole = (r[0] + r[2] / 2 + 2.8, r[1] + r[3] / 2)
    def seg(px, py, pts): return min(math.hypot(px - (a[0] + (b[0] - a[0]) * t), py - (a[1] + (b[1] - a[1]) * t)) for a, b in zip(pts, pts[1:]) for t in [min(1, max(0, ((px - a[0]) * (b[0] - a[0]) + (py - a[1]) * (b[1] - a[1])) / ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2)))])
    hat = [(340 + 11 * t, 530.3 + 3.2 * math.sqrt(max(0, 1 - t * t))) for t in [math.sin((i / 10 - 1) * PI / 2) for i in range(21)]]; neck = [(339.5 + 27 * t, 567.5 + 13.5 * math.sqrt(max(0, 1 - t * t))) for t in [math.sin((i / 12 - 1) * PI / 2) for i in range(25)]]
    def dent(k, px, py):
        """(depth, blue) of the marks at room point px, py on ball k."""
        if k == 2: a, b = 1 - smooth((seg(px, py, hat) - .6) / 1.8), 1 - smooth((math.hypot(px - hole[0], py - hole[1]) - 2.2) / 1.5); return .012 * a + .060 * b, max(.62 * a, 1.0 * b)
        if k in (1, 3): a, b = 1 - smooth((seg(px, py, neck) - .8) / 1.5), 1 - smooth((math.hypot(px - 340, py - 614) - 2.6) / 2.2); return .026 * a + .045 * b, max(.70 * a, .95 * b)
        b = max(1 - smooth((math.hypot(px - 340, py - q) - 2.6) / 2.2) for q in (630.5, 646)); return .045 * b, max(.95 * b, .42 * smooth((py - 650) / 22))      # blue where he sinks into the snow
    for k, (ry, R, sz) in enumerate(BALLS):
        v, f, blue, N, M = [], [], [], 200, 120; z0 = zc(ry)
        for j in range(M + 1):
            t = PI * j / M
            for i in range(N):
                a = 2 * PI * i / N; d = V((math.sin(t) * math.cos(a), math.sin(t) * math.sin(a), math.cos(t))); q = R * (1 + .045 * noise.noise(d * 1.5 + V((ry, 0, 0))) + .014 * noise.noise(d * 5 + V((0, ry, 0)))); p = V((x + d.x * q, y + d.y * q, z0 + d.z * q * (sz * 1.9 if k == 3 and d.z < 0 else sz))); c = 0
                if d.dot(V((0, -CA, SA))) > .06: dp, c = dent(k, p.x * 100, lib.FLOOR - (p.z * CA + p.y * SA) * 100); p -= d * dp
                v.append(p); blue.append(c)
        for j in range(M):
            for i in range(N): f.append((j * N + i, (j + 1) * N + i, (j + 1) * N + (i + 1) % N, j * N + (i + 1) % N))
        mesh('snowball', v, f, snow(True)).data.attributes.new('dent', 'FLOAT', 'POINT').data.foreach_set('value', blue)
    c, R, sz = V((x, y, zc(548))), .240, 1.02
    def face(rx, ry):
        """Point of the head's surface drawn at rx, ry."""
        yy = c.y
        while yy > c.y - R and (rx / 100 - x) ** 2 + (yy - c.y) ** 2 + ((z_at(ry, yy) - c.z) / sz) ** 2 < R * R: yy -= .004
        return P(rx, ry, yy)
    coal = mat('#25262C', .6, .1, .3, 30)
    for s in (-1, 1): ball(face(340 + 9.5 * s, 538.6), .027, coal)          # just between the hat and the carrot
    for i in range(5): a = i - 2; ball(face(340 + 4.8 * a, 561 - .9 * a * a), .0135, coal)
    rnd = random.Random(4)
    for i in range(11):
        a = -PI * (-.10 + 1.20 * i / 10); q = rnd.uniform(.12, .16); px, py = x + .39 * math.cos(a), y + .34 * math.sin(a); ball((px, py, ground(px, py) - q * .30), q, snow(), (1.25, 1.0, .62), (0, 0, a + PI / 2))
    bark = mat('#5B4030', .85, .2, .6, 20)
    for s in (-1, 1):
        q = lambda dx, ry: P(340 + s * dx, ry, y - .02); tube([q(24, 590), q(38, 580), q(52, 568)], .020, bark); tube([q(43, 576), q(47, 564)], .012, bark); tube([q(47, 572), q(57, 572)], .011, bark)


def basket(front):
    """Willow basket, sunk into the snow: upright stakes, flat strands woven over and under them, a twisted rim. Opening ry 742..778."""
    x, y = BASKET; z0, z1 = -.12, .66; ry_ = .86; a0 = -PI if front else 0; ST, rows, SUB = 15, 13, 6; R = lambda t: .335 + .075 * t
    willow = [mat(h, .62, .10, .25, 26) for h in ('#FFDFA2', '#F9CF8B', '#F0C07C')]; stake = mat('#D9B07A', .7, .12, .3, 26); ink = mat('#7A5630', .95, 0, 0)
    at = lambda a, r, z: V((x + r * math.cos(a), y + ry_ * r * math.sin(a), z))
    for i in range(ST + 1): a = a0 + PI * i / ST; tube([at(a, R(0), z0), at(a, R(.5), (z0 + z1) / 2), at(a, R(1), z1)], .017, stake)
    for q in range(rows):
        t = (q + .5) / rows; z = z0 + (z1 - z0) * t; hh = (z1 - z0) / rows * .53; v, f, C = [], [], 8; n = ST * SUB
        for i in range(n + 1):
            u = i / SUB; a = a0 + PI * u / ST; r = R(t) + .026 * math.cos(PI * (u + q)) + .004 * math.sin(i * 1.7 + q)
            for j in range(C): b = 2 * PI * j / C; v.append(at(a, r + .013 * math.cos(b), z + hh * math.sin(b)))
        for i in range(n):
            for j in range(C): f.append((i * C + j, (i + 1) * C + j, (i + 1) * C + (j + 1) % C, i * C + (j + 1) % C))
        mesh('strand', v, f, willow[(q * 2) % 3])
    v = [at(a, R(t) + (-.035 if front else .035), z0 + (z1 - z0) * t) for a in [a0 + PI * i / 30 for i in range(31)] for t in (0, 1)]; mesh('lining', v, [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(30)], ink)
    for k in range(3):                                                                    # rim: three strands twisted together
        tube([at(a0 + PI * i / 66, R(1) + .012 + .024 * math.cos(i * .62 + k * 2 * PI / 3), z1 + .012 + .024 * math.sin(i * .62 + k * 2 * PI / 3)) for i in range(67)], .021, willow[k])
    if not front: o = cyl((x, y, z0 + .30), .36, .02, mat('#6B4A2A', 1, 0, 0), bev=0); o.scale = (1, ry_, 1)


# ---------- light
def lights():
    old = set(bpy.data.objects); k = S['spill']; warm = '#FFB45E'
    lib.ambient(S['amb_col'], S['amb']); light('SUN', (-5, -8, 7.5), S['key'], S['key_col'], .35, (2, 0, 0)); light('AREA', (5.0, -8, 5), S['fill'], S['fill_col'], 5, (2, 0, 1))
    cx = (D[0] + D[1]) / 2
    light('AREA', (cx, WALL - .55, z_at(196, WALL - .55)), 80 * k, '#FFB866', .8, (cx, -1.6, 0))                # fanlight: over the deck, the steps and the path
    light('AREA', (3.16, WALL - .30, z_at(200, WALL)), 80 * k, '#FFB05A', .9, (3.1, -2.2, 0))             # window: over the bench and the snowman
    light('POINT', (1.95, .35, 1.9), 9 * k, warm, .3); light('POINT', (1.95, 1.05, 1.75), 4.5 * k * S['fir'], warm, .2)      # pools: the steps; the mat, where the present will stand
    light('AREA', (1.75, -.9, 3.3), 74 * S['near'], '#FFAE62', 1.5, (3.1, -3.0, .4)); light('AREA', (1.6, -.2, 3.2), 46 * S['near'], '#FFB26A', 1.4, (1.7, -3.6, 0))      # warm light from the door side on the snowman, the drift, the path
    for o in set(bpy.data.objects) - old: o.visible_camera = False


def build():
    sky(); roof(); wall(); door(); window(); sconce(); clothesline(); shovel_hook(); feeder_bracket(); deck(); boot_tray(); doormat(); bench(False); posts(); string_lights(); garden(); planter(False); fir(); snowman(); basket(False)
    with front_layer(): bench(True); planter(True); basket(True)
    lights()


# ---------- output
def fade_drift(path, rect, px):
    """The drift of the front layer melts into the ground of the room picture: at the left, and below, above the basket."""
    import numpy as np
    from PIL import Image, ImageFilter
    im = Image.open(path).convert('RGBA'); a = np.array(im); X, Y = rect[0] + (np.arange(im.width) + .5) / px, rect[1] + (np.arange(im.height) + .5) / px
    ease = lambda t: (lambda t: t * t * (3 - 2 * t))(np.clip(t, 0, 1)); m = np.outer(ease((737 - Y) / 24), ease((X - 262) / 20)); zone = np.outer((Y > 640) & (Y < 741), X > 236) | np.outer((Y > 640) & (Y < 800), (X > 236) & (X < 284))
    odd = lambda u: 2 * max(1, round(u * px / 2)) + 1; al = Image.fromarray(a[..., 3])                                    # one closed shape with a feathered crest
    for f in (ImageFilter.MaxFilter(odd(1.5)), ImageFilter.MinFilter(odd(1.5)), ImageFilter.MinFilter(odd(1.6)), ImageFilter.GaussianBlur(1.0 * px)): al = al.filter(f)
    a[..., 3] = np.where(zone, np.asarray(al) * m, a[..., 3]).round().astype('uint8'); Image.fromarray(a, 'RGBA').save(path)


def fade_edge(im, px, x0=FRONT[0]):
    """The front layer goes out at the right with the room picture (lr.fade), which ends in the edge colour there."""
    import numpy as np
    from PIL import Image
    a = np.array(im); X = x0 + (np.arange(im.width) + .5) / px
    m = np.clip((RECT[0] + RECT[2] - X) / lr.FADE - .04, 0, 1); a[..., 3] = (a[..., 3] * m * m * (3 - 2 * m)).round().astype('uint8')
    return Image.fromarray(a, 'RGBA')


def lit_lantern(R):
    """The lantern's light, absolute room units: a warm glow round it and a pool on the post's cap, the steps and the snow."""
    import numpy as np
    from PIL import Image
    b = SPOT['lantern']; k = 2; cx, cy = mid(b)[0], b['y'] + 24; x0, y0, w, h = cx - 80, cy - 70, 160, 180; X, Y = np.meshgrid(x0 + (np.arange(w * k) + .5) / k, y0 + (np.arange(h * k) + .5) / k)
    blob = lambda x, y, rx, ry, p: np.clip(1 - np.hypot((X - x) / rx, (Y - y) / ry), 0, 1) ** p
    ease = lambda t: (lambda t: t * t * (3 - 2 * t))(np.clip(t, 0, 1)); box_ = lambda x0_, x1_, y0_, y1_, f: ease((X - x0_) / f) * ease((x1_ - X) / f) * ease((Y - y0_) / f) * ease((y1_ - Y) / f)
    fx, fy = cx, b['y'] + 21.5; rgb, al = np.zeros(X.shape + (3,)), np.zeros_like(X)
    for col, a in (((255, 176, 84), (.50 * blob(cx, cy, 52, 52, 1.5) + .24 * blob(cx, cy + 34, 76, 68, 1.3)) * (1 - .8 * box_(cx - 13, cx + 13, b['y'] - 1, b['y'] + 42, 4))),                # halo and pool
                   ((255, 150, 36), .20 * box_(cx - 12, cx + 12, b['y'] + 4, b['y'] + 41, 3)),                              # the brass takes the colour of the fire
                   ((255, 158, 40), .68 * box_(cx - 9.5, cx + 9.5, b['y'] + 12, b['y'] + 37, 3)),                           # amber glass
                   ((255, 214, 112), .90 * blob(fx, fy + 2, 9, 12, 1.0)), ((255, 250, 222), np.clip(1.7 * blob(fx, fy, 2.6, 5.2, .8), 0, 1))):      # flame
        a = np.clip(a, 0, 1); out = a + al * (1 - a); rgb = np.where(out[..., None] > 0, (np.array(col) * a[..., None] + rgb * (al * (1 - a))[..., None]) / np.maximum(out, 1e-6)[..., None], np.array(col)); al = out
    c = np.dstack([rgb, al * 255]).round().astype('uint8')
    im = Image.fromarray(c, 'RGBA'); bb = im.getchannel('A').point(lambda v: 255 if v > 2 else 0).getbbox(); os.makedirs(os.path.join(R, 'lit'), exist_ok=True); im.crop(bb).save(os.path.join(R, 'lit/lit-lantern.webp'), 'WEBP', quality=84, method=6, alpha_quality=90)
    return {'src': 'lit/lit-lantern.webp', 'rect': [round(v, 2) for v in (x0 + bb[0] / k, y0 + bb[1] / k, (bb[2] - bb[0]) / k, (bb[3] - bb[1]) / k)]}


def render(state, layer, px, samples, out, crop=None, threads=2):
    global S; S = lr.S = STATES[state]; t = time.time(); SNOW.clear(); FROST.clear(); lr.SPRIGS.clear(); lr.GLOWS.clear()
    s = lib.reset(); s.view_settings.exposure = S['expo']; s.cycles.max_bounces = 6; s.cycles.transparent_max_bounces = 24
    s.render.threads_mode = 'FIXED'; s.render.threads = threads
    s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = .012; s.cycles.sample_clamp_indirect = 6
    lr.FRONT_OBJECTS.clear(); build(); rect = crop or RECT
    if layer == 'room': bpy.data.objects.remove(bpy.data.objects['drift'])                 # the ground itself carries the drift here
    if layer == 'front': rect = crop or FRONT; bake.only_visible(lr.FRONT_OBJECTS); g = bpy.data.objects['garden']; g.visible_camera = g.is_holdout = True; g.visible_shadow = False
    bake.room_camera(rect, px); print('built', round(time.time() - t, 1), len(bpy.data.objects), flush=True)
    os.makedirs(out, exist_ok=True); bake.render(path := os.path.join(out, f'{layer}-{state}.png'), samples); fade_drift(path, rect, px) if layer == 'front' else None; print('rendered', layer, state, round(time.time() - t, 1), flush=True)


def publish(src, q=82, R=None):
    from PIL import Image
    R = R or os.path.join(HERE, 'render'); os.makedirs(R, exist_ok=True); path = os.path.join(R, 'render.json')
    im = {s: Image.open(os.path.join(src, f'room-{s}.png')).convert('RGB') for s in STATES}; px = im['on'].width / RECT[2]
    for s in STATES: lr.fade(im[s], px).save(os.path.join(R, f'room-{s}.webp'), 'WEBP', quality=q, method=6)
    fr = {s: Image.open(os.path.join(src, f'front-{s}.png')).convert('RGBA') for s in STATES}; fx = fr['on'].width / FRONT[2]
    fr = {s: fade_edge(fr[s], fx) for s in STATES}
    bb = fr['on'].getchannel('A').point(lambda a: 255 if a > 2 else 0).getbbox()
    for s in STATES: fr[s].crop(bb).save(os.path.join(R, f'front-{s}.webp'), 'WEBP', quality=q, method=6, alpha_quality=92)
    data = json.load(open(path)) if os.path.exists(path) else {}
    data.update(room={'off': 'room-off.webp', 'on': 'room-on.webp', 'rect': RECT}, edge=EDGE,
                front={'off': 'front-off.webp', 'on': 'front-on.webp', 'rect': [round(FRONT[0] + bb[0] / fx, 3), round(FRONT[1] + bb[1] / fx, 3), round((bb[2] - bb[0]) / fx, 3), round((bb[3] - bb[1]) / fx, 3)]}, lit={'lit-lantern': lit_lantern(R)}, thumb='thumb.webp')
    if not os.path.exists(os.path.join(R, 'thumb.webp')): lr.thumb(im['on'], px, R)
    bake.write_manifest(path, data); print({f: os.path.getsize(os.path.join(R, f)) for f in sorted(os.listdir(R)) if f.endswith('.webp')}, data['front'])


if __name__ == '__main__':
    a = dict(x.split('=', 1) for x in sys.argv[1:])
    if 'publish' in a: publish(a['publish'], int(a.get('q', 82)), a.get('to'))
    elif 'thumb' in a:                                                                    # thumb=<a composed 390 x 844 picture of the tidy room>
        from PIL import Image
        im = Image.open(a['thumb']).convert('RGB'); lr.thumb(im, im.width / 390, os.path.join(HERE, 'render'), (0, 0))
    else:
        render(a.get('state', 'on'), a.get('pass', 'room'), float(a.get('px', 1)), int(a.get('samples', 24)), a.get('out', '/tmp/porch'), [float(v) for v in a['crop'].split(',')] if 'crop' in a else None, int(a.get('threads', 2)))
