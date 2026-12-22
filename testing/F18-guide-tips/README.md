# F18 test report: how-to-play guide and tips (issue #47, PR 53)

**Verdict: PASS**, with one minor deviation (G2, 2 px) and two observations. 69 of 70 browser checks pass.

- Build tested: PR 53 at head `9795f66`, built with `VITE_BASE=/play/ npm run build`, served by `npm start` on a local throwaway data dir.
- Unit tests: `npm test` 208 / 208 pass.
- Browser: Playwright Chromium, iPhone 13 profile with touch through CDP. Notches are simulated by forcing `--safe-top` and `--safe-bottom` (47/34, 24/0, 20/0), which is what the game reads. That simulation is not a real iPhone.
- Spec: `docs/design/guide.md`, including the builder's readings in section 13.
- Script: [`f18test.cjs`](f18test.cjs). Raw results: [`f18-results.json`](f18-results.json), [`F-cover-sweep.json`](F-cover-sweep.json), [`F6-bubble-8-left.json`](F6-bubble-8-left.json), [`D-timing-log.json`](D-timing-log.json).

## Results by area

### A. Coach (first play, once per device per mode)

Checks A1 to A11: all PASS.

- **A1** First play shows a ring on every loose thing, 23 of 23, including the hidden starts (book, stocking and spinning top behind or under furniture). The locked present has no ring and its badge hops. The two-row coach shows and there is no start toast. Screenshot: `A1-anna-coach-first-play.png`.
- **A2** A tap on the empty room or on the panel does not close the coach.
- **A3** A grab closes the coach and its rings and picks the thing up at once. Closing within 4 s writes no "seen".
- **A4** After that early close, a reload shows the coach again.
- **A5** "seen" is written after the coach has shown for 4 s. The coach itself has no timer and stays up.
- **A6** Escape closes the coach.
- **A7** A later play shows no coach and no toast. Rings show for 4 s, then go.
- **A8** Restart after "seen" brings no coach, and the rings show again.
- **A9** The coach flag works:
  - `/play/?coach#<token>` shows the coach.
  - `/play?coach#<token>` redirects to `/play/?coach#<token>`, keeping the flag and the token.
  - `?coach=0` turns it off.
  - The stored "seen" is kept.
- **A10** Per mode: once the normal coach is seen, an easy card on the same device still shows the easy coach ("on its outline").

### B. Bulb, bubble and tips (normal, living room)

Checks B0 to B18: all PASS.

- **B1** The bulb rings all 23 remaining things, the 4 decoys included. The title reads "23 things left, then the big present". The two buttons sit side by side, each 142 × 52.
- **B2** Rings stay while the bubble is open, stay 4 s after it closes, then go.
- **B3** A press on a thing closes the bubble and picks the thing up. No rings show while it is held.
- **B4** Tip 1 goes to the first item of `help.order` (the small present). Its area holds the whole spot inside the clear part, R 84, with the centre 22 units off the spot. The toast reads "Take the small present into the light."
- **B5** Holding the tip's thing:
  - The gold ring and its hole fade.
  - The held thing is **not dimmed**. Its pixels are identical with the spotlight hidden, while a control thing outside the light does change.
- **B6** A wrong drop inside the light keeps tip 1 and the gold ring comes back. The basket text (first wrong drop) shows over the tip text, then the tip text returns. This follows the 2.7 priority.
- **B7** Bulb during tip 1 gives tip 2 at once: the spot ring is on its own spot, the area edge is gone, and the toast reads "Here is the spot."
- **B8** Bulb during tip 2 ends the tip and brings back the rings and the bubble.
- **B9** The ladder from 4.1 works: tip 1 on A, grab B ends the tip, B dropped wrongly, then the tip gives tip 1 on B. The bulb then gives tip 2 on B.
- **B10** The basket ring and its text show on the first wrong drop only, once per play.
- **B11** A correct drop ends the tip.
- **B12** Decoy: a wrong-dropped decoy gets tip 1 on the basket area. The bulb then rings the whole basket with "This one has no spot. It goes here."
- **B13** Touching the locked present makes the badge hop and shows the lock text for 2.5 s.
- **B14** "How to play" brings the coach back. It survives an empty-room tap and closes on Escape.
- **B15** Restart pressed while the bubble shows closes the bubble, then "Tap again to start over" shows.
- **B16** Turning music on during a tip shows "♪ Now playing", then the tip text comes back.
- **B17** Keyboard and screen reader:
  - Tab reaches the chip.
  - Enter opens the bubble with focus on "Give me a tip".
  - Escape closes it and returns focus to the chip.
  - The chip has its aria-label and aria-haspopup, and the bubble has role dialog.

