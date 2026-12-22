# F14: photo jigsaw (issue #29)

Status: design for review, branch `design/f14-jigsaw`. Builds on the F3 style guide (`docs/design/style-guide.md`) and the F7 reveal (`docs/design/reveal.md`). Original look: the same hand-drawn F3 frame, tokens and HUD. It copies no existing game.

Open `design/jigsaw-preview.html` for the gallery. `design/jigsaw-preview.html#play` is the **live reference** at your phone's size. Variants: `#play?mode=easy`, `&photo=landscape|square|tall|wide|tiny|fail`, `&seed=7` (a fixed cut), `&help=5` ("Solve it for me" after 5 s), `&solvedBefore=1`, `&state=intro|start|mid|drag|peek|help|solved|present` (frozen frames), `&safe=47,34` (simulated safe areas). Rebuild it with `node design/build-jigsaw-preview.mjs`.

Reference code, ready to port:

| File | What |
|---|---|
| `design/jigsaw/jigsaw.js` | Engine: `cutGrid()`, `makeCut()`, `piecePath()`, `jigsawLayout()`, `createJigsaw()` (tray, drag and snap, peek, counter, solve, "Solve it for me", keyboard). About 400 lines, no dependencies. Port it to `src/jigsaw.ts`. |
| `design/jigsaw/jigsaw.css` | All jigsaw CSS. It uses the F3 `.hud`, `.icon-btn`, `.counter` and `.toast` classes unchanged. |
| `design/jigsaw/preview-page.js` | The flow around it: the puzzle card, pieces spilling into the tray, the hand-over to the F7 opening. Use it as the timing reference. |
| `design/assets/ui/icon-peek.svg`, `icon-piece.svg` | Peek button icon and the counter icon |
| `design/tokens.css` | New F14 block (`--c-jig-*`, `--jig-*`, `--dur-jig-*`, `--dur-peek`) and their reduced-motion values |

## 1. What the player sees

1. They tidy the room and tap the present, as today (F5, F7).
2. The F7 opening starts as usual: the present flies to the middle and wiggles. Then, instead of the lid popping, **the lid clunks shut and a lock pops onto the box**. The present slides up onto a card: "One more thing…". The card says the present is locked with a little puzzle, and has one button, "Solve the puzzle".
3. The pieces tumble out of the box into a tray at the bottom. The board above shows the empty photo frame with faint piece outlines.
4. They drag pieces onto the board. A piece snaps into its own spot when it is dropped close enough. Otherwise it glides back to the tray. A "Peek" button shows the whole photo.
5. When the last piece lands, the outlines fade, light sweeps over the photo and the counter says "Solved!". The puzzle folds back into the present, the lock pops off, and the F7 reveal goes on from the lid popping.
6. If the recipient has no jigsaw photo, nothing changes: the present opens straight away, as today.

Why the surprise: the "Tap to open" bubble stays as it is, so the puzzle is a twist at the end and not a chore they see coming. The lock reuses the F3 lock badge, which already means "not yet" in this game.

## 2. Data

One optional field per recipient, next to F7's `photo`:

| Field | Type | Notes |
|---|---|---|
| `jigsaw` | object, optional | Absent or `null`: skip the jigsaw. |
| `jigsaw.src` | string | Blob URL made after decryption, like `photo.src`. |
| `jigsaw.width`, `jigsaw.height` | number | Natural pixels after the EXIF rotation. |
| `jigsaw.difficulty` | `'normal'` or `'easy'` | Set by Florian in the admin. Default `'normal'`. |

**Admin upload (F1):** accept any image. Apply the EXIF orientation first, because phone photos often store "rotate 90°" in EXIF. Then strip EXIF, resize to a long side of at most 1600 px, and save as JPEG quality .82 (about 250 to 400 KB). Show a preview with the crop the game will use (section 5.2), and a select "Puzzle: off / normal (about 35 pieces) / easy (about 12 pieces)".

**Loading:** fetch and decrypt it with the present, when the level starts (F6), never on the tap. Decode it before the gate (`await img.decode()`). Then draw it once onto a canvas at the board's CSS size × `min(devicePixelRatio, 2)` and use that canvas's blob URL for every piece. That way 35 pieces share one small decoded bitmap instead of a 1600 px photo.

## 3. Flow and timings

All times are in ms. Tokens are in `design/tokens.css`. The F7 sequence is unchanged up to its gate (tap 0, fly 90 to 570, wiggle 570 to 1170, gate at 1170).

### 3.1 At the F7 gate

At the gate, check the cases in order:

