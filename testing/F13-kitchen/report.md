# F13 scene 2, the christmas kitchen: test report

- **Feature:** F13 kitchen (issue #28), PR #38, head **1e9bda3** (on current main, F12 and F15 included)
- **Spec:** docs/design/scenes/kitchen.md, docs/design/difficulty.md
- **Date:** 22 Dec 2026
- **Tester:** tester thread (Claude), Playwright Chromium, iPhone 13 profile, touch through CDP. No WebKit.
- **Build:** `VITE_BASE=/play/ npm run build` OK, unit tests 150/150. `check-layout.mjs kitchen` reports no failures, only notes.
- **Verdict: PASS.** All 32 kitchen checks pass, and the 27 regression checks pass too.

## Results

| # | Check | Result |
|---|---|---|
| 1a | Admin picker: "Living room" and "Christmas kitchen", each with a thumbnail. Both are 64 px wide; the kitchen's is shorter (cropped), as the spec says | PASS |
| 1b | Picking the kitchen in the admin saves it (`/play/api/level` returns scene "kitchen"). The token stays the same, and switching back works | PASS |
| 1c | Kitchen links (normal Koen, easy Kat) open the kitchen. Existing recipients stay in the living room: Anna and Carl, and Dora, whose scene id is unknown | PASS |
| 2a | Normal: 24 items (0 / 24), 4 decoys, 5 partly hidden starts (3 on the back layer behind the chair seat and the tablecloth, 2 under another item), the front layer drawn, no ghosts, the opening toast | PASS |
| 2b | Key matching in every look-alike group: the cinnamon jar on the ginger slot, the spoon on the whisk hook and the small bowl on the large mat all glide back with the shake | PASS |
| 2c | A decoy on a spot glides back with the basket toast. The mitts in the crate glide back. The paper crown in the crate is placed on the back layer and counts | PASS |
| 2d | Normal tidied by touch at 390x844 to the reveal: 0 pointercancel, no console errors | PASS |
| 2e | Copy: "The cookies are baked, but the kitchen is a mess. … waiting on the table." Caption "Takes about 3 minutes." | PASS |
| 2f | Normal with a jigsaw (Kira): tidy 24 by touch, then the puzzle card, the jigsaw and the reveal. Caption "Takes about 5 minutes." | PASS |
| 3a | Easy: the 8 items (cinnamon jar, large bowl, star cutter, spoon, mitts, rolling pin, tray, present) with 8 ghosts, no decoys, and 12 decor | PASS |
| 3b | Easy snap radii (spot ± offset): jar 32 (normal 24), mitts 40 (normal 32), rolling pin 36. At r − 4 it snaps, at r + 6 it glides back | PASS |
| 3c | Easy tidied by touch to the reveal. Caption "Takes about a minute." | PASS |
| 4 | Toasts at 390x844, 360x740 and 390x664: the opening toast (normal and easy) and the basket toast cover no start, ghost or decor, and sit 8 px under the HUD | PASS (9) |
| 5 | At 360x740, 375x667, 390x844, 414x896 and 430x932, every item (normal and easy) is fully on screen and below the HUD | PASS (10) |
| 6a | Kitchen easy + jigsaw (Kemal) with music on: tidy, jigsaw, reveal, F7 close and reopen. The music is still running | PASS |

**Toast clearance (rule 16).** This is the gap between the bottom of the toast and the top of the art. At 390x664 the whisk and spatula clear the toast by **0 and 1 px**, so they pass, but with no margin. At 360x740 they clear by 13 px, and at 390x844 by 31 px. The cinnamon jar now starts on the floor, more than 470 px clear. Screens: `screens/T-*.png`.

## Art and clues

- **Pattern clues in greyscale** (`screens/G-cues-grey.png`, crops G1 to G4): every group can be told apart by pattern, shape or size, not only hue:
  - jar label plates: star, zigzag, dots
  - rail medallions: stripes, holly, snowflake
  - pegboard: star, tree and bell silhouettes
  - mats: three sizes
- **Style:** same F3 line art, palette and lighting as the living room, with the same HUD, ghosts and front-layer dimming. See `screens/N1-normal-start.png`, `E1-easy-start.png` and the widths set `W-*.png`. I saw no clipped art.
- **Overlap:** at the start some loose items touch or overlap. `check-layout` reports these hit-box overlaps over 25 %:
  - the recipe card under the tea towel (45 %) and the ribbon under the egg box (44 %): both are intended "under" starts
  - the tree cutter and paper crown (28 %), the bowls and rolling pin (27 to 28 %)

  Every one is still grabbable: the scripted tidy picked each item first time with the game's own hit rule. The living room has the same kind of overlap (up to 46 %).

## Observations (not fails)

1. **Caption versus estimate:** the kitchen design estimates about 4 minutes for normal (kitchen.md), but the caption says "Takes about 3 minutes." because the caption is per difficulty, not per scene. Florian or the designer should decide whether that's close enough.
2. **No margin at 390x664:** the whisk and spatula on the rack top clear the toast by 0 to 1 px. That passes rule 16 as written, but the next art tweak could break it.
3. **Timing:** a scripted solve knows every spot. A real first play still needs a person.

## Regression

- **Living room** (`f12test.cjs` normal, toast, regress): 17/17 PASS. That covers the 24 items, exact spot, ring, decoys, candle, idle help, the touch solve to the reveal, the toasts at 3 sizes, the demo and unknown token, the F11 admin picker (now with both scenes), and Bert easy + jigsaw + F7 reopen.
- **Music** (`f15test.cjs` off, flow, mask): 10/10 PASS.

The living room now gets its front layer through `src/scenes.ts` rather than the glob. It's the same file, with one `.front` layer in the DOM.

## Files

- `f13test.cjs`: the test (`TARGETS=design/scenes/kitchen/targets.json`)
- `f13-results.json`: the checks and their data
- `regression/`: the living room and music results
- `screens/`: the screenshots

Test data: `f14data` plus 4 kitchen recipients (Kira normal + jigsaw, Koen normal, Kemal easy + jigsaw, Kat easy).
