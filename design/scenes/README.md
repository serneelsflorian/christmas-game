# Scenes (F11)

Each recipient plays one scene, picked in the admin ("Add recipient" and "Level and present…").
A scene is data plus art. Recipients with no scene stored (everyone from before F11) play
`living-room`.

## Files

| What | Where |
| --- | --- |
| Id, admin name and number of things per difficulty, shared by game and server | `src/sceneList.ts` (`SCENES`) |
| Game registry (imports the scene's files) | `src/scenes.ts` (`REGISTRY`) |
| Scene config: layout path, art root, start band, texts, dropped items per difficulty, item labels, glow centre | `design/scenes/<id>/scene.json` |
| Layout: item boxes, targets, starts (rules: `docs/design/style-guide.md` section 8) | `design/scenes/<id>/targets.json` |
| Room art and the lit overlay | `design/scenes/<id>/room.svg`, `room-lit.svg` |
| Item and ghost art (paths in `targets.json`: `items/<name>.svg`, `targets/<name>.svg`) | `design/scenes/<id>/items/`, `targets/` |
| Admin picker thumbnail (generated, committed) | `design/scenes/<id>/thumb.svg` |

The living room (scene 1) keeps its original files in place (`design/targets.json`,
`design/assets/room.svg`, `room-lit.svg`, `items/`, `targets/`) so it renders exactly as before; its
`scene.json` points there (`"layout": "../../targets.json"`, `"artRoot": "../../"`).

## Adding a scene

1. Make `design/scenes/<id>/` with `scene.json` (copy the living room's; set `"layout": "targets.json"`,
   `"room": "room.svg"`, `"roomLit": "room-lit.svg"`, `"artRoot": ""`), `targets.json`, the room art and the
   item and ghost art. Every item in `targets.json` needs a label in `scene.json`; the last item is the big
   present (never in `dropped`).
2. `node design/tools/check-layout.mjs <id>` and `node design/tools/gen-thumb.mjs <id>`.
3. Add `{ id: '<id>', name: '<Admin name>', things: { normal: N, easy: M } }` to `SCENES` in `src/sceneList.ts`
   (the admin's difficulty labels use these counts; the test checks them against the layout).
4. Add the `REGISTRY` entry in `src/scenes.ts` (four imports: `scene.json`, `targets.json`, `room.svg?raw`,
   `room-lit.svg?raw`). The build fails until it is there. Item art is found by the glob in that file.
5. `npm test` (checks every scene's folder, thumbnail, art paths, labels, counts, and that the registry imports the files `scene.json` names) and `npm run build`.

A v2 scene can keep its own generators in its folder (the kitchen: `gen-room.mjs`, `gen-items.mjs`, `gen-targets.mjs`,
see `docs/design/scenes/kitchen.md`), preview it with `node design/build-difficulty-preview.mjs <id>`
(`design/scene-preview-<id>.html`), and set `"thumb": { "front": true }` in `scene.json` so `gen-thumb.mjs` also draws
its front layer and the decoys in their basket slots.

Never rename or remove a scene id once a recipient may have it: the server treats an unknown id as
`living-room`.
