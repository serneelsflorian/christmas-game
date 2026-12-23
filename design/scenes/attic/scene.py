"""The christmas attic at night: the complete set, in two light states and two layers, from one model.

python scene.py state=on|off pass=room|front px=2.5 samples=64 out=<dir> [crop=x,y,w,h] [threads=2]     renders <dir>/<pass>-<state>.png
python scene.py publish=<dir> [q=82] [to=<render dir>]     PNGs of <dir> -> room and front WebP, the thumb and the room's keys of render.json
python scene.py thumb=<composed 390 x 844 picture of the tidy room> [to=<render dir>]

One function per piece. Every spot, cue and occluder follows targets.json (SPOT, CUE); a number in a comment such as "ry 318" is a room coordinate.
Camera, bleed and helpers are the living room's (../living-room/scene.py, imported as lr). Kit: .claude/skills/scene-art/kit. Patterns: motifs.py, shared with the items.
Home(id) says where every point of a placed thing is drawn, so that hooks end in its ring and shapes stay behind it.

The wall meets the floor at ry 535 (lib.FLOOR). Depths (y): wall 0, beam -.40, toy shelf -.30. Everything that stands on the floor is built inside standing(), half a unit in
front of the wall; its own depths there: shelf unit -.36, dress form -.45, trunk -1.26..-2.16, horse -2.0, basket -1.66..-2.26.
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


lr = _load('living_room_scene', '../living-room/scene.py'); it = _load('attic_items', 'items.py')
RECT, EDGE = lr.RECT, '#2E3A52'       # EDGE: the page colour beside the picture, night blue
lr.EDGE = EDGE; lib.FLOOR = 535
FRONT = [-10, 530, 420, 160]          # everything of the front layer lies inside
PI, V, FACING, z_at, mesh, Nodes, halo, contact, front_layer = lr.PI, lr.V, lr.FACING, lr.z_at, lr.mesh, lr.Nodes, lr.halo, lr.contact, lr.front_layer


def clip_shadow(R, id, to):
    """Cuts the baked shadow of a placed thing where its board ends (room x `to`), so that it does not fall on the wall behind."""
    from PIL import Image
    path = os.path.join(R, 'render.json'); m = json.load(open(path)); e = m['items'][id]['shadow']; r = e['rect']; w = to - SPOT[id]['x'] - r[0]
    if r[2] <= w + .01: return
    f = os.path.join(R, e['src']); im = Image.open(f).convert('RGBA'); n = round(im.width * w / r[2]); e['rect'] = [r[0], r[1], round(r[2] * n / im.width, 2), r[3]]
    im.crop((0, 0, n, im.height)).save(f, 'WEBP', quality=86, method=6, alpha_quality=92); bake.write_manifest(path, m)


LAYOUT = json.load(open(os.path.join(HERE, 'targets.json')))
ITEM = {i['id']: i for i in LAYOUT['items']}; SPOT = {k: i['target'] for k, i in ITEM.items()}
CUE = {c['id']: c['rect'] for c in LAYOUT['cues']}

# strength of every light per state
STATES = {
    'on': dict(sun=.80, sun_col='#DDE0EE', fill=42, fill_col='#FFD888', amb=.56, amb_col='#94B2D4', moon=4, sky=.95, bulbs=1.7, lamp=1.0, pools=2.4, stair=8, cool=0, expo=.70),
    'off': dict(sun=.40, sun_col='#AFC4F2', fill=14, fill_col='#B9C8EE', amb=.42, amb_col='#8299D0', moon=58, sky=.90, bulbs=0, lamp=0, pools=0, stair=5.5, cool=7, expo=.54),
}
S = STATES['on']
X0, X1 = -1.7, 5.6
OAK, OAK_D, BEAM, LINEN, FELT = '#B78C58', '#8E693F', '#80664A', '#B4AD9B', '#33415C'
calm = lambda h, v=False: mat(h, .6, .13, .08, 4, stretch=(6, 6, 1) if v else (1, 6, 6))
iron = lambda: mat('#2A2C36', .45, .04, .05, metal=.4)
brass = lambda: mat('#C9983F', .34, .05, .03, metal=.7)
felt = lambda h=FELT: mat(h, .95, .04, .2, 60, sss=0)
dust = lambda: mat('#EEF3FA', .95, .05, .1, 20, sss=0)          # the paler wall where a thing used to hang
mid = lambda r: (r[0] + r[2] / 2, r[1] + r[3] / 2)


class standing:
    """Room coordinates stay the same, but everything inside stands .5 in front of the wall, where the floor is drawn 25 lower."""
    def __enter__(s): s.g = group((0, -.5, 0)); s.g.__enter__(); s.f = lib.FLOOR; lib.FLOOR = s.f + 25
    def __exit__(s, *a): s.g.__exit__(*a); lib.FLOOR = s.f


def plane(ry, z): return ((lib.FLOOR - ry) / 100 - z * CA) / SA


def bar(x0, x1, y0, y1, z0, z1, m, bev=.02): return box(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), (x1 - x0, y1 - y0, z1 - z0), m, bev)


def rounded(w, h, r, n=6):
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


def shape(id, y, m, k=1.0, up=0):
    """The outline of a placed thing as a flat piece on a wall of depth y, exactly behind it."""
    h = Home(id); b = ITEM[id]; t = SPOT[id]
    old, lib.PARENT[0] = lib.PARENT[0], None
    with group((0, 0, 0)) as g: mo.flat_like(it.MODELS[id], m, 1.0)
    q = bake.screen_bounds(g); g.parent = lib.PARENT[0] = old; e = h.k * k; g.scale = (e, 1, e)
    g.location = P(t['x'] + b['width'] / 2 - e * (q[0] + q[2]) / 2, t['y'] + b['height'] / 2 - up - e * (q[1] + q[3]) / 2, y); return g


def hook(rx, ry0, ring, y, m, r=.0110):
    """Hook from ry0 down; its bend lies in the ring (room coordinates) of the hung thing."""
    q = lambda dx, ry: V(((ring[0] + dx) / 100, y, z_at(ry, y)))
    tube([V((rx / 100, y, z_at(ry0, y))), q(-.5, ring[1] - 2.2), q(0, ring[1] + .1), q(1.2, ring[1] + .6), q(2.2, ring[1] - .3), q(2.5, ring[1] - 2.8)], r, m)


# ---------- architecture
BF, BT, BB = -.40, z_at(236, -.40), z_at(252, -.40)          # collar beam: front, top, bottom


def architecture():
    """Dusty blue plank wall, grey floor boards, two roof slopes with rafters, the collar beam (top face ry 216 to 236, front to 252)."""
    rnd = random.Random(5); blues = [mat(h, .85, .07, .10, 5, stretch=(7, 7, 1)) for h in ('#7E95B2', '#758CAA', '#869CB8', '#7189A8')]; x = X0; zt = z_at(-75, 0)
    bar(X0, X1, .01, .05, 0, zt, mat('#2C3750', .9, 0, 0), 0)
    while x < X1: w = rnd.uniform(.17, .23); bar(x + .003, x + w - .003, -.012 + rnd.uniform(-.003, .003), .012, 0, zt, rnd.choice(blues), .010); x += w
    bar(X0, X1, -.04, 0, 0, .09, mat('#6B7F9A', .7, .05, .06), .016)
    mesh('subfloor', [(X0, 0, -.06), (X1, 0, -.06), (X1, -7.6, -.06), (X0, -7.6, -.06)], [(0, 3, 2, 1)], mat('#3C3A40', .9, 0, 0)); greys = [mat(h, .72, .11, .09, 4, stretch=(.8, 7, 7)) for h in ('#776B5A', '#706554', '#7E7260', '#6B604F')]
    for r in range(17):
        x = X0 - rnd.random() * 1.5
        while x < X1: L = 1.9 + rnd.random() * 1.3; box((x + L / 2, -.2 - r * .44, -.05 + rnd.uniform(-.003, .003)), (L - .006, .428, .1), rnd.choice(greys), .012); x += L
    for s in (-1, 1): roof(s)
    b = calm(BEAM); bar(X0, X1, BF, 0, BB, BT, b, .026)
    for x in (.16, .92, 3.0, 3.74): cyl((x, BF - .004, (BT + BB) / 2), .020, .012, iron(), (PI / 2, 0, 0), .004)


def roof(s):
    """One roof slope as in a doll's house: boards that lean a little towards the viewer, on two rafters. s = -1 left, 1 right."""
    q = lambda rx, ry: P(195 + s * (195 - rx), ry, -.03); a, b = q(22, 232), q(150, 0); u = (b - a).normalized(); n = V((-u.z, 0, u.x)); n = n if n.x * s > 0 else -n; w = (n + V((0, -.24, 0))).normalized(); rnd = random.Random(7 + s)
    tones = [mat(h, .85, .10, .10, 5) for h in ('#6C7B94', '#687790', '#70809A', '#657389')]; t = -2.6; up = w.cross(u); up = up if up.y < 0 else -up
    while t < 4.2:                                                          # the boards run outwards, cut level on the beam
        d = .21; poly = [a + u * (t + .004) + w * -.02, a + u * (t + d - .004) + w * -.02, a + u * (t + d - .004) + w * 3.6, a + u * (t + .004) + w * 3.6]; out = []
        for p, r in zip(poly, poly[1:] + poly[:1]):
            if p.z >= BT: out.append(p)
            if (p.z - BT) * (r.z - BT) < 0: out.append(p.lerp(r, (BT - p.z) / (r.z - p.z)))
        if len(out) > 2: o = mesh('roofboard', out, [tuple(range(len(out)))], rnd.choice(tones), False); m = o.modifiers.new('s', 'SOLIDIFY'); m.thickness = .03; m.offset = 0
        t += d
    for k, wd in ((.055, .15), (1.05, .13)):
        c = a + w * k + up * .06; t0 = (BT - .10 - c.z) / u.z; L = 4.4 - t0; o = box(c + u * (t0 + L / 2), (wd, .15, L), calm(BEAM, True), .020); o.rotation_euler = (0, math.atan2(u.x, u.z), 0)


