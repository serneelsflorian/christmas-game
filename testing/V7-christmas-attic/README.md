# Test report: the christmas attic in the new art (V7, PR 97 and PR 98)

**Verdict: PASS.** The new attic plays to the opened present in normal and easy. With this room, all six rooms have the new look.

- **Build:** PR 98 at `a5b3e33`, which includes the designer's PR 97 and the bedroom (PR 96). Print cards and admin on `d72019e`, which only changes the bedroom's print picture. Unit tests: 307 of 307 pass.
- **How:** headless Chromium, iPhone 13 profile, touch, local server with test recipients. Compared with main at `8c6b860`.
- **Not tested:** Safari, a real iPhone, production.

| Check | Result |
|---|---|
| Tidied to the end, normal and easy, at 390x844, 390x664, 360x740, 320x568, 768x1024 and 1280x800 | 12 of 12, every thing lands, no errors |
| Played to the opened present: normal and easy, both with puzzle | works, no errors |
| The 24 lying things, cut out without names | all recognised, the angel box included |
| Green hat and skates behind the horse, snow globe behind the trunk, in the dark start light | visible, can be picked up and placed |
| A tip for every thing, followed each time, at 390x844 and 390x664 | 24 of 24 and 8 of 8 name the right thing, and it lands |
| Opening example | normal: the angel box to its shelf. Easy: the box of lights to its shelf. Never covered, at eight screen sizes |
| The three lanterns when placed | each lights up on its own hook, the other two stay dark |
| Cut off at the sides at 360x800, 390x844, 430x932 | nothing |
| Dragging the sled, green hat and moon lantern, without a tip and with tip 1 and 2 | **0** paints |
| Load size | page total 1.85 MB in normal with photo, 1.73 MB in easy, the attic's own art 782 KB. Limit for the room's own: 1.5 MB |
| Pictures fail: all, halfway, never arrive (15 s), or any single one of the attic's | the flat attic, playable |
| Living room, kitchen, porch and office against main, 32 screenshots | 0 differ |
| Bedroom against PR 96 | no changed game file, only its print picture |
| Print cards | attic shows the new art, bedroom has the same crop as before, both 334 dpi |
| Admin | new attic thumbnail, no failed requests |

## Small, no fix needed

With the lights on there is a pale triangle at the top of the display case. The builder's review found it too. It reads as lamp light.

## Pictures

`1-attic.jpg`, `2-explanation-and-tips.jpg` (three normal, two easy), `3-to-the-present.jpg`, `4-lying-things.jpg`, `5-desktop.jpg`, `6-print-cards-admin-lanterns.jpg`, `7-smallest-phone.jpg` (320x568, normal and easy).
