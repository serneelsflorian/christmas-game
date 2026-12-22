# Scene 2: christmas kitchen (F13)

Status: design, branch `design/f13-kitchen` (based on `design/f12-harder`). Meets the F12 rules in `docs/design/difficulty.md` (sections 1 to 10). Original art in the F3 style (style guide section 2); it borrows nothing from any existing game or brand.

Preview: `design/scene-preview-kitchen.html` (`#normal`, `#easy`, `#hint`, `#tidy`, `#easy-tidy`, `#debug`, `#debug-targets`), built by `node design/build-difficulty-preview.mjs kitchen`.

## The room

A warm kitchen on baking day, portrait 390 × 844, same play area and header rules as the living room (targets from room y 190, nothing interactive above y 112 or below y 810).

- **Top:** pine garland with dried orange slices, berry bows and small bulbs (behind the header); a window with a snowy morning, a gingham valance and a small wreath on the mullion cross; a lace doily on the sill.
- **Wall:** a brass utensil rail with three enamel medallions, a spice rack with three label plates, a pegboard with three painted cookie-cutter silhouettes, two rolling-pin brackets, cream tiles behind the counter.
- **Counter:** three cream-rimmed mats of different sizes, a cooling rack, an open pine cookie tin with biscuits showing. Under it: pine cabinets and a cream oven whose window glows as the room warms up (`room-lit.svg` `lit-oven`), with a brass bar for the tea towel.
- **Fridge:** retro frost-light, a poinsettia on top, a kid's snowman drawing, a christmas card, a photo strip, an empty gold clip magnet (recipe card) and a magnetic hook (oven mitts).
- **Floor:** terracotta tiles, a runner rug, the table with a cream cloth and a gingham band, the **gingerbread house** on it (the room's centrepiece, windows glow in `lit-gingerbread`), a pine placemat for the present, a ladder-back chair on the left, a wooden crate (the scene's basket) on the right.
- **Front layer** (`room-front.svg`): the table's cloth drape and legs (`itemsMayRest`), the chair, the crate front.

## Items (24 in normal, 8 in easy)

| id | group | key (spot) | cue | decoy | normal start | easy |
|---|---|---|---|---|---|---|
| jar-cinnamon | jar | rack-1 | label plate: berry + cream star | | floor | ✓ |
| jar-ginger | jar | rack-2 | label plate: gold + berry zigzag | | lying on the table top | decor |
| jar-cloves | jar | rack-3 | label plate: pine + cream dots | | **behind the chair seat** (59 %) | decor |
| bowl-large | bowl | mat-large | widest mat (size) | | floor | ✓ |
| bowl-medium | bowl | mat-medium | middle mat (size) | | **behind the tablecloth** (62 %) | decor |
| bowl-small | bowl | mat-small | smallest mat (size) | | floor, upside down | decor |
| cutter-star | cutter | peg-star | painted star silhouette | | floor | ✓ |
| cutter-tree | cutter | peg-tree | painted tree silhouette | | **behind the tablecloth** (54 %) | decor |
| cutter-bell | cutter | peg-bell | painted bell silhouette | | on the window sill | decor |
| spoon | utensil | rail-spoon | medallion: berry + cream candy stripes (= grip) | | floor | ✓ |
| spatula | utensil | rail-spatula | medallion: pine + cream holly (= grip) | | floor | decor |
| whisk | utensil | rail-whisk | medallion: frost + cream snowflake (= grip) | | floor | decor |
| mitts | mitts | fridge-hook | the only free hook (magnet with a heart) | | floor | ✓ |
| rolling-pin | pin | pin-brackets | two wooden cradles | | floor | ✓ |
| tea-towel | towel | oven-bar | the bare oven bar (snap 44: anywhere on its middle and right) | | floor, on top of the recipe card | decor |
| recipe-card | card | fridge-clip | empty gold clip magnet | | **under the tea towel** (74 %) | decor |
| tin-lid | lid | cookie-tin | the open tin, same pine + gold star | | floor | decor |
| candy-jar | candy | sill-doily | lace doily on the sill | | floor | decor |
| baking-tray | tray | cooling-rack | the empty cooling rack | | floor | ✓ |
| egg-carton | decoy | basket (crate) | | ✓ kraft | floor | — |
| ribbon-offcut | decoy | basket (crate) | | ✓ cream / dawn | **under the egg box** (73 %) | — |
| baking-paper | decoy | basket (crate) | | ✓ stone | floor | — |
| paper-crown | decoy | basket (crate) | | ✓ dawn | floor | — |
| gift-final | present | table-mat | pine placemat on the table (locked until the rest is placed) | | floor | ✓ |