### C. Easy

Checks C1 to C3: all PASS.

- **C1** Easy shows the spot at once, with no area.
- **C2** Look-alike case: the gold bauble was put in the red bauble's spot. A tip on the red bauble points at the free gold spot, never the taken one, and dropping there places it. Screenshot: `C2-easy-lookalike-tip.png`.

### D. Timings

Four plays ran in parallel for 100 s each. All PASS.

| Check | Measured |
|---|---|
| D1 normal nudge, nothing before it, no automatic ring | 30.1 s, 0 rings after the start rings |
| D2 stuck toast due at 60 s while a drag is held (57 to 64 s) | no toast during the drag; shown 1.0 s after the drop, once |
| D3 easy nudge / stuck toast | 20.1 s / 50.1 s, once |
| D4 tip showing for 100 s | stuck toast never shown; the bulb nudged at 31.5 s |
| D5 correct drop at 35.2 s | nudge off within 1.2 s, back at 66.0 s |

### E. Wrong drops

Check E1: PASS in the attic and in the kitchen.

- The first wrong drop rings the basket with its text. The kitchen says "crate".
- A second wrong drop of the same thing nudges at once, and the basket text does not repeat.

### F. Placement rule and notch-safe toasts

Sweep: 5 rooms × 2 modes × 3 sizes (390×844, 360×740, 390×664), each with and without insets, for 60 frames. All PASS except the F3 observation.

