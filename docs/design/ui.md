# The new UI (V8, #74)

Shown for `?look=new`, or for everyone once `UI_LIVE` in `src/render/look.ts` is true. `main.ts` then sets `data-ui="new"` on `<html>`. Without it nothing changes.

**Idea:** the UI is a handful of small real things that could stand in the diorama: an enamel house number plate, porcelain drawer knobs, a glass bulb, lacquered wooden buttons, cotton paper, brass. No ink outlines, no pills, no blur, no emoji. The room stays the hero.

| Path | What |
|---|---|
| `src/look/ui.css` | All styles, every rule under `:root[data-ui='new']`. Tokens are overrides of `design/tokens.css` |
| `src/look/fonts.css` | The font files |
| `src/look/ui.ts` | `newUi()`, the card's green half, the coach's hand, the light around things |
| `src/look/opening.ts` | The opening of the present: its parts, the motion, the paper confetti, preloading |
| `design/ui/*.webp` | Pictures at 1.5x to 4.6x, 188 KB together (budget 250); 75 KB of it only for the reveal and the jigsaw |
| `design/ui/render_ui.py` | Blender source of the objects (scene-art kit, seen 12 degrees from above) |
| `design/ui/paper.py` | Source of the papers: height fields lit from the top left, like the rooms |

Render again: `python render_ui.py [name ...] samples=64`, `python paper.py`.

## Fonts

| Use | Font | Why |
|---|---|---|
| Titles, count, buttons, bubble | Fraunces 900 | Chubby old-style serif, like the lettering on a tin or a shop sign. Caprasimo has nearly the same shapes, but no `Č`, `ć` or `ĳ`: such a name would change font halfway |
| Text | Alegreya Sans 500 and 700 | Drawn with a pen stroke, so warm next to Fraunces. Small x-height, so sizes are 1 to 2 px up |

Self-hosted from `@fontsource` (OFL), declared in `src/look/fonts.css` with a `unicode-range` per subset. Latin 66 KB in three files; latin-ext (61 KB) only when a name or text needs it. The old UI fetches none of these.

## Colours

| Token | Value | Use |
|---|---|---|
| `--c-ink` | `#3b2618` | Text on paper (12.7:1) |
| `--c-ink-soft` | `#6b5140` | Small text on paper (6.5:1) |
| `--c-cream` | `#fbf1dd` | Paper |
| `--c-pine-deep` | `#17513b` | Titles, glyphs, plate |
| `--c-berry` | `#a3231d` | Main button, the thing's name in a tip |
| `--c-gold-deep` | `#8d5f14` | Focus ring |

## Components and states

| Component | Size (CSS px) | States |
|---|---|---|
| Knob (start over, music, look, close) | 46 round, on the card 40 with a 48 tap area | Pressed: sinks and loses its shadow. Disabled: glyph at 30 %. Armed: red knob, cream glyph. Music off: note struck through; playing: note sways |
| Plate with the count | 186 x 48 | `plaque-bulb`: its right end is round and carries the bulb's collar. A brass line fills a groove in the enamel. All tidy: gold star, "All tidy!", bulb gone, `plaque` with four cut corners |
| Bulb | 46 round | Off: milk glass in a dark dish. Open, or a tip showing: lit. Nudge: flickers on, glows, goes out, every 2.4 s |
| Wooden button | 56 high (red), 48 (green, cream) | Pressed: sinks 2 px. Waiting for the room: bare wood, dark text |
| Paper slip (toast, help, coach, bubble) | Any | One weight; bold only for a thing's name. One sentence: no full stop. Two lines: as wide as the text |
| Start card | 338 wide at most, "Vrolijk kerstfeest," on one line and the name below it | Green half 150 high (122 under 700 px), paper half scrolls a long greeting |
| Padlock, paper tag | On the big present | The padlock hops as before |

The papers and buttons are cut in nine with `border-image`, over a plain fill of the same colour so no hairlines show. The grain of the paper is plain at the cuts (`cut` in `paper.py`), so the stretched parts meet unseen.

No four-pointed sparkles anywhere: a tidied thing throws a small five-pointed star and foil dots.

## Guide

Rules and timings are those of `guide.md`. What differs:

