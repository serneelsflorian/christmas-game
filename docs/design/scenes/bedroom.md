# Scene 5: kids' bedroom (F13)

Status: design, branch `design/f13-bedroom` (based on `design/f13-porch`). Admin name "Kids' bedroom", id `bedroom`. Meets the F12 rules in `docs/design/difficulty.md` (sections 1 to 10), the lessons of the kitchen, attic and porch reviews, and the new **toast rule** (below). Review round 1 applied (see the end of this file). Original art in the F3 style (style guide section 2): ink outlines, flat token fills, one deep shade and a white highlight per item. It borrows nothing from any existing game, branded toy or character; the plush toys are generic bunny / penguin / reindeer shapes, and nobody's Santa appears (only a letter addressed to him).

**Needs the F12 renderer**: front layer (`room-front.svg`, back-layer starts), easy decor (`easy.decor`), key matching in normal, `target.lit`. With the v1 renderer the hidden starts, the bin and the nightlight's glow do not work.

Preview: `design/scene-preview-bedroom.html` (`#normal`, `#easy`, `#hint`, `#tidy`, `#easy-tidy`, `#debug`, `#debug-targets`), built by `node design/build-difficulty-preview.mjs bedroom`.

## The room

Story: christmas eve, bedtime. The kids' bedroom is in a muddle; put everything back before bed and the big present waits at the foot of the bed, on its red rug. Portrait 390 × 844, same play area and header rules as the other scenes. Last scene of the five: the coziest and the most night-time one (dark window, moon, lamp and fairy lights, warm glow as the room fills).

