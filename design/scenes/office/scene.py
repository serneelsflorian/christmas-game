"""The office on a winter evening: the complete set, in two light states and two layers, from one model.

python scene.py state=on|off pass=room|front px=2.5 samples=128 out=<dir> [crop=x,y,w,h] [threads=3]     renders <dir>/<pass>-<state>.png
python scene.py publish=<dir> [q=82]     PNGs of <dir> -> render/*.webp, lit/lit-lamp, the thumb and the room's keys of render/render.json

One function per piece of furniture. Spots and cues follow render/targets.json (box('mug-fir') = its target box), so a corrected layout moves its hooks, tags,
rings and gaps along. Furniture sizes stand here; its front layer rects are the OCCLUDERS of render/gen_targets.mjs.
A number in a comment such as "ry 318" is a room coordinate. Camera, bleed, light rig and helpers are the living
room's (../living-room/scene.py, imported as lr). Kit: .claude/skills/scene-art/kit. Patterns: motifs.py, shared with the items.
"""
import importlib.util, json, math, os, random, sys, time
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, '../../../.claude/skills/scene-art/kit')]
import bpy
from mathutils import Vector
import bake, lib
import motifs as mo
from lib import CA, F, P, SA, ball, box, cyl, extr, gold, group, hexc, lathe, light, mat, tor, tube, wood, woodv, wool


def _living_room():
    old = list(sys.path); spec = importlib.util.spec_from_file_location('living_room_scene', os.path.join(HERE, '../living-room/scene.py'))
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); sys.path[:] = old; return m


lr = _living_room()
RECT, EDGE = lr.RECT, lr.EDGE
FRONT = [-122, 500, 632, 390]          # everything of the front layer lies inside
PI, V, FACING, z_at, mesh, Nodes, halo, contact, front_layer = lr.PI, lr.V, lr.FACING, lr.z_at, lr.mesh, lr.Nodes, lr.halo, lr.contact, lr.front_layer
LAYOUT = json.load(open(os.path.join(HERE, 'render/targets.json')))
SPOT = {i['id']: i['target'] for i in LAYOUT['items']}
CUE = {c['id']: c['rect'] for c in LAYOUT['cues']}

# strength of every light per state (names as in the living room, so that its helpers work)
STATES = {
    'on': dict(sun=1.75, sun_col='#FFE9CC', fill=74, fill_col='#FFC68C', amb=.34, amb_col='#EFCDB2', moon=.35, sky=.8, sill='#FFFBF2', window=6, bulbs=2.4, lamp=1.0, lantern=.95, globe=14, wash=24, screen=1.1, expo=.06),
    'off': dict(sun=.50, sun_col='#E9DDD6', fill=78, fill_col='#FFC294', amb=.42, amb_col='#C2B8B0', moon=1.0, sky=.55, sill='#CBC6C2', window=22, bulbs=0, lamp=0, lantern=.42, globe=5, wash=0, screen=.5, expo=.05),
}       # globe: the paper lamp, faintly on from the start; wash: the string lights' warm light on the wall
S = STATES['on']
OAK, OAK_D, WHITE, STEEL, BLUE, ORANGE = '#BE8A54', '#96683C', '#F8F3E8', '#8E949B', '#2C62D6', '#F26A12'
SAGE, CREAM = '#A9B7A4', '#F3E8D2'
white = lambda: mat(WHITE, .45, .03, .02)
steel = lambda: mat(STEEL, .35, .03, 0, metal=.5)
dark = lambda: mat('#34383F', .45, .04, .02)
brass = lambda: mat('#D8A23C', .3, .04, 0, metal=.8)
mid = lambda b: (b['x'] + b['width'] / 2, b['y'] + b['height'] / 2)
foot = lambda b: b['y'] + b['height']


def plane(ry, z):
    """Depth y of the point on a horizontal surface of height z that is drawn at ry."""
    return ((lib.FLOOR - ry) / 100 - z * CA) / SA


def bar(x0, x1, y0, y1, z0, z1, m, bev=.02):
    """Box from its edges: x in room units / 100, y depth (0 = wall, negative = towards the viewer), z height."""
    return box(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), (x1 - x0, y1 - y0, z1 - z0), m, bev)


def rounded(w, h, r, n=6):
    """Outline of a rounded rectangle for extr()."""
    out = []
    for X, Y, a0 in ((1, 1, 0), (-1, 1, PI / 2), (-1, -1, PI), (1, -1, 1.5 * PI)):
        for k in range(n): a = a0 + PI / 2 * k / (n - 1); out.append((X * (w / 2 - r) + r * math.cos(a), Y * (h / 2 - r) + r * math.sin(a), 1))
    return out


def pad(w, h, th, r, m, c=(0, 0, 0), rot=(0, 0, 0), soft=.46):
    """Upholstered pad with round corners and round edges, facing -y; rot (-90 degrees, 0, 0) lays it flat."""
    b = th * soft; return extr(rounded(w - 2 * b, h - 2 * b, max(.01, r - b)), th, m, c, rot, b)


def piping(w, h, r, m, c, rot=(0, 0, 0), t=.011):
    with group(c, rot): tube([(x, 0, z) for x, z, _ in rounded(w, h, r)], t, m, True)


FLAT = (-PI / 2, 0, 0)


# ---------- architecture
WIN = (.18, 1.52, z_at(312, 0), z_at(118, 0))              # x0, x1, z0, z1 of the window opening
X0, X1 = -1.7, 5.6


def architecture():
    """Warm plaster wall, below it sage boards under an oak rail (ry 392..401); light oak floor."""
    lr.slab_with_holes(-12, 16, -.4, 18, [WIN], 0, .22, mat('#E9DABF', .93, .05, .16, 26), 'wall')
    trim = white()
    bar(X0, X1, -.02, .016, z_at(68, 0), z_at(68, 0) + 2, mat('#D3C6B1', .9, .04, .08, 30), 0)
    for z, d, h in ((68, .16, .10), (75, .11, .07)): bar(X0, X1, -d, 0, z_at(z, -d) - h / 2, z_at(z, -d) + h / 2, trim, .025)
    zr = z_at(398, -.05); board = mat(SAGE, .62, .05, .08, 8, stretch=(6, 6, 1)); n = 42; w = (X1 - X0) / n
    bar(X0, X1, -.012, 0, .1, zr, mat('#7F8D7B', .9, 0, 0), 0)
    for i in range(n): bar(X0 + i * w + .004, X0 + (i + 1) * w - .004, -.035, 0, .2, zr, board, .010)
    bar(X0, X1, -.075, 0, zr - .012, zr + .05, wood(OAK), .014); bar(X0, X1, -.05, 0, zr - .045, zr - .012, wood(OAK_D), .008)
    bar(X0, X1, -.065, 0, 0, .25, trim, .02); bar(X0, X1, -.085, 0, 0, .05, trim, .015)
    rnd = random.Random(3); planks = ['#C49C70', '#BC9468', '#CAA47A', '#B78F64', '#C19A6F']
    mesh('subfloor', [(X0, 0, -.06), (X1, 0, -.06), (X1, -7.6, -.06), (X0, -7.6, -.06)], [(0, 3, 2, 1)], mat('#8A6844', .9, 0, 0))
    for r in range(15):
        x = X0 - rnd.random() * 1.5
        while x < X1: L = 2.2 + rnd.random() * 1.3; box((x + L / 2, -.25 - r * .52, -.05 + rnd.uniform(-.003, .003)), (L - .004, .511, .1), mat(rnd.choice(planks), .68, .13, .10, 4, stretch=(.8, 7, 7)), .012); x += L