1. **The present has a jigsaw and it is not solved in this session:** go to the jigsaw branch, at time J. J is 1170 when nothing waits.
2. **The jigsaw photo is not decoded yet:** wait, using F7's loading state (waiting wiggle, "Unwrapping your present…" pill, timers from the tap). **The jigsaw never waits longer than tap + 4 s.** After that, skip it (section 8.1) and go on with F7. The present data itself keeps F7's 10 s timeout.
3. **Otherwise:** F7 as today. P = now.

### 3.2 Jigsaw branch: the puzzle card

| t | What | Motion |
|---|---|---|
| J + 0 to 280 | The lid hops and clunks shut. The lock badge pops onto the box front. | Lid translateY 0 → −6 → 0 px, `--dur-jig-lock` 280, `--ease-spring`. `ui/badge-lock.svg` at item units (26, 30), 20 × 20, centred on the ribbon cross. It scales with the present, so it is 45 px at 2.25×. Scale 0 → 1, 280, spring. |
| J + 280 to 700 | The puzzle card rises. The present moves onto the card's top edge. | Card fades in and rises 24 px, `--dur-card` 420 `--ease-out`. The present glides from the stage centre to x = 50 %, y = card top + 8 px, and scales 2.25 → 1.6 (115 × 102 px), 420 `--ease-out`. |
| J + 700 | Interactive | The card layer loses `inert`. Focus goes to the card title (`tabindex="-1"`). |

**Puzzle card:** the F7 error-card frame with a friendlier role: cream, 2 px ink, radius 28, `--shadow-card`, padding 60 / 24 / 24, no bow. Contents: title "One more thing…" (26 / 30, weight 600, 12 below), body (17 / 24, 24 below), primary button "Solve the puzzle". It is `role="dialog"`, `aria-modal="true"`, labelled by the title. **There is no close button.** Scrim taps and Escape do nothing, because the room offers nothing more at this point. Measured: 278 px tall at every test width (body on 3 lines; 250 in reduced motion with padding-top 32); at 375 × 548 its top is at y 151, so the 1.6× present on its edge (94 px above the card) stays fully on screen.

### 3.3 "Solve the puzzle": into the jigsaw (S = the tap)

| t | What | Motion |
|---|---|---|
| S + 0 to 200 | Card fades and drops 16 px, then the card layer is off | 200 `--ease-in` |
| S + 0 to 420 | The present flies to the board centre, scale 1.6 → 1, and fades out | 420 `--ease-in` |
| S + 0 to 200 | The jigsaw layer's scrim fades in (`--c-jig-scrim` .62, a little darker than F7's .5 so the photo stands out) | 200 |
| S + 200 to 480 | The board frame fades in, scale .96 → 1 | 280 `--ease-out` |
| S + 300 to 580 | The tray slides up from below the screen | 280 `--ease-out` |
| S + 420 + n × 18 | **Spill.** Each tray piece that is on screen (n counts them, about 8 to 10) flies from the board centre to its tray cell, starting turned ±20 to 80°. Pieces off screen just wait in the tray. | `--dur-jig-spill` 360 `--ease-out`, opacity 0 → 1 over the first 20 %. Stagger `--dur-jig-stagger` 18. |
| S + 420 to 620 | Jigsaw HUD fades in | 200 |
| S + 420 | Pieces can be grabbed. Grabbing a piece that is still landing cancels its spill animation. | |
| end of spill (about S + 1070) | Hint toast "Drag the pieces onto the photo. Edges first." for 4 s, above the tray. It hides on the first grab. | F3 toast |

Focus goes to the first tray piece (`focus({ preventScroll: true })`).

### 3.4 Solved (Z = pointerup of the last piece)

| t | What | Motion |
|---|---|---|
| Z + 0 to 200 | The last piece glides into its slot, as any correct drop (section 6.3) | |
| Z + 200 | The counter changes to the check icon + "Solved!", with a gold-light fill. It bumps once. Live text: "Puzzle solved! Your present is opening." The Peek button fades out (200). "Solve it for me" hides. | F5 "All tidy!" look |
| Z + 200 to 600 | **Seamless.** Every piece outline fades to 0, and the whole photo (`.jig-full`, one `<img>`) fades in on top, so no hairline seams are left between the clip paths. | `--dur-jig-seam` 400 `--ease-in-out` |
| Z + 500 to 780 | The tray slides down out of view | 280 `--ease-in` |
| Z + 600 to 1300 | Glint: a soft white diagonal band (50 % at its core) sweeps left to right across the photo | `--dur-jig-glint` 700 `--ease-in-out` |
| Z + 500 to 1380 | Four sparkles (`ui/sparkle.svg`, 22 / 18 / 16 / 14 px) at the board's left edge, right edge, bottom and top. Delays 300 / 420 / 540 / 660 ms after Z + 200. | F3 sparkle, 520 each |
| Z + 1600 | Hand-over H (`--jig-hold` 1400 after the counter changes). Enough time to see the photo whole. | |

