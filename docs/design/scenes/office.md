# Scene 6: christmas office (F20)

Status: design, branch `design/f20-office` (from `main` c62104e), issue #57. Admin name "Christmas office", id `office`. Meets the F12 rules in `docs/design/difficulty.md` (sections 1 to 10), check-layout rules 1 to 16, the F18 placement rule (`docs/design/guide.md` 2.8), and the lessons of the kitchen, attic, porch and bedroom reviews. Original art in the F3 style (style guide section 2): ink outlines, flat fills, one deep shade and a white highlight per item; recoloured with a theme palette (below). No logo, wordmark, name, outside image or outside text is in the repo: only colour values and art drawn for this scene.

**Needs the F12 renderer**: front layer (`room-front.svg`, back-layer starts), easy decor (`easy.decor`), key matching in normal, `target.lit`.

Preview: `design/scene-preview-office.html` (`#normal`, `#easy`, `#hint`, `#tidy`, `#easy-tidy`, `#debug`, `#debug-targets`), built by `node design/build-difficulty-preview.mjs office`.

## Palette (theme colours, `design/scenes/office/art.mjs`)

The ten theme colours are named tokens in `art.mjs` (`theme`), with tints and shades mixed from them (`derived`) and a few F3 tokens kept for christmas, glow and decoys (`f3`).

| Token | Hex | Theme slot | Used for |
|---|---|---|---|
| `lt1` | #FFFFFF | light 1 | ceiling, cornice, window frame, desk top, worktop, white tiles, printer lid and cassette, mug rims, label cards and tags |
| `lt2` | #F3F2F1 | light 2 | sill front, skirting, drawer pedestal, printer body, kitchen-roll core |
| `warm` | #DDD9D5 | accent 6 | printer cabinet, the coffee maker's back panel, item shades on white things |
| `warmDeep` / `warmDeeper` / `warmPale` | #BFB8B0 / #A39B92 / #EAE7E3 | mixed from accent 6 | the shelf back; the paler patches where the calendar and the hat hang, the jug patch |
| `wall` / `wallLine` | #E4D7CC / #EDE4DC | accent 6 warmed with a little accent 4 (review round 1) | the walls and their soft panel lines |
| `carpet` / `carpetAlt` / `carpetSeam` | #C9B6A6 / #C2AE9D / #A89382 | mixed from accents 6 and 4 | carpet tiles on a straight grid, two close tones, and their seams |
| `patchDash` | #857A70 | darker accent 6 | the dashed edge of the wall and jug patches (about 3 : 1 on warmPale) |
| `red` / `redDeep` | #E23A1E / #A82A14 | the theme orange mixed toward orangeDeep | christmas red: santa hat, poinsettia bracts and pot band, the wreath's bow, the throw's stripe |
| `blue` | #0B54F5 | accent 1 | counter doors, sky in the window, monitor screen, the blue look-alikes (snowflake mug, striped binder, icicle), advent calendar |
| `blueLight` | #4C76FF | accent 3 | the present's rug, ream wrapper, water in the coffee maker's tank, printer screen |
| `blueDeep` / `blueNight` / `bluePale` | #0838B0 / #0A2A7A / #C9D6FF | mixed from accents 1 and 3 | item shades, night sky and the houses in the window, the monitor's night scene, snow shadows, glass of the coffee jug and the water tank |
| `orange` | #FF5E29 | accent 2 | office chair, tree pot, mousepad, handles, the beanbag's shade side, the orange look-alikes (fir mug, spotty binder, heart), poinsettia inner bracts |
| `orangeLight` | #FF884D | accent 4 | chair seat, beanbag, the warm rug's border band, string-light bulbs, saucer |
| `orangeDeep` / `orangePale` | #C9421A / #FFD7C4 | mixed from accents 2 and 4 | item shades, the warmer plate's ring; the warm oval rug |
| `grey` | #424242 | accent 5 | the grey look-alikes (wavy mug, checked binder, banded bauble), desk mat, monitor bezel, desk frame, coffee maker hood and tower, chair base, the bin's inside (review round 1: big masses are grey with a dk2 shade side and a light rim, not near-black) |
| `dk2` | #1F1F1F | dark 2 | small shade sides only (monitor bezel, coffee maker hood, the warmer plate); `dk1` #292929 is kept as a token but no longer used as a fill |
| `greyLight` | #7A7A7A | tint of accent 5 | the bin's mesh front, monitor stand, chair legs, filter basket, output tray |
| F3 `pine`, `gold`, `glow`, `flame` | | | the christmas tree, star, bulbs and every glow (christmas stays readable); decoys use F3 `snow`, `pineLight`, `dusk`, `kraft` |

