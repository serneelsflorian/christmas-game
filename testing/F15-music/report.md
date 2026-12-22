# F15 music: test report

- **Feature:** F15 music (issue #30), PR #40, branch `feature/f15-music`, head **62424f3** (on current main, F12 included)
- **Spec:** docs/design/style-guide.md section 14
- **Date:** 22 Dec 2026
- **Tester:** tester thread (Claude), Playwright Chromium (iPhone 13 profile, touch through CDP). No WebKit here, so a real iPhone is unverified.
- **Build:** `VITE_BASE=/play/ npm run build` OK, unit tests 146/146.
- **Retest at 74b0da6: PASS.** See [Retest at 74b0da6](#retest-at-74b0da6) at the end.
- **Verdict at 62424f3: FAIL on one point: on the start card, the "music off" icon shows only its slash.** The notes are missing. 15 of 16 F15 checks pass, and the F12, F14 and F7 regression passes 13 of 13.

## The fail

![Start card off icon: as shipped (left) and with its own mask id (right)](screens/F-compare.png)

On a first visit, the start card's toggle (off, the default) shows a bare diagonal line, not crossed-out notes. This is the first thing every recipient sees, and a lone slash doesn't say "music".

**Cause:** both copies of `icon-music-off.svg` carry the same `<mask id="cg-music-off-cut">`. Style guide §14.1 calls this "fine", but the card's `url(#cg-music-off-cut)` resolves to the first copy in the DOM, which is the room HUD's. Under the start card the HUD is `visibility: hidden` (`.game.is-intro .hud`). The mask inherits that, so it masks out everything and only the unmasked slash is drawn. Probe in `f15mask.cjs`: giving the card's copy its own mask id brings the notes back (right half of the image above).

**Where it shows (Chromium):**

| Place | Result | Screen |
|---|---|---|
| Start card, off | slash only | `screens/A1-start-card-music-off.png`, `M1-card-off-icon.png` |
| Room HUD, off | correct | `M2-hud-off-icon.png` |
| Jigsaw HUD, off | correct (the HUD copy it borrows is visible) | `M3-jigsaw-off-icon.png` |

The start card after "Play again" is the same case, because the HUD is hidden again under it.

**Fix options:**
- A unique mask id per copy, for example by adding a counter when the button paints.
- One shared, always-rendered SVG sprite holding the mask.
- `mask { visibility: visible }` on the toggle's icon.

Then, check the card on a first visit.

## Results

| # | Check | Result |
|---|---|---|
| 1a | Off by default: no AudioContext and no oscillator on the start card (2 s) or after "Start tidying" (1.5 s); nothing stored | PASS |
| 1b | Toggles on the start card (top-right, `aria-label` "Music", `aria-pressed` false) and in the room HUD right slot, [restart] [counter] [music], 44 px | PASS |
| 1c | Layout at 360: card toggle 25 px clear of the eyebrow text and 18 px above the title, counter centred, "Takes about 5 minutes." with a jigsaw. Sway on; under reduced motion, no sway | PASS (2 sizes) |
| 2a | A touch tap on the HUD toggle creates one AudioContext inside the tap (user activation active). It runs with audible output (peak 0.09), the toast reads "♪ Now playing: Jingle Bells", the button is gold-light with the on icon, and `cg-music` = "on" | PASS |
| 2b | A second tap fades out and suspends; `cg-music` = "off" | PASS |
| 2c | Keyboard: Enter turns it on, Space turns it off, with the same context | PASS |
| 2d | The card toggle is the same setting: it plays at once, and after "Start tidying" the HUD shows on and the music keeps playing | PASS |
| 2e | Page hidden: the context is suspended and no new notes are scheduled. Visible again: running and audible. *Simulated `visibilitychange`, because headless Chromium does not hide a tab.* | PASS |
| 2f | No clashing notes: one melodic voice, no two note starts closer than 0.227 s (an eighth at 132 bpm), across the hide and resume | PASS |
| 2g | Remembered on: after a reload the card shows on, but no AudioContext exists on load. Music starts on the "Start tidying" tap, with no "Now playing" toast | PASS |
| 2h | Remembered off: after a reload, "Start tidying" creates no AudioContext | PASS |
| 2i | Plays through the tidy-up, the puzzle card and the jigsaw. The jigsaw HUD has its own toggle and Tab goes Peek, then Music (after "Solve it for me"). Off and on there works, with the toast in the jigsaw | PASS |
| 2j | Plays on the reveal, through "Play again", on the new start card and in the new room. One AudioContext the whole time, no clashes (57 notes) | PASS |
| 3 | No audio requests: no media type, no audio content type, no audio URL, every request to the test server. `dist/` holds no audio files. `src/music` has no fetch or `<audio>`: it is a Web Audio synth (triangle plus sine, low-pass, master gain 0.16) | PASS |
| M | The off icon is whole in every place | **FAIL** (start card) |

Melodies (`src/music/melodies.ts`): Jingle Bells (Pierpont, 1857), Deck the Halls (traditional Welsh), Silent Night (Gruber, 1818) and We Wish You a Merry Christmas (traditional English). All four compositions are public domain, written out note by note, with no recording.

### Regression (f12test.cjs: normal, normaljig, regress): 13/13 PASS

F12:
- normal 24 items, exact spot, ring after 2 wrong drops, decoys and basket, candle, idle help at 24.5 s and 44.4 s
- touch solve to the reveal
- "Takes about 3 minutes." without a jigsaw and "5" with one
- normal + jigsaw to the reveal

F14:
- easy + jigsaw to the reveal

F7:
- back to the room and reopen

Other:
- demo and unknown token
- F11 admin

Data: `regression/f12-results.json`.

## Not covered

- A real iPhone: WebKit isn't available here. That covers the iOS `ambient` session, the silent switch, interruption by a call or Siri, and tap-to-resume. The resume logic has unit tests (resume.test.ts).
- A real tab switch: hiding was simulated.
- Loudness on a phone speaker: I measured the output level, but nobody listened.

## Files

- `f15test.cjs`: the test (Playwright, AudioContext probe, analyser on the destination, oscillator log)
- `f15mask.cjs`: the mask probe
- `f15-results.json`: the checks and their data
- `screens/`: the screenshots


## Retest at 74b0da6

- **Head:** 74b0da6 ("give each painted music icon its own mask id"). Build OK, unit tests 147/147.
- **Verdict: PASS.** All 10 retest checks pass.

![Off icon: start card, room HUD, jigsaw HUD](retest-74b0da6/M-compare.png)

**The off icon:**
- On the start card, in the room HUD and in the jigsaw HUD it now shows the notes and the slash.
- Every painted mask id is unique (`cg-music-off-cut-1`, `cg-music-off-cut-3`).
- Each icon's `mask="url(#…)"` points to its own copy, and none of the masks is hidden.

**Smoke of the toggle in all three places (1a, 1b, 2a to 2c, 2i, 2j, 3), all PASS:**
- It is off by default, with no AudioContext before a tap.
- The card and HUD toggles work by touch and by keyboard.
- The jigsaw toggle works, and Tab goes Peek, then Music.
- It plays through the reveal and "Play again" with one context and no clashing notes.
- There are no audio requests.

Data: `retest-74b0da6/results.json`.
