"""Item models of the attic. Each stands on z = 0 at the origin and faces -y; scene_items.py bakes them into their boxes of
targets.json. Motifs: motifs.py, shared with the cues in the room. The big present is the living room's."""
import math, os, random, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import motifs as mo
from motifs import BRASS, CREAM
import bpy
from mathutils import Vector
from lib import GLD, ball, box, cyl, extr, fin, gold, group, hexc, lathe, mat, tor, tube, wood, wool
import lib
from patterns import big_bow, gift_model, patch, star_emblem
PI = math.pi
BR = lambda: mat(BRASS, .32, .04, .03, metal=.25)


def curve(pts, t):
    """Smooth path through pts, t in 0..1."""
    q = t * (len(pts) - 1); i = max(0, min(int(q), len(pts) - 2)); f = q - i; g = lambda j: Vector(pts[max(0, min(len(pts) - 1, j))]); a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
    return .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3)


def gift_final(): gift_model(.72, .46, .40, lib.RED, GLD)


def clear(name, col, lo, hi, rough=.08):
    """See-through, lo opaque in the middle and lo + hi towards its outline."""
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; n.clear(); new = n.new
    t = new('ShaderNodeBsdfTransparent'); g = new('ShaderNodeBsdfPrincipled'); g.inputs['Base Color'].default_value = hexc(col); g.inputs['Roughness'].default_value = rough
    f = new('ShaderNodeLayerWeight'); f.inputs[0].default_value = .3; r = new('ShaderNodeMath'); r.operation = 'MULTIPLY_ADD'; r.inputs[1].default_value = hi; r.inputs[2].default_value = lo; l.new(f.outputs['Facing'], r.inputs[0])
    x = new('ShaderNodeMixShader'); l.new(r.outputs[0], x.inputs[0]); l.new(t.outputs[0], x.inputs[1]); l.new(g.outputs[0], x.inputs[2]); o = new('ShaderNodeOutputMaterial'); l.new(x.outputs[0], o.inputs[0]); return m


# ---------- look-alikes: hats, boxes, lanterns
def hat(kind):
    """Chunky bobble hat: fat folded brim, big fluffy pompom, the pattern large round its body."""
    g, p = mo.HAT[kind]; m, o = wool(g), wool(p if kind != 'zigzag' else CREAM); mo_ = wool(p); prof = [(.200, .0), (.208, .1), (.206, .2), (.186, .29), (.135, .365), (.06, .405), (.0, .412)]
    at = lambda a, z, e=0: (lambda r: (r * math.sin(a), -r * math.cos(a), z))(_r(prof, z) + e); n = 20; rib = lambda a: abs(math.cos(a * n / 2)) ** .6
    def body(u, v): q = curve([(r, z, 0) for r, z in prof], v); a = 2 * PI * u; r = max(0, q.x) * (.94 + .06 * rib(a)); return r * math.sin(a), -r * math.cos(a), q.y
    patch(body, n * 8, 24, m, .004)
    def brim(u, v): a = 2 * PI * u; b = 2 * PI * v; r = .212 + .024 * math.cos(b) * (.75 + .45 * rib(a)) + .008 * rib(a); return r * math.sin(a), -r * math.cos(a), .055 + .055 * math.sin(b)
    patch(brim, n * 8, 16, o, .004); cyl((0, 0, .03), .2, .03, mat('#5B5560', .9, 0, 0), bev=0)
    rnd = random.Random(5); c = Vector((0, 0, .48)); R = .098; ball(c, R * .98, o)
    for i in range(330):
        b, a = math.acos(1 - 2 * (i + .5) / 330), i * 2.39996; d = Vector((math.sin(b) * math.cos(a), math.sin(b) * math.sin(a), math.cos(b))); k = rnd.uniform(.93, 1.06)
        ball(c + d * R * k, .0125, o, (.9, .9, 1.9), (d + Vector([rnd.uniform(-.5, .5) for _ in range(3)])).to_track_quat('Z', 'Y').to_euler())
    if kind == 'dots':
        for z, off, r in ((.172, 0, .034), (.268, .5, .034)):
            for i in range(9): a = 2 * PI * (i + off) / 9; ball(at(a, z), r, mo_, (1, .35, 1), (.25 * (z > .2), 0, a))
    if kind == 'zigzag':
        k = 14; patch(lambda u, v: at(2 * PI * u, .226 + .052 * (abs(((u * k / 2) % 1) * 2 - 1) * 2 - 1) + (v - .5) * .056, .003), k * 12, 4, mo_, .014)
    if kind == 'flake':
        for a in (0, 1.05, -1.05, 2.1, -2.1, PI):
            with group(at(a, .218, .006), (-.12, 0, a)): mo.knit('flake', .190, .190, mo_, 0, .02)


def _r(prof, z):
    for (r0, z0), (r1, z1) in zip(prof, prof[1:]):
        if z0 <= z <= z1: return r0 + (r1 - r0) * (z - z0) / (z1 - z0)
    return prof[0][0]