### 3.5 Hand-over to the reveal (H)

| t | What | Motion |
|---|---|---|
| H + 0 to 200 | The jigsaw HUD fades out | 200 |
| H + 0 to 420 | **The board folds into the present.** The board frame moves to the stage centre, scales to .25 and fades. The jigsaw scrim eases back to F7's scrim. | 420 `--ease-in` |
| H + 140 to 420 | The present (still locked) appears at the stage centre at 2.25× | scale 1.8 → 2.25, opacity 0 → 1, 280 `--ease-spring` |
| H + 420 to 620 | The lock badge pops off, with three F3 sparkles around the present | scale 1 → 0, 200 `--ease-in` |
| H + 620 | **F7's gate again.** If the present is ready, P = H + 620 and F7 runs from its step 4 (lid pops, burst, confetti, the card rises at P + 300, interactive at P + 1000). If not, F7's loading state, with its timers counted from H + 620 instead of the tap. | |

From the last snap to a readable reveal card is about 3.2 s. The jigsaw layer is removed (not just hidden) at H + 620.

### 3.6 Reduced motion (`prefers-reduced-motion: reduce`)

F7 has no stage present in reduced motion, so the jigsaw branch has none either.

1. **Gate:** the scrim is already in (F7 reduced step 1). The puzzle card fades in (200 ms) with **no present above it**. Card padding-top is 32 (not 60). It is interactive at +200 ms.
2. **"Solve the puzzle":** the card goes at once. The jigsaw layer fades in (200 ms) with every piece already in the tray. The hint toast shows at once.
3. **Play:** lift scale 1.02, no lift move animation. Snap is a 120 ms linear glide. A wrong drop glides back in 160 ms with no wobble. No spill, no counter bump, no glint, no sparkles, no "now playing" sway.
4. **Solved:** outlines fade and the seamless photo fades in over 300 ms. The counter shows "Solved!". The tray goes at once. Hold until Z + 1300.
5. **Hand-over:** the jigsaw layer fades out (200 ms). Then F7 reduced step 2: the card and the static rays fade in (200 ms), and it is interactive 200 ms later.

## 4. Layout (CSS px)

The jigsaw is one full-screen layer above the room and under the landscape note: z-index 6, like `.reveal`. The room, the room HUD and the bubble are `inert` behind it.

```
┌──────────────── W ────────────────┐
│ safe-top                          │
│ [🖼]     [🧩 17 / 35 ▬▬]      [♪]  │  jigsaw HUD: F3 .hud, 12 below safe-top, 48 tall
│  ┌─────────────────────────────┐  │  board area: top safe-top + 72, sides 16, bottom tray top − 12
│  │ cream mat 6 + 2 px ink      │  │  board = photo ratio, contained in the area and centred
│  │   photo board, slots        │  │
│  └─────────────────────────────┘  │
│        ( Solve it for me )         │  pill / toast: 12 above the tray
│╭──────────────────────────────────╮│  tray: bottom sheet, cream, 2 px ink top, radius 20 20 0 0
││ [▢][▢][▢][▢] →                   ││  cells 88 × 88, gap 4, padding 8 / 12; sideways scroll
││ [▢][▢][▢][▢] →                   ││  2 rows if H − safe areas ≥ 640, else 1 row
│╰ safe-bottom ─────────────────────╯│
└────────────────────────────────────┘
```

- **HUD:** the F3 `.hud`, unchanged. Left: the Peek icon button (`icon-peek`). Centre: the counter pill, with `icon-piece` and "**n** / total" (the count in berry) plus the progress track. Right: the music toggle (F15, style guide section 14), in the same spot as in the room. The room HUD's restart button is not shown during the jigsaw.
- **Board area:** x = safe-left + 16 to W − safe-right − 16. y = safe-top + 72 (12 below the HUD row) to tray top − 12.
- **Board:** the frame is cream with a 2 px ink border, radius `--r-md` 12, `--shadow-card`, and padding `--jig-mat` 6. Inside sits the photo board at the cropped photo ratio, contained in (area − 16 px) and centred in the area. Board background `--c-jig-board` (oat-deep). On it: every slot outline (the real piece shapes, ink at 24 %, 1.5 px, dash 4 / 4, non-scaling). In easy mode, also a ghost of the photo at `--jig-ghost-opacity` .3.
- **Tray:** `height = 2 + 8 + rows × 88 + (rows − 1) × 4 + 8 + safe-bottom`. That is 198 (2 rows) or 106 (1 row), plus the safe area. It is a CSS grid with `grid-auto-flow: column`, scrolling sideways. A 28 / 36 px fade shows on the left / right edge only while there is more to scroll that way.
- **"Solve it for me"** (section 6.6) and the hint toast sit centred 12 px above the tray. They may overlap the bottom of the board, but both hide the moment a piece is lifted, so they never cover a drop.

