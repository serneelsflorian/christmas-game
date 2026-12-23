# F7: present reveal

Status: design for review, branch `design/f7-reveal` (review round 1 applied: see section 11 for the test checklist). This spec builds on the F3 style guide (`docs/design/style-guide.md`) and replaces its "Reveal card" row in section 10. Open `design/reveal-preview.html` to see every frame below. `design/reveal-preview.html#reveal` plays the live reveal at your phone's size (variants: `#reveal?data=worst`, `?data=short`, `?delay=3000` (loading), `?delay=7000` (shows "Almost there…"), `?delay=20000` (times out after 10 s), `?fail=network`, `?fail=broken`, `&retry=900` / `&retryfail=network` for what "Try again" gets, `?auto=0` to wait for a tap, `&tools=1` for an on-screen switcher).

Rebuild the preview with `node design/build-reveal-preview.mjs`. It reuses the F3 builder, so the room, HUD, bubble and card frame are the same code as `preview.html`. The page script inside it is a working reference for the sequence, the loading and error states, "Try again", close, reopen, "Play again", the photo viewer and the focus handling (Web Animations API, about 250 lines). The builder can port it directly.

## 1. What the player sees

1. All 12 items are placed. The room is fully lit, the counter says "All tidy!", and the "Tap to open" bubble sits above the present (F3 + F5, style guide section 13).
2. They tap the present or the bubble. The present flies to the middle of the screen, wiggles, and the lid pops off with a light burst and confetti. The reveal card rises out of the box.
3. The card shows a tag "For {name}", the title "Your present", an optional photo (tap it to see it full screen), the message, "With love, Florian", a primary button "Back to the room" and a quiet "Play again" text button.
4. "Back to the room" closes the card. The room is still lit, and the present under the tree is now drawn open (lid off, tissue and a little note sticking out). The bubble now says "See your present". Tapping the present or the bubble opens the card again, with a short animation.
5. "Play again" needs two taps, like the HUD restart (the first arms it). Then the level starts over from the start card, as on a first visit.

## 2. Data

The card needs one object per token (from F6, decrypted):

| Field | Type | Limit | Notes |
|---|---|---|---|
| `name` | string | 1 to 20 chars | Already needed for the start card and the F5 tag. Trim it. |
| `message` | string | 0 to **280 chars**, at most 4 line breaks | Plain text. Render with `textContent` (never `innerHTML`), CSS `white-space: pre-line`. Empty means hide the block. |
| `photo` | object, optional | see below | `{ src, width, height, alt? }`. `src` is a blob or data URL made after decryption. `width` / `height` are the natural pixels (or read them from the decoded image). |
| `from` | string, optional | 40 chars | Signature name. Default "Florian". Set per recipient in the admin. |

Message limit: **280 characters and at most 4 line breaks**, everywhere (admin form, server check, game). Measured in the preview: 280 characters of Fredoka 17 / 24 is 8 lines (192 px) on a 342 px card and 9 lines (216 px) on the 312 px card of a 360 px screen. Without a photo it never scrolls on any of the six test sizes. With a photo, the photo keeps at least `--photo-min` (160 px, less on very short screens) and the message scrolls instead (section 4.2). The admin page counts characters and refuses more than 280 characters or more than 4 line breaks.

Photo: JPEG or WebP, long side at most 1200 px, at most about 250 KB before encryption. Any ratio works (section 4.3).

Data loading: start fetching and decrypting the present as soon as the level starts (F6), never on the tap. Decode the photo too (`await img.decode()`) before the lid pops, so the card never shows an empty frame. The sequence waits for that promise at the pop moment only (section 3).

## 3. Opening sequence

All times are from the tap. Tokens are in `design/tokens.css` (new F7 block). Total 2.8 s; the card is readable at about 2 s.

