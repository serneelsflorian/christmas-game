"""Bakes a scene's images and its manifest (rendered/scene.json, contract in ../SKILL.md).

Items: a model function builds the object at the origin, standing, facing -y (as in lib.py). The bake
fits it into its targets.json box, so a model's own size does not matter, only its proportions.
"""
import json, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Matrix, Vector
from PIL import Image
import lib
from lib import CA, SA, P, area_rig, group

TOWARD = Vector((0, -CA, SA))      # from the scene to the camera
UP = Vector((0, SA, CA))           # screen up
LIE_TILT = math.radians(28)        # the virtual floor of loose items: see SKILL.md, "Loose pose"


def screen_bounds(root):
    """(x0, y0, x1, y1) of everything under `root`, in room units on screen, y down, origin at world 0."""
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    xs, ys, ns = [], [], []
    for o in root.children_recursive:
        if o.type not in ('MESH', 'CURVE'): continue
        e = o.evaluated_get(dg); me = e.to_mesh(); mw = e.matrix_world
        for v in me.vertices:
            w = mw @ v.co; xs.append(w.x); ys.append(w.dot(UP))
        e.to_mesh_clear()
    return min(xs) * 100, -max(ys) * 100, max(xs) * 100, -min(ys) * 100


def lowest(root, n):
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get(); m = 1e9
    for o in root.children_recursive:
        if o.type not in ('MESH', 'CURVE'): continue
        e = o.evaluated_get(dg); me = e.to_mesh(); mw = e.matrix_world
        m = min([m] + [(mw @ v.co).dot(n) for v in me.vertices]); e.to_mesh_clear()
    return m


def _build(fn):
    """Model under an empty; returns (root, bounds)."""
    with group((0, 0, 0)) as g: fn()
    return g, screen_bounds(g)


def _fit(fn, w, h):
    g, b = _build(fn)
    return g, min(w / (b[2] - b[0]), h / (b[3] - b[1]))


def _camera_at(g, w, h, px):
    b = screen_bounds(g); cx, cy = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2
    s = bpy.context.scene
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = max(w, h) / 100; cam.clip_end = 100
    o = bpy.data.objects.new('c', cam); bpy.context.collection.objects.link(o)
    o.location = Vector((cx / 100, 0, 0)) + UP * (-cy / 100) + TOWARD * 20
    o.rotation_euler = (math.pi / 2 - lib.A, 0, 0); s.camera = o
    s.render.resolution_x = round(w * px); s.render.resolution_y = round(h * px)


def _catcher(n, point=0.0, size=8):
    me = bpy.data.meshes.new('floor'); r = size / 2
    me.from_pydata([(-r, -r, 0), (r, -r, 0), (r, r, 0), (-r, r, 0)], [], [(0, 1, 2, 3)])
    o = bpy.data.objects.new('floor', me); bpy.context.collection.objects.link(o)
    o.matrix_world = Matrix.Translation(n * point) @ n.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    me.materials.append(lib.mat('#C99A6C', .9, 0, 0)); o.is_shadow_catcher = True
    return o


def render(path, samples):
    s = bpy.context.scene; s.cycles.samples = samples; s.render.filepath = path
    s.render.image_settings.color_mode = 'RGBA' if s.render.film_transparent else 'RGB'
    bpy.ops.render.render(write_still=True)


def _clean(im, cut=.16):
    """The catcher leaves a faint veil of ambient shadow over the whole frame: cut it, keep the contact shadow."""
    t = cut * 255
    return im.getchannel('A').point(lambda a: 0 if a <= t else round((a - t) / (255 - t) * 255))


SHADOW = None        # optional ((r, g, b), strength): warm colour and softer opacity of the baked contact shadows


def _soften(im):
    (tr, tg, tb), k = SHADOW; r, g, b, a = im.split()
    t = [c.point(lambda v, m=m: max(v, m)) for c, m in ((r, tr), (g, tg), (b, tb))]
    solid = a.point(lambda v: 255 if v >= 250 else 0)
    t = [Image.composite(o, n, solid) for o, n in zip((r, g, b), t)]
    return Image.merge('RGBA', (*t, a.point(lambda v: round(v * k) if v <= 215 else round(215 * k + (v - 215) / 40 * (255 - 215 * k)))))