- **Coach (2.6):** one example thing glows; a felt hand drags a copy of it all the way onto its place and lets go. The place shows light in the thing's shape, the clue beside it lights up, half a second of rest, again (3.6 s). The example is `GUIDE.coachThing` for the room (living room: a bauble). Else it is chosen for the screen size: the thing with the shortest way of which the slip hides nothing, not the thing, its place or the way between. If there is none, the thing and its place stay in view and as little of the way as possible is hidden (`pickExample`; chosen again when the size changes); with only basket things left, the light on each of them. Text: "Drag each thing to its spot. Small clues show where." and "Stuck? Tap the bulb." Easy: "Drag each thing onto its outline."
- **What's left (2.2):** each thing swells to 1.1 twice, with light around its own outline: a pale rim, a warm glow, a brown shade outside it. The shade carries it on the cream rug and in greyscale. The light of a thing behind furniture lies behind it too, so it shows only around the part one can see. Over flat art the light is a soft ring.
- **Tips (2.3, 2.4):** a brass ring on the thing. Tip 1: a brass line around an area with a warm fill (18 %), moved so the whole circle is on screen. Tip 2: light in the thing's own shape on its place; the basket gets a brass frame around all of it, no fill. The present's name tag lies under the dim. The bulb stays lit during a tip.
- **Wrong drop (B1):** the first one says "Not its spot. Things without one go in the basket." and frames the basket. The first refused drop into the basket says "This one has its own spot. Look for a clue." Easy: "Not its spot. Look for its outline." Each once per play. During tip 1, for the tip's thing: "Almost. Tap the bulb for the exact spot.", only in the light or just outside it.
- **Start over:** a second tap within 600 ms is ignored; a press on anything else takes the question back, knob and toast together.

The outline lights are painted once per thing while the start card shows (one every 40 ms), so no tap waits for them. Everything that moves uses transform and opacity.

Reduced motion: no swelling, no sway, no flicker (the bulb stays lit), the hand rests on the example and a dashed line leads to its lit place.

## Reveal

The same present as in the room, in four pictures of one frame (`present-box`, `-tissue`, `-lid`, `-front`; closed, they match `present` to the pixel in size and place). Times from the lid's jump:

| ms | What |
|---|---|
| 0 to 860 | The lid flies up and tumbles away. Warm tissue springs up. Light goes up and out of the box's mouth: a fan (`burst`) between the box's back and its front, never beside or below it. 44 bits of paper confetti (curls, folded squares, foil dots and stars, turning over in 3D); each is removed when it has fallen |
| 160 to 800 | The card, narrower than the box, slides straight up out of the opening. It lies between the tissue and the box's front, a still clip hides what is below the floor |
| 800 to 1200 | Only when all of it is out: the box goes behind the card and sinks away, the light with it |
| 800 to 1340 | The card comes to you, its tag swings. No light stays behind it |
| 1500 | Input is free (old UI: 1000) |

- **Card:** cotton paper with the present's gold bow. The photo is a print with a white border in four green paper corners; its shape follows the photo from 9:16 to 16:9, never blue bars. Full screen: the print on a dark ground.
- **Text:** up to 90 characters at 21.5 px; more than 4 lines are left-aligned. A long message first makes the photo smaller (96 px at least); if that is not enough, the whole card keeps its length, runs off the lower edge of the screen and scrolls, buttons and all (`is-tall`). The text never fades out or scrolls in a window of its own. "Back to the room" is a quiet cream button, 48 px.
- **Waiting:** the present rocks, a slip under it says so with three moving dots. **Errors:** the present, its lid askew, stands 14 px over the edge of a paper card, in a tight contact shadow.
- **Taps:** taps beside the card or on the photo do nothing until 700 ms after the opening, and until a burst of taps has paused for 500 ms. A tap on the full-screen photo closes it; it works in landscape too.
- Reduced motion: no stage, no light, no confetti; the card fades in.
- The pictures are fetched 1.5 s after the room, never on the tap. The header's and the guide's other states (`keepControls`) are fetched with the room; where a control changes its picture, the old one or plain enamel lies under the new.

## Jigsaw

- A dark table in lamp light (`table`, one picture), a wooden tray (`tray`) around the board, a felt-lined drawer (`tray-felt`) with the loose pieces. Tray and drawer are cut in nine, their inner shade included. All sizes come from `src/jigsaw/config.ts` as before.
- **Slots:** grooves, a dark line with a lit lower edge. **Pieces:** the engine's shapes and image, plus a second path below them for the side of the paperboard (2.2 px) and a pale edge. Placed pieces lose the side and get a thin seam.
- Nothing is painted while a piece is dragged (the old board repainted its outlines when a piece came near).
- **Solved:** seams fade, a glint, lamp light spreads around the tray, the plate says "Solved!" with the star.
- Coach and tips as in the room, in brass. Tip 1's circle always lies whole on the board, 72 % of its shorter side at most. The hint is a slip on the drawer's edge, "Solve it for me" a small cream wooden button there (44 px, clear of the pieces); it turns red and asks "Tap again to solve it", with the rules of "Start over". The bigger puzzles' coach also says "Tap the picture to see the photo."; while the photo shows, its knob has a lit brass ring.
- **Drawer ends:** the pieces fade out under a second copy of the drawer's own picture, masked to its ends, so the felt has no seam.

## Small screens

Loading note: the present and a slip on striped wallpaper. Turn note: a slip with a cream phone in a brass rim, the room's present on its screen, that turns upright. Demo and card problems: the start card with a small note.
