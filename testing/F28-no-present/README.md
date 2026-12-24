# Test report: cards without a present, and new printed verses (F28, PR 110)

**Verdict: PASS** at `a0e0884`. Cards with a present behave and look as before, cards without one never mention a present in the game, and both verses print whole.

- **Build:** PR 110. Rooms, admin and comparison at `efb8f55`; print, scrolling and the enlarged photo again at the final `a0e0884`, where only those parts changed. Unit tests: 421 of 421 pass.
- **How:** headless Chromium, iPhone 13 profile, touch, local server with test recipients. Compared with main at `1f01c62`.
- **Not tested:** Safari, a real iPhone, a real screen reader, real paper, production.

| Check | Result |
|---|---|
| **With a present:** what the server sends to the game, 25 cards | identical to main |
| Rounds from the start card on, 10 cards over all 6 rooms, 390x664: 8 to the opened present, 2 to the puzzle card. Plus one start card and room | 53 pictures, 0 pixels differ; every text the same, also those for screen readers |
| **Without a present:** all 6 rooms, normal and easy, 320x568, with tips, wrong drops, puzzle, photo | 13 rounds to the end, no errors |
| "cadeau", "present" or "gift" in 653 texts, also those for screen readers | none |
| The big box | "de grote kerstverrassing", opens to "Een kerstwens voor jou" |
| Own wish, standard wish, with and without photo | right |
| The race | works, the rolls are "inpakpapier" |
| **Admin:** checkbox when adding and editing | stored, stays ticked after an error, off again leaves nothing behind |
| List and grey standard texts | follow the switch once saved. The link and QR code stay the same |
| **Printed card,** 13 cards: 6 rooms, long names, long sender, long closing | every verse line whole, in all rooms |
| Typed print texts | the same as main to the pixel; next to a typed text only the standard verse is new |
| Gift on the back | there with a present, gone without one |
| All cards in one PDF | works |
| Only the files of the live image | the server starts, admin, print and game work |

## Found and fixed: the opened card did not scroll everywhere

With a photo and the standard wish the card is taller than a 320x568 or 375x553 screen, so "Speel opnieuw" is below the edge. It scrolled only when swiping on the message. At `a0e0884` a swipe from six places, on title, photo, message and buttons, reaches the end. The enlarged photo opens and closes on such a card, also when it is scrolled, and the card behind it stays put. The room itself still does not scroll.

## Good to know

- Texts typed for a person stay as typed. If one of those says "cadeautje", switching the present off does not change it.
- The verse without a present says "geen cadeau". That is as the task describes it.

## Pictures

QR codes are hidden on purpose.

![The game without a present](1-game.jpg)
![Smallest phone](2-smallest-phone.jpg)
![Printed card with and without a present](3-printed-card.jpg)
![Admin](4-admin.jpg)
