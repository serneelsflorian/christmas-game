// F13: writes the kids' bedroom's item art (design/scenes/bedroom/items/*.svg) and easy-mode ghosts (targets/*.svg).
//   node design/scenes/bedroom/gen-items.mjs
// F3 item rules (style guide section 2): ink outline 2.5, round joins, flat fill + one shade in the hue's deep tone
// (right / bottom) + one white highlight top-left (40 to 55 %), no ids, no text, viewBox = the item's box (no width/height).
// The big present reuses the shared art (design/assets/items/gift-final*.svg, targets/ghost-gift-final.svg), copied in.
// Original toys only: no licensed character or brand look.
import { mkdirSync, writeFileSync, copyFileSync } from 'node:fs';
import { C, f, motif, BOOK, PLUSH, PLUSH_W, PLUSH_H, ORN, ORN_W, ORN_H } from './art.mjs';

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

// ---------- teddy bear (38 x 46): honey bear sitting, berry scarf ----------
const TEDDY = 'M8.5 3 A4.6 4.6 0 0 1 14.6 6.4 Q19 5 23.4 6.4 A4.6 4.6 0 0 1 29.5 3 A4.6 4.6 0 0 1 30.2 11 Q31.6 14 30.8 17.6 Q29.6 21.6 26 23.4 Q31.4 25.6 33 31 Q37 31 36.4 36 Q35.4 40 31.8 39.4 Q33 44.4 27.6 44.6 Q22.8 44.4 22.6 41.6 H15.4 Q15.2 44.4 10.4 44.6 Q5 44.4 6.2 39.4 Q2.6 40 1.6 36 Q1 31 5 31 Q6.6 25.6 12 23.4 Q8.4 21.6 7.2 17.6 Q6.4 14 7.8 11 A4.6 4.6 0 0 1 8.5 3 Z';
items.teddy = svg(38, 46, `
<path d="${TEDDY}" fill="${C.woodLight}"/>
<path d="M27 8 Q32 13 30 19 Q28 23 22 24 Q28 18 27 8 Z M30 27 Q36 30 35.4 36 Q34 39 31.6 38.6 Q33.6 33 30 27 Z" fill="${C.wood}" stroke="none"/>
<g fill="${C.cream}" stroke="none"><circle cx="11" cy="6.6" r="2"/><circle cx="27" cy="6.6" r="2"/><ellipse cx="19" cy="34" rx="6.5" ry="6"/><ellipse cx="10.6" cy="40.6" rx="3.2" ry="2.4"/><ellipse cx="27.4" cy="40.6" rx="3.2" ry="2.4"/></g>
<ellipse cx="19" cy="17.6" rx="5" ry="3.8" fill="${C.cream}" stroke-width="1.75"/>
<path d="M17.6 16.4 H20.4 L19 18 Z" fill="${C.ink}" stroke-width="1.5"/>
<g fill="${C.ink}" stroke="none"><circle cx="14.6" cy="12.6" r="1.6"/><circle cx="23.4" cy="12.6" r="1.6"/></g>
<path d="${TEDDY}" fill="none"/>
<path d="M10.6 22.6 Q19 27.6 27.4 22.6 L28.2 26.4 Q19 31 9.8 26.4 Z" fill="${C.berry}"/>
<path d="M22 26.6 L25.8 33.6 L20.6 32.4 Z" fill="${C.berry}" stroke-width="1.75"/>
${hi(10, 9, 2, 4, 0.45)}`);
ghosts['ghost-teddy'] = ghost(38, 46, TEDDY);