Outline: F3 ink #3B2A2F (2.5 items, 2 room), not dk1. The HUD, cards, rings, tags and the shared present are drawn in ink, so the office sits next to them like the other five scenes; dk1 is used as a fill (it would vanish as an outline on the dark monitor and chair base). Font: Fredoka (the shared UI), no new font.

Luminance pairs checked (greyscale and deuteranopia montage in the F20 report): blue #0B54F5 (L 0.13) and grey #424242 (L 0.05) are close in greyscale and so are never told apart by hue: every pair of look-alikes differs by pattern or silhouette. Blue against orange stays distinct for deuteranopes (blue vs olive-yellow). Pine tree on the warm wall and the orange pot keep their ink outline.

## The room

Story: the last workday before christmas. The office is in a muddle after the secret-santa swap; put everything back and the big present waits by the office tree, on its blue rug. Portrait 390 × 844, same play area and header rules as the other scenes.

- **Top (decor):** white ceiling tiles, a plain white moulded cornice (no coloured band), a swag of gold and light-orange string lights.
- **Window** (centre): a flat night sky with small white stars (no texture), three little houses with snowy roofs and lit windows, snowy hills; a rolled-up blind and a short garland with gold bulbs on the frame. Deep white **sill**; an orange saucer in its middle (the poinsettia). The sill left and right of the saucer are start zones.
- **Left wall:** a nail and a paler dashed rectangle (advent calendar), a grey hook with a paler hat-shaped patch (santa hat).
- **Office tree** (left, on the carpet, orange pot): gold bulbs only (neutral decor), a bare tip with a white clip plate and gold spring (the star), three ornament hooks each with a 22 × 26 white tag showing the ornament (heart, icicle, banded bauble).
- **Desk** (under the window): white top on a grey steel frame, a white drawer pedestal, a monitor (grey bezel with a dk2 shade side) showing a night scene: a crescent moon over one lit house in the snow (no star, snowflake, fir or dots: item motifs), a white dashed **base ring** with its cable (desk lamp; glows once placed, `lit-lamp`), a grey **desk mat** with a cable end (keyboard), an orange **mousepad** (mouse).
- **Coffee corner** (right): a **wreath** on the wall above it (pine, gold bulbs, a red bow; decor, not a spot), white tiles; a **binder shelf** with kraft and white box files and three gaps, an 18 × 28 label card in each gap repeating the binder's hue and pattern, a pine garland with gold bulbs along its top; a **mug rail** with three gold hooks and, hanging from the rail inside the top of each mug spot, a 20 × 21 tag with the mug's motif on its hue (the placed mug covers it); a **kitchen-roll holder** with a bare dowel; a **filter coffee maker** (grey hood with a filter basket under it, a water tank with a window, a light back panel with a pale dashed jug-shaped patch, a round warmer plate as wide as the jug: the coffee jug's spot, no spout or cup cue); a white worktop on blue doors with orange handles.
- **Floor:** square carpet tiles on a straight grid in two close warm tones, a warm oval rug (orangePale with a solid light-orange border band and a thin ink line; no dashes, no motif), the **present's rug** (plain light blue, white border, no motif) in front of the tree and the desk pedestal. The tree casts a warm glow on the floor in `room-lit.svg`.
- **Front layer** (`room-front.svg`): the orange **office chair** (backrest and seat are one occluder `chair-seat` with `itemsMayRest`, so a thing can lie on the seat in front of the backrest; the cushion front, gas lift and base hide things behind them), the white **printer** (white lid, an output slot with a printed sheet sliding onto a sloped output tray, a small control strip with a screen and two buttons, and a pulled-out **paper cassette** at the bottom: light floor, two paper guides, open top, a front panel with a grip: the ream's spot) on a warm-grey **cabinet**, the front of the light grey mesh **bin** (front right; its inside and back rim are in `room.svg`, so it reads open; inside x 310 to 382), and a **beanbag** with a knitted throw (cream, a pine and a red stripe, a fringe) in the front left corner.

## Items (24 in normal, 8 in easy)

| id | label | group | key (spot) | cue | decoy | normal start | easy |
|---|---|---|---|---|---|---|---|
| binder-dots | Orange spotty binder | binder | gap-dots | label card: orange + white **dots** | | floor, −66° | ✓ (68°) |
| binder-slash | Blue striped binder | binder | gap-slash | label card: blue + white **slashes** | | floor, 106° | decor |
| binder-checks | Grey checked binder | binder | gap-checks | label card: grey + white **checks** | | **behind the printer cabinet** (70 %), −112° | decor |
| mug-flake | Blue snowflake mug | mug | hook-flake | tag inside the spot top: blue + white **snowflake** | | floor, 36° | ✓ (−32°) |
| mug-fir | Orange fir mug | mug | hook-fir | tag: orange + white **fir** | | **behind the beanbag** (74 %), −124° | decor |
| mug-waves | Grey wavy mug | mug | hook-waves | tag: grey + white **waves** | | **behind the bin** (79 %), −44° | decor |
| orn-icicle | Blue icicle ornament | ornament | orn-icicle | tag: **icicle** (long drop, white spiral bands) | | window sill, 74° | ✓ (−42°) |
| orn-heart | Orange heart ornament | ornament | orn-heart | tag: **heart** (white stitched edge, button) | | counter top, 118° | decor |
| orn-bauble | Grey bauble with a band | ornament | orn-bauble | tag: **round bauble** with a white band and three diamonds | | floor, 128° | decor |
| tree-star | Tree-top star | star | tree-top | bare tree tip: gold spring on a white clip plate | | floor, 54° | ✓ (−54°) |
| santa-hat | Santa hat | hat | hat-hook | hook + paler patch in the hat's own silhouette | | chair seat (brim in the seat, tip on the backrest), −22° | ✓ (28°) |
| calendar | Advent calendar | calendar | calendar-nail | nail + paler dashed rectangle | | **behind the chair** (64 %), 24° | decor |
| poinsettia | Poinsettia | poinsettia | sill-saucer | orange saucer on the sill | | **behind the beanbag** (58 %), −28° | decor |
| desk-lamp | Desk lamp | lamp | lamp-base | dashed base ring + cable; glows once placed (`lit-lamp`) | | floor, 72° | decor |
| keyboard | Keyboard | keyboard | desk-mat | grey desk mat + cable end (snap 34) | | floor, 34° | ✓ (−26°) |
| mouse | Computer mouse | mouse | mousepad | orange mousepad | | printer lid, −40° | decor |
| paper-roll | Kitchen roll | roll | roll-holder | holder with a bare dowel | | printer lid, −24° | decor |
| coffee-jug | Coffee jug (empty glass) | jug | hot-plate | round warmer plate + pale jug-shaped patch on the coffee maker's back panel | | floor, −58° | ✓ (34°) |
| paper-ream | Pack of printer paper | ream | paper-drawer | the printer's pulled-out, empty paper cassette | | floor, −26° | decor |
| memo-ball | Crumpled note | decoy | basket | | ✓ snow | under the coffee jug (88 %, not hidden) | — |
| crisp-packet | Empty crisp packet | decoy | basket | | ✓ pine light | **under the present** (64 %) | — |
| dry-pen | Dried-out pen | decoy | basket | | ✓ dusk | window sill, −22° | — |
| cracker | Pulled cracker | decoy | basket | | ✓ kraft, dusk band, cream ends | floor, 42° | — |
| gift-final | Big present | present | gift-rug | the plain blue rug in front of the tree (locked until the rest is placed) | | floor, 16° | ✓ (20°) |

Look-alike groups: binders 3 (spine pattern dots / slashes / checks, repeated on the label card in the gap), mugs 3 (motif snowflake / fir / waves on the tag above the hook), ornaments 3 (silhouette and pattern: icicle with spiral bands / heart with a stitched edge and button / round bauble with a white band). Every group uses blue, orange and grey once, and no motif is used by two groups; in greyscale blue and grey are close, so the pattern or silhouette carries the cue (checked in greyscale and with a deuteranopia filter, zooms in the report). No two pictograms are mirror twins and none reads as a face or crown (the bauble's band has diamonds, not a zigzag; the heart has one central button, no eyes). Sizes: binder label cards 18 × 28 with a 14 × 24 hue panel and a 13-unit pattern (s 1.3: dots 4.9 across, slash stroke 3.4, check squares 6); mug tags 20 × 21 with a 16 × 17 hue panel and a 13-unit motif (s 1.3: flake stroke 3.1, wave stroke 3.0, fir trunk 3.1 wide); ornament tags 22 × 26 with a 17 × 22 glyph (scale 0.72) and a 1.2 ink outline; the heart's stitch dashes are 3.2 units long at tag scale, the icicle's bands 1.7 wide.

Snap radii: binders and mugs 24 (spots 48 apart), ornaments 24 (spots 56 to 80 apart), star 24, mouse 24, the other unique things 26 to 30, decoys 40, present 52. Every cue lies inside or at the edge of its spot's snap radius: binder label cards in the gap (centred on the spot), mug tags inside the top of the spot (centre 2 from the spot centre; the placed mug covers the tag), ornament tags 17 from the spot centre, base ring / mat / pad / saucer / hot plate under the spot, nail and hook inside the spot. No cue suggests a second place: the present's rug and the warm oval rug have no motif and no dashed line, the monitor shows a moon and a house (no snowflake, no fir, no star), the coffee maker has no spout or cup-sized plate (its plate and patch are jug-sized), the printer has no window, the tree's decor is gold only, the filler box files are kraft and white with no pattern, there is no paper tray, pen cup, snack drawer or second saucer. Easy (`easy.snapRadius`, the bedroom's rule): the item's short side clamped to 32 to 52, capped at half the distance to the nearest other easy spot, never below its normal radius: santa hat 36, keyboard 34, every other easy thing 32, present 52. Keyboard snap 34 in normal (review A19: a drop with the keyboard's centre over either end of the 64-wide mat still lands; the mouse spot is 52 away and in another group).

Decoy look rule: snow (crumpled note), pine light with a cream band (crisp packet, crimped top: not round, not a mug or binder), dusk (pen) and a pulled christmas cracker (two torn kraft halves with a dusk band and cream crimped ends); no look-alike group uses those colours. None has a home in the office (no paper tray, no pen cup, no snack shelf, no desk tidy); the cracker is plainly christmas rubbish (review A9 replaced the rubber band ball, which reads as a desk object). They go in the open bin (front right, 4 slots).

Hidden starts (6, `start.hidden`, honest occluder rects generated from the front-layer shapes): the grey checked binder behind the left end of the printer cabinet (70 %, back layer), the grey wavy mug behind the light bin's left side (79 %, back layer; the bin is greyLight with grey mesh, so the dark mug's outline reads against it), the orange fir mug and the poinsettia behind the beanbag (74 % and 58 %, back layer), the advent calendar behind the chair's cushion front, gas lift and base (64 %, back layer; its blue card and white doors show on both sides), the crisp packet under the present (64 %, `start.under`, green against the red present). The crumpled note lies under the coffee jug (`start.under`) but is 88 % visible, so it is not counted as hidden. The two `start.under` pairs are the only hit-box overlaps above 25 % (41 % and 48 %).

