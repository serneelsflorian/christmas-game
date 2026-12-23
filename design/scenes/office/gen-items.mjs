// F20: writes the christmas office's item art (design/scenes/office/items/*.svg) and easy-mode ghosts (targets/*.svg).
//   node design/scenes/office/gen-items.mjs
// F3 item rules (style guide section 2): ink outline 2.5, round joins, flat fill + one shade in the hue's deep tone
// (right / bottom) + one white highlight top-left (40 to 55 %), no ids, no text, viewBox = the item's box (no width/height).
// Colours: the theme palette in art.mjs. The big present reuses the shared art (design/assets/items/gift-final*.svg,
// targets/ghost-gift-final.svg), copied in. Original things only: no logo, brand or product look.
import { mkdirSync, writeFileSync, copyFileSync } from 'node:fs';
import { C, f, motif, BINDER, BINDER_W, BINDER_H, MUG, MUG_W, MUG_H, ORN, ORN_W, ORN_H, ORN_CAP, HAT, HAT_BRIM, HAT_POM, JUG, JUG_LID, MUGD, MUG_HANDLE } from './art.mjs';

const DIR = new URL('./', import.meta.url);
mkdirSync(new URL('items/', DIR), { recursive: true });
mkdirSync(new URL('targets/', DIR), { recursive: true });
const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">
<g stroke="${C.ink}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round">
${body.trim()}
</g>
</svg>
`;
const ghost = (w, h, d) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">
<g fill="${C.cream}" fill-opacity=".45" stroke="${C.ink}" stroke-opacity=".6" stroke-width="2" stroke-dasharray="4 4" stroke-linecap="round" stroke-linejoin="round">
<path d="${d}"/>
</g>
</svg>
`;
const items = {}, ghosts = {};
const hi = (x, y, w, h, o = 0.5) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${Math.min(w, h) / 2}" fill="${C.white}" opacity="${o}" stroke="none"/>`;

// ---------- tree-top star (30 x 30): gold, five points, a little clip under it ----------
const STAR = (() => { const p = []; for (let i = 0; i < 10; i++) { const r = i % 2 ? 5.8 : 13, a = (Math.PI / 5) * i - Math.PI / 2; p.push(`${f(15 + r * Math.cos(a))} ${f(14.6 + r * Math.sin(a))}`); } return 'M' + p.join(' L') + ' Z'; })();
items['tree-star'] = svg(30, 30, `
<rect x="12.5" y="22" width="5" height="6.6" rx="1.5" fill="${C.goldDeep}" stroke-width="2"/>
<path d="${STAR}" fill="${C.gold}"/>
<path d="M15 14.6 L27.4 10.6 L19.4 16.6 L22.6 25.2 L15 19.8 Z" fill="${C.goldDeep}" stroke="none"/>
<path d="M15 14.6 L15 1.6 M15 14.6 L2.6 10.6 M15 14.6 L7.4 25.2" stroke="${C.goldLight}" stroke-width="1.5"/>
<path d="${STAR}" fill="none"/>
<circle cx="15" cy="14.6" r="2.6" fill="${C.orange}" stroke-width="1.5"/>`);
ghosts['ghost-star'] = ghost(30, 30, STAR);

