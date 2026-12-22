# Scene 2: christmas kitchen (F13)

Status: design, branch `design/f13-kitchen` (based on `design/f12-harder`). Meets the F12 rules in `docs/design/difficulty.md` (sections 1 to 10). Original art in the F3 style (style guide section 2); it borrows nothing from any existing game or brand.

Preview: `design/scene-preview-kitchen.html` (`#normal`, `#easy`, `#hint`, `#tidy`, `#easy-tidy`, `#debug`, `#debug-targets`), built by `node design/build-difficulty-preview.mjs kitchen`.

## The room

A warm kitchen on baking day, portrait 390 × 844, same play area and header rules as the living room (targets from room y 190, nothing interactive above y 112 or below y 810).

- **Top:** pine garland with dried orange slices, berry bows and small bulbs (behind the header); a window with a snowy morning, a gingham valance and a small wreath on the mullion cross; a lace doily on the sill. The wreath is cut out of the daylight glow (`room-lit.svg`), so it stays saturated in the tidy room.
- **Wall:** a brass utensil rail with three enamel medallions (50 apart), a spice rack with a flat top board and three label plates fixed to the shelf lip right under their slots (48 apart), a pegboard with three painted cookie-cutter silhouettes (48 apart), two rolling-pin brackets, cream tiles behind the counter.
- **Counter:** three cream-rimmed mats of different sizes, a cooling rack, an open pine cookie tin with biscuits showing. Under it: pine cabinets and a cream oven whose window glows as the room warms up (`room-lit.svg` `lit-oven`), with a brass bar for the tea towel (the towel's spot is the middle of the bar; snap 48 covers the whole bar).
- **Fridge:** retro frost-light, a poinsettia on top, a kid's snowman drawing, a christmas card, a photo strip, an empty gold clip magnet (recipe card) and a magnetic hook (oven mitts).
- **Floor:** terracotta tiles, a runner rug, the table with a cream cloth and a gingham band, the **gingerbread house** on it (the room's centrepiece, windows glow in `lit-gingerbread`), a pine placemat for the present, a ladder-back chair on the left (partly off screen), an open wooden crate (the scene's basket, x 300 to 386, dark inner back wall 20 units above the front rim) on the right.
- **Front layer** (`room-front.svg`): the table's cloth drape (to y 668 with the scallops) and short legs, the chair (`itemsMayRest`: one flat thing lies on its seat, in front of the chair back), the crate front. The drape is not `itemsMayRest`: nothing starts on the hanging cloth.

## Items (24 in normal, 8 in easy)

| id | group | key (spot) | cue | decoy | normal start | easy |
|---|---|---|---|---|---|---|
| jar-cinnamon | jar | rack-1 | label plate: berry + cream star | | floor | ✓ |
| jar-ginger | jar | rack-2 | label plate: gold + berry-deep zigzag | | lying on the table top | decor |
| jar-cloves | jar | rack-3 | label plate: pine + cream dots | | **behind the chair seat** (59 %) | decor |
| bowl-large | bowl | mat-large | widest mat (size) | | floor | ✓ |
| bowl-medium | bowl | mat-medium | middle mat (size) | | **behind the tablecloth** (58 %) | decor |
| bowl-small | bowl | mat-small | smallest mat (size) | | floor | decor |
| cutter-star | cutter | peg-star | painted star silhouette | | floor | ✓ |
| cutter-tree | cutter | peg-tree | painted tree silhouette | | **behind the tablecloth**, tip down below the hem (72 %) | decor |
| cutter-bell | cutter | peg-bell | painted bell silhouette | | on its side on the window sill | decor |
| spoon | utensil | rail-spoon | medallion: berry + cream candy stripes (= grip) | | floor | ✓ |
| spatula | utensil | rail-spatula | medallion: pine + cream holly (= grip) | | lying flat on top of the spice rack (-90°) | decor |
| whisk | utensil | rail-whisk | medallion: frost + cream snowflake (= grip) | | lying flat on top of the spice rack (90°) | decor |
| mitts | mitts | fridge-hook | the only free hook (magnet with a heart) | | floor | ✓ |
| rolling-pin | pin | pin-brackets | two wooden cradles | | floor | ✓ |
| tea-towel | towel | oven-bar | the bare oven bar (spot in its middle, snap 48: anywhere on the bar) | | floor, on top of the recipe card | decor |
| recipe-card | card | fridge-clip | empty gold clip magnet | | **under the tea towel** (74 %) | decor |
| tin-lid | lid | cookie-tin | the open tin, same pine + gold star | | on the window sill | decor |
| candy-jar | candy | sill-doily | lace doily on the sill | | floor | decor |
| baking-tray | tray | cooling-rack | the empty cooling rack | | floor | ✓ |
| egg-carton | decoy | basket (crate) | | ✓ kraft | floor | — |
| ribbon-offcut | decoy | basket (crate) | | ✓ cream / dawn | **under the egg box** (73 %) | — |
| baking-paper | decoy | basket (crate) | | ✓ stone | on the chair seat | — |
| paper-crown | decoy | basket (crate) | | ✓ dawn | floor | — |
| gift-final | present | table-mat | pine placemat on the table (locked until the rest is placed) | | floor | ✓ |

Look-alike groups: jars 3 (label pattern), bowls 3 (size), cutters 3 (silhouette), utensils 3 (medallion pattern). Every cue repeats a **pattern, shape or size**, never hue alone, and passes the greyscale check (see the screenshots listed in the F13 report). Snap radii: jars 24 (48 apart; the label plate's centre is 23 from the jar's spot centre, so a drop on the upper part of the plate is accepted), cutters 24 (48 apart), utensils 25 (50 apart), bowls 26 / 22 / 22, unique things 26 to 48, decoys 40, present 52. Easy (`easy.snapRadius`, F13 build, the living room's PR 36 rule): the item's short side clamped to 32 to 52, capped at half the distance to the nearest other easy spot, then never below its normal radius (the floor wins over the cap: the rolling pin keeps 36 although half the distance to the star cutter's spot is 31, so those two zones overlap by 5 units; they are different groups, which easy matching keeps apart, and neither zone reaches the other spot): jar 32, large bowl 32, star cutter 31, spoon 32, mitts 40, rolling pin 36, tray 32, present 52 (generated by `gen-targets.mjs`, `easySnap`).

Decoy look rule: decoys are kraft, stone, cream / dawn and dawn; no look-alike group uses those as its main colour (jars are glass, bowls frost, cutters gold, utensils wood), and none shares a silhouette class (jar, bowl, cutter outline, long utensil).

Hidden starts (5, `start.hidden`): 3 behind the front layer (chair seat, tablecloth × 2), 2 under another item (`start.under`). Start zones (none nests in another, so check-layout's count is honest): 0 floor and rug in front of the table, 1 floor by the crate, 2 under the table and chair (layer back only), 3 window sill, 4 table top between the house and the mat, 5 spice-rack top (y 142 to 165 only), 6 chair seat. Normal uses all 7: 6 things start off the floor (bell and tin lid on the sill, whisk and spatula lying flat on the rack top, ginger jar on the table, baking paper on the chair seat). Toast clear (check-layout rule 16): no start and no target reaches above room y 142, where the top toast ends on a 390 × 664 phone; so the fridge top (y < 142) is no zone any more, the cinnamon jar starts on the floor, and on the rack top (board at y 165) only a 22-unit-thick utensil lying exactly on its side fits (whisk 90°, spatula -90°, top edge y 143). Every normal start is ≥ 150 units from its own spot. Every start, normal and easy, is ≥ 20° off square or a tall thing lying on its side (check-layout rule 15). Easy: 8 things on the floor and rug (zones 0 and 1), each ≥ 150 from its own spot, 16 drawn in place as decor, decoys left out, crate empty.

## Time estimate (F12 model, section 2)

Normal: 12 look-alikes × 9 = 108, 7 unique × 6 = 42, 4 decoys × 7 + 8 = 36, 5 hidden × 6 = 30, present 4, scan 15 → **≈ 235 s ≈ 4 min** (quick player ≈ 2.5 min). Worst case: 168 + 63 + 61 + 60 + 6 + 25 ≈ 383 s ≈ 6.5 min, cut down by the stuck help. Easy: 8 × 4.5 + 10 ≈ **46 s**. Not measured yet: time one real run on the preview build (difficulty.md section 10, step 7).

## Files and generators

| File | Made by |
|---|---|
| `design/scenes/kitchen/room.svg`, `room-lit.svg`, `room-front.svg`, `room-geom.json` | `node design/scenes/kitchen/gen-room.mjs` |
| `design/scenes/kitchen/items/*.svg`, `targets/*.svg` | `node design/scenes/kitchen/gen-items.mjs` (also copies the shared `gift-final`, `gift-final-open`, `ghost-gift-final`) |
| `design/scenes/kitchen/targets.json` (v2), `scene.json` `dropped` | `node design/scenes/kitchen/gen-targets.mjs` (seed 39; packs the floor starts, normal and easy, with the living room's rules plus a hit-box limit and the start-look rule; a `start.under` pair is packed as one; `DRY=1 SEED=n` prints without writing, for a seed search) |
| `design/scenes/kitchen/thumb.svg` | `node design/tools/gen-thumb.mjs kitchen` (opt-in `thumb.front`: draws the front layer and the decoys in the crate; opt-in `thumb.crop` `[0, 84, 390, 580]`: garland to table, 128 × 190 px) |
| `design/scenes/kitchen/art.mjs` | shared palette (F3 tokens) and motifs, so every cue and its item use the same pattern |

Order: `gen-room` → `gen-items` → `gen-targets` → `node design/tools/check-layout.mjs kitchen` → `gen-thumb.mjs kitchen` → `build-difficulty-preview.mjs kitchen`.

## For the builder

**The kitchen needs the F12 renderer.** Do not register it in a build without these (PR 36, `design/f12-harder`): the front layer (`layers.front`, drawn with the brightness filter), the back layer for `start.layer: "back"` and the crate slots, easy decor (`easy.decor`), key matching (`modes.normal.matching: "key"`) and the stuck help ring. With room.svg alone the table top floats, the three "behind furniture" starts are fully visible, and in easy the rack, rail, pegboard, mats, oven bar and fridge clip stay empty.

- `src/sceneList.ts` `SCENES`: `{ id: 'kitchen', name: 'Christmas kitchen', things: { normal: 24, easy: 8 } }`.
- `src/scenes.ts` `REGISTRY`: five imports, all required: `../design/scenes/kitchen/scene.json`, `../design/scenes/kitchen/targets.json`, `../design/scenes/kitchen/room.svg?raw`, `../design/scenes/kitchen/room-lit.svg?raw` and `../design/scenes/kitchen/room-front.svg?raw`. Item art is found by the existing glob. A build without the front layer should refuse a `version: 2` layout rather than show it.
- The game must read `modes` (F12): `dropped.easy` lists the 16 normal-only things (12 drawn as easy decor, the 4 decoys left out); the normal level is all 24.
- `target.lit` is not used in this scene; `lit-oven` and `lit-gingerbread` follow `--progress` like the rest of `room-lit.svg`.
- `thumb.svg` is 128 × 190 (cropped), not 128 × 277 like the living room's: show thumbnails at a fixed width with `height: auto`, or in a box with `object-fit: cover`.
- Copy: start card body = `defaultGreeting`; the present waits "on the kitchen table".
