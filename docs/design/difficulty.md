# Difficulty rules (F12): harder puzzles, every scene

Status: design, branch `design/f12-harder`. Applies to every scene (living room now, scenes 2 to 5 next). Preview: `design/difficulty-preview.html` (`#normal`, `#easy`, `#tidy`, `#debug`). Data: `design/targets.json` **version 2**. Checks: `node design/tools/check-layout.mjs`. Everything stays original art in the F3 style (style guide section 2); nothing imitates any existing game.

Goal: normal takes a first-time adult about **3 minutes** (v1 took about 1). Easy stays about **1 minute** for kids and grandparents.

## 1. Modes in numbers

| | Normal (default) | Easy |
|---|---|---|
| Items, incl. the present | 22 to 26 (living room: **24**) | 8 to 10 (living room: **8**, the v1 easy set) |
| Decoys (go in the basket) | 3 to 5 (living room: **4**) | 0 |
| Partly hidden starts | 3 to 6 (living room: **3**, all behind furniture; `start.under` allows item-on-item hiding too) | 0 |
| Look-alike groups (3+ spots that differ only by a cue) | at least 3 (living room: baubles 4, books 3, stockings 3; plus pairs: mugs, cards) | n/a |
| Matching | **key**: each item has exactly one spot | **group**: any free spot of the item's group (v1) |
| Ghost outlines | none at start; stuck help only (section 3) | always on (v1) |
| Start spacing | ≥ 6 room units between starts | ≥ 8 (generator uses 14) |
| Start places | floor, rug, hearth, mantel top, behind furniture | floor and rug only, nothing hidden |
| Time target, first-time adult | 3 min (2.5 to 4) | 1 min |
| Start card caption | "Takes about 3 minutes. Sound is optional." | "Takes about a minute. Sound is optional." |

Counter: "n / total", total = all items of the mode including decoys and the present (normal "0 / 24"). Every item placed counts one, so the counter only ever moves when something is truly tidied. The present unlocks when every other item of the mode is placed (decoys included).

## 2. Time model

Seconds for a first-time adult, per item, by kind (v1 calibration: 12 items, ghosts, group matching ≈ 55 s ≈ 4.5 s per item):

| Kind | s / item | Why |
|---|---|---|
| Unique item, obvious spot (teddy, candle, frame, soldier, small gift) | 6 | find the spot without a ghost |
| Look-alike item (baubles, books, stockings, mugs, cards) | 9 | read the cue; about 1 in 3 first tries is wrong (glide back costs ~2 s) |
| Decoy | 7 | realise it has no spot, learn the basket once (first one ~15 s, then ~4 s) |
| Partly hidden (extra) | +6 | finding it |
| Present | 4 | unlock, drop, tap |
| Opening scan | 15 | once |

Normal, living room: 14 look-alikes × 9 = 126, 5 unique × 6 = 30, 4 decoys × 7 = 28, 3 hidden × 6 = 18, present 4, scan 15 → **≈ 221 s ≈ 3.7 min**; a quick player ≈ 2.5 min. Easy: 8 items × 4.5 + 10 s scan ≈ **46 s**.

Tuning knobs if Florian's playtest says otherwise: too hard → turn on the first stuck help earlier (25 → 15 s) or drop one decoy; too easy → one more hidden start, idle help later (25 → 40 s).

## 3. Help system (normal)

No ghosts at start and **no ghost or highlight when an item is lifted** (in v1 the matching ghosts light up on grab; in normal that would give the answer away). Help is automatic, never a penalty:

