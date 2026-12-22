# Scene 4: snowy front porch (F13)

Status: design, branch `design/f13-porch` (based on `design/f13-attic`). Meets the F12 rules in `docs/design/difficulty.md` (sections 1 to 10) and the lessons of the kitchen review (start zones on real horizontal surfaces only, off-floor starts, look-alike snap radii ≥ 24, an open decoy basket, easy starts ≥ 20° off square and ≥ 100 units from their spot, cue strokes ≥ 2.4 at ≥ 3 : 1). Original art in the F3 style (style guide section 2); it borrows nothing from any existing game or brand.

**Needs the F12 renderer**: front layer (`room-front.svg`, back-layer starts), easy decor (`easy.decor`), key matching in normal, `target.lit` (the lantern's glow). With the v1 renderer the hidden starts, the basket and the lantern glow do not work.

Preview: `design/scene-preview-porch.html` (`#normal`, `#easy`, `#hint`, `#tidy`, `#easy-tidy`, `#debug`, `#debug-targets`), built by `node design/build-difficulty-preview.mjs porch`.

## The scene

Story: christmas eve, night turning to dawn. We built a snowman and came in for cocoa, and left the porch in a muddle; put everything back and the present waits on the doormat. Portrait 390 × 844, same play area and header rules as the other scenes (targets from room y 182, nothing interactive above y 112 or below y 810).

- **Top (decor, behind the header):** a night sky with stars and a crescent moon (`room-lit.svg` turns it into a pink and gold dawn as the porch fills), the snowy porch roof, a cream fascia, gold string lights and icicles. Two cream porch posts wound with pine garland frame the scene.
- **Wall (clapboard):** a **clothesline** from the left post to a hook by the door, three clothes pegs with a pattern tag above each (three mittens); a big hook and a paler patch in a shovel's shape (snow shovel); a wall lamp (glows); the **berry front door** with a glowing fanlight, a nail and a paler ring where the wreath hangs; the **lit window** with a little tree inside and a window box of greens (its top is a start zone); a bracket on the right post with an empty hook and a robin waiting (bird feeder); the **bench** under the window with two berry tie-bows on its back rail (cushion), its seat's right half is a start zone.
- **Deck:** a dark **boot tray** with three compartments and a pattern tag above each (three pairs of wellies, also three sizes), the doormat (the present's place). The deck itself is a start zone.
- **Steps and garden:** three snowy steps between two newel posts (the right cap has a brass plate with a candle ring: the lantern; the right post also has an empty rope loop and a dashed pressed patch in the snow where the sled leant); a stone path; the **little fir** in a berry planter with three ornament hooks and a pattern tag above each; the **snowman** with a bare head (pale hat line), a nose hole, a bare neck line and three dimples down its front; a wicker basket for the decoys; footprints in the snow.
- **Front layer** (`room-front.svg`): the bench's apron, legs and lower rail; the fir's planter; a snowdrift at the snowman's base; the basket front (its dark inside and back rim are in `room.svg`, so it reads open). The snowman itself is in `room.svg`, so ghosts and hint rings on its four spots are never hidden behind it.

## Items (24 in normal, 8 in easy)

| id | label | group | key (spot) | cue | decoy | normal start | easy |
|---|---|---|---|---|---|---|---|
| mitten-heart | Red heart mitten | mitten | peg-heart | tag above the peg: berry + cream **heart** (= the mitten's back) | | snow | ✓ |
| mitten-diamond | Green diamond mitten | mitten | peg-diamond | tag: pine + cream **diamond** | | **behind the snowdrift** (63 %) | decor |
| mitten-star | Yellow star mitten | mitten | peg-star | tag: gold + berry-deep **star** | | lying on the deck, front left | decor |
| welly-big | Big green wellies | welly | tray-big | tag above the compartment: pine + cream **dots** (= the boot's shaft); biggest boots | | snow, on its side | ✓ |
| welly-mid | Blue zigzag wellies | welly | tray-mid | tag: frost-deep + cream **zigzag**; middle size | | lying in the window box | decor |
| welly-small | Small red wellies | welly | tray-small | tag: berry + cream **checks**; smallest | | **under the bench**, behind its legs and rail (64 %) | decor |
| orn-flake | Blue snowflake bauble | ornament | fir-flake | tag above the hook: frost-deep + cream **snowflake** | | snow | ✓ |
| orn-stripes | Red striped bauble | ornament | fir-stripes | tag: berry + cream **candy stripes** | | **behind the planter's left end** (71 %) | decor |
| orn-dots | Yellow dotted bauble | ornament | fir-dots | tag: gold + berry-deep **dots** | | snow | decor |
| wreath | Wreath | wreath | door-nail | nail with a cream halo + paler ring on the door | | snow | ✓ |
| top-hat | Top hat | hat | snowman-head | the snowman's bare head, pale hat line | | path | ✓ |
| carrot | Carrot nose | carrot | snowman-nose | nose hole in the face | | lying on the bench seat | ✓ |
| scarf | Striped scarf | scarf | snowman-neck | bare neck line | | draped on the steps | decor |
| coal-buttons | Coal buttons | buttons | snowman-front | three dimples down the front | | **behind the planter's right end** (66 %) | decor |
| sled | Wooden sled | sled | post-sled | empty rope loop on the right post + pressed patch in the snow | | snow, on its side | ✓ |
| bird-feeder | Bird feeder | feeder | feeder-hook | empty hook on the post bracket, a robin waiting | | deck, in front of the bench | decor |
| lantern | Candle lantern | lantern | post-cap | brass plate with a candle ring on the right newel cap; glows once placed (`lit-lantern`) | | snow | decor |
| shovel | Snow shovel | shovel | shovel-hook | big hook + paler shovel-shaped patch (snap 50: anywhere along its drawn length) | | path | decor |
| cushion | Bench cushion | cushion | bench-ties | two tie-bows on the bench back | | snow | decor |
| newspaper | Rolled-up newspaper | decoy | basket | | ✓ stone, frost-light sleeve | **under the sled** (72 %) | — |
| cocoa-cup | Empty cocoa cup | decoy | basket | | ✓ kraft | lying on the left newel cap | — |
| flip-flop | Lost flip-flop | decoy | basket | | ✓ dawn (peach) | deck, front left | — |
| pinecone | Pinecone | decoy | basket | | ✓ wood | snow | — |
| gift-final | Big present | present | doormat | the doormat (locked until the rest is placed) | | path | ✓ |

Look-alike groups: mittens 3 (knit motif), wellies 3 (motif and size), ornaments 3 (pattern). Every cue repeats a **shape or pattern**, never hue alone, and passes the greyscale check (`porch-tidy-grey-*.png`). Spots of a group are 48 to 52 units apart, so their snap radii are 24; unique things 24 to 32, the shovel 50 and the sled 40 (long things: a drop anywhere along their drawn length snaps), decoys 40, present 52. The four snowman pieces are separate one-spot groups.

Decoy look rule: the decoys are stone, kraft, dawn and wood; no look-alike group uses those as its main colour (mittens berry / pine / gold, wellies pine / frost-deep / berry, ornaments frost-deep / berry / gold), and none shares a silhouette class (mitten, welly, round bauble).

Hidden starts (5, `start.hidden`): 4 behind the front layer (bench, planter × 2, snowdrift), 1 under another item (`start.under`: the newspaper under the sled). Start zones (all real horizontal surfaces): the garden snow and path; the porch deck; the steps; the window box; the bench seat's right half; the left newel post's cap. Off the snow: welly-mid (window box), carrot (bench seat), cocoa cup (newel cap), scarf (steps), mitten-star, flip-flop and bird feeder (deck), welly-small (deck, under the bench), so 8 of 24 starts are off the garden snow. Every normal start is ≥ 100 units from its own spot (all but orn-stripes 111 and the bird feeder 147 ≥ 150), and every start is ≥ 20° off square or lying on its side. Easy: 8 things on the open snow and path, ≥ 120 units from their spots, 16 drawn in place as decor, decoys left out, basket empty.

## Time estimate (F12 model, section 2)

Normal: 9 look-alikes × 9 = 81, 10 unique × 6 = 60, 4 decoys × 7 + 8 = 36, 5 hidden × 6 = 30, present 4, scan 15 → **≈ 226 s ≈ 3.8 min** (quick player ≈ 2.5 min). Worst case: 126 + 90 + 61 + 60 + 6 + 25 ≈ 368 s ≈ 6 min, cut down by the stuck help. Easy: 8 × 4.5 + 10 ≈ **46 s**. Not measured yet: time one real run on the preview build (difficulty.md section 10, step 7).

## Files and generators

| File | Made by |
|---|---|
| `design/scenes/porch/room.svg`, `room-lit.svg`, `room-front.svg`, `room-geom.json` | `node design/scenes/porch/gen-room.mjs` |
| `design/scenes/porch/items/*.svg`, `targets/*.svg` | `node design/scenes/porch/gen-items.mjs` (also copies the shared `gift-final`, `gift-final-open`, `ghost-gift-final`) |
| `design/scenes/porch/targets.json` (v2), `scene.json` `dropped` | `node design/scenes/porch/gen-targets.mjs` (seed 4; hand-placed hidden and off-snow starts, the rest packed on the snow and path, spread out) |
| `design/scenes/porch/thumb.svg` | `node design/tools/gen-thumb.mjs porch` (opt-in `thumb.front`) |
| `design/scenes/porch/art.mjs` | palette (F3 tokens), motifs, the three look-alike groups, the cue tag, and every spot box (`SPOT`), so the room's cues and the layout's targets share one source |

Order: `gen-room` → `gen-items` → `gen-targets` → `node design/tools/check-layout.mjs porch` → `gen-thumb.mjs porch` → `build-difficulty-preview.mjs porch`.

Thumbnail: the generated thumb is the whole tidy scene; at 64 px its focal point is the berry door with the wreath, with the fir and the snowman below. The lower third is pale snow and path, so it reads lighter than the attic and kitchen thumbs. If `gen-thumb.mjs` gets a crop option, use `"thumb": { "front": true, "crop": [0, 100, 390, 600] }` (sky edge to the snowman's base: door, window, fir, snowman). `gen-thumb.mjs` does not support it today, so `scene.json` only sets `front`.

## For the builder

- `src/sceneList.ts` `SCENES`: `{ id: 'porch', name: 'Snowy porch', things: { normal: 24, easy: 8 } }`.
- `src/scenes.ts` `REGISTRY`: the four imports `../design/scenes/porch/scene.json`, `../design/scenes/porch/targets.json`, `../design/scenes/porch/room.svg?raw`, `../design/scenes/porch/room-lit.svg?raw`, plus `room-front.svg?raw` for the F12 front layer. Item art is found by the existing glob.
- `target.lit`: `lit-lantern` shows only once the lantern is placed (or as easy decor). Everything else in `room-lit.svg` (dawn sky, window, fanlight and lamp halos, string lights, fir lights) follows `--progress`. The halos are masked off the window, fanlight and lamp glass, so those stay saturated when lit.
- Ghosts and hint rings sit below the front layer: no target is under a front-layer shape except the bottom 2 units of the dotted bauble's spot (planter rim), so every ring and ghost shows.
- The basket's opening is the target box (300, 744, 76 × 32); its body runs below room y 810 as decor.
- Copy: start card body = `defaultGreeting`; the present waits "on the doormat by the front door".
