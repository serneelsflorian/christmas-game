# Test report: the christmas kitchen in the new art (V5, PR 93 and PR 94)

**Verdict: PASS.** The new kitchen plays to the opened present in normal and easy, the snowman on the porch has both eyes free, and the other rooms are unchanged.

- **Build:** PR 94 at `8623579`, which includes the designer's PR 93 (`d355cb3`). Unit tests: 305 of 305 pass.
- **How:** headless Chromium, iPhone 13 profile, touch, local server with test recipients. Compared with main at `332ed04`.
- **Not tested:** Safari, a real iPhone, production.

| Check | Result |
|---|---|
| Tidied to the end, normal and easy, at 390x844, 390x664, 360x740, 320x568, 768x1024 and 1280x800 | 12 of 12, every thing lands, no errors |
| Played to the opened present: normal with puzzle, easy without (easy with puzzle on PR 93) | works, no errors |
| The 24 lying things, cut out without names | all 24 named right. I knew four names beforehand (tin lid, egg box, baking paper, striped towel), so for those this was not blind |
| Tree cutter half under the table | visible, can be picked up and placed |
| A tip for every thing, followed each time | 24 of 24 and 8 of 8 name the right thing, and it lands |
| Second tip in easy | there is none, by design: in easy the first tip shows the exact spot (docs/design/guide.md, 4.1). Tapping the bulb again brings back the menu |
| Opening example | normal: the whisk to its hook. Easy: the oven mitts, with the heart hook lit. Never covered, at eight screen sizes |
| Tabletop right of the present, lights off and on | the vertical line of PR 93 is gone |
| Cut off at the sides at 360x800, 390x844, 430x932 | nothing |
| Dragging the rolling pin, biscuit tray and tree cutter, without a tip and with tip 1 and 2 | **0** paints |
| Load size | page total 1.80 MB in normal with photo, all pictures in it 963 KB. Limit for the kitchen's own: 1.5 MB |
| Pictures fail: all, halfway, never arrive (15 s), or any single one of the kitchen's | the flat kitchen, playable |
| Porch | played to the opened present; the carrot covers neither eye. Only the eyes changed visibly |
| Living room, office, attic and bedroom against main: 32 screenshots and 8 opening examples | 0 differ |
| Print cards | kitchen shows the new art, porch the new eyes, both 334 dpi |
| Admin | new kitchen thumbnail, no failed requests |

## Small, no fix needed

In easy on tall phones the light around the oven mitts runs a few pixels off the right edge. The spot itself is in view. The office has the same.

## Pictures

`1-kitchen.jpg`, `2-explanation-and-tips.jpg` (three normal, two easy), `3-lying-things.jpg`, `4-desktop.jpg`, `5-tabletop-before-and-after.jpg` (top PR 93, bottom PR 94, contrast raised), `6-snowman-before-after.jpg`, `7-print-cards-and-admin.jpg`.