def _trim(png, webp, w, h, px, q, bw, bh):
    """Crops transparent edges, saves the WebP, returns the rect [x, y, w, h] in room units, relative to the
    top-left of the bw x bh item box whose centre is the centre of the picture."""
    im = Image.open(png).convert('RGBA')
    if webp.endswith(('-loose.webp', '-loose-easy.webp', '-shadow.webp')): im.putalpha(_clean(im)); im = _soften(im) if SHADOW else im
    bb = im.getchannel('A').point(lambda a: 255 if a > 5 else 0).getbbox()
    pad = 2; bb = (max(0, bb[0] - pad), max(0, bb[1] - pad), min(im.width, bb[2] + pad), min(im.height, bb[3] + pad))
    if bb[0] == 0 or bb[1] == 0 or bb[2] == im.width or bb[3] == im.height: print('WARN clipped', webp)
    im.crop(bb).save(webp, 'WEBP', quality=q, method=6, alpha_quality=90)
    return [round(v, 2) for v in (bb[0] / px - (w - bw) / 2, bb[1] / px - (h - bh) / 2, (bb[2] - bb[0]) / px, (bb[3] - bb[1]) / px)]


def upright(fn, w, h, out, px=3, samples=64, q=86, tmp='/tmp/bake.png'):
    """The upright pose, its silhouette fitted in w x h. No shadow. Returns the manifest box."""
    lib.reset(True); g, k = _fit(fn, w, h); g.scale = (k,) * 3
    area_rig(); m = 6; _camera_at(g, w + 2 * m, h + 2 * m, px); render(tmp, samples)
    return _trim(tmp, out, w + 2 * m, h + 2 * m, px, q, w, h)


def loose(fn, w, h, rot, out, px=3, samples=96, q=84, pose='lie', pitch=0, tmp='/tmp/bake.png'):
    """The start pose: turned `rot` degrees clockwise on screen, with its contact shadow baked in.
    pose 'lie': on its back on the virtual floor. pose 'stand': upright on the real floor (the big present).
    pitch: degrees the model's top tips towards the camera while lying (30 = the angle of the upright view), for
    things that are only recognisable with their opening in view, like a mug."""
    lib.reset(True); g, k = _fit(fn, w, h)
    if pose == 'stand':
        n = Vector((0, 0, 1)); g.matrix_world = Matrix.Rotation(-math.radians(rot), 4, 'Z') @ Matrix.Scale(k, 4)
    else:
        n = Matrix.Rotation(-LIE_TILT, 3, 'X') @ TOWARD
        up = Vector((1, 0, 0)).cross(-n)      # screen-up along the virtual floor
        basis = Matrix((Vector((1, 0, 0)), -n, up)).transposed()     # model x, y (back), z (up) in the world
        g.matrix_world = (Matrix.Rotation(-math.radians(rot), 3, n) @ basis).to_4x4() @ Matrix.Rotation(math.radians(pitch), 4, 'X') @ Matrix.Scale(k, 4)
    g.location = g.location - n * lowest(g, n)
    _catcher(n); area_rig()
    d = math.hypot(w, h) + 80; _camera_at(g, d, d, px); render(tmp, samples)
    return _trim(tmp, out, d, d, px, q, w, h)


def shadow(fn, w, h, out, px=2, samples=64, q=70, n=(0, 0, 1), tmp='/tmp/bake.png'):
    """Only the contact shadow of the placed item, on a surface with normal n ((0,0,1) floor or table top)."""
    lib.reset(True); g, k = _fit(fn, w, h); g.scale = (k,) * 3; n = Vector(n)
    g.location = -n * lowest(g, n); _catcher(n); area_rig()
    d = max(w, h) + 80; _camera_at(g, d, d, px)
    for o in g.children_recursive: o.visible_camera = False
    render(tmp, samples); return _trim(tmp, out, d, d, px, q, w, h)


def room_camera(rect, px):
    """Frames rect [x, y, w, h] (room units, it may stick out of 0 0 390 844 for the bleed)."""
    lib.camera(rect[0] + rect[2] / 2, rect[1] + rect[3] / 2, rect[2], rect[3], px)


def only_visible(front):
    """Front pass: the camera sees only `front` objects; everything else still lights and shadows them, so the pixels
    match the room pass. Set film_transparent before rendering."""
    keep = set(front)
    for o in bpy.context.scene.objects:
        if o.type in ('MESH', 'CURVE'): o.visible_camera = o in keep
    bpy.context.scene.render.film_transparent = True


def crop_front(png, webp, room_rect, px, q=84):
    """Crops a full-frame front pass; returns its rect in absolute room units."""
    im = Image.open(png).convert('RGBA'); bb = im.getchannel('A').point(lambda a: 255 if a > 2 else 0).getbbox()
    im.crop(bb).save(webp, 'WEBP', quality=q, method=6, alpha_quality=95)
    return [round(v, 3) for v in (room_rect[0] + bb[0] / px, room_rect[1] + bb[1] / px, (bb[2] - bb[0]) / px, (bb[3] - bb[1]) / px)]


def write_manifest(path, data):
    with open(path, 'w') as f: json.dump(data, f, indent=1); f.write('\n')
