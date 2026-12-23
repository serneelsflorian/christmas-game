"""Shared pattern models of the bedroom: a thing and its cue in the room use the SAME function, so they match exactly.

Units: 1 = 100 room px. Flat motifs lie in the x/z plane, centred on (0, 0, 0), and face -y. (w, h) = the panel they fill.
  books  dots  bands  stars          motif(kind, w, h)
  plush  bunny  reindeer  penguin    plush_model(kind) stands on z = 0
  ornaments  cone  bell  bird        orn_model(kind) stands on z = 0, its ring on top
Plush toys, ornaments, gown and slippers are built in their own size; FIT = the scale the bake gives them in their boxes: use it for their cues.
Cues, the others in the size of their rects in targets.json:
  book_label(kind)            label card in the gap of the shelf, centred, back at y = .03
  plush_sil(kind, m, k)       the toy's own outline as a flat piece, on z = 0, back at y = 0: fill for a recess. It is, at the scale FIT, as
                              tall on screen as the placed toy; k > 1 makes it larger (1.08 for the hole itself, 1 for the felt in it). Use it as a boolean cutter or lay it on; its material needs sss=0
  orn_tag(kind)               small wooden tag, .22 x .26, a cream field with the ornament in relief; centred, back at y = .03
  flat_like(fn, m, k)         the same trick for any model: flat_like(items.gown, m) is the patch behind the dressing gown
  teddy_patch(m)              a teddy head as felt applique for the pillow, .24 wide, centred, faces -y (turn it to lie on the pillow)
  sole(m)                     one slipper sole, toe to the right, lies on z = 0; SOLES = where the two stand on the mat (both at the scale FIT)
  envelope(w, h)              the letter, faces -y, centred: also on the plate of the mailbox
"""
import importlib.util, math, os, random, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.append(os.path.join(HERE, '../../../.claude/skills/scene-art/kit')); sys.path.append(os.path.join(HERE, '../living-room'))
import bpy
from mathutils import Vector
from lib import CA, ball, box, cyl, extr, gold, group, lathe, mat, tor, tube, wood, wool
from patterns import big_bow, patch, star_emblem
_s = importlib.util.spec_from_file_location('kitchen_motifs', os.path.join(HERE, '../kitchen/motifs.py')); _m = importlib.util.module_from_spec(_s); _s.loader.exec_module(_m)
wrap, paint = _m.wrap, _m.paint
PI = math.pi

RED, GREEN, BLUE, GOLD, CREAM, BERRY = '#C9302C', '#2A7D55', '#3F7FBF', '#F6B93B', '#FFF6E6', '#8A1B22'
PAIRS = {'dots': (RED, CREAM), 'bands': (GREEN, CREAM), 'stars': (BLUE, CREAM)}      # kind: (ground, motif)
FIT = {'bunny': .544, 'reindeer': .534, 'penguin': .558, 'gown': .782, 'slippers': .854}
BOOKS, PLUSH, ORNAMENTS = ('dots', 'bands', 'stars'), ('bunny', 'reindeer', 'penguin'), ('cone', 'bell', 'bird')


def motif(kind, w, h, m=None, y=-.01, t=.02):
    m = m or paint(PAIRS[kind][1]); tall = h > w * 1.2
    if kind == 'dots':                                                      # big dots, two by three (two by two on a square)
        n = 3 if tall else 2; r = min(w * .20, h / n * .36)
        for x in (-1, 1):
            for j in range(n): cyl((x * w * .25, y, (j - (n - 1) / 2) * h / n), r, t, m, (PI / 2, 0, 0), .003)
    if kind == 'bands':                                                     # three broad level bands
        for j in (-1, 0, 1): box((0, y, j * h * .33), (w, t, h * .17), m, .002)
    if kind == 'stars':                                                     # two stars, one above the other
        for j in ((-.5, .5) if tall else (0,)): star_emblem(min(w * .50, h * (.25 if tall else .48)), m, (0, y, j * h * .50 - w * .03), t)


def book_label(kind, w=.14, h=.22, rim=.012):
    box((0, .012, 0), (w, .034, h), paint(CREAM), .010); box((0, -.006, 0), (w - 2 * rim, .02, h - 2 * rim), paint(PAIRS[kind][0]), .003)
    motif(kind, w - 2.8 * rim, h - 2.8 * rim, y=-.018, t=.012)


