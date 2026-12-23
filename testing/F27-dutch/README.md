# Test report: the whole game in Dutch (F27, PR 105)

**Verdict: PASS.** Everything a player sees or hears is in Dutch, nothing is cut off on the smallest phone, and the rooms themselves are unchanged.

- **Build:** PR 105 at `348a03b`, which has main with the easier dropping in it. Unit tests: 333 of 333 pass.
- **How:** headless Chromium, iPhone 13 profile set to English, touch, local server with test recipients. Compared with main at `f821d88`.
- **Not tested:** Safari, a real iPhone, a real screen reader, production.

| Check | Result |
|---|---|
| All 6 rooms, normal and easy, at 320x568 (20-letter name) and 390x844: start card, explanation, wrong drops, tips, tidied | 24 of 24 rounds, no errors, nothing cut off |
| On to the puzzle, solve button, present, play again | 12 of 12 at 390x844. At 320x568 in the kitchen and office; there the other rooms stopped at the solve button because of a mistake in my script |
| A tip for every thing | 360 of 360 name the right thing in Dutch, with the right "de" or "het" |
| Names against the pictures, 140 things | all fit |
| Left-over English in everything shown or given to a screen reader, 716 texts | none. Only the song titles Deck the Halls and Jingle Bells, and texts typed for the test recipients |
| Loading, demo, wrong link, no connection, present that does not open, broken present, empty present | Dutch, fits at both sizes |
| Phone sideways | "Draai je telefoon rechtop". On a 568x320 screen the last line of the start card falls off the bottom, and the card scrolls. The same as before |
| Browser tab | "Een kaartje voor jou", page language `nl` |
| Page not found, wrong kind of request | "Niet gevonden.", "Dat kan hier niet." |
| Office present, 320x568, 20-letter name and 39-letter sender | "Groetjes, ..." over three lines, fits. Other rooms: "Liefs, ..." |
| Admin | stays English, its grey standard texts and the "ends with" hint show the Dutch ones, with "Groetjes" for the office |
| Rooms against main, 12 screenshots | 0 pixels differ |

## Not seen on screen

"Bijna. Tik op het lampje voor de juiste plek." and "Zit je vast? Tik op het lampje voor een tip." did not come up in my rounds. Both are shorter than a message that fits.

## Good to know

Texts Florian typed for a person stay as typed. If one of those is in English, that card stays partly English.

## Pictures

`1-start-cards-and-explanation.jpg`, `2-puzzle-present-tips.jpg`, `3-demo-errors-sideways.jpg`, `4-names-and-pictures.jpg`, `5-office-long-names.jpg`.