def bulb(p, r=.033):
    """Fairy light with a brass cap: smoky pale glass when off, amber when on."""
    b = S['bulbs']; ball(p, r, mat('#FFC445', .4, 0, 0, emit=b) if b else mat('#A9B2C0', .12, .03, 0), (1, 1, 1.35)); cyl((p[0], p[1], p[2] + r * 1.5), r * .55, r * .9, gold() if b else brass(), bev=0)
    if b: halo(p, r * 6.5, '#FFB02E', .46, .1)


def string_lights():
    """Warm bulbs on a dark cord along both rafters down to the beam; on the right it runs on to the reel's board."""
    for s in (-1, 1):
        q = lambda rx, ry, y=-.26: P(195 + s * (195 - rx), ry, y); line = []
        for i in range(121): t = i / 120; f = abs(math.sin(t * PI * 6)); line.append(q(31 + 133 * t + 5.5 * f, 219 - 232 * t + 7 * f))
        tube(line[::3], .0075, lr.WIRE())
        for p in lr.along(line, .215): bulb(p + V((0, -.02, -.055)))


# ---------- round window
def garland():
    """Pine garland along the beam's front edge with a few berries. It ends before the places where the album and the music box lie."""
    rnd = random.Random(8); y = BF - .02; pts = [P(x, 235 + 5.5 * math.sin((x - 74) / 246 * PI * 4) ** 2, y - .02) for x in range(74, 321, 2)]
    tube(pts, .012, mat('#2E4A33', .8, 0, 0)); ps = lr.along(pts, .042)
    for i, p in enumerate(ps):
        for s in (-1, 1): put(rnd, p, V((.75 if i % 2 else -.75, -.35 + rnd.uniform(-.25, .1), s * rnd.uniform(.25, .65))), .112 * rnd.uniform(.85, 1.15))
    red = mat('#A5323A', .35, .04, 0)
    for i in range(7, len(ps) - 4, 9):
        for d in ((-.014, 0), (.018, .010), (.002, -.022)): ball(ps[i] + V((d[0], -.055, d[1])), .0165, red)


put = lambda rnd, c, d, L: lr.put_sprig(rnd, c, d, L, 'fine', 1.05)


def picture(im, k):
    """A painted picture as a glowing round pane."""
    import numpy as np
    a = np.asarray(im.convert('RGBA'), dtype='float32')[::-1] / 255; b = bpy.data.images.new('night', im.width, im.height); b.pixels.foreach_set(a.ravel()); b.pack()
    n = Nodes('night'); t = n.add('TexImage', n.add('TexCoord').outputs['UV']); t.image = b; N = 72; R = .42; c = P(195, 170, -.02); v = [c + V((R * math.cos(2 * PI * i / N), 0, R / CA * math.sin(2 * PI * i / N))) for i in range(N)]
    o = mesh('pane', v, [tuple(range(N))], n.done(n.add('Emission', t.outputs[0], k).outputs[0]), False); uv = []
    for i in range(N): uv += [.5 + .5 * math.cos(2 * PI * i / N), .5 + .5 * math.sin(2 * PI * i / N)]
    o.data.uv_layers.new().data.foreach_set('uv', uv)


