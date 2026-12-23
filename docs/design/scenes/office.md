# Scene 6: christmas office (F20)

Status: design, branch `design/f20-office` (from `main` c62104e), issue #57. Admin name "Christmas office", id `office`. Meets the F12 rules in `docs/design/difficulty.md` (sections 1 to 10), check-layout rules 1 to 16, the F18 placement rule (`docs/design/guide.md` 2.8), and the lessons of the kitchen, attic, porch and bedroom reviews. Original art in the F3 style (style guide section 2): ink outlines, flat fills, one deep shade and a white highlight per item; recoloured with a theme palette (below). No logo, wordmark, company name, template image or template text is in the repo: only colour values and art drawn for this scene.

**Needs the F12 renderer**: front layer (`room-front.svg`, back-layer starts), easy decor (`easy.decor`), key matching in normal, `target.lit`.

Preview: `design/scene-preview-office.html` (`#normal`, `#easy`, `#hint`, `#tidy`, `#easy-tidy`, `#debug`, `#debug-targets`), built by `node design/build-difficulty-preview.mjs office`.

## Palette (theme colours, `design/scenes/office/art.mjs`)

The ten theme colours are named tokens in `art.mjs` (`theme`), with tints and shades mixed from them (`derived`) and a few F3 tokens kept for christmas, glow and decoys (`f3`).

| Token | Hex | Theme slot | Used for |
|---|---|---|---|
| `lt1` | #FFFFFF | light 1 | ceiling, window frame, desk top, worktop, white tiles, mug rims, label cards and tags |
| `lt2` | #F3F2F1 | light 2 | sill front, skirting, drawer pedestal, printer body, kitchen-roll core |
| `warm` | #DDD9D5 | accent 6 | the walls, printer cabinet, item shades on white things |
| `warmDeep` / `warmDeeper` / `warmPale` | #BFB8B0 / #A39B92 / #EAE7E3 | mixed from accent 6 | carpet and its seams; the paler patches where the calendar and the hat hang |
| `blue` | #0B54F5 | accent 1 | counter doors, sky in the window, monitor screen, the blue look-alikes (snowflake mug, striped binder, icicle), advent calendar |
| `blueLight` | #4C76FF | accent 3 | the present's rug, the big rug's border, ream wrapper |
| `blueDeep` / `blueNight` / `bluePale` | #0838B0 / #0A2A7A / #C9D6FF | mixed from accents 1 and 3 | item shades, night sky, the big rug, snow shadows, glass of the coffee jug |
| `orange` | #FF5E29 | accent 2 | office chair, tree pot, mousepad, handles, santa hat, poinsettia, the orange look-alikes (tree mug, spotty binder, heart) |
| `orangeLight` | #FF884D | accent 4 | chair seat, string-light bulbs, saucer, desk-lamp shade light |
| `orangeDeep` / `orangePale` | #C9421A / #FFD7C4 | mixed from accents 2 and 4 | item shades, small highlights |
| `grey` | #424242 | accent 5 | the grey look-alikes (wavy mug, checked binder, banded bauble), desk mat, coffee machine hood, bin |
| `dk1` / `dk2` | #292929 / #1F1F1F | dark 1 / dark 2 | monitor bezel, desk frame, chair base, coffee machine, the bin's dark inside, the printer's paper drawer |
| F3 `pine`, `gold`, `glow`, `flame` | | | the christmas tree, star, bulbs and every glow (christmas stays readable); decoys use F3 `snow`, `pineLight`, `dusk`, `kraft` |

Outline: F3 ink #3B2A2F (2.5 items, 2 room), not dk1. The HUD, cards, rings, tags and the shared present are drawn in ink, so the office sits next to them like the other five scenes; dk1 is used as a fill (it would vanish as an outline on the dark monitor and chair base). Font: Fredoka (the shared UI), no new font.

Luminance pairs checked (greyscale and deuteranopia montage in the F20 report): blue #0B54F5 (L 0.13) and grey #424242 (L 0.05) are close in greyscale and so are never told apart by hue: every pair of look-alikes differs by pattern or silhouette. Blue against orange stays distinct for deuteranopes (blue vs olive-yellow). Pine tree on the warm wall and the orange pot keep their ink outline.

