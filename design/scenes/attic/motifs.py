"""Shared pattern models of the attic: a thing and its cue in the room use the SAME function, so they match exactly.

Units: 1 = 100 room px. Flat motifs lie in the x/z plane, centred on (0, 0, 0), and face -y. (w, h) = the panel they fill.
  hats      dots  zigzag  flake      knit(kind, w, h)
  boxes     baubles  lights  angels  picto(kind, s) = the pictogram; rim_pattern(kind, w, h) = dots, stripes or nothing, on its upper edge
  lanterns  star  heart  moon        cut(kind, s) = the shape of the window
Cues, in the size of their rects in targets.json, centred, back at y = .03:
  hat_tag(kind)       .18 x .16   above the peg
  box_plate(kind)     .26 x .21   under the slot: rim pattern above, pictogram below
  lantern_tag(kind)   .172 x .292 the lantern's outline under its hook, pale unlit pane, dark shape
  flat_like(fn, m, k) any model as a flat piece, as tall on screen as the model: the recesses and dust outlines of the toy shelf
                      (items.nutcracker, items.snow_globe, items.music_box), the patches of wreath, skates and sled. Use it inside a
                      group with the scale items.FIT[id]; k > 1 makes it larger. Its material needs sss=0
"""
import importlib.util, math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.append(os.path.join(HERE, '../../../.claude/skills/scene-art/kit')); sys.path.append(os.path.join(HERE, '../living-room'))
import bpy
from lib import hexc, ball, box, cyl, extr, group, mat, tor, tube
from patterns import star_emblem
_s = importlib.util.spec_from_file_location('bedroom_motifs', os.path.join(HERE, '../bedroom/motifs.py')); _m = importlib.util.module_from_spec(_s); _s.loader.exec_module(_m)
flat_like, paint = _m.flat_like, _m.paint
PI = math.pi

RED, GREEN, BLUE, GOLD, CREAM, BERRY, BRASS, DARK = '#C9302C', '#23774F', '#3F7FBF', '#F6B93B', '#FFF6E6', '#8A1B22', '#D9A03A', '#2B2434'
HAT = {'dots': (RED, CREAM), 'zigzag': (GOLD, BERRY), 'flake': (GREEN, CREAM)}      # kind: (ground, motif)
BOX = {'baubles': RED, 'lights': GREEN, 'angels': BLUE}
HATS, BOXES, LANTERNS = tuple(HAT), tuple(BOX), ('star', 'heart', 'moon')


def knit(kind, w, h, m=None, y=-.01, t=.02):
    m = m or paint(HAT[kind][1]); r = min(w, h) / 2
    if kind == 'dots':                                                      # three fat dots in a triangle
        for x, z in ((-.50, .42), (.50, .42), (0, -.46)): cyl((x * r, y, z * r), r * .40, t, m, (PI / 2, 0, 0), .003)
    if kind == 'zigzag':                                                    # one bold zigzag line
        n = 4; p = [(w * (-.49 + .98 * i / n), h * (.20 if i % 2 else -.20)) for i in range(n + 1)]; b = h * .17
        extr([(x, z + b, 1) for x, z in p] + [(x, z - b, 1) for x, z in reversed(p)], t, m, (0, y, 0), bev=.002)
    if kind == 'flake':
        for i in range(6):
            a = PI / 2 + i * PI / 3; q = lambda s, k=0: (r * (s * math.cos(a) - k * math.sin(a)), y, r * (s * math.sin(a) + k * math.cos(a)))
            tube([q(0), q(.95)], r * .12, m)
            for k in (-1, 1): tube([q(.50), q(.78, k * .30)], r * .10, m)


def picto(kind, s, m=None, y=-.008, t=.016):
    """Pictogram of a box, s high."""
    m = m or paint(BOX[kind]); e = lambda p, yy=y: extr([(a[0] * s, a[1] * s, *a[2:]) for a in p], t, m, (0, yy, 0), bev=.002)
    if kind == 'baubles':
        cyl((0, y, -s * .11), s * .39, t, m, (PI / 2, 0, 0), .003); box((0, y, s * .31), (s * .24, t, s * .13), m, .002); tor((0, y, s * .43), s * .085, s * .034, m, (PI / 2, 0, 0))
    if kind == 'lights':                                                    # three bulbs on a sagging wire
        tube([(-s * .66, y, s * .42), (-s * .34, y, s * .27), (0, y, s * .21), (s * .34, y, s * .27), (s * .66, y, s * .42)], s * .050, m)
        for x, z in ((-.45, .27), (0, .17), (.45, .27)):
            box((x * s, y, (z - .06) * s), (s * .15, t, s * .14), m, .002); ball((x * s, y, (z - .32) * s), s * .165, m, (1, t / s * 3.2, 1.35))
    if kind == 'angels':                                                    # three plain shapes: a wide triangle, a big round head, two wings
        cyl((0, y - .004, s * .315), s * .175, t, m, (PI / 2, 0, 0), .003); e([(-.07, .10, 1), (.07, .10, 1), (.36, -.50, 1), (-.36, -.50, 1)])
        for k in (-1, 1): e([(k * .08, .06, 1), (k * .30, .22), (k * .62, .26), (k * .60, .00), (k * .42, -.16), (k * .22, -.20, 1)], y + .003)


