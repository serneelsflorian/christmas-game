# F12 harder puzzles: test report

- **Feature:** F12 harder puzzles (issue #27), PR #36, branch `feature/f12-harder`, head **e1ced1f** (up to date with main, F14 UX included)
- **Spec:** docs/design/difficulty.md (checklist §9)
- **Date:** 22 Dec 2026
- **Tester:** tester thread (Claude)
- **Verdict at e1ced1f: FAIL on one point: the opening toast covers bottom-row items.** 18 of 21 checks pass. All 3 fails are this same check, at three screen sizes.
- **Retest at 2d24236: PASS.** The toasts now sit at the top, under the HUD, and cover no item. See [Retest at 2d24236](#retest-at-2d24236) at the end.

## The fail

**The one-line opening toast "Every thing has its own spot." still covers items in the bottom row.** It is one line (44 px tall) at every size, but it sits over loose starting items:

| Screen | Toast (CSS px) | Share of each item's art box under the toast |
|---|---|---|
| 390x844 | y 784 to 828 | candle 64 %, ribbon spool 64 %, blue book 20 %, wrapping paper 7 % |
| 360x740 | y 680 to 724 | ribbon spool 89 %, candle 87 %, blue book 40 %, wrapping paper 39 %, card 14 %, present 13 % |
| 390x664 | y 604 to 648 | **candle 100 %, ribbon spool 100 %**, wrapping paper 82 %, blue book 57 %, card 33 %, present 25 % |

Screens: [390x844](screens/T-toast-390x844.jpg), [360x740](screens/T-toast-360x740.jpg), [390x664](screens/T-toast-390x664.jpg).

- [Certain] The toast hides after 4 s and on the first grab, so nothing stays blocked.
- [Certain] For its first 4 s, though, the opening scan of the room has two items completely hidden at 390x664. That is the moment the player is looking for things.
- Fix options: move the toast up into the wall band, or move those two starts out of the toast's strip.

## How it was tested

- **Build and checks:** `npm test` passes 131 of 131, `VITE_BASE=/play/ npm run build` succeeds, and `node design/tools/check-layout.mjs` passes. The checker itself reports 5 partly hidden starts, 3 zones, and hit-box overlaps of 46 % at most.
- **Server:** a local server with a throwaway admin password.
- **Browser:** Playwright Chromium with the iPhone 13 profile. Touch goes through CDP `Input.dispatchTouchEvent`, with the 24 px finger lift.
- **Grab points:** each grab point comes from the game's own hit rule (`src/rules.ts` `pickAt`), so hidden items are grabbed where the game says they can be.
- **Script and results:** [f12test.cjs](f12test.cjs), results in [f12-results.json](f12-results.json).

Recipients (all living room):

| Recipient | Difficulty | Jigsaw photo |
|---|---|---|
| Carl | normal | no |
| Eva | normal | yes |
| Dora | easy | no |
| Bert | easy | yes |

## Results

### 1. Normal (8/8 PASS)

| # | Check | Result |
|---|---|---|
| 1a | 24 items and counter "0 / 24". 4 decoys (spinning top, wrapping paper, yarn, ribbon spool). 5 partly hidden starts, 3 of them behind the front furniture layer (blue book, green stocking, spinning top). **0 ghosts.** The toast reads "Every thing has its own spot." | PASS ([start](screens/N1-normal-start.jpg)) |
| 1b | Exact spot: the red bauble dropped on the gold bauble's spot, then on the frost bauble's spot, glides back both times with the "not here" shake ring. | PASS ([shot](screens/N2-wrong-spot-back.jpg)) |
| 1c | 3 plain taps on an item give no hint ring. After 1 real wrong drop there is no ring either. After 2, the next lift shows the ring exactly on the item's own spot (target + 4 pad). | PASS ([shot](screens/N3-ring-after-2-wrong-drops.jpg)) |
| 1d | A decoy dropped on the photo-frame spot glides back with "Things without a spot go in the basket". The teddy dropped in the basket glides back. The decoy dropped in the basket is placed behind the basket's front half, and the counter shows 1 / 24. | PASS ([shot](screens/N4-decoy-in-basket.jpg)) |
| 1e | The pillar candle's flame (`lit-mantel-candle`) is hidden until the candle is placed, then lit. | PASS |
| 1f | Stuck help: a ring after **24.5 s** idle (the small gift's spot), then the next item 19.9 s later (the photo frame's spot). | PASS ([shot](screens/N5-idle-help-ring.jpg)) |
| 1g | All 24 tidied by touch at 390x844, with 0 pointercancel and no console errors. "All tidy!", then the reveal. | PASS ([tidy](screens/N6-normal-tidy.jpg), [reveal](screens/N7-normal-reveal.jpg)) |
| 1h | Normal with a jigsaw (Eva): all 24 tidied by touch, then the puzzle card, the jigsaw and the reveal. | PASS ([shot](screens/J1-normal-jigsaw-reveal.jpg)) |

**Greyscale cues.** See the [start in greyscale](screens/N1-start-greyscale-cues.jpg) and the [tidy room in greyscale](screens/N6-normal-tidy-greyscale.jpg).

- [Certain] The stocking medallions (dots, snowflake, holly), the book emblems (star, holly, snowflake), the mug coasters and the card gaps all tell their spots apart without colour.
- [Likely] One borderline case: the **two snowflake baubles** (frost and snow) have the same snowflake pattern with inverted tones. In greyscale one is a light disc with a dark flake and the other a mid-grey disc with a light flake ([zoom](screens/greyscale-snowflake-medallions.png)). They can be told apart, but by tone and not by pattern. §4 says "never by hue alone", so this is for the designer to judge.

### 2. Easy (3/3 PASS)

| # | Check | Result |
|---|---|---|
| 2a | The v1 8 items with 8 ghosts and counter "0 / 8". No decoys. The other 12 are drawn as fixed decor, with the candle lit. The toast reads "Put everything back where it belongs". | PASS ([start](screens/E1-easy-start.jpg)) |
| 2b | The v1 snap radii and group matching hold: a book dropped 28 off snaps (radius 32) and 38 off glides back. The red bauble 30 off the gold bauble's spot takes it (group, 36). The small gift 40 off snaps (44). | PASS |
| 2c | Completed by touch to the reveal. The caption reads "Takes about a minute." | PASS ([tidy](screens/E2-easy-tidy.jpg)) |

### 3. Grabbing a gliding item (2/2 PASS)

The cocoa mug was dropped wrongly, then pressed at its drawn position 140 ms into the glide back (state `moving`). It is grabbed (state `dragging`) on both normal and easy.

### 4. Opening toast (0/3): **FAIL**, see the table at the top

### 5. Captions (3/3 PASS)

| Case | Caption |
|---|---|
| Normal | "Takes about 3 minutes." |
| Normal with a jigsaw | "Takes about 5 minutes." |
| Easy | "Takes about a minute." (2c) |

### 6. Regression (3/3 PASS)

| # | Check | Result |
|---|---|---|
| 6a | Token and demo: an unknown token gives `demo-unknown`, which is playable and shows the harder normal level, "0 / 24" ([shot](screens/R1-demo-unknown.jpg)). No token gives `demo-none`. A real token gives `recipient`. The `{"found":false}` body is unchanged. Carl's level API answer is unchanged (normal, living-room). | PASS |
| 6b | F11 admin: the scene picker with its thumbnail still works. The difficulty labels now read "Normal (24 things, about 3 min)" and "Easy (8 things)". | PASS ([shot](screens/R2-admin-level-page.jpg)) |
| 6c | Easy with a jigsaw (Bert): tidy, then the jigsaw, then the reveal. F7 back to the room and reopen work. | PASS |

Existing "normal" recipients now get the 24-item level, as intended (Carl, 6a).

## Time to play

[Certain] **An honest first-play time could not be measured.** My runs are scripted: they know every spot, so their 91 s for normal says nothing about a person. The 3x target (about 3 minutes against about 1 for v1) still needs one real first play by someone who has not seen the room, ideally on a phone. §2 gives an estimate of about 4 minutes, which is not a measurement.

## Not covered

- Real iPhone and Safari (WebKit). This is the same open risk as before.
- Reduced motion for the hint ring and the shake (static ring, no shake). The code path exists but I did not run it.
- Landscape and rotation.


## Retest at 2d24236

- **Head:** 2d24236 ("living-room thumb for the new frost bauble; style guide toast row"). The fix gives every game toast `.toast--top`, so it sits at the top under the HUD (room y 0 to 112, decor only). The jigsaw's own toast keeps the old rule.
- **Build:** `VITE_BASE=/play/ npm run build` OK, unit tests 131/131.
- **Verdict: PASS.** 14 of 14 retest checks pass.

### Toasts (the fail)

Each toast was measured against the art box of every loose item. At each size the opening toast was measured 450 ms after "Start tidying". The basket toast was measured just after a decoy (the yarn ball) was dropped on the photo frame's spot.

| Size | Opening toast box (px) | Basket toast box (px) | Gap below the HUD | Items covered |
|---|---|---|---|---|
| 390x844 | 79,68 to 311,112 | 47,68 to 343,112 | 8 px | none |
| 360x740 | 64,68 to 296,112 | 32,68 to 328,112 | 8 px | none |
| 390x664 | 79,68 to 311,112 | 47,68 to 343,112 | 8 px | none |

Both toasts are one line (44 px) at every size, fully in view and clear of the HUD. They sit over the wall, the garland and the top of the window and shelf, and cover no spot or start. Screens: `retest-2d24236/T-toast-*.png` and `retest-2d24236/T-basket-toast-*.png`. Data: `retest-2d24236/toast-results.json`.

![Basket toast at 390x664](retest-2d24236/T-basket-toast-390x664.png)

### Frost bauble in greyscale (the observation)

The frost bauble's medallion now has three cream meridian ribs; the snow bauble's has a snowflake. **In greyscale they differ by pattern, not only by tone**, so the earlier borderline note is resolved. The loose frost bauble carries the same ribs. Screens (rendered with `filter: grayscale(1)`, script `f12grey.cjs`): `retest-2d24236/G1-tree-medallions-greyscale.png`, `G2-bauble-frost-loose-greyscale.png`, `G2-bauble-snow-loose-greyscale.png`.

![Tree medallions in greyscale](retest-2d24236/G1-tree-medallions-greyscale.png)

### Smoke run

The sections normal, easy and regression of `f12test.cjs` were run again: **13 of 13 PASS** (1a to 1g, 2a to 2c, 5a, 6a to 6c). They cover:
- normal to the reveal by touch, with 0 pointercancel and no console errors
- the exact spot with shake, the ring after 2 wrong drops, decoys and the basket, the candle, and idle help at 24.5 s and 44.4 s
- easy with v1 radii to the reveal
- demo and unknown tokens, the F11 admin picker, and easy + jigsaw + F7 reopen

Data: `retest-2d24236/smoke-results.json`.

Not rerun: the glide grab (3) and normal + jigsaw (1h), since the diff does not touch them. The toast under reduced motion (the change only removes the slide) was not run either.
