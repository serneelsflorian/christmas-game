// F13: writes the porch's item art (design/scenes/porch/items/*.svg) and easy-mode ghosts (targets/*.svg).
//   node design/scenes/porch/gen-items.mjs
// F3 item rules (style guide section 2): ink outline 2.5, round joins, flat fill + one shade in the hue's deep tone
// (right / bottom) + one white highlight top-left (40 to 55 %), no ids, no text, viewBox = the item's box (no width/height).
// The big present reuses the shared art (design/assets/items/gift-final*.svg, targets/ghost-gift-final.svg), copied in.
import { mkdirSync, writeFileSync, copyFileSync } from 'node:fs';
import { C, f, MITTEN, WELLY, ORN, motif } from './art.mjs';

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

// ---------- mittens (26 x 34): ribbed cream cuff on top (they hang from a peg by it), knitted hand, thumb on the left;
// the motif on the back of the hand is the one on the tag above the peg ----------
const MIT_HAND = 'M8 10 H23 V24.5 Q23 32 16 32 H14.5 Q8 32 8 25 V24 Q1.6 24.4 1.6 18.6 Q1.6 13.6 8 14.2 Z';
const mitten = (p) => svg(26, 34, `
<path d="${MIT_HAND}" fill="${p.hue}"/>
<path d="M19 10.5 H22.75 V24.5 Q22.75 31.75 16 31.75 H13.5 Q19.5 29 19 10.5 Z" fill="${p.deep}" stroke="none"/>
<path d="M8 15 Q5 17 6 22.6" fill="none" stroke="${p.deep}" stroke-width="1.75"/>
${motif[p.m](15.5, 21.4, p.mc, 1.3)}
${hi(9.6, 12, 2, 5, 0.45)}
<path d="${MIT_HAND}" fill="none"/>
<rect x="6" y="2.5" width="18" height="9" rx="2.5" fill="${C.cream}"/>
<path d="M10 4.5 V9.5 M13.5 4.5 V9.5 M17 4.5 V9.5 M20.5 4.5 V9.5" stroke="${C.creamDeep}" stroke-width="1.75"/>
<rect x="6" y="2.5" width="18" height="9" rx="2.5" fill="none"/>`);
items['mitten-heart'] = mitten(MITTEN.heart);
items['mitten-diamond'] = mitten(MITTEN.diamond);
items['mitten-star'] = mitten(MITTEN.star);
ghosts['ghost-mitten'] = ghost(26, 34, `M6 5 Q6 2.5 8.5 2.5 H21.5 Q24 2.5 24 5 V11.5 H23 V24.5 Q23 32 16 32 H14.5 Q8 32 8 25 V24 Q1.6 24.4 1.6 18.6 Q1.6 13.6 8 14.2 V11.5 H6 Z`);