def skyline():
    """Evening town: three hazy rows of houses with different roofs, snow on them, warm windows of uneven brightness.
    Emission only, behind the glass; soft tones, so that it stays behind the room."""
    x0, x1, z0, z1 = WIN; cx = (x0 + x1) / 2; on = S['sky']; rnd = random.Random(31)
    def grad(name, stops, za, zb, k=1.0):
        n = Nodes(name); z = n.add('SeparateXYZ', n.add('NewGeometry').outputs['Position']).outputs[2]; q = n.math('DIVIDE', n.math('SUBTRACT', z, za), zb - za)
        noise = n.add('TexNoise', None, None, 5.0, 3.0).outputs[0]; c = n.mix(n.math('MULTIPLY', noise, .22), n.ramp(q, stops), hexc('#D9CFE0'))
        return n.done(n.add('Emission', c, k * on).outputs[0])
    mesh('sky', [(cx - 2, 2.6, 1), (cx + 2, 2.6, 1), (cx + 2, 2.6, 6), (cx - 2, 2.6, 6)], [(0, 1, 2, 3)], grad('sky', ((0, '#F0C3A0'), (.25, '#D3AEBB'), (.5, '#8C93BF'), (1, '#3E5488')), z_at(290, 2.6), z_at(110, 2.6)))
    em = lambda h, k=1.0: mat(h, .9, 0, 0, emit=k * on); snow, shade = em('#E9EEF9', .95), em('#B9C5E0', .9)
    glows = [em('#FFD79A', 1.35), em('#FFC477', 1.2), em('#FFE7BE', 1.25), em('#F2A860', 1.0)]
    rows = ((2.2, ((0, '#B3A0B8'), (1, '#6F75A4')), 236, 186, .17, .26, 0), (1.6, ((0, '#8F90B2'), (1, '#666F9C')), 262, 212, .24, .32, .34), (1.0, ((0, '#646C92'), (1, '#444E78')), 300, 252, .30, .42, .52))
    for y, stops, lo, hi, wa, wb, lit in rows:
        m = grad('row', stops, z_at(lo + 60, y), z_at(hi - 10, y), .95); x = x0 - .45; dark_ = em(stops[0][1], .82); cap = snow
        while x < x1 + .4:
            w = rnd.uniform(wa, wb); t = z_at(rnd.uniform(hi, lo), y); a, b = x, x + w; kind = rnd.choice(('flat', 'gable', 'gable', 'step', 'mansard')); c = (a + b) / 2
            bar(a, b, y, y + .05, 1.0, t, m, 0)
            if kind == 'gable':
                h = w * rnd.uniform(.42, .62); extr([(a, t - .01, 1), (b, t - .01, 1), (c, t + h, 1)], .04, m, (0, y + .025, 0), bev=.002)
                for s_ in (-1, 1) if lit else (): tube([(c + s_ * w * .55, y - .02, t - .012), (c, y - .02, t + h + .012)], .015, cap if s_ < 0 else shade)
            elif kind == 'step':
                bar(c - w * .26, c + w * .26, y, y + .05, t, t + .13, m, 0)
                for q, e, zz in ((c - w * .27, c + w * .27, t + .13), (a - .008, c - w * .26, t), (c + w * .26, b + .008, t)) if lit else (): bar(q, e, y - .02, y + .04, zz, zz + .022, cap, .010)
            elif kind == 'mansard':
                extr([(a, t, 1), (b, t, 1), (b - w * .18, t + .13, 1), (a + w * .18, t + .13, 1)], .04, dark_, (0, y + .025, 0), bev=.002)
                if lit: bar(a + w * .16, b - w * .16, y - .02, y + .04, t + .125, t + .148, cap, .010)
            elif lit:
                bar(a - .008, b + .008, y - .02, y + .04, t, t + .022, cap, .010)
                if y < 2: q = rnd.uniform(a + .07, b - .07); bar(q - .03, q + .03, y, y + .04, t, t + .11, m, .004); bar(q - .036, q + .036, y - .02, y + .03, t + .11, t + .13, snow, .009)
            if lit:
                nx = max(2, round(w / .105)); q = t - .085; ww, wh = .019, .030
                while q > z_at(330, y):
                    for i in range(nx):
                        X = a + (i + .5) * (b - a) / nx
                        bar(X - ww, X + ww, y - .010, y, q - wh, q + wh, rnd.choice(glows) if rnd.random() < lit else dark_, .004)
                    q -= .118
            x += w
    ball((cx - .3, .7, z_at(345, .7)), 1.0, snow, (1.2, .1, .34)); ball((cx + .7, .6, z_at(350, .6)), 1.0, shade, (1.1, .1, .34))
    for i in range(46): ball((rnd.uniform(x0, x1), .35, z_at(rnd.uniform(122, 300), .35)), rnd.choice((.007, .010, .015)), em('#FFFFFF', 1.0))


def window():
    """Big window with a deep white sill (front edge ry 340) and a plain round paper lamp hanging in it."""
    x0, x1, z0, z1 = WIN; cx = (x0 + x1) / 2; w = white(); skyline()
    for x in (x0, x1): bar(x - .05, x + .05, -.05, .06, z0 - .02, z1 + .05, w)
    bar(x0 - .05, x1 + .05, -.06, .06, z1 - .02, z1 + .07, w)
    bar(cx - .02, cx + .02, .04, .10, z0, z1, w, .01); zb = z0 + (z1 - z0) * .62; bar(x0, x1, .04, .10, zb - .018, zb + .018, w, .01)
    for x in (x0 + .02, x1 - .02): bar(x - .025, x + .025, .03, .11, z0, z1, w, .01)
    linen = mat('#E9DDC6', .95, .06, .35, 60); zt = z1 - .055                               # rolled linen blind
    cyl((cx, -.02, zt), .062, x1 - x0 - .02, linen, (0, PI / 2, 0), .012); bar(x0 + .03, x1 - .03, .0, .02, zt - .13, zt, linen, .004); bar(x0 + .03, x1 - .03, -.012, .028, zt - .15, zt - .12, wood(OAK), .010)
    zs = sill_z(); bar(x0 - .10, x1 + .11, -.50, .05, zs - .08, zs, mat(S['sill'], .5, .03, .03), .028); bar(x0 - .02, x1 + .02, -.16, 0, zs - .17, zs - .08, w, .02)
    x, _ = mid(SPOT['cactus']); y = plane(foot(SPOT['cactus']) - 4, zs)          # saucer: the cactus's spot
    contact(x / 100, y, .23, .17, zs + .002, .4); lathe((x / 100, y, zs), [(0, .008), (.10, .008), (.165, .035), (.172, .04), (.165, .045), (.10, .022), (0, .02)], mat(ORANGE, .35, .04, 0))
    c = P(128, 180, -.14); R = .165; tube([P(128, 116, -.14), c], .006, w)                    # round paper lamp on a cord, ribbed
    n = Nodes('paper'); f = n.add('LayerWeight', .35).outputs['Facing']; warm = n.mix(f, hexc('#FFE6B8'), hexc('#F2A95A'))
    paper = n.done(n.add('AddShader', n.principled(hexc('#F6E8CC'), .85), n.add('Emission', warm, S['lantern']).outputs[0]).outputs[0]) if S['lantern'] else mat('#F1E4CA', .85, .05, .06)
    N = 48; prof = [(R * math.sin(PI * i / N) * (1 + .018 * abs(math.sin(PI * i / N * 9))) + .012, -R * .94 * math.cos(PI * i / N)) for i in range(N + 1)]; lathe(c, prof, paper)
    for z in (-1, 1): cyl(c + V((0, 0, z * R * .93)), .05, .014, wood(OAK_D), bev=.003)
    if S['lantern']: halo(c, .62, '#FFB45A', .45 * S['lantern'], .2); light('POINT', c + V((0, -.36, -.05)), S['globe'], '#FFB866', .15)