def flat_like(fn, m, k=1.0, th=.012):
    """Everything fn() builds as one flat piece of material m, th thick, stretched so that seen from the camera it is as tall as the model."""
    before = set(bpy.data.objects)
    with group((0, 0, 0)) as g: fn()
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); inv = g.matrix_world.inverted(); vs, fs = [], []
    for o in list(g.children_recursive):
        if o.type not in ('MESH', 'CURVE'): continue
        e = o.evaluated_get(dg); me = e.to_mesh(); mw = inv @ e.matrix_world; b = len(vs); vs += [mw @ v.co for v in me.vertices]; fs += [[b + i for i in p.vertices] for p in me.polygons]; e.to_mesh_clear()
    for o in set(bpy.data.objects) - before - {g}: bpy.data.objects.remove(o)
    ys = [v.y for v in vs]; y0, y1 = min(ys), max(ys); s = [v.z * CA + v.y * .5 for v in vs]; s0, s1 = min(s), max(s); x0, x1 = min(v.x for v in vs), max(v.x for v in vs); cx = (x0 + x1) / 2
    v = [(cx + (p.x - cx) * k, -th * (y1 - p.y) / max(1e-6, y1 - y0), (q - s0) / CA * k - (k - 1) * (s1 - s0) / CA / 2) for p, q in zip(vs, s)]
    me = bpy.data.meshes.new('flat'); me.from_pydata(v, [], fs); o = bpy.data.objects.new('flat', me); bpy.context.collection.objects.link(o); me.materials.append(m); o.parent = g; return o


# ---------- plush toys, sitting: wool with felt; told apart by outline alone
def plush_model(kind):
    k = mat('#22161A', .2, 0, 0)
    if kind == 'bunny':                                                     # pale blue, two long upright ears
        f, l, p = wool('#8FC0E6'), wool('#FFF6EA'), mat('#F3A9B4', .8, .05, .1, 40)
        ball((0, 0, .15), .15, f, (.98, .88, 1.05)); ball((0, -.085, .15), .098, l, (1, .6, 1.12)); ball((0, -.01, .385), .128, f, (1.10, .95, .98))
        for s in (-1, 1):
            ball((s * .072, .01, .600), .060, f, (.95, .60, 2.35), (0, s * .16, 0)); ball((s * .074, -.024, .598), .036, p, (.90, .40, 2.75), (0, s * .16, 0))
            ball((s * .098, -.135, .052), .066, f, (.95, 1.45, .80)); ball((s * .166, -.055, .200), .052, f, (.85, .9, 1.55), (0, s * .62, 0)); ball((s * .052, -.124, .410), .0175, k); ball((s * .042, -.128, .345), .036, l, (1.1, .7, .85))
        ball((0, -.150, .368), .018, mat('#E57F8E', .5, 0, 0), (1.35, .8, .9))
    if kind == 'reindeer':                                                  # brown, wide branching antlers, ears to the side, a red nose
        f, l, a = wool('#8A4C26'), wool('#F1D3A6'), mat('#F0D9AE', .7, .08, .1, 20)
        ball((0, 0, .15), .15, f, (.95, .88, 1.05)); ball((0, -.085, .15), .098, l, (1, .6, 1.12)); ball((0, -.01, .385), .118, f, (1.02, .95, 1.10)); ball((0, -.105, .345), .070, l, (1.10, .85, .85))
        ball((0, -.172, .368), .032, mat('#E0302A', .3, 0, 0), (1.15, .8, 1))
        for s in (-1, 1):
            for pts in ([(.050, .485), (.085, .570), (.150, .630), (.175, .720)], [(.092, .580), (.075, .650), (.082, .705)], [(.140, .620), (.205, .640), (.240, .690)]): tube([(s * x, .01, z) for x, z in pts], .0215, a)
            ball((s * .150, .0, .445), .044, f, (1.45, .5, .80), (0, -s * .30, 0)); ball((s * .152, -.018, .444), .026, l, (1.45, .4, .75), (0, -s * .30, 0))
            ball((s * .098, -.135, .052), .066, f, (.95, 1.45, .80)); ball((s * .098, -.232, .055), .046, l, (1, .3, 1)); ball((s * .150, -.055, .205), .050, f, (.85, .9, 1.55), (0, s * .45, 0)); ball((s * .048, -.113, .428), .0175, k)
    if kind == 'penguin':                                                   # an egg without ears, white front, flippers held out, orange beak and feet
        f, l, o = wool('#2F3A55'), wool('#FFFBF2'), mat('#F59A23', .6, .05, .08, 40)
        ball((0, .0, .235), .180, f, (1.0, .86, 1.30)); ball((0, -.0, .455), .138, f, (1.06, .95, .95)); ball((0, -.062, .205), .140, l, (.98, .78, 1.28))
        for s in (-1, 1): ball((s * .052, -.078, .455), .066, l, (.95, .82, 1.05)); ball((s * .054, -.136, .475), .0185, k); ball((s * .205, -.01, .250), .058, f, (.62, .85, 2.5), (0, -s * .55, 0)); ball((s * .085, -.130, .022), .068, o, (1.05, 1.35, .38))
        lathe((0, -.115, .425), [(0, .075), (.020, .058), (.036, .020), (.040, 0)], o, (PI / 2, 0, 0))


