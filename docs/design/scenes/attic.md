# Scene 3: christmas attic (F13)

Status: design, branch `design/f13-attic` (based on `design/f13-kitchen`). Meets the F12 rules in `docs/design/difficulty.md` (sections 1 to 10) and the lessons of the kitchen review (start zones on real horizontal surfaces only, off-floor starts, look-alike snap radii ≥ 24, an open decoy basket, easy starts ≥ 20° off square and ≥ 100 units from their spot, cue strokes ≥ 2.4 at ≥ 3 : 1). Original art in the F3 style (style guide section 2); it borrows nothing from any existing game or brand.

**Needs the F12 renderer**: front layer (`room-front.svg`, back-layer starts), easy decor (`easy.decor`), key matching in normal, `target.lit`. With the v1 renderer the hidden starts, the basket and the lanterns' glow do not work.

Preview: `design/scene-preview-attic.html` (`#normal`, `#easy`, `#hint`, `#tidy`, `#easy-tidy`, `#debug`, `#debug-targets`), built by `node design/build-difficulty-preview.mjs attic`.

## The room

Story: decorating day. The christmas boxes came down from the attic and everything got pulled out; put it all back where it belongs and the present waits on the old trunk. Portrait 390 × 844, same play area and header rules as the other scenes (targets from room y 166, nothing interactive above y 112 or below y 810).

- **Top:** two roof slopes with rafters and gold string lights (behind the header), a plank gable wall, a **round window** with a snowy night turning to dawn and a crescent moon; a berry ribbon with a bow and an empty hook hangs in it (the window star). Left of it a nail and a paler ring (the wreath), right of it a **reel holder** with the loose end of the string lights running to it (the light reel).
- **Collar beam** (room y 232): three cream tags with a star, a heart and a moon, a hook under each (three lanterns). Its top face is a start zone (things lying on the beam).
- **Wall:** a peg rail with three knitted-pattern tags (three bobble hats); two big iron hooks and a paler patch (the sled); a nail and a paler patch (the skates); a toy shelf with painted silhouettes of a toy guard, a snow globe and a music box; a floor lamp whose shade glows (`lit-lamp`); a dress form with a bare neck (the scarf).
- **Shelf unit** (left): top shelf with three slots and picture plates under them (bauble, light bulb, angel: three decoration boxes); a row of old books with a bookend and a gap (the photo album); folded blankets on the bottom board, the rest of which is a start zone.
- **Floor:** boards, a braided rug, a trap door propped open with the ladder's top rungs (decor, below y 810).
- **Front layer** (`room-front.svg`): a dappled rocking horse, a green steamer trunk (the present's place is on its lid), the front of the wicker basket (the scene's decoy basket; its dark inside and back rim are in `room.svg`, so it reads open).

## Items (24 in normal, 8 in easy)

