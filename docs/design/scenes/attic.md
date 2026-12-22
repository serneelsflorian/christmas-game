# Scene 3: christmas attic (F13)

Status: design, branch `design/f13-attic` (based on `design/f13-kitchen`). Meets the F12 rules in `docs/design/difficulty.md` (sections 1 to 10) and the lessons of the kitchen review (start zones on real horizontal surfaces only, off-floor starts, look-alike snap radii ≥ 24, an open decoy basket, easy starts ≥ 20° off square and ≥ 100 units from their spot, cue strokes ≥ 2.4 at ≥ 3 : 1). Original art in the F3 style (style guide section 2); it borrows nothing from any existing game or brand. Review round 1 applied (see "Review round 1" at the end).

**Needs the F12 renderer**: front layer (`room-front.svg`, back-layer starts), easy decor (`easy.decor`), key matching in normal, `target.lit`. With the v1 renderer the hidden starts, the basket and the lanterns' glow do not work.

Preview: `design/scene-preview-attic.html` (`#normal`, `#easy`, `#hint`, `#tidy`, `#easy-tidy`, `#debug`, `#debug-targets`), built by `node design/build-difficulty-preview.mjs attic`.

## The room

Story: decorating day. The christmas boxes were opened up in the attic and everything got pulled out; put it all back where it belongs and the present waits on the old trunk. Portrait 390 × 844, same play area and header rules as the other scenes (targets from room y 166, nothing interactive above y 112 or below y 810).

- **Top:** two roof slopes with rafters and gold string lights (behind the header), a plank gable wall, a **round window** with a snowy night turning to dawn and a crescent moon; a berry ribbon with a bow and an empty hook hangs in it (the window star). Left of it a nail and a paler ring (the wreath), right of it a **reel holder** with a pale reel-shaped patch (two flanges) behind its dowel and the loose end of the string lights running to it (the light reel).
- **Collar beam** (room y 232): three hooks; under each a cream lantern outline whose dark window shows a star, a heart or a moon (three lanterns; the placed lantern covers its outline). Its top face, left of the wreath and right of the reel holder, is a start zone (things lying on the beam against the rafters).
- **Wall:** a peg rail (x 2 to 134, clear of the star lantern) with three knitted-pattern tags (three bobble hats); two big iron hooks and a paler patch (the sled); a nail and a paler patch (the skates); a toy shelf with painted silhouettes of a nutcracker, a snow globe and a music box; a floor lamp whose shade glows (`lit-lamp`); a dress form with a bare neck (the scarf).
- **Shelf unit** (left): top shelf with three slots and a plate on the board's front lip under each (three decoration boxes; the plate's top band repeats the box's lid pattern, below it the box's pictogram: dots + bauble, stripes + string of lights, plain + angel); a row of old books with a bookend and a gap (the photo album); two folded blankets on the bottom board (the bottom compartment is a start zone).
- **Floor:** boards, a braided rug, a trap door propped open with the ladder's top rungs (decor, below y 810).
- **Front layer** (`room-front.svg`): a dappled rocking horse, a green steamer trunk (the present's place is on its lid; the lid is its own occluder `trunk-lid` with `itemsMayRest`, so a thing can lie on its left end), the front of the wicker basket (the scene's decoy basket; its dark inside and back rim are in `room.svg`, so it reads open).

## Items (24 in normal, 8 in easy)