// ---------- wellies (a pair, 40 x 50 / 32 x 40 / 28 x 35): rubber boots in the group's hue, the motif on the shaft,
// a dark sole with tread; the back boot peeks out behind the front one. Drawn at each size so outlines stay 2.5 ----------
const bootPath = (x, y, w, h) => {
  // shaft from (x, y) w wide down to the foot; the toe points right
  const sx = x, sw = w * 0.62, foot = y + h * 0.78, toe = x + w;
  return `M${f(sx)} ${f(y + 2)} Q${f(sx)} ${f(y)} ${f(sx + 2)} ${f(y)} H${f(sx + sw - 2)} Q${f(sx + sw)} ${f(y)} ${f(sx + sw)} ${f(y + 2)} V${f(foot - h * 0.12)} Q${f(sx + sw + 2)} ${f(foot - h * 0.06)} ${f(toe - w * 0.14)} ${f(foot - h * 0.03)} Q${f(toe)} ${f(foot)} ${f(toe)} ${f(y + h * 0.9)} H${f(sx)} Z`;
};
const welly = (p) => {
  const W = p.w, H = p.h, k = W / 40;
  const bw = W * 0.7, bh = H - 4;
  const back = { x: W * 0.27, y: 2, w: bw, h: bh - 3 };
  const front = { x: 2.5, y: 5, w: bw, h: bh - 3 };
  const boot = (b, isFront) => {
    const sole = b.y + b.h * 0.9;
    return `<path d="${bootPath(b.x, b.y, b.w, b.h)}" fill="${isFront ? p.hue : p.deep}"/>
${isFront ? `<path d="M${f(b.x + b.w * 0.62 - 5 * k)} ${f(b.y + 2)} H${f(b.x + b.w * 0.62 - 1.25)} V${f(b.y + b.h * 0.66)} Q${f(b.x + b.w * 0.75)} ${f(b.y + b.h * 0.73)} ${f(b.x + b.w * 0.86)} ${f(b.y + b.h * 0.75)} Q${f(b.x + b.w - 1.25)} ${f(b.y + b.h * 0.78)} ${f(b.x + b.w - 1.25)} ${f(sole - 1)} H${f(b.x + b.w * 0.62 - 5 * k)} Z" fill="${p.deep}" stroke="none"/>` : ''}
${isFront ? motif[p.m](b.x + b.w * 0.31, b.y + b.h * 0.36, p.mc, 1.35 * Math.max(k, 0.82)) : ''}
${isFront ? hi(b.x + 3 * k, b.y + 5 * k, 2.2, 10 * k, 0.45) : ''}
<path d="${bootPath(b.x, b.y, b.w, b.h)}" fill="none"/>
<rect x="${f(b.x - 1)}" y="${f(sole)}" width="${f(b.w + 1)}" height="${f(Math.max(4.5, 6 * k))}" rx="2" fill="${C.soot}"/>
<path d="M${f(b.x + 3)} ${f(sole + Math.max(4.5, 6 * k))} v-2 M${f(b.x + b.w * 0.3)} ${f(sole + Math.max(4.5, 6 * k))} v-2 M${f(b.x + b.w * 0.6)} ${f(sole + Math.max(4.5, 6 * k))} v-2 M${f(b.x + b.w - 3)} ${f(sole + Math.max(4.5, 6 * k))} v-2" stroke="${C.cream}" stroke-width="1.25" opacity=".6"/>
<path d="M${f(b.x + 1)} ${f(b.y + 1.5)} H${f(b.x + b.w * 0.62 - 1)}" stroke="${isFront ? p.light : p.hue}" stroke-width="${f(2.5 * Math.max(k, 0.8))}"/>`;
  };
  return svg(W, H, boot(back, false) + boot(front, true));
};
items['welly-big'] = welly(WELLY.big);
items['welly-mid'] = welly(WELLY.mid);
items['welly-small'] = welly(WELLY.small);
{
  const p = WELLY.big, W = p.w, H = p.h, bw = W * 0.7, bh = H - 4;
  ghosts['ghost-welly'] = ghost(W, H, `${bootPath(W * 0.27, 2, bw, bh - 3)} ${bootPath(2.5, 5, bw, bh - 3)} M1.5 ${f(5 + (bh - 3) * 0.9)} H${f(W * 0.27 + bw)} V${f(H - 1.5)} H1.5 Z`);
}

// ---------- ornaments (26 x 30): round glass bauble in the group's hue with its pattern, gold cap and loop ----------
const ornament = (p) => svg(26, 30, `
<circle cx="13" cy="4.2" r="2.4" fill="none" stroke-width="2"/>
<circle cx="13" cy="18.6" r="10.4" fill="${p.hue}"/>
<path d="M19 10.5 A10.4 10.4 0 0 1 15.5 28.7 Q22 24 22 18 Q22 13.5 19 10.5 Z" fill="${p.deep}" stroke="none"/>
${motif[p.m](13, 18.8, p.mc, 1.3)}
${hi(6.2, 12.4, 3, 3, 0.55)}
<circle cx="13" cy="18.6" r="10.4" fill="none"/>
<rect x="9.2" y="5.6" width="7.6" height="4.4" rx="1.4" fill="${C.gold}" stroke-width="1.75"/>`);
items['orn-flake'] = ornament(ORN.flake);
items['orn-stripes'] = ornament(ORN.stripes);
items['orn-dots'] = ornament(ORN.dots);
ghosts['ghost-ornament'] = ghost(26, 30, 'M10.6 4.2 A2.4 2.4 0 1 1 15.4 4.2 L16.8 5.6 V8.6 A10.4 10.4 0 1 1 9.2 8.6 V5.6 Z');

