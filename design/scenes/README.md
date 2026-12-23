# Scenes (F11)

Each recipient plays one scene, picked in the admin ("Add recipient" and "Level and present…").
A scene is data plus art. Recipients with no scene stored (everyone from before F11) play
`living-room`.

## Files

| What | Where |
| --- | --- |
| Id, admin name and number of things per difficulty, shared by game and server | `src/sceneList.ts` (`SCENES`) |
| Game registry (imports the scene's files) | `src/scenes.ts` (`REGISTRY`) |
| Scene config: layout path, art root, texts, item labels, glow centre (`startBand` and `dropped`: version 1 layouts only) | `design/scenes/<id>/scene.json` |
| Layout, **version 2** (F12): modes (matching, ghosts, stuck help, easy decor, time target), per-item `modes` / `key` / starts / targets, basket, occluders, cues, start zones (rules: `docs/design/difficulty.md` sections 9 and 10) | `design/scenes/<id>/targets.json` |
| Room art, the lit overlay (groups named by `target.lit`) and the front furniture layer (`layers.front`) | `design/scenes/<id>/room.svg`, `room-lit.svg`, `room-front.svg` |
| Item art, and ghost art for the easy items (paths in `targets.json`: `items/<name>.svg`, `targets/<name>.svg`) | `design/scenes/<id>/items/`, `targets/` |
| Admin picker thumbnail (generated, committed) | `design/scenes/<id>/thumb.svg` |

The living room (scene 1) keeps its original files in place (`design/targets.json`,
`design/assets/room.svg`, `room-lit.svg`, `items/`, `targets/`) so it renders exactly as before; its
`scene.json` points there (`"layout": "../../targets.json"`, `"artRoot": "../../"`).

## Rendered scenes (V1, #72)

New art is rendered from Blender scripts: `scene.py` plus `render/` (WebP files and `render.json`). Read the project
skill `.claude/skills/scene-art/SKILL.md` before making or changing any scene art. The SVG files below are the old flat
art; each scene keeps them until its own issue replaces them (V2 to V7).

## Adding a scene

1. Make `design/scenes/<id>/` with `scene.json` (copy the living room's; set `"layout": "targets.json"`,
   `"room": "room.svg"`, `"roomLit": "room-lit.svg"`, `"artRoot": ""`), `targets.json` (version 2, authoring
   checklist in `docs/design/difficulty.md` section 10), the room art (`room.svg`, `room-lit.svg`,
   `room-front.svg`; the layout's `layers` names them, relative to `artRoot`) and the item and ghost art. Every
   item in `targets.json` needs a label in `scene.json`; the last item is the big present (in both modes).
   The layout's per-item `modes` decides which items each difficulty plays (the game reads it, `src/rules.ts`):
   a v2 scene needs no `dropped` (if one is left, check-layout fails when it differs from `modes`).
2. `node design/tools/check-layout.mjs <id>` (must pass) and `node design/tools/gen-thumb.mjs <id>` (the tidy
   normal room: decoys in the basket slots behind the front layer).
3. Add `{ id: '<id>', name: '<Admin name>', things: { normal: N, easy: M } }` to `SCENES` in `src/sceneList.ts`
   (N and M count every item of the mode, decoys and the present included; the admin's difficulty labels use
   these counts, e.g. "Normal (24 things, about 3 min)"; the test checks them against the layout's `modes`).
4. Add the `REGISTRY` entry in `src/scenes.ts` (five imports: `scene.json`, `targets.json`, `room.svg?raw`,
   `room-lit.svg?raw` and, for a version 2 layout, the file its `layers.front` names as `?raw` for `roomFront`;
   the kitchen's entry is the example). The build fails until it is there; a v2 layout without a front layer is
   refused at start-up, and the test checks the imports against `scene.json` and `layers.front`. Item and ghost
   art are found by the glob in that file.
5. `npm test` (checks every scene's folder, thumbnail, art paths, ghosts on easy items only, `layers`, labels,
   counts, and that the registry imports the files `scene.json` names) and `npm run build`.

A v2 scene can keep its own generators in its folder (the kitchen: `gen-room.mjs`, `gen-items.mjs`, `gen-targets.mjs`,
see `docs/design/scenes/kitchen.md`), preview it with `node design/build-difficulty-preview.mjs <id>`
(`design/scene-preview-<id>.html`), and set `"thumb": { "crop": [x, y, width, height] }` in `scene.json` to show only
part of the room in the admin thumbnail. `gen-thumb.mjs` draws the front layer and the decoys in their basket slots for
every v2 layout (`"thumb": { "front": true }` is accepted but no longer needed).

Never rename or remove a scene id once a recipient may have it: the server treats an unknown id as
`living-room`.
