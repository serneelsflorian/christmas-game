# The christmas race (F26, #101)

After the present: everybody who takes part tidies the same room, Santa's workshop, against the clock. All texts are Dutch.

## Try it, switch it on

The race is off for players. Try it on a real card with `?race` before the `#`: `/play/?race#<token>` (the card must take part, admin checkbox). Without it nothing of the race shows or is fetched. The page does already remember, for a card that takes part, that its present was opened, so those people find the race on the start card once it is live.

To switch it on, set `RACE_LIVE = true` in `src/race/config.ts`. The room is the scene `workshop`: in `SCENES`, race only (`RACE_ONLY_SCENES`), `RENDERED_LIVE.workshop = true` (the build then refuses a missing or placeholder render) and `RACE_SCENE = 'workshop'`.

Look at the screens: `npx vite --base /`, then `/design/race-preview.html?screen=intro`. Screens: `start reveal intro best first offline noroom loading count play pause long tip wrong finish won tie worse unsaved alone board`; `&n=30` for thirty names. `unsavedrows` is a failed save with the board. `design/race-preview.js` is also the example of how the parts are called.

## Files

- `src/race/config.ts`: the switch, the room and "the present was opened on this device" (under a hash of the token). The only part in the first load.
- `src/race/flow.ts`: the course of a race, fetched later. It plays the ordinary game through `GameOptions.race`.
- `src/race/room.ts`: loads the workshop with the race's code, so no card's first load carries it. A new race only id goes in its globs, and in the ones that leave it out (`src/scenes.ts`, `src/render/registry.ts`; `server/scene.test.ts` checks both).
- `src/race/scene.ts`: the room in normal, 24 things. In a card's scene the big present is an ordinary one of them; the workshop has none. Starts are fixed in the layout, so the mess is the same for everybody.
- `src/race/scores.ts`: the server calls, and a time that waits for a connection.
- `src/race/time.ts`: times and ranks as text, no DOM, tested. Times are equal when they look equal, in tenths. Equal times share a rank and the next one skips (1, 2, 2, 4).
- `src/race/ui.ts`: the screens and the clock. It fetches nothing and keeps nothing: the flow gives it rows and callbacks.
- `src/race/race.css`: the styles, same paper, wood, brass and enamel as the rest.
- Pictures: `design/ui/watch.webp`, `design/ui/count-plate.webp`, made by `design/ui/render_ui.py`.

## Steps

1. **The way in.** `createReveal(..., { race })` (a function that gives a `RaceWay`, or null) puts "Daag de anderen uit" on the present's card. `showStartCard(..., { race })` puts it on the start card, in the caption's place, once the present was opened on this device. There it is a promise: the card is up at once, keeps the button's place free and puts it in when the race's code is there; null leaves the caption. Both get the button from the caller, so the race's code stays out of the first load. Leave `race` out for a card that does not take part: nothing about the race shows anywhere. On the start card the callback comes instead of `onStart`, with the card gone already: "Terug" on the rules must show the start card again.
2. **Rules**, `showRaceIntro`. Rows: `[]` nobody raced yet, `null` server not reached (the race can still start), or a promise of either. `ready` holds the start button until the room is loaded; `false` says that it did not load and makes the button "Probeer opnieuw" (`onRetry`). There is no flat room to fall back on: another mess would be another race.
3. **Countdown**, `countdown(root)`: 3, 2, 1, then the promise resolves (`true`; `false` when its signal aborted it) and "Start!" fades over a room that already plays. Start the clock there.
4. **The clock**, `createClock()`: put `clock.el` first in `.counter-row` and the class `is-race` on `.counter-group`. It takes the present icon's place. `is-done` on `.counter-group`, as in the game, shows the final time with the star.
5. **Added seconds**, `clock.add(seconds, root, from)`: a paper slip "+10" from the bulb or "+5" from the drop flies to the clock. The seconds count at once; only the figures wait for the slip.
6. **Finish and scoreboard**, `showBoard`, 1.1 s after the last thing (`LOOK_MS` in `flow.ts`, also with reduced motion): the clock stands still and the room shows its end, the gifts in the sleigh and the sack (`flames` with `from: 1` in `render.json`). With `result` it opens with the own time and rank, without it is the plain board. The result is put into the player's row by the board itself; give `result.name` for a player who has no row yet. `saved: false` says the time is not kept yet and makes "Bewaar mijn tijd" the big button (`onRetry`).

The two card screens return a handle; the game removes it. While one is open the rest of the page is inert, Escape is "Terug", and double taps are ignored.

## What counts

- **Time**: from "Start!" to the moment the last thing is let go on its place, in whole ms, page hidden or not.
- **+10 s**: every time a tip lights up: "Geef een tip", the bulb that turns tip 1 into tip 2 (the exact place), and the same thing asked for again. Opening the bubble, the start lights and the glowing bulb are free. "Uitleg" is not there: its example shows a thing's place.
- **+5 s**: a thing let go while the marker lies on a place where something else goes (`isWrongSpot`, `src/rules.ts`), the basket included. Next to everything, on a place that is taken, or a tap: free.
- **The restart knob** opens a small card: race on, begin again, back to the card. The clock goes on.
- **A time that was not saved** stays on this device (the best one, under a hash of the token) and goes along with the next call: at the next visit or the next race. Only our own server's `bad_time` and `not_found` are final (then the board shows just the time); everything else, also a 404 of a proxy during a deploy, waits.
- **Memory**: the card's room goes when the race starts, the race's room when the player leaves; then the card's room is made again, tidied, with the present open.

## Rules the parts keep

- The clock is four strips of figures moved by the compositor: 0 paints while dragging with the clock running. Never write the time as text each second.
- The clock follows `Date.now`, so it goes on while the page is hidden or the phone sleeps. Above ten minutes a fourth figure appears.
- The own row sticks to the edge of a long list, so it is always in sight. A long list ends in half a row, to show that it goes on.
- Names are cut with dots and never wrap. "1" is a gold star; first place also puts the star on the card, with confetti.
- Somebody low on the board gets no exclamation mark, but "Nog eens proberen?".
- With reduced motion the slips and figures do not fly or roll.