// ---------- christmas stocking (32 x 62): berry, cream cuff, heel and toe, hanging loop ----------
const STOCK = 'M6 12 H24 V36 Q24 40 27 43 Q31 47 29.6 53 Q27.6 59.6 19 59.6 H11 Q3 59.6 3 52 Q3 46.6 8 44.4 Q6 41 6 37 Z';
items.stocking = svg(32, 62, `
<path d="${STOCK}" fill="${C.berry}"/>
<path d="M20 13 H23.75 V36 Q23.75 40 26.75 43 Q30.75 47 29.35 53 Q27.4 59.35 19 59.35 H15 Q24 56 24 50 Q24 44 20 40 Z" fill="${C.berryDeep}" stroke="none"/>
<path d="M3.4 51 Q3.4 46.4 8.4 44.6 Q12 47 12 53 Q12 57 11 59.4 Q3.4 59 3.4 51 Z" fill="${C.cream}" stroke-width="1.75"/>
<path d="M24 37 Q24 40 27 43 Q30.4 46.4 29.8 51 Q24 50 22.6 45 Q21.6 41 24 37 Z" fill="${C.cream}" stroke-width="1.75"/>
<path d="${STOCK}" fill="none"/>
<rect x="3.5" y="5" width="23" height="11" rx="3" fill="${C.cream}"/>
<path d="M7 8.5 V13 M11 8.5 V13 M15 8.5 V13 M19 8.5 V13 M23 8.5 V13" stroke="${C.creamDeep}" stroke-width="1.75"/>
<path d="M24 5.5 Q26 0.8 28.6 2.4 Q30.4 4 26.6 7" fill="none" stroke-width="2.25"/>
${hi(8.5, 19, 2.6, 10, 0.45)}`);
ghosts['ghost-stocking'] = ghost(32, 62, `${STOCK} M3.5 5 H26.5 V16 H3.5 Z`);

// ---------- tree-top star (30 x 30): gold, five points, a little clip under it ----------
const STAR = (() => { const p = []; for (let i = 0; i < 10; i++) { const r = i % 2 ? 5.8 : 13, a = (Math.PI / 5) * i - Math.PI / 2; p.push(`${f(15 + r * Math.cos(a))} ${f(14.6 + r * Math.sin(a))}`); } return 'M' + p.join(' L') + ' Z'; })();
items['tree-star'] = svg(30, 30, `
<rect x="12.5" y="22" width="5" height="6.6" rx="1.5" fill="${C.goldDeep}" stroke-width="2"/>
<path d="${STAR}" fill="${C.gold}"/>
<path d="M15 14.6 L27.4 10.6 L19.4 16.6 L22.6 25.2 L15 19.8 Z" fill="${C.goldDeep}" stroke="none"/>
<path d="M15 14.6 L15 1.6 M15 14.6 L2.6 10.6 M15 14.6 L7.4 25.2" stroke="${C.goldLight}" stroke-width="1.5"/>
<path d="${STAR}" fill="none"/>
<circle cx="15" cy="14.6" r="2.6" fill="${C.cream}" stroke-width="1.5"/>`);
ghosts['ghost-star'] = ghost(30, 30, STAR);

// ---------- slippers (52 x 28): a pair in profile, toes right (heel, toe box, fluffy cream cuff, a pompom on the toe),
// frost-deep like the mat they belong on; never berry and never round (review B10: the old berry domes read as baubles) ----------
const SLIP = (x, y) => `M${x + 1.4} ${y - 2.4} Q${x} ${y - 9.6} ${x + 4} ${y - 11.6} L${x + 14} ${y - 12} Q${x + 24} ${y - 14.6} ${x + 30} ${y - 8.6} Q${x + 34.4} ${y - 4.6} ${x + 32.6} ${y - 1.4} Q${x + 31.6} ${y} ${x + 28} ${y} H${x + 3.4} Q${x + 1.4} ${y} ${x + 1.4} ${y - 2.4} Z`;
const slipper = (x, y) => `<path d="${SLIP(x, y)}" fill="${C.frostDeep}"/>
<path d="M${x + 24} ${y - 11.4} Q${x + 33.6} ${y - 5.6} ${x + 32.4} ${y - 1.6} Q${x + 31.4} ${y - 0.25} ${x + 28} ${y - 0.25} H${x + 18} Q${x + 30} ${y - 3} ${x + 24} ${y - 11.4} Z" fill="${C.soot}" stroke="none" opacity=".55"/>
<path d="M${x + 1.6} ${y - 1.6} H${x + 32.2}" stroke="${C.soot}" stroke-width="3"/>
<path d="${SLIP(x, y)}" fill="none"/>
<path d="M${x + 2.4} ${y - 10.4} Q${x + 3} ${y - 14.6} ${x + 8.6} ${y - 14.2} Q${x + 14.6} ${y - 14.6} ${x + 16} ${y - 11} Q${x + 15} ${y - 8} ${x + 9} ${y - 8.4} Q${x + 3} ${y - 7.8} ${x + 2.4} ${y - 10.4} Z" fill="${C.cream}" stroke-width="1.75"/>
<circle cx="${x + 25}" cy="${y - 12.6}" r="3.6" fill="${C.cream}" stroke-width="1.75"/>
${hi(x + 18, y - 9.4, 5, 1.8, 0.45)}`;
items.slippers = svg(52, 28, slipper(2, 19.6) + slipper(16.4, 26.4));

