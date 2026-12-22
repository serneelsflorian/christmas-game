# F14 jigsaw UX: test report

- **Feature:** F14 jigsaw UX (issue #29), PR #35, branch `feature/f14-jigsaw-ux`
- **Commit tested:** head **a4ac0a0**, which includes the designer's two fixes. bd1f219 was run first and gave the same results.
- **Spec:** docs/design/jigsaw.md §3 to §10 and §14
- **Date:** 22 Dec 2026
- **Tester:** tester thread (Claude)
- **Verdict: PASS after the retest at ea3a4b2** (see the end of this report). At a4ac0a0 it was FAIL on two small points. 55 of 58 checks pass. Everything the player feels works.

The two fails:

1. **"Solve it for me" cannot be reached by keyboard before 60 s.** The button is `hidden` until then. §14.4 asks for a skip link: in the DOM from the start, visually hidden until it has keyboard focus. §14.4 says to keep that even after Enter-to-place was ported.
   - Impact: low. A keyboard player can still finish the puzzle with Enter on each piece (4d), and the button joins the Tab cycle at 60 s (4e).
   - If §10 ("Solve it for me (when shown)") is the intended rule instead, this becomes a spec question, not a bug.
2. **The designer's focus-ring fix is incomplete at 360 and 390 wide.** On a piece in the bottom tray row, the 3 px ring loses its bottom 1 px to the scroll box. That box is 6 px larger than the cells, but the ring needs 2 + 3 = 5 px times the tray scale, plus rounding.
   - Pixel check: the side edges are 6 device px thick, the bottom edge only 4.
   - At 430 wide (tray scale 0.77) the ring is complete.
   - A fix: 8 px instead of 6 for the scroll box margin and padding.

## How it was tested

- **Build:** `npm test` (118 of 118 pass), then `VITE_BASE=/play/ npm run build`.
- **Server:** a local server on :5174 with a throwaway admin password.
- **Browser:** Playwright Chromium with the iPhone 13 profile at @2x. Touch goes through CDP `Input.dispatchTouchEvent`, and a `pointercancel` counter runs on the page.
- **Script:** [f14ux.cjs](f14ux.cjs), results in [ux-results.json](ux-results.json).

Recipients:

| Recipient | Difficulty | Jigsaw photo | Present |
|---|---|---|---|
| Eva | normal | 3:4 portrait | |
| Bert | easy | 3:4 portrait | |
| Anna | normal | 4:3 landscape | message and photo |
| Carl | normal | none | |

Sizes: 360x740, 390x844 and 430x932, all portrait.

## Results

### 1. Tray, gestures and no overlap (18/18 PASS)

| Check | 360 normal | 360 easy | 390 normal | 390 easy | 430 normal | 430 easy |
|---|---|---|---|---|---|---|
| 1a: every piece outline is inside its own cell, with zero overlapping outlines or cells, and the board sits above the tray | PASS (2 rows × 92) | PASS | PASS (2 × 100) | PASS | PASS (3 × 88) | PASS |
| 1b: a 10° swipe on a piece scrolls the tray (+228 px) and lifts nothing | PASS | PASS | PASS | PASS | PASS | PASS (all 12 fit, so nothing scrolls) |
| 1c: a 40° diagonal lift stays lifted through a sideways pull, and a 350 ms hold then a sideways pull lifts too. **0 pointercancel.** A piece dropped off its slot goes back to its cell. | PASS | PASS | PASS | PASS | PASS | PASS |

Screens: [L-360-normal](screens/L-360-normal-start.jpg), [L-390-normal](screens/L-390-normal-start.jpg), [L-430-normal](screens/L-430-normal-start.jpg), [L-360-easy](screens/L-360-easy-start.jpg), [L-390-easy](screens/L-390-easy-start.jpg), [L-430-easy](screens/L-430-easy-start.jpg).

**The earlier F14 observation about the easy tray overlapping is fixed:** easy pieces now sit one per cell.

### 2. Count, own-slot snap and seamless solve (14/14 PASS)

| # | Check | Result |
|---|---|---|
| 2a | The normal count follows round(board area / 58²), clamped to 16..35. Easy is 12. Bodies are at least 44 px. | PASS. Normal 3:4 gives 5×7 = 35 at all three widths (61×58, 68×65 and 76×73 px). Normal 4:3 at 390 gives 24. Easy gives 3×4 = 12 at all three. |
| 2b | Dropped exactly on a neighbour's slot, a piece glides back to the tray. Dropped 6 px off its own slot, it snaps in. | PASS at all 6 combinations |
| 2c | Solved completely by touch, at 390 normal (34 drags) and easy (11). After "Solved!", the piece outlines (stroke-opacity) and the slot lines are at 0 and the full photo is at 1, so there are no seams. | PASS ([seamless](screens/F-Eva-solved-seamless.jpg)) |

### 3. Flow (4/4 PASS)

| # | Check | Result |
|---|---|---|
| 3a | Present tap, then the lock badge, then the "One more thing…" card. It is a modal dialog with no close button, Escape does nothing, and focus goes to the title. | PASS ([card](screens/C-anna-puzzle-card.jpg)) |
| 3b | "Solve the puzzle", then the spill. The HUD shows Peek and "0 / 24". The hint "Drag the pieces into the frame." shows, the help button is hidden, and focus is on the first tray piece. | PASS ([jigsaw](screens/C-anna-jigsaw-spilled.jpg)) |
| 3c | "Solved!", then the board folds into the present, then the reveal. The layer is gone about 1.8 s after "Solved!" (spec: 1400 + 620). No console errors. | PASS at 390 normal and easy ([reveal](screens/F-Eva-reveal.jpg)) |

### 4. Peek, "Solve it for me" and keyboard (6/7)

| # | Check | Result |
|---|---|---|
| 4a | Peek toggles the whole photo (`aria-pressed`, opacity 1 / 0), and a lift turns it off. | PASS ([peek](screens/P-peek-on.jpg)) |
| 4b | The Tab trap holds: 60 Tabs and 5 Shift+Tabs never leave the jigsaw. The stops are Peek and the tray pieces. | PASS |
| **4c** | **"Solve it for me" is reachable by keyboard from the start (§14.4 skip link).** | **FAIL.** It is not in the Tab cycle before 60 s (`hidden`). |
| 4d | Enter and Space place the focused piece, and focus moves to the next tray piece. | PASS |
| 4e | "Solve it for me" shows at 60 s, not before, and is then in the Tab cycle. | PASS. It appeared 58.7 s after the 1.4 s spill wait, so about 60 s after the jigsaw opened ([help](screens/H-help-at-60s.jpg)). |
| 4f | "Solve it for me" pressed with the keyboard places every piece, focus goes to the counter, then the present opens. | PASS |
| 4g | Reopening the link on the same device after a solve offers "Solve it for me" at once, after the 4 s hint. | PASS (3.6 s) |

### 5. Earlier items (6/6 PASS)

| # | Check | Result |
|---|---|---|
| 5a | The jigsaw photo fails: no puzzle card, and the present opens as without a jigsaw. | PASS ([shot](screens/G-fetch-fails.jpg)) |
| 5b | The photo is not ready at the gate (request still pending at the tap): it is skipped silently, with no note and no wait. The reveal is up in 1.7 s. | PASS ([shot](screens/G-not-ready-skipped.jpg)) |
| 5e | **Own timeout:** the same request, delivered 25 s after it started (past the present photo's 15 s), is used. After Play again, the next win shows the puzzle card. There was only 1 request. | PASS ([shot](screens/G-delivered-after-25s-then-card.jpg)) |
| 5c | "Play again" goes to the start card. The next win brings the jigsaw again with "Solve it for me" at once (3.6 s, after the hint). | PASS ([start card](screens/A-play-again-start-card.jpg), [jigsaw](screens/A-play-again-jigsaw-help.jpg)) |
| 5d | Every play gets a fresh cut: the Play-again cut differs from the next one. | PASS |
| 5x | The solved flag is `cg-jigsaw:<8 hex>` = 1, and the token itself is not in storage. | PASS |
| (1a) | No tray overlap on easy. | PASS, see section 1 |

### 6. Regression, caption and reduced motion (3/3 PASS, plus the pixel regression)

| # | Check | Result |
|---|---|---|
| 6a | The start caption with a jigsaw is "Takes about 5 minutes." (Anna, and Bert on easy). | PASS ([start card](screens/C-anna-start-card.jpg)) |
| 6b | Without a jigsaw (Carl), the caption is "Takes about 2 minutes.", there is no jigsaw request and no puzzle card, and the present opens as before. | PASS ([shot](screens/R-carl-no-jigsaw-reveal.jpg)) |
| 6d | **Pixel regression against main (e0eea6c), with no jigsaw photo:** 14 of 14 frames are pixel-identical (start card, room at 0, 3 and 11, all tidy, reveal, back to the room; Anna normal and Bert easy). The trace and card text are identical too. | PASS ([pixel-compare.txt](regression/pixel-compare.txt)) |
| 6c | **Reduced motion:** the card has no present and no lock badge, and is interactive 464 ms after the tap. The jigsaw opens with every piece already in the tray (no spill) and the hint at once. Solved with Enter, then "Solved!", then the reveal. | PASS ([card](screens/M-reduced-card.jpg), [jigsaw](screens/M-reduced-jigsaw.jpg), [reveal](screens/M-reduced-reveal.jpg)) |

### Designer fixes in a4ac0a0 (4/6)

| Check | 360 | 390 | 430 |
|---|---|---|---|
| D1: the lock card body does not end on one word (`text-wrap: pretty`) | PASS ("together to open it.") | PASS ("open it.") | PASS ("open it.") |
| D2: on the bottom tray row, there is 12 px below the cells and the focus ring is complete | **FAIL**: the ring is clipped 1 px at the bottom | **FAIL**: the same | PASS |

Screens: [360](screens/D-360-bottom-row-focus.jpg), [390](screens/D-390-bottom-row-focus.jpg), [430](screens/D-430-bottom-row-focus.jpg). The clip is barely visible: the bottom edge is 2 px where the sides are 3.

## Test notes

- One case at 430 failed in 1 of 4 runs while I was building the script. The cause was the test drag, not the game. It went from the tray towards the slot at 17°, which by spec (§6.1, more than 25° to lift) is a tray scroll. The script now pulls the piece up 24 px first, as a finger would, and passes in every run.
- Safari has supported `text-wrap: pretty` only since version 26. On older iPhones, the lock card falls back to normal wrapping, so a single last word is possible there.

## Not covered

- **Real iPhone and Safari (WebKit).** Not available in the container. This is the same open risk as F4 to F14. Chromium emulated the touch.
- **Rotation to landscape mid-jigsaw, and Safari toolbar resizes.** Not run.
- **The music toggle in the jigsaw HUD (F15).** Not on this branch: the HUD showed a spacer.
- **Production.** Not deployed yet.

## Retest at ea3a4b2 (22 Dec 2026): PASS

ea3a4b2 changes only the two failed points: `view.ts` (the skip link) and `style.css` (the 8 px scroll box). Unit tests pass 118 of 118. Results are in [retest-ea3a4b2/ux-results.json](retest-ea3a4b2/ux-results.json).

| # | Check | Result |
|---|---|---|
| 4c | "Solve it for me" is reachable by keyboard from the start. | **PASS** |
| D2 | The bottom tray row's focus ring is complete, with 12 px padding under the cells. | **PASS** at 360, 390 and 430 |
| Smoke | Section 1 to 3 checks at 390 (normal and easy, full touch solve), the flow, Peek and the captions. Also the keyboard checks 4b to 4g, Play again, and the lock card wrap at 3 widths. | **PASS**, 34 of 34 |

Details for 4c:

- The button is first in the dialog's tab order (help, then Peek, then the pieces).
- Unfocused before 60 s, it is 1×1 px with `clip-path: inset(50%)`, so a touch player never sees it.
- With keyboard focus it shows at 134×36 in its slot, between the board (bottom 556) and the tray (top 608). See [screenshot](retest-ea3a4b2/K-help-skip-link-focused.jpg).
- It still shows for everyone at about 60 s (4e).

Details for D2: the ring bottom is now inside the scroll box at every width. At 360 the ring ends at 735 and the box at 736. At 390 they are 839.2 and 840. At 430 they are 926.1 and 928. In pixels, the bottom edge is as thick as the sides at 360 (6/6 device px) and at 430 (4/4). At 390 it is 5/6, which is antialiasing at tray scale 0.97, not a clip. Screens: [360](retest-ea3a4b2/D-360-bottom-row-focus.jpg), [390](retest-ea3a4b2/D-390-bottom-row-focus.jpg), [430](retest-ea3a4b2/D-430-bottom-row-focus.jpg).

The pixel regression against main was not rerun. ea3a4b2 only touches jigsaw code and `.jig-*` CSS, which the no-jigsaw flow never renders.
