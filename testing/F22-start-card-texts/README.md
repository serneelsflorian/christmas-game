# Test report: own small line, title and intro on the start card (F22, PR 84)

**Verdict: PASS.** The three texts work in the admin and on the card, in both looks. Cards without own texts did not change, and the sideways finding from `PR81-new-ui` is fixed.

- **Build:** PR 84 at `091eec7`, compared with main at `7586ffb`. Unit tests: 300 of 300 pass.
- **How:** headless Chromium, iPhone 13 profile, touch through CDP, a local server with test recipients and a throwaway admin password.
- **Not tested:** Safari, a real iPhone, and the live admin.

## Cards without own texts

| Check | Result |
|---|---|
| Start cards of all six rooms in both modes, one extra card and the demo card, both looks, four phone sizes and desktop | 140 frames, **0** differing pixels |
| Coach, tips, puzzle, card and opened present: living room and kitchen in the new look, living room and office in the old | 42 frames, **0** differing pixels |

## Admin

Done for a living room card (3D) and a kitchen card (flat). See `1-admin.jpg`.

| Check | Result |
|---|---|
| Card from before this change | loads, fields empty, standard texts in grey |
| Fill in all three, with accents, emoji, quotes and HTML | come back exactly as typed |
| Token, present, photo, QR files, scene, difficulty, all other recipients | the same after saving (as before this change, saving also stores the card host shown in the form) |
| Only the title filled in | the other two stay standard |
| Empty the fields again | the stored keys are gone, card and tab are standard again |
| 61, 41 characters | refused with a clear message, what was typed stays |
| Exactly 60 emoji, 40 and 200 characters | saved |
| Only spaces | counts as empty |
| A form that was open before the update | does not wipe the title or small line |
| Hidden text direction characters | refused |
| Not signed in | refused, nothing saved |

## On the card

| Check | Result |
|---|---|
| `{name}` in all three texts | filled in |
| HTML in a text | shown as plain text, nothing runs |
| Browser tab | own title when filled in, otherwise "A christmas card for you" |
| Card with own texts played to the present, both looks | works |

See `2-own-texts.jpg`.

## Longest texts

Six sets of texts, in both looks: a short name, a 40-character name, full-length Dutch sentences, 60 times "W", a long name repeated by `{name}`, and only emoji.

| Screen | "Start tidying" |
|---|---|
| Upright: 320x480, 320x568, 390x664, 390x844 | fully on screen in 48 of 48 cases; long texts scroll inside the card |
| Sideways: 844x390, 844x340, 667x320, 568x270 | on screen or reached by swiping, and it starts the game, in 48 of 48 cases |
| Turning the phone and back, 6 cases | same result as opening it that way |

See `3-longest-texts.jpg` and `4-sideways.jpg`. In `results/fit.json` the 568x270 case with the repeated long name is marked as not reached: my script stopped after 8 swipes. With more swipes it is reached and works.

### The sideways finding from PR 81

At 844x340 with a short name the button is now fully visible in both looks. It was 18 of 56 px in the new look and 42 of 52 px in the old. With a 40-character name it is also fully visible.

## Worth knowing, no fix needed

- With an own title and an empty small line, the old look shows "A christmas card for" above, for example, "Zalig kerstfeest, Carl!". That does not read well. The admin has a hint about it. The new look says "A christmas card for you", which does.
- The admin hint says the small line is shown in capitals. That is true for the old look only.
- In the old look, a small line that is very long after `{name}` is filled in is cut on 320 px wide phones, only together with an extremely long title.
