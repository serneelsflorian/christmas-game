# Card (F2): printable christmas card with QR code

Status: design ready for build, branch `design/f2-card`. Style follows `docs/design/style-guide.md` (F3): hand-drawn flat SVG, ink outlines, light from the top-left, F3 palette, Fredoka. Original art only.

Files:

| Path | What |
|---|---|
| `design/card/card.svg` | One card, 105 × 148 mm, `viewBox="0 0 105 148"` (1 unit = 1 mm). Template with slots `#name`, `#name-value`, `#message`, `#qr`, `#instruction`, `#signature` |
| `design/card/sheet.html` | Self-contained A4 print page: 4 cards + crop marks, QR codes drawn in the browser from an inline `RECIPIENTS` array |
| `design/card/qr.js` | Vendored, unmodified `qrcode-generator@2.0.4` (Kazuhiko Arase, MIT, licence header kept). Browser global `qrcode` |
| `design/tools/gen-card.mjs` | Generates `card.svg` and `sheet.html` (one art source for both). Edit this, then `node design/tools/gen-card.mjs` (no dependencies) |

## 1. Size and sheet

- Card: **A6 portrait, 105 × 148 mm**, flat, single-sided. The front carries art, name, message, QR code, instruction and signature.
- Sheet: **4-up on A4 portrait** (210 × 297 mm). The cards butt against each other, so there are only two cuts: one vertical at x = 105 mm, one horizontal at y = 148.5 mm. The 1 mm of A4 left over is split 0.5 mm top and bottom.

| Card | Top-left on the sheet (mm) |
|---|---|
| 1 | 0, 0.5 |
| 2 | 105, 0.5 |
| 3 | 0, 148.5 |
| 4 | 105, 148.5 |

- Crop marks: 0.2 mm lines in ink #3B2A2F, 5 mm long. Vertical cut: at x = 105 from the top paper edge down to y = 5.5, and from y = 291.5 to the bottom edge. Horizontal cut: at y = 148.5 from each side edge 5 mm inwards. Centre cross at (105, 148.5), ±5 mm. The marks sit in the white border, never in the frame.
- No bleed. The outer card edges are the paper edges, where home printers cannot print (about 3 to 5 mm). So every card has a **6 mm white border** and its art sits in a rounded frame; the white edge reads as a deliberate photo-print border.
- Safe area: nothing important closer than **3 mm** to a trim line (cut tolerance). In practice all content is inside the frame, 6 mm from every edge; the frame's own content keeps ≥ 4 mm from the frame line.

## 2. Card layout (mm, card coordinates, origin top-left)

```
 0 ┌──────────────── 105 ────────────────┐
   │  6 mm white border                  │
 6 │ ╭─────────── frame 93 × 136 ──────╮ │  frame: x 6, y 6, r 5, 0.5 mm ink outline
   │ │  ART ZONE 93 × 48 (room scene)  │ │  y 6 to 54, clipped to the frame's top corners
54 │ ├─────────────────────────────────┤ │  0.5 mm ink line
65.5│ │          For Anna               │ │  name baseline, centred, max width 81
71.6│ │ The party is over and the room… │ │  message baseline
75.7│ │      ╭───────────────────╮      │ │  QR outline (1.4 mm outside the quiet zone)
77 │ │  ✦   │  QR box 45.1 sq   │      │ │  QR box x 29.95 to 75.05, y 77 to 122.1
   │ │      ╰───────────────────╯   ✦  │ │  sparkles outside the outline only
130.2│ │ Scan me to tidy up and find …  │ │  instruction baseline
137.4│ │   Merry Christmas, Florian     │ │  signature baseline
142│ ╰─────────────────────────────────╯ │
148└─────────────────────────────────────┘
```

