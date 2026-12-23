"""Santa's toy workshop at night: the complete set, in two light states and two layers, from one model.

python scene.py state=on|off pass=room|front|gifts-sleigh|gifts-sack px=2.5 samples=64 out=<dir> [crop=x,y,w,h] [threads=2]     renders <dir>/<pass>-<state>.png
python scene.py publish=<dir> [q=82] [to=<render dir>] [items=<item manifest>]     PNGs of <dir> -> room, front and gifts WebP, the thumb and the room's keys of render.json (lit-lantern comes from scene_items.py)
python scene.py thumb=<composed 390 x 844 picture of the tidy room> [to=<render dir>]

One function per piece. Every spot, cue and occluder follows targets.json (SPOT, CUE); a number in a comment such as "ry 318" is a room coordinate.
Camera, bleed and helpers are the living room's (../living-room/scene.py, imported as lr). Kit: .claude/skills/scene-art/kit. Patterns: motifs.py, shared with the items.

The wall meets the floor at ry 535 (lib.FLOOR). Depths (y): wall 0, shelves -.36, beam -.34, workbench -.62, stove -.20..-.86, crate -1.90..-2.54, sack -2.3, sleigh -2.5..-3.1.
Order of the light: off = blue dusk, only the stove's fire glows. On = string lights, bench lamp and stove, golden.
"""
import importlib.util, json, math, os, random, sys, time
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, '../../../.claude/skills/scene-art/kit')]
import bpy
from mathutils import Vector
import bake, lib
import motifs as mo
from lib import CA, F, P, SA, ball, box, cyl, extr, gold, group, hexc, lathe, light, mat, tor, tube, wool


def _load(name, path):
    old = list(sys.path); spec = importlib.util.spec_from_file_location(name, os.path.join(HERE, path))
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); sys.path[:] = old; return m


lr = _load('living_room_scene', '../living-room/scene.py'); it = _load('items', 'items.py')
RECT, EDGE = lr.RECT, '#4A3B33'       # EDGE: the page colour beside the picture
lr.EDGE = EDGE; lib.FLOOR = 535
FRONT = [-10, 385, 530, 330]          # everything of the front layer lies inside
PI, V, FACING, z_at, mesh, Nodes, halo, contact, front_layer = lr.PI, lr.V, lr.FACING, lr.z_at, lr.mesh, lr.Nodes, lr.halo, lr.contact, lr.front_layer

LAYOUT = json.load(open(os.path.join(HERE, 'targets.json')))
ITEM = {i['id']: i for i in LAYOUT['items']}; SPOT = {k: i['target'] for k, i in ITEM.items()}
CUE = {c['id']: c['rect'] for c in LAYOUT['cues']}

# strength of every light per state
STATES = {
    'on': dict(sun=1.05, sun_col='#FFF0DC', fill=36, fill_col='#FFE0B8', amb=.40, amb_col='#C3C4D0', moon=3, sky=.95, bulbs=1.9, pools=1.0, fire=2.6, cool=0, expo=.34),
    'off': dict(sun=.66, sun_col='#B9C8F0', fill=27, fill_col='#BFC8EC', amb=.62, amb_col='#97A6D2', moon=40, sky=.80, bulbs=0, pools=0, fire=.75, cool=9, expo=.44),
}
S = STATES['on']
X0, X1 = -1.7, 5.6
WALL, OAK, OAK_D, PINE, SAGE, NAVY, LINEN = ('#B0946F', '#A88F6B', '#A18763'), '#A98459', '#66493A', '#CDB48E', '#64866F', '#26324C', '#EFE4CC'
calm = lambda h, v=False: mat(h, .6, .13, .08, 4, stretch=(6, 6, 1) if v else (1, 6, 6))
iron = lambda: mat('#3A3F4C', .45, .05, .06, metal=.35)
brass = lambda: mat('#D9A748', .34, .05, .03, metal=.6)
felt = lambda h=NAVY: mat(h, .95, .04, .2, 60, sss=0)
mid = lambda r: (r[0] + r[2] / 2, r[1] + r[3] / 2)


def plane(ry, z): return ((lib.FLOOR - ry) / 100 - z * CA) / SA       # depth of the point at height z that is drawn at ry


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


def cutout(id, y, wood_=True):
    """The mark of a single place, sunk into a board of depth y: the thing's own shape, exactly behind it, so that nothing of it shows once the thing is home.
    On planks dark brown with a hairline of worn wood, on pale boards navy. Shade under its upper edge, a little light on the lower one."""
    import numpy as np
    from PIL import ImageChops, ImageFilter
    px, m = 10, 4; odd = lambda u: 2 * round(u * px) + 1; soft = lambda i: i.filter(ImageFilter.GaussianBlur(px * .16)).point(lambda v: max(0, min(255, (v - 85) * 3))); a = outline(id, px, m); k = soft(a.filter(ImageFilter.MinFilter(odd(.5)))); e = soft(a.filter(ImageFilter.MaxFilter(odd(.6)))) if wood_ else k
    f = lambda i: np.asarray(i, float)[..., None] / 255; hx = lambda h: np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]); shade = f(ImageChops.offset(k, round(.9 * px), round(1.6 * px)).filter(ImageFilter.GaussianBlur(.7 * px))); low = 1 - f(ImageChops.offset(k, 0, -round(.8 * px)).filter(ImageFilter.GaussianBlur(.25 * px)))
    fill, light_ = ('#3A2A22', '#7A604A') if wood_ else (NAVY, '#5A6C8E'); c = hx(fill) * (.62 + .38 * shade); c = c + (hx(light_) - c) * low * shade * .75; K = f(k); rgba = np.concatenate([(hx('#A98D68') * (1 - K) + c * K).clip(0, 1), f(e)], 2); t = SPOT[id]; w, h = ITEM[id]['width'] + 2 * m, ITEM[id]['height'] + 2 * m; x, ry = t['x'] - m, t['y'] - m
    H, W = rgba.shape[:2]; im = bpy.data.images.new(id, W, H, alpha=True); im.pixels.foreach_set(np.ascontiguousarray(rgba[::-1], dtype='float32').ravel()); im.update(); n = Nodes(id); q = n.add('TexImage', image=im)
    o = mesh(id, [P(x, ry + h, y), P(x + w, ry + h, y), P(x + w, ry, y), P(x, ry, y)], [(0, 1, 2, 3)], n.done(n.add('MixShader', q.outputs['Alpha'], n.add('BsdfTransparent').outputs[0], n.principled(q.outputs['Color'], .95)).outputs[0]), False)
    for l, c in zip(o.data.uv_layers.new().data, ((0, 0), (1, 0), (1, 1), (0, 1))): l.uv = c
    o.visible_shadow = False; h = Home(id); mo.marks(id, lambda *q: P(*h.at(*q), y - .006), mat('#B79E7C' if wood_ else '#8E9DBB', .9, 0, 0, sss=0))      # its few inner lines


def nail(rx, ry, y=-.05, m=None):
    p = P(rx, ry, y); m = m or brass(); cyl(p, .016, .10, m, (PI / 2, 0, 0), .002); ball(p + V((0, -.05, 0)), .030, m, (1, .6, 1))


# ---------- architecture
WIN = (1.78, 2.88, 122, 236)          # window opening: x0, x1, top and sill in ry
BT, BB = z_at(60, -.34), z_at(82, -.34)