def plush_sil(kind, m=None, k=1.0): return flat_like(lambda: plush_model(kind), m or mat('#5A3A2B', .9, .05, .1, 40, sss=0), k)


# ---------- ornaments
def orn_model(kind):
    def ring(z, r=.030): cyl((0, 0, z), .034, .030, gold(), bev=.006); tor((0, 0, z + .040), r, .010, gold(), (PI / 2, 0, 0))
    if kind == 'cone':                                                      # pointed below, overlapping scales with snow on their edges
        d, c, w = mat('#5A3018', .8, .1, .1), mat('#9C5B2C', .6, .12, .1, 20), mat('#FFFFFF', .7, .02, .1, 40, sss=.2); H = .40; prof = lambda t: .150 * math.sin(PI * min(1, .10 + .82 * t)) ** .8 * (1.05 - .1 * t)
        lathe((0, 0, 0), [(0, .0)] + [(prof(i / 14) * .75, H * i / 14) for i in range(1, 15)] + [(0, H)], d); n = 6
        for j in range(n):
            t = (j + .55) / n; q = 8 if 0 < j < n - 1 else 6
            for i in range(q):
                a = 2 * PI * (i + .5 * (j % 2)) / q; r = prof(t); L = .075 * (.75 + .5 * math.sin(PI * t)); W = 2 * PI * r / q * .62
                with group((r * .72 * math.sin(a), -r * .72 * math.cos(a), H * t + .035), (0, 0, a)):
                    def sc(u, v): x = u * 2 - 1; e = v * (1 - .28 * x * x); return x * W * (.75 + .25 * v), -.058 * e - .004, -L * e
                    patch(sc, 8, 6, c, .016); patch(lambda u, v: Vector(sc(u, .66 + .36 * v)) + Vector((0, -.010, .002)), 8, 2, w, .018)
        ball((0, 0, H - .01), .075, w, (1.1, 1.1, .45)); ring(H + .035)
    if kind == 'bell':                                                      # wide flared bell, a red bow, a clapper
        g = mat('#F2B632', .22, .02, 0, metal=.35); g2 = mat('#B87A14', .35, .02, 0)
        lathe((0, 0, .055), [(.150, .010), (.178, .0), (.182, .018), (.160, .050), (.128, .100), (.112, .170), (.100, .220), (.070, .258), (0, .272)], g); lathe((0, 0, .055), [(.150, .010), (.10, .10), (0, .2)], mat('#5E3A0C', .8, 0, 0)); tor((0, 0, .055 + .105), .126, .008, g2)
        ball((0, -.03, .040), .044, g2); ring(.345, .028)
        with group((0, -.095, .285), (.25, 0, 0)): big_bow((0, 0, -.03), mat('#CF2A2A', .4, .03, 0), .135)
    if kind == 'bird':                                                      # plump red bird from the side, tail up, a big orange beak to the left, cream breast, dark wing
        r, c, o, k = mat('#D9302B', .55, .05, .06, 40), mat('#FFF3DC', .6, .03, .05), mat('#FF9A1F', .35, 0, 0), mat('#17131A', .15, 0, 0)
        ball((.0, 0, .155), .150, r, (1.02, .82, .98), (0, -.25, 0)); ball((-.055, 0, .285), .102, r, (1, .9, 1)); ball((-.052, -.040, .130), .108, c, (.92, .80, .92), (0, -.35, 0))
        extr([(.0, -.040, 1), (.120, -.056, 1), (.128, .050, 1), (.0, .036, 1)], .045, r, (.085, 0, .215), (0, -.85, 0), .010)
        lathe((-.140, -.010, .280), [(0, .082), (.018, .058), (.040, .0)], o, (0, -PI / 2, 0)); ball((-.092, -.086, .312), .026, c, (1, .5, 1)); ball((-.094, -.098, .312), .0175, k)
        for i, q in enumerate(('#7E1717', '#B3231F')): ball((.056 + .022 * i, -.104 + .006 * i, .180 - .022 * i), .066, mat(q, .6, .05, .05), (1.35, .35, .55), (0, -.40, 0))
        for x in (-.025, .025): tube([(x, 0, .040), (x, -.01, -.005)], .010, o)
        cyl((-.030, 0, .392), .036, .032, gold(), bev=.006); tor((-.030, 0, .442), .040, .0135, gold(), (PI / 2, 0, 0))