def deco_box(kind):
    """Open cardboard box for decorations: a broad edge with its pattern, a big cream label with the pictogram, and the things themselves looking out."""
    c = mat(mo.BOX[kind], .6, .06, .05, 30); W, D, H, L, t = .345, .165, .250, .060, .016; g = gold()
    for s in (-1, 1): box((s * (W - t) / 2, 0, H / 2), (t, D, H), c, .004); box((0, s * (D - t) / 2, H / 2), (W, t, H), c, .004)
    box((0, 0, H * .72), (W - t, D - t, .01), mat('#4A3A3A', .9, 0, 0), 0); y = -D / 2
    for s in (-1, 1): box((0, s * D / 2, H - L / 2), (W + .020, .020, L), c, .005); box((s * W / 2, 0, H - L / 2), (.020, D + .020, L), c, .005)
    box((0, y - .002, (H - L) * .50), (W * .86, .010, (H - L) * .92), mat(CREAM, .7, .02, .02), .003)
    with group((0, y - .011, H - L / 2)): mo.rim_pattern(kind, W * .98, L * .86)
    with group((-.040 if kind == 'lights' else 0, y - .006, (H - L) * .50)): mo.picto(kind, (H - L) * .85)
    if kind == 'baubles':
        for x, yy, z, r, q in ((-.106, .006, .008, .056, '#F2B632'), (.008, -.012, .016, .060, '#D8302B'), (.115, .006, .008, .054, '#5FB0E0'), (-.048, .050, .032, .050, '#5FB0E0'), (.066, .052, .034, .050, '#F2B632')):
            ball((x, yy, H + z), r, mat(q, .14, .02, 0, sss=0)); cyl((x + .008, yy, H + z + r), .014, .022, g, bev=.003); tor((x + .008, yy, H + z + r + .018), .011, .0038, g, (PI / 2, 0, 0))
    if kind == 'lights':
        w = mat('#174D30', .5, .03, 0); rnd = random.Random(2)
        for i in range(11): x = -.125 + i * .025; tor((x, .005 + .025 * (-1) ** i, H - .012), .050, .0085, w, (rnd.uniform(-.7, .7), rnd.uniform(.5, 1.2), rnd.uniform(-.8, .8)))
        for i, (x, yy, z, a) in enumerate(((-.105, -.02, .028, -.5), (-.052, -.035, .036, .3), (.006, -.028, .042, -.2), (.060, -.035, .034, .5), (.108, -.012, .030, .9), (-.075, .045, .055, -.4), (-.015, .045, .066, .2), (.045, .045, .058, .5))):
            with group((x * 1.22, yy, H + z), (0, a, 0)): cyl((0, 0, -.018), .014, .024, w, bev=.003); ball((0, 0, .012), .0250, mat(('#E8332B', '#FFC62E', '#2F86DE')[i % 3], .25, 0, 0, emit=.12), (1, 1, 1.35))
        with group((0, y - .030, H)):                                       # the wire hangs over the front edge, two bulbs on it
            tube([(.066, .055, -.010), (.072, .024, .018), (.078, -.006, -.012), (.092, -.010, -.075), (.122, -.010, -.105), (.148, -.010, -.075), (.150, -.006, -.012), (.150, .024, .018), (.146, .055, -.010)], .0090, mat('#0F6B38', .4, .03, 0))
            for x, z, q in ((.090, -.074, '#FFC62E'), (.138, -.106, '#E8332B')): cyl((x, -.014, z - .008), .014, .022, w, bev=.003); ball((x, -.016, z - .038), .0235, mat(q, .25, 0, 0, emit=.12), (1, 1, 1.35))
    if kind == 'angels':                                                    # one big angel: pink dress, brown hair, gold halo, white wings spread over the edge
        w, p, s, h = mat('#FFFFFF', .6, .02, .02), mat('#F28DB2', .6, .03, .03), mat('#F9D3B2', .5, 0, 0), mat('#7A431F', .6, .05, .1, 40)
        with group((0, .0, H - .040)):
            lathe((0, 0, 0), [(.064, 0), (.062, .045), (.040, .100), (0, .112)], p); tor((0, 0, .098), .036, .010, g)
            ball((0, -.010, .148), .050, s); ball((0, .008, .160), .055, h, (1.06, .92, .96)); [ball((q * .047, -.008, .138), .020, h, (.8, 1, 1.7)) for q in (-1, 1)]; [ball((q * .018, -.057, .150), .0068, mat('#2A2024', .4, 0, 0)) for q in (-1, 1)]
            tor((0, 0, .236), .044, .0095, g, (.42, 0, 0))
            for q in (-1, 1): extr([(q * .020, .060, 1), (q * .060, .135), (q * .135, .190), (q * .165, .165), (q * .150, .110), (q * .100, .062)], .020, w, (0, .035, 0), bev=.007); [tube([(q * a, .020, b), (q * c, .020, d)], .0035, mat('#C9D3E2', .6, 0, 0)) for a, b, c, d in ((.060, .095, .140, .160), (.070, .078, .140, .120))]


def lantern(kind, lit=False, dead=False):
    """Brass lantern with a pointed roof and a ring, a glow in its dark front pane; the window in it is cut out big as a star, a heart or a moon and shows pale yellow. lit: only what shines. dead: the light is out, as it lies about."""
    b = BR(); W, H, z0 = .250, .258, .042; g = mat('#FFD04A', .5, 0, 0, emit=.32) if not lit else mat('#FFD766', .5, 0, 0, emit=1.3); D = .16
    if dead: g = mat('#E9E3D2', .5, 0, 0)
    if not lit:
        box((0, 0, .021), (W + .040, D + .05, .042), b, .010); box((0, 0, z0 + H / 2), (W, D, H), b, .014); box((0, 0, z0 + H + .012), (W + .040, D + .05, .030), b, .010)
        v = [(x * (W / 2 + .032), y * (D / 2 + .036), z0 + H + .024) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))] + [(x * .026, y * .022, z0 + H + .168) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        me = bpy.data.meshes.new('roof'); me.from_pydata(v, [], [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7)]); o = bpy.data.objects.new('roof', me); bpy.context.collection.objects.link(o); fin(o, b, False)
        ball((0, 0, z0 + H + .172), .032, b); tor((0, 0, z0 + H + .236), .050, .0145, b, (PI / 2, 0, 0))
    with group((0, -D / 2 - .001, z0 + H / 2)): mo.pane(W - .034, H - .030, lit=lit, dead=dead)
    with group((0, -D / 2 - .012, z0 + H / 2)): mo.cut(kind, .178, g)