sill_z = lambda: z_at(330, -.27)       # cactus stands at ry 330


def string_lights():
    """Warm bulbs on a dark cord along the top of the wall, with a small plain sprig of green where it is pinned up."""
    rnd = random.Random(11); y = -.14; line = [P(q * 5, 84 + 21 * abs(math.sin((q * .05 - .15) * PI / 1.10)) ** 1.15, y) for q in range(-34, 116)]
    tube(line, .009, mat('#3E4038', .6, 0, 0))
    for p in lr.along(line, .205): lr.bulb(p + V((0, -.02, -.062)), r=.040)
    for k in range(-1, 6):
        p = P(15 + 110 * k, 84, y); ball(p + V((0, -.02, .012)), .020, brass())
        for i in range(9): a = rnd.uniform(-.5, .5) + (PI if i % 2 else 0); lr.put_sprig(rnd, p + V((0, .02, 0)), (math.cos(a), -.35, .5 * math.sin(a) - .28), rnd.uniform(.13, .19), 'fine', 1.1)


# ---------- desk, chair, umbrella stand (left)
DESK_Z, DESK_D = 1.08, 1.14            # top at ry 466 (wall) to 523 (front edge)


def desk():
    """Oak desk, runs off the left edge; monitor and the bare spots of lamp, keyboard, mouse and headphones."""
    x0, x1 = -.62, 1.70; z, d = DESK_Z, DESK_D
    bar(x0, x1, -d, -.05, z - .07, z, wood(OAK), .026); bar(x0 + .04, x1 - .04, -d + .05, -.1, z - .17, z - .07, wood(OAK_D), .012)
    for a, b in ((.24, .92),): bar(a, b, -d + .035, -d + .06, z - .16, z - .08, wood(OAK), .010); ball(((a + b) / 2, -d + .02, z - .12), .02, brass())
    for x in (x0 + .12, x1 - .12):
        for y in (-d + .12, -.14): bar(x - .04, x + .04, y - .04, y + .04, 0, z - .07, white(), .014); contact(x, y, .11, .09, k=.5)
        bar(x - .035, x + .035, -d + .12, -.14, .10, .16, white(), .012)
    monitor(.86, -.30, z)
    r = CUE['desk-mat']; ya, yb = plane(r[1] + r[3] - 1, z), plane(r[1] + 2, z)            # desk mat: the keyboard's spot
    bar(r[0] / 100, (r[0] + r[2]) / 100, ya, yb, z, z + .014, wool('#6B7280'), .006); rim = mat('#F4E8CF', .85, 0, 0)
    for a, b, u, v in ((0, 0, 1, .02), (0, 1, 1, .02), (0, 0, .02, 1), (1, 0, .02, 1)):      # stitched cream rim
        X, Y = r[0] / 100 + .004 + a * (r[2] / 100 - .024), ya + .006 + b * (yb - ya - .036); bar(X, X + (r[2] / 100 - .008 if u == 1 else .016), Y, Y + (yb - ya - .012 if v == 1 else .024), z + .008, z + .020, rim, .003)
    r = CUE['mouse-pad']; cyl(((r[0] + r[2] / 2) / 100, plane(r[1] + r[3] / 2, z), z + .008), r[2] / 200, .016, wool(ORANGE), bev=.004); m = V(((r[0] + r[2] / 2) / 100, plane(r[1] + r[3] / 2, z), z + .018))
    tor(m, r[2] / 200 - .010, .0085, rim); oval = [(.046 * math.cos(PI * i / 12), .120 * math.sin(PI * i / 12), 0) for i in range(24)]      # outline of a mouse: says what belongs here
    tube([m + V(q) for q in oval], .006, rim, True); tube([m + V((0, .120, 0)), m + V((0, .02, 0))], .005, rim); tube([m + V((-.044, .02, 0)), m + V((.044, .02, 0))], .005, rim)
    r = CUE['lamp-ring']; c = V(((r[0] + r[2] / 2) / 100, plane(r[1] + r[3] / 2, z), z))     # ring and cable: the lamp's spot
    cyl(c + V((0, 0, .005)), .15, .01, mat('#EBD3AC', .6, 0, 0), bev=0); tor(c + V((0, 0, .01)), .15, .012, mat(ORANGE, .5)); tube([(c.x + .02, c.y + .15, c.z + .010), (c.x + .05, c.y * .5 - .03, c.z + .010), (c.x + .02, -.06, c.z + .010)], .009, mat('#5B4A3C', .7, 0, 0))
    b = SPOT['headphones']; x = mid(b)[0] / 100; y = plane(foot(b) + 10, z); top = z_at(b['y'] + 7, y)     # bare stand, foot ry 488
    k = wood('#7A4F2C'); contact(x, y, .17, .15, z + .002, .45); cyl((x, y, z + .018), .115, .036, k, bev=.014); cyl((x, y, (z + top) / 2), .020, top - z, k, bev=0); tube([(x - .10, y, top - .035), (x - .05, y, top - .006), (x, y, top), (x + .05, y, top - .006), (x + .10, y, top - .035)], .028, k)


def monitor(x, y, z):
    """Slim monitor; the picture is a snowy evening without any motif of a thing."""
    k = dark(); w, h = .80, .50; cz = z + .47
    contact(x, y, .24, .18, z + .002, .45); extr(rounded(.32, .22, .05), .022, steel(), (x, y, z + .012), FLAT, .008); bar(x - .03, x + .03, y + .02, y + .05, z, cz, steel(), .01)
    box((x, y, cz), (w, .035, h), k, .014); n = Nodes('screen'); q = n.add('SeparateXYZ', n.add('TexCoord').outputs['Generated']); X, Z = q.outputs[0], q.outputs[2]
    hill = n.math('ADD', .30, n.math('MULTIPLY', n.math('SINE', n.math('MULTIPLY', X, 7.0)), .09)); snow = n.math('LESS_THAN', Z, hill)
    hill2 = n.math('ADD', .50, n.math('MULTIPLY', n.math('SINE', n.math('ADD', n.math('MULTIPLY', X, 5.0), 2.2)), .10)); far = n.math('LESS_THAN', Z, hill2)
    c = n.mix(snow, n.mix(far, n.ramp(Z, ((.4, '#6FA0FF'), (1, '#1746B8'))), hexc('#9DBBF5')), hexc('#EAF1FF'))
    o = box((x, y - .019, cz), (w - .05, .004, h - .05), n.done(n.add('Emission', c, S['screen']).outputs[0]), 0)
    if S['screen'] > 1: light('AREA', (x, y - .15, cz), 3, '#A8C6FF', .6, (x, y - 1, z))


def chair():
    """Office chair, turned a little; the seat is free. Back ry 522..570, seat ry 580..618, star foot down to ry 668."""
    felt, seam, k = mat(ORANGE, .95, .11, .75, 60, sheen=.12), mat('#C9540C', .95, .1, .4, 60), mat('#30343B', .42, .04, .02); x, y = 1.07, -1.98
    with group((x, y, 0), (0, 0, -.14)):
        for i in range(5):
            a = PI / 2 + .35 + i * 2 * PI / 5; e = V((.36 * math.cos(a), .27 * math.sin(a), .10)); tube([(0, 0, .165), e * .6 + V((0, 0, .06)), e], .030, k); cyl(e + V((0, 0, -.045)), .048, .05, mat('#1F2227', .5, 0, 0), (PI / 2, 0, a), .012)
        cyl((0, 0, .17), .06, .10, k, bev=.02); cyl((0, 0, .38), .032, .50, steel()); cyl((0, 0, .32), .045, .22, k, bev=.01); box((0, 0, .60), (.34, .30, .06), k, .025)
        pad(.84, .62, .17, .17, felt, (0, .0, .70), FLAT); piping(.80, .58, .15, seam, (0, 0, .705), FLAT, .010)
        tube([(0, .24, .62), (0, .38, .70), (0, .39, 1.0)], .034, k)
        pad(.74, .52, .15, .15, felt, (0, .31, 1.12), (-.10, 0, 0)); piping(.70, .48, .13, seam, (0, .245, 1.125), (-.10, 0, 0), .009)
        for s in (-1, 1): tube([(s * .30, .10, .60), (s * .45, .10, .64), (s * .46, .06, .92)], .022, k); pad(.085, .34, .05, .04, k, (s * .46, .0, .94), FLAT)


