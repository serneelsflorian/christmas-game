# Style guide (F3): christmas tidy-up

Status: first draft for review, branch `design/f3-style-guide`. Open `design/preview.html` in a browser (or on a phone) to see everything below rendered. `design/preview.html#play` shows the play screen alone at the device's real size.

The game: the recipient opens a cozy living room "the morning after the party", drags scattered things back to their spots, and the room warms up as it fills. The last thing is the big present under the tree; tapping it opens the reveal card.

Everything here is original. It borrows the genre (cozy, soft, satisfying tidy-up), not the art, layout, palette or name of any existing game.

## 1. Art source

**Decision: hand-authored flat SVG, one style, made for this project.** No icon pack, no stock art, no raster images.

Why:

- One source keeps everything consistent: room, items, ghosts and UI icons follow the same outline, palette and shading rules.
- Small files (room about 14 KB, items 1 to 2 KB each), sharp at any phone density, and no licence question.
- Works for the builder's two routes: inline `<svg>` (CSS can style it) or `<img src>`.
- Easy to tweak on 23 Dec: change a hex value or a coordinate, no art tool needed.

Files:

| Path | What |
|---|---|
| `design/assets/room.svg` | Room background (viewBox `0 0 390 844`), drawn with the empty target spots |
| `design/assets/room-lit.svg` | Glow layer, same viewBox, transparent except lights and fire |
| `design/assets/items/*.svg` | 12 draggable items, one file each |
| `design/assets/targets/ghost-*.svg` | Dashed ghost outline per item shape |
| `design/assets/ui/*.svg` | Icons (restart, sound on/off, gift, check), sparkle, card bow, snowflake |
| `design/tokens.css` | CSS custom properties for every token in this guide |
| `design/targets.json` | Item sizes, target spots, snap radii, start positions |
| `design/tools/gen-room.mjs` | Generates `room.svg` + `room-lit.svg`. Edit this, not the two SVGs |
| `design/build-preview.mjs` | Builds `design/preview.html` (`node design/build-preview.mjs`, no dependencies) |

## 2. Drawing rules (apply to every asset)

| Rule | Value |
|---|---|
| Outline colour | `ink` #3B2A2F on everything solid. Never pure black |
| Outline weight | Items 2.5 units. Room 2 units. Small details (labels, berries, bulbs) 1.5 to 1.75. Icons 2.5 on a 24 grid. Items are a touch bolder than the room so they read as "things you can pick up" |
| Joins and caps | Always `round` |
| Corner radius | Small rects 2 to 3 units, boxes and books 3 to 4, cards 28 px. Nothing sharp-cornered except straight floor lines |
| Light direction | From the top-left |
| Shading | Flat fill + one shade shape in the hue's `deep` tone on the right/bottom side (no stroke) + one soft highlight on the top-left (white at 40 to 55 % opacity). No gradients on solid objects |
| Colour use | Each object uses one christmas hue (light / base / deep) plus at most one accent (gold, cream or berry) |
| Light and glow | The only exception: glow, fire and candle flames have no outline and may use radial gradients. They live only in `room-lit.svg` |
| SVG hygiene | `viewBox` always set, no `width`/`height` on the root, no rasters, no `<text>`, no external fonts, no filters. Item files have no `id`s so they can be inlined many times. Room ids are prefixed `room-`, glow ids `lit-` |
| Bleed | `room.svg` draws wall and floor far outside its viewBox (`overflow="visible"`), so letterboxing on other screen shapes shows more room instead of bars |

## 3. Palette

Hex values are hard-coded in the SVGs and mirrored as tokens in `design/tokens.css`.

