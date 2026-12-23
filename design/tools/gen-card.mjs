// Generates design/card/sheet.html (A4 print sheet, 4 cards, the only print route) and design/card/card.svg (one card, visual reference).
// It also writes server/cardTemplate.generated.ts: the same card art, sheet CSS and layout for the admin's
// "Print cards" page (server/cards.ts), which fills in the real recipients on the server.
// Edit this file, not the three outputs, then run:  node design/tools/gen-card.mjs
// Spec: docs/design/card.md. Art follows docs/design/style-guide.md (same palette, outlines, light from the top-left).
import { readFileSync, writeFileSync } from 'node:fs';

const ROOT = new URL('../', import.meta.url).pathname; // design/
const C = {
  ink: '#3B2A2F', inkSoft: '#6B565A', cream: '#FFF8EE', oat: '#EBDCC2', oatDeep: '#E2CEAD', oatDeeper: '#CDB28A',
  berry: '#C63F38', berryDeep: '#9E2F2C', berryLight: '#E26A5E',
  pine: '#2F7A5B', pineDeep: '#215C44', pineLight: '#4C9A75',
  gold: '#E9B44C', goldDeep: '#C28A2A', goldLight: '#F6D78A',
  frost: '#7FB0CF', frostDeep: '#4F84A6', frostLight: '#BFDCEC',
  snow: '#F8F5EF', dawn: '#F4C7B0', white: '#FFFFFF',
  wood: '#A86E47', woodDeep: '#7E4E31', woodLight: '#C48A5E',
  floor: '#C79061', floorLine: '#AD774D', rug: '#E8D3AF', rugLine: '#D3B585',
};
const f = (n) => +n.toFixed(2);
const PT = 25.4 / 72; // 1 pt in mm

// ---------- layout (mm, card coordinates, origin top-left of the trimmed card) ----------
// Card 96 x 137.5 mm (fits a C6 envelope, 114 x 162). Even 4 mm white border on all four (cut) sides.
// Vertical stack, measured on Fredoka ink (see card.md section 2): art line bottom 49.8 -> name cap top 4.1 ->
// name -> message 3.6 (2.9 below a descender) -> message -> QR outline 3.0 -> outline ->
// instruction 2.9 -> instruction -> signature 2.7 -> signature descender -> frame line 4.1 (balances the 4.1 at the top).
export const L = {
  card: { w: 96, h: 137.5 },
  frame: { x: 4, y: 4, w: 88, h: 129.5, r: 4.5, stroke: 0.5 },
  art: { x: 4, y: 4, w: 88 },                // art drawn in 372 x 192 units, scaled to the frame width
  name: { y: 59.6, maxW: 79, pt: 24, minPt: 14, capEm: 0.673 }, // y = baseline at 24 pt
  message: { y: 66.0, pt: 10 },
  qr: { size: 43.2, y: 71.28 },              // white box incl. 4-module quiet zone; x is centred. v5: module 0.96, code 35.52
  qrFrame: { gap: 1.25, r: 3, stroke: 0.45 }, // decorative outline, fully outside the quiet zone
  instruction: { y: 121.9, pt: 11.5 },
  signature: { y: 128.15, pt: 10.5 },
};
L.art.unit = L.art.w / 372;
L.art.h = f(192 * L.art.unit);
L.qr.x = f((L.card.w - L.qr.size) / 2);
L.cx = L.card.w / 2;

// ---------- A4 sheet (mm): 2 x 2 cards, every cut line >= 6 mm from the paper edge ----------
// Columns 6.5 | 96 | 5 gutter | 96 | 6.5. Rows 11 | 137.5 | 137.5 | 11 (rows butt at y 148.5).
export const SHEET = {
  w: 210, h: 297,
  pos: [[6.5, 11], [107.5, 11], [6.5, 148.5], [107.5, 148.5]],
  xs: [6.5, 102.5, 107.5, 203.5],            // vertical cut lines
  ys: [11, 148.5, 286],                      // horizontal cut lines
  mark: { colour: '#B8ADA8', stroke: 0.2, top: [6.5, 10.5], bottom: [286.5, 290.5], gutter: [103, 107] },
};