# ---------- toys on the shelf
def nutcracker():
    """Wooden nutcracker: tall black hat, white hair and beard, a wide mouth with teeth, red coat, black boots, round green base."""
    r = mat('#CF2F2A', .35, .04, .02); k = mat('#26222E', .3, .03, 0); g = gold(); s = mat('#F6C9A4', .5, .03, 0); w = mat('#FFFFFF', .7, .02, .05, 40); b = mat('#2F6FA8', .4, .03, 0)
    cyl((0, 0, .025), .135, .05, mat('#2A7D55', .4, .04, .02), bev=.012)
    for x in (-1, 1):
        cyl((x * .052, 0, .165), .043, .13, b); cyl((x * .052, 0, .095), .047, .09, k, bev=.012); ball((x * .052, -.030, .068), .046, k, (1, 1.35, .60))
        with group((x * .125, 0, .400), (0, -x * .10, 0)): cyl((0, 0, -.080), .034, .165, r, bev=.014); ball((0, 0, -.175), .034, s); cyl((0, 0, -.140), .038, .025, g, bev=.006)
        ball((x * .115, 0, .405), .044, g, (1.2, 1, .55))
    cyl((0, 0, .315), .092, .19, r, r2=.104); cyl((0, 0, .235), .098, .032, k, bev=.006); box((0, -.098, .235), (.048, .02, .038), g, .006)
    for z in (.285, .330, .375): ball((0, -.102, z), .0155, g); [box((x * .045, -.094, z), (.050, .014, .012), g, .003) for x in (-1, 1)]
    cyl((0, 0, .500), .092, .16, s, bev=.030)                                # head: hair at the sides, teeth in a dark mouth, beard below
    for x in (-1, 1): ball((x * .088, .005, .490), .040, w, (.70, 1, 1.75)); cyl((x * .036, -.090, .540), .018, .012, w, (PI / 2, 0, 0), .003); ball((x * .036, -.098, .538), .0125, k)
    box((0, -.088, .468), (.092, .020, .040), k, .005); [box((x * .0205, -.097, .468), (.0165, .012, .027), w, .002) for x in (-1.5, -.5, .5, 1.5)]
    extr([(-.052, .450, 1), (.052, .450, 1), (.046, .395), (0, .345), (-.046, .395)], .030, w, (0, -.092, 0), bev=.010); ball((0, -.103, .508), .0165, mat('#E88A72', .5, 0, 0), (1, 1, 1.2))
    for x in (-1, 1): ball((x * .028, -.103, .492), .017, k, (1.7, .6, .55), (0, x * .30, 0))
    cyl((0, 0, .655), .096, .17, k, bev=.020, r2=.108); tor((0, 0, .578), .096, .014, g); box((0, -.092, .570), (.125, .060, .014), k, .005); star_emblem(.048, g, (0, -.106, .660), .02)


def snow_globe():
    """Glass ball on a turned foot: pale sky, a hill of snow, a green fir and a red house in it."""
    R = .165; c = Vector((0, 0, .245)); w = mat('#FFFFFF', .8, .02, .03, 30, emit=.06); b = mat('#7A3524', .35, .08, .03); g = gold(); t = mat('#1F7A4A', .7, .06, .05); sky = mat('#8CC4EA', .8, 0, 0, emit=.22, sss=0)
    lathe((0, 0, 0), [(0, 0), (.165, 0), (.172, .012), (.166, .035), (.142, .060), (.136, .090), (.128, .105), (0, .105)], b); tor((0, 0, .098), .130, .012, g); tor((0, 0, .020), .168, .009, g)
    patch(lambda u, v: (lambda a, e: c + Vector((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e))) * R * .96)(PI * u, (v - .5) * PI), 30, 24, sky, .004); cyl(c + Vector((0, .0, 0)), R * .955, .004, sky, (PI / 2 - .5, 0, 0), 0)
    with group((0, -.020, 0)):
        ball((0, .0, .150), .125, w, (1.08, .72, .52)); x, y, z = -.030, -.025, .195
        for i, (r, h, zz) in enumerate(((.066, .090, 0), (.053, .080, .050), (.038, .070, .098))): cyl((x, y - .02, z + zz + h / 2), r, h, t, bev=0, r2=.004); tor((x, y - .02, z + zz + .006), r * .92, .0075, w)
        box((.066, -.045, .215), (.066, .05, .060), mat('#D8332B', .6, 0, 0), .003); extr([(-.048, 0, 1), (.048, 0, 1), (0, .046, 1)], .062, w, (.066, -.045, .243), bev=.002); box((.066, -.072, .215), (.024, .006, .028), mat('#FFD75A', .5, 0, 0, emit=.4), .002)
        for i in range(12): a = i * 2.4; q = R * .80 * math.sqrt((i + .8) / 13); ball((q * math.cos(a), -.075, .285 + q * .62 * math.sin(a)), .0085, w)
    ball(c, R, clear('globe', '#EAF6FF', .02, .60)); hi = mat('#FFFFFF', .3, 0, 0, emit=.6)
    patch(lambda u, v: (lambda a, e: c + Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))) * R * 1.006)(-.95 + .20 * math.sin(PI * v) * (u - .5), .15 + .75 * v), 6, 12, hi, .002)