1. **Stuck help**: if `help.idleMs` (25 s) pass with no correct drop and no drag in progress, pick the first loose, unlocked item in `items` order whose spot is free, preferring one that is not hidden. The item wobbles (±6°, 3 swings, 300 ms, same as the locked present) and a **hint ring** pulses on its spot: circle at the target centre, r = max(w, h) / 2 + 6 room units, fill `--c-gold-light` 35 %, stroke `--c-gold-deep` 2.5 dashed 6 / 5, scale 0.9 → 1.08, 3 pulses over 2.4 s, then fades (200 ms). Repeats every `help.repeatMs` (20 s) while still stuck, each time with the next item. Any correct drop resets the timer. Grabbing hides the ring at once.
2. **Two wrong drops**: after the same item is dropped wrongly `help.wrongDropsForRing` (2) times, the next time it is lifted its spot shows the hint ring until it is dropped.
3. **Toasts** (existing toast component): start of play "Everything has its own spot. Look for the clues." (4 s, replaces "Put everything back where it belongs" in normal). First wrong drop of a decoy: "Things without a spot go in the basket" (3 s, once per play).
4. Reduced motion: no wobble or pulse; the ring shows static for 2.4 s.

Easy keeps v1 exactly: ghosts always on, active on lift, no stuck help.

## 4. Matching (normal = key, easy = group)

- Every item has `key`. A spot accepts an item when `spot key === item key` (normal) or `spot group === item group` (easy). For non-decoys the key is the spot id, so each has exactly one place. All decoys share `key: "basket"` and fit any free basket slot.
- **Fairness rule**: every key must be readable from the art, without ghosts, by one of these cues, drawn into the room:
  - **Hue cue**: the spot carries the item's body hue: a ribbon bow on the branch over each bauble spot (berry, gold, frost, cream), an enamel stud on the mantel over each stocking hook (berry, frost, pine), coasters in the mug's body hue (cream for the cocoa mug, berry for the candy mug).
  - **Series cue**: a sibling volume (same body hue and band colour) stands right next to each book gap.
  - **Size cue**: gaps of different widths in a row (the sill cards: narrow gap = tall card, wide gap = wide card).
  - **Outline cue**: a paler patch of wallpaper and a nail where the frame hung; an empty brass candle dish; a toy stand on the hearth.
  - **Furniture cue**: an object that obviously takes one thing (the armchair seat takes the teddy, the basket takes the decoys).
- A look-alike group (same group, 2+ spots) must use hue, series or size cues that differ between its spots. Hue cues never rely on hue alone when a group has 4+ spots in one place (the baubles also differ in pattern; the help system covers colour-blind players).
- A group with no cue at all may use group matching inside normal only if all its spots are truly equivalent (none in the living room).

## 5. Decoys and the basket

- Decoys are things that belong nowhere in the room (living room: crumpled wrapping paper, ribbon spool, yarn ball with needles, spinning top). They go into a **basket** drawn in every scene, so tidying them counts and the rule is learnable from one try.
- The basket is one spot with N slots (`basket-1..N`, `key: "basket"`, `target.layer: "back"`): a placed decoy is drawn between the basket's back half (in `room.svg`) and its front half (in `room-front.svg`), so it sticks out of the top. Slots may overlap each other. A decoy glides to the nearest free slot within its snap radius and is drawn **centred on that slot's box** (decoys differ by a few units in size). Slots fill in drop order.
- A homed item dropped on the basket glides back (normal and easy). The decoy toast in section 3 teaches the rule.
- Decoys are not in easy.

## 6. Occlusion and stacking

Layers, bottom to top: `room.svg`, dim overlay, `room-lit.svg`, ghosts (easy) / hint ring (normal), **back items**, **`room-front.svg`**, all other items, name tags, dragged item, sparkles, HUD.

