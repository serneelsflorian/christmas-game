// F13: writes the attic's item art (design/scenes/attic/items/*.svg) and easy-mode ghosts (targets/*.svg).
//   node design/scenes/attic/gen-items.mjs
// F3 item rules (style guide section 2): ink outline 2.5, round joins, flat fill + one shade in the hue's deep tone
// (right / bottom) + one white highlight top-left (40 to 55 %), no ids, no text, viewBox = the item's box (no width/height).
// The big present reuses the shared art (design/assets/items/gift-final*.svg, targets/ghost-gift-final.svg), copied in.
import { mkdirSync, writeFileSync, copyFileSync } from 'node:fs';
import { C, f, HAT, BOX, boxPat, picto, cut, TOY } from './art.mjs';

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

// ---------- decoration boxes (30 x 28): lidded storage box in the box's hue, its lid pattern (dots / stripes / plain),
// a big cream label with its pictogram (F13 review round 1: label 21 x 14.5, glyph 13 units; the shelf plate repeats
// both the lid pattern and the pictogram) ----------
const BOX_BODY = 'M3.5 9 H26.5 V23.5 Q26.5 25.5 24.5 25.5 H5.5 Q3.5 25.5 3.5 23.5 Z';
const BOX_LID = 'M2 5 Q2 2.5 4.5 2.5 H25.5 Q28 2.5 28 5 V10 H2 Z';
const decoBox = (b, pic) => svg(30, 28, `
<path d="${BOX_BODY}" fill="${b.hue}"/>
<path d="M24.5 10 H26.25 V23.5 Q26.25 25.25 24.5 25.25 Z" fill="${b.deep}" stroke="none"/>
<path d="${BOX_BODY}" fill="none"/>
<rect x="4.5" y="10.4" width="21" height="14.2" rx="2" fill="${C.cream}" stroke-width="1.5"/>
${picto(pic, 15, 17.6, 13, b.hue)}
<path d="${BOX_LID}" fill="${b.hue}"/>
<path d="M25 2.75 H25.5 Q27.75 2.75 27.75 5 V9.75 H25 Z" fill="${b.deep}" stroke="none"/>
${boxPat(b.pat, 7, 3.4, 25, 9.2)}
${hi(3.4, 4.2, 2.4, 4.4, 0.5)}
<path d="${BOX_LID}" fill="none"/>`);
items['box-baubles'] = decoBox(BOX.baubles, 'bauble');
items['box-lights'] = decoBox(BOX.lights, 'bulb');
items['box-angels'] = decoBox(BOX.angels, 'angel');
ghosts['ghost-box'] = ghost(30, 28, `${BOX_LID} M3.5 10 V23.5 Q3.5 25.5 5.5 25.5 H24.5 Q26.5 25.5 26.5 23.5 V10`);

// ---------- bobble hats (32 x 32): pompom, knitted dome with a band in the tag's motif, ribbed cuff ----------
const HAT_DOME = 'M3.5 24 Q3 9 16 8.5 Q29 9 28.5 24 Z';
const hat = (p) => svg(32, 32, `
<path d="${HAT_DOME}" fill="${p.hue}"/>
<path d="M20 9.5 Q28.5 11.5 28.25 23.75 H22 Q23.5 15 20 9.5 Z" fill="${p.deep}" stroke="none"/>
<g>${[9, 16, 23].map((x) => p.m(x, 18.5, 0.78)).join('')}</g>
<path d="M4 14 H28 M4 23 H28" stroke-width="1.5"/>
${hi(7, 10.5, 5, 2.2, 0.5)}
<path d="${HAT_DOME}" fill="none"/>
<rect x="2" y="23" width="28" height="7" rx="3" fill="${p.hue}"/>
<path d="M7 24.5 V28.5 M11 24.5 V28.5 M15 24.5 V28.5 M19 24.5 V28.5 M23 24.5 V28.5 M27 24.5 V28.5" stroke="${p.deep}" stroke-width="1.75"/>
<circle cx="16" cy="6" r="4.6" fill="${C.cream}"/>
<path d="M18.5 3.2 Q21 6 18 9.8" fill="none" stroke="${C.creamDeep}" stroke-width="2"/>`);
items['hat-dots'] = hat(HAT.dots);
items['hat-zigzag'] = hat(HAT.zigzag);
items['hat-flake'] = hat(HAT.flake);
ghosts['ghost-hat'] = ghost(32, 32, 'M3.5 23 Q3 9 12 8.6 A4.6 4.6 0 1 1 20 8.6 Q29 9 28.5 23 H30 V27 Q30 30 27 30 H5 Q2 30 2 27 V23 Z');

