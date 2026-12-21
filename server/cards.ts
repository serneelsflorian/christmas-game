// "Print cards": the approved christmas card (docs/design/card.md) for every recipient, 4 per A4 sheet.
// The art, page CSS and layout come from server/cardTemplate.generated.ts, which design/tools/gen-card.mjs
// generates from the same source as design/card/sheet.html. Everything is filled in here, on the server:
// names (escaped), QR codes (version 5, ECC M, inline SVG) and the name rule (shrink to fit, measured with
// the Fredoka font files that the page itself uses). No script, no external request.

import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import QRCode from 'qrcode';
import {
  CARD,
  CARD_BODY,
  COPY_EN,
  DEFS,
  HELP_HTML,
  MARKS_SVG,
  NAME_RULE,
  QR_BOX,
  SHEET_CSS,
  SHEET_POS,
} from './cardTemplate.generated.ts';
import { FontMetrics, parseUnicodeRange, SubsetFamily } from './fontMetrics.ts';
import { esc } from './html.ts';

const PT_MM = 25.4 / 72;
const require = createRequire(import.meta.url);

// ---------- fonts (@fontsource/fredoka, served under /admin/fonts/ or embedded in the saved file) ----------

const WEIGHTS = [400, 500, 600] as const;
// Preference order of the browser: the @font-face rule declared last wins where unicode-ranges overlap,
// so the CSS lists latin-ext first and latin last, and the measurement tries latin first.
const SUBSETS = ['latin', 'latin-ext'] as const;
const FONT_FILE = /^fredoka-(latin|latin-ext)-(400|500|600)-normal\.woff2$/;

const fontPath = (file: string): string => require.resolve(`@fontsource/fredoka/files/${file}`);
const fileName = (subset: string, weight: number, ext: 'woff' | 'woff2'): string => `fredoka-${subset}-${weight}-normal.${ext}`;

let unicodeRanges: Record<string, string> | null = null;
function ranges(): Record<string, string> {
  unicodeRanges ??= JSON.parse(readFileSync(require.resolve('@fontsource/fredoka/unicode.json'), 'utf8')) as Record<string, string>;
  return unicodeRanges;
}

const fontFiles = new Map<string, Buffer>();
/** A font file for /admin/fonts/<file>, or null when the name is not one of ours. */
export function fontFile(file: string): Buffer | null {
  if (!FONT_FILE.test(file)) return null;
  let data = fontFiles.get(file);
  if (!data) {
    data = readFileSync(fontPath(file));
    fontFiles.set(file, data);
  }
  return data;
}

function fontFaceCss(mode: 'link' | 'embed'): string {
  const out: string[] = [];
  for (const weight of WEIGHTS) {
    for (const subset of [...SUBSETS].reverse()) {
      const file = fileName(subset, weight, 'woff2');
      const src = mode === 'link' ? `/admin/fonts/${file}` : `data:font/woff2;base64,${fontFile(file)!.toString('base64')}`;
      out.push(
        `@font-face { font-family: 'Fredoka'; font-style: normal; font-weight: ${weight}; font-display: block; ` +
          `src: url(${src}) format('woff2'); unicode-range: ${ranges()[subset]}; }`,
      );
    }
  }
  return out.join('\n');
}

const families = new Map<number, SubsetFamily>();
function family(weight: 500 | 600): SubsetFamily {
  let fam = families.get(weight);
  if (!fam) {
    fam = new SubsetFamily(
      SUBSETS.map((subset) => ({
        metrics: new FontMetrics(readFileSync(fontPath(fileName(subset, weight, 'woff')))),
        ranges: parseUnicodeRange(ranges()[subset]),
      })),
    );
    families.set(weight, fam);
  }
  return fam;
}

// ---------- name rule (card.md section 5) ----------

