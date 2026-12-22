// F13: writes the kitchen's item art (design/scenes/kitchen/items/*.svg) and easy-mode ghosts (targets/*.svg).
//   node design/scenes/kitchen/gen-items.mjs
// F3 item rules (style guide section 2): ink outline 2.5, round joins, flat fill + one shade in the hue's deep tone
// (right / bottom) + one white highlight top-left (40 to 55 %), no ids, no text, viewBox = the item's box (no width/height).
// The big present reuses the shared art (design/assets/items/gift-final*.svg, targets/ghost-gift-final.svg), copied in.
import { mkdirSync, writeFileSync, copyFileSync } from 'node:fs';
import { C, f, SPICE, UTENSIL, CUTTER, motif } from './art.mjs';

const DIR = new URL('./', import.meta.url);
mkdirSync(new URL('items/', DIR), { recursive: true });
mkdirSync(new URL('targets/', DIR), { recursive: true });
const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">
<g stroke="${C.ink}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round">
${body.trim()}
</g>
</svg>
`;
const ghost = (w, h, d, raw = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">
<g fill="${C.cream}" fill-opacity=".45" stroke="${C.ink}" stroke-opacity=".6" stroke-width="2" stroke-dasharray="4 4" stroke-linecap="round" stroke-linejoin="round">
${raw || `<path d="${d}"/>`}
</g>
</svg>
`;
const items = {}, ghosts = {};
const hi = (x, y, w, h, o = 0.5) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${Math.min(w, h) / 2}" fill="${C.white}" opacity="${o}" stroke="none"/>`;

// ---------- spice jars (24 x 32): glass, wooden lid, a label band with the spice's hue + pattern ----------
const JAR_BODY = 'M2.5 12 Q2.5 8.5 6 8.5 H18 Q21.5 8.5 21.5 12 V27 Q21.5 30.5 18 30.5 H6 Q2.5 30.5 2.5 27 Z';
const jar = (p, fill, deep, grain) => svg(24, 32, `
<path d="${JAR_BODY}" fill="${C.frostLight}" stroke="none"/>
<path d="M2.5 13 H21.5 V27 Q21.5 30.5 18 30.5 H6 Q2.5 30.5 2.5 27 Z" fill="${fill}" stroke="none"/>
${grain}
<path d="M16.5 8.5 H18 Q21.5 8.5 21.5 12 V27 Q21.5 30.5 18 30.5 H16.5 Z" fill="${deep}" stroke="none" opacity=".55"/>
<rect x="2.5" y="15" width="19" height="10.5" fill="${p.hue}" stroke="none"/>
${p.m(12, 20.25, 1)}
<path d="M2.5 15 H21.5 M2.5 25.5 H21.5" stroke-width="1.5"/>
${hi(5, 9.8, 2.2, 4)}
<path d="${JAR_BODY}" fill="none"/>
<rect x="4.5" y="2" width="15" height="7" rx="2" fill="${C.wood}"/>
<path d="M15.5 2.6 H17.5 Q19.5 2.6 19.5 4 V7.5 Q19.5 8.4 17.5 8.4 H15.5 Z" fill="${C.woodDeep}" stroke="none"/>
<path d="M7 4.5 H12" stroke="${C.woodLight}" stroke-width="1.5"/>
<rect x="4.5" y="2" width="15" height="7" rx="2" fill="none"/>`);
items['jar-cinnamon'] = jar(SPICE.cinnamon, C.woodLight, C.wood, `<path d="M6 27.5 V25.5 M10 28 V25.5 M14 27.5 V25.5 M18 28 V25.5" stroke="${C.woodDeep}" stroke-width="1.5"/>`);
items['jar-ginger'] = jar(SPICE.ginger, C.goldLight, C.goldDeep, `<g fill="${C.gold}" stroke="none"><circle cx="6.5" cy="27.5" r="1"/><circle cx="11" cy="28.2" r="1"/><circle cx="16" cy="27.4" r="1"/></g>`);
items['jar-cloves'] = jar(SPICE.cloves, C.woodDark, C.ink, `<g fill="${C.woodDeep}" stroke="none"><circle cx="6.5" cy="27.6" r="1.2"/><circle cx="11.5" cy="28.4" r="1.2"/><circle cx="16.5" cy="27.4" r="1.2"/></g>`);
ghosts['ghost-jar'] = ghost(24, 32, `${JAR_BODY} M4.5 8.5 V4 Q4.5 2 6.5 2 H17.5 Q19.5 2 19.5 4 V8.5`);