def architecture():
    """Honey plank wall of broad level boards with soft edges, brown floor boards, the beam with the garland."""
    rnd = random.Random(5); pl = [mat(h, .72, .10, .08, 3.2, stretch=(.7, 6, 6)) for h in WALL]; h = .285; zt = z_at(-75, 0); z = .0; a, b, t, s = WIN; z0, z1 = z_at(s, 0), z_at(t, 0)
    bar(X0, a, .02, .06, 0, zt, mat('#5B4230', .9, 0, 0), 0); bar(b, X1, .02, .06, 0, zt, mat('#5B4230', .9, 0, 0), 0); bar(a, b, .02, .06, 0, z0, mat('#5B4230', .9, 0, 0), 0); bar(a, b, .02, .06, z1, zt, mat('#5B4230', .9, 0, 0), 0)
    while z < zt:
        q = rnd.choice(pl); y = -.03 + rnd.uniform(-.004, .004)
        for u, v in (((X0, a), (b, X1)) if z + h > z0 and z < z1 else ((X0, X1),)): bar(u, v, y, .02, z + .003, z + h - .003, q, .022)
        z += h
    bar(X0, X1, -.06, 0, 0, .12, calm(OAK_D), .016)
    mesh('subfloor', [(X0, 0, -.06), (X1, 0, -.06), (X1, -7.6, -.06), (X0, -7.6, -.06)], [(0, 3, 2, 1)], mat('#3A2A20', .9, 0, 0)); fl = [mat(h, .70, .12, .09, 4, stretch=(.8, 7, 7)) for h in ('#8F7663', '#866D5A', '#98806C', '#7E6654')]
    for r in range(17):
        x = X0 - rnd.random() * 1.5
        while x < X1: L = 1.9 + rnd.random() * 1.3; box((x + L / 2, -.2 - r * .44, -.05 + rnd.uniform(-.003, .003)), (L - .006, .428, .1), rnd.choice(fl), .012); x += L
    bar(X0, X1, -.34, 0, BB, BT, calm(OAK_D), .030)
    for x in (-.55, 1.20, 3.05, 4.6): bar(x - .07, x + .07, -.34, 0, BB - .10, BT + 1.2, calm('#6C4830', True), .020)
    for x in (-.55, 1.20, 3.05, 4.6): [cyl((x, -.35, z), .018, .014, iron(), (PI / 2, 0, 0), .004) for z in (BB + .05, BT - .05)]


def bulb(p, r=.034):
    b = S['bulbs']; ball(p, r, mat('#FFC445', .4, 0, 0, emit=b) if b else mat('#C9BFA6', .12, .03, 0), (1, 1, 1.35)); cyl((p[0], p[1], p[2] + r * 1.5), r * .55, r * .9, brass(), bev=0)
    if b: halo(p, r * 6.5, '#FFB02E', .46, .1)


def garland():
    """Fir garland along the beam with a string of warm bulbs under it, in even bows."""
    rnd = random.Random(8); xs = [X0 + .05 * i for i in range(147)]; line = [P(x * 100, 79 + 12 * abs(math.sin((x - .10) * PI / .95)) ** .9, -.40) for x in xs]
    for p in lr.along(line, .040): a = rnd.uniform(0, 2 * PI); s = rnd.choice((-1, 1)); lr.put_sprig(rnd, p, (s * .9, -.40 + .35 * math.cos(a), .55 * math.sin(a)), rnd.uniform(.14, .19), 'fine', 1.10)
    red = mat('#B4322F', .35, .04, 0)
    for i, p in enumerate(lr.along(line, .34)): [ball(p + V((d[0], -.10, d[1])), .021, red) for d in ((-.020, 0), (.022, .012), (.002, -.026))]
    cord = [P(x * 100, 91 + 15 * abs(math.sin((x - .10) * PI / .95)) ** .9, -.44) for x in xs]; tube(cord, .0075, lr.WIRE())
    for p in lr.along(cord, .235): bulb(p + V((0, -.02, -.055)))


def reindeer():
    """A reindeer's head sawn from pale wood on the wall, between the lamps and the cork board: antlers ry 117, chin ry 142 (the header of the game covers the beam)."""
    w, w2, k = calm('#C7A877'), calm('#74502F'), mat('#2B2026', .4, 0, 0)
    with group(P(343, 142, -.05), (0, 0, 0), .62):
        extr([(-.045, 0), (.045, 0), (.062, .05), (.060, .11), (.085, .20), (.060, .265), (0, .28), (-.060, .265), (-.085, .20), (-.060, .11), (-.062, .05)], .07, w, bev=.020); ball((0, -.055, .048), .032, mat('#A5423A', .4, .03, 0), (1.15, .8, .9))
        for s in (-1, 1):
            ball((s * .040, -.040, .170), .013, k); extr([(s * .070, .225), (s * .150, .265), (s * .165, .235), (s * .110, .195)], .035, w2, bev=.010)
            for p in (((.035, .26), (.075, .33), (.150, .37), (.190, .45)), ((.075, .33), (.070, .39), (.095, .45)), ((.150, .37), (.215, .38))): tube([(s * a, 0, b) for a, b in p], .0165, w2)


# ---------- window
def window():
    """Round-topped window: snow up to the sill, firs, a soft green aurora. The sill below is deep enough for two things to lie on (ry 200 to 240)."""
    from PIL import Image, ImageDraw, ImageFilter
    import numpy as np
    a, b, t, s = WIN; k = 8; w, h = round((b - a) * 100 * k), (s - t + 6) * k; Y, X = np.mgrid[0:h, 0:w]; u, v = X / w, Y / h; rnd = random.Random(4)
    c = np.array([14, 26, 74])[None, None] * (1 - v[..., None]) + np.array([64, 92, 158])[None, None] * v[..., None]
    for x0, amp, f, y0, wd, col, st in ((.10, .06, 5.0, .40, .24, (70, 226, 160), .72), (.0, .05, 6.4, .27, .19, (92, 214, 190), .46)):        # curtains of green light, sharp below, fading upwards
        base = y0 + amp * np.sin(u * f + x0 * 9) + .10 * (u - .5); d = base - v; g = np.where(d > 0, np.exp(-d / wd * 2.0), np.exp(-(d / .035) ** 2)) * (.72 + .28 * np.sin(u * 46 + 3 * np.sin(u * 9))) * st; c = c * (1 - g[..., None]) + np.array(col)[None, None] * g[..., None]
    im = Image.fromarray(c.clip(0, 255).astype('uint8'), 'RGB').filter(ImageFilter.GaussianBlur(4)); d = ImageDraw.Draw(im)
    for _ in range(34): x, y, q = rnd.uniform(0, w), rnd.uniform(0, h * .52), rnd.uniform(2, 5); d.ellipse((x - q, y - q, x + q, y + q), fill=(255, 248, 226))
    for y0, col, bl, amp, trees in ((.62, (96, 124, 182), 5, 20, ()), (.72, (158, 184, 226), 3, 24, ((.12, 200), (.27, 140), (.90, 210), (.76, 150))), (.86, (222, 232, 248), 2, 18, ((.985, 150),))):
        for fx, H in trees:
            L = Image.new('RGBA', (w, h), (0, 0, 0, 0)); e = ImageDraw.Draw(L)
            for i in range(4): T = H * (1 - i * .22); r = H * (.12 + .085 * i); B = h * (y0 + .05); e.polygon([(fx * w, B - T), (fx * w + r, B - T + H * .38), (fx * w - r, B - T + H * .38)], fill=(30, 62, 88, 255)); e.polygon([(fx * w, B - T), (fx * w + r * .1, B - T + H * .2), (fx * w - r * .8, B - T + H * .32)], fill=(186, 208, 238, 255))
            L = L.filter(ImageFilter.GaussianBlur(2.4)); im.paste(L, (0, 0), L)
        g = Image.new('L', (w, h)); e = ImageDraw.Draw(g); e.polygon([(0, h)] + [(x, h * y0 + amp * math.sin(x / w * 5 + y0 * 20)) for x in range(0, w + 1, 12)] + [(w, h)], fill=255); im.paste(col, (0, 0), g.filter(ImageFilter.GaussianBlur(bl)))
    arr = np.asarray(im.convert('RGBA'), dtype='float32')[::-1] / 255; img = bpy.data.images.new('night', im.width, im.height); img.pixels.foreach_set(arr.ravel()); img.pack(); n = Nodes('night'); q = n.add('TexImage', n.add('TexCoord').outputs['UV']); q.image = img
    o = mesh('pane', [P(a * 100, s + 6, .03), P(b * 100, s + 6, .03), P(b * 100, t, .03), P(a * 100, t, .03)], [(0, 1, 2, 3)], n.done(n.add('Emission', q.outputs[0], S['sky']).outputs[0]), False); o.data.uv_layers.new().data.foreach_set('uv', (0, 0, 1, 0, 1, 1, 0, 1))
    cx, R = (a + b) / 2, (b - a) / 2; zs = z_at(t + R * 100, -.03); arc = lambda r, m=26: [(cx + r * math.cos(PI * i / m), zs + r / CA * math.sin(PI * i / m)) for i in range(m + 1)]; z0 = z_at(s, -.03); W = calm('#EADDC4', True)
    def ring(r0, r1, y0, y1, m):                                           # an arch that ends at the sill
        A, B = [(cx + r0, z0)] + arc(r0) + [(cx - r0, z0)], [(cx + r1, z0)] + arc(r1) + [(cx - r1, z0)]; extr([(*p, 1) for p in B] + [(*p, 1) for p in reversed(A)], y1 - y0, m, (0, (y0 + y1) / 2, 0), bev=.010)
    A = arc(R); mesh('spandrel', [(x, -.030, z) for x, z in A] + [(x, -.030, z_at(t, 0) + .30) for x, z in A], [(i, i + 1, len(A) + i + 1, len(A) + i) for i in range(len(A) - 1)], mat(WALL[1], .72, .1, .08, 3.2, stretch=(.7, 6, 6)))
    ring(R - .030, R + .040, -.10, 0, calm(OAK_D, True)); ring(R - .065, R - .025, -.075, .0, W); y = -.055
    bar(cx - .014, cx + .014, y, y + .03, z0, zs + (R - .03) / CA, W, .004); [bar(a + .03, b - .03, y, y + .03, z_at(r, y) - .014, z_at(r, y) + .014, W, .004) for r in (164, 200)]
    y1 = -.44; z = z_at(240, y1); bar(a - .045, b + .02, y1, 0, z - .055, z, calm(OAK), .016)                                       # the sill: top ry 218 to 240