def window():
    """Round window with a snowy night and a crescent moon, a cross of thin bars, a wooden ring; the ribbon with its bow and an empty hook hangs in front of it."""
    from PIL import Image, ImageDraw, ImageFilter
    k = 10; W = 84 * k; rnd = random.Random(4); im = Image.new('RGB', (1, W))
    for j in range(W): t = j / W; im.putpixel((0, j), tuple(round(a + (b - a) * t) for a, b in zip((22, 44, 104), (104, 132, 192))))
    im = im.resize((W, W)); d = ImageDraw.Draw(im)
    for _ in range(26): x, y, q = rnd.uniform(0, W), rnd.uniform(0, W * .55), rnd.uniform(3, 6.5); d.ellipse((x - q, y - q, x + q, y + q), fill=(255, 246, 220))
    g = Image.new('L', (W, W)); e = ImageDraw.Draw(g); mx, my = W * .25, W * .27; e.ellipse((mx - 130, my - 130, mx + 130, my + 130), fill=120); im.paste((170, 196, 240), (0, 0), g.filter(ImageFilter.GaussianBlur(55)))
    g = Image.new('L', (W * 2, W * 2)); e = ImageDraw.Draw(g); q = 150; e.ellipse((2 * mx - q, 2 * my - q, 2 * mx + q, 2 * my + q), fill=255); e.ellipse((2 * mx - q + 82, 2 * my - q - 46, 2 * mx + q + 82, 2 * my + q - 46), fill=0); im.paste((255, 243, 208), (0, 0), g.resize((W, W), Image.LANCZOS))
    for y, col, bl, amp in ((.66, (92, 118, 176), 5, 24), (.76, (150, 176, 220), 3, 34), (.88, (206, 220, 243), 2, 26)):
        g = Image.new('L', (W, W)); e = ImageDraw.Draw(g); e.polygon([(0, W)] + [(x, W * y + amp * math.sin(x / W * 5 + y * 20)) for x in range(0, W + 1, 12)] + [(W, W)], fill=255); im.paste(col, (0, 0), g.filter(ImageFilter.GaussianBlur(bl)))
        if y < .8:
            g = Image.new('RGBA', (W, W), (0, 0, 0, 0)); e = ImageDraw.Draw(g)
            for fx, h in (((.12, 130), (.30, 90), (.86, 120), (.70, 80)) if y < .7 else ((.17, 210), (.90, 230), (.04, 150))):
                for i in range(4): t0 = h * (1 - i * .22); r = h * (.13 + .085 * i); b = W * (y + .05); e.polygon([(fx * W, b - t0), (fx * W + r, b - t0 + h * .38), (fx * W - r, b - t0 + h * .38)], fill=(52, 78, 126, 255) if y < .7 else (34, 62, 96, 255)); e.polygon([(fx * W, b - t0), (fx * W + r * .1, b - t0 + h * .2), (fx * W - r * .8, b - t0 + h * .32)], fill=(170, 194, 230, 255))
            g = g.filter(ImageFilter.GaussianBlur(bl)); im.paste(g, (0, 0), g)
    g = Image.new('L', (W, W)); e = ImageDraw.Draw(g); e.polygon([(W / 2 + (118 if i % 2 == 0 else 54) * math.sin(PI * i / 5), W / 2 + 175 - (118 if i % 2 == 0 else 54) * math.cos(PI * i / 5)) for i in range(10)], fill=105); im.paste((236, 243, 255), (0, 0), g.filter(ImageFilter.GaussianBlur(4)))      # a star of frost where the star will hang
    picture(im, S['sky']); c = P(195, 170, -.05); w, w2 = calm(OAK), mat('#C9D0DA', .6, .04, .04)
    tor(c, .455, .052, w, (PI / 2, 0, 0), (1, 1 / CA, 1.4)); tor(c + V((0, -.03, 0)), .405, .018, w2, (PI / 2, 0, 0), (1, 1 / CA, 1))
    bar(1.95 - .40, 1.95 + .40, -.06, -.03, c.z - .014, c.z + .014, w2, .006); bar(1.95 - .014, 1.95 + .014, -.06, -.03, c.z - .46, c.z + .46, w2, .006)
    h = Home('window-star'); ring = h.at(0, 0, .434); y = -.15; berry = mat('#8C2F3C', .7, .05, .1, 40); x = 1.95; bar(x - .022, x + .022, y - .006, y, z_at(162.5, y), z_at(127, y), berry, .002)
    p = P(195, 128, y - .03); ball(p, .034, berry)
    for q in (-1, 1): tube([p, p + V((q * .06, -.01, .045)), p + V((q * .10, 0, .012)), p + V((q * .06, .01, -.02)), p], .014, berry); tube([p, p + V((q * .035, -.01, -.06)), p + V((q * .06, -.01, -.10))], .012, berry)
    cyl(P(195, 162.5, y - .003), .026, .012, brass(), (PI / 2, 0, 0), .003); hook(195, 162.5, ring, y - .012, mat('#F2C75A', .30, .03, 0, metal=.35), .0165)


# ---------- wall
def wreath_spot():
    """Nail and the wreath's paler ring on the planks."""
    r = SPOT['wreath']; c = P(108, 188, -.020); m = dust(); tor(c, .150, .036, m, (PI / 2, 0, 0), (1, 1 / CA, .05)); p = P(108, 168.5, -.05); cyl(p, .016, .09, iron(), (PI / 2, 0, 0), .002); cyl(p + V((0, -.045, 0)), .028, .012, iron(), (PI / 2, 0, 0), .004)


def reel_board():
    """Board on which the reel's own shape stands out in pale felt: two tilted discs and the coil between them, a little smaller than the reel. The string lights run on to it."""
    c = P(*mid(CUE['reel-holder']), -.03)
    with group(c): extr(rounded(.45, .40, .05), .04, calm(OAK_D), bev=.010)
    h = Home('light-reel'); m, m2, d = felt('#EFE6D0'), felt('#A9A493'), mat('#5B4836', .8, 0, 0); q = PI / 2; e = h.k * .94; x, ry = h.at(0, 0, .185)
    with group(P(x, ry, -.13), (0, 0, -.40), e):
        for a in (-.150, .150): cyl((a, 0, 0), .185, .032, m, (0, q, 0), .010)
        cyl((.168, 0, 0), .040, .010, d, (0, q, 0), .002); cyl((0, 0, 0), .115, .28, m2, (0, q, 0), 0); [tor((a, 0, 0), .115, .010, m2, (0, q, 0)) for a in (-.10, -.05, 0, .05, .10)]
    [cyl(P(a, b, -.054), .011, .008, iron(), (PI / 2, 0, 0), .002) for a in (260.5, 297.5) for b in (170.5, 197.5)]
    w = [P(a, b, -.075) for a, b in ((329, 160), (322, 172), (313, 178), (305, 176), (297, 179), (288, 186))]; tube(w, .0070, lr.WIRE()); [bulb(P(a, b, -.09), .030) for a, b in ((322, 176), (306, 180.5))]


def peg_rail():
    """Rail under the beam with three wooden pegs, over each the tag of its hat's knitting pattern."""
    m = calm(OAK); y = -.05; bar(.01, 1.35, y, 0, z_at(294, y), z_at(261, y), m, .014)
    for k in mo.HATS:
        x, ry = mid(CUE[f'tag-{k}'])
        with group(P(x, ry, y - .035), FACING): mo.hat_tag(k)
        p = P(x, 285.5, y - .06); w = calm('#DDBB86'); cyl(p, .026, .12, w, (PI / 2, 0, 0), .004); ball(p + V((0, -.065, 0)), .042, w)


def lantern_hooks():
    """Three iron hooks under the beam; on each hangs the cut-out wooden lantern with the window's shape, which the lantern itself covers."""
    k_ = iron()
    for k in mo.LANTERNS:
        h = Home(f'lantern-{k}'); ring = h.at(0, 0, .536); x, ry = mid(CUE[f'tag-{k}']); y = -.20; cyl((x / 100, y, BB - .008), .030, .016, k_, bev=.003); hook(x, 249, ring, y, k_, .0125)
        with group(P(x, ry, y + .05), FACING): mo.lantern_tag(k)
        tube([P(x, ring[1] + .5, y), P(x, 265.5, y + .02)], .005, mat('#D9C9A2', .9, 0, 0))