// ---------- mixing bowls: frost enamel, cream rim, cream speckles; three sizes, one look (size cue: the mats) ----------
const bowlPath = (w, h, rimY) => `M2.5 ${rimY} Q2.5 ${f(h - 3)} ${f(w * 0.34)} ${f(h - 2.5)} H${f(w * 0.66)} Q${f(w - 2.5)} ${f(h - 3)} ${f(w - 2.5)} ${rimY} Z`;
const bowl = (w, h) => {
  const rimY = h > 24 ? 7 : 6, ry = h > 24 ? 4 : 3.4, cx = w / 2;
  const speck = [[0.28, 0.5], [0.45, 0.66], [0.62, 0.48], [0.38, 0.82], [0.56, 0.84]].map(([a, b]) => `<circle cx="${f(w * a)}" cy="${f(rimY + (h - rimY) * b * 0.9)}" r="1.1"/>`).join('');
  return svg(w, h, `
<path d="${bowlPath(w, h, rimY)}" fill="${C.frost}" stroke="none"/>
<path d="M${f(w * 0.62)} ${rimY + 2} Q${f(w * 0.78)} ${f(h - 6)} ${f(w * 0.6)} ${f(h - 2.5)} H${f(w * 0.66)} Q${f(w - 2.5)} ${f(h - 3)} ${f(w - 2.5)} ${rimY} Z" fill="${C.frostDeep}" stroke="none"/>
<g fill="${C.cream}" stroke="none">${speck}</g>
${hi(f(w * 0.12), rimY + 3, 2.4, f((h - rimY) * 0.38))}
<path d="${bowlPath(w, h, rimY)}" fill="none"/>
<rect x="${f(w * 0.36)}" y="${f(h - 4.2)}" width="${f(w * 0.28)}" height="3" rx="1.2" fill="${C.frostDeep}" stroke-width="1.75"/>
<ellipse cx="${cx}" cy="${rimY}" rx="${f(cx - 2.5)}" ry="${ry}" fill="${C.frostDeep}"/>
<ellipse cx="${cx}" cy="${rimY}" rx="${f(cx - 4.2)}" ry="${f(ry - 1.6)}" fill="none" stroke="${C.cream}" stroke-width="2"/>`);
};
items['bowl-large'] = bowl(50, 30);
items['bowl-medium'] = bowl(40, 26);
items['bowl-small'] = bowl(30, 22);
ghosts['ghost-bowl'] = ghost(50, 30, `${bowlPath(50, 30, 7)} M2.5 7 Q25 13 47.5 7`);

// ---------- cookie cutters (30 x 30): copper strip around a star / tree / bell, hollow in the middle ----------
const cutter = (shape) => svg(30, 30, `
<path d="${CUTTER[shape]}" fill="none" stroke-width="7"/>
<path d="${CUTTER[shape]}" fill="none" stroke="${C.goldDeep}" stroke-width="3.6" transform="translate(.8 .8)"/>
<path d="${CUTTER[shape]}" fill="none" stroke="${C.gold}" stroke-width="3" transform="translate(-.2 -.2)"/>
${shape === 'bell' ? `<circle cx="15" cy="27.6" r="2.4" fill="${C.gold}" stroke-width="1.75"/>` : ''}
${shape === 'star' ? `<path d="M10.5 11.5 L13.2 9" stroke="${C.white}" stroke-width="1.5" opacity=".6"/>` : shape === 'tree' ? `<path d="M12.2 8.5 L10 11" stroke="${C.white}" stroke-width="1.5" opacity=".6"/>` : `<path d="M10.5 9.5 Q11.5 7.5 13.5 7" stroke="${C.white}" stroke-width="1.5" opacity=".6" fill="none"/>`}`);
items['cutter-star'] = cutter('star');
items['cutter-tree'] = cutter('tree');
items['cutter-bell'] = cutter('bell');
ghosts['ghost-cutter-star'] = ghost(30, 30, CUTTER.star);