// ---------- ornaments (24 x 30): silhouette and pattern = the tag's glyph (art.mjs ORN), a shade, a highlight, a cap ----
const ORN_SHADE = {
  icicle: 'M14.6 5.6 Q17.6 6.6 17.8 10 Q17.6 17 12 29 Q15.6 17 14.6 5.6 Z',
  heart: 'M17.4 7.2 Q20.6 7.6 21.8 10 Q24 14 20.6 18.2 L12 28 L13.6 24.4 L18.6 17.4 Q21 13.4 17.4 7.2 Z',
  bauble: 'M16.6 8.2 A10.6 10.6 0 0 1 12 28.2 Q19.4 22.6 16.6 8.2 Z',
};
const orn = (k) => { const p = ORN[k]; return svg(ORN_W, ORN_H, `
<path d="${p.d}" fill="${p.hue}"/>
<path d="${ORN_SHADE[k]}" fill="${p.deep}" stroke="none"/>
${p.pattern(k === 'bauble' ? 1.5 : 2.4)}
<path d="${p.d}" fill="none"/>
${ORN_CAP()}
${k === 'bauble' ? hi(5.2, 9.6, 3, 3, 0.5) : k === 'heart' ? hi(4.6, 10.4, 2.4, 2.4, 0.5) : hi(8.6, 7.6, 2.2, 3.4, 0.5)}`); };
items['orn-heart'] = orn('heart');
items['orn-icicle'] = orn('icicle');
items['orn-bauble'] = orn('bauble');
ghosts['ghost-ornament'] = ghost(ORN_W, ORN_H, ORN.icicle.d + ' M9 3.6 H15 V8 H9 Z');

// ---------- advent calendar (46 x 58): a blue card with a hanging loop, 3 x 4 white doors, three opened (dark inside,
// door flap swung out), an orange fir over the doors ----------
{ const doors = [];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) {
    const x = 6 + c * 12, y = 20 + r * 9, open = (r === 1 && c === 2) || (r === 2 && c === 0) || (r === 3 && c === 1);
    doors.push(open
      ? `<rect x="${x}" y="${y}" width="10" height="7" rx="1.2" fill="${C.blueNight}" stroke-width="1.25"/><path d="M${x} ${y} L${x - 2.4} ${y + 1.4} V${y + 8.4} L${x} ${y + 7}" fill="${C.lt2}" stroke-width="1.25"/><circle cx="${x + 5}" cy="${y + 3.6}" r="1.4" fill="${C.goldLight}" stroke="none"/>`
      : `<rect x="${x}" y="${y}" width="10" height="7" rx="1.2" fill="${C.lt1}" stroke-width="1.25"/><circle cx="${x + 7.6}" cy="${y + 3.5}" r="0.9" fill="${C.orange}" stroke="none"/>`);
  }
  items.calendar = svg(46, 58, `
<path d="M17 6 L23 1.6 L29 6" fill="none" stroke-width="2"/>
<rect x="2.5" y="5" width="41" height="51" rx="4" fill="${C.blue}"/>
<path d="M37 5.5 H39.5 Q43.25 5.5 43.25 9 V52 Q43.25 55.75 39.5 55.75 H31 Q38 50 37 5.5 Z" fill="${C.blueDeep}" stroke="none"/>
<rect x="2.5" y="5" width="41" height="51" rx="4" fill="none"/>
${motif.fir(23, 12.4, C.orange, 1.05)}
${doors.join('')}
${hi(5.5, 8, 2.4, 9, 0.45)}`);
}
// ---------- santa hat (40 x 36): christmas red (mixed from the theme orange), a white fur brim, the tip flopped right
// with a white pompom ----------
items['santa-hat'] = svg(40, 36, `
<path d="${HAT}" fill="${C.red}"/>
<path d="M24 4 Q30 4.6 31.6 8 Q28 9 26 12.6 Q28.4 19 32.6 26.6 H26 Q24 16 24 4 Z" fill="${C.redDeep}" stroke="none"/>
<path d="${HAT}" fill="none"/>
<rect x="${HAT_BRIM[0]}" y="${HAT_BRIM[1]}" width="${HAT_BRIM[2]}" height="${HAT_BRIM[3]}" rx="4.5" fill="${C.lt1}"/>
<path d="M8 28 V31 M14 28 V31 M20 28 V31 M26 28 V31 M32 28 V31" stroke="${C.warm}" stroke-width="1.75"/>
<circle cx="${HAT_POM[0]}" cy="${HAT_POM[1]}" r="${HAT_POM[2]}" fill="${C.lt1}"/>
${hi(11, 13, 2.4, 7, 0.45)}`);
ghosts['ghost-hat'] = ghost(40, 36, HAT + ' M2 25 H36 V34 H2 Z');