def umbrella_stand(front):
    """Open square stand of thin black metal with an oak foot, in front of the desk's left end: rim ry 598..612, foot ry 646.
    front: the bars on the viewer's side, drawn over the umbrella (its target lies on layer back)."""
    r = CUE['umbrella-stand']; x = (r[0] + r[2] / 2) / 100; H, R, D = .50, .14, .13; y = plane(604, H); k = mat('#3A3F47', .4, .03, 0, metal=.3)
    ys = y - D if front else y + D
    tube([(x - R, ys, H), (x + R, ys, H)], .017, k)
    for i in (-1, 1): tube([(x + i * R, ys, .04), (x + i * R, ys, H)], .015, k)
    if front:
        bar(x - R - .03, x + R + .03, ys - .03, ys, 0, .07, wood(OAK_D), .012)
        with group((x, ys - .02, .28), FACING):                                             # plate with an open umbrella: says what belongs here
            box((0, .01, 0), (.25, .03, .25), mat('#1F8E86', .5, .03, 0), .012); c = mo.paint(mo.CREAM)
            extr([(-.095, 0, 1), (-.07, .055), (0, .09), (.07, .055), (.095, 0, 1), (.048, .018), (0, 0, 1), (-.048, .018)], .014, c, (0, -.01, 0), bev=.002); tube([(0, -.012, .0), (0, -.012, -.07), (.02, -.012, -.09), (.042, -.012, -.07)], .011, c)
    else:
        bar(x - R - .03, x + R + .03, y - D, y + D + .03, 0, .05, wood(OAK_D), .012)
        for i in (-1, 1): tube([(x + i * R, y - D, H), (x + i * R, y + D, H)], .017, k)


# ---------- clock, calendar, coffee corner (middle)
def nail_and_patch():
    """Where the clock and the calendar hung: paler paint with a soft dusty edge, and a nail."""
    pale, edge = mat('#FBF5EA', .9, 0, 0), mat('#CDBB9F', .9, 0, 0)
    c = P(*mid(SPOT['wall-clock']), 0); R = SPOT['wall-clock']['width'] / 200
    for y, r, m in ((-.003, R - .012, edge), (-.007, R - .028, pale)): mesh('patch', [(c.x + r * math.cos(PI * i / 24), y, c.z + r / CA * math.sin(PI * i / 24)) for i in range(48)], [tuple(range(48))], m, False)
    b = SPOT['calendar']; x, X = b['x'] / 100 + .015, (b['x'] + b['width']) / 100 - .015
    for y, k, d in ((-.003, edge, 0), (-.007, pale, .018)): z0, z1 = z_at(foot(b) - 1, 0) + d, z_at(b['y'] + 1, 0) - d; mesh('patch', [(x + d, y, z0), (X - d, y, z0), (X - d, y, z1), (x + d, y, z1)], [(0, 1, 2, 3)], k, False)
    for n in (P(mid(SPOT['wall-clock'])[0], SPOT['wall-clock']['y'] + 12, -.03), P(mid(b)[0], b['y'] + 10, -.03)): cyl(n, .014, .06, brass(), (PI / 2, 0, 0), 0); ball(n + V((0, -.03, 0)), .026, brass(), (1, .5, 1))


COUNTER = (1.74, 2.88, .62, 1.17)      # x0, x1, depth, height: top ry 459 (wall) to 490, foot ry 591


def coffee_counter():
    """Oak cabinet with two blue doors, cream worktop with a rounded edge."""
    x0, x1, d, z = COUNTER
    bar(x0, x1, -d + .02, -.04, .09, z - .06, wood(OAK), .018); bar(x0 - .03, x1 + .03, -d - .04, -.04, z - .06, z, mat('#F6EFE1', .35, .04, .03, 20), .026); bar(x0 + .04, x1 - .04, -d + .08, -.05, 0, .10, mat('#4A3A2C', .8, 0, 0), 0)
    contact((x0 + x1) / 2, -d / 2 - .02, .74, .44, k=.55); cx = (x0 + x1) / 2; b = mat('#6A80AA', .55, .07, .05, 18)
    for s in (-1, 1):
        a, c = sorted((cx + s * .008, cx + s * ((x1 - x0) / 2 - .035))); zt, zb = z - .09, .125; m = (a + c) / 2
        bar(a, c, -d - .005, -d + .03, zb, zt, b, .010)                                         # framed door: panel, rails and stiles
        for q in (a + .035, c - .035): bar(q - .035, q + .035, -d - .028, -d, zb, zt, b, .012)
        for q in (zb + .035, zt - .035): bar(a + .06, c - .06, -d - .028, -d, q - .035, q + .035, b, .012)
        h = cx + s * .043; tube([(h, -d - .02, .84), (h, -d - .06, .83), (h, -d - .06, .66), (h, -d - .02, .65)], .011, brass())


def coffee_machine():
    """Filter machine in cream enamel with a brushed steel back and a dark drip area; column with the water tank on the right."""
    b = SPOT['coffee-jug']; x = mid(b)[0] / 100; z = COUNTER[3]; y = plane(foot(b) - 5, z + .05); en, st, k = mat(CREAM, .25, .04, .02), mat('#B9BCBE', .32, .06, .06, 6, metal=.65, stretch=(1, 1, 30)), mat('#33363B', .45, .04, 0)
    x0, x1 = x - .23, x + .43; yb = -.08; xs = x0 + .44
    contact((x0 + x1) / 2, y + .1, .44, .34, z + .002, .5)
    bar(x0, x1, y - .20, yb, z, z + .05, en, .022); bar(x0 + .035, xs - .02, y - .17, yb - .05, z + .03, z + .056, k, .012)
    cyl((x, y, z + .06), .165, .014, mat('#E8662E', .4, 0, 0, emit=.35 if S['lamp'] else .12), bev=.004); cyl((x, y, z + .064), .142, .016, mat('#2A2C31', .28), bev=.004)
    bar(x0 + .02, xs, yb - .05, yb, z + .04, z + .64, st, .008); bar(xs - .02, x1, y - .08, yb, z + .02, z + .80, en, .045)
    glass = mat('#A9C9DE', .12, .02, 0); bar(xs + .04, x1 - .055, y - .088, y - .06, z + .24, z + .62, glass, .012); bar(xs + .045, x1 - .06, y - .093, y - .07, z + .245, z + .45, mat('#6E9FC4', .15, 0, 0), .010)
    bar(x0, x1, y - .16, yb, z + .62, z + .80, en, .05); bar(x0 + .025, x1 - .025, y - .164, y - .14, z + .637, z + .652, st, .004)
    lathe((x, y, z + .545), [(0, 0), (.045, 0), (.11, .08), (0, .08)], k)
    for i, c in enumerate(('#FFB03A', '#B9BCBE')): cyl((x1 - .20 + i * .09, y - .162, z + .725), .022, .02, mat(c, .35, 0, 0, emit=(2.0 if S['lamp'] else .7) if i == 0 else 0), (PI / 2, 0, 0), .004)


