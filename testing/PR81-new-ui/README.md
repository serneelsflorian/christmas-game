# Test report: new buttons, cards and texts behind the preview link (PR 81, V8)

**Verdict: PASS for merging.** Nothing changes on a normal link, and the new look works from start card to present. **Two things to fix before the new look goes live (PR 82):** the first explanation covers its own example on small phones in two rooms, and "Start tidying" is mostly off screen on a phone held sideways.

- **Build:** tested at `8fe8ec8`. The later head `09d52bf` only merges main and changes no files outside `testing/`. Compared with PR 80 (`7c0d541`), which is now on main. Unit tests: 293 of 293 pass.
- **How:** headless Chromium, iPhone 13 profile, touch through CDP. "New look" means `/play/?look=new#<token>`.
- **Not tested:** Safari and a real iPhone. How smooth the opening feels is for Florian's phone check.

## Findings, both only with the new look

### 1. The first explanation covers the thing it is explaining (fix before PR 82)

On a screen of 390x664, which is an iPhone with Safari's bars showing, the card on the porch lies over 64 % of the example thing. The hand that shows the drag is behind the card. The game's own rule is at most 20 % (guide 2.8), and the game logs its own warning here.

| Room, normal mode | 390x844 | 390x664 | 360x740 |
|---|---|---|---|
| Porch | 3 % (14 % with a notch) | **64 %** | **43 %** |
| Attic | 0 % (19 % with a notch) | **33 %** | 17 % |
| Living room, kitchen, bedroom | at most 19 % | at most 19 % | at most 18 % |

Easy mode is 0 % in all five rooms. The office was not in this measurement. See `4-finding-coach-covers-the-example.jpg` (old look, porch, attic).

### 2. Held sideways, "Start tidying" is mostly off screen (fix before PR 82)

At 844x340 with a short name, 18 px of the button is visible. In the old look 42 px is. With a long name neither look shows the button at all, and the page cannot scroll, so the player has to turn the phone. The old look has this problem too, but the picture on the new card makes it worse. See `5-finding-sideways.jpg`.

### Minor, no fix needed to merge

- If the new button pictures fail while the room's pictures load, everything stays playable, but "Start over", the bulb and the music button show no icon (`6-ui-images-fail.jpg`).
- On a 320 px wide screen a 40-character name on the present's tag ends in "...". The start card shows it in full.

## Normal links

| Check | Result |
|---|---|
| Six rooms, both modes, three phone sizes | 144 frames, **0** differing pixels |
| Coach, tips, jigsaw, card, opened present and desktop, six cards | 62 frames, **0** differing pixels |

## New look

| Check | Result |
|---|---|
| Played to the present | living room in normal and easy, with and without jigsaw, reduced motion, slow photo, played twice; kitchen, attic, porch, bedroom and office once each. No errors |
| Opening after a jigsaw | the present is visible in every measured frame |
| "Play again" | double taps and Enter twice only ask; a tap after 0.8 s restarts |
| Tip rules (F18) | all hold, apart from finding 1 and the texts and shapes that V8 changes on purpose |
| Lights for what is left | 23 of 23, three of them behind furniture; all go away again |
| "Solve it for me" | appears after 60 s; double taps of 60, 250 and 450 ms only ask; the question goes after 3 s or a press elsewhere; a second tap after 0.9 s solves it |
| Dragging a thing, without a tip and with tip 1 and 2 | **0** paints |
| Dragging a jigsaw piece, without a tip and with tip 1 and 2 | **0** paints, normal and easy |
| Waiting without touching, with and without a tip | **0** paints |
| Photo does not load | "The ribbon is stuck", "Try again" opens the present; a missing photo gives "The bow got tangled" |
| Wrong link, no link, server away | the demo card with the right explanation |
| 40-character names and senders, 280-character messages, accents | nothing outside the card at 320x568, 390x664 and 390x844; everything reachable by scrolling |
| Slow or failing pictures and fonts | 16 of 16 cases end playable; a present also opens with all new pictures blocked |
| Hit area of the buttons, start card and room | all at least 44x44 px (smallest 46x46), at 390 and 320 px wide. "Solve it for me" 154x44 |
| Text contrast, start card, counter and bulb card | lowest 6.1 to 1 |

The single-picture cases (missing, corrupt, hanging) hit a button picture here, not a room picture. A failing room picture was tested on PR 80, and the all-fail cases still give the flat room.

One case was cut short: with fonts that never arrive, my screenshot tool waits for them too. Fonts that fail were tested and fall back to system fonts.

## Load size, living room with a photo

| | Normal link | New look |
|---|---|---|
| Pictures | 709 KB | 869 KB |
| Fonts | 58 KB | 66 KB |
| Code and styles | 710 KB | 710 KB |

The new styles are in the shared style file, which is 33 KB larger for everybody.

## Files

`1-room.jpg` and `2-puzzle-and-error-card.jpg` show the new look, `3-long-texts.jpg` the longest texts. `results/` has the raw numbers. `results/tip-rules.txt` comes from the F18 test, which still expects the old texts, button height and rings, so its FAIL lines include every change V8 makes on purpose. I went through each one by hand.
