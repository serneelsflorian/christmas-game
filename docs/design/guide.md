# F18: how-to-play guide and tip system (issue #47)

Status: design, branch `design/f18-guide`, review round 1 applied. Builds on the F3 style guide (`style-guide.md`), F12 (`difficulty.md`), F14 (`jigsaw.md`) and F15 (style guide section 14). Original look, in the same hand-drawn F3 style; it copies no other game's tutorial.

Preview: `design/guide-preview.html` (gallery of every state at phone size, with simulated safe areas 47 / 34). One state at your own screen size: `#coach`, `#start`, `#rings`, `#tip1`, `#tip-drag`, `#tip2`, `#tip-decoy`, `#tip2-decoy`, `#nudge`, `#lock`, `#basket`, `#hud`, `#jig-coach`, `#jig-bubble`, `#jig-tip1`, `#jig-tip2`; params `?scene=living-room|attic|porch|kitchen|bedroom`, `mode=easy`, `safe=47,34`, `tip=<item id>`. Rebuild with `node design/build-guide-preview.mjs`. Reference CSS: `design/guide/guide.css` (its "game" part is what ships); the page script `design/guide/preview-page.js` shows the geometry (ring sizes, area circle, spotlight mask) and the placement rule (2.8) in plain JS.

## 0. Why the help ring felt random (Florian's question)

Today (F12, `createStuckHelp` in `src/rules.ts`) the ring fires **25 s after the last correct drop**, whatever the player is doing, then **every 20 s** while nothing is placed, and a ring that comes due during a drag shows right after the drop. It also shows on the **next lift** of a thing that was dropped wrongly twice. So a slow player gets two rings in a row (25 s, then 20 s later, often while busy), and a player who places something every 20 s never sees one. Nothing on screen says it exists or when it comes.

F18 removes every unprompted ring. Help comes **only when the player asks** (one button), the button **glows** when the player seems stuck, and every rule is in section 4.

## 1. The idea in one screen

- **One help button**: a bulb on the right end of the counter pill (header centre). Tap it: every thing that still needs tidying **glows** and a small bubble says how many are left and offers **"Give me a tip"** and **"How to play"**.
- **Tips escalate on one thing**: tip 1 lights the **area** of its spot, tip 2 shows **the exact spot**. A tip is always about one named thing. While tip 1 shows, the bulb goes straight to tip 2.
- **The first play on a device** (per mode) starts with a short **coach** over the live room (tap-through): the things to tidy glow and a two-row panel says what to do and what the bulb is for.
- **The bulb nudges**: after 30 s with nothing tidied (20 s on easy) it glows and pulses gently. That is the only automatic thing.
- **The basket and the lock are taught when they matter**: the first wrong drop rings the basket with a toast; touching the locked present makes its badge hop with a toast.
- **The jigsaw** gets the same bulb, coach and tips.
- **Nothing the guide shows covers what it talks about**: every panel and toast is placed by one measurable rule (2.8).

Highlights show **which** things to move, never where they go. Only a tip shows where, and only for one thing at a time.

## 2. Components

### 2.1 Help chip (in the counter pill)

The header keeps its F3 / F15 layout: restart left, counter centre, music right. The counter pill grows a **help chip** on its right end, so the pill reads "count + help" (`.counter-group` in `guide.css`).

- **Pill**: cream, `--shadow-chip`, 48 px tall, `padding-right: 4px`. Inside: the counter (unchanged content, no own background or shadow, `min-width: 128px`, padding 8 / 12 / 8 / 16) and the chip. The **whole pill is centred** in the header (172 px wide: counter 128, chip 40, 4 px end). The F3 counter **bump** (scale 1.12, 300 ms spring) now animates the whole `.counter-group`, not the inner `.counter` (which has no fill any more).
- **Chip**: a 40 px circle, `icon-hint.svg` (24 px). Its **tap area is 52 px wide × 48 px tall** (`::after`, inset −4 / −4 / −4 / −8): from 8 px into the counter to the pill's right edge, the pill's full height. `<button aria-label="Help: show what's left and tips" aria-haspopup="dialog" aria-expanded="false">`.
- **Fit** (measured): at 360 px the pill spans x 94 to 266; restart ends at 60 and music starts at 300, so 34 px stay clear on each side. 390 px: 109 to 281; 430 px: 129 to 301.
- In the **jigsaw HUD** the same chip joins the jigsaw counter: [Peek] [🧩 n / total · bulb] [music].

