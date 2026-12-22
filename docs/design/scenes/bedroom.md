# Scene 5: kids' bedroom (F13)

Status: design, branch `design/f13-bedroom` (based on `design/f13-porch`). Admin name "Kids' bedroom", id `bedroom`. Meets the F12 rules in `docs/design/difficulty.md` (sections 1 to 10), the lessons of the kitchen, attic and porch reviews, and the new **toast rule** (below). Original art in the F3 style (style guide section 2): ink outlines, flat token fills, one deep shade and a white highlight per item. It borrows nothing from any existing game, branded toy or character; the plush toys are generic bunny / penguin / reindeer shapes, and nobody's Santa appears (only a letter addressed to him).

**Needs the F12 renderer**: front layer (`room-front.svg`, back-layer starts), easy decor (`easy.decor`), key matching in normal, `target.lit`. With the v1 renderer the hidden starts, the bin and the nightlight's glow do not work.

Preview: `design/scene-preview-bedroom.html` (`#normal`, `#easy`, `#hint`, `#tidy`, `#easy-tidy`, `#debug`, `#debug-targets`), built by `node design/build-difficulty-preview.mjs bedroom`.

## The room

Story: christmas eve, bedtime. The kids' bedroom is in a muddle; put everything back before bed and the big present waits at the foot of the bed, on the star rug. Portrait 390 × 844, same play area and header rules as the other scenes. Last scene of the five: the coziest and the most night-time one (dark window, moon, lamp and fairy lights, warm glow as the room fills).

- **Ceiling and top wall:** a fairy-light swag of gold bulbs under the cream ceiling (behind the header, decor only); frost-blue wallpaper with cream crosses and dots; oat panelling with a wood rail below room y 432 (the dado), so the lower wall is warm.
- **Window** (centre): an arched night window with a moon and stars over snowy hills, cream curtains with berry hems and ties. On the sill a **little christmas tree** in a red pot with a garland of gold bulbs: its bare tip with a gold spring is the tree-top star's place; three ornament **tags** hang on the branches (a silhouette and pattern on a cream card above an empty hook: red zigzag bauble, gold dotted bell, blue striped drop).
- **Bookshelf** (top left): filler books and three gaps, each with a label card on the board that repeats the book's spine pattern (dots, bands, stars).
- **Gown hook** under the shelf with a pale gown-shaped patch on the wallpaper; a **socket** plate beside it (the moon nightlight plugs in; it glows once placed, `lit-nightlight`).
- **Nightstand** (left): a lace doily (the plate of cookies) and a blue coaster (the glass of milk).
- **Bed** (centre): headboard with its own fairy-light swag, a pillow (the teddy's place), a checked quilt (frost / cream, berry edge). The **footboard** is front layer, with a stocking hook and berry bow on its left post (the stocking's place).
- **Cubby tower** (right): three cubbies with dark wood silhouettes of a bunny, a reindeer and a penguin.
- **Desk** (right): a lamp (glows with progress) and a red **mailbox** with a slot and an envelope plate (the letter to Santa).
- **Floor:** boards, a dashed-outline **slipper mat** by the nightstand, a berry **star rug** at the foot of the bed (the present), a big braided rug with a **train track** and two carriages whose gold coupling hook waits for the engine.
- **Front layer** (`room-front.svg`): the footboard, a frost-deep **toy chest** under the desk (its lid is the occluder `toy-chest-lid` with `itemsMayRest`, so a thing can lie on it), and the front of the wicker **bin** (front left). The bin's dark inside and back rim are in `room.svg`, so it reads open; its inside is at x ≤ 86.

## Items (24 in normal, 8 in easy)