export interface NameFit {
  /** Font size in pt: 24, smaller when the name is too wide, never below 14. */
  pt: number;
  /** Baseline, mm: moves up by half the lost cap height when the name shrinks. */
  y: number;
  /** Still too wide at 14 pt: squeezed to the max width with textLength. */
  squeezed: boolean;
  /** Width of "For <name>" at 24 pt, mm. */
  width24: number;
  chars: number;
  /** Characters Fredoka does not have (drawn in a fallback font, measured as 1 em). */
  missing: string[];
  /** Reasons not to print this card yet (empty: fine). */
  problems: string[];
}

/**
 * Safety margin under the 79 mm max width. The measurement matches Chrome closely but not exactly
 * (e.g. an "fi" pair came out 0.03 mm wider in Chrome), so names are fitted to 78.8 mm.
 */
export const NAME_FIT_MARGIN_MM = 0.2;

export function fitName(name: string): NameFit {
  const prefix = family(500).measure(`${COPY_EN.for} `);
  const value = family(600).measure(name);
  const width24 = (prefix.em + value.em) * NAME_RULE.pt * PT_MM;
  const target = NAME_RULE.maxW - NAME_FIT_MARGIN_MM;
  let pt: number = NAME_RULE.pt;
  if (width24 > target) pt = Math.max(NAME_RULE.minPt, (NAME_RULE.pt * target) / width24);
  const squeezed = (width24 * pt) / NAME_RULE.pt > target + 1e-6;
  const y = NAME_RULE.y - ((NAME_RULE.pt - pt) * PT_MM * NAME_RULE.capEm) / 2;
  const chars = [...name].length;
  const missing = [...new Set(value.missing)];
  const problems: string[] = [];
  if (chars > NAME_RULE.maxChars) {
    problems.push(`the name has ${chars} characters; the card allows ${NAME_RULE.maxChars} (it prints at ${pt.toFixed(1)} pt${squeezed ? ', squeezed' : ''}). Use a shorter name.`);
  } else if (squeezed) {
    problems.push(`the name is too wide even at ${NAME_RULE.minPt} pt and is squeezed. Use a shorter name.`);
  }
  if (missing.length > 0) {
    problems.push(`the card font has no ${missing.map((c) => `"${c}"`).join(' ')}: those characters print in another font and may not fit. Prefer plain letters.`);
  }
  return { pt, y, squeezed, width24, chars, missing, problems };
}

// ---------- QR code (card.md section 6) ----------

export interface CardQr {
  version: number;
  modules: number;
  /** All dark modules as one path, in module units, offset by the 4-module quiet zone. */
  path: string;
}

/** Byte mode, ECC M, version 5 (forced); a URL too long for v5-M falls back to the smallest version that fits. */
export function cardQr(url: string): CardQr {
  const segments = [{ data: Buffer.from(url, 'utf8'), mode: 'byte' as const }];
  let qr: QRCode.QRCode;
  try {
    qr = QRCode.create(segments, { errorCorrectionLevel: 'M', version: QR_BOX.version });
  } catch {
    qr = QRCode.create(segments, { errorCorrectionLevel: 'M' });
  }
  const n = qr.modules.size;
  const q = QR_BOX.quietZone;
  let d = '';
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; ) {
      if (!qr.modules.get(r, c)) {
        c++;
        continue;
      }
      let run = 1;
      while (c + run < n && qr.modules.get(r, c + run)) run++;
      d += `M${c + q} ${r + q}h${run}v1h-${run}z`;
      c += run;
    }
  }
  return { version: qr.version, modules: n, path: d };
}

// ---------- page ----------

export interface CardItem {
  name: string;
  url: string;
}

export interface CardCheck {
  name: string;
  fit: NameFit;
  qr: CardQr;
  problems: string[];
}

/** Name rule and QR version for one card, with the reasons not to print it yet. */
export function checkCard(item: CardItem): CardCheck {
  const fit = fitName(item.name);
  const qr = cardQr(item.url);
  const problems = [...fit.problems];
  if (qr.version !== QR_BOX.version) {
    problems.push(`the link is too long for a version ${QR_BOX.version} QR code (it is version ${qr.version}, so the modules are smaller than designed). Check PUBLIC_BASE_URL.`);
  }
  return { name: item.name, fit, qr, problems };
}