def music_box():
    """Open music box: a pink dancer on one leg in front of the raised lid, a golden note on each side of the front, a crank with a red knob on the right."""
    t = mat('#2FA39A', .35, .04, .02); g = gold(); p = mat('#F48FB0', .6, .03, .03); s = mat('#F8D0AE', .5, 0, 0); l = mat('#FFE3EA', .5, .02, 0); h = mat('#6B3A20', .6, 0, 0); W, D, H = .300, .150, .115
    box((0, 0, H / 2), (W, D, H), t, .008); box((0, 0, .008), (W + .018, D + .018, .018), g, .004); box((0, 0, H), (W + .010, D + .010, .014), g, .004); box((0, 0, H + .004), (W - .030, D - .030, .010), l, .002)
    with group((0, D / 2, H + .006), (-.28, 0, 0)): box((0, .012, .092), (W, .024, .184), t, .008); box((0, -.002, .092), (W - .040, .010, .146), l, .003)
    with group((0, -.012, H + .010), sc=1.15):                                       # the dancer
        tube([(0, 0, 0), (0, 0, .070)], .0085, s); tube([(0, 0, .075), (.030, -.01, .050), (.006, -.01, .040)], .0080, s); cyl((0, 0, .003), .030, .008, g, bev=.002)
        lathe((0, 0, .070), [(0, .022), (.020, .020), (.070, .002), (.072, .008), (.022, .034), (0, .036)], p); ball((0, 0, .115), .021, p, (1, .8, 1.35)); ball((0, -.002, .160), .0215, s); ball((0, .004, .169), .0225, h, (1, .9, .85)); ball((0, .002, .193), .012, h)
        for k in (-1, 1): tube([(k * .015, 0, .130), (k * .052, -.004, .150), (k * .040, -.004, .198), (k * .012, -.004, .215)], .0068, s)
    for x, k in ((-.080, 1), (.080, 1)):                                     # quavers
        with group((x, -D / 2 - .004, .054)): ball((-.014, 0, -.020), .0145, g, (1.3, .4, .95), (0, -.3, 0)); tube([(.002, 0, -.018), (.002, 0, .034)], .0042, g); tube([(.002, 0, .034), (.020, 0, .020), (.024, 0, .004)], .0050, g)
    x = W / 2; tube([(x, -.02, .060), (x + .030, -.02, .060)], .0075, g); tube([(x + .030, -.02, .060), (x + .030, -.02, .118)], .0075, g); tube([(x + .030, -.02, .118), (x + .056, -.02, .118)], .0065, g); ball((x + .062, -.02, .118), .018, mat('#D8332B', .3, 0, 0))


# ---------- things that hang
def skate(m, k, st, lace):
    """One figure skate, toe to the right: high white boot, dark sole with a heel, a long steel blade with a curled tip."""
    extr([(-.080, .440, 1), (.050, .440, 1), (.052, .330), (.080, .270), (.170, .225), (.205, .170), (.200, .118, 1), (-.100, .118, 1), (-.105, .200), (-.085, .310)], .105, m, bev=.036); box((-.016, 0, .440), (.150, .118, .040), m, .018)
    extr([(-.108, .125, 1), (.208, .125, 1), (.200, .100, 1), (-.030, .100, 1), (-.045, .070, 1), (-.108, .070, 1)], .100, k, bev=.006)
    for x, z in ((-.075, .055), (.120, .070)): box((x, 0, z), (.030, .022, .060), st, .004)
    extr([(-.135, .036, 1), (-.135, .004, 1), (.180, .004), (.225, .022), (.238, .062, 1), (.214, .060, 1), (.200, .040), (.165, .036, 1)], .020, st, bev=.004)
    for i in range(5): t = i / 4; a = curve([(.047, 0, .410), (.050, 0, .330), (.090, 0, .272), (.150, 0, .240)], t); tube([a + Vector((-.050 + .012 * t, -.060, .004 - .022 * t)), a + Vector((.006, -.036, .006))], .0085, lace)


def skates(gap=.17):
    """A pair of white skates tied together by their red laces."""
    m, k, st, l = mat('#FFFDF8', .45, .03, .04), mat('#7A4326', .5, .05, 0), mat('#C9D6E2', .22, 0, 0, metal=.55), mat('#D8332B', .6, 0, 0)
    for x, y, z, a in ((gap / 2, .070, .045, -.10), (-gap / 2, -.070, 0, .10)):
        with group((x, y, z), (0, a, 0)): skate(m, k, st, l)
    tube([(-gap / 2 + .06, -.09, .43), (-.02, -.06, .54), (.0, -.02, .615), (.025, .02, .54), (gap / 2 + .03, .04, .47)], .0095, l)
    for s in (-1, 1): tube([(0, -.03, .600), (s * .040, -.04, .640), (s * .050, -.04, .600), (0, -.03, .600)], .0085, l)