def orn_tag(kind, w=.22, h=.26):
    """A little wooden board with a cream field; on it the ornament itself as a low relief in its own colours."""
    b = wood('#C98F55'); box((0, .014, 0), (w, .032, h), b, .014); box((0, -.004, 0), (w - .026, .010, h - .026), paint('#FFF8EA'), .004)
    H = {'cone': .475, 'bell': .425, 'bird': .490}[kind]; s = min((h - .046) / H, (w - .040) / {'cone': .32, 'bell': .37, 'bird': .42}[kind])
    with group((0, -.008, -H * s / 2)) as g: orn_model(kind)
    g.scale = (s, s * .16, s)


# ---------- the other cues
def teddy_patch(m=None):
    b, l, k = m or mat('#B5763F', .95, .1, .5, 55), mat('#F0CFA0', .95, .06, .4, 55), mat('#3A2219', .8, 0, 0); disc = lambda x, z, r, mt, y, sx=1.0: ball((x, y, z), r, mt, (sx, .10, 1))
    for s in (-1, 1): disc(s * .078, .066, .038, b, 0); disc(s * .078, .066, .020, l, -.004)
    disc(0, 0, .092, b, -.002, 1.12); disc(0, -.026, .044, l, -.010, 1.2); disc(0, -.010, .015, k, -.015, 1.3)
    for s in (-1, 1): disc(s * .040, .026, .011, k, -.012)


SOLES = ((-.060, .096), (.060, -.096))      # centre (x, y) of the two soles of the pair, in the model's own size


def sole(m, L=.42, W=.165, h=.022):
    """Lies on z = 0, centred, toe towards +x."""
    p = [(-.50, 0), (-.44, .36), (-.20, .42), (.05, .38), (.28, .50), (.45, .34), (.50, 0), (.45, -.34), (.28, -.50), (.05, -.38), (-.20, -.42), (-.44, -.36)]
    return extr([(x * L, z * W) for x, z in p], h, m, (0, 0, h / 2), (-PI / 2, 0, 0), h * .3)


def envelope(w=.34, h=.24, th=.022):
    """Cream envelope: the flap's folds drawn as raised edges, a red heart as its seal."""
    c, e = mat('#FFF4DE', .8, .03, .04), mat('#D9BE92', .8, 0, 0); box((0, 0, 0), (w, th, h), c, .006); y = -th / 2
    for s in (-1, 1): tube([(s * w * .485, y, -h * .47), (s * w * .10, y - .001, h * .02)], .0045, e)
    extr([(-w * .49, h * .49, 1), (w * .49, h * .49, 1), (w * .05, -h * .10), (-w * .05, -h * .10)], .012, mat('#FFFAF0', .8, .03, .04), (0, y - .005, 0), bev=.003); tube([(-w * .485, y - .008, h * .47), (-w * .05, y - .010, -h * .10), (w * .05, y - .010, -h * .10), (w * .485, y - .008, h * .47)], .0045, e) if 0 else [tube([(s * w * .485, y - .008, h * .47), (s * w * .045, y - .010, -h * .098)], .0048, e) for s in (-1, 1)]
    with group((0, y - .016, -h * .06)): _m.motif('heart', h * .42, h * .42, mat('#CE2B2B', .3, .02, 0), 0, .018)
