# F13 scene 4, the snowy porch: test report

- **Feature:** F13 porch (issue #28), PR #44, head **060c2cb** (a design-only merge, same tree as 365f26c), on current main
- **Spec:** docs/design/scenes/porch.md, docs/design/difficulty.md
- **Date:** 22 Dec 2026
- **Tester:** tester thread (Claude), Playwright Chromium, iPhone 13 profile, touch through CDP. No WebKit.
- **Build:** OK. Unit tests 155/155. `check-layout.mjs porch` reports no failures, only notes.
- **Verdict: PASS.** All 35 porch checks pass. The regression passes 38 of 38: living room 11, kitchen 8, attic 9, music 10.

## Results

| # | Check | Result |
|---|---|---|
| 1a | The admin picker shows 4 scenes with thumbnails: Living room, Christmas kitchen, Christmas attic, Snowy porch | PASS |
| 1b | Picking the porch in the admin saves it (the level API says "porch"), keeps the token, and switching back works | PASS |
| 1c | Porch links (normal Pim, easy Pam) open the porch. The attic, kitchen and living-room recipients do not, and an unknown scene id falls back to the living room | PASS |
| 2a | Normal: 24 items, 4 decoys and 6 partly hidden starts. Five of those are behind the bench, planter or snowdrift on the back layer; the paper bag is under the sled. The front layer is drawn, there are no ghosts, and the opening toast shows | PASS |
| 2b | Key matching. Each of these glides back with the shake: the heart mitten on the diamond peg, the big wellies on the small tray spot, and the snowflake bauble on the dots hook | PASS |
| 2b2 | The post lantern glows only once it is placed (`lit-lantern`) | PASS |
| 2c | The cocoa cup on the carrot's spot glides back with the basket toast. The wreath in the basket glides back. The cocoa cup in the basket is placed on the back layer and counts | PASS |
| 2d | Normal by touch at 390x844 to the reveal: 0 pointercancel, no console errors | PASS |
| 2e | The copy reads "We built a snowman and came in for cocoa, and the porch is in a muddle. … waiting on the doormat." The caption reads "Takes about 3 minutes." | PASS |
| 2f | Normal with a jigsaw (Pia) goes from tidy to the puzzle card, the jigsaw and the reveal. The caption reads "Takes about 5 minutes." | PASS |
| 3a | Easy: 8 items with 8 ghosts and 12 decor, no decoys. The items are the carrot, heart mitten, snowflake bauble, sled, big wellies, top hat, wreath and present | PASS |
| 3b | Easy radii, where a drop at r − 4 snaps and at r + 6 glides back: heart mitten 32 (normal 24), big wellies 40 (normal 24), wreath 44 (normal 32) | PASS |
| 3c | Easy by touch to the reveal. The caption reads "Takes about a minute." | PASS |
| 4 | Toasts at 390x844, 360x740 and 390x664: the opening toast (normal and easy) and the basket toast cover nothing. The smallest gap is 31 px, the easy mitten ghosts at 390x664 | PASS (9) |
| 5 | At 360, 375, 390, 414 and 430 wide, every item is on screen and below the HUD, in normal and easy | PASS (10) |
| 6a | Porch easy + jigsaw (Pol) with music on: reveal, then F7 close and reopen. The music is still running | PASS |
| 7 | The garden cluster at 390x844 and 360x740 (see below) | PASS (2) |

## The garden cluster (designer's point 1)

The 200 × 200 area at room x 0 to 200, y 570 to 770 holds 11 starts:
- 4 hidden: the diamond mitten, seashell and pinecone behind the planter, and the paper bag under the sled
- 7 in view: the sled, coal buttons, top hat, scarf, cushion, shovel and present

**Method.** Each item's art box was sampled on a 9 × 9 grid. A point counts as "visible" when the topmost painted thing there is this item's art, not the front layer or another item. Then I touched the centre of the visible part, plus 8 spread visible points. Each touch lasted 160 ms, and I recorded which item lifted.

| Item | Visible points (of 81), 390 / 360 | Lifted, centre + 8 points |
|---|---|---|
| mitten-diamond (hidden) | 40 / 41 | 9 / 9 |
| seashell (hidden) | 36 / 25 | 9 / 9 |
| pinecone (hidden) | 42 / 42 | 9 / 9 |
| paper-bag (under the sled) | 43 / 42 | 9 / 9 |
| sled | 81 / 81 | 9 / 9 |
| coal-buttons | 78 / 81 | 9 / 9 |
| top-hat | 66 / 76 | 9 / 9 |
| scarf | 64 / 69 | 9 / 9 |
| cushion | 66 / 74 | 9 / 9 |
| shovel | 52 / 57 | 9 / 9 |
| gift-final | 64 / 64 | locked until the rest is placed (by design) |

**Every touch on a visible part lifted the right item. None of them lifted a neighbour.** Even the smallest target, the seashell at 360 (about 30 % of its box visible), lifted at all 9 points. So, [Likely], it isn't frustrating: a player who touches what they see gets that thing. The one caveat is that this is a script with exact touch points. A fat finger on the seashell's thin visible strip could still hit the sled, but the game's 44 px finger rule tie-breaks to the nearest art, and every probe went to the intended item. Screens: `screens/K-garden-*.png`.

## Repeated item types (designer's point 2)

The wreath, sled, scarf and lantern also appear in the attic. Within the porch each is the only thing of its kind and reads clearly:
- the wreath: green ring with a gold bow (`N1-normal-start.png`)
- the sled: wooden slats with red runners
- the scarf: red and cream stripes
- the lantern: a brass candle lantern

None of them has a look-alike in this scene, so the attic versions don't matter here. They are separate scenes per recipient.

## Art and clues

- **Greyscale** (`screens/G-cues-grey.png`):
  - mitten tags: heart, diamond, star
  - welly tags: raindrop, zigzag, checks, and the boots differ in size
  - bauble tags: snowflake, stripes, dots
  - the snowman's bare head, nose hole, neck line and button dimples

  All read by shape or pattern.
- **Style:** the same F3 line art and palette as the other scenes. Nothing is clipped at 360 to 430 (`W-*.png`).
- **Overlap:** `check-layout` reports the paper bag under the sled (45 %, intended), the seashell and sled (28 %), and the coal buttons and cushion against the shovel (28 to 30 %). All of these passed the cluster probe.

## Observations

- The normal caption says 3 minutes. The design estimate is in porch.md. This is the same per-difficulty caption question as the kitchen and attic.
- The easy carrot keeps radius 24, the same as normal. Every other easy item is larger. [Guessing] It is fine, because the nose hole is a clear target, but it is the least forgiving easy drop.
- A real first play still needs a person.

## Regression

- Living room (`f12test.cjs` normal, regress): 11/11
- Kitchen (`f13test.cjs` normal, easy): 8/8
- Attic (`f13attic.cjs` normal, easy): 9/9
- Music (`f15test.cjs` off, flow, mask): 10/10

Data is in `regression/`.

## Files

- `f13porch.cjs`: the test, including the garden probe in section 7
- `f13porch-results.json`: the results
- `screens/`: the screenshots

Test data: 4 porch recipients, Pia (normal + jigsaw), Pim (normal), Pol (easy + jigsaw) and Pam (easy).
