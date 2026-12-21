# F7: present reveal

Status: design for review, branch `design/f7-reveal`. This spec builds on the F3 style guide (`docs/design/style-guide.md`) and replaces its "Reveal card" row in section 10. Open `design/reveal-preview.html` to see every frame below. `design/reveal-preview.html#reveal` plays the live reveal at your phone's size (variants: `#reveal?data=worst`, `?data=short`, `?delay=3000`, `?fail=network`, `?fail=broken`, `?auto=0` to wait for a tap, `&tools=1` for an on-screen switcher).

Rebuild the preview with `node design/build-reveal-preview.mjs`. It reuses the F3 builder, so the room, HUD, bubble and card frame are the same code as `preview.html`. The page script inside it is a working reference for the sequence (Web Animations API, about 150 lines). The builder can port it directly.

## 1. What the player sees

1. All 12 items are placed. The room is fully lit, the counter says "All tidy!", and the "Tap to open" bubble sits above the present (F3 + F5, style guide section 13).
2. They tap the present or the bubble. The present flies to the middle of the screen, wiggles, and the lid pops off with a light burst and confetti. The reveal card rises out of the box.
3. The card shows a tag "For {name}", the title "Your present", an optional photo, the message, "With love, Florian", a primary button "Back to the room" and a quiet "Play again" text button.
4. "Back to the room" closes the card. The room is still lit, and the present under the tree is now drawn open (lid off, tissue and a little note sticking out). The bubble now says "See your present". Tapping the present or the bubble opens the card again, with a short animation.
5. "Play again" starts the level over (same as the HUD restart, no start card).

## 2. Data

The card needs one object per token (from F6, decrypted):

| Field | Type | Limit | Notes |
|---|---|---|---|
| `name` | string | 1 to 20 chars | Already needed for the start card and the F5 tag. Trim it. |
| `message` | string | 0 to **280 chars**, at most 4 line breaks | Plain text. Render with `textContent` (never `innerHTML`), CSS `white-space: pre-line`. Empty means hide the block. |
| `photo` | object, optional | see below | `{ src, width, height, alt? }`. `src` is a blob or data URL made after decryption. `width` / `height` are the natural pixels (or read them from the decoded image). |
| `from` | string, optional | 24 chars | Signature name. Default "Florian". |

Message limit: **280 characters** (was 160 in F3). Measured in the preview: 280 characters of Fredoka 17 / 24 is 8 lines (192 px) on a 342 px card and 9 lines (216 px) on the 312 px card of a 360 px screen. Without a photo it never scrolls on any of the four sizes. With a photo, the photo shrinks first and the message only scrolls on 390 × 664 (about one line). The admin page should count characters and refuse more than 280. Recommend 200 or fewer when there is a photo.

Photo: JPEG or WebP, long side at most 1200 px, at most about 250 KB before encryption. Any ratio works (section 4.3).

Data loading: start fetching and decrypting the present as soon as the level starts (F6), never on the tap. Decode the photo too (`await img.decode()`) before the lid pops, so the card never shows an empty frame. The sequence waits for that promise at the pop moment only (section 3).

## 3. Opening sequence

All times are from the tap. Tokens are in `design/tokens.css` (new F7 block). Total 2.8 s; the card is readable at about 2 s.

