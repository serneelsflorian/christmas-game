# Test report: easier dropping with big fingers (F24, PR 104)

**Verdict: PASS.** Every thing in all six rooms drops where it should with a thumb 12 px off, and look-alikes are still refused. How it feels under a real thumb is Florian's check on the iPhone.

- **Build:** PR 104 at `5ea00ae`. Unit tests: 315 of 315 pass.
- **How:** headless Chromium, iPhone 13 profile, touch, local server with test recipients. Compared with main at `f5dc392`.
- **Not tested:** Safari, a real iPhone, a pen, production.

| Check | Result |
|---|---|
| The thing held 12 px off its spot, straight on and in eight directions, all 6 rooms, normal and easy, 390x844 and 320x568 | 3456 positions, all accepted. Five looked refused: a green book already filled the red book's spot in easy, where either book fits |
| All 24 rounds tidied to the end | yes, no errors |
| The finger itself on the spot (up to 12 px off), first try, normal, 390x844 | 139 of 144 (main: 93 of 144) |
| Same in easy | 48 of 48 (main: 39 of 48) |
| Same in normal at 320x568 | 133 of 144 |
| Held thing above the finger | its lower edge stays 16 px above it, nowhere less than 15 px, also at the lowest spots |
| Held thing under the header | yes, never over it |
| Lowest finger position needed | 38 px above the bottom edge at 390x844, 16 px at 320x568. Also fine with an iPhone's notch and home bar simulated, in three rooms |
| Look-alikes in normal: thing on a look-alike's spot, free or filled, exact or 8 px towards its own | 900 tries in 6 rooms and two sizes, none placed |
| What the marker shows is what happens | the same in every drop |
| Marker on right, wrong and basket spots | same look, visible in all six rooms, also in the snow and on the light tiles |
| Dragging near one spot | marker still, 1 repaint in 90 moves (it fades in) |
| Dragging across the whole room, processor 4x slower | only the marker repaints, 8 to 13 times in 90 moves, 5 to 23 ms in total. Median and worst frame 17 ms. The same with tips on |
| Puzzle in easy, pieces 12, 30 and 40 px off | all placed, present shown |
| Puzzle in normal, 12 px off, two sizes | all placed |
| Puzzle in normal, 40 px off, 57 px pieces | 13 of 24 placed (main: 0 of 24). The rest lay closer to the neighbouring slot, as designed |
| Mouse on a desktop, 4 levels | plays to the end, marker shows |

## Good to know

- With the finger on a spot, the thing floats above it. Where two spots of one kind sit right above each other (books, plush animals, tree baubles) it can then lie on the upper spot, and that one counts. The marker shows it. This explains nearly all misses with the finger on the spot.
- In the living room, kitchen and attic the marker around the basket runs a few pixels off the right edge.

## Pictures

`1-marker-right-spot.jpg`, `2-marker-right-and-look-alike.jpg`, `3-marker-basket.jpg`, `4-close-up.jpg`, `5-puzzle-easy.jpg`.