def sled_hooks():
    """Two stout hooks under the beam, whose bends pass under the slats of the hung sled, and the sled's own outline, paler, on the planks."""
    shape('sled', -.022, dust(), .98); k = iron()
    for i in (300, 360):
        r = CUE[f'sled-hook-{i}']; x = r[0] + r[2] / 2; y = -.16; q = lambda dx, ry, d=0: P(x + dx, ry, y - d); cyl((x / 100, y, BB - .010), .042, .020, k, bev=.004); tube([q(-2, 249), q(-2, 264), q(-2, 274), q(-.6, 278.6, .02), q(2.6, 280, .04), q(5.6, 278.4, .05), q(6.2, 273, .05)], .019, k)


def skates_spot():
    shape('skates', -.022, dust(), .94); h = Home('skates'); x, ry = h.at(0, -.03, .60); p = P(x, ry - .5, -.05); cyl(p, .015, .09, iron(), (PI / 2, 0, 0), .002); cyl(p + V((0, -.045, 0)), .027, .012, iron(), (PI / 2, 0, 0), .004)


def cobweb(c, s, R):
    """Thin old web in an upper corner c; s = -1: it spreads to the left."""
    m = mat('#C9D3E2', .8, 0, 0); q = lambda a, r: c + V((s * r * math.cos(a), 0, -r * math.sin(a) / CA)); A = [PI / 2 * i / 4 for i in range(5)]; L = [1, .86, .92, .80, .95]
    for a, l in zip(A, L): tube([q(a, 0), q(a, R * l)], .0022, m)
    for f in (.32, .55, .78):
        for (a, l), (b, k) in zip(zip(A, L), zip(A[1:], L[1:])): tube([q(a, R * l * f), q((a + b) / 2, R * (l + k) / 2 * f * .88), q(b, R * k * f)], .0018, m)


SU = (.0, 1.48, -.36)
def shelf_unit():
    """Big open shelf: top shelf with a plate under each box's place, old books with the album's gap, folded blankets below. Boards: ry 374, 468, 552."""
    x0, x1, yf = SU; m, mv = calm(OAK), calm(OAK, True); zs = [z_at(ry, y) for ry, y in ((374, -.30), (468, -.27), (552, -.27))]; zt = z_at(318, yf); bk = mat('#8D9BAE', .85, .06, .08, 5, stretch=(7, 7, 1)); contact(.74, -.30, .95, .34, k=.6)
    bar(x0, x1, -.03, 0, 0, zt, bk, 0); [bar(q - .003, q + .003, -.034, -.028, 0, zt, mat('#5B6880', .9, 0, 0), 0) for q in (.38, .74, 1.10)]
    bar(x0 - .04, x1 + .04, yf - .03, 0, zt - .01, zt + .075, m, .020)
    for x in (x0 + .03, x1 - .03): bar(x - .035, x + .035, yf, 0, 0, zt, mv, .014)
    bar(x0, x1, yf, 0, zs[0] - .11, zs[0], m, .012); bar(x0, x1, yf, 0, zs[1] - .07, zs[1], m, .014); bar(x0, x1, yf, 0, zs[2] - .08, zs[2], m, .014); bar(x0, x1, yf + .03, yf + .06, 0, zs[2] - .05, calm(OAK_D), 0)
    for k in mo.BOXES:
        x, ry = mid(CUE[f'plate-{k}'])
        with group(P(x, 382.4, yf - .040), FACING): mo.box_plate(k, .255, .168)
        contact(SPOT[f'box-{k}']['x'] / 100 + .15, -.24, .19, .12, zs[0] + .002, .35)
    xb = .085; z = zs[1]
    for w, h, c in ((.115, .46, '#9A8F80'), (.090, .39, '#8296AC'), (.125, .50, '#B5A98F'), (.085, .37, '#7F8F88'), (.115, .44, '#A9B2BD'), (.095, .41, '#94806C'), (.100, .47, '#8B97A6')):
        q = mat(c, .7, .08, .10, 30); bar(xb, xb + w - .006, -.27, -.05, z, z + h, q, .016); bar(xb + .012, xb + w - .018, -.255, -.06, z + h - .010, z + h + .004, mat('#DDD5C2', .9, .05, 0), 0)
        [bar(xb - .001, xb + w - .005, -.274, -.20, z + h * f, z + h * f + .012, mat('#D9CDA8', .6, 0, 0), .002) for f in (.16, .80)]; xb += w + .002
    with group(P(121.2, 447.2, -.262), FACING):                          # the album's pale place: spine and photo a little darker
        extr(rounded(.275, .400, .012), .008, mat('#E9EEF5', .95, .02, .05, 20, sss=0), bev=.002); q = mat('#8496B0', .95, 0, 0, sss=0); bar(-.1375, -.090, -.007, 0, -.198, .198, q, .002)
        bar(-.050, .105, -.007, 0, -.075, .110, q, .002); bar(-.036, .091, -.009, 0, -.061, .096, mat('#C9D4E3', .95, 0, 0, sss=0), .002)
    z = zs[2]
    for i, (a, b, h, c, st) in enumerate(((.09, .67, .165, '#8FA39A', '#D8D2C2'), (.115, .635, .165, '#C2BAA9', '#8093AB'), (.095, .655, .172, '#7F93AD', '#D8D2C2'))):               # folded blankets, top ry 497 to 511
        q = wool(c); [bar(a, b, -.33 + .01 * j, -.06, z + h / 2 * j, z + h / 2 * (j + 1) - .004, q, .034) for j in (0, 1)]; [bar(e - .012, e + .012, -.336, -.055, z + .004, z + h - .002, wool(st), .010) for e in (a + .09, b - .09)]; z += h
    contact(.38, -.2, .36, .18, zs[2] + .002, .5); cobweb(V((1.41, -.30, zs[1] - .075)), -1, .30)


TS = (1.57, 2.76, -.30)
def toy_shelf():
    """Toy shelf like a wooden shape puzzle: in the pale back board the outline of every toy, lined with dark felt. The toys stand at ry 386."""
    x0, x1, yf = TS; m, mv = calm(OAK), calm(OAK, True); yb = -.10; z = z_at(386.5, yb - .02); zt = z_at(322, yf); bk = mat('#EDE2CB', .7, .05, .05, 9)
    bar(x0, x1, yb, 0, z, zt, bk, 0); bar(x0 - .03, x1 + .03, yf - .01, 0, zt, zt + .055, m, .016)
    for x in (x0 + .01, x1 - .01): bar(x - .028, x + .028, yf + .01, 0, z - .02, zt, mv, .012)
    bar(x0 - .05, x1 + .05, yf - .02, 0, z - .060, z, m, .016)
    for id in ('nutcracker', 'snow-globe', 'music-box'): shape(id, yb - .003, felt('#FBF4E4'), .985, .4); shape(id, yb - .012, felt('#1F2A42'), .90, .8)


