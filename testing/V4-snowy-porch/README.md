# Test report: the snowy porch in the new art (V4, PR 91 and PR 92)

**Verdict: PASS.** The new porch plays to the opened present in normal and easy, and the other rooms are unchanged.

- **Build:** PR 92 at `3b1f7b7`, which includes the designer's PR 91 (`3f5cf4b`). Unit tests: 304 of 304 pass.
- **How:** headless Chromium, iPhone 13 profile, touch, local server with test recipients. Compared with main at `8bf101f`.
- **Not tested:** Safari, a real iPhone, production.

| Check | Result |
|---|---|
| Tidied to the end, normal and easy, at 390x844, 390x664, 320x568, 768x1024 and 1280x800 (and 360x740 on PR 91) | every thing lands, no errors |
| Played to the opened present: normal with puzzle, easy with puzzle, easy without | works, no errors |
| The 24 lying things, cut out without names | all 24 named right. I knew five names beforehand (paper bag, scarf, buttons, bird feeder, dotted bauble), so for those this was not blind |
| A tip for every thing, followed each time | 24 of 24 and 8 of 8 name the right thing, and it lands |
| Explanation at eight screen sizes | never covers its example |
| Easy mode's example | lights the snowflake card. The examples of the other five rooms are the same as on main, pixel for pixel |
| Lantern | its candle lights and warms the post and the snow after it is placed |
| Edges on wide screens, 768 to 1920 | the snow fades into the blue on both sides, no block |
| Cut off at the sides at 360x800, 390x844, 430x932 | nothing |
| Dragging the sled, shovel and lantern, without a tip and with tip 1 and 2 | **0** paints |
| Load size | the porch's own pictures: 846 KB on disk in all, limit 1.5 MB. Page total 1.87 MB with photo |
| Pictures fail: all, halfway, never arrive (15 s), or any single one of the porch's | the flat porch, playable |
| Other rooms against main: 50 screenshots | 0 differ |
| Print cards | living room and office keep their crop with sharper pictures, the porch shows the new art; all 334 dpi |
| Admin | new porch thumbnail, no failed requests |

## Cosmetic, no fix needed for this release

The snowman's carrot covers half of his right eye once it is placed, in the game and on the print card.

## Pictures

`1-porch.jpg`, `2-explanation-tips-present.jpg`, `3-lying-things.jpg`, `4-tablet-and-desktop.jpg`, `5-easy-example.jpg`, `6-print-cards-and-admin.jpg` (old and new living room, old and new office, porch), `7-lantern.jpg`.