| Element | Position / size (mm) | Style |
|---|---|---|
| Frame | x 6, y 6, 93 × 136, radius 5 | white fill, ink outline 0.5 |
| Art zone | x 6, y 6, 93 × 48 (drawn in units of 0.25 mm: 372 × 192) | see section 3 |
| Name | centred on x 52.5, baseline 65.5, max width 81 | "For " Fredoka 500 ink-soft + name Fredoka 600 ink, 24 pt |
| Message | centred, baseline 71.6 | Fredoka 400, 10 pt, ink-soft |
| QR outline | x 28.55, y 75.6, 47.9 × 47.9, radius 3 | white fill, ink 0.45 |
| QR box | x 29.95, y 77, **45.1 × 45.1** (code + 4-module quiet zone) | pure #FFF background, #000 modules |
| Sparkles | left of the outline (5.2 and 3.2 mm) and bottom-right (4.4 mm) | F3 `sparkle.svg` shape |
| Instruction | centred, baseline 130.2 | Fredoka 500, 10.5 pt, ink |
| Signature | centred, baseline 137.4 | Fredoka 500, 11 pt, pine-deep |

### Typography (pt, printed)

| Style | Size | Weight | Colour |
|---|---|---|---|
| Name | 24 pt (shrinks, see section 5) | 600 (the word "For" 500) | ink #3B2A2F ("For" ink-soft #6B565A) |
| Message | 10 pt | 400 | ink-soft #6B565A |
| Instruction | 10.5 pt | 500 | ink #3B2A2F |
| Signature | 11 pt | 500 | pine-deep #215C44 |

Nothing under 10 pt. In SVG the sizes are in mm (1 pt = 0.3528 mm): 8.47, 3.53, 3.70, 3.88.

## 3. Art

A small view of the game's living room the morning after the party, built from the F3 art: wallpaper (oat / oat-deep stripes), the top wall band with the garland, bows and bulbs, the wreath, the snowy-dawn window, the room's tree at half size with its planter, the big present (`gift-final`) under it with two sparkles, and some of the mess still lying on the floor and rug (`bauble-red`, `mug-cocoa`, `book-red`, `bauble-gold`). Same rules as F3: ink outlines (room 0.5 mm, items about 0.55 mm), round joins, flat fills, item shade + highlight, no gradients.

Print-friendly: the only larger fills are light (oat wall, rug) and one 10 mm floor strip; everything below the art is white paper.

## 4. Colours (tokens from `design/tokens.css`)

`--c-ink` outlines and text, `--c-ink-soft` "For" and message, `--c-pine-deep` signature, `--c-gold-light` / `--c-gold-deep` sparkles, plus the F3 room and item colours in the art. The QR code alone uses **#000000 on #FFFFFF** (not ink, not cream) for maximum scanner contrast.

## 5. Name rule

- Names up to **20 characters** (count characters, not bytes; accents fine: "Mémé Ghislaine").
- One line, "For {name}", 24 pt. If it is wider than **81 mm**, shrink the font size proportionally to fit, never below **14 pt**. If it is still too wide at 14 pt (only possible with very wide letters), squeeze to 81 mm with `textLength="81" lengthAdjust="spacingAndGlyphs"`.
- Measured result with Fredoka: "Charlotte Vandenberg" (20) → 19.8 pt; "Mémé Ghislaine" and "Lotte & Bram" stay at 24 pt.
- Over 20 characters: the generator should reject it (sheet.html logs a console warning).
- `sheet.html` implements this in `fitName()`; it waits for `document.fonts.ready` before measuring.

## 6. QR rules

| Rule | Value |
|---|---|
| Content | the full URL `https://nestchristmas.scaffoldes.be/#<token>`, token 22 chars base64url. Byte mode |
| Error correction | **M** |
| Version | auto. 57-character URL → **version 4, 33 × 33 modules** |
| Size | QR box 45.1 mm incl. quiet zone. With v4: module 1.1 mm, **code 36.3 mm**, quiet zone 4.4 mm (4 modules) each side. If a longer URL ever gives v5 (37 modules), the box stays 45.1 mm and the code is 37.1 mm, still ≥ 35 mm |
| Colours | modules #000, background #FFF |
| Quiet zone | 4 modules, pure white, nothing drawn in it. The ink outline sits 1.4 mm outside the box; sparkles sit outside the outline |
| Rendering | all dark modules as **one SVG `<path>`** (horizontal runs merged), `shape-rendering="crispEdges"`, vector to the printer |
| Never | over art, tint or texture; recoloured; rounded or "designed" modules; a logo in the middle |

## 7. How the builder fills the template

