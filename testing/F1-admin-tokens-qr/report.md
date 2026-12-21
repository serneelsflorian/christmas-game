# F1 test report: admin page, tokens and QR codes

- Issue: [#4](https://github.com/serneelsflorian/christmas-game/issues/4), PR [#17](https://github.com/serneelsflorian/christmas-game/pull/17)
- Tested build: branch `feature/f1-admin-tokens` at `23b0448`
- Date: 2026-12-21, 15:40 CET
- Environment: local server (`npm run build && npm start`, 127.0.0.1:5174) with a throwaway generated `ADMIN_PASSWORD` and `PUBLIC_BASE_URL=https://nestchristmas.scaffoldes.be/play/`, driven by headless Chromium (Playwright). Script: [f1test.cjs](f1test.cjs)
- Result: **PASS**

## Pass criteria

| # | Criterion | Result |
|---|-----------|--------|
| 1 | Wrong password is refused | Pass: stays on login (401), no admin UI |
| 1b | Admin URLs blocked without login | Pass: `/admin/sheet` answers 401 |
| 2 | Right password gets in | Pass |
| 3 | Adding names works | Pass: Anna, Bert, Céline added, then Dirk |
| 4 | Removing names works | Pass: Bert removed via confirm page |
| 5 | Token stable on reload | Pass |
| 6 | Token stable after adding another name | Pass |
| 7 | Token stable after removing another name | Pass |
| 7b | Token stable after server restart | Pass: `private/recipients.json` matches tokens shown before restart |
| 8 | Each QR encodes `https://nestchristmas.scaffoldes.be/play/#<22-char token>` | Pass: all 3 PNGs decoded and matched exactly; SVGs served too ([qr-decoded.txt](qr-decoded.txt)) |
| 9 | Printable sheet downloads | Pass: `qr-sheet.html`, 10 KB, 3 codes |
| 10 | Nothing token-bearing tracked by git | Pass: `git status --porcelain` empty after adding names, `git grep` finds no token; data lives in git-ignored `private/` |

Also: `npm test` (server exposure tests) passes, and `/play/` answers 200.

## Screenshots

![Wrong password](01-wrong-password.png)
![Logged in, empty](02-logged-in-empty.png)
![Three names](03-three-names.png)
![Confirm remove](04-confirm-remove.png)
![After removing Bert](05-after-remove.png)
![Printable QR sheet](06-qr-sheet.png)

The tokens in these screenshots come from a throwaway local test run and were never used for a real recipient.

## Notes

- Not run in Florian's Chrome: the server only runs locally and there is no checkout on the Mac, so this test used Chromium in the test container. Same checks, same build. Rerun the Chrome check once the server is deployed.
- The only console error was the browser's "401 Unauthorized" for the wrong-password response, which is expected.