// ---------- utensils (22 x 64): wooden, hung by a hole at the top; a grip with the rail medallion's hue + pattern ----------
const grip = (p) => `<rect x="5" y="8" width="12" height="19" rx="4" fill="${p.hue}"/>${p.m(11, 17.5, 0.95)}<rect x="5" y="8" width="12" height="19" rx="4" fill="none"/>`;
const top = `<path d="M8.5 9 V5 Q8.5 2 11 2 Q13.5 2 13.5 5 V9" fill="${C.woodLight}"/><circle cx="11" cy="5" r="1.4" fill="${C.ink}" stroke="none"/>`;
items.spoon = svg(22, 64, `
${top}
<rect x="8.75" y="25" width="4.5" height="22" fill="${C.woodLight}"/>
<path d="M11.4 25.5 H13.25 V46 H11.4 Z" fill="${C.wood}" stroke="none"/>
<ellipse cx="11" cy="53" rx="8.25" ry="9.75" fill="${C.woodLight}"/>
<path d="M14 44.5 Q19.25 47 19.25 53 Q19.25 61 11 62.75 Q17 58 16.5 52 Q16 47.5 14 44.5 Z" fill="${C.wood}" stroke="none"/>
<ellipse cx="10.4" cy="52.6" rx="4.6" ry="6.4" fill="none" stroke="${C.wood}" stroke-width="1.75"/>
${hi(6, 47.5, 2.2, 5)}
<ellipse cx="11" cy="53" rx="8.25" ry="9.75" fill="none"/>
${grip(UTENSIL.spoon)}`);
items.spatula = svg(22, 64, `
${top}
<rect x="8.75" y="25" width="4.5" height="14" fill="${C.woodLight}"/>
<path d="M11.4 25.5 H13.25 V38 H11.4 Z" fill="${C.wood}" stroke="none"/>
<path d="M3.5 41 Q3.5 37.5 7 37.5 H15 Q18.5 37.5 18.5 41 V58 Q18.5 62.5 14 62.5 H8 Q3.5 62.5 3.5 58 Z" fill="${C.woodLight}"/>
<path d="M15 37.75 Q18.25 38 18.25 41 V58 Q18.25 62.25 14 62.25 H12.5 Q15 60.5 15 57 Z" fill="${C.wood}" stroke="none"/>
<path d="M8.5 44 V55 M13 44 V55" stroke="${C.woodDeep}" stroke-width="2"/>
${hi(5.6, 40.5, 2.2, 5)}
<path d="M3.5 41 Q3.5 37.5 7 37.5 H15 Q18.5 37.5 18.5 41 V58 Q18.5 62.5 14 62.5 H8 Q3.5 62.5 3.5 58 Z" fill="none"/>
${grip(UTENSIL.spatula)}`);
const wire = (d) => `<path d="${d}" fill="none" stroke-width="4"/><path d="${d}" fill="none" stroke="${C.frostLight}" stroke-width="1.75"/>`;
items.whisk = svg(22, 64, `
${top}
<rect x="7" y="26" width="8" height="6" rx="1.5" fill="${C.goldDeep}"/>
${wire('M8.5 32 Q1.5 44 4 54 Q6.5 62.5 11 62.5 Q15.5 62.5 18 54 Q20.5 44 13.5 32')}
${wire('M9.5 32 Q6 46 8 55 Q9.5 61 11 61 Q12.5 61 14 55 Q16 46 12.5 32')}
<path d="M11 32 V60.5" stroke-width="3.5"/><path d="M11 32 V60.5" stroke="${C.frostLight}" stroke-width="1.5"/>
${grip(UTENSIL.whisk)}`);
ghosts['ghost-spoon'] = ghost(22, 64, 'M8.5 9 V5 Q8.5 2 11 2 Q13.5 2 13.5 5 V9 H15 Q17 9 17 11 V25 Q17 27 15 27 H13.25 V43.5 Q19.25 46 19.25 53 Q19.25 62.75 11 62.75 Q2.75 62.75 2.75 53 Q2.75 46 8.75 43.5 V27 H7 Q5 27 5 25 V11 Q5 9 7 9 Z');