| id | label | group | key (spot) | cue | decoy | normal start | easy |
|---|---|---|---|---|---|---|---|
| book-dots | Red spotty book | book | gap-dots | label card in the gap: **dots** | | floor, −58° | ✓ |
| book-bands | Green striped book | book | gap-bands | label card: **bands** | | **under the bed** (76 %), −106° | decor |
| book-stars | Blue starry book | book | gap-stars | label card: **stars** | | on the desk, 76° | decor |
| plush-bunny | Blue bunny | plush | cubby-bunny | bunny silhouette (long ears) | | floor, −64° | ✓ |
| plush-reindeer | Reindeer | plush | cubby-reindeer | reindeer silhouette (antlers) | | on the quilt, −28° | decor |
| plush-penguin | Penguin | plush | cubby-penguin | penguin silhouette (flippers, no ears) | | on the toy-chest lid, 74° | decor |
| orn-bauble | Red zigzag bauble | ornament | orn-bauble | tag: round bauble + **zigzag** | | floor, 128° | ✓ |
| orn-bell | Gold bell | ornament | orn-bell | tag: bell + **dots** | | **behind the toy chest** (77 %), −38° | decor |
| orn-drop | Blue striped drop | ornament | orn-drop | tag: drop + **stripes** | | on the quilt, 44° | decor |
| tree-star | Tree-top star | star | tree-top | bare tree tip with a gold spring | | floor, 36° | ✓ |
| teddy | Teddy bear | teddy | pillow | the empty pillow | | floor, 34° | ✓ |
| stocking | Stocking | stocking | bedpost-hook | hook and bow on the footboard post | | floor, −66° | ✓ |
| engine | Toy train engine | engine | track-front | coupling hook in front of the carriages | | floor, −24° | ✓ |
| gown | Dressing gown | gown | gown-hook | hook + pale gown patch | | **under the bed** (66 %), 68° | decor |
| nightlight | Moon nightlight | nightlight | socket | socket plate; glows once placed (`lit-nightlight`) | | on the quilt, 38° | decor |
| letter | Letter to Santa | letter | mailbox-slot | mailbox slot + envelope plate | | on the window sill, 24° | decor |
| cookies | Plate of cookies | cookies | nightstand-doily | doily | | on the window sill, −22° | decor |
| milk | Glass of milk | milk | nightstand-coaster | coaster | | floor, 112° | decor |
| slippers | Slippers | slippers | slipper-mat | mat with dashed slipper outlines | | floor, −24° | decor |
| paper-ball | Crumpled paper | decoy | basket | | ✓ snow | **under the stocking** (69 %) | — |
| wrapper | Sweet wrapper | decoy | basket | | ✓ dawn | under the present | — |
| crayon | Broken crayon | decoy | basket | | ✓ ember | floor, −34° | — |
| juice-box | Empty juice box | decoy | basket | | ✓ kraft | floor, 108° | — |
| gift-final | Big present | present | star-rug | the star rug at the foot of the bed (locked until the rest is placed) | | floor, −20° | ✓ |

Look-alike groups: books 3 (spine pattern dots / bands / stars, repeated on the label card), plush toys 3 (silhouette: long ears / antlers / flippers), ornaments 3 (shape and pattern: round + zigzag, bell + dots, drop + stripes). Every cue repeats a **shape or pattern**, never hue alone; checked in greyscale and with a deuteranopia filter (zooms of the shelf, tree and cubbies in the F13 report). No two pictograms are mirror twins. Glyphs on the tags and cards are 11 to 14 units.

Snap radii: books and ornaments 24 (spots 48 to 51 apart), plush 30 (cubbies 64 apart), gown 40, decoys 40, present 52, the other unique things 24 to 30. Every cue is inside or at the edge of its spot's snap radius (tags centred 7 above the ornament spot's top, label cards in the gap, silhouettes centred on the cubby spot) and none suggests a second place.

Decoy look rule: decoys are snow, dawn, ember and kraft, crumpled or wrapper-shaped; no look-alike group uses those colours or shapes, and no decoy has a home cue anywhere in the room. They go in the open bin (front left, 4 slots).

Hidden starts (4, `start.hidden`, honest occluder rects, each ≥ 60 % visible): the dressing gown and the green striped book under the bed (behind the footboard, `layer: back`), the gold bell behind the toy chest (`layer: back`), the crumpled paper under the stocking (`start.under`). The sweet wrapper lies under the present (`start.under`) but is more than 80 % visible, so it is not counted as hidden. The two `start.under` pairs are the only hit-box overlaps above 25 % (38 % and 41 %).

Start zones (real horizontal surfaces only, none nests in another): 0 the floor (y 588 to 808); 1 the quilt top; 2 and 3 the window sill left and right of the tree; 4 the desk top left of the lamp; 5 the toy-chest lid; 6 under the bed (back layer); 7 behind the toy chest (back layer). Normal uses all 8: 7 things start off the floor (two on the sill, one on the desk, three on the quilt, one on the chest lid) plus three back-layer hidden starts. The bookshelf top and the cubby tops are not zones (they would break the toast rule). The floor starts are packed with a no-row penalty, so nothing lines up. Every normal start is ≥ 150 units from its own spot.

**Toast rule (future check-layout rule 16):** toasts now sit at the top under the header, so no start (normal or easy, rotated bounding-box top) and no target's top edge is above room y 142. The bedroom's highest target is the tree-top star (top 156) and its highest start is the letter on the sill (bounding-box top ≈ 280). `gen-targets.mjs` checks this (`TOP_MIN = 142`): it refuses a start zone above it and reports any start or target that crosses it.

