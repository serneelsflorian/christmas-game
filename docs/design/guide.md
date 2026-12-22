# F18: how-to-play guide and tip system (issue #47)

Status: design, branch `design/f18-guide`. Builds on the F3 style guide (`style-guide.md`), F12 (`difficulty.md`), F14 (`jigsaw.md`) and F15 (style guide section 14). Original look, in the same hand-drawn F3 style; it copies no other game's tutorial.

Preview: `design/guide-preview.html` (gallery of every state at phone size). One state at your own screen size: `#coach`, `#start`, `#rings`, `#bubble2`, `#tip1`, `#tip2`, `#tip-decoy`, `#tip2-decoy`, `#nudge`, `#lock`, `#hud`, `#jig-coach`, `#jig-bubble`, `#jig-tip1`, `#jig-tip2`; params `?scene=living-room|attic|porch|kitchen|bedroom`, `mode=easy`, `safe=47,34`, `tip=<item id>`. Rebuild with `node design/build-guide-preview.mjs`. Reference CSS: `design/guide/guide.css` (its "game" part is what ships); the page script `design/guide/preview-page.js` shows the geometry (ring sizes, area circle, spotlight mask) in plain JS.

## 0. Why the help ring felt random (Florian's question)

Today (F12, `createStuckHelp` in `src/rules.ts`) the ring fires **25 s after the last correct drop**, whatever the player is doing, then **every 20 s** while nothing is placed, and a ring that comes due during a drag shows right after the drop. It also shows on the **next lift** of a thing that was dropped wrongly twice. So a slow player gets two rings in a row (25 s, then 20 s later, often while busy), and a player who places something every 20 s never sees one. Nothing on screen says it exists or when it comes.

F18 removes every unprompted ring. Help comes **only when the player asks** (one button), the button **glows** when the player seems stuck, and every rule is in the table in section 4.

## 1. The idea in one screen

- **One help button**: a bulb on the right end of the counter pill (header centre). Tap it: every thing that still needs tidying **glows** and a small bubble offers **"Give me a tip"** and **"How to play"**.
- **Tips escalate on one thing**: tip 1 lights the **area** of its spot, tip 2 shows **the exact spot**. A tip is always about one named thing, and it moves on to another thing only after something gets tidied.
- **The first play on a device** starts with a short **coach** over the live room (tap-through, gone at the first touch): the things to tidy glow, a panel says what to do, and two notes point at the basket and the locked present.
- **The bulb nudges**: after 30 s with nothing tidied (20 s on easy) it glows and pulses gently. That is the only automatic thing.
- **The jigsaw** gets the same bulb, coach and tips.

Highlights show **which** things to move, never where they go. Only a tip shows where, and only for one thing at a time.

## 2. Components

### 2.1 Help chip (in the counter pill)

The header keeps its F3 / F15 layout: restart left, counter centre, music right. The counter pill grows a **help chip** on its right end, so the pill reads "count + help" (`.counter-group` in `guide.css`).

- **Pill**: cream, `--shadow-chip`, 48 px tall, `padding-right: 4px`. Inside: the counter (unchanged content, no own background or shadow, `min-width: 128px`, padding 8 / 12 / 8 / 16) and the chip. The **whole pill is centred** in the header (172 px wide: counter 128, chip 40, 4 px end).
- **Chip**: a 40 px circle, `--c-oat` fill, `icon-hint.svg` (24 px). Its **tap area is 48 × 52 px** (`::after`, inset −4 / −4 / −4 / −8): the pill's whole right end. `<button aria-label="Help" aria-haspopup="dialog" aria-expanded="false">`.
- **Fit** (measured): at 360 px the pill spans x 94 to 266; restart ends at 60 and music starts at 300, so 34 px stay clear on each side. 390 px: 109 to 281; 430 px: 129 to 301.
- In the **jigsaw HUD** the same chip joins the jigsaw counter: [Peek] [🧩 n / total · bulb] [music].