// ---------- oven mitts (40 x 48): a berry pair with cream cuffs and dots, joined by a loop ----------
const MITT = 'M2 10 V20 Q-2.5 20 -2.5 26.5 Q-2.5 32 2.5 32 V33 Q2.5 40.5 10.5 40.5 Q18.5 40.5 18.5 33 V10 Z';
const mitt = (tx, ty, flip) => `<g transform="translate(${tx} ${ty})${flip ? ' translate(20.5 0) scale(-1 1)' : ''}">
<path d="${MITT}" fill="${C.berry}"/>
<path d="M14.5 10.5 H18.25 V33 Q18.25 40.25 10.5 40.25 Q15 37 14.5 31 Z" fill="${C.berryDeep}" stroke="none"/>
<g fill="${C.cream}" stroke="none"><circle cx="7" cy="17" r="1.4"/><circle cx="12.5" cy="21" r="1.4"/><circle cx="7.5" cy="27" r="1.4"/><circle cx="13" cy="31.5" r="1.4"/><circle cx="9" cy="35.5" r="1.4"/></g>
<path d="${MITT}" fill="none"/>
<rect x="1" y="4.5" width="18.5" height="7.5" rx="2.5" fill="${C.cream}"/>
<path d="M4 8.2 H16.5" stroke="${C.creamDeep}" stroke-width="2"/>
</g>`;
items.mitts = svg(40, 48, `
<path d="M11 6 Q20 -3 29 6" fill="none" stroke-width="2.5"/><path d="M11 6 Q20 -1.5 29 6" fill="none" stroke="${C.cream}" stroke-width="1.25"/>
${mitt(17.5, 5, false)}
${mitt(2.5, 3, true)}
${hi(8, 16, 2.2, 7, 0.45)}`);
ghosts['ghost-mitts'] = ghost(40, 48, 'M4.5 7.5 H22 V9.5 H36.5 V38 Q36.5 45.5 28.5 45.5 Q22.5 45.5 20.6 41.5 Q18.8 43.5 12.5 43.5 Q4.5 43.5 4.5 36 Z M20 6 Q20 0 26 2');

// ---------- rolling pin (106 x 22) ----------
items['rolling-pin'] = svg(106, 22, `
<rect x="2" y="7" width="19" height="8" rx="4" fill="${C.wood}"/><rect x="85" y="7" width="19" height="8" rx="4" fill="${C.wood}"/>
<path d="M14 12 H20 M86 12 H92" stroke="${C.woodDeep}" stroke-width="2"/>
<rect x="18" y="2.5" width="70" height="17" rx="6" fill="${C.woodLight}"/>
<path d="M18.5 13 H87.5 V14 Q87.5 19.25 82 19.25 H24 Q18.5 19.25 18.5 14 Z" fill="${C.wood}" stroke="none"/>
${hi(24, 5.2, 56, 2.6, 0.5)}
<g fill="${C.snow}" stroke="none"><circle cx="34" cy="10" r="1.3"/><circle cx="52" cy="8.6" r="1.1"/><circle cx="66" cy="10.6" r="1.3"/><circle cx="44" cy="11.5" r="1"/></g>
<rect x="18" y="2.5" width="70" height="17" rx="6" fill="none"/>`);
ghosts['ghost-rolling-pin'] = ghost(106, 22, 'M24 2.5 H82 Q88 2.5 88 7 H100 Q104 7 104 11 Q104 15 100 15 H88 Q88 19.5 82 19.5 H24 Q18 19.5 18 15 H6 Q2 15 2 11 Q2 7 6 7 H18 Q18 2.5 24 2.5 Z');

