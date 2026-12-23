# Test report: the kids' bedroom in the new art (V6, PR 95 and PR 96)

**Verdict: PASS.** The new bedroom plays to the opened present in normal and easy, and the other rooms are unchanged.

- **Build:** PR 96 at `6658ea5`, which includes the designer's PR 95 (`a107900`). Unit tests: 306 of 306 pass.
- **How:** headless Chromium, iPhone 13 profile, touch, local server with test recipients. Compared with main at `8c6b860`.
- **Not tested:** Safari, a real iPhone, production.

| Check | Result |
|---|---|
| Tidied to the end, normal and easy, at 390x844, 390x664, 360x740, 320x568, 768x1024 and 1280x800 | 12 of 12, every thing lands, no errors |
| Played to the opened present: normal and easy, both with puzzle | works, no errors |
| The 24 lying things, cut out without names | all recognised. The milk could pass for water |
| Robe under the bed, penguin and bell behind the chest | visible, can be picked up and placed |
| A tip for every thing, followed each time, at 390x844 and 390x664 | 24 of 24 and 8 of 8 name the right thing, and it lands |
| Opening example | normal: the night light to its socket. Easy: the stocking to its hook. Never covered, at eight screen sizes |
| Night light when placed | lights up on its own, the rest of the room stays dark |
| Cut off at the sides at 360x800, 390x844, 430x932 | nothing |
| Dragging the robe, engine and night light, without a tip and with tip 1 and 2 | **0** paints |
| Load size | page total 1.76 MB, the bedroom's own art 688 KB. Limit for the room's own: 1.5 MB |
| Pictures fail: all, halfway, never arrive (15 s), or any single one of the bedroom's | the flat bedroom, playable. The single-picture round ran on PR 95, same art |
| The five other rooms against main, 40 screenshots | 0 differ |
| Print cards | bedroom shows the new art. Porch and kitchen: same crop, 334 dpi |
| Admin | new bedroom thumbnail, no failed requests |

## Small, does not hold the room

In easy, the name tag on the present covers part of the bunny: its head at 320 wide, less at 390 wide, more with a long name. The old bedroom had the same, so this is not new. The bunny can be picked up at every spot I tried and placed, also with a 20-letter name at four screen sizes. Moving the bunny a little to the left would solve it.

## Pictures

`1-bedroom.jpg`, `2-explanation-and-tips.jpg` (three normal, two easy), `3-to-the-present.jpg`, `4-lying-things.jpg`, `5-desktop.jpg`, `6-print-cards-admin-small-phones-night-light.jpg`, `7-name-tag-over-bunny-old-and-new.jpg` (top old, bottom new; 320 and 390 wide for each name).