# ---------- left wall
def high_shelf():
    """Under the beam: a narrow shelf (ry 142) with pale toys that wait for their paint. Quiet on purpose: nothing here is loose."""
    y0 = -.26; z = z_at(141, y0); bar(-.02, 1.66, y0, 0, z - .050, z, calm(OAK_D), .012); w, w2, tint, t2, t3, t4 = calm('#CDB892'), calm('#B79D76'), calm('#6F9A86'), calm('#6E8CAB'), calm('#B5654E'), calm('#C99B45'); yy = -.14
    with group((.20, yy, z)):                                              # a duck on wheels, its back already painted
        ball((0, 0, .125), .115, w, (1.15, .65, .72)); ball((-.085, 0, .235), .062, w); ball((.02, -.01, .145), .098, tint, (1, .68, .62)); extr([(-.140, .245), (-.185, .222), (-.140, .210)], .05, t4, bev=.012); [cyl((x, -.075, .035), .035, .02, w2, (PI / 2, 0, 0), .006) for x in (-.075, .075)]
    with group((.60, yy, z)):                                              # a little train
        bar(-.17, .12, -.06, .06, .05, .10, w2, .010); cyl((-.055, 0, .145), .052, .19, w, (0, PI / 2, 0), .010); bar(.03, .12, -.06, .06, .09, .23, t2, .012); bar(.015, .135, -.07, .07, .225, .25, t3, .008); cyl((-.105, 0, .215), .020, .08, t3, bev=.004); [cyl((x, -.070, .042), .042, .02, w, (PI / 2, 0, 0), .006) for x in (-.11, -.01, .085)]
    with group((1.03, yy, z)):                                             # blocks, three of them
        box((-.07, 0, .062), (.12, .12, .12), w, .014); box((.07, 0, .062), (.12, .12, .12), t2, .014); box((0, 0, .180), (.115, .115, .115), t4, .014, (0, 0, .3))
    with group((1.46, yy, z)):                                             # a horse on wheels, sawn from a board
        extr([(-.13, .06, 1), (-.10, .06, 1), (-.09, .13), (.06, .13), (.07, .06, 1), (.105, .06, 1), (.105, .17), (.09, .20), (-.05, .195), (-.075, .28), (-.095, .305, 1), (-.155, .255), (-.150, .225), (-.115, .225), (-.125, .16)], .06, w, bev=.012); bar(-.15, .13, -.05, .05, .035, .06, w2, .006); bar(-.02, .06, -.036, .036, .13, .205, t3, .010); [cyl((x, -.055, .035), .033, .02, w2, (PI / 2, 0, 0), .006) for x in (-.10, .085)]


TIN_Y = -.52
def tin_shelf():
    """Shelf for the paint, clear of the window: the tins stand at ry 196 on its top (to ry 204), their cards sit on the front board (ry 205 to 229)."""
    y = TIN_Y; z = z_at(196.8, -.36); x1 = 1.68; d = calm('#8C6547'); bar(-.02, x1, y, 0, z - .06, z, d, .010); bar(-.02, x1, y - .025, y, z_at(229.5, y - .025), z - .002, d, .012)
    for x in (.03, x1 - .03): bar(x - .025, x + .025, y + .03, 0, z_at(228, y), z + .13, calm('#7A563C'), .012)
    for k in mo.TINS:
        x, ry = mid(CUE[f'card-{k}'])
        with group(P(x, ry, y - .055), FACING): mo.tin_card(k, .24, .19)
        contact(SPOT[f'tin-{k}']['x'] / 100 + .19, -.33, .20, .125, z + .002, .62)


DOLL_Y = -.34
def doll_cabinet():
    """Open cabinet with a pale back: three hollows in the shapes and sizes of the dolls. The dolls stand at ry 320."""
    y = DOLL_Y; yb = -.23; z = z_at(320.6, y + .03); zt = z_at(247, y); d, dv = mat(SAGE, .6, .08, .05, 5, stretch=(1, 6, 6)), mat(SAGE, .6, .08, .05, 5, stretch=(6, 6, 1)); bar(.02, 1.70, yb, 0, z, zt, mat('#E6D9BE', .75, .05, .05, 9), 0)
    bar(-.03, 1.745, y - .01, 0, zt, zt + .055, d, .014); bar(-.03, 1.745, y - .02, 0, z - .075, z, d, .014)
    for x in (.00, 1.715): bar(x - .028, x + .028, y + .01, 0, z - .02, zt, dv, .010)
    for x in (.58, 1.14): bar(x - .014, x + .014, y + .05, 0, z, zt, dv, .006)
    for k in ('small', 'medium', 'large'): cutout(f'doll-{k}', yb - .004, False); contact(SPOT[f'doll-{k}']['x'] / 100 + ITEM[f'doll-{k}']['width'] / 200, y + .13, ITEM[f'doll-{k}']['width'] / 190, .10, z + .002, .35)