| # | Time (ms) | What | Motion |
|---|---|---|---|
| 1 | 0 to 90 | Tap feedback | Present in the room squashes to scale .94, `--dur-press`. Bubble scales to .8 and fades, 150 ms `--ease-out`. HUD fades out, `--dur-fade` (200). Name tag fades, 120 ms. All input is blocked until the card is shown. |
| 2 | 90 to 570 | Fly to the stage | An HTML copy of the present (`reveal/gift-final-body.svg` + `reveal/gift-final-lid.svg` stacked, 72 × 64 CSS px) starts exactly over the room present (same screen rect, use the room transform), then moves to the stage centre and scales to `--stage-scale` 2.25 (162 × 144 px), `--dur-reveal-fly` 480 ms `--ease-out`. The room present is hidden at 90 ms. The scrim with snow dots fades in over the same 480 ms. Stage centre: x = 50 % of the screen, y = safe-top + 42 % of the height between the safe areas. |
| 3 | 570 to 1170 | Wiggle | Body and lid together, around the box's bottom centre (item units 36, 62): rotate 0 → −7° → 7° → −5° → 4° → −2° → 0, with a light squash at the swings (scale 1.04 / .96), `--dur-wiggle` 600 ms `--ease-in-out`. |
| | 1170 | **Gate** | If the present data is not ready yet, go to the loading state (section 6). Otherwise pop now. Call the pop time P (1170 when nothing waits). |
| 4 | P to P + 420 | Lid pops | Lid flies up and left: translate(−26, −70) rotate(−28°) at 70 %, then (−34, −84) rotate(−34°) and fades out, `--dur-lid` 420 ms `--ease-out`. |
| | P to P + 1100 | Light burst | `reveal/burst-rays.svg` (560 × 560 px, centred on the box) scales .35 → 1.15 and fades in over the first 30 %, then glides up to the card's bow and settles at opacity .45 by the end. It keeps turning slowly (`--dur-rays-spin` 40 s per turn) behind the card for as long as the card is open. |
| | P to P + 1600 | Confetti | 36 pieces from the box opening (`reveal/confetti-square`, `-dot`, `-curl` and `ui/sparkle.svg`; 11 to 20 px; colours berry, gold, pine-light, frost, cream, berry-light, gold-light). Each piece bursts out over the first 22 % (angle −160° to −20°, 110 to 250 px), then falls 260 to 420 px further while turning and fades out, `--dur-confetti` 1600 ms, `--ease-in` for the fall. Stagger 0 to 90 ms. Confetti draws above the card and ignores pointer events. |
| | P + 260 to P + 560 | Box sinks | Box body moves down 30 px and fades, 300 ms `--ease-in`. |
| 5 | P + 300 to P + 820 | Card rises | The card starts at the box centre at scale .2, opacity 0; opacity 1 and scale .5 at 25 %; ends in its place at scale 1. `--dur-card-rise` 520 ms `--ease-spring`. |
| | P + 580 + n × 60 | Content | Photo, message, signature and the buttons fade in and rise 8 px, 200 ms each, `--dur-stagger` 60 ms apart. The tag and the title rise with the card. |
| | P + 700 | Bow | Card bow pops, scale 0 → 1, 280 ms `--ease-spring`. |
| 6 | P + 740 to P + 1640 | Tag swing | The "For {name}" tag swings in from −24° (8°, −6°, 2°, 0°), `--dur-tag-swing` 900 ms `--ease-out`, pivot on its eyelet. |
| | P + 1000 | Focus | Focus moves to the card title (`tabindex="-1"`, `focus({ preventScroll: true })`). |

Sound (if on): a soft rustle on the wiggle, a "pop" plus a short chime at P. Never needed to understand anything.

### Reduced motion

`prefers-reduced-motion: reduce`: no fly, wiggle, lid, confetti, card rise, tag swing or spinning rays. The HUD and bubble fade (200 ms), the scrim fades in (200 ms), then the rays (static, .45) and the card fade in together (200 ms). If the data is not ready, the loading pill shows on the scrim straight away (no present on the stage). The tokens in `tokens.css` already switch to these values.

## 4. Reveal card

### 4.1 Structure (top to bottom)

Frame as in F3: cream, 2 px ink border, radius `--r-xl` 28, `--shadow-card`, `card-bow.svg` 120 × 64 centred on the top edge (top −32 px).

| Part | Spec | Size (CSS px) |
|---|---|---|
| Card padding | 40 top (room for the bow), 24 sides, 8 bottom (the text button brings its own air) | |
| Name tag | "For {name}", tag component (style guide section 13), card size: 17 / 20 weight 600, padding 4 / 14 / 4 / 24, gold-light fill. Centred, 12 below | 32 tall, up to 244 wide for a 20-char name |
| Title | "Your present", display 32 / 36 weight 600, 16 below | 36 |
| Photo | Section 4.3. 16 below | 96 to 300 tall |
| Message | Body 17 / 24, ink, centred, `text-wrap: pretty`, `white-space: pre-line`. 12 below | 2 to 8 lines (48 to 216) |
| Signature | "With love, {from}", body 17 / 24 weight 500, pine-deep. 20 below | 24 |
| Primary button | "Back to the room", F3 primary (52 px, berry, ledge) | 56 incl. ledge |
| Text button | 4 below. "Play again" with a 20 px `icon-restart`, label 15 / 20 weight 600, ink-soft, no border or fill, 44 px tall, full width. Pressed: ink label, oat at 60 % behind it (pill). Focus: `--focus-ring` | 44 |

The F3 eyebrow ("You tidied it all. Here it is:") is dropped: the opening tells that story and the tag says who it is for. The fixed parts add up to 324 px plus the photo and the message.

### 4.2 Fit and overflow

- The card layer is F3's: padding `calc(safe-top + 16px + 32px) 24px calc(safe-bottom + 16px)`, card `width: 100%`, max 342, `max-height: 100%`, flex column, centred.
- Tag, title, signature and buttons are `flex: none`. They never shrink or scroll, so the buttons are always on screen.
- Photo slot: `flex: 0 1000 auto; min-height: 96px`. Message: `flex: 0 1 auto; min-height: 48px; overflow-y: auto; overscroll-behavior: contain`. The very large shrink factor makes the photo give up its height first. Only once it is at 96 px does the message start to scroll. Do not use a shrink factor under 1 on the message: flexbox then only takes that fraction of the overflow away and the card overflows.
- When the message scrolls, add `is-scrollable`: a 28 px fade at the bottom (`mask-image: linear-gradient(#000 calc(100% - 28px), transparent)`). Remove the fade (`is-end`) once it is scrolled to the end. The message gets `tabindex="0"` so keyboards can scroll it.
- Use `container-type: inline-size` on the card so the photo slot can use `100cqw`.