// ---------- letter to Santa (34 x 24): cream envelope, berry heart seal, gold star stamp ----------
items.letter = svg(34, 24, `
<rect x="2" y="2.5" width="30" height="19.5" rx="2.5" fill="${C.cream}"/>
<path d="M2.5 21.5 L13 12 M31.5 21.5 L21 12" fill="none" stroke="${C.creamDeep}" stroke-width="2"/>
<path d="M27 3 H29.5 Q31.75 3 31.75 5 V19.5 Q31.75 21.75 29.5 21.75 H27 Z" fill="${C.creamDeep}" stroke="none"/>
<path d="M2.5 3.5 L17 14 L31.5 3.5" fill="none" stroke-width="2"/>
<rect x="2" y="2.5" width="30" height="19.5" rx="2.5" fill="none"/>
${motif.heart(17, 13.6, C.berry, 0.9)}<path transform="translate(17 13.6) scale(.9)" d="M0 4.6 L-4.2 0.4 Q-5.8 -1.6 -4.4 -3.4 Q-2.4 -5.4 0 -2.6 Q2.4 -5.4 4.4 -3.4 Q5.8 -1.6 4.2 0.4 Z" fill="none" stroke-width="1.5"/>
<rect x="24" y="5.5" width="5.4" height="6" rx="1" fill="${C.goldLight}" stroke-width="1.25"/>
${hi(4.5, 16, 5, 2, 0.5)}`);

