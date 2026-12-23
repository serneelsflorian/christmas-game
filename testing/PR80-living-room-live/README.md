# Test report: 3D living room on live cards (PR 80, with PR 78)

**Verdict: PASS for both.** Every living room card shows the 3D room on its normal link, and the other five scenes are identical to main.

- **Build:** PR 80 at head `7c0d541`, which contains PR 78 at `23b0690`, against main `d8b8fd3`. Unit tests: 293 of 293 pass.
- **How:** headless Chromium, iPhone 13 profile, touch through CDP. "Normal link" means `/play/#<token>`, without `?look=new`.

## PR 80: the switch

| Check | Result |
|---|---|
| Other five scenes against main, both modes, three phone sizes | 120 frames, **0** differing pixels |
| Their other screens (coach, tips, jigsaw, card, opened present, desktop), six cards | 60 frames, **0** differing pixels |
| Living room on the normal link against the version Florian approved (main with `?look=new`) | 24 frames, **0** differing pixels |
| Living room cards played to the present on the normal link | 4 of 4: normal and easy, with and without a jigsaw, one with reduced motion, one played twice |
| Slow or failing images on the normal link | 11 of 11 cases end playable |
| All images blocked, played to the present | flat room, works with the jigsaw |
| Server run from exactly the files the Docker image keeps | all pages open, no failed requests |
| Admin | the living room has the 3D thumbnail, the other five their old ones |

With images missing, corrupt or failing, the flat room was ready after 5 to 6.5 s. With images that never arrive it took 17 to 20 s. Other tests ran at the same time, so these times are on the high side.

### "Start over"

| Action | Main | PR 80 |
|---|---|---|
| Two taps 60 ms apart | the level is wiped | asks "Tap again to start over", keeps the level |
| Two taps 200 or 350 ms apart, or Enter twice | not run | keeps the level |
| No second tap for 3 s | not run | the button goes back to "Start over" |
| Second tap after 0.8 s | not run | the level restarts |

"Play again" on the present card still has the same guard.

## PR 78: texts per version

- **Own texts:** a throwaway 3D office with its own greeting, present place, room label and basket word showed all of them. With its images blocked, the flat office showed its own old texts. This part ran at the earlier head `e330aee`; the only later change to PR 78 is the merge of main.
- **Kitchen:** still says "in the crate" and "on the kitchen table".
- **Bad input:** six wrong values in `render.json` (too long, empty, two lines, outside the room, empty list, misspelled name) are each refused with a clear message.
- **Admin hint:** each scene now shows its own standard greeting. On main every scene showed the one of the living room.
- **Sideways scroll:** on main the 3D page could be scrolled 120 px. Now it is 0.

## Not covered

- A real `docker build`.
- Safari on a real iPhone. Florian approved the 3D living room on his iPhone before this switch.