// ---------- poinsettia (38 x 42): white pot with a red band, christmas-red bracts, orange inner bracts, green leaves,
// gold centre ----------
const bract = (a, len = 11, w = 4.4) => { const r = (a * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r), cx = 19, cy = 14;
  const tip = [cx + len * c, cy + len * s], l = [cx + (len * 0.45) * c - w * s, cy + (len * 0.45) * s + w * c], rr = [cx + (len * 0.45) * c + w * s, cy + (len * 0.45) * s - w * c];
  return `M${cx} ${cy} Q${f(l[0])} ${f(l[1])} ${f(tip[0])} ${f(tip[1])} Q${f(rr[0])} ${f(rr[1])} ${cx} ${cy} Z`; };
items.poinsettia = svg(38, 42, `
${[200, 340, 270].map((a) => `<path d="${bract(a, 14, 4.6)}" fill="${C.pine}"/>`).join('')}
${[-90, -18, 54, 126, 198].map((a) => `<path d="${bract(a, 12.4, 4.8)}" fill="${C.red}"/>`).join('')}
${[-54, 18, 90, 162, 234].map((a) => `<path d="${bract(a, 8.6, 3.4)}" fill="${C.orange}" stroke-width="1.75"/>`).join('')}
<g fill="${C.gold}" stroke-width="1.25"><circle cx="17.6" cy="13" r="1.8"/><circle cx="20.6" cy="13.4" r="1.8"/><circle cx="19" cy="15.8" r="1.8"/></g>
<path d="M8 25 H30 L27.4 40 H10.6 Z" fill="${C.lt1}"/>
<path d="M23 25.5 H29.5 L27 39.6 H21 Q25 33 23 25.5 Z" fill="${C.warm}" stroke="none"/>
<path d="M8 25 H30 L27.4 40 H10.6 Z" fill="none"/>
<rect x="6.5" y="24" width="25" height="5.6" rx="2" fill="${C.red}"/>
${hi(11, 30, 1.8, 7, 0.5)}`);

// ---------- desk lamp (30 x 56): round grey base, two arm bars, an orange cone shade facing down-left ----------
items['desk-lamp'] = svg(30, 56, `
<path d="M15 50 L8 30 L20 13" fill="none" stroke="${C.ink}" stroke-width="6.5"/><path d="M15 50 L8 30 L20 13" fill="none" stroke="${C.greyLight}" stroke-width="3"/>
<circle cx="8" cy="30" r="2.6" fill="${C.grey}" stroke-width="1.5"/>
<path d="M16 6 L27.4 9.4 Q28.6 13.8 25 17.6 L11.6 23.6 Q8.6 18.4 9.6 12 Z" fill="${C.orange}"/>
<path d="M22 8 L27.4 9.4 Q28.6 13.8 25 17.6 L18.6 20.6 Q25 14.6 22 8 Z" fill="${C.orangeDeep}" stroke="none"/>
<path d="M16 6 L27.4 9.4 Q28.6 13.8 25 17.6 L11.6 23.6 Q8.6 18.4 9.6 12 Z" fill="none"/>
<path d="M10.2 14.6 Q9 19 11.8 22.4" fill="none" stroke="${C.goldLight}" stroke-width="2.4"/>
<circle cx="20" cy="13" r="2.2" fill="${C.grey}" stroke-width="1.5"/>
<path d="M4 53.6 Q4 48 15 48 Q26 48 26 53.6 Z" fill="${C.grey}"/>
<path d="M19 48.4 Q26 49 26 53.4 H18 Q22 51 19 48.4 Z" fill="${C.greyDeep}" stroke="none"/>
<path d="M4 53.6 Q4 48 15 48 Q26 48 26 53.6 Z" fill="none"/>
${hi(13, 8.6, 4, 1.8, 0.5)}`);

