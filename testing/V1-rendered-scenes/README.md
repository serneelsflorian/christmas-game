# V1 test report: image support for rendered scenes (issue #72, PR 76)

**Verdict: PASS.** Without the preview flag nothing changes: every compared frame of the six live scenes is identical to main. With `/play/?look=new#<token>` the living room plays to the present in both modes, and the card stays playable when images are slow or fail.

- **Build:** PR 76 at head `e1fb81f` against main `73464da`, with `VITE_BASE=/play/`. Unit tests: 285 of 285 pass.
- **Real art:** the PR with `design/scenes/living-room/render/` from `design/v2-living-room` (`3df9c80`), a draft set.
- **How:** headless Chromium, iPhone 13 profile, touch through CDP. Main and the PR ran side by side with the same test data.

## 1. Existing scenes match main

| Frames | Compared | Differing pixels |
|---|---|---|
| Six scenes, normal and easy, at 390 x 844, 360 x 740 and 390 x 664: start card, untidied, half tidy, all tidy | 144 | **0** |
| Coach, bulb bubble, tip 1, tip 2, held item, all tidy, puzzle card, reveal, opened room, desktop: one recipient per scene | 58 | **0** |
| Jigsaw board, four recipients | 4 | **0** with a fixed shuffle |

The jigsaw deals its pieces at random, so those four frames differed in the first run. They match once both builds get the same random numbers. As a control, the comparison catches an item shift of half a pixel.

## 2. Living room with the preview flag

| Check | Placeholder art | Real art |
|---|---|---|
| Normal and easy to all tidy, at three sizes | 6 of 6 | 6 of 6 |
| Coach, tips, jigsaw, reveal, opened room, desktop (Anna normal, Bert easy) | pass | pass |
| Console errors | none | none |

Also passing: `?coach&look=new` shows the coach, `/play?look=new` keeps the flag, and restart puts the lamps out again. A new link opened in the same tab works, also while images are still loading. The flag on a scene without a render shows the flat scene.

## 3. Paints during a drag, 4x CPU throttle

| Phase | Flat scene on main | Rendered, real art |
|---|---|---|
| Moving the item | 0 | **0** |
| Pick-up | 3 paints, 4 to 5 ms raster | 9 paints, 1 to 3 ms raster |
| Drop on a wrong place | 3 to 9 paints, 17 to 20 ms raster | 9 to 15 paints, 4 to 10 ms raster |
| Drop on its spot | 18 to 20 paints, 31 to 32 ms raster | 22 to 24 paints, 16 to 17 ms raster |

Pick-up and release are **not** zero, on main or here. These are single repaints of the item, its shadow, the counter and the sparkles. They do not repeat every frame, and they cost less raster work than the flat scene. The placeholder art gives the same counts, give or take two.

## 4. Slow connection and failing images

Recipient in easy mode with the real art. "Ready" is when "Start tidying" can be tapped, counted from opening the link.

| Case | Shown | Ready after |
|---|---|---|
| Normal connection | rendered | 2.8 s |
| 1.6 Mbit/s | rendered | 8.2 s |
| 400 kbit/s | rendered | 27 s (the card itself after 16 s) |
| 120 kbit/s | rendered | 82 s (the card itself after 48 s) |
| One image fails once | rendered | 3.6 s |
| One image is missing (404) | flat | 4.8 s |
| One image is corrupt | flat | 4.2 s |
| All images fail | flat | 4.5 s |
| Connection drops after 20 images | flat | 5.1 s |
| One image never arrives | flat | 17.5 s |
| No image arrives | flat | 16.4 s |

All 11 cases end playable. The button does nothing while it says "Getting the room ready…". Eleven pages loaded at once here, so the short times are on the high side.

## 5. Load size

| Page | Scene images | Page total |
|---|---|---|
| Flat scenes (36 pages) | no rendered images | 721 to 901 KB (main: 698 to 878 KB) |
| Living room, real art, normal | 408 KB | 1236 KB, with a 108 KB present photo |
| Living room, real art, easy | 309 KB | 1211 KB, with a 180 KB jigsaw photo |

The budget is 1.5 MB for the scene's own images. With a second rendered scene added for the test (a placeholder kitchen), each recipient loaded only their own scene's images: 63 of 63 and 64 of 64.

The game code grew by 21 KB (609 to 630 KB before compression) and every card loads it.

## 6. Runner image

The server ran from a copy of exactly the files the Dockerfile's runner stage copies. The scene folder there holds six `thumb.svg` files and one `thumb.webp`, 452 KB on disk. The admin shows all six thumbnails, and the QR sheet, the cards, a flat card and a rendered card all open with no failed requests. A real `docker build` was not run.

## Not covered

- Smoothness on a real iPhone.
- The art itself. That is V2 (#67).