| State | Look | When |
|---|---|---|
| Idle | oat chip, `icon-hint` (gold-light glass) | default |
| Pressed | down 1 px, scale .94 (F3 press) | finger down |
| Open | `--c-gold-light` chip with a 2 px ink ring (inset), `aria-expanded="true"` | the help bubble shows |
| Nudge | `--c-gold-light` chip, `icon-hint-lit` (gold glass + rays); every 2.4 s (`--dur-nudge`) a 3 px `--c-gold-deep` ring swells from the chip (scale 1 → 1.45, fading) and the bulb gives one small wiggle (±8°, scale 1.14, first 30 % of the cycle) | section 4 |
| Gone | the chip is removed, the pill is the F5 "All tidy!" / F14 "Solved!" counter | all tidy, puzzle solved |
| Focus-visible | `--focus-ring` | keyboard |

The nudge never moves anything in the room. Reduced motion: no swell, no wiggle; the lit bulb and a static gold-deep ring at scale 1.18 carry the state.

### 2.2 Item rings ("needs tidying")

Every thing that still has to be moved gets a ring around it, drawn **above the front furniture and below the items** (the F12 `.rings` layer), so a thing hidden behind the armchair, the tablecloth or under another thing still shows its ring over the furniture. That is the point of the highlight.

- **Shape**: a circle (spots use a rounded rectangle, section 2.4, so "thing" and "place" never look alike). Centre = the item's start centre (where it lies now), radius `r = clamp(0.41 × hypot(w, h) + 6, 20, 44)` room units (bauble 28, book 30, present 44).
- **Look** (room units, scales with the room): a soft halo `#F6D78A` at 60 %, stroke 9; a dark edge `--c-ink` at 85 %, stroke 5; a cream core `#FFF8EE`, stroke 2.5; one F3 sparkle (13 units) on the ring at 45° top-right. Ink + cream holds on every background (snow, cream wall, dark attic wood, rug), in greyscale and for colour-blind players; the halo adds the warm "glow".
- **Motion**: pop in (scale .5 → 1, `--dur-ring-pop` 280 ms spring), **top to bottom**, 25 ms apart (`--ring-stagger`); then breathe twice (scale 1.07, `--dur-ring-breathe` 1200 ms); the sparkle twinkles (scale .7, 20°, 1.6 s loop). Out: fade + scale .9, 300 ms.
- **Every remaining thing is ringed the same way**, decoys included (section 7). The **locked present gets no ring**; its lock badge hops twice (scale 1.35, 520 ms spring) instead, which says "not yet".
- Rings **never show while something is held**: the first `pointerdown` on any thing fades them all. So a ring can never be mistaken for "drop it here", and dragging is never cluttered.
- Implementation: one `<svg viewBox="0 0 W H">` the size of the room inside the rings layer, `pointer-events: none`.

### 2.3 Spotlight (tips)

A tip dims the room outside the light: one SVG in room units in a new **`.spotlight` layer in the stage, after the name tags, z 3** (above every loose and placed thing and the tag, below the held thing z 4, the HUD and the notes). It is a full-room rect, fill `#2B1C24` at 50 % (`--c-guide-dim`), with a mask of soft-edged holes (circles filled with a radial gradient: black to 70 % of the radius, white at 100 %). `pointer-events: none`.

