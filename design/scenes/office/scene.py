"""The christmas office: BLOCKOUT of the complete set, in two light states and two layers, from one model.

python scene.py state=on|off pass=room|front px=2 samples=24 out=<dir> [crop=x,y,w,h] [threads=2]     renders <dir>/<pass>-<state>.png

One function per piece of furniture, for the room artist to refine; proportions, places and colours are meant to stay.
Spots and cues follow render/targets.json (box('mug-fir') = its target box), so a corrected layout moves its hooks, tags,
rings and gaps along. Furniture sizes stand here; its front layer rects are the OCCLUDERS of render/gen_targets.mjs.
A number in a comment such as "ry 318" is a room coordinate. Camera, bleed, light rig, garland and helpers are the living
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
    'on': dict(sun=2.25, sun_col='#FFF0DA', fill=85, fill_col='#FFD6AC', amb=.42, amb_col='#EED8CC', moon=.5, sky=.8, sill='#FFFDF8', window=10, bulbs=2.4, lamp=1.0, star=1.5, screen=1.15, expo=.12),
    'off': dict(sun=.80, sun_col='#D0DAF0', fill=112, fill_col='#FFBE84', amb=.52, amb_col='#BCC1D6', moon=1.7, sky=.55, sill='#C8C9CC', window=30, bulbs=0, lamp=0, star=0, screen=.55, expo=.12),
}
S = STATES['on']
OAK, OAK_D, WHITE, STEEL, BLUE, ORANGE = '#C99B66', '#A87A4A', '#F6F3EC', '#8E949B', '#2C62D6', '#FF6A35'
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


# ---------- architecture
WIN = (.18, 1.52, z_at(312, 0), z_at(118, 0))              # x0, x1, z0, z1 of the window opening
X0, X1 = -1.7, 5.6


def architecture():
    lr.slab_with_holes(-12, 16, -.4, 18, [WIN], 0, .22, mat('#EFE6D8', .92, .03, .10, 45), 'wall')
    trim = white()
    bar(X0, X1, -.02, .016, z_at(68, 0), z_at(68, 0) + 2, mat('#E6DBC9', .9, .04, .08, 30), 0)
    for z, d, h in ((68, .16, .10), (75, .11, .07)): bar(X0, X1, -d, 0, z_at(z, -d) - h / 2, z_at(z, -d) + h / 2, trim, .025)
    bar(X0, X1, -.06, 0, 0, .24, trim, .02)
    # light oak planks, wide and calm
    rnd = random.Random(3); planks = ['#CDAA80', '#C8A47A', '#D3B189', '#C39F75', '#CBA67B']
    mesh('subfloor', [(X0, 0, -.06), (X1, 0, -.06), (X1, -7.6, -.06), (X0, -7.6, -.06)], [(0, 3, 2, 1)], mat('#96734C', .9, 0, 0))
    for r in range(15):
        x = X0 - rnd.random() * 1.5
        while x < X1: L = 2.2 + rnd.random() * 1.3; box((x + L / 2, -.25 - r * .52, -.05), (L - .004, .511, .1), mat(rnd.choice(planks), .7, .10, .08, 4, stretch=(.8, 7, 7)), .010); x += L


def skyline():
    """Evening town with lit windows, snow on the roofs, snowfall: emission only, behind the glass."""
    x0, x1, z0, z1 = WIN; cx = (x0 + x1) / 2; on = S['sky']
    n = Nodes('sky'); z = n.add('SeparateXYZ', n.add('TexCoord').outputs['Object']).outputs[2]
    col = n.ramp(n.math('DIVIDE', n.math('SUBTRACT', z, z0), z1 - z0), ((0, '#E9B79A'), (.28, '#A9A3CE'), (.55, '#5B7FBE'), (1, '#33477F')))
    mesh('sky', [(cx - 2, 2.2, 1), (cx + 2, 2.2, 1), (cx + 2, 2.2, 6), (cx - 2, 2.2, 6)], [(0, 1, 2, 3)], n.done(n.add('Emission', col, on).outputs[0]))
    em = lambda h, k=1: mat(h, .9, 0, 0, emit=k * on); rnd = random.Random(12)
    for y, tone, lo, hi, w0, w1 in ((1.8, '#8E93B8', 215, 168, .20, .30), (1.2, '#4E5880', 262, 200, .24, .36)):
        x = x0 - .5
        while x < x1 + .4:
            w = rnd.uniform(w0, w1); top = z_at(rnd.uniform(hi, lo), y); bar(x, x + w - .015, y, y + .2, 1.2, top, em(tone, .9), 0); bar(x - .01, x + w - .005, y - .02, y + .2, top, top + .035, em('#EDF3FF', 1), .012)
            if y < 1.5:
                nx = max(2, int(w / .10)); q = top - .10
                while q > 1.9:
                    for i in range(nx):
                        if rnd.random() < .55: a = x + (i + .5) * (w - .015) / nx; bar(a - .024, a + .024, y - .012, y, q - .03, q + .03, em('#FFD28A', 1.5), 0)
                    q -= .125
            x += w
    ball((cx, .9, z_at(338, .9)), 1.0, em('#F1F5FF', .95), (1.4, .1, .32))
    for i in range(44): ball((rnd.uniform(x0, x1), .4, z_at(rnd.uniform(122, 300), .4)), rnd.uniform(.008, .016), em('#FFFFFF', 1.1))


def window():
    """Big window with a deep white sill (front edge ry 340) and a paper star lantern hanging in it."""
    x0, x1, z0, z1 = WIN; cx = (x0 + x1) / 2; w = white(); skyline()
    for x in (x0, x1): bar(x - .05, x + .05, -.05, .06, z0 - .02, z1 + .05, w)
    bar(x0 - .05, x1 + .05, -.06, .06, z1 - .02, z1 + .07, w)
    bar(cx - .02, cx + .02, .04, .10, z0, z1, w, .01); zb = z0 + (z1 - z0) * .62; bar(x0, x1, .04, .10, zb - .018, zb + .018, w, .01)
    zs = sill_z(); bar(x0 - .10, x1 + .11, -.50, .05, zs - .08, zs, mat(S['sill'], .5, .03, .03), .025)
    x, _ = mid(SPOT['poinsettia']); y = plane(foot(SPOT['poinsettia']) - 4, zs)          # saucer: the poinsettia's spot
    lathe((x / 100, y, zs), [(0, .008), (.10, .008), (.165, .035), (.172, .04), (.165, .045), (.10, .022), (0, .02)], mat(ORANGE, .35, .04, 0))
    # paper star lantern in the right half of the window, on a thread
    c = P(128, 184, -.12); tube([P(128, 116, -.12), c], .006, w)
    paper = mat('#FFD79A', .8, .04, .05, emit=S['star']) if S['star'] else mat('#FBE9C8', .8, .05, .05)
    v, f = [(0, -.09, 0), (0, .09, 0)], []
    for i in range(14): a = PI / 2 + i * PI / 7; r = .235 if i % 2 == 0 else .10; v.append((r * math.cos(a), 0, r * math.sin(a)))
    for i in range(14): j = (i + 1) % 14; f += [(0, 2 + i, 2 + j), (1, 2 + j, 2 + i)]
    with group(c, FACING): mesh('star', v, f, paper, False)
    if S['star']: halo(c, .75, '#FFB45A', .5, .15); light('POINT', c + V((0, -.25, 0)), 5, '#FFC27A', .15)


sill_z = lambda: z_at(330, -.27)       # poinsettia stands at ry 330


# ---------- desk, chair, umbrella stand (left)
DESK_Z, DESK_D = 1.08, 1.14            # top at ry 466 (wall) to 523 (front edge)


def desk():
    """Oak desk, runs off the left edge; monitor and the bare spots of lamp, keyboard, mouse and headphones."""
    x0, x1 = -.62, 1.70; z, d = DESK_Z, DESK_D
    bar(x0, x1, -d, -.02, z - .07, z, wood(OAK), .02)
    for x in (x0 + .12, x1 - .12):
        for y in (-d + .12, -.14): bar(x - .035, x + .035, y - .035, y + .035, 0, z - .07, white(), .012)
        bar(x - .035, x + .035, -d + .12, -.14, .10, .16, white(), .012)
    bar(x0 + .1, x1 - .1, -.16, -.12, z - .42, z - .07, white(), .01)                     # modesty panel
    monitor(.86, -.30, z)
    r = CUE['desk-mat']; ya, yb = plane(r[1] + r[3] - 1, z), plane(r[1] + 2, z)            # desk mat: the keyboard's spot
    bar(r[0] / 100, (r[0] + r[2]) / 100, ya, yb, z, z + .014, wool('#6B7280'), .006)
    r = CUE['mouse-pad']; cyl(((r[0] + r[2] / 2) / 100, plane(r[1] + r[3] / 2, z), z + .008), r[2] / 200, .016, wool(ORANGE), bev=.004)
    r = CUE['lamp-ring']; c = V(((r[0] + r[2] / 2) / 100, plane(r[1] + r[3] / 2, z), z))     # ring and cable: the lamp's spot
    cyl(c + V((0, 0, .005)), .15, .01, mat('#E8CDA4', .6, 0, 0), bev=0); tor(c + V((0, 0, .01)), .15, .012, mat(ORANGE, .5)); tube([c + V((-.02, .08, .02)), c + V((-.16, .24, .02)), c + V((-.12, .5, .02))], .012, dark())
    b = SPOT['headphones']; x = mid(b)[0] / 100; y = plane(foot(b) + 10, z); top = z_at(b['y'] + 7, y)     # bare stand, foot ry 488
    cyl((x, y, z + .015), .115, .03, wood(OAK_D), bev=.01); cyl((x, y, (z + top) / 2), .018, top - z, wood(OAK_D), bev=0); tube([(x - .10, y, top - .035), (x - .05, y, top - .006), (x, y, top), (x + .05, y, top - .006), (x + .10, y, top - .035)], .026, wood(OAK_D))


def monitor(x, y, z):
    """Slim monitor; the picture is a snowy evening without any motif of a thing."""
    k = dark(); w, h = .80, .50; cz = z + .47
    box((x, y, z + .012), (.30, .22, .024), steel(), .01); bar(x - .03, x + .03, y + .02, y + .05, z, cz, steel(), .01)
    box((x, y, cz), (w, .035, h), k, .014); n = Nodes('screen'); q = n.add('SeparateXYZ', n.add('TexCoord').outputs['Generated']); X, Z = q.outputs[0], q.outputs[2]
    hill = n.math('ADD', .30, n.math('MULTIPLY', n.math('SINE', n.math('MULTIPLY', X, 7.0)), .09)); snow = n.math('LESS_THAN', Z, hill)
    hill2 = n.math('ADD', .50, n.math('MULTIPLY', n.math('SINE', n.math('ADD', n.math('MULTIPLY', X, 5.0), 2.2)), .10)); far = n.math('LESS_THAN', Z, hill2)
    c = n.mix(snow, n.mix(far, n.ramp(Z, ((.4, '#6FA0FF'), (1, '#1746B8'))), hexc('#9DBBF5')), hexc('#EAF1FF'))
    o = box((x, y - .019, cz), (w - .05, .004, h - .05), n.done(n.add('Emission', c, S['screen']).outputs[0]), 0)
    if S['screen'] > 1: light('AREA', (x, y - .15, cz), 3, '#A8C6FF', .6, (x, y - 1, z))


def chair():
    """Office chair, turned a little; the seat is free. Back ry 527..577, seat ry 584..620, star foot down to ry 668."""
    o, k = mat(ORANGE, .85, .08, .35, 55, sheen=.4), dark(); x, y = 1.07, -1.98
    with group((x, y, 0), (0, 0, -.14)):
        for i in range(5):
            a = PI / 2 + .35 + i * 2 * PI / 5; e = V((.36 * math.cos(a), .27 * math.sin(a), .085)); tube([(0, 0, .15), e], .03, k); ball(e + V((0, 0, -.03)), .05, k, (.8, 1, 1))
        cyl((0, 0, .38), .035, .50, steel()); box((0, 0, .60), (.34, .30, .05), k, .02)
        box((0, 0, .70), (.82, .58, .15), o, .06)
        tube([(0, .24, .62), (0, .37, .72), (0, .37, 1.0)], .03, k); box((0, .32, 1.13), (.72, .10, .50), o, .045, (-.10, 0, 0))
        for s in (-1, 1): tube([(s * .30, .10, .62), (s * .44, .10, .66), (s * .45, .08, .92)], .022, k); box((s * .45, .0, .93), (.07, .32, .04), k, .018)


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
    b = SPOT['calendar']; x, X, t, m = b['x'] / 100 + .015, (b['x'] + b['width']) / 100 - .015, b['y'], foot(b)
    for y, k, d in ((-.003, edge, 0), (-.007, pale, .018)):                                 # the calendar's own outline: a little house
        z = lambda ry: z_at(ry, 0); h = z(t + 20) - d * .4
        mesh('patch', [(x + d, y, z(m - 1) + d), (X - d, y, z(m - 1) + d), (X - d, y, h), ((x + X) / 2, y, z(t + 2) - d * 1.4), (x + d, y, h)], [(0, 1, 2, 3, 4)], k, False)
    for n in (P(mid(SPOT['wall-clock'])[0], SPOT['wall-clock']['y'] + 12, -.03), P(mid(b)[0], b['y'] + 14, -.03)): cyl(n, .014, .06, brass(), (PI / 2, 0, 0), 0); ball(n + V((0, -.03, 0)), .026, brass(), (1, .5, 1))


COUNTER = (1.74, 2.88, .62, 1.17)      # x0, x1, depth, height: top ry 459 (wall) to 490, foot ry 591


def coffee_counter():
    """Oak cabinet with two blue doors and a small wreath."""
    x0, x1, d, z = COUNTER
    bar(x0, x1, -d + .02, -.01, .09, z - .06, wood(OAK), .015); bar(x0 - .03, x1 + .03, -d - .03, 0, z - .06, z, white(), .018); bar(x0 + .04, x1 - .04, -d + .08, -.05, 0, .10, dark(), 0)
    cx = (x0 + x1) / 2; b = mat(BLUE, .55, .06, .04)
    for s in (-1, 1):
        a, c = sorted((cx + s * .012, cx + s * ((x1 - x0) / 2 - .03))); bar(a, c, -d - .015, -d + .03, .12, z - .09, b, .015); bar(a + .06, c - .06, -d - .022, -d, .18, z - .15, mat('#3A70E0', .55, .05, .04), .01)
        h = cx + s * .055; bar(h - .012, h + .012, -d - .05, -d - .02, .62, .86, brass(), .008)
    wreath(P(204, 536, -d - .06))


def wreath(c, R=.135):
    rnd = random.Random(4)
    for ring, k in ((0, 30), (1, 30), (2, 26)):
        for i in range(k):
            a = 2 * PI * i / k + ring * .1; o = V((math.cos(a), 0, math.sin(a))); t = V((-math.sin(a), 0, math.cos(a)))
            lr.put_sprig(rnd, c + o * R + V((0, -.02 - ring * .025, 0)), t + o * rnd.uniform(-.55, .6) + V((0, -.25 * ring - .1, 0)), .13, 'wreath', 1.3)
    for i in range(5): a = PI / 2 + .63 + 2 * PI * i / 5; ball(c + V((R * math.cos(a), -.17, R * math.sin(a) + .05)), .024, gold())


def coffee_machine():
    """Filter machine with a glowing plate, sized for the jug. Column with the water tank on the right."""
    b = SPOT['coffee-jug']; x = mid(b)[0] / 100; z = COUNTER[3]; y = plane(foot(b) - 5, z + .04); k, s = dark(), mat('#E4E6E8', .35, .03, 0)
    x0, x1 = x - .23, x + .43; yb = -.04
    bar(x0, x1, y - .20, yb, z, z + .045, k, .015); cyl((x, y, z + .05), .165, .02, mat(ORANGE, .4, 0, 0, emit=.25), bev=.005); cyl((x, y, z + .056), .145, .02, mat('#2A2C31', .3), bev=.004)
    bar(x0, x0 + .43, yb - .07, yb, z, z + .75, s, .015); bar(x0 + .43, x1, y - .06, yb, z + .02, z + .88, s, .03)
    n = mat('#8FB6F0', .15, .02, 0); bar(x0 + .48, x1 - .05, y - .068, y - .05, z + .28, z + .72, n, .01)
    bar(x0, x1, y - .16, yb, z + .62, z + .90, k, .03); lathe((x, y, z + .53), [(0, 0), (.05, 0), (.13, .10), (0, .10)], k)
    ball((x1 - .11, y - .16, z + .76), .022, mat('#FFB03A', .4, 0, 0, emit=2.0 if S['lamp'] else .6))


def mug_rail():
    """Oak rail with a tag per mug and a brass hook under it."""
    tags = [CUE[f'tag-mug-{k}'] for k in ('flake', 'fir', 'waves')]; x0, x1 = tags[0][0] / 100 - .09, (tags[2][0] + 22) / 100 + .09; ry = tags[0][1] + 11
    bar(x0, x1, -.07, 0, z_at(ry + 14, -.07), z_at(ry - 13, -.07), wood(OAK), .02)
    for k, r in zip(('flake', 'fir', 'waves'), tags): cue_tag(k, r, -.10); hook(r[0] + 11, r[1] + 25, -.09)


def cue_tag(kind, r, y):
    with group(P(r[0] + r[2] / 2, r[1] + r[3] / 2, y), FACING): mo.tag(kind, r[2] / 100, r[3] / 100)


def hook(x, ry, y):
    q = lambda dx, r, d=0: (x / 100 + dx, y - d, z_at(r, y - d)); tube([q(0, ry - 5), q(0, ry), q(0, ry + 5, .02), q(0, ry + 6, .06), q(0, ry + 2, .085)], .015, brass())


# ---------- shelf with binders and pegs, copier (right)
SHELF_X, SHELF_D = (2.50, 3.86), .36


def binder_shelf():
    """Open oak box on the wall for the binders; its front board carries the tags and pegs of the woolly hats."""
    x0, x1 = SHELF_X; d = SHELF_D; zb = z_at(foot(SPOT['binder-dots']), -.22); zt = zb + .74; oak = wood(OAK)
    bar(x0, x1, -.04, 0, zb, zt, woodv('#8F6A44'), 0)
    bar(x0 - .03, x1 + .03, -d, 0, zt, zt + .06, oak, .018); bar(x0 - .03, x1 + .03, -d, 0, zb - .06, zb, oak, .018)
    for x in (x0, x1): bar(x - .03, x + .03, -d + .01, 0, zb, zt, woodv(OAK), .015)
    for k in ('dots', 'slash', 'checks'): cue_tag(k, CUE[f'tag-binder-{k}'], -.10)
    gaps = [(SPOT[f'binder-{k}']['x'] / 100, SPOT[f'binder-{k}']['x'] / 100 + .26) for k in ('dots', 'slash', 'checks')]
    for (a, b), col, h in zip([(gaps[0][1], gaps[1][0]), (gaps[1][1], gaps[2][0])], ('#D9C3A0', '#F2EEE6'), (.52, .50)):       # plain box files between the gaps
        bar(a + .012, b - .012, -.32, -.05, zb, zb + h, mat(col, .75, .06, .1), .014); cyl(((a + b) / 2, -.325, zb + .12), .034, .012, steel(), (PI / 2, 0, 0), 0)
    tags = [CUE[f'tag-hat-{k}'] for k in ('bands', 'hearts', 'diamonds')]; ry = tags[0][1] + 11; y = -d + .02
    bar(x0 - .03, x1 + .03, y - .04, y, z_at(ry + 14, y), z_at(ry - 13, y), wood(OAK), .018)
    for k, r in zip(('bands', 'hearts', 'diamonds'), tags):
        cue_tag(k, r, y - .07); p = V((r[0] / 100 + .12, y - .04, z_at(ry + 18, y - .04))); cyl(p + V((0, -.05, 0)), .022, .12, wood(OAK_D), (PI / 2, 0, 0), .006); ball(p + V((0, -.12, 0)), .036, wood(OAK_D), (1, .6, 1))


COPIER = (2.96, 3.86, .88, 1.52)       # x0, x1, depth, height: top ry 428 (wall) to 472, foot ry 604


def copier():
    """2020s multifunction copier, back against the wall: white body, low output slot with a clean sheet, tilted touch screen,
    slim paper drawers, the second one open and empty (the paper's spot)."""
    x0, x1, d, h = COPIER; cx = (x0 + x1) / 2; w = mat('#F4F7FA', .32, .02, 0); g = mat('#CBD2DA', .4, .02, 0); k = dark(); r = CUE['paper-drawer']
    zd = z_at(r[1] + r[3] - 1, -d - .46); zs = zd + .20                                    # upper edge of the open drawer's front (ry 577); of the closed one above it
    bar(x0 + .03, x1 - .03, -d + .06, -.04, 0, .06, k, 0)
    bar(x0, x1, -d, -.02, .06, zd - .22, w, .02); bar(x0, x1, -d + .06, -.02, zd - .24, zd + .02, g, .0); bar(x0, x1, -d, -.02, zd + .01, h - .46, w, .02)
    bar(x0, x1, -.30, -.02, h - .5, h - .1, w, .02)
    for a, b in ((x0, x0 + .07), (x1 - .30, x1)): bar(a, b, -d, -.02, h - .5, h - .24, w, .02)            # sides of the output slot; the right one carries the screen
    bar(x0 + .05, x1 - .2, -d + .14, -.2, h - .47, h - .26, mat('#59616C', .6, .02, 0), 0)
    bar(x0 + .07, x1 - .30, -d - .03, -.3, h - .465, h - .445, g, .008); box((x0 + .33, -d + .10, h - .432), (.42, .34, .012), mat('#FFFFFF', .8, .02, 0), .003, (.06, 0, .04))
    bar(x0, x1, -d, -.02, h - .26, h - .09, w, .03)                                         # scanner
    bar(x0 + .02, x1 - .02, -d - .003, -d + .03, h - .262, h - .235, mat(BLUE, .4, 0, 0), .006)
    bar(x0 + .01, x1 - .01, -d + .02, -.03, h - .085, h, g, .03); bar(x0 + .05, x1 - .05, -.34, -.05, h - .02, h + .05, w, .03)       # lid, document feeder at the back
    bar(cx - .14, cx + .14, -d - .010, -d + .01, zd + .14, zd + .165, g, .006); bar(x0 + .02, x1 - .02, -d - .003, -d, zd + .205, zd + .215, g, 0)
    for i in range(2): z = .08 + i * .13; bar(x0 + .03, x1 - .03, -d - .012, -d + .03, z, z + .118, w, .012)
    # the open drawer: grey floor, blue guides, slim front
    a, b = r[0] / 100, (r[0] + r[2]) / 100; y0 = -d - .46; zf = zd - .05
    bar(a, b, y0, -d + .1, zd - .20, zf, mat('#AEB5BE', .6, .02, 0), 0)
    for x in (a, b): bar(x - .015, x + .015, y0, -d + .1, zd - .20, zd, g, .006)
    bar(a - .06, b + .06, y0 - .04, y0, zd - .24, zd + .012, w, .014); bar(cx - .14, cx + .14, y0 - .048, y0 - .03, zd - .10, zd - .075, g, .006)
    for x in (a + .055, b - .055): bar(x - .012, x + .012, y0 + .08, -d, zf, zf + .035, mat(BLUE, .5), .005)
    # touch screen on the front edge, tilted to the user
    with group((x1 - .24, -d - .07, h - .20), (-.62, 0, 0)):
        box((0, 0, 0), (.38, .035, .25), k, .016); n = Nodes('panel'); q = n.add('SeparateXYZ', n.add('TexCoord').outputs['Generated'])
        o = box((0, -.02, 0), (.33, .004, .20), n.done(n.add('Emission', n.ramp(q.outputs[2], ((0, '#2E6BFF'), (1, '#8FC4FF'))), .9 if S['lamp'] else .7).outputs[0]), 0)
        for i in range(3): box((-.10 + .10 * i, -.024, .015), (.062, .004, .062), mat(('#FFFFFF', '#FFB07A', '#FFFFFF')[i], .5, 0, 0, emit=.8), .006)


# ---------- floor: rug, the present's stand, bin, drawer unit
def rug():
    """Big, quiet wool rug: the calm ground of the middle of the room."""
    c = F(196, 742); knit = lambda h: mat(h, .95, .10, .8, 34, sheen=.4); A, B = 1.72, 1.16
    for k, h, z in ((1, '#8FA3BE', .012), (.93, '#F0E7D6', .016), (.875, '#8FA3BE', .020), (.85, '#EDE3D0', .024)):
        cyl((c.x, c.y, z / 2), 1, z, knit(h), bev=0).scale = (A - (1 - k) * 1.6, B - (1 - k) * 1.6, 1)


def plinth():
    """Low round oak stand with a felt top: the big present's place."""
    r = CUE['plinth']; x = (r[0] + r[2] / 2) / 100; z = .10; y = plane(r[1] + 24, z); cyl((x, y, z / 2), r[2] / 200, z, wood(OAK_D), bev=.022); cyl((x, y, z + .004), r[2] / 200 - .06, .012, wool('#F3EBDC'), bev=.004)
    tor((x, y, z + .008), r[2] / 200 - .085, .010, brass())


def waste_bin(front):
    """Round metal bin with holes: rim ry 652..682 at rx 312..384, foot ry 742. front: the half towards the viewer."""
    b = LAYOUT['basket']; x = (b['x'] + b['width'] / 2) / 100; R, r1, H = .355, .30, .70; y = plane(b['y'] + 16, H); a0, a1 = (PI, 2 * PI) if front else (0, PI); m, i_ = mat('#7C8694', .45, .04, 0, metal=.3), mat('#4A515B', .6, .04, 0); N, v = 40, []
    for q, z in ((r1, 0), (R, H), (R - .02, H), (r1 - .02, .02)): v += [(x + q * math.cos(a0 + (a1 - a0) * i / N), y + q * .86 * math.sin(a0 + (a1 - a0) * i / N), z) for i in range(N + 1)]
    mesh('bin', v, [(j * (N + 1) + i, j * (N + 1) + i + 1, (j + 1) * (N + 1) + i + 1, (j + 1) * (N + 1) + i) for j in range(3) for i in range(N)], m if front else i_)
    ring = lambda q, z: [(x + q * math.cos(a0 + (a1 - a0) * i / N), y + q * .86 * math.sin(a0 + (a1 - a0) * i / N), z) for i in range(N + 1)]
    tube(ring(R - .006, H), .024, mat('#D9DEE4', .35, .02, 0, metal=.3)); tube(ring(r1, .02), .018, m)
    if front:
        for j in range(4):
            for i in range(13): a = PI + PI * (i + .5 + .5 * (j % 2)) / 13.5; z = .16 + j * .12; q = r1 + (R - r1) * z / H + .002; ball((x + q * math.cos(a), y + q * .86 * math.sin(a), z), .020, mat('#3A4049', .7, 0, 0), (1, .25, 1.2), (0, 0, a - 1.5 * PI))
    else: cyl((x, y, .02), r1 - .02, .03, i_, bev=0).scale = (1, .86, 1)


PED = (-.42, .72, -6.02, -5.10, 1.12)  # x0, x1, front, back, height: cushion ry 720..768, front below


def drawer_unit():
    """Rolling drawer unit with a seat cushion, front left: white, three drawers, orange felt on top."""
    x0, x1, y0, y1, h = PED; w = white(); k = dark(); cx = (x0 + x1) / 2
    for x in (x0 + .12, x1 - .12):
        for y in (y0 + .12, y1 - .12): cyl((x, y, .05), .05, .06, k, (0, PI / 2, 0), .01)
    bar(x0, x1, y0, y1, .10, h - .10, mat('#D9D5CC', .5, .03, .02), .03)
    for a, b in ((.13, .52), (.54, .75), (.77, .98)): bar(x0 + .03, x1 - .03, y0 - .035, y0 + .02, a, b, mat('#FBF9F4', .45, .02, 0), .014); bar(cx - .17, cx + .17, y0 - .065, y0 - .035, b - .085, b - .055, wood(OAK), .01)
    bar(x0 + .01, x1 - .01, y0 + .01, y1 - .01, h - .10, h, wool('#6F9382'), .045)


# ---------- light
def lights():
    old = set(bpy.data.objects)
    light('SUN', (-3, -9, 9), S['sun'], S['sun_col'], .2, (2, 0, 0)); light('AREA', (5.5, -7, 6), S['fill'], S['fill_col'], 5, (2, -1, 1)); lib.ambient(S['amb_col'], S['amb'])
    light('SUN', (-.5, 3.4, 8.6), S['moon'], '#A9C8FF', .05, (2.4, -3.4, 0)); light('AREA', (.91, -.7, 4.5), S['window'], '#A8CBFF', 1.0, (1.3, -4, 0))
    if S['lamp']: light('POINT', (4.25, -.7, 2.9), 26, '#FFC27A', .25)
    for o in set(bpy.data.objects) - old: o.visible_camera = False


def outer_edges():
    """Only on wide screens in view."""
    lr.plant(-.95, -.5, 1.2, 5); lr.plant(4.45, -.55, 1.15, 3); lr.floor_lamp()


def build():
    architecture(); window(); lr.garland_top(); nail_and_patch(); desk(); coffee_counter(); coffee_machine(); mug_rail(); binder_shelf(); copier(); rug(); plinth(); outer_edges()
    contact(1.07, -1.98, .42, .34, k=.45); b = LAYOUT['basket']; contact((b['x'] + b['width'] / 2) / 100, F(0, 731).y, .40, .34, k=.5); contact((PED[0] + PED[1]) / 2, (PED[2] + PED[3]) / 2, .75, .62, k=.5); contact(.22, F(0, 638).y, .20, .18, k=.45)
    contact(2.32, plane(630, 0), .60, .60, k=.35)
    waste_bin(False); umbrella_stand(False)
    with front_layer(): waste_bin(True); umbrella_stand(True); chair(); drawer_unit()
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


if __name__ == '__main__':
    a = dict(x.split('=', 1) for x in sys.argv[1:])
    render(a.get('state', 'on'), a.get('pass', 'room'), float(a.get('px', 1)), int(a.get('samples', 24)), a.get('out', '/tmp/office'), [float(v) for v in a['crop'].split(',')] if 'crop' in a else None, int(a.get('threads', 2)))
