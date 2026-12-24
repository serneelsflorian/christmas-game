# Printed card (F23)

A folded christmas card with a QR code, as a PDF from the admin. One A4 portrait page per recipient, printed on one side,
folded twice to A6. Approved design of December 2026; it replaces the cut card of F2 (4 per A4).

| File | What |
|---|---|
| `server/printCard.ts` | The layout, text fitting, QR code and PDF. The numbers below are its constants |
| `server/printTexts.ts` | The four texts per recipient: Dutch defaults (the message is the same for every scene; other ones for a card without a present) and limits |
| `server/printEmoji.ts` | Emoji as vectors, from `@twemoji/svg` |
| `server/foldingGuide.ts` | The six steps at `/admin/folding` |
| `design/print/<scene>.jpg`, `gift.png` | The front picture per scene and the present on the back (left off for a card without a present) |
| `design/print/guide-front.jpg` | The small front picture in the folding guide |
| `design/tools/gen-print.mjs` | Makes those JPEGs, from a delivered PNG or from the scene's own art |

## 1. The sheet

Fold 1: the top half backwards. Fold 2: the left half backwards. The print stays on the outside and the card opens like a book.

```
        0            105           210 mm
    0   +-------------+-------------+
        | inside right| inside left |   both turned 180 degrees
        | line + QR   | message     |
  148.5 +-------------+-------------+   fold 1
        | back        | front       |
        | present     | picture     |
        |             | title       |
  297   +-------------+-------------+
                    fold 2
```

## 2. The panels (105 x 148.5 mm, from the panel's top-left corner as it is read)

| Panel | Element | Place (mm) | Type |
|---|---|---|---|
| Front | Picture | x 8, y 8, 89 x 98, corners 3 | |
| Front | Title | x 8 to 97, from y 114, at most to 140.5, centred | Fraunces 600, 26 pt / 1.16, green |
| Inside left | Message | x 13, from y 24, 80 wide; 4 mm between paragraphs; stays 6 mm above the closing | Alegreya Sans 400, 16 pt / 1.38, brown |
| Inside left | Closing, name below it | x 13, ends 18.4 above the bottom edge | as the message; name Fraunces 600, 17 pt, green |
| Inside right | Line | x 13, from y 23, 80 wide, at most to 52.5 | Fraunces 600, 18 pt / 1.25, green |
| Inside right | QR box | x 13, 19 above the bottom edge, 72 x 72, corners 2.5, line 0.35 | line `#D9CDBB` |
| Back | Present | centred, 17 high, 13 above the bottom edge | |

Colours: green `#17513B`, brown `#3B2618`, paper white. The QR code is black on white.

## 3. Texts

- Defaults: title "Vrolijk kerstfeest, {name}!" with the name on its own line (office: "Een kaartje voor {name}"), closing
  "Tot snel!", name "Florian" (the "Signed by" field), line "Scan de QR-code voor je cadeautje!".
- The standard message is a verse of six lines ("Eerst wat ruimen, dan pas feest, ..."). F28: a card without a present has another
  one ("Geen strik, geen pakje, geen cadeau, ...") and the line "Zin in een spelletje? Scan de QR-code!".
- The lines of a standard verse are never broken in two: it is set in the largest letters (at most 16 pt) at which each line fits,
  now 15 and 16 pt. A typed message keeps its line breaks too, but a line that is too long wraps, as before.
- A text wraps in its box and shrinks in steps of 0.5 pt: message and closing to 11 pt, name and line to 12 pt, title to 14 pt.
  Only then are long words cut up over two lines. A text that still does not fit ends in "…" and the admin warns.
- A title over more lines gets lines of about the same length, with a line end after a comma where it can.
- Real text with embedded subset fonts (latin, latin-ext). A character they lack is printed without its accent, or left out; the
  admin says so.

## 4. QR code

The recipient's link on their card host (`RecipientStore.urlFor`, as in the QR downloads). Byte mode, error correction M, the
smallest version that fits (4 or 5 for the production links), 4 modules of white around it. Drawn as vectors: 71.3 mm with the
white, so a version 5 module is 1.58 mm.

## 5. Pictures

89 : 98, at least 1052 x 1158 px (300 dpi), sRGB JPEG, quality 88. The picture shows the tidy scene with the lights on and the
present in it. No text, names or logos.

| Scene | Now |
|---|---|
| living-room | made from the scene's rendered images, 1170 x 1288 px, the same crop as the approved design |
| kitchen, attic, porch, bedroom | made from the scene's flat art, 400 dpi |
| office | made from the scene's rendered images, 1170 x 1288 px |

The backgrounds of the rendered scenes have 278 dpi of detail, the things in them 334 dpi. The tool takes all metadata out of a picture.

When a final picture arrives:

```sh
export NODE_PATH="$(npm root -g)"   # Playwright, installed globally
node --experimental-strip-types design/tools/gen-print.mjs kitchen kitchen.png
node --experimental-strip-types design/tools/gen-print.mjs --back gift.png   # another present on the back
node --experimental-strip-types design/tools/gen-print.mjs --guide   # after a new living-room picture
```

## 6. Printing

A4, one-sided, **100 %** ("actual size"), portrait, colour. Which paper weight folds best twice is not tested yet. Print one page first,
fold it, and scan the code with a phone.