def mug_rail():
    """Oak board with a tag per mug, and right under it a slim oak ledge that the mugs stand on (their feet at ry 376)."""
    tags = [CUE[f'tag-mug-{k}'] for k in ('flake', 'fir', 'waves')]; x0, x1 = tags[0][0] / 100 - .09, (tags[2][0] + 22) / 100 + .09; ry = tags[0][1] + 11
    bar(x0, x1, -.07, 0, z_at(ry + 14, -.07), z_at(ry - 13, -.07), wood(OAK), .02)
    for k, r in zip(('flake', 'fir', 'waves'), tags): cue_tag(k, r, -.10)
    b, e = SPOT['mug-flake'], SPOT['mug-waves']; z = z_at(foot(b) - 3, -.12); bar(b['x'] / 100 - .05, (e['x'] + e['width']) / 100 + .03, -.24, 0, z - .045, z, wood(OAK), .014)


def cue_tag(kind, r, y):
    with group(P(r[0] + r[2] / 2, r[1] + r[3] / 2, y), FACING): mo.tag(kind, r[2] / 100, r[3] / 100)


# ---------- shelf with binders and pegs, copier (right)
SHELF_X, SHELF_D = (2.50, 3.86), .36


def binder_shelf():
    """Open oak box on the wall for the binders; its front board carries the tags and pegs of the woolly hats."""
    x0, x1 = SHELF_X; d = SHELF_D; zb = z_at(foot(SPOT['binder-dots']), -.30); zt = zb + .78; oak = wood(OAK)
    bar(x0, x1, -.04, 0, zb, zt, woodv('#8F6A44'), 0)
    bar(x0 - .05, x1 + .03, -d - .02, 0, zt, zt + .06, oak, .022); bar(x0 - .03, x1 + .03, -d, 0, zb - .06, zb, oak, .018)
    for x in (x0, x1): bar(x - .03, x + .03, -d + .01, 0, zb, zt, woodv(OAK), .015)
    for k in ('dots', 'slash', 'checks'): cue_tag(k, CUE[f'tag-binder-{k}'], -.10)
    gaps = [(SPOT[f'binder-{k}']['x'] / 100, SPOT[f'binder-{k}']['x'] / 100 + .26) for k in ('dots', 'slash', 'checks')]
    for (a, b), col, h in zip([(gaps[0][1], gaps[1][0]), (gaps[1][1], gaps[2][0])], ('#D9C3A0', '#F2EEE6'), (.52, .50)):       # plain box files between the gaps
        bar(a + .012, b - .012, -.32, -.05, zb, zb + h, mat(col, .75, .06, .1), .014); cyl(((a + b) / 2, -.325, zb + .12), .036, .012, brass(), (PI / 2, 0, 0), .003); cyl(((a + b) / 2, -.329, zb + .12), .022, .012, mat('#6B5A44', .8), (PI / 2, 0, 0), 0)
        bar((a + b) / 2 - .06, (a + b) / 2 + .06, -.328, -.31, zb + .27, zb + .42, mat('#FFFBF2', .7, .03, .04), .004)
    for a, b in gaps: contact((a + b) / 2, -.24, .17, .16, zb + .003, .6)
    tags = [CUE[f'tag-hat-{k}'] for k in ('bands', 'hearts', 'diamonds')]; ry = tags[0][1] + 11; y = -d + .02
    bar(x0 - .03, x1 + .03, y - .04, y, z_at(ry + 14, y), z_at(ry - 13, y), wood(OAK), .018)
    for k, r in zip(('bands', 'hearts', 'diamonds'), tags):
        cue_tag(k, r, y - .07); p = V((r[0] / 100 + .12, y - .04, z_at(ry + 18, y - .04))); cyl(p + V((0, -.05, 0)), .022, .12, wood(OAK_D), (PI / 2, 0, 0), .006); ball(p + V((0, -.12, 0)), .036, wood(OAK_D), (1, .6, 1))


def dartboard():
    """Dartboard with three darts in it, on the empty wall above the copier: rx 310..360, ry 326..378. Decoration, complete as it is."""
    c = P(335, 352, -.02); R = .25; k = 1 / CA; black, cream, green, red = (mat(h, .85, .06, .12, 40) for h in ('#34363A', '#EBDDBF', '#5F8570', '#B9573C'))
    with group(c) as g:
        cyl((0, .0, 0), R, .07, mat('#26282C', .6, .03, 0), (PI / 2, 0, 0), .014)
        def ring(r0, r1, cols, y):
            for i in range(20):
                a0 = 2 * PI * (i - .5) / 20; q = [(r * math.sin(a), y, r * math.cos(a)) for r, seq in ((r0, range(5)), (r1, range(4, -1, -1))) for a in [a0 + 2 * PI / 20 * j / 4 for j in seq]]
                mesh('wedge', q, [tuple(range(len(q)))], cols[i % 2], False)
        for r0, r1, cols in ((.032, .108, (black, cream)), (.108, .126, (red, green)), (.126, .188, (black, cream)), (.188, .206, (red, green))): ring(r0, r1, cols, -.0365)
        wire = mat('#B9BEC4', .35, 0, 0, metal=.6)
        for r in (.032, .108, .126, .188, .206): tor((0, -.037, 0), r, .0022, wire, (PI / 2, 0, 0))
        tor((0, -.03, 0), R - .012, .012, mat('#1F2125', .5, .02, 0), (PI / 2, 0, 0))
        cyl((0, -.036, 0), .031, .008, green, (PI / 2, 0, 0), 0); cyl((0, -.039, 0), .015, .008, red, (PI / 2, 0, 0), 0)
    g.scale = (1, 1, k)
    for x, z, t, col in ((.012, .012, .10, '#EFE6D2'), (-.085, .105, -.12, '#5A5D63'), (.115, -.045, .16, '#EFE6D2')):     # darts: tip, brass barrel, flight
        p = c + V((x, -.04, z * k)); d = V((t, -1, .12)).normalized(); tube([p, p + d * .06], .006, wire); tube([p + d * .05, p + d * .15], .016, brass()); tube([p + d * .14, p + d * .22], .007, dark())
        e = d.to_track_quat('Z', 'Y').to_euler()
        for a in (.4, .4 + PI / 2):
            with group(p + d * .25, e): box((0, 0, 0), (.115, .006, .10), mat(col, .5, .03, 0), .0015, (0, 0, a))


COPIER = (2.97, 3.85, .86, 1.50)       # x0, x1, depth, height: top ry 430 (wall) to 473, foot ry 603


def printed_sheet(c, rot, chart):
    """A printed page: grey lines and a small orange and blue chart, nothing to read. Its foot points at the viewer."""
    ink, o, b = mat('#A9B0BA', .9, 0, 0), mat(ORANGE, .8, 0, 0), mat(BLUE, .8, 0, 0)
    with group(c, rot):
        box((0, 0, 0), (.34, .46, .006), mat('#F0F6FF', .85, 0, 0, emit=.10), .002)
        put = lambda x, y, w, h, m: box((x, y, .0045), (w, h, .003), m, 0)
        for i, w in enumerate((.24, .20, .24)): put(-.13 + w / 2, .16 - .045 * i, w, .016, ink)
        for i, h in enumerate((.08, .13, .10, .17) if chart else (.15, .09, .13, .06)): put(-.105 + .07 * i, -.18 + h / 2, .045, h, (o, b)[i % 2])