Measured (board for a 3:4 photo):

| Screen | Tray | Board area (w × h) | Board 3:4 | Board 4:3 | Board 9:16 |
|---|---|---|---|---|---|
| 360 × 740 | 2 rows, 198 | 328 × 458 | 312 × 416 | 312 × 234 | 248 × 442 |
| 390 × 844, safe 47 / 34 | 2 rows, 232 | 358 × 481 | 342 × 456 | 342 × 256 | 261 × 465 |
| 430 × 932, safe 59 / 34 | 2 rows, 232 | 398 × 557 | 382 × 509 | 382 × 286 | 304 × 541 |
| 390 × 664 (Safari) | 2 rows, 198 | 358 × 382 | 274 × 366 | 342 × 256 | 205 × 366 |
| 375 × 548 (SE, Safari) | 1 row, 106 | 343 × 358 | 256 × 342 | 327 × 245 | 192 × 342 |
| 360 × 600 | 1 row, 106 | 328 × 410 | 295 × 394 | 312 × 234 | 221 × 394 |

**Why a bottom tray that scrolls sideways** (and not pieces scattered around the board or a pile):

- On a portrait phone the board takes the full width, so there is no room around it for scattered pieces. A pile hides most pieces under others, and fishing them out is fiddly with a thumb.
- Pieces sit in a fixed grid of 88 px cells, so each one is a clear, separate target, never overlapping.
- The thumb rests at the bottom. You grab a piece low and push it up onto the board, which is the natural direction.
- It is the same thing as the F3 room, where loose things sit on the floor at the bottom and targets are higher up.
- **Gesture:** a sideways swipe scrolls the tray (native, `touch-action: pan-x`). Moving up, or holding a piece for 350 ms, lifts it (section 6.1). With a mouse, sideways drags scroll the tray by script.

**Tray order:** edge pieces first (shuffled), then the inner pieces (shuffled). That is the classic way to start a jigsaw, so it needs no filter button. The hint toast says it: "Edges first".

**Piece size in the tray:** pieces show at board size, scaled down only if their box (body + tabs) is larger than 82 px: `trayScale = min(1, 82 / max(boxW, boxH))`. Normal pieces are about .85 to 1. Easy pieces are about .45 to .6 and grow to full size when lifted (140 ms). Pieces are **not enlarged** in the tray: the tray is the scarcer space, and a piece that is the same size as its slot is easier to compare.

## 5. Pieces: count, grid, crop

### 5.1 Grid formula

Inputs: the board size on this phone (`boardW × boardH`, CSS px, from section 4), the target count `N` (normal 35, easy 12), and a minimum body of **44 px** (`--jig-min-body`, the F3 touch minimum).

```
for cols in 2..12, rows in 2..16:
  cellW = boardW / cols, cellH = boardH / rows
  skip if cellW < 44 or cellH < 44            // grabbable
  skip if cellW / cellH outside 0.75 .. 1.33   // no slivers
  score = |cols × rows − N| / N + 0.5 × |ln(cellW / cellH)|
pick the lowest score
```

The grid is worked out **once, when the jigsaw opens**, from that phone's board. It never changes during a play. A resize or rotation only rescales it. A photo with a short side under 480 px always uses the easy target, because small photos look soft in small pieces.

### 5.2 Crop rule

The photo ratio is clamped to **9:16 … 3:2** (portrait 0.5625 to landscape 1.5). Beyond that it is cropped: centred horizontally, and **40 % from the top** vertically, because faces sit high in portraits. Inside the range the whole photo is used. A 16:9 phone landscape loses 16 % of its width. A 3:1 panorama becomes 3:2. The admin preview shows this crop (section 2).

### 5.3 Measured grids (cols × rows = pieces · body w × h in CSS px)

