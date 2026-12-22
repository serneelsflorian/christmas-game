# F16 furniture twitch and F17 music on iPhone: test report

- **Features:** F16 (#49) furniture dim without a CSS filter, and the dragged item on its own layer. F17 (#50) iOS audio session "playback" and the interruption rules.
- **PR:** #51, head **cf148c8**, up to date with main (a8a9cad)
- **Date:** 22 Dec 2026
- **Tester:** tester thread (Claude), Playwright Chromium (iPhone 13 profile, touch through CDP). No WebKit or real iPhone.
- **Build:** OK. Unit tests 169/169.
- **Verdict: PASS.** Everything that can be checked in Chromium passes. The iPhone-only effects are caveats for Florian after the merge (see the end).

## F16: dimmed furniture matches main

Main (a8a9cad, port 5175) and the PR (port 5174) were captured with the same data, at 390x844 and DPR 2 with motion frozen, in each scene. The `--progress` value was set to 0 (fully dimmed), 0.5 and 1 (lit).

| Scene | Max difference (of 255) | Pixels over 10 | Over 10 off edges | Max off edges |
|---|---|---|---|---|
| Living room | 9 | 0 | 0 | 2 |
| Living room, easy | 7 | 0 | 0 | 2 |
| Kitchen | 11 | 1 | 0 | 1 |
| Attic | 10 | 0 | 0 | 4 |
| Porch | 12 | 1 | 0 | 3 |
| Kids' bedroom | 9 | 0 | 0 | 2 |

The table shows the worst of the three progress values. Lit frames (progress 1) differ by at most 8, and by 0 to 1 on average. **The builder's "at most 10/255, on edges only" holds.** The only two pixels over 10 (11 and 12) sit on art edges, and away from edges no pixel differs by more than 4. Mean difference is 0.06 to 0.09 at progress 0. Data: `data/f16-pixel-diff-main-vs-pr.json`. Side by side (main, PR, difference × 8): `screens/compare-living-room-p0.png`, `screens/compare-porch-p0.png`.

## F16: no repaint while dragging along the left edge

I dragged an item in each of the 5 scenes. The path went down the left edge (x 40 CSS px) from its start to y 260 and back, then swept sideways from x 10 to 170: 83 touch moves at 16 ms. I recorded a Chromium performance trace (`devtools.timeline`) during the drag.

| | Paint events | Raster tasks | PrePaint / Layerize / UpdateLayer |
|---|---|---|---|
| Main, every scene | 0 | 0 | 166 / 165 / 328 |
| PR, every scene | 0 | 0 | 166 / 165 / 328 |

- **Control:** the same trace categories record 9 to 10 Paint events and 18 to 20 raster tasks for the Start tap and a toast. So the trace does catch paints, and the drag really causes none.
- **Frame compare:** I took 13 screenshots during a left-edge drag in the living room. Outside the dragged item, nothing changes frame to frame, and main and the PR are identical. The only changed pixels follow the item's own trail.
- **Conclusion:** Chromium already composites the drag without repainting the furniture, in main as well as the PR. So Chromium cannot show the iPhone twitch either before or after the fix. The PR does not add any repaint. Whether the twitch is gone on iPhone is a caveat (see the end).

## F16 and the music: drag, snap and play regression, 61/61

| Suite | Result |
|---|---|
| Music e2e (`f15test.cjs`: off by default, toggles, keyboard, remembered on and off, page hidden, no clashing notes, jigsaw, reveal, Play again, mask ids, no audio requests) | 15/15 |
| Living room (`f12test.cjs`: exact spot, wrong drops, ring, decoys, candle, idle help, touch solve to the reveal, token, admin, easy + jigsaw + F7) | 11/11 |
| Kitchen, normal and easy (key matching, decoys, touch solves, easy radii) | 8/8 |
| Attic, normal and easy (and lantern glow) | 9/9 |
| Porch, normal and easy (and lantern glow) | 9/9 |
| Kids' bedroom, normal and easy (and nightlight glow) | 9/9 |

Data: `regression/`.

## F17: audio session and interruptions

Chromium has no `navigator.audioSession`, so the test installs a stand-in with the same `type` property that logs every change. It also logs AudioContext creation and every `resume()` call. An iOS "interrupted" state is simulated by really suspending the context, reporting `state: 'interrupted'` and firing `statechange`.

| # | Check | Result |
|---|---|---|
| A1 | The session is "auto" before. On the toggle tap it becomes **"playback" before the AudioContext is created**, and the music plays. After the toggle is turned off it stays "playback" through the 400 ms fade, then goes back to **"auto"** once suspended. Turned on again, it is "playback" again, with the same context. Log: `session=playback > new AudioContext > session=auto > session=playback > resume()` | PASS |
| A2 | Remembered on: on load the session stays "auto" and no context exists. The "Start tidying" tap sets "playback" and the music plays | PASS |
| B1 | Interrupted from outside: the toggle stays on, and the music is silent. Stray input makes **0 resume() calls**: a floor tap, a tap on an item, a drag and drop, a Tab key. One toggle tap brings it back. It is still on and stored "on", the session is "playback", and the music is audible | PASS |
| B2 | After a second interruption, the toggle revives it. The next tap turns it off, and the session goes back to "auto" | PASS |
| B3 | A plain "suspended" stop (not an outside interruption) still resumes on the next tap anywhere, as before | PASS |
| B4 | Interrupted on the start card: a stray tap doesn't resume it; the **"Start tidying" tap does** | PASS |
| B5 | Interrupted, then the page hidden and shown again: there's no automatic resume, and no resume on a stray tap. The toggle brings it back | PASS |

The output level is read through an analyser. While the context is suspended or interrupted, the analyser keeps its last buffer, so the context state is the measure there, not the level.

Data: `data/f17-results.json`. Screen: `screens/F17-interrupted-after-stray-taps.png`.

## Caveats: iPhone only, for Florian after the merge

1. **The twitch:** drag something slowly over the furniture at the left (armchair, chair, horse, planter, bed) and check that it no longer shimmers. Chromium never showed it.
2. **Music with the silent switch on:** with the ring/silent switch on, turn the music on. It should be audible. The session-type logic is tested, but not iOS's actual reaction to it.
3. **A podcast or other audio:** with a podcast playing, turn the music on. The podcast pauses, as expected with "playback". Then play the podcast again from the lock screen while the game is open. The game's music should stay quiet while you tap around, until you tap the music toggle or Start.
4. On iOS older than 16.4 there is no `audioSession`, so the music still follows the silent switch (by design).

## Files

- `f16cap.cjs` and `f16diff.py`: the frame capture and pixel compare
- `f16paint.cjs` and `f16ctl.cjs`: the paint trace and its control
- `f17test.cjs`: the audio session and interruption test
- `data/`, `regression/` and `screens/`: the results and screenshots