def copier():
    """Modern office copier in three clear parts. On top a flat scanner lid with a document feeder: housing at the left, tilted tray with
    white sheets at the right. Under it a light, C-shaped output space, open to the front and the left, with printed sheets sticking out.
    Below it the body with shallow paper drawers; the bottom one is open and empty (the paper's spot). Touch screen and green button front right."""
    x0, x1, d, h = COPIER; cx = (x0 + x1) / 2; f = -d; r = CUE['paper-drawer']
    w = mat('#D3E6FF', .38, .02, 0); g = mat('#C3CDDA', .45, .02, 0); k = mat('#3C424C', .45, .02, 0); seam = mat('#59616D', .6, 0, 0); paper = mat('#F0F6FF', .85, 0, 0, emit=.06)
    zd = z_at(r[1] + r[3] - 1, -d - .46)                                                   # upper edge of the open drawer's front (ry 577)
    zl, zh = .985, 1.295                                                                   # output space: floor (front edge ry 518) and ceiling (ry 491)
    contact(cx, f / 2 - .06, .60, .56, k=.6)
    for x in (x0 + .10, x1 - .10): cyl((x, f + .10, .03), .035, .05, k, (0, PI / 2, 0), .01)
    # body: shell, two shallow closed drawers, the opening of the third one
    zb = zd + .165; bar(x0 + .02, x1 - .02, f + .03, -.05, .05, zl - .03, mat('#7E8A99', .6, 0, 0), 0)
    for a, b in ((x0, x0 + .035), (x1 - .035, x1)): bar(a, b, f, -.05, .055, zl - .02, w, .010)
    bar(x0 + .042, x1 - .042, f - .006, f + .04, .06, zd - .245, w, .008)
    dh = (zl - .035 - zb) / 2
    for i in range(2): z = zb + i * dh; bar(x0 + .042, x1 - .042, f - .010, f + .04, z + .005, z + dh - .005, w, .010); bar(cx - .13, cx + .13, f - .014, f, z + dh - .042, z + dh - .022, k, .004)
    # output space: light floor, back and column at the right; nothing at the left
    lit = mat('#AFC0D6', .6, .01, 0, emit=.10)
    bar(x0, x1, f - .012, -.05, zl - .035, zl, w, .014); bar(x0 + .03, x1 - .16, f + .03, -.10, zl, zl + .004, lit, 0); bar(x0 + .03, x1, -.20, -.05, zl, zh, lit, 0); bar(x1 - .15, x1, f, -.05, zl - .01, zh + .02, w, .014)
    extr(rounded(.60, .52, .05), .022, g, (x0 + .36, f + .30, zl + .055), (-PI / 2 + .10, 0, 0), .008)
    printed_sheet((x0 + .44, f + .13, zl + .090), (.12, 0, -.10), False); printed_sheet((x0 + .26, f + .06, zl + .105), (.15, 0, .07), True)
    # scanner: head with the dark band, thin seam, flat lid
    bar(x0, x1, f - .012, -.05, zh, h - .058, w, .018); bar(x0 + .03, x1 - .03, f - .018, f, zh + .040, zh + .108, k, .006)
    bar(x0 + .012, x1 - .012, f + .004, -.06, h - .060, h - .044, seam, 0); bar(x0, x1, f - .016, -.05, h - .046, h, w, .016)
    # document feeder: housing left, tilted tray right, two sheets going in
    bar(x0 + .02, x0 + .33, -.47, -.07, h, h + .15, w, .035); bar(x0 + .05, x0 + .30, -.474, -.46, h + .035, h + .047, seam, 0)
    bar(x0 + .30, x1 - .03, -.47, -.07, h, h + .035, w, .012); bar(x0 + .325, x0 + .334, -.42, -.12, h + .05, h + .11, k, 0)
    with group(V((x0 + .33, -.27, h + .060)), (0, -.36, 0)):
        bar(.0, .53, -.19, .19, -.012, .010, g, .008)
        for y in (-.175, .175): bar(.06, .40, y - .010, y + .010, .008, .040, w, .005)
        box((.29, -.004, .018), (.56, .30, .006), paper, .002); box((.33, .006, .028), (.56, .30, .006), paper, .002, (0, 0, .05))
    # the open drawer: grey floor, blue guides, slim front
    a, b = r[0] / 100, (r[0] + r[2]) / 100; y0 = f - .46; zf = zd - .05; side = mat('#C4CAD0', .5, .02, 0)
    bar(a, b, y0, f + .1, zd - .20, zf, mat('#A3AAB3', .6, .02, 0), 0)
    for x in (a, b): bar(x - .012, x + .012, y0, f + .1, zd - .20, zd - .004, side, .004)
    bar(x0 + .042, x1 - .042, y0 - .04, y0, zd - .235, zd + .006, w, .010); bar(cx - .13, cx + .13, y0 - .046, y0 - .03, zd - .055, zd - .035, k, .004)
    for x in (a + .055, b - .055): bar(x - .012, x + .012, y0 + .08, f, zf, zf + .035, mat(BLUE, .5), .005)
    contact(cx, y0 + .2, .44, .30, k=.35)
    # green start button on the band, touch screen on a short arm
    p = V((x1 - .405, f - .018, zh + .074)); cyl(p, .046, .016, w, (PI / 2, 0, 0), .005); cyl(p + V((0, -.012, 0)), .034, .018, mat('#1FA65A', .35, 0, 0, emit=.35), (PI / 2, 0, 0), .006)
    c = V((x1 - .165, f - .13, h - .035)); tube([(c.x, f + .02, zh + .07), (c.x, f - .06, zh + .07), c + V((0, .03, -.02))], .026, g)
    with group(c, (-.62, 0, 0)):
        extr(rounded(.33, .235, .028), .026, k, (0, 0, 0), bev=.007); n = Nodes('panel'); q = n.add('SeparateXYZ', n.add('TexCoord').outputs['Generated'])
        box((0, -.0145, 0), (.297, .004, .202), n.done(n.add('Emission', n.ramp(q.outputs[2], ((0, '#3D7BFF'), (1, '#A6D2FF'))), 1.0 if S['lamp'] else .75).outputs[0]), 0)
        for i in range(3): extr(rounded(.060, .060, .014), .006, mat(('#FFFFFF', '#FFB27C', '#FFFFFF')[i], .5, 0, 0, emit=.85), (-.09 + .09 * i, -.018, .022), bev=.001)
        extr(rounded(.21, .022, .010), .006, mat('#FFFFFF', .5, 0, 0, emit=.6), (0, -.018, -.055), bev=.001)
    halo(c + V((0, -.05, 0)), .34, '#7FB2FF', .16 if S['lamp'] else .12, .05)


# ---------- floor: rug, the present's stand, bin, drawer unit
def rug():
    """Big, quiet braided wool rug, as in the living room: cream with a blue-grey edge."""
    c = F(196, 742); A, B, n = 1.72, 1.16, 20; step = A / n; knit = lambda h: mat(h, .95, .12, .9, 34, sheen=.35)
    ring = {0: '#7D93B0', 1: '#7D93B0', 2: '#EFE4CC', 3: '#A9B7C6', 4: '#EFE4CC'}
    cyl((c.x, c.y, .008), 1, .016, knit('#DDD0B6'), bev=0).scale = (A - step, B - step, 1)
    for i in range(n): t = A - step * (i + .5); lr.braid(c.x, c.y, t, max(.02, t - (A - B) * (t / A)), step * .56, knit(ring.get(i, '#EADDC4' if i % 2 else '#E4D6BA')), .02)


