"""Renders the UI objects (V8, #74) with the scene-art kit: python render_ui.py [name ...] [samples=64] [px=3]
Same materials and light as the rooms, seen almost straight on (12 degrees down): things that hang on the wall.
Sizes are CSS px. Output: design/ui/*.webp. The papers come from paper.py. See docs/design/ui.md."""
import math, os, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, '../../.claude/skills/scene-art/kit'), os.path.join(HERE, '../scenes/living-room')]
import bpy, bmesh
import lib
from lib import box, ball, cyl, tor, tube, lathe, group, mat, wool, light, ambient, extr
from mathutils import Vector
from PIL import Image

PI = math.pi
TILT = math.radians(12)
PINE, CREAM, REDL, BRASS = '#17513B', '#FFF3D9', '#8F1C1A', '#DDB258'
enamel = lambda h: mat(h, .16, .05, .015, 9, sss=0)
brass = lambda: mat(BRASS, .3, .08, .04, 20, metal=.9)


def shoot(name, w, h, fn, tilt=TILT, px=None, q=88, shadow=False, warm=1.0, centre=True, pool=False):
    """fn builds in CSS px / 100, x right, z up, facing -y, centred on the origin. w, h: picture size in CSS px."""
    if ONLY and name not in ONLY: return
    px = px or PX
    s = lib.reset(True); fn()
    S, C = math.sin(tilt), math.cos(tilt)
    to, up, r = Vector((0, -C, S)), Vector((0, S, C)), Vector((1, 0, 0))
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = max(w, h) / 100; cam.clip_end = 100
    o = bpy.data.objects.new('c', cam); bpy.context.collection.objects.link(o); s.camera = o
    o.location = to * 20; o.rotation_euler = (PI / 2 - tilt, 0, 0)
    light('SUN', (to * 1.0 + up * 1.0 - r * .75) * 10, 2.5 * warm, '#FFF0D8', .2, (0, 0, 0))
    light('AREA', (to * .8 - up * .1 + r * .9) * 7, 110, '#FFD9B0', 5, (0, 0, 0))
    light('AREA', (to * 1.0 + up * 2.2 - r * 1.2) * 3, 26, '#FFFFFF', 1.6, (0, 0, 0))      # the window in the glaze
    ambient('#F6E3C6', .62)
    if shadow:
        me = bpy.data.meshes.new('wall'); me.from_pydata([(-6, 0, -6), (6, 0, -6), (6, 0, 6), (-6, 0, 6)], [], [(0, 1, 2, 3)])
        f = bpy.data.objects.new('wall', me); bpy.context.collection.objects.link(f); f.location.y = shadow; me.materials.append(lib.mat('#C99A6C', .9, 0, 0)); f.is_shadow_catcher = True
    s.cycles.samples = SAMPLES; s.cycles.max_bounces = 6
    s.render.resolution_x, s.render.resolution_y = round(w * px), round(h * px)
    s.render.image_settings.color_mode = 'RGBA'; s.render.filepath = TMP; bpy.ops.render.render(write_still=True)
    im = Image.open(TMP).convert('RGBA'); a = im.getchannel('A').point(lambda v: 0 if v < 10 else v); im.putalpha(a)
    b = a.getbbox(); c = im if not centre else Image.new('RGBA', im.size); centre and c.paste(im.crop(b), ((im.width - b[2] + b[0]) // 2, (im.height - b[3] + b[1]) // 2)); im = c      # centred
    if pool:        # the lamp over the table: bright under the board, dark at the edges of the screen
        import numpy as np
        A = np.asarray(im.convert('RGB'), float); H_, W_ = A.shape[:2]; y, x = np.mgrid[0:H_, 0:W_]
        g = np.exp(-(((x / W_ - .42) / .62) ** 2 + ((y / H_ - .34) / .46) ** 2)); im = Image.fromarray(np.clip(A * (.42 + .82 * g)[..., None] * np.array([1.02, 1, .96]), 0, 255).astype('uint8'))
    p = os.path.join(HERE, name + '.webp'); im.save(p, 'WEBP', quality=q, method=6, alpha_quality=90)
    print(name, im.size, os.path.getsize(p), 'bbox', im.getbbox(), 'was', b, flush=True)


def outline(w, h, notch):
    """Plate with concave corners, like an old enamel house number."""
    pts = []
    for cx, cz, a0 in ((w / 2, h / 2, 270), (-w / 2, h / 2, 360), (-w / 2, -h / 2, 90), (w / 2, -h / 2, 180)):
        seg = [(cx + notch * math.cos(math.radians(a0 - i * 9)), cz + notch * math.sin(math.radians(a0 - i * 9))) for i in range(11)]
        pts += seg
    return pts


def plate(w, h, notch, m, y=0, th=.05, bev=.02):
    cu = bpy.data.curves.new('p', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; cu.extrude = th / 2 - bev if th / 2 > bev else .001; cu.bevel_depth = bev; cu.bevel_resolution = 5
    s = cu.splines.new('POLY'); P = outline(w - 2 * bev, h - 2 * bev, notch); s.points.add(len(P) - 1); s.use_cyclic_u = True
    for q, (x, z) in zip(s.points, P): q.co = (x, z, 0, 1)
    o = bpy.data.objects.new('p', cu); bpy.context.collection.objects.link(o); cu.materials.append(m); o.location = (0, y, 0); o.rotation_euler = (PI / 2, 0, 0)
    return o


def plaque():
    plate(1.80, .47, .085, brass(), .02, .07, .022)
    plate(1.735, .405, .085, enamel(PINE), -.012, .06, .02)


def plaque_bulb():
    """The plate as it carries the bulb: its right end is round and runs into the bulb's collar (centre 163, radius 23.5)."""
    def half(w, h, notch, R, m, y, th, bev):
        P = [p for p in outline(w - 2 * bev, h - 2 * bev, notch) if p[0] < 0]; cx, R = .70, R - bev
        top = [p for p in P if p[1] > 0]; low = [p for p in P if p[1] < 0]
        pts = top[::-1] + low[::-1] if top[0][0] > top[-1][0] else top + low
        arc = [(cx + R * math.sin(math.radians(a)), -R * math.cos(math.radians(a))) for a in range(0, 181, 6)]
        lo = sorted(low, key=lambda p: math.atan2(p[1], p[0])); hi = sorted(top, key=lambda p: math.atan2(p[1], p[0]))
        ring = hi + [(p[0], p[1]) for p in lo]            # by angle: top left corner, then the lower left one
        cu = bpy.data.curves.new('p', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; cu.extrude = max(.001, th / 2 - bev); cu.bevel_depth = bev; cu.bevel_resolution = 5
        s = cu.splines.new('POLY'); Q = arc + ring; s.points.add(len(Q) - 1); s.use_cyclic_u = True
        for q, (x, z) in zip(s.points, Q): q.co = (x, z, 0, 1)
        o = bpy.data.objects.new('p', cu); bpy.context.collection.objects.link(o); cu.materials.append(m); o.location = (0, y, 0); o.rotation_euler = (PI / 2, 0, 0)
    half(1.80, .47, .085, .235, brass(), .02, .07, .022)
    half(1.735, .405, .085, .2025, enamel(PINE), -.012, .06, .02)


def dome(R, m, y=0, d=.13):
    """A glazed drawer knob, seen from the front."""
    with group((0, y, 0), (PI / 2, 0, 0)):
        lathe((0, 0, 0), [(0, -.02), (R * .93, -.02), (R * .985, .01), (R, .035), (R * .985, .065), (R * .93, .09), (R * .82, .105), (R * .74, .1), (R * .6, .098), (R * .3, .1), (0, .101)], m)


def knob(col):
    with group((0, .1, 0), (PI / 2, 0, 0)): lathe((0, 0, 0), [(0, 0), (.228, 0), (.232, .02), (.225, .045), (0, .05)], brass())
    dome(.213, enamel(col), .06)


def raised(fn, col): return lambda: fn(enamel(col))


def g_restart(m):
    r = .078; tube([(r * math.cos(math.radians(a)), 0, r * math.sin(math.radians(a))) for a in range(8, -272, -20)], .021, m)
    # arrow head at the top end (90 degrees), pointing right
    extr([(-.004, r + .054, 1), (-.004, r - .054, 1), (.068, r, 1)], .042, m, bev=.013)


def g_note(m, off=False):
    tube([(-.045, 0, -.075), (-.045, 0, .082)], .0145, m); tube([(.075, 0, -.105), (.075, 0, .108)], .0145, m)
    extr([(-.058, .1, 1), (.088, .127, 1), (.088, .07, 1), (-.058, .043, 1)], .04, m, bev=.01)
    for x, z in ((-.077, -.08), (.043, -.11)): ball((x, 0, z + .005), .042, m, (1.15, .6, .86), (0, -.35, 0))


def g_note_off(m):
    g_note(m)
    c = enamel(CREAM); tube([(-.12, -.04, .125), (.125, -.04, -.12)], .031, c); tube([(-.125, -.066, .13), (.13, -.066, -.125)], .0165, enamel(REDL))


def g_close(m):
    for s in (-1, 1): tube([(-.07 * s, 0, -.07), (.07 * s, 0, .07)], .022, m)


def g_peek(m):
    """A little framed picture."""
    w = .125; z = .095
    for a, b in (((-w, -z), (w, -z)), ((w, -z), (w, z)), ((w, z), (-w, z)), ((-w, z), (-w, -z))): tube([(a[0], 0, a[1]), (b[0], 0, b[1])], .0165, m)
    extr([(-.1, -.075, 1), (-.035, .02, 1), (.01, -.035, 1), (.045, .0, 1), (.105, -.075, 1)], .03, m, bev=.006); ball((.05, 0, .045), .022, m, (1, .6, 1))


def bulb(lit):
    """Dish with a brass ring; in it a milk glass bulb on its brass cap. Lit: the glass glows and warms the dish."""
    with group((0, .1, 0), (PI / 2, 0, 0)):
        lathe((0, 0, 0), [(0, 0), (.218, 0), (.226, .02), (.222, .06), (.2, .075), (.182, .06), (.178, .0), (0, 0)], brass())
        lathe((0, 0, 0), [(.181, .046), (.12, .026), (0, .02)], enamel('#D99A00' if lit else '#0C3324'))
    y = -.03
    g = mat('#FFDf8A', .3, 0, 0, emit=3.4, sss=0) if lit else mat('#FFF6E2', .1, .02, 0, sss=0)
    with group((0, y, .028), (0, math.radians(0), 0)):
        P = [(.046, -.075), (.05, -.06), (.066, -.035), (.092, .0), (.103, .038), (.097, .08), (.073, .115), (.04, .133), (0, .139)]; Q = [P[0]] + P + [(-.04, .133)]
        cr = lambda a, b, c, d, t: .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)
        lathe((0, 0, 0), [(max(0, cr(*(q[0] for q in Q[i:i + 4]), t / 5)), cr(*(q[1] for q in Q[i:i + 4]), t / 5)) for i in range(8) for t in range(5)] + [(0, .139)], g)
        for i in range(3): tor((0, 0, -.084 - i * .02), .043 - i * .002, .0125, brass())
        cyl((0, 0, -.1), .04, .06, brass(), bev=.004); cyl((0, 0, -.142), .024, .02, mat('#4A2F18', .5, 0, 0), bev=.004)
    if lit: light('POINT', (0, -.32, .05), .4, '#FFD98A', .1)


def bar(col, rim=None):
    """Lacquered wooden button, 9-sliced by the CSS: 120 x 56, body 52 high."""
    def f():
        m = mat(col, .3, .1, .03, 5, stretch=(1, 8, 8), sss=0); d = mat(rim or col, .4, .1, .03, 5, stretch=(1, 8, 8), sss=0)
        box((0, .03, -.022), (1.16, .16, .47), d, .075); box((0, -.045, .014), (1.13, .14, .435), m, .07)
    return f


def lock():
    b = brass(); k = mat('#3A2414', .6, 0, 0); s = mat('#B9B2A8', .25, .04, 0, metal=.9)
    tube([(-.062, 0, .0), (-.062, 0, .075), (-.044, 0, .125), (0, 0, .146), (.044, 0, .125), (.062, 0, .075), (.062, 0, .0)], .0195, s)
    box((0, 0, -.065), (.225, .095, .175), b, .04); cyl((0, -.05, -.05), .024, .02, k, (PI / 2, 0, 0), .003); box((0, -.052, -.083), (.017, .018, .05), k, .004)


def glove():
    """A red felt glove with a cream cuff; its finger points up-left and presses."""
    cu = [((0, 0, -.02), .13, (1.12, .62, 1.05)), ((.0, 0, -.12), .115, (1.1, .62, .9))]
    bm_objs = []
    m = mat('#B5302B', .95, .08, .28, 70, sheen=.5)
    def cap(a, b, r0, r1, n=9):
        for i in range(n + 1):
            t = i / n; bm_objs.append(ball([a[k] + (b[k] - a[k]) * t for k in range(3)], r0 + (r1 - r0) * t, m))
    for c, r, s in cu: bm_objs.append(ball(c, r, m, s))
    cap((-.075, -.01, .05), (-.085, -.035, .335), .056, .047, 10)                                  # index finger
    for x, z, r in ((.02, .085, .053), (.088, .06, .05), (.142, .015, .044)): cap((x * .95, .0, z - .06), (x, -.05, z), r, r); cap((x, -.05, z), (x * .98, -.085, z - .055), r, r * .92, 5)
    cap((-.1, -.02, -.07), (-.185, -.06, .06), .05, .043, 7)                                       # thumb
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); bm = bmesh.new()
    for o in bm_objs:
        me = o.data.copy(); me.transform(o.matrix_world); bm.from_mesh(me); bpy.data.meshes.remove(me)
    for o in bm_objs: bpy.data.objects.remove(o)
    me = bpy.data.meshes.new('glove'); bm.to_mesh(me); bm.free(); g = bpy.data.objects.new('glove', me); bpy.context.collection.objects.link(g); me.materials.clear(); me.materials.append(m)
    r = g.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = .009; r.use_smooth_shade = True
    s = g.modifiers.new('s', 'SMOOTH'); s.iterations = 7; s.factor = .5
    c = wool('#FFF1D6')
    for i in range(4): tor((0, 0, -.185 - i * .037), .098 + i * .003, .027, c, sc=(1.1, .72, 1))
    cyl((0, 0, -.25), .1, .15, c, bev=.02).scale = (1.1, .72, 1)


def hand():
    with group((.02, 0, .0), (0, math.radians(-20), 0)): glove()


def star(): 
    p = []
    for i in range(10):
        r = .2 if i % 2 == 0 else .108; a = PI / 2 + i * PI / 5; p.append((r * math.cos(a), r * math.sin(a), 1))
    extr(p, .1, mat('#F0B53C', .3, .05, .02, metal=.55), bev=.04)


def watch():
    """F26: a brass stopwatch on a red ribbon, the sign of the race. Hand at 10 past; a small red wedge from 12 to the hand."""
    b = brass(); R = .36
    with group((0, 0, -.1), (0, 0, 0)):
        with group((0, .06, 0), (PI / 2, 0, 0)):
            lathe((0, 0, 0), [(0, -.02), (R * .95, -.02), (R * 1.03, .02), (R * 1.05, .07), (R * 1.02, .115), (R * .95, .135), (R * .88, .12), (R * .86, .08), (0, .08)], b)
            lathe((0, 0, 0), [(R * .87, .086), (R * .5, .09), (0, .09)], enamel('#FFF3D9'))
        k = mat('#17513B', .5, 0, 0); r = enamel(REDL)
        for i in range(12):
            a = i * PI / 6; L = .055 if i % 3 == 0 else .03; q = R * .77 - L / 2
            with group((q * math.sin(a), -.032, q * math.cos(a)), (0, a, 0)): box((0, 0, 0), (.026 if i % 3 == 0 else .018, .012, L), k, .004)
        A = PI / 3; extr([(0, 0, 1)] + [(R * .5 * math.sin(A * j / 10), R * .5 * math.cos(A * j / 10), 1) for j in range(11)], .012, mat('#E9A08F', .7, 0, 0), bev=.002).location.y = -.03
        with group((0, -.05, 0), (0, A, 0)): box((0, 0, .085), (.03, .018, .29), r, .008)
        with group((0, -.055, 0), (PI / 2, 0, 0)): cyl((0, 0, 0), .04, .03, b, bev=.008)
        cyl((0, .0, R + .055), .05, .09, b, bev=.01); cyl((0, .0, R + .125), .085, .075, b, bev=.022)
        for s in (-1, 1):
            with group((s * R * .73, 0, R * .73), (0, s * PI / 4, 0)): cyl((0, 0, .055), .032, .07, b, bev=.008); cyl((0, 0, .1), .05, .045, b, bev=.014)
    tor((0, .0, .455), .085, .02, b, rot=(PI / 2, 0, 0))


def piece():
    m = mat('#D9A05A', .45, .2, .08, 5, stretch=(1, 8, 8)); 
    pts = [(-.13, -.15), (-.13, .09), (-.045, .09)] + [(-.0 + .052 * math.cos(math.radians(a)), .135 + .052 * math.sin(math.radians(a))) for a in range(230, -51, -20)] + [(.05, .09), (.13, .09), (.13, .01)] + [(.175 + .048 * math.cos(math.radians(a)), -.03 + .048 * math.sin(math.radians(a))) for a in range(140, -141, -20)] + [(.13, -.075), (.13, -.15)]
    extr([(x - .02, z, 1) for x, z in pts], .07, m, bev=.016)


def _present(z=-.31):
    """The big present of the rooms (living-room/items.py gift_final), closed."""
    import items as I
    def f():
        with group((0, 0, z)): I.gift_final()
    return f


def _opened(kind):
    """The same present in the parts of the reveal, all in one frame: 'lid' with the bow, 'box' without it (tissue in lamp
    light, all of it hidden while the lid is on), 'tissue' that springs up behind the card, 'front' that stands before it."""
    import random
    from lib import RED, GLD
    from patterns import big_bow, patch
    w, d, h = .72, .46, .40; W, D, H = w * .92, d * .92, h * .78; t = .035
    def tongue(x, y, z, hh, lean, turn, tis, p, wide=.2):
        with group((x, y, z), (lean, turn, 0)):
            patch(lambda u, v: ((u - .5) * wide * (1 - v * .3), .022 * math.sin(u * 9 + p) * (.5 + v * .8) + .03 * v * v, v * hh * (1 - .3 * abs(2 * u - 1) ** 2.2 + .05 * math.sin(u * 13 + p))), 18, 8, tis, .006)
    def f():
        m = mat(RED, .45, .1, .08, 30); r = mat(GLD, .35, .05, .05); tis = mat('#FFD79A', .85, .03, .06, 16, sss=.12); rnd = random.Random(7)
        with group((0, 0, -.31)):
            if kind == 'lid':
                box((0, 0, h * .85), (w, d, h * .3), m, w * .045); box((0, 0, h * .85), (w * .17, d + .018, h * .3 + .012), r, .01); box((0, 0, h * .85), (w + .018, d * .17, h * .3 + .012), r, .01); big_bow((0, 0, h), r, w * .5)
            if kind == 'box':
                for s in (-1, 1): box((s * (W - t - .006) / 2, 0, H / 2), (t, D - .03, H), m, .014); box((s * W / 2, 0, H / 2), (.018, d * .17, H + .006), r, .008)
                box((0, (D - t) / 2, H / 2), (W, t, H), m, .02)
                box((0, 0, H * .5), (W - t * 2, D - t * 2, .02), mat('#FFB24A', .6, 0, 0, emit=2.6, sss=0), 0)
                for i in range(9): x = (i - 4) * .057; tongue(x, .1 + rnd.uniform(-.02, .02), H * .5, .2 + rnd.uniform(-.02, .02), -.12, x * .3, tis, i * 1.7, .17)
                light('POINT', (0, -.02, H - .31 - .12), 1.7, '#FFA63C', .08)
                box((0, -d / 2 - .016, h * .85), (w, .03, h * .3), m, .01).visible_camera = False       # the lid's shade on the front
            if kind in ('box', 'front'):
                box((0, -(D - t) / 2, H / 2), (W, t, H), m, .017); box((0, -D / 2, H / 2), (w * .17, .018, H + .006), r, .008)
            if kind == 'tissue':
                for i, x in enumerate((-.22, -.13, -.04, .05, .14, .22)): tongue(x, .09 + .02 * (i % 2), H * .55, .33 + (.05 if i % 2 else -.03) - abs(x) * .2, -.1, x * .9, tis, i * 2.1, .23)
                light('POINT', (0, -.05, H - .31 - .08), 1.7, '#FFA63C', .1)
            if kind == 'front':
                for i, x in enumerate((-.2, -.1, .01, .11, .2)): tongue(x, -.135 + .012 * (i % 2), H * .6, .205 + (.03 if i % 2 else 0), .42, x * .9, tis, i * 1.3 + 2, .25)
    return f


def bow():
    from lib import GLD
    from patterns import big_bow
    big_bow((0, 0, -.17), mat(GLD, .35, .05, .05), .5)


CONFETTI = ('#C9302C', '#EDB445', '#1F6B4E', '#FFF3DC', '#EDB445', '#C9302C', '#FFF3DC', '#2E8259')


def confetti():
    """Eight bits of cut paper in a row, 26 apart: curls, folded squares, dots, foil stars."""
    from patterns import patch, star_emblem
    for i, c in enumerate(CONFETTI):
        foil = c == '#EDB445'; m = mat(c, .28 if foil else .75, .04, .02, 20, metal=.6 if foil else 0, sss=0)
        with group(((i - 3.5) * .26, 0, 0), (.35, (.5, -.4, .3, -.7, .2, .8, -.3, -.9)[i], (.4, -.5, .5, .3, -.3, -.5, .4, .2)[i])):
            if i in (0, 5): patch(lambda u, v: (.05 * math.sin(u * 9), -.05 * math.cos(u * 9), (u - .5) * .19 + (v - .5) * .05), 26, 1, m, .004)      # a curled strip
            elif i in (2, 7): patch(lambda u, v: ((u - .5) * .07, .02 * math.sin(v * PI * 2), (v - .5) * .19), 3, 14, m, .005)
            elif i == 4: star_emblem(.095, m, (0, 0, 0), .014)
            elif i == 1: cyl((0, 0, 0), .06, .006, m, (PI / 2, 0, 0), .002)
            else: patch(lambda u, v: ((u - .5) * .13, .045 * abs(u - .5) * 2, (v - .5) * .11), 8, 1, m, .005)


def phone():
    """A cream phone in a brass rim; on its screen the room's own present under the striped wall."""
    box((0, .01, 0), (.5, .06, .9), brass(), .05); box((0, -.012, 0), (.475, .06, .875), enamel(CREAM), .045)
    box((0, -.036, .1), (.405, .02, .575), mat('#EBD2A4', .9, .02, 0, sss=0), .004)
    for i in range(4): box(((i - 1.5) * .1, -.044, .1), (.035, .006, .574), mat('#DDBD87', .9, .02, 0, sss=0), .001)
    box((0, -.036, -.285), (.405, .024, .2), _wood('#B9743C', .8), .004); box((0, -.05, -.182), (.405, .016, .02), mat('#FFF3D9', .6), .004)
    with group((0, -.1, -.31), (0, 0, 0), .44): _present(0)()
    box((0, -.044, .41), (.09, .008, .012), mat('#8A6A45', .6, 0, 0, sss=0), .004)


def _wood(h, grain=1.0, st=(1, 9, 9)): return mat(h, .42, .2 * grain, .09, 5, stretch=st, sss=0)


def table():
    """The table top from above: broad oiled boards, the lamp to the top left."""
    import random
    rnd = random.Random(12); z = -4.4; i = 0; box((0, .2, 0), (9, .05, 9), mat('#1E0F07', .9, 0, 0), 0)
    while z < 4.4:
        w = rnd.choice((.98, 1.12, 1.24)); c = ('#74492F', '#6C432B', '#7B4F34')[i % 3]
        with group((0, .1, z + w / 2)): box((0, 0, 0), (6.4, .12, w - .014), _wood(c, 1.1, (.55 + .06 * i, 7, 7)), .012)
        z += w; i += 1


def tray(felt):
    """A tray from above, 200 x 200, rim 15: cut in nine by the CSS. The rim throws its shadow on the bottom."""
    def f():
        m = _wood('#C88A4C', .8); hi = _wood('#D59A5C', .8); a, r = 1.0, .15
        box((0, .06, 0), (1.9, .03, 1.9), mat('#255E47', .95, .06, .2, 60, sheen=.35, sss=0) if felt else _wood('#E6C795', .5, (.8, 8, 8)), 0)
        for s in (-1, 1):
            box((0, 0, s * (a - r / 2)), (2.0, .17, r), m, .035); 
            with group((s * (a - r / 2), 0, 0), (0, PI / 2, 0)): box((0, .001, 0), (2.0 - .0, .17, r), hi, .035)
    return f


JOBS = {
    'plaque': lambda n: shoot(n, 186, 52, plaque),
    'plaque-bulb': lambda n: shoot(n, 186, 52, plaque_bulb, centre=False),
    'knob': lambda n: shoot(n, 50, 50, lambda: knob(CREAM)),
    'knob-red': lambda n: shoot(n, 50, 50, lambda: knob(REDL)),
    'g-restart': lambda n: shoot(n, 30, 30, raised(g_restart, PINE)),
    'g-restart-cream': lambda n: shoot(n, 30, 30, raised(g_restart, CREAM)),
    'g-note': lambda n: shoot(n, 30, 30, raised(g_note, PINE)),
    'g-note-off': lambda n: shoot(n, 30, 30, raised(g_note_off, '#6E8478')),
    'g-peek': lambda n: shoot(n, 30, 30, raised(g_peek, PINE)),
    'g-close': lambda n: shoot(n, 30, 30, raised(g_close, PINE)),
    'bulb': lambda n: shoot(n, 48, 48, lambda: bulb(False)),
    'bulb-lit': lambda n: shoot(n, 48, 48, lambda: bulb(True)),
    'bar-red': lambda n: shoot(n, 120, 56, bar(REDL, '#5E1013')),
    'bar-green': lambda n: shoot(n, 120, 56, bar('#1F6349', '#123F2E')),
    'bar-cream': lambda n: shoot(n, 120, 56, bar('#FFEBC4', '#C99A5B')),
    'lock': lambda n: shoot(n, 34, 38, lock),
    'hand': lambda n: shoot(n, 62, 84, hand),
    'star': lambda n: shoot(n, 54, 54, star),
    'count-plate': lambda n: shoot(n, 50, 50, lambda: knob(PINE), px=7.6, q=78),
    'watch': lambda n: shoot(n, 84, 108, watch, px=4, q=84),
    'present': lambda n: shoot(n, 88, 84, _present(), tilt=lib.A, px=4.6, q=84, centre=False),
    **{'present-' + k: lambda n, k=k: shoot(n, 88, 84, _opened(k), tilt=lib.A, px=4.6, q=82, centre=False) for k in ('box', 'lid', 'tissue', 'front')},
    'bow': lambda n: shoot(n, 108, 64, bow, tilt=lib.A, q=84),
    'confetti': lambda n: shoot(n, 208, 26, confetti, q=80, centre=False),
    'phone': lambda n: shoot(n, 56, 96, phone),
    'table': lambda n: shoot(n, 390, 844, table, tilt=0, px=1.5, q=60, centre=False, pool=True),
    'tray': lambda n: shoot(n, 200, 200, tray(False), tilt=0, px=2, q=80, centre=False),
    'tray-felt': lambda n: shoot(n, 200, 200, tray(True), tilt=0, px=2, q=80, centre=False),
    'piece': lambda n: shoot(n, 46, 46, piece),
}

if __name__ == '__main__':
    kw = dict(a.split('=') for a in sys.argv[1:] if '=' in a); ONLY = [a for a in sys.argv[1:] if '=' not in a]
    SAMPLES, PX = int(kw.get('samples', 64)), float(kw.get('px', 3)); TMP = os.path.join(tempfile.mkdtemp(), 'ui.png')
    for n, job in JOBS.items():
        if not ONLY or n in ONLY: job(n)