def wreath():
    """Thick fir wreath with red berries and a red bow at the bottom."""
    rnd = random.Random(9); R = .165; g = [mat(c, .7, .1, .1) for c in ('#1F6B3F', '#2E8A50', '#4BA562')]; c0 = Vector((0, 0, .25)); tor(c0, R, .042, g[0], (PI / 2, 0, 0))
    for i in range(420):
        a = 2 * PI * i / 420 * 7 + rnd.uniform(-.1, .1); b = rnd.uniform(-PI, PI); rad = Vector((math.sin(a), 0, math.cos(a))); o = rad * math.cos(b) + Vector((0, -1, 0)) * math.sin(b)
        if o.y > .35: continue
        tang = Vector((math.cos(a), 0, -math.sin(a))); d = (o * .85 + tang * .95 + Vector([rnd.uniform(-.25, .25) for _ in range(3)])).normalized(); p = c0 + rad * R + o * .036; ball(p + d * .032, .034, g[rnd.choice((0, 1, 1, 2))], (.24, .24, 1.25), d.to_track_quat('Z', 'Y').to_euler())
    red = mat('#D9281F', .25, .03, 0)
    for a in (-2.35, -1.75, -1.1, -.45, .25, .9, 1.55, 2.2):
        p = c0 + Vector((math.sin(a), 0, math.cos(a))) * R + Vector((0, -.075, 0)); [ball(p + Vector((.021 * math.cos(k * 2.1 + a), -.004, .021 * math.sin(k * 2.1 + a))), .0175, red) for k in range(3)]
    with group((0, -.075, .055), (PI / 2 - 1.35, 0, 0)): big_bow((0, 0, -.03), mat('#C8231F', .4, .04, .03), .135)


def window_star():
    """Big folded gold star, every point with a light and a dark side, on a brass ring."""
    g, g2 = mat('#FFD257', .3, .02, 0, metal=.2), mat('#D58F1C', .35, .02, 0, metal=.2); R, r = .20, .092; c = .20; pts = [((R if i % 2 == 0 else r) * math.cos(PI / 2 + i * PI / 5), (R if i % 2 == 0 else r) * math.sin(PI / 2 + i * PI / 5)) for i in range(10)]
    for i in range(10):
        a, b = pts[i], pts[(i + 1) % 10]
        for s in (-1, 1): me = bpy.data.meshes.new('facet'); me.from_pydata([(0, s * .070, c), (a[0], 0, c + a[1]), (b[0], 0, c + b[1])], [], [(0, 1, 2)]); o = bpy.data.objects.new('facet', me); bpy.context.collection.objects.link(o); fin(o, g if i % 2 else g2, False)
    [tube([(a[0], 0, c + a[1]), (b[0], 0, c + b[1])], .0080, g) for a, b in zip(pts, pts[1:] + pts[:1])]; tor((0, 0, c + R + .034), .032, .010, BR(), (PI / 2, 0, 0))


def light_reel():
    """Reel seen half from the side: two cream discs, green wire wound between them full of coloured bulbs, the loose end with a bulb and a plug."""
    w = mat('#F7E6C2', .5, .05, .03); g = mat('#1F6B3F', .5, .03, 0); q = PI / 2; cols = [mat(c, .25, 0, 0, emit=.12) for c in ('#E8332B', '#FFC62E', '#2F86DE', '#3DBB5A')]; R = .185
    def bulb(p, d, i): d = Vector(d).normalized(); r = d.to_track_quat('Z', 'Y').to_euler(); cyl(Vector(p) + d * .010, .0175, .026, g, r, .003); ball(Vector(p) + d * .046, .0300, cols[i % 4], (1, 1, 1.35), r)
    with group((0, 0, R), (0, 0, -.40)):
        for x in (-.150, .150): cyl((x, 0, 0), R, .032, w, (0, q, 0), .010); tor((x, 0, 0), R - .012, .010, mat('#C99A54', .5, 0, 0), (0, q, 0))
        cyl((.168, 0, 0), .042, .012, mat('#5A3418', .8, 0, 0), (0, q, 0), .002); cyl((-.168, 0, 0), .042, .012, mat('#5A3418', .8, 0, 0), (0, q, 0), .002)
        cyl((0, 0, 0), 0.105, .28, g, (0, q, 0), 0)
        for i in range(12): tor((-.121 + i * .022, 0, 0), .112, .0125, g, (0, q + .05 * (-1) ** i, 0))
        n = 0
        for j, a in enumerate((-1.25, -.62, 0, .62, 1.25)):
            for x in ((-.055, .055) if j % 2 else (-.098, 0, .098)): d = Vector((0, -math.cos(a), math.sin(a))); bulb(Vector((x, 0, 0)) + d * .118, d + Vector((x * 2, 0, 0)), n + j); n += 1
    e = [(-.03, -.13, .10), (-.05, -.24, .03), (.05, -.29, .02), (.16, -.27, .02), (.26, -.22, .03), (.31, -.17, .06)]; tube(e, .0100, g); bulb((.04, -.29, .02), (.0, -.6, .3), 1); bulb((.20, -.255, .02), (.2, -.6, .3), 0)


def scarf():
    """Striped scarf as the dress form wears it: round the neck, knotted, two long fringed ends."""
    m = (wool('#3C63B0'), wool('#FFF3DC')); R, S = .200, .12; ring = lambda u, v: (R * math.sin(2 * PI * u), -S * math.cos(2 * PI * u), .56 + (v - .5) * .125 - .035 * math.cos(2 * PI * u) + .006 * math.cos(v * 9))
    _knit(ring, 1.06, m)
    for x0, x1, z1, y in ((-.050, -.150, .10, -.160), (.030, .150, .04, -.175)):
        _knit(lambda u, v: (x0 + (x1 - x0) * u + (v - .5) * .140, y - .012 * math.sin(PI * v) + .02 * u, .53 + (z1 - .53) * u), .45, m, nv=6)
        for i in range(5): x = x1 + (i - 2) * .027; tube([(x, y + .02, z1 + .01), (x + .004 * (i - 2), y + .015, z1 - .055)], .0095, m[0])
    ball((-.008, -.160, .535), .076, m[0], (1.0, .75, .90))