def plinth():
    """Low round oak stand with a felt top: the big present's place."""
    r = CUE['plinth']; x = (r[0] + r[2] / 2) / 100; z = .10; R = r[2] / 200; y = plane(r[1] + 24, z); contact(x, y - .02, R + .16, R + .15, k=.55)
    lathe((x, y, 0), [(0, 0), (R - .05, 0), (R - .02, .015), (R, .04), (R, .075), (R - .02, .097), (R - .045, z), (0, z)], wood(OAK_D)); cyl((x, y, z + .004), R - .075, .014, wool('#F1E7D2'), bev=.005)
    tor((x, y, z + .006), R - .07, .009, brass())
    g = gold(); f = y - R - .012; ball((x, f - .012, .062), .030, g, (1, .7, .9))                # a small bow on the rim: here stands the present
    for k in (-1, 1): tube([(x + k * a, f + .10 * a * a, .062 + b) for a, b in ((.02, 0), (.07, .036), (.13, .034), (.145, 0), (.13, -.030), (.07, -.026))], .014, g, True)


def perforated(col, r0, R, H, turns, rows, hole):
    """Metal sheet with real holes: transparent where a hole is. The mesh carries u (0..1 round) and v (0..1 up) as attributes."""
    n = Nodes('perforated'); u = n.add('Attribute', attribute_name='u').outputs['Fac']; v = n.math('MULTIPLY', n.add('Attribute', attribute_name='v').outputs['Fac'], rows)
    odd = n.math('MULTIPLY', n.math('MODULO', n.math('FLOOR', v), 2.0), .5); a = n.math('SUBTRACT', n.math('FRACT', n.math('ADD', n.math('MULTIPLY', u, turns), odd)), .5); b = n.math('SUBTRACT', n.math('FRACT', v), .5)
    cw, ch = 2 * PI * (r0 + R) / 2 / turns, H / rows; d = n.math('SQRT', n.math('ADD', n.math('POWER', n.math('MULTIPLY', a, cw), 2.0), n.math('POWER', n.math('MULTIPLY', b, ch), 2.0)))
    inside = n.math('MULTIPLY', n.math('LESS_THAN', d, hole), n.math('MULTIPLY', n.math('GREATER_THAN', v, 1.0), n.math('LESS_THAN', v, rows - 1.0)))
    return n.done(n.add('MixShader', inside, n.principled(hexc(col), .38, Metallic=.35), n.add('BsdfTransparent').outputs[0]).outputs[0])


def waste_bin(front):
    """Round perforated metal bin: rim ry 652..682 at rx 312..384, foot ry 742. front: the half towards the viewer."""
    b = LAYOUT['basket']; x = (b['x'] + b['width'] / 2) / 100; R, r1, H, K = .350, .285, .70, .86; Z = .034; y = plane(b['y'] + 16, H + Z); a0, a1 = (PI, 2 * PI) if front else (0, PI); N, M = 48, 8
    rad = lambda t: r1 + (R - r1) * t; p = lambda a, t, o=0: V((x + (rad(t) + o) * math.cos(a), y + (rad(t) + o) * K * math.sin(a), Z + H * t)); ang = lambda i: a0 + (a1 - a0) * i / N
    v = [p(ang(i), j / M) for j in range(M + 1) for i in range(N + 1)]; f = [(j * (N + 1) + i, j * (N + 1) + i + 1, (j + 1) * (N + 1) + i + 1, (j + 1) * (N + 1) + i) for j in range(M) for i in range(N)]
    o = mesh('bin', v, f, perforated('#8C96A3', r1, R, H, 34, 11, .0185) if front else mat('#3A4048', .7, .05, 0))
    for name, val in (('u', [ang(i) / (2 * PI) for j in range(M + 1) for i in range(N + 1)]), ('v', [j / M for j in range(M + 1) for i in range(N + 1)])): o.data.attributes.new(name, 'FLOAT', 'POINT').data.foreach_set('value', val)
    q = o.modifiers.new('s', 'SOLIDIFY'); q.thickness = .012; q.offset = 0
    ring = lambda t, o_: [p(ang(i), t, o_) for i in range(N + 1)]; lip = mat('#DDE2E7', .3, .02, 0, metal=.3)
    tube(ring(1, 0), .028, lip); tube(ring(.93, .004), .010, lip); tube(ring(.035, .004), .022, mat('#6F7A88', .4, .02, 0, metal=.3))
    if not front: cyl((x, y, Z + .02), r1 - .01, .03, mat('#2F343B', .8, 0, 0), bev=0).scale = (1, K, 1)


PED = (-.42, .72, -6.02, -5.10, 1.12)  # x0, x1, front, back, height: cushion ry 720..768, front below


def drawer_unit():
    """Rolling drawer unit, front left: rounded cream body, three oak-handled drawers, a cushion and a folded wool blanket on it."""
    x0, x1, y0, y1, h = PED; w = mat('#F3ECDD', .5, .04, .03); k = dark(); cx, W, D = (x0 + x1) / 2, x1 - x0, y1 - y0; cy = (y0 + y1) / 2; zc = h - .13
    for x in (x0 + .16, x1 - .16):
        for y in (y0 + .16, y1 - .16): cyl((x, y, .05), .055, .05, k, (0, PI / 2, 0), .014); cyl((x, y, .10), .02, .08, steel(), bev=0)
    extr(rounded(W - .04, D - .04, .10), zc - .12, w, (cx, cy, (zc + .12) / 2), FLAT, .02)
    extr(rounded(W + .02, D + .02, .12), .05, wood(OAK), (cx, cy, zc - .015), FLAT, .018)
    for a, b in ((.15, .44), (.455, .655), (.67, .87)):
        extr(rounded(W - .26, b - a - .02, .035), .05, w, (cx, y0 + .005, (a + b) / 2), bev=.014); tube([(cx - .15, y0 - .02, b - .075), (cx - .13, y0 - .065, b - .075), (cx + .13, y0 - .065, b - .075), (cx + .15, y0 - .02, b - .075)], .018, wood(OAK_D))
    felt, edge = wool('#8DA694'), wool('#6F8A78'); pad(W - .02, D - .04, .13, .13, felt, (cx, cy, h - .055), FLAT, .44); piping(W - .03, D - .05, .13, edge, (cx, cy, h - .055), FLAT, .011)
    # blanket: a folded throw laid over the cushion, hanging down over the front edge, fringe at the bottom
    cream, line, blue = wool('#F2E7CE'), wool('#D9883F'), wool('#7D93B0'); a, b = .06, .56; rnd = random.Random(2); drop = h - .52
    path = [(y1 - .16, h + .016), (cy, h + .024), (y0 + .16, h + .022), (y0 + .06, h + .010), (y0 - .025, h - .05), (y0 - .080, h - .14), (y0 - .095, h - .30), (y0 - .090, drop)]
    def strip(p, q, m, up):
        n = [V((0, path[min(i + 1, 7)][1] - path[max(i - 1, 0)][1], path[max(i - 1, 0)][0] - path[min(i + 1, 7)][0])).normalized() for i in range(8)]; t = .026
        P_ = [(x, y + v.y * k, z + v.z * k) for (y, z), v in zip(path, n) for x, k in ((p, up), (q, up), (q, up + t), (p, up + t))]; F_ = [(3, 2, 1, 0), (28, 29, 30, 31)]
        for i in range(7): F_ += [(4 * i + j, 4 * i + (j + 1) % 4, 4 * i + 4 + (j + 1) % 4, 4 * i + 4 + j) for j in range(4)]
        mesh('throw', P_, F_, m, False)
    strip(a - .012, b + .012, cream, .0); strip(a, b, cream, .026)
    for q, w_, m in ((.09, .030, blue), (.14, .012, line), (.36, .012, line), (.41, .030, blue)): strip(a + q, a + q + w_, m, .031)
    for i in range(17): x = a + .012 + i * (b - a - .024) / 16; tube([(x, y0 - .115, drop + .015), (x + rnd.uniform(-.006, .006), y0 - .118, drop - .03), (x + rnd.uniform(-.012, .012), y0 - .110, drop - .075)], .010, cream)