## The room

Story: the last workday before christmas. The office is in a muddle after the secret-santa swap; put everything back and the big present waits under the office tree, on its blue rug. Portrait 390 × 844, same play area and header rules as the other scenes.

- **Top (decor):** white ceiling tiles, a thin blue and orange band under the ceiling, a swag of gold and light-orange string lights.
- **Window** (centre): night sky in deep blue with a fine dot texture, blue city roofs with lit windows, snowy hills, falling snow; a rolled-up blind and a short garland with gold bulbs on the frame. Deep white **sill**; an orange saucer in its middle (the poinsettia). The sill left and right of the saucer are start zones.
- **Left wall:** a nail and a paler dashed rectangle (advent calendar), a grey hook with a paler hat-shaped patch (santa hat).
- **Office tree** (left, on the carpet, orange pot): gold bulbs only (neutral decor), a bare tip with a white clip plate and gold spring (the star), three ornament hooks each with a 22 × 26 white tag showing the ornament (heart, icicle, banded bauble).
- **Desk** (under the window): white top on a dark steel frame, a white drawer pedestal, a monitor with a blue screen (snowy hills and a low orange sun: no motif any item uses), a white dashed **base ring** with its cable (desk lamp; glows once placed, `lit-lamp`), a grey **desk mat** with a cable end (keyboard), an orange **mousepad** (mouse).
- **Coffee corner** (right): white tiles; a **binder shelf** with kraft and white box files and three gaps, a label card in each gap repeating the binder's hue and pattern, a pine garland with gold bulbs along its top; a **mug rail** with three gold hooks and a tag above each showing the mug's motif on its hue; a **kitchen-roll holder** with a bare dowel; a dark **coffee machine** with an empty hot plate under its spout (coffee jug); a white worktop on blue doors with orange handles.
- **Floor:** warm-grey carpet tiles, a big pale-blue rug with a blue border and a white stitch line (no motif), the **present's rug** (plain light blue, white border, no motif) in front of the tree.
- **Front layer** (`room-front.svg`): the orange **office chair** (backrest and seat are one occluder `chair-seat` with `itemsMayRest`, so a thing can lie on the seat in front of the backrest; the cushion front, gas lift and base hide things behind them), the white **printer** with an open, empty paper drawer (the ream) on a warm-grey **cabinet**, and the front of the grey mesh **bin** (front right; its dark inside and back rim are in `room.svg`, so it reads open; inside x 298 to 374).

## Items (24 in normal, 8 in easy)