// ---------- candle lanterns (26 x 40): brass frame, dark glass with the tag's shape glowing, ring on top ----------
const LANT_OUT = 'M6 11 H20 L22 14 V33 H4 V14 Z';
const lantern = (shape) => svg(26, 40, `
<circle cx="13" cy="4.5" r="3" fill="none" stroke-width="2.5"/><circle cx="13" cy="4.5" r="3" fill="none" stroke="${C.gold}" stroke-width="1"/>
<path d="M5 12 L13 6.5 L21 12 Z" fill="${C.gold}"/>
<path d="${LANT_OUT}" fill="${C.goldDeep}"/>
<rect x="6.5" y="14.5" width="13" height="16" rx="1.5" fill="${C.soot}" stroke-width="1.75"/>
${cut(shape, 13, 22.5, 10, C.flame)}
<rect x="3" y="32.5" width="20" height="5" rx="1.5" fill="${C.gold}"/>
<path d="M17 33 H22.75 V37.25 H17 Z" fill="${C.goldDeep}" stroke="none"/>
<rect x="3" y="32.5" width="20" height="5" rx="1.5" fill="none"/>
${hi(7.5, 8.6, 4, 1.8, 0.55)}`);
items['lantern-star'] = lantern('star');
items['lantern-heart'] = lantern('heart');
items['lantern-moon'] = lantern('moon');
ghosts['ghost-lantern'] = ghost(26, 40, 'M10 4.5 A3 3 0 1 1 16 4.5 L21 12 L22 14 V32.5 H23 V37.5 H3 V32.5 H4 V14 L5 12 Z');

// ---------- window star (34 x 34): a gold star with a loop to hang from the ribbon's hook ----------
const STAR = (() => { const p = []; for (let i = 0; i < 10; i++) { const r = i % 2 ? 6.6 : 14.4, a = (Math.PI / 5) * i - Math.PI / 2; p.push(`${f(17 + r * Math.cos(a))} ${f(19 + r * Math.sin(a))}`); } return 'M' + p.join(' L') + ' Z'; })();
items['window-star'] = svg(34, 34, `
<circle cx="17" cy="3.2" r="2.2" fill="none" stroke-width="2"/>
<path d="${STAR}" fill="${C.gold}"/>
<path d="M17 19 L30.7 14.5 L21.8 21.1 L25.5 30.6 L17 24.6 Z" fill="${C.goldDeep}" stroke="none"/>
<path d="M17 19 L17 4.6 M17 19 L3.3 14.5 M17 19 L8.5 30.6" stroke="${C.goldLight}" stroke-width="1.5"/>
<path d="${STAR}" fill="none"/>
<circle cx="17" cy="19" r="2.6" fill="${C.cream}" stroke-width="1.5"/>`);
ghosts['ghost-star'] = ghost(34, 34, STAR);