| # | Time (ms) | What | Motion |
|---|---|---|---|
| 1 | 0 to 90 | Tap feedback | Present in the room squashes to scale .94, `--dur-press`. Bubble scales to .8 and fades, 150 ms `--ease-out`. HUD fades out, `--dur-fade` (200). Name tag fades, 120 ms. From the tap, **all input is ignored** (buttons, scrim taps, Escape) until the card is interactive at P + 1000 (or the error card is shown). |
| 2 | 90 to 570 | Fly to the stage | An HTML copy of the present (`reveal/gift-final-body.svg` + `reveal/gift-final-lid.svg` stacked, 72 × 64 CSS px) starts exactly over the room present (same screen rect, use the room transform), then moves to the stage centre and scales to `--stage-scale` 2.25 (162 × 144 px), `--dur-reveal-fly` 480 ms `--ease-out`. The room present is hidden at 90 ms. The scrim with snow dots fades in over the same 480 ms. Stage centre: x = 50 % of the screen, y = safe-top + 42 % of the height between the safe areas. |
| 3 | 570 to 1170 | Wiggle | Body and lid together, around the box's bottom centre (item units 36, 62): rotate 0 → −7° → 7° → −5° → 4° → −2° → 0, with a light squash at the swings (scale 1.04 / .96), `--dur-wiggle` 600 ms `--ease-in-out`. |
| | 1170 | **Gate** | If the present data is not ready yet, go to the loading state (section 6). Otherwise pop now. Call the pop time P (1170 when nothing waits). |
| 4 | P to P + 420 | Lid pops | Lid flies up and left: translate(−26, −70) rotate(−28°) at 70 %, then (−34, −84) rotate(−34°) and fades out, `--dur-lid` 420 ms `--ease-out`. |
| | P to P + 1100 | Light burst | `reveal/burst-rays.svg` (560 × 560 px, centred on the box) scales .35 → 1.15 and fades in over the first 30 %, then glides up to the card's bow and settles at opacity .45 by the end. It keeps turning slowly (`--dur-rays-spin` 40 s per turn) behind the card for as long as the card is open. |
| | P to P + 1600 | Confetti | 36 pieces from the box opening (`reveal/confetti-square`, `-dot`, `-curl` and `ui/sparkle.svg`; 11 to 20 px; colours berry, gold, pine-light, frost, cream, berry-light, gold-light). Each piece bursts out to the **sides** over the first 22 % (angles −160° to −105° and −75° to −20°, never straight up, 110 to 250 px), then falls 260 to 420 px further while turning and fades out, `--dur-confetti` 1600 ms, `--ease-in` for the fall. Stagger 0 to 90 ms. The confetti layer draws above the card until the card is half visible (P + 365), then **drops behind the card** (z-index under the card layer), so it never covers the tag or the title. It ignores pointer events. |
| | P + 260 to P + 560 | Box sinks | Box body moves down 30 px and fades, 300 ms `--ease-in`. |
| 5 | P + 300 to P + 820 | Card rises | **The card layer is not shown before this point**: not on the tap, not during the fly or the wiggle, never in the loading state and never under an error card. The card starts at the box centre, opacity 0, scale .2. Three separate tracks over `--dur-card-rise` 520 ms: opacity 0 → 1 by 25 %; **translate** from the box centre to its place with a spring whose overshoot is capped at 6 px (ease-out to 6 px past the spot at 62 %, then ease-in-out back); **scale** .2 → 1.02 at 70 % (`--ease-out`) → 1 (`--ease-in-out`). Never put the spring on scale: a free `--ease-spring` peaks at 1.064 and pushes the card off short screens. Use the CSS `translate` and `scale` properties (or two wrappers) so the tracks don't fight. Easings are per keyframe segment; the effect easing is linear. |
| | P + 420 + n × 60 | Content | Photo, message, signature and the buttons fade in and rise 8 px, 200 ms each, `--dur-stagger` 60 ms apart (P + 420, 480, 540, 600). The card is never an empty cream slab. The tag and the title rise with the card. |
| | P + 700 | Bow | Card bow pops, scale 0 → 1, 280 ms `--ease-spring`. |
| 6 | P + 840 to P + 1740 | Tag swing | After the card has settled. The "For {name}" tag starts level and swings on its **eyelet** (`transform-origin: 13px 50%`): 0 → +A → −0.6 A → +0.25 A → 0, 900 ms, ease-in-out per segment. A = min(6°, asin(8 px / (tag width − 14 px))), so the far end moves 8 px at most: about 6° for "For Anna", 1.9° for a 20-character name. It never covers the title or pokes past the card edge. |
| | P + 1000 | Interactive | The card layer loses `inert`, input is accepted again, and focus moves to the card title (`tabindex="-1"`, `focus({ preventScroll: true })`). |

Sound (if on): a soft rustle on the wiggle, a "pop" plus a short chime at P. Never needed to understand anything.