def floor_lamp():
    """Floor lamp between the shelf and the trunk: linen shade (ry 403 to 436) on a slim turned pole."""
    x, y = 1.76, -.20; ry0 = 560 - y * 50; g = calm(OAK_D, True); contact(x, y, .24, .22, k=.5); lathe((x, y, 0), [(0, 0), (.17, 0), (.17, .025), (.06, .05), (.03, .10), (.022, .2), (.020, z_at(425, y)), (0, z_at(425, y))], g)
    z0, z1 = z_at(440, y - .13), z_at(411, y); on = S['lamp']; n = Nodes('shade'); q = n.add('SeparateXYZ', n.add('TexCoord').outputs['Generated']).outputs[2]; e = n.math('SUBTRACT', 1.15, n.math('MULTIPLY', n.math('ABSOLUTE', n.math('SUBTRACT', q, .42)), 1.0))
    m = n.done(n.add('AddShader', n.principled(hexc('#E3D6B8' if not on else '#E2AE4E'), .9), n.add('Emission', hexc('#FFA624'), n.math('MULTIPLY', e, 1.0 * on)).outputs[0]).outputs[0])
    lathe((x, y, z0), [(.262, 0), (.258, .012), (.170, z1 - z0), (.166, z1 - z0)], m); t = mat('#7D8CA2', .7, 0, 0); tor((x, y, z0), .262, .009, t); tor((x, y, z1), .169, .009, t)
    if on: halo((x, y - .3, (z0 + z1) / 2), 1.05, '#FFB440', .38, .2)


def dress_form():
    """Old tailor's form in dusty linen on a wooden stand: shoulders, bust, waist, hips; its linen-covered neck fills the scarf's hoop."""
    x, y = 3.30, -.45; m = mat(LINEN, .95, .05, .22, 45, sss=0); seam = mat('#857D71', .9, 0, 0); q = lambda ry: z_at(ry, y)
    prof = [(478, .0), (477, .19), (471, .240), (458, .268), (446, .258), (432, .212), (420, .182), (410, .190), (398, .232), (386, .268), (375, .282), (366, .300), (360, .302), (355.5, .270), (352, .200), (349, .146), (346, .126), (341, .118), (336, .120)]
    pts = [(r, q(ry)) for ry, r in prof]; N, v, sm = 72, [], []
    for a, b in zip(pts, pts[1:]): sm += [(a[0] + (b[0] - a[0]) * i / 5, a[1] + (b[1] - a[1]) * i / 5) for i in range(5)]
    sm.append(pts[-1])
    for _ in range(5): sm = [sm[0]] + [((a[0] + 2 * b[0] + c[0]) / 4, (a[1] + 2 * b[1] + c[1]) / 4) for a, b, c in zip(sm, sm[1:], sm[2:])] + [sm[-1]]
    zb = q(388); front = lambda dx, z: .085 * sum(math.exp(-((dx - s * .115) / .085) ** 2) for s in (-1, 1)) * math.exp(-((z - zb) / .105) ** 2)
    def skin(r, z, a): dx, dy = r * math.cos(a), r * .66 * math.sin(a); return (x + dx, y + dy - (front(dx, z) if dy < 0 else 0), z)
    for r, z in sm: v += [skin(r, z, 2 * PI * i / N) for i in range(N)]
    mesh('form', v, [(j * N + i, j * N + (i + 1) % N, (j + 1) * N + (i + 1) % N, (j + 1) * N + i) for j in range(len(sm) - 1) for i in range(N)], m)
    out = lambda r, z, a: V(skin(r, z, a)) + V((0, -.003, 0)); tube([out(r, z, -PI / 2) for r, z in sm[8:-14:3]], .0045, seam); [tube([out(r, z, -PI / 2 + s * .62) for r, z in sm[8:-28:3]], .0040, seam) for s in (-1, 1)]
    o = calm(OAK_D); zc = q(336); cyl((x, y, zc + .004), .124, .026, mat('#E6DFCD', .9, .03, .1, 45, sss=0), bev=.008).scale = (1, .66, 1); cyl((x, y, q(478) / 2), .024, q(478), o, bev=0); contact(x, y, .32, .26, k=.5)
    for a in (-PI / 2, PI / 6, 5 * PI / 6): tube([(x, y, .20), (x + .13 * math.cos(a), y + .13 * math.sin(a), .13), (x + .25 * math.cos(a), y + .25 * math.sin(a), .025)], .020, o)


def suitcases():
    """Two old suitcases behind the trunk, dusty and dull; nothing belongs on them."""
    y0, y1 = -.62, -.12; k, g = mat('#5A4A40', .7, .06, .1, 20), mat('#8C7648', .5, .05, .03, metal=.4); z = 0; contact(2.44, -.38, .50, .36, k=.5)
    for a, b, h, c in ((2.02, 2.86, .23, '#5F6472'), (2.09, 2.78, .19, '#667084')):
        m = mat(c, .75, .10, .12, 12); bar(a, b, y0, y1, z + .004, z + h, m, .035); bar(a - .003, b + .003, y0 - .004, y1, z + h * .60, z + h * .60 + .012, k, .003)
        for x in (a + .16, b - .16): bar(x - .022, x + .022, y0 - .012, y1, z + .002, z + h + .006, k, .006); bar(x - .016, x + .016, y0 - .020, y0, z + h * .52, z + h * .70, g, .004)
        w = (a + b) / 2; tube([(w - .09, y0 - .005, z + h * .50), (w - .07, y0 - .035, z + h * .40), (w + .07, y0 - .035, z + h * .40), (w + .09, y0 - .005, z + h * .50)], .012, k); z += h


# ---------- floor
def rug():
    """Oval braided rug, oatmeal with a calm blue edge."""
    c = F(195, 752); A, B = 1.76, 1.00; n = 16; step = .062; knit = lambda h: mat(h, .95, .05, .4, 34, sheen=.2); contact(c.x, c.y, A * 1.06, B * 1.08, .001, .35); cyl((c.x, c.y, .008), 1, .016, knit('#988B6B'), bev=0).scale = (A - .04, B - .04, 1)
    ring = {0: '#54708F', 1: '#54708F', 3: '#54708F'}
    for i in range(n): a, b = A - step * (i + .5), B - step * (i + .5); b > .02 and lr.braid(c.x, c.y, a, b, step * .56, knit(ring.get(i, '#A19474' if i % 2 else '#9D9070')), .02)


