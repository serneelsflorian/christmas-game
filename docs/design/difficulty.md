# Difficulty rules (F12): harder puzzles, every scene

Status: design, branch `design/f12-harder` (review round 1 applied). Applies to every scene (living room now, scenes 2 to 5 next). Preview: `design/difficulty-preview.html` (`#normal`, `#easy`, `#hint`, `#tidy`, `#easy-tidy`, `#debug`). Data: `design/targets.json` **version 2**. Checks: `node design/tools/check-layout.mjs`. Everything stays original art in the F3 style (style guide section 2); nothing imitates any existing game.

Goal: normal takes a first-time adult about **3 minutes** (v1 took about 1). Easy stays about **1 minute** for kids and grandparents.

## 1. Modes in numbers

| | Normal (default) | Easy |
|---|---|---|
| Items, incl. the present | 22 to 26 (living room: **24**) | 8 to 10 (living room: **8**, the v1 easy set) |
| Decoys (go in the basket) | 3 to 5 (living room: **4**) | 0 |
| Partly hidden starts (≤ 80 % visible, `start.hidden`) | 3 to 6 (living room: **5**: 3 behind furniture, 2 under another item via `start.under`) | 0 |
| Look-alike groups (3+ spots that differ only by a cue) | at least 3 (living room: baubles 4, books 3, stockings 3; plus pairs: mugs, cards) | n/a |
| Matching | **key**: each item has exactly one spot | **group**: any free spot of the item's group (v1) |
| Ghost outlines (`modes.*.ghosts`) | `"never"`: no ghost at all; the hint ring (section 3) is the only spot highlight | `"always"` (v1) |
| Items not in the mode | n/a | drawn **placed, as fixed decor** (`easy.decor`, section 9); decoys left out |
| Start spacing | ≥ 6 room units between starts | ≥ 8 (generator uses 14) |
| Start places | floor, rug, hearth left of the firebox, mantel top, behind furniture; ≥ 150 units from the item's own spot where it fits (≥ 100 always) | floor and rug only, nothing hidden |
| Time target, first-time adult | 3 min (2.5 to 4) | 1 min |
| Start card caption | "Takes about 3 minutes. Sound is optional." | "Takes about a minute. Sound is optional." |

Counter: "n / total", total = all items of the mode including decoys and the present (normal "0 / 24"). Every item placed counts one, so the counter only ever moves when something is truly tidied. The present unlocks when every other item of the mode is placed (decoys included).

## 2. Time model

Seconds for a first-time adult, per item, by kind. **The calibration is an estimate, not a measurement**: v1 (12 items, ghosts, group matching) is assumed to take ≈ 55 s ≈ 4.5 s per item; nobody has timed it yet. Time one real run per mode on the preview build before trusting the totals (section 10, step 7).

| Kind | s / item (typical) | s / item (worst case: colour-blind, older or slow-dragging player) | Why |
|---|---|---|---|
| Unique item, obvious spot (teddy, candle, frame, soldier, small gift) | 6 | 9 | find the spot without a ghost |
| Look-alike item (baubles, books, stockings, mugs, cards) | 9 | 14 | read the pattern cue; about 1 in 3 first tries is wrong (glide back costs ~2 s); worst case 2 wrong tries |
| Decoy | 7 (first one ~15) | 12 (first one ~25, until the basket toast) | realise it has no spot, learn the basket once |
| Partly hidden (extra) | +6 | +12 | finding it |
| Present | 4 | 6 | unlock, drop, tap |
| Opening scan | 15 | 25 | once |

Normal, living room: 14 look-alikes × 9 = 126, 5 unique × 6 = 30, 4 decoys × 7 + 8 = 36, 5 hidden × 6 = 30, present 4, scan 15 → **≈ 241 s ≈ 4 min**; a quick player ≈ 2.5 min. Worst case: 196 + 45 + 61 + 60 + 6 + 25 ≈ 393 s ≈ 6.5 min, cut down by the stuck help (every 25 s idle shows one spot; *F18: help is now on request, the bulb glows after 30 s, guide.md*). Easy: 8 items × 4.5 + 10 s scan ≈ **46 s** (worst ≈ 80 s).