### Reduced motion

`prefers-reduced-motion: reduce`: no fly, wiggle, lid, confetti, card rise, tag swing or spinning rays. Don't create the stage present, lid or confetti DOM at all. Sequential, never at the same time:

1. 0 to 200 ms: the HUD and bubble fade out, the scrim fades in.
2. 200 to 400 ms: the card and the static rays (.45) fade in (200 ms). The card layer turns on at 200 ms, not before.
3. 400 ms: the card is interactive and focus moves to the title.

If the data is not ready at 200 ms, the loading pill shows at once, centred on the stage centre (there is no present above it). When the data arrives, step 2 starts then. The error card in reduced motion has no stuck present above it, so it uses `padding-top: 32px` (not 60) and its layer drops the 112 px reserved for the present. The tokens in `tokens.css` already switch to these values.

## 4. Reveal card

### 4.1 Structure (top to bottom)

Frame as in F3: cream, 2 px ink border, radius `--r-xl` 28, `--shadow-card`, `card-bow.svg` 120 × 64 centred on the top edge (top −32 px).

| Part | Spec | Size (CSS px) |
|---|---|---|
| Card padding | 40 top (room for the bow), 24 sides, 8 bottom (the text button brings its own air) | |
| Name tag | "For{nbsp}{name}" (a non-breaking space, so "For" never sits alone on a line), tag component (style guide section 13), card size: 17 / 20 weight 600, padding 4 / 14 / 4 / 28 (the text starts 11 px clear of the eyelet), gold-light fill, **no string loop** at card size. At most 2 lines (`line-clamp: 2`, ellipsis), max width 260. Centred, 12 below | 32 tall (52 for 2 lines), up to 248 wide for a 20-char name |
| Title | "Your present", display 32 / 36 weight 600, 16 below | 36 |
| Photo | Section 4.3. 16 below | `--photo-min` (160) to 300 tall |
| Message | Body 17 / 24, ink, centred, `text-wrap: pretty`, `white-space: pre-line`. 12 below. No min-height unless it scrolls (section 4.2) | 1 to 9 lines (24 to 216) |
| Signature | "With love, {from}", body 17 / 24 weight 500, pine-deep, centred, `text-wrap: balance`, at most 2 lines (a 40-char `from` wraps to 2 lines on every size; keep "With love," with the first word of the name by a non-breaking space). 20 below | 24 (48 with 2 lines) |
| Primary button | "Back to the room", F3 primary (52 px, berry, ledge) | 56 incl. ledge |
| Text button | **16 below** the primary (12 px of clear space under its 4 px ledge, so the pressed pill and focus ring never touch it). "Play again" with a 20 px `icon-restart`, label 15 / 20 weight 600, ink-soft, no border or fill, 44 px tall, full width. Pressed: ink label, oat at 60 % behind it (pill). Focus: `--focus-ring`. Armed (first tap): label "Tap again to start over", berry label and icon, for 3 s (section 5) | 44 |

The F3 eyebrow ("You tidied it all. Here it is:") is dropped: the opening tells that story and the tag says who it is for. The fixed parts add up to 332 px plus the photo and the message (294 px in the compact layout, section 4.2).

### 4.2 Fit and overflow

- The card layer is F3's: padding `calc(safe-top + 16px + 32px) 24px calc(safe-bottom + 16px)`, card `width: 100%`, max 342, `max-height: 100%`, flex column, centred.
- Tag, title, signature and buttons are `flex: none`. They never shrink or scroll, so the buttons are always on screen.
- Photo slot: `flex: 0 1000 auto; min-height: var(--photo-min)` with `--photo-min: clamp(120px, 24dvh, 160px)` (160 on most phones, 144 at 600 tall, 131 at 548 tall). The very large shrink factor makes the photo give up its height first, but only down to `--photo-min`: the photo is the present and must stay a real picture, so after that the message scrolls instead.
- Message: two boxes. The outer `.message` is the flex item (`flex: 0 1 auto; min-height: 0; display: flex; flex-direction: column`) and draws the focus ring. The inner `.message-scroll` scrolls (`flex: 0 1 auto; min-height: 0; overflow-y: auto; overscroll-behavior: contain`) and carries the fade mask. A mask clips everything outside its box, so the ring must not be on the masked box. Do not use a shrink factor under 1 on the message: flexbox then only takes that fraction of the overflow away and the card overflows.
- **Only when the message actually scrolls** (measure `scrollHeight > clientHeight` after layout and on resize): add `is-scrollable` to the outer box, which sets `min-height: 48px` (two lines) on it and a 28 px fade at the bottom of the inner box (`mask-image: linear-gradient(#000 calc(100% - 28px), transparent)`); give the inner box `tabindex="0"`, `role="region"` and `aria-label="Message"`. Remove the fade (`is-end`) once it is scrolled to the end. A message that fits has no min-height (a one-line "Love you!" sits 12 px above the signature, no blank line) and no tab stop.
- Use `container-type: inline-size` on the card so the photo slot can use `100cqw`.
- **Compact layout**, `@media (max-height: 700px)`: spacing gives way before the photo and the message do. Card padding-top 32 (was 40), tag 8 below (was 12), title 26 / 30 with 12 below (was 32 / 36, 16), photo 12 below (was 16), signature 12 below (was 20), button gap 12 (8 px clear under the ledge). Saves 38 px.
- Photo viewer: tapping the photo opens it full screen (section 4.3), so a small photo on a short screen can still be seen properly.

