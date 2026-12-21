# F6 test report: recipient levels

- Issue: [#13](https://github.com/serneelsflorian/christmas-game/issues/13), PR [#21](https://github.com/serneelsflorian/christmas-game/pull/21)
- Tested build: branch `feature/f6-recipient-levels` at **`d12d310`** (the PR head after the design review: 280-character message, 4 line breaks, new demo copy)
- Date: 2026-12-21, 16:50 CET
- Environment: local server (`VITE_BASE=/play/ npm run build && npm start`) with a throwaway `ADMIN_PASSWORD` and an empty `DATA_DIR`; headless Chromium (Playwright). Game checks on an emulated iPhone 13 (390x844, touch). Pages check: the default (Pages) build served as `https://serneelsflorian.github.io/christmas-game/` through request interception. Scripts: [f6test.cjs](f6test.cjs), [bench.mts](bench.mts). `npm test`: 52 pass, 0 fail.
- Result: **PASS**, 27 of 27 checks ([results.json](results.json))

## 1. Admin "Level and present…" page

| Check | Result |
|---|---|
| Page per recipient, linked from the admin list | Pass |
| Greeting, difficulty (easy) and message save, and show again after a reload | Pass, stored in `recipients.json` too |
| Message cap 280 characters: form `maxlength=280`, server refuses 281 (400, "The message is longer than 280 characters."), accepts 280 | Pass |
| Message cap 4 line breaks: the admin states it; the server refuses 5 breaks (400, "…more than 4 line breaks (at most 5 lines)") and accepts 4 | Pass. The form has no script, so the line-break limit only shows up after a save, as a server error |
| Photo over 8 MB refused (11.3 MB JPEG gives 413 "larger than 8 MB", nothing stored) | Pass |
| JPEG metadata stripped: upload with camera make and model, GPS, a user comment and orientation 6. Stored file's EXIF is only `{Orientation: 6}`; no camera, GPS or comment bytes left; pixels not re-encoded | Pass. Orientation is kept on purpose (minimal EXIF block) so phone photos stay upright; the reveal shows the photo rotated correctly |
| PNG metadata stripped: `tEXt` comment and GPS chunks removed (no `tEXt`/`iTXt`/`zTXt`/`eXIf` left) | Pass |

Test inputs: [inputs/exif.jpg](inputs/exif.jpg), [inputs/meta.png](inputs/meta.png). The 11.3 MB file was random noise and isn't committed.

## 2. A valid `/play/#token`

| Check | Result |
|---|---|
| Start card shows "Merry Christmas, Anna!" and her greeting | Pass |
| Difficulty easy gives 8 items, counter `0 / 8` | Pass |
| Level completes with touch at 390x844; reveal shows "For Anna", her message and her photo (blob: URL) | Pass |
| No console errors | Pass |

## 3. Unknown or malformed tokens

| Check | Result |
|---|---|
| 10 variants (unknown 22-char, another unknown, too short, too long, bad characters, empty, a number, no token, another key, token with a space) all get HTTP 200, 15 bytes, `{"found":false}`, byte-identical | Pass ([api-responses.txt](api-responses.txt)) |
| Photo API: unknown, malformed and known-without-photo all get the same `404 {"error":"not_found"}` | Pass |
| HTTP timing, 20 interleaved each: medians known 1.51 ms, unknown 1.42 ms, malformed 1.53 ms (noise, no pattern) | Pass |
| Lookup timing, `findByToken` 2,000 interleaved each: known 731 ns, unknown 717 ns, malformed 715 ns ([bench.txt](bench.txt)) | Pass. A 5,000-character string is about 0.2 µs slower (hashing), but the API body is capped at 1 KB and the token at 256 chars, and length says nothing about existence |
| Demo fallback: unknown token gives `demo-unknown`, `#abc123` gives `demo-invalid`, no token gives `demo-none`, each with the demo note and no console errors | Pass |

## 4. Token handling

| Check | Result |
|---|---|
| Game sends the token only in the JSON body of `POST /play/api/level` and `/play/api/photo`; no request URL contains it | Pass |
| `GET ?token=` gives 405; a form-encoded body gives 415; `POST ?token=…` with `{}` gives `{"found":false}` (query ignored); a cross-site request gives 403 with no CORS headers | Pass |
| Each token returns only its own recipient (Anna's response has no Bert data, and neither has an id or token) | Pass |
| Server log after the whole run has no token | Pass (the server logs no requests at all) |

## 5. Loading, start card, demo, Pages

| Check | Result |
|---|---|
| "Loading your card…" note shows while `/api/level` is slow (1.5 s delay injected) | Pass |
| Start card, then "Start tidying", at 390x844 with touch | Pass |
| Pages preview (`*.github.io`): straight to the demo with the "could not be loaded" note, no API call, no errors, demo level of 12 items starts | Pass |

## Screenshots

![Admin level page](01-admin-level-page.png)
![Message too long](01b-message-too-long.png)
![Photo too big](02-photo-too-big.png)
![Loading note](03-loading-note.png)
![Start card for Anna](04-start-card-anna.png)
![All tidy, easy level](05-anna-all-tidy.png)
![Anna's present](06-anna-present.png)
![Demo for an unknown token](07-demo-unknown.png)
![Demo for a malformed token](08-demo-malformed.png)
![Demo with no token](09-demo-no-token.png)
![Pages preview demo](10-pages-preview-demo.png)

The names, tokens and photo here are throwaway test data.

## Notes

- The API rate limit (60 requests per client per 10 minutes) is real and works: my first run hit it with a timing loop and the game then fell back to `demo-unavailable`, as designed. The final run restarts the server before the timing step. A family behind one home IP that reloads a lot is unlikely to hit 60 requests in 10 minutes.
- Not run in Florian's Chrome or on a real iPhone: this branch only runs locally until it's merged and deployed.