def stove():
    """Small iron stove, its top at ry 404 to 440; in the door's arch the fire. The pipe turns into the wall under the cabinet, beside it hangs the hat to dry."""
    k = iron(); x0, x1, yf, yb = .08, .92, -.86, -.16; zt = z_at(440, yf); contact(.5, -.55, .62, .60, k=.75); dk = mat('#23262F', .5, .04, .05, metal=.3)
    bar(x0 + .05, x1 - .05, yf + .05, yb, .16, zt - .05, k, .06); bar(x0, x1, yf, yb + .02, zt - .06, zt, k, .030); bar(x0, x1, yf, yb + .02, .12, .19, k, .025)
    for x in (x0 + .10, x1 - .10): [cyl((x, y, .06), .045, .14, k, bev=.01) for y in (yf + .10, yb - .10)]
    cyl((.44, -.58, zt + .004), .19, .012, dk, bev=.004); tor((.44, -.58, zt + .008), .19, .010, k)
    y = yf + .04; cx, cz = .5, z_at(496, y); w, h = .24, .24; arch = lambda w, h: [(-w, -h, 1), (w, -h, 1)] + [(w * math.cos(PI * i / 14), h * .30 + w * .92 * math.sin(PI * i / 14), 1) for i in range(15)]
    extr(arch(w + .07, h + .06), .05, dk, (cx, y - .015, cz), bev=.012); f = S['fire']; n = Nodes('fire'); q = n.add('SeparateXYZ', n.add('TexCoord').outputs['Object']); r = n.math('ADD', n.math('ADD', q.outputs[1], n.math('MULTIPLY', n.add('TexNoise', None, None, 9.0).outputs[0], .30)), n.math('MULTIPLY', n.math('POWER', n.math('ABSOLUTE', q.outputs[0]), 1.4), 1.4))
    extr(arch(w, h), .02, n.done(n.add('Emission', n.ramp(r, ((0, '#FFE58A'), (.10, '#FFB12E'), (.26, '#F06A14'), (.44, '#8E2A0C'), (.62, '#3A1410'))), 1.5 * min(f, 1)).outputs[0]), (cx, y - .035, cz), bev=.004)
    for i in (-1, 0, 1): tube([(cx + i * .115, y - .060, cz - h), (cx + i * .115, y - .060, cz + h * .30 + w * (.86 if i == 0 else .70))], .014, dk)
    tube([(cx - w, y - .060, cz + .02), (cx + w, y - .060, cz + .02)], .014, dk); halo((cx, y - .1, cz), .55, '#FF8A1E', .34 * min(f, 1), .1); ball((cx + w + .055, y - .07, cz + .02), .030, brass()); bar(.24, .76, yf + .03, yf + .05, .20, .26, dk, .01)
    px, py, r = .24, -.34, .088; ze = z_at(352, py); pts = [V((px, py, zt)), V((px, py, ze - .12)), V((px, py + .03, ze - .03)), V((px, py + .12, ze + .03)), V((px, 0, ze + .04))]; tube(pts, r, k); [tor((px, py, z), r + .004, .014, k) for z in (zt + .02, zt + .30)]; tor((px, -.05, ze + .04), r + .035, .022, k, (PI / 2, 0, 0))


def hat_peg():
    """Between pipe and rack: a pale board with the hat's own shape and a wooden peg."""
    cutout('santa-hat', -.036); t = SPOT['santa-hat']; h = Home('santa-hat'); x, ry = h.at(.05, 0, .33); p = P(x, ry, -.08); w = calm(PINE); cyl(p, .024, .12, w, (PI / 2, 0, 0), .004); ball(p + V((0, -.065, 0)), .038, w)


# ---------- right wall
def cork_board():
    """Cork board; the list's own place is a sheet of pale paper with a pin."""
    x0, x1, r0, r1 = 292.5, 347.5, 150, 236; y = -.05; z0, z1 = z_at(r1, y), z_at(r0, y); bar(x0 / 100, x1 / 100, y, 0, z0, z1, mat('#A87B50', .95, .25, .5, 45, sss=0), .004); d = calm(OAK_D)
    for a, b, c, e in ((x0 - 2, x1 + 2, z1 - .02, z1 + .035), (x0 - 2, x1 + 2, z0 - .035, z0 + .02)): bar(a / 100, b / 100, y - .03, 0, c, e, d, .010)
    for x in (x0, x1): bar(x / 100 - .025, x / 100 + .025, y - .03, 0, z0, z1, calm(OAK_D, True), .010)
    cutout('wish-list', y - .012); t = SPOT['wish-list']; m = mat('#B79E7C', .9, 0, 0, sss=0)
    for i in range(4):                                                     # and faint ticks and lines on it
        r = t['y'] + 16 + i * 11.5; q = lambda a, b: P(t['x'] + a, r + b, y - .022); tube([q(7, 0), q(10, 3), q(15, -4)], .008, m); bar(t['x'] / 100 + .21, t['x'] / 100 + .35 - .04 * (i % 2), y - .029, y - .02, z_at(r, y) - .008, z_at(r, y) + .008, m, 0)
    ball(P(t['x'] + 21, t['y'] + 4, y - .05), .034, mat('#C2392F', .35, 0, 0), (1, .8, 1))


def lantern_hook():
    """Iron bracket from the right; under it the lantern's pale shape."""
    cutout('lantern', -.036); k = iron(); h = Home('lantern'); x, ry = h.at(0, .01, .525); y = -.16; bar(3.85, 3.93, -.05, 0, z_at(196, -.05), z_at(158, -.05), k, .012)
    tube([P(389, 164, -.05), P(384, 163, y), P(x + 6, 163, y), P(x, 165, y), P(x - 3, ry - 1, y - .01), P(x, ry + 1.4, y - .02), P(x + 4, ry - .5, y - .02)], .017, k); tube([P(389, 188, -.05), P(381, 178, y), P(x + 9, 164, y)], .012, k)


def bells_hook():
    cutout('sleigh-bells', -.036); h = Home('sleigh-bells'); faint = mat('#B79E7C', .9, 0, 0, sss=0); [tor(P(*h.at(0, -.065, .070 + i * .150), -.04), .080 * h.k, .008, faint, (PI / 2, 0, 0), (1, 1 / CA, .3)) for i in range(4)]; x, ry = h.at(0, .01, .715); k = brass(); y = -.10; bar(x / 100 - .055, x / 100 + .055, -.055, -.02, z_at(ry + 3, -.05), z_at(ry - 9, -.05), calm(OAK_D), .014)
    tube([P(x, ry - 4, -.05), P(x, ry - 3, y), P(x, ry + .8, y - .02), P(x + .6, ry + 1.0, y - .06), P(x + .6, ry - 3, y - .075)], .013, k)


def pegboard():
    """Pale pegboard over the bench: rows of holes, the hammer and the saw in dark outline, each with its two pegs."""
    x0, x1, r0, r1 = 1.795, 3.185, 253, 335; y = -.06; z0, z1 = z_at(r1, y), z_at(r0, y); m = mat('#C7CDBB', .75, .05, .04, 8); bar(x0, x1, y, 0, z0, z1, m, .010); d = calm(OAK_D); dv = calm(OAK_D, True)
    bar(x0 - .025, x1 + .025, y - .025, 0, z1 - .02, z1 + .03, d, .010); bar(x0 - .025, x1 + .025, y - .025, 0, z0 - .03, z0 + .02, d, .010); [bar(x - .020, x + .020, y - .025, 0, z0, z1, dv, .010) for x in (x0, x1)]
    hole = mat('#7F8A7C', .9, 0, 0, sss=0)
    for i in range(13):
        for j in range(8): lib.prim('hole', lambda bm: lib.bmesh.ops.create_circle(bm, cap_ends=True, segments=16, radius=.011), hole).location = P(188 + i * 10.3, 261 + j * 9.6, y - .002); bpy.context.collection.objects[-1].rotation_euler = (PI / 2, 0, 0)
    for id in ('hammer', 'saw'): cutout(id, y - .006, False)
    t = SPOT['hammer']; [nail(t['x'] + dx, t['y'] + 17, y - .05) for dx in (11, 25)]; t = SPOT['saw']; [nail(t['x'] + a, t['y'] + b, y - .05) for a, b in ((20, 11), (62, 8))]
    bar(2.36, 2.98, y - .10, y, z_at(329, y - .10), z_at(325.5, y - .10), calm(PINE), .006)                                              # a narrow ledge with chalk stubs, pale
    [cyl((q, y - .05, z_at(323.5, y - .05)), .016, l, mat(c, .9, .02, .05), (0, PI / 2, 0), .005) for q, l, c in ((2.48, .10, '#E9E4D6'), (2.63, .07, '#B9C9CC'), (2.79, .09, '#D9C7B0'))]