// ---------- toy train engine (50 x 34): faces left (the coupling is on its right); pine boiler, berry-free, gold trim ----------
const ENG = 'M4 17 Q4 13 8 13 H10 V6 Q10 4 12 4 H17 Q19 4 19 6 V13 H30 V5 Q30 3 32 3 H45 Q47 3 47 5 V27 H3 V20 Z';
items.engine = svg(50, 34, `
<path d="M7 13 H30 V27 H4 V17 Q4 13 7 13 Z" fill="${C.pine}"/>
<rect x="10" y="4" width="9" height="10" rx="2" fill="${C.woodDark}"/>
<path d="M8.5 4 H20.5" stroke-width="3"/>
<rect x="30" y="7" width="17" height="20" rx="2" fill="${C.pine}"/>
<rect x="33.5" y="10" width="10" height="8" rx="1.5" fill="${C.cream}" stroke-width="1.75"/>
<path d="M28.6 3 H48.4 Q49 6.5 46 6.5 H31 Q28 6.5 28.6 3 Z" fill="${C.pineDeep}"/>
<path d="M42 19.5 H46.75 V26.75 H34 Q41 25 42 19.5 Z" fill="${C.pineDeep}" stroke="none"/>
<path d="M6 17 H29 M6 22 H29" stroke="${C.gold}" stroke-width="2"/>
<path d="M7 13 H30 V27 H4 V17 Q4 13 7 13 Z" fill="none"/>
<circle cx="4" cy="20" r="2.6" fill="${C.goldLight}" stroke-width="1.75"/>
<rect x="1.5" y="26" width="47" height="3" rx="1.5" fill="${C.woodDark}" stroke-width="1.5"/>
${[[11, 27.5, 5], [23, 27.5, 5], [39, 26.6, 6]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${C.soot}"/><circle cx="${x}" cy="${y}" r="1.6" fill="${C.gold}" stroke="none"/>`).join('')}
${hi(8, 15, 8, 1.8, 0.5)}`);
ghosts['ghost-engine'] = ghost(50, 34, 'M4 17 Q4 13 8 13 H10 V6 Q10 4 12 4 H17 Q19 4 19 6 V13 H30 V5 Q30 3 32 3 H46 Q48.4 3 48.4 5 V30 Q48.4 32.6 39 32.6 Q32 32.6 30 30 H28 Q26 32.6 17 32.6 Q6 32.6 4.6 30 H1.5 V20 Z');

// ---------- plate of cookies (40 x 24): cream plate (seen from the side) with three gingery cookies ----------
items.cookies = svg(40, 24, `
${[[11, 10.6], [29, 10.6], [20, 8.6]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7.2" fill="${C.woodLight}"/><path d="M${x + 3} ${y - 5.6} A7.2 7.2 0 0 1 ${x + 3.4} ${y + 6.2} Q${x + 6} ${y} ${x + 3} ${y - 5.6} Z" fill="${C.wood}" stroke="none"/><g fill="${C.woodDark}" stroke="none"><circle cx="${x - 2.4}" cy="${y - 2}" r="1.3"/><circle cx="${x + 2}" cy="${y + 1}" r="1.3"/><circle cx="${x - 1.4}" cy="${y + 3.2}" r="1.1"/></g>`).join('')}
<path d="M2 16 Q2 22 20 22 Q38 22 38 16 Z" fill="${C.cream}"/>
<path d="M30 18.6 Q37.6 18.2 37.75 16.2 Q36.6 21.6 22 21.75 Q28.6 21 30 18.6 Z" fill="${C.creamDeep}" stroke="none"/>
<path d="M2 16 Q2 22 20 22 Q38 22 38 16 Z" fill="none"/>
<path d="M1.6 16 H38.4" stroke-width="2.5"/>
<path d="M6 18.4 Q20 20.6 34 18.4" fill="none" stroke="${C.frost}" stroke-width="1.75"/>
${hi(7, 5.6, 2, 3, 0.5)}`);

// ---------- glass of milk (22 x 34): a tumbler, cream milk, frost glass ----------
items.milk = svg(22, 34, `
<path d="M3 5 H19 L17 31 Q17 32 16 32 H6 Q5 32 5 31 Z" fill="${C.frostLight}"/>
<path d="M3.8 11 H18.2 L17 31 Q17 32 16 32 H6 Q5 32 5 31 Z" fill="${C.cream}"/>
<path d="M14 11.5 H17.8 L16.75 31 Q16.6 31.75 15.6 31.75 H12 Q15 24 14 11.5 Z" fill="${C.creamDeep}" stroke="none"/>
<path d="M3.8 11 Q11 13.4 18.2 11" fill="none" stroke-width="1.75"/>
<path d="M3 5 H19 L17 31 Q17 32 16 32 H6 Q5 32 5 31 Z" fill="none"/>
<ellipse cx="11" cy="5" rx="8" ry="2" fill="${C.frostLight}" stroke-width="2"/>
${hi(6, 13, 2, 10, 0.55)}`);

// ---------- moon nightlight (26 x 30): gold crescent with a little star, on a cream plug ----------
const MOON = 'M15 2 A11 11 0 1 0 24 19 A8.6 8.6 0 0 1 15 2 Z';
items.nightlight = svg(26, 30, `
<rect x="6" y="20" width="14" height="8.5" rx="3" fill="${C.cream}"/>
<path d="M16 20.5 H17.5 Q19.75 20.5 19.75 23 V25.5 Q19.75 28.25 17.5 28.25 H14 Z" fill="${C.creamDeep}" stroke="none"/>
<rect x="6" y="20" width="14" height="8.5" rx="3" fill="none"/>
<path d="${MOON}" fill="${C.gold}"/>
<path d="M4.6 13 Q6 20.6 14 22 Q20 22.6 24 19 Q19 25 12 23.6 Q5 21.6 4.6 13 Z" fill="${C.goldDeep}" stroke="none"/>
<path d="${MOON}" fill="none"/>
${motif.star(20.2, 7.2, C.goldLight, 0.62)}
${hi(6.6, 8, 2, 5, 0.55)}`);
ghosts['ghost-nightlight'] = ghost(26, 30, MOON + ' M6 20 H20 V28.5 H6 Z');

// ---------- dressing gown (44 x 96): pine, cream collar and cuffs, a belt, a hanging loop ----------
const GOWN = 'M16 8 Q22 4 28 8 L38 14 Q42 16 42 22 L42.6 56 Q42.6 60 38.6 60 H36.8 L38 92 Q38 94 36 94 H8 Q6 94 6 92 L7.2 60 H5.4 Q1.4 60 1.4 56 L2 22 Q2 16 6 14 Z';
items.gown = svg(44, 96, `
<path d="${GOWN}" fill="${C.pine}"/>
<path d="M33 13 L38 14 Q42 16 42 22 L42.4 56 Q42.4 59.75 38.6 59.75 H36.8 L37.75 92 Q37.75 93.75 36 93.75 H28 Q34 80 33 13 Z" fill="${C.pineDeep}" stroke="none"/>
<path d="${GOWN}" fill="none"/>
<path d="M9 60 L10 24 M35 60 L34 24" fill="none" stroke="${C.pineDeep}" stroke-width="2"/>
<path d="M16 8 L22 40 L28 8" fill="none" stroke="${C.ink}" stroke-width="7"/><path d="M16 8 L22 40 L28 8" fill="none" stroke="${C.cream}" stroke-width="4"/>
<path d="M22 40 L27 92" stroke-width="2"/>
<rect x="1.6" y="53" width="7" height="7" rx="2" fill="${C.cream}" stroke-width="2"/><rect x="35.4" y="53" width="7" height="7" rx="2" fill="${C.cream}" stroke-width="2"/>
<rect x="5" y="45" width="34" height="6" rx="2.5" fill="${C.cream}" stroke-width="2"/>
<path d="M24 51 L22 62 M28 51 L30 61" stroke="${C.ink}" stroke-width="5"/><path d="M24 51 L22 62 M28 51 L30 61" stroke="${C.cream}" stroke-width="2.4"/>
<rect x="28" y="66" width="8" height="9" rx="2" fill="${C.pineDeep}" stroke-width="1.75"/>
<path d="M19.6 6 Q22 0.6 24.4 6" fill="none" stroke-width="2.25"/>
${hi(6, 22, 2.4, 14, 0.4)}`);
ghosts['ghost-gown'] = ghost(44, 96, GOWN);

// ---------- books (spine view, standing): hue body, cream bands top and bottom, the pattern between ----------
const bookSpine = (b) => {
  const { w, h } = b, n = h >= 48 ? 3 : 2;
  const ys = Array.from({ length: n }, (_, i) => 12 + (i + 0.5) * ((h - 24) / n));
  return svg(w, h, `
<rect x="2" y="2" width="${w - 4}" height="${h - 4}" rx="3" fill="${b.hue}"/>
<path d="M${w - 6} 2.5 H${w - 5} Q${w - 2.25} 2.5 ${w - 2.25} 5 V${h - 5} Q${w - 2.25} ${h - 2.25} ${w - 5} ${h - 2.25} H${w - 6} Z" fill="${b.deep}" stroke="none"/>
<rect x="2" y="2" width="${w - 4}" height="${h - 4}" rx="3" fill="none"/>
<path d="M3 8 H${w - 3} M3 ${h - 8} H${w - 3}" stroke="${C.cream}" stroke-width="2.5"/>
${ys.map((y) => motif[b.m](w / 2 - 0.5, y, b.mc, 1)).join('')}
${hi(4.4, 10, 1.8, h - 22, 0.4)}`);
};
items['book-dots'] = bookSpine(BOOK.dots);
items['book-bands'] = bookSpine(BOOK.bands);
items['book-stars'] = bookSpine(BOOK.stars);
ghosts['ghost-book'] = ghost(22, 50, 'M5 2 H17 Q20 2 20 5 V45 Q20 48 17 48 H5 Q2 48 2 45 V5 Q2 2 5 2 Z');

// ---------- plush animals (32 x 40): outline = the cubby's silhouette ----------
const plush = (k, body, deep, extra) => svg(PLUSH_W, PLUSH_H, `
<path d="${PLUSH[k]}" fill="${body}"/>
${deep}
${extra}
<path d="${PLUSH[k]}" fill="none"/>`);
items['plush-bunny'] = plush('bunny', C.frostLight,
  `<path d="M22 15.4 Q25.4 18 25 22 Q30 27 28.4 34 Q30.2 38.4 25.6 38.6 H20 Q27 32 22 15.4 Z" fill="${C.frost}" stroke="none"/>`,
  `<path d="M9.4 12.6 Q7.6 8.6 8.4 4.6 Q9.6 3.6 10.6 4.8 Q12.2 7.6 12.4 12 Z M22.6 12.6 Q24.4 8.6 23.6 4.6 Q22.4 3.6 21.4 4.8 Q19.8 7.6 19.6 12 Z" fill="${C.dawn}" stroke="none"/>
<ellipse cx="16" cy="30.4" rx="6.6" ry="6" fill="${C.cream}" stroke="none"/>
<g fill="${C.ink}" stroke="none"><circle cx="12.6" cy="17.4" r="1.5"/><circle cx="19.4" cy="17.4" r="1.5"/></g>
<path d="M14.6 19.6 H17.4 L16 21.2 Z" fill="${C.berryLight}" stroke-width="1.25"/>
${hi(7.6, 16, 1.8, 4, 0.5)}`);
items['plush-penguin'] = plush('penguin', C.soot,
  `<path d="M22 4.6 Q25.6 7 26 13 Q26 18 27 21 L30.4 27.4 Q27.4 26 26.6 26 Q26.4 33.6 23.8 36.4 Q24 28 22 4.6 Z" fill="${C.woodDark}" stroke="none"/>`,
  `<path d="M16 10.6 Q22.4 11.6 22.4 22 Q22.4 33 16 35.4 Q9.6 33 9.6 22 Q9.6 11.6 16 10.6 Z" fill="${C.cream}" stroke-width="1.75"/>
<g fill="${C.ink}" stroke="none"><circle cx="13" cy="9.6" r="1.5"/><circle cx="19" cy="9.6" r="1.5"/></g>
<path d="M13.6 12.4 H18.4 L16 15.4 Z" fill="${C.gold}" stroke-width="1.5"/>
<path d="M7.6 38.6 L9.4 35.6 H14 L15 38.6 Z M17 38.6 L18 35.6 H22.6 L24.4 38.6 Z" fill="${C.gold}" stroke-width="1.5"/>
${hi(8.4, 6.6, 1.8, 6, 0.4)}`);
items['plush-reindeer'] = plush('reindeer', C.wood,
  `<path d="M21 21 Q28.4 24 28.4 31.4 Q29.8 37 25.8 38.6 H20 Q26 32 21 21 Z M20.4 9 Q24.6 13 23.6 17.4 Q22.6 19.4 21 20.4 Q22.6 15 20.4 9 Z" fill="${C.woodDeep}" stroke="none"/>`,
  `<path d="M8.6 11.6 L4.4 7.4 L2.4 8.6 L1.4 5.6 L4.4 4.6 L3.4 1.6 L6.4 1.2 L7.6 4.2 L10.8 8.6 Z M23.4 11.6 L27.6 7.4 L29.6 8.6 L30.6 5.6 L27.6 4.6 L28.6 1.6 L25.6 1.2 L24.4 4.2 L21.2 8.6 Z" fill="${C.woodLight}" stroke-width="1.75"/>
<ellipse cx="16" cy="31" rx="6" ry="5.6" fill="${C.cream}" stroke="none"/>
<g fill="${C.ink}" stroke="none"><circle cx="12.6" cy="13" r="1.5"/><circle cx="19.4" cy="13" r="1.5"/></g>
<circle cx="16" cy="17.2" r="2.8" fill="${C.berry}" stroke-width="1.5"/>
${hi(9.6, 11, 1.6, 4, 0.45)}`);
ghosts['ghost-plush'] = ghost(PLUSH_W, PLUSH_H, PLUSH.bunny);

// ---------- ornaments (24 x 28): silhouette and pattern = the tag's glyph (art.mjs ORN), plus one shade and a
// highlight; a hanging loop (and on the pinecone a gold cap) at the top centre ----------
const ORN_SHADE = {
  cone: 'M15.4 8 Q20.6 8 19 10.4 L16.6 11 Q21.8 11.6 20.4 14.4 L17.4 15 Q21.2 15.8 19.8 18.6 L17 19.2 Q19.4 19.8 18 22.6 L15.8 23.2 Q16.8 23.6 15.4 25.8 L12.4 27.2 Q16.6 18 15.4 8 Z',
  bird: 'M19.4 12 Q22.8 16.6 21.4 21 Q19 25.6 13.4 26.2 Q20 22 19.4 12 Z',
  bell: 'M15 9 Q18.2 10 18.6 14.6 Q18.8 20.2 22.4 22.6 Q23.4 24.6 21 24.8 H14.6 Q19.4 20 15 9 Z',
};
const LOOP = '<path d="M10.4 2.8 A1.8 1.8 0 1 1 13.6 2.8" fill="none" stroke-width="1.75"/>';
const orn = (k) => { const p = ORN[k]; return svg(ORN_W, ORN_H, `
${LOOP}
${k === 'bird' ? '<path d="M12 3.6 V8" stroke-width="1.75"/>' : ''}
<path d="${p.d}" fill="${p.hue}"/>
<path d="${ORN_SHADE[k]}" fill="${p.deep}" stroke="none"/>
${p.pattern(k === 'cone' ? 2.4 : 1.75)}
<path d="${p.d}" fill="none"/>
${k === 'cone' ? `<rect x="8.6" y="3.6" width="6.8" height="4" rx="1.2" fill="${C.goldLight}" stroke-width="1.75"/>` : ''}
${k === 'bell' ? hi(6.4, 13, 2, 5, 0.5) : k === 'bird' ? hi(6, 7.6, 2.6, 1.6, 0.5) : ''}`); };
items['orn-cone'] = orn('cone');
items['orn-bird'] = orn('bird');
items['orn-bell'] = orn('bell');
ghosts['ghost-ornament'] = ghost(ORN_W, ORN_H, ORN.cone.d + ' M8.6 3.6 H15.4 V7.6 H8.6 Z');

// ---------- decoys: belong nowhere in the room, so they go in the bin ----------
// crumpled paper (snow, crease lines)
const BALL = 'M6 7 Q9 2 15 3.4 Q20 1.6 23.6 6 Q27.4 10 25.6 15 Q27 20 22 22.8 Q17 25.4 12 23.6 Q6 24.6 3.6 19.6 Q0.8 15 3.4 11 Q3 8.6 6 7 Z';
items['paper-ball'] = svg(28, 26, `
<path d="${BALL}" fill="${C.snow}"/>
<path d="M22 6 Q27 10 25.4 15 Q26.6 20 22 22.6 Q17 25 12 23.4 Q19 20 22 6 Z" fill="${C.stoneDeep}" stroke="none"/>
<path d="M7 9 L12 13 L9 18 M12 13 L18 11 L21 15 M15 4.4 L14 9 M18 11 L17 19 L12 21" fill="none" stroke="${C.oatDeeper}" stroke-width="1.75"/>
<path d="${BALL}" fill="none"/>
${hi(6.4, 9, 4, 2, 0.5)}`);
// empty sweet wrapper (dawn, twisted ends, flattened)
items.wrapper = svg(34, 20, `
<path d="M10 6 L3 2.6 Q1.6 2 1.8 3.6 L3 8 L1.6 12.6 L3.2 17.6 Q3.6 18.6 4.8 17.8 L10 14 Z M24 6 L31 2.6 Q32.4 2 32.2 3.6 L31 8 L32.4 12.6 L30.8 17.6 Q30.4 18.6 29.2 17.8 L24 14 Z" fill="${C.dawn}"/>
<path d="M4 6 L8 8 M4 12 L8 11 M30 6 L26 8 M30 12 L26 11" stroke="${C.oatDeeper}" stroke-width="1.5"/>
<path d="M10 5.6 Q17 2.6 24 5.6 Q26 10 24 14.4 Q17 17.4 10 14.4 Q8 10 10 5.6 Z" fill="${C.dawn}"/>
<path d="M20 4.6 Q24 5.6 24.6 10 Q25 13.4 22 15 Q23 9 20 4.6 Z" fill="${C.oatDeeper}" stroke="none" opacity=".8"/>
<path d="M13 7 L15 13 M17 6 L18.6 9 L16.6 12" fill="none" stroke="${C.oatDeeper}" stroke-width="1.5"/>
<path d="M10 5.6 Q17 2.6 24 5.6 Q26 10 24 14.4 Q17 17.4 10 14.4 Q8 10 10 5.6 Z" fill="none"/>
${hi(11.6, 6.6, 4, 1.6, 0.5)}`);
// broken crayon (ember, cream paper wrap): two pieces, a jagged break
items.crayon = svg(36, 20, `
<g transform="rotate(-8 10 10)"><path d="M3 6 H15 L17 8.4 L15.6 10.4 L17.4 12.6 L15 14 H3 Q1.6 14 1.6 12.6 V7.4 Q1.6 6 3 6 Z" fill="${C.ember}"/>
<rect x="4.6" y="6" width="7" height="8" fill="${C.cream}" stroke-width="1.75"/><path d="M6.6 8.4 H9.6 M6.6 11.6 H9.6" stroke="${C.creamDeep}" stroke-width="1.5"/></g>
<g transform="rotate(10 26 10)"><path d="M21 7.6 L22.6 6 H29 L34.4 10 L29 14 H22.6 L20.4 12 L22 10 Z" fill="${C.ember}"/>
<path d="M27.6 12.4 L29 14 L33.6 10.6 Z" fill="${C.berryDeep}" stroke="none" opacity=".5"/>
<rect x="23.4" y="6" width="5" height="8" fill="${C.cream}" stroke-width="1.75"/>
<path d="M21 7.6 L22.6 6 H29 L34.4 10 L29 14 H22.6 L20.4 12 L22 10 Z" fill="none"/></g>
${hi(4, 7.4, 3, 1.4, 0.5)}`);
// popped balloon (dusk, 34 x 22): a limp, torn scrap of rubber with its knot and a curly cream string. Not a drink and
// not like any group: nothing in the room is its home (review B3: the old juice box looked like it went on the coaster)
const POP = 'M3 11.4 Q3.4 5.4 9.6 6 Q13.4 2 19 4.6 Q24.6 5.4 23.6 10.4 L21.4 13.4 Q17.6 16.6 14 14.4 L11.6 17 L10 14.6 Q6.6 17.2 4.4 15.4 Q2.6 14 3 11.4 Z';
items.balloon = svg(34, 22, `
<path d="M22.6 14.6 Q25.8 15.4 26 18 Q26.4 20.4 29.4 19.4 Q31.6 18.4 31.2 15.6" fill="none" stroke="${C.ink}" stroke-width="3.6"/><path d="M22.6 14.6 Q25.8 15.4 26 18 Q26.4 20.4 29.4 19.4 Q31.6 18.4 31.2 15.6" fill="none" stroke="${C.cream}" stroke-width="1.6"/>
<path d="${POP}" fill="${C.dusk}"/>
<path d="M17 5 Q24.4 5.6 23.4 10.4 L21.2 13.2 Q18 15.6 14.6 14 Q21 11 17 5 Z" fill="${C.ink}" opacity=".35" stroke="none"/>
<path d="M8 9.4 L11 11.4 L9.4 13 M14.6 8 L17.6 9.6" fill="none" stroke="${C.ink}" stroke-width="1.5"/>
<path d="${POP}" fill="none"/>
<path d="M20.6 12.6 L24.4 14.6 L21.2 16.6 Z" fill="${C.dusk}" stroke-width="1.75"/>
${hi(6, 8, 3.6, 1.6, 0.45)}`);

for (const [id, s] of Object.entries(items)) writeFileSync(new URL(`items/${id}.svg`, DIR), s);
for (const [id, s] of Object.entries(ghosts)) writeFileSync(new URL(`targets/${id}.svg`, DIR), s);
const shared = new URL('../../assets/', DIR);
copyFileSync(new URL('items/gift-final.svg', shared), new URL('items/gift-final.svg', DIR));
copyFileSync(new URL('items/gift-final-open.svg', shared), new URL('items/gift-final-open.svg', DIR));
copyFileSync(new URL('targets/ghost-gift-final.svg', shared), new URL('targets/ghost-gift-final.svg', DIR));
console.log('bedroom items', Object.keys(items).length + 2, 'ghosts', Object.keys(ghosts).length + 1);
