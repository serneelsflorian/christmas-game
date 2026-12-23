# F14: photo jigsaw (issue #29)

Status: design for review, branch `design/f14-jigsaw`. Builds on the F3 style guide (`docs/design/style-guide.md`) and the F7 reveal (`docs/design/reveal.md`). Original look: the same hand-drawn F3 frame, tokens and HUD. It copies no existing game.

Open `design/jigsaw-preview.html` for the gallery. `design/jigsaw-preview.html#play` is the **live reference** at your phone's size. Variants: `#play?mode=easy`, `&photo=landscape|square|tall|wide|tiny|fail|slow`, `&seed=7` (a fixed cut), `&help=5` ("Solve it for me" after 5 s), `&solvedBefore=1`, `&state=intro|start|mid|drag|peek|help|solved|present` (frozen frames), `&safe=47,34` (simulated safe areas). Rebuild it with `node design/build-jigsaw-preview.mjs`.

Reference code, ready to port:

| File | What |
|---|---|
| `design/jigsaw/jigsaw.js` | Engine: `cutGrid()`, `makeCut()`, `piecePath()`, `jigsawLayout()`, `prepareBitmap()` (the one shared, board-sized bitmap), `createJigsaw()` (tray, drag and snap, peek, counter, solve, "Solve it for me", keyboard, focus trap). About 600 lines, no dependencies. The game already has its own engine (PR 32): section 14 maps this design onto it. |
| `design/jigsaw/jigsaw.css` | All jigsaw CSS. It uses the F3 `.hud`, `.icon-btn`, `.counter` and `.toast` classes unchanged. |
| `design/jigsaw/preview-page.js` | The flow around it: the puzzle card, pieces spilling into the tray, the hand-over to the F7 opening. Use it as the timing reference. |
| `design/assets/ui/icon-peek.svg`, `icon-piece.svg` | Peek button icon and the counter icon |
| `design/tokens.css` | New F14 block (`--c-jig-*`, `--jig-*`, `--dur-jig-*`, `--dur-peek`) and their reduced-motion values |

## 1. What the player sees

1. They tidy the room and tap the present, as today (F5, F7).
2. The F7 opening starts as usual: the present flies to the middle and wiggles. Then, instead of the lid popping, **the lid clunks shut and a lock pops onto the box**. The present slides up onto a card: "One more thing…". The card says the present is locked with a puzzle, and has one button, "Solve the puzzle".
3. The pieces tumble out of the box into a tray at the bottom. The board above shows the empty photo frame with faint piece outlines.
4. They drag pieces onto the board. A piece snaps into its own spot when it is dropped close enough. Otherwise it glides back to the tray. A "Peek" button shows the whole photo.
5. When the last piece lands, the outlines fade, light sweeps over the photo and the counter says "Solved!". The puzzle folds back into the present, the lock pops off, and the F7 reveal goes on from the lid popping.
6. If the recipient has no jigsaw photo, nothing changes: the present opens straight away, as today.

Why the surprise: the "Tap to open" bubble stays as it is, so the puzzle is a twist at the end. It is not hidden, though: when a recipient has a jigsaw, the start card says "Takes about 5 minutes." instead of "about 3" (style guide 14.3), so the extra time is announced honestly. The lock reuses the F3 lock badge, which already means "not yet" in this game.

## 2. Data

One optional field per recipient, next to F7's `photo`:

| Field | Type | Notes |
|---|---|---|
| `jigsaw` | object, optional | Absent or `null`: skip the jigsaw. |
| `jigsaw.src` | string | Blob URL made after decryption, like `photo.src`. |
| `jigsaw.width`, `jigsaw.height` | number | Natural pixels after the EXIF rotation. |
| `jigsaw.difficulty` | `'normal'` or `'easy'` | Set by Florian in the admin. Default `'normal'`. |

**Admin upload (F1):** accept any image. Apply the EXIF orientation first, because phone photos often store "rotate 90°" in EXIF. Then strip EXIF, resize to a long side of at most 1600 px, and save as JPEG quality .82 (about 250 to 400 KB). Show a preview with the crop the game will use (section 5.2), and a select "Puzzle: off / normal (16 to 35 pieces, by phone) / easy (12 pieces)".

**Loading:** fetch and decrypt it with the present, when the level starts (F6), never on the tap. Then call `prepareBitmap(photo, innerWidth, innerHeight, safe)` once, in the background: it decodes the photo, crops it to the clamped ratio (section 5.2) and draws it onto a canvas at the board's CSS size × `min(devicePixelRatio, 2)`, and returns that canvas's one blob URL. Every piece (SVG `<clipPath>` + `<image>`), the easy ghost and the seamless photo use that URL, so 35 pieces share one small decoded bitmap (about 620 × 830 px on a 2× phone) instead of a 1600 px photo. Pass its result to `createJigsaw` as `photo`. Revoke the URL in `destroy()`.

## 3. Flow and timings

All times are in ms. Tokens are in `design/tokens.css`. The F7 sequence is unchanged up to its gate (tap 0, fly 90 to 570, wiggle 570 to 1170, gate at 1170).

### 3.1 At the F7 gate

At the gate, check the cases in order:

1. **The present has a jigsaw, it is not solved in this session, and its bitmap is ready** (`prepareBitmap` has resolved): go to the jigsaw branch, at time J = 1170.
2. **The jigsaw bitmap failed, or is not ready yet:** skip the jigsaw **silently** and go on with F7 as if there were none. No message, no extra wait. **The present is never held for the jigsaw image.** (The player never knew about the puzzle, so there is nothing to explain. Log it in dev builds.)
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
| S + 420 + n × 18 | **Spill.** Each tray piece that is on screen (n counts them, about 4 to 15) flies from the board centre to its tray cell, starting turned ±20 to 80°. The flight runs in the full-screen drag layer **above the tray** (`flyIn()`), so the tray never clips it; the piece moves into its cell when it lands. Pieces off screen just wait in the tray. | `--dur-jig-spill` 360 `--ease-out`, opacity 0 → 1 over the first 20 %. Stagger `--dur-jig-stagger` 18. |
| S + 420 to 620 | Jigsaw HUD fades in | 200 |
| S + 420 | Pieces that have landed can be grabbed (a piece in flight is not in its cell yet). | |
| end of spill (about S + 1070) | Hint toast "Drag the pieces into the frame." for 4 s, in the tray-edge pill slot (section 4). One line. It hides on the first grab. *(F18: on the first jigsaw per device and mode the coach and the edge-slot glow show instead; `docs/design/guide.md` section 3.2.)* | F3 toast, 36 px pill |

Focus goes to the first tray piece at the end of the spill (`focus({ preventScroll: true })`).

### 3.4 Solved (Z = pointerup of the last piece)

| t | What | Motion |
|---|---|---|
| Z + 0 to 200 | The last piece glides into its slot, as any correct drop (section 6.3) | |
| Z + 200 | The counter changes to the check icon + "Solved!", with a gold-light fill. It bumps once. Live text: "Puzzle solved! Your present is opening." **Focus moves to the counter** (`tabindex="-1"`). The Peek button fades out (200). "Solve it for me" hides. | F5 "All tidy!" look |
| Z + 200 to 600 | **Seamless.** Every piece outline and the dashed slot outlines (`.jig-slots`, whose outer half lies outside the photo) fade to 0, and the whole photo (`.jig-full`, one `<img>`) fades in on top, so no hairline seams or dashed frame are left. | `--dur-jig-seam` 400 `--ease-in-out` |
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
| H + 620 | **F7's gate again.** Focus goes to F7's card as F7 already does. If the present is ready, P = H + 620 and F7 runs from its step 4 (lid pops, burst, confetti, the card rises at P + 300, interactive at P + 1000). If not, F7's loading state, with its timers counted from H + 620 instead of the tap. | |

From the last snap to a readable reveal card is about 3.2 s. The jigsaw layer is removed (not just hidden) at H + 620.

### 3.6 Reduced motion (`prefers-reduced-motion: reduce`)

F7 has no stage present in reduced motion, so the jigsaw branch has none either.

1. **Gate:** the scrim is already in (F7 reduced step 1). The puzzle card fades in (200 ms) with **no present above it**. Card padding-top is 32 (not 60). It is interactive at +200 ms.
2. **"Solve the puzzle":** the card goes at once. The jigsaw layer fades in (200 ms) with every piece already in the tray. The hint toast shows at once.
3. **Play:** lift scale 1.02, no lift move animation. Snap is a 120 ms linear glide. A wrong drop glides back in 160 ms with no wobble. No spill, no counter bump, no glint, no sparkles, no "now playing" sway.
4. **Solved:** outlines fade and the seamless photo fades in over 300 ms. The counter shows "Solved!". The tray goes at once. Hold until Z + 1300.
5. **Hand-over:** the jigsaw layer fades out (200 ms). Then F7 reduced step 2: the card and the static rays fade in (200 ms), and it is interactive 200 ms later.

## 4. Layout (CSS px)

The jigsaw is one full-screen layer above the room and under the landscape note: z-index 6, like `.reveal`. It is `role="dialog"`, `aria-modal="true"`, `aria-label` "Puzzle", with a focus trap. The room, the room HUD and the bubble are `inert` behind it.

```
┌──────────────── W ────────────────┐
│ safe-top                          │
│ [🖼]     [🧩 17 / 35 ▬▬]      [♪]  │  jigsaw HUD: F3 .hud, 12 below safe-top, 48 tall
│  ┌─────────────────────────────┐  │  board area: top safe-top + 72, sides 16, bottom tray top − 24
│  │ cream mat 6 + 2 px ink      │  │  board = photo ratio, contained in the area and centred
│  │   photo board, slots        │  │
│  └─────────────────────────────┘  │
│╭──────( Drag the pieces… )───────╮│  tray-edge pill (hint, then "Solve it for me"): 36 tall, centred on the tray's top edge
││ [▢][▢][▢][▢ →                   ││  tray: cream sheet, 2 px ink top, radius 20 20 0 0; padding 18 top / 8 bottom, 20 left / 12 right
││ [▢][▢][▢][▢ →                   ││  cells clamp(88, (W − 20) / 3.55 − 4, 104), gap 4; 1 to 3 rows; sideways scroll
│╰ safe-bottom ─────────────────────╯│
└────────────────────────────────────┘
```

