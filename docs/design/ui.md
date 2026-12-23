# The new UI (V8, #74)

Shown for `?look=new`, or for everyone once `UI_LIVE` in `src/render/look.ts` is true. `main.ts` then sets `data-ui="new"` on `<html>`. Without it nothing changes.

**Idea:** the UI is a handful of small real things that could stand in the diorama: an enamel house number plate, porcelain drawer knobs, a glass bulb, lacquered wooden buttons, cotton paper, brass. No ink outlines, no pills, no blur, no emoji. The room stays the hero.

| Path | What |
|---|---|
| `src/look/ui.css` | All styles, every rule under `:root[data-ui='new']`. Tokens are overrides of `design/tokens.css` |
| `src/look/fonts.css` | The font files |
| `src/look/ui.ts` | `newUi()`, the card's green half, the coach's hand, the light around things |
| `design/ui/*.webp` | Pictures at 2x to 4.6x, 87 KB together |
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
| Plate with the count | 186 x 48 | A brass line fills a groove in the enamel. All tidy: gold star, "All tidy!", bulb gone |
| Bulb | 46 round | Off: milk glass in a dark dish. Open: lit. Nudge: flickers on, glows, goes out, every 2.4 s |
| Wooden button | 56 high (red), 48 (green, cream) | Pressed: sinks 2 px. Waiting for the room: bare wood, dark text |
| Paper slip (toast, help, coach, bubble) | Any | Help and coach hang from the plate on two threads; placed lower they lie loose |
| Start card | 338 wide at most | Green half 150 high (122 under 700 px), paper half scrolls a long greeting |
| Padlock, paper tag | On the big present | The padlock hops as before |

The papers and buttons are cut in nine with `border-image`, over a plain fill of the same colour so no hairlines show.

## Guide

Rules and timings are those of `guide.md`. What differs:

- **Coach (2.6):** one example thing glows, and a felt hand drags a copy of it part of the way to its place (at most 130 units, 3 s loop). First thing in `help.order` that is no decoy, lies free and is more than 140 units from its spot. Text: "Drag each thing back to its spot." Easy: "Drag each thing onto its outline."
- **What's left (2.2):** each thing swells to 1.1 twice, with light around its own outline: a pale rim, a warm glow, a brown shade outside it. The shade carries it on the cream rug and in greyscale. A thing behind furniture gets the light only. Over flat art the light is a soft ring.
- **Tips (2.3, 2.4):** a brass ring on the thing, a thin brass line around the area, a brass frame on the spot.

The outline lights are painted once per thing while the start card shows (one every 40 ms), so no tap waits for them. Everything that moves uses transform and opacity.

Reduced motion: no swelling, no sway, no flicker (the bulb stays lit), the hand rests on the example.

## Still to come

Reveal, jigsaw, turn and loading notes. They already take the new fonts, colours, buttons and paper, but not their own design.
