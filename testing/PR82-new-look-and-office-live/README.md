# Test report: the new look and the new office on every card (PR 82)

**Verdict: PASS.** Every card shows the new buttons and cards on its normal link, and office cards show the new 3D office. Everything I played worked to the end.

- **Build:** PR 82 at `310cb77`. Unit tests: 303 of 303 pass. It is merged as `94d8b85`.
- **How:** headless Chromium, iPhone 13 profile, touch through CDP, normal links without `?look=new`, local server with test recipients.
- **Not tested:** Safari, a real iPhone and the live site.

## Office

| Check | Result |
|---|---|
| Tidied to the end at 390x664 and 320x568, normal and easy | 4 of 4, every thing placed, no errors |
| Played to the opened present at 390x844: normal with jigsaw and photo, easy without | works; "Play again" asks first |
| Card without own texts | "A card for you", "Hi Oz!" and the office's own intro |
| Card with own title and small line | both show |
| The 24 lying things, cut out without names | all 24 recognisable. I had seen the list of names before, so this was not fully blind |
| Explanation at eight screen sizes, normal and easy | never covers its example. In easy, the light around the umbrella stand runs a few pixels off the left edge; the spot itself is in view |
| Things or spots cut off at the sides, 360x800, 390x844, 430x932 | none, also in the living room and attic |
| Dragging the keyboard and the umbrella, without a tip and with tip 1 and 2 | **0** paints |
| Load size, normal, without photo | office pictures 677 KB (limit 1.5 MB), new-look pictures 197 KB, whole page about 2.0 MB for the card with photo and jigsaw |

### Failing pictures

| Case | Result |
|---|---|
| All fail, break off halfway, or one is missing | the old flat office, playable |
| Pictures never arrive | the flat office after 15 s, playable |

The flat office then also has its old texts: "A christmas card for you", "Merry Christmas, Oli!". When the button pictures fail too, "Start over", the bulb and the music button show no icon. Both are rare and need no fix.

## Other rooms

| Check | Result |
|---|---|
| Living room, normal with jigsaw | played to the opened present, no errors |
| Kitchen, attic, porch, bedroom, normal and easy | 8 of 8: card opens, a thing can be placed, no errors |

## Admin

The office has its new thumbnail, and the grey examples show its new standard texts. No failed requests.

## Pictures

`1-office.jpg`: start, halfway, tidy, easy, own texts. `2-office-guide-and-jigsaw.jpg`: explanation, what is left, both tips, jigsaw, opened. `3-lying-things.jpg`. `4-other-rooms-and-fallback.jpg`. `5-admin.jpg`.