# ---------- workbench
BX0, BX1, BY = .97, 4.60, -.64
BZ = z_at(442, BY)
def workbench():
    """Long bench: oak top (ry 410 to 442), sage apron with a tag over each boot's place, a low shelf where the boots stand (ry 535)."""
    t, s, sv = calm(OAK), mat(SAGE, .6, .08, .05, 5, stretch=(1, 6, 6)), mat(SAGE, .6, .08, .05, 5, stretch=(6, 6, 1)); contact(2.6, -.40, 1.85, .50, k=.6)
    bar(BX0, BX1, BY - .02, 0, BZ - .10, BZ, t, .022); [bar(BX0, BX1, y - .003, y + .003, BZ - .001, BZ + .001, mat('#7C5936', .8, 0, 0), 0) for y in (-.22, -.43)]
    ya = BY + .05; bar(BX0 + .06, BX1, ya, ya + .05, z_at(486, ya), BZ - .09, s, .010); bar(BX0 + .06, BX1, ya - .014, ya, z_at(486.5, ya), z_at(484, ya), s, .004)
    for x in (BX0 + .10, 3.94): bar(x - .055, x + .055, ya - .02, ya + .10, 0, BZ - .08, sv, .014)
    for x in (BX0 + .10, 3.94): bar(x - .05, x + .05, -.12, -.02, 0, BZ - .08, sv, .012)
    zs = z_at(536, ya + .02); bar(BX0 + .04, BX1, ya, -.04, zs - .07, zs, t, .014); bar(1.0, BX1, -.045, -.03, zs, BZ - .09, mat('#8E7257', .85, .08, .05, 4, stretch=(1, 6, 6)), 0)
    for k in mo.BOOTS:
        x, ry = mid(CUE[f'tag-{k}'])
        with group(P(x, ry, ya - .040), FACING): mo.boot_tag(k, .26, .215)
        contact(SPOT[f'boot-{k}']['x'] / 100 + .21, ya + .16, .24, .14, zs + .002, .5)


def roll_rack():
    """Rack on the bench: three round holes in a thick block, a bar behind that keeps the rolls upright, in front of each hole a piece of its paper. Rolls end at ry 408."""
    x0, x1, yf, yb = .95, 2.57, -.52, -.12; z = z_at(410, yf) ; m, d = calm(PINE), calm(OAK_D); contact((x0 + x1) / 2, (yf + yb) / 2, 1.0, .30, BZ + .002, .6); bar(x0, x1, yf, yb, BZ + .002, z, d, .018)
    for x in (x0 + .04, x1 - .04): bar(x - .03, x + .03, yb - .06, yb, z - .02, z_at(366, yb - .03), calm(OAK_D, True), .012)
    bar(x0 + .02, x1 - .02, yb - .05, yb - .01, z_at(378, yb - .05), z_at(368, yb - .05), d, .012)
    for k in mo.ROLLS:
        t = SPOT[f'roll-{k}']; x = t['x'] / 100 + .13; y = plane(403.2, z) + .136; tor((x, y, z + .001), .148, .013, m, sc=(1, .92, .6)); o = cyl((x, y, z + .003), .142, .004, felt('#1D2233'), bev=0); o.scale = (1, .92, 1); tor((x, yb - .055, z_at(373, yb - .05)), .150, .014, m, (0, 0, 0), (1, .5, 1))
        cx, ry = mid(CUE[f'swatch-{k}'])
        with group(P(cx, ry + .8, yf - .035), FACING): mo.roll_swatch(k, .26, .205)


def toy_stand():
    """Low plinth on the bench with a pale back board: the robot's and the drum's own dark shapes. They stand at ry 418."""
    y = -.34; z = BZ + .075; x0, x1 = 2.575, 3.735; d = calm(OAK_D); contact((x0 + x1) / 2, -.2, .70, .26, BZ + .002, .6); bar(x0, x1, y, -.02, BZ, z, d, .014); yb = -.22; zt = z_at(357, yb); bar(x0 + .02, x1 - .02, yb, -.03, z, zt, mat('#E6D9BE', .75, .05, .05, 9), .012); bar(x0, x1, yb - .02, -.02, zt, zt + .045, d, .012)
    faint = mat('#7C8AA6', .9, 0, 0, sss=0); t = SPOT['drum']; e = lambda a, rx, rz, cy: P(t['x'] + 25 + rx * math.cos(a), t['y'] + cy - rz * math.sin(a), yb - .012); tube([e(2 * PI * i / 24, 19, 7.5, 15) for i in range(24)], .008, faint, True); zz = [P(t['x'] + 6 + 38 * i / 6, t['y'] + (27 if i % 2 else 38) - 4 * abs(i - 3) / 3, yb - .012) for i in range(7)]; [tube([a, b], .008, faint) for a, b in zip(zz, zz[1:])]
    for id in ('robot', 'drum'): cutout(id, yb - .006, False); contact(SPOT[id]['x'] / 100 + ITEM[id]['width'] / 200, plane(415, z), ITEM[id]['width'] / 185, .10, z + .002, .35)


def vice():
    """Iron vice on the bench's front, left."""
    k, s = mat('#3B4048', .4, .05, .05, metal=.4), mat('#B9C2CC', .3, .03, 0, metal=.5); x = 1.19; y = BY - .03; z = BZ - .05
    bar(x - .13, x + .13, y - .09, y + .02, z - .17, z + .075, k, .022); bar(x - .13, x + .13, y - .25, y - .16, z - .15, z + .075, k, .022); bar(x - .11, x + .11, y - .165, y - .09, z + .02, z + .066, s, .004); cyl((x, y - .22, z - .07), .034, .34, s, (PI / 2, 0, 0), .006); cyl((x, y - .40, z - .07), .046, .05, s, (PI / 2, 0, 0), .010); tube([(x - .13, y - .40, z - .025), (x + .13, y - .40, z - .115)], .015, s); [ball((x + a, y - .40, z - .07 - b), .026, s) for a, b in ((-.13, -.045), (.13, .045))]


def shavings():
    """Curls of planed wood under and beside the bench, a few drops of paint: small and flat, so that nobody takes them for something loose."""
    rnd = random.Random(21); m = [mat(h, .7, .06, .05) for h in ('#D2AE7C', '#C49E6C', '#DDBD8E')]
    for x, ry, k, w in ((222, 577, 46, .115), (99, 576, 22, .050)):         # two swept heaps
        for i in range(k):
            t = rnd.random() ** .8; b = rnd.uniform(0, 6.3); c = F(x, ry) + V((w * t * math.cos(b), 1.5 * w * t * math.sin(b), .012 + .055 * (1 - t))); a = rnd.uniform(0, 6); R = rnd.uniform(.016, .026); e = V((rnd.uniform(-.5, .5), rnd.uniform(-.5, .5), 1)).to_track_quat('Z', 'Y')
            tube([c + e @ V((R * math.cos(a + j * .9), R * math.sin(a + j * .9), .004 * j)) for j in range(5)], .0055, rnd.choice(m))
    for x, ry, r, c in ((240, 566, .026, '#5C8FA8'), (246, 569, .014, '#5C8FA8'), (235, 569, .011, '#5C8FA8'), (98, 590, .024, '#C9A24A'), (103, 594, .012, '#C9A24A')):
        q = F(x, ry); cyl((q.x, q.y, .003), r, .006, mat(c, .35, .03, 0), bev=.002)


def rug():
    """Round braided rug, oatmeal with a muted blue and rust edge."""
    c = F(195, 745); A = 1.74; B = 1.50; n = 19; step = .088; knit = lambda h: mat(h, .95, .06, .45, 34, sheen=.25); contact(c.x, c.y, A * 1.05, B * 1.06, .001, .4); cyl((c.x, c.y, .008), 1, .016, knit('#B9A684'), bev=0).scale = (A - .05, B - .05, 1)
    ring = {0: '#55738F', 1: '#55738F', 3: '#8C5B50', 5: '#55738F'}
    for i in range(n): a, b = A - step * (i + .5), B - step * (i + .5); b > .02 and lr.braid(c.x, c.y, a, b, step * .56, knit(ring.get(i, '#C6B594' if i % 2 else '#C0AE8C')), .02)