- **Holes**: one around the tip's thing (its ring radius + 10) and one for the place (2.4.1 area or 2.4.2 spot).
- In: fade 300 ms. Tip 1 → tip 2: the place hole moves and shrinks from the area to the spot over `--dur-spot-move` 420 ms `--ease-in-out` (animate the hole group's `transform`). Out: fade 200 ms.

### 2.4 Tip marks

The tip's thing gets the **gold ring** (2.2 with a gold `#E9B44C` core, stroke 3.5, halo 85 % stroke 11) and the F3 wobble (±6°, 3 swings, 300 ms) when the tip starts.

**2.4.1 Area (tip 1).** A circle of **radius 84 room units** that always holds the spot, but whose centre is moved off the spot, so the spot is not simply "the middle of the light": direction = `hash(item id) mod 360°` (`h = h × 31 + charCode`, unsigned 32-bit), distance `min(0.4 × 84, 84 − half-diagonal of the spot − 8)`; then the centre is clamped to x 40 to 350, y 150 to 790 and pulled back towards the spot if the spot would leave the circle. Edge: a dotted cream circle at 86 % of the radius (stroke 2.5, dash 2 / 7, 90 %), so the light has a readable edge on light walls and snow. 84 units covers 2 to 4 look-alike spots on the tree, mantel, shelf, pegs or hooks, so the player still reads the pattern cue (normal stays a puzzle), and narrows a unique thing to "over there".

**2.4.2 Spot (tip 2).** The place hole shrinks onto the spot (radius = half-diagonal of the target box + 16) and the **F12 hint ring** shows on the spot: rounded rect target + 4, `rx` 8, gold-light 35 % fill, gold-deep dash 6 / 5 over a 5.5 ink edge at 85 %, pulsing .96 ↔ 1.04 (800 ms, alternate) **until the thing is dropped**. For a decoy the spot is the whole basket box (F12 rule).

### 2.5 Help bubble

Opens from the chip (tail on the chip), in the toast slot: `top: calc(var(--header-zone) + 10px)`, centred, `width: min(296px, 100% − 32px)`. Cream, 2 px ink, radius 20, `--shadow-card`, padding 12. The tail is a 14 px rotated square, its tip on the chip's centre (`--tail-x` = chip centre − panel left, set on layout and resize). `role="dialog"`, `aria-label="Help"`, not modal.

- Title (15 / 20, 600, centred): "**{n} things left to tidy**" ("1 thing left to tidy"), sub-line 13 / 18 ink-soft "They are glowing now." In the jigsaw: "**{n} pieces left**" / "Need a hand?".
- Two buttons, 44 px tall, full width, 8 px apart (`.guide-btn`): pill, 2 px ink, label 15 / 20 600, 24 px icon 10 px from the left.
  - Main (gold-light fill, gold-deep 3 px ledge): `icon-hint-lit` "**Give me a tip**", or `icon-spot` "**Show me the spot**" when a tip 1 is open on a thing (section 4, rule T4). Easy mode always says "Give me a tip".
  - Second (cream, oat-deeper ledge): `icon-how` "**How to play**".
- In: fade + 8 px slide down, `--dur-guide-in` 240 ms. Out: 200 ms.

### 2.6 Coach (first play per device and mode, and "How to play")

Coach marks laid over the **live** room: nothing to dismiss before playing, no extra screen.

- **Top panel** (`.coach`, same frame and tail as the bubble, `width: min(342px, 100% − 32px)`, padding 12 / 16 / 14), `pointer-events: none` (tap-through), two rows of a 32 px oat icon tile (radius 10) + text 15 / 20 500, 8 px apart:
  1. `icon-glow` "Put each glowing thing in its spot." (easy: "Put each glowing thing on its outline.")
  2. `icon-hint` on a gold-light tile, text 600: "Stuck? Tap the bulb for help."
- **Room notes** (`.lock-note`, HTML in CSS px, positioned through the room transform like the F3 bubble): a 36 px cream pill, 2 px ink, `--shadow-chip`, a 24 px icon and a 15 / 20 600 label, tail down 8 px below the pill, the tail tip at the anchor; clamped 8 px inside the screen edges, the tail follows the anchor (F5 bubble clamp). `pointer-events: none`.
  - **Basket note** (normal only): anchor = basket box top centre − 2; `icon-basket` "Things with no spot go here".
  - **Lock note**: anchor = the present's start box top centre − 2; `badge-lock` "Opens when the rest is tidy".
- **Rings** (2.2) on every thing to tidy, for as long as the coach shows.
- The coach stays until the **first action**: a `pointerdown` on a thing, a tap anywhere in the room, the bulb, Escape. Then the panel and notes fade (200 ms) and the rings fade (300 ms). There is no timer: the panel is tap-through, so it never holds anyone up.
- Measured: two rows keep the panel 102 px tall (y 70 to 172 with safe-top 0); at 390 × 664 that is room y 219, at 360 × 740 room y 196. It may cover a ring or two of the highest starts (attic wreath and box) while it shows; it never blocks a grab.

**Jigsaw coach** (first jigsaw per device, and "How to play" in the jigsaw): the same panel, four rows, placed under the jigsaw HUD over the top of the board, tap-through:
1. `icon-piece` "Drag each piece up into the frame."
2. `icon-edge` "Start with the flat-edged pieces." (easy: "Match each piece to the faint photo.")
3. `icon-peek` "Tap the photo button to peek."
4. `icon-hint` (gold-light tile, 600) "Stuck? Tap the bulb for help."

While it shows, in normal mode, the **edge slots** of the board glow (easy has the faint photo instead): every edge slot outline drawn gold `#E9B44C` 3 px over an ink 5.5 px edge (non-scaling), fading .25 ↔ 1 twice (1.2 s). It replaces the F14 hint toast on a first jigsaw; it goes at the first lift, any tap or the bulb. Measured: 182 px tall (y 70 to 252 with safe-top 0), so it covers the top 40 % of the board, which is empty at that moment; the tray stays clear.

### 2.7 Toasts

The game's top toast (style guide section 6) carries the one-line tip texts (section 8). Rule 16 of `check-layout` keeps every start and target below what a **one-line** top toast covers, so every tip text must fit one line at 360 px (≤ 272 px at 15 / 20 500; section 8 lists the widths). The jigsaw uses its tray-edge pill slot (one line, `nowrap`).

## 3. Flows

### 3.1 Tidy-up

| t | First play on this device in this mode | Later plays (replay, "Play again", reload, another card) |
|---|---|---|
| "Start tidying" tap | HUD fades in (200 ms, F3) | same |
| + 200 | rings pop top to bottom; the locked present's badge hops | rings pop |
| + 300 | coach panel and the room notes fade in (240 ms) | no coach, no notes, no toast |
| until the first action | everything stays | rings hold 4 s, then fade (or go at the first grab) |
| first action | coach, notes and rings fade; `cg-guide:tidy-<mode>` = "seen"; the idle clock starts | idle clock started at the tap |

The F12 start toast ("Every thing has its own spot.") is gone: the coach row says it.

**Playing.** Nothing appears by itself except the nudge (section 4). The "not here" shake on a look-alike spot (F12 section 7) stays: it is feedback, not help.

**Stuck.** The bulb glows after 30 s without a correct drop (easy 20 s), or at once after the same thing was dropped wrongly twice. After another 30 s of glowing without a tap, the toast "Stuck? Tap the bulb for a tip." shows once (3 s; once per play).

**Bulb tap.** Any tip on screen ends; the rings pop on every remaining thing (the locked present's badge hops); the bubble opens. The rings hold 6 s (`--guide-rings-hold`) or until the first grab; the bubble stays until a choice, the bulb again, a tap outside it, or a grab (a press on a thing closes the bubble **and** picks the thing up).

**"Give me a tip"** (normal): the bubble and rings go; **tip 1** on the thing chosen by rule T2: gold ring + wobble on the thing, the area light (2.4.1), toast "Try the {label}." The tip holds until the thing is dropped (anywhere), another thing is grabbed, or the bulb is tapped.

**Bulb again → "Show me the spot"** (the tip's thing is still loose and nothing was tidied since): **tip 2**: the light narrows to the spot, the hint ring pulses there, the thing wobbles, toast "Here is the spot." (decoy: "This one has no spot. It goes here."). Holds the same way. Asking again repeats tip 2.

**Easy**: "Give me a tip" goes straight to the spot (one level): gold ring + wobble, the light on the nearest free spot of the thing's group, the hint ring on it, toast "Try the {label}.".

**Locked present touched**: wobble (F3), the badge hops, the **lock note** "Opens when the rest is tidy" on the present for 2.5 s (replaces the toast "Save the big present for last"). Unlock is unchanged (F3 / F12: toast "The big present goes {presentPlace}").

**First wrong drop of a decoy** (normal): the **basket note** "Things with no spot go here" on the basket for 3 s, once per play. It replaces the toast "Things without a spot go in the basket" (which also said "basket" in the kitchen, whose decoys go in a crate).

**"How to play"**: the bubble goes and the coach shows again (panel, notes, rings) until the next action. It does not touch storage.

**All tidy**: the chip goes, the nudge stops, any tip ends.

**Restart / "Play again"**: everything resets (tips, nudge, idle clock, the stuck toast's once-flag, the decoy note's once-flag); the start card shows (F3); after it, "later plays" in the table above.

### 3.2 Jigsaw

| t | First jigsaw on this device | Later |
|---|---|---|
| end of the spill (F14 3.3) | coach panel + edge slots glow, focus on the first tray piece (F14) | the F14 hint toast "Drag the pieces into the frame." (4 s), as today |
| first lift / tap / bulb | coach fades; `cg-guide:jigsaw` = "seen"; idle clock starts | idle clock started at the end of the spill |

- **Bulb**: the bubble "{n} pieces left" / "Need a hand?" with "Give me a tip" (or "Show me the spot") and "How to play". No rings (every piece is in the tray already).
- **Tip 1**: the tray scrolls (smooth 300 ms, instant in reduced motion) until the tip's piece is fully in view, at least 36 px from the right fade and 28 px from the left; its **cell gets the gold ring** (a rounded rect 3 px inside the cell, radius 12: gold 3.5 px, ink 3 px outside it, gold-light halo 5.5 px, breathing) and the piece wobbles (±3°, 2 swings). The **board** dims outside a soft circle of radius 1.7 × the shorter cell side, centred 0.55 cells off the slot centre (direction from the piece index hash), clipped to the board, with the dotted cream edge. Toast (pill slot): "This piece goes in the light."
- **Tip 2**: the light narrows to the slot (radius 0.95 cell), the slot outline is drawn gold-dashed (`#C28A2A` 3 px dash 6 / 5, gold-light 40 % fill) over an ink 6 px edge, both non-scaling, pulsing. Toast: "Here is its spot."
- A tip holds until that piece is dropped, another piece is lifted, or the bulb is tapped. Lifting the tip's piece keeps the light (that is where it goes).
- **"Solve it for me"** (F14, 60 s, tray-edge pill) is unchanged and stays the last resort. The jigsaw has **no stuck toast**: at 60 s the "Solve it for me" pill already appears in that slot.
- **Solved**: the chip goes (counter "Solved!").

## 4. Rules (all of them; nothing else ever shows help)

**Idle clock** (per step, tidy-up or jigsaw): the time since the latest of: the step started (coach closed, or "Start tidying" / end of spill without a coach), a correct drop, the bulb tapped, a tip shown. It restarts when the page becomes visible again, and is stopped while the turn note (landscape) shows.

| # | When | What | Ends |
|---|---|---|---|
| N1 | idle clock ≥ **30 s** (normal, jigsaw) / **20 s** (easy) | bulb nudge (2.1) | bulb tap, correct drop, all tidy / solved |
| N2 | the same thing (piece) dropped wrongly **twice** since the last correct drop | bulb nudge at once | as N1 |
| N3 | tidy-up only: the nudge has shown **30 s** without a bulb tap | toast "Stuck? Tap the bulb for a tip." (3 s), **once per play** | timer |
| R1 | play start | rings: until the coach closes (first time) or 4 s (later) | first grab |
| R2 | bulb tap (tidy-up) | rings on every remaining thing, 6 s | first grab, "Give me a tip", "Show me the spot" |
| T1 | "Give me a tip" | tip 1 (easy: the spot at once) | the thing dropped, another grabbed, bulb tap |
| T2 | which thing a tip is about | (a) the last thing dropped in a wrong place since the last correct drop, if still loose; else (b) the first loose, unlocked thing in `help.order` (easy: `help.order` filtered to the easy things); else (c) the present, if unlocked (straight to tip 2). Jigsaw: (a) the last wrongly dropped piece, if in the tray; else (b) the first piece in tray order | |
| T3 | "Show me the spot" | tip 2 on the same thing | as T1 |
| T4 | the bubble's main button says "Show me the spot" | when the last tip's thing is still loose and nothing was tidied since that tip (normal, jigsaw) | |
| T5 | any correct drop | the tip ladder starts over: next time "Give me a tip", choosing by T2 | |
| C1 | first play per device per mode / first jigsaw per device | coach | first action |
| C2 | "How to play" | coach again | first action |

The old triggers are gone: no ring after 25 s idle, no repeat every 20 s, no ring on lift after two wrong drops, no ring when a hint "came due" during a drag.

## 5. Data and code

- `targets.json` `modes.normal.help.order`: **kept**, it is T2's order (easy things first, look-alikes, hidden starts, decoys last; the present is not in it). `help.ring`: **kept**, it is the spot ring (2.4.2).
- `help.idleMs`, `help.repeatMs`, `help.wrongDropsForRing`: **no longer read**. Leave them in the files for now (`check-layout` and the generators know them); drop them from the scene generators and `check-layout.mjs` when those are next touched. `modes.easy.help` stays `null`: easy reuses `modes.normal.help.order` filtered to its things.
- New constants in code (`src/guide/config.ts`, like `src/jigsaw/config.ts`): `nudgeMs { normal: 30000, easy: 20000, jigsaw: 30000 }`, `stuckToastMs: 30000` (after the nudge), `wrongDropsForNudge: 2`, `startRingsMs: 4000`, `bulbRingsMs: 6000`, `areaRadius: 84`, `areaOffset: 0.4`, `spotPad: 16`, `jigAreaCells: 1.7`, `jigAreaOffset: 0.55`, `jigSpotCells: 0.95`, plus the copy (section 8).
- `createStuckHelp` and `createWrongDrops` in `src/rules.ts` are replaced by a pure, DOM-free `createGuide()` state machine (idle clock, nudge, stuck toast once, tip ladder per T2 to T5) driven by fake timers in tests, like `src/jigsaw/help.ts`. `pickHelpItem` is reused for T2 (b) with `after = -1`.
- **Storage** (`src/storage.ts` `readKey` / `writeKey`, never throwing): `cg-guide:tidy-normal`, `cg-guide:tidy-easy`, `cg-guide:jigsaw` = `"seen"`, written when the coach is closed **by a player action** (not when it is shown). Blocked storage: remember it in memory for the page session, so "Play again" doesn't show it twice. Same for demo links. Scene does not matter: the rules are the same in every room.
- No analytics.

## 6. Layers (game)

Stage, bottom to top (F12 section 6 plus F18): room, dim, lit, ghosts, back items, front, easy decor, **rings layer** (F12 hint ring → now the item rings and the spot ring), items, name tags, **spotlight (z 3)**, sparkles; then the held item (z 4). HTML in CSS px above the stage: HUD (the chip), the bubble "Tap to open", **room notes**, toast, **coach panel / help bubble** (z 5, after the toast in the DOM), turn note (z 9). Jigsaw: the board gets one more SVG (`.g-board`, board units, `pointer-events: none`, `overflow: hidden`) after `.jig-glint`, for the dim, the edge-slot glow and the gold slot; the coach / bubble live in the jigsaw root after the toast.

One slot rule: the coach, the bubble and the top toast share the slot under the header. The bubble hides the coach and any toast. A toast that comes while the coach or bubble shows is dropped (F15's "♪ Now playing" too), except the tip texts the guide itself shows after closing the bubble.

## 7. Decoys and the basket (normal)

- **Rings treat decoys like everything else.** A decoy must be moved, so it glows; every ring looks the same, so "show what's left" never says which things are decoys. The count in the bubble includes them, as the counter does.
- **The basket rule is taught, the decoys are not named.** The coach's basket note ("Things with no spot go here") and the decoy note after the first wrong decoy drop say *that* some things have no spot and *where* they go; the player still has to judge which ones (the decoy look rule makes that fair, F12 section 5). Before F18 the rule was learned only by failing once.
- **Tips reach decoys last.** `help.order` lists them after every homed thing, so a tip only lands on a decoy when every other loose thing is tidied, or when the player asks right after dropping that decoy wrongly (T2 a). Then tip 1 lights the basket area (the player learns "this one has no spot" by asking about that one thing), tip 2 rings the whole basket and says "This one has no spot. It goes here."
- So the cheap ways to spot decoys stay closed: no different ring, no "decoy" count, no tip that lists the decoys.

## 8. Copy (English; christmas lowercase; one exclamation per screen at most)

Widths measured in Fredoka 15 px (500 unless noted). Coach rows: ≤ 250 px (one line at 360). Toasts: ≤ 272 px (one line at 360). Notes: ≤ 220 px label.

| Key | Text | Width |
|---|---|---|
| coach.glow | Put each glowing thing in its spot. | 225 |
| coach.glowEasy | Put each glowing thing on its outline. | 248 |
| coach.help (600) | Stuck? Tap the bulb for help. | 193 |
| note.basket (600) | Things with no spot go here | ≈ 186 (pill 248) |
| note.lock (600) | Opens when the rest is tidy | 183 (pill 245) |
| jig.coach.drag | Drag each piece up into the frame. | 232 |
| jig.coach.edge | Start with the flat-edged pieces. | 219 |
| jig.coach.edgeEasy | Match each piece to the faint photo. | 243 |
| jig.coach.peek | Tap the photo button to peek. | 198 |
| bubble.title | {n} things left to tidy / 1 thing left to tidy (600) | 137 at 24 |
| bubble.sub (13 px) | They are glowing now. | 130 |
| bubble.titleJig | {n} pieces left / 1 piece left (600) | |
| bubble.subJig (13 px) | Need a hand? | |
| btn.tip (600) | Give me a tip | 88 |
| btn.spot (600) | Show me the spot | 119 |
| btn.how (600) | How to play | |
| btn.help aria-label | Help | |
| tip.one | Try the {label}. (label with a lower-case first letter; longest: "Try the tray of gingerbread biscuits." 242) | ≤ 242 |
| tip.two | Here is the spot. | |
| tip.twoDecoy | This one has no spot. It goes here. | 226 |
| tip.present (existing) | The big present goes {presentPlace} | |
| stuck | Stuck? Tap the bulb for a tip. | 193 |
| jig.tip.one | This piece goes in the light. | 182 |
| jig.tip.two | Here is its spot. | |

Removed: "Every thing has its own spot." (start toast), "Save the big present for last" (locked toast), "Things without a spot go in the basket" (decoy toast). Tip 2 names no thing on purpose: labels like "wellies" or "skates" are plural, and the gold ring already shows which thing it is.

## 9. Reduced motion (`prefers-reduced-motion: reduce`)

Rings appear and go with a 150 ms fade (no pop, breathe or twinkle; no stagger); the lock badge does not hop; the coach, bubble and notes fade 150 ms (no slide); the spotlight jumps from the area to the spot (no move); no wobble; the spot ring is static; the nudge is the lit bulb with a static ring; the tray scrolls instantly; the edge-slot glow is static. Tokens: the F18 block in `tokens.css`.

## 10. Accessibility

- The chip is a real `<button>` "Help" with `aria-haspopup="dialog"` and `aria-expanded`; ≥ 44 px (48 × 52 tap area). Bubble buttons are 44 px tall, full width. Notes and the coach take no input.
- Bubble: `role="dialog"` `aria-label="Help"`. Opened by keyboard: focus on its first button; Escape or Tab past the last button closes it and returns focus to the chip. Opened by touch: focus stays put.
- The coach panel is `role="note"`; its text and the bubble title are announced through the existing polite status region (the toast) once. Escape closes the coach.
- Tip texts go through the toast's `role="status"`.
- Nothing relies on colour: rings are ink + cream (checked in greyscale on the living room, attic and porch), the spotlight is a brightness difference, the nudge swaps the icon (rays) as well as the fill, and the tip ring is thicker as well as gold.
- In the jigsaw, Tab order: "Solve it for me" skip link (F14), Peek, **Help**, music, the tray pieces.

## 11. What changes vs today

1. No automatic hint ring: the 25 s idle ring, the 20 s repeat, the ring on lift after two wrong drops and the "came due during a drag" ring are removed.
2. The counter pill gets a help chip (bulb) on its right end, in the room and in the jigsaw.
3. Every play starts with rings on everything to tidy (hidden starts included); the first play per device and mode also shows the coach panel and the basket and lock notes. The start toast is removed.
4. New help bubble: "{n} things left to tidy", "Give me a tip" / "Show me the spot", "How to play".
5. Tips: one thing at a time, area first, then the exact spot, with a spotlight; easy has one level.
6. The bulb nudges after 30 s without progress (easy 20 s) or after two wrong drops of one thing; one stuck toast per play after 30 s more.
7. Locked present: the lock note on the present instead of the toast. Decoys: the basket note instead of the toast.
8. Easy mode gets help (it had none).
9. Jigsaw: help chip, a first-time coach (instead of the hint toast on a first jigsaw), two tip levels. "Solve it for me" is unchanged.
10. Seven new icons in `design/assets/ui/`: `icon-hint`, `icon-hint-lit`, `icon-spot`, `icon-how`, `icon-glow`, `icon-basket`, `icon-edge`.

## 12. Builder checklist

Each line is pass or fail, at 360 × 740, 390 × 844, 390 × 664, on easy and normal, in all five rooms and the jigsaw.

1. The header shows restart left, the counter pill with the bulb chip centred, music right; at 360 px the pill clears both buttons by ≥ 30 px. The chip's tap area is ≥ 44 × 44.
2. First play on a clean device (clear `localStorage`): after "Start tidying" every loose thing has a ring, including every `start.hidden` thing behind furniture or under another thing, and the locked present has none (its badge hops). The coach panel (2 rows) points at the bulb; normal shows the basket note and the lock note, easy only the lock note.
3. The coach is tap-through: a thing under the panel or a note can be grabbed at once. The first grab (or a room tap, the bulb, Escape) fades the coach, the notes and the rings, and writes `cg-guide:tidy-<mode>`.
4. "Play again", restart, reload: no coach, the rings show for 4 s or until the first grab, no start toast.
5. For 30 s (easy 20 s) after the last correct drop nothing appears by itself; then the bulb glows and pulses; 30 s later the toast "Stuck? Tap the bulb for a tip." shows once in that play. A correct drop stops the nudge.
6. Dropping the same thing wrongly twice starts the nudge at once.
7. Bulb tap: every remaining thing rings (decoys too), the bubble shows the right count and "Give me a tip" + "How to play"; the rings go after 6 s or at the first grab; a press on a thing closes the bubble and picks the thing up.
8. "Give me a tip" (normal): the thing of rule T2 gets the gold ring and wobbles, the room dims outside an area that holds its spot but is not centred on it, toast "Try the {label}."; the light stays while that thing is dragged.
9. Bulb again: the main button says "Show me the spot"; it narrows the light to the exact spot with the pulsing hint ring; toast "Here is the spot." On a decoy: the basket, "This one has no spot. It goes here."
10. A correct drop ends the tip; the next tip starts at "Give me a tip". A tip never switches things until something is tidied.
11. Easy: "Give me a tip" shows the spot at once; the bubble never offers "Show me the spot".
12. Touching the locked present: wobble, badge hop, lock note on the present for 2.5 s; no toast. First wrong decoy drop: basket note on the basket for 3 s, once per play (the kitchen's crate too).
13. "How to play" shows the coach again (panel, notes, rings) and it closes at the next action.
14. Jigsaw, first time: the coach (4 rows) and the edge-slot glow replace the hint toast; first lift closes it and writes `cg-guide:jigsaw`. Later: the F14 hint toast as before.
15. Jigsaw bulb: "{n} pieces left"; tip 1 scrolls the tray to the piece, rings its cell, dims the board outside an area; tip 2 shows the slot; "Solve it for me" still appears at 60 s.
16. Reduced motion: no pop, breathe, wobble, hop, pulse or slide; the spotlight jumps; everything still readable.
17. With colour removed (`filter: grayscale(1)`), rings, the spotlight, the nudge and the tip ring are still clear on the living room, attic (dark wood) and porch (snow).
18. Keyboard: Tab reaches the chip; Enter opens the bubble with focus on its first button; Escape closes it and returns focus to the chip. Screen readers hear the bubble title and tip texts.
19. Blocked storage (Safari private): the coach shows on the first play, not again after "Play again" in that session; no error.
20. No timers fire after all tidy / solved, after restart, or after `destroy()` (unit tests on `createGuide()` with fake timers cover N1 to N3, R1, R2, T1 to T5).

## 13. Open questions for Florian

1. Is **30 s** (normal) / **20 s** (easy) right for the bulb to start glowing?
2. Coach **once per device per mode** (proposed), or on every first play of each card (a shared family phone would then see it per recipient)?
