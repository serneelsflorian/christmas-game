# Card (F2): printable christmas card with QR code

Status: review round 1 applied, branch `design/f2-card`. Style follows `docs/design/style-guide.md` (F3): hand-drawn flat SVG, ink outlines, light from the top-left, F3 palette, Fredoka. Original art only.

Files:

| Path | What |
|---|---|
| Admin **Print cards** (`/admin/cards`, `server/cards.ts`) | **The print route for the real cards.** Same page, art and CSS as `sheet.html`, filled on the server from the admin's recipients (see section 7) |
| `design/card/sheet.html` | The designer's print page: self-contained A4 page, 4 cards per sheet + cut marks. Draws the QR codes in the browser, applies the name rule, shows warnings on screen. Uses `recipients.local.js` or built-in samples |
| `design/card/recipients.local.js` | **Not in git (gitignored).** The recipient list: real names and token URLs. The only file to edit. See section 7 |
| `design/card/card.svg` | One card, 96 × 137.5 mm, `viewBox="0 0 96 137.5"` (1 unit = 1 mm). Visual reference only (sample name, blank QR box); not a fill template |
| `design/card/qr.js` | Vendored, unmodified `qrcode-generator@2.0.4` (Kazuhiko Arase, MIT, licence header kept). Browser global `qrcode` |
| `design/tools/gen-card.mjs` | Generates `sheet.html`, `card.svg` and `server/cardTemplate.generated.ts` (one art source for all three). Edit this, then `node design/tools/gen-card.mjs` (no dependencies) and commit all outputs |

## 1. Size and sheet

- Card: **96 × 137.5 mm**, portrait, flat, single-sided, all four sides cut. Fits a **C6 envelope** (114 × 162 mm). The front carries art, name, message, QR code, instruction and signature.
- Sheet: **4 cards on A4 portrait** (210 × 297 mm). Home printers cannot print about 3 to 6 mm from each paper edge; the layout assumes **6 mm** on every side, so every cut line and every mark is at least 6 mm in.
  - Columns: 6.5 waste | card 96 | **5 mm gutter** | card 96 | 6.5 waste (= 210).
  - Rows: 11 waste | card 137.5 | card 137.5 | 11 waste (= 297). The two rows touch at y = 148.5.
- Why 96 mm and not 100: 210 − 2 × 6 (unprintable) − 5 (gutter that holds the marks for the horizontal cuts) = 193, so two cards are at most 96.5 mm wide.

```
x:  0  6.5           102.5 107.5          203.5 210
y:0 ┌───────────────────────────────────────────┐
    │   ╷             ╷     ╷              ╷    │  marks y 6.5 to 10.5 (vertical cuts)
 11 │  ┌──────────────┐ ─── ┌──────────────┐    │  ─── = mark in the gutter (horizontal cut)
    │  │   card 1     │     │   card 2     │    │
    │  │  96 × 137.5  │ gut │              │    │
148.5  ├──────────────┤ ─── ├──────────────┤    │  rows touch: one shared cut
    │  │   card 3     │ ter │   card 4     │    │
    │  │              │     │              │    │
286 │  └──────────────┘ ─── └──────────────┘    │
    │   ╵             ╵     ╵              ╵    │  marks y 286.5 to 290.5
297 └───────────────────────────────────────────┘
```

| Card | Top-left on the sheet (mm) |
|---|---|
| 1 | 6.5, 11 |
| 2 | 107.5, 11 |
| 3 | 6.5, 148.5 |
| 4 | 107.5, 148.5 |

- Cut marks: light grey **#B8ADA8, 0.2 mm, 4 mm long**, 11 in total, **only in waste, never on a card**:
  - Vertical cuts x = 6.5, 102.5, 107.5, 203.5: one mark in the top waste (y 6.5 to 10.5) and one in the bottom waste (y 286.5 to 290.5), each 0.5 mm clear of the card corner.
  - Horizontal cuts y = 11, 148.5, 286: one mark each in the centre gutter (x 103 to 107, 0.5 mm clear of both cards).