| Screen | Mode | 3:4 portrait | 4:3 landscape | 1:1 | 9:16 | 8:3 (→ 3:2) |
|---|---|---|---|---|---|---|
| 360 × 740 | normal | 5×7=35 · 62×59 | 7×5=35 · 45×47 | 6×6=36 · 52×52 | 5×7=35 · 50×63 | 7×4=28 · 45×52 |
| 360 × 740 | easy | 3×4=12 · 104×104 | 4×3=12 · 78×78 | 4×3=12 · 78×104 | 3×5=15 · 83×88 | 4×3=12 · 78×69 |
| 390 × 844 | normal | 5×7=35 · 68×65 | 7×5=35 · 49×51 | 6×6=36 · 57×57 | 5×7=35 · 52×66 | 7×5=35 · 49×46 |
| 430 × 932 | normal | 5×7=35 · 76×73 | 7×5=35 · 55×57 | 6×6=36 · 64×64 | 5×7=35 · 61×77 | 7×5=35 · 55×51 |
| 390 × 664 | normal | 5×7=35 · 55×52 | 7×5=35 · 49×51 | 6×6=36 · 57×57 | 4×8=32 · 51×46 | 7×5=35 · 49×46 |
| 375 × 548 | normal | 5×7=35 · 51×49 | 7×5=35 · 47×49 | 6×6=36 · 55×55 | 4×7=28 · 48×49 | 7×4=28 · 47×55 |
| 375 × 548 | easy | 3×4=12 · 85×86 | 4×3=12 · 82×82 | 4×3=12 · 82×109 | 3×5=15 · 64×68 | 4×3=12 · 82×73 |
| 360 × 600 | normal | 5×7=35 · 59×56 | 7×5=35 · 45×47 | 6×6=36 · 52×52 | 5×7=35 · 44×56 | 7×4=28 · 45×52 |

The smallest bodies are about 45 × 47 px (4:3 at 360 wide) and 44 × 56 (9:16 at 360 × 600). Every cell in the table is ≥ 44 px, checked by script in the preview. **Time:** 35 pieces with slot outlines and snapping is about 3 to 4 minutes. 12 pieces is about 1 minute. See the open questions for the default.

**Verified by script** (Playwright, DPR 1): each piece dragged from the tray to its slot with the mouse completes the puzzle at 360 × 740 (normal 5×7 and easy 3×4), 375 × 548 (9:16, 4×7) and 390 × 664 (4:3, 7×5, reduced motion). A drop on a wrong slot returns the piece to the tray. Enter / Space on each focused piece completes it too. The full live flow (puzzle card, spill, solve, hand-over, lid pops) runs through at 390 × 844 with and without reduced motion, with no console errors.

## 6. Interactions

### 6.1 Pick up

- `pointerdown` on a tray piece starts a gesture. Once it has moved more than 6 px: if `|dy| ≥ 0.8 |dx|`, it is a **lift**. Otherwise it is a tray scroll: native on touch (the browser takes over through `touch-action: pan-x`), by script with a mouse. A **350 ms hold** without moving also lifts, so a piece can be pulled out sideways.
- **Lift:** the piece moves to a full-screen drag layer, above the HUD and under the landscape note. Its scale goes from `trayScale` to `--lift-scale-jig` 1.06, with shadow `drop-shadow(0 10px 8px rgba(59,42,47,.3))`, 140 ms `--ease-out`. **Finger offset:** the body's bottom edge sits 10 px above the fingertip, so `centre = finger − (0, bodyH × 1.06 / 2 + 10)`. The whole piece stays visible. Its tray cell keeps its empty space.
- Lifting hides the toast and "Solve it for me", and turns Peek off.
- **No rotation.** Pieces always sit upright. Turning pieces needs a second gesture, or taps, on a small screen, and it would double the time of a gift puzzle.
- **Drag:** follows the pointer 1 : 1 (F3). Within 1.6 × the snap radius of its own slot, the board's slot outlines firm up from 24 % to 40 % ink (`.is-near`).

### 6.2 Snap

- **Snap radius:** `max(24, 0.5 × min(cellW, cellH))` CSS px, from the piece's body centre to its slot centre. That is 30 px for normal 3:4 at 360 wide, and 52 px for easy. Because the radius is at most half a cell, a piece can never snap into a neighbour's slot.
- **Only the piece's own slot counts.** Pieces do not join each other off the board (no groups). The board is the frame and every slot is fixed, so groups would add rules and no fun at this size.

### 6.3 Correct drop

- Commit at once (`placed + 1`).
- Glide to the slot (200 ms `--ease-out`), scale 1.06 → .98 → 1 (settle).
- Brightness 1.25 → 1 (280 ms), a small flash of light.
- Its tray cell closes. The cells after it slide over with FLIP, 200 ms `--ease-out`.
- At +200 the counter number changes and bumps (F3).
- Placed pieces are fixed (`pointer-events: none`), drawn on the board in the placed layer with their outline.

### 6.4 Wrong drop

The piece glides back to its tray cell: 360 ms `--ease-in-out`, scale 1.06 → `trayScale`, with a small 3° wobble at the end. **Pieces never stay loose on the board.** On a small board, loose pieces would cover the slots and could get lost under the HUD. Gliding back matches the F3 room.

### 6.5 Peek