// ---------- keyboard (64 x 20): white case seen a little from above, grey keys, a long space bar, a short cable ----------
{ const keys = [];
  for (let r = 0; r < 2; r++) for (let c = 0; c < 9; c++) keys.push(`<rect x="${f(7 + c * 5.6 + r * 1.4)}" y="${f(5.4 + r * 4.4)}" width="4.2" height="3.2" rx="0.8" fill="${C.greyLight}" stroke="none"/>`);
  items.keyboard = svg(64, 20, `
<path d="M5 4 H59 Q61.6 4 62 6.6 L62.6 15.6 Q62.6 18 60 18 H4 Q1.4 18 1.4 15.6 L2 6.6 Q2.4 4 5 4 Z" fill="${C.lt1}"/>
<path d="M52 4.6 H58.6 Q61.2 4.6 61.4 6.8 L62 15.4 Q62 17.4 59.6 17.4 H48 Q56 14 52 4.6 Z" fill="${C.warm}" stroke="none"/>
<path d="M5 4 H59 Q61.6 4 62 6.6 L62.6 15.6 Q62.6 18 60 18 H4 Q1.4 18 1.4 15.6 L2 6.6 Q2.4 4 5 4 Z" fill="none"/>
${keys.join('')}
<rect x="18" y="13.6" width="26" height="2.6" rx="1.2" fill="${C.greyLight}" stroke="none"/>
<rect x="56" y="6" width="4" height="7.4" rx="1" fill="${C.orange}" stroke="none"/>
<path d="M30 4 Q30 1 34 1.4" fill="none" stroke-width="1.75"/>`);
  ghosts['ghost-keyboard'] = ghost(64, 20, 'M5 4 H59 Q61.6 4 62 6.6 L62.6 15.6 Q62.6 18 60 18 H4 Q1.4 18 1.4 15.6 L2 6.6 Q2.4 4 5 4 Z');
}
// ---------- mouse (20 x 26): white, a grey wheel and button split, a short cable at the top ----------
const MOUSE = 'M10 5 Q17.6 5 17.6 14.6 Q17.6 24 10 24 Q2.4 24 2.4 14.6 Q2.4 5 10 5 Z';
items.mouse = svg(20, 26, `
<path d="M10 5 Q10 1.4 13 1.2" fill="none" stroke-width="1.75"/>
<path d="${MOUSE}" fill="${C.lt1}"/>
<path d="M14 7 Q17.4 9 17.4 14.6 Q17.4 23.6 10.6 23.8 Q15.6 20 14 7 Z" fill="${C.warm}" stroke="none"/>
<path d="${MOUSE}" fill="none"/>
<path d="M2.6 12.6 Q10 14 17.4 12.6 M10 5.2 V13.2" fill="none" stroke-width="1.5"/>
<rect x="8.6" y="7" width="2.8" height="4.4" rx="1.4" fill="${C.grey}" stroke-width="1.25"/>
${hi(4.6, 15, 1.8, 4.4, 0.5)}`);

// ---------- binders (22 x 48, spine view): hue body, a white label strip with the pattern twice, a finger ring ----------
const binder = (b) => svg(BINDER_W, BINDER_H, `
<rect x="2" y="2" width="18" height="44" rx="2.5" fill="${b.hue}"/>
<path d="M15 2.5 H17.4 Q19.75 2.5 19.75 5 V43 Q19.75 45.75 17.4 45.75 H15 Z" fill="${b.deep}" stroke="none"/>
<rect x="2" y="2" width="18" height="44" rx="2.5" fill="none"/>
${motif[b.m](11, 12.6, b.mc, 0.82)}${motif[b.m](11, 25, b.mc, 0.82)}
<circle cx="11" cy="37.6" r="3.6" fill="${C.lt1}" stroke-width="1.75"/><circle cx="11" cy="37.6" r="1.4" fill="${C.ink}" stroke="none"/>
${hi(4.2, 5, 1.6, 26, 0.4)}`);
items['binder-dots'] = binder(BINDER.dots);
items['binder-slash'] = binder(BINDER.slash);
items['binder-checks'] = binder(BINDER.checks);
ghosts['ghost-binder'] = ghost(BINDER_W, BINDER_H, 'M4.5 2 H17.5 Q20 2 20 4.5 V43.5 Q20 46 17.5 46 H4.5 Q2 46 2 43.5 V4.5 Q2 2 4.5 2 Z');