const n3 = (v: number): string => String(+v.toFixed(3));

function cardSvg(item: CardItem, check: CardCheck, position: number): string {
  const { fit, qr } = check;
  const total = qr.modules + 2 * QR_BOX.quietZone;
  const values: Record<string, string> = {
    name: esc(item.name),
    nameY: n3(fit.y),
    nameSize: String(Math.floor(fit.pt * PT_MM * 1000) / 1000), // rounded down: never wider than the max width
    nameFit: fit.squeezed ? ` textLength="${NAME_RULE.maxW}" lengthAdjust="spacingAndGlyphs"` : '',
    signature: esc(COPY_EN.signature),
    qrViewBox: `0 0 ${total} ${total}`,
    qr: `<rect width="${total}" height="${total}" fill="#FFFFFF"/><path d="${qr.path}" fill="#000000"/>`,
  };
  const body = CARD_BODY.replace(/\{\{(\w+)\}\}/g, (_, key: string) => values[key]);
  return `<svg class="card c${position + 1}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CARD.w} ${CARD.h}" data-qr-version="${qr.version}">${body}\n</svg>`;
}

export interface CardsPage {
  html: string;
  checks: CardCheck[];
}

/**
 * The print page. `fonts: 'link'` loads Fredoka from /admin/fonts/ (the admin route);
 * `'embed'` puts the fonts in the file, so the saved copy prints without the server.
 */
export function renderCards(items: readonly CardItem[], opts: { fonts: 'link' | 'embed' }): CardsPage {
  const checks = items.map(checkCard);
  const sheets: string[] = [];
  for (let p = 0; p < items.length; p += 4) {
    const cards = items.slice(p, p + 4).map((it, i) => cardSvg(it, checks[p + i], i));
    sheets.push(`<div class="sheet">\n${cards.join('\n')}\n${MARKS_SVG}\n</div>`);
  }
  const warnings = checks.flatMap((c, i) =>
    c.problems.map((why) => `Card ${i + 1} (sheet ${Math.floor(i / 4) + 1}), "${esc(c.name)}": ${esc(why)}`),
  );
  const positions = SHEET_POS.map(([x, y], i) => `  .card.c${i + 1} { left: ${x}mm; top: ${y}mm; }`).join('\n');
  const savedNote =
    opts.fonts === 'embed'
      ? ' <b>This file holds every recipient\'s private link: keep it on the printing computer, never upload or share it.</b>'
      : ' A copy of this page (fonts included, works offline) is saved in the data folder as cards.html.';
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Christmas cards, print sheet (A4, ${items.length} card${items.length === 1 ? '' : 's'} of ${CARD.w} x ${CARD.h} mm)</title>
<!-- Generated by the admin (server/cards.ts) from the design in docs/design/card.md. Contains private links. -->
<style>
${fontFaceCss(opts.fonts)}
${SHEET_CSS}${positions}
  .empty { max-width: 210mm; margin: 16px auto; }
  .back { max-width: 210mm; margin: 12px auto 0; font-size: 15px; }
  @media print { .back, .empty { display: none !important; } }
</style>
</head>
<body>
${opts.fonts === 'link' ? '<p class="back"><a href="/admin">&larr; Back to the admin</a> · <a href="/admin/cards?download=1">Download this page (HTML)</a></p>\n' : ''}${HELP_HTML} Print this page with Cmd + P (Ctrl + P).${savedNote}</div>
${warnings.length ? `<div class="warn" id="warn"><b>Do not print yet:</b><ul>${warnings.map((w) => `<li>${w}</li>`).join('')}</ul></div>` : ''}
${items.length === 0 ? '<p class="empty">No recipients yet: add them in the admin first.</p>' : ''}
<div id="sheets">
${sheets.join('\n')}
</div>

<svg width="0" height="0" style="position:absolute" aria-hidden="true">${DEFS}</svg>
</body>
</html>
`;
  return { html, checks };
}