Measured in the preview at DPR 1 (card height / photo frame / message visible height, CSS px). Rows with safe areas are measured with them.

| Screen | Photo + 280 chars + 20-char name | No photo, 280 chars | Portrait photo, short message |
|---|---|---|---|
| 360 × 740 | 676 / 120 × 160 / 184, scrolls (216) | 532 / none / 216 | 661 / 211 × 281 / 48 |
| 390 × 844 | 780 / 192 × 256 / 192 | 508 / none / 192 | 680 / 225 × 300 / 48 |
| 390 × 844, safe areas 47 / 34 | 699 / 131 × 175 / 192 | | |
| 430 × 932 | 824 / 225 × 300 / 192 | 508 / none / 192 | 680 / 225 × 300 / 48 |
| 430 × 932, safe areas 59 / 34 | 775 / 188 × 251 / 192 | | |
| 390 × 664 (compact) | 600 (max) / 120 × 159 / 147, scrolls (192) | 474 / none / 192 | 594 / 189 × 252 / 48 |
| 360 × 600 (compact) | 536 (max) / 108 × 144 / 98, scrolls (216) | 498 / none / 216 | 536 / 146 × 194 / 48 |
| 375 × 548 (compact) | 484 (max) / 99 × 132 / 58, scrolls (192) | 474 / none / 192 | 484 / 107 × 142 / 48 |

The buttons are on screen at every size. The worst case on 375 × 548 (an iPhone SE in Safari with toolbars, a likely QR-scan case) keeps a 132 px photo that opens full screen on tap, and about 2½ lines of message with the fade; the rest scrolls.

### 4.3 Photo

- Frame ratio = the photo's natural ratio clamped to **3 : 4 … 4 : 3** (`--ratio`, set inline from `width / height`).
- The photo is **contained** in that frame (`object-fit: contain`), never cropped. A tall phone photo (9 : 16) gets a frost-light strip on each side. A wide one (16 : 9) gets strips above and below. Inside 3:4 to 4:3 it fills the frame exactly.
- Slot height: `min(38dvh, 100cqw / var(--ratio), 300px)`, then flex-shrunk as above. The frame inside is `height: 100%; aspect-ratio: var(--ratio); max-width: 100%`, centred.
- Frame look: 2 px ink border, radius `--r-lg` 20, frost-light background, `box-shadow: 0 3px 0 rgba(59,42,47,.14)`, rotated −1.5° (a photo laid on the card).
- `alt` = `photo.alt` or "Photo of your present".
- **Tap to view full screen.** The frame is a `<button class="photo-frame" aria-label="Show the photo bigger">` around the `<img>` (cursor `zoom-in`, focus ring outside the frame shadow). Tapping it opens the photo viewer inside the reveal dialog: a darker scrim `rgba(30,18,26,.88)` above the card, the photo contained (`max-width/max-height: 100%`, `object-fit: contain`, 2 px ink border, radius 20) in a box padded `safe-top + 76` / 16 / `safe-bottom + 24`, and a 44 px icon button with `ui/icon-close.svg` top right (`safe-top + 16`, 16 from the right), `aria-label` "Close photo". Fade in 200 ms, photo scales .92 → 1 (240 ms `--ease-out`); reduced motion: no animation. While open, the card layer is `inert` and focus moves to the close button (the only stop). The close button, a tap on the dark area, or Escape close the viewer only (not the card), and focus returns to the photo button.