// ---------- tea towel (28 x 44): cream, two berry stripes, fringe; folded over the oven bar ----------
items['tea-towel'] = svg(28, 44, `
<rect x="3" y="2" width="22" height="9" rx="2" fill="${C.creamDeep}"/>
<path d="M2.5 6 H25.5 V38.5 H2.5 Z" fill="${C.cream}" stroke="none"/>
<path d="M20.5 6 H25.5 V38.5 H20.5 Z" fill="${C.creamDeep}" stroke="none"/>
<rect x="2.5" y="14" width="23" height="3.5" fill="${C.berry}" stroke="none"/><rect x="2.5" y="20" width="23" height="3.5" fill="${C.berry}" stroke="none"/>
<rect x="2.5" y="30" width="23" height="2.5" fill="${C.berry}" stroke="none"/>
${hi(5, 25.5, 2.2, 3.5, 0.55)}
<path d="M2.5 6 H25.5 V38.5 H2.5 Z" fill="none"/>
<path d="M5 39 V42.5 M9 39 V42.5 M13 39 V42.5 M17 39 V42.5 M21 39 V42.5 M25 39 V42" stroke-width="1.75"/>`);

// ---------- recipe card (36 x 46): cream, berry header with a little gingerbread figure, written lines ----------
items['recipe-card'] = svg(36, 46, `
<path d="M2.5 5 Q2.5 2.5 5 2.5 H31 Q33.5 2.5 33.5 5 V37 L26.5 43.5 H5 Q2.5 43.5 2.5 41 Z" fill="${C.cream}"/>
<path d="M28.5 4 H31 Q33.25 4 33.25 6 V37 L28.5 41.5 Z" fill="${C.creamDeep}" stroke="none"/>
<path d="M2.75 5 Q2.75 2.75 5 2.75 H31 Q33.25 2.75 33.25 5 V13 H2.75 Z" fill="${C.berry}" stroke="none"/>
<path d="M2.75 13 H33.25" stroke-width="1.5"/>
<g transform="translate(18 8)"><circle cx="0" cy="-2" r="2" fill="${C.woodLight}" stroke-width="1"/><path d="M-3.6 0.6 H3.6 M0 0 V2.6 M0 2.6 L-2.4 4.6 M0 2.6 L2.4 4.6" stroke="${C.woodLight}" stroke-width="2.4"/></g>
<g stroke="${C.oatDeeper}" stroke-width="1.75"><path d="M7 19 H28 M7 24 H24 M7 29 H28 M7 34 H20"/></g>
<path d="M33.5 37 H28.5 Q26.5 37 26.5 39 V43.5" fill="${C.creamDeep}" stroke-width="1.75"/>
${hi(5.5, 16, 2, 6, 0.55)}
<path d="M2.5 5 Q2.5 2.5 5 2.5 H31 Q33.5 2.5 33.5 5 V37 L26.5 43.5 H5 Q2.5 43.5 2.5 41 Z" fill="none"/>`);