def _knit(f, L, m, nv=10):
    n = max(3, round(L / .066)); [patch(lambda u, v, i=i: f((i + u) / n, v), 6, nv, m[i % 2], .034) for i in range(n)]


def scarf_loose():
    """The same scarf thrown down in an S, both fringed ends in view."""
    m = (wool('#3C63B0'), wool('#FFF3DC')); P_ = [(-.19, 0, .06), (-.05, 0, .03), (.12, 0, .07), (.17, 0, .19), (.05, 0, .27), (-.10, 0, .31), (-.15, 0, .43), (-.02, 0, .52), (.14, 0, .54)]; W = .130
    def f(u, v): c = curve(P_, u); d = (curve(P_, min(1, u + .01)) - curve(P_, max(0, u - .01))).normalized(); return c + Vector((-d.z, 0, d.x)) * (v - .5) * W + Vector((0, -.02 - .012 * math.sin(PI * v) - .012 * math.sin(u * 14), 0))
    _knit(f, 1.18, m, nv=8)
    for u0, s in ((0, -1), (1, 1)):
        d = (curve(P_, .02) - curve(P_, 0)).normalized() if u0 == 0 else (curve(P_, 1) - curve(P_, .98)).normalized()
        for i in range(5): p = f(u0, .1 + .2 * i); tube([p, p + d * s * .038 + Vector((0, .004, 0)), p + d * s * .068 + Vector((.006 * (i - 2), .012, .006 * (i - 2)))], .010, m[0])


def sled():
    """Wooden sled from its side, a bit from above: three long pale slats on red runners that curl up high in front (right), a rope."""
    w, m, w2 = wood('#E9B574'), mat('#C6322B', .35, .03, 0), wood('#9A5A2C'); z = .155
    for i in (-1, 0, 1): box((-.050, i * .088, z), (.80, .076, .026), w, .010)
    for x in (-.36, -.05, .24): box((x, 0, z - .024), (.050, .27, .026), w2, .006); [ball((x, i * .088, z + .013), .010, mat('#6B4A36', .4, 0, 0)) for i in (-1, 0, 1)]
    for s in (-1, 1):
        tube([(-.47, s * .125, .020), (-.20, s * .125, .016), (.15, s * .125, .016), (.33, s * .125, .030), (.445, s * .125, .105), (.450, s * .125, .200), (.375, s * .125, .235), (.330, s * .125, .185)], .0185, m); [box((x, s * .125, .080), (.034, .026, .120), m, .006) for x in (-.36, -.05, .24)]
    cyl((.420, 0, .222), .014, .26, w2, (PI / 2, 0, 0), .003); tube([(.42, -.10, .222), (.36, -.16, .12), (.22, -.18, .09), (.10, -.17, .13), (.16, -.10, .185), (.30, -.02, .19), (.42, .06, .222)], .0105, mat('#FFF1D2', .9, .05, .2, 60))


def photo_album(spill=False):
    """Fat photo album, its cover to the front: plum, a broad dark spine with a gold cord on the left, a big photo with a white border on the cover. spill: more photos stick out of its open side."""
    p, k, c = mat('#8A4A9E', .55, .06, .08, 40), mat('#55296A', .55, .06, .08, 40), mat('#FFF3D6', .9, .06, .1, 60); g = mat('#F2BE45', .5, .03, 0); W, D, H = .290, .090, .43; y = -D / 2
    box((0, D / 2 - .008, H / 2), (W, .016, H), p, .006); box((0, y + .008, H / 2), (W, .016, H), p, .006); box((-W / 2 + .030, 0, H / 2), (.066, D + .008, H + .002), k, .010); box((.0, 0, H / 2), (W - .024, D - .034, H - .020), c, .003); [box((.004, q, H / 2), (W - .022, .006, H - .018), mat('#6A5A60', .9, 0, 0), 0) for q in (-.014, .010)]
    tube([(-W / 2 + .030, y - .008, H * .16), (-W / 2 + .030, y - .008, H * .84)], .0070, g); [ball((-W / 2 + .030, y - .008, H * z), .0135, g) for z in (.16, .84)]
    with group((.034, y - .006, H * .56)): photo(.190, .200)
    box((.034, y - .002, H * .16), (.110, .006, .030), g, .002)
    if spill:
        for x, z, a in ((.125, .315, .16), (.130, .110, -.20)):
            with group((x, .0, z), (0, a, 0)): photo(.135, .125)


def photo(w, h):
    """Glossy photo: white border, blue sky, a yellow sun, green mountains."""
    a, b = w * .84, h * .76; z = h * .03; box((0, 0, 0), (w, .007, h), mat('#FFFFFF', .3, 0, 0), .002); box((0, -.004, z), (a, .004, b), mat('#6FBDF0', .4, 0, 0), .001); cyl((a * .24, -.007, z + b * .22), b * .14, .004, mat('#FFD23C', .4, 0, 0), (PI / 2, 0, 0), .001)
    extr([(-a / 2, -b / 2, 1), (a * .28, -b / 2, 1), (-a * .14, b * .22, 1), (-a / 2, -b * .22, 1)], .004, mat('#2F8F5A', .5, 0, 0), (0, -.008, z), bev=.001); extr([(-a * .10, -b / 2, 1), (a / 2, -b / 2, 1), (a / 2, -b * .20, 1), (a * .26, b * .02, 1)], .004, mat('#1F6B45', .5, 0, 0), (0, -.011, z), bev=.001)