- Each card has an even **4 mm white border** (cut edge to the outside of the frame line, measured 3.75 to 3.8 mm in the 300 dpi raster because of the half stroke). Cut tolerance **± 0.5 mm**: the border then stays between 3.5 and 4.5 mm. All content keeps ≥ 4 mm from the frame line.
- The last cut of each card can never have a mark (the mark would have to sit on the card), so the 4 gutter cuts are made by size with the trimmer's ruler or stop. See section 9.

## 2. Card layout (mm, card coordinates, origin top-left of the trimmed card)

```
   0 ┌──────────────── 96 ─────────────────┐
     │  4 mm white border                  │
   4 │ ╭────────── frame 88 × 129.5 ─────╮ │  frame: x 4, y 4, r 4.5, 0.5 mm ink outline
     │ │  ART ZONE 88 × 45.4 (room)      │ │  y 4 to 49.4, clipped to the frame's top corners
49.4 │ ├─────────────────────────────────┤ │  0.47 mm ink line
59.6 │ │          For Anna               │ │  name baseline at 24 pt, centred, max width 79
66.0 │ │ The party is over and the room… │ │  message baseline
70.0 │ │      ╭───────────────────╮      │ │  QR outline (1.25 mm outside the quiet zone)
71.3 │ │  ✦   │  QR box 43.2 sq   │      │ │  QR box x 26.4 to 69.6, y 71.28 to 114.48
     │ │      ╰───────────────────╯   ✦  │ │  sparkles outside the outline only
121.9│ │ Scan me to tidy up and find …!  │ │  instruction baseline
128.2│ │   Merry Christmas, Florian      │ │  signature baseline
133.5│ ╰─────────────────────────────────╯ │
137.5└─────────────────────────────────────┘
```

| Element | Position / size (mm) | Style |
|---|---|---|
| Frame | x 4, y 4, 88 × 129.5, radius 4.5 | white fill, ink outline 0.5 |
| Art zone | x 4, y 4, 88 × 45.4 (drawn in 372 × 192 units, 1 unit = 0.2366 mm) | see section 3 |
| Name | centred on x 48, baseline 59.6 at 24 pt (moves up when it shrinks, section 5), max width 79 | "For " Fredoka 500 ink-soft + name Fredoka 600 ink, 24 pt |
| Message | centred, baseline 66.0 | Fredoka 400, 10 pt, ink-soft |
| QR outline | x 25.15, y 70.03, 45.7 × 45.7, radius 3 (outer edge of the stroke: 46.15) | white fill, ink 0.45 |
| QR box | x 26.4, y 71.28, **43.2 × 43.2** (code + 4-module quiet zone) | pure #FFF background, #000 modules |
| Sparkles | left of the outline (5.2 and 3.2 mm) and bottom-right (4.4 mm) | F3 `sparkle.svg` shape |
| Instruction | centred, baseline 121.9 | Fredoka 600, 11.5 pt, ink |
| Signature | centred, baseline 128.15 | Fredoka 500, 10.5 pt, pine-deep |

Measured vertical rhythm (ink, 300 dpi raster of the sample sheet, card 1): art line bottom 49.8 → name top 53.9 (**4.1**) → name baseline 59.9 → message top 63.5 (3.6; 2.9 below a descender, e.g. "Charlotte Vandenberg") → message bottom 66.8 → QR outline 69.9 (3.0) → outline bottom 116.1 → instruction 119.0 (2.9) → 122.9 → signature 125.6 (2.7) → signature bottom 129.1 → inner edge of the frame line 133.25 (**4.15**). Top and bottom air are balanced.

### Typography (pt, printed)

| Style | Size | Weight | Colour |
|---|---|---|---|
| Name | 24 pt (shrinks, see section 5) | 600 (the word "For" 500) | ink #3B2A2F ("For" ink-soft #6B565A) |
| Message | 10 pt | 400 | ink-soft #6B565A |
| Instruction (the call to action) | 11.5 pt | 600 | ink #3B2A2F |
| Signature | 10.5 pt | 500 | pine-deep #215C44 |

