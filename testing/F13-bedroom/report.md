# F13 scene 5, the kids' bedroom: test report

- **Feature:** F13 kids' bedroom (issue #28), PR #46, head **80fc219**, on current main. It also changes the porch: the easy radius of the carrot is now 32.
- **Spec:** docs/design/scenes/bedroom.md, docs/design/difficulty.md
- **Date:** 22 Dec 2026
- **Tester:** tester thread (Claude), Playwright Chromium, iPhone 13 profile, touch through CDP. No WebKit.
- **Build:** OK. Unit tests 157/157. `check-layout.mjs bedroom` reports no failures, only notes.
- **Verdict: PASS.** 37 of 37 checks pass: 36 for the bedroom and 1 for the porch carrot. The regression passes 47 of 47 across the living room, kitchen, attic, porch and music.

## Results

| # | Check | Result |
|---|---|---|
| 1a | The admin picker shows 5 scenes with thumbnails. The fifth is labelled "Kids' bedroom" | PASS |
| 1d | **Apostrophe:** the admin HTML carries `Kids&#39; bedroom`, which displays as "Kids' bedroom". No attribute breaks. The name is only used in the admin; the game bundle holds it as a JS string, and the game HTML never shows it. The start card's "It's christmas eve" also displays correctly | PASS |
| 1b | Picking the bedroom in the admin saves it (the level API says "bedroom"), keeps the token, and switching back works | PASS |
| 1c | Bedroom links (normal Ben, easy Bob) open the bedroom. Recipients of the porch, attic, kitchen and living room do not, and an unknown scene id falls back to the living room | PASS |
| 2a | Normal: 24 items, 4 decoys and 4 partly hidden starts: the gown, the banded book and the bell ornament on the back layer, and the paper ball under the teddy. The front layer is drawn, there are no ghosts, and the opening toast shows | PASS |
| 2b | Key matching: the spotty book in the stars gap, the bunny in the reindeer cubby and the pinecone on the bird hook all glide back with the shake | PASS |
| 2b2 | **The nightlight** glows (`lit-nightlight`) only once it is placed | PASS |
| 2c | The popped balloon on the cookies' doily glides back with the basket toast. The stocking in the basket glides back. The balloon in the basket is placed on the back layer and counts | PASS |
| 2d | Normal by touch at 390x844 to the reveal: 0 pointercancel, no console errors | PASS |
| 2e | Copy: "It's christmas eve and the bedroom is in a muddle. … your present waits at the foot of the bed." Caption "Takes about 3 minutes." | PASS |
| 2f | Normal with a jigsaw (Bea): tidy, then the puzzle card, the jigsaw and the reveal. Caption "5 minutes" | PASS |
| 3a | Easy: 8 items (engine, bunny, stocking, teddy, tree star, pinecone, spotty book, present), 8 ghosts, 12 decor, no decoys | PASS |
| 3b | Easy radii: spotty book 32 (normal 24), teddy 38 (normal 30), engine 34 (normal 30). A drop at r − 4 snaps; at r + 6 it glides back | PASS |
| 3c | Easy by touch to the reveal. Caption "about a minute" | PASS |
| 4 | Toasts at 390x844, 360x740 and 390x664: the opening toast (normal and easy) and the basket toast cover nothing | PASS (9) |
| 5 | Every item is on screen and below the HUD at 360, 375, 390, 414 and 430 wide, in normal and easy | PASS (10) |
| 6a | Bedroom easy + jigsaw (Bo) with music on: reveal, then F7 close and reopen. The music is still running | PASS |
| 7 | **Every loose start** (all 23; the present is locked by design) lifts when touched at the centre of its visible part, and at 8 spread visible points, at 390x844 and 360x740 | PASS (2) |
| 8 | **Porch easy carrot** (radius 32; the nose and top-hat spot centres are 34 apart): see below | PASS |

### The crumpled paper under the teddy

The paper ball starts at the far left of the rug, under the teddy. At 390x844 it shows 60 of 81 sample points, and 54 at 360x740. That makes it the white crumpled ball beside the teddy in `screens/N1-normal-start.png`. Touched at the centre of its visible part, and at 8 more visible points, it lifted **9 of 9** times at both sizes and never caught the teddy. The teddy lifted 9 of 9 too. Screens: `screens/K-grab-*.png`.

The least visible start is the gown under the bed, at 30 to 33 of 81 points. It still lifted at every probe.

### The porch carrot

| Drop | Result |
|---|---|
| Carrot 28 units from the nose, toward the hat (6 from the hat centre) | **snaps to the nose** |
| Carrot on the hat spot centre (34 from the nose) | glides back |
| Carrot 36 toward the hat | glides back |
| Carrot 38 to the left | glides back |
| Top hat on the nose spot | glides back |
| Top hat on its own spot, afterwards | snaps |

Key matching means the hat spot never catches the carrot. The radius of 32 sits just under the 34-unit spacing, so a carrot dropped right on the hat goes back rather than onto the nose. Screen: `screens/C-carrot-hat.png`.

## Art and clues

- **Greyscale** (`screens/G-cues-grey.png`):
  - book gaps: dots, bands, stars on the label cards
  - cubby silhouettes: long ears, antlers, flippers
  - ornament tags: pinecone, bell with a bow, bird
  - nightstand: doily, coaster ring and socket

  All read by shape or pattern.
- **Style:** the same F3 line art and palette as the other four scenes. Nothing is clipped at 360 to 430 (`W-*.png`).
- **Overlap:** `check-layout` reports the paper ball under the teddy (40 %) and the wrapper under the present (40 %). Both are intended, and both passed the grab probe.

## Observations

- The caption question (3 minutes, per difficulty) is the same as for the other scenes.
- A real first play still needs a person.

## Regression: 47/47

| Scene or feature | Checks |
|---|---|
| Living room (gameplay, help, token, admin, easy + jigsaw + F7) | 11 |
| Kitchen (normal, easy) | 8 |
| Attic (normal, easy) | 9 |
| Porch (normal, easy) | 9 |
| Music | 10 |

Data is in `regression/`.

## Files

- `f13bed.cjs`: the test
- `f13porch-with-carrot.cjs`: the carrot check is section 8
- `f13bed-results.json`: the results
- `screens/`: the screenshots

Test data: 4 bedroom recipients (Bea, Ben, Bo, Bob).
