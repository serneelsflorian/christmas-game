# Test report: foldable print card (F23, PR 90)

**Verdict: PASS.** Every card downloads as one A4 page, every QR code opens the right link, and no text leaves its place.

- **Build:** PR 90 at `e0bdaac`. Unit tests: 303 of 303 pass.
- **How:** local server with both card hosts, headless Chromium in the admin, 16 test recipients, PDF pages turned into pictures and measured.
- **Not tested:** paper, a real fold, a real phone camera, a Docker build, production.

| Check | Result |
|---|---|
| QR codes, one PDF per recipient | 16 of 16 hold that recipient's link on their card host |
| QR codes, PDF for all | 16 pages, in order, all right, also after changing a card host |
| Two recipients with the same name | each has their own code. The admin refuses a second one with the same name, so I put it in the data file |
| Codes blurred at half size, turned 17 degrees, seen at an angle | 24 of 24 read |
| A code opened in the game | 4 of 4 show the right name |
| Against the approved PDF | same texts, picture and layout; everything within 0.6 mm |
| Cut into panels and turned as folded | front, message, code and back read upright, message left and code right |
| Own texts, accents, `{name}`, emoji | right |
| Longest texts, names of 40 letters, 500 times "W" | nothing within 6 mm of a fold or over the picture or code; what does not fit ends in "..." and the admin warns |
| An ordinary message of 500 characters | fits |
| Letters the fonts lack (Russian, Chinese) | left out, with a warning |
| Texts over the limits | refused, what was typed stays |
| Empty fields | the Dutch defaults |
| Saving the print texts | token, present and start card texts unchanged, and the other way round |
| Each room | own picture and message; the office says "Een kaartje voor {name}" |
| PDFs and guide without login | 401; on both public card hosts 404 |
| Folding guide | six steps, right order and directions |
| Old print cards page | gone (404); all 16 codes on the QR sheet read |
| Run from only the files the Docker image keeps | PDF for all comes out |

Pictures on the front print at 334 dpi (living room, office) or 400 dpi (the other rooms), the present on the back at 296 dpi.

**Before printing all cards:** print one at 100 %, fold it and scan it with a phone.

## Pictures

QR codes are hidden here, because they hold private links. `1-approved-left-pr-right.jpg`, `2-texts-as-folded.jpg` (front, message, code, back; two rows with own texts, two with the longest), `3-folding-guide.jpg`, `4-admin-warnings.jpg`.