# ---------- rubbish for the basket
def newspaper():
    """Crumpled front page of a newspaper: a broad black headline, a photo, columns of print; a few hard creases, one corner folded over, one torn."""
    W, H = .37, .40; cs = [(.18, .82, .3, 1.2, .8), (.55, .90, -.4, -1.3, 1.0), (.88, .70, .4, 1.6, -1.2), (.30, .45, -.5, -1.4, -1.0), (.72, .38, .5, 1.2, 1.3), (.15, .12, .4, -1.5, 1.4), (.55, .08, -.4, 1.4, -1.3), (.92, .15, .4, 1.7, 1.2)]
    def h(u, v): q = sorted(cs, key=lambda k: (k[0] - u) ** 2 + (k[1] - v) ** 2)[:2]; return min(k[2] * .5 + (u - k[0]) * k[3] + (v - k[1]) * k[4] for k in q)
    def at(u, v, e=0):
        k = max(0, (.20 - u) / .20 + (.18 - v) / .18 - .9); a = h(u, v); return Vector(((u - .5) * W * (1 - .07 * math.sin(v * 5)) + .10 * k + .010 * a, -.030 - .040 * a - e - .09 * k, v * H * (1 - .05 * math.sin(u * 6 + 1)) + .09 * k + .010 * a))
    pg = mat('#F4F1E8', .9, .03, .03); o = patch(at, 60, 60, pg, .005); [setattr(f, 'use_smooth', False) for f in o.data.polygons]; k, g, l = mat('#17151B', .9, 0, 0), mat('#6E6B74', .9, 0, 0), mat('#8A878E', .9, 0, 0)
    with group((.020, .030, -.012), (0, .13, 0)): patch(lambda u, v: at(u, v), 24, 20, mat('#D3CFC4', .9, .03, .03), .005)
    def pr(u0, v0, u1, v1, m): patch(lambda u, v: at(u0 + (u1 - u0) * u, v0 + (v1 - v0) * v, .006), max(2, round((u1 - u0) * 60)), max(2, round((v1 - v0) * 60)), m, .002)
    for a, b in ((.07, .34), (.39, .60), (.65, .93)): pr(a, .82, b, .94, k)
    pr(.07, .755, .93, .775, k); pr(.07, .36, .55, .70, g); pr(.11, .38, .33, .55, k); pr(.36, .50, .50, .66, mat('#D9D7DC', .9, 0, 0))
    for i in range(5): v = .655 - i * .072; pr(.62, v, .93, v + .032, l)
    for i in range(3): v = .27 - i * .078; pr(.24 if i == 2 else .10, v, .55, v + .034, l); pr(.62, v, .93, v + .034, l)


def bubble_wrap():
    """A torn-off piece of bubble wrap: a clear sheet with big glossy round bubbles in staggered rows, the right edge torn, one corner lifting."""
    s = clear('film', '#A9DCF7', .42, .40, .12); b = clear('bubble', '#C4E9FF', .50, .50, .05); hi = mat('#FFFFFF', .3, 0, 0, emit=1.0); W, H = .46, .36; rnd = random.Random(3)
    f = lambda x, z: Vector((x, -.020 - .022 * math.sin(x * 9 + z * 5) - .05 * max(0, (x + z - .42) / .15) ** 1.5 * 0 - .10 * max(0, .10 - x - z) , z)); tear = [rnd.uniform(-.035, .02) for _ in range(13)]
    edge = lambda v: W + (lambda q: tear[int(q)] * (1 - q % 1) + tear[min(12, int(q) + 1)] * (q % 1))(v * 11.99)
    patch(lambda u, v: f(u * edge(v), v * H) - Vector((W / 2, 0, 0)), 40, 48, s, .003); r, dx, dz = .0395, .090, .080
    e, k = mat('#F4FBFF', .3, 0, 0, emit=.10), mat('#3F7FA8', .4, 0, 0); tube([f(edge(v / 24), H * v / 24) - Vector((W / 2, 0, 0)) for v in range(25)], .0045, e); tube([f(0, H * v / 8) - Vector((W / 2, 0, 0)) for v in range(9)], .0040, e); [tube([f(W * u / 8, z) - Vector((W / 2, 0, 0)) for u in range(9)], .0040, e) for z in (0, H)]
    for j in range(4):
        for i in range(5):
            x, z = .048 + dx * i + (.045 if j % 2 else 0), .058 + dz * j
            if x + r > edge(z / H) - .004: continue
            p = f(x, z) - Vector((W / 2, 0, 0)); ball(p, r, b, (1, .62, 1)); tor(p + Vector((0, -.003, 0)), r * 1.0, .0052, k, (PI / 2, 0, 0)); ball(p + Vector((-.012, -.024, .013)), .0140, hi, (1.2, .5, .8), (0, .7, 0))


def paper_tube():
    """Empty cardboard tube: pale kraft with a spiral seam, its open end with the dark hollow towards the viewer."""
    k, d, i = mat('#D9A765', .85, .06, .06, 30), mat('#A97539', .9, 0, 0), mat('#5E3D20', .9, .05, 0); R, L = .098, .43; n = 40
    with group((0, 0, R), (0, 0, .60)):
        for r, m, a in ((R, k, 1), (R - .016, i, 1)): lathe((-L / 2, 0, 0), [(r, 0), (r, L * .5), (r, L)], m, (0, PI / 2, 0))
        for x in (-L / 2, L / 2): tor((x, 0, 0), R - .008, .0090, mat('#EFCB92', .8, .03, .03), (0, PI / 2, 0))
        for o in (0, .5): tube([(-L / 2 + L * t / n, -(R + .001) * math.cos(2 * PI * (t / n * 1.25 + o)), (R + .001) * math.sin(2 * PI * (t / n * 1.25 + o))) for t in range(n + 1)], .0036, d)