| id | label | group | key (spot) | cue | decoy | normal start | easy |
|---|---|---|---|---|---|---|---|
| binder-dots | Orange spotty binder | binder | gap-dots | label card: orange + white **dots** | | floor, −66° | ✓ (68°) |
| binder-slash | Blue striped binder | binder | gap-slash | label card: blue + white **slashes** | | floor, 106° | decor |
| binder-checks | Grey checked binder | binder | gap-checks | label card: grey + white **checks** | | **behind the printer cabinet** (70 %), −112° | decor |
| mug-flake | Blue snowflake mug | mug | hook-flake | tag above the hook: blue + white **snowflake** | | floor, 36° | ✓ (−32°) |
| mug-fir | Orange tree mug | mug | hook-fir | tag: orange + white **fir** | | floor, −124° | decor |
| mug-waves | Grey wavy mug | mug | hook-waves | tag: grey + white **waves** | | **behind the bin** (77 %), 32° | decor |
| orn-icicle | Blue icicle ornament | ornament | orn-icicle | tag: **icicle** (long drop, white spiral bands) | | window sill, 74° | ✓ (−42°) |
| orn-heart | Orange heart ornament | ornament | orn-heart | tag: **heart** (white stitched edge, button) | | counter top, 118° | decor |
| orn-bauble | Grey bauble with a band | ornament | orn-bauble | tag: **round bauble** with a white band and three diamonds | | floor, 128° | decor |
| tree-star | Tree-top star | star | tree-top | bare tree tip: gold spring on a white clip plate | | floor, 54° | ✓ (−54°) |
| santa-hat | Santa hat | hat | hat-hook | hook + paler hat-shaped patch | | chair seat, 22° | ✓ (28°) |
| calendar | Advent calendar | calendar | calendar-nail | nail + paler dashed rectangle | | **behind the chair** (64 %), 24° | decor |
| poinsettia | Poinsettia | poinsettia | sill-saucer | orange saucer on the sill | | floor, −28° | decor |
| desk-lamp | Desk lamp | lamp | lamp-base | dashed base ring + cable; glows once placed (`lit-lamp`) | | floor, 72° | decor |
| keyboard | Keyboard | keyboard | desk-mat | grey desk mat + cable end | | floor, 34° | ✓ (−26°) |
| mouse | Computer mouse | mouse | mousepad | orange mousepad | | printer lid, −40° | decor |
| paper-roll | Kitchen roll | roll | roll-holder | holder with a bare dowel | | printer lid, −24° | decor |
| coffee-jug | Coffee jug | jug | hot-plate | empty hot plate under the machine's spout | | floor, −58° | ✓ (34°) |
| paper-ream | Pack of printer paper | ream | paper-drawer | the printer's open, empty paper drawer | | floor, −26° | decor |
| memo-ball | Crumpled note | decoy | basket | | ✓ snow | under the coffee jug (88 %, not hidden) | — |
| crisp-packet | Empty crisp packet | decoy | basket | | ✓ pine light | **under the present** (64 %) | — |
| dry-pen | Dried-out pen | decoy | basket | | ✓ dusk | window sill, −22° | — |
| band-ball | Rubber band ball | decoy | basket | | ✓ kraft | floor, 42° | — |
| gift-final | Big present | present | gift-rug | the plain blue rug in front of the tree (locked until the rest is placed) | | floor, 16° | ✓ (20°) |

Look-alike groups: binders 3 (spine pattern dots / slashes / checks, repeated on the label card in the gap), mugs 3 (motif snowflake / fir / waves on the tag above the hook), ornaments 3 (silhouette and pattern: icicle with spiral bands / heart with a stitched edge and button / round bauble with a white band). Every group uses blue, orange and grey once, and no motif is used by two groups; in greyscale blue and grey are close, so the pattern or silhouette carries the cue (checked in greyscale and with a deuteranopia filter, zooms in the report). No two pictograms are mirror twins and none reads as a face or crown (the bauble's band has diamonds, not a zigzag; the heart has one central button, no eyes). Sizes: binder label cards 16 × 24 with a 12 × 20 hue panel and a 10-unit pattern (dots 3.6 across, slash and check strokes 2.5 to 4.4); mug tags 22 × 24 with an 18 × 20 hue panel and a 13-unit motif (stroke 2.3 to 2.6); ornament tags 22 × 26 with a 17 × 22 glyph (scale 0.72) and a 1.2 ink outline; the heart's stitch dashes are 2.2 units at tag scale, the heart's outline is the cue there.

Snap radii: binders and mugs 24 (spots 48 apart), ornaments 24 (spots 56 to 80 apart), star 24, mouse 24, the other unique things 26 to 30, decoys 40, present 52. Every cue lies inside or at the edge of its spot's snap radius: binder label cards in the gap (centred on the spot), mug tags 24 from the spot centre (bottom edge 10 above the spot), ornament tags 17 from the spot centre, base ring / mat / pad / saucer / hot plate under the spot, nail and hook inside the spot. No cue suggests a second place: the present's rug and the big rug have no motif, the monitor shows hills and a sun (no snowflake, no fir), the tree's decor is gold only, the filler box files are kraft and white with no pattern, there is no paper tray, pen cup, snack drawer or second saucer. Easy (`easy.snapRadius`, the bedroom's rule): the item's short side clamped to 32 to 52, capped at half the distance to the nearest other easy spot, never below its normal radius: santa hat 36, every other easy thing 32, present 52.