Start zones (real horizontal surfaces only, none nests in another): 0 the carpet (y 552 to 808); 1 and 2 the window sill left and right of the saucer (surface y 296); 3 the worktop left of the coffee machine (surface y 424, below the kitchen-roll spot); 4 the chair seat (x 184 to 272, y 466 to 524: the seat only, review B8; the hat's brim sits in the seat at y 522, its tip leans on the lower backrest); 5 the printer's lid (surface y 537); 6 behind the chair, 7 behind the printer cabinet, 8 behind the bin, 9 behind the beanbag (back layer). Zone 1 starts at x 122, on the visible sill (A13). Normal uses 8 zones (check-layout counts a start in the first zone that holds it, so two back-layer starts count as carpet): 6 things start off the carpet (icicle and pen on the sill, heart on the worktop, santa hat on the chair seat, kitchen roll and mouse on the printer lid) plus five back-layer hidden starts. Vertical faces (walls, monitor, shelf back, cabinet and counter fronts, window glass) are never zones; the tops of the binder shelf and the coffee machine are not zones (above y 142 or onto a mug spot). Floor starts are packed with a no-row penalty (bottom edges or centres within 10 of a neighbour's), a crowd penalty and a crowd-window rule (no 200 × 200 window holds more than 8 visible floor starts; the packer scores every candidate's fullest window); every packed floor start has a side (left of x 192: lamp, jug with its note, spotty binder, bauble, present with its packet; right of x 198: keyboard, striped binder, snowflake mug, ream, cracker, star). Result (seed 14): 12 visible floor starts, 6 left and 6 right of x 195, fullest 200 × 200 window 8, no three visible starts level within ±12. Every normal start is ≥ 150 units from its own spot (nearest: the ream 151, the bauble 152). The present's lock badge stays inside x 4 to 386 and ≥ 20 clear of every other start (normal 20, easy 26).

Start look (rule 15 reports nothing for the office): tilts 20 to 60° or 110 to 130°, tall things on their side at 72 to 74° / 104 to 112°, none within 5° of ±90; look-alikes lie at different angles (binders −66 / 106 / −112, mugs 36 / −124 / −44, ornaments 74 / 118 / 128). **Exception, the tree-top star** (as in the bedroom): a five-point star repeats every 72° and is mirror-symmetric every 36°, so 54° (normal) and −54° (easy) are the most it can be off a symmetric pose (18°), and 36° off square for rule 15. Easy: 8 things on the open floor and rug (y ≥ 600), centres x 40 to 300, ≥ 150 units from their spots (nearest: the present 156), ≥ 30 from the bin, every one ≥ 20° off square; the keyboard and the snowflake mug lie right of x 220 and below y 700; no rows or columns (a neighbour within 150 across sits ≥ 30 higher or lower, one within 130 up or down ≥ 30 to the side, a scored penalty; result: at most pairs); the other 12 non-decoy things drawn in place as decor, the 4 decoys left out, bin empty. `startThumbs` lists only easy things.

Toast and coach: no start (rotated bounding-box top) or target top above room y 142; the highest target is the calendar (164), the highest starts are the icicle and the pen on the sill (tops ≈ 255 and 262). The top of the room is calm (ceiling, lights, window top, the wall patches): in the F18 guide preview (`?scene=office`) the coach, the help bubble, the lock and basket toasts and the tip texts stay in the top slot at 390 × 844, 360 × 740 and 390 × 664, with 0 % cover of any ring or loose thing.

## Time estimate (F12 model, section 2)

Normal: 9 look-alikes × 9 = 81, 10 unique × 6 = 60, 4 decoys × 7 + 8 = 36, 6 hidden × 6 = 36, present 4, scan 15 → **≈ 232 s ≈ 3.9 min** (quick player ≈ 2.5 min). Easy: 8 × 4.5 + 10 ≈ **46 s**. Not measured yet: time one real run on the preview build (difficulty.md section 10, step 7).

## Files and generators

| File | Made by |
|---|---|
| `design/scenes/office/room.svg`, `room-lit.svg`, `room-front.svg`, `room-geom.json` | `node design/scenes/office/gen-room.mjs` (20 cues, 4 occluders) |
| `design/scenes/office/items/*.svg`, `targets/*.svg` | `node design/scenes/office/gen-items.mjs` (25 items, 8 ghosts; also copies the shared `gift-final`, `gift-final-open`, `ghost-gift-final`) |
| `design/scenes/office/targets.json` (v2), `scene.json` `dropped` | `node design/scenes/office/gen-targets.mjs` (seed 14 is the default (hand-placed hidden starts, things rested on their surface, `start.under` pairs packed with their leader, the rest packed on the carpet; `DRY=1 SEED=n` prints without writing, with the balance, window and row metrics) |
| `design/scenes/office/thumb.svg` | `node design/tools/gen-thumb.mjs office` (`thumb.crop` `[0, 240, 280, 416]`: the lit tree, the present on its rug, the desk, the orange chair; top edge under the calendar and the hat, right edge on the tile wall (B12); 128 × 190 like the others) |
| `design/scenes/office/art.mjs` | the palette as named tokens (`theme`, `derived`, `f3`), motifs, binder / mug / ornament definitions, ornament glyphs, every spot box (`SPOT`) |

Order: `gen-room` → `gen-items` → `gen-targets` → `node design/tools/check-layout.mjs office` → `gen-thumb.mjs office` → `build-difficulty-preview.mjs office`.

## For the builder

**The office needs the F12 renderer** (front layer, back layer for `start.layer: "back"` and the bin slots, easy decor, key matching, `target.lit`).

- `src/sceneList.ts` `SCENES`: `{ id: 'office', name: 'Christmas office', things: { normal: 24, easy: 8 } }`.
- `src/scenes.ts` `REGISTRY`: five imports, all required: `../design/scenes/office/scene.json`, `../design/scenes/office/targets.json`, `../design/scenes/office/room.svg?raw`, `../design/scenes/office/room-lit.svg?raw` and `../design/scenes/office/room-front.svg?raw` (the layout's `layers.front`). Item art is found by the existing glob. Until both entries exist, `npm test` fails its "one folder per listed scene" check (the folder is here, the registration is not).
- `target.lit`: `lit-lamp` (the desk lamp's warm pool) shows only once the desk lamp is placed (or as easy decor); hide it otherwise. The group is visible by default in `room-lit.svg`, like the other scenes' `target.lit` groups (the renderer hides it, as `build-difficulty-preview.mjs` does). Everything else in `room-lit.svg` (string lights, window garland, shelf garland, tree bulbs and tree glow, monitor glow, the coffee machine's light, the warm halo round the window; glass and screen masked so they stay saturated) follows `--progress`.
- Basket: the bin's opening is the target box (312, 706, 68 × 32); its 4 slots are drawn on the back layer, between `room.svg` and `room-front.svg`.
- `thumb.svg` is 128 × 190 (cropped): show it at a fixed width with `height: auto`, or with `object-fit: cover`.
- Finale glow centre: `scene.json` `glow` (60, 400), the tree.
- Copy: room label "A cosy little office on the last workday before christmas. Put everything back where it belongs."; start card body = `defaultGreeting`, with `cardTitle` and `cardEyebrow` the same as those of `render/render.json` since the rendered office is live; the present waits "by the office tree" (review A14 / B13: it stands beside the tree, on its rug in front of the desk pedestal). Labels are plain everyday words (`scene.json` `labels`).
- F18: `help.order` lists the unique things first (santa hat, kitchen roll, mouse, desk lamp, coffee jug, keyboard, poinsettia, paper, star), then the look-alikes, then the hidden starts, then the decoys. The guide preview lists `office` (`design/build-guide-preview.mjs` scene list, a `defaults` entry in `design/guide/preview-page.js`; open `design/guide-preview.html#coach?scene=office`).
- **No brand assets in the repo.** The scene uses a theme palette: only colour values (as tokens in `art.mjs`). No outside file, image, logo, font, name or text is in the repo and none may be added; no motif of the palette's source is drawn (no coloured stripe band, no halftone or dot texture, no duotone buildings); the scene name stays neutral ("Christmas office", id `office`).

## Review round 1

Two reviews (A: 20 findings, B: 14) on 7660f42. What changed, by finding:

- **Balance and crowding (A6, B1).** Every packed floor start has a side; the orange fir mug and the poinsettia now start behind a new front-layer beanbag (front left), so the floor shows 12 visible starts, 6 left and 6 right of x 195 (was 11 / 4 of 15). `gen-targets.mjs` scores each candidate's fullest 200 × 200 window (exact, windows slid to the starts' edges) and drops a start that would push one above 8: fullest window 8 (was 12). The row penalty is stronger (±10, weight 24); no three visible starts are level within ±12. Four visible starts lie in x 200 to 295, y 600 to 808.
- **Easy (A7, B2).** Centres x 40 to 300, the keyboard and the snowflake mug right of x 220 and below y 700, the present left; row and column penalties: no three easy starts share a 30-unit band across 150 units, or a 30-unit column over 130.
- **Cold, bare bottom third, Halloween lean (A3, A4, B3).** The big pale-blue rug became a smaller warm oval (orangePale, light-orange woven band, solid lines); a beanbag with a knitted throw fills the front left (no item motif); the tree throws a warm glow on the floor (`room-lit.svg`); walls and carpet are one step warmer (`wall`, `carpet` tokens); the santa hat and the poinsettia are christmas red (`red` #E23A1E, mixed from the theme orange); a wreath (pine, gold bulbs, red bow) hangs over the binder shelf. At 64 px the office thumbnail reads warm beige, orange and green.
- **Coffee maker (A2, B6, A17, B7).** Redrawn as a filter coffee maker: hood with a filter basket, water tank with a window, a light back panel with a pale dashed jug-shaped patch (the jug's outline, inset), a round warmer plate as wide as the jug. No spout, no cup-sized plate.
- **Dark masses (A17, B7).** Monitor bezel, desk frame, coffee maker, chair base and stand are grey #424242 with a dk2 shade side and a greyLight rim or highlight; dk1 is no longer a fill. The bin is greyLight with grey mesh (B5: the wavy mug's dark outline now reads against it, 79 %).
- **Mug tags (A11, B9).** Each tag hangs from the rail inside the top of its spot, centred on the mug's body (2 from the spot centre); the placed mug covers it.
- **Angles (A12, B11).** The wavy mug lies at −44 (snowflake mug 36, fir mug −124).
- **Copy (A14, B13, B14).** "by the office tree"; "Orange fir mug".
- **Printer (A1).** White lid, output slot with a sheet on a sloped tray, a control strip, and a pulled-out paper cassette (light floor, two paper guides, open top) as the ream's spot. No dark window.
- **Brand-looking bits (A16).** The blue and orange ceiling band is now a plain white cornice; the window sky is a flat night blue with stars and three snowy-roofed houses (no dot texture, no blocky blue towers); comments and this doc say "a theme palette". Checked against the palette's source file (its slide masters and images, not in the repo): they hold a wordmark logo, photos with a halftone treatment and a blue duotone building photo, and plain rectangles; nothing of that is drawn here (the removed dot texture and the old blue tower skyline were the closest, both gone).
- **Clipped handles (B4).** Mug body x 2.5 to 22 with the handle to 26.6, the jug's handle to 26.4: every ink edge stays inside its 30-unit box. Ghosts regenerated from the same paths (`art.mjs` `MUGD`, `MUG_HANDLE`, `JUG`, `HAT`).
- **Chair seat (B8).** Zone 4 is the seat (y 466 to 524); the hat lies at −22 with its brim sunk in the seat and its tip on the lower backrest.
- **Smaller items.** A5 carpet on a straight grid (no brick bond); A8 rug lines solid (dashes stay cue language); A9 pulled cracker decoy; A10 binder cards 18 × 28 at s 1.3, mug-tag strokes ≥ 3, heart stitch dashes 3.2 at tag scale; A13 sill zone from x 122; A15 calendar patch 5 inside the card; A18 monitor night scene; A19 keyboard snap 34; A20 the jug is empty glass with a dry coffee ring; B10 hat patch in the hat's silhouette, patch dashes `patchDash` (about 3 : 1 on warmPale); B12 thumbnail crop `[0, 240, 280, 416]`.

Checks: `check-layout` passes for all six scenes, the office with no rule 15 report and rule 16 held (highest start top: the sill things, ≈ 255). The F18 guide preview with `?scene=office` (coach, rings, lock, basket, tips, nudge; normal and easy; 390 × 844, 360 × 740, 390 × 664 with and without safe areas): 96 frames, 0 % cover of any ring or loose thing.

