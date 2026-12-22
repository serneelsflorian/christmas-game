# F21 test report: music on by default (issue #58, PR 59)

**Verdict: PASS**, measured in headless Chromium. iPhone behaviour stays a caveat: the playback session, the silent switch and a real slow `resume()` can only be judged on Florian's phone.

- **Build:** PR 59 at head `f6f0caf`, which is stacked on the F18 PR 55 commits. Built with `VITE_BASE=/play/`. Unit tests: 226 of 226 pass.
- **How:** Playwright Chromium with the iPhone 13 profile and touch through CDP. An audio probe counts AudioContexts and their user-activation state, logs every scheduled note and reads the output level. A fake `navigator.audioSession` records its `type`.
- **Scripts:** [`f21test.cjs`](f21test.cjs) and [`f21f17.cjs`](f21f17.cjs) (the F17 music e2e). Results: [`f21-results.json`](f21-results.json) and [`f17-on-pr59-results.json`](f17-on-pr59-results.json).

## Results

| # | Check | Result |
|---|---|---|
| A1 | Fresh device: the start card toggle shows **on**. For 2.5 s after load nothing happens: no AudioContext, no notes, session `auto`, nothing stored. | PASS |
| A2 | The "Start tidying" tap starts the music. One AudioContext is created inside the tap (user activation active), the session switches to `playback`, the level peaks at 0.09 and the HUD toggle shows on. Storage still holds **nothing**. | PASS |
| A3 | A plain Start schedules no note twice: 12 notes, 0 duplicates. | PASS |
| A4 | After playing with the default and reloading, nothing is stored and the toggle is still on. The default is never written. | PASS |
| B1 | Turning the default off on the start card stores `off`, makes no AudioContext and no sound, and Start stays silent. | PASS |
| B2 | A stored `off` wins across two reloads: toggle off, Start silent with no context, session `auto`. | PASS |
| B3 | Turning it on again stores `on` and plays at once. | PASS |
| B4 | A junk stored value (`maybe`) and blocked storage (private mode) both mean on. With blocked storage, a turn-off still holds for the visit. No errors. | PASS |
| C1 | Card toggle turned on, then "Start tidying" 0, 30, 80 or 200 ms later, plus a fresh device going off, on, then Start. Each case gives one AudioContext, **0 duplicate notes**, the same first-second note count as a plain Start (6), sound, and the HUD on. | PASS |

**The double-start check works.** In Chromium, `resume()` resolves at once, so neither main nor the PR doubles a note in a plain run. To reach the race, the probe can mimic iOS: the context starts `suspended` and `resume()` takes 400 ms (`SLOW=400`). With that:

- **main** (`dce8b10`) schedules the first notes twice: 2 duplicate notes in all 4 gaps;
- **PR 59** schedules 0 duplicates.

So the fix in `37f4bd6` is what prevents the doubled first notes.

## F17 rules unchanged (music e2e)

Every F17 flow starts by turning the music on with a tap, so these sessions start from a stored `off` (the old default). All 7 pass on PR 59:

- **A1:** `playback` is set before the context is created, inside the tap, and goes back to `auto` once the music is off.
- **A2:** a remembered `on` waits for the Start tap.
- **B1 to B5:** an outside interruption is never resumed by a stray tap. The toggle revives it, and a second tap turns it off. A plain suspend resumes on the next tap. On the start card, only Start brings it back. Hiding the page and showing it again does not resume it.

## Regression (game, tips, jigsaw)

The F18 suite was run on PR 59 for tips, the jigsaw, and all 5 rooms in both modes: 41 of 42 pass. The one miss is the known 2 px G2 jigsaw coach overlap.

The B16 and H checks assumed music starts off. With `MUSIC_DEFAULT_ON=1` they expect on first and still pass. B16: "Now playing" during a tip, then the tip text returns. H: the music toggles in every room.

## Caveats

- **Real iPhone:** a first visit should now play music on "Start tidying" even with the silent switch on, using the F17 playback session. A podcast that is playing will pause.
- **People who never touched the toggle:** they now get music on every visit, unless they turn it off once.
EOF