### 4.4 Long names and messages

- Names up to 20 characters fit the tag on one line on a 360 px screen (248 px of 260). If a longer name ever slips through, the tag wraps to a second line (`overflow-wrap: anywhere`) and is cut with an ellipsis after 2 lines.
- The title is fixed text, so the name never changes the layout below the tag.

## 5. Actions and states

| Action | Result |
|---|---|
| **Back to the room** (primary) | Card fades and drops 16 px; scrim, rays, confetti fade. 200 ms `--ease-in`. Then: HUD fades in, the room present shows `items/gift-final-open.svg`, its name tag swings once, the bubble pops in with "See your present". Focus goes to the bubble. |
| Tap on the scrim outside the card, or Escape | Same as "Back to the room", **but only once the card is interactive** (P + 1000, reduced motion 400 ms). During the opening, the loading state and the error card's entrance, scrim taps and Escape are ignored. With the photo viewer open, Escape closes the viewer only. |
| **Play again** (text button) | **Two taps**, like the HUD restart (style guide section 9). First tap arms it: label "Tap again to start over", berry label and icon, for 3 s, then it disarms. A second tap within 3 s: close as above, then the F3 restart: items glide back to their starts (360 ms), the present closes and relocks, `--progress` fades to 0, and the start card shows again with the recipient's name and greeting, as on a first visit (focus on the start card; "Start tidying" brings the toast "Put everything back where it belongs"). Changed after Florian's iPhone test (21 Dec): the start card used to be skipped. Why the arm: a slip of the thumb would otherwise relock the present, and the only way back to it is tidying all 12 items again. The decrypted present stays in memory, so the next finish never fetches again. |
| Tap the open present or "See your present" | Reopen: scrim fades in (200 ms), rays fade to .45, card rises 24 px and fades in (`--dur-card` 420 ms `--ease-out`), bow pops 100 ms later. No fly, no confetti. Input is ignored for those 420 ms, then focus goes to the title. |
| HUD restart (two taps) after closing | As F3. The present closes again. |

Why the hierarchy: after the reveal, most people want to look at the room or come back to the card. Replaying is rare. So "Back to the room" is the one primary button, and "Play again" is a quiet text button under it. That is also lighter than F3's second full-width button and saves 12 px of height.

## 6. Loading state

Only when the data is not ready at the pop moment (it normally is, because loading starts with the level).

- The present stays on the stage (2.25 ×, closed) and does a small "waiting" wiggle: ±3°, then still, loop every `--dur-wait-wiggle` 1200 ms.
- All loading times are **measured from the tap** (or from the "Try again" tap, section 7).
- At gate + `--reveal-wait-label` (tap + 1770 ms) a pill fades in 28 px under the present (reduced motion: at once, at tap + 200 ms, centred on the stage centre): toast style (cream, `--shadow-chip`, label 15 / 20 weight 500), text "Unwrapping your present…" and three 5 px gold-deep dots bouncing in turn. `role="status"`.
- At tap + 5 s (`--reveal-slow-label`) the text changes to "Almost there…".
- When the data arrives: stop the loop, hide the pill (`hidden`) and pop straight away (P = now; the timeline from P continues).
- At tap + `--reveal-timeout` (10 s), show the error state ("could not load"). If the data arrives after that, ignore it.
- The card layer stays off for the whole loading state. The pill is `hidden` when it is not showing.

## 7. Error state

The error layer **replaces** the card layer: the reveal card is never on (or rendered) under an error card. The present slides up and shrinks to 1.6 × (420 ms `--ease-out`), the lid jumps ajar (translate 4, −7, rotate −9°, 280 ms spring) and it sits half behind the top edge of an error card. Same card frame without the bow: padding 60 / 24 / 8 (reduced motion: 32 / 24 / 8, no present), title (26 / 30, `tabindex="-1"`) + body + actions, `role="alertdialog"`. The card fades in and rises 24 px (420 ms); input is ignored until then, and then focus moves to the title. A tap on the scrim outside the error card or Escape equals "Back to the room".