- **F1** The coach covers at most **19.9 %** of any ring or thing. The game's own figure matches my independent measure from the ring and art boxes. The coach never sits above the header zone.
- **F2** Kitchen normal: the coach moves below the top cupboard (y 238 / 241 / 210 / 190) wherever the top slot would cover the spatula and whisk. Worst cover is 19.9 %. Screenshot: `F-kitchen-coach-390x844-safe47-34.png`.
- **F4** Tip toasts sit below safe-top + 68 in every frame, for example y 115 at a 47 px inset, and cover 0 % of the gold ring and the place.
- **F5** The pill with the chip clears restart and music by at least 34 px. No console errors.
- **F6** The help bubble with 8 things left (the design's case) was tested over 30 frames. The worst cover is 18 %. It moves exactly where the design says: porch at y 222 (360×740, safe 24) and y 198 (390×664).

### G. Jigsaw

Checks G1, G3 to G7: PASS. G2: minor deviation.

- **G1** Kira, normal, landscape photo, 24 pieces:
  - The three-row coach is centred on the board.
  - The edge slots glow, ending at opacity 1.
  - No hint toast shows.
  - `cg-guide:jigsaw-normal=seen` is written after 4 s.
- **G1** Kemal, easy, 12 pieces: the second row reads "Match each piece to the faint photo." and there is no edge glow.
- **G3** The first lift closes the coach and the glow.
- **G4** The bulb shows "24 pieces left". Tip 1 scrolls the tray to the piece, rings its cell (in view, not clipped) and dims the board outside an area, with "This piece goes in the light.". The bulb then gives tip 2 on the slot with "Here is its spot."
- **G5** "Solve it for me" appears at about 60 s while a tip is on and takes the pill slot, while the slot light stays.
- **G7** A later easy jigsaw shows no coach, but the F14 hint toast "Drag the pieces into the frame."
- **G2 minor deviation:** on Kira's 4-row landscape board (rows 57 px), the 118 px coach spans y 217 to 335 over a board of 162 to 390. It overlaps the top and bottom edge rows by **2 px each**, mostly the tabs that stick into the middle rows. See `G1-Kira-jig-coach.png`. The spec says those rows stay fully in view. Visually the rows are still readable. The portrait board (Kemal) is fully clear.

### H. Regression

All 10 PASS. Each room was played in both modes: living room, kitchen, attic, porch and bedroom. In every play:

- the level plays to "All tidy!", the chip goes and the present opens;
- the music toggle works;
- the token in the URL is unchanged;
- there are no console errors.

### I. Reduced motion and greyscale

- **I1** PASS. With reduced motion:
  - the rings show without pop or breathe loops;
  - the badge does not hop;
  - the spotlight jumps to the spot;
  - the spot ring is static.
- **I2** Greyscale on the porch (`I2-*.png`): the rings, the open chip and the spotlight with its dotted edge stay clearly readable.

## Observations (not failures)

1. **Help bubble with every thing still loose, porch normal on short screens.** The bubble covers up to **77 %** of a thing:
   - 34.7 % at 390×664;
   - 42.9 % at 360×740 with a 24 px inset;
   - 77.3 % at 390×664 with a 20 px inset (y 178).

   The design measured the bubble with 8 left, and that case passes (F6). But a player who taps the bulb right at the start on an iPhone SE-sized screen gets a panel over a porch thing. No position in the slot passes there, so the rule falls back to the smallest worst cover, as designed.
2. **No real-device check.** The notches were simulated through the CSS variables. Florian should still look at the coach and the tip toast once on a real iPhone.

## Not covered

- A screen reader's actual speech: only the ARIA attributes and live regions were checked.
- A deuteranopia filter: only greyscale was checked.
- Blocked storage (private Safari).

## Post-merge FAIL: dragging with a tip on lags (reported by Florian on 22 Dec, main at a31160d)

**Verdict changed to FAIL.** Florian reported that after "Give me a tip", dragging the thing lags badly, while a drag without a tip is smooth. My frame checks above missed this because desktop Chromium holds 60 fps either way. The paint trace shows the cause.

Measured with [`f18lag.cjs`](f18lag.cjs): living room, iPhone 13 profile, CPU 4x throttled, 90 touch moves over 1.5 s.

| Case | Paints | Paint area | Layouts |
|---|---|---|---|
| Drag, no tip | 0 | 0 | 0 |
| Drag, tip 1 | 542 (2 per frame: `#document` + `svg.g-rings`) | 178 Mpx | 271 (1 per frame) |
| Drag, tip 2 | 558 | 184 Mpx | 279 |
| No drag, tip on (idle 1.5 s) | 176 (2 per frame) | 58 Mpx | 88 |

- **Cause.** The tip's gold ring keeps its infinite SVG animations: the sparkle `spark-twinkle` (`.g-ring .spark`, 1.6 s infinite). Tip 2 also has the `.g-spot` pulse. Animating an element inside the stage-sized `svg.g-rings` repaints that SVG and the whole document layer (the room art under it) every frame. On an iPhone that is a full-room vector repaint at 60 Hz while the finger moves. The animation keeps running while the ring is held at `opacity: 0`.
- **Confirmed by isolation:**
  - `.g-rings * { animation: none }` gives 0 paints and 0 layouts during the drag.
  - Hiding the spotlight changes nothing, so the mask is not the cost.
  - `will-change: transform` on `.g-rings` makes it worse.
- **Smallest fix that measures clean:** `.g-tip.is-held, .g-tip.is-held * { animation: none }`, which stops the held ring's animations. That gives 0 paints during the drag in tip 1 and tip 2. Tip 2 still runs one layout per frame from the `.g-spot` pulse.
- **Remaining cost:** while a tip shows and nothing is held, the room still repaints every frame (the twinkle and the pulse). That drains battery and can stutter. Better: run the twinkle and pulse on a small composited HTML element, or keep them finite like the ring's two breaths.

## Retest: PR 54 at head 06a07f5 — PASS (22 Dec)

PR 54 fixes the drag lag and adds a compact help bubble.

- **Lag** ([`f18lag.cjs`](f18lag.cjs), CPU 4x throttled):

  | Case | Paints | Layouts |
  |---|---|---|
  | Drag, no tip | 0 | 0 |
  | Drag, tip 1 | 0 | 0 |
  | Drag, tip 2 | 0 | 0 |
  | Idle, tip 1 | 0 | 0 |
  | Idle, tip 2 | 0 | 0 |

  Before the fix, a drag with a tip on made 542 paints and 271 layouts. The rings are now small HTML boxes (`.g-ring-fx`), animated by transform and opacity only.
- **Full F18 suite** ([`f18test.cjs`](f18test.cjs), updated for the `.g-spot` box): 69 of 70 pass. The results are in [`retest-pr54/f18-results.json`](retest-pr54/f18-results.json). The suite covers:
  - the coach, the bulb, the tip ladder, the decoy and the easy look-alike;
  - timings for the nudge, the stuck toast, drags and tips;
  - the placement rule over 60 frames with notch insets;
  - the jigsaw guide;
  - 10 regression plays.

  Unit tests: 209 of 209 pass.
- **Compact bubble** ([`compact.cjs`](compact.cjs), [`retest-pr54/compact-sweep.json`](retest-pr54/compact-sweep.json)): 5 rooms in normal mode with everything loose, at 3 sizes, each with and without insets.
  - The compact bubble (76 px, buttons only, still 52 px tall) is used only in the 3 porch frames where the full one fits nowhere: 360×740 with safe 24, and 390×664 with safe 0 and safe 20.
  - In those frames the cover drops from 43 %, 35 % and 77 % to 0 %.
  - Every other frame keeps the full 110 px bubble with its title.
  - The worst cover with everything loose is now 19.9 %. With 8 left it is still 18 %.
  - It is readable: see `retest-pr54/screenshots/compact-porch-390x664-safe20-0.png`.
  - Note: the compact form has no visible count title. That is fine for a short screen, but a different look from the full bubble.
- **Unchanged:** G2. The landscape jigsaw coach still overlaps the edge rows by 2 px, which is minor and was reported before.
- **Still open:** one look on a real iPhone. The lag only showed up on a phone, and this pass is measured in Chromium paint traces.

## Retest: PR 55 at head 233ac75 — PASS (22 Dec)

Florian still saw lag on his iPhone when the gold ring appears and on release onto the spot. PR 55 replaces the SVG mask with a canvas dim, painted once per tip, and makes drops cheaper.

**Whole sequence** ([`f18seq.cjs`](f18seq.cjs)): living room at CPU 6x. The tip is opened, then its thing is dragged onto its spot and left to settle. Each cell is paints, then the spotlight's share of them.

| Phase | main dce8b10 (no tip / tip 1 / tip 2) | PR 55 (no tip / tip 1 / tip 2) |
|---|---|---|
| Tip tap and ring appear | 10 / 18 (spotlight 1) / 79 (spotlight 28) | 10 / 19 (spotlight 1) / 35 (spotlight 2, plus one paint each for the 3 narrowing canvases) |
| Grab and drag | 3 / 30 (spotlight 12) / 32 (spotlight 13) | 3 / 7 (spotlight 0) / 7 (spotlight 0) |
| Drop on spot and settle | 92 / 89 / 94 | **22 / 23 / 22**, spotlight 0. The counter fill no longer repaints the header. |

- **Spotlight paints:** once per tip, and never during the grab, the drag, the drop or the settle. Pass bar met.
- **Long tasks at tip-1 appear:** 5 runs each. The longest task with no tip was 30, 50, 51, 56 and 90 ms (median 51). With tip 1 it was 55, 90, 94, 107 and 117 ms (median 94). That makes tip 1 about **43 ms longer** in Chromium, close to the builder's 47 ms. As agreed, this is reported but not failed: the iPhone is the real check for this cost.

**Visuals vs main** ([`f18vis.cjs`](f18vis.cjs), motion frozen): tip 1 and tip 2 in all 5 rooms, plus easy mode.

- The only differences are the dash phase of the dotted area edge and anti-aliasing at a few pixels. See `retest-pr55/screenshots/cmp-*.png` (main, PR, diff).
- Tip 2, easy mode and the basket area match to max 30, at most 27 px over 10.
- Overlapping holes (bedroom, train engine next to its area) look the same as on main.

**Full F18 suite:** 69 of 70 pass. The only miss is the known 2 px G2 overlap. The script's selectors were updated for `.g-area-box` and `.g-thing-patch`. The suite covers:

- the coach;
- the bulb and the tip ladder;
- the held thing staying undimmed (pixel check);
- decoy and easy tips;
- timings;
- the placement sweep over 60 frames;
- the bubble with 8 things left;
- the jigsaw guide;
- regression on 5 rooms × 2 modes.

Unit tests: 217 of 217 pass.

**Test artifact (not a bug):** in one screenshot the basket front was half drawn, right after my B5 pixel check had toggled `.spotlight { visibility }`. The same frame without that toggle (`B5-pre-pix.png`) is complete, and 600 ms later it is complete as well. A player cannot trigger that toggle.

**Still open:** Florian's iPhone. The tip-1 appear long task and WebKit's own canvas cost can only be judged there.