# ---------- front layer
def horse():
    """Rocking horse of faded cream wood at a gallop, facing right, its head bent down. Back and saddle stay below ry 596 and the neck is slim, so that the hat and the skates behind it show; the muzzle ends at x 143."""
    w, w2, w3 = mat('#B3AA9A', .6, .06, .06, 6), mat('#968E81', .6, .06, .06, 6), mat('#A79E8F', .6, .06, .06, 6); hair = wool('#3D4557'); hoof = mat('#34323A', .5, .05, .04); blue = mat('#43587A', .6, .08, .06, 6); line_ = mat('#C9BC9C', .7, .05, .04); s = mat('#7A8798', .85, .06, .15, 40); cloth = mat('#8A8468', .9, .06, .15, 40); dark = mat('#2A2830', .4, 0, 0); X = lambda x: (x - 82) / 100; Z = lambda r: (610 - r) / 100 / CA
    def cut(pts, t, m, y=0, bev=.03):                                       # a sawn and rounded piece; pts is its outline, y the middle of its thickness
        o = extr([(X(x), Z(r), *k) for x, r, *k in pts], t, m, (0, y, 0), bev=bev); o.data.offset = -bev; return o
    on = lambda y, *p: [(X(x), y, Z(r)) for x, r in p]; bow = lambda x, d=0: 657 + d - 12 * ((x - 76) / 66) ** 2
    with group(P(82, 610, -2.0)):
        for d, m, far in ((.115, w2, 1), (-.115, w, 0)):                    # rockers with a painted line; slim legs with knees, dark hooves
            xs = [10 + 132 * i / 20 for i in range(21)]; cut([(x, bow(x, -3.4)) for x in xs] + [(x, bow(x, 3.4)) for x in reversed(xs)], .060, blue, d, .012)
            if not far: tube(on(d - .032, *[(x, bow(x)) for x in xs[1:-1]]), .0052, line_)
            k = 5 * far; y = d * .64
            for a in (((104 + k, 612), (121 + k, 610), (128 - k * .4, 621), (132.5 - k, 630.5), (131.5 - k, 636), (131 - k, 645), (125.5 - k, 646.5), (126 - k, 636), (124 - k, 631), (116, 625)), ((30, 610), (50 - k, 614), (46 - k, 624), (33 + k * .6, 631), (30 + k, 637), (26 + k, 646.5), (20 + k, 645), (24 + k, 636), (24 + k, 630), (25 + k * .6, 621))): cut(a, .070, m, y, .020)
            for x in (128.2 - k, 23 + k): r = bow(x, -3.2); cut([(x - 3.4, r - 5.5, 1), (x + 2.6, r - 5.5, 1), (x + 4.6, r + .6, 1), (x - 4.4, r + .6, 1)], .085, hoof, y, .008)
        for x in (44, 76, 108): bar(X(x) - .022, X(x) + .022, -.12, .12, Z(bow(x)) - .018, Z(bow(x)) + .018, blue, .008)
        cut([(24.5, 612), (29, 604), (40, 602), (56, 604), (74, 608), (90, 605.5), (104, 602), (113, 598), (122, 598), (126.5, 605), (125, 615), (116, 623), (100, 624.5), (80, 622.5), (60, 622), (44, 625), (31, 624)], .20, w, 0, .070)      # trunk
        cut([(100, 608), (106, 600), (110.5, 588), (114, 577), (117.5, 568.5), (123, 566), (128, 571), (127.5, 580), (125.5, 588), (127, 598), (126.5, 607), (118, 614), (105, 613)], .135, w, -.010, .045)                                         # arched neck
        cut([(118.5, 566), (123, 563.5), (128, 566), (132.5, 572.5), (137.5, 581.5), (142, 588, 1), (142.6, 590.5), (138, 595, 1), (134.5, 595), (131, 590.5), (126.5, 586), (121, 583.5), (117.5, 578), (116.8, 571)], .115, w, -.030, .032)          # head
        cyl((X(124), -.088, Z(577)), .058, .020, w, (PI / 2, 0, 0), .009)                                                                                                                                                                              # cheek
        for x, y in ((119.6, -.055), (124.2, .015)): cut([(x - 2.3, 566, 1), (x - .2, 556, 1), (x + 2.5, 565.5, 1)], .030, w if y < 0 else w3, y, .004)
        ball((X(128.6), -.092, Z(573)), .0155, dark); ball((X(139), -.088, Z(588)), .0085, dark, (1, .5, 1.3)); tube(on(-.090, (138.6, 593), (135.6, 591.4), (133.6, 589)), .0042, dark)
        rnd = random.Random(3)
        for i in range(30):                                                 # mane along the crest, a forelock, a full tail
            t = i / 29; x, r = (120 - 3.6 * t / .35, 565 + 8.5 * t / .35) if t < .35 else (116.4 - 11 * (t - .35) / .65, 573.5 + 28 * (t - .35) / .65); q = rnd.uniform(-.012, .012); y = rnd.uniform(-.075, .03)
            tube([(X(x) + .012, y, Z(r) - .01), (X(x) - .022 + q, y - .012, Z(r) + .014), (X(x) - .034 + q, y - .03, Z(r) - .030), (X(x) - .018 + q, y - .045, Z(r) - .085)], .0185, hair)
        for i in range(6): y = -.072 + .014 * i; tube([(X(121.5), y + .02, Z(564)), (X(125.8), y - .005, Z(564.2)), (X(129.6 + rnd.uniform(-.3, .5)), y - .005, Z(568.8 + rnd.uniform(-.5, .8)))], .0125, hair)
        for i in range(20):
            a, y = rnd.uniform(-1, 1), rnd.uniform(-.05, .05); tube([(X(28), y * .4, Z(606)), (X(21.5 + a), y, Z(605 + a)), (X(16.5 + 2 * a), y - .01, Z(614 + a)), (X(16 + 3.2 * a), y - .01, Z(625)), (X(12.5 + 2.5 * a), y, Z(634 + 2 * a))], .019, hair)
        cut([(55.5, 603.6, 1), (64, 604.4), (74, 607.4), (84, 604.4), (90.5, 603.6, 1), (90, 615), (86.5, 618, 1), (59.5, 618, 1), (56, 615)], .216, cloth, 0, .014); cut([(59, 604), (64, 603.4), (74, 605), (83, 603.4), (88, 604), (86, 611), (79, 614), (68, 614), (61, 610)], .250, s, 0, .028)          # cloth, saddle, girth, stirrup
        bar(X(71.5), X(75.5), -.108, .10, Z(622), Z(612), hair, .006); tube(on(-.137, (79, 610), (80, 618)), .0065, hair); tor(on(-.137, (80, 621))[0], .024, .007, brass(), (PI / 2, 0, 0))
        for y, p in ((-.093, ((132.5, 573.5), (131.5, 581), (129.5, 588))), (-.096, ((119, 570), (125, 580.5), (131.4, 582.5))), (-.112, ((131, 584.5), (121, 596), (104, 603), (88, 604)))): tube(on(y, *p), .0065, s)
        worn = mat('#8A6E4C', .75, .10, .06, 9)                             # paint worn down to the wood
        for x, r, a, b in ((36, 609, .040, .018), (110, 615, .034, .018), (99, 619, .030, .011), (118, 590, .014, .022)): ball((X(x), -.100 if r > 600 else -.077, Z(r)), 1, worn, (a, .008, b))