// ---------- cookie tin lid (46 x 20): pine with a gold band and a gold star, like the open tin on the counter ----------
items['tin-lid'] = svg(46, 20, `
<path d="M2.5 8 V13 A20.5 5.25 0 0 0 43.5 13 V8 Z" fill="${C.pine}"/>
<path d="M2.6 11.2 A20.5 5.25 0 0 0 43.4 11.2" fill="none" stroke="${C.gold}" stroke-width="2.6"/>
<path d="M34 9 H43.5 V13 A20.5 5.25 0 0 1 30 17.6 Q35 15 34 9 Z" fill="${C.pineDeep}" stroke="none"/>
<path d="M2.5 8 V13 A20.5 5.25 0 0 0 43.5 13 V8" fill="none"/>
<ellipse cx="23" cy="7.5" rx="20.5" ry="5.25" fill="${C.pine}"/>
<g transform="translate(23 7.6) scale(1 .62)">${motif.star(0, 0, C.gold, 1.05)}</g>
<ellipse cx="11" cy="6" rx="4" ry="1.4" fill="${C.white}" opacity=".45" stroke="none"/>`);

// ---------- candy cane jar (28 x 36) ----------
const cane = (d) => `<path d="${d}" fill="none" stroke-width="5"/><path d="${d}" fill="none" stroke="${C.cream}" stroke-width="2.6"/><path d="${d}" fill="none" stroke="${C.berry}" stroke-width="2.6" stroke-dasharray="2.2 2.4" stroke-linecap="butt"/>`;
items['candy-jar'] = svg(28, 36, `
${cane('M9 22 V7 Q9 3 5.5 3 Q3 3 3 5.5')}
${cane('M15 22 V5.5 Q15 2.5 18 2.5 Q21 2.5 21 5')}
${cane('M19.5 22 V11 Q19.5 8 22.5 8 Q25 8 25 10.5')}
<path d="M3.5 17 Q3.5 13.5 7 13.5 H21 Q24.5 13.5 24.5 17 V30 Q24.5 33.5 21 33.5 H7 Q3.5 33.5 3.5 30 Z" fill="${C.frostLight}" opacity=".85"/>
<path d="M9 18 V31 M15 18 V31 M19.5 18 V31" stroke="${C.berryLight}" stroke-width="2"/>
<path d="M19 13.75 H21 Q24.25 13.75 24.25 17 V30 Q24.25 33.25 21 33.25 H19 Q21.5 31 21.5 28 V16 Z" fill="${C.frost}" stroke="none"/>
${hi(6, 17, 2.2, 8, 0.55)}
<path d="M3.5 17 Q3.5 13.5 7 13.5 H21 Q24.5 13.5 24.5 17 V30 Q24.5 33.5 21 33.5 H7 Q3.5 33.5 3.5 30 Z" fill="none"/>
<rect x="5" y="11.5" width="18" height="4" rx="1.5" fill="${C.pine}" stroke-width="1.75"/>
<path d="M14 13.5 l-5 -3.5 v7 z M14 13.5 l5 -3.5 v7 z" fill="${C.pine}" stroke-width="1.5"/>`);