# ---------- front layer
CR = (.07, .87, -2.54, -1.88, .69)
def crate(front):
    """Open pine crate for the scraps: back rim ry 569, front rim ry 602, foot ry 662. front: only the boards towards the viewer with the sign."""
    x0, x1, yf, yb, h = CR; m, m2 = calm('#C79F6C'), calm('#A97C4C', True); n = 3; b = h / n
    if front:
        for i in range(n): bar(x0, x1, yf, yf + .04, i * b + .006, (i + 1) * b - .006, m, .010)
        for x in (x0 + .045, x1 - .045): bar(x - .040, x + .040, yf - .028, yf, .005, h - .004, m2, .010); [ball((x, yf - .03, (i + .5) * b), .011, mat('#6D665C', .4, 0, 0), (1, .5, 1)) for i in range(n)]
        c = CUE['crate-sign']; x, ry = mid(c)
        with group(P(x, ry, yf - .062), FACING): mo.crate_sign(c[2] / 100, c[3] / 100)
        return
    contact((x0 + x1) / 2, (yf + yb) / 2, .56, .46, k=.65); in_ = calm('#8E6A44'); bar(x0 + .02, x1 - .02, yf + .03, yb, .0, .04, mat('#4B3422', .9), 0)
    for i in range(n): bar(x0, x1, yb - .03, yb, i * b + .006, (i + 1) * b - .006, in_, .010); [bar(x, x + .035, yf + .03, yb, i * b + .006, (i + 1) * b - .006, in_ if i < n - 1 else m, .010) for x in (x0, x1 - .035)]
    rnd = random.Random(12); tone = [mat(q, .85, .05, .05) for q in ('#BC9560', '#AA8250', '#CBA874', '#987043')]; zb = h * .74; bar(x0 + .03, x1 - .03, yf + .035, yb - .03, .04, zb - .02, mat('#8A6438', .95, .15, .3, 20), 0)
    for i in range(240):                                                    # wood wool: the scraps lie on it
        p = V((rnd.uniform(x0 + .09, x1 - .09), rnd.uniform(yf + .08, yb - .08), zb + rnd.uniform(-.025, .030))); a = rnd.uniform(0, 6.3); l = rnd.uniform(.05, .08); d = V((math.cos(a), math.sin(a) * .8, 0)); q = V((-d.y, d.x, 0)); c = lambda v: V((min(x1 - .05, max(x0 + .05, v.x)), min(yb - .045, max(yf + .06, v.y)), v.z))
        tube([c(p - d * l), c(p - d * l * .3 + q * .02 + V((0, 0, .018))), c(p + d * l * .4 - q * .02), c(p + d * l + V((0, 0, .012)))], .0105, rnd.choice(tone))


SACK = (1.56, -2.30)
def sack(front):
    """Big open burlap sack: belly x 110 to 202, rolled rim ry 580 to 608, foot ry 668. The candy-green roll starts in its mouth. front: the half towards the viewer."""
    cx, cy = SACK; H = .84; m = mat('#A98D64', .95, .10, .45, 60, sss=0); dk = mat('#6B5538', .95, .1, .4, 50, sss=0)
    prof = [(0, .37), (.05, .425), (.18, .455), (.36, .462), (.54, .440), (.70, .390), (.80, .350), (.84, .340)]; N = 72; a0, a1 = (PI, 2 * PI) if front else (0, PI)
    r_ = lambda z: next(b[1] * t + a[1] * (1 - t) for a, b in zip(prof, prof[1:]) if a[0] <= z <= b[0] + 1e-9 for t in ((z - a[0]) / (b[0] - a[0]),)); fold = lambda a, z: 1 + .026 * math.sin(a * 9 + 2.2 * z) * (.35 + z) + .014 * math.sin(a * 5 - 4 * z + 1)
    p = lambda a, z, o=0: V((cx + (r_(z) + o) * fold(a, z) * math.cos(a), cy + (r_(z) + o) * .80 * fold(a, z) * math.sin(a), z + (.018 * math.sin(a * 3 + .6) if z > .6 else 0)))
    rows = 24; v = [p(a0 + (a1 - a0) * i / N, H * j / rows) for j in range(rows + 1) for i in range(N + 1)]; o = mesh('sack', v, [(j * (N + 1) + i, j * (N + 1) + i + 1, (j + 1) * (N + 1) + i + 1, (j + 1) * (N + 1) + i) for j in range(rows) for i in range(N)], m if front else dk); q = o.modifiers.new('s', 'SOLIDIFY'); q.thickness = .03; q.offset = 0
    for d, z, r in ((.022, H - .020, .038), (.030, H - .075, .030)): tube([p(a0 + (a1 - a0) * i / 40, z, d) for i in range(41)], r, m)            # the rolled rim
    if front:
        patch = mo.paint('#7E9A8C'); c = p(1.60 * PI, .30, .012); st = mat('#E9DCC0', .9, 0, 0)                       # a sewn-on patch
        with group(c, (0, .10, .30)): extr(rounded(.20, .19, .02), .02, patch, bev=.004); [box((a * .115 * (1 - e) + e * b * .07, -.012, e * a * .108 + (1 - e) * b * .06), (.030 if not e else .012, .010, .012 if not e else .030), st, .003) for a in (-1, 1) for b in (-1, 0, 1) for e in (0, 1)]
        rope = mat('#D9C08E', .9, .05, .2, 50); tube([p(PI + PI * i / 40, .655, .020) for i in range(41)], .017, rope)
        k = p(1.42 * PI, .655, .045); [tube([k, k + V((s * .06, -.01, .03)), k + V((s * .09, -.01, -.02)), k + V((s * .03, 0, -.01))], .013, rope) for s in (-1, 1)]; tube([k, k + V((-.02, -.02, -.08)), k + V((-.04, -.02, -.16))], .013, rope); tube([k, k + V((.03, -.02, -.07)), k + V((.03, -.02, -.13))], .013, rope); ball(k, .026, rope)
        return
    contact(cx, cy, .60, .48, k=.65); mesh('dark', [(cx + .33 * math.cos(2 * PI * i / 40), cy + .26 * math.sin(2 * PI * i / 40), H * .62) for i in range(40)], [tuple(range(40))], mat('#3A2C1E', .95, 0, 0))



SL = (-2.52, -3.06)                    # far and near side
def sleigh(front):
    """Santa's new sleigh, its nose towards the room: near side board ry 618 to 664 with the curled dash, runner ry 680 to 689. The nose is painted green, the rest is still bare wood. front: the near side; the far side and the floor belong to the room."""
    y = SL[1] if front else SL[0]; Z = lambda r: z_at(r, SL[1]); X = lambda x: x / 100; g, w, w2, gd = mat('#2F6B52', .42, .06, .04, 6), calm('#D3AC78'), calm('#B98C58'), mat('#E0B050', .35, .03, 0, metal=.45)
    body = [(247, 603), (249, 594), (256, 589), (265, 591), (270, 598), (270, 607), (266, 611), (272, 616), (286, 618.5), (310, 619), (326, 618), (336, 612), (348, 604), (364, 600), (392, 598), (440, 592), (520, 586, 1), (520, 664, 1), (300, 664), (276, 658), (262, 646), (253, 630)]
    def cut(pts, t, m, yy, bev=.02): o = extr([(X(p[0]), Z(p[1]), *p[2:]) for p in pts], t, m, (0, yy, 0), bev=bev); o.data.offset = -bev; return o
    if front:
        o = cut(body, .09, painted(g, w), y, .022)
        tube([V((X(x), y - .050, Z(r))) for x, r in ((258, 632), (268, 645), (280, 654), (302, 658.5), (340, 659), (400, 659), (510, 659))], .010, w2); tube([V((X(a), y - .05, Z(b))) for a, b in ((266, 609), (261, 611), (255, 606), (255, 599), (260, 596), (264, 600), (262, 604))], .012, gd)
        for x in (284, 354, 440): cut([(x - 3.5, 660, 1), (x + 3.5, 660, 1), (x + 3.0, 684, 1), (x - 3.0, 684, 1)], .06, w2, y, .008)
        tube([V((X(x), y, Z(r))) for x, r in ((520, 684.5), (420, 684.5), (320, 684.5), (270, 684.5), (254, 683), (246, 677.5), (244, 671))], .046, w2); mo.star_emblem(.105, mat('#E9D9B4', .6, .03, .03), (X(300), y - .058, Z(639)), .02)
        return
    contact(3.75, -2.80, 1.55, .52, k=.6); cut([(276, 616, 1)] + [(a, b, *c) for a, b, *c in body[9:-3]] + [(276, 660, 1)], .07, w2, y, .02); zf = Z(664); bar(2.72, 5.2, SL[1], SL[0], zf + .02, zf + .06, calm('#8A6540'), .006); bar(3.70, 5.2, SL[1] + .05, SL[0], zf + .06, zf + .30, calm('#7C8F84'), .05)
    tube([V((X(x), SL[0], Z(r))) for x, r in ((520, 684.5), (420, 684.5), (320, 684.5), (270, 684.5), (254, 683), (246, 677.5))], .040, w2); [cut([(x - 3, 660, 1), (x + 3, 660, 1), (x + 3, 684, 1), (x - 3, 684, 1)], .05, w2, y, .008) for x in (284, 354, 440)]
    bar(X(262), X(268), SL[1], SL[0], Z(640), Z(612), w2, .01)


