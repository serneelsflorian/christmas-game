# Test report: the christmas race (F26, PR 107)

**Verdict: PASS. The one small remark is fixed in PR 108, see the retest.** The race works from the present to the scoreboard, times survive a stopped server, and somebody who plays their card for the first time sees no difference until the present is open.

- **Build:** PR 107 at `3165ed7`. Unit tests: 397 of 397 pass.
- **How:** headless Chromium, iPhone 13 profile, touch, local server with test recipients. Compared with main at `625a959`.
- **Not tested:** Safari, a real iPhone, a real screen reader, production.

## Remark: a drop on a filled place is not always free

The design says a drop on a place that is taken is free. On shorter screens the landing marker then jumps to an empty place nearby, and the drop costs 5 seconds. Six drops per size, on the filled place of the hammer and of the santa hat:

| Screen | Drops that cost 5 seconds |
|---|---|
| 390x844 | 0 of 6 |
| 390x664 (iPhone 13 in Safari with its bars) | 3 of 6, all on the santa hat |
| 375x553 | 6 of 6 |
| 320x568 | 6 of 6 |

The marker does show which place it takes, so a player can see it coming. The same reach makes drops beside everything rarer on small phones: over the part of the room above the floor, 47 of 82 drops cost 5 seconds at 390x844, 47 of 74 at 390x664 and 57 of 74 at 320x568. So a small phone is a slight disadvantage in the race.

### Retest: PR 108 at `9590b5b`, PASS

Unit tests: 398 of 398 pass. Whole races by touch at 390x844, 390x664, 375x553 and 320x568, each with 35 drops on filled places and 66 on empty wrong places:

- On a filled place: 0 of 140 cost seconds.
- On an empty wrong place, also right beside filled ones: 264 of 264 cost 5 seconds, and the total on the scoreboard's card matches.
- On the two smallest sizes the drum, dropped on the robot's place, lands in its own place next door. That is the easier dropping (F24) at work.

The fix does not change how much drops beside everything cost on small phones.

## Results

| Check | Result |
|---|---|
| First play against main, 8 cards in all 6 rooms: start card, explanation, room (tidied room for 3) | 0 pixels differ |
| Race offered before the present is open: start card, room, tidied room, puzzle card, reload before the puzzle is done | nowhere |
| Card with the race off, present opened earlier | 0 pixels differ from main, also on the present's card, and nothing of the race is fetched |
| Whole race by touch, 390x844 and 320x568 | final time right to 0.1 s against my own stopwatch plus the added seconds |
| Extra seconds | tip +10, second tip for the same thing +10, other thing's place +5; a tap is free. In 305 drops over four sizes, marker and penalty disagreed on 5, all drops into the right place |
| Page hidden for 3 seconds | clock right when back |
| Clock after 3, 13 and 110 minutes | 3:10, 13:11, then it stays at 99:59 |
| Restart knob: go on, start over, back to my card | all three work |
| Race again | same start for every thing, clock at 0:00 |
| Back to the present, then "Naar de kamer" and "Speel opnieuw", also with a puzzle | works |
| Four players finish at the same moment | all four times kept. Three were equal to a tenth: ranks 1, 1, 1, 4 and "Gedeeld 1e" |
| 110 times from 22 players in one go | all accepted, every best time right |
| Server stopped during a race | time shown, "Bewaar mijn tijd" waits, works once the server is back |
| Page closed with an unsent time | sent at the next visit. Only the time is on the phone, not the card's secret link |
| Server does not answer at all | "Even geduld…", board after 5.8 s |
| Server restarted, times file damaged | times kept; a damaged file is set aside and the server starts |
| Wrong times (below 5 s, above 24 h, fractions, text), wrong link, race off | refused |
| Limits | 600 calls in 10 minutes from one wifi, about 200 races. After that the cards themselves still open |
| What others can see | names and times only |
| Admin: switch, remove one, clear all | works. Off keeps the time but takes it off the board. Removing a person removes their time. Existing steven-card people start off |
| 30 names, 40-letter names, Arabic, 24-hour time | fits, own row stays in view |
| Phone turned during countdown and race | "Draai je telefoon rechtop", race goes on after turning back |
| Workshop pictures do not load | says so, "Probeer opnieuw" works |
| Dragging with the clock running, 4x slower processor, no tip and both tips | the clock causes no repaints; only the landing marker does when it jumps. 60 frames a second |
| Workshop pictures | 0.72 MB (limit 1.5 MB), fetched only when somebody opens the race |
| Workshop things | all 24 recognisable at phone size |

## Good to know

The server believes the time a phone sends, from 5 seconds up. Somebody handy could send a false time. The admin can remove it.

## Pictures

In some pictures the clock in the green plate reads 0:00. That is my camera, which stops all motion; picture 5 shows it running.

![The way in](1-way-in.jpg)
![The workshop](2-workshop.jpg)
![Boards](3-boards.jpg)
![Smallest phone](4-smallest-phone.jpg)
![Clock](5-clock.jpg)
![Admin](6-admin.jpg)
