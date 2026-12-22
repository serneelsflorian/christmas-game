# F11 test report: scene picker

- Issue: [#26](https://github.com/serneelsflorian/christmas-game/issues/26), PR [#31](https://github.com/serneelsflorian/christmas-game/pull/31)
- Tested build: branch `feature/f11-scene-picker` at **`a6b4dbf`**, compared against main at `beb358c`
- Date: 2026-12-22, 12:00 CET
- Environment: local servers (`VITE_BASE=/play/` builds of main and of the branch), throwaway admin password; headless Chromium (Playwright) emulating an iPhone with touch. `npm test`: 83 pass, 0 fail.
- **Result: PASS.** The Docker image itself could not be built here (see 5). Its runner file layout was checked instead.

## Method

1. Started **main's** server, created two recipients through main's admin: "Anna van Dijk" (normal, greeting, message, photo) and "Bert" (easy, empty present). Recorded 7 frames of each level with motion frozen.
2. Started the **F11** server on a copy of that same data folder (no `scene` fields, written by main) and recorded the same 14 frames with the same inputs.
3. Ran the admin, API and access checks against the F11 server with `PUBLIC_HOST=nestchristmas.scaffoldes.be` ([f11api.cjs](f11api.cjs)).
4. Re-ran the full F7/F5 behaviour suite ([../F7-reveal-F5-finish/f7test.cjs](../F7-reveal-F5-finish/f7test.cjs)) on the F11 build.

## 1. Scene picker in the admin

| Check | Result | Evidence |
|---|---|---|
| Add form shows the picker with a thumbnail; the choice saves; the level API returns it | Pass | one radio "Living room" (checked by default) with `/admin/scenes/living-room.svg` loaded; new recipient stored `scene: "living-room"`, API `"scene":"living-room"`. Screenshot 01 |
| "Level and present…" shows the picker; saving stores the scene and keeps token, message, photo | Pass | screenshot 02 |
| A forged scene id is refused | Pass | add form with "beach": 400 "Unknown scene.", nothing stored; level page with "../../etc": 400, nothing stored |

## 2. Backward compatibility

| Check | Result | Evidence |
|---|---|---|
| Main's `recipients.json` (no `scene`) loads unchanged | Pass | the F11 server didn't rewrite the file (byte-identical after its runs) |
| Those recipients get living-room, and existing tokens still play | Pass | API: Anna `normal`, `living-room`, message and photo intact; Bert `easy`, `living-room`. Both levels play to the reveal |
| Unknown stored id ("beach", or the number 42) falls back to living-room | Pass | the server starts, the API answers `living-room` for both, and the admin lists them |

Observation (not a fail): for a recipient with an unknown stored id, the "Level and present…" page shows **no** radio checked. Saving without picking keeps the unknown value stored, and the recipient still plays living-room. Pre-checking living-room there would be clearer, and harmless while it's the only scene.

## 3. Token format, /play/, found:false, thumbnails

| Check | Result | Evidence |
|---|---|---|
| Token format unchanged | Pass | new token is 22 chars of `[A-Za-z0-9_-]`; old tokens work |
| `{"found":false}` byte-identical, and identical to main | Pass | 5 variants (unknown, short, empty, missing, number) all give 200 `7b22666f756e64223a66616c73657d`, the same bytes main returns |
| `/play/` served | Pass | 200 |
| Thumbnails need the admin login | Pass | logged in: 200 `image/svg+xml` 27 KB; no login: 401; unknown id: 404; `..%2f` traversal: 404 |
| Thumbnails are 404 on the public name | Pass | Host `nestchristmas.scaffoldes.be`: `/admin/scenes/living-room.svg` 404 (even with an admin cookie), dot-segment variant 404, `/play/scenes/…` 404; `/play/` 200 |

## 4. Living-room gameplay matches main

**Pixel match:** 14 of 14 frames are **pixel-identical** between main and F11 ([frames/pixel-compare.txt](frames/pixel-compare.txt)). The frames are the start card, the room at 0, 3 and 11 placed, "All tidy", the reveal card and back to the room, for Anna (12 items) and Bert (easy, 8 items), at 390x844 @2x. Placement order, states, counters and card text are identical too ([frames/meta-main.json](frames/meta-main.json) and [frames/meta-f11.json](frames/meta-f11.json)).

**Behaviour (F4, F5, F7, normal motion):** the full F7 suite gives the **same results as on main**. All checks pass except the same items the F7 report explains:
- F5e, R17a and R17b were timed from pointerdown instead of the click.
- R9@360x600 gets 144 px, as the `--photo-min` formula intends.
- R18b is a rotated bounding box; 0 mug pixels are covered.
- "5" checks for the pre-PR 25 copy. The card correctly shows "Your present is still being wrapped. Come back soon!".

The numbers match the main run within a few ms. See [f7-regression-results.json](f7-regression-results.json).

## 5. Docker

**Not built.** The Docker daemon runs here, but Docker Hub answered `429 Too Many Requests` for `node:22-alpine`. With the same image taken from Google's mirror, `npm ci` inside the build can't reach the npm registry through this sandbox's proxy. So the image build is for the builder to confirm after merge.

What I checked instead: I copied **exactly the files the runner stage copies**:
- package files plus `npm ci --omit=dev`
- `dist`
- `server`
- `src/tokenFormat.ts`, `src/levelConfig.ts`, `src/sceneList.ts`
- `design/scenes`
- `scripts/env-from-files.sh`

Then I started the server with the image's command and `NODE_ENV=production`. `/healthz` ok, the level API returns `scene`, the admin picker's thumbnail loads (200 `image/svg+xml`), and `/play/` gives 200 ([runnercheck.cjs](runnercheck.cjs)). So the Dockerfile's COPY list covers the new imports and the thumbnails.

## Screenshots

![Add form with scene picker](01-admin-add-form-scene-picker.png)
![Level page with scene picker](02-admin-level-page-scene-picker.png)
![Unknown stored scene: no radio checked](03-admin-unknown-scene.png)
![F11: Anna start card](frames/Anna-1-start-card.png)
![F11: Anna 11 placed](frames/Anna-4-room-11.png)
![F11: Bert reveal](frames/Bert-6-reveal.png)

Names, tokens and photos are throwaway test data. WebKit / real iPhone still not covered.
