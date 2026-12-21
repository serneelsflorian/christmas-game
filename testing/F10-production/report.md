# F10 test report: production deploy

- Issue: [#15](https://github.com/serneelsflorian/christmas-game/issues/15)
- Tested: https://nestchristmas.scaffoldes.be/play/ (bundle `index-CcS1NGgp.js`), main at `5a71753`
- Date: 2026-12-21, 17:05 CET
- Browser: Florian's Chrome on macOS via Claude in Chrome, window 500 x 763 CSS px portrait (Chrome's minimum width), mouse input
- Result: **PASS**, with the viewport caveat below

## Pass criteria

| # | Criterion | Result |
|---|-----------|--------|
| 1 | `/play/` loads over HTTPS | Pass: 200 over HTTP/2, title "A christmas card for you", 12 items, counter `0 / 12` |
| 2 | `/play/#abc123` loads over HTTPS | Pass: hash kept, the game renders the same |
| 3 | Mobile viewport | Pass at 500 x 763 portrait: the stage fits, no horizontal overflow. Not 390 px and no touch emulation (see notes) |
| 4 | No console errors | Pass: none from the site (only the extension's own log) |
| 5 | The full F4 level can be completed | Pass: mug dropped on a tree spot glided back; the locked present wouldn't place; all 11 items snapped in (3/12 … 11/12); the present unlocked with "The big present goes under the tree"; placing it gave "All tidy!"; "Tap to open" showed the reveal placeholder |
| 6 | `/` returns 404 on the public name | Pass: 404 |
| 7 | `/admin` returns 404 on the public name | Pass: 404 (also `/admin/login`, `/admin/cards`) |

Also: `/play/` sends `Content-Security-Policy` with `frame-ancestors 'none'` and `X-Frame-Options: DENY`. Fonts load from `/play/assets/` or are inlined as data URIs, with no external hosts.

Admin: https://nestchristmas-admin.scaffoldes.be/admin is reachable from Florian's Chrome and shows the "Christmas game admin" login. I didn't log in, because the production password isn't something the tester enters.

## Screenshots (Florian's Chrome)

![Start](01-start-chrome.jpg)
![11 / 12, present unlocked](02-present-unlocked-11-of-12.jpg)
![All tidy](03-all-tidy.jpg)
![Reveal placeholder](04-reveal-placeholder.jpg)

## Notes

- Chrome won't make a window narrower than about 500 px, and the site refuses to be framed, so the 390 px iframe trick from F0 doesn't work here. The 390 x 844 touch run from F4 couldn't be repeated against production either: the test container's network doesn't allow this host. The production code is the F4 build, which passed at 390 x 844 with touch.
- A real phone scan (Android and iPhone) against production is still the open check.