- Peek is an icon button in the HUD's left slot (`icon-peek`, `aria-label` "Peek at the photo", `aria-pressed`).
- **Tap toggles.** The whole photo fades in over the board (`--dur-peek` 140), covering placed pieces too. Pressed look: gold-light fill.
- It turns off on the next tap, on any lift, and on solved.
- **Why a toggle and not hold-to-peek:** holding is hard to find on a touch screen and hard for people with less grip. A toggle also works with a keyboard and a screen reader.
- **Easy mode** also shows a faint ghost of the photo on the board all the time (opacity .3).

### 6.6 "Solve it for me"

- A cream pill, 36 px tall with a 44 px tap area, 2 px ink, `--shadow-chip`, label 15 / 20 weight 600. Centred 12 px above the tray.
- It shows **2 minutes after the jigsaw starts** (`--jig-help-after`), or **at once if they solved it before on this device** (section 7). It pops in (280 ms spring).
- Tap: every remaining piece flies from the tray to its slot, 60 ms apart, each with the normal snap motion. Then the normal solved sequence plays.
- It hides while a piece is lifted, and is removed once solved.
- Why not offer it from the start: the puzzle is part of the gift, and a skip button on screen from second 1 says "this part doesn't matter". After 2 minutes it is a kindness, not an invitation. Keyboard and screen-reader players never need it (section 10).

### 6.7 Piece look

- **Body:** the photo, clipped by the piece path (SVG `<clipPath>` + `<image>`, or canvas `clip()`). The same photo URL for all pieces.
- **Outline:** `--c-ink`, `--jig-outline` 1.75 px, non-scaling, round joins. That matches the F3 small-detail weight.
- **Shadows:** in the tray `drop-shadow(0 2px 0 rgba(59,42,47,.18))` (F3 item rest). Lifted `drop-shadow(0 10px 8px rgba(59,42,47,.3))`. Placed: none.
- **Solved:** outlines fade to 0 and the full photo covers the seams (section 3.4).

## 7. States: close, reopen, play again, reload

| Moment | What happens |
|---|---|
| Solved | Set `jigsawSolved = true` in memory for this session. Also set `localStorage["cg-jigsaw:" + first 8 hex chars of SHA-256(token)] = "1"`. Hashing keeps the token itself out of storage. |
| "Back to the room", then the open present or "See your present" | F7 reopen, unchanged. **No jigsaw again.** |
| Close while the reveal is still loading or in an error | F7, unchanged. The jigsaw stays solved, so "Tap to open" goes straight to the F7 opening. |
| "Play again" (F7, two taps) | F7 restart: start card, tidy up again. **At the next win the jigsaw plays again with a fresh cut** (new seed), because they asked to play again. "Solve it for me" shows at once (solved before), so it is never a wall. |
| Reload or opening the link again | The level starts over, as today (F6). If the local flag is set, the jigsaw comes again with "Solve it for me" at once. |
| Rotating to landscape mid-jigsaw | The F3 turn note covers everything (z 9). A drag in progress is cancelled and the piece glides back to the tray. Back in portrait: same grid, same placed pieces, layout scaled to the new size. |
| Resize (Safari toolbars showing or hiding) | The same: rescale and keep the grid. |
| Demo link (F6 fallback) | No jigsaw. The demo has no jigsaw photo. |

There is no "back to the room" button inside the jigsaw: the present can only be reached through it, so leaving would only add a dead end. The player can always rotate, reload, or wait for "Solve it for me".

## 8. Edge cases

1. **The photo fails to load or decode** (fetch error, decrypt error on the jigsaw blob only, timeout at tap + 4 s): **skip the jigsaw and never block the present.** The loading pill on the stage shows "The puzzle got lost in the post, so here is your present straight away." for 2.5 s (F7 pill style, `role="status"`). Then F7 goes on from its gate. Reduced motion: the same pill, centred, then F7 reduced step 2.
2. **Tiny photo** (short side < 480 px): always the easy grid. Nothing smaller than about 200 px should get past the admin: refuse it there with "This photo is too small for a puzzle".
3. **Huge photo:** the admin resizes to 1600 px. The game draws it to a board-sized canvas anyway (section 2).
4. **Extreme ratio:** clamp and crop, section 5.2.
5. **Very small screen** (board under 2 × 44 px, not seen on phones): the grid falls back to 2 × 2.
6. **Present data not ready at H + 620:** F7's loading state, timers from H + 620.
7. **Tap on the puzzle card button during its entrance:** ignored. It is inert until J + 700.
8. **Two fingers:** only the first pointer drags. Other pointers are ignored until it is released.
9. **Page hidden mid-drag** (`visibilitychange`, or `pointercancel`): the piece glides back to the tray.