- `room-front.svg` (new, same viewBox, generated by `gen-room.mjs`) holds furniture that things can hide behind: the armchair (bottom-left), the coffee table (moved out of `room.svg`), the basket's front half. It must be dimmed like the room: CSS `filter: brightness(calc(1 - .19 * (1 - var(--progress))))` on its element (matches the multiply dim within a few %), `pointer-events: none`.
- Back items: a loose item with `start.layer: "back"` (normal only) until it is first grabbed; then it joins the normal item layer for good (also after a wrong drop). An item placed in a spot with `target.layer: "back"` (basket slots). Everything else, including every placed item outside the basket, is above the front layer.
- Loose items stack in `items` order (later = on top). `start.under: "<id>"` declares a start that may overlap that item (item-on-item hiding); it must come earlier in the array.
- **Visibility minimum**: every start shows ≥ 35 % of its box and a fully visible square ≥ 16 room units (≈ 13 CSS px at the smallest scale), checked against the front occluders and every item above it. "Partly hidden" = < 90 % visible.
- Hit testing: the hit box stays the padded ≥ 44 × 44 CSS px box around the whole item, even where furniture covers it (the front layer takes no pointer events). Where hit boxes overlap, the item whose art box contains the point wins, else the topmost.
- Restart puts back-layer items behind the furniture again.

## 7. Wrong drop

Unchanged: glide back 360 ms with the small wobble, no penalty and no timer. New, normal and easy: if the drop point was within 1.5 × snap radius of a spot of the item's group that is not its own (normal), that spot gives a "not here" shake: 4 units left-right twice, 240 ms, on the hint ring element at 0 → 40 % → 0 opacity (no ring at rest). Reduced motion: none.

## 8. Phone constraints

At the smallest supported scale (390 × 664: room scale 0.787; 360 × 740: 0.877):

| Rule | Value |
|---|---|
| Item art short side | ≥ 20 room units (≥ 16 CSS px), area ≥ 450 units² |
| Hit box | ≥ 44 × 44 CSS px, centred on the art (v1) |
| Start spacing | normal ≥ 6 units (≥ 4.7 CSS px), easy ≥ 8; starts ≥ 8 units from every target |
| Visible part of a hidden start | ≥ 35 % and a 16-unit visible square |
| Start zones (`startZones`) | per scene; living room: floor and rug y 566 to 808, floor left of the present spot, mantel top (flat things), hearth |
| Visible starts | may lie over furniture only if it allows it (`itemsMayRest`, e.g. the coffee table), never over the armchair or basket |
| Targets | ≥ 2 units apart (basket slots exempt), inside `safePlayRect`, top ≥ room y 156 (header rule) |
| Items per scene | normal 22 to 26, easy 8 to 10 |

`node design/tools/check-layout.mjs` checks all of this (rules listed at the top of the file; shared geometry in `design/tools/geom.mjs`, no dependencies). `design/tools/gen-targets.mjs` writes `targets.json` from compact tables and packs the starts it is not given (seeded; seed 51 for the living room) using the same rules.

## 9. Data: `targets.json` version 2 (what changed for the builder)

Top level, new: `version: 2`; `layers` (`room`, `lit`, `front` file paths and the stack order); `modes.normal` / `modes.easy` (`matching`, `ghosts`, `help` timings, `timeTargetSec`); `occluders` (rects of `room-front.svg`, for the checker only); `startZones` (checker only).

Per item, new or changed:

| Field | Meaning |
|---|---|
| `key` | matching key (spot id, or `"basket"` for decoys) |
| `modes` | `["normal", "easy"]` or `["normal"]`. **Replaces `DROPPED_ITEMS` in `src/levelConfig.ts`** |
| `decoy` | `true` for basket items |
| `start.layer` | `"back"`: starts behind `room-front.svg` (normal only) |
| `start.under` | may overlap that item at start |
| `easy.start` | start used in easy (all 8 easy items have one); normal uses `start` |
| `target.layer` | `"back"`: drawn behind the front layer once placed (basket slots) |
| `ghost` | only on the 8 easy items now; items without a ghost never show one |
| `art` | 12 new files (below) |

Unchanged: box convention (top-left + size, rotation around the centre), `snapRadius`, `locked`, `last`, `bubble`, `lockBadge`, `group` (still used by easy matching and by the "wrong spot" shake).