Decoy look rule: snow (crumpled note), pine light with a cream band (crisp packet, crimped top: not round, not a mug or binder), dusk (pen) and kraft with dusk and pine bands (rubber band ball); no look-alike group uses those colours. None has a home in the office (no paper tray, no pen cup, no snack shelf, no desk tidy). They go in the open bin (front right, 4 slots).

Hidden starts (4, `start.hidden`, honest occluder rects generated from the front-layer shapes): the grey checked binder behind the left end of the printer cabinet (70 %, back layer), the grey wavy mug behind the bin's left side (77 %, back layer), the advent calendar behind the chair's cushion front, gas lift and base (64 %, back layer; its blue card and white doors show on both sides), the crisp packet under the present (64 %, `start.under`, green against the red present). The crumpled note lies under the coffee jug (`start.under`) but is 88 % visible, so it is not counted as hidden. The two `start.under` pairs are the only hit-box overlaps above 25 % (41 % and 48 %).

Start zones (real horizontal surfaces only, none nests in another): 0 the carpet (y 552 to 808); 1 and 2 the window sill left and right of the saucer (surface y 296); 3 the worktop left of the coffee machine (surface y 424, below the kitchen-roll spot); 4 the chair seat (surface y 516); 5 the printer's lid (surface y 537); 6 behind the chair, 7 behind the printer cabinet, 8 behind the bin (back layer). Normal uses 7 zones: 6 things start off the carpet (icicle and pen on the sill, heart on the worktop, santa hat on the chair seat, kitchen roll and mouse on the printer lid) plus three back-layer hidden starts. Vertical faces (walls, monitor, shelf back, cabinet and counter fronts, window glass) are never zones; the tops of the binder shelf and the coffee machine are not zones (above y 142 or onto a mug spot). Floor starts are packed with a no-row penalty and a crowd penalty (fewer than four starts within 110 units of each other where it fits); side preferences spread them (binder-dots, lamp, rubber band ball, paper left; keyboard, snowflake mug, bauble right). Every normal start is ≥ 150 units from its own spot (nearest: the kitchen roll on the printer lid, 162). The present's lock badge stays inside x 4 to 386 and ≥ 20 clear of every other start (normal 33, easy 54).

Start look (rule 15 reports nothing for the office): tilts 20 to 60° or 110 to 130°, tall things on their side at 72 to 74° / 104 to 112°, none within 5° of ±90; look-alikes lie at different angles (binders −66 / 106 / −112, mugs 36 / −124 / 32, ornaments 74 / 118 / 128). **Exception, the tree-top star** (as in the bedroom): a five-point star repeats every 72° and is mirror-symmetric every 36°, so 54° (normal) and −54° (easy) are the most it can be off a symmetric pose (18°), and 36° off square for rule 15. The rubber band ball is round, its bands show the turn. Easy: 8 things on the open floor and rug (y ≥ 620), ≥ 150 units from their spots (nearest: the present 169), ≥ 30 from the bin, every one ≥ 20° off square; the other 12 non-decoy things drawn in place as decor, the 4 decoys left out, bin empty. `startThumbs` lists only easy things.

Toast and coach: no start (rotated bounding-box top) or target top above room y 142; the highest target is the calendar (164), the highest starts are the icicle and the pen on the sill (tops ≈ 255 and 262). The top of the room is calm (ceiling, lights, window top, the wall patches): in the F18 preview (scratch copy with `office` added) the coach, the help bubble, the lock and basket toasts and the tip texts stay in the top slot at 390 × 844, 360 × 740 and 390 × 664, with 0 % cover of any ring or loose thing.

## Time estimate (F12 model, section 2)

Normal: 9 look-alikes × 9 = 81, 10 unique × 6 = 60, 4 decoys × 7 + 8 = 36, 4 hidden × 6 = 24, present 4, scan 15 → **≈ 220 s ≈ 3.7 min** (quick player ≈ 2.5 min). Easy: 8 × 4.5 + 10 ≈ **46 s**. Not measured yet: time one real run on the preview build (difficulty.md section 10, step 7).