| Token | Hex | Use |
|---|---|---|
| `--c-ink` | #3B2A2F | Outlines, body text |
| `--c-ink-soft` | #6B565A | Secondary text (eyebrow, captions) |
| `--c-cream` | #FFF8EE | Cards, chips, cuffs, labels |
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
| `--c-dusk` | #3A4470 | Multiply overlay for the untidy room |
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
│   (toast appears here, 12 px below) │
│                                     │
│     ROOM (svg, contain-fit,         │  room y 0 to 112: decor only, header zone
│     centred, bleed fills the        │  room y 112 to 810: targets + start spots
│     leftover space)                 │
│                                     │
│ safe-area-inset-bottom              │  room y 810 to 844: nothing interactive
└─────────────────────────────────────┘
```

- Page: `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`; the game root is `position: fixed; inset: 0` with height `100dvh`, `touch-action: none`, `user-select: none`, `overscroll-behavior: none`.
- Room: one `<svg viewBox="0 0 390 844" preserveAspectRatio="xMidYMid meet">` (or `<img>` with `object-fit: contain`) filling the whole screen, under the header. On screens with another shape the room scales down and the bleed (more wall and floor) fills the sides. Background colour behind it: `--c-oat`.
- Items and target ghosts are positioned in room units. Convert pointer positions with `svg.getScreenCTM().inverse()` (or one scale + offset computed on resize).
- Header: overlays the room. Padding `calc(safe-top + 12px) calc(safe-right + 16px) 0 calc(safe-left + 16px)`. Left: restart icon button. Centre: counter. Right: sound icon button.
- Toast: centred, 12 px under the header row.
- Cards: centred on a scrim, `width: calc(100% - 48px)`, max 342 px.
- Landscape: not supported; show a small "Turn your phone upright" note on the scrim.

## 7. Room and lighting

`room.svg` contains: top wall band with a garland of bulbs (behind the header), striped wallpaper, window with a snowy dawn, wreath, wall bookshelf, fireplace with mantel, hooks and candles, christmas tree with a star and string lights, plant pot, one decor gift, braided rug, coffee table with two coasters and a cookie plate, plank floor.

Target spots are drawn in so the room "asks" for its things: empty gaps on the shelf, bare hooks under the mantel, empty coasters on the table, open space under the tree and on the tree tiers.

Lighting (the "room warms up" feedback), three layers, bottom to top:

1. `room.svg`
2. Dim overlay: a full-screen element, `background: var(--c-dusk); mix-blend-mode: multiply; opacity: calc(var(--dim-max) * (1 - var(--progress)))`. `--dim-max` is 0.42.
3. `room-lit.svg`: `opacity: var(--progress)`. Glow of the fire, candle flames, tree and garland bulbs, star, warm window.
4. Target ghosts, then items (items are never dimmed, so loose items stay easy to see).

`--progress` = placed items / total (0 to 1), transitioned over `--dur-brighten` (700 ms, `--ease-in-out`). At 12 / 12 the room is fully lit and the fire is burning.

## 8. Items and target spots

12 items. Sizes are in room units (= CSS px at the 390 × 844 reference). Full coordinates, snap radii and start positions are in `design/targets.json` and line up with `room.svg`.

| # | Item (file) | Size | Group | Target spot | Target x, y | Snap radius |
|---|---|---|---|---|---|---|
| 1 | `bauble-red.svg` | 34 × 40 | bauble | tree-1 (middle tier, left) | 70, 380 | 36 |
| 2 | `bauble-gold.svg` | 34 × 40 | bauble | tree-2 (lower tier, right) | 118, 428 | 36 |
| 3 | `bauble-frost.svg` | 34 × 40 | bauble | tree-3 (lower tier, left) | 60, 470 | 36 |
| 4 | `book-red.svg` | 24 × 54 | book | shelf-top (gap left of the snow globe) | 274, 156 | 32 |
| 5 | `book-green.svg` | 24 × 54 | book | shelf-bottom-1 | 280, 228 | 32 |
| 6 | `book-blue.svg` | 24 × 54 | book | shelf-bottom-2 | 305, 228 | 32 |
| 7 | `mug-cocoa.svg` | 42 × 38 | mug | table-left (blue coaster) | 132, 615 | 36 |
| 8 | `mug-candy.svg` | 42 × 38 | mug | table-right (blue coaster) | 228, 615 | 36 |
| 9 | `stocking-red.svg` | 40 × 60 | stocking | mantel-left hook | 238, 335 | 40 |
| 10 | `stocking-green.svg` | 40 × 60 | stocking | mantel-right hook | 322, 335 | 40 |
| 11 | `gift-small.svg` | 48 × 44 | gift | under-tree-right | 142, 552 | 44 |
| 12 | `gift-final.svg` | 72 × 64 | present | under-tree-centre (last, opens the reveal) | 69, 546 | 52 |

Rules:

- Any item fits any free spot of its own group (e.g. either book fits either bottom gap). On drop, pick the nearest free spot of the group whose centre is within the snap radius of the item centre.
- `gift-final` starts **locked**: shown desaturated (`filter: saturate(.25) brightness(1.04)`), not draggable. Trying to drag it gives a small wobble and the toast "Save the big present for last". When the other 11 are placed it unlocks (colour returns, sparkle, its ghost pulses). Placing it makes the counter 12 / 12, the room fully lit, and shows the "Tap to open" bubble; tapping the gift opens the reveal card.
- Hit area: at least 44 × 44 CSS px around every item regardless of its art size (pad the element, centre the art). Thin books get a 44 px wide hit box.
- Stacking: the dragged item is always on top; loose items sit above placed items.
- Start positions: all inside room y 584 to 808 (floor and rug), rotated −100° to 64° so the room looks messy. Nothing starts under the toast or the header.

### Target ghosts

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
| Grab (pointerdown on an item) | Scale to `--lift-scale` 1.12, rotate to 0°, shadow `--shadow-item-lift`, 140 ms `--ease-out`. The item centre floats 24 px above the finger so it stays visible. Matching ghosts switch to active |
| Drag | Follows the pointer 1:1, no lag, no smoothing |
| Correct drop | Glide to the target 200 ms `--ease-out`, then settle: scale 1.12 → 0.94 → 1.04 → 1 over 280 ms. Three sparkles pop around the spot (520 ms, scale 0.2 → 1, fade). Counter bumps (scale 1.12, 300 ms `--ease-spring`). `--progress` updates |
| Wrong drop | Glide back to where the drag started, 360 ms `--ease-in-out`, with a small wobble at the end (±4°, 2 swings). Ghost goes back to idle |
| Locked present touched | Wobble ±6°, 3 swings, 300 ms; toast shows for 2.5 s |
| Room brightening | `--progress` transitions 700 ms `--ease-in-out` |
| Present unlocks | Colour returns over 400 ms, three sparkles, ghost pulses |
| Done | Counter turns to "All tidy!" with the check icon on gold-light, "Tap to open" bubble pops in (scale 0.8 → 1, 280 ms spring) and the present does a slow sway every 2 s |
| Cards | Scrim fades in 200 ms; card rises 24 px and fades in, 420 ms `--ease-out`. The bow on the reveal card pops last (100 ms delay) |
| Toast | Fades in and slides 8 px down, 200 ms; first hint auto-hides after 4 s or on the first grab |

Reduced motion (`prefers-reduced-motion: reduce`): tokens switch to near-zero; no bounce, wobble, pulse, sway or sparkles; glides become 120 to 160 ms linear moves; lift scale is 1.04; the room still brightens (300 ms fade) because it carries meaning.

## 10. UI components

| Component | Spec | States |
|---|---|---|
| Icon button | 44 × 44 circle, cream, `--shadow-chip`, 24 px ink icon | pressed: down 2 px, scale .96, flatter shadow · focus-visible: `--focus-ring` (cream gap + 3 px gold-deep ring) · disabled: 50 % opacity |
| Sound toggle | Icon button with `icon-sound-on` / `icon-sound-off`, `aria-pressed` = muted. Sound starts off until the first tap on "Start tidying" | |
| Counter | Pill, 48 px tall, min 136 px wide, cream, `--shadow-chip`. Gift icon 24 px + "**3** / 12" (count in berry, counter style). A 4 px progress track (oat) with gold fill sits 6 px above the pill's bottom edge, 20 px in from each side | bump on each placement · done: gold-light fill, check icon, "All tidy!" |
| Toast | Pill, cream, `--shadow-chip`, label style, padding 12 / 20, max width screen − 48 px, wraps and balances on narrow screens | shown / hidden |
| Primary button | Full card width, 52 px, pill, berry fill, cream label, 2 px ink border, 4 px berry-deep ledge | pressed: down 3 px, 1 px ledge · focus-visible: ring · disabled: 50 % |
| Secondary button | Same shape, cream fill, ink label, oat-deeper ledge, optional 24 px icon left of the label | same as primary |
| Start card | Cream, 2 px ink border, radius 28, padding 40 / 24 / 24, `--shadow-card`, `card-bow.svg` (120 × 64) centred on the top edge (top −34 px). Content: eyebrow "A christmas card for", title "Merry Christmas, {name}!", body (two or three lines), a strip of 5 item thumbnails (28 px tall on oat, radius 20), primary button "Start tidying", caption "Takes about 2 minutes. Sound is optional." | |
| Reveal card | Same frame. Eyebrow "You tidied it all. Here it is:", display title "Your present", photo slot 4 : 3 (radius 20, 2 px ink border, frost-light background, `object-fit: cover`), message (body), signature (body 500, pine-deep), secondary button "Play again". With no photo, hide the slot; with no text, hide the message. Scrim gets a few cream snow dots | |
| Bubble ("Tap to open") | Cream pill 34 px tall, 2 px ink outline, tail pointing at the present, label 15 / 600 | |

Copy tone: warm, short, second person, no exclamation overload (one per card at most).

## 11. Accessibility

- All text pairs meet WCAG AA (table in section 3). Item colours are never the only cue: shapes differ per group and ghosts show the shape.
- Touch targets ≥ 44 × 44 px; items get padded hit boxes.
- Buttons are real `<button>`s with labels (`aria-label` on icon buttons, `aria-pressed` on sound). The counter is `role="status"` with text like "3 of 12 tidied".
- Visible focus ring on every control (`--focus-ring`).
- Reduced motion respected (section 9).
- The scene SVG gets `role="img"` and a short label; items can expose `aria-label` ("Red bauble").
- No information by sound only. Sound is off until the first deliberate tap.
- The page never zooms or scrolls while dragging (`touch-action: none` on the game root, items and scene).

## 12. Notes for the builder

- Use `design/targets.json` as the level layout. Its coordinates are room units; `start.rotation` is degrees around the item centre.
- Keep items as separate elements above the room (HTML `<img>`/inline SVG or `<g>` in one SVG); either works with Pointer Events and `setPointerCapture`.
- Preload the item SVGs before the start card's button becomes active.
- `room-lit.svg` uses gradients with `lit-` ids; inline it once only.
- `room.svg` and `room-lit.svg` are generated: change `design/tools/gen-room.mjs`, then run `node design/tools/gen-room.mjs && node design/build-preview.mjs`.