Nothing under 10 pt. In SVG the sizes are in mm (1 pt = 0.3528 mm): 8.47, 3.53, 4.06, 3.70. Measured widths with Fredoka: message 64.5, instruction 75.0, signature 41.4 (limit 79).

Fonts load from Google Fonts with `display=block` on purpose (not `swap` as in the style guide): the name rule measures text once the font is there, so the page must never measure the fallback font.

## 3. Art

A small view of the game's living room the morning after the party, built from the F3 art: wallpaper (oat / oat-deep stripes), the top wall band with the garland, bows and bulbs, the wreath, the snowy-dawn window, the room's tree at half size with its planter, the big present (`gift-final`) under it with two sparkles, and some of the mess still lying on the floor and rug (`bauble-red`, `mug-cocoa`, `book-red`, `bauble-gold`). Same rules as F3: ink outlines (room about 0.47 mm, items about 0.5 mm; the art is scaled to the 88 mm frame), round joins, flat fills, item shade + highlight, no gradients.

Print-friendly: the only larger fills are light (oat wall, rug) and one 10 mm floor strip; everything below the art is white paper.

## 4. Colours (tokens from `design/tokens.css`)

`--c-ink` outlines and text, `--c-ink-soft` "For" and message, `--c-pine-deep` signature, `--c-gold-light` / `--c-gold-deep` sparkles, plus the F3 room and item colours in the art. The QR code alone uses **#000000 on #FFFFFF** (not ink, not cream) for maximum scanner contrast.

## 5. Name rule

- Names up to **20 characters** (count characters, not bytes; accents fine: "Mémé Ghislaine").
- One line, "For {name}", 24 pt. If it is wider than **79 mm**, shrink the font size proportionally to fit, never below **14 pt**. If it is still too wide at 14 pt (only possible with very wide letters), squeeze to 79 mm with `textLength="79" lengthAdjust="spacingAndGlyphs"`.
- **Optical centring:** when the name shrinks, its baseline moves up by half of the lost cap height: `y = 59.6 − (24 − pt) × 0.3528 × 0.673 / 2` mm (Fredoka cap height 0.673 em). The message does not move, so the name stays centred between the art line and the message, and the gap under a descender only grows (2.9 mm at 24 pt, more when smaller).
- Measured with Fredoka: "Charlotte Vandenberg" (20) → 19.3 pt, baseline 59.05; "Gijs Pjotr Jongejan" → 21.9 pt; "Mémé Ghislaine" and "Lotte & Bram" stay at 24 pt; 20 × "W" → 14 pt, squeezed.
- Over 20 characters: the card still renders, but `sheet.html` shows a red **"Do not print yet"** box on screen naming the card and the name (e.g. "Marie-Josée Vanderpypen", 23 → 16.6 pt). Shorten the name in `recipients.local.js`.
- `sheet.html` implements this in `fitName()`; it waits for `document.fonts.ready` before measuring.

## 6. QR rules

| Rule | Value |
|---|---|
| Content | the full URL `https://christmas-card.scaffoldes.be/play/#<token>` (65 characters) or `https://steven-card.scaffoldes.be/play/#<token>` (62 characters), token 22 chars base64url. Byte mode |
| Error correction | **M** |
| Version | auto. 65 characters → **version 5, 37 × 37 modules**; 62 characters fits version 4 (v4-M holds 62 bytes) |
| Size | QR box 43.2 mm incl. quiet zone = 45 modules of **0.96 mm**: **code 35.5 mm** (≥ 35 mm), quiet zone 3.84 mm (4 modules) each side |
| Colours | modules #000, background #FFF |
| Quiet zone | 4 modules, pure white, nothing drawn in it. The ink outline sits 1.25 mm outside the box; sparkles sit outside the outline |
| Rendering | all dark modules as **one SVG `<path>`** (horizontal runs merged), `shape-rendering="crispEdges"`, vector to the printer |
| Never | over art, tint or texture; recoloured; rounded or "designed" modules; a logo in the middle |