## 9. Copy

| Key | English | Dutch |
|---|---|---|
| puzzle card title | One more thing… | Nog één ding… |
| puzzle card body | Your present is locked with a little puzzle. Put the photo back together to open it. | Je cadeau zit op slot met een kleine puzzel. Leg de foto weer in elkaar om het te openen. |
| puzzle card button | Solve the puzzle | Los de puzzel op |
| hint toast | Drag the pieces onto the photo. Edges first. | Sleep de stukjes op de foto. Eerst de randen. |
| counter (visible) | **{n}** / {total} | **{n}** / {total} |
| counter (live text) | {n} of {total} pieces placed | {n} van {total} stukjes gelegd |
| counter solved | Solved! | Opgelost! |
| solved live text | Puzzle solved! Your present is opening. | Puzzel opgelost! Je cadeau gaat open. |
| peek button label | Peek at the photo | Bekijk de foto even |
| help button | Solve it for me | Los hem voor me op |
| piece label | Piece {i} of {total}. Press Enter to place it. | Stukje {i} van {total}. Druk op Enter om het te leggen. |
| piece label, edge | Piece {i} of {total}, edge. Press Enter to place it. | Stukje {i} van {total}, rand. Druk op Enter om het te leggen. |
| board label | Puzzle board | Puzzelbord |
| tray label | Loose pieces | Losse stukjes |
| jigsaw dialog label | Puzzle | Puzzel |
| photo failed | The puzzle got lost in the post, so here is your present straight away. | De puzzel is onderweg zoekgeraakt, dus hier is je cadeau meteen. |
| admin: too small | This photo is too small for a puzzle. | Deze foto is te klein voor een puzzel. |

One exclamation per screen at most (F3 copy tone). "Solved!" is the jigsaw's one.

## 10. Accessibility

- **The jigsaw layer** is `role="dialog"`, `aria-modal="true"`, `aria-label` "Puzzle". The room, the room HUD and the bubble are `inert` behind it, as in F7.
- **The puzzle can be finished without dragging.** Every tray piece is a focusable `role="button"` with a label ("Piece 3 of 35, edge. Press Enter to place it."). **Enter or Space places it**: it glides to its slot with the normal snap. Focus then moves to the next tray piece. Keyboard, switch-access and screen-reader players can all finish it this way, step by step, and still see the photo come together. Placed pieces leave the tab order.
- **Tab order** (DOM order): Peek, music toggle, the tray pieces, "Solve it for me" (when shown). The focus ring on pieces is a 3 px gold-deep outline 2 px out, radius 8. On buttons it is `--focus-ring`.
- **Counter:** `role="status"` (polite), with the live text from section 9, updated on each placement and on solved.
- **"Solve it for me"** after 2 minutes, for anyone who finds dragging hard.
- **Touch targets:** piece bodies ≥ 44 px on the board (section 5). Tray cells are 88 px. Every button is ≥ 44 px.
- **Colour is never the only cue:** pieces differ in shape, and slots show the shapes.
- **Reduced motion:** section 3.6.
- **Contrast:** all text is the F3 pairs (ink on cream 12.8 : 1, ink on gold-light 9.6 : 1). Slot outlines (24 % ink) are decorative. The board is labelled as a whole.

## 11. Builder notes

- **Port** `design/jigsaw/jigsaw.js` to `src/jigsaw.ts` and copy `design/jigsaw/jigsaw.css` into the app CSS. The engine is framework-free. `createJigsaw(host, { photo, mode, seed, safe, icons, copy, solvedBefore, onSolved, reduced, helpAfter, musicButton })` returns `{ root, pieces, grid, placed, solved, placeFromTray, solveForMe, setPeek, destroy, … }`.
- **Hook into `src/reveal.ts` at the gate.** Make the gate a function that awaits, in order: the jigsaw (if `present.jigsaw && !session.jigsawSolved`), then the present. `preview-page.js` shows the jigsaw branch: `intro()` (lock + puzzle card), `startJigsaw()` + `spill()`, `handOver()` (fold into the present, lock pops), then `openPresent()`. In the real game that last step is F7's `pop()` from step 4.
- **Seed:** `crypto.getRandomValues(new Uint32Array(1))[0]` on every jigsaw start. Log it in dev builds, so a reported cut can be replayed with `&seed=`.
- **Cut algorithm (`makeCut`):** a grid of `cols × rows` cells in board units (board width 1000, height 1000 / ratio). Each inner edge gets `{ dir: ±1, pos: 0.5 ± 0.07, size: 0.92 … 1.08, neck: ±0.015 }` from a mulberry32 PRNG. Outer edges are flat. Every edge is generated once in global coordinates. The two pieces that share it walk the same curve, one of them backwards (`reverseSegs`), so tab and blank always match exactly.
- **Tab shape:** in units of `S = min(cellW, cellH) × size`, centred at `pos` along the edge. Four cubic Béziers from the left base (−0.10, 0) to the right base (0.10, 0), bulging by `dir`:
  1. (−0.05, 0) (−0.04, 0.05) → (−0.07, 0.09). The neck pinches in.
  2. (−0.11, 0.15) (−0.15, 0.25) → (0, 0.25). Round head, left half.
  3. (0.15, 0.25) (0.11, 0.15) → (0.07, 0.09)
  4. (0.04, 0.05) (0.05, 0) → (0.10, 0)

  The result: base width 0.20 S, neck 0.14 S, head 0.30 S, height 0.25 S. Each piece's SVG box is padded by 0.30 S on every side.
