# F4 test report: room scene and drag-and-snap

- Issue: [#8](https://github.com/serneelsflorian/christmas-game/issues/8), PR [#19](https://github.com/serneelsflorian/christmas-game/pull/19)
- Tested build: branch `feature/f4-room-drag` at `ba65087`
- Date: 2026-12-21, 16:00 CET
- Environment: `npm run build && npx vite preview`, headless Chromium (Playwright) emulating iPhone 13 (390x844 portrait, touch, mobile). Drags use real touch events (CDP `Input.dispatchTouchEvent`), so the game gets `pointerType: touch` with the finger lift. Script: [f4test.cjs](f4test.cjs)
- Result: **PASS** (Chromium). **WebKit not run**, see notes.

## Pass criteria

| # | Criterion | Result |
|---|-----------|--------|
| 1 | All 12 items from `design/targets.json` can be dragged | Pass: 12 in JSON, 12 in DOM, all 11 regular items dragged and placed, then the present |
| 2 | Correct drop snaps in | Pass: each item ends on its target centre (within 3 px), state `placed` |
| 3 | Wrong drop glides back | Pass: cocoa mug dropped on a tree bauble spot animates back (189 px away 150 ms after release) and ends exactly on its start (0 px) |
| 4 | No scroll or zoom while dragging | Pass: scrollX/Y 0 and visualViewport scale 1 before, during and after a drag. Backed by `touch-action: none`, `overscroll-behavior: none` and a non-passive `touchmove` preventDefault |
| 5 | Present locked until the other 11 are placed | Pass: dragging it at start leaves it `locked`, counter stays `0 / 12`; it turns `loose` right after the 11th item |
| 6 | Counter reads "n / 12" including the present | Pass: `0 / 12` → `1 / 12` … `11 / 12`, then "All tidy!" (screen reader text "All tidy! 12 of 12 tidied") |
| 7 | "Tap to open" fires the reveal placeholder | Pass: tapping the bubble shows the "You tidied it all / Your present" card |
| 8 | Fredoka self-hosted, no Google Fonts | Pass: weights 400/500/600 loaded from local `fredoka-latin-*.woff2`; zero requests to Google Fonts or any other host |
| 9 | No console errors | Pass: no console errors, page errors or failed requests |

Full per-step output: [results.json](results.json)

## Screenshots (390x844 @2x)

![Start](01-start.png)
![Dragging the mug over the tree (wrong group)](02-dragging-mug-over-tree.png)
![Six items placed](03-half-placed.png)
![Present unlocked at 11 / 12](04-present-unlocked.png)
![All tidy](05-all-tidy.png)
![Reveal placeholder](06-reveal-placeholder.png)

## Notes

- **WebKit / iPhone still untested.** This container only has Chromium, and installing other Playwright browsers isn't allowed here. Safari behaves differently on touch (gesture events, pinch zoom ignoring `user-scalable`, rubber-band scroll), so a check on a real iPhone, or a WebKit run on a machine that has it, is still needed before printing.
- Not run in Florian's Chrome: the preview only runs locally. Rerun in Chrome once it's deployed.
- Mouse drag wasn't part of the criteria and wasn't tested.