- **Ceiling and top wall:** a fairy-light swag of gold bulbs under the cream ceiling (behind the header, decor only); frost-blue wallpaper with cream crosses and dots; oat panelling with a wood rail below room y 432 (the dado), so the lower wall is warm.
- **Window** (centre): an arched night window with a moon and stars over snowy hills, cream curtains with berry hems and ties; below the tie-backs the curtains fall outward, behind the ends of a deep cream **sill** (x 104 to 286, a top face and a 14-deep front face, drawn over the curtains), so the two sill start zones are bare sill, not fabric. On the sill a **little christmas tree** in a red pot with a garland of gold bulbs: its bare tip, a gold spring on a cream clip plate (14 × 16), is the tree-top star's place; three ornament **tags** hang on the branches (a 22 × 26 cream card above an empty hook, showing the ornament: a snowy pinecone, a little red bird, a gold bell with a berry bow).
- **Bookshelf** (top left): filler books and three gaps, each with a label card on the board that repeats the book's spine pattern (dots, bands, stars).
- **Gown hook** under the shelf with a pale gown-shaped patch on the wallpaper; a **socket** plate beside it (the moon nightlight plugs in; it glows once placed, `lit-nightlight`).
- **Nightstand** (left): a lace doily (the plate of cookies) and a blue coaster with the wet ring of a glass (an ink-edged cream ring the size of the tumbler's foot) and a milk drop (the glass of milk).
- **Bed** (centre): headboard with its own fairy-light swag, a pillow with a teddy head embroidered on it (wood on snow, 24 × 19: the teddy's place, and only the teddy's), a checked quilt (frost / cream, berry edge). The **footboard** is front layer, with a stocking hook and berry bow on its left post (the stocking's place).
- **Cubby tower** (right): three cubbies with dark wood silhouettes of a bunny, a reindeer and a penguin.
- **Desk** (right): a lamp (glows with progress) and a red **mailbox** with a slot and an envelope plate (the letter to Santa).
- **Floor:** boards, a **slipper mat** by the nightstand (frost, with the two slipper soles as ink dashed outlines on frost-light, toes right like the item), a plain berry **rug** with a cream border at the foot of the bed (the present; no motif, so it suggests nothing else), a big braided rug with a **train track** and two carriages whose gold coupling hook waits for the engine.
- **Front layer** (`room-front.svg`): the footboard, a frost-deep **toy chest** under the desk (its lid is the occluder `toy-chest-lid` with `itemsMayRest`, so a thing can lie on it), and the front of the wicker **bin** (front left). The bin's dark inside and back rim are in `room.svg`, so it reads open; its inside is at x ≤ 86.

## Items (24 in normal, 8 in easy)

| id | label | group | key (spot) | cue | decoy | normal start | easy |
|---|---|---|---|---|---|---|---|
| book-dots | Red spotty book | book | gap-dots | label card in the gap: **dots** | | floor, −58° | ✓ |
| book-bands | Green striped book | book | gap-bands | label card: **bands** | | **under the bed** (76 %), −106° | decor |
| book-stars | Blue starry book | book | gap-stars | label card: **stars** | | on the desk, 76° | decor |
| plush-bunny | Blue bunny | plush | cubby-bunny | bunny silhouette (long ears) | | floor, −64° | ✓ |
| plush-reindeer | Reindeer | plush | cubby-reindeer | reindeer silhouette (antlers) | | floor (left), −28° | decor |
| plush-penguin | Penguin | plush | cubby-penguin | penguin silhouette (flippers, no ears) | | on the toy-chest lid, 74° | decor |
| orn-cone | Snowy pinecone | ornament | orn-cone | tag: **pinecone** (scalloped cone, cream-tipped scales) | | floor, 128° | ✓ |
| orn-bell | Gold bell with a bow | ornament | orn-bell | tag: **bell** with a berry **bow** | | **behind the toy chest** (64 %: crown and bow over the lid), −38° | decor |
| orn-bird | Little red bird | ornament | orn-bird | tag: **bird** (beak, tail, cream breast and wing) | | on the quilt, 44° | decor |
| tree-star | Tree-top star | star | tree-top | bare tree tip: gold spring on a cream clip plate | | floor, 54° | ✓ |
| teddy | Teddy bear | teddy | pillow | the empty pillow with a teddy head embroidered on it | | floor (left), 34° | ✓ |
| stocking | Stocking | stocking | bedpost-hook | hook and bow on the footboard post | | floor, −66° | ✓ |
| engine | Toy train engine | engine | track-front | coupling hook in front of the carriages | | floor, off the track, −24° | ✓ |
| gown | Dressing gown | gown | gown-hook | hook + pale gown patch | | **under the bed** (66 %), 68° | decor |
| nightlight | Moon nightlight | nightlight | socket | socket plate; glows once placed (`lit-nightlight`) | | on the quilt, 38° | decor |
| letter | Letter to Santa | letter | mailbox-slot | mailbox slot + envelope plate | | on the window sill, 24° | decor |
| cookies | Plate of cookies | cookies | nightstand-doily | doily | | on the window sill, −22° | decor |
| milk | Glass of milk | milk | nightstand-coaster | coaster with a glass ring | | floor, 112° | decor |
| slippers | Slippers | slippers | slipper-mat | mat with the two soles outlined (ink, dashed) | | floor, −24° | decor |
| paper-ball | Crumpled paper | decoy | basket | | ✓ snow | **under the teddy** (79 %) | — |
| wrapper | Sweet wrapper | decoy | basket | | ✓ dawn | under the present | — |
| crayon | Broken crayon | decoy | basket | | ✓ ember | floor, off the track, −34° | — |
| balloon | Popped balloon | decoy | basket | | ✓ dusk | floor, 32° | — |
| gift-final | Big present | present | gift-rug | the plain berry rug at the foot of the bed (locked until the rest is placed) | | floor, 18° | ✓ |

Look-alike groups: books 3 (spine pattern dots / bands / stars, repeated on the label card), plush toys 3 (silhouette: long ears / antlers / flippers), ornaments 3 (silhouette and pattern: scalloped pinecone with cream scale tips / bird with beak, tail and cream wing / bell with a berry bow; none of these is an ornament in the living room or on the porch, whose ornaments are round baubles with zigzag, dots, snowflake and candy stripes). Every cue repeats a **shape or pattern**, never hue alone; checked in greyscale and with a deuteranopia filter (round-1 zooms of the tree, shelf and cubbies). No two pictograms are mirror twins. Sizes: the book label cards are 14 × 22 with a 9-unit pattern (dots 3.2 across, bars and star points ≥ 2.2 thick); the ornament tags are 22 × 26 cards with an 18 × 19 glyph (scale 0.74) and a 1.2-unit ink outline, its pattern elements 2.5 to 5 units (scale tips 3 wide, the bird's wing 7 × 4, the bow loops 6 × 4); the gold bell on cream is 1.8 : 1 by fill but its ink outline is 12.8 : 1.

Snap radii: books and ornaments 24 (spots 48 to 51 apart), plush 30 (cubbies 64 apart), gown 40, decoys 40, present 52, the other unique things 24 to 30. Every cue is inside or at the edge of its spot's snap radius (an ornament tag's bottom edge is 2 above its spot's top, 16 from the spot centre, its centre 29; label cards in the gap; silhouettes centred on the cubby spot) and none suggests a second place: the present's rug carries no motif, the pillow shows a teddy, not any plush, and the coaster shows a glass ring. Easy (`easy.snapRadius`, F13 build, the kitchen's, attic's and porch's rule): the item's short side clamped to 32 to 52, capped at half the distance to the nearest other easy spot, then never below its normal radius (the floor wins over the cap): toy train engine 34, blue bunny 32, stocking 32, teddy bear 38, red spotty book 32, present 52, tree-top star 31 and snowy pinecone 31 (cap: their spots are 62 apart, so the two zones just meet and do not overlap) (generated by `gen-targets.mjs`, `easySnap`). Every easy group has one spot (its look-alikes are decor); no easy radius reaches another easy spot.

Decoy look rule: decoys are snow (crumpled paper), dawn (sweet wrapper), ember (broken crayon) and dusk (a popped balloon: a limp scrap of rubber with its knot and a curly string); no look-alike group uses those colours or shapes, and no decoy has a home cue anywhere in the room (round 1: the empty juice box went, it looked like it belonged on the coaster). They go in the open bin (front left, 4 slots).

Hidden starts (4, `start.hidden`, honest occluder rects): the dressing gown (66 % visible) and the green striped book (76 %) under the bed (behind the footboard, `layer: back`), the gold bell behind the right end of the toy chest (64 %: only its crown and bow show over the lid, `layer: back`), the crumpled paper under the teddy (79 %, `start.under`; cream paper against the brown teddy, so it reads as a thing of its own). The sweet wrapper lies under the present (`start.under`) but is 99 % visible, so it is not counted as hidden. The two `start.under` pairs are the only hit-box overlaps above 25 % (40 % each).

Start zones (real horizontal surfaces only, none nests in another): 0 the floor (y 588 to 808); 1 the quilt top; 2 and 3 the window sill left and right of the tree's pot (x 128 to 176 and 214 to 266, on the visible sill); 4 the desk top left of the lamp; 5 the toy-chest lid; 6 under the bed (back layer); 7 behind the toy chest (back layer). Normal uses all 8: 6 things start off the floor (two on the sill, one on the desk, two on the quilt, one on the chest lid) plus three back-layer hidden starts. The bookshelf top and the cubby tops are not zones (they would break the toast rule). No plush starts on the quilt (it would point at the pillow). The floor starts are packed with a no-row penalty, so nothing lines up, and spread left and right (`side` in `gen-targets.mjs`: the reindeer and the teddy-and-paper pair start left of x 170, the engine right of x 220; 7 floor starts left of the room's centre line, 8 right). The engine and the broken crayon never start on the train track (band x 38 to 362, y 758 to 810; other things may lie across the rails). The tree-top star starts ≥ 60 units from the present's rug (82 in normal, 128 in easy). The present's lock badge (rotated with the present) stays inside x 4 to 386 and ≥ 20 units clear of every other start (its centre ≥ 30 from them; normal 34, easy 20 clear); `gen-targets.mjs` checks this for both modes. Every normal start is ≥ 150 units from its own spot.

**Toast rule (future check-layout rule 16):** toasts now sit at the top under the header, so no start (normal or easy, rotated bounding-box top) and no target's top edge is above room y 142. The bedroom's highest target is the tree-top star (top 156) and its highest starts are the cookies and the letter on the sill (bounding-box tops ≈ 278 and 280). `gen-targets.mjs` checks this (`TOP_MIN = 142`): it refuses a start zone above it and reports any start or target that crosses it.

Start look (check-layout rule 15, no reports): each thing has its own start rotation in `gen-targets.mjs`: tilts 20 to 60°, things on their side at 64 to 76° / 106 to 112° (none within 5° of ±90), the pinecone upside down (128°). Look-alikes lie at different angles (books −106 / 76 / −58, ornaments −38 / 44 / 128, plush 74 / −28 / −64). **Exception, the tree-top star:** a five-point star repeats every 72° and is mirror-symmetric every 36°, so "20° off square" is measured against its own symmetry: the most it can be off a symmetric pose is 18°, which 54° (normal) and −54° (easy) reach; both are also 36° off square for rule 15. Easy: 8 things on the open floor in front of the bed (y ≥ 620), ≥ 150 units from their spots, ≥ 30 from the bin, ≥ 20° off square (teddy −32, stocking 64, star −54, engine 26, spotty book −68, bunny 28, pinecone −46, present 22); the other 12 non-decoy things drawn in place as decor, the 4 decoys left out, bin empty. `startThumbs` lists only easy things.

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
- The game must read `modes` (F12): `dropped.easy` lists the 16 normal-only things (12 drawn as easy decor, the 4 decoys left out); the normal level is all 24.
- `target.lit`: the nightlight shows `lit-nightlight` only once placed (or as easy decor); hide it otherwise, as for the living room's candle. The rest of `room-lit.svg` (moon halo, fairy lights, tree bulbs, desk lamp) follows `--progress`.
- `thumb.svg` is 128 × 190 (cropped): show thumbnails at a fixed width with `height: auto`, or with `object-fit: cover`.
- Mention the toast rule (y ≥ 142) when rule 16 lands in check-layout; the bedroom already passes it.
- Copy: room label "A cosy kids' bedroom on christmas eve. Put everything back where it belongs."; start card body = `defaultGreeting` (129 characters); the present waits "at the foot of the bed".

## Review round 1 (applied)

Two reviews (A and B) of 84cbe80. What changed:

- **Present's rug** (A1, B2): plain berry with a cream border, no star; renamed `star-rug` → `gift-rug`. The tree-top star starts ≥ 60 from it (checked in `gen-targets.mjs`).
- **Ornaments** (A9, B5, B6): new set: snowy pinecone, little red bird, gold bell with a berry bow (ids `orn-cone`, `orn-bird`, `orn-bell`; the zigzag bauble and the striped drop are gone). Tags 22 × 26 with an 18 × 19 glyph, 1.2 ink outline, pattern elements ≥ 2.5 units; no dots, so no face; no zigzag, so no crown.
- **Lock badge** (A4, A5, B7, B8): present at 18° in normal, 22° in easy; the badge stays inside x 4 to 386 and ≥ 20 clear of other starts, checked for both modes. The crumpled paper now hides under the teddy, not the stocking.
- **Train track** (A11, B9): the engine and the crayon never start on it.
- **Window sill** (B1): curtains fall outward below the tie-backs, a deeper sill is drawn over their ends, zones 2 and 3 are clamped to the bare sill.
- **Rotations** (A2, A10): star 54 / −54 (see the exception above), easy stocking 64.
- **Slippers** (A6, B10): profile slippers (heel, toe box, cream cuff, pompom), frost-deep, not berry; the mat shows the two soles in ink dashes (9.4 : 1 on frost-light).
- **Decoy** (B3): the juice box became a popped balloon (dusk); the coaster shows a glass ring and a milk drop.
- **Pillow** (B4): a teddy head embroidered on it; the reindeer starts on the floor, not on the quilt.
- **Tree tip** (A8): cream clip plate 14 × 16 with an ink edge behind the gold spring.
- **Bell** (A7): now really behind the toy chest (64 % visible, crown and bow over the lid), at its right end, the penguin on the lid's left end.
- **Balance** (A3): side preferences in the packer; 7 floor starts left of the centre line, 8 right (before: 5 and 9).
- **Docs** (B11): cubbies are 64 apart (snap 30); tag geometry and glyph sizes corrected above.