## 7. How the cards are filled

**For the real cards use the admin:** log in at `/admin` (private name only), add the recipients, click **Print cards**. The server renders this exact design (art, CSS, cut marks and sizes from `server/cardTemplate.generated.ts`, generated by `gen-card.mjs`) with each recipient's escaped name and a QR code made with the `qrcode` package: byte mode, ECC M, version 5 forced, one `<path>`, 4-module quiet zone, box 43.2 mm. The name rule of section 5 runs on the server, measured with the Fredoka files the page uses (`@fontsource/fredoka`, served under `/admin/fonts/`, `font-display: block`; widths agree with Chrome's `getComputedTextLength` to within about 0.1 mm, so names are fitted to 78.8 mm, a 0.2 mm safety margin under the 79 mm limit; a squeezed name is set to exactly 79 mm with `textLength`). The page has no script and loads nothing from outside the admin; warnings are in the admin list and in the red box (screen only). "Download cards (HTML)" and `cards.html` in the data folder are the same page with the fonts embedded.

The admin's QR codes may draw differently from `qr.js` (another library may pick another mask pattern); both are valid version 5-M codes of the same URL.

The rest of this section is the designer's route, for trying the design without the server.

`design/card/sheet.html` is the designer's route. Do not edit `sheet.html` itself (it is generated and committed); put the recipients in a local file next to it:

1. Create `design/card/recipients.local.js` (it is in `.gitignore`):

   ```js
   window.SENDER_LINE = 'Merry Christmas, Florian';   // optional
   window.RECIPIENTS = [
     { name: 'Anna', url: 'https://christmas-card.scaffoldes.be/play/#<22-char token>' },
     // ... one entry per card (F1 output); optional per-card `signature`
   ];
   ```

2. Open `sheet.html` in Chrome. It loads `qr.js` and `recipients.local.js` from the same folder, makes one A4 sheet per 4 recipients, draws the QR codes, applies the name rule and adds the cut marks.
3. If `recipients.local.js` is missing, the page shows the built-in **sample** cards (fake tokens) and a red "Do not print yet" box says so.

**This file holds every recipient's name and secret link: it must never be committed, pushed, uploaded or deployed.** Anyone with a token URL can open that person's present. Keep it on the computer that prints, delete it after printing if you like. `design/` is not part of the Vite build (the app is built from `index.html` and `src/`; there is no `public/` folder), so `design/card/` never reaches `dist/` or the live site.

The page needs the internet once for the Fredoka font. If the font does not load, the red box says "do not print" (names would be sized in the wrong font).

## 8. Copy

English is the default on the card.

| Slot | English (default) | Dutch (Flemish) option |
|---|---|---|
| Name prefix | For | Voor |
| Message | The party is over and the room is a mess. | Het feest is voorbij en de kamer is een rommeltje. |
| Instruction | Scan me to tidy up and find your present! | Scan me, ruim op en vind je cadeau! |
| Signature | Merry Christmas, Florian | Zalig kerstfeest, Florian (Netherlands Dutch: Vrolijk kerstfeest) |

Punctuation: the message is a statement and ends with a full stop; the instruction is the call to action and ends with the card's one "!" (style guide: at most one per card). The Dutch strings fit the same layout at the same sizes (measured: message 77.5 mm at 10 pt, instruction 64.5 mm at 11.5 pt / 600, signature 39.7 mm; limit 79 mm).

## 9. Printing instructions (for Florian)