# ---------- light
def lights():
    old = set(bpy.data.objects)
    light('SUN', (-3, -9, 9), S['sun'], S['sun_col'], .2, (2, 0, 0)); light('AREA', (5.5, -7, 6), S['fill'], S['fill_col'], 5, (2, -1, 1)); lib.ambient(S['amb_col'], S['amb'])
    light('SUN', (-.5, 3.4, 8.6), S['moon'], '#A9C8FF', .05, (2.4, -3.4, 0)); light('AREA', (.91, -.7, 4.5), S['window'], '#A8CBFF', 1.0, (1.3, -4, 0))
    if S['lamp']:
        light('POINT', (4.25, -.7, 2.9), 10, '#FFC27A', .25); b = SPOT['desk-lamp']; light('POINT', P(b['x'] + b['width'] + 4, b['y'] + 22, -.75), 5, '#FFB45E', .12)
        for x in (.9, 2.9): light('AREA', (x, -.45, z_at(96, -.45)), S['wash'] / 2, '#FFB964', 1.6, (x, .1, z_at(190, 0)))
    for o in set(bpy.data.objects) - old: o.visible_camera = False


def outer_edges():
    """Only on wide screens in view."""
    lr.plant(-.95, -.5, 1.2, 5); lr.plant(4.45, -.55, 1.15, 3); lr.floor_lamp()


def build():
    architecture(); window(); string_lights(); nail_and_patch(); desk(); coffee_counter(); coffee_machine(); mug_rail(); binder_shelf(); dartboard(); copier(); rug(); plinth(); outer_edges()
    contact(1.07, -1.98, .46, .36, k=.55); b = LAYOUT['basket']; contact((b['x'] + b['width'] / 2) / 100, F(0, 733).y, .42, .36, .036, k=.55); contact((PED[0] + PED[1]) / 2, (PED[2] + PED[3]) / 2, .75, .62, k=.5); contact(.22, F(0, 638).y, .22, .20, k=.5)
    waste_bin(False); umbrella_stand(False)
    with front_layer(): waste_bin(True); umbrella_stand(True); chair(); drawer_unit()
    lights()


# ---------- output
def render(state, layer, px, samples, out, crop=None, threads=3):
    global S; S = lr.S = STATES[state]; t = time.time()
    s = lib.reset(); s.view_settings.exposure = S['expo']; s.cycles.max_bounces = 6; s.cycles.transparent_max_bounces = 24
    s.render.threads_mode = 'FIXED'; s.render.threads = threads
    s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = .012; s.cycles.sample_clamp_indirect = 6
    lr.FRONT_OBJECTS.clear(); build(); rect = crop or RECT
    if layer == 'front': rect = crop or FRONT; bake.only_visible(lr.FRONT_OBJECTS)
    bake.room_camera(rect, px); print('built', round(time.time() - t, 1), len(bpy.data.objects), flush=True)
    os.makedirs(out, exist_ok=True); bake.render(os.path.join(out, f'{layer}-{state}.png'), samples); print('rendered', layer, state, round(time.time() - t, 1), flush=True)


def lit_lamp(R):
    """The desk lamp's light, absolute room units: a warm pool on the desk, a soft cone and a glow at the shade."""
    import numpy as np
    from PIL import Image
    b = SPOT['desk-lamp']; k = 2; x0, y0, w, h = -40, b['y'] - 42, 170, 150; X, Y = np.meshgrid(x0 + (np.arange(w * k) + .5) / k, y0 + (np.arange(h * k) + .5) / k)
    hx, hy = b['x'] + b['width'] * LAMP_HEAD[0], b['y'] + b['height'] * LAMP_HEAD[1]; blob = lambda cx, cy, rx, ry, p: np.clip(1 - np.hypot((X - cx) / rx, (Y - cy) / ry), 0, 1) ** p
    a = .62 * blob(hx, hy, 40, 38, 1.7) + .50 * blob(hx + 6, foot(b) + 6, 66, 21, 1.1); a[Y > 523] *= .25
    c = np.dstack([np.full_like(a, v) for v in (255, 200, 112)] + [np.clip(a, 0, .8) * 255]).round().astype('uint8'); im = Image.fromarray(c, 'RGBA'); bb = im.getchannel('A').point(lambda v: 255 if v > 2 else 0).getbbox()
    os.makedirs(os.path.join(R, 'lit'), exist_ok=True); im.crop(bb).save(os.path.join(R, 'lit/lit-lamp.webp'), 'WEBP', quality=84, method=6, alpha_quality=90)
    return {'src': 'lit/lit-lamp.webp', 'rect': [round(v, 2) for v in (x0 + bb[0] / k, y0 + bb[1] / k, (bb[2] - bb[0]) / k, (bb[3] - bb[1]) / k)]}


LAMP_HEAD = (.80, .22)                 # the lamp's shade in its box


def publish(src, q=82, R=None):
    from PIL import Image
    R = R or os.path.join(HERE, 'render'); os.makedirs(R, exist_ok=True); path = os.path.join(R, 'render.json')
    im = {s: Image.open(os.path.join(src, f'room-{s}.png')).convert('RGB') for s in STATES}; px = im['on'].width / RECT[2]
    for s in STATES: lr.fade(im[s], px).save(os.path.join(R, f'room-{s}.webp'), 'WEBP', quality=q, method=6)
    fr = {s: Image.open(os.path.join(src, f'front-{s}.png')).convert('RGBA') for s in STATES}; fx = fr['on'].width / FRONT[2]
    bb = fr['on'].getchannel('A').point(lambda a: 255 if a > 2 else 0).getbbox()
    for s in STATES: fr[s].crop(bb).save(os.path.join(R, f'front-{s}.webp'), 'WEBP', quality=q, method=6, alpha_quality=92)
    data = json.load(open(path)) if os.path.exists(path) else {}
    data.update(room={'off': 'room-off.webp', 'on': 'room-on.webp', 'rect': RECT}, edge=EDGE,
                front={'off': 'front-off.webp', 'on': 'front-on.webp', 'rect': [round(FRONT[0] + bb[0] / fx, 3), round(FRONT[1] + bb[1] / fx, 3), round((bb[2] - bb[0]) / fx, 3), round((bb[3] - bb[1]) / fx, 3)]}, lit={'lit-lamp': lit_lamp(R)}, thumb='thumb.webp')
    if not os.path.exists(os.path.join(R, 'thumb.webp')): lr.thumb(im['on'], px, R)
    bake.write_manifest(path, data); print({f: os.path.getsize(os.path.join(R, f)) for f in sorted(os.listdir(R)) if f.endswith('.webp')}, data['front'])


if __name__ == '__main__':
    a = dict(x.split('=', 1) for x in sys.argv[1:])
    if 'publish' in a: publish(a['publish'], int(a.get('q', 82)), a.get('to'))
    elif 'thumb' in a:                                                                    # thumb=<a composed 390 x 844 picture of the tidy room>
        from PIL import Image
        im = Image.open(a['thumb']).convert('RGB'); lr.thumb(im, im.width / 390, os.path.join(HERE, 'render'), (0, 0))
    else:
        render(a.get('state', 'on'), a.get('pass', 'room'), float(a.get('px', 1)), int(a.get('samples', 24)), a.get('out', '/tmp/office'), [float(v) for v in a['crop'].split(',')] if 'crop' in a else None, int(a.get('threads', 3)))