// ---------- mugs (30 x 28): hue body, white rim, a loop handle on the right, the motif on the front (art.mjs MUGD,
// MUG_HANDLE: the handle's ink edge stays inside the 30-unit box, review B4) ----------
const mug = (m) => svg(MUG_W, MUG_H, `
<path d="${MUG_HANDLE}" fill="none" stroke="${C.ink}" stroke-width="6"/><path d="${MUG_HANDLE}" fill="none" stroke="${m.hue}" stroke-width="2.4"/>
<path d="${MUGD}" fill="${m.hue}"/>
<path d="M17 5.5 H21.75 V22 Q21.75 25.75 18 25.75 H12 Q18 22 17 5.5 Z" fill="${m.deep}" stroke="none"/>
<path d="${MUGD}" fill="none"/>
<rect x="1.5" y="3" width="21.5" height="4.4" rx="2" fill="${C.lt1}"/>
${motif[m.m](11.8, 16, m.mc, 1.15)}
${hi(4.6, 9.6, 1.8, 8, 0.45)}`);
items['mug-flake'] = mug(MUG.flake);
items['mug-fir'] = mug(MUG.fir);
items['mug-waves'] = mug(MUG.waves);
ghosts['ghost-mug'] = ghost(MUG_W, MUG_H, MUGD + ' ' + MUG_HANDLE + ' Z');

// ---------- kitchen roll (44 x 24): a white roll lying on its side, the core on the left end, a loose sheet edge ----------
items['paper-roll'] = svg(44, 24, `
<path d="M8 3 H37 Q42 3 42 12 Q42 21 37 21 H8 Z" fill="${C.lt1}"/>
<path d="M30 3.4 H37 Q41.6 3.4 41.6 12 Q41.6 20.6 37 20.6 H26 Q34 16 30 3.4 Z" fill="${C.warm}" stroke="none"/>
<path d="M8 3 H37 Q42 3 42 12 Q42 21 37 21 H8 Z" fill="none"/>
<path d="M17 3.4 V20.6 M28 3.4 V20.6" stroke="${C.warmDeeper}" stroke-width="1.5" stroke-dasharray="1.5 2.4"/>
<ellipse cx="8" cy="12" rx="5.4" ry="9" fill="${C.lt2}"/>
<ellipse cx="8" cy="12" rx="2.4" ry="4" fill="${C.kraft}" stroke-width="1.75"/>
<path d="M36 21 Q38 23 33 23 H24 Q26 22 26 21" fill="${C.lt1}" stroke-width="1.75"/>
${hi(13, 5.6, 14, 1.8, 0.5)}`);

// ---------- coffee jug (30 x 36): an empty glass carafe (it lies tipped on the floor, review A20): pale glass, a dry
// coffee ring near the bottom, a grey lid and handle (the handle's ink edge stays inside the box, B4) ----------
items['coffee-jug'] = svg(30, 36, `
<path d="M19.6 13 H22 Q26.4 13 26.4 19 V25 Q26.4 29 22.6 29" fill="none" stroke="${C.ink}" stroke-width="6.4"/><path d="M19.6 13 H22 Q26.4 13 26.4 19 V25 Q26.4 29 22.6 29" fill="none" stroke="${C.grey}" stroke-width="2.6"/>
<path d="${JUG}" fill="${C.bluePale}"/>
<path d="M16.6 14 Q22.6 19.6 22.2 26 Q21.6 32 14.6 32.6 Q20 28 16.6 14 Z" fill="${C.blueLight}" opacity=".35" stroke="none"/>
<path d="M5.2 28.4 Q13.6 30.6 22 28.4" fill="none" stroke="${C.woodDeep}" stroke-width="1.5"/>
<path d="${JUG}" fill="none"/>
<rect x="${JUG_LID[0]}" y="${JUG_LID[1]}" width="${JUG_LID[2]}" height="${JUG_LID[3]}" rx="2.4" fill="${C.grey}"/>
<path d="M14 5 H19.6" stroke="${C.greyLight}" stroke-width="1.5"/>
<path d="M4 6 L1.6 7.6" stroke-width="2.25"/>
${hi(7.4, 14.6, 2, 8, 0.7)}`);
ghosts['ghost-jug'] = ghost(30, 36, JUG + ' M4 4 H21 V10 H4 Z');

