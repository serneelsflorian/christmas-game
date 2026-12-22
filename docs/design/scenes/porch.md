# Scene 4: snowy front porch (F13)

Status: design, branch `design/f13-porch` (based on `design/f13-attic`). Meets the F12 rules in `docs/design/difficulty.md` (sections 1 to 10) and the lessons of the kitchen review (start zones on real horizontal surfaces only, off-floor starts, look-alike snap radii ≥ 24, an open decoy basket, easy starts ≥ 20° off square and ≥ 100 units from their spot, cue strokes ≥ 2.4 at ≥ 3 : 1). Original art in the F3 style (style guide section 2); it borrows nothing from any existing game or brand. Review round 1 applied (see "Review round 1" at the end).

**Needs the F12 renderer**: front layer (`room-front.svg`, back-layer starts), easy decor (`easy.decor`), key matching in normal, `target.lit` (the lantern's glow). With the v1 renderer the hidden starts, the basket and the lantern glow do not work.

Preview: `design/scene-preview-porch.html` (`#normal`, `#easy`, `#hint`, `#tidy`, `#easy-tidy`, `#debug`, `#debug-targets`), built by `node design/build-difficulty-preview.mjs porch`.

## The scene

Story: christmas eve, night turning to dawn. We built a snowman and came in for cocoa, and left the porch in a muddle; put everything back and the present waits on the doormat. Portrait 390 × 844, same play area and header rules as the other scenes (targets from room y 182, nothing interactive above y 112 or below y 810). Toast rule (from the build; check-layout rule 16 in a later merge): no start's rotated box top (normal or easy) and no target top above room y 142. The porch's highest is y 182 (the mitten spots); `gen-targets.mjs` prints the check.

- **Top (decor, behind the header):** a night sky with stars and a crescent moon (`room-lit.svg` turns it into a pink and gold dawn as the porch fills), the snowy porch roof, a cream fascia, gold string lights and icicles. Two cream porch posts wound with pine garland frame the scene.
- **Wall (clapboard):** a **clothesline** from the left post to a screw-eye by the door (the line is tied off with a knot), three clothes pegs; from each peg hangs a pattern tag, inside the spot's upper half (three mittens; the placed mitten covers it); a big hook and a paler patch in a shovel's shape (snow shovel); a round globe sconce on a curved arm (glows; no lantern shape); the **berry front door** with a glowing fanlight, a nail and a paler ring where the wreath hangs; the **lit window** with a little tree inside and a window box of greens (its soil line is a start zone); a bracket on the right post with an empty hook and a robin waiting (bird feeder); the **bench** under the window with two berry tie-bows on its back rail (cushion), its seat's right half is a start zone (lowest point on the seat line).
- **Deck:** a dark **boot tray** with three compartments and a pattern tag on its front lip under each (three pairs of wellies; the compartments are equal, the tag is the cue), the doormat (the present's place). The deck right of the steps is a start zone.
- **Steps and garden:** three snowy steps between two newel posts (the right cap has a brass plate with a candle ring: the lantern; the right post also has an empty rope loop, and two solid pale runner grooves in the snow mark where the sled stood); a stone path; the **little fir** in a berry planter with three ornament hooks and a pattern tag above each; the **snowman** with a bare head (a short pale hat line, hidden under the placed hat's brim), a nose hole, a bare neck line and three dimples down its front; a wicker basket for the decoys; footprints in the snow. The dashed line is the snowman's cue language only.
- **Front layer** (`room-front.svg`): the bench's apron, legs and lower rail; the fir's planter; a snowdrift at the snowman's base; the basket front (its dark inside and back rim are in `room.svg`, so it reads open). The snowman itself is in `room.svg`, so ghosts and hint rings on its four spots are never hidden behind it.

## Items (24 in normal, 8 in easy)

| id | label | group | key (spot) | cue | decoy | normal start | easy |
|---|---|---|---|---|---|---|---|
| mitten-heart | Red heart mitten | mitten | peg-heart | tag hanging from the peg: berry + cream **heart** (= the mitten's back) | | in the window box, upside down | ✓ |
| mitten-diamond | Green diamond mitten | mitten | peg-diamond | tag: pine + cream **diamond** | | **behind the planter's left end** (62 %) | decor |
| mitten-star | Yellow star mitten | mitten | peg-star | tag: gold + berry-deep **star** | | in the window box | decor |
| welly-big | Green raindrop wellies | welly | tray-big | tag on the tray lip: pine + cream **raindrop** (= the boot's shaft); biggest boots | | path, on its side | ✓ |
| welly-mid | Blue zigzag wellies | welly | tray-mid | tag: frost-deep + cream **zigzag** | | deck, right of the steps, tipped over | decor |
| welly-small | Red checked wellies | welly | tray-small | tag: berry + cream **checks**; smallest | | **under the bench**, behind its legs and rail (64 %) | decor |
| orn-flake | Blue snowflake bauble | ornament | fir-flake | tag above the hook: frost-deep + cream **snowflake** | | on the second step | ✓ |
| orn-stripes | Red striped bauble | ornament | fir-stripes | tag: berry + cream **candy stripes** | | **behind the snowdrift** (71 %) | decor |
| orn-dots | Yellow dotted bauble | ornament | fir-dots | tag: gold + berry-deep **dots** | | deck, right of the steps | decor |
| wreath | Wreath | wreath | door-nail | nail with a cream halo + paler ring on the door | | right snow, bow up | ✓ |
| top-hat | Top hat | hat | snowman-head | the snowman's bare head, pale hat line | | path, at the foot of the steps | ✓ |
| carrot | Carrot nose | carrot | snowman-nose | nose hole in the face | | on the bench seat, leaning on the back | ✓ |
| scarf | Striped scarf | scarf | snowman-neck | bare neck line | | left snow | decor |
| coal-buttons | Coal buttons | buttons | snowman-front | three dimples down the front | | left snow, by the path | decor |
| sled | Wooden sled | sled | post-sled | empty rope loop on the right post + two runner grooves in the snow | | left snow, on its side | ✓ |
| bird-feeder | Bird feeder | feeder | feeder-hook | empty hook on the post bracket, a robin waiting | | on the bottom step, tipped over | decor |
| lantern | Candle lantern | lantern | post-cap | brass plate with a candle ring on the right newel cap; glows once placed (`lit-lantern`) | | path, by the right newel | decor |
| shovel | Snow shovel | shovel | shovel-hook | big hook + paler shovel-shaped patch (snap 56: anywhere along its drawn length) | | path | decor |
| cushion | Bench cushion | cushion | bench-ties | two tie-bows on the bench back | | path | decor |
| paper-bag | Paper bag | decoy | basket | | ✓ stone | **under the sled** (75 %) | — |
| cocoa-cup | Empty cocoa cup | decoy | basket | | ✓ kraft | in the window box | — |
| seashell | Seashell | decoy | basket | | ✓ dawn (peach) | **behind the planter's middle** (74 %) | — |
| pinecone | Pinecone | decoy | basket | | ✓ wood | **behind the planter's right end** (62 %) | — |
| gift-final | Big present | present | doormat | the doormat (locked until the rest is placed) | | path | ✓ |

Look-alike groups: mittens 3 (knit motif), wellies 3 (motif and size), ornaments 3 (pattern). Every cue repeats a **shape or pattern**, never hue alone, and passes the greyscale check (`porch-tidy-grey-*.png`); no motif is used by two groups (the big wellies have a raindrop, the dots are the bauble's). Tags are 24 × 22 (tray 24 × 20, mitten 20 × 21, fir 22 × 20) with the motif at 1.25 to 1.35, the same motif 1.3 to 1.35 × on the items, so a glyph is about 10 CSS px at the smallest room scale. Spots of a group are 48 to 52 units apart, so their snap radii are 24; unique things 24 to 32, the shovel 56 (its whole length) and the sled 40, decoys 40, present 52. The four snowman pieces are separate one-spot groups. Every tag is inside its spot's snap radius: mitten tags hang inside the spot, tray tags 17 to 25 from the spot centre, the fir tags' near edge 20 from it. Easy (`easy.snapRadius`, F13 build, the kitchen's and the attic's rule): the item's short side clamped to 32 to 52, capped at half the distance to the nearest other easy spot, then never below its normal radius (the floor wins over the cap): red heart mitten 32, green raindrop wellies 40, blue snowflake bauble 32, wreath 44, top hat 28 (floor: the carrot's spot is 34 away), carrot nose 32 (raised from the floor 24 after the F13 test: `EASY_SNAP_MIN`, still short of the top hat's spot 34 away), sled 40 (floor: the top hat's spot is 68 away), present 52 (generated by `gen-targets.mjs`, `easySnap`). Every easy group has one spot (its look-alikes are decor). The top hat's and the carrot's easy zones overlap by 26 units (different groups, harmless, like the kitchen's rolling pin); no easy radius reaches another easy spot.

Decoy look rule: the decoys are stone, kraft, dawn and wood; no look-alike group uses those as its main colour (mittens berry / pine / gold, wellies pine / frost-deep / berry, ornaments frost-deep / berry / gold), and none shares a silhouette class (mitten, welly, round bauble). Porch rule (review round 1): no decoy has a natural home on the porch: no footwear (the boot tray), no newspaper (the doormat), nothing on the newel caps (the lantern's cap).

Start look (difficulty.md section 8, rule 15 reports nothing): only three starts lie near ±90 (the sled 86, the big wellies 94, the small wellies under the bench −86); every other start is 20 to 70° or 110 to 160° off square, the cushion −32. Round or symmetric things are turned so they do not read as hanging: the wreath at 160 (bow and loop up), the baubles' caps point sideways or down (24, 128, 156).

Hidden starts (6, `start.hidden`): 5 behind the front layer (bench, planter × 3, snowdrift), 1 under another item (`start.under`: the paper bag under the sled, packed as one unit with it; check-layout reports their hit boxes overlapping 45 %, which is the intended pair). Start zones (real horizontal surfaces only, none nests in another): 0 the garden snow left of the path, 1 the path, 2 the garden snow right of the path (0 to 2 overlap along the path's slanted edges); 3 the porch deck; 4 the steps; 5 the window box (lowest point on its soil line, y 257); 6 the bench seat's right half (lowest point on the seat, y 375). The left newel cap is no zone any more (a thing on it mirrors the lantern's cap). 9 of 24 starts are off the garden: window box 3, deck 3 (one under the bench), steps 2, bench seat 1. Spread: at most 11 start centres in any 200 × 200 window, 7 of them visible (the other 4 are the three behind the planter and the bag under the sled); the garden holds 15 of 24. Every normal start is ≥ 150 units from its own spot (the nearest: the star mitten in the window box and the welly under the bench, 154). Easy: 8 things on the open snow and path, all ≥ 20° off square (mitten −38, bauble 32, sled 62, wreath 36), ≥ 268 units from their spots, the other 12 non-decoy things drawn in place as decor, the 4 decoys left out, basket empty.

## Time estimate (F12 model, section 2)

Normal: 9 look-alikes × 9 = 81, 10 unique × 6 = 60, 4 decoys × 7 + 8 = 36, 6 hidden × 6 = 36, present 4, scan 15 → **≈ 232 s ≈ 3.9 min** (quick player ≈ 2.5 min). Worst case: 126 + 90 + 61 + 72 + 6 + 25 ≈ 380 s ≈ 6.3 min, cut down by the stuck help. Easy: 8 × 4.5 + 10 ≈ **46 s**. Not measured yet: time one real run on the preview build (difficulty.md section 10, step 7).

## Files and generators

| File | Made by |
|---|---|
| `design/scenes/porch/room.svg`, `room-lit.svg`, `room-front.svg`, `room-geom.json` | `node design/scenes/porch/gen-room.mjs` |
| `design/scenes/porch/items/*.svg`, `targets/*.svg` | `node design/scenes/porch/gen-items.mjs` (also copies the shared `gift-final`, `gift-final-open`, `ghost-gift-final`) |
| `design/scenes/porch/targets.json` (v2), `scene.json` `dropped` | `node design/scenes/porch/gen-targets.mjs` (seed 33; hand-placed hidden starts, things resting on the deck, steps, window box and bench seat, the rest packed on the garden snow and path with a spread penalty; `DRY=1 SEED=n` for a seed search) |
| `design/scenes/porch/thumb.svg` | `node design/tools/gen-thumb.mjs porch` (opt-in `thumb.front`, `thumb.crop`) |
| `design/scenes/porch/art.mjs` | palette (F3 tokens), motifs, the three look-alike groups, the cue tag, and every spot box (`SPOT`), so the room's cues and the layout's targets share one source |

Order: `gen-room` → `gen-items` → `gen-targets` → `node design/tools/check-layout.mjs porch` → `gen-thumb.mjs porch` → `build-difficulty-preview.mjs porch`.

Thumbnail: `scene.json` `"thumb": { "front": true, "crop": [0, 100, 390, 580] }`, so `thumb.svg` is 128 × 190 like the kitchen's and the attic's: the roof edge, the berry door with the wreath (the focal point at 64 px), the lit window, the bench, the boot tray, the steps and the tops of the fir and the snowman.

## For the builder

**The porch needs the F12 renderer. Register it only after PR 36 (`design/f12-harder`, the F12 renderer) is merged**, never before: it needs the front layer (`layers.front`, drawn with the brightness filter), the back layer for `start.layer: "back"` and the basket slots, easy decor (`easy.decor`), key matching (`modes.normal.matching: "key"`), the stuck help ring and `target.lit`. With the v1 renderer the five "behind the front layer" starts (bench, planter × 3, snowdrift) are fully visible, the basket does not read as open, in easy 16 spots stay empty, normal matching by group makes the mitten, welly and bauble cues meaningless, and the lantern's glow lights an empty newel cap.

- `src/sceneList.ts` `SCENES`: `{ id: 'porch', name: 'Snowy porch', things: { normal: 24, easy: 8 } }`.
- `src/scenes.ts` `REGISTRY`: five imports, all required: `../design/scenes/porch/scene.json`, `../design/scenes/porch/targets.json`, `../design/scenes/porch/room.svg?raw`, `../design/scenes/porch/room-lit.svg?raw` and `../design/scenes/porch/room-front.svg?raw` (the layout's `layers.front`). Item art is found by the existing glob. A build without the front layer should refuse a `version: 2` layout rather than show it.
- The game must read `modes` (F12): `dropped.easy` lists the 16 normal-only things (12 drawn as easy decor, the 4 decoys left out); the normal level is all 24.
- `target.lit`: `lit-lantern` shows only once the lantern is placed (or as easy decor); hide it otherwise. The group is visible by default in `room-lit.svg`, the same as the living room's `lit-mantel-candle` (the renderer hides it, as `build-difficulty-preview.mjs` does); it is not shipped hidden, because a renderer that only removes a `display: none` it set itself would then never show it. Everything else in `room-lit.svg` (dawn sky, window, fanlight and sconce halos, string lights, fir lights) follows `--progress`. The halos are masked off the window, fanlight and globe glass, so those stay saturated when lit.
- Ghosts and hint rings sit below the front layer: no target is under a front-layer shape except the bottom 2 units of the dotted bauble's spot (planter rim), so every ring and ghost shows.
- The basket's opening is the target box (300, 744, 76 × 32); its body runs below room y 810 as decor.
- `thumb.svg` is 128 × 190 (cropped), like the kitchen's and the attic's: show thumbnails at a fixed width with `height: auto`, or in a box with `object-fit: cover`.
- Finale glow centre: `scene.json` `glow` (195, 190), the fanlight.
- Copy: start card body = `defaultGreeting`; the present waits "on the doormat by the front door".

## Review round 1

Both reviews (A, B) found the same issues; what changed:

- **Rotations** (A1, B1): per-thing start rotations (see "Start look"); three starts near ±90 (sled, two pairs of wellies), everything else 20 to 70° or 110 to 160°; the cushion −32. Rule 15 reports nothing for the porch.
- **Easy** (A2, B2): mitten −38, snowflake bauble 32, sled 62, wreath 36; every easy start ≥ 20° off square and ≥ 150 from its spot.
- **Bottom-left pile** (A3, B4): 9 starts off the garden (window box, deck, steps, bench seat, under the bench); the garden split into left snow / path / right snow; the packer penalises crowded 200 × 200 windows and level rows. Best found: 11 starts in one window, 7 of them visible; ~9 is not reachable with 15 garden starts (the right snow is mostly the snowman and the basket). The paper bag / sled overlap (45 %) is the intended `start.under` pair.
- **Vertical faces** (A7, B3): the carrot rests on the bench seat; zone 6 is the seat (lowest point y 375), zone 5 the window box soil line (y 257), the newel cap zone is gone; the blue wellies moved to the deck.
- **Decoys with a home** (A4, B5, B13): the flip-flop is now a seashell (dawn, no footwear), the newspaper a paper bag (stone; it lies on the snow, not the path); the cocoa cup lies in the window box, off the newel cap.
- **Tags** (A5, B7): boot-tray tags on the tray's front lip (17 to 25 from the spot centres); mitten tags hang from their pegs inside the spot. **Glyphs** (A8): tags and motifs about 1.3 × larger; the big wellies have a raindrop, so the dots belong to the bauble only; labels name the pattern (B14: "Green raindrop wellies", "Blue zigzag wellies", "Red checked wellies").
- **Sled cue** (A6, B8): two solid pale runner grooves inside the spot box instead of the dashed patch. **Wall lamp** (A9, B10): a globe sconce. **Clothesline end** (B11): a screw-eye with a knot. **Hat line** (B9): shortened and moved up under the placed hat's brim; the hat spot moved 7 down to sit on the head. **Boot tray** (B12): the size claim is gone (equal compartments; the tags are the cue).
- **Finale glow** (A10): on the fanlight (y 190). **Stripes bauble** (A12): starts behind the snowdrift, not under its own fir. **Thumbnail** (B6): cropped. **Builder notes** (A11, B15): see "For the builder". **Shovel snap** (B16): 56, its whole length.
- Not changed: B17 (wreath, sled, scarf and lantern also appear in the attic, in different designs and places; replacing two would mean new spots and cues, left for a later round).
