# F20 test report: Christmas office, scene 6 (issue #57, PR 62)

**Verdict: PASS.** The office plays to the reveal in normal and easy at 390 × 844 and 390 × 664. The coach, the tips and the lamp light work. Rule 16 holds, and the coach, bubble and tip text stay at or under 20 % cover. The mouse near the right edge picks up with a mouse pointer. The diff carries no brand assets, and the other five scenes and all tokens are unchanged.

- **Build:** PR 62 at head `ee3a04d` on main `2f76822` (with F21), built with `VITE_BASE=/play/`. Unit tests: 228 of 228 pass. `check-layout` is ok for all six scenes.
- **How:** Playwright Chromium with the iPhone 13 profile. Touch goes through CDP, and the mouse checks use a desktop context with no touch. Four office recipients were added to the test data: Oli (normal), Ola (easy), Ora (normal plus jigsaw) and Oz (easy plus jigsaw).
- **Scripts:** [`f20office.cjs`](f20office.cjs) is the office suite, derived from the F13 bedroom suite. [`f20f18.cjs`](f20f18.cjs) is the F18 suite with the office added. Results: [`f20office-results.json`](f20office-results.json), [`f18-suite-6-scenes-results.json`](f18-suite-6-scenes-results.json) and [`F-cover-sweep.json`](F-cover-sweep.json).

## Admin and links

| # | Check | Result |
|---|---|---|
| 1a | The picker lists six scenes, the last one "Christmas office", each with its 64 px thumbnail ([shot](screenshots/A1-admin-scene-picker.png)). | PASS |
| 1b | Choosing the office saves it (the level API answers scene `office`). The token stays the same, and switching back works. | PASS |
| 1c | Office recipients (normal and easy) open the office. Bedroom, porch, attic, kitchen and older recipients do not. | PASS |

## Play

| # | Check | Result |
|---|---|---|
| 2b | Key matching: the dotted binder in the slash gap, the snowflake mug on the fir hook and the heart on the bauble hook all glide back, with the shake. | PASS |
| 2b2 | Lamp lighting: `lit-lamp` is hidden until the desk lamp is placed, then shows ([shot](screenshots/N3-normal-tidy.png)). | PASS |
| 2d | Normal at 390 × 844: all 24 placed by touch, to the reveal. No pointercancel, no console errors. | PASS |
| 2e | Start card: the office greeting and "Takes about 3 minutes." | PASS |
| 2f | Normal with a jigsaw: tidy, puzzle card, jigsaw, reveal ("Takes about 5 minutes."). | PASS |
| 3a | Easy: 8 things with 8 ghosts and no decoys; the other 12 are drawn as decor. | PASS |
| 3b | Easy snap radii: dropping at r − 4 snaps, at r + 6 it glides back. Tested on the binder (32), santa hat (36) and keyboard (34). | PASS |
| 3c | Easy at 390 × 844, to the reveal. | PASS |
| 8 | Normal and easy at **390 × 664**, by touch, to the reveal. | PASS |
| 6a | Easy with a jigsaw and music on (the default): tidy, jigsaw, reveal, close and reopen; the music keeps running. | PASS |
| 5 | At 360 × 740, 375 × 667, 390 × 844, 414 × 896 and 430 × 932, every start is fully on screen and below the HUD, in both modes. | PASS |
| 7 | All 23 loose starts lift by touch at the centre of their visible part, and at 75 % or more of their visible sample points. The six hidden starts are included. Checked at 390 × 844 and 360 × 740. | PASS |
| 4 | The basket text ("Things with no spot go in the basket.") covers no start at any of the 3 sizes. | PASS |

## Rule 16, cover, tips and coach

| # | Check | Result |
|---|---|---|
| 10 | Rule 16, computed independently from `targets.json`: the highest target top is 164 (calendar) and the highest rotated start top is 249.3. Nothing is above room y 142. | PASS |
| F1 | Coach placement over 72 frames: 6 rooms × 2 modes × 3 sizes, each with and without safe areas. The worst cover is 19.9 % (kitchen). The **office's worst is 0 %**. | PASS |
| F3 | The help bubble with all things left. Office worst: 0 %. | PASS |
| F4 | Tip text below the notch-safe line, cover of the ring and place ≤ 20 %. **Office worst: 4.2 %** ("Take the santa hat into the light.", [shot](screenshots/F-office-tip-390x844-safe47-34.png)). | PASS |
| F5 | The header pill clears restart and music by at least 30 px (minimum 34). No console errors. | PASS |

## The mouse near the right edge (start x 358)

| # | Size | Mouse-pointer grab (centre and 4 px inside the right edge), then drag to its spot | Start ring past the edge | Tip: gold ring / soft halo past the edge |
|---|---|---|---|---|
| 9 | 390 × 844 | dragging, dragging, placed | 3.3 px | 0.4 px / 4.2 px |
| 9 | 360 × 740 | dragging, dragging, placed | inside (−5.6) | inside |
| 9 | 390 × 664 | dragging, dragging, placed | inside (−38) | inside |

The art ends at 384 of 390 px. At 390 × 844 the start ring overshoots by about 3 px, the accepted amount, and the tip's gold ring stays on screen (0.4 px). Only the soft outer halo reaches 4 px. See the [start rings](screenshots/M-start-rings-390x844.png) and the [tip zoom](screenshots/M-tip-ring-zoom-390x844.png). Result: PASS.

## Brand assets

**PASS.** The diff has 37 SVGs and some JSON, JS, MJS, MD and HTML, with no binary files. It contains no `<image>`, no data URIs, no embedded fonts and no `<text>` in the office art. The one external link is the same Fredoka Google Fonts link that the existing design previews use. "Logo", "wordmark" and "brand" appear only in sentences that say there are none. The word "template" appears only in CSS `grid-template-columns`, and there are no company names.

## Regression

The F18 regression played all 6 scenes in both modes to all tidy and the present, with music toggling and the token kept: 12 of 12 pass. After every run, `recipients.json` holds the same 25 tokens in the same order as before.

## Notes on the suite

These rows of the old F13 suite fail only because they predate F18. They are not office bugs:

- **2a and 4, the opening toast:** F18 replaced it with the coach on a first play. The coach is covered by F1, at 0 % cover in the office.
- **2c, the basket text on a decoy drop:** F18 shows that text once per play, on the first wrong drop, with new wording. Here the first wrong drop happens in 2b. The rest of 2c passes: the decoy glides back, the santa hat in the bin glides back, and the crumpled note in the bin is placed on the back layer and counts.

## Caveats

- **Real phone:** the office has not been played on a real phone yet. The 4.2 px halo at the right edge is a cosmetic detail to look at there.