// ---------- baking tray (64 x 22): dark tray seen from above, parchment, three iced gingerbread biscuits lying on it ----------
const biscuit = (x, y, r) => `<g transform="translate(${x} ${y}) rotate(${r})"><circle cx="0" cy="-3.6" r="2.7" fill="${C.woodLight}" stroke-width="1.5"/><path d="M-1.8 -1.4 H-5.6 Q-6.8 -1.4 -6.8 -0.1 Q-6.8 1.2 -5.4 1.2 H-2.6 L-4 5.2 Q-4.4 6.6 -3 6.7 Q-1.9 6.8 -1.4 5.7 L0 3 L1.4 5.7 Q1.9 6.8 3 6.7 Q4.4 6.6 4 5.2 L2.6 1.2 H5.4 Q6.8 1.2 6.8 -0.1 Q6.8 -1.4 5.6 -1.4 H1.8 Z" fill="${C.woodLight}" stroke-width="1.5"/><circle cx="-0.9" cy="-4" r=".55" fill="${C.ink}" stroke="none"/><circle cx="0.9" cy="-4" r=".55" fill="${C.ink}" stroke="none"/><circle cx="0" cy="0.4" r=".8" fill="${C.cream}" stroke="none"/><circle cx="0" cy="2.4" r=".8" fill="${C.cream}" stroke="none"/><path d="M-5.6 -0.1 H-4 M4 -0.1 H5.6" stroke="${C.cream}" stroke-width=".9"/></g>`;
items['baking-tray'] = svg(64, 22, `
<rect x="2.5" y="2.5" width="59" height="17" rx="3.5" fill="${C.soot}"/>
<path d="M50 2.75 H58 Q61.25 2.75 61.25 6 V16 Q61.25 19.25 58 19.25 H6 Q3 19.25 2.75 16.5 H50 Z" fill="${C.ink}" stroke="none" opacity=".6"/>
<rect x="6.5" y="5.5" width="51" height="11" rx="1.5" fill="${C.creamDeep}" stroke-width="1.5"/>
${hi(5, 3.4, 22, 1.4, 0.4)}
${biscuit(16, 11.4, -8)}${biscuit(32, 11, 6)}${biscuit(48, 11.4, -4)}`);
ghosts['ghost-tray'] = ghost(64, 22, 'M6 2.5 H58 Q61.5 2.5 61.5 6 V16 Q61.5 19.5 58 19.5 H6 Q2.5 19.5 2.5 16 V6 Q2.5 2.5 6 2.5 Z');