| id | group | key (spot) | cue | decoy | normal start | easy |
|---|---|---|---|---|---|---|
| box-baubles | box | slot-baubles | plate on the board lip: berry band with cream **dots** (= lid) + berry **bauble** on cream (= label) | | floor | decor |
| box-lights | box | slot-lights | plate: pine band with cream **stripes** + pine **string of three bulbs** | | floor | ✓ |
| box-angels | box | slot-angels | plate: plain frost-deep band + frost-deep **angel** | | leaning on the blankets in the shelf unit | decor |
| hat-dots | hat | peg-dots | tag above the peg: berry + cream **dots** (= knit band) | | floor, upside down | ✓ |
| hat-zigzag | hat | peg-zigzag | tag: gold + berry-deep **zigzag** | | lying on the blankets | decor |
| hat-flake | hat | peg-flake | tag: pine + cream **snowflake** | | **behind the rocking horse** (70 %) | decor |
| lantern-star | lantern | hook-star | lantern outline under the hook, **star** in its window (= the lantern's glowing window); glows once placed (`lit-lantern-star`) | | floor, on its side | ✓ |
| lantern-heart | lantern | hook-heart | outline with a **heart**; `lit-lantern-heart` | | on the trunk lid's left end | decor |
| lantern-moon | lantern | hook-moon | outline with a **moon**; `lit-lantern-moon` | | on the floor by the dress form | decor |
| window-star | star | window-ribbon | ribbon with an empty hook in the window | | floor | ✓ |
| light-reel | reel | reel-holder | reel holder with a pale reel shape behind it, the light strand's loose end leads to it | | on the floor by the dress form | decor |
| wreath | wreath | wreath-nail | nail + paler ring | | floor | ✓ |
| nutcracker | nutcracker | shelf-nutcracker | painted silhouette on the toy shelf | | floor, on its side | ✓ |
| snow-globe | globe | shelf-globe | painted silhouette | | **behind the trunk's left end** (71 %) | decor |
| music-box | musicbox | shelf-musicbox | painted silhouette | | on the beam (right, against the rafter) | decor |
| sled | sled | sled-hooks | two big hooks + paler patch | | floor (rug) | ✓ |
| skates | skates | skates-nail | nail + paler patch | | **behind the rocking horse's tail** (72 %) | decor |
| photo-album | album | album-gap | gap beside the bookend in the book row | | on the beam (left, against the rafter) | decor |
| scarf | scarf | form-neck | the dress form's bare neck | | floor | decor |
| newspaper | decoy | basket | | ✓ stone | **under the sled** (71 %) | — |
| bubble-wrap | decoy | basket | | ✓ snow | **under the scarf** (74 %) | — |
| paper-tube | decoy | basket | | ✓ kraft | floor | — |
| twine | decoy | basket | | ✓ wood light | floor | — |
| gift-final | present | trunk-lid | the trunk lid (locked until the rest is placed) | | floor | ✓ |

Look-alike groups: decoration boxes 3 (lid pattern + pictogram), bobble hats 3 (knit pattern), lanterns 3 (window shape). Every cue repeats a **shape or pattern**, never hue alone, and passes the greyscale check (`attic-tidy-grey-*.png` in the F13 report). Spots of a group are 48 to 50 units apart, so snap radii are 24 / 24 / 25; unique things 24 to 36, decoys 40, present 52. Every look-alike cue's centre is inside its spot's snap radius (round 1): box plates 18 from the slot centre, hat tags 23, lantern outlines 0 (centred on the spot), so a drop on the cue counts. The three toys on the toy shelf are separate one-spot groups (each silhouette fits one toy). Easy (`easy.snapRadius`, F13 build, the kitchen's rule): the item's short side clamped to 32 to 52, capped at half the distance to the nearest other easy spot, then never below its normal radius (the floor wins over the cap; no attic item needs it): sled 36, box of lights 32, dotted hat 32, star lantern 32, window star 34, wreath 43 (capped: the window star's spot is 87 away), nutcracker 32, present 52 (generated by `gen-targets.mjs`, `easySnap`). Every easy group has one spot (its look-alikes are decor), and no two easy snap zones overlap.

Decoy look rule: decoys are stone, snow, kraft and wood light; no look-alike group uses those as its main colour (boxes berry / pine / frost-deep, hats berry / gold / pine, lanterns brass), and none shares a silhouette class (lidded box, bobble hat, lantern).

Hidden starts (5, `start.hidden`): 3 behind the front layer (rocking horse × 2, trunk), 2 under another item (`start.under`, packed together with the item above them, as in the kitchen). Start zones (real horizontal surfaces only, none nests in another): 0 the floor; 1 and 2 the beam's top face left of the wreath and right of the reel holder; 3 the shelf unit's bottom compartment (board and blankets); 4 the trunk lid's left end; 5 the floor along the back wall in front of the dress form. Normal uses all 6: 7 things start off the rug (photo album and music box on the beam, leaning on the rafters; box of angels leaning on the blankets and the zigzag hat lying on them; heart lantern on the trunk lid; moon lantern and light reel by the dress form). The tops of the toy shelf and of the shelf unit are not zones: they lie 20 and 6 units under the lantern and hat spots, less than any thing plus the 8-unit target clearance. The floor starts are packed with a penalty for a bottom edge or centre level with a neighbour's, so they do not line up along the rug's edge. Every normal start is ≥ 150 units from its own spot.

Start look (check-layout rule 15, normal and easy, round 1): each floor thing has its own start rotation (`rot` in `gen-targets.mjs`): tilts of 21 to 63°, things at least as tall as wide on their side at 66 to 82° / 102 to 114° (none within 5° of ±90), two upside down (dotted hat 136°, twine −152°); the window star only turns 30 to 40° (it repeats every 72°); the two floor-level lanterns and the two loose hats all lie at different angles. Easy: 8 things on the open floor in front of the furniture, ≥ 150 units from their spots and ≥ 30 from the basket, same start look (the sled lies on the rug at −22°, the box of lights at −30°, the window star at 35°), the other 12 non-decoy things drawn in place as decor, the 4 decoys left out, basket empty.

## Time estimate (F12 model, section 2)

Normal: 9 look-alikes × 9 = 81, 10 unique × 6 = 60, 4 decoys × 7 + 8 = 36, 5 hidden × 6 = 30, present 4, scan 15 → **≈ 226 s ≈ 3.8 min** (quick player ≈ 2.5 min). Worst case: 126 + 90 + 61 + 60 + 6 + 25 ≈ 368 s ≈ 6 min, cut down by the stuck help. Easy: 8 × 4.5 + 10 ≈ **46 s**. Not measured yet: time one real run on the preview build (difficulty.md section 10, step 7).

## Files and generators

| File | Made by |
|---|---|
| `design/scenes/attic/room.svg`, `room-lit.svg`, `room-front.svg`, `room-geom.json` | `node design/scenes/attic/gen-room.mjs` |
| `design/scenes/attic/items/*.svg`, `targets/*.svg` | `node design/scenes/attic/gen-items.mjs` (also copies the shared `gift-final`, `gift-final-open`, `ghost-gift-final`) |
| `design/scenes/attic/targets.json` (v2), `scene.json` `dropped` | `node design/scenes/attic/gen-targets.mjs` (seed 10; hand-placed hidden starts, off-floor things rested on their surface (`rest`), the rest packed on the floor with the kitchen's rules plus a no-row penalty; a `start.under` pair is packed as one; `DRY=1 SEED=n` prints without writing, for a seed search) |
| `design/scenes/attic/thumb.svg` | `node design/tools/gen-thumb.mjs attic` (opt-in `thumb.front`; opt-in `thumb.crop` `[0, 96, 390, 580]`: roof and window down to the trunk, 128 × 190 px like the kitchen's) |
| `design/scenes/attic/art.mjs` | palette (F3 tokens), knit motifs, pictograms and box lid patterns, lantern shapes, toy silhouettes shared by cues and items |

Order: `gen-room` → `gen-items` → `gen-targets` → `node design/tools/check-layout.mjs attic` → `gen-thumb.mjs attic` → `build-difficulty-preview.mjs attic`. The front-layer furniture is drawn in its own coordinates and moved up 16 units (`FY` in `gen-room.mjs`); the occluder rects get the same shift.

## For the builder

**The attic needs the F12 renderer. Register it only after PR 36 (`design/f12-harder`, the F12 renderer) is merged**, never before: it needs the front layer (`layers.front`, drawn with the brightness filter), the back layer for `start.layer: "back"` and the basket slots, easy decor (`easy.decor`), key matching (`modes.normal.matching: "key"`), the stuck help ring and `target.lit`. With the v1 renderer the three "behind furniture" starts are fully visible, the heart lantern floats on a trunk lid that is not drawn above it, in easy 16 spots stay empty, normal matching by group makes the hat, lantern and box cues meaningless, and the three lantern glows light empty hooks.

- `src/sceneList.ts` `SCENES`: `{ id: 'attic', name: 'Christmas attic', things: { normal: 24, easy: 8 } }`.
- `src/scenes.ts` `REGISTRY`: five imports, all required: `../design/scenes/attic/scene.json`, `../design/scenes/attic/targets.json`, `../design/scenes/attic/room.svg?raw`, `../design/scenes/attic/room-lit.svg?raw` and `../design/scenes/attic/room-front.svg?raw`. Item art is found by the existing glob. A build without the front layer should refuse a `version: 2` layout rather than show it.
- The game must read `modes` (F12): `dropped.easy` lists the 16 normal-only things (12 drawn as easy decor, the 4 decoys left out); the normal level is all 24.
- `target.lit`: the three lanterns each show their glow group (`lit-lantern-star`, `-heart`, `-moon`) only once placed (or as easy decor); hide it otherwise. The groups are visible by default in `room-lit.svg`, the same as the living room's `lit-mantel-candle` (the renderer hides them, as `build-difficulty-preview.mjs` does); they are not shipped hidden, because a renderer that only removes a `display: none` it set itself would then never show them. `lit-lamp` follows `--progress` like the rest of `room-lit.svg`.
- `thumb.svg` is 128 × 190 (cropped), like the kitchen's, not 128 × 277 like the living room's: show thumbnails at a fixed width with `height: auto`, or in a box with `object-fit: cover`.
- Copy: start card body = `defaultGreeting` (127 characters); the present waits "on the old trunk in the attic".

## Review round 1

Both reviews (A, B) found the same issues; what changed:

- **Decoration boxes** (A1, B1): the light-bulb pictogram (a mirror twin of the bauble) is now a string of three bulbs on a sagging wire; the box label is 21 × 14 with a 13-unit glyph; each box lid has a pattern (dots / stripes / plain) that the plate's top band repeats, so berry and pine (almost the same luminance) differ in greyscale and for deuteranopes. The boxes no longer start at about 90°.
- **Bottom band** (A2, B5): 7 things start off the rug on four new surfaces (zones 2 to 5 above); the floor packer penalises level neighbours; the sled no longer crosses two other things (hit-box limit 25 % for packed starts).
- **Rotations** (A3, B6, B7): per-thing start rotations, see "Start look"; easy sled, box of lights and window star as asked.
- **Cues inside the snap radius** (A4, B8): plates on the top board's front lip, hat tags lowered, lantern outlines centred on their spots.
- **Peg rail** (B2): ends at x 134; the lantern spots moved 10 right. **Beam tags** (B3): now lantern outlines. **Reel holder** (B4): a pale reel shape with two flanges behind the dowel says "a flanged reel goes here", not "a paper tube".
- **Registration** (A5, B14): see "For the builder". **Labels and copy** (A9, B11, A10, B12): "Nutcracker"; "cosy" as in the living room; new greeting (the mess is in the attic); christmas stays lowercase (house style).
- **Thumbnail** (A11): cropped to the upper part.
- **Box of angels** (A6): leans on the blankets instead of balancing on a corner.
- Not changed: A7 (album gap at the end of the book row), A8 (bare rug in the tidy state), B9 (skates read), B10 (toy silhouettes 2.8 : 1 when dimmed), B13 (trap door).