def painted(g, w):
    """Green paint with a brushed end near x 322: a few broad brush marks, two long ones, then a band where the paint is thin; behind it the bare wood."""
    m = bpy.data.materials.get('halfpaint')
    if m: return m
    n = Nodes('halfpaint'); q = n.add('SeparateXYZ', n.add('NewGeometry').outputs['Position']); X_, Z_ = q.outputs[0], q.outputs[2]; noise = lambda fx, fz, sc: n.add('TexNoise', n.add('CombineXYZ', n.math('MULTIPLY', X_, fx), 0.0, n.math('MULTIPLY', Z_, fz)).outputs[0], None, sc).outputs[0]
    e = n.math('ADD', n.math('SUBTRACT', X_, 3.24), n.math('MULTIPLY', n.math('SUBTRACT', noise(1.2, 11.0, 1.0), .5), .34))
    for r, l, w_ in ((629, .20, .030), (647, .30, .034)):                    # the two long strokes
        b = n.math('MAXIMUM', n.math('SUBTRACT', 1.0, n.math('POWER', n.math('DIVIDE', n.math('SUBTRACT', Z_, z_at(r, SL[1] - .045)), w_), 4.0)), 0.0); e = n.math('SUBTRACT', e, n.math('MULTIPLY', b, l))
    grain = n.mix(noise(1.4, 22.0, 2.0), hexc('#B98A54'), hexc('#D5B180')); f = n.ramp(n.math('ADD', e, .5), ((.50, 0.0), (.505, .42), (.555, .52), (.565, 1.0)))
    return n.done(n.principled(n.mix(f, hexc('#2F6B52'), grain), .5))


# ---------- the finish: gifts that grow in the sleigh and the sack when everything is home, pictures of their own
GIFTS = {'gifts-sleigh': [332, 624], 'gifts-sack': [156, 606]}          # where each pile stands: it grows from there
GIFT_RECT = [90, 480, 330, 200]          # both lie inside
def gifts(name):
    from patterns import gift_model
    def g(x, ry, y, w, d, h, col, rib, yaw=0, lean=0):
        with group(P(x, ry, y), (0, lean, yaw)): gift_model(w, d, h, col, rib, 1.0)
    if name == 'gifts-sleigh':
        g(356, 590, -2.62, .44, .32, .37, '#23774F', mo.CREAM, .10); g(300, 590, -2.62, .36, .28, .30, '#3F78B5', mo.CREAM, -.12); g(391, 584, -2.74, .36, .30, .28, '#EADBBD', '#2F6FB5', -.08, .05); g(330, 616, -2.90, .62, .40, .34, lib.RED, lib.GLD, -.05)
    else:
        from patterns import big_bow
        lt = _load('living_room_items', '../living-room/items.py'); g(137, 584, -2.20, .28, .24, .28, '#3F78B5', mo.CREAM, .15, -.16); g(177, 584, -2.18, .27, .23, .24, '#23774F', mo.CREAM, -.2, .14)
        with group(P(157, 616, -2.36), (0, .05, .12), 1.25): lt.teddy()


# ---------- light
def lights():
    """Off: blue dusk from the window and the stove's weak fire. On: golden pools under the string lights, over the bench and at the stove."""
    old = set(bpy.data.objects); light('SUN', (-3, -8, 9), S['sun'], S['sun_col'], .3, (2, 0, 0)); light('AREA', (5.5, -7, 6), S['fill'], S['fill_col'], 5, (2, -1, 1)); lib.ambient(S['amb_col'], S['amb'])
    light('AREA', (2.33, -1.0, z_at(178, -.35)), S['moon'], '#A9D2F4', .8, (2.1, -3.6, 0)).data.spread = math.radians(56)
    light('POINT', (.50, -1.12, z_at(505, -1.12)), 7 * S['fire'], '#FF8A30', .12); light('AREA', (.50, -1.0, .75), 9 * S['fire'], '#FF9A40', .4, (.9, -3.0, 0)).data.spread = math.radians(120)
    if S['cool']: light('AREA', (2.4, -4.4, 2.0), S['cool'], '#A9C0F4', 1.8, (2.4, -.4, .9)).data.spread = math.radians(80)
    k = S['pools']
    if k:
        light('SPOT', (2.45, -.95, 3.7), 235 * k, '#FFD596', .30, (2.45, -.40, 1.45)).data.spot_size = math.radians(66); bpy.context.scene.objects[-1].data.spot_blend = .9
        for x in (.28, 1.05, 1.95, 2.9, 3.75): light('POINT', P(x * 100, 112, -.60), 3.4 * k, '#FFCB74', .10)
        light('AREA', (2.6, -1.5, 3.3), 4 * k, '#FFD596', .8, (2.4, -.3, 1.45)).data.spread = math.radians(100); light('AREA', (1.9, -2.2, 3.6), 34 * k, '#FFC987', 1.0, (2.0, -3.9, 0)).data.spread = math.radians(84)
        o = light('AREA', (2.5, -.32, BZ - .16), 6 * k, '#FFD596', 2.4, (2.5, -.32, .3)); o.rotation_euler = (0, 0, 0); o.data.shape = 'RECTANGLE'; o.data.size_y = .22          # into the boots' shelf
        light('AREA', (.9, -1.4, 3.3), 8 * k, '#FFD9A0', .6, (.9, -.05, 2.75)).data.spread = math.radians(110)          # tins and dolls
    for o in set(bpy.data.objects) - old: o.visible_camera = False


def build(extra=None):
    architecture(); garland(); reindeer(); window(); high_shelf(); tin_shelf(); doll_cabinet(); stove(); hat_peg(); cork_board(); lantern_hook(); bells_hook(); pegboard(); workbench(); roll_rack(); toy_stand(); vice(); shavings(); rug()
    crate(False); sack(False); sleigh(False)
    with front_layer(): crate(True); sack(True); sleigh(True)
    old = set(bpy.data.objects); extra and gifts(extra); lights(); return {o for o in set(bpy.data.objects) - old if o.type in ('MESH', 'CURVE')}


# ---------- output
def render(state, layer, px, samples, out, crop=None, threads=2):
    global S; S = lr.S = STATES[state]; t = time.time(); lr.SPRIGS.clear(); lr.GLOWS.clear()
    s = lib.reset(); s.view_settings.exposure = S['expo']; s.cycles.max_bounces = 6; s.cycles.transparent_max_bounces = 24
    s.render.threads_mode = 'FIXED'; s.render.threads = threads
    s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = .012; s.cycles.sample_clamp_indirect = 6
    lr.FRONT_OBJECTS.clear(); new = build(layer if layer in GIFTS else None); rect = crop or RECT
    if layer in GIFTS: rect = crop or GIFT_RECT; bake.only_visible(new)                          # lit and shaded by the room, but only the gifts are seen
    if layer == 'front': rect = crop or FRONT; bake.only_visible(lr.FRONT_OBJECTS)
    bake.room_camera(rect, px); print('built', round(time.time() - t, 1), len(bpy.data.objects), flush=True)
    os.makedirs(out, exist_ok=True); bake.render(os.path.join(out, f'{layer}-{state}.png'), samples); print('rendered', layer, state, round(time.time() - t, 1), flush=True)


