# PR 25 test report: present copy fix (F7)

- PR: [#25](https://github.com/serneelsflorian/christmas-game/pull/25), branch `fix/f7-present-copy` at **`7f394e4`** (Refs #6)
- Date: 2026-12-21, 18:30 CET
- Environment: local server (`VITE_BASE=/play/` build), throwaway admin password, empty data folder; headless Chromium (Playwright) emulating an iPhone with touch. Photo failures are simulated by intercepting `POST /play/api/photo`. Script: [pr25test.cjs](pr25test.cjs). `npm test`: 61 pass, 0 fail.
- **Result: PASS** (11 of 11, [results.json](results.json))

| # | Check | Result | Evidence |
|---|---|---|---|
| 1 | Photo but no message: photo shown, no message block, no "still being wrapped" | Pass | card reads "For Photo Only / Your present / With love, Florian"; photo 300 px; no message block (screenshot 01) |
| 2 | No message, no photo: "Your present is still being wrapped. Come back soon!" | Pass | screenshot 02 |
| 3a | Early photo load still pending at the tap, then fails on the network (2.5 s after the tap): the waiting reveal fetches once more and shows the photo | Pass | photo requests at −12.1 s (level start) and +2.5 s (fresh fetch); photo shown, no error card. The only console line is the browser's own `net::ERR_FAILED` for the aborted request |
| 3b | Early load already failed before the tap: fetched again on the tap and shown | Pass | requests at −12.0 s and +1.2 s; photo shown |
| 3c | Both fetches fail: error card "The ribbon is stuck", and only one extra fetch (no loop) | Pass | 2 requests in total |
| 4 | Message + photo at 390x844, 430x932, 360x600 | Pass | photo 218 / 218 / 194 px, message shown, card and buttons on screen, no console errors |
| 4 | Message only at 390x844, 430x932, 360x600 | Pass | message shown, no photo, no placeholder, card and buttons on screen |

## Screenshots

![Photo only](01-photo-only.png)
![Empty present](02-empty-present.png)
![Photo after a refetch](03a-refetch-after-pending-fail.png)
![Both fetches fail](03c-both-fail-error.png)
![Message + photo 360x600](04-both-360x600.png)
![Message only 430x932](05-message-only-430x932.png)

Names, tokens and photos are throwaway test data. WebKit / real iPhone still not covered.
