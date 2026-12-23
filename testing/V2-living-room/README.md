# V2 test report: living room with rendered 3D art (issue #67, PR 77)

**Verdict: PASS.** The room plays to the present in both modes, all 24 things can be recognised without a label, and cards without the preview flag are identical to main. Still needed before it goes live: Florian's approval on a real iPhone.

- **Build:** PR 77 at head `dec0707` against main `b51622c`. Unit tests: 288 of 288 pass.
- **How:** headless Chromium, iPhone 13 profile (3x screen), touch through CDP, opened with `/play/?look=new#<token>`. The scripts are the ones in [V1-rendered-scenes](../V1-rendered-scenes/), plus `vlag.cjs` from the F18 test.

![Start](screenshots/start.jpg) ![Halfway](screenshots/halfway.jpg) ![Finished](screenshots/finished.jpg)

## Results

| Check | Result |
|---|---|
| Full plays, normal and easy, at 390 x 844, 360 x 740 and 390 x 664 | 6 of 6 end tidy, no console errors |
| Coach, tips, held thing, jigsaw, reveal, opened present, desktop | pass, one recipient per mode |
| Cards without the flag against main | 206 frames of the six rooms and their screens, **0** differing pixels |
| Blind item test | 24 of 24 recognised, both lying and upright |
| Pattern hooks at 390 px in the dark start state | 7 of 7 matched, in greyscale too |
| Sharpness | room and front 2.5x, things 3x (the draft room was 1x) |
| Paints while a thing moves, 4x CPU throttle | **0**, also after asking for a tip |
| Images loaded | 818 KB in normal and 790 KB in easy, including a present or jigsaw photo of 108 or 180 KB. Budget: 1.5 MB |
| Whole page | 1542 KB in normal, 1514 KB in easy |
| Slow or failing images | 11 of 11 cases end playable |

## Blind item test

A reviewer who had seen no names or code got two numbered sheets, first the things lying down, then upright. The two greeting cards were a guess while lying: they look like a matchbox or a small book. Upright, both were named as Christmas cards with certainty. The wrapping paper roll was "fairly sure" both times. Every other thing was "sure".

The sheets are cut out of the game screen, so straight cut edges on them come from the crop. The sheet also shows the closed and the opened present on top of each other. The game never does that.

## Pattern hooks

The same reviewer matched the seven hooks to the stockings and baubles, first in greyscale and then in colour. They had been told that three hooks belong to stockings and four to baubles, so this is a little easier than in the game.

Light to dark contrast inside each hook, for the final art, the draft and the current flat room:

| Hook | Final | Draft | Flat |
|---|---|---|---|
| Bauble, blue snowflake | 3.2 | 3.8 | 3.5 |
| Bauble, zigzag | 6.1 | not comparable | not comparable |
| Bauble, dots on a band | 7.0 | 3.7 | 4.1 |
| Bauble, stripes | 3.9 | 1.9 | 2.1 |
| Stocking, dots | 5.4 | 4.1 | 4.1 |
| Stocking, snowflake | 2.5 | 1.9 | 2.1 |
| Stocking, holly | 5.7 | 4.9 | 4.7 |

The zigzag hook moved in the final art, so the same crop does not hit it in the other two. The snowflake stocking hook is the weakest, and still clearer than in the flat room.

![Hooks: final, draft and flat, each in colour and greyscale](screenshots/pattern-hooks.png)

## Paints, 4x CPU throttle

| Phase | Flat room on main | Rendered room |
|---|---|---|
| Moving a thing, with no tip, a first tip or a second tip | 0 | **0** |
| Pick-up | 1 to 2 frames, 4 to 6 ms raster | 4 frames, 1 to 3 ms raster |
| Drop on a wrong place | 1 to 3 frames, 14 to 15 ms raster | 4 to 7 frames, 4 to 11 ms raster |
| Drop on its spot | 7 to 9 frames, 25 to 27 ms raster | 10 to 12 frames, 14 to 18 ms raster |

## Slow connection and failing images

| Case | Shown | Ready after |
|---|---|---|
| Normal connection | rendered | 1.5 s |
| 1.6 Mbit/s | rendered | 9 s |
| 400 kbit/s | rendered | 34 s |
| 120 kbit/s | flat | 88 s |
| One image fails once | rendered | 4.2 s |
| Missing, corrupt or failing images, or the connection drops | flat | 3.7 to 4.5 s |
| One or all images never arrive | flat | 16 to 18 s |

Eleven pages loaded at once, so the short times are on the high side.

## Small points, not blocking

- Lying down, the two greeting cards read as a small book or matchbox.
- The snowflake on the blue stocking hook is thicker than the one on the stocking itself.

## Not covered

- Smoothness and colours on a real iPhone.