| State | Look | When |
|---|---|---|
| Idle | **cream** chip with `--shadow-chip` and a 1.5 px `--c-oat-deeper` inner ring (a raised button, like the side icon buttons; never the flat oat blank that read as disabled), `icon-hint` (gold-light glass) | default |
| Pressed | down 1 px, scale .94 (F3 press) | finger down |
| Open | `--c-gold-light` chip, 2 px ink inner ring, `aria-expanded="true"` | the help bubble shows |
| Nudge | **`--c-gold`** chip (#E9B44C: relative luminance 0.51 against the idle cream's 0.94, so it reads darker in greyscale), 2 px ink inner ring, `icon-hint-lit` (cream glass + rays); every 2.4 s (`--dur-nudge`) a **4 px ring** (gold-deep between two 1.5 px ink lines) swells from the chip (scale 1 → 1.5, fading) and the bulb gives one small wiggle (±8°, scale 1.14, first 30 % of the cycle) | section 4 |
| Gone | the chip is removed, the pill is the F5 "All tidy!" / F14 "Solved!" counter (min width 136, as F3) | all tidy, puzzle solved |
| Focus-visible | `--focus-ring` (the idle inner ring stays) | keyboard |

The nudge never moves anything in the room. Reduced motion: no swell, no wiggle; the gold chip, the lit bulb and a static ring at scale 1.18 carry the state.

### 2.2 Item rings ("needs tidying")

Every thing that still has to be moved gets a ring around it, drawn **above the front furniture and below the items** (the F12 `.rings` layer), so a thing hidden behind the armchair, the tablecloth or under another thing still shows its ring over the furniture. That is the point of the highlight.

- **Shape**: a circle (spots use a rounded rectangle, 2.4, so "thing" and "place" never look alike). Centre = the item's start centre (where it lies now), radius `r = clamp(0.41 × hypot(w, h) + 6, 20, 44)` room units (bauble 28, book 30, present 44).
- **Look** (room units, scales with the room): a soft halo `#F6D78A` at 60 %, stroke 9; a dark edge `--c-ink` at 85 %, stroke 5; a cream core `#FFF8EE`, stroke 2.5; one F3 sparkle (13 units) on the ring at 45° top-right. Ink + cream holds on every background (snow, cream wall, dark attic wood, rug), in greyscale and for colour-blind players; the halo adds the warm "glow".
- **Motion**: pop in (scale .5 → 1, `--dur-ring-pop` 280 ms spring), **top to bottom**, 25 ms apart (`--ring-stagger`); then breathe twice (scale 1.07, `--dur-ring-breathe` 1200 ms); the sparkle twinkles (scale .7, 20°, 1.6 s loop). Out: fade + scale .9, 300 ms.
- **Every remaining thing is ringed the same way**, decoys included (section 7). The **locked present gets no ring**; its lock badge hops twice (scale 1.35, 520 ms spring) instead, which says "not yet". Once unlocked it is ringed like the rest.
- Rings **never show while something is held**: the first `pointerdown` on any thing fades them all. So a ring can never be mistaken for "drop it here", and dragging is never cluttered.
- Implementation: one `<svg viewBox="0 0 W H">` the size of the room inside the rings layer, `pointer-events: none`.

### 2.3 Spotlight (tips)

A tip dims the room outside the light: one SVG in room units, fill `#2B1C24` at 50 % (`--c-guide-dim`), with a mask of soft-edged holes (circles filled with a radial gradient: black to 70 % of the radius, white at 100 %). `pointer-events: none`.

- **Layer (z-order)**: a new `.spotlight` layer in the stage at **z 2, right after the `.items` layer in the tree**. So it is above the room, the front furniture, the rings layer, back items (z 1) and every resting item (z 2, earlier in the tree), and **below** the name tags (z 3), the held present (z 3, the F5 rule that keeps it under its own tag) and any other held thing (z 4). A held thing is therefore never dimmed, the present included (review A2). The present's name tag stays undimmed above the light; it is small and tells whose present it is.
- **Holes**: one around the tip's thing (**ring radius + 22**, so the gold ring sits at ≤ 67 % of the hole and its halo at ≤ 75 %: fully or almost fully clear even for r = 44) and one for the place: the area (2.4.1) or the spot (**half-diagonal of the target box + 24**, so the spot ring's corners stay in the clear part).
- **While the tip's thing is held**, its gold ring and its hole fade (200 ms); the place hole stays. When the thing is put down anywhere but its spot, the gold ring and the hole come back around the thing where it now lies.
- In: fade 300 ms. Tip 1 → tip 2: the place hole moves and shrinks from the area to the spot over `--dur-spot-move` 420 ms `--ease-in-out` (animate the hole group's `transform`). Out: fade 200 ms.

### 2.4 Tip marks

The tip's thing gets the **gold ring** (2.2 with a gold `#E9B44C` core, stroke 3.5, halo 85 % stroke 11) and the F3 wobble (±6°, 3 swings, 300 ms) when the tip starts.

**2.4.1 Area (tip 1).** A circle that always holds the whole spot in its fully clear part, but whose centre is moved off the spot, so the spot is not simply "the middle of the light":

- radius `R = max(84, ceil((half + 4) / 0.7))` room units (`half` = half-diagonal of the target box; 84 for every spot in the five rooms, basket included);
- direction = `hash(item id) mod 360°` (`h = h × 31 + charCode`, unsigned 32-bit), distance `d = min(0.4 R, 0.7 R − half − 4)` (≥ 0);
- then the centre is clamped to x 40 to 350, y 150 to 790 and pulled back towards the spot if that made it farther than `0.7 R − half − 4`.
- So every corner of the spot lies inside the clear part (0.7 R) with ≥ 4 units to spare (measured: the minimum margin is 4.0 in every room). Edge: a dotted cream circle at 86 % of the radius (stroke 2.5, dash 2 / 7, 90 %), so the light has a readable edge on light walls and snow.
- **What it narrows down to (measured, normal, the 19 homed things per room; `area-stats.mjs` in the round-1 notes)**: other spots whose centre is inside the dotted edge, median / max: living room 1 / 2, attic 2 / 3, porch 1 / 4, kitchen 1 / 5, bedroom 1 / 3. Things whose light holds **no other spot** (tip 1 already gives the answer): living room 6, attic 5, porch 5, kitchen 1, bedroom 4. That is fine: those are mostly unique things on their own shelf, and tip 1 still asks the player to look and match. Look-alikes of the **same group** fully inside the clear part: 0 (living room) to 6 (attic) things per room; the offset `d` has a median of 26 to 31 units. The earlier claim "covers 2 to 4 look-alike spots" was wrong and is withdrawn.

**2.4.2 Spot (tip 2).** The place hole shrinks onto the spot and the **F12 hint ring** shows on the spot: rounded rect target + 4, `rx` 8, gold-light 35 % fill, gold-deep dash 6 / 5 over a 5.5 ink edge at 85 %, pulsing .96 ↔ 1.04 (800 ms, alternate) **until the tip ends**. For a decoy the spot is the whole basket box (F12 rule).

### 2.5 Help bubble

Opens from the chip, in the top slot (`top: calc(var(--header-zone) + 10px)`, tail on the chip), centred, `width: min(320px, 100% − 32px)`, unless the placement rule (2.8) moves it lower (then without a tail; the open chip, gold-light with an ink ring, still shows where it came from). Cream, 2 px ink, radius 20, `--shadow-card`, padding 10 / 12 / 14. `role="dialog"`, `aria-label="Help"`, not modal. **110 px tall** (measured).

- **Compact form** (`.is-compact`, 76 px tall, 136 px stacked): only when the full bubble passes the placement rule (2.8) nowhere. The title is hidden visually (the counter pill shows the count; it stays the dialog's description for screen readers and is still announced), padding 8 / 12 / 12, the buttons unchanged. Measured: only the porch in normal with every thing loose at 360 × 740 safe-top 24 (y 94), 390 × 664 (y 70) and 390 × 664 safe-top 20 (y 90), each time in the top slot with its tail; the full bubble covered 43 %, 35 % and 77 % of the mittens there.

- **Title** (15 / 20, 600, centred, one line): the count of **what glows**: "**{n} things left to tidy**" ("1 thing left to tidy"). While the present is still locked it has no ring, so it is named instead of counted: "**{n} things left, then the big present**" (longest "23 things left, then the big present", 233 px). No sub-line (the old "They are glowing now." became false when the rings faded). In the jigsaw: "**{n} pieces left**".
- **Two buttons side by side** (`.guide-btn`, the F3 button at bubble size): 52 px tall, 2 px ink, pill, 4 px ledge, label 15 / 20 600 **centred** with a 24 px icon 6 px before it; 8 px apart, each half the width (142 px at 360). Below 360 px wide they stack (bubble 172 px).
  - Main (gold-light fill, gold-deep ledge): `icon-hint-lit` "**Give me a tip**".
  - Second (cream, oat-deeper ledge): `icon-how` "**How to play**".
  - Pressed: down 3 px, 1 px ledge. Focus-visible: `--focus-ring` with the button's own ledge kept (gold-deep on the main button).
- There is no "Show me the spot" button any more: while tip 1 shows, the bulb goes straight to tip 2 (4.1).
- **Rings hold while the bubble is open** and for 4 s after it closes (`bubbleRingsAfterMs`), or until the first grab. So the title is always true while it can be read.
- In: fade + 8 px slide down, `--dur-guide-in` 240 ms. Out: 200 ms.
- Measured (all 5 rooms, normal and easy, 390 × 844 / 360 × 740 / 390 × 664, without and with safe areas 47 / 34, 24 / 0, 20 / 0; 8 things left): it stays in the top slot except on the porch in normal at 360 × 740 with safe-top 24 (moved to y 222) and at 390 × 664 (y 198), where the window-sill things sit right under the slot. It covers at most 18 % of any ring or thing.

### 2.6 Coach (first play per device and mode, and "How to play")

Coach marks laid over the **live** room: nothing to dismiss before playing, no extra screen.

- **Panel** (`.coach`, same frame and tail as the bubble, `width: min(342px, 100% − 32px)`, padding 8 / 16 / 10 / 12), `pointer-events: none` (tap-through), **two compact rows** of a 28 px oat icon tile (radius 8, 22 px icon) + text 15 / 20 500, 6 px apart: **84 px tall**.
  1. `icon-glow` "Put each glowing thing in its spot." (easy: "Put each glowing thing on its outline.")
  2. `icon-hint` on a gold-light tile, text 600: "Tap the bulb for what's left, or a tip."
- **Placed by the rule in 2.8** (top slot first, then lower). Measured over the same 60 room frames as 2.5 (all items loose): the panel stays in the top slot except in the **kitchen** in normal (always: the spatula and whisk on the top cupboard; moved to y 238 at 390 × 844, 241 with safe-top 47, 210 at 360 × 740, 190 at 390 × 664) and the **attic** in normal with less height (y 202 at 360 × 740 safe-top 24, y 182 at 390 × 664). Worst cover of any ring or loose thing: **20 %** (attic at 390 × 844 safe-top 47 in the top slot; kitchen at 390 × 844 at y 238), every other frame ≤ 19 %. The earlier claim "may cover a ring or two of the highest starts" was wrong (the kitchen's spatula and whisk were 100 % hidden) and is withdrawn.
- **No room notes.** Round 0 put a "Things with no spot go here" note on the basket and an "Opens when the rest is tidy" note on the present. Measured, they hid up to 4 things and 8 rings each, and no placement fixes that: the present and the basket sit among the floor starts. Even a 44 px icon-only tag next to the present covers more than 20 % of a neighbour in 19 of 40 frames, and a third panel row for them does not fit on the porch (no y passes). So both rules are taught at the moment they matter instead (3.1): the basket on the first wrong drop, the lock when the present is touched. The coach stays two rows in both modes.
- **Rings** (2.2) on every thing to tidy, for as long as the coach shows.
- **Closes** on: a `pointerdown` on a thing (a grab, which also picks it up), the bulb, any HUD button (restart, music), Escape. **Not** on a tap on the empty room, a scroll attempt or a tap on the panel: a stray first touch does not lose it. Then the panel fades (200 ms) and the rings fade (300 ms). There is no timer and no collapse: the panel is tap-through and covers nothing, so it never holds anyone up, and a slow reader is never cut off.
- **"Seen"** is written (`cg-guide:tidy-<mode>`) when the coach has been **visible for 4 s**, or at the **first correct drop**, whichever comes first, not when it closes. A coach closed by a stray grab after 1 s, with no correct drop in that play, shows again next time.

**Jigsaw coach** (first jigsaw per device per mode, and "How to play" in the jigsaw): the same panel, **three rows**, tap-through, **no tail**, **vertically centred on the board** (the middle rows), not under the HUD:

1. `icon-piece` "Drag each piece up into the frame."
2. normal: `icon-edge` "Start with the flat-edged pieces."; easy: `icon-peek` "Match each piece to the faint photo." (the faint photo is what the peek photo shows)
3. `icon-hint` (gold-light tile, 600) "Tap the bulb for what's left, or a tip."

The round-0 row "Tap the photo button to peek." is gone: the Peek button has its own photo icon. While the coach shows, in normal mode, the **edge slots** of the board glow (easy has the faint photo instead): every edge slot outline drawn gold `#E9B44C` 3 px over an ink 5.5 px edge (non-scaling), fading .25 → 1 → .25 → 1 (three 1.2 s halves, `fill: both`), so it **ends at full opacity** and stays there while the coach shows. It replaces the F14 hint toast on a first jigsaw; it closes like the room coach (first lift, the bulb, a HUD button, Escape). Measured: 118 px tall; it covers 26 to 30 % of the board (the middle rows), **6 of the 20 edge slots** (the middle of the two side columns); the top and bottom edge rows and the four corners stay fully in view at every size, safe areas included; the tray stays clear.

### 2.7 Toasts and the one slot

The game's top toast (style guide section 6) carries the guide's texts (section 8). Every top toast, the game's own included, is placed by the rule in 2.8: the top slot (`top: calc(var(--header-zone) + 8px)`) unless it covers more than 20 % of what it must leave visible, then lower. Rule 16 of `check-layout` keeps every start below a one-line top toast **only with safe-top 0**; with a notch the kitchen's spatula and whisk sit under it (measured 27 % at 360 × 740 safe-top 24), so the rule is needed for every toast. Tip texts may wrap to two lines (the longest label, "tray of gingerbread biscuits", makes a 340 px line). The jigsaw uses its tray-edge pill slot (one line, `nowrap`).

**Slot priority** (one slot under the header; highest first):

| # | What | Rule |
|---|---|---|
| 1 | Restart confirmation "Tap again to start over" | always shows; a HUD press closes the coach and the bubble first, so it is never swallowed |
| 2 | Help bubble | while open, no toast shows (except 1); a toast that comes then is dropped, except the F15 "♪ Now playing", which waits until the bubble closes |
| 3 | Event toasts: the present unlocks ("The big present goes {presentPlace}"), "♪ Now playing" (F15), the lock text, the basket text | show for their time (2.5 to 3 s) over a tip text, then the tip text comes back |
| 4 | Tip text | for as long as its tip shows |
| 5 | Stuck toast (N3) | lowest: never while a tip, the coach or the bubble shows, and never over another toast; it waits for a free slot (still once per play) |

The coach panel and the bubble are panels, not toasts: the coach can share the screen with a toast (it is placed by the rule around it), and closes on any HUD press.

### 2.8 Placement rule (panels and toasts)

**Rule**: no guide panel (coach, help bubble) or top toast may cover more than **20 %** of the box of anything it must leave visible:

- coach, help bubble, stuck toast, lock and basket texts: every visible ring (its circle box at rest size, `r` not the popping or breathing size) and the art box of every loose thing (the locked present included), and for the basket text the basket's ring;
- tip text: the tip's gold ring, its place (the area's clear part, 0.7 R, or the spot ring) and the held thing.

**How**: candidates from the top slot downwards in 4 px steps, centred, down to `innerHeight − safe-bottom − 12`; the first that passes wins. The help bubble has a second size candidate, its compact form (2.5), searched the same way only when no full-size candidate passes (`placeInSlots`). If none passes, the one with the smallest worst cover over all sizes (and a dev warning). Re-run on resize, when the rings change, and when the tip's thing is put down. In the top slot a panel has its tail on the chip; lower, it has none. All in CSS px from the room transform, like the F5 bubble clamp. The builder asserts it in dev builds (`checkGuideCover()`, like `checkHeaderZone()`).

**Test**: for every view in the preview, at 390 × 844, 360 × 740 and 390 × 664, with and without safe areas, normal and easy, all five rooms: `max(intersection area / box area) ≤ 0.20`. Measured after round 1 (`measure.js` in the round-1 notes, reviewer A's script with ring cover added): coach, bubble, lock and basket views: 210 frames, worst 20 %; tip, held-tip, decoy-tip and nudge views: 270 frames, worst 20 %.

## 3. Flows

### 3.1 Tidy-up

| t | First play on this device in this mode | Later plays (replay, "Play again", reload, another card) |
|---|---|---|
| "Start tidying" tap | HUD fades in (200 ms, F3) | same |
| + 200 | rings pop top to bottom; the locked present's badge hops | rings pop |
| + 300 | coach panel fades in (240 ms) | no coach, no toast |
| + 4 300 | `cg-guide:tidy-<mode>` = "seen" if the coach still shows | rings fade (or at the first grab) |
| coach closes (grab, bulb, HUD button, Escape) | coach and rings fade; the idle clock starts | idle clock started at the tap |

The F12 start toast ("Every thing has its own spot.") is gone: the coach row says it.

**Playing.** Nothing appears by itself except the nudge (section 4). The "not here" shake on a look-alike spot (F12 section 7) stays: it is feedback, not help.

**First wrong drop of any thing** (normal, once per play): the **basket rings** (the 2.4.2 spot ring on the basket box, pulsing, 3 s) and the toast "**Things with no spot go in the basket.**" (kitchen: "…in the crate.", `basketWord` in `scene.json`). It fires on the first wrong drop of **any** thing, decoy or not, so its timing says nothing about which things are decoys (review A17). It replaces the F12 toast "Things without a spot go in the basket".

**Locked present touched**: wobble (F3), the badge hops, the toast "**The big present unlocks when the rest is tidy.**" (2.5 s). It replaces "Save the big present for last". Unlock is unchanged (F3 / F12: toast "The big present goes {presentPlace}").

**Stuck.** The bulb glows after 30 s without a correct drop (easy 20 s), or at once after the same thing was dropped wrongly twice. After another 30 s of glowing without a tap, the toast "Stuck? Tap the bulb for a tip." shows once (3 s; once per play), subject to the slot priority (2.7): never while a tip shows.

**Bulb tap** (no tip on screen): the rings pop on every remaining thing (the locked present's badge hops); the bubble opens. The rings hold while the bubble is open and 4 s after it closes, or until the first grab. The bubble stays until a choice, the bulb again, a tap outside it, Escape, or a grab (a press on a thing closes the bubble **and** picks the thing up).

**"Give me a tip"**: the bubble goes (the rings fade); a tip starts on the thing and at the level of 4.1 (normal: usually tip 1: gold ring + wobble on the thing, the area light, toast "Take the {label} into the light."; easy: the spot at once).

**Bulb during tip 1** (normal, jigsaw): **tip 2 at once** on the same thing, no bubble, no rings: the light narrows to the spot, the hint ring pulses there, the thing wobbles, toast "Here is the spot." (decoy: "This one has no spot. It goes here."). One tap from "area" to "spot" (review A4).

**Bulb during tip 2** (or an easy tip): the tip ends and the bulb works as with no tip (rings + bubble), so "How to play" and the count are never more than one tap away.

**"How to play"**: the bubble goes and the coach shows again (panel, rings) until it closes (same closing rules). It does not touch storage.

**All tidy**: the chip goes, the nudge stops, any tip ends.

**Restart / "Play again"**: everything resets (tips, nudge, idle clock, the stuck toast's and the basket text's once-flags); the start card shows (F3); after it, "later plays" in the table above.

### 3.2 Jigsaw

| t | First jigsaw on this device in this mode | Later |
|---|---|---|
| end of the spill (F14 3.3) | coach panel + edge slots glow (normal), focus on the first tray piece (F14) | the F14 hint toast "Drag the pieces into the frame." (4 s), as today |
| + 4 s, or the first piece placed | `cg-guide:jigsaw-<mode>` = "seen" | |
| first lift, the bulb, a HUD button, Escape | coach fades; idle clock starts | idle clock started at the end of the spill |

- **Bulb**: the bubble "{n} pieces left" with "Give me a tip" and "How to play". No rings (every piece is in the tray already). During tip 1: tip 2 at once, as in the room.
- **Tip 1**: the tray scrolls (smooth 300 ms, instant in reduced motion) until the tip's piece is fully in view, at least 36 px from the right fade and 28 px from the left; its **cell gets the gold ring** (a rounded rect **12 px inside the cell**, radius 12: gold 3.5 px, ink 3 px outside it, gold-light halo 5.5 px, breathing; the halo ends exactly at the cell edge, so the tray scroller never clips it: measured, the halo top equals the scroller top at every size) and the piece wobbles (±3°, 2 swings). The **board** dims outside a soft circle of radius 1.7 × the shorter cell side, centred 0.55 cells off the slot centre (direction from the piece index hash), clipped to the board, with the dotted cream edge. Pill text: "This piece goes in the light." for **3 s**; then the light and the gold cell carry the tip.
- **Tip 2**: the light narrows to the slot (radius 0.95 cell), the slot outline is drawn gold-dashed (`#C28A2A` 3 px dash 6 / 5, gold-light 40 % fill) over an ink 6 px edge, both non-scaling, pulsing. Pill text: "Here is its spot." for 3 s.
- A tip follows the same lifecycle as in the room (4.1): lifting the tip's piece keeps the light (that is where it goes); a wrong drop of it keeps the tip; a lift of another piece, a correct drop or the bulb (tip 2) ends it.
- **"Solve it for me"** (F14, 60 s, tray-edge pill) stays the last resort and **wins the pill slot once it is due**: a tip text that comes later is not shown (the light and the gold cell still show the tip), and one that is showing gives way at once. The jigsaw has **no stuck toast**: at 60 s the "Solve it for me" pill already appears in that slot.
- **Solved**: the chip goes (counter "Solved!").

## 4. Rules (all of them; nothing else ever shows help)

**Idle clock** (per step, tidy-up or jigsaw): the time since the latest of: the step started (coach closed, or "Start tidying" / end of spill without a coach), a correct drop, the bulb tapped, a tip shown. It restarts when the page becomes visible again, and is stopped while the turn note (landscape) shows.

| # | When | What | Ends |
|---|---|---|---|
| N1 | idle clock ≥ **30 s** (normal, jigsaw) / **20 s** (easy) | bulb nudge (2.1); also during a tip (the bulb then gives tip 2) | bulb tap, correct drop, all tidy / solved |
| N2 | the same thing (piece) dropped wrongly **twice** since the last correct drop | bulb nudge at once | as N1 |
| N3 | tidy-up only: the nudge has shown **30 s** without a bulb tap | toast "Stuck? Tap the bulb for a tip." (3 s), **once per play**, never while a tip shows (2.7 slot priority) | timer |
| R1 | play start | rings: until the coach closes (first time) or 4 s (later) | first grab |
| R2 | bulb tap with no tip on screen (tidy-up) | rings on every remaining thing while the bubble is open, then 4 s | first grab, "Give me a tip" |
| T | tips | the state machine in 4.1 | |
| B1 | first wrong drop of any thing (normal) | basket ring + basket text, 3 s, once per play | timer, a grab |
| L1 | the locked present touched | wobble, badge hop, lock text 2.5 s | timer, a grab |
| C1 | first play per device per mode / first jigsaw per device per mode | coach | grab / lift, bulb, HUD button, Escape |
| C2 | "How to play" | coach again | as C1 |

The old triggers are gone: no ring after 25 s idle, no repeat every 20 s, no ring on lift after two wrong drops, no ring when a hint "came due" during a drag.

### 4.1 Tip state machine (`createGuide()`)

State: `tip = null | { thing, level: 1 | 2 }`, plus the **ladder memory** `asked`: the set of things that have had a tip 1 since the last correct drop (cleared by any correct drop), and `lastWrong`: the last thing dropped in a wrong place since the last correct drop.

**Which thing** ("Give me a tip"; the order is fixed, first match wins):

1. `lastWrong`, if it is still loose;
2. the thing of the most recent tip since the last correct drop, if it is still loose;
3. the first loose, unlocked thing in `help.order` (easy: `help.order` filtered to the easy things);
4. the present, if unlocked.

**Which level**: easy, or the present, or a thing already in `asked`: **tip 2**. Otherwise **tip 1** (and the thing joins `asked`).

| Event | tip = null | tip = 1 on X | tip = 2 on X |
|---|---|---|---|
| bulb tap | rings + bubble (R2) | **tip 2 on X** (no bubble, no rings) | tip ends; rings + bubble |
| "Give me a tip" | tip on thing / level above | (bubble not open) | (bubble not open) |
| grab of X | | stays; the gold ring and X's hole fade, the place hole stays | same |
| grab of another thing Y | | tip ends (light fades 200 ms); `asked` keeps X | same |
| X dropped on its spot | | tip ends; correct drop: `asked` cleared, `lastWrong` cleared | same |
| X dropped anywhere else (a wrong spot inside the light included) | | **stays at tip 1**; the gold ring and hole come back around X where it lies; `lastWrong` = X (counts for N2) | stays at tip 2; as left |
| all tidy, restart, step ends | | tip ends | tip ends |

So tip 1 ends only on a correct drop of its thing, a grab of a different thing, or the bulb (which turns it into tip 2). Example (review B4): tip 1 on A; the player grabs B (tip ends), drops B wrongly, taps the bulb, "Give me a tip": rule 1 picks B, tip 1 on B. If they then ask about A again (after B is tidied: `asked` is cleared, so tip 1; before: A is in `asked`, so tip 2).

## 5. Data and code

- `targets.json` `modes.normal.help.order`: **kept**, it is the order of 4.1 rule 3 (easy things first, look-alikes, hidden starts, decoys last; the present is not in it). `help.ring`: **kept**, it is the spot ring (2.4.2) and the basket ring (B1).
- `help.idleMs`, `help.repeatMs`, `help.wrongDropsForRing`: **no longer read**. Leave them in the files for now (`check-layout` and the generators know them); drop them from the scene generators and `check-layout.mjs` when those are next touched. `modes.easy.help` stays `null`: easy reuses `modes.normal.help.order` filtered to its things.
- New constants in code (`src/guide/config.ts`, like `src/jigsaw/config.ts`): `nudgeMs { normal: 30000, easy: 20000, jigsaw: 30000 }`, `stuckToastMs: 30000` (after the nudge), `wrongDropsForNudge: 2`, `startRingsMs: 4000`, `bubbleRingsAfterMs: 4000`, `coachSeenMs: 4000`, `basketTextMs: 3000`, `lockTextMs: 2500`, `jigTipTextMs: 3000`, `areaRadius: 84`, `areaClear: 0.7`, `areaOffset: 0.4`, `areaMargin: 4`, `thingHolePad: 22`, `spotHolePad: 24`, `coverMax: 0.2`, `jigAreaCells: 1.7`, `jigAreaOffset: 0.55`, `jigSpotCells: 0.95`, `basketWord: { kitchen: 'crate' }` (default "basket"), plus the copy (section 8).
- `createStuckHelp` and `createWrongDrops` in `src/rules.ts` are replaced by a pure, DOM-free `createGuide()` state machine (idle clock, nudge, stuck toast once, the tip machine of 4.1, the once-flags) driven by fake timers in tests, like `src/jigsaw/help.ts`. `pickHelpItem` is reused for 4.1 rule 3 with `after = -1`.
- **Storage** (`src/storage.ts` `readKey` / `writeKey`, never throwing): `cg-guide:tidy-normal`, `cg-guide:tidy-easy`, `cg-guide:jigsaw-normal`, `cg-guide:jigsaw-easy` = `"seen"`, written after the coach has shown **4 s** or at the **first correct drop / placed piece**, whichever comes first (not when it is merely shown or closed). Blocked storage: remember it in memory for the page session, so "Play again" doesn't show it twice. Same for demo links. Scene does not matter: the rules are the same in every room.
- No analytics.
- **Coach flag (for Florian and the tester):** open a card as `/play/?coach#<token>` (any link, with `?coach` put in front of the `#`). The coach then shows again on the first play of each mode on that page, as on a fresh device; "Play again" on the same page does not repeat it, and a reload with the flag shows it again. `?coach=0` is off. It is a query parameter, never part of the `#fragment`: the token format and `getToken()` (which reads `location.hash` only) are unchanged, so printed QR codes and old links work exactly as before. It ignores the stored `cg-guide:*` values for that page; it does not delete them. Code: `src/guide/coach.ts`.

## 6. Layers (game)

Stage, bottom to top (F12 section 6 plus F18): room, dim, lit, ghosts, back items (z 1), front (z 1), easy decor, **rings layer** (z 1; F12 hint ring → now the item rings, the spot ring and the basket ring), items (z 2), **spotlight (z 2, after the items in the tree)**, name tags (z 3), the held present (z 3), sparkles; the held item (z 4). So the held thing, the present included, is always above the dim (2.3). HTML in CSS px above the stage: HUD (the chip), the bubble "Tap to open", toast, **coach panel / help bubble** (z 5, after the toast in the DOM), turn note (z 9). Jigsaw: the board gets one more SVG (`.g-board`, board units, `pointer-events: none`, `overflow: hidden`) after `.jig-glint`, for the dim, the edge-slot glow and the gold slot; the coach / bubble live in the jigsaw root after the toast.

The slot rules are in 2.7, the placement rule in 2.8.

## 7. Decoys and the basket (normal)

- **Rings treat decoys like everything else.** A decoy must be moved, so it glows; every ring looks the same, so "show what's left" never says which things are decoys. The count in the bubble includes them, as the counter does.
- **The basket rule is taught, the decoys are not named.** The basket text and ring come on the first wrong drop of **any** thing, so they say *that* some things have no spot and *where* they go, not which; the player still has to judge which ones (the decoy look rule makes that fair, F12 section 5). Before F18 the rule was learned only by failing with a decoy; now the first failure of any kind teaches it.
- **Tips reach decoys last.** `help.order` lists them after every homed thing, so a tip only lands on a decoy when every other loose thing is tidied, or when the player asks right after dropping that decoy wrongly (4.1 rule 1). Then tip 1 lights the basket area (the player learns "this one has no spot" by asking about that one thing), tip 2 rings the whole basket and says "This one has no spot. It goes here."
- So the cheap ways to spot decoys stay closed: no different ring, no "decoy" count, no tip that lists the decoys, no basket text that fires only for decoys.

## 8. Copy (English; christmas lowercase; one exclamation per screen at most)

> F27 (#102): the game is in Dutch. The texts that count are in `src/guide/config.ts` (`GUIDE_TEXT`); the English below is the design as it was written.

Widths measured in Fredoka 15 px (500 unless noted), in Chromium. Coach rows: ≤ 258 px (one line at 360: panel 328 − 4 border − 28 padding − 28 tile − 10 gap). Toasts: ≤ 256 px for one line at 360 (style guide: max width screen − 48, padding 20), wider texts wrap to two lines (placed by 2.8).

| Key | Text | Width |
|---|---|---|
| coach.glow | Put each glowing thing in its spot. | 225 |
| coach.glowEasy | Put each glowing thing on its outline. | 248 |
| coach.help (600) | Tap the bulb for what's left, or a tip. | 241 |
| jig.coach.drag | Drag each piece up into the frame. | 232 |
| jig.coach.edge | Start with the flat-edged pieces. | 219 |
| jig.coach.edgeEasy | Match each piece to the faint photo. | 243 |
| bubble.title (600) | {n} things left to tidy / 1 thing left to tidy | ≤ 138 |
| bubble.titleLocked (600) | {n} things left, then the big present / 1 thing left, then the big present | ≤ 233 |
| bubble.titleJig (600) | {n} pieces left / 1 piece left | |
| btn.tip (600) | Give me a tip | 88 |
| btn.how (600) | How to play | 80 |
| btn.help aria-label | Help: show what's left and tips | |
| tip.one | Take the {label} into the light. (label lower-case first letter, set in 600; "take the … into" works for singular and plural labels: wellies, skates, slippers, oven mitts, coal buttons) | 191 to 341 with the label in 600; 39 of the 120 labels make it wider than 256, so it wraps to two lines at 360 |
| tip.two | Here is the spot. | 108 |
| tip.twoDecoy | This one has no spot. It goes here. | 226 |
| tip.present (existing) | The big present goes {presentPlace} | |
| lock | The big present unlocks when the rest is tidy. | 303 (two lines at 360 and 390) |
| basket | Things with no spot go in the {basketWord}. | 245 (basket), 236 (crate) |
| stuck | Stuck? Tap the bulb for a tip. | 193 |
| jig.tip.one | This piece goes in the light. | 182 |
| jig.tip.two | Here is its spot. | 102 |

Easy uses tip.one too (its light is on the exact spot). Removed: "Every thing has its own spot." (start toast), "Save the big present for last" (locked toast), "Things without a spot go in the basket" (decoy toast), round 0's "Try the {label}.", "Show me the spot", "They are glowing now.", "Need a hand?", "Stuck? Tap the bulb for help.", "Tap the photo button to peek." and the two room notes. Tip 2 names no thing: the gold ring and tip 1's text already did.

## 9. Reduced motion (`prefers-reduced-motion: reduce`)

Rings appear and go with a 150 ms fade (no pop, breathe or twinkle; no stagger); the lock badge does not hop; the coach and bubble fade 150 ms in **and out** (no slide: the `.is-leaving` rules, which outrank the base rules, get their own fade-only rule inside the media query, `fade-out` 150 ms linear, for `.guide-panel.is-leaving` and `.g-ring.is-leaving`); toasts fade only (F3); the spotlight jumps from the area to the spot (no move); no wobble; the spot ring is static; the nudge is the gold chip and lit bulb with a static ring; the tray scrolls instantly; the edge-slot glow is static at full opacity. Tokens: the F18 block in `tokens.css`.

## 10. Accessibility

- The chip is a real `<button>` "Help: show what's left and tips" with `aria-haspopup="dialog"` and `aria-expanded`; tap area 52 × 48. Bubble buttons are 52 px tall. The coach takes no input.
- Bubble: `role="dialog"` `aria-label="Help"`. Opened by keyboard: focus on its first button; Escape or Tab past the last button closes it and returns focus to the chip. Opened by touch: focus stays put.
- The coach panel is `role="note"`; its text and the bubble title are announced through the existing polite status region (the toast) once. Escape closes the coach.
- Tip texts, the lock and basket texts go through the toast's `role="status"`.
- Nothing relies on colour: rings are ink + cream, the spotlight is a brightness difference, the nudge is a darker chip, an ink ring and a different icon, and the tip ring is thicker as well as gold. Checked in greyscale and with deuteranopia on all five rooms (checklist 21).
- In the jigsaw, Tab order (DOM order): Peek, **Help**, music, the tray pieces, "Solve it for me" (when shown). This replaces the F14 order in `jigsaw.md` section 10.

## 11. What changes vs today

1. No automatic hint ring: the 25 s idle ring, the 20 s repeat, the ring on lift after two wrong drops and the "came due during a drag" ring are removed.
2. The counter pill gets a help chip (bulb) on its right end, in the room and in the jigsaw; the counter bump moves to the whole pill.
3. Every play starts with rings on everything to tidy (hidden starts included); the first play per device and mode also shows the two-row coach panel. The start toast is removed.
4. New help bubble: what's left ("{n} things left to tidy" / "…, then the big present"), "Give me a tip", "How to play".
5. Tips: one thing at a time, area first, then the exact spot (the bulb during tip 1), with a spotlight; easy has one level.
6. The bulb nudges after 30 s without progress (easy 20 s) or after two wrong drops of one thing; one stuck toast per play after 30 s more.
7. Locked present: badge hop + "The big present unlocks when the rest is tidy." Decoys: on the first wrong drop of any thing, the basket rings + "Things with no spot go in the basket." (crate in the kitchen).
8. Easy mode gets help (it had none).
9. Jigsaw: help chip, a first-time coach (instead of the hint toast on a first jigsaw), two tip levels. "Solve it for me" is unchanged and wins its slot.
10. Every top toast, the game's own included, follows the placement rule (2.8).
11. Five new icons in `design/assets/ui/`: `icon-hint`, `icon-hint-lit`, `icon-how`, `icon-glow`, `icon-edge`.

## 12. Builder checklist

Each line is pass or fail, at 360 × 740, 390 × 844, 390 × 664, each with and without safe areas (47 / 34 on 390 × 844, 24 / 0 on 360 × 740, 20 / 0 on 390 × 664), on easy and normal, in all five rooms and the jigsaw.

1. The header shows restart left, the counter pill with the bulb chip centred, music right; at 360 px the pill clears both buttons by ≥ 30 px. The chip's tap area is 52 × 48. The idle chip is cream with a shadow and an oat-deeper ring (not flat oat).
2. First play on a clean device (clear `localStorage`): after "Start tidying" every loose thing has a ring, including every `start.hidden` thing behind furniture or under another thing, and the locked present has none (its badge hops). The two-row coach panel shows; no room notes.
3. **Cover** (2.8): `checkGuideCover()` reports no panel or toast covering more than 20 % of any ring box (rest size) or loose thing's art box, in every room, mode and size above, for the coach, the bubble (with 8 things left), the stuck, lock and basket texts; and no tip text covering more than 20 % of the tip's gold ring, place or held thing. In the kitchen (normal) the coach sits below the top cupboard, not over the spatula and whisk.
4. The coach is tap-through: a thing under the panel can be grabbed at once. A tap on the empty room or on the panel does **not** close it; a grab, the bulb, restart, music or Escape does (panel and rings fade).
5. `cg-guide:tidy-<mode>` is written after the coach has shown 4 s or at the first correct drop, not before: close it with a grab within 1 s, put nothing in place, reload: the coach shows again.
6. "Play again", restart, reload after "seen": no coach, the rings show for 4 s or until the first grab, no start toast.
7. For 30 s (easy 20 s) after the last correct drop nothing appears by itself; then the bulb glows and pulses; 30 s later the toast "Stuck? Tap the bulb for a tip." shows once in that play. A correct drop stops the nudge.
8. With a tip showing, the stuck toast never shows (start a tip, wait 70 s: the bulb may nudge, no stuck toast).
9. Dropping the same thing wrongly twice starts the nudge at once.
10. Bulb tap with no tip: every remaining thing rings (decoys too), the bubble shows the right count (the locked present is named, not counted: "8 things left, then the big present" with 8 rings), "Give me a tip" and "How to play" side by side, 52 px tall; the rings stay while the bubble is open and 4 s after it closes, or until the first grab; a press on a thing closes the bubble and picks the thing up.
11. "Give me a tip" (normal): the thing of 4.1 gets the gold ring and wobbles, the room dims outside an area that holds its whole spot inside the clear part but is not centred on it, toast "Take the {label} into the light."
12. Lift the tip's thing: its gold ring and its hole fade, the area stays, the held thing is **not dimmed** (also the present, `tip-drag?tip=gift-final`). Drop it on a wrong spot inside the light: tip 1 stays, the gold ring comes back where it lies.
13. Bulb during tip 1: tip 2 at once (no bubble, no rings): the light narrows to the exact spot with the pulsing hint ring; toast "Here is the spot." On a decoy: the basket, "This one has no spot. It goes here." Bulb during tip 2: rings + bubble.
14. Tip 1 on A, grab B (tip ends), drop B wrongly, bulb, "Give me a tip": tip 1 on B. Then bulb again: tip 2 on B. A correct drop ends the tip and clears the ladder.
15. Easy: "Give me a tip" shows the spot at once with "Take the {label} into the light."
16. Touching the locked present: wobble, badge hop, the lock text 2.5 s. First wrong drop of **any** thing (normal): the basket (kitchen: the crate) rings and the basket text shows 3 s, once per play.
17. Slot priority (2.7): arm restart while the coach or the bubble shows: they close and "Tap again to start over" shows. Turn the music on during a tip: "♪ Now playing" shows, then the tip text comes back.
18. "How to play" shows the coach again (panel, rings) and it closes by the rules of line 4.
19. Jigsaw, first time per mode: the three-row coach over the middle of the board and the edge-slot glow (normal), which ends at full opacity; the top and bottom edge rows are not covered; the first lift closes it; `cg-guide:jigsaw-<mode>` is written by line 5's rule. Easy's second row has the peek icon. Later: the F14 hint toast as before.
20. Jigsaw bulb: "{n} pieces left"; tip 1 scrolls the tray to the piece, rings its cell (the ring is not clipped by the tray), dims the board outside an area, shows its text for 3 s; bulb: tip 2 shows the slot; "Solve it for me" appears at 60 s even while a tip is on, and takes the pill slot from a tip text.
21. With colour removed (`filter: grayscale(1)`) and with a deuteranopia filter: rings, the spotlight, the tip ring and the chip states (idle, nudge, open) are still clear in **all five rooms** (attic dark wood, porch snow, kitchen green cupboards, bedroom blue wall, living room) and in the jigsaw. The nudge chip is visibly darker than the idle chip in greyscale.
22. Reduced motion: no pop, breathe, wobble, hop, pulse or slide, also when the coach, the bubble or the rings **leave** (fade only); the spotlight jumps; the edge glow is static; everything still readable.
23. Keyboard: Tab reaches the chip; Enter opens the bubble with focus on its first button (the focus ring keeps the gold-deep ledge); Escape closes it and returns focus to the chip. Screen readers hear "Help: show what's left and tips", the bubble title and tip texts.
24. Blocked storage (Safari private): the coach shows on the first play, not again after "Play again" in that session; no error.
25. No timers fire after all tidy / solved, after restart, or after `destroy()` (unit tests on `createGuide()` with fake timers cover N1 to N3, R1, R2, B1, L1, the coach-seen rule and every row of the 4.1 table).

## 13. As built (F18 builder)

Code: `src/guide/config.ts` (constants and copy, section 5 and 8), `src/guide/guide.ts` (`createGuide()`, the pure state machine of section 4), `src/guide/coach.ts` (once per device per mode, the coach flag, the seen rule), `src/guide/geometry.ts` (ring radius, area, holes, the placement rule of 2.8), `src/guide/dom.ts` (chip, bubble, coach, placement); wired into `src/game.ts` and `src/jigsaw/view.ts`. Unit tests: `src/guide/guide.test.ts`. Decided by Florian: nudge 30 s normal / 20 s easy (question 1); coach once per device per mode (question 2).

Readings where this document left a choice:

1. **Tip text by how the tip came.** "Here is the spot." (decoy: "This one has no spot. It goes here.") only when the bulb turns tip 1 into tip 2. A tip that starts at level 2 from "Give me a tip" (easy, the present, a thing asked about before) says "Take the {label} into the light."; for a decoy, the decoy text.
2. **Jigsaw tips have two levels in both modes** and the nudge is 30 s in both (3.2 and `nudgeMs.jigsaw` make no mode difference).
3. **The bulb during the coach** closes the coach and then does what the bulb does (rings + bubble). **The bulb while the bubble is open** only closes it (rings hold 4 s).
4. **A press on the locked present** counts as a press on a thing: it closes the coach and the bubble, then L1.
5. **Screen-reader text:** the coach rows and the bubble title are announced once through a separate polite `sr-only` status region (not the visible toast), so the toast slot keeps its own priority; tip, lock, basket and stuck texts go through the toast's `role="status"`.
6. **The stuck toast** that comes due while the slot is taken (a tip, the coach, the bubble, a toast) is checked again every second (`stuckRetryMs`), still once per play.
7. **A coach and a toast at once:** the toast is placed first, then the coach by 2.8 with the toast's box added to what it must leave visible.
8. **Jigsaw wrong drop** (for N2) is any lifted piece let go off its slot (the jigsaw has no minimum move).
9. **Jigsaw tab order:** the F14 "Solve it for me" skip link stays first in the DOM (jigsaw.md 14.4, visually hidden before 60 s), then Peek, Help, music, the tray pieces.
10. **The jigsaw bubble** sits in the top slot with its tail on the chip (nothing in the room to avoid there); the jigsaw coach is centred on the board without a tail.
11. **Bubble follow-up (cover at small sizes).** A room that fills a short screen leaves no place for the 110 px bubble: on the porch at 390 × 664 every centred (and every left- or right-shifted) position covers at least 33 % of a thing. So the placement search got a second size candidate, the compact bubble (2.5), rather than a per-scene tweak. The earlier sweep missed it because the game API's rate limit (60 calls in 10 minutes per client) sent its later frames to the demo level, which reads as cover 0; the sweep now checks every frame is the recipient's level and scene and gives each frame its own client address.
12. **Rings are composited HTML (drag lag fix).** Every ring (item rings, the tip's gold ring with its sparkle, the spot and basket rings) is a small HTML box with its own SVG in `.g-ring-fx` inside the rings layer, not a child of one stage-sized SVG: pop, breathe, twinkle, pulse and leave are transform and opacity animations the compositor runs, so a waiting tip or the bubble's rings repaint nothing. While anything is held (`.is-holding` on the game root) every ring, sparkle and spot animation pauses (rings already leaving still fade). Measured with the tester's `f18lag.cjs` (CPU 4x): a drag with tip 1 or tip 2 went from 574 / 542 paints and 1 layout per frame to 0 paints and 0 layouts; idle with a tip from 176 paints to 0. The look is unchanged: the sparkle still rides its ring's pop and breaths.

## 13b. V8: what the new UI changes (#74)

Only with `data-ui="new"`; details in `ui.md`, texts in `src/guide/config.ts`.

- 2.6: the coach shows one thing dragged onto its own place instead of a glow on each. Texts `coachDrag`, `coachDragEasy`, `coachStuck`.
- 2.2: no sparkles; the light has the thing's shape and lies behind the furniture for things behind it.
- 2.4: tip 1's circle has a warm fill and stays on screen; tip 2 shows the thing's shape, the basket a frame around all of it. The bulb stays lit during a tip.
- 3.1, B1: the text fits the drop (`notItsSpot`, `hasOwnSpot`, `almost`; easy, once: `notItsOutline`).
- 3.2: the coach of the bigger puzzles has a line for the photo (`jigCoachPeek`); tip 1's circle lies whole on the board; "Solve it for me" asks once more.
- Slips and toasts of one sentence have no full stop.

## 14. Open questions for Florian

1. Is **30 s** (normal) / **20 s** (easy) right for the bulb to start glowing?
2. Coach **once per device per mode** (proposed), or on every first play of each card (a shared family phone would then see it per recipient)?
3. The basket and the lock are no longer explained up front (no room notes, measured: they hid the things around the present and the basket). The basket is taught at the first wrong drop of any thing, the lock when the present is touched. OK, or do you want a third coach row for the basket in normal (it fits in four rooms, but not on the porch, where the panel would cover the window-sill things)?