1. Paper: **white matte card, 250 to 300 gsm**, A4. Check your printer's maximum paper weight first (many inkjets take up to 250 to 300 gsm through the rear / manual feed; many lasers stop at 160 to 220 gsm). Matte, not glossy: gloss reflects and makes QR codes harder to scan.
2. In **Chrome**, open the admin (`/admin` on the private name), log in and click **Print cards** (or open the downloaded `cards.html`, which works offline). **If a red "Do not print yet" box shows, fix that first** (shorten the name: remove and re-add the recipient, only before anything is printed). Designer route instead: fill in `design/card/recipients.local.js` and open `design/card/sheet.html` (section 7; it needs the internet once for the font).
3. Print (Cmd + P), "More settings":
   - Paper size: **plain A4**, portrait. **Not** "A4 (borderless)" and no "expansion" / "enlarge" option in the printer driver: borderless enlarges the page by 2 to 3 %, so the cards and QR codes come out too big and the cuts miss the marks.
   - **Scale: 100 % / Default** ("actual size"). Never "fit to page" or "shrink to fit". If you print a saved PDF from Preview, set **Scale 100 %**, not "Scale to Fit" (Preview's default).
   - **Margins: None** (the page sets its own layout; if your driver then offers borderless, say no and keep plain A4).
   - **Background graphics: on.**
   - Colour: on, quality "high" or "best". Paper type in the printer dialog: "matte" / "card stock" / "heavy paper".
   Only Chrome was tested (section 10).
4. **Test print one sheet on plain paper first** and check:
   - All **four frame outlines are complete** (no side or corner clipped), top row and bottom row.
   - All **11 grey marks** are visible: 4 at the top, 4 at the bottom, 3 in the middle gap between the columns.
   - Measure the **QR outline** (outside edge to outside edge of the dark rounded square) on **a top card and a bottom card**: both must be **46.1 mm (± 0.5)**. Bigger means borderless or expansion is on; smaller means "fit to page".
   - Scan each code with an iPhone camera and an Android camera (feature F2 done-when).
5. Cut with a **paper trimmer** (a knife and ruler works but is less even). Tolerance **± 0.5 mm** per cut. 9 cuts:
   1. **Left**: line the blade up with the two marks at x = 6.5 (top and bottom), cut off the left strip.
   2. **Right**: the same with the two marks at the right edge.
   3. **Top**: put a cut side edge against the trimmer's fence, line the blade up with the mark in the middle gap at the top of the cards, cut.
   4. **Bottom**: the same with the mark at the bottom of the cards.
   5. **Middle**: the same with the mark halfway down; the sheet falls into a top strip and a bottom strip (the rows touch, so this one cut separates them).
   6. to 9. **The gap between the columns** (2 cuts per strip): these cannot have marks (a mark there would sit on a card). Set the trimmer's ruler or stop to **96 mm**, put a strip's outer (cut) edge against it and cut; turn the strip round and do the other card. The 5 mm gap strip falls out.
   Check each card: the white border is the same on all four sides (4 mm, ± 0.5) and the card is 96 × 137.5 mm.
6. Let inkjet prints dry a few minutes before stacking.

## 10. Checks done on the sample sheet

- Rendered with Playwright (Chromium) to screen and to an A4 PDF (1 page, 595 × 842 pt), Fredoka embedded (subset).
- PDF rasterised at 300 dpi: all 4 codes decode with jsQR to exactly their input URL (christmas-card links: 65 characters, version 5).
- Measured in the 300 dpi raster: QR code (dark modules) 419 px = **35.5 mm**; QR outline outer edge 46.06 to 46.14 mm on all 4 cards; quiet zone: no non-white pixels.
- Outside the 4 card rectangles the only ink is the 11 marks (the darkest pixel there is the mark grey, average 175 of 255): marks end 0.5 mm before each card corner (top y 6.52 to 10.50, bottom 286.66 to 290.65) and the gutter marks run x 103.1 to 107.1. No mark is on a card.
- Frame outer edge 3.75 to 3.8 mm from every card edge on all 4 cards; signature to frame line 4.15 mm; art line to name 4.1 mm.
- Edge cases (local recipients file, not committed): 20 × "W" → 14 pt squeezed; "Gijs Pjotr Jongejan" → 21.9 pt; "Marie-Josée Vanderpypen" (23) → rendered at 16.6 pt with the red warning; "Jo" → 24 pt. Fonts blocked → red warning shown, hidden in the PDF.
- Safari is not tested.