- **DOM:** the board (`.jig-board`) holds the slots SVG, the placed layer, the seamless `<img class="jig-full">` and the glint. The tray (`.jig-tray-scroll`) holds 88 px cells, each with one `.piece`. A full-screen `.jig-drag` layer holds the lifted piece. Pieces move between these three containers. Use window `pointermove` / `pointerup` listeners added on `pointerdown`, not pointer capture, because reparenting a captured element drops the capture.
- **Animations:** WAAPI on the individual `translate`, `scale` and `rotate` properties, so they never fight the layout. A tray piece is centred with `left` / `top` math, not `translate`.
- **Clip-path ids** must be unique per jigsaw instance. The engine prefixes them `jc<instance>-<piece>`.
- **Performance:** 35 SVG pieces, one shared bitmap. Drag only changes `left` / `top` of one element. Checked smooth in desktop Chrome. Check on a mid-range Android.
- **Tests (`present.test.ts` style):** `cutGrid` (never below 44 px at the six sizes in section 5.3), `makeCut` (the same seed gives the same cut), and edge reciprocity (piece A's right edge equals piece B's left edge reversed).

## 12. Test checklist

At 360 × 740, 390 × 844, 430 × 932, 390 × 664, 375 × 548 and 360 × 600, plus a real iPhone and Android. Each line is pass or fail.

1. Without a jigsaw photo, the present opens exactly as before (F7 checklist 1 to 7).
2. With one: after the wiggle the lid stays shut, the lock pops on, and the "One more thing…" card rises with the present on its top edge. Focus is on the title. Scrim taps and Escape do nothing.
3. "Solve the puzzle": the pieces tumble from the box into the tray, the HUD shows Peek, "0 / N" and music, and the hint toast shows.
4. Swiping the tray sideways scrolls it without lifting a piece. Pushing a piece up lifts it. Holding a piece for 350 ms lifts it too.
5. A lifted piece sits fully above the finger. Dropped on its own slot, it snaps. Dropped anywhere else, including the wrong slot, it glides back to its tray cell. No piece is ever left loose.
6. Peek shows the whole photo, and turns off on the next tap or lift. Easy mode shows the faint ghost.
7. The smallest piece is at least 44 px on the board on every size (`__jig.grid.bodyW/bodyH` in the preview).
8. The last piece: outlines fade with no visible seams, the glint and sparkles play, the counter says "Solved!", the tray leaves. After about 1.4 s the photo folds into the present, the lock pops off, and the F7 reveal continues from the lid.
9. "Back to the room", then reopen: no jigsaw. "Play again", then tidy up again: the jigsaw comes back with a different cut, and "Solve it for me" shows at once.
10. "Solve it for me" shows after 2 minutes (preview: `&help=5`) and finishes the puzzle.
11. Keyboard: Tab to a tray piece, then Enter, places it, and focus moves to the next piece. The puzzle can be finished with the keyboard alone.
12. Rotating mid-drag: the turn note shows and the piece goes back to the tray. Rotating back keeps the placed pieces.
13. A broken jigsaw photo: the "got lost in the post" note, then the present opens. It is never stuck.
14. Reduced motion: no spill, glint or sparkles. The puzzle card has no present above it. Solved hands over through a fade.

## 13. Open questions for Florian

1. **Default difficulty.** Normal (about 35 pieces, 3 to 4 minutes) roughly doubles the play time of the whole card. Would easy (12 pieces, about 1 minute) be a better default, with normal for the puzzle lovers?
2. **"Solve it for me" timing.** 2 minutes, or sooner (60 s)?
3. **Keep the solved photo?** It could be a second, small photo in the reveal card, or reachable from the room afterwards. Currently it is only seen at the solve.
4. **Same photo as the present?** The jigsaw photo can also be a hint ("a picture of the gift"). The design works either way.
