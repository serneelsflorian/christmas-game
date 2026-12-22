# F13 scene 3, the christmas attic: test report

- **Feature:** F13 attic (issue #28), PR #41, head **6669718**. It is a design-only merge with the same tree as 27d5744, which most runs used. It sits on current main, with F12, F13 kitchen and F15 included.
- **Spec:** docs/design/scenes/attic.md, docs/design/difficulty.md
- **Date:** 22 Dec 2026
- **Tester:** tester thread (Claude), Playwright Chromium, iPhone 13 profile, touch through CDP. No WebKit.
- **Build:** OK. Unit tests 153/153. `check-layout.mjs attic` reports no failures, only notes.
- **Verdict: PASS.** All 33 attic checks pass. Regression passes 30 of 30: living room 11, kitchen 9, music 10.

## Results

| # | Check | Result |
|---|---|---|
| 1a | The admin picker shows "Living room", "Christmas kitchen" and "Christmas attic", each with a thumbnail | PASS |
| 1b | Picking the attic in the admin saves it (the level API says "attic"). The token is kept, and switching back works | PASS |
| 1c | Attic links (normal Abe, easy Amy) open the attic. The kitchen recipient (Koen) and the living-room recipients (Anna, Carl, and Dora, whose scene id is unknown) do not | PASS |
| 2a | Normal: 24 items, 4 decoys, 5 hidden. Three of the hidden things sit behind the rocking horse and trunk: the snowflake hat, the snow globe and the skates. The other two lie under another item: the newspaper under the sled, the bubble wrap under the scarf. The front layer is drawn, there are no ghosts, and the opening toast shows | PASS |
| 2b | Key matching works in each look-alike group. The dotted hat on the zigzag peg, the box of lights in the baubles slot and the star lantern on the moon hook all glide back, with the shake | PASS |
| 2b2 | `target.lit`: the star lantern glows only once placed, and the moon lantern stays off | PASS |
| 2c | A decoy (paper tube) on the scarf's spot glides back with the basket toast. The wreath in the basket glides back. The paper tube in the basket is placed on the back layer and counts | PASS |
| 2d | Normal by touch at 390x844 to the reveal: 0 pointercancel, no console errors | PASS |
| 2e | Copy: "The christmas boxes are open, but the attic is a muddle. … waiting on the old trunk." The present sits on the trunk lid, as designed. Caption "Takes about 3 minutes." | PASS |
| 2f | Normal with a jigsaw (Ada): tidy, then the puzzle card, the jigsaw and the reveal. Caption "Takes about 5 minutes." | PASS |
| 3a | Easy: 8 items (sled, box of lights, dotted hat, star lantern, window star, wreath, nutcracker, present) with 8 ghosts, 12 decor and no decoys | PASS |
| 3b | Easy radii: star lantern 32 (normal 25), sled 36, nutcracker 32 (normal 24). A drop at r − 4 snaps; at r + 6 it glides back | PASS |
| 3c | Easy by touch to the reveal. Caption "Takes about a minute." | PASS |
| 4 | Toasts at 390x844, 360x740 and 390x664: the opening toast (normal and easy) and the basket toast cover nothing | PASS (9) |
| 5 | Every item is on screen and below the HUD at 360, 375, 390, 414 and 430 wide, in normal and easy | PASS (10) |
| 6a | Attic easy + jigsaw (Ari) with music on: reveal, then F7 close and reopen. The music is still running | PASS |

**Toast clearance** (gap from the toast's bottom to the highest art):

| Size | Normal (music box on the beam) | Easy (window-star ghost) |
|---|---|---|
| 390x844 | 75 px | 56 px |
| 360x740 | 52 px | 35 px |
| 390x664 | 35 px | 20 px |

That is a comfortable margin, unlike the kitchen's 0 to 1 px.

## Art and clues

- **Greyscale** (`screens/G-cues-grey.png`): every group reads by pattern or shape:
  - box plates: dots + bauble, stripes + string of lights, plain + angel
  - hat tags: dots, zigzag, snowflake
  - lantern windows: star, heart, moon
  - toy shelf silhouettes: nutcracker, globe, music box
- **Style:** the F3 line art and palette match the living room and kitchen. See `screens/N1-normal-start.png`, `E1-easy-start.png` and `W-*.png`. Nothing is clipped.
- **Overlap:** `check-layout` reports two hit-box overlaps over 25 %, the newspaper under the sled (40 %) and the bubble wrap under the scarf (41 %). Both are intended "under" starts, and both pieces were grabbed first time in the scripted tidy.
- "Nutcracker" is used as the label, as designed.

## Observations

- The design estimates about 3.8 minutes for normal, and the caption says 3. This is the same per-difficulty caption question as the kitchen.
- A real first play still needs a person.

## Regression

- **Living room** (`f12test.cjs` normal, regress): 11/11.
- **Kitchen** (`f13test.cjs` normal, normaljig, easy): 9/9.
- **Music** (`f15test.cjs` off, flow, mask): 10/10.

Data is in `regression/`.

## Files

- `f13attic.cjs`: the test
- `f13attic-results.json`: the results
- `screens/`: the screenshots

Test data: the F13 data plus 4 attic recipients (Ada normal + jigsaw, Abe normal, Ari easy + jigsaw, Amy easy).
