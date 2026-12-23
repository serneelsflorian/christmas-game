# Style guide (F3): christmas tidy-up

Status: review round 1 applied, branch `design/f3-style-guide`. Open `design/preview.html` in a browser (or on a phone) to see everything below rendered. `design/preview.html#play` shows the play screen alone at the device's real size.

The game: the recipient opens a cozy living room "the morning after the party", drags scattered things back to their spots, and the room warms up as it fills. The last thing is the big present under the tree; tapping it opens the reveal card.

> F27 (#102): the game is in Dutch. English texts quoted below are the design as it was written; the ones that count are in `src/` (`cards.ts`, `levelConfig.ts`, `game.ts`, `guide/config.ts`, `jigsaw/config.ts`, `reveal.ts`, `music/`) and in each scene's `scene.json` / `render.json`.

Everything here is original. It borrows the genre (cozy, soft, satisfying tidy-up), not the art, layout, palette or name of any existing game.

## 1. Art source

> V1 (#72, 23 Dec): sections 1, 2, 3 (room colours) and 7 (dim) are rewritten. **The hand-drawn flat SVG style is superseded for scenes.** Scenes that are not replaced yet keep their flat art until their own issue; do not add to it. The rest of this guide still holds, and UI icons stay SVG until V8 (#74).

**Decision: pre-rendered 3D, "handmade toy diorama", made from our own Blender scripts.** No stock models, no icon pack, no image generator, nothing taken from another game.

- One camera, one light rig and one set of materials keep every scene and item in the same world.
- The game only shows images, so it stays a light web page: under 1.5 MB per scene, and only the recipient's scene loads.
- The source is code (`scene.py`), so a colour, a cue or a position can be changed and rendered again.

How to make it: the project skill `.claude/skills/scene-art/SKILL.md` (setup, coordinates, file format, traps, review checklist).

| Path | What |
|---|---|
| `.claude/skills/scene-art/kit/` | Blender helpers, item bake, scene composer |
| `design/scenes/<id>/scene.py` | Source of a scene |
| `design/scenes/<id>/render/` | Baked images and `render.json` |
| `design/assets/ui/*.svg` | UI icons (unchanged) |
| `design/tokens.css` | CSS tokens (unchanged) |
| `design/targets.json`, `design/scenes/<id>/targets.json` | Boxes, targets, starts. Still the only truth for positions |
| `design/tools/check-layout.mjs` | Checks the layout rules, and the files of a rendered scene |
| `design/assets/room*.svg`, `design/assets/items/`, `design/scenes/<id>/*.svg`, `design/tools/gen-room.mjs` | Superseded flat art, in use until the scene is replaced |

## 2. Rules for the rendered look

| Rule | Value |
|---|---|
| Camera | Orthographic, 30 degrees down, straight on. The same for every scene and item |
| Shapes | Chubby, bevelled, slightly irregular, like something made by hand. No outlines, no razor edges |
| Materials | Wool, painted wood, glazed ceramic, paper, brass, stone. At most two per item |
| Key light | Warm, from the top left. Cool bounce from the window side. Fire, bulbs, candles and lamps are real light sources in the room |
| Items | Lit neutrally warm, the same picture in the dark and the lit room. Two poses: upright (dragged, placed) and loose (start pose with its contact shadow baked in) |
| Contrast | Light walls, mid-tone floor, saturated items. Item values differ clearly from the floor and rug they lie on |
| Colour use | One dominant colour per scene. Red and gold are strongest on the big present, plus a few small accents |
| Calm areas | Where loose things lie (rug centre, floor) and under the HUD (room y 0 to 112): low contrast, no small pattern |
| Readability | Someone who has not seen the label names each item at 1x phone size. If not, change the object, not its texture |
| Cues | Look-alike spots show the item's pattern **as part of the object**: a carved plaque, a painted coaster, a wooden tag, a sibling book. No floating stickers. Must work in greyscale (`difficulty.md` section 4) |
| Shadows | Everything touches something: soft warm contact shadow under standing and loose things, none under hanging things |
| Bleed | The room picture runs to `[-120, -60, 630, 964]` and stays believable there; beyond it a plain edge colour |
| Motion on images | Only `transform` and `opacity`. No CSS `filter` or blend mode on room, front or item images |

UI icons keep the old rules: ink outline 2.5 on a 24 grid, round joins, flat fill, `viewBox` set, no `<text>`.

## 3. Palette

Rendered scenes use these base colours in their materials (light and material shift them on screen, so judge the render, not the hex). They are constants in the kit's `lib.py`:

| Name | Hex | Use |
|---|---|---|
| RED | #C9302C | Berry red: the big present, red items, small accents |
| GLD | #EDB445 | Gold ribbon and gold items. Metal parts use the brass material (#E9B040, metallic) |
| GRN | #2E8259 | Green items, holly |
| BLU | #6FA9D0 | Frost-blue items |
| CRM | #FBF0DC | Cream: patterns, cuffs, ceramic, paper |
| Fir | #1F6641 to #3C9C68 | Tree, garland, wreath: four greens mixed |
| Wood | #7D4A2B to #D0935E | Furniture and floor, always with grain |
| Wall (living room) | #E9CFA4 / #DDBB88 | Light warm wallpaper. Every scene has its own dominant colour, noted in `docs/design/scenes/<id>.md` |

| Scene | Dominant colour | Light source |
|---|---|---|
| Living room | Cream and fir green | Stone fireplace, tree lights |
| Office | Warm white and light oak, brand hues as accents only | Evening skyline, desk lamp |
| Snowy porch | Blue hour | Door and window |
| Kitchen | Sage or cream | Oven |
| Kids' bedroom | Powder blue | Night light |
| Attic | Dusty blue | Moon, string lights |

The CSS tokens below stay for the UI. The room and floor tokens (oat, wood, floor, stone, soot, rug, dawn, dusk, glow) only serve the flat scenes that are not replaced yet.

| Token | Hex | Use |
|---|---|---|
| `--c-ink` | #3B2A2F | Outlines, body text |
| `--c-ink-soft` | #6B565A | Secondary text (eyebrow, captions) |
| `--c-cream` | #FFF8EE | Cards, chips, cuffs, labels (neutral) |
| `--c-cream-deep` | #E7D7C1 | Shade of cream objects (mug body, cuff texture). Same value as `--c-stone` |
| `--c-white` | #FFFFFF | Item highlights (40 to 55 % opacity), snow sparkles in the window |
| `--c-snow` | #F8F5EF | Snow in the window |
| `--c-oat` | #EBDCC2 | Wall; letterbox fallback colour |
| `--c-oat-deep` | #E2CEAD | Wallpaper stripe |
| `--c-oat-deeper` | #CDB28A | Top wall band; secondary button edge |
| `--c-berry-light` / `--c-berry` / `--c-berry-deep` | #E26A5E / #C63F38 / #9E2F2C | Red items; primary button |
| `--c-pine-light` / `--c-pine` / `--c-pine-deep` | #4C9A75 / #2F7A5B / #215C44 | Tree, wreath, green items; signature text |
| `--c-gold-light` / `--c-gold` / `--c-gold-deep` | #F6D78A / #E9B44C / #C28A2A | Ribbons, star, progress, active ghost, focus ring |
| `--c-frost-light` / `--c-frost` / `--c-frost-deep` | #BFDCEC / #7FB0CF / #4F84A6 | Sky, blue items, coasters, photo slot |
| `--c-wood-light` / `--c-wood` / `--c-wood-deep` / `--c-wood-dark` | #C48A5E / #A86E47 / #7E4E31 / #5E3A26 | Furniture; inside of the bookshelf |
| `--c-floor` / `--c-floor-line` | #C79061 / #AD774D | Floor planks |
| `--c-stone` / `--c-stone-deep` | #E7D7C1 / #CFB89B | Fireplace |
| `--c-soot` | #4A3238 | Firebox |
| `--c-ember` / `--c-flame` | #F28C38 / #FFC65A | Fire, candle flames, bulb glow |
| `--c-rug` / `--c-rug-line` | #E8D3AF / #D3B585 | Braided rug (neutral, so every item colour pops on it) |
| `--c-dawn` | #F4C7B0 | Dawn band in the window |
| `--c-glow` / `--c-glow-core` / `--c-glow-window` | #FFF1C4 / #FFFBEA / #FFF6DD | `room-lit.svg` only: bulb and star glow / bulb centres / daylight over the window glass |
| `--c-dusk` | #5B4A6E | Warm plum multiply overlay for the untidy room (strength `--dim-max` .28) |
| `--c-scrim` | rgba(43,28,36,.5) | Behind cards |

Text contrast (WCAG 2.x):

| Pair | Ratio | Use |
|---|---|---|
| ink on cream | 12.8 : 1 | All body text |
| ink-soft on cream | 6.4 : 1 | Captions, eyebrow |
| cream on berry | 4.8 : 1 | Primary button label (18 px semibold; passes AA) |
| pine-deep on cream | 7.4 : 1 | Signature |
| ink on gold | 7.1 : 1 | "All tidy!" counter |
| ink on oat | 10 : 1 | Text on the wall colour |

Never put text in pine (4.9 : 1) or berry below 18 px.

## 4. Typography

**Fredoka** (Google Fonts, SIL Open Font License 1.1), weights 400, 500, 600. Rounded and warm, still clear at 13 px. Fallback: `ui-rounded, 'SF Pro Rounded', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif` (iPhones fall back to SF Rounded, which keeps the feel). Load with `display=swap`. The builder may self-host the woff2 files instead of calling Google (same licence).

| Style | Size / line | Weight | Use |
|---|---|---|---|
| display | 32 / 36 | 600 | Reveal title "Your present" |
| title | 26 / 30 | 600 | Card titles |
| counter | 20 / 24 | 600 | "3 / 12", tabular numbers |
| button | 18 / 24 | 600 | Button labels |
| body | 17 / 24 | 400 | Card copy, present message |
| label | 15 / 20 | 500 (600 in bubbles) | Toast, "Tap to open" |
| caption | 13 / 18 | 500 | Eyebrow (uppercase, +0.08 em), small notes |

Body text never under 15 px. Sentence case everywhere, except the eyebrow.

## 5. Spacing, radii, shadows

- Spacing: 4 px grid. `--s-1` 4, `--s-2` 8, `--s-3` 12, `--s-4` 16, `--s-5` 20, `--s-6` 24, `--s-8` 32, `--s-10` 40, `--s-12` 48.
- Screen side margin: 16 px for the header, 24 px for cards (card max width 342 px).
- Radii: `--r-sm` 8, `--r-md` 12, `--r-lg` 20 (photo, panels), `--r-xl` 28 (cards), `--r-pill` 999 (buttons, counter, toast).
- Shadows are warm and ink-tinted, never grey:
  - `--shadow-chip`: header buttons, counter, toast.
  - `--shadow-card`: start and reveal cards.
  - `--shadow-btn-primary` / `-secondary`: a 4 px solid "ledge" in the deep tone; pressed drops it to 1 px and moves the button down 3 px.
  - `--shadow-item-rest`: 2 px ledge under items. `--shadow-item-lift`: soft 12 px drop while dragging.

## 6. Screen layout

Design canvas 390 × 844 CSS px, portrait. Checked at 360 × 740, 390 × 844, 430 × 932 and 390 × 664 (Safari with toolbars).

```
┌──────────────── 390 ────────────────┐
│ safe-area-inset-top (0 to 59 px)    │
│ [↻]       [🎁 3 / 12 ▬▬]       [🔊]  │  header row, 48 px, 12 px below safe top
│        ( toast, 8 px below header ) │
│                                     │  header zone = safe-top + 60 CSS px
│     ROOM (svg, contain-fit,         │  room y 0 to 112: decor only
│     centred, bleed fills the        │  room y 112 to 810: targets + start spots
│     leftover space)                 │
│                                     │
│ safe-area-inset-bottom              │  room y 810 to 844: nothing interactive
└─────────────────────────────────────┘
```

- Page: `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`; the game root is `position: fixed; inset: 0` with height `100dvh`, `touch-action: none`, `user-select: none`, `overscroll-behavior: none`.
- Room: one `<svg viewBox="0 0 390 844" preserveAspectRatio="xMidYMid meet">` (or `<img>` with `object-fit: contain`) filling the whole screen, under the header. On screens with another shape the room scales down and the bleed (more wall and floor) fills the sides. Background colour behind it: `--c-oat`.
- Items and target ghosts are positioned in room units. Convert pointer positions with `svg.getScreenCTM().inverse()` (or one scale + offset computed on resize).
- Units: the header, toast, bubble, cards, hit boxes and the finger offset (F24: `src/drag.ts`) are CSS px (they do not scale with the room). Item art, targets, start positions and snap radii are room units.
- Header: overlays the room. Padding `calc(safe-top + 12px) calc(safe-right + 16px) 0 calc(safe-left + 16px)`. Left: restart icon button. Centre: counter. Right: sound icon button. *(F18: the counter pill carries the help chip, a bulb, on its right end, and the whole pill is centred; right: the music toggle, section 14. See `docs/design/guide.md` section 2.1.)*
- Header zone: `--header-zone` = `safe-top + 60px` (12 gap + 48 row), in CSS px. Rule: no target's top edge may land inside the header zone + 8 px. The highest target is `shelf-top` at room y 156, so with the room's top at screen y 0 (the worst case; a width-limited room is pushed down) the rule is `156 × scale ≥ safe-top + 68`. That holds for safe-top up to 88 px at scale 1 and up to 54 px at scale 0.79 (390 × 664 is Safari with its toolbars, where safe-top is 0). The window (room y 118) and shelf top (y 140) are decor and may sit under the header. The builder should assert the rule on resize in dev builds.
- Toast: top centre, `top: calc(var(--header-zone) + 8px)` (F12, 22 Dec: moved from the bottom because bottom-row starts sat under it; room y 0 to 112 is decor only in every scene), `pointer-events: none` so it never blocks a grab on the items under it. Any toast hides immediately on the next grab (pointerdown on an item).
- HUD and the start card: the HUD is not shown under the start card. It fades in (200 ms) when "Start tidying" is tapped. It is also hidden under the reveal card.
- Cards: centred on a scrim inside a layer padded `calc(safe-top + 16px + 32px)` (32 = bow overhang) / `24px` / `calc(safe-bottom + 16px)`; card `width: 100%`, max 342 px, `max-height: 100%` of that layer, so the card plus bow never leave the safe area. See the reveal card in section 10 for what shrinks.
- Landscape: not supported. Show the scrim and a "turn note" centred on it: cream panel, 2 px ink border, radius `--r-lg` 20, `--shadow-card`, padding 20 / 24, a 32 px `icon-phone-upright.svg` above the label "Turn your phone upright" (body 17 / 24, weight 500), 12 px gap. The game pauses under it (drags cancel and the item glides back). See the preview's components panel.

## 7. Room and lighting

**Start state: a cosy evening with the lamps off.** Blue-hour light from outside, a soft warm fill, embers. Not a purple or grey filter: it is a second render of the same room. Every cue and surface stays readable in it. **Tidying turns the lights on:** fire, tree lights, garland, candles, lamps.

Layers, bottom to top:

1. `room-off`, with `room-on` over it at `opacity: var(--progress)`.
2. Lit parts of placed items (`target.lit`, such as a candle flame), decoys in the basket, things that start behind furniture.
3. `front-off` and `front-on`, with the same fade.
4. Contact shadows and items. Loose and placed things are never dimmed.

`--progress` = placed / total (0 to 1), over `--dur-brighten` (700 ms, `--ease-in-out`). There is no dim overlay and no `room-lit.svg` in a rendered scene. The finale glow (13.3) stays.

Target spots ask for their things: exact gaps on the shelf, bare hooks, empty coasters, an empty dish, a paler patch on the wall. Nothing fixed looks like a loose item, and nothing fixed stands in a target box.

*Flat scenes that are not replaced yet keep the old three layers: `room.svg`, the dusk multiply overlay (`--c-dusk`, `--dim-max` .28) and `room-lit.svg` at `opacity: var(--progress)`.*

## 8. Items and target spots

> F12: normal mode now has 24 items, key matching, decoys, a front layer and no ghosts. See `docs/design/difficulty.md`; the table below is the v1 / easy reference.

12 items. Sizes are in room units (= CSS px at the 390 × 844 reference). Every x, y in this guide and in `targets.json` is the box's top-left corner, never its centre. Full coordinates, snap radii and start positions are in `design/targets.json` and line up with `room.svg`.

| # | Item (file) | Size | Group | Target spot | Target top-left x, y | Snap radius |
|---|---|---|---|---|---|---|
| 1 | `bauble-red.svg` | 34 × 40 | bauble | tree-1 (middle tier, left) | 70, 380 | 36 |
| 2 | `bauble-gold.svg` | 34 × 40 | bauble | tree-2 (lower tier, right) | 118, 428 | 36 |
| 3 | `bauble-frost.svg` | 34 × 40 | bauble | tree-3 (lower tier, left) | 60, 470 | 36 |
| 4 | `book-red.svg` | 24 × 54 | book | shelf-top (gap left of the snow globe) | 274, 156 | 32 |
| 5 | `book-green.svg` | 24 × 54 | book | shelf-bottom-1 | 276, 228 | 32 |
| 6 | `book-blue.svg` | 24 × 54 | book | shelf-bottom-2 | 304, 228 | 32 |
| 7 | `mug-cocoa.svg` | 42 × 38 | mug | table-left (blue coaster) | 132, 615 | 36 |
| 8 | `mug-candy.svg` | 42 × 38 | mug | table-right (blue coaster) | 228, 615 | 36 |
| 9 | `stocking-red.svg` | 40 × 60 | stocking | mantel-left hook | 238, 335 | 40 |
| 10 | `stocking-green.svg` | 40 × 60 | stocking | mantel-right hook | 322, 335 | 40 |
| 11 | `gift-small.svg` | 48 × 44 | gift | under-tree-right | 142, 552 | 44 |
| 12 | `gift-final.svg` | 72 × 64 | present | under-tree-centre, on the floor in front of the planter (last, opens the reveal) | 52, 566 | 52 |

Rules:

- Any item fits any free spot of its own group (e.g. either book fits either bottom gap). *(F12: easy mode only; normal matches by key, one spot per item, difficulty.md section 4.)* On drop, pick the nearest free spot of the group whose centre is within the snap radius of the item centre. **F24, touch:** within at least 44 CSS px, and when no spot of its group is that near the item, a finger inside a spot's box (at least 44 × 44 px) means that spot, unless the item itself lies on a free spot of any kind (within half its reach). In normal the nearest spot of the group decides, look-alikes and filled spots included: nearest to a look-alike's is wrong. While something is held, a soft warm light (`.drop-mark`) lies on the spot it would land on, else on the nearest free spot of any kind in reach, with the same look. (The item's own spot, once in reach, wins over a nearer spot of another kind.) Tunables: `src/drag.ts`.
- `gift-final` starts **locked**: its art is shown at `filter: saturate(var(--lock-saturate))` (.6, no opacity or brightness change) and it carries the lock badge (`ui/badge-lock.svg`, 20 × 20 room units at `targets.json` `lockBadge`, top-right corner, rotating with the item, never desaturated). It is not draggable. Trying to drag it gives a small wobble and the toast "Save the big present for last" *(F18, superseded: the wobble, a badge hop and the toast "The big present unlocks when the rest is tidy."; guide.md section 3.1)*. When the other 11 are placed it unlocks (colour returns over 400 ms, the badge pops away: scale 1 → 0, 200 ms, three sparkles, its ghost pulses). Placing it makes the counter 12 / 12, the room fully lit, and shows the "Tap to open" bubble; tapping the gift or the bubble opens the reveal card. *(F12, superseded: it unlocks when every other item **of the mode** is placed, decoys included, and the counter reads n / total of the mode, e.g. 24 / 24 in normal; see difficulty.md section 1.)*
- Placed items are fixed: once an item snaps into a spot it cannot be picked up again (no pointer events on placed items). Only Restart undoes placements.
- Hit area: at least 44 × 44 CSS px around every item regardless of its art size (pad the element, centre the art). Thin books get a 44 px wide hit box.
- Stacking: the dragged item is always on top; loose items sit above placed items.
- Start positions: all inside room x 8 to 382, y 584 to 808 (floor and rug), rotated −100° to 80° so the room looks messy. Nothing starts under the header.
- Layout rule: every start box, rotated around its centre, keeps **at least 8 units of clearance** from every other start box and from every target box. Target boxes keep at least 2 units from each other so their dashed outlines never touch (the two bottom-shelf gaps are 4 / 4 / 4 units: decor stack, 276 to 300, 304 to 328, decor book at 332). `node design/tools/check-layout.mjs` checks all of this and must pass after any change to `targets.json`.

### Target ghosts

*(V1: in a rendered scene the ghost is the shape of the upright picture (its alpha) in the same colours and states.)*

Each free spot shows its ghost (`design/assets/targets/ghost-<shape>.svg`) at the target rect: cream fill at 45 %, ink dashed outline at 60 %, 2 px, dash 4 / 4.

| State | Look |
|---|---|
| Idle | as above |
| Matching item lifted | outline `--c-gold-deep` solid 2.5 px, fill `--c-gold-light` at 70 %, gentle pulse scale 1 → 1.06, 1.1 s alternate |
| Filled | ghost removed, item drawn in its place |

Ghost files: `ghost-bauble`, `ghost-book`, `ghost-mug`, `ghost-stocking`, `ghost-gift-small`, `ghost-gift-final`. Inline them to restyle the active state with CSS (CSS beats the SVG presentation attributes), or swap to an `<img>` plus a CSS ring if they are used as images.

## 9. Motion

All values are tokens in `tokens.css`.

| Moment | Motion |
|---|---|
| Grab (pointerdown on an item) | Scale to `--lift-scale` 1.12, rotate to 0°, shadow `--shadow-item-lift`, 140 ms `--ease-out`. Touch: the item's bottom edge floats 16 px above the finger (F24; less near the bottom of the screen, so the lowest spot stays in reach; at the top it stops under the header). Mouse: it keeps its grab point. Matching ghosts switch to active *(F12: easy only; normal has no ghosts and nothing lights up on grab)* |
| Drag | Follows the pointer 1:1, no lag, no smoothing |
| Correct drop | Glide to the target 200 ms `--ease-out`, then settle: scale 1.12 → 0.94 → 1.04 → 1 over 280 ms. Three sparkles (`ui/sparkle.svg`) pop around the spot (520 ms, scale 0.2 → 1 with a −30° → 0° turn, fade). Counter bumps (scale 1.12, 300 ms `--ease-spring`; *F18: the whole counter pill, `.counter-group`*). `--progress` updates |
| Wrong drop | Glide back to where the drag started, 360 ms `--ease-in-out`, with a small wobble at the end (±4°, 2 swings). Ghost goes back to idle |
| Locked present touched | Wobble ±6°, 3 swings, 300 ms; toast shows for 2.5 s *(F18: the toast is "The big present unlocks when the rest is tidy.", and the badge hops; guide.md)* |
| Room brightening | `--progress` transitions 700 ms `--ease-in-out` |
| Present unlocks | Colour returns over 400 ms, three sparkles, ghost pulses |
| Done | Counter turns to "All tidy!" with the check icon on gold-light, "Tap to open" bubble pops in (scale 0.8 → 1, 280 ms spring) and the present does a slow sway every 2 s |
| Cards | Scrim fades in 200 ms; card rises 24 px and fades in, 420 ms `--ease-out`. The bow on the reveal card pops last (100 ms delay) |
| Toast | Fades in and slides 8 px down from the top, 200 ms. First hint auto-hides after 4 s, other toasts after 3 s (the locked-present toast 2.5 s). Every toast hides at once on any grab. *(F18: no start toast; new lock and basket texts; tip texts stay while their tip shows; one slot with a fixed priority, and every top toast is placed so it covers no more than 20 % of a ring or loose thing; guide.md sections 2.7 and 2.8)* |
| Restart | First tap arms the button (berry fill, cream icon) and shows the toast "Tap again to start over" for 3 s. A second tap within those 3 s glides every placed item back to its start spot and rotation (360 ms `--ease-in-out`), relocks the present and fades `--progress` to 0, then the start card shows again (name and greeting, as on a first visit; changed after Florian's iPhone test, 21 Dec). After 3 s it disarms. Disabled (50 %) while 0 items are placed |

Sparkles, sizes in room units, centres relative to the target box (x, y, w, h): 16 at (x − 2, y + 0.25 h), 13 at (x + w + 2, y + 0.45 h), 11 at (x + 0.6 w, y + h + 4); delays 0 / 120 / 240 ms. They are drawn above items and ignore pointer events.

Reduced motion (`prefers-reduced-motion: reduce`): tokens switch to near-zero; no bounce, wobble, pulse, sway or sparkles; glides become 120 to 160 ms linear moves; lift scale is 1.04; the room still brightens (300 ms fade) because it carries meaning.

## 10. UI components

| Component | Spec | States |
|---|---|---|
| Icon button | 44 × 44 circle, cream, `--shadow-chip`, 24 px ink icon | pressed: down 2 px, scale .96, flatter shadow · focus-visible: `--focus-ring` (cream gap + 3 px gold-deep ring) · disabled: 50 % opacity |
| Restart button | Icon button with `icon-restart`, `aria-label` "Start over". Two-tap confirm, see section 9 | armed: berry fill, cream icon, `aria-label` "Tap again to start over" · disabled at 0 placed |
| Sound toggle | **Superseded by the music toggle, section 14 (F15).** The game never shipped a sound toggle (the HUD's right slot is an empty spacer) and has no sound effects | |
| Counter | **F18 (supersedes the F3 pill):** the counter sits in one cream pill with the help chip, `.counter-group`: 48 px tall, `--shadow-chip`, padding-right 4, centred in the header, 172 px wide while playing. The counter inside has no fill or shadow, min width 128, padding 8 / 12 / 8 / 16; a centred column with a 4 px gap: a 24 px row (gift icon 24 px, 8 px gap, "**3** / 12", count in berry, counter style) and a 4 px progress track (oat, radius 2) with gold fill that spans the content width, so the track sits 8 px above the pill's bottom edge, 16 px in from the left and 12 px from the chip. The help chip: 40 px, tap area 52 wide × 48 tall (`docs/design/guide.md` 2.1). No negative margins | bump on each placement: the **whole pill** (`.counter-group`) scales 1.12, 300 ms spring · done: the chip goes, the pill is the counter alone, min width 136, padding 8 / 16 (symmetric), gold-light fill, check icon, "All tidy!", track cream at 70 % |
| Toast | Pill, cream, `--shadow-chip`, label style, padding 12 / 20, max width screen − 48 px, wraps and balances on narrow screens. Top centre, 8 px below the header zone (`top: calc(var(--header-zone) + 8px)`), `pointer-events: none` | shown / hidden (hides on any grab) |
| Primary button | Full card width, 52 px, pill, berry fill, cream label, 2 px ink border, 4 px berry-deep ledge | pressed: down 3 px, 1 px ledge · focus-visible: ring · disabled: 50 % |
| Secondary button | Same shape, cream fill, ink label, oat-deeper ledge, optional 24 px icon left of the label | same as primary |
| Start card | Cream, 2 px ink border, radius 28, padding 40 / 24 / 24, `--shadow-card`, `card-bow.svg` (120 × 64) centred on the top edge (top −32 px, `--bow-overhang`). Content: eyebrow "A christmas card for", title "Merry Christmas, {name}!", body (two or three lines), a strip of 5 item thumbnails (28 px tall on oat, radius 20), primary button "Start tidying", caption "Takes about 2 minutes. Sound is optional." **F22:** the admin can set the eyebrow (40 characters), title (60) and body (200) per recipient, `{name}` is filled in; empty = these texts. An own title over 3 lines, with a word wider than the card, or (any title) one that would push the button out, goes from 26 / 30 to 22 / 26, 19 / 23 and 17 / 21 px; after that it scrolls. An emoji at its end stays with the last word | |
| Reveal card | Same frame. **Superseded by F7: see `docs/design/reveal.md`** (tag "For {name}", title "Your present", photo contained in a 3:4 to 4:3 frame, message up to 280 characters and 4 line breaks, signature, primary "Back to the room", text button "Play again", plus the opening sequence, loading and error states). The overflow rule stays, with a higher floor: the photo shrinks first, but only to `--photo-min` (160 px, `clamp(120px, 24dvh, 160px)`), then the message scrolls; a compact layout below 700 px tall takes space from the spacing first; tapping the photo opens it full screen; the buttons never move off screen | |
| Bubble ("Tap to open") | HTML `<button>` overlay in CSS px (never inside the room SVG, so it does not scale): cream pill 36 px tall (`--bubble-height`), padding 0 / 16, 2 px ink outline, `--shadow-chip`, label 15 / 20 weight 600. Tail: a 14 px rotated square, pointing down. Anchor: `targets.json` `gift-final.bubble` = the tail tip in room units (88, 564, just above the present, over the planter: clear of the table and both mugs). Convert the anchor with the room transform; the bubble sits 8 px above the tip, its centre 8 px left of the tip. Tap area ≥ 44 px tall (an invisible `::after` 4 px larger than the pill on each side, plus the tail). Tapping the bubble opens the reveal, same as tapping the present | pops in (scale 0.8 → 1, 280 ms spring) · focus-visible: ring |

Copy tone: warm, short, second person, no exclamation overload (one per card at most).

## 11. Accessibility

- All text pairs meet WCAG AA (table in section 3). Item colours are never the only cue: shapes differ per group and ghosts show the shape. *(F12: in normal, where there are no ghosts, every look-alike spot cue repeats the item's pattern, emblem or size and must work in greyscale; difficulty.md section 4.)*
- Touch targets ≥ 44 × 44 px; items get padded hit boxes.
- Buttons are real `<button>`s with labels (`aria-label` on icon buttons, `aria-pressed` on sound). The counter is `role="status"` with text like "3 of 12 tidied" *(F12: "n of total tidied" with the mode's total, e.g. "3 of 24 tidied")*.
- Visible focus ring on every control (`--focus-ring`).
- Reduced motion respected (section 9).
- The scene SVG gets `role="img"` and a short label; items can expose `aria-label` ("Red bauble").
- No information by sound only. Sound is off until the first deliberate tap.
- The page never zooms or scrolls while dragging (`touch-action: none` on the game root, items and scene).

## 12. Notes for the builder

- Use `design/targets.json` as the level layout. Its coordinates are room units and every x, y is a top-left corner; `start.rotation` is degrees around the item centre. Run `node design/tools/check-layout.mjs` after editing it.
- Keep items as separate elements above the room (HTML `<img>`/inline SVG or `<g>` in one SVG); either works with Pointer Events and `setPointerCapture`.
- Preload the item SVGs before the start card's button becomes active.
- `room-lit.svg` uses gradients with `lit-` ids; inline it once only.
- `room.svg` and `room-lit.svg` are generated: change `design/tools/gen-room.mjs`, then run `node design/tools/gen-room.mjs && node design/build-preview.mjs`.

## 13. Progress, finale and name tag (F5)

Gap check of issue #12 against sections 7 to 10. Already specified there: the counter pill and its "n / 12" text (count includes the present), the bump, the progress track, `--progress` = placed / 12 driving the dim overlay and `room-lit.svg`, the unlock of the present, and the "All tidy!" look. Added here: when each thing happens, the per-step brightness table, the finale, and the name tag (it was missing). See `design/reveal-preview.html`, section 5.

### 13.1 One correct drop, in order

| t (ms from pointerup) | What |
|---|---|
| 0 | The placement is committed (state, `placed + 1`). `--progress` gets its new value at once, so the room brightens over the next 700 ms while the item glides. The track width transitions with it. |
| 0 to 200 | Item glides to the spot (section 9). |
| 200 | Counter number changes and the pill bumps (scale 1.12, 300 ms spring). Sparkles start. `aria-label` updates to "n of 12 tidied" (`role="status"`, polite). *(F12: "n of total tidied", total of the mode.)* |
| 200 to 480 | Settle. |

When the 11th item lands (all but the present), the unlock in section 8 starts at 480 ms.

### 13.2 Brightness per step

*(V1: a rendered scene has no dim; only the "lit" row applies, as the opacity of the lit room picture.)*

Linear, every item counts the same: dim overlay opacity = `.28 × (1 − n / 12)`, `room-lit.svg` opacity = `n / 12`.

| n | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| dim | .280 | .257 | .233 | .210 | .187 | .163 | .140 | .117 | .093 | .070 | .047 | .023 | 0 |
| lit | 0 | .08 | .17 | .25 | .33 | .42 | .50 | .58 | .67 | .75 | .83 | .92 | 1 |

The last step is small on its own, so the finale adds a moment of its own (13.3).

### 13.3 Win detection and finale

The level is won when `gift-final` snaps into `under-tree-center` (it can only be placed last). Sequence, from that pointerup:

| t (ms) | What |
|---|---|
| 0 | Commit: placed = 12, `--progress` = 1 (700 ms). Input on the room stops being needed: nothing is loose. Start loading the present now if it isn't loaded yet (it normally is). |
| 200 | Counter content cross-fades to the check icon + "All tidy!" (200 ms), the pill fill goes to gold-light (300 ms) and bumps. Track goes cream 70 %. `aria-live` text: "All tidy! Tap the present to open it." |
| 200 to 1100 | **Finale glow**: a full-screen overlay above the room and items, under the HUD, `mix-blend-mode: screen`, `radial-gradient(circle at <tree centre>, rgba(255,241,196,.95) 0, rgba(255,241,196,.45) 22%, transparent 55%)`, opacity 0 → .6 → 0 over `--dur-finale` 900 ms `--ease-in-out`. Tree centre = room (105, 430) through the room transform. Sparkles around the present as usual. |
| 480 | Present settles; its name tag swings once (13.4). |
| 680 | "Tap to open" bubble pops in (280 ms spring). The present starts its slow sway every 2 s (section 9). |

Reduced motion: the glow is a 300 ms fade up and down at .35, no bump, no swing.

### 13.4 Name tag on the present

The present carries the recipient's name from the start, so "the big one" is clearly theirs.

- **HTML overlay in CSS px, not part of the room SVG**, so it stays readable when the room scales down (scale .79 on 390 × 664) and never needs `<text>` in an SVG. Like the bubble, it is converted with the room transform. It moves and rotates with the present (loose, dragged, placed). `pointer-events: none`, `aria-hidden="true"` (the present's `aria-label` already says "Big present for Anna").
- **Stacking**: the tags live in an HTML layer above all room items (the scene SVG), under the HUD. The item being dragged moves to a layer above the tags while it is held, so nothing slides under the tag.
- **Anchor: tied to the bow, outside the box.** The tag's eyelet sits on the lid at item units (12, 18), just under the left bow loop at the box's top-left corner (converted with the room transform and rotated with the item). The tag rests **outward to the left** of the box, its far end tilted up by `--tag-tilt-room` (14°) on top of the item's rotation, pivoting on the eyelet. So the whole box front stays visible; only the left end of the lid and the bow loop are touched. If the far end would leave the screen (the target spot on a 360 px screen), the tag slides right until it is 4 px inside the edge (up to about 15 px, onto the lid). Checked: at the start spot it stays above the candy mug on the table (390 × 664, 11 placed), and at the target spot it stays under the "Tap to open" bubble.
- **Shape**: a luggage tag pointing at the bow: rectangle with the **right** corners cut at 45° (9 px), left corners radius 5. Fill `--c-tag` (gold-light), 2 px ink outline, 2 px item-rest shadow. Eyelet: 6 px cream circle with a 1.5 px ink ring, 6 px from the right edge, vertically centred. A short 2 px ink string loops from the eyelet to the knot. CSS only (clip-path on two nested spans for the cut corners with an outline), see `.name-tag--room` in `design/build-reveal-preview.mjs`.
- **Text**: the **first name only**: split the name on the first space ("Anna-Lena van Dijk" → "Anna-Lena"), at most 10 characters, else the first 9 and "…". No "For". Fredoka 12 / 14 weight 600, ink (9.6 : 1 on gold-light), one line (`white-space: nowrap`), padding 2 / 16 / 2 / 6, at most 76 px of text (`--tag-room-max`; the text box is `max-width: calc(var(--tag-room-max) + 22px)` because of its padding) with `text-overflow: ellipsis` as a second cap. "Anna" is 55 × 22 px, "Anna-Lena" and "Maximilia…" 86 × 22; the widest possible tag is 102 × 22. The reveal card's tag shows the full name.
- **Size check**: at 390 × 664 (present 53 × 45 CSS px) the box front is fully visible with "Anna" and with "Maximilia…". See section 5 of `design/reveal-preview.html`.
- **States**: locked: the tag is shown at full colour (never desaturated with the present). Lifted: it lifts with the item (same scale). Placed: one swing on the eyelet, `--dur-tag-swing` 900 ms: −8° → 22° → 8° → 15° → 14°. After the reveal: same tag on `gift-final-open.svg` (same anchor), swings once when the card closes.
- **No name** (demo link, F6 fallback): the tag reads "For you" ("Voor jou").
- The reveal card uses the same component at card size ("For {name}", 17 / 20), see `docs/design/reveal.md`.

### 13.5 Bubble edge clamp

The bubble keeps its anchor rule from section 10, but its pill is clamped to stay 8 px inside the screen's left **and** right edges, and its tail moves along so it still points at the anchor. Needed for "See your present" on 360 px screens. With the pill centre 8 px left of the tip: `left = clamp(tip, pillWidth / 2 + 16, screenWidth − pillWidth / 2)`, tail offset = tip − left (see `placeTags()` in the preview script).

## 14. Music toggle (F15)

Music is the game's only sound: public-domain christmas melodies played by our own small synth. It is **on by default** (F21), starts only after a tap ("Start tidying" or the toggle), and the choice is remembered on the device. See `design/jigsaw-preview.html`, section "F15 music toggle" (`#room?state=start`, `#room?state=hud&music=on`).

### 14.1 Icons: replace the speaker

**Decision: new music-note icons replace `icon-sound-on` / `icon-sound-off`.** A speaker says "sound effects", which the game doesn't have, so the toggle would promise something else. Notes say "music" at a glance, in any language. The speaker files are not used by the game (only by the F3 preview's mock HUD). Keep them until the F3 preview is rebuilt, then delete them.

| File | Drawing (24 grid, F3 icon rules: ink, 2.5 stroke, round caps and joins) |
|---|---|
| `ui/icon-music-on.svg` | Two beamed eighth notes: stems at x 9.5 and 19.5, rising to a slanted beam (9.5, 6.75 → 19.5, 4.5), a second beam **4 units lower** (9.5, 10.75 → 19.5, 8.5) at stroke 2, so the beams keep a clear 1.75-unit gap at 24 px, and filled ink note heads (ellipses 2.75 × 2.25) at (6.75, 17.25) and (16.75, 15) |
| `ui/icon-music-off.svg` | The same notes with a diagonal ink slash from (4, 4) to (20, 20). The gap around the slash is a **mask** (`<mask id="cg-music-off-cut">`, a 4-unit black stroke along the slash), so it is transparent: the button's own fill shows through on cream, oat and gold-light alike, with no halo |

The two icons share the same notes, so toggling changes only the slash. Checked at 24 px, DPR 1, on cream, oat and gold-light (preview, section "Icons"). Each inline copy of the icon on one page needs its **own unique mask id** (for example a suffix per copy, `cg-music-off-cut-hud`, `cg-music-off-cut-start`): with a shared id, `mask="url(#…)"` resolves to the first copy in the document, and when that copy is hidden (`display: none`) the other copies lose their mask too. If the game puts the icons in a sprite with `<use>`, keep one visible copy of the mask outside any hidden element.

### 14.2 In the HUD

- **Place:** the right slot of the header row, replacing `.hud-spacer`, so the row is [restart] [counter] [music]. The F14 jigsaw HUD uses the same slot ([peek] [counter] [music]), so music is always top-right.
- **Component:** the F3 icon button: 44 × 44 circle, `--shadow-chip`, 24 px icon.
- **States:**

| State | Look |
|---|---|
| Off | Cream fill, `icon-music-off` |
| On (default, F21) | `--c-gold-light` fill, `icon-music-on`. **"Now playing":** the icon sways gently, rotate −6° ↔ 6° around (50 %, 80 %), `--dur-music-bob` 1.6 s `--ease-in-out`, alternating, endless. No sway in reduced motion. |
| Pressed | F3: down 2 px, scale .96, flatter shadow |
| Focus-visible | `--focus-ring` |

- **Label:** a fixed `aria-label` "Music" ("Muziek") with `aria-pressed="true|false"`. The label never changes; the pressed state carries on / off.
- **Visibility:** it shows and hides with the HUD (hidden under the start card, the reveal and the puzzle card).

### 14.3 On the start card

- The HUD is hidden under the start card, so the card carries its own copy of the toggle in the card's **top-right corner**, 8 px inside the border (`.music-card`: top 8, right 8). It is drawn at 36 px (`--bubble-height`, the same 24 px icon) with a 44 px tap area (`::after`, inset −4), so it keeps clear of the header text. Fill `--c-oat` with no shadow when off (a cream chip would disappear on the cream card), `--c-gold-light` when on.
- **Measured** (viewport px): at 360 the button is 20 px clear of the eyebrow text ("A CHRISTMAS CARD FOR" ends at x 270, the button starts at 290) and 17 px above the title's first line; at 375 it is 27 px clear, at 430 35 px. The Dutch "EEN KERSTKAART VOOR" is no wider. See `#room?state=start` in the preview.
- **DOM order:** after the caption, so "Start tidying" stays the first stop after the card. It is absolutely positioned, so the DOM order does not move it.
- The caption says how long the card takes, and nothing about music (the icon is enough): "Takes about 3 minutes." ("Duurt ongeveer 3 minuten.") for the normal 24-item tidy-up (F12), and **"Takes about 5 minutes." ("Duurt ongeveer 5 minuten.") when the recipient has a jigsaw** (F14). Short levels: "Takes about a minute." ("Duurt ongeveer een minuut."). All fit one line at 360 in both languages. Preview: `#room?state=start` and `#room?state=start&jigsaw=1`.
- The card button and the HUD button are one setting: toggling either updates both.

### 14.4 Behaviour

- **On by default** (F21, the owner's request "sound on by default", 22 Dec). The toggle shows on until the player turns it off, but no audio is created before a user tap: browsers need one, so the music begins on the "Start tidying" tap. The jigsaw has no start of its own (its card comes after the tidy-up, with the music already playing), so it needs no second start point. A stored `"off"` wins over the default; a stored junk value is not a choice the game wrote and counts as nothing stored (on). With no storage at all (private mode, blocked storage) it is on, and a turn-off holds for that visit only.
- **Turning it on** (a tap on either button) is the user gesture: create or resume the `AudioContext`, start the melody, and ramp the volume 0 → target over `--music-fade-in` 1200 ms. Show the toast "♪ Now playing: {title}" ("♪ Nu speelt: {title}") for 2.5 s. Use plain "Music on" ("Muziek aan") if the synth has no titles.
- **iOS audio session:** before creating the context (inside the same tap) set `navigator.audioSession.type = 'playback'` where Safari has it (16.4+), so the music plays with the ring/silent switch on. Safari's default for Web Audio and `'ambient'` follow the switch, and most iPhones have it on, so the music seemed broken (F17, Florian's iPhone, 22 Dec). Since the music only starts after an explicit tap ("Start tidying" with the toggle on, or the toggle itself), 'playback' is what the player asked for; it pauses other audio (a podcast) while it plays. Older iOS without the API still follows the switch. The session goes back to `'auto'` once the music is off (after the fade-out and suspend) or torn down, so the page keeps no playback session.
- **Interrupted from outside** (iOS context state `'interrupted'`: another app's audio, a call, Siri): the music stays on but waits. Only the toggle or the "Start tidying" tap brings it back, never a stray tap elsewhere in the game, which would pause the other app's audio again. A context that stops for any other reason (e.g. `'suspended'`) resumes on the next tap anywhere.
- **Turning it off:** fade out over `--music-fade-out` 400 ms, then suspend the context.
- **Remembered per device:** `localStorage["cg-music"] = "on" | "off"`, written on every toggle. Nothing stored is the default (on). Whenever it is on, show the on state, but **start playing only on the "Start tidying" tap**. Never autoplay on load. Browsers block it anyway, and a card that suddenly makes noise in public is a bad surprise. No toast when it starts on "Start tidying" (default or restored): the swaying gold icon says it plays; the toast is for a toggle tap.
- **Page hidden** (`visibilitychange`): suspend. Visible again and "on": resume with a 400 ms fade-in.
- **During the F7 opening and the F14 jigsaw:** keep playing. Optionally duck to 60 % while the reveal card rises (P to P + 1000).
- Music is never needed to understand anything (section 11).

## 15. How-to-play guide and tips (F18)

Specified in `docs/design/guide.md`, preview `design/guide-preview.html`. In short: a help chip (bulb, `icon-hint.svg`) on the right end of the counter pill; tapping it rings every thing still to tidy and opens a help bubble ("{n} things left to tidy", "Give me a tip", "How to play"); tips light the area of one thing's spot, then (bulb again) the exact spot; the bulb glows after 30 s without progress (easy 20 s); the first play per device and mode starts with a two-row tap-through coach; the basket is taught on the first wrong drop, the lock when the present is touched; every guide panel and top toast is placed so it covers at most 20 % of any ring or loose thing. It replaces the F12 automatic hint ring. New icons: `icon-hint`, `icon-hint-lit`, `icon-how`, `icon-glow`, `icon-edge` (24 grid, F3 icon rules). Tokens: the F18 block in `tokens.css`.
