---
name: scene-art
description: Make or change the rendered 3D art of a game scene (room, front layer, items, lit parts) with Blender scripts. Use for any new scene, repaint or item fix.
---

# Scene art: rendered "handmade toy diorama"

All scene art is rendered from Python scripts with Blender (`bpy`), never drawn flat and never downloaded or generated from other games' pictures. The look is fixed in `docs/design/style-guide.md` sections 1, 2, 3 and 7. The living room (#67), once Florian has approved it, is the reference for every other scene: same camera, light, softness.

## Setup (once per container)

```
python3 -m venv ~/v && ~/v/bin/pip install bpy pillow numpy     # about 430 MB, Python 3.13, no GPU needed
```

## Files

| Path | What |
|---|---|
| `kit/lib.py` | Camera, coordinates, materials, primitives, item models, the item light `area_rig()` |
| `kit/bake.py` | `upright`, `loose`, `shadow` (items), `room_camera`, `only_visible`, `crop_front` (rooms), `write_manifest` |
| `kit/compose.py` | Puts a scene together from `render.json` as the game draws it: `python compose.py <repo> <scene> out.png state=half mode=easy w=360 h=740 debug=1` |
| `kit/example_room.py` | The first proof: an example of props and materials, not a finished scene |
| `design/scenes/<id>/scene.py` | The scene's source |
| `design/scenes/<id>/render/` | Baked WebP files and `render.json`. Build output, committed too |

## Coordinates

Room units are the 390 x 844 of `targets.json`; 100 units = 1 Blender unit. The camera is orthographic, 30 degrees down, the same for every scene. y grows away from the viewer.

- `P(rx, ry, y)`: the 3D point at depth `y` that lands on room pixel (rx, ry).
- `F(rx, ry)`: the point on the floor (z = 0) that lands on (rx, ry).
- `P(0, ry, y).z`: the height a shelf or table top at depth `y` needs to appear at `ry`.

A 3D object of height h shows h x 0.87 high, plus 0.5 x its depth.

## render.json

Every image is `{ "src", "rect": [x, y, w, h] }` in room units, so pixel size is free (3x is the goal).

| Key | Content |
|---|---|
| `room` | `off`, `on`, `rect`. Opaque. Bleeds past the viewBox: `[-120, -60, 630, 964]` |
| `edge` | Colour beyond the rect (desktop) |
| `front` | `off`, `on`, `rect`. Alpha, cropped, pixel-aligned with the room. Covers the layout's `occluders` |
| `lit` | One image per `target.lit` id, absolute coordinates |
| `items.<id>` | Rects relative to the item box's top-left: `upright`, `shadow` (standing things only), `loose`, `looseEasy` (easy items), `ghost` (easy items, may be the upright file), `open` (the big present) |
| `thumb` | 256 x 380 px for the admin |
| `layout` | Optional own `targets.json`, for a scene whose positions change |

Budget: under 1.5 MB per scene, all files together.

## Way of working

1. Read the scene's `targets.json`, its section in the plan, and `docs/design/difficulty.md` section 4 (cues). Positions do not change unless the issue says so.
2. Write the shared pattern models first: item and cue use the same function, so they match exactly.
3. Drafts at 1x, 16 samples. Look at every draft at phone size before going on. Check target boxes with `compose.py ... debug=1`.
4. Bake the items: standing model at the origin, facing -y. The bake fits it to its box.
5. Finals at 3x, 96 to 128 samples, in the background.
6. Review (below), then `node design/tools/check-layout.mjs <id>` and `npm test`.

### Loose pose

A thing lying on the real floor would show at half its height and be unreadable. `loose()` lays it on a virtual floor tilted 28 degrees from the picture plane, with a contact shadow on that floor. It keeps its silhouette, and so its hit box. Use `pitch=30` for things that need their opening in view (mugs), `pose='stand'` for the big present.

### Traps

- No `bpy.ops` in loops: a build goes from 4 seconds to minutes. Use the kit's primitives.
- Do not rotate a finished image: the light and shadow turn with it. That is why there are two poses.
- The shadow catcher leaves a faint veil over the whole frame; `bake.py` cuts it. Check for square edges on a flat colour.
- Render off and on from the same model with the same camera, or the crossfade doubles edges.
- Hide things from the front pass with `visible_camera`, not by removing them: they must still cast light and shadow.
- `random.seed()` before every scattered group, or the off and on room differ.

## Review checklist

- [ ] Screenshots 390 x 844, 360 x 740 and 390 x 664, in off, half-tidy and on.
- [ ] **Blind item test:** a reviewer who sees only the item images at phone size names each one. Any miss is redesigned: the object, not the texture.
- [ ] Every cue pairs with its item in greyscale.
- [ ] Side by side with the approved living room: same camera, light, softness.
- [ ] Items sit on their surfaces at their targets; nothing fixed stands in a target box.
- [ ] Front layer covers the occluders; hidden starts still peek out as `check-layout` says.
- [ ] Red and gold are strongest on the big present.
- [ ] Under 1.5 MB.

Never commit a client's template files, logos or names.