// ---------- string-light reel (34 x 34): wooden reel seen side-on, green wire wound on it, a few bulbs ----------
items['light-reel'] = svg(34, 34, `
<rect x="7" y="8" width="20" height="18" fill="${C.pineDeep}"/>
<path d="M8 11 H26 M8 15 H26 M8 19 H26 M8 23 H26" stroke="${C.pine}" stroke-width="2"/>
${[[11, 13, C.goldLight], [19, 17, C.goldLight], [14, 22, C.goldLight], [23, 11, C.goldLight]].map(([x, y, c]) => `<ellipse cx="${x}" cy="${y}" rx="2.4" ry="3" fill="${c}" stroke-width="1.5"/>`).join('')}
<rect x="2.5" y="2.5" width="6" height="29" rx="2.5" fill="${C.woodLight}"/>
<rect x="25.5" y="2.5" width="6" height="29" rx="2.5" fill="${C.woodLight}"/>
<path d="M29 3 H29.5 Q31.25 3 31.25 5 V29 Q31.25 31.25 29.5 31.25 H29 Z" fill="${C.wood}" stroke="none"/>
<rect x="25.5" y="2.5" width="6" height="29" rx="2.5" fill="none"/>
${hi(4, 5, 2, 8, 0.55)}
<path d="M27 26 Q31 31 26 33" fill="none" stroke="${C.pineDeep}" stroke-width="2"/>`);
ghosts['ghost-reel'] = ghost(34, 34, 'M5 2.5 H29 Q31.5 2.5 31.5 5 V29 Q31.5 31.5 29 31.5 H5 Q2.5 31.5 2.5 29 V5 Q2.5 2.5 5 2.5 Z');