// ---------- wreath (44 x 44): pine ring, berries, a berry bow at the bottom, loop at the top ----------
items.wreath = svg(44, 44, `
<circle cx="22" cy="23" r="15" fill="none" stroke="${C.ink}" stroke-width="14"/>
<circle cx="22" cy="23" r="15" fill="none" stroke="${C.pine}" stroke-width="9.5"/>
<path d="M33 13 A15 15 0 0 1 30 36" fill="none" stroke="${C.pineDeep}" stroke-width="6"/>
<circle cx="22" cy="23" r="15" fill="none" stroke="${C.pineLight}" stroke-width="3" stroke-dasharray="3 6"/>
<path d="M11 11 Q16 7.5 21 8.5" fill="none" stroke="${C.snow}" stroke-width="3"/>
${[[11, 16], [31, 12], [8, 28], [36, 26], [17, 9.5], [27, 9]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6" fill="${C.berry}" stroke-width="1.5"/>`).join('')}
${[[13, 35], [31, 35]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="2.6" ry="3.4" fill="${C.goldDeep}" stroke-width="1.5" transform="rotate(${x < 22 ? 30 : -30} ${x} ${y})"/>`).join('')}
<path d="M22 37 l-9 -6 v12 z M22 37 l9 -6 v12 z" fill="${C.gold}" stroke-width="2"/>
<path d="M21 38 L16 43.5 M23 38 L28 43.5" stroke="${C.goldDeep}" stroke-width="3"/>
<circle cx="22" cy="37" r="3.2" fill="${C.goldDeep}" stroke-width="2"/>
<path d="M22 2 V6" stroke-width="2.5"/>`);
ghosts['ghost-wreath'] = ghost(44, 44, 'M22 1.5 A21.5 21.5 0 1 1 21.99 1.5 Z M22 15 A8 8 0 1 0 22.01 15 Z');

// ---------- snowman's top hat (44 x 34): soot crown, berry band with a holly sprig, wide brim ----------
items['top-hat'] = svg(44, 34, `
<path d="M10 4.5 Q10 2.5 12 2.5 H32 Q34 2.5 34 4.5 V27 H10 Z" fill="${C.soot}"/>
<path d="M28 2.75 H32 Q33.75 2.75 33.75 4.5 V26.75 H28 Z" fill="${C.ink}" stroke="none"/>
<rect x="10" y="18" width="24" height="7" fill="${C.berry}"/>
<path d="M28 18.25 H33.75 V24.75 H28 Z" fill="${C.berryDeep}" stroke="none"/>
<rect x="10" y="18" width="24" height="7" fill="none"/>
${hi(13, 5.5, 2.2, 9, 0.4)}
<path d="M10 4.5 Q10 2.5 12 2.5 H32 Q34 2.5 34 4.5 V27 H10 Z" fill="none"/>
<path d="M14.5 16 Q12 12.5 15.5 10.5 Q17 14 14.5 16 Z M15.5 17 Q19 13.5 21.5 16.5 Q18 18.5 15.5 17 Z" fill="${C.pineLight}" stroke-width="1.5"/>
<circle cx="15.5" cy="19" r="2.2" fill="${C.berryLight}" stroke-width="1.5"/><circle cx="19" cy="19.8" r="2" fill="${C.berryLight}" stroke-width="1.5"/>
<path d="M2.5 29 Q2.5 25.5 7 25.5 H37 Q41.5 25.5 41.5 29 Q41.5 31.5 37 31.5 H7 Q2.5 31.5 2.5 29 Z" fill="${C.soot}"/>
<path d="M30 25.75 H37 Q41.25 25.75 41.25 29 Q41.25 31.25 37 31.25 H30 Z" fill="${C.ink}" stroke="none"/>
<path d="M2.5 29 Q2.5 25.5 7 25.5 H37 Q41.5 25.5 41.5 29 Q41.5 31.5 37 31.5 H7 Q2.5 31.5 2.5 29 Z" fill="none"/>`);
ghosts['ghost-hat'] = ghost(44, 34, 'M10 4.5 Q10 2.5 12 2.5 H32 Q34 2.5 34 4.5 V25.5 H37 Q41.5 25.5 41.5 29 Q41.5 31.5 37 31.5 H7 Q2.5 31.5 2.5 29 Q2.5 25.5 7 25.5 H10 Z');

// ---------- carrot nose (32 x 20): fat end on the left (goes in the hole), tip to the right ----------
const CARROT = 'M4.5 5 Q2 7 2 10 Q2 13.5 4.5 15 Q18 14.5 30 11 Q31 10 30 9 Q18 5.5 4.5 5 Z';
items.carrot = svg(32, 20, `
<path d="${CARROT}" fill="${C.ember}"/>
<path d="M4.5 15 Q18 14.5 30 11 Q31 10 30.6 9.6 Q18 11.5 5 12 Z" fill="${C.goldDeep}" stroke="none" opacity=".75"/>
<path d="M10 7 V9.5 M16 7.6 V10 M21.5 8.4 V10.4" stroke="${C.goldDeep}" stroke-width="1.75"/>
${hi(5.5, 7, 8, 2, 0.5)}
<path d="${CARROT}" fill="none"/>`);
ghosts['ghost-carrot'] = ghost(32, 20, CARROT);

// ---------- snowman's scarf (54 x 40): berry knit with cream stripes, wrapped round the neck, one end hanging, fringes ----------
items.scarf = svg(54, 40, `
<path d="M12 23 L8 34 L18 36.5 L21 24 Z" fill="${C.berry}"/>
<path d="M17 24 L21 24 L18 36.5 L14.5 35.6 Z" fill="${C.berryDeep}" stroke="none"/>
<path d="M10.5 27 L19.8 29 M9.2 31 L18.8 33" stroke="${C.cream}" stroke-width="2.4"/>
<path d="M12 23 L8 34 L18 36.5 L21 24 Z" fill="none"/>
<path d="M9 35.5 L7.5 38.5 M12.5 36.4 L11.5 39 M16 37.2 L15.5 39.5" stroke-width="1.75"/>
<path d="M3 8 Q27 18 51 8 L51.5 17 Q27 28 2.5 17 Z" fill="${C.berry}"/>
<path d="M40 13.5 Q46 11.5 51.2 8.6 L51.4 16.8 Q46 19.6 40 21.4 Z" fill="${C.berryDeep}" stroke="none"/>
<path d="M14 11.8 L13.4 21 M22 13.6 L21.8 23.2 M32 13.6 L32.2 23.2 M40 11.8 L40.6 21" stroke="${C.cream}" stroke-width="2.4"/>
${hi(5, 10.5, 6, 2, 0.5)}
<path d="M3 8 Q27 18 51 8 L51.5 17 Q27 28 2.5 17 Z" fill="none"/>
<path d="M9 18 Q12 18.5 14 19.8 L11.5 25 Q9 23 9 18 Z" fill="${C.berryDeep}"/>`);

// ---------- coal buttons (20 x 44): three lumps of coal in a row, as they sit down a snowman's front ----------
const lump = (cx, cy, r, a) => { const p = []; for (let i = 0; i < 7; i++) { const t = (i / 7) * Math.PI * 2 + a, rr = r * (i % 2 ? 0.86 : 1.04); p.push(`${f(cx + rr * Math.cos(t))} ${f(cy + rr * Math.sin(t))}`); } return `M${p.join(' L')} Z`; };
items['coal-buttons'] = svg(20, 44, [[10, 7.5, 0.3], [10, 22, 1.1], [10, 36.5, 2.2]].map(([x, y, a]) => `
<path d="${lump(x, y, 6.2, a)}" fill="${C.soot}"/>
<path d="M${x + 1} ${y + 5.4} Q${x + 6} ${y + 3} ${x + 6} ${y - 2} L${x + 2} ${y + 1} Z" fill="${C.ink}" stroke="none"/>
${hi(x - 3.5, y - 3.5, 3, 2, 0.4)}
<path d="${lump(x, y, 6.2, a)}" fill="none"/>`).join(''));

// ---------- sled (30 x 84), standing on its tail: wooden slats on two berry runners that curl over at the top ----------
items.sled = svg(30, 84, `
<path d="M6 80 V14 Q6 5 11 5 Q15 5 15 10" fill="none" stroke-width="7"/><path d="M6 80 V14 Q6 5 11 5 Q15 5 15 10" fill="none" stroke="${C.berry}" stroke-width="3.6"/>
<path d="M24 80 V14 Q24 5 19 5 Q15 5 15 10" fill="none" stroke-width="7"/><path d="M24 80 V14 Q24 5 19 5 Q15 5 15 10" fill="none" stroke="${C.berry}" stroke-width="3.6"/>
<rect x="3" y="16" width="24" height="62" rx="3" fill="${C.woodLight}"/>
<path d="M21 16.5 H24 Q26.75 16.5 26.75 19 V75 Q26.75 77.75 24 77.75 H21 Z" fill="${C.wood}" stroke="none"/>
<path d="M3.5 31 H26.5 M3.5 47 H26.5 M3.5 63 H26.5" stroke="${C.woodDeep}" stroke-width="1.75"/>
${hi(6, 19, 2, 10, 0.5)}
<rect x="3" y="16" width="24" height="62" rx="3" fill="none"/>
<path d="M10 16 Q15 24 20 16" fill="none" stroke="${C.oatDeeper}" stroke-width="2"/>`);
ghosts['ghost-sled'] = ghost(30, 84, 'M2.5 14 Q2.5 1.5 11 1.5 Q15 1.5 15 4 Q15 1.5 19 1.5 Q27.5 1.5 27.5 14 V82 H2.5 Z');

// ---------- bird feeder (34 x 44): little wooden house, berry roof, round hole, a tray of seeds, hanging loop ----------
items['bird-feeder'] = svg(34, 44, `
<circle cx="17" cy="4" r="2.6" fill="none" stroke-width="2"/>
<rect x="6" y="15" width="22" height="21" fill="${C.woodLight}"/>
<path d="M22 15.5 H27.75 V35.75 H22 Z" fill="${C.wood}" stroke="none"/>
<circle cx="17" cy="23" r="4" fill="${C.woodDark}" stroke-width="2"/>
<rect x="6" y="15" width="22" height="21" fill="none"/>
<path d="M2.5 18 L17 6.5 L31.5 18 Z" fill="${C.berry}"/>
<path d="M17 6.8 L31.2 17.8 H24 Z" fill="${C.berryDeep}" stroke="none"/>
${hi(9, 13.5, 7, 1.8, 0.5)}
<path d="M2.5 18 L17 6.5 L31.5 18 Z" fill="none"/>
<path d="M3 36 H31 V41.5 H3 Z" fill="${C.wood}"/>
<g fill="${C.gold}" stroke="${C.goldDeep}" stroke-width="1"><ellipse cx="9" cy="34.5" rx="2" ry="1.4"/><ellipse cx="13.5" cy="33.6" rx="2" ry="1.4"/><ellipse cx="20" cy="34" rx="2" ry="1.4"/><ellipse cx="25" cy="34.6" rx="2" ry="1.4"/></g>`);

// ---------- lantern (26 x 40): soot frame, warm glass with a candle, gold top and ring handle; glows once placed ----------
items.lantern = svg(26, 40, `
<path d="M8.5 7.5 Q8.5 1.5 13 1.5 Q17.5 1.5 17.5 7.5" fill="none" stroke-width="2.5"/>
<path d="M4.5 12.5 L13 6.5 L21.5 12.5 Z" fill="${C.gold}"/>
<rect x="4.5" y="12" width="17" height="21" rx="2" fill="${C.goldLight}"/>
<rect x="10.5" y="21" width="5" height="9" rx="1" fill="${C.cream}" stroke-width="1.5"/>
<path d="M13 14.6 Q15.6 17.6 13 20 Q10.4 17.6 13 14.6 Z" fill="${C.ember}" stroke-width="1.25"/>
<path d="M4.5 12 H21.5 V33 H4.5 Z M13 12 V33" fill="none" stroke="${C.soot}" stroke-width="2.5"/>
<path d="M16.5 13 H20.25 V32 H16.5" fill="${C.gold}" stroke="none" opacity=".45"/>
<rect x="4.5" y="12" width="17" height="21" rx="2" fill="none"/>
<rect x="2.5" y="32.5" width="21" height="5" rx="1.5" fill="${C.soot}"/>
${hi(6.5, 14, 2, 8, 0.55)}`);

// ---------- snow shovel (32 x 116): D-grip, wooden shaft, a frost-blue blade ----------
items.shovel = svg(32, 116, `
<path d="M10 4 Q10 2 12 2 H20 Q22 2 22 4 V9 Q22 12 18 13 H14 Q10 12 10 9 Z" fill="none" stroke-width="7"/>
<path d="M10 4 Q10 2 12 2 H20 Q22 2 22 4 V9 Q22 12 18 13 H14 Q10 12 10 9 Z" fill="none" stroke="${C.woodLight}" stroke-width="3"/>
<rect x="13" y="12" width="6" height="70" rx="2" fill="${C.woodLight}"/>
<path d="M17 12.5 H18.75 V81.75 H17 Z" fill="${C.wood}" stroke="none"/>
<rect x="13" y="12" width="6" height="70" rx="2" fill="none"/>
<path d="M11 80 H21 L22 86 H10 Z" fill="${C.soot}"/>
<path d="M3 85 H29 V107 Q29 113 23 113 H9 Q3 113 3 107 Z" fill="${C.frostDeep}"/>
<path d="M23 85.25 H28.75 V107 Q28.75 112.75 23 112.75 H20 Q24 108 23 85.25 Z" fill="${C.soot}" stroke="none" opacity=".7"/>
<path d="M7 89 V104" stroke="${C.frost}" stroke-width="2.5"/>
<path d="M3 85 H29 V107 Q29 113 23 113 H9 Q3 113 3 107 Z" fill="none"/>
<path d="M4 109 Q16 104 28 109" fill="none" stroke="${C.snow}" stroke-width="3"/>`);

// ---------- bench cushion (40 x 36): pine with a cream plaid, berry ties at the top corners ----------
items.cushion = svg(40, 36, `
<path d="M5 8 Q20 5 35 8 Q38 20 35 32 Q20 35 5 32 Q2 20 5 8 Z" fill="${C.pine}"/>
<path d="M28 6.8 Q32.5 7.2 34.75 8.2 Q37.5 20 34.75 31.8 Q30 33 25 33.5 Q31 20 28 6.8 Z" fill="${C.pineDeep}" stroke="none"/>
<path d="M14 6.5 Q12.5 20 14 33.5 M26 6.5 Q27.5 20 26 33.5 M3.5 15 Q20 12.5 36.5 15 M3.5 25 Q20 27.5 36.5 25" fill="none" stroke="${C.cream}" stroke-width="2.4" opacity=".9"/>
${hi(7, 10, 5, 2.2, 0.45)}
<path d="M5 8 Q20 5 35 8 Q38 20 35 32 Q20 35 5 32 Q2 20 5 8 Z" fill="none"/>
<path d="M5 8 l-3 -5 M5 8 l3.5 -5.5 M35 8 l3 -5 M35 8 l-3.5 -5.5" stroke="${C.berry}" stroke-width="2.4"/>`);

// ---------- decoys: things that belong nowhere on the porch (decoy look rule, difficulty.md section 5) ----------
// F13 review round 1: the rolled newspaper (its porch home would be the doormat) is now an empty paper bag with a
// rolled-down top (stone, stoneDeep shade, the creased gussets); nothing on the porch holds a paper bag
items['paper-bag'] = svg(32, 36, `
<path d="M4 11 L6 33.5 H26 L28 11 Z" fill="${C.stone}"/>
<path d="M21 11.5 H27.5 L25.6 33.2 H21.5 Q23.5 22 21 11.5 Z" fill="${C.stoneDeep}" stroke="none"/>
<path d="M9 13 L10 31 M23 13 L22 31 M10 31 L16 27 L22 31" fill="none" stroke="${C.stoneDeep}" stroke-width="1.75"/>
<path d="M4 11 L6 33.5 H26 L28 11 Z" fill="none"/>
<path d="M3 5 L6.5 3 L10 5.5 L13.5 2.5 L17 5 L20.5 2.5 L24 5.5 L27 3 L29 5.5 V12 H3 Z" fill="${C.creamDeep}"/>
<path d="M3.5 9 H28.5" stroke="${C.stoneDeep}" stroke-width="1.5"/>
${hi(7, 15, 2, 9, 0.45)}`);
// takeaway cocoa cup (kraft paper, cream lid, a wood-light sleeve)
items['cocoa-cup'] = svg(26, 32, `
<path d="M5 8 H21 L18.5 29.5 H7.5 Z" fill="${C.oatDeeper}"/>
<path d="M16 8.5 H20.5 L18.2 29.2 H14.5 Z" fill="${C.woodLight}" stroke="none" opacity=".7"/>
<path d="M5.6 13 H20.4 L19.4 21 H6.6 Z" fill="${C.woodLight}" stroke-width="1.75"/>
<path d="M5 8 H21 L18.5 29.5 H7.5 Z" fill="none"/>
<rect x="3" y="4" width="20" height="5" rx="2" fill="${C.cream}"/>
<path d="M8 4 Q8 1.5 13 1.5 Q18 1.5 18 4" fill="${C.cream}"/>
${hi(7, 22, 1.8, 5, 0.4)}`);
// pinecone (wood, scales)
items.pinecone = svg(26, 34, `
<path d="M13 3 Q22 8 22 19 Q22 30 13 31.5 Q4 30 4 19 Q4 8 13 3 Z" fill="${C.wood}"/>
<path d="M17 5.5 Q21.75 10 21.75 19 Q21.75 29.5 13 31.25 Q19 24 17 5.5 Z" fill="${C.woodDeep}" stroke="none"/>
<g fill="none" stroke="${C.woodDark}" stroke-width="1.75"><path d="M6 13 Q13 17 20 13 M4.6 19 Q13 24 21.4 19 M5.4 25 Q13 30 20.6 25 M9 8 Q13 11 17 8"/><path d="M13 5 V30" stroke-dasharray="3 4"/></g>
${hi(7, 10, 2, 5, 0.4)}
<path d="M13 3 Q22 8 22 19 Q22 30 13 31.5 Q4 30 4 19 Q4 8 13 3 Z" fill="none"/>
<path d="M13 3 V0.8" stroke-width="2.5"/>`);
// F13 review round 1: the lost flip-flop (footwear, by the boot tray) is now a summer seashell (dawn scallop, wood-light
// ribs): it belongs nowhere in the snow, and it is no footwear, mitten or bauble shape
items.seashell = svg(30, 28, `
<path d="M15 24.5 L4.5 13 Q1.6 8 5.4 5.2 Q8.4 2.4 11.2 3.6 Q15 0.8 18.8 3.6 Q21.6 2.4 24.6 5.2 Q28.4 8 25.5 13 Z" fill="${C.dawn}"/>
<path d="M19.5 4 Q21.8 2.6 24.6 5.2 Q28.4 8 25.5 13 L15 24.5 Q24 12 19.5 4 Z" fill="${C.oatDeeper}" stroke="none" opacity=".75"/>
<path d="M15 23 L6.4 7.6 M15 23 L10.6 4.6 M15 23 V3.4 M15 23 L19.4 4.6 M15 23 L23.6 7.6" fill="none" stroke="${C.woodLight}" stroke-width="1.75"/>
${hi(7, 7.5, 2, 5, 0.5)}
<path d="M15 24.5 L4.5 13 Q1.6 8 5.4 5.2 Q8.4 2.4 11.2 3.6 Q15 0.8 18.8 3.6 Q21.6 2.4 24.6 5.2 Q28.4 8 25.5 13 Z" fill="none"/>
<path d="M10.5 21.5 H19.5 L18.5 26 H11.5 Z" fill="${C.dawn}"/>`);

for (const [id, s] of Object.entries(items)) writeFileSync(new URL(`items/${id}.svg`, DIR), s);
for (const [id, s] of Object.entries(ghosts)) writeFileSync(new URL(`targets/${id}.svg`, DIR), s);
const shared = new URL('../../assets/', DIR);
copyFileSync(new URL('items/gift-final.svg', shared), new URL('items/gift-final.svg', DIR));
copyFileSync(new URL('items/gift-final-open.svg', shared), new URL('items/gift-final-open.svg', DIR));
copyFileSync(new URL('targets/ghost-gift-final.svg', shared), new URL('targets/ghost-gift-final.svg', DIR));
console.log('porch items', Object.keys(items).length + 2, 'ghosts', Object.keys(ghosts).length + 1);