- **HUD:** the F3 `.hud`, unchanged. Left: the Peek icon button (`icon-peek`). Centre: the counter pill, with `icon-piece` and "**n** / total" (the count in berry) plus the progress track *(F18: plus the help chip on its right end, guide.md 2.1)*. Right: the music toggle (F15, style guide section 14), in the same spot as in the room. The room HUD's restart button is not shown during the jigsaw.
- **Board area:** x = safe-left + 16 to W − safe-right − 16. y = safe-top + 72 (12 below the HUD row) to tray top − 24.
- **Board:** the frame is cream with a 2 px ink border, radius `--r-md` 12, `--shadow-card`, and padding `--jig-mat` 6. Inside sits the photo board at the cropped photo ratio, contained in (area − 16 px) and centred in the area. Board background `--c-jig-board` (oat-deep). On it: every slot outline (the real piece shapes, ink at 24 %, 1.5 px, dash 4 / 4, non-scaling). In easy mode, also a ghost of the photo at `--jig-ghost-opacity` .3.
- **Tray cell:** fluid, `clamp(88, (W − 20) / 3.55 − 4, 104)` px, so about 3.5 columns show and the cut-off next column says "this scrolls". The right edge also fades (36 px) while there is more to scroll, the left edge (28 px) once scrolled. The fades are two gradient overlay elements, not a mask.
- **Tray rows:** 1, 2 or 3. The engine lays the board out for each row count, with the fluid cell and with the 88 px minimum cell, and keeps **the most rows whose board is still within 10 % of the biggest board** (then the bigger cell). So a landscape photo, which leaves height free, gets 3 rows, and a short Safari screen gets 1 row and a bigger board. `trayH = 2 + 18 + rows × cell + (rows − 1) × 4 + 8 + safe-bottom`. **Rows and cell are locked when the jigsaw opens**, with the grid: a resize (Safari toolbars) only rescales the board.
- **Tray padding:** 18 on top (the lower half of the pill sits there), 8 + safe-bottom below, **20 on the left** (a swipe that starts on the tray stays clear of the iOS back-swipe edge), 12 on the right.
- **The tray-edge pill:** the hint toast and "Solve it for me" share one slot: a 36 px pill centred on the tray's top edge. Its upper half sits in the 24 px gap above the tray, its lower half in the tray's 18 px top padding, so it **never covers the board or a piece**. Only one shows at a time: "Solve it for me" waits until the hint has gone, and a toast (hint, "♪ Now playing") hides it for as long as the toast shows. Both hide while a piece is lifted. *(F18: once "Solve it for me" is due it wins the slot over the guide's tip texts, which show 3 s only; `docs/design/guide.md` 3.2.)* The toast is one line (`white-space: nowrap`, ellipsis as a last resort).

Measured (normal mode; rows × cell · board · tray scale):

| Screen | 3:4 portrait | 4:3 landscape | 1:1 | 9:16 | 8:3 |
|---|---|---|---|---|---|
| 360 × 740 | 2 × 92 · board 309×412 · tray 1 | 3 × 92 · board 312×234 · tray 1 | 3 × 92 · board 312×312 · tray 1 | 1 × 92 · board 285×508 · tray 0.93 | 3 × 92 · board 312×208 · tray 1 |
| 390 × 844, safe 47 / 34 | 2 × 88 · board 332×443 · tray 0.91 | 3 × 100 · board 342×257 · tray 1 | 3 × 88 · board 342×342 · tray 1 | 1 × 100 · board 294×523 · tray 0.98 | 3 × 100 · board 342×228 · tray 1 |
| 430 × 932, safe 59 / 34 | 2 × 104 · board 365×487 · tray 0.98 | 3 × 104 · board 382×287 · tray 1 | 3 × 104 · board 379×379 · tray 1 | 1 × 104 · board 334×595 · tray 0.89 | 3 × 104 · board 382×255 · tray 1 |
| 390 × 664 (Safari) | 1 × 100 · board 318×424 · tray 1 | 3 × 88 · board 336×252 · tray 0.99 | 2 × 88 · board 342×342 · tray 1 | 1 × 100 · board 238×424 · tray 1 | 3 × 88 · board 342×228 · tray 1 |
| 375 × 548 (SE, Safari) | 1 × 96 · board 234×312 · tray 1 | 1 × 96 · board 327×245 · tray 1 | 1 × 96 · board 312×312 · tray 1 | 1 × 96 · board 175×312 · tray 1 | 2 × 96 · board 318×212 · tray 1 |
| 360 × 600 | 1 × 92 · board 276×368 · tray 1 | 2 × 92 · board 312×234 · tray 1 | 1 × 92 · board 312×312 · tray 1 | 1 × 92 · board 207×368 · tray 1 | 2 × 92 · board 312×208 · tray 1 |

Where the 88 px minimum cell wins (390 × 844 portrait, 390 × 664 landscape), exactly 4 columns show; the right fade is then the scroll cue. Everywhere else about 3.5 to 3.8 columns show.

**Why a bottom tray that scrolls sideways** (and not pieces scattered around the board or a pile):

- On a portrait phone the board takes the full width, so there is no room around it for scattered pieces. A pile hides most pieces under others, and fishing them out is fiddly with a thumb.
- Pieces sit in a fixed grid of cells, so each one is a clear, separate target, never overlapping.
- The thumb rests at the bottom. You grab a piece low and push it up onto the board, which is the natural direction.
- It is the same thing as the F3 room, where loose things sit on the floor at the bottom and targets are higher up.
- **Gesture:** pieces are `touch-action: none`, so the browser never takes a gesture away mid-drag. A press on a piece that moves mostly sideways scrolls the tray, run by the engine itself, with a light fling (velocity × 0.95 per frame). A move more than 25° from horizontal, or 8 px up, lifts the piece. Holding a piece for 350 ms also lifts it, and the lifted piece can then go any way, sideways too (section 6.1). A swipe on the tray background (gaps, holes, padding) is the browser's own `pan-x`. Mouse: the same as touch.

**Tray order:** edge pieces first (shuffled), then the inner pieces (shuffled). That is the classic way to start a jigsaw, so it needs no filter button. The hint toast says it: "Edges first".

**Piece size in the tray:** pieces show at board size, scaled down only if the body plus one tab on each side (0.25 S × 1.08 per side) is larger than the cell + its 4 px gap: `trayScale = min(1, (cell + 4) / (max(bodyW, bodyH) + 2 × tab))`. Tabs may reach 2 px into the gap. Measured, normal pieces show at **0.89 to 1** of their board size (table above). Easy pieces are bigger than a cell, so they show at about **0.55 to 0.85** and grow to full size when lifted (140 ms); that is accepted, because easy pieces are big on the board anyway. Pieces are **not enlarged** in the tray: the tray is the scarcer space, and a piece that is the same size as its slot is easier to compare.

## 5. Pieces: count, grid, crop

### 5.1 Grid formula

Inputs: the board size on this phone (`boardW × boardH`, CSS px, from section 4), the target count `N`, and a minimum body of **44 px** (`--jig-min-body`, the F3 touch minimum).

**Target count:** easy is always 12. Normal scales with the board, aiming at bodies of about **58 px**: `N = clamp(round(boardW × boardH / 58²), 16, 35)`. A big portrait board gets 35, a landscape board on a 360 px phone about 20, so pieces never sit at the 44 px floor.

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
| 360 × 740 | normal | 5×7=35 · 62×59 | 5×4=20 · 62×59 | 5×6=30 · 62×52 | 5×7=35 · 57×73 | 5×4=20 · 62×52 |
| 360 × 740 | easy | 3×4=12 · 103×103 | 4×3=12 · 78×78 | | | |
| 390 × 844 | normal | 5×7=35 · 66×63 | 6×4=24 · 57×64 | 6×6=36 · 57×57 | 5×7=35 · 59×75 | 6×4=24 · 57×57 |
| 390 × 844 | easy | 3×4=12 · 111×111 | 4×3=12 · 86×86 | | | |
| 430 × 932 | normal | 5×7=35 · 73×70 | 7×5=35 · 55×57 | 6×6=36 · 63×63 | 5×7=35 · 67×85 | 7×4=28 · 55×64 |
| 390 × 664 | normal | 5×7=35 · 64×61 | 6×4=24 · 56×63 | 6×6=36 · 57×57 | 4×7=28 · 60×61 | 6×4=24 · 57×57 |
| 375 × 548 | normal | 4×5=20 · 59×62 | 6×4=24 · 55×61 | 5×6=30 · 62×52 | 3×5=15 · 58×62 | 5×4=20 · 64×53 |
| 375 × 548 | easy | 3×4=12 · 78×78 | 4×3=12 · 82×82 | | | |
| 360 × 600 | normal | 5×6=30 · 55×61 | 5×4=20 · 62×59 | 5×6=30 · 62×52 | 4×6=24 · 52×61 | 5×4=20 · 62×52 |

The smallest bodies are now about 52 × 52 px (1:1 and 9:16 at 360 wide); before this round a 4:3 photo at 360 got 35 pieces of 45 × 47. **Time:** 35 pieces with slot outlines and snapping is about 3 to 4 minutes, 20 pieces about 2, 12 pieces about 1. With the tidy-up (about 3 minutes, 24 items, F12) the whole card is about 5 to 7 minutes, which is why the start card says "about 5 minutes" when there is a jigsaw. "Solve it for me" shows at 60 s.

**Verified by script** (Playwright, DPR 1, real touch through CDP `Input.dispatchTouchEvent`, `hasTouch` + `isMobile`): the full live flow (puzzle card, spill, every piece dragged by touch, solve, hand-over, lid pops) completes at 360 × 740 (5×7), 375 × 548 (9:16, 3×5) and 390 × 664 (4:3, 6×4), with no console errors and no `pointercancel`. At all five test sizes: a 40° push, a 30° push and a 350 ms hold followed by a 60 px sideways pull all lift and stay lifted; a 10° swipe on a piece scrolls the tray (160 px, then 75 px of fling) and lifts nothing; a swipe on the tray background scrolls natively. A wrong drop flies back above the tray (in the drag layer) and lands in its cell.

## 6. Interactions

### 6.1 Pick up

- `pointerdown` on a tray piece starts a gesture. Pieces are `touch-action: none`, so the browser never cancels it. Once it has moved more than 8 px: if it has gone **more than 8 px up, or more than 25° from horizontal** (`|dy| > 0.47 |dx|`), it is a **lift**. Otherwise it is a **tray scroll, run by the engine** (`scrollLeft` follows the finger, then a light fling: velocity × 0.95 per 16.7 ms, from the last 80 ms of movement). A **350 ms hold** without moving also lifts, and since nothing can cancel it, the piece can then be pulled out sideways. While a gesture is ours, a non-passive `touchmove` listener calls `preventDefault()` (belt and braces for iOS). The jigsaw has `-webkit-touch-callout: none` and `user-select: none`, so the hold never raises the iOS image menu.
- **Lift:** the piece moves to a full-screen drag layer, above the HUD and under the landscape note. There it is positioned with `transform: translate3d()` only (compositor), with `will-change: transform` while held. Its scale goes from `trayScale` to `--lift-scale-jig` 1.06, with shadow `drop-shadow(0 10px 8px rgba(59,42,47,.3))`, 140 ms `--ease-out`. **Finger offset:** the body's bottom edge sits 10 px above the fingertip, so `centre = finger − (0, bodyH × 1.06 / 2 + 10)`. The whole piece stays visible. Its tray cell keeps its empty space.
- Lifting hides the toast and "Solve it for me", and turns Peek off.
- **No rotation.** Pieces always sit upright. Turning pieces needs a second gesture, or taps, on a small screen, and it would double the time of a gift puzzle.
- **Drag:** follows the pointer 1 : 1 (F3). Within 1.6 × the snap radius of its own slot, the board's slot outlines firm up from 24 % to 40 % ink (`.is-near`).

### 6.2 Snap

- **Snap radius:** `max(28, 0.6 × min(cellW, cellH))` CSS px, from the piece's body centre to its slot centre. That is 35 px for normal 3:4 at 360 wide (31 to 42 across the test sizes) and 47 to 73 px for easy. Only the piece's own slot counts, so a bigger radius can never put it in a neighbour's slot. *(F24: it also snaps within 44 px of its slot when no other slot is nearer.)*
- **Only the piece's own slot counts.** Pieces do not join each other off the board (no groups). The board is the frame and every slot is fixed, so groups would add rules and no fun at this size.

### 6.3 Correct drop

- Commit at once (`placed + 1`).
- Glide to the slot (200 ms `--ease-out`), scale 1.06 → .98 → 1 (settle).
- Brightness 1.25 → 1 (280 ms), a small flash of light.
- Its tray cell **stays as a hole**, so no other piece moves. Only when every cell of a column is a hole does the column close, and the columns after it slide left by one column (FLIP, 200 ms `--ease-out`). Nothing ever jumps between rows.
- At +200 the counter number changes and bumps (F3).
- Placed pieces are fixed (`pointer-events: none`), drawn on the board in the placed layer with their outline.

### 6.4 Wrong drop

The piece glides back to its tray cell: 360 ms `--ease-in-out`, scale 1.06 → `trayScale`, with a small 3° wobble at the end. The flight runs in the drag layer, above the tray (so the tray's top edge never cuts it off), and the piece moves into its cell when it lands. **Pieces never stay loose on the board.** On a small board, loose pieces would cover the slots and could get lost under the HUD. Gliding back matches the F3 room.

### 6.5 Peek

- Peek is an icon button in the HUD's left slot (`icon-peek`, `aria-label` "Peek at the photo", `aria-pressed`).
- **Tap toggles.** The whole photo fades in over the board (`--dur-peek` 140), covering placed pieces too. Pressed look: gold-light fill.
- It turns off on the next tap, on any lift, and on solved.
- **Why a toggle and not hold-to-peek:** holding is hard to find on a touch screen and hard for people with less grip. A toggle also works with a keyboard and a screen reader.
- **Easy mode** also shows a faint ghost of the photo on the board all the time (opacity .3).

### 6.6 "Solve it for me"

- A cream pill, 36 px tall with a 44 px tap area, 2 px ink, `--shadow-chip`, label 15 / 20 weight 600. In the tray-edge pill slot (section 4), centred on the tray's top edge, so it never covers the board.
- It shows **60 s after the jigsaw starts** (`--jig-help-after`), or **at once if they solved it before on this device** (section 7), but never while the hint toast shows: then it comes when the toast goes. It pops in (280 ms spring).
- Tap: every remaining piece flies from the tray to its slot, 60 ms apart, each with the normal snap motion. Then the normal solved sequence plays.
- It hides while a piece is lifted, and is removed once solved.
- Why not offer it from the start: the puzzle is part of the gift, and a skip button on screen from second 1 says "this part doesn't matter". After a minute it is a kindness, not an invitation. Keyboard and screen-reader players never need it (section 10).

### 6.7 Piece look

- **Body:** **SVG pieces, not canvas:** the shared bitmap (section 2) clipped by the piece path (`<clipPath>` + `<image>`). The same blob URL for all pieces.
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

1. **The photo fails to load or decode, or is not ready at the gate** (fetch error, decrypt error on the jigsaw blob only, still loading): **skip the jigsaw silently and never block the present.** No message and no wait: F7 goes on from its gate exactly as without a jigsaw. Log it in dev builds. Preview: `#play?photo=fail` and `#play?photo=slow` reach the F7 card in about 1 s, like a present without a jigsaw.
2. **Tiny photo** (short side < 480 px): always the easy grid. Nothing smaller than about 200 px should get past the admin: refuse it there with "This photo is too small for a puzzle".
3. **Huge photo:** the admin resizes to 1600 px. The game draws it to a board-sized canvas anyway (section 2).
4. **Extreme ratio:** clamp and crop, section 5.2.
5. **Very small screen** (board under 2 × 44 px, not seen on phones): the grid falls back to 2 × 2.
6. **Present data not ready at H + 620:** F7's loading state, timers from H + 620.
7. **Tap on the puzzle card button during its entrance:** ignored. It is inert until J + 700.
8. **Two fingers:** only the first pointer drags. Other pointers are ignored until it is released.
9. **Page hidden mid-drag** (`visibilitychange`, or `pointercancel`): the piece glides back to the tray.

## 9. Copy

> F27 (#102): the game is in Dutch. The texts that count are in `src/jigsaw/config.ts` (`JIGSAW_TEXT`); the English below is the design as it was written.

| Key | English | Dutch |
|---|---|---|
| puzzle card title | One more thing… | Nog één ding… |
| puzzle card body | Your present is locked with a puzzle. Put the photo back together to open it. | Je cadeau zit op slot met een puzzel. Leg de foto weer in elkaar om het te openen. |
| puzzle card button | Solve the puzzle | Los de puzzel op |
| hint toast (one line) | Drag the pieces into the frame. | Sleep de stukjes in de lijst. |
| F18 coach, bubble, tips | see `docs/design/guide.md` section 8 (EN) | |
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
| admin: too small | This photo is too small for a puzzle. | Deze foto is te klein voor een puzzel. |

One exclamation per screen at most (F3 copy tone). "Solved!" is the jigsaw's one.

## 10. Accessibility

- **The jigsaw layer** is `role="dialog"`, `aria-modal="true"`, `aria-label` "Puzzle" ("Puzzel", copy key "jigsaw dialog label"), set by `createJigsaw`. Tab and Shift+Tab are trapped inside it. The room, the room HUD and the bubble are `inert` behind it, as in F7.
- **Focus:** at the end of the spill, on the first tray piece. After each keyboard placement, on the next tray piece. On solved, on the counter (`tabindex="-1"`, its live text says "Puzzle solved!"). After the hand-over, on F7's card.
- **The puzzle can be finished without dragging.** Every tray piece is a focusable `role="button"` with a label ("Piece 3 of 35, edge. Press Enter to place it."). **Enter or Space places it**: it glides to its slot with the normal snap. Focus then moves to the next tray piece. Keyboard, switch-access and screen-reader players can all finish it this way, step by step, and still see the photo come together. Placed pieces leave the tab order.
- **Tab order** (DOM order): Peek, **Help** (F18 help chip, `docs/design/guide.md` 2.1), music toggle, the tray pieces, "Solve it for me" (when shown). The focus ring on pieces is a 3 px gold-deep outline 2 px out, radius 8. On buttons it is `--focus-ring`.
- **Counter:** `role="status"` (polite), with the live text from section 9, updated on each placement and on solved.
- **"Solve it for me"** after 60 s, for anyone who finds dragging hard.
- **Touch targets:** piece bodies ≥ 44 px on the board (section 5, in practice ≥ 52). Tray cells are 88 to 104 px. Every button is ≥ 44 px.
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
- **DOM:** the board (`.jig-board`) holds the slots SVG, the placed layer, the seamless `<img class="jig-full">` and the glint. The tray (`.jig-tray-scroll`) holds the cells, each with one `.piece` (or a hole), plus two fade overlays. A full-screen `.jig-drag` layer holds the lifted piece and every flight (spill, wrong drop). Pieces move between these three containers. Use window `pointermove` / `pointerup` listeners added on `pointerdown`, not pointer capture, because reparenting a captured element drops the capture.
- **Animations:** WAAPI on the individual `translate`, `scale` and `rotate` properties, so they never fight the layout. A tray piece is centred with `left` / `top` math, not `translate`.
- **Clip-path ids** must be unique per jigsaw instance. The engine prefixes them `jc<instance>-<piece>`.
- **Performance:** 35 SVG pieces, one shared board-sized bitmap (`prepareBitmap`). A held or flying piece moves with `transform: translate3d()` and `will-change: transform` only. The tray fades are gradient overlays, not `mask-image` (which repaints the tray on every scroll frame in WebKit). Check on a mid-range Android.
- **Tests (`present.test.ts` style):** `cutGrid` (never below 44 px at the six sizes in section 5.3), `makeCut` (the same seed gives the same cut), and edge reciprocity (piece A's right edge equals piece B's left edge reversed).

## 12. Test checklist

At 360 × 740, 390 × 844, 430 × 932, 390 × 664, 375 × 548 and 360 × 600, plus a real iPhone and Android. Each line is pass or fail.

1. Without a jigsaw photo, the present opens exactly as before (F7 checklist 1 to 7).
2. With one: after the wiggle the lid stays shut, the lock pops on, and the "One more thing…" card rises with the present on its top edge. Focus is on the title. Scrim taps and Escape do nothing.
3. "Solve the puzzle": the pieces tumble from the box into the tray, the HUD shows Peek, "0 / N" and music, and the hint toast shows.
4. Swiping the tray sideways scrolls it without lifting a piece, also when the swipe starts on a piece. Pushing a piece up, or up and to the side (diagonal), lifts it and it **stays lifted** while it moves sideways. Holding a piece for 350 ms lifts it too, and it can then be pulled out sideways.
5. A lifted piece sits fully above the finger. Dropped on its own slot, it snaps. Dropped anywhere else, including the wrong slot, it glides back to its tray cell. No piece is ever left loose.
6. Peek shows the whole photo, and turns off on the next tap or lift. Easy mode shows the faint ghost.
7. The smallest piece is at least 44 px on the board on every size (`__jig.grid.bodyW/bodyH` in the preview).
8. The last piece: outlines and the dashed slot frame fade with no visible seams, focus is on the counter, the glint and sparkles play, the counter says "Solved!", the tray leaves. After about 1.4 s the photo folds into the present, the lock pops off, and the F7 reveal continues from the lid.
9. "Back to the room", then reopen: no jigsaw. "Play again", then tidy up again: the jigsaw comes back with a different cut, and "Solve it for me" shows at once.
10. "Solve it for me" shows after 60 s (preview: `&help=5`), never while the hint shows, never over the board, and finishes the puzzle.
11. Keyboard: Tab to a tray piece, then Enter, places it, and focus moves to the next piece. The puzzle can be finished with the keyboard alone.
12. Rotating mid-drag: the turn note shows and the piece goes back to the tray. Rotating back keeps the placed pieces.
13. A broken or late jigsaw photo: the present opens straight away, with no message and no wait (`&photo=fail`, `&photo=slow`).
15. Spill and wrong-drop flights are never cut off by the tray's top edge. Placing a piece moves no other tray piece, except a whole empty column closing.
14. Reduced motion: no spill, glint or sparkles. The puzzle card has no present above it. Solved hands over through a fade.

## 13. Open questions for Florian

1. **Default difficulty.** Normal now scales with the phone (16 to 35 pieces, about 2 to 4 minutes) and the start card announces "about 5 minutes". Would easy (12 pieces, about 1 minute) still be a better default for older recipients?
2. ~~"Solve it for me" timing~~: decided, 60 s.
3. **Keep the solved photo?** It could be a second, small photo in the reveal card, or reachable from the room afterwards. Currently it is only seen at the solve.
4. **Same photo as the present?** The jigsaw photo can also be a hint ("a picture of the gift"). The design works either way.

## 14. Values for the built engine (PR 32)

The game already has a jigsaw engine (PR 32, `src/jigsaw/`). It differs from this reference in kind, not only in numbers: it draws everything in one SVG in the room's **390 × 844 design space, contain-fitted to the phone**, scatters the pieces in a free area under the board, lets pieces join each other (groups), and has no tray, HUD, lock card or keyboard placement. This section gives (1) the config and CSS values that bring it as close to the design as its keys allow, (2) what the config cannot express, and (3) answers to its three open points.

### 14.1 `src/jigsaw/config.ts`

| Key | PR 32 | Design value | Why |
|---|---|---|---|
| `JIGSAW_PIECES.normal` | 35 | **20** | The design scales the count with the board (section 5.1: board area / 58², 16 to 35). A fixed count must hold on the smallest phone: at 375 × 548 the 390 × 844 space is shown at 0.65, so 20 pieces on a 3:4 board give bodies of about 46 × 49 px (≥ 44; a 4:3 board gives 46 × 43, at the edge), 35 would give 37 × 35. 20 is also the reviewers' pacing target (about 2 minutes). |
| `JIGSAW_PIECES.easy` | 12 | **12** | Unchanged. |
| `JIGSAW_LAYOUT.top` | 92 | **72** | The design's HUD row (12 + 48 + 12) instead of a title line. Keep 92 if the title stays (14.3). |
| `JIGSAW_LAYOUT.bottom` | 72 | **24** | The button moves out of the bottom strip into the gap between board and tray (14.4), so only a margin is left. |
| `JIGSAW_LAYOUT.side` | 20 | **16** | Section 4 side margin (in design units, about the same in px). |
| `JIGSAW_LAYOUT.boardMaxHeight` | 380 | **380** | Unchanged: lower would push 20 pieces under 44 px at 375 × 548. With the new `top`, `gap` and `bottom` the scatter area grows from 350 × 280 to 358 × 324 (3:4 board 285 × 380), about 1.1 × the board's area instead of 0.9 × (14.5). |
| `JIGSAW_LAYOUT.gap` | 20 | **44** | Room for the 36 px pill between board and tray (14.4), 4 px clear each side. |
| `JIGSAW_LAYOUT.minAspect` / `maxAspect` | 0.6 / 1.6 | **0.5625 / 1.5** | Section 5.2 (9:16 … 3:2). |
| `JIGSAW_SHAPE.tab` | 0.1 | **0.08** | Its tab reaches `(3 × tab + jitter) × edge`, 0.34 of the edge at 0.1. 0.08 gives 0.28, the design's tab (0.25 S × 1.08). |
| `JIGSAW_SHAPE.jitter` | 0.04 | 0.04 | Unchanged. |
| `JIGSAW_SHAPE.maxPieceAspect` | 1.4 | **1.33** | Section 5.1 (cell ratio 0.75 … 1.33). |
| `JIGSAW_PLAY.snap` | 0.3 | **0.6** | Section 6.2: 0.6 × the shorter cell side. (The 28 px floor is not expressible; at 20 pieces it is never reached.) Joining neighbours with the same radius is fine: only true neighbours join. |
| `JIGSAW_PLAY.solvedHoldMs` | 1100 | **1400** | `--jig-hold`: time to see the whole photo. |
| `JIGSAW_PLAY.loadWaitMs` | 6000 | **0** | Section 8.1: never hold the present for the jigsaw. Not ready at the tap means skip silently (a photo already loaded still wins the race, its promise settles before a 0 ms timer). |
| `JIGSAW_PLAY.imageMaxPx` | 1400 | **1000** | The board's long side is at most 380 units, ≈ 840 px at 2× on a 430 px phone; 1000 leaves margin and halves the decoded bitmap. |

`JIGSAW_TEXT` (EN; the NL strings are for the language switch, if the game has one):

| Key | EN | NL |
|---|---|---|
| `title` | Put the photo back together to open your present. | Leg de foto weer in elkaar om je cadeau te openen. |
| `dialog` | Puzzle | Puzzel |
| `skip` | Solve it for me | Los hem voor me op |
| `loading` | (not used with `loadWaitMs: 0`; remove the note) | |
| `solved` | Solved! | Opgelost! |
| `progress(n, t)` | {n} of {t} pieces placed | {n} van {t} stukjes gelegd |
| new: hint (4 s at the start, if a toast is added) | Drag the pieces into the frame. | Sleep de stukjes in de lijst. |

### 14.2 CSS, against PR 32's selectors

```css
.jigsaw { -webkit-touch-callout: none; user-select: none; -webkit-user-select: none; }
.jigsaw-scrim { background: var(--c-jig-scrim); }               /* the dark scrim with the 5 snow dots of .jig */
.jigsaw-board {                                                    /* the empty board: oat-deep, no dashes on the rect */
  fill: var(--c-jig-board); stroke: var(--c-ink); stroke-width: 2; stroke-dasharray: none;
}
.jigsaw-hint { opacity: 0; }                                       /* normal: no ghost. Easy: 0.3 (needs a class, 14.5) */
.jigsaw-piece {
  stroke: var(--c-ink); stroke-width: var(--jig-outline); stroke-linejoin: round;
  filter: drop-shadow(0 2px 0 rgba(59, 42, 47, 0.18));             /* F3 item at rest */
}
.jigsaw-piece.is-dragging {
  stroke: var(--c-ink); stroke-width: var(--jig-outline);          /* no gold outline: the shadow says "lifted" */
  filter: drop-shadow(0 10px 8px rgba(59, 42, 47, 0.3));
}
.jigsaw-piece.is-placed { stroke: var(--c-ink); filter: none; }    /* outlines stay until solved */
.jigsaw.is-solved .jigsaw-hint { transition-duration: var(--dur-jig-seam); }
.jigsaw.is-solved .jigsaw-piece { transition-duration: var(--dur-snap), var(--dur-jig-seam); }
.jigsaw-title { color: var(--c-cream); }                           /* on the dark scrim; drop it if a HUD replaces it */
.jigsaw-skip {                                                     /* the tray-edge pill (14.4) */
  top: auto; bottom: auto; height: var(--bubble-height); padding: 0 var(--s-4);
  border: 2px solid var(--c-ink); border-radius: var(--r-pill); background: var(--c-cream); box-shadow: var(--shadow-chip);
  font-size: var(--fs-label); line-height: var(--lh-label); font-weight: var(--fw-semibold); color: var(--c-ink);
}
```

The board frame (cream 6 px mat inside a 2 px ink border, radius 12, `--shadow-card`) needs a second rect (or a div behind the SVG) at the board rect grown by 8: not expressible on `.jigsaw-board` alone.

### 14.3 Behaviour the config cannot express

In order of how much they matter to the player:

1. **The tray.** A scrolling bottom tray with fixed cells, edge pieces first, holes instead of reflow (sections 4, 6.3). Scattering can only shrink overlap, not remove it: the pieces' total area (body + tabs) is about 1.4 × the board's, so a portrait phone never has room to lay them all out. Port `jigsawLayout`, the tray part of `createJigsaw` and its CSS.
2. **Layout per phone.** The 390 × 844 contain-fit shrinks everything to 0.65 on a 375 × 548 Safari screen and leaves bands on tall phones. The design lays out in CSS px per viewport (section 4), picks tray rows, and scales the piece count with the board (section 5.1). That is why 14.1 has to settle on one count of 20.
3. **Gestures.** `touch-action: none` on the SVG already avoids the `pointercancel` bug. With a tray it needs the lift / scroll decision of section 6.1.
4. **Keyboard and screen reader.** Enter places the focused piece (section 10); PR 32's SVG is `aria-hidden`. Until that is ported, the button of 14.4 is the keyboard path.
5. **The lock card, the spill and the hand-over** (sections 3.2, 3.3, 3.5), the HUD with Peek, counter and music (section 4), and the solved glint and sparkles (3.4). PR 32 goes straight from the tap to the board and from solved to the reveal.
6. **Easy mode ghost:** `.jigsaw-hint` has one opacity; easy needs `wrap.dataset.difficulty` (or `.is-easy`) to set 0.3.

### 14.4 Open point: the "Skip the puzzle" button

**Merge it with "Solve it for me": one button, labelled "Solve it for me" ("Los hem voor me op").**

- **What it does:** it **solves** (every loose piece glides to its place, 60 ms apart, then the normal solved sequence and the photo hold), it does not jump straight to the present. The photo is part of the gift, so even a player who gives up sees it whole.
- **When it shows:** for everyone after **60 s** (`--jig-help-after`), or at once if they solved it before on this device (section 7).
- **Keyboard path:** while PR 32's pieces are not keyboard-operable, the button must be reachable at once. Keep it in the DOM from the start, first in the dialog's tab order, as a **skip link**: visually hidden until it has keyboard focus (`:focus-visible` shows it in its slot) or until 60 s. A touch player never sees it before 60 s; a keyboard or switch player gets it on their first Tab. Once Enter-to-place is ported, keep the same behaviour; it costs nothing.
- **Where it sits:** centred in the gap between the board and the tray (`gap` 44 in 14.1), the design's tray-edge pill slot (section 4): never over the board, never over pieces, never at the bottom edge under the thumb. With a real tray, centred on the tray's top edge.
- **Copy:** "Solve it for me" / "Los hem voor me op". No "skip": the word says "this part doesn't matter".

### 14.5 Open point: tray overlap with 35 portrait pieces

Fixed by this round's design, two ways. In the reference engine, there is no pile: the tray scrolls, so 35 pieces never overlap, and the normal count scales with the board, so small boards get fewer, bigger pieces (section 5.3). In PR 32 as it is, 14.1 cuts the overlap down without new code: 20 pieces instead of 35 (bodies about 71 × 76 units on a 3:4 board, fewer and bigger, so fewer pieces to stack) and a scatter area about 1.1 × the board's area instead of 0.9 × (`top` 72, `gap` 44, `bottom` 24). Pieces will still touch now and then in a random scatter; the clean fix is the tray (14.3, item 1).

### 14.6 Open point: copy

Final strings are in 14.1 (`JIGSAW_TEXT`) and section 9. Changed from PR 32: the title is one sentence that matches the lock card ("Put the photo back together…"); the dialog label is "Puzzle"; "Skip the puzzle" becomes "Solve it for me"; "Well done!" becomes "Solved!" (the jigsaw's one exclamation, matching F5's "All tidy!"); progress says "placed", as the counter's live text; the loading note goes, because the jigsaw never waits.