def feather(im, px, x0=FRONT[0]):
    """Softens the front layer's edge by about a third of a room unit, so that it melts into the same pixels of the room picture, and lets it go out at the sides with that picture (lr.fade)."""
    import numpy as np
    from PIL import Image, ImageFilter
    a = im.getchannel('A').filter(ImageFilter.GaussianBlur(.3 * px)).point(lambda v: max(0, min(255, round((v - 40) * 255 / 200)))); X = x0 + (np.arange(im.width) + .5) / px
    m = np.clip(np.minimum(RECT[0] + RECT[2] - X, X - RECT[0]) / lr.FADE - .04, 0, 1); im = im.copy(); im.putalpha(Image.fromarray((np.asarray(a) * m * m * (3 - 2 * m)).round().astype('uint8'))); return im


def lips(fr, room, fx, px, e=0):
    """The near rim of the rack's holes and the wood in front of it, copied from the room picture into the front layer: they hide the foot of a roll (ry 402 to 408).
    e: the lights-off piece is this much smaller, so that its soft edge never shows as a dark line under the lights-on one."""
    import numpy as np
    from PIL import Image
    X, Y = np.meshgrid(FRONT[0] + (np.arange(fr.width) + .5) / fx, FRONT[1] + (np.arange(fr.height) + .5) / fx); m = np.zeros(X.shape)
    for k in mo.ROLLS: d = np.abs(X - SPOT[f'roll-{k}']['x'] - 13); y = 396.4 + 5.7 * np.sqrt(np.clip(1 - (d / 13.3) ** 2, 0, 1)); m = np.maximum(m, np.clip((Y - y) * 2.5 + .5, 0, 1) * np.clip((15.6 - e - d) * 2, 0, 1) * np.clip((410 - e - Y) * 2, 0, 1))
    x, y = (FRONT[0] - RECT[0]) * px, (FRONT[1] - RECT[1]) * px; c = room.crop((round(x), round(y), round(x + FRONT[2] * px), round(y + FRONT[3] * px))).resize(fr.size).convert('RGBA'); a, c = np.array(fr), np.array(c); near = np.zeros(m.shape, bool)
    for k in mo.ROLLS: near |= (np.abs(X - SPOT[f'roll-{k}']['x'] - 13) < 20) & (Y > 386) & (Y < 415)
    a[near, :3] = c[near, :3]; a[near, 3] = (m[near] * 255).round(); return Image.fromarray(a, 'RGBA')          # the wood's colour goes on under the clear pixels: no dark hairline round the piece


def pool(im, x0, y0, px):
    """Lights on, all layers alike: the workbench lifted a little (white stays white), rug, ceiling and corners a little darker. (x0, y0): room coordinates of the picture's top left corner."""
    import numpy as np
    from PIL import Image
    a = np.asarray(im, float).copy(); X, Y = np.meshgrid(x0 + (np.arange(im.width) + .5) / px, y0 + (np.arange(im.height) + .5) / px); g = np.exp(-((X - 240) / 150) ** 2 - ((Y - 415) / 85) ** 2)[..., None]; far = np.clip((np.hypot((X - 210) / 300, (Y - 420) / 420) - .42) / .75, 0, 1)[..., None]
    v = (a[..., :3] / 255) ** (1 - .24 * g) * (1 - .13 * far * far * (3 - 2 * far) - .03 * (1 - g)); a[..., :3] = v.clip(0, 1) * 255; return Image.fromarray(a.round().astype('uint8'), im.mode)


def publish(src, q=82, R=None, items=None):
    from PIL import Image
    R = R or os.path.join(HERE, 'render'); os.makedirs(R, exist_ok=True); path = os.path.join(R, 'render.json')
    im = {s: Image.open(os.path.join(src, f'room-{s}.png')).convert('RGB') for s in STATES}; px = im['on'].width / RECT[2]; im['on'] = pool(im['on'], *RECT[:2], px)
    for s in STATES: lr.fade(im[s], px).save(os.path.join(R, f'room-{s}.webp'), 'WEBP', quality=q, method=6)
    fr = {s: Image.open(os.path.join(src, f'front-{s}.png')).convert('RGBA') for s in STATES}; fx = fr['on'].width / FRONT[2]; fr['on'] = pool(fr['on'], *FRONT[:2], fx); fr = {s: lips(feather(i, fx), im[s], fx, px, .8 if s == 'off' else 0) for s, i in fr.items()}
    bb = fr['on'].getchannel('A').point(lambda a: 255 if a > 2 else 0).getbbox()
    for s in STATES: fr[s].crop(bb).save(os.path.join(R, f'front-{s}.webp'), 'WEBP', quality=q, method=6, alpha_quality=92, exact=True)
    data = json.load(open(path)) if os.path.exists(path) else {}
    data.update(room={'off': 'room-off.webp', 'on': 'room-on.webp', 'rect': RECT}, edge=EDGE, front={'off': 'front-off.webp', 'on': 'front-on.webp', 'rect': [round(FRONT[0] + bb[0] / fx, 3), round(FRONT[1] + bb[1] / fx, 3), round((bb[2] - bb[0]) / fx, 3), round((bb[3] - bb[1]) / fx, 3)]}, thumb='thumb.webp')
    os.makedirs(os.path.join(R, 'flames'), exist_ok=True); fl = []
    for k, o in GIFTS.items():                                              # the game shows a flame with from 1 only when everything is home; it grows from its origin, above the room and under the front layer
        p = os.path.join(src, f'{k}-graded.png'); g = Image.open(os.path.join(src, f'{k}-on.png')).convert('RGBA'); pool(g, *GIFT_RECT[:2], g.width / GIFT_RECT[2]).save(p); f = f'flames/{k}.webp'; fl.append({'src': f, 'rect': bake.crop_front(p, os.path.join(R, f), GIFT_RECT, Image.open(p).width / GIFT_RECT[2]), 'origin': o, 'from': 1})
    data['flames'] = fl
    if items: m = json.load(open(items)); data.update({q: m[q] for q in ('items', 'lit') if q in m})
    if items:                                                               # the broken things lie flat in the crate: clear rows below fill their picture to the box (the check wants 75 % of it)
        for i, o in ITEM.items():
            u = data['items'][i]['upright']; r = u['rect']
            if r[3] < .75 * o['height']:
                f = os.path.join(R, u['src']); g = Image.open(f).convert('RGBA'); k = g.width / r[2]; h = round((o['height'] - r[1]) * k)
                if g.height < h: n = Image.new('RGBA', (g.width, h)); n.paste(g); n.save(f, 'WEBP', quality=92, method=6, alpha_quality=100); g = n
                r[3] = round(g.height / k, 2)
    if not os.path.exists(os.path.join(R, 'thumb.webp')): lr.thumb(im['on'], px, R)
    bake.write_manifest(path, data); print({f: os.path.getsize(os.path.join(R, f)) for f in sorted(os.listdir(R)) if f.endswith('.webp')}, data['front'])


if __name__ == '__main__':
    a = dict(x.split('=', 1) for x in sys.argv[1:])
    if 'publish' in a: publish(a['publish'], int(a.get('q', 82)), a.get('to'), a.get('items'))
    elif 'thumb' in a:
        from PIL import Image
        im = Image.open(a['thumb']).convert('RGB'); lr.thumb(im, im.width / 390, a.get('to') or os.path.join(HERE, 'render'), (0, 0))
    else: render(a.get('state', 'on'), a.get('pass', 'room'), float(a.get('px', 1)), int(a.get('samples', 24)), a.get('out', '/tmp/workshop'), [float(v) for v in a['crop'].split(',')] if 'crop' in a else None, int(a.get('threads', 2)))