def twine():
    """Ball of rough string: thick strands wound crosswise, a hole where they meet, a loose end."""
    m, d = mat('#DDB67C', .95, .12, .5, 60), mat('#7A5328', .95, 0, 0); R = .15; c = Vector((0, 0, .15)); ball(c, R * .93, d)
    for ax, k, js in (((0, .55, 0), .97, range(-4, 5)), ((1.2, .25, .5), 1.0, range(-3, 4)), ((.75, -.95, .2), 1.04, range(-2, 3))):
        for i in js:
            e = i * .031; q = math.sqrt(max(.0004, (R * k) ** 2 - e * e))
            with group(c, ax): tor((0, 0, e), q, .0135, m)
    tube([(-.06, -.135, .05), (.02, -.175, .014), (.11, -.170, .014), (.19, -.110, .014), (.26, -.120, .014), (.29, -.190, .014), (.24, -.235, .014)], .0140, m)


MODELS = {**{f'hat-{k}': (lambda k=k: hat(k)) for k in mo.HATS}, **{f'box-{k}': (lambda k=k: deco_box(k)) for k in mo.BOXES}, **{f'lantern-{k}': (lambda k=k: lantern(k)) for k in mo.LANTERNS},
          'nutcracker': nutcracker, 'snow-globe': snow_globe, 'music-box': music_box, 'skates': skates, 'wreath': wreath, 'window-star': window_star, 'light-reel': light_reel, 'scarf': scarf, 'sled': sled, 'photo-album': photo_album,
          'newspaper': newspaper, 'bubble-wrap': bubble_wrap, 'paper-tube': paper_tube, 'twine': twine, 'gift-final': gift_final}


def at_scale(fn, like, k=1.0):
    """A separate model for the loose pose, baked at k times the scale of `like` in its box: it may stick out of the box."""
    def f():
        with group((0, 0, 0), (0, 0, 0), k): fn()
    f.like = like; return f


LOOSE_MODELS = {**{f'lantern-{k}': at_scale(lambda k=k: lantern(k, dead=True), MODELS[f'lantern-{k}'], 1.0) for k in mo.LANTERNS}, 'scarf': at_scale(scarf_loose, scarf, 1.0), 'photo-album': at_scale(lambda: photo_album(True), photo_album, 1.05), 'music-box': at_scale(music_box, music_box, 1.15), **{i: at_scale(MODELS[i], MODELS[i], 1.12) for i in ('box-baubles', 'box-lights', 'box-angels', 'light-reel', 'newspaper', 'bubble-wrap', 'paper-tube', 'twine', 'snow-globe')}}
# how a thing lies. NET: degrees we look down on it (0 = straight at its front, 30 = as in the upright view), whatever its angle on the floor
NET = {**{f'hat-{k}': 10 for k in mo.HATS}, **{f'box-{k}': 26 for k in mo.BOXES}, **{f'lantern-{k}': 14 for k in mo.LANTERNS}, 'nutcracker': 12, 'snow-globe': 14, 'music-box': 24, 'skates': 14, 'wreath': 6, 'window-star': 6, 'light-reel': 24, 'scarf': 0, 'sled': 32, 'photo-album': 10,
       'newspaper': 0, 'bubble-wrap': 0, 'paper-tube': 26, 'twine': 26}


def pose(id, rot): return dict(pose='stand') if id == 'gift-final' else dict(pitch=NET[id] + 28 * math.cos(math.radians(rot)))


TURN = {'photo-album': (-34, None), 'twine': (14, None)}      # id: (start, easy start): another lying angle than targets.json

FIT = {'nutcracker': 0.62, 'snow-globe': 0.74, 'music-box': 0.765, 'wreath': 0.852, 'skates': 0.735, 'sled': 0.902, 'light-reel': 0.63, 'photo-album': 1.011, 'scarf': 0.767}      # the scale the bake gives these in their boxes: for their cues in the room
SHADOW = ('box-baubles', 'box-lights', 'box-angels', 'nutcracker', 'snow-globe', 'music-box', 'photo-album', 'gift-final')      # stand on a surface
# hang close in front of something: shadow to the right, down, blur, strength (how far at most to the right). Not the window star: behind it is only glass
SOFT = {**{f'hat-{k}': (1.8, 2.4, 2.0, .5) for k in mo.HATS}, **{f'lantern-{k}': (2.2, 2.8, 2.4, .4) for k in mo.LANTERNS}, 'wreath': (2.0, 2.6, 2.2, .5), 'skates': (2.2, 2.8, 2.2, .45), 'sled': (2.2, 3.0, 2.4, .5), 'scarf': (2.0, 3.0, 1.8, .75), 'light-reel': (1.8, 2.4, 2.0, .45)}
GROUND = ('photo-album', 'music-box', 'box-angels', 'hat-zigzag', 'lantern-heart', 'lantern-moon', 'light-reel')      # lie on furniture or far back at the start: a darker line of shadow where they touch it
POSE, INSET, LOW, FACING = {}, {}, set(), set()      # see pose(); the others are not needed here