TK = (1.68, 3.06, -2.14, -1.28)
def trunk():
    """Old sage steamer trunk: lid top ry 550 to 592, body to ry 667. On the lid the present's place: an oval of cream felt with a flat bow."""
    x0, x1, yf, yb = TK; zl = z_at(595, yf - .03); m, m2 = mat('#6B8783', .55, .08, .06, 8), mat('#7A958F', .55, .08, .06, 8); st, g = mat('#6A5142', .7, .08, .1, 20), brass(); zs = z_at(611, yf - .03)
    bar(x0 + .02, x1 - .02, yf, yb, .02, zs + .02, m, .020); bar(x0 - .10, x1 + .05, yf - .03, yb, zs, zl, m2, .036)
    for x in (x0 + .27, x1 - .27): bar(x - .045, x + .045, yf - .012, yb - .01, .02, zs, st, .006); bar(x - .048, x + .048, yf - .044, yb - .01, zs - .004, zl + .010, st, .014); bar(x - .030, x + .030, yf - .055, yf - .03, zs - .085, zs - .020, g, .006)
    for x in (x0 + .02, x1 - .02): [bar(x - .04, x + .04, yf - .012, yf + .06, a, b, g, .010) for a, b in ((.015, .10),)]
    cx = (x0 + x1) / 2; bar(cx - .055, cx + .055, yf - .050, yf - .02, zs - .07, zs + .055, g, .010); cyl((cx, yf - .054, zs - .030), .015, .008, mat('#3A2D24', .7, 0, 0), (PI / 2, 0, 0), .001)
    c = V((2.38, plane(575, zl), zl)); cyl(c + V((0, 0, .006)), 1, .012, felt('#7C8DA0'), bev=0).scale = (.50, .345, 1); lr.braid(c.x, c.y, .490, .336, .022, wool('#D9CFB8'), zl + .012); cyl(c + V((0, -.06, .0125)), 1, .002, felt('#6C7F96'), bev=0).scale = (.37, .24, 1)
    with group(c + V((0, 0, .016)), (-PI / 2, 0, 0)):
        b = mat('#D9BE82', .5, .02, 0)
        for s in (-1, 1): tube([(s * .02, 0, 0), (s * .08, 0, .090), (s * .18, 0, .080), (s * .19, 0, 0), (s * .09, 0, -.02)], .019, b, True); tube([(0, 0, 0), (s * .06, 0, -.075), (s * .14, 0, -.12)], .018, b)
        ball((0, -.01, .005), .036, b, (1.1, .6, 1))


def basket(front):
    """Wicker basket for the scraps: rim ry 584 to 614, foot ry 670. front: the wall towards the viewer with its sign; behind it a bed of crumpled paper."""
    cx, cy, H = 3.49, -1.96, .68; a0, a1 = (PI, 2 * PI) if front else (0, PI); m1, m2 = mat('#C6A272', .75, .12, .3, 24), mat('#B08A5C', .75, .12, .3, 24)
    size = lambda t: (.310 + .065 * t, .235 + .065 * t); p = lambda a, t, o=0: V((cx + (size(t)[0] + o) * math.cos(a), cy + (size(t)[1] + o) * math.sin(a), H * t)); rows, stakes = 12, 13
    for r in range(rows):
        t = (r + .5) / rows * .94 + .01; n = stakes * 4; [tube([p(a0 + (a1 - a0) * i / n, t + (.016 if s else -.016), .012 * math.cos(PI * i / 4 + PI * (r % 2) + PI * s) - .002) for i in range(n + 1)], .0168, m1 if (r + s) % 2 else m2) for s in (0, 1)]
    for k in range(stakes + 1): a = a0 + (a1 - a0) * k / stakes; tube([p(a, .0), p(a, .5), p(a, .97)], .014, m2)
    for q in range(2): n = 60; tw = lambda i, R: (R * math.cos(i * .75 + PI * q), R * math.sin(i * .75 + PI * q)); tube([p(a0 + (a1 - a0) * i / n, 1, .004 + tw(i, .015)[0]) + V((0, 0, tw(i, .017)[1])) for i in range(n + 1)], .021, m1 if q else m2)
    N, v = 40, []
    for j in range(7):
        for i in range(N + 1): v.append(p(a0 + (a1 - a0) * i / N, j / 6 * .97, -.026 if front else -.012))
    mesh('lining', v, [(j * (N + 1) + i, j * (N + 1) + i + 1, (j + 1) * (N + 1) + i + 1, (j + 1) * (N + 1) + i) for j in range(6) for i in range(N)], mat('#93754C' if front else '#6E5640', .95, .15, .4, 20))
    if front:
        with group(P(349, 641, cy - size(.75)[1] - .092), FACING):
            extr(rounded(.44, .31, .05), .024, mo.paint(mo.CREAM), bev=.006); g, t, w = mat('#3C475C', .8, 0, 0), mat('#A9713C', .8, 0, 0), mat('#C9C6BC', .9, 0, 0)
            with group((-.125, -.018, .012), (0, -.10, 0)):                  # a newspaper: photo and lines, torn below
                extr([(-.068, .100, 1), (.068, .100, 1), (.068, -.085, 1), (.036, -.105, 1), (.006, -.086, 1), (-.026, -.106, 1), (-.068, -.088, 1)], .010, w, bev=.001); bar(-.050, .004, -.012, -.004, .020, .080, g, 0); [bar(a, .050, -.012, -.004, z, z + .012, g, 0) for a, z in ((.016, .066), (.016, .042), (.016, .018), (-.050, -.012), (-.050, -.042))]
            with group((.028, -.016, .010), (0, .42, 0)): bar(-.034, .034, -.012, .004, -.105, .090, t, .004); cyl((0, -.014, .090), .036, .008, mat('#D9AE78', .8, 0, 0), (PI / 2, 0, 0), .001).scale = (1, .55, 1); cyl((0, -.019, .090), .021, .006, g, (PI / 2, 0, 0), .001).scale = (1, .5, 1)        # a cardboard tube
            cyl((.138, -.014, .022), .062, .010, mat('#CBA468', .8, 0, 0), (PI / 2, 0, 0), .002); [tube([(.138 + .056 * math.cos(a + o), -.022, .022 + .056 * math.sin(a + o)), (.138 + .012 * math.cos(a + 1.57), -.026, .022 + .012 * math.sin(a + 1.57)), (.138 - .056 * math.cos(a - o), -.022, .022 - .056 * math.sin(a - o))], .0052, t) for a, o in ((.5, .5), (.5, 0), (.5, -.5), (2.1, .3), (2.1, -.3))]; tube([(.150, -.018, -.036), (.170, -.018, -.066), (.130, -.018, -.088), (.150, -.018, -.106)], .0065, t)     # a ball of string
        return
    contact(cx, cy, .44, .36, k=.6); rnd = random.Random(12); z = H * .84; mesh('bed', [(cx + .33 * math.cos(2 * PI * i / 40), cy + .25 * math.sin(2 * PI * i / 40), z - .02) for i in range(40)], [tuple(range(40))], mat('#8C877C', .95, .1, .3, 20)); tone = [mat(h, .9, .02, .05) for h in ('#E6E1D5', '#CFCABD', '#BCC6D0', '#DDD0B2')]
    o = cyl((cx - .13, cy - .02, z + .035), .050, .26, mat('#A9825A', .8, .05, .05), (PI / 2 - .5, 0, .7), .004); d = V((math.sin(.7) * math.cos(.5), -math.cos(.7) * math.cos(.5), math.sin(.5)))      # fixed among the scraps: a tube's end, a bit of string
    e = V((cx - .13, cy - .02, z + .035)); cyl(e + d * .131, .036, .004, mat('#3B2C22', .9, 0, 0), (PI / 2 - .5, 0, .7), 0)
    tube([V((cx + a, cy + b, z + .052 + c)) for a, b, c in ((.02, .08, -.02), (.09, .10, .01), (.16, .04, .008), (.10, -.02, .012), (.05, .03, .014), (.13, .09, .012), (.20, .08, -.01))], .009, mat('#B98A4E', .9, 0, 0))
    for i in range(80):                                                     # torn, crumpled bits of paper: the scraps lie on them
        a, r = rnd.uniform(0, 2 * PI), math.sqrt(rnd.random()); q = V((cx + .28 * r * math.cos(a), cy + .20 * r * math.sin(a), z + rnd.uniform(-.01, .035))); n = 5; s = rnd.uniform(.05, .08); pt = [V((s * rnd.uniform(.7, 1.1) * math.cos(2 * PI * j / n), s * rnd.uniform(.7, 1.1) * math.sin(2 * PI * j / n), rnd.uniform(-.02, .02))) for j in range(n)]
        o = mesh('scrap', [V((0, 0, .022))] + pt, [(0, 1 + j, 1 + (j + 1) % n) for j in range(n)], rnd.choice(tone), False); o.location = q; o.rotation_euler = (rnd.uniform(-.5, .5), rnd.uniform(-.5, .5), rnd.uniform(0, 6))