Tuning knobs if Florian's playtest says otherwise: too hard → turn on the first stuck help earlier (25 → 15 s), drop one decoy or one `start.under`; too easy → one more hidden start (max 6), idle help later (25 → 40 s). *(F18: the idle knob is now the bulb nudge, `nudgeMs` in `src/guide/config.ts`, 30 s normal / 20 s easy; guide.md section 5.)*

## 3. Help system (normal)

> **F18, superseded:** items 1 (stuck help after `idleMs`, repeat every `repeatMs`) and 2 (ring on lift after two wrong drops) are replaced by the player-triggered help of `docs/design/guide.md`: a bulb on the counter, rings on what is left, tips that light the area and then the spot (the ring below is the tip's spot ring), a nudge after 30 s, a coach on the first play. Item 3: the start toast is replaced by a coach row; the decoy toast by the basket ring + "Things with no spot go in the basket." on the first wrong drop of any thing (guide.md 3.1). Item 4: see guide.md section 9. `help.order` and `help.ring` are reused; `idleMs`, `repeatMs`, `wrongDropsForRing` are no longer read. Easy now gets help too.

No ghosts at all in normal (`ghosts: "never"`), and **no ghost or highlight when an item is lifted** (in v1 the matching ghosts light up on grab; in normal that would give the answer away). Help is automatic, never a penalty:

1. **Stuck help**: if `help.idleMs` (25 s) pass with no correct drop and no drag in progress, take the first item in **`modes.normal.help.order`** that is loose, unlocked and whose spot is free. The order is generated: easy-to-find unique items first (small gift, candle, frame, teddy, soldier), then the look-alikes, then the hidden starts, then the decoys; the present is not in it (it unlocks by itself). The item wobbles (±6°, 3 swings, 300 ms, same as the locked present) and a **hint ring** pulses on its spot: a **rounded rect** around the target box + `help.ring.pad` (4) units, `rx` 8; fill `--c-gold-light` 35 %, stroke `--c-gold-deep` 2.5 dashed 6 / 5, drawn over a solid `--c-ink` 5.5 stroke at 85 % (a dark edge so the ring holds on the snowy window and the cream wall); scale 0.94 → 1.04, 3 pulses over 2.4 s, then fades (200 ms). For a decoy the ring goes around the **whole basket** (the decoy's target box = `basket` box). Repeats every `help.repeatMs` (20 s) while still stuck, each time with the next item. Any correct drop resets the timer. Grabbing hides the ring at once.
2. **Two wrong drops**: after the same item is dropped wrongly `help.wrongDropsForRing` (2) times, the next time it is lifted its spot shows the hint ring until it is dropped.
3. **Toasts** (existing toast component): start of play "Every thing has its own spot." (one line, so it does not cover the armchair and the bottom row; PR 36 review; 4 s, replaces "Put everything back where it belongs" in normal). First wrong drop of a decoy: "Things without a spot go in the basket" (3 s, once per play).
4. Reduced motion: no wobble or pulse; the ring shows static for 2.4 s.

Easy keeps v1 exactly: ghosts always on, active on lift, no stuck help.

## 4. Matching (normal = key, easy = group)

- Every item has `key`. A spot accepts an item when `spot key === item key` (normal) or `spot group === item group` (easy). For non-decoys the key is the spot id, so each has exactly one place. All decoys share `key: "basket"` and fit any free basket slot.
- **Fairness rule**: every key must be readable from the art, without ghosts, by one of these cues, drawn into the room:
  - **Pattern + hue cue** (look-alike groups): the spot carries the item's hue **and its pattern**, so it also works in greyscale and for red-green colour blindness:
    - baubles: a **medallion** (18-unit enamel disc with a cream rim) on the branch above each spot, in the bauble's hue with its pattern (berry zigzag, gold with berry band and dots, frost with cream meridian ribs, i.e. three curved vertical lines pole to pole, cream with blue snowflake; the frost bauble carries ribs, not a snowflake, so in greyscale it is not just the snow bauble in inverted tone), and a small gold **hook** under it, so "something hangs here";
    - stockings: the same medallion on the mantel front above each hook (berry with cream dots, frost with cream snowflake, pine with cream holly; the green stocking now carries holly, not a snowflake);
    - books: a **sibling volume** (same body hue and bands) next to each gap, with a cream label carrying the book's **emblem** (red: gold star, green: holly, blue: snowflake), the same emblem as on the book itself;
    - mugs: a **coaster tile** (rounded rect, not round like the cookie plate) with the mug's motif: cocoa = cream tile with the berry band and cream diamond of the mug, candy = berry tile with cream candy stripes and a cream rim.
  - **Size cue**: gaps of different widths in a row (the sill cards: narrow gap = tall card, wide gap = wide card). The decor cards on the sill are drawn like the card items (back leaf as a fold, small motif), so a loose card visibly belongs to that row.
  - **Outline cue**: a paler patch of wallpaper and a nail where the frame hung; an empty brass candle dish that matches the dish under the decor candle on the other end of the mantel; a toy stand on the hearth.
  - **Furniture cue**: an object that obviously takes one thing (the armchair seat takes the teddy, the basket takes the decoys).
- **Greyscale rule**: every cue must work with colour removed (check with a greyscale screenshot, section 10). Look-alike spots of one group differ by **pattern, series emblem or size**, never by hue alone, whatever the group size.
- **Cue minimum size**: a cue element has a short side ≥ 16 room units, or ≥ 12 × 10 units with a light halo (cream rim or cream tile), and ≥ 3 : 1 contrast against its background or that halo. Fixed decor near a cue must not compete with it: the tree's fixed decor is neutral (gold lights only, no coloured balls); any coloured decor keeps ≥ 40 units from a cue of another colour.
- A group with no cue at all may use group matching inside normal only if all its spots are truly equivalent (none in the living room).

## 5. Decoys and the basket

- Decoys are things that belong nowhere in the room (living room: crumpled kraft gift-wrap, ribbon spool seen from the side, peach yarn ball with crossed needles on top, wooden spinning top). They go into a **basket** drawn in every scene, so tidying them counts and the rule is learnable from one try.
- **Decoy look rule**: a decoy must not share its silhouette class (sphere with a cap, book, stocking, mug, card) or its main colour with any look-alike group of the scene. The living-room decoys use kraft, wood and peach (`--c-dawn`), never berry, gold, frost, pine or cream as the main colour.
- The basket is one spot: `targets.json` `basket` = its box (the opening; snap test and hint ring) plus `basket.slots[]`. **One rule**: a decoy dropped with its centre within its `snapRadius` of the basket box centre takes the **first free slot in `slots[]` order** (wherever in the basket it was dropped) and is drawn centred on that slot's box, on layer back: between the basket's back half (in `room.svg`) and its front half (in `room-front.svg`), so it sticks out of the top. Slots may overlap each other. All decoys share `key: "basket"`; their `target` is the basket box.
- A homed item dropped on the basket glides back (normal and easy). The decoy toast in section 3 teaches the rule.
- Decoys are not in easy (the basket stays empty there, which reads fine).

## 6. Occlusion and stacking

Layers, bottom to top: `room.svg`, dim overlay, `room-lit.svg`, ghosts (easy) / hint ring (normal), **back items**, **`room-front.svg`**, all other items, name tags, dragged item, sparkles, HUD.

- `room-front.svg` (new, same viewBox, generated by `gen-room.mjs`) holds furniture that things can hide behind: the armchair (bottom-left), the coffee table (moved out of `room.svg`), the basket's front half. It must be dimmed like the room, without a CSS filter (F16: a filtered layer twitched on iPhone while items were dragged over it): a second copy of the same art on top, every paint black (`.front-shade`), at `opacity: calc(.19 * (1 - var(--progress)))`. That equals `brightness(calc(1 - .19 * (1 - var(--progress))))` and matches the multiply dim within a few %. `pointer-events: none`. The front art uses only `fill` / `stroke` attributes (no ids, `url()` paints or inline `style` fills), so the shade can turn every paint black.
- Back items: a loose item with `start.layer: "back"` (normal only) until it is first grabbed; then it joins the normal item layer for good (also after a wrong drop). An item placed in a spot with `target.layer: "back"` (basket slots). Everything else, including every placed item outside the basket, is above the front layer.
- Loose items stack in `items` order (later = on top). `start.under: "<id>"` on item A means: A's start may overlap B's start (B = `<id>`), A is drawn **below** B, so **A comes earlier in `items[]` than B**. The checker fails when B is not later, not in the same mode, or the two boxes do not overlap (a stale `under`).
- **Visibility minimum**: every start shows ≥ 35 % of its box and a fully visible square ≥ 16 room units (≈ 13 CSS px at the smallest scale), checked against the front occluders and every item above it. **"Partly hidden" = ≤ 80 % visible**; those starts carry `start.hidden: true` (the builder needs no geometry for it). The occluder rects are generated by `gen-room.mjs` from the real front-layer shapes (rounded corners left out), so the percentages match what the player sees.
- Hit testing: the hit box is the **axis-aligned bounding box of the rotated art box**, padded to ≥ 44 × 44 CSS px and centred on it, even where furniture covers it (the front layer takes no pointer events). Where hit boxes overlap: the item whose **rotated** art box contains the point wins, counting only art that is not covered by a front-layer occluder; if several or none contain it, the item whose art box edge is **nearest** to the point wins (ties: the topmost). `check-layout` reports hit-box overlaps above 25 % of the smaller box and fails above 50 % (at the smallest room scale, 0.787).
- Restart puts back-layer items behind the furniture again.

## 7. Wrong drop

Unchanged: glide back 360 ms with the small wobble, no penalty and no timer. New, **normal only** (under group matching every same-group spot is the item's own): if the drop point was within 1.5 × snap radius (F24: on touch at least 44 CSS px) of a spot of the item's group that is not its own (normal), that spot gives a "not here" shake: 4 units left-right twice, 240 ms, on the hint ring element at 0 → 40 % → 0 opacity (no ring at rest). Reduced motion: none.

## 8. Phone constraints

At the smallest supported scale (390 × 664: room scale 0.787; 360 × 740: 0.877):

| Rule | Value |
|---|---|
| Item art short side | ≥ 20 room units (≥ 15.7 CSS px at 0.787; new items aim for ≥ 22), area ≥ 450 units²; the art viewBox has the box's aspect ratio |
| Cue art | short side ≥ 16 units, or ≥ 12 × 10 with a light halo; ≥ 3 : 1 contrast or halo; works in greyscale (section 4) |
| Snap radius | ≤ half the centre distance to the nearest other spot of the same group (books 28 with gaps 61 apart, stockings 24 with hooks 50 apart, cards 26) |
| Hit box | ≥ 44 × 44 CSS px, centred on the art (v1) |
| Start spacing | normal ≥ 6 units (≥ 4.7 CSS px), easy ≥ 8; starts ≥ 8 units from every target |
| Visible part of a hidden start | ≥ 35 % and a 16-unit visible square |
| Start zones (`startZones`) | per scene; living room: floor and rug y 566 to 808, floor left of the present spot, mantel top (flat things), hearth left of the firebox (never in the fireplace opening). Normal starts use ≥ 2 zones |
| Start look | never upright or square to the room (rotation ≥ 20° off, or a thing at least as tall as wide lying on its side), never covering a cue (`cues` rects); applies to easy starts too (check-layout rule 15 fails easy starts, reports normal ones; the present is exempt) |
| Start distance | ≥ 150 units (centre to centre) from the item's own spot where it fits, ≥ 100 always (normal and easy) |
| Visible starts | may lie over furniture only if it allows it (`itemsMayRest`, e.g. the coffee table), never over the armchair or basket |
| Targets | ≥ 2 units apart (basket slots exempt), inside `safePlayRect`, top ≥ room y 156 (header rule) |
| Toast clear | no start (normal or easy, top of its rotated bounding box) and no target top edge above room y 142 (`TOAST_CLEAR_Y`): toasts sit at the top under the header (style guide section 6, `top: calc(var(--header-zone) + 8px)`) and at 390 × 664 (scale 0.787) cover room y up to about 142; check-layout rule 16 fails it |
| Items per scene | normal 22 to 26, easy 8 to 10 |

`node design/tools/check-layout.mjs` checks all of this (rules 1 to 16 listed at the top of the file: also `under` validity, cue covering, snap radius vs sibling spots, start distance, zones used, hit-box overlap, easy decor, help order, art aspect; shared geometry in `design/tools/geom.mjs`, no dependencies). `design/tools/gen-room.mjs` writes `design/tools/room-geom.json` (occluder rects from the real front-layer shapes, cue rects); `design/tools/gen-targets.mjs` reads it and writes `targets.json` from compact tables, packing the starts it is not given (seeded; seed 38 for the living room) with the same rules, jittered in position and rotation so the starts do not line up.

## 9. Data: `targets.json` version 2 (what changed for the builder)

Top level, new: `version: 2`; `layers` (`room`, `lit`, `front` file paths and the stack order); `modes.normal` / `modes.easy`: `matching` (`"key"` | `"group"`), `ghosts` (enum: `"always"` = every free spot of the mode shows its ghost, active on lift, v1; `"never"` = no ghost ever), `help` (normal: `idleMs`, `repeatMs`, `wrongDropsForRing`, `order` = the stuck-help order, `ring` = `{ shape: "rounded-rect", pad, rx }`; easy: `null`), `otherItems` (easy: `"decor"`), `timeTargetSec`; `basket` (`key`, box, `slots[]`, `layer: "back"`); `occluders` and `cues` (generated rects, for the checker only); `startZones` (checker only).

Per item, new or changed:

| Field | Meaning |
|---|---|
| `key` | matching key (spot id, or `"basket"` for decoys) |
| `modes` | `["normal", "easy"]` or `["normal"]`. **Replaces `DROPPED_ITEMS` in `src/levelConfig.ts`** |
| `decoy` | `true` for basket items; their `target` is the basket box (`spot: "basket"`), the drawn place is a `basket.slots[]` entry (section 5) |
| `start.layer` | `"back"`: starts behind `room-front.svg` (normal only) until first grabbed |
| `start.under` | this start may overlap that item's start and is drawn below it; the named item comes later in `items[]` (section 6) |
| `start.hidden` | `true` when the start is ≤ 80 % visible (behind furniture or under another item); stuck help prefers items without it (F18: tips follow `help.order`, which lists hidden starts late) |
| `easy.start` | start used in easy (the 8 easy items); normal uses `start` |
| `easy.snapRadius` | snap radius used in easy: the v1 radius of the item's group (baubles 36, books 32, mugs 36, stockings 40, small gift 44, present 52; PR 36 review); normal uses `snapRadius`. Easy snaps to the nearest free spot of the item's own group within it |
| `easy.decor` | `true` on every normal-only, non-decoy item: in easy it is drawn **placed at its target as fixed decor** (above the room, below loose items; not counted, not draggable, no ghost, no pointer events). Decoys are not drawn in easy |
| `target.layer` | `"back"`: drawn behind the front layer once placed (the basket) |
| `target.lit` | id of a group in `room-lit.svg` that is shown only once this item is placed, or when it is easy decor (the pillar candle's flame: `lit-mantel-candle`); hide it otherwise |
| `ghost` | only on the 8 easy items (ghosts are an easy-mode feature); items without one never show a ghost |
| `art` | 12 new files (section 11), 4 redrawn in round 1 (card-wide, ribbon-spool, paper-ball, yarn-ball), plus the candle (now 24 × 32) and the green stocking (holly) and book emblems |

Unchanged: box convention (top-left + size, rotation around the centre), `snapRadius`, `locked`, `last`, `bubble`, `lockBadge`, `group` (still used by easy matching and by the "wrong spot" shake).

Builder checklist:

- filter items by `modes`; easy uses `easy.start`; in easy draw every `easy.decor` item placed at its target (not interactive, not counted, no ghost) and leave decoys out;
- match by key in normal; `ghosts: "never"` = no ghosts in normal, hint ring + stuck help instead (order from `help.order`, ring = rounded rect target + 4 with the ink edge; for decoys the whole basket box) *(F18: the stuck help becomes the guide of `docs/design/guide.md`)*;
- mount `room-front.svg` between back and top items, dimmed by its black shade copy (no filter);
- basket: first free slot in `basket.slots[]` order, centred on the slot, back layer;
- `target.lit`: show that `room-lit.svg` group only when the item is placed (or is easy decor);
- hit testing per section 6 (rotated art box, art under furniture does not count, nearest art edge wins);
- counter total from the mode's item count; present unlocks when all other items of the mode are placed;
- new copy (sections 1, 3); admin labels "Normal (24 things, about 3 min)" / "Easy (8 things)"; labels for new items (`LABELS`): Snowflake bauble, Pillar candle, Photo frame, Teddy bear, Toy soldier, Tall card, Wide card, Frost stocking, Wrapping paper, Ribbon spool, Ball of yarn, Spinning top;
- positions changed in round 1 (also for easy): `shelf-bottom-1` x 276 → 243, stocking spots x 238 / 280 / 322 → 226 / 276 / 326, `mantel-candle` is 24 × 32 at 202, 284, teddy spot x 6 → 13; snap radii of books, stockings and cards are smaller.

Style-guide lines this supersedes (each now carries an F12 note in `style-guide.md`):

- section 8 "When the other 11 are placed it unlocks … 12 / 12" → when every other item **of the mode** is placed; the counter shows n / total of the mode;
- section 8 table and "Any item fits any free spot of its own group" → easy only; normal matches by key;
- section 9 "Grab: … Matching ghosts switch to active" → easy only; normal shows no ghost on grab;
- section 11 aria "n of 12 tidied" and section 12 "aria-label updates to "n of 12 tidied"" → "n of total tidied" with the mode's total;
- section 11 "ghosts show the shape" (colour never the only cue) → in normal the pattern cues of difficulty.md section 4 carry this.

## 10. Per-scene authoring checklist (scenes 2 to 6)

1. Draw the room in `gen-room.mjs` style (flat, outline 2, room never uses an item's look except for a deliberate cue next to its spot).
2. 22 to 26 normal items incl. the present; at least 3 look-alike groups; 3 to 5 decoys and a basket (or the scene's equivalent: box, crate) with as many slots; 8 to 10 easy items with ghosts.
3. Every non-decoy spot has one cue from section 4 that meets the cue minimum (section 8); look-alike spots differ by pattern, emblem or size, never hue alone; decoys follow the decoy look rule (section 5).
4. A `room-front.svg` with at least 2 pieces of furniture things can hide behind, drawn from shape data in `gen-room.mjs` so the occluder rects are generated, not typed; 3 to 6 partly hidden starts (≤ 80 % visible), at least 2 behind furniture. Check the debug frame: blue occluder rects sit on the art.
5. Starts spread over at least 2 start zones (not only the floor) so the player has to look around.
6. Run `gen-room.mjs`, `gen-targets.mjs`, `check-layout.mjs` (must pass), `build-difficulty-preview.mjs`, and look at normal, easy (start and tidy) and tidy at 390 × 844, 360 × 740 and 390 × 664: every item findable, tidy state cozy in both modes, start state messy but not a pile. Take one **greyscale** screenshot of the tidy room (CSS `filter: grayscale(1)`): every cue must still tell its spots apart.
7. Play it once without ghosts with a timer and write the time into section 2: aim 2.5 to 4 minutes.

### Scene folder (F11 scene registry, `design/scenes/README.md`)

A new scene lives entirely in `design/scenes/<id>/` (the living room is the exception: its `scene.json` points at the original `design/targets.json` and `design/assets/`):

| File | What |
|---|---|
| `scene.json` | `id`; `layout: "targets.json"`, `room: "room.svg"`, `roomLit: "room-lit.svg"`, `artRoot: ""` (all paths relative to the folder; art and `layers` paths in the layout are relative to `artRoot`); `roomLabel`, `defaultGreeting`, `presentPlace`; `glow` (finale centre, room units); `openArt`; `startThumbs` (item ids on the start card); `labels` (a short Dutch name for **every** layout item, with its article and no capital: "het rode boek", never "rode boek"; sentences and screen reader names are made from it, and `src/dutch.test.ts` checks it. Look-alikes are told apart by more than hue). `startBand` and `dropped` are for version 1 layouts only (see below). |
| `targets.json` | The scene's own layout, **version 2** (section 9): `viewBox`, `safePlayRect`, `layers` (room, lit, front), `modes`, `startZones`, `occluders`, `cues`, `basket`, `items[]` with `modes`, `key`, `group`, starts and targets. |
| `room.svg`, `room-lit.svg`, `room-front.svg` | Room art, lit overlay (groups named by `target.lit`), front furniture layer. |
| `items/`, `targets/` | Item art and easy-mode ghosts (`items/<name>.svg`, `targets/<name>.svg` in `targets.json`). |
| `thumb.svg` | Admin picker thumbnail, generated by `node design/tools/gen-thumb.mjs <id>` and committed. |

`modes` in `targets.json` is the source of truth for which items each difficulty plays, and the build reads it (`src/rules.ts`, F12 build): a v2 scene's `scene.json` has no `dropped` (version 1 layouts only; `check-layout.mjs` fails when a leftover one differs from `modes`). Then: `node design/tools/check-layout.mjs <id>` (no argument checks every scene), `gen-thumb.mjs <id>`, the `SCENES` entry in `src/sceneList.ts` and the `REGISTRY` entry in `src/scenes.ts` (README steps 3 to 5), `npm test`.

## 11. Living room (scene 1) as applied

New items (`design/assets/items/`): `bauble-snow`, `stocking-frost`, `candle-pillar`, `photo-frame`, `teddy`, `toy-soldier`, `card-tall`, `card-wide`, decoys `paper-ball`, `ribbon-spool`, `yarn-ball`, `spinning-top`.

| Spot | Item | Cue |
|---|---|---|
| tree-1..4 | red, gold, frost, snow baubles | medallion with the bauble's hue and pattern (zigzag, band + dots, meridian ribs, snowflake) + gold hook above the spot |
| shelf-top, shelf-bottom-1, -2 | red, green, blue books | sibling volume next to the gap with the same emblem (star, holly, snowflake) |
| table-left, table-right | cocoa mug, candy mug | coaster tile with the mug's motif (berry band + diamond; candy stripes) |
| mantel-left, -mid, -right | red, frost, green stockings | medallion above the hook: dots, snowflake, holly |
| mantel-candle | pillar candle (cream, berry band) | empty brass dish, twin of the dish under the decor candle on the right; lit once placed |
| wall-frame | photo frame | pale patch and a nail under the wreath |
| sill-narrow, sill-wide | tall card, wide card | gap widths in the card row on the sill |
| armchair-seat | teddy | the armchair (low rolled arm) |
| hearth-stand | toy soldier | wooden stand on the hearth |
| under-tree-right, under-tree-center | small gift, the present | under the tree (v1) |
| basket (4 slots) | 4 decoys | the basket by the hearth |

Hidden starts (`start.hidden`): blue book behind the armchair arm (56 % visible), green stocking behind the coffee table (64 %), spinning top behind the table's left leg and shelf (50 %), wide card under the present (73 %), wrapping paper under the teddy (73 %). On the mantel: the toy soldier and the tall card, both lying on their side; on the hearth left of the firebox: the frost bauble. Every other start is on the floor or rug, at least 100 units (all but the candy mug at least 150) from its own spot.

### Scene 2: christmas kitchen (F13)

Applied in `design/scenes/kitchen/`, notes in `docs/design/scenes/kitchen.md`: 24 things in normal (4 look-alike groups: spice jars by label pattern, mixing bowls by mat size, cookie cutters by silhouette, utensils by rail medallion; 4 decoys for the crate; 5 partly hidden starts; starts in 7 zones: floor, by the crate, under the table and chair, window sill, table top, spice-rack top, chair seat; no fridge-top start since rule 16), 8 in easy, ≈ 4 min estimated. It needs the full F12 renderer (front layer, easy decor, key matching). Its art and layout have their own generators in the scene folder (`gen-room.mjs`, `gen-items.mjs`, `gen-targets.mjs`, sharing `design/tools/geom.mjs`); the preview is `node design/build-difficulty-preview.mjs kitchen` → `design/scene-preview-kitchen.html`.

## 12. Open questions

1. Florian: is about 3.5 minutes right for the oldest normal-mode recipients, or should the stuck help start at 15 s? *(F18: superseded by guide.md open question 1, the nudge time.)*
2. Keep the easy set at the v1 eight (proposed), or add one decoy so easy players also meet the basket?
3. (Resolved in round 1: the armchair arm is now a low rolled arm, 56 × 46.)
4. Scenes 2 to 5 need their own `targets.json` (one file per scene, e.g. `design/scenes/<id>/targets.json`) once the builder supports scenes; this file stays the living room.
5. Living room: three easy starts are square to the room (bauble-red 180, mug-cocoa -90, gift-small -90) and five normal starts too (check-layout rule 15 reports them; the easy ones are grandfathered in `START_LOOK_GRANDFATHERED`). Fix them in `design/tools/gen-targets.mjs` in a living-room pass, then empty the list.