Start look (check-layout rule 15, no reports): each thing has its own start rotation in `gen-targets.mjs`: tilts 20 to 60°, things on their side at 64 to 76° / 106 to 112° (none within 5° of ±90), the bauble upside down (128°). Look-alikes lie at different angles (books −106 / 76 / −58, ornaments −38 / 44 / 128, plush 74 / −28 / −64). Easy: 8 things on the open floor in front of the bed (y ≥ 620), ≥ 150 units from their spots, ≥ 30 from the bin, ≥ 20° off square (teddy −32, stocking 72, star 34, engine 26, spotty book −68, bunny 28, bauble −46, present 20); 16 drawn in place as decor, decoys left out, bin empty. `startThumbs` lists only easy things.

## Time estimate (F12 model, section 2)

Normal: 9 look-alikes × 9 = 81, 10 unique × 6 = 60, 4 decoys × 7 + 8 = 36, 4 hidden × 6 = 24, present 4, scan 15 → **≈ 220 s ≈ 3.7 min** (quick player ≈ 2.5 min). Easy: 8 × 4.5 + 10 ≈ **46 s**. Not measured yet: time one real run on the preview build (difficulty.md section 10, step 7).

## Files and generators

| File | Made by |
|---|---|
| `design/scenes/bedroom/room.svg`, `room-lit.svg`, `room-front.svg`, `room-geom.json` | `node design/scenes/bedroom/gen-room.mjs` (20 cues, 4 occluders) |
| `design/scenes/bedroom/items/*.svg`, `targets/*.svg` | `node design/scenes/bedroom/gen-items.mjs` (25 items, 10 ghosts; also copies the shared `gift-final`, `gift-final-open`, `ghost-gift-final`) |
| `design/scenes/bedroom/targets.json` (v2), `scene.json` `dropped` | `node design/scenes/bedroom/gen-targets.mjs` (seed 1; hand-placed hidden starts, off-floor things rested on their surface, `start.under` pairs packed as one, the rest packed on the floor with a no-row penalty; `DRY=1 SEED=n` prints without writing) |
| `design/scenes/bedroom/thumb.svg` | `node design/tools/gen-thumb.mjs bedroom` (`thumb.front`; `thumb.crop` `[0, 96, 390, 579]`: window and tree, bed, cubbies, present; 128 × 190 px like the kitchen's and attic's) |
| `design/scenes/bedroom/art.mjs` | palette (F3 tokens), shared geometry (spots, window, bed), book patterns, plush silhouettes, ornament shapes shared by cues and items |

Order: `gen-room` → `gen-items` → `gen-targets` → `node design/tools/check-layout.mjs bedroom` → `gen-thumb.mjs bedroom` → `build-difficulty-preview.mjs bedroom`.

## For the builder

**The bedroom needs the F12 renderer. Register it only after PR 36 (`design/f12-harder`, the F12 renderer) is merged**, never before: it needs the front layer (`layers.front`), the back layer for `start.layer: "back"` and the bin slots, easy decor (`easy.decor`), key matching (`modes.normal.matching: "key"`), the stuck help ring and `target.lit`.

- `src/sceneList.ts` `SCENES`: `{ id: 'bedroom', name: "Kids' bedroom", things: { normal: 24, easy: 8 } }`.
- `src/scenes.ts` `REGISTRY`: five imports, all required: `../design/scenes/bedroom/scene.json`, `../design/scenes/bedroom/targets.json`, `../design/scenes/bedroom/room.svg?raw`, `../design/scenes/bedroom/room-lit.svg?raw` and `../design/scenes/bedroom/room-front.svg?raw`. Item art is found by the existing glob.
- The game must read `modes` (F12): `dropped.easy` lists the 16 normal-only things (drawn as easy decor); the normal level is all 24.
- `target.lit`: the nightlight shows `lit-nightlight` only once placed (or as easy decor); hide it otherwise, as for the living room's candle. The rest of `room-lit.svg` (moon halo, fairy lights, tree bulbs, desk lamp) follows `--progress`.
- `thumb.svg` is 128 × 190 (cropped): show thumbnails at a fixed width with `height: auto`, or with `object-fit: cover`.
- Mention the toast rule (y ≥ 142) when rule 16 lands in check-layout; the bedroom already passes it.
- Copy: room label "A cosy kids' bedroom on christmas eve. Put everything back where it belongs."; start card body = `defaultGreeting` (129 characters); the present waits "at the foot of the bed".