// ---------- ream of paper (40 x 22): a block of paper in a blue wrapper with a white band, sheet edges at the end ----------
items['paper-ream'] = svg(40, 22, `
<path d="M3 6 L9 2 H37 L37.6 16 L32 20.4 H3 Z" fill="${C.blueLight}"/>
<path d="M31.6 6 L37 2 L37.6 16 L32 20.4 Z" fill="${C.lt1}" stroke-width="1.75"/>
<path d="M33 8 L36.6 5.4 M33 11 L36.8 8.4 M33 14 L36.8 11.4" stroke="${C.warmDeeper}" stroke-width="1.25"/>
<path d="M3 6 H31.6 V20.4" fill="none" stroke-width="1.75"/>
<path d="M14 6 V20.4 H22 V6 Z M14 6 L20 2 H28 L22 6 Z" fill="${C.lt1}" stroke-width="1.5"/>
<path d="M3 6 L9 2 H37 L37.6 16 L32 20.4 H3 Z" fill="none"/>
${hi(5, 9, 6, 1.8, 0.5)}`);

// ---------- decoys: belong nowhere in the office (no paper tray, no pen cup, no snack drawer), so they go in the bin ----
// crumpled memo (snow, grey crease lines)
const BALL = 'M6 7 Q9 2 15 3.4 Q20 1.6 23.6 6 Q27.4 10 25.6 15 Q27 20 22 22.8 Q17 25.4 12 23.6 Q6 24.6 3.6 19.6 Q0.8 15 3.4 11 Q3 8.6 6 7 Z';
items['memo-ball'] = svg(28, 26, `
<path d="${BALL}" fill="${C.snow}"/>
<path d="M22 6 Q27 10 25.4 15 Q26.6 20 22 22.6 Q17 25 12 23.4 Q19 20 22 6 Z" fill="${C.warm}" stroke="none"/>
<path d="M7 9 L12 13 L9 18 M12 13 L18 11 L21 15 M15 4.4 L14 9 M18 11 L17 19 L12 21" fill="none" stroke="${C.warmDeeper}" stroke-width="1.75"/>
<path d="${BALL}" fill="none"/>
${hi(6.4, 9, 4, 2, 0.5)}`);
// empty crisp packet (30 x 26): a crumpled pine-green bag with a crimped top and a cream band
const BAG = 'M4 6 L26 5 Q27.6 14 25 24 Q15 25.6 5 24 Q2.4 14 4 6 Z';
items['crisp-packet'] = svg(30, 26, `
<path d="${BAG}" fill="${C.pineLight}"/>
<path d="M20 6 L26 5 Q27.6 14 25 24 Q21 24.6 17 24.6 Q24 16 20 6 Z" fill="${C.pine}" stroke="none"/>
<path d="M4.6 12 Q15 15 26.4 11.4 L26.4 17 Q15 20 4.8 17.6 Z" fill="${C.cream}" stroke-width="1.75"/>
<path d="${BAG}" fill="none"/>
<path d="M3.4 2.6 L5 5.6 L7 2.6 L9 5.6 L11 2.6 L13 5.6 L15 2.6 L17 5.6 L19 2.6 L21 5.6 L23 2.6 L25 5.4 L27 2.4" fill="none" stroke-width="1.75"/>
<path d="M9 8 L12 10 M18 20 L21 21" stroke="${C.pineDeep}" stroke-width="1.5"/>
${hi(6.4, 7.6, 1.8, 3.6, 0.5)}`);
// dried-out pen (40 x 20): a dusk-purple pen lying at a slant, its cap off beside it, a dry scratch line
items['dry-pen'] = svg(40, 20, `
<path d="M6 15 Q10 11 13 15 T20 14" fill="none" stroke="${C.dusk}" stroke-width="1.5" stroke-dasharray="1.5 2.6" opacity=".7"/>
<g transform="rotate(-14 20 8)"><path d="M8 5 H30 Q32 5 32 7 V10 Q32 12 30 12 H8 L3 8.5 Z" fill="${C.dusk}"/>
<path d="M3 8.5 L8 5 V12 Z" fill="${C.cream}" stroke-width="1.75"/><path d="M1.6 8.5 L3.4 7.6 V9.4 Z" fill="${C.ink}" stroke="none"/>
<path d="M24 9.6 H31.4 V10.4 Q31.4 11.6 30 11.6 H22 Z" fill="${C.ink}" opacity=".35" stroke="none"/>
<path d="M8 5 H30 Q32 5 32 7 V10 Q32 12 30 12 H8 L3 8.5 Z" fill="none"/></g>
<rect x="27" y="13" width="11" height="5.4" rx="2.4" fill="${C.dusk}" stroke-width="2"/>
<path d="M29 13.2 V18" stroke="${C.cream}" stroke-width="1.5"/>
${hi(11, 6.6, 8, 1.6, 0.45)}`);
// pulled christmas cracker (40 x 22): two torn halves, kraft with a dusk band and cream crimped ends (christmas rubbish,
// no home in the office; no group uses kraft, dusk or cream; review A9 replaced the rubber band ball)
items.cracker = svg(40, 22, `
<path d="M7.4 8.2 L2.2 4.4 Q0.8 11 2.2 17.6 L7.4 13.8 Z" fill="${C.cream}"/>
<path d="M7.4 6 H18.6 L16.8 8.6 L19.2 11 L17 13.4 L18.6 16 H7.4 Z" fill="${C.kraft}"/>
<path d="M7.8 13.2 H17.2 L18.6 15.6 H7.8 Z" fill="${C.kraftDeep}" stroke="none"/>
<rect x="10.6" y="6" width="3.6" height="10" fill="${C.dusk}" stroke-width="1.5"/>
<path d="M7.4 6 H18.6 L16.8 8.6 L19.2 11 L17 13.4 L18.6 16 H7.4 Z" fill="none"/>
<g transform="translate(-0.6 -1) rotate(10 30 13)">
<path d="M32.6 10.2 L37.8 6.4 Q39.2 13 37.8 19.6 L32.6 15.8 Z" fill="${C.cream}"/>
<path d="M32.6 8 H22.4 L24 10.4 L21.8 12.8 L23.8 15.2 L22.4 18 H32.6 Z" fill="${C.kraft}"/>
<path d="M32.2 15.2 H23.4 L22.6 17.6 H32.2 Z" fill="${C.kraftDeep}" stroke="none"/>
<rect x="26.4" y="8" width="3.6" height="10" fill="${C.dusk}" stroke-width="1.5"/>
<path d="M32.6 8 H22.4 L24 10.4 L21.8 12.8 L23.8 15.2 L22.4 18 H32.6 Z" fill="none"/>
</g>
${hi(8.6, 7.6, 1.6, 4, 0.5)}`);

for (const [id, s] of Object.entries(items)) writeFileSync(new URL(`items/${id}.svg`, DIR), s);
for (const [id, s] of Object.entries(ghosts)) writeFileSync(new URL(`targets/${id}.svg`, DIR), s);
const shared = new URL('../../assets/', DIR);
copyFileSync(new URL('items/gift-final.svg', shared), new URL('items/gift-final.svg', DIR));
copyFileSync(new URL('items/gift-final-open.svg', shared), new URL('items/gift-final-open.svg', DIR));
copyFileSync(new URL('targets/ghost-gift-final.svg', shared), new URL('targets/ghost-gift-final.svg', DIR));
console.log('office items', Object.keys(items).length + 2, 'ghosts', Object.keys(ghosts).length + 1);
