# F2 test report: print cards

- Issue: [#1](https://github.com/serneelsflorian/christmas-game/issues/1), PR [#20](https://github.com/serneelsflorian/christmas-game/pull/20)
- Tested build: branch `feature/f2-print-cards` at `e111055`
- Date: 2026-12-21, 16:20 CET
- Environment: local server (`npm run build && npm start`) with a throwaway `ADMIN_PASSWORD`, an empty `DATA_DIR` and `PUBLIC_BASE_URL=https://nestchristmas.scaffoldes.be/play/`, driven by headless Chromium (Playwright). Print preview made with Chromium's print-to-PDF (`preferCSSPageSize`, backgrounds on), checked with `pdfinfo` and `pdftoppm` at 600 dpi. Script: [f2test.cjs](f2test.cjs)
- Recipients added in the admin: Anna, Bert, Céline, Dirk, Marie-Josée (5 cards, so 2 sheets)
- Result: **PASS**

## Pass criteria

| # | Criterion | Result |
|---|-----------|--------|
| 1 | Cards render with the names added in the admin | Pass: 5 cards, "For Anna" … "For Marie-Josée", in admin order |
| 2 | 4 cards per A4 at 96 x 137.5 mm | Pass: sheets 210.00 x 297.00 mm, cards 96.00 x 137.50 mm at (6.5, 11), (107.5, 11), (6.5, 148.5), (107.5, 148.5) mm; 4 + 1 cards on 2 sheets |
| 3 | Matches `design/card-sample-sheet.pdf` | Pass: same A4 page size (594.96 x 841.92 pt), same card frames, art, copy, QR box and marks; side by side below |
| 4 | Every QR decodes to exactly `https://nestchristmas.scaffoldes.be/play/#<that recipient's token>` | Pass: all 5 decoded from the rendered cards and matched against `recipients.json` (QR version 5 each). [qr-decoded.txt](qr-decoded.txt) |
| 5 | "Do not print yet" box for sample data | Pass: `design/card/sheet.html` without `recipients.local.js` shows it ("…these are the SAMPLE cards with fake links.") |
| 6 | "Do not print yet" box for names over 20 characters | Pass: adding "Alexandrina Vanderpypen" (23 chars) shows it, naming card 6 |
| 7 | Box gone for valid data | Pass: absent with the 5 valid names, and gone again after removing the long name |
| 8 | Print to PDF has crop marks inside the printable area | Pass: 2 A4 pages; all 11 grey marks present; the outermost sit 6.5 mm from the paper edge; zero ink in the outer 5 mm |
| 9 | No console errors | Pass (on `/admin/cards`, the admin, and the downloaded file) |

Extra: `cards.html` downloads (183 KB) and opens offline from disk with all 5 cards and Fredoka embedded, with no failed requests. `npm test`: 25 pass, 0 fail.

## Screenshots

![Cards page](01-cards-page-top.png)
![Card 1](02-card-1.png)
![Warning for a long name](06-warning-long-name.png)
![Warning for sample data](07-warning-sample-data.png)
![Sample PDF (left) vs our print-to-PDF page 1 (right)](08-sample-vs-print-pdf.png)

The tokens visible in these images come from a throwaway local test run and were never used for a real recipient. The print PDF itself isn't committed (`*.pdf` is git-ignored).

## Notes

- Not run in Florian's Chrome: the admin runs locally or is tailnet-only. Print-to-PDF used Chromium's engine, the same one Chrome uses, but not the Chrome print dialog. Paper size, scale and borderless settings in that dialog still depend on the person printing (see the help box on the page).
- Still open for Florian: a real test print, the 46.1 mm QR outline measurement, and a phone scan of a printed card.