Measured in the preview (card height / photo frame / message, CSS px):

| Screen | Photo + 280 chars + 20-char name | No photo, 280 chars | Portrait photo, short message |
|---|---|---|---|
| 360 × 740 | 676 / 109 × 143 / 216, no scroll | 520 / none / 216 | 649 / 218 × 287 / 48 |
| 390 × 844 (47 / 34) | 780 / 208 × 273 / 192 | 496 / none / 192 | 668 / 233 × 306 / 48 |
| 430 × 932 (59 / 34) | 812 / 233 × 306 / 192 | 496 / none / 192 | 668 / 233 × 306 / 48 |
| 390 × 664 | 600 (max) / 74 × 98 (min) / 184, **scrolls about 1 line** | 496 / none / 192 | 600 / 180 × 236 / 48 |

### 4.3 Photo

- Frame ratio = the photo's natural ratio clamped to **3 : 4 … 4 : 3** (`--ratio`, set inline from `width / height`).
- The photo is **contained** in that frame (`object-fit: contain`), never cropped. A tall phone photo (9 : 16) gets a frost-light strip on each side. A wide one (16 : 9) gets strips above and below. Inside 3:4 to 4:3 it fills the frame exactly.
- Slot height: `min(38dvh, 100cqw / var(--ratio), 300px)`, then flex-shrunk as above. The frame inside is `height: 100%; aspect-ratio: var(--ratio); max-width: 100%`, centred.
- Frame look: 2 px ink border, radius `--r-lg` 20, frost-light background, `box-shadow: 0 3px 0 rgba(59,42,47,.14)`, rotated −1.5° (a photo laid on the card).
- `alt` = `photo.alt` or "Photo of your present".

### 4.4 Long names and messages

- Names up to 20 characters fit the tag on one line on a 360 px screen (244 px of 260). If a longer name ever slips through, the tag wraps (`overflow-wrap: anywhere`).
- The title is fixed text, so the name never changes the layout below the tag.

## 5. Actions and states