# ---------- light
def lights():
    """Off: moonlight from the round window and one weak warm glow from the stairs. On: amber pools from the string lights, the lanterns and the floor lamp, blue in the corners."""
    old = set(bpy.data.objects); light('SUN', (-3, -8, 9), S['sun'], S['sun_col'], .3, (2, 0, 0)); light('AREA', (5.5, -7, 6), S['fill'], S['fill_col'], 5, (2, -1, 1)); lib.ambient(S['amb_col'], S['amb'])
    light('AREA', (1.95, -1.0, z_at(170, -.35)), S['moon'], '#A9C8FF', .8, (1.95, -3.5, 0)).data.spread = math.radians(48)                      # the moon through the window, on the rug
    light('AREA', (5.0, -3.0, 1.0), S['stair'], '#FF9C42', .8, (3.2, -.6, 2.3)).data.spread = math.radians(80)
    if S['cool']: light('AREA', (2.5, -3.0, 3.6), S['cool'] * .55, '#B4C8F4', .8, (3.3, -.9, 1.95)).data.spread = math.radians(40)       # and a little on the form's neck
    if S['cool']: light('AREA', (1.4, -4.6, 2.2), S['cool'], '#A9C0F4', 1.6, (1.3, -.4, .9)).data.spread = math.radians(75)          # moonlight thrown back by the rug: shelf, lower wall, suitcase
    k = S['pools']
    if k:
        with standing(): lx, a, b = 1.76, P(176, 442, -.20), P(176, 398, -.20)
        for p, e in ((a, 14), (b, 4.5)): light('POINT', p + V((0, -.5, 0)), e * k, '#FFC058', .10)
        light('AREA', (1.9, -1.4, 3.0), 37 * k, '#FFBE4A', .8, (2.0, -3.7, 0)).data.spread = math.radians(84)
        for x in (156, 206, 256):                                           # the lanterns' pools on the wall, behind their signs
            light('POINT', P(x, 282, -.085), 2.1 * k, '#FFB43C', .04); halo(P(x, 282, -.024), 1, '#FFA82E', .62, 0); o = max((o for o in bpy.data.objects if o.name.startswith('halo')), key=lambda o: o.session_uid); o.rotation_euler = (PI / 2, 0, 0); o.scale = (.40, .46, 1)
        for s in (-1, 1):
            for t in (.10, .34, .58, .82): light('POINT', P(195 + s * (160 - 128 * t), 226 - 232 * t + 8, -.36), 1.5 * k, '#FFC052', .08)
        light('AREA', (2.4, -3.1, 2.6), 9 * k, '#FFC45C', .6, (2.38, -2.3, .9)).data.spread = math.radians(60)                                 # the present's place
    for o in set(bpy.data.objects) - old: o.visible_camera = False


def build():
    architecture(); string_lights(); garland(); window(); wreath_spot(); reel_board(); peg_rail(); lantern_hooks(); sled_hooks(); skates_spot(); toy_shelf(); rug()
    with standing():
        shelf_unit(); floor_lamp(); suitcases(); dress_form(); basket(False); contact(2.38, -1.72, .86, .62, k=.7); contact(2.38, -2.12, .80, .17, .004, k=.6); contact(.76, -2.0, .72, .30, k=.35)
        with front_layer(): horse(); trunk(); basket(True)
    lights()


# ---------- output
def render(state, layer, px, samples, out, crop=None, threads=2):
    global S; S = lr.S = STATES[state]; t = time.time(); lr.SPRIGS.clear(); lr.GLOWS.clear()
    s = lib.reset(); s.view_settings.exposure = S['expo']; s.cycles.max_bounces = 6; s.cycles.transparent_max_bounces = 24
    s.render.threads_mode = 'FIXED'; s.render.threads = threads
    s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = .012; s.cycles.sample_clamp_indirect = 6
    lr.FRONT_OBJECTS.clear(); build(); rect = crop or RECT
    if layer == 'front': rect = crop or FRONT; bake.only_visible(lr.FRONT_OBJECTS)
    bake.room_camera(rect, px); print('built', round(time.time() - t, 1), len(bpy.data.objects), flush=True)
    os.makedirs(out, exist_ok=True); bake.render(os.path.join(out, f'{layer}-{state}.png'), samples); print('rendered', layer, state, round(time.time() - t, 1), flush=True)


def feather(im, px, x0=FRONT[0]):
    """Softens the front layer's edge by about a third of a room unit, so that it melts into the same pixels of the room picture, and lets it go out at the sides with that picture (lr.fade)."""
    import numpy as np
    from PIL import Image, ImageFilter
    a = im.getchannel('A').filter(ImageFilter.GaussianBlur(.3 * px)).point(lambda v: max(0, min(255, round((v - 40) * 255 / 200)))); X = x0 + (np.arange(im.width) + .5) / px
    m = np.clip(np.minimum(RECT[0] + RECT[2] - X, X - RECT[0]) / lr.FADE - .04, 0, 1); im = im.copy(); im.putalpha(Image.fromarray((np.asarray(a) * m * m * (3 - 2 * m)).round().astype('uint8'))); return im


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
    bake.write_manifest(path, data)
    if data.get('items'): clip_shadow(R, 'photo-album', 141.5)
    print({f: os.path.getsize(os.path.join(R, f)) for f in sorted(os.listdir(R)) if f.endswith('.webp')}, data['front'])


if __name__ == '__main__':
    a = dict(x.split('=', 1) for x in sys.argv[1:])
    if 'publish' in a: publish(a['publish'], int(a.get('q', 82)), a.get('to'))
    elif 'thumb' in a:
        from PIL import Image
        im = Image.open(a['thumb']).convert('RGB'); lr.thumb(im, im.width / 390, a.get('to') or os.path.join(HERE, 'render'), (0, 0))
    else: render(a.get('state', 'on'), a.get('pass', 'room'), float(a.get('px', 1)), int(a.get('samples', 24)), a.get('out', '/tmp/attic'), [float(v) for v in a['crop'].split(',')] if 'crop' in a else None, int(a.get('threads', 2)))