const FONT = "Fredoka, ui-rounded, 'SF Pro Rounded', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
export const COPY = {
  en: { for: 'For', message: 'The party is over and the room is a mess.', instruction: 'Scan me to tidy up and find your present!', signature: 'Merry Christmas, Florian' },
  nl: { for: 'Voor', message: 'Het feest is voorbij en de kamer is een rommeltje.', instruction: 'Scan me, ruim op en vind je cadeau!', signature: 'Zalig kerstfeest, Florian' },
};

// ---------- art helpers ----------
const item = (name) => readFileSync(`${ROOT}assets/items/${name}.svg`, 'utf8')
  .replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').trim();
const SIZES = { 'gift-final': [72, 64], 'mug-cocoa': [42, 38], 'book-red': [24, 54], 'bauble-gold': [34, 40], 'bauble-red': [34, 40], 'stocking-green': [40, 60] };
// place an item with its box centre at (cx, cy), rotated around that centre, optional scale
const put = (name, cx, cy, rot = 0, s = 1) => {
  const [w, h] = SIZES[name];
  return `<g transform="translate(${cx} ${cy}) rotate(${rot}) scale(${s}) translate(${-w / 2} ${-h / 2})">${item(name)}</g>`;
};
const sparkle = (cx, cy, size) => {
  const s = size / 32;
  return `<g transform="translate(${f(cx - size / 2)} ${f(cy - size / 2)}) scale(${f(s)})"><path d="M16 2 Q17.6 14.4 30 16 Q17.6 17.6 16 30 Q14.4 17.6 2 16 Q14.4 14.4 16 2 Z" fill="${C.goldLight}" stroke="${C.goldDeep}" stroke-width="1.5" stroke-linejoin="round"/><circle cx="16" cy="16" r="2.4" fill="${C.cream}"/></g>`;
};

// tree tier, same construction as design/tools/gen-room.mjs
function tier(cx, ay, by, w) {
  const xs = [cx + w, cx + w / 3, cx - w / 3, cx - w];
  let d = `M${cx} ${ay} L${xs[0]} ${by}`;
  for (let i = 0; i < 3; i++) d += ` Q${f((xs[i] + xs[i + 1]) / 2)} ${by + 12} ${f(xs[i + 1])} ${by}`;
  d += ' Z';
  const shade = `M${cx + 3} ${ay + 8} L${f(xs[0] - 1)} ${by - 1} Q${f((xs[0] + xs[1]) / 2)} ${by + 11} ${f(xs[1])} ${by} Q${f(cx + w / 6)} ${by - 10} ${f(cx + w * 0.22)} ${by - 18} Z`;
  return `<path d="${d}" fill="${C.pine}"/>
<path d="${shade}" fill="${C.pineDeep}" stroke="none" opacity=".85"/>
<path d="M${cx - 6} ${ay + 16} L${f(cx - w * 0.55)} ${f(by - 10)}" stroke="${C.pineLight}" stroke-width="3" fill="none"/>
<path d="${d}" fill="none"/>`;
}
const bulbColors = [C.berryLight, C.goldLight, C.frostLight];
const treeBulbs = [[78.4, 343.2], [95.4, 347.6], [111.5, 346.0], [128.0, 338.4], [63.1, 415.5], [83.1, 421.2], [103.9, 421.3], [125.5, 415.8], [146.8, 405.3], [47.2, 483.8], [69.5, 491.7], [92.5, 494.4], [116.3, 492.0], [140.9, 484.4], [164.8, 472.4]];
// the room's tree, in room units (star top y259, planter bottom y556, centre x105)
const tree = `<g stroke-width="3.2">
${tier(105, 372, 520, 86)}
${tier(105, 316, 440, 66)}
${tier(105, 278, 366, 44)}
<g fill="none" stroke="${C.goldLight}" stroke-width="2.4"><path d="M72 340 Q104 358 134 334"/><path d="M56 412 Q100 436 152 402"/><path d="M40 480 Q100 514 172 468"/></g>
${treeBulbs.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="3.6" fill="${bulbColors[i % 3]}" stroke-width="2"/>`).join('')}
<circle cx="112" cy="303" r="5" fill="${C.gold}" stroke-width="2"/>
<circle cx="124" cy="384" r="5.5" fill="${C.frost}" stroke-width="2"/>
<circle cx="104" cy="464" r="5.5" fill="${C.berry}" stroke-width="2"/>
<circle cx="152" cy="502" r="5.5" fill="${C.gold}" stroke-width="2"/>
<polygon points="105.0,259.0 109.0,268.5 119.3,269.4 111.5,276.1 113.8,286.1 105.0,280.8 96.2,286.1 98.5,276.1 90.7,269.4 101.0,268.5" fill="${C.gold}"/>
<path d="M101 268 l-3 5" stroke="${C.white}" stroke-width="2" opacity=".7"/>
<rect x="97" y="516" width="16" height="20" fill="${C.woodDeep}"/>
<path d="M86 538 H124 L120 556 H90 Z" fill="${C.wood}"/>
<rect x="82" y="531" width="46" height="9" rx="3" fill="${C.woodLight}"/>
</g>`;

// ---------- the art zone: 372 x 192 units (0.25 mm each), the living room the morning after the party ----------
const AW = 372, AH = 192;
const FLOOR = 150;
const art = `<g stroke="${C.ink}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
<!-- wall -->
<rect x="-10" y="-10" width="${AW + 20}" height="${FLOOR + 10}" fill="url(#card-wallpaper)" stroke="none"/>
<rect x="-10" y="-10" width="${AW + 20}" height="22" fill="${C.oatDeeper}" stroke="none"/>
<rect x="-10" y="12" width="${AW + 20}" height="7" fill="${C.cream}"/>
<!-- garland swag with bows and bulbs -->
<path d="M-20 19 Q42 47 104 19 T228 19 T352 19 T476 19" fill="none" stroke="${C.pineDeep}" stroke-width="10"/>
<path d="M-20 19 Q42 47 104 19 T228 19 T352 19 T476 19" fill="none" stroke="${C.pine}" stroke-width="5.5" stroke-dasharray="2 6.5"/>
${[[42, 0], [290, 2]].map(([x, i]) => `<rect x="${x - 2.5}" y="34" width="5" height="4" rx="1" fill="${C.goldDeep}" stroke-width="1.5"/><ellipse cx="${x}" cy="43" rx="4" ry="5.5" fill="${bulbColors[(i + 1) % 3]}" stroke-width="1.5"/>`).join('')}
${[104, 228, 352].map((x) => `<path d="M${x} 21 l-8 -6 v10 z M${x} 21 l8 -6 v10 z" fill="${C.berry}" stroke-width="1.5"/><circle cx="${x}" cy="21" r="2.5" fill="${C.berryDeep}" stroke-width="1.5"/>`).join('')}

