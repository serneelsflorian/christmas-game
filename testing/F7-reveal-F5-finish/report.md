# F7 present reveal + F5 finish: test report

- Issues: [#6](https://github.com/serneelsflorian/christmas-game/issues/6), [#12](https://github.com/serneelsflorian/christmas-game/issues/12); PR [#24](https://github.com/serneelsflorian/christmas-game/pull/24)
- Tested build: branch `feature/f7-reveal-f5-finish` at **`5b8e8cd`**
- Date: 2026-12-21, 18:15 CET
- Environment: local server (`VITE_BASE=/play/ npm run build && npm start`), throwaway admin password, empty data folder. Headless Chromium (Playwright) emulating an iPhone with touch at 390x844, plus the six sizes of reveal.md §11. Timings come from a per-frame recorder in the page. Scripts: [f7test.cjs](f7test.cjs), [f7extra.cjs](f7extra.cjs). `npm test`: 56 pass, 0 fail.
- Test recipients: "Anna van Dijk" (normal, a one-line message, portrait photo, default signature); "Maximiliaan-Johannes" (easy, a 280-character message with 4 line breaks, landscape photo, signed "Florian, Sofie, Lotte, Bram and grandma"); "Bert" (no message, no photo).
- **Result: PASS except one item. 4b fails: the "Signed by" form field allows 80 characters, not 40.** WebKit was not run (not available in this container).

## 1. reveal.md §11 checklist (18 points)

| # | Check | Result | Evidence |
|---|---|---|---|
| 1 | Card not visible before the pop; first shows at about P + 300 | Pass | card opacity 0 in every frame up to 1100 ms; P (layer on) = 1239 ms after pointerdown, card first visible at P + 327. The tap's click fires about 65 ms after pointerdown, so P is about 1175 ms from the click (spec 1170) |
| 2 | Burst and rays behind the card, no hard edge | Pass | rays at .45 while the card is open; screenshot 02 shows a soft glow |
| 3 | No blank card: photo fades in by about P + 420 | Pass | photo visible from P + 444 ms (first frame after P + 420) |
| 4 | Confetti to the sides, behind the card once half visible | Pass | 36 pieces; at P + 400 confetti z 7 < card layer z 8 |
| 5 | Card never leaves the screen during the rise, at all six sizes | Pass | every frame inside at 360x740, 390x844, 430x932, 390x664, 375x548, 360x600 |
| 6 | Tag swings on its eyelet after settling, never over the title or past the card edge ("Maximiliaan-Johannes") | Pass | max 2.0° (spec formula gives about 1.9° for 20 characters); 0 frames out of the card or over the title, at all six sizes |
| 7 | Scrim tap and Escape during the opening do nothing; focus on the title at about P + 1000 | Pass | Escape and a scrim tap at about 600 ms were ignored; focus on the title at P + 1012 |
| 8 | Buttons on screen; 12 px gap under the primary button's ledge (8 px at 700 px tall or less) | Pass | 12 px at 844/932/740; 8 px at 664/548/600; on screen everywhere |
| 9 | Photo frame at least about 160 px (131 at 548); viewer opens, closes by button, dark area and Escape; focus moves and returns | Pass | 306 px (portrait, 390x844); landscape 218/160/159/132 px; 144 px at 360x600, which is `clamp(120px, 24dvh, 160px)` as designed for short screens. The viewer works all three ways, with focus on close and back on the photo |
| 10 | One-line message has no blank line and isn't a tab stop; a long scrolling one fades and is a tab stop | Pass | one line: 24 px for a 24 px line height, tabIndex −1. 280 characters: scrolls with tabIndex 0 at 360x740, 390x664, 375x548 and 360x600; fits without scrolling (not a tab stop) at 390x844 and 430x932 |
| 11 | Tab and Shift+Tab stay inside the card | Pass | 12 presses, all inside |
| 12 | "Play again": first tap arms ("Tap again to start over", berry) for 3 s; second tap restarts to the start card with name and greeting | Pass | armed text in rgb(198, 63, 56); back to "Play again" after 3.3 s; restart shows "Merry Christmas, Anna van Dijk! Hi Anna! The living room needs you." |
| 13 | "Back to the room", scrim or Escape: open present, bubble "See your present" with focus, 8 px inside both edges; reopen works | Pass | bubble 8 px from the left edge at 390, 20 px at 360; reopen shows the card in about 150 ms; Escape closes |
| 14 | Loading: pill at about 1.8 s, "Almost there…" at 5 s, error card at 10 s; the card never shows while loading | Pass | pill at 1849 ms, "Almost there…" at 5065 ms, card at 7.4 s for a 7 s delay; with a hanging photo the error card shows at 10.1 s. All from pointerdown, so subtract about 65 ms |
| 15 | Error cards: no reveal card under them, no focus rectangle on the title, Tab stays inside; scrim or Escape returns to the closed present with "Tap to open" | Pass | "The ribbon is stuck" (network) and "The bow got tangled" (broken photo); title outline none; Escape gives "Tap to open" |
| 16 | "Try again": error fades, present back on stage, lid pops, card rises | Pass | stage present at 13 ms, error gone at 263 ms, card at 864 ms |
| 17 | Reduced motion: scrim (200 ms), then card (200 ms), focus on the title at about 400 ms; pill at once; error card without the empty band | Pass | timed from the click: scrim full at 210, card 225 to 408, focus at 425 ms; no stage present or confetti; pill at the 200 ms gate; error card `padding-top: 32px` |
| 18 | Room tag: first name, at most 10 characters with "…", upper left, box front visible, not over the candy mug (390x664, 11 placed) | Pass | "Anna van Dijk" shows "Anna", "Maximiliaan-Johannes" shows "Maximilia…". A pixel comparison with the tag hidden finds 0 changed pixels on the candy mug. The close-ups (18a, 18b) show the box front clear, with only the lid's left end and bow loop touched |

## 2. F5 (style guide §13)

| Check | Result | Evidence |
|---|---|---|
| Counter "n / 12" incl. the present, "All tidy!" at the end | Pass | 0 / 12 … 11 / 12, All tidy! |
| Easy: "n / 8" | Pass | 0 / 8 … 7 / 8 (8 items) |
| Brightness per step | Pass | dim and lit match §13.2 at all 13 steps (for example 6: dim 0.140, lit 0.50) |
| Present locked until the other 11 are placed | Pass | a drag at 5 placed left it locked; unlocked after 11 |
| Name tag first name, at most 10 characters | Pass | see 18 |
| Win finale | Pass | from the present's pointerup: "All tidy!" at 216 ms, glow from 283 ms, peak .60 at 615 ms, gone at 1049 ms, bubble at 699 ms |
| Bubble edge clamp | Pass | at least 8 px inside both edges at 360 and 390 wide |

## 3. Florian's feedback: restart

| Check | Result |
|---|---|
| "Play again" (two taps) returns to the start card with the greeting | Pass |
| In-game restart (two taps) returns to the start card with the greeting; the room resets to 0 / 12 | Pass |

## 4. "Signed by"

| Check | Result | Evidence |
|---|---|---|
| 4a Server caps at 40 characters | Pass | 41 gives 400 "The "from" name is longer than 40 characters."; 40 is stored; 40 emoji are stored (40 characters) |
| **4b Form caps at 40 characters** | **FAIL** | `maxlength="80"` (`FROM_MAX_LENGTH * 2` in `server/html.ts:208`). Typing 45 letters keeps all 45; the limit only shows as a server error after Save. The doubling looks deliberate, so emoji (2 UTF-16 units each) fit, but it breaks "40 in the form". Options: `maxlength="40"`, which would block emoji-heavy names in the form only, or accept the server check as the cap and change the criterion. |
| 4c Default "Florian" | Pass | placeholder "Florian"; an empty value signs "With love, Florian" |
| 4d A long value wraps to 2 lines at most, buttons on screen, at 360x740, 390x664 and 375x548 | Pass | 2 lines at all three; buttons on screen |

## 5. No message, no photo

Pass: "For Bert / Your present / It is still being wrapped. Check back soon. / With love, Florian", no photo slot.

## 6. Regression

| Check | Result |
|---|---|
| F4: a wrong drop glides back (0.0 px off); the full level completes with touch | Pass |
| F6: unknown token gives `demo-unknown`, `#abc123` gives `demo-invalid`, no token gives `demo-none`; demo present card "For you" | Pass |
| No console errors in any run | Pass |

## Screenshots

![Reveal card, Anna](02-reveal-card-anna.png)
![Photo viewer](03-photo-viewer.png)
![Back to the room](04-back-to-room.png)
![Play again armed](05-play-again-armed.png)
![Start card after Play again](06-play-again-start-card.png)
![360x740](07-reveal-max-360x740.png) ![390x664](07-reveal-max-390x664.png) ![375x548](07-reveal-max-375x548.png) ![360x600](07-reveal-max-360x600.png)
![Room tag at the start spot, 390x664, 11 placed](18a-room-tag-start-390x664-closeup.png)
![Room tag at the target](18b-room-tag-target-closeup.png)
![Loading, Almost there](09-loading-almost-there.png)
![Error card](12-error-card.png)
![After Try again](13-after-try-again.png)
![Reduced motion card](15-reduced-motion-card.png)
![No message, no photo](17-no-message-no-photo.png)

Names, tokens and photos are throwaway test data. The raw run output is [results.json](results.json); it marks 5 items as failed, and the follow-up run ([extra-results.json](extra-results.json)) shows those were measurement artefacts:
- F5e and R17 were timed from the wrong event (the evaluate call or pointerdown instead of pointerup or click). Retimed from the right event, they pass.
- R18b used the tag's rotated bounding box. Its rotated corner overlaps the mug's box, but the painted tag covers 0 mug pixels.
- R9@360x600: 144 px is what the spec's `--photo-min` formula gives at 600 px tall.

## Notes

- **WebKit / Safari still untested.** This container only has Chromium. Safari remains the open risk: a real iPhone run is needed.
- On a hanging network, the photo fetch that started with the level times out 15 s after the level loaded. If the player takes more than 5 s to tidy, which is always, that fetch has already failed by the tap. `load()` then starts a fresh fetch on the tap, and the 10 s reveal timeout applies to that one. I tested the 5 s and 10 s states that way: the first photo request fails, the second is held.
- At 375x548 the 280-character message shows about 1.5 lines above the fade before scrolling. That matches the spec (the photo keeps its minimum), but it's tight.

## Retest on `12b8a1a` (2026-12-21, 18:15 CET)

The builder fixed 4b. I re-checked 4b and ran a smoke test ([f7smoke.cjs](f7smoke.cjs), [retest-12b8a1a.json](retest-12b8a1a.json)). `npm test` 56/56.

| Check | Result | Evidence |
|---|---|---|
| 4b Form caps "Signed by" at 40 | **Pass** | `maxlength=40`; typing 45 letters keeps 40 |
| 4a Server still caps at 40 | Pass | 41 gives 400; a typed 40-character value is stored |
| Smoke: token loads the start card, the level completes with touch at 390x844, the reveal shows "For Anna", the message and "With love, Florian, Sofie, Lotte, Bram and grandma!" on 2 lines | Pass | screenshot 20 |
| No console errors | Pass | |

**F7 + F5 overall: PASS at `12b8a1a`** (WebKit / real iPhone still open).

![Signed by capped at 40](19-signed-by-form-40.png)
![Smoke reveal on 12b8a1a](20-smoke-reveal-12b8a1a.png)