// ---------- wreath (44 x 44): pine ring, berries, a berry bow at the bottom, loop at the top ----------
items.wreath = svg(44, 44, `
<circle cx="22" cy="23" r="15" fill="none" stroke="${C.ink}" stroke-width="14"/>
<circle cx="22" cy="23" r="15" fill="none" stroke="${C.pine}" stroke-width="9.5"/>
<path d="M33 13 A15 15 0 0 1 30 36" fill="none" stroke="${C.pineDeep}" stroke-width="6"/>
<circle cx="22" cy="23" r="15" fill="none" stroke="${C.pineLight}" stroke-width="3" stroke-dasharray="3 6"/>
${[[11, 15], [31, 12], [8, 27], [36, 26], [17, 9]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6" fill="${C.berry}" stroke-width="1.5"/>`).join('')}
<path d="M22 37 l-9 -6 v12 z M22 37 l9 -6 v12 z" fill="${C.berry}" stroke-width="2"/>
<path d="M21 38 L16 43.5 M23 38 L28 43.5" stroke="${C.berryDeep}" stroke-width="3"/>
<circle cx="22" cy="37" r="3.2" fill="${C.berryDeep}" stroke-width="2"/>
<path d="M22 2 V6" stroke-width="2.5"/>`);
ghosts['ghost-wreath'] = ghost(44, 44, 'M22 1.5 A21.5 21.5 0 1 1 21.99 1.5 Z M22 15 A8 8 0 1 0 22.01 15 Z');

// ---------- nutcracker-style guard (22 x 50): original toy, follows the shelf silhouette ----------
items.nutcracker = svg(22, 50, `
<path d="M5 9 V3.5 Q5 1.5 7 1.5 H15 Q17 1.5 17 3.5 V9 Z" fill="${C.soot}"/>
<path d="M8 4 H10" stroke="${C.white}" stroke-width="1.5" opacity=".5"/>
<rect x="4" y="9" width="14" height="3" rx="1" fill="${C.gold}" stroke-width="1.75"/>
<rect x="5.5" y="12" width="11" height="8" rx="1.5" fill="${C.cream}"/>
<path d="M5.5 16 Q11 22 16.5 16 V20 H5.5 Z" fill="${C.snow}" stroke-width="1.5"/>
<circle cx="8.6" cy="14.6" r=".9" fill="${C.ink}" stroke="none"/><circle cx="13.4" cy="14.6" r=".9" fill="${C.ink}" stroke="none"/>
<path d="M4 20 H18 Q19.5 20 19.5 21.5 V34 H2.5 V21.5 Q2.5 20 4 20 Z" fill="${C.berry}"/>
<path d="M15 20.25 H18 Q19.25 20.25 19.25 21.5 V33.75 H15 Z" fill="${C.berryDeep}" stroke="none"/>
<path d="M11 21 V33" stroke="${C.gold}" stroke-width="1.5"/>
<g fill="${C.gold}" stroke="none"><circle cx="8.2" cy="24" r="1.1"/><circle cx="8.2" cy="28" r="1.1"/><circle cx="13.8" cy="24" r="1.1"/><circle cx="13.8" cy="28" r="1.1"/></g>
<path d="M4 20 H18 Q19.5 20 19.5 21.5 V34 H2.5 V21.5 Q2.5 20 4 20 Z" fill="none"/>
<rect x="2.5" y="30" width="17" height="3.5" fill="${C.soot}" stroke-width="1.5"/>
<rect x="4.5" y="34" width="5.7" height="10" fill="${C.pine}"/><rect x="11.8" y="34" width="5.7" height="10" fill="${C.pine}"/>
${hi(4.5, 22, 1.8, 6, 0.45)}
<path d="M2 44 H20 Q21 44 21 45.5 V48.5 H1 V45.5 Q1 44 2 44 Z" fill="${C.wood}"/>`);
ghosts['ghost-nutcracker'] = ghost(22, 50, TOY.nutcracker);

// ---------- snow globe (30 x 34) ----------
items['snow-globe'] = svg(30, 34, `
<circle cx="15" cy="14" r="12.5" fill="${C.frostLight}"/>
<path d="M4 18 Q15 13 26 18 A12.5 12.5 0 0 1 4 18 Z" fill="${C.snow}" stroke="none"/>
<path d="M15 5.5 L20 13 H17.5 L21 18 H9 L12.5 13 H10 Z" fill="${C.pine}" stroke-width="1.75"/>
<path d="M14 18 V20.5 H16 V18" fill="${C.woodDeep}" stroke-width="1.5"/>
<g fill="${C.white}" stroke="none"><circle cx="8" cy="9" r="1.1"/><circle cx="22" cy="8" r="1"/><circle cx="23" cy="13" r="1"/><circle cx="7" cy="14" r="1"/></g>
<path d="M19 3 A12.5 12.5 0 0 1 26.5 15" fill="none" stroke="${C.white}" stroke-width="2" opacity=".55"/>
${hi(7, 6, 3, 6, 0.5)}
<circle cx="15" cy="14" r="12.5" fill="none"/>
<path d="M3 22.5 H27 Q28.5 22.5 28.5 24 L26.5 32.5 H3.5 L1.5 24 Q1.5 22.5 3 22.5 Z" fill="${C.wood}"/>
<path d="M21 23 H28.25 L26.3 32.25 H22 Z" fill="${C.woodDeep}" stroke="none"/>
<path d="M3 26.5 H27" stroke="${C.gold}" stroke-width="2"/>
<path d="M3 22.5 H27 Q28.5 22.5 28.5 24 L26.5 32.5 H3.5 L1.5 24 Q1.5 22.5 3 22.5 Z" fill="none"/>`);

// ---------- music box (38 x 28): wooden box, gold band and star, winding key on the right ----------
items['music-box'] = svg(38, 28, `
<path d="M32 15 H35 V13 H37 V21 H35 V19 H32 Z" fill="${C.gold}" stroke-width="2"/>
<rect x="4" y="9" width="28" height="17.5" fill="${C.woodLight}"/>
<path d="M26 9.25 H31.75 V26.25 H26 Z" fill="${C.wood}" stroke="none"/>
<path d="M4 14 H32" stroke="${C.gold}" stroke-width="2.5"/>
<path d="M18 16.5 L19.3 19.6 L22.6 19.8 L20 21.9 L20.9 25 L18 23.2 L15.1 25 L16 21.9 L13.4 19.8 L16.7 19.6 Z" fill="${C.gold}" stroke-width="1.25"/>
<rect x="4" y="9" width="28" height="17.5" fill="none"/>
<path d="M3 4 Q3 2 5 2 H31 Q33 2 33 4 V9 H3 Z" fill="${C.wood}"/>
${hi(6, 3.8, 12, 1.8, 0.5)}
<rect x="15" y="6.4" width="6" height="2.6" rx="1" fill="${C.gold}" stroke-width="1.25"/>`);

// ---------- sled (96 x 32): wooden slats on berry runners that curl up at the front ----------
items.sled = svg(96, 32, `
<path d="M6 25 H78 Q92 25 92 13 Q92 6 86 6 Q81 6 81 11" fill="none" stroke-width="7"/>
<path d="M6 25 H78 Q92 25 92 13 Q92 6 86 6 Q81 6 81 11" fill="none" stroke="${C.berry}" stroke-width="3.6"/>
<path d="M18 13 V25 M40 13 V25 M62 13 V25" stroke-width="5"/><path d="M18 13 V25 M40 13 V25 M62 13 V25" stroke="${C.berryDeep}" stroke-width="2.4"/>
<rect x="4" y="5" width="78" height="10" rx="3" fill="${C.woodLight}"/>
<path d="M4.5 11 H81.5 V12 Q81.5 14.75 79 14.75 H7 Q4.5 14.75 4.5 12 Z" fill="${C.wood}" stroke="none"/>
<path d="M30 5.5 V14.5 M56 5.5 V14.5" stroke="${C.woodDeep}" stroke-width="1.75"/>
${hi(8, 7, 18, 2, 0.5)}
<rect x="4" y="5" width="78" height="10" rx="3" fill="none"/>
<path d="M4 6 Q-0.5 2 2 0.8" fill="none" stroke="${C.oatDeeper}" stroke-width="2"/>`);
ghosts['ghost-sled'] = ghost(96, 32, 'M7 4.5 H79 Q85 2.5 89 3.5 Q95.5 6 95 13 Q94.5 28.5 78 28.5 H5 Q2.5 28.5 2.5 26 V7 Q2.5 4.5 7 4.5 Z');

// ---------- ice skates (40 x 46): a cream pair hung by their laces, silver blades ----------
const skate = (tx, flip) => `<g transform="translate(${tx} 0)${flip ? ' translate(20 0) scale(-1 1)' : ''}">
<path d="M4 14 H13 V30 Q18 30.5 18.5 35 V37 H3 V16 Q3 14 4 14 Z" fill="${C.cream}"/>
<path d="M13.5 30.5 Q18 31 18.25 35 V36.75 H12 Q14.5 34 13.5 30.5 Z" fill="${C.creamDeep}" stroke="none"/>
<path d="M6 19 L11 21 M6 23 L11 25 M6 27 L11 29" stroke="${C.berry}" stroke-width="1.5"/>
<path d="M4 14 H13 V30 Q18 30.5 18.5 35 V37 H3 V16 Q3 14 4 14 Z" fill="none"/>
<path d="M5 37 V40 M16 37 V40" stroke-width="2"/>
<path d="M1.5 40 H19 Q20 43.5 17 43.5 H3 Q1.5 43.5 1.5 42 Z" fill="${C.frostLight}" stroke-width="2"/>
</g>`;
items.skates = svg(40, 46, `
<path d="M9 14 Q20 -2 31 14" fill="none" stroke-width="3.5"/><path d="M9 14 Q20 -2 31 14" fill="none" stroke="${C.berryLight}" stroke-width="1.5"/>
${skate(1.5, false)}${skate(18.5, true)}
${hi(6, 16, 2, 8, 0.45)}`);

// ---------- photo album (30 x 42): pine cloth cover, gold corners, a little snowy photo in a cream window ----------
items['photo-album'] = svg(30, 42, `
<rect x="2.5" y="2.5" width="25" height="37" rx="3" fill="${C.pine}"/>
<path d="M22 3 H24.5 Q27.25 3 27.25 5.5 V36.5 Q27.25 39.25 24.5 39.25 H22 Z" fill="${C.pineDeep}" stroke="none"/>
<path d="M6.5 3 V39" stroke="${C.pineDeep}" stroke-width="2"/>
<rect x="9.5" y="9" width="14" height="16" rx="1.5" fill="${C.cream}" stroke-width="1.75"/>
<rect x="11.5" y="11" width="10" height="9" fill="${C.frost}" stroke="none"/><path d="M11.5 18 Q15 15 18 17 T21.5 16.5 V20 H11.5 Z" fill="${C.snow}" stroke="none"/>
<path d="M11.5 22.8 H21.5" stroke="${C.oatDeeper}" stroke-width="1.5"/>
<g fill="${C.gold}" stroke-width="1.5"><path d="M27.5 9 V5 Q27.5 2.5 25 2.5 H21 Z"/><path d="M27.5 33 V37 Q27.5 39.5 25 39.5 H21 Z"/></g>
${hi(9, 28, 12, 2, 0.45)}
<rect x="2.5" y="2.5" width="25" height="37" rx="3" fill="none"/>`);

// ---------- knitted scarf (46 x 56): berry with cream stripes, looped round the neck, ends hanging, fringes ----------
items.scarf = svg(46, 56, `
<path d="M6 6 Q23 16 40 6 L42 14 Q23 26 4 14 Z" fill="${C.berry}"/>
<path d="M30 30 L41 28 L44 46 L33 48 Z" fill="${C.berry}"/>
<path d="M38 28.6 L41 28 L44 46 L40.5 46.6 Z" fill="${C.berryDeep}" stroke="none"/>
<path d="M31.5 37 L42.3 35.2 M32.4 41.5 L43 39.7" stroke="${C.cream}" stroke-width="2.4"/>
<path d="M30 30 L41 28 L44 46 L33 48 Z" fill="none"/>
<path d="M33.5 48.5 L33 53 M36.5 48 L36.3 52.5 M39.5 47.5 L39.8 52 M42.5 47 L43 51.5" stroke-width="1.75"/>
<path d="M8 13 Q6 30 9 46 L20 46 Q18 30 20 15 Z" fill="${C.berry}"/>
<path d="M16 14.5 L20 15 Q18 30 20 46 H16.5 Q14.5 30 16 14.5 Z" fill="${C.berryDeep}" stroke="none"/>
<path d="M7.3 32 H18.5 M7.6 37 H18.8" stroke="${C.cream}" stroke-width="2.4"/>
${hi(10, 18, 2, 8, 0.5)}
<path d="M8 13 Q6 30 9 46 L20 46 Q18 30 20 15 Z" fill="none"/>
<path d="M10 46.5 V52 M13 46.5 V52.5 M16 46.5 V52.5 M19 46.5 V52" stroke-width="1.75"/>
<path d="M14 16 Q24 24 33 31 L40 28.5 Q32 20 26 17 Z" fill="${C.berry}"/>
<path d="M26 17 Q32 20 40 28.5 L36 30 Q30 23 24 19.5 Z" fill="${C.berryDeep}" stroke="none"/>
<path d="M14 16 Q24 24 33 31 L40 28.5 Q32 20 26 17 Z" fill="none"/>
<path d="M10 9.6 Q23 17 36 9.6" fill="none" stroke="${C.cream}" stroke-width="2.4"/>`);

// ---------- decoys: things that belong nowhere in the attic (decoy look rule, difficulty.md section 5) ----------
// crumpled newspaper (stone, grey print lines)
items.newspaper = svg(34, 28, `
<path d="M4 9 Q6 3 13 4 Q19 1.5 24 4.5 Q31 4.5 30.5 11 Q32 16 29 20 Q29 26 21 25.5 Q16 27 11 25 Q3 25.5 3.5 18.5 Q1.5 13.5 4 9 Z" fill="${C.stone}"/>
<path d="M30.5 11 Q32 16 29 20 Q29 26 21 25.5 Q16 27 11 25 Q20 22 23 16 Q25 12 30.5 11 Z" fill="${C.stoneDeep}" stroke="none"/>
<g stroke="${C.ink}" stroke-width="1.25" opacity=".45"><path d="M8 11 H14 M8 14 H13 M17 8 H24 M17 11 H23 M9 19 H15 M18 19 H23"/></g>
<rect x="17" y="13.5" width="6" height="3.5" fill="${C.oatDeeper}" stroke="none"/>
<g fill="none" stroke-width="1.5"><path d="M13 4 Q15 10 12 14 Q10 18 11 25 M12 14 Q18 16 22 12 Q23 8 24 4.5"/></g>
<path d="M4 9 Q6 3 13 4 Q19 1.5 24 4.5 Q31 4.5 30.5 11 Q32 16 29 20 Q29 26 21 25.5 Q16 27 11 25 Q3 25.5 3.5 18.5 Q1.5 13.5 4 9 Z" fill="none"/>`);
// empty wrapping-paper tube (kraft), seen lying at a slant
items['paper-tube'] = svg(46, 22, `
<path d="M8 5 H40 V17 H8 Z" fill="${C.oatDeeper}"/>
<path d="M8 13 H40 V17 H8 Z" fill="${C.woodLight}" stroke="none" opacity=".8"/>
<path d="M14 5 L22 17 M24 5 L32 17 M34 5 L40 14" stroke="${C.woodLight}" stroke-width="1.5"/>
<path d="M8 5 H40 M8 17 H40" fill="none"/>
<ellipse cx="40" cy="11" rx="3.5" ry="6" fill="${C.oatDeeper}"/>
<ellipse cx="8" cy="11" rx="3.5" ry="6" fill="${C.oatDeeper}"/><ellipse cx="8" cy="11" rx="1.8" ry="3.6" fill="${C.woodDeep}" stroke="none"/>
${hi(12, 6.6, 16, 1.6, 0.45)}`);
// coil of garden twine (wood light), loose end
items.twine = svg(32, 28, `
<ellipse cx="15" cy="15" rx="12.5" ry="10.5" fill="${C.woodLight}"/>
<path d="M20 5.5 Q27.5 8 27.5 15 Q27.5 23 18 25.4 Q24 20 23.5 14 Q23 9 20 5.5 Z" fill="${C.wood}" stroke="none"/>
<g fill="none" stroke="${C.woodDeep}" stroke-width="1.5"><ellipse cx="15" cy="15" rx="8.5" ry="7"/><ellipse cx="15" cy="15" rx="4.5" ry="3.6"/></g>
<ellipse cx="15" cy="15" rx="2" ry="1.6" fill="${C.woodDark}" stroke="none"/>
${hi(7, 8, 5, 2, 0.5)}
<ellipse cx="15" cy="15" rx="12.5" ry="10.5" fill="none"/>
<path d="M26 18 Q31 20 29.5 25 Q28 27 25 26" fill="none" stroke-width="3.6"/><path d="M26 18 Q31 20 29.5 25 Q28 27 25 26" fill="none" stroke="${C.woodLight}" stroke-width="1.6"/>`);
// sheet of bubble wrap (snow), a corner folded over
items['bubble-wrap'] = svg(36, 28, `
<path d="M3 6 L27 2.5 L33 22 L7 25.5 Z" fill="${C.snow}"/>
<path d="M27 2.5 L33 22 L24 23.2 Q29 14 27 2.5 Z" fill="${C.stone}" stroke="none"/>
<g fill="none" stroke="${C.stoneDeep}" stroke-width="1.25">${[[9, 9], [15, 8], [21, 7], [10, 15], [16, 14], [22, 13], [12, 21], [18, 20], [24, 19]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.2"/>`).join('')}</g>
<path d="M3 6 L27 2.5 L33 22 L7 25.5 Z" fill="none"/>
<path d="M27 2.5 L33 22 L27 15 Z" fill="${C.cream}" stroke-width="2"/>
${hi(6, 8, 2, 6, 0.5)}`);

for (const [id, s] of Object.entries(items)) writeFileSync(new URL(`items/${id}.svg`, DIR), s);
for (const [id, s] of Object.entries(ghosts)) writeFileSync(new URL(`targets/${id}.svg`, DIR), s);
const shared = new URL('../../assets/', DIR);
copyFileSync(new URL('items/gift-final.svg', shared), new URL('items/gift-final.svg', DIR));
copyFileSync(new URL('items/gift-final-open.svg', shared), new URL('items/gift-final-open.svg', DIR));
copyFileSync(new URL('targets/ghost-gift-final.svg', shared), new URL('targets/ghost-gift-final.svg', DIR));
console.log('attic items', Object.keys(items).length + 2, 'ghosts', Object.keys(ghosts).length + 1);