def rim_pattern(kind, w, h, m=None, y=-.004, t=.008, n=5):
    m = m or paint(CREAM)
    for i in range(n):
        x = (i - (n - 1) / 2) * w / n
        if kind == 'baubles': cyl((x, y, 0), min(h * .32, w / n * .36), t, m, (PI / 2, 0, 0), .002)
        if kind == 'lights': q = w / n * .25; k = h * .30; extr([(x - q - k * .5, -h / 2, 1), (x + q - k * .5, -h / 2, 1), (x + q + k * .5, h / 2, 1), (x - q + k * .5, h / 2, 1)], t, m, (0, y, 0), bev=.001)


def pane(w, h, t=.010, lit=False, dead=False):
    """The lantern's window pane, faces -y, centred: a warm glow round the middle, dark towards its edge. dead: grey glass, no light."""
    if dead: return box((0, 0, 0), (w, t, h), mat('#59616F', .35, .04, 0), .003)
    n = 'pane-lit' if lit else 'pane'; m = bpy.data.materials.get(n)
    if not m:
        m = bpy.data.materials.new(n); m.use_nodes = True; nd, l = m.node_tree.nodes, m.node_tree.links; b = next(x for x in nd if x.type == 'BSDF_PRINCIPLED'); b.inputs['Roughness'].default_value = .5
        c = nd.new('ShaderNodeTexCoord'); g = nd.new('ShaderNodeVectorMath'); g.operation = 'LENGTH'; l.new(c.outputs['Object'], g.inputs[0]); d = nd.new('ShaderNodeMath'); d.operation = 'DIVIDE'; d.inputs[1].default_value = .16; l.new(g.outputs['Value'], d.inputs[0])
        r = nd.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .38; r.color_ramp.elements[0].color = hexc('#D8680C' if lit else '#C05A0C'); r.color_ramp.elements[1].position = .86; r.color_ramp.elements[1].color = hexc('#4A1E10' if lit else '#25161F'); l.new(d.outputs[0], r.inputs[0])
        l.new(r.outputs[0], b.inputs['Base Color']); l.new(r.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = .30 if lit else .22
    return box((0, 0, 0), (w, t, h), m, .003)


def cut(kind, s, m, y=0, t=.012):
    """The lantern's window: a fat star, heart or crescent, s wide."""
    if kind == 'star': star_emblem(s * .56, m, (0, y, -s * .03), t)
    if kind == 'heart': extr([(a * s * .53, b * s * .53, *c) for a, b, *c in ((0, .50, 1), (.30, .86), (.72, .84), (.94, .44), (.64, -.16), (0, -.86, 1), (-.64, -.16), (-.94, .44), (-.72, .84), (-.30, .86))], t, m, (0, y, 0), bev=.002)
    if kind == 'moon':                                                      # opens to the upper right
        R, d, q = .54, .29, .42; n = 24; th = -.55; p = []; a0 = math.acos((R * R + d * d - q * q) / (2 * R * d)); b0 = math.acos((R * R - d * d - q * q) / (2 * d * q))
        for i in range(n + 1): a = a0 + (2 * PI - 2 * a0) * i / n; p.append((R * math.cos(a), R * math.sin(a), 1))
        for i in range(1, n): b = -b0 - (2 * PI - 2 * b0) * i / n; p.append((d + q * math.cos(b), q * math.sin(b), 1))
        c, z = math.cos(-th), math.sin(-th); extr([((a * c - b * z) * s + s * .06, (a * z + b * c) * s, 1) for a, b, _ in p], t, m, (0, y, 0), bev=.002)


# ---------- the cues
def hat_tag(kind, w=.18, h=.16, rim=.014):
    box((0, .012, 0), (w, .034, h), paint(CREAM), .012); box((0, -.006, 0), (w - 2 * rim, .02, h - 2 * rim), paint(HAT[kind][0]), .004); knit(kind, w - 3 * rim, h - 3 * rim, y=-.018, t=.012)


def box_plate(kind, w=.26, h=.21):
    b = h * .30; box((0, .012, 0), (w, .034, h), paint(CREAM), .010); box((0, -.006, h / 2 - b / 2), (w, .020, b), paint(BOX[kind]), .004)
    with group((0, -.016, h / 2 - b / 2)): rim_pattern(kind, w * .92, b * .86)
    with group((0, -.004, -b / 2 - .002)): picto(kind, (h - b) * .86, y=-.004, t=.012)


def lantern_tag(kind, w=.172, h=.292):
    """A cut-out wooden lantern: cream, an unlit grey-cream window with its shape in dark blue."""
    c = paint(CREAM); W = w / 2; H = h / 2
    extr([(-W, -H, 1), (W, -H, 1), (W, -H + .030, 1), (W * .84, -H + .030, 1), (W * .84, H * .28, 1), (W * .36, H * .66, 1), (-W * .36, H * .66, 1), (-W * .84, H * .28, 1), (-W * .84, -H + .030, 1), (-W, -H + .030, 1)], .030, c, (0, .012, 0), bev=.004)
    tor((0, .012, H * .82), h * .070, h * .026, c, (PI / 2, 0, 0)); 
    box((0, -.004, -H * .27), (w * .74, .010, h * .50), mat('#AEB0AE', .5, .03, 0), .003)
    with group((0, -.012, -H * .27)): cut(kind, w * .60, mat('#26304A', .6, 0, 0))