Look-alike groups: jars 3 (label pattern), bowls 3 (size), cutters 3 (silhouette), utensils 3 (medallion pattern). Every cue repeats a **pattern, shape or size**, never hue alone, and passes the greyscale check (see the screenshots listed in the F13 report). Snap radii: jars 21 (42 apart), cutters 20 (40 apart), utensils 22 (44 apart), bowls 26 / 22 / 22, unique things 26 to 44, decoys 40, present 52.

Decoy look rule: decoys are kraft, stone, cream / dawn and dawn; no look-alike group uses those as its main colour (jars are glass, bowls frost, cutters gold, utensils wood), and none shares a silhouette class (jar, bowl, cutter outline, long utensil).

Hidden starts (5, `start.hidden`): 3 behind the front layer (chair seat, tablecloth × 2), 2 under another item (`start.under`). Start zones used: floor (incl. the table top and cloth, `itemsMayRest`) and the window sill; zone 3 (the table top between the house and the mat) is also allowed. Every normal start is ≥ 150 units from its own spot. Easy: 8 things on the floor, 16 drawn in place as decor, decoys left out, crate empty.

## Time estimate (F12 model, section 2)

Normal: 12 look-alikes × 9 = 108, 7 unique × 6 = 42, 4 decoys × 7 + 8 = 36, 5 hidden × 6 = 30, present 4, scan 15 → **≈ 235 s ≈ 4 min** (quick player ≈ 2.5 min). Worst case: 168 + 63 + 61 + 60 + 6 + 25 ≈ 383 s ≈ 6.5 min, cut down by the stuck help. Easy: 8 × 4.5 + 10 ≈ **46 s**. Not measured yet: time one real run on the preview build (difficulty.md section 10, step 7).

## Files and generators

| File | Made by |
|---|---|
| `design/scenes/kitchen/room.svg`, `room-lit.svg`, `room-front.svg`, `room-geom.json` | `node design/scenes/kitchen/gen-room.mjs` |
| `design/scenes/kitchen/items/*.svg`, `targets/*.svg` | `node design/scenes/kitchen/gen-items.mjs` (also copies the shared `gift-final`, `gift-final-open`, `ghost-gift-final`) |
| `design/scenes/kitchen/targets.json` (v2), `scene.json` `dropped` | `node design/scenes/kitchen/gen-targets.mjs` (seed 1; packs the floor starts with the living room's rules plus a hit-box limit) |
| `design/scenes/kitchen/thumb.svg` | `node design/tools/gen-thumb.mjs kitchen` (opt-in `thumb.front`: draws the front layer and the decoys in the crate) |
| `design/scenes/kitchen/art.mjs` | shared palette (F3 tokens) and motifs, so every cue and its item use the same pattern |

Order: `gen-room` → `gen-items` → `gen-targets` → `node design/tools/check-layout.mjs kitchen` → `gen-thumb.mjs kitchen` → `build-difficulty-preview.mjs kitchen`.

## For the builder

- `src/sceneList.ts` `SCENES`: `{ id: 'kitchen', name: 'Christmas kitchen', things: { normal: 24, easy: 8 } }`.
- `src/scenes.ts` `REGISTRY`: the four imports `../design/scenes/kitchen/scene.json`, `../design/scenes/kitchen/targets.json`, `../design/scenes/kitchen/room.svg?raw`, `../design/scenes/kitchen/room-lit.svg?raw`, plus `room-front.svg?raw` once the build mounts the F12 front layer. Item art is found by the existing glob.
- The game must read `modes` (F12): `dropped.easy` lists the 16 normal-only things; with today's `itemsFor` the easy level is right, and the normal level is all 24.
- `target.lit` is not used in this scene; `lit-oven` and `lit-gingerbread` follow `--progress` like the rest of `room-lit.svg`.
- Copy: start card body = `defaultGreeting`; the present waits "on the kitchen table".