Builder checklist: filter items by `modes`; easy uses `easy.start`; match by key in normal; no ghosts in normal, hint ring + stuck help instead; mount `room-front.svg` between back and top items with the brightness filter; basket slot placement (centre on slot, back layer); counter total from the mode's item count; present unlocks when all other items of the mode are placed; new copy (section 1, 3); admin labels "Normal (24 things, about 3 min)" / "Easy (8 things)"; labels for new items (`LABELS`): Snowflake bauble, Pillar candle, Photo frame, Teddy bear, Toy soldier, Tall card, Wide card, Frost stocking, Wrapping paper, Ribbon spool, Ball of yarn, Spinning top.

## 10. Per-scene authoring checklist (scenes 2 to 5)

1. Draw the room in `gen-room.mjs` style (flat, outline 2, room never uses an item's look except for a deliberate cue next to its spot).
2. 22 to 26 normal items incl. the present; at least 3 look-alike groups; 3 to 5 decoys and a basket (or the scene's equivalent: box, crate) with as many slots; 8 to 10 easy items with ghosts.
3. Every non-decoy spot has one cue from section 4 that is readable at 0.79 scale; look-alike spots differ by hue + pattern, series or size.
4. A `room-front.svg` with at least 2 pieces of furniture things can hide behind; 3 to 6 partly hidden starts, at least 2 behind furniture.
5. Starts spread over at least 2 start zones (not only the floor) so the player has to look around.
6. Run `gen-room.mjs`, `gen-targets.mjs`, `check-layout.mjs` (must pass), `build-difficulty-preview.mjs`, and look at normal, easy and tidy at 390 × 844, 360 × 740 and 390 × 664: every item findable, tidy state cozy, start state messy but not a pile.
7. Play it once without ghosts with a timer: aim 2.5 to 4 minutes.

## 11. Living room (scene 1) as applied

New items (`design/assets/items/`): `bauble-snow`, `stocking-frost`, `candle-pillar`, `photo-frame`, `teddy`, `toy-soldier`, `card-tall`, `card-wide`, decoys `paper-ball`, `ribbon-spool`, `yarn-ball`, `spinning-top`.

| Spot | Item | Cue |
|---|---|---|
| tree-1..4 | red, gold, frost, snow baubles | bow in the bauble's hue on the branch |
| shelf-top, shelf-bottom-1, -2 | red, green, blue books | sibling volume next to the gap |
| table-left, table-right | cocoa mug (cream), candy mug (berry) | coaster hue |
| mantel-left, -mid, -right | red, frost, green stockings | enamel stud above the hook (new middle hook) |
| mantel-candle | pillar candle | empty brass dish (the old left decor candle and its glow are gone) |
| wall-frame | photo frame | pale patch and a nail under the wreath |
| sill-narrow, sill-wide | tall card, wide card | gap widths in the card row on the sill |
| armchair-seat | teddy | the armchair |
| hearth-stand | toy soldier | wooden stand on the hearth |
| under-tree-right, under-tree-center | small gift, the present | under the tree (v1) |
| basket-1..4 | 4 decoys | the basket by the hearth |

Hidden starts: blue book behind the armchair arm (46 % visible), green stocking behind the coffee table (70 %), spinning top behind the armchair back (88 %). Two books and the wide card lie on the mantel, two baubles and the soldier on the hearth.

## 12. Open questions

1. Florian: is about 3.5 minutes right for the oldest normal-mode recipients, or should the stuck help start at 15 s?
2. Keep the easy set at the v1 eight (proposed), or add one decoy so easy players also meet the basket?
3. The armchair arm reads a little like a pillar at small sizes; reviewers may want a lower, wider arm (art-only change in `gen-room.mjs`, occluder rects follow).
4. Scenes 2 to 5 need their own `targets.json` (one file per scene, e.g. `design/scenes/<id>/targets.json`) once the builder supports scenes; this file stays the living room.