## Files and generators

| File | Made by |
|---|---|
| `design/scenes/office/room.svg`, `room-lit.svg`, `room-front.svg`, `room-geom.json` | `node design/scenes/office/gen-room.mjs` (20 cues, 4 occluders) |
| `design/scenes/office/items/*.svg`, `targets/*.svg` | `node design/scenes/office/gen-items.mjs` (25 items, 8 ghosts; also copies the shared `gift-final`, `gift-final-open`, `ghost-gift-final`) |
| `design/scenes/office/targets.json` (v2), `scene.json` `dropped` | `SEED=1 node design/scenes/office/gen-targets.mjs` (hand-placed hidden starts, things rested on their surface, `start.under` pairs packed with their leader, the rest packed on the carpet; `DRY=1 SEED=n` prints without writing) |
| `design/scenes/office/thumb.svg` | `node design/tools/gen-thumb.mjs office` (`thumb.crop` `[0, 206, 296, 439]`: the lit tree, the present on its rug, the desk, the orange chair, the window sill; 128 × 190 like the others) |
| `design/scenes/office/art.mjs` | the palette as named tokens (`theme`, `derived`, `f3`), motifs, binder / mug / ornament definitions, ornament glyphs, every spot box (`SPOT`) |

Order: `gen-room` → `gen-items` → `SEED=1 gen-targets` → `node design/tools/check-layout.mjs office` → `gen-thumb.mjs office` → `build-difficulty-preview.mjs office`.

## For the builder

**The office needs the F12 renderer** (front layer, back layer for `start.layer: "back"` and the bin slots, easy decor, key matching, `target.lit`).

- `src/sceneList.ts` `SCENES`: `{ id: 'office', name: 'Christmas office', things: { normal: 24, easy: 8 } }`.
- `src/scenes.ts` `REGISTRY`: five imports, all required: `../design/scenes/office/scene.json`, `../design/scenes/office/targets.json`, `../design/scenes/office/room.svg?raw`, `../design/scenes/office/room-lit.svg?raw` and `../design/scenes/office/room-front.svg?raw` (the layout's `layers.front`). Item art is found by the existing glob. Until both entries exist, `npm test` fails its "one folder per listed scene" check (the folder is here, the registration is not).
- `target.lit`: `lit-lamp` (the desk lamp's warm pool) shows only once the desk lamp is placed (or as easy decor); hide it otherwise. The group is visible by default in `room-lit.svg`, like the other scenes' `target.lit` groups (the renderer hides it, as `build-difficulty-preview.mjs` does). Everything else in `room-lit.svg` (string lights, window garland, shelf garland, tree bulbs and tree glow, monitor glow, the coffee machine's light, the warm halo round the window; glass and screen masked so they stay saturated) follows `--progress`.
- Basket: the bin's opening is the target box (300, 704, 72 × 32); its 4 slots are drawn on the back layer, between `room.svg` and `room-front.svg`.
- `thumb.svg` is 128 × 190 (cropped): show it at a fixed width with `height: auto`, or with `object-fit: cover`.
- Finale glow centre: `scene.json` `glow` (60, 400), the tree.
- Copy: room label "A cosy little office on the last workday before christmas. Put everything back where it belongs."; start card body = `defaultGreeting` (123 characters); the present waits "under the office tree". Labels are plain everyday words (`scene.json` `labels`).
- F18: `help.order` lists the unique things first (santa hat, kitchen roll, mouse, desk lamp, coffee jug, keyboard, poinsettia, paper, star), then the look-alikes, then the hidden starts, then the decoys. The guide preview (`design/build-guide-preview.mjs`) lists its scenes by hand; add `'office'` to its list (and a `defaults` entry in `design/guide/preview-page.js`) to see the office there; it was checked with a scratch copy, not committed.
- **No brand assets in the repo.** The theme came from a template the user supplied; only its colour values are used (as tokens in `art.mjs`). The template file, its images, logos, fonts, names and texts are not in the repo and must not be added; the scene name stays neutral ("Christmas office", id `office`).
