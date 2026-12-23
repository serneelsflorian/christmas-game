# Test report: the present after the jigsaw, and "Play again" (PR 79)

**Verdict: PASS.** Both bugs happen on main every time and are gone in the fix.

- **Build:** PR 79 at head `b9bb2d2` against main `0be6ff6`. Unit tests on the first commit of the fix (`0dcd57d`, merged with main): 288 of 288 pass.
- **How:** headless Chromium, iPhone 13 profile, touch through CDP, animations on. The script `vopen.cjs` reads the present, the dimming and the card on every frame.

## 1. The present after the jigsaw

| | Main | Fix |
|---|---|---|
| Present between the jigsaw and the card | invisible on every frame, parked in the top left corner | visible on every frame, in the middle of the screen |
| Dimming of the room behind the card | gone | stays |

Top row: main. Middle row: the fix. Bottom row: the fix with `?look=new`.

![Opening frame by frame](screenshots/opening-main-fix-3d.png)

Main was tried with three cards that have a jigsaw (living room flat and 3D, kitchen), plus one with reduced motion, where only the dimming is lost. The fix passes in all of these cases:

| Case | Flat | `?look=new` |
|---|---|---|
| Jigsaw | living room, kitchen, office | living room |
| Jigsaw and a present photo that arrives late: the present stays in place with "Unwrapping your present…" | living room | living room |
| Jigsaw with reduced motion: the room stays dimmed | living room | living room |
| No jigsaw, with a photo | living room | not run |
| No jigsaw, no photo | office | not run |
| Second round after "Play again", with a new jigsaw | living room | not run |

## 2. "Play again"

| Action | Main | Fix |
|---|---|---|
| Two taps 60 or 80 ms apart | restarts at once | asks "Tap again to start over" and stays open |
| Two taps 200 or 350 ms apart | not run | asks and stays open |
| Enter twice on a keyboard | not run | stays open |
| No second tap for 3 s | not run | the button says "Play again" again |
| Second tap after 0.8 s | not run | restarts with 0 things placed |

## 3. The rest of the reveal

- "Back to the room", the opened present and opening the card again work with and without a jigsaw. The jigsaw does not come back when the card is opened again.
- 40 still frames of four cards (coach, tips, jigsaw, card, opened present, desktop): 38 are identical to main. The other two are the card after a jigsaw, where the room behind it is now dimmed, as intended.
- No console errors.

## Also found, not part of this PR

The round restart button in the top left corner of the game has the same double tap problem. Two taps 300 ms apart restart the level at once (seen while testing PR 76; the code on main is unchanged).

## Not covered

- Safari on a real iPhone.