<!-- window, snowy dawn -->
<rect x="214" y="58" width="112" height="76" rx="7" fill="${C.cream}"/>
<g clip-path="url(#card-glass)" stroke="none">
  <rect x="222" y="66" width="96" height="60" fill="${C.frost}"/>
  <rect x="222" y="92" width="96" height="22" fill="${C.dawn}" opacity=".45"/>
  <circle cx="244" cy="99" r="8" fill="${C.cream}" opacity=".9"/>
  <path d="M222 112 L232 96 L242 112 Z M290 110 L301 92 L312 110 Z M302 114 L310 100 L318 114 Z" fill="${C.frostDeep}"/>
  <path d="M222 116 Q250 104 278 113 T322 110 V128 H222 Z" fill="${C.snow}"/>
  ${[[232, 74], [254, 82], [288, 72], [306, 86], [266, 96], [240, 88], [298, 100], [276, 80], [312, 72]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.6" fill="${C.white}"/>`).join('')}
</g>
<rect x="268" y="66" width="4" height="60" fill="${C.cream}" stroke="none"/>
<rect x="222" y="94" width="96" height="4" fill="${C.cream}" stroke="none"/>
<rect x="222" y="66" width="96" height="60" rx="3" fill="none"/>
<rect x="208" y="130" width="124" height="9" rx="3" fill="${C.cream}"/>

<!-- wreath on the wall between tree and window -->
<path d="M166 32 V60" stroke="${C.berryDeep}" stroke-width="2"/>
<circle cx="166" cy="76" r="15" fill="none" stroke="${C.ink}" stroke-width="12"/>
<circle cx="166" cy="76" r="15" fill="none" stroke="${C.pine}" stroke-width="8"/>
<circle cx="166" cy="76" r="15" fill="none" stroke="${C.pineLight}" stroke-width="2.6" stroke-dasharray="3 5.5"/>
${[[153, 69], [178, 67], [157, 88], [180, 85]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.4" fill="${C.berry}" stroke-width="1.5"/>`).join('')}
<path d="M166 92 l-8 -5.5 v11 z M166 92 l8 -5.5 v11 z" fill="${C.berry}" stroke-width="1.5"/>
<path d="M164 94 l-4 9 M168 94 l4 9" stroke="${C.berryDeep}" stroke-width="2.2"/>

<!-- floor -->
<rect x="-10" y="${FLOOR}" width="${AW + 20}" height="${AH - FLOOR + 10}" fill="${C.floor}" stroke="none"/>
<g stroke="${C.floorLine}" stroke-width="2"><path d="M-10 172 H${AW + 10}"/><path d="M60 ${FLOOR} V172 M210 ${FLOOR} V172 M330 ${FLOOR} V172 M130 172 V${AH + 10} M280 172 V${AH + 10}"/></g>
<rect x="-10" y="${FLOOR - 7}" width="${AW + 20}" height="9" fill="${C.cream}"/>
<ellipse cx="268" cy="181" rx="98" ry="16" fill="${C.rug}"/>
<ellipse cx="268" cy="181" rx="84" ry="10" fill="none" stroke="${C.rugLine}" stroke-width="3"/>

<!-- tree (room tree at half size), present under it -->
<g transform="translate(${f(80 - 105 * 0.5)} ${f(30 - 259 * 0.5)}) scale(.5)">${tree}</g>
${put('gift-final', 146, 154, 0, 0.92)}
${sparkle(112, 128, 13)}${sparkle(190, 126, 9)}

<!-- the mess: things still lying around -->
${put('bauble-red', 26, 175, -28, 0.8)}
${put('mug-cocoa', 222, 170, -16, 0.9)}
${put('book-red', 276, 178, 82, 0.85)}
${put('bauble-gold', 340, 172, 24, 0.8)}
</g>`;

// art clip: the frame's rounded top corners, square bottom, in art units
const R = L.frame.r / L.art.unit;
const defs = `<defs>
  <pattern id="card-wallpaper" width="28" height="36" patternUnits="userSpaceOnUse">
    <rect width="28" height="36" fill="${C.oat}"/><rect width="10" height="36" fill="${C.oatDeep}"/>
    <circle cx="19" cy="9" r="1.4" fill="${C.oatDeep}"/><circle cx="19" cy="27" r="1.4" fill="${C.oatDeep}"/>
  </pattern>
  <clipPath id="card-glass"><rect x="222" y="66" width="96" height="60" rx="3"/></clipPath>
  <clipPath id="card-art-clip"><path d="M0 ${AH} V${R} A${R} ${R} 0 0 1 ${R} 0 H${AW - R} A${R} ${R} 0 0 1 ${AW} ${R} V${AH} Z"/></clipPath>
</defs>`;
const DEFS = defs;

// ---------- card body (everything except the root <svg>), mm units ----------
// `slots` replaces the variable parts with {{...}} placeholders for the server template (server/cards.ts fills them).
function cardBody({ ids, slots = false }) {
  const id = (n) => (ids ? `id="${n}"` : `data-slot="${n}"`);
  const t = COPY.en;
  const { frame: F, art: A, qr: Q, qrFrame: QF } = L;
  const qf = { x: f(Q.x - QF.gap), y: f(Q.y - QF.gap), s: f(Q.size + 2 * QF.gap) };
  return `
<!-- frame -->
<rect x="${F.x}" y="${F.y}" width="${F.w}" height="${F.h}" rx="${F.r}" fill="${C.white}"/>
<!-- art zone: ${A.w} x ${A.h} mm -->
<g transform="translate(${A.x} ${A.y}) scale(${A.unit})">
  <g clip-path="url(#card-art-clip)">${art}</g>
  <path d="M0 ${AH} H${AW}" stroke="${C.ink}" stroke-width="2"/>
</g>
<rect x="${F.x}" y="${F.y}" width="${F.w}" height="${F.h}" rx="${F.r}" fill="none" stroke="${C.ink}" stroke-width="${F.stroke}"/>

<!-- name: font-size 24 pt (8.47 mm), shrinks to fit ${L.name.maxW} mm and moves up to stay optically centred, see card.md -->
<text ${id('name')} x="${L.cx}" y="${slots ? '{{nameY}}' : L.name.y}" text-anchor="middle" font-family="${FONT}" font-size="${slots ? '{{nameSize}}' : f(L.name.pt * PT)}"${slots ? '{{nameFit}}' : ''} font-weight="600" fill="${C.ink}"><tspan ${id('name-for')} font-weight="500" fill="${C.inkSoft}">${t.for} </tspan><tspan ${id('name-value')}>${slots ? '{{name}}' : 'Anna'}</tspan></text>
<text ${id('message')} x="${L.cx}" y="${L.message.y}" text-anchor="middle" font-family="${FONT}" font-size="${f(L.message.pt * PT)}" font-weight="400" fill="${C.inkSoft}">${t.message}</text>

<!-- QR: outline sits ${QF.gap} mm outside the white quiet zone -->
<rect x="${qf.x}" y="${qf.y}" width="${qf.s}" height="${qf.s}" rx="${QF.r}" fill="${C.white}" stroke="${C.ink}" stroke-width="${QF.stroke}"/>
${sparkle(qf.x - 4.2, qf.y + 7, 5.2)}${sparkle(qf.x - 2.4, qf.y + 13.2, 3.2)}${sparkle(qf.x + qf.s + 3.6, qf.y + qf.s - 8, 4.4)}
<!-- QR box ${Q.size} x ${Q.size} mm at (${Q.x}, ${Q.y}), quiet zone included; sheet.html fills it (viewBox 0 0 N+8 N+8). -->
<svg ${id('qr')} x="${Q.x}" y="${Q.y}" width="${Q.size}" height="${Q.size}" viewBox="${slots ? '{{qrViewBox}}' : '0 0 45 45'}" shape-rendering="crispEdges">${slots ? '{{qr}}' : '<rect width="45" height="45" fill="#FFFFFF"/>'}</svg>

<text ${id('instruction')} x="${L.cx}" y="${L.instruction.y}" text-anchor="middle" font-family="${FONT}" font-size="${f(L.instruction.pt * PT)}" font-weight="600" fill="${C.ink}">${t.instruction}</text>
<text ${id('signature')} x="${L.cx}" y="${L.signature.y}" text-anchor="middle" font-family="${FONT}" font-size="${f(L.signature.pt * PT)}" font-weight="500" fill="${C.pineDeep}">${slots ? '{{signature}}' : t.signature}</text>`;
}

// ---------- card.svg (visual reference only: blank QR box, sample name; print from sheet.html) ----------
const cardSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${L.card.w}mm" height="${L.card.h}mm" viewBox="0 0 ${L.card.w} ${L.card.h}">
<title>Christmas card, ${L.card.w} x ${L.card.h} mm, design reference only. Print the real cards from sheet.html (see docs/design/card.md)</title>
<style>@import url('https://fonts.googleapis.com/css2?family=Fredoka:wght@400;500;600&amp;display=block');</style>
${DEFS}
<rect width="${L.card.w}" height="${L.card.h}" fill="#FFFFFF"/>
${cardBody({ ids: true })}
</svg>
`;
writeFileSync(`${ROOT}card/card.svg`, cardSvg);

// ---------- sheet.html ----------
// Built-in samples: fake tokens, only used when recipients.local.js is missing. Never put real names or tokens here.
const sample = [
  { name: 'Anna', url: 'https://christmas-card.scaffoldes.be/play/#q8KxZ0vR3mTfLw9JpYc2aA' },
  { name: 'Lotte & Bram', url: 'https://christmas-card.scaffoldes.be/play/#H3n_7uQe5sVb1kXoGd8r-w' },
  { name: 'Mémé Ghislaine', url: 'https://christmas-card.scaffoldes.be/play/#Zt0mWc4yPa-9LhE2NqRfUg' },
  { name: 'Charlotte Vandenberg', url: 'https://christmas-card.scaffoldes.be/play/#bR6s_Kv1JxOe8Yq3TzMi0Q' },
];
const M = SHEET.mark;
// Page CSS, shared with the admin's print page (server/cards.ts) through the generated template.
const SHEET_CSS = `  @page { size: A4 portrait; margin: 0; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; }
  body { background: #E7D7C1; font-family: ${FONT}; color: ${C.ink}; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .help, .warn { max-width: 210mm; margin: 16px auto 0; padding: 12px 16px; border: 2px solid ${C.ink}; border-radius: 12px; font-size: 15px; line-height: 20px; }
  .help { background: ${C.cream}; }
  .help b, .warn b { font-weight: 600; }
  .warn { background: #FBE3DF; border-color: ${C.berryDeep}; color: ${C.berryDeep}; }
  .warn[hidden] { display: none; }
  .warn ul { margin: 4px 0 0; padding-left: 20px; }
  .help ol { margin: 4px 0; padding-left: 22px; }
  .sheet { position: relative; width: 210mm; height: 297mm; margin: 16px auto; background: #FFFFFF; overflow: hidden; box-shadow: 0 6px 24px rgba(59,42,47,.25); break-after: page; }
  .sheet:last-child { break-after: auto; }
  .card { position: absolute; width: ${L.card.w}mm; height: ${L.card.h}mm; display: block; }
  .marks { position: absolute; inset: 0; width: 210mm; height: 297mm; pointer-events: none; }
  @media print {
    body { background: #FFFFFF; }
    .help, .warn { display: none !important; }
    .sheet { margin: 0; box-shadow: none; }
  }
`;
// Print, test-print and cutting steps (card.md section 9) inline, so the page is enough on its own.
const HELP_HTML = `<div class="help"><b>Print:</b> Chrome, paper size plain <b>A4</b> (not "A4 borderless"), portrait, scale <b>100 %</b> (not "fit to page"), margins none, background graphics on.<br>
<b>Test print one sheet on plain paper first</b> and check: all four frame outlines complete; all <b>11 grey marks</b> visible (4 at the top, 4 at the bottom, 3 in the middle gap); the QR outline (outer edge of the dark rounded square) measures <b>46.1 mm ± 0.5</b> on a top card and a bottom card (bigger: borderless or expansion is on; smaller: "fit to page" is on).<br>
<b>Cut</b> with a paper trimmer, 9 cuts, ± 0.5 mm each:
<ol><li>Left: blade on the two marks at the left edge, cut off the strip.</li><li>Right: the same with the two marks at the right edge.</li><li>Top: a cut side against the fence, blade on the mark in the middle gap at the top of the cards.</li><li>Bottom: the same with the mark at the bottom of the cards.</li><li>Middle: the mark halfway down; the sheet falls into a top and a bottom strip.</li><li>to 9. The gap between the columns has no marks: set the trimmer's ruler or stop to <b>96 mm</b>, put a strip's cut outer edge against it and cut; turn the strip round for the other card. The 5 mm gap strip falls out.</li></ol>
Each card is 96 × 137.5 mm with an even 4 mm white border.`;
const sheetHtml = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Christmas cards, print sheet (A4, 4 cards of ${L.card.w} x ${L.card.h} mm)</title>
<!-- Generated by design/tools/gen-card.mjs. Spec: docs/design/card.md. Do not put recipients in this file: use recipients.local.js -->
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@400;500;600&display=block" rel="stylesheet">
<style>
${SHEET_CSS}</style>
</head>
<body>
${HELP_HTML} Recipients come from <b>recipients.local.js</b> next to this file (never commit or upload it).</div>
<div class="warn" id="warn" hidden><b>Do not print yet:</b><ul id="warn-list"></ul></div>
<div id="sheets"></div>

<svg width="0" height="0" style="position:absolute" aria-hidden="true">${DEFS}</svg>
<template id="card-tpl"><svg class="card" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${L.card.w} ${L.card.h}">${cardBody({ ids: false })}
</svg></template>

<script src="qr.js"></script>
<!-- Optional, gitignored, next to this file: window.RECIPIENTS = [{ name, url, signature? }, ...]; window.SENDER_LINE = '...'; -->
<script src="recipients.local.js"></script>
<script>
// Samples are fake. Real recipients live only in recipients.local.js (see docs/design/card.md section 7).
const SAMPLE_SENDER_LINE = ${JSON.stringify(COPY.en.signature)};
const SAMPLE_RECIPIENTS = ${JSON.stringify(sample, null, 2)};
const USING_SAMPLES = !Array.isArray(window.RECIPIENTS);
const RECIPIENTS = USING_SAMPLES ? SAMPLE_RECIPIENTS : window.RECIPIENTS;
const SENDER_LINE = typeof window.SENDER_LINE === 'string' ? window.SENDER_LINE : SAMPLE_SENDER_LINE;

const NAME = { maxW: ${L.name.maxW}, pt: ${L.name.pt}, minPt: ${L.name.minPt}, y: ${L.name.y}, capEm: ${L.name.capEm}, maxChars: 20 };
const PT = 25.4 / 72;
const POS = ${JSON.stringify(SHEET.pos)}; // card top-left on the sheet, mm
const NS = 'http://www.w3.org/2000/svg';
const warnings = [];

function qrPath(url) {
  const q = qrcode(0, 'M'); // auto version (v5 for the 64-character URL), ECC level M
  q.addData(url, 'Byte');
  q.make();
  const n = q.getModuleCount();
  let d = '';
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; ) {
      if (!q.isDark(r, c)) { c++; continue; }
      let run = 1;
      while (c + run < n && q.isDark(r, c + run)) run++;
      d += 'M' + (c + 4) + ' ' + (r + 4) + 'h' + run + 'v1h-' + run + 'z';
      c += run;
    }
  }
  return { n, d };
}

function fillQr(svg, url) {
  const { n, d } = qrPath(url);
  const total = n + 8; // 4-module quiet zone on each side
  svg.setAttribute('viewBox', '0 0 ' + total + ' ' + total);
  svg.innerHTML = '<rect width="' + total + '" height="' + total + '" fill="#FFFFFF"/><path d="' + d + '" fill="#000000"/>';
  svg.dataset.modules = n;
}

// Name rule: one line, 24 pt; shrink to fit ${L.name.maxW} mm, never below 14 pt; if still too wide, squeeze to ${L.name.maxW} mm.
// When it shrinks, the baseline moves up by half the lost cap height, so the name stays optically centred
// between the art and the message (the message does not move, so the gap below only grows).
function setNamePt(text, pt) {
  text.setAttribute('font-size', (pt * PT).toFixed(3));
  text.setAttribute('y', (NAME.y - (NAME.pt - pt) * PT * NAME.capEm / 2).toFixed(3));
}
function fitName(text) {
  text.removeAttribute('textLength');
  text.removeAttribute('lengthAdjust');
  setNamePt(text, NAME.pt);
  const w = text.getComputedTextLength();
  if (w <= NAME.maxW) return;
  setNamePt(text, Math.max(NAME.minPt, NAME.pt * NAME.maxW / w));
  if (text.getComputedTextLength() > NAME.maxW) {
    text.setAttribute('textLength', NAME.maxW);
    text.setAttribute('lengthAdjust', 'spacingAndGlyphs');
  }
}

// Cut marks (sheet mm), light grey, only in waste: never on a card.
function marks() {
  const s = ${M.stroke}, k = '${M.colour}';
  const line = (x1, y1, x2, y2) => '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + k + '" stroke-width="' + s + '"/>';
  let out = '';
  for (const x of ${JSON.stringify(SHEET.xs)}) out += line(x, ${M.top[0]}, x, ${M.top[1]}) + line(x, ${M.bottom[0]}, x, ${M.bottom[1]}); // vertical cuts: top and bottom waste
  for (const y of ${JSON.stringify(SHEET.ys)}) out += line(${M.gutter[0]}, y, ${M.gutter[1]}, y); // horizontal cuts: in the centre gutter
  return '<svg class="marks" viewBox="0 0 210 297" xmlns="' + NS + '">' + out + '</svg>';
}

function fredokaLoaded() {
  const face = [...document.fonts].some((f) => f.family.replace(/["']/g, '') === 'Fredoka' && f.weight === '600' && f.status === 'loaded');
  return face && document.fonts.check('600 10px Fredoka');
}

function showWarnings() {
  if (!warnings.length) return;
  const list = document.getElementById('warn-list');
  warnings.forEach((w) => { const li = document.createElement('li'); li.textContent = w; list.appendChild(li); });
  document.getElementById('warn').hidden = false;
}

async function render() {
  await document.fonts.ready;
  if (!fredokaLoaded()) warnings.push('The Fredoka font did not load (no internet?). Names would be measured and printed in the wrong font. Connect to the internet and reload.');
  if (USING_SAMPLES) warnings.push('recipients.local.js was not found next to this file, so these are the SAMPLE cards with fake links.');
  const tpl = document.getElementById('card-tpl');
  const root = document.getElementById('sheets');
  for (let p = 0; p < RECIPIENTS.length; p += 4) {
    const sheet = document.createElement('div');
    sheet.className = 'sheet';
    RECIPIENTS.slice(p, p + 4).forEach((r, i) => {
      const card = tpl.content.firstElementChild.cloneNode(true);
      card.style.left = POS[i][0] + 'mm';
      card.style.top = POS[i][1] + 'mm';
      card.querySelector('[data-slot="name-value"]').textContent = r.name;
      card.querySelector('[data-slot="signature"]').textContent = r.signature || SENDER_LINE;
      fillQr(card.querySelector('[data-slot="qr"]'), r.url);
      card.dataset.url = r.url;
      if ([...r.name].length > NAME.maxChars) {
        card.dataset.flag = 'name-too-long';
        warnings.push('Card ' + (p + i + 1) + ' (sheet ' + (p / 4 + 1) + '): name "' + r.name + '" has ' + [...r.name].length + ' characters, the limit is ' + NAME.maxChars + '. Shorten it in recipients.local.js.');
      }
      sheet.appendChild(card);
    });
    sheet.insertAdjacentHTML('beforeend', marks());
    root.appendChild(sheet);
    sheet.querySelectorAll('[data-slot="name"]').forEach(fitName); // measure once in the document
  }
  showWarnings();
  document.body.dataset.ready = '1';
  document.body.dataset.warnings = warnings.length;
}
render();
</script>
</body>
</html>
`;
writeFileSync(`${ROOT}card/sheet.html`, sheetHtml);

// ---------- server/cardTemplate.generated.ts (admin "Print cards", server/cards.ts) ----------
// Same art, CSS and layout as sheet.html; the server fills name, signature and QR per card and applies the
// name rule itself (no script in the admin). The cut marks are drawn here once, from SHEET.
const markLine = (x1, y1, x2, y2) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${M.colour}" stroke-width="${M.stroke}"/>`;
const MARKS_SVG = `<svg class="marks" viewBox="0 0 ${SHEET.w} ${SHEET.h}" xmlns="http://www.w3.org/2000/svg">${
  SHEET.xs.map((x) => markLine(x, M.top[0], x, M.top[1]) + markLine(x, M.bottom[0], x, M.bottom[1])).join('')
}${SHEET.ys.map((y) => markLine(M.gutter[0], y, M.gutter[1], y)).join('')}</svg>`;
const lit = (v) => JSON.stringify(v);
const serverTemplate = `// GENERATED by design/tools/gen-card.mjs from the approved card design (docs/design/card.md). Do not edit:
// change gen-card.mjs and run \`node design/tools/gen-card.mjs\`. Used by server/cards.ts.

export const CARD = ${lit(L.card)} as const;
/** Top-left of the 4 cards on an A4 sheet, mm. */
export const SHEET_POS: readonly (readonly [number, number])[] = ${lit(SHEET.pos)};
/** Name rule (card.md section 5): baseline y and max width in mm, sizes in pt. */
export const NAME_RULE = ${lit({ maxW: L.name.maxW, pt: L.name.pt, minPt: L.name.minPt, y: L.name.y, capEm: L.name.capEm, maxChars: 20 })} as const;
/** QR box incl. 4-module quiet zone, mm. */
export const QR_BOX = ${lit({ size: L.qr.size, version: 5, ecc: 'M', quietZone: 4 })} as const;
export const COPY_EN = ${lit(COPY.en)} as const;
export const FONT_STACK = ${lit(FONT)};
export const SHEET_CSS = ${lit(SHEET_CSS)};
export const HELP_HTML = ${lit(HELP_HTML)};
/** Shared <defs> (wallpaper pattern, clip paths): once per page. */
export const DEFS = ${lit(DEFS)};
/** One card: put inside <svg class="card" viewBox="0 0 ${L.card.w} ${L.card.h}">. Placeholders: {{name}}, {{nameY}}, {{nameSize}}, {{nameFit}}, {{signature}}, {{qrViewBox}}, {{qr}}. */
export const CARD_BODY = ${lit(cardBody({ ids: false, slots: true }))};
/** The 11 cut marks of one sheet. */
export const MARKS_SVG = ${lit(MARKS_SVG)};
`;
writeFileSync(new URL('../../server/cardTemplate.generated.ts', import.meta.url), serverTemplate);
console.log('ok', cardSvg.length, sheetHtml.length, serverTemplate.length);