| Case | When | Title | Body | Actions |
|---|---|---|---|---|
| Could not load | fetch failed, timed out, HTTP error | The ribbon is stuck | Your present didn't open just now. Check your internet and try again. | Primary "Try again" (below), text button "Back to the room" |
| Could not decrypt | AES-GCM failed, bad JSON, missing fields | The bow got tangled | Please let Florian know, so it can be fixed. Sorry about that! | Primary "Back to the room" only (retrying won't help) |

**"Try again"**, all times from the "Try again" tap (input ignored throughout):

1. 0 to 200 ms: the error card fades out and drops 16 px (`--ease-in`); then its layer is off and `inert`.
2. 0 to 420 ms: the present glides back from its 1.6 × spot to the stage centre at 2.25 ×, and the lid closes (420 ms `--ease-out`).
3. 420 ms: the gate again. If the data is there, pop at once. Otherwise the loading state (section 6) with the waiting wiggle, the pill shown at once, "Almost there…" at 5 s and a **fresh** 10 s timeout, both counted from the "Try again" tap.
4. On success: P = now, the lid pops and the sequence continues from P (burst, confetti, card rises at P + 300, interactive at P + 1000). On failure: the error card again.

Reduced motion: the error card fades out (0 ms), the pill shows at once, the card fades in when the data arrives.

After "Back to the room" from an error, the room keeps the closed present and the bubble "Tap to open" (focus on the bubble), so they can try again later.

## 8. Copy

> F27 (#102): the game is in Dutch. The texts that count are in `src/reveal.ts` and `src/present.ts`; the English below is the design as it was written.

| Key | English | Dutch |
|---|---|---|
| tag | For{nbsp}{name} | Voor{nbsp}{name} |
| room tag | {first name}, at most 10 characters, then "…" (style guide 13.4) | same |
| title | Your present | Jouw cadeau |
| signature | With love, {from} | Liefs, {from} (office: Groetjes, {from}) |
| primary | Back to the room | Terug naar de kamer |
| replay | Play again | Opnieuw spelen |
| loading | Unwrapping your present… | Je cadeau wordt uitgepakt… |
| loading, 5 s after the tap | Almost there… | Bijna klaar… |
| replay, armed | Tap again to start over | Tik nog eens om opnieuw te beginnen |
| photo button label | Show the photo bigger | Toon de foto groter |
| photo close | Close photo | Foto sluiten |
| error title, load | The ribbon is stuck | Het lint zit vast |
| error body, load | Your present didn't open just now. Check your internet and try again. | Je cadeau ging net niet open. Check je internet en probeer het opnieuw. |
| error action | Try again | Opnieuw proberen |
| error title, decrypt | The bow got tangled | De strik zit in de knoop |
| error body, decrypt | Please let Florian know, so it can be fixed. Sorry about that! | Laat het Florian even weten, dan wordt het opgelost. Sorry! |
| bubble before | Tap to open | Tik om te openen |
| bubble after | See your present | Bekijk je cadeau |
| photo alt default | Photo of your present | Foto van je cadeau |
| dialog label | Your present from {from} | Jouw cadeau van {from} |
| demo tag (no token) | For you | Voor jou |

## 9. Accessibility

- The reveal is a `role="dialog"` with `aria-modal="true"` and `aria-labelledby` the title. The room, HUD and bubble behind it get `inert` while it is open.
- **Inactive layers are out of reach.** Whichever of `.reveal-layer` / `.error-layer` / `.photo-viewer` is not showing has `inert` (plus `visibility: hidden`, or `hidden` if you don't need to measure it); the status pill is `hidden` when idle. Nothing invisible is ever in the tab order or the accessibility tree (round 1 found Tab reaching the hidden error card's "Try again").
- **Focus trap**: Tab and Shift+Tab cycle inside the active part only (the reveal card, the error card, or the photo viewer). On top of `inert` on everything else, handle Tab at the dialog: from the last stop go to the first, and back.
- Focus: to the title when the card is interactive (P + 1000; reduced motion 400 ms; reopen 420 ms); to the error title when the error card is in; to the close button when the photo viewer opens and back to the photo button when it closes; to the bubble after "Back to the room" (from the card or from an error); to the start card after "Play again".
- Every programmatically focused title (reveal and error card) has `tabindex="-1"` and `.card-title[tabindex="-1"]:focus { outline: none }`: no browser focus rectangle around a heading.
- Escape: ignored while input is blocked (opening, loading, the error card's entrance, retry); with the photo viewer open it closes the viewer; otherwise it equals "Back to the room".
- The message keeps body size (17 px) and ink on cream (12.8 : 1). Tag: ink on gold-light 9.6 : 1. Text button: ink-soft on cream 6.4 : 1; armed berry on cream 4.8 : 1 (AA for 15 px semibold).
- The message is a tab stop only while it scrolls (`tabindex="0"`, `role="region"`, `aria-label="Message"` on the inner scroller). The focus ring is drawn on the outer, unmasked box (`.message:has(.message-scroll:focus-visible)`), so the fade mask never hides it.
- The loading pill is `role="status"`. The error card is `role="alertdialog"` with `aria-describedby` on the body. The photo viewer is a `role="dialog"` with `aria-modal="true"` and `aria-label` "Show the photo bigger".
- Confetti, rays, stage present and the room tag are `aria-hidden` and ignore pointer events.
- Reduced motion as in section 3.

## 10. Builder notes

Suggested DOM (one overlay inside the game root, above the HUD):

```html
<div class="reveal" role="dialog" aria-modal="true" aria-labelledby="reveal-title" hidden>
  <div class="scrim scrim-snow"></div>
  <div class="reveal-rays" aria-hidden="true"><!-- burst-rays.svg inline, exactly once (gradient ids rays-fade, rays-core) --></div>
  <div class="confetti" aria-hidden="true"></div>
  <div class="stage-gift" aria-hidden="true"><svg class="stage-body">…</svg><svg class="stage-lid">…</svg></div>
  <p class="reveal-status" role="status" hidden><span>Unwrapping your present…</span><i></i><i></i><i></i></p>
  <div class="card-layer reveal-layer" inert>
    <section class="card reveal-card">
      <svg class="card-bow">…</svg>
      <p class="reveal-tag"><span class="name-tag name-tag--card"><span class="name-tag-body"><span class="name-tag-text">For&nbsp;Anna</span></span></span></p>
      <h1 id="reveal-title" class="card-title display" tabindex="-1">Your present</h1>
      <div class="photo-slot" style="--ratio:.75"><button class="photo-frame" type="button" aria-label="Show the photo bigger"><img alt="…"></button></div>
      <div class="message"><div class="message-scroll"><!-- textContent; tabindex/role/aria-label only while it scrolls --></div></div>
      <p class="signature">With love, Florian</p>
      <div class="reveal-actions">
        <button class="btn btn-primary" type="button">Back to the room</button>
        <button class="btn-text" type="button"><svg>restart</svg><span>Play again</span></button>
      </div>
    </section>
  </div>
  <div class="card-layer error-layer" inert>…error card (h1 tabindex="-1")…</div>
  <div class="photo-viewer" role="dialog" aria-modal="true" aria-label="Show the photo bigger" hidden><img alt=""><button class="icon-btn photo-close" type="button" aria-label="Close photo"><svg>close</svg></button></div>
</div>
```

- Copy the CSS for `.name-tag*`, `.reveal*`, `.photo-*`, `.message`, `.btn-text`, `.stage-gift`, `.confetti`, `.error-*` from the `css` string in `design/build-reveal-preview.mjs`. The F3 classes (`.card`, `.btn`, `.scrim-snow`, `.card-layer`) are unchanged.
- In the preview, the page script is the reference: `buildSequence()` (timeline; the card layer only turns on in `addPop()`), `play()` / `gate()` / `go()` (gate, loading timers from the tap, pop, interactive at P + 1000), `fail()` / `retry()` (error and "Try again"), `closeReveal()`, `reopen()`, `armAgain()`, `openPhoto()` / `closePhoto()`, `trap()` and `measureMessage()`. WAAPI with `fill: 'both'`; the keyframe frames on the page are the same timeline paused at a given time. Port it as is or rebuild it with the timings in section 3.
- One "busy" flag (`.reveal.is-busy`) covers every moment input must be ignored: set on the tap, on "Try again", on reopen and on close; cleared when the card or error card is interactive. While it is set, button clicks, scrim taps and Escape do nothing.
- **Rays SVG: inline it exactly once** and never inside a `<template>`, a `display: none` node or a hidden frame. Its gradients are referenced by id (`url(#rays-fade)`); with two copies in the document, the reference resolves to the first one, and if that one is hidden the rays paint nothing. If you ever need two copies, suffix the ids per copy (the preview does that for its many frames). The centre disc has its own gradient (`rays-core`, r = 46) that fades to 0 at its edge: no hard ring.
- Easings with intermediate keyframes go **per segment** (`easing` on each keyframe), with a linear effect easing. An effect-level easing reshapes where the keyframe offsets land in time.
- Stage present: use the two `reveal/` SVGs stacked in a 72 × 64 box with `transform-origin: center`. Start it at the room present's screen rect (room transform), never at a hard-coded position.
- Confetti pieces use `fill="currentColor"`: inline them and set `color` per piece (as `<img>` they would come out black).
- Room present after the reveal: swap the art to `items/gift-final-open.svg` (same 72 × 64 box, same target spot). It stays placed and is not draggable. Its hit box (≥ 44 px) reopens the card.
- The bubble is clamped 8 px inside the screen edge (its tail stays on the anchor). On 360 px wide screens "See your present" would touch the edge otherwise.
- Keep the decrypted present in memory for the session, so reopen and replay never fetch again.
- Message: set with `textContent`. Collapse more than 4 line breaks. Never truncate: the admin limit (280 characters, 4 line breaks) is what keeps it in bounds.

## 11. Test checklist

For the tester, on a phone and in Chrome device mode at 360 × 740, 390 × 844, 430 × 932, 390 × 664, **375 × 548** and **360 × 600** (DPR 1 is fine). Each line is pass or fail.

**Opening**
1. The card (tag, title, photo, message, buttons) is not visible before the pop: sample frames at 300, 700 and 1100 ms after the tap show only the room, the scrim and the flying or wiggling present. The card first shows at about P + 300 (about 1.5 s after the tap).
2. The light burst and rays are visible behind the card (not just in the static frames), and the glow has no hard circular edge.
3. No blank cream card: the photo starts to fade in by about P + 420.
4. Confetti flies out to the sides and is behind the card once the card is half visible; no confetti over "For {name}" or "Your present".
5. The card never leaves the screen during its rise (no clipped bow or buttons), at all six sizes.
6. The card tag swings after the card settles, on its eyelet, and never covers the title or pokes past the card edge (check "Maximiliaan-Johannes").
7. Tapping the scrim, the buttons' spot or pressing Escape during the opening does nothing. Focus lands on the title at about P + 1000.

**Card**
8. Buttons on screen at every size. 12 px of clear space between the primary button's ledge and "Play again" (8 px in the compact layout at 700 px tall or less).
9. Photo frame at least about 160 px tall (131 at 548 tall); tapping it opens it full screen; the close button, a tap on the dark area and Escape close it; focus goes to the close button and back to the photo.
10. A one-line message has no blank line under it. A long message that scrolls shows the bottom fade, is a tab stop, and its focus ring is fully visible; a message that fits is not a tab stop.
11. Tab and Shift+Tab stay inside the card (no invisible "Try again").
12. "Play again": the first tap shows "Tap again to start over" (berry) for 3 s and nothing else happens; a second tap restarts and shows the start card with the name and greeting.
13. "Back to the room" (and scrim tap, Escape): room shows the open present, bubble "See your present", focus on the bubble; the bubble stays 8 px inside both screen edges. Reopen works.

**Loading and errors** (preview: `?delay=3000`, `?delay=7000`, `?delay=20000`, `?fail=network&delay=1500`, `?fail=broken`)
14. Loading: the present waits on the stage, the pill shows at about 1.8 s after the tap, "Almost there…" at 5 s, the error card at 10 s. The card never shows while loading.
15. Error cards: the reveal card is not under them; the title has no browser focus rectangle; Tab stays in the error card; a scrim tap or Escape equals "Back to the room" and leaves the closed present with "Tap to open".
16. "Try again": the error card fades out, the present glides back to the middle and closes, the pill shows, then the lid pops and the card rises.

**Reduced motion** (emulate `prefers-reduced-motion: reduce`)
17. Scrim first (200 ms), then the card (200 ms); focus on the title at about 400 ms. Loading pill at once, centred. Error card has no empty band at the top.

**Room tag (F5)**
18. The room tag shows the first name only (10 characters at most, with "…"), sits outward to the upper left of the box, and the box front stays fully visible at the start spot and the target spot. At the start spot it does not cover the candy mug on the table (check 390 × 664 with 11 placed).