| Action | Result |
|---|---|
| **Back to the room** (primary) | Card fades and drops 16 px; scrim, rays, confetti fade. 200 ms `--ease-in`. Then: HUD fades in, the room present shows `items/gift-final-open.svg`, its name tag swings once, the bubble pops in with "See your present". Focus goes to the bubble. |
| Tap on the scrim outside the card, or Escape | Same as "Back to the room". |
| **Play again** (text button) | Close as above, then the F3 restart: items glide back to their starts (360 ms), the present closes and relocks, `--progress` fades to 0, the toast "Put everything back where it belongs" shows. No confirm (it can't lose anything: the present stays loaded and the reveal works again). No start card. |
| Tap the open present or "See your present" | Reopen: scrim fades in (200 ms), rays fade to .45, card rises 24 px and fades in (`--dur-card` 420 ms `--ease-out`), bow pops 100 ms later. No fly, no confetti. |
| HUD restart (two taps) after closing | As F3. The present closes again. |

Why the hierarchy: after the reveal, most people want to look at the room or come back to the card. Replaying is rare. So "Back to the room" is the one primary button, and "Play again" is a quiet text button under it. That is also lighter than F3's second full-width button and saves 12 px of height.

## 6. Loading state

Only when the data is not ready at the pop moment (it normally is, because loading starts with the level).

- The present stays on the stage (2.25 ×, closed) and does a small "waiting" wiggle: ±3°, then still, loop every `--dur-wait-wiggle` 1200 ms.
- After `--reveal-wait-label` (600 ms) of extra waiting, a pill fades in 28 px under the present: toast style (cream, `--shadow-chip`, label 15 / 20 weight 500), text "Unwrapping your present…" and three 5 px gold-deep dots bouncing in turn. `role="status"`.
- After 5 s the text changes to "Almost there…".
- When the data arrives: stop the loop and pop straight away (the timeline from P continues).
- After `--reveal-timeout` (10 s), show the error state ("could not load").

## 7. Error state

The present slides up and shrinks to 1.6 × (420 ms `--ease-out`), the lid jumps ajar (translate 4, −7, rotate −9°, 280 ms spring) and it sits half behind the top edge of an error card. Same card frame without the bow: padding 60 / 24 / 8, title (26 / 30) + body + actions, `role="alertdialog"`, focus on the title.

| Case | When | Title | Body | Actions |
|---|---|---|---|---|
| Could not load | fetch failed, timed out, HTTP error | The ribbon is stuck | Your present didn't open just now. Check your internet and try again. | Primary "Try again" (re-runs the load; on success the lid pops from the stage and the sequence continues from P), text button "Back to the room" |
| Could not decrypt | AES-GCM failed, bad JSON, missing fields | The bow got tangled | Please let Florian know, so it can be fixed. Sorry about that! | Primary "Back to the room" only (retrying won't help) |

After "Back to the room" from an error, the room keeps the closed present and the bubble "Tap to open", so they can try again later.

## 8. Copy

| Key | English | Dutch |
|---|---|---|
| tag | For {name} | Voor {name} |
| title | Your present | Jouw cadeau |
| signature | With love, {from} | Liefs, {from} |
| primary | Back to the room | Terug naar de kamer |
| replay | Play again | Opnieuw spelen |
| loading | Unwrapping your present… | Je cadeau wordt uitgepakt… |
| loading, after 5 s | Almost there… | Bijna klaar… |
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

- The reveal is a `role="dialog"` with `aria-modal="true"` and `aria-labelledby` the title. The room and HUD behind it get `inert` while it is open. Escape closes it. Focus moves to the title when it is ready, and back to the bubble on close.
- The message keeps body size (17 px) and ink on cream (12.8 : 1). Tag: ink on gold-light 9.6 : 1. Text button: ink-soft on cream 6.4 : 1.
- The scrolling message is focusable (`tabindex="0"`) and shows the focus ring.
- The loading pill is `role="status"`. The error card is `role="alertdialog"` with `aria-describedby` on the body.
- Confetti, rays, stage present and the room tag are `aria-hidden` and ignore pointer events.
- Reduced motion as in section 3.

## 10. Builder notes

Suggested DOM (one overlay inside the game root, above the HUD):

```html
<div class="reveal" role="dialog" aria-modal="true" aria-labelledby="reveal-title" hidden>
  <div class="scrim scrim-snow"></div>
  <div class="reveal-rays" aria-hidden="true"><!-- burst-rays.svg inline (has one gradient id) --></div>
  <div class="stage-gift" aria-hidden="true"><svg class="stage-body">…</svg><svg class="stage-lid">…</svg></div>
  <p class="reveal-status" role="status"><span>Unwrapping your present…</span><i></i><i></i><i></i></p>
  <div class="card-layer reveal-layer">
    <section class="card reveal-card">
      <svg class="card-bow">…</svg>
      <p class="reveal-tag"><span class="name-tag name-tag--card"><span class="name-tag-body"><span class="name-tag-text">For Anna</span></span></span></p>
      <h1 id="reveal-title" class="card-title display" tabindex="-1">Your present</h1>
      <div class="photo-slot" style="--ratio:.75"><figure class="photo-frame"><img alt="…"></figure></div>
      <div class="message" tabindex="0"></div>
      <p class="signature">With love, Florian</p>
      <div class="reveal-actions">
        <button class="btn btn-primary" type="button">Back to the room</button>
        <button class="btn-text" type="button"><svg>restart</svg><span>Play again</span></button>
      </div>
    </section>
  </div>
  <div class="card-layer error-layer">…error card…</div>
  <div class="confetti" aria-hidden="true"></div>
</div>
```

- Copy the CSS for `.name-tag*`, `.reveal*`, `.photo-*`, `.message`, `.btn-text`, `.stage-gift`, `.confetti`, `.error-*` from the `css` string in `design/build-reveal-preview.mjs`. The F3 classes (`.card`, `.btn`, `.scrim-snow`, `.card-layer`) are unchanged.
- In the preview, `buildSequence()` / `play()` in the page script is the reference timeline (WAAPI with `fill: 'both'`; the keyframe frames on the page are the same timeline paused at a given time). Port it as is or rebuild it with the timings in section 3.
- Stage present: use the two `reveal/` SVGs stacked in a 72 × 64 box with `transform-origin: center`. Start it at the room present's screen rect (room transform), never at a hard-coded position.
- Confetti pieces use `fill="currentColor"`: inline them and set `color` per piece (as `<img>` they would come out black).
- Room present after the reveal: swap the art to `items/gift-final-open.svg` (same 72 × 64 box, same target spot). It stays placed and is not draggable. Its hit box (≥ 44 px) reopens the card.
- The bubble is clamped 8 px inside the screen edge (its tail stays on the anchor). On 360 px wide screens "See your present" would touch the edge otherwise.
- Keep the decrypted present in memory for the session, so reopen and replay never fetch again.
- Message: set with `textContent`. Collapse more than 4 line breaks. Never truncate: the admin limit (280) is what keeps it in bounds.
