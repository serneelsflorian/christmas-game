# F14 photo jigsaw engine: test report

- **Feature:** F14 dynamic photo jigsaw (issue #29), PR #32, branch `feature/f14-jigsaw`, head **bd190f7**
- **Baseline for regression:** main at afb1b29 (F11 merged)
- **Date:** 22 Dec 2026
- **Tester:** tester thread (Claude)
- **Verdict: PASS** (behaviour and security; looks were out of scope)

## How it was tested

Everything ran in the cloud container, because this branch is not deployed yet.

- **Build and unit tests:** `npm ci`, `npm test` (117 of 117 pass) and `VITE_BASE=/play/ npm run build`.
- **Server:** `npm start` on :5174 with `PUBLIC_HOST=nestchristmas.scaffoldes.be`, a throwaway admin password and a fresh `DATA_DIR`.
- **Admin and API checks:** Playwright Chromium, script [f14api.cjs](f14api.cjs), results in [api-results.json](api-results.json).
- **Game checks:** Playwright Chromium with the iPhone 13 profile at **390x844 @2x**. Touch goes through CDP `Input.dispatchTouchEvent`. Script [f14play.cjs](f14play.cjs), results in [play-results.json](play-results.json).
- **Regression against main:** [f11capture.cjs](f11capture.cjs) captures frozen-motion frames on both builds. Results are in [regression/](regression/).
- **Test photos:**
  - landscape 1200x800 (Anna's jigsaw)
  - portrait 900x1200 (Bert's jigsaw)
  - a JPEG with camera, GPS and comment EXIF
  - a PNG with text chunks
  - an 11.3 MB JPEG
  - a text file named .jpg

Test recipients:

| Recipient | Difficulty | Jigsaw photo | Present |
|---|---|---|---|
| Anna | normal | landscape | message and photo |
| Bert | easy | portrait | none |
| Carl | normal | none | message and photo |
| Dora | easy | uploaded, then removed | message only; scene later set to an unknown id |

## Results

### 1. Admin jigsaw photo upload (12/12 checks PASS)

| # | Check | Result |
|---|---|---|
| 1a | The level page has its own "Jigsaw photo (optional)" block. It has the same accepted types as the present photo and a CSRF field. | PASS ([01](screens/01-admin-no-jigsaw.jpg)) |
| 1b | An 11.3 MB photo is refused with HTTP 413 ("larger than 8 MB"), and nothing is stored. | PASS ([02](screens/02-admin-jigsaw-too-big.jpg)) |
| 1c | A text file named .jpg is refused with HTTP 400, and nothing is stored. | PASS |
| 1d | The photo is stored as `DATA_DIR/jigsaw/<id>.jpg` with mode 600, and nothing goes to `photos/`. EXIF tags 271, 272, 274, 34853 (GPS) and 37510 become only 274 (orientation). No camera or comment strings remain. The page shows "Jigsaw photo saved." | PASS ([03](screens/03-admin-jigsaw-saved.jpg)) |
| 1e | Replacing jpg with png removes the old file and strips the PNG text chunks. Replacing png with jpg leaves exactly one file. | PASS |
| 1f | These are all refused, and the file stays unchanged: a wrong CSRF token (403), a foreign Origin (403), no session (401), and a forged remove (403). | PASS |
| 1f2 | Control: the same upload with the right token and Origin is accepted (303 to `?saved=jigsaw`). | PASS |
| 1g | The admin preview works when logged in (200). It is refused without a session (401). On the public name it is an empty 404. | PASS |
| 1h | The present photo and the jigsaw photo are independent: separate folders, separate record keys, different bytes. | PASS |
| 1i | Remove deletes the record key and the file and leaves the token, message and difficulty untouched. | PASS ([05](screens/05-admin-jigsaw-removed.jpg)) |
| 1j | The admin list adds "jigsaw" to the summary line only for recipients that have one. | PASS ([04](screens/04-admin-list-summary.jpg)) |

### 2. Level API and POST /play/api/jigsaw (8/8 PASS)

| # | Check | Result |
|---|---|---|
| 2a | `jigsaw:{"hasPhoto":true}` appears only for Anna and Bert. Carl and Dora have no `jigsaw` key. | PASS |
| 2b | `/api/jigsaw` returns exactly the token's own file: Anna gets hers and Bert gets his. Anna's `/api/photo` still returns her present photo, not the jigsaw. | PASS |
| 2c | These all get the same `404 {"error":"not_found"}`, byte for byte: an unknown 22-character token, `abc`, an empty token, no token, a number, Carl (present photo but no jigsaw) and Dora (jigsaw removed). | PASS |
| 2c2 | Broken JSON gets `400 bad_json`, the same as `/api/photo` and `/api/level` already do. No token is involved. | PASS |
| 2d | The token is accepted only in the JSON body. GET `?token=` gives 405. POST with `?token=` and `{}` gives 404. A form body gives 415. Cross-site gives 403. | PASS |
| 2e | `/play/api/jigsaw` answers on the public name, so the live game can reach it. | PASS |
| 2f | 20 random well-formed tokens all get 404 and no image. | PASS |
| 2g | Without a jigsaw, the level body is byte-identical to main for Carl ([level-vs-main.txt](regression/level-vs-main.txt)). | PASS |

Two notes on 2g:

- Dora's body differs only in her message, because step 5 changed it after the F14 body was saved.
- Rollback is safe: main, run on the F14 data file, ignores the `jigsaw` key and gives Anna her normal level.

### 3. Jigsaw in the game, touch at 390x844 (13/13 PASS)

| # | Check | Result |
|---|---|---|
| 3a | The present tap opens the jigsaw, not the present. The title, the "0 of 35 pieces in place" status and "Skip the puzzle" show. Every piece is on screen, and the page does not scroll. | PASS ([10](screens/10-anna-jigsaw-start.jpg)) |
| 3b | Normal gives 7 x 5 = **35 pieces** for the landscape photo. | PASS |
| 3c | Dropped 5 units off its right neighbour's spot in the tray, a piece snaps flush and joins it. It is not placed on the board. | PASS ([11](screens/11-anna-neighbours-joined.jpg)) |
| 3d | The joined pair moves as one group. | PASS |
| 3e | Dropped 0.6 piece away from its board spot, a piece stays loose. Dropped 0.15 away, it snaps exactly into place (0.00, 0.00), and the status counts it. | PASS ([12](screens/12-anna-one-placed.jpg)) |
| 3f | A placed piece is locked: dragging it does not move it. | PASS |
| 3g | Solved completely with touch (33 drags). The page shows "Well done!" and then the present opens with message and photo. The jigsaw closes. No console errors. | PASS ([13](screens/13-anna-solved.jpg), [14](screens/14-anna-reveal-after-jigsaw.jpg)) |
| 3h | There is one jigsaw request, made at level load, before the tap. | PASS |
| 3i | After solving, closing the card and tapping the present again opens the present directly. No second jigsaw appears. | PASS |
| 3j | The cut differs per play: 3 plays of the same recipient gave 3 different sets of piece shapes. | PASS ([15](screens/15-anna-second-play-other-cut.jpg)) |
| 3k | Easy gives 3 x 4 = **12 pieces** for the portrait photo, all on screen. | PASS ([16](screens/16-bert-easy-start.jpg)) |
| 3l | The easy jigsaw was completed with touch, and the present opens. | PASS ([17](screens/17-bert-reveal.jpg)) |
| 3m | "Skip the puzzle" opens the present. | PASS ([18](screens/18-skip-opens-present.jpg)) |

### 4. Failed or slow jigsaw photo, and the no-jigsaw regression (7/7 PASS)

| # | Check | Result |
|---|---|---|
| 4a | The jigsaw request fails on the network: the present opens directly, with no jigsaw and no console errors. | PASS ([20](screens/20-jigsaw-fetch-fails.jpg)) |
| 4b | The jigsaw photo was removed after the level loaded (404): the present opens directly. | PASS ([21](screens/21-jigsaw-404.jpg)) |
| 4c | The jigsaw photo does not decode (bad bytes sent as image/jpeg): the present opens directly. | PASS ([22](screens/22-jigsaw-broken-image.jpg)) |
| 4d | Still loading at the tap: "Getting your puzzle ready…" shows, and after the 6 s wait the present opens without the jigsaw. | PASS ([23](screens/23-jigsaw-slow-skipped.jpg)) |
| 4e | The photo arrives 1.5 s after the tap: the loading note shows, then the jigsaw. | PASS ([24](screens/24-jigsaw-slow-arrives.jpg)) |
| 4f | No jigsaw photo (Carl): there is no jigsaw request at all, and the present opens as on main. | PASS ([25](screens/25-carl-no-jigsaw.jpg)) |
| 4g | Pixel regression against main, with no jigsaw photos: **14 of 14 frames are pixel-identical**. That covers the start card, the room at 0, 3 and 11 items, "All tidy", the reveal and back to the room, for Anna (normal) and Bert (easy). Placement trace, counters and card text are identical too. | PASS ([pixel-compare.txt](regression/pixel-compare.txt)) |

### 5. Unknown stored scene (1/1 PASS)

Dora's stored scene was set to `north-pole-2030` in the recipients file.

- Her level page shows "Scene not available in this version, saving keeps it." inside the picker, with no radio checked.
- Saving a changed message keeps `scene: "north-pole-2030"`.
- The game gets `living-room`.

PASS ([06](screens/06-admin-unknown-scene-note.jpg)).

## Observations (not failures)

1. **[Certain] The jigsaw photo shares the present photo's 15 s request timeout, counted from level load.** Two cases skip the jigsaw:
   - A photo slower than 15 s on a bad connection skips the jigsaw, which is the designed fallback.
   - In 4d and 4e the test stretched that timeout (only there) so that the step's own 6 s wait could be measured. Otherwise the room took more than 15 s to tidy in the script.

   A real recipient spends minutes in the room, so a normal photo has long arrived by the tap.
2. **[Certain] On easy, the 12 large pieces overlap heavily in the tray** ([16](screens/16-bert-easy-start.jpg)). Some pieces start partly under others. The puzzle was still solvable with touch. This is a looks point for the designer, not a behaviour failure.
3. **[Certain] "Play again" was not tested.** The code resets the step, so the next present tap should cut a fresh jigsaw. Only the case after solving and closing the card was tested (3i).

## Not covered

- **Real iPhone and Safari (WebKit).** Not available in the container. This is the same open risk as F4 to F11. Touch was emulated in Chromium.
- **Production.** The feature is not deployed. Rerun in Florian's Chrome after merge if wanted.