// ---------- decoys: things that belong nowhere in the kitchen (decoy look rule, difficulty.md section 5) ----------
// empty egg carton (kraft), lid open behind
items['egg-carton'] = svg(40, 24, `
<path d="M4 11 L8 3 H34 L37 11 Z" fill="${C.oatDeeper}"/>
<path d="M28 3.25 H34 L36.6 10.75 H30 Z" fill="${C.woodLight}" stroke="none"/>
<path d="M4 11 L8 3 H34 L37 11 Z" fill="none"/>
<path d="M2.5 11 H37.5 V14 Q35 21.5 31 21.5 Q27.5 21.5 26 17 Q24.5 21.5 20 21.5 Q15.5 21.5 14 17 Q12.5 21.5 9 21.5 Q5 21.5 2.5 14 Z" fill="${C.oatDeeper}"/>
<path d="M26.5 12 H37.25 V14 Q35 21.25 31 21.25 Q28 21.25 26.5 17.5 Z" fill="${C.woodLight}" stroke="none"/>
<g fill="${C.woodLight}" stroke-width="1.5"><ellipse cx="9" cy="12.6" rx="4" ry="1.6"/><ellipse cx="20" cy="12.6" rx="4" ry="1.6"/><ellipse cx="31" cy="12.6" rx="4" ry="1.6"/></g>
<path d="M26.6 12.6 Q26.4 6.5 31 6 Q35.6 6.5 35.4 12.6 L33.8 10.4 L32.4 12.4 L30.8 10.2 L29.2 12.4 L28 10.4 Z" fill="${C.snow}" stroke-width="1.5"/>
<path d="M28.4 8.6 Q29.4 7.2 30.6 7.1" fill="none" stroke="${C.white}" stroke-width="1.2"/>
${hi(5, 15, 2, 3.5, 0.45)}
<path d="M2.5 11 H37.5 V14 Q35 21.5 31 21.5 Q27.5 21.5 26 17 Q24.5 21.5 20 21.5 Q15.5 21.5 14 17 Q12.5 21.5 9 21.5 Q5 21.5 2.5 14 Z" fill="none"/>`);
// crumpled baking paper, floury
items['baking-paper'] = svg(30, 28, `
<path d="M5 9 Q7.5 3 13.5 4 Q18 1.75 22 4.5 Q27.5 4.5 27 10.5 Q28.25 15.5 25.5 19.5 Q25.5 25.25 19 24.75 Q15 26.25 10.5 24.25 Q3.5 24.5 4 18 Q1.75 13.5 5 9 Z" fill="${C.creamDeep}"/>
<path d="M27 10.5 Q28.25 15.5 25.5 19.5 Q25.5 25.25 19 24.75 Q15 26.25 10.5 24.25 Q18 22 21 15 Q23 11 27 10.5 Z" fill="${C.stoneDeep}" stroke="none"/>
<g fill="${C.white}" stroke="none"><circle cx="11" cy="9" r="1.5"/><circle cx="16" cy="13" r="1.2"/><circle cx="8" cy="17" r="1.3"/><circle cx="19" cy="8" r="1"/><circle cx="14" cy="20" r="1.1"/></g>
<g fill="none" stroke-width="1.5"><path d="M13.5 4 Q15 9 12 13 Q10 17 10.5 24.25 M12 13 Q17 15 20 11 Q21 7 22 4.5 M20 11 Q23 15 25.5 19.5 M5 9 Q9 11 12 13"/></g>
<path d="M5 9 Q7.5 3 13.5 4 Q18 1.75 22 4.5 Q27.5 4.5 27 10.5 Q28.25 15.5 25.5 19.5 Q25.5 25.25 19 24.75 Q15 26.25 10.5 24.25 Q3.5 24.5 4 18 Q1.75 13.5 5 9 Z" fill="none"/>`);
// paper crown from a cracker (dawn), lying flat
items['paper-crown'] = svg(36, 24, `
<path d="M2.5 21.5 V8 L9 14 L13.5 3.5 L18 12.5 L22.5 3.5 L27 14 L33.5 8 V21.5 Z" fill="${C.dawn}"/>
<path d="M27 14 L33.25 8.5 V21.25 H24 Q29 19 27 14 Z" fill="${C.berryLight}" opacity=".55" stroke="none"/>
<path d="M2.5 16.5 H33.5" stroke-width="1.5"/>
<g fill="${C.cream}" stroke="none"><circle cx="8" cy="19" r="1.2"/><circle cx="14" cy="19" r="1.2"/><circle cx="20" cy="19" r="1.2"/><circle cx="26" cy="19" r="1.2"/></g>
${hi(5, 10, 2, 4, 0.5)}
<path d="M2.5 21.5 V8 L9 14 L13.5 3.5 L18 12.5 L22.5 3.5 L27 14 L33.5 8 V21.5 Z" fill="none"/>`);
// ribbon offcut: a cream curl with dawn edges
const RIB = 'M3 17 Q6 6 13 9 Q19 12 16 17 Q13 21 18 21 Q26 21 31 7';
items['ribbon-offcut'] = svg(34, 24, `
<path d="${RIB}" fill="none" stroke-width="8.5"/>
<path d="${RIB}" fill="none" stroke="${C.dawn}" stroke-width="5.5"/>
<path d="${RIB}" fill="none" stroke="${C.cream}" stroke-width="2.6"/>
<path d="M31 7 l-3.5 -3.5 M31 7 l1.5 -4.5" stroke-width="2"/>
<path d="M7 11 Q9 8.5 12 9" fill="none" stroke="${C.white}" stroke-width="1.25" opacity=".55"/>`);

for (const [id, s] of Object.entries(items)) writeFileSync(new URL(`items/${id}.svg`, DIR), s);
for (const [id, s] of Object.entries(ghosts)) writeFileSync(new URL(`targets/${id}.svg`, DIR), s);
// the shared big present (same gift-final behaviour as the living room)
const shared = new URL('../../assets/', DIR);
copyFileSync(new URL('items/gift-final.svg', shared), new URL('items/gift-final.svg', DIR));
copyFileSync(new URL('items/gift-final-open.svg', shared), new URL('items/gift-final-open.svg', DIR));
copyFileSync(new URL('targets/ghost-gift-final.svg', shared), new URL('targets/ghost-gift-final.svg', DIR));
console.log('kitchen items', Object.keys(items).length + 2, 'ghosts', Object.keys(ghosts).length + 1);
