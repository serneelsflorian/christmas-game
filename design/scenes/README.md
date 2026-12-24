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
| Rendered version, optional (V1, see "Rendered scenes" below) | `design/scenes/<id>/render/`, source `design/scenes/<id>/scene.py` |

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
   An id in `RACE_ONLY_SCENES` (F26) is for the race: no card can have it, and it needs no printed card. It
   has only `scene.json`, `targets.json` and `render/`: no flat art, nothing in easy (`easy: 0`), no big present (no item
   with `last`), and no step 4 or 5; `src/race/room.ts` loads it. check-layout knows these exceptions.
4. Add the `REGISTRY` entry in `src/scenes.ts` (five imports: `scene.json`, `targets.json`, `room.svg?raw`,
   `room-lit.svg?raw` and, for a version 2 layout, the file its `layers.front` names as `?raw` for `roomFront`;
   the kitchen's entry is the example). The build fails until it is there; a v2 layout without a front layer is
   refused at start-up, and the test checks the imports against `scene.json` and `layers.front`. Item and ghost
   art are found by the glob in that file.
5. The printed card (F23): its Dutch message in `server/printTexts.ts` and its picture `design/print/<id>.jpg`
   (`design/tools/gen-print.mjs`: add the scene's `CROP_TOP`). See `docs/design/card.md`.
6. `npm test` (checks every scene's folder, thumbnail, art paths, ghosts on easy items only, `layers`, labels,
   counts, and that the registry imports the files `scene.json` names) and `npm run build`.

A v2 scene can keep its own generators in its folder (the kitchen: `gen-room.mjs`, `gen-items.mjs`, `gen-targets.mjs`,
see `docs/design/scenes/kitchen.md`), preview it with `node design/build-difficulty-preview.mjs <id>`
(`design/scene-preview-<id>.html`), and set `"thumb": { "crop": [x, y, width, height] }` in `scene.json` to show only
part of the room in the admin thumbnail. `gen-thumb.mjs` draws the front layer and the decoys in their basket slots for
every v2 layout (`"thumb": { "front": true }` is accepted but no longer needed).

Never rename or remove a scene id once a recipient may have it: the server treats an unknown id as
`living-room`.

## Rendered scenes (V1, #72)

A scene can have a rendered version: images from Blender instead of the flat SVG art. The two live side by side,
so scenes move over one at a time.

- **Preview:** `/play/?look=new#<token>` (or `/play/?coach&look=new#<token>`) shows the rendered version of that
  card's scene, if it has one. Tokens, printed QR codes and the normal link do not change.
- **Go live:** set the scene to `true` in `RENDERED_LIVE` (`src/sceneList.ts`) and merge. Every card with that scene
  then shows it, and the admin shows `render/thumb.webp`. The build stops when the render is missing, broken or a
  placeholder. Setting it back to `false` brings the flat version back.
- **No code needed:** the game finds `render/render.json` by itself (`src/render/registry.ts`).
- **Loading:** only the recipient's own scene is fetched, and only the images of their difficulty. The start card's
  button waits until all are decoded. If one image fails twice, no new image comes in for 15 seconds, it all takes
  longer than 40 seconds, or the room cannot be built, the card plays the flat version (layout and art together). The
  clock stands still in a hidden tab. So keep the flat files, also after going live.

### Files

Folder `design/scenes/<id>/render/`. Every image is WebP, sRGB; `src` is its path in that folder. Pixel size is free,
3 px per room unit is the wish and 2 is fine. All files together stay under 1.5 MB.

```json
{
  "room":  { "off": "room-off.webp", "on": "room-on.webp", "rect": [-120, -60, 630, 964] },
  "edge":  "#caa57f",
  "front": { "off": "front-off.webp", "on": "front-on.webp", "rect": [-120, 640, 300, 264] },
  "lit":   { "lit-mantel-candle": { "src": "lit/lit-mantel-candle.webp", "rect": [200, 280, 40, 60] } },
  "items": {
    "gift-final": {
      "upright":   { "src": "items/gift-final.webp", "rect": [-2, -4, 72, 66] },
      "shadow":    { "src": "items/gift-final-shadow.webp", "rect": [-6, 50, 84, 16] },
      "loose":     { "src": "items/gift-final-loose.webp", "rect": [-8, -6, 90, 80] },
      "looseEasy": { "src": "items/gift-final-loose-easy.webp", "rect": [-8, -6, 90, 80] },
      "ghost":     { "src": "items/gift-final-ghost.webp", "rect": [0, 0, 68, 60] },
      "open":      { "src": "items/gift-final-open.webp", "rect": [-10, -20, 90, 84] }
    }
  },
  "thumb": "thumb.webp",
  "layout": "targets.json"
}
```

A rect is `[x, y, width, height]` in room units and has the shape of its image.

| Entry | Image | Rect | What the game does |
| --- | --- | --- | --- |
| `room` | Opaque. Lamps `off` and `on`, same size | Room; covers 0 0 390 844 with extra on all sides (phones show up to 53 units left and right) | `on` fades in over `off` as the room fills. No dusk layer, no lit SVG |
| `edge` | A colour | | Beyond the room's rect, on wide screens |
| `front` | Alpha, cropped, lined up with the room to the pixel | Room; must cover the layout's `occluders` | `on` fades in over `off`, which stays as it is, so half see-through pixels get darker while the room fills. **No soft shadows in the front images**: those belong in the room image. (Not checked: it would take a WebP decoder.) Things on layer `back` are drawn between room and front |
| `lit` | Alpha, one per `target.lit` id | Room | Shown at full strength once its item is placed (or is easy decor). Drawn under the items, as in the flat scenes |
| `flames` | Optional list of `{ src, rect, origin, from, grow }`. Alpha; the flames only, which are then left out of `room.on` | Room | Drawn over the room, under everything else, always at full strength (in the crossfade they would look half see-through). Burns once placed / total is at least `from` (0 to 1). `grow: true`: from 0.35 of its size at `from` to full size when the room is tidy, around `origin` (room units, the foot of the flame; left out: bottom centre of the rect) |
| `upright` | Alpha, no shadow. Every item | From the top-left of the item's box (here and below); may stick out | Held and placed. Fill the box: it is what the player presses and what snaps |
| `shadow` | Alpha. Not for hanging things | | Fades in under the placed item. Not shown in the basket |
| `loose` | Alpha. Start rotation and floor shadow baked in | Around the item's unrotated box at the start | Drawn as it is, without rotation. On a grab it turns upright while it crosses over to `upright` |
| `looseEasy` | The same for `easy.start` | | Needed when the easy start has another rotation |
| `ghost` | Alpha only. Easy items | | The shape on a free spot: dashed cream with a dark edge, solid gold when it lights up. Left out: made from `upright`. Drawn above the front furniture, unless the item's target is on layer `back` |
| `open` | Alpha. The big present | | After the reveal |
| `thumb` | 256 x 380 px, a crop of the tidy room; always `thumb.webp` | | The admin's scene picker |
| `layout` | Optional: an own layout file in `render/`, for a scene whose positions or items change | | Replaces the scene's `targets.json` in the rendered version only |
| `labels`, `startThumbs`, `defaultGreeting`, `cardTitle`, `cardEyebrow`, `presentPlace`, `roomLabel`, `basketWord`, `glow` | Optional: the texts, start card items and finale glow centre of this version (see below) | | Go over the ones of `scene.json`, in the rendered version only |

Without `loose` (or a needed `looseEasy`) the game shows the upright image at the start's rotation; check-layout
warns about it. A held thing gets a soft shadow from the game. The locked present is dulled a little by the game (not its floor shadow) and
carries the lock badge, so render it in its normal colours. Light the items neutrally: the same image is used with
the lamps off and on.

### A layout with other items

Set `layout` in `render.json` and give every item the scene does not know yet a label in `labels`. When an item of the
start card is gone, set `startThumbs`. When the room itself differs, look at the other texts of `scene.json` too, and
give `render.json` its own where they no longer fit:

| Key | Where it shows | Rule |
| --- | --- | --- |
| `defaultGreeting` | Start card of a recipient without a greeting of their own; the hint in the admin once the scene is live | One paragraph, at most 200 characters, with "Dan staat je cadeautje klaar" or "Dan staat er een cadeautje voor je klaar": a card without a present says "een kerstverrassing" there (`src/wishes.ts`, also for a label with "cadeau") |
| `cardTitle` | Title of the start card, for a recipient without their own. `{name}` becomes the name; a text with `{name}` is skipped in the demo. Left out: "Vrolijk kerstfeest, {name}!" | At most 60 characters |
| `cardEyebrow` | The small line above the title, the same way | At most 40 characters |
| `presentPlace` | "Het grote cadeau mag nu ..." | At most 40 characters, no full stop. F28: also after "De grote kerstverrassing mag nu" |
| `roomLabel` | Read out by a screen reader | At most 200 characters |
| `basketWord` | "Wat nergens hoort, mag in ...", so with its article ("de krat"). Left out here and in `scene.json`: "de mand". The key and spot of the decoys in the layout stay `basket` | At most 16 characters |
| `glow` | Centre of the warm glow at the end, `{ "x": .., "y": .. }` in room units | Inside the room |

When the card falls back to the flat version, all texts are those of `scene.json` again. Images are needed for the items of the own layout only. The big present stays
`gift-final`, the one item with `last`, in its own size (72 x 64). When the number of things differs from the flat version, put it in
`RENDERED_THINGS` (`src/sceneList.ts`; the build names the numbers): the admin's difficulty labels use it once the
scene is live. The flat version keeps its own items, and stays the fallback.

### Checks

`node design/tools/check-layout.mjs <id>` checks the render too (`design/tools/rendered.mjs`): files, shapes, alpha,
rects against the item boxes, ids and the budget are errors; low resolution, missing loose images and unused files are
warnings. A thing without an alpha channel is a warning too: encoders drop it when the thing fills its image. An own `layout` gets all the layout rules. `npm test` and `npm run build` stop on the same errors.

`node design/tools/gen-placeholder-render.mjs <id>` makes a placeholder render from the flat art, to work on the game
before the real images exist. It never overwrites a real one. To replace a placeholder, replace the whole `render/`
folder and leave out `"placeholder": true`.