| id | group | key (spot) | cue | decoy | normal start | easy |
|---|---|---|---|---|---|---|
| box-baubles | box | slot-baubles | plate under the slot: berry + cream **bauble** pictogram (same as the box label) | | floor | decor |
| box-lights | box | slot-lights | plate: pine + cream **bulb** pictogram | | floor | ✓ |
| box-angels | box | slot-angels | plate: frost-deep + cream **angel** pictogram | | lying on the shelf unit's bottom board | decor |
| hat-dots | hat | peg-dots | tag above the peg: berry + cream **dots** (= knit band) | | floor | ✓ |
| hat-zigzag | hat | peg-zigzag | tag: gold + berry-deep **zigzag** | | floor, on its side | decor |
| hat-flake | hat | peg-flake | tag: pine + cream **snowflake** | | **behind the rocking horse** (70 %) | decor |
| lantern-star | lantern | hook-star | beam tag: **star** (= the lantern's glowing window); glows once placed (`lit-lantern-star`) | | floor | ✓ |
| lantern-heart | lantern | hook-heart | beam tag: **heart**; `lit-lantern-heart` | | floor, on its side | decor |
| lantern-moon | lantern | hook-moon | beam tag: **moon**; `lit-lantern-moon` | | lying on the beam (right) | decor |
| window-star | star | window-ribbon | ribbon with an empty hook in the window | | floor | ✓ |
| light-reel | reel | reel-holder | reel holder, the light strand's loose end leads to it | | floor | decor |
| wreath | wreath | wreath-nail | nail + paler ring | | floor | ✓ |
| nutcracker (toy guard) | nutcracker | shelf-nutcracker | painted silhouette on the toy shelf | | floor | ✓ |
| snow-globe | globe | shelf-globe | painted silhouette | | **behind the trunk's left end** (71 %) | decor |
| music-box | musicbox | shelf-musicbox | painted silhouette | | lying on the beam (by the window) | decor |
| sled | sled | sled-hooks | two big hooks + paler patch | | floor (rug) | ✓ |
| skates | skates | skates-nail | nail + paler patch | | **behind the rocking horse's tail** (72 %) | decor |
| photo-album | album | album-gap | gap beside the bookend in the book row | | lying on the beam (left) | decor |
| scarf | scarf | form-neck | the dress form's bare neck | | floor | decor |
| newspaper | decoy | basket | | ✓ stone | **under the sled** (71 %) | — |
| bubble-wrap | decoy | basket | | ✓ snow | **under the scarf** (74 %) | — |
| paper-tube | decoy | basket | | ✓ kraft | floor | — |
| twine | decoy | basket | | ✓ wood light | floor | — |
| gift-final | present | trunk-lid | the trunk lid (locked until the rest is placed) | | floor | ✓ |

Look-alike groups: decoration boxes 3 (pictogram), bobble hats 3 (knit pattern), lanterns 3 (window shape). Every cue repeats a **shape or pattern**, never hue alone, and passes the greyscale check (`attic-tidy-grey-*.png` in the F13 report). Spots of a group are 48 to 50 units apart, so snap radii are 24 / 24 / 25; unique things 24 to 36, decoys 40, present 52. The three toys on the toy shelf are separate one-spot groups (each silhouette fits one toy).

Decoy look rule: decoys are stone, snow, kraft and wood light; no look-alike group uses those as its main colour (boxes berry / pine / frost-deep, hats berry / gold / pine, lanterns brass), and none shares a silhouette class (lidded box, bobble hat, lantern).

Hidden starts (5, `start.hidden`): 3 behind the front layer (rocking horse × 2, trunk), 2 under another item (`start.under`). Start zones (all real horizontal surfaces): the floor; the top face of the collar beam (photo album, music box, moon lantern lying there); the bottom board of the shelf unit (box of angels). So 4 of 24 starts are off the floor. Every normal start is ≥ 100 units from its own spot (all but the moon lantern 128 and the bubble wrap 109 ≥ 150), and every start is ≥ 20° off square or lying on its side. Easy: 8 things on the open floor in front of the furniture, ≥ 120 units from their spots, 16 drawn in place as decor, decoys left out, basket empty.

## Time estimate (F12 model, section 2)

Normal: 9 look-alikes × 9 = 81, 10 unique × 6 = 60, 4 decoys × 7 + 8 = 36, 5 hidden × 6 = 30, present 4, scan 15 → **≈ 226 s ≈ 3.8 min** (quick player ≈ 2.5 min). Worst case: 126 + 90 + 61 + 60 + 6 + 25 ≈ 368 s ≈ 6 min, cut down by the stuck help. Easy: 8 × 4.5 + 10 ≈ **46 s**. Not measured yet: time one real run on the preview build (difficulty.md section 10, step 7).

## Files and generators

| File | Made by |
|---|---|
| `design/scenes/attic/room.svg`, `room-lit.svg`, `room-front.svg`, `room-geom.json` | `node design/scenes/attic/gen-room.mjs` |
| `design/scenes/attic/items/*.svg`, `targets/*.svg` | `node design/scenes/attic/gen-items.mjs` (also copies the shared `gift-final`, `gift-final-open`, `ghost-gift-final`) |
| `design/scenes/attic/targets.json` (v2), `scene.json` `dropped` | `node design/scenes/attic/gen-targets.mjs` (seed 1; hand-placed hidden and off-floor starts, the rest packed on the floor with the kitchen's rules) |
| `design/scenes/attic/thumb.svg` | `node design/tools/gen-thumb.mjs attic` (opt-in `thumb.front`) |
| `design/scenes/attic/art.mjs` | palette (F3 tokens), knit motifs, pictograms, lantern shapes, toy silhouettes shared by cues and items |

Order: `gen-room` → `gen-items` → `gen-targets` → `node design/tools/check-layout.mjs attic` → `gen-thumb.mjs attic` → `build-difficulty-preview.mjs attic`. The front-layer furniture is drawn in its own coordinates and moved up 16 units (`FY` in `gen-room.mjs`); the occluder rects get the same shift.

## For the builder

- `src/sceneList.ts` `SCENES`: `{ id: 'attic', name: 'Christmas attic', things: { normal: 24, easy: 8 } }`.
- `src/scenes.ts` `REGISTRY`: the four imports `../design/scenes/attic/scene.json`, `../design/scenes/attic/targets.json`, `../design/scenes/attic/room.svg?raw`, `../design/scenes/attic/room-lit.svg?raw`, plus `room-front.svg?raw` for the F12 front layer. Item art is found by the existing glob.
- `target.lit`: the three lanterns each show their glow group (`lit-lantern-star`, `-heart`, `-moon`) only once placed (or as easy decor). `lit-lamp` follows `--progress` like the rest of `room-lit.svg`.
- Copy: start card body = `defaultGreeting`; the present waits "on the old trunk in the attic".
