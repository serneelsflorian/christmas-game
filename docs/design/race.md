# The christmas race (F26, #101)

After the present: everybody who takes part tidies the same room, Santa's workshop, against the clock. All texts are Dutch.

Look at it: `npx vite --base /`, then `/design/race-preview.html?screen=intro`. Screens: `start reveal intro best first offline loading count play long tip wrong finish won tie worse unsaved alone board`; `&n=30` for thirty names. `unsavedrows` is a failed save with the board. `design/race-preview.js` is also the example of how the parts are called.

## Files

- `src/race/time.ts`: times and ranks as text, no DOM, tested. Times are equal when they look equal, in tenths. Equal times share a rank and the next one skips (1, 2, 2, 4).
- `src/race/ui.ts`: the screens and the clock. It fetches nothing and keeps nothing: the game gives it rows and callbacks.
- `src/race/race.css`: the styles, same paper, wood, brass and enamel as the rest.
- Pictures: `design/ui/watch.webp`, `design/ui/count-plate.webp`, made by `design/ui/render_ui.py`.

## Steps

1. **The way in.** `createReveal(..., { race })` puts "Daag de anderen uit" on the present's card. `showStartCard(..., { race })` puts it on the start card, in the caption's place, once the present was opened on this device. Leave `race` out for a card that does not take part: nothing about the race shows anywhere. On the start card the callback comes instead of `onStart`, with the card gone already: "Terug" on the rules must show the start card again.
2. **Rules**, `showRaceIntro`. Rows: `[]` nobody raced yet, `null` server not reached (the race can still start). `ready` holds the start button until the room is loaded.
3. **Countdown**, `countdown(root)`: 3, 2, 1, then the promise resolves (`true`; `false` when its signal aborted it) and "Start!" fades over a room that already plays. Start the clock there.
4. **The clock**, `createClock()`: put `clock.el` first in `.counter-row` and the class `is-race` on `.counter-group`. It takes the present icon's place. `is-done` on `.counter-group`, as in the game, shows the final time with the star.
5. **Added seconds**, `clock.add(seconds, root, from)`: a paper slip "+10" from the bulb or "+5" from the drop flies to the clock. The seconds count at once; only the figures wait for the slip.
6. **Finish and scoreboard**, `showBoard`. With `result` it opens with the own time and rank, without it is the plain board. The result is put into the player's row by the board itself; give `result.name` for a player who has no row yet. `saved: false` says the time is not kept yet and makes "Bewaar mijn tijd" the big button (`onRetry`).

The two card screens return a handle; the game removes it. While one is open the rest of the page is inert, Escape is "Terug", and double taps are ignored.

## Rules the parts keep

- The clock is four strips of figures moved by the compositor: 0 paints while dragging with the clock running. Never write the time as text each second.
- The clock follows `Date.now`, so it goes on while the page is hidden or the phone sleeps. Above ten minutes a fourth figure appears.
- The own row sticks to the edge of a long list, so it is always in sight. A long list ends in half a row, to show that it goes on.
- Names are cut with dots and never wrap. "1" is a gold star; first place also puts the star on the card, with confetti.
- Somebody low on the board gets no exclamation mark, but "Nog eens proberen?".
- With reduced motion the slips and figures do not fly or roll.