Option A (recommended): use `design/card/sheet.html` directly. Replace the `RECIPIENTS` array with the F1 output (`{ name, url }`, optional `signature`) and `SENDER_LINE` if the sender changes. It makes one A4 sheet per 4 recipients, draws QR codes with `qr.js`, applies the name rule and adds crop marks. `qr.js` must sit next to it. The page needs network once for the Fredoka font (Google Fonts); without it, the fallback rounded system font is used.

Option B: fill `design/card/card.svg` per recipient (e.g. in the F1 Node script):

1. `#name-value` (a `<tspan>` inside `<text id="name">`): set the text to the name. Apply the name rule to `#name` (font-size in mm).
2. `#signature`: set the text, default `Merry Christmas, Florian`.
3. `#qr` is a nested `<svg>` with x / y / width / height fixed to the QR box. Set its `viewBox` to `0 0 N+8 N+8` (N = module count) and replace its children with `<rect width="N+8" height="N+8" fill="#FFFFFF"/>` + one `<path fill="#000000" d="…">` where module (row r, column c) is the unit square at (c + 4, r + 4). Leave `shape-rendering="crispEdges"`.
4. Optional language switch: `#name-for`, `#message`, `#instruction`, `#signature` (copy in section 8).
5. To lay out 4 per A4, place the cards at the positions in section 1 and draw the crop marks.

`sheet.html` uses `data-slot="…"` instead of `id` because the card appears 4 times per page.

## 8. Copy

English is the default on the card.

| Slot | English (default) | Dutch (Flemish) option |
|---|---|---|
| Name prefix | For | Voor |
| Message | The party is over and the room is a mess. | Het feest is voorbij en de kamer is een rommeltje. |
| Instruction | Scan me to tidy up and find your present | Scan me, ruim op en vind je cadeau |
| Signature | Merry Christmas, Florian | Zalig kerstfeest, Florian (Netherlands Dutch: Vrolijk kerstfeest) |

All Dutch strings fit the same layout at the same sizes (measured: message 77.5 mm, instruction 58 mm; the frame allows 81 mm).

## 9. Printing instructions (for Florian)

1. Paper: **white matte card, 250 to 300 gsm**, A4. Check your printer's maximum paper weight first (many inkjets take up to 250 to 300 gsm through the rear / manual feed; many lasers stop at 160 to 220 gsm). Matte, not glossy: gloss reflects and makes QR codes harder to scan.
2. Open `design/card/sheet.html` in **Chrome** (it needs the internet once for the font). Wait until the cards show.
3. Print (Cmd + P). More settings:
   - Paper size **A4**, portrait.
   - **Scale: 100 % / Default** ("actual size"). Never "fit to page" or "shrink to fit": that shrinks the QR code and moves the cuts off the marks.
   - **Margins: None.**
   - **Background graphics: on.**
   - Colour: on, quality "high" or "best". Paper type in the printer dialog: "matte" / "card stock" / "heavy paper".
   Safari also works: turn on "Print backgrounds" and keep scale 100 %. Or "Save as PDF" in Chrome and print that PDF at 100 % from Preview.
4. **Test print one sheet on plain paper first.** Measure the QR outline: it must be 47.9 mm wide (± 0.5). Scan each code with an iPhone camera and an Android camera (feature F2 done-when). If the bottom row's white border looks cut off, your printer's bottom margin is unusually large: tell the builder.
5. Cut with a ruler and craft knife (or a paper trimmer): one cut down the middle along the two vertical marks, then each half across along the horizontal marks. The outer edges are already the paper edges.
6. Let inkjet prints dry a few minutes before stacking.

## 10. Checks done on the sample sheet

- Rendered with Playwright (Chromium) to screen and to an A4 PDF (1 page, 595 × 842 pt).
- PDF rasterised at 300 dpi: all 4 codes decode with jsQR to exactly their input URL (version 4). The same holds for the 300 dpi screen render.
- Measured in the 300 dpi PDF raster: QR code (dark modules) 428 px = **36.2 mm**, at x 34.4 / y 82.0 mm on the sheet (as specified); quiet zone (4.4 mm each side): no non-white pixels.
- Fonts embedded in the PDF (Fredoka subset).
