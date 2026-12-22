// F13: generates the kids' bedroom's room art (design/scenes/bedroom/room.svg, room-lit.svg, room-front.svg) and
// room-geom.json (occluder rects of the front layer, cue rects). Edit this file, not the SVGs, then run
//   node design/scenes/bedroom/gen-room.mjs && node design/scenes/bedroom/gen-items.mjs && node design/scenes/bedroom/gen-targets.mjs && node design/tools/check-layout.mjs bedroom
// Same conventions as the other scenes: viewBox 0 0 390 844, room outline 2, flat fills, art bleeds past the viewBox,
// header zone (room y < 112) holds decor only. Spot boxes come from art.mjs (SPOT), so cues and targets share one
// source. Original art (style guide section 1): a child's room the night before christmas.
import { writeFileSync } from 'node:fs';
import { C, f, motif, ornGlyph, BOOK, PLUSH, ORN, SPOT, BASE, WIN, BED } from './art.mjs';

const OUT = new URL('./', import.meta.url);
const cues = [];
const cue = (id, x, y, w, h) => { cues.push({ id, rect: [f(x), f(y), f(w), f(h)] }); return ''; };
const S = (id) => { const [x, y, w, h] = SPOT[id]; return { x, y, w, h, cx: x + w / 2, cy: y + h / 2, b: y + h, r: x + w }; };

const DADO = 432; // warm painted panelling below the dado rail
const room = [];
const add = (s) => room.push(s);

// ---------- wall (night-blue nursery paper with cream sparkles), ceiling, skirting ----------
add(`<rect x="-400" y="-400" width="1190" height="${BASE + 400}" fill="url(#room-bedroom-paper)" stroke="none"/>
<rect x="-400" y="-400" width="1190" height="440" fill="${C.cream}" stroke="none"/>
<path d="M-400 40 H790" stroke-width="2"/>
<rect x="-400" y="40" width="1190" height="9" fill="${C.creamDeep}"/>
<rect x="-400" y="${BASE}" width="1190" height="12" fill="${C.cream}"/>
<rect x="-400" y="${DADO}" width="1190" height="${BASE - DADO}" fill="${C.oat}" stroke="none"/>
<path d="${(() => { const d = []; for (let x = -390; x < 790; x += 26) d.push(`M${x} ${DADO + 8} V${BASE}`); return d.join(' '); })()}" stroke="${C.oatDeep}" stroke-width="3"/>
<rect x="-400" y="${DADO - 2}" width="1190" height="8" fill="${C.woodLight}"/>`);

// ---------- fairy lights along the ceiling (header zone, decor): gold bulbs only, no colour competes with a cue ----------
const swag = (x0, x1, y, dip, n) => {
  const pts = [];
  for (let i = 0; i <= n; i++) { const t = i / n, x = x0 + (x1 - x0) * t; pts.push([f(x), f(y + dip * 4 * t * (1 - t))]); }
  return pts;
};
const ceilPts = [...swag(-20, 130, 50, 26, 6), ...swag(130, 260, 50, 26, 6).slice(1), ...swag(260, 410, 50, 26, 6).slice(1)];
const bulbs = (pts, wire) => `<path d="${pts.map(([x, y], i) => (i ? `L${x} ${y}` : `M${x} ${y}`)).join(' ')}" fill="none" stroke="${wire}" stroke-width="2"/>
${pts.map(([x, y]) => `<rect x="${x - 2.4}" y="${y}" width="4.8" height="3.6" rx="1" fill="${C.pineDeep}" stroke-width="1.25"/><ellipse cx="${x}" cy="${y + 8}" rx="3.4" ry="4.8" fill="${C.goldLight}" stroke-width="1.5"/>`).join('')}`;
add(bulbs(ceilPts.filter(([x]) => x > -10 && x < 400), C.pineDeep));

// ---------- window: night sky, crescent moon, stars, snowy hills; curtains on a rod; deep sill ----------
const W = WIN, gx0 = W.x0 + 8, gx1 = W.x1 - 8, R = (gx1 - gx0) / 2, archY = W.y0 + 8 + R; // glass arch centre
const glass = `M${gx0} ${W.y1 - 6} V${archY} A${R} ${R} 0 0 1 ${gx1} ${archY} V${W.y1 - 6} Z`;
const RO = (W.x1 - W.x0) / 2;
add(`<path d="M${W.x0} ${W.y1} V${archY} A${RO} ${RO} 0 0 1 ${W.x1} ${archY} V${W.y1} Z" fill="${C.cream}"/>
<g clip-path="url(#room-bedroom-glass)" stroke="none"><g transform="translate(0 ${W.dy})">
  <rect x="${gx0}" y="${W.y0}" width="${gx1 - gx0}" height="${W.y1 - W.y0}" fill="${C.soot}"/>
  <rect x="${gx0}" y="${archY + 30}" width="${gx1 - gx0}" height="${W.y1 - archY}" fill="${C.frostDeep}"/>
  <path d="M232 118 a13 13 0 1 0 6 20 a10 10 0 0 1 -6 -20 Z" fill="${C.snow}"/>
  ${[[162, 118], [176, 134], [168, 160], [228, 166], [232, 196], [160, 196], [214, 110], [186, 112]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 ? 1.4 : 2}" fill="${C.white}"/>`).join('')}
  <path d="M${gx0} 290 L${gx0 + 10} 270 L${gx0 + 20} 290 Z M${gx1 - 22} 288 L${gx1 - 12} 266 L${gx1 - 2} 288 Z" fill="${C.pineDeep}"/>
  <path d="M${gx0} 292 Q172 280 196 288 T${gx1} 284 V${W.y1 + 20} H${gx0} Z" fill="${C.snow}"/>
</g></g>
<path d="${glass}" fill="none" stroke-width="2"/>
<path d="M${W.cx} ${W.y0 + 8} V${W.y1 - 6} M${gx0} ${archY + 24} H${gx1}" stroke="${C.cream}" stroke-width="4"/>
<path d="M${W.x0} ${W.y1} V${archY} A${RO} ${RO} 0 0 1 ${W.x1} ${archY} V${W.y1}" fill="none"/>`);
// curtains: cream with a berry hem, tied back, on a wooden rod (the rod is in the header zone)
const curtain = (side) => {
  // tied back at y 232; below the tie the curtain falls OUTWARD, behind the outer ends of the sill, so the sill top
  // left and right of the tree (start zones 2 and 3) is bare painted wood, not fabric (F13 bedroom review B1)
  const xo = side < 0 ? W.x0 - 20 : W.x1 + 20, xi = side < 0 ? W.x0 + 10 : W.x1 - 10;
  const tie = 232, bot = W.y1 + 8, bi = xo - side * 6, bo = xo + side * 12; // bottom inner / outer x (behind the sill)
  const d = `M${xo} 86 H${xi} Q${xi + side * -2} 160 ${xi + side * -10} ${tie} Q${xi + side * 8} 262 ${bi} ${bot} H${bo} Q${xo + side * 4} ${tie + 20} ${xo} 86 Z`;
  return `<path d="${d}" fill="${C.cream}"/>
<path d="M${xo + side * -6} 96 Q${xo + side * -8} 170 ${xi + side * -14} ${tie - 4} M${xo + side * -12} 96 Q${xo + side * -14} 160 ${xi + side * -12} ${tie - 30}" fill="none" stroke="${C.creamDeep}" stroke-width="2"/>
<path d="M${bi - side * 1} ${bot - 12} Q${(bi + bo) / 2} ${bot - 9} ${bo + side * 1} ${bot - 12} L${bo} ${bot} H${bi} Z" fill="${C.berry}" stroke="none"/>
<path d="${d}" fill="none"/>
<path d="M${xo - side * 2} ${tie - 4} Q${xi + side * -6} ${tie + 6} ${xi + side * -12} ${tie - 2}" fill="none" stroke="${C.ink}" stroke-width="6"/><path d="M${xo - side * 2} ${tie - 4} Q${xi + side * -6} ${tie + 6} ${xi + side * -12} ${tie - 2}" fill="none" stroke="${C.berry}" stroke-width="3.4"/>`;
};
add(curtain(-1) + curtain(1));
// the sill, drawn over the curtains' lower ends: a top face (things rest on it at y W.y1) and a 14-deep front face,
// 182 wide (x 104 to 286), so a thing lying on it left or right of the tree visibly lies on wood, not fabric
const SILL = { x0: W.x0 - 42, x1: W.x1 + 42 };
add(`<path d="M${SILL.x0 + 5} ${W.y1 - 6} H${SILL.x1 - 5} L${SILL.x1} ${W.y1 + 2} H${SILL.x0} Z" fill="${C.cream}"/>
<rect x="${SILL.x0 - 2}" y="${W.y1 + 2}" width="${SILL.x1 - SILL.x0 + 4}" height="14" rx="3" fill="${C.oat}"/>
<path d="M${SILL.x0 + 2} ${W.y1 + 6} H${SILL.x1 - 2}" stroke="${C.white}" stroke-width="2" opacity=".6"/>`);
add(`<rect x="${W.x0 - 34}" y="80" width="${W.x1 - W.x0 + 68}" height="7" rx="3.5" fill="${C.woodDeep}"/><circle cx="${W.x0 - 36}" cy="83.5" r="5.5" fill="${C.wood}"/><circle cx="${W.x1 + 36}" cy="83.5" r="5.5" fill="${C.wood}"/>`);

// ---------- the little tree on the sill: pot, three tiers, gold bulbs (decor), a bare tip (the star), three hooks with
// a tag above each (22 x 26 cream card, its bottom edge 2 above the spot's top, so 16 from the spot centre: inside the
// snap radius 24; the card centre is 29 from the spot centre) ----------
const TT = { cx: WIN.cx, tip: 180 + WIN.dy };
const tiers = [[180, 220, 30], [200, 258, 44], [226, 298, 56]]; // apex y, base y, half width
const tierPath = ([a, b, hw]) => `M${TT.cx} ${a} Q${TT.cx + hw * 0.4} ${(a + b) / 2 - 4} ${TT.cx + hw} ${b} Q${TT.cx} ${b + 7} ${TT.cx - hw} ${b} Q${TT.cx - hw * 0.4} ${(a + b) / 2 - 4} ${TT.cx} ${a} Z`;
add(`<g transform="translate(0 ${WIN.dy})"><rect x="${TT.cx - 4}" y="292" width="8" height="8" fill="${C.woodDark}"/>
<path d="M${TT.cx - 17} 298 H${TT.cx + 17} L${TT.cx + 14} ${WIN.y1 - WIN.dy} H${TT.cx - 14} Z" fill="${C.berry}"/>
<rect x="${TT.cx - 19}" y="295" width="38" height="7" rx="2.5" fill="${C.cream}"/>
${[...tiers].reverse().map((t) => `<path d="${tierPath(t)}" fill="${C.pine}"/><path d="M${TT.cx + 4} ${t[0] + 10} Q${TT.cx + t[2] * 0.5} ${(t[0] + t[1]) / 2} ${TT.cx + t[2] - 4} ${t[1] - 1} Q${TT.cx + t[2] * 0.4} ${t[1] + 2} ${TT.cx + 6} ${t[1] + 3} Z" fill="${C.pineDeep}" stroke="none"/>`).join('\n')}</g>`);
// fixed gold bulbs on a pale garland (decor, neutral: gold only)
const treeBulbs = [[176, 210], [214, 206], [158, 248], [236, 250], [174, 254], [146, 288], [244, 290], [214, 292], [176, 292], [195, 240]].map(([x, y]) => [x, y + WIN.dy]);
add(`<path transform="translate(0 ${WIN.dy})" d="M168 212 Q195 222 222 206 M152 250 Q195 262 240 248 M142 290 Q195 302 248 288" fill="none" stroke="${C.goldLight}" stroke-width="1.75"/>
${treeBulbs.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.8" fill="${C.goldLight}" stroke-width="1.25"/>`).join('')}`);
// the bare tip: a cream clip plate (14 x 16, ink edge) with a gold spring holder on it, where the star clips on
{ const s = S('tree-top'); cue('tree-tip', TT.cx - 7, s.y + 10, 14, 16);
  add(`<path d="M${TT.cx} ${TT.tip + 2} V${s.y + 20}" stroke="${C.ink}" stroke-width="5"/><path d="M${TT.cx} ${TT.tip + 2} V${s.y + 20}" stroke="${C.gold}" stroke-width="2.6"/>
<rect x="${TT.cx - 7}" y="${s.y + 10}" width="14" height="16" rx="5" fill="${C.cream}" stroke-width="1.5"/>
<path d="M${TT.cx} ${s.y + 24} V${s.y + 13}" stroke="${C.ink}" stroke-width="4.6"/><path d="M${TT.cx} ${s.y + 24} V${s.y + 13}" stroke="${C.gold}" stroke-width="2.4"/>
<path d="M${TT.cx - 4.5} ${s.y + 22} Q${TT.cx} ${s.y + 18.6} ${TT.cx + 4.5} ${s.y + 22} M${TT.cx - 4.5} ${s.y + 17.4} Q${TT.cx} ${s.y + 14} ${TT.cx + 4.5} ${s.y + 17.4}" fill="none" stroke="${C.ink}" stroke-width="4"/><path d="M${TT.cx - 4.5} ${s.y + 22} Q${TT.cx} ${s.y + 18.6} ${TT.cx + 4.5} ${s.y + 22} M${TT.cx - 4.5} ${s.y + 17.4} Q${TT.cx} ${s.y + 14} ${TT.cx + 4.5} ${s.y + 17.4}" fill="none" stroke="${C.goldDeep}" stroke-width="2"/>`); }
const TAG = { w: 22, h: 26, g: 0.74 }; // card size; glyph scale (the 24 x 25 glyph, loop left out, is 17.8 x 18.5)
for (const [id, p] of [['orn-cone', ORN.cone], ['orn-bird', ORN.bird], ['orn-bell', ORN.bell]]) {
  const s = S(id), ty = s.y - 2 - TAG.h; // card top
  cue('tag-' + id, s.cx - TAG.w / 2, ty, TAG.w, TAG.h + 2);
  // the card shows the ornament (silhouette in its hue, its pattern, an ink outline 1.2 units at room scale) above
  // a gold hook
  add(`<path d="M${s.cx} ${s.y - 3} V${s.y + 4} a2.4 2.4 0 1 0 2.4 2.4" fill="none" stroke="${C.ink}" stroke-width="4.4"/><path d="M${s.cx} ${s.y - 3} V${s.y + 4} a2.4 2.4 0 1 0 2.4 2.4" fill="none" stroke="${C.gold}" stroke-width="2"/>
<rect x="${s.cx - TAG.w / 2}" y="${ty}" width="${TAG.w}" height="${TAG.h}" rx="4" fill="${C.cream}" stroke-width="1.5"/>
<g transform="translate(${f(s.cx - 12 * TAG.g)} ${f(ty + TAG.h / 2 - 16.4 * TAG.g)}) scale(${TAG.g})">${ornGlyph(p, f(1.2 / TAG.g))}</g>`);
}

// ---------- book shelf (left wall): a row of books with three gaps, a label card at the back of each gap ----------
const SH = { x: 2, w: 130, top: 150, board: 236 };
const fill = [[32, 11, 46, C.oatDeeper, C.woodDeep], [44, 10, 40, C.woodLight, C.cream], [80, 12, 42, C.stoneDeep, C.woodDeep], [93, 9, 48, C.wood, C.goldLight]];
add(`<rect x="${SH.x}" y="${SH.top}" width="${SH.w}" height="${SH.board - SH.top}" fill="${C.woodDark}"/>
<rect x="${SH.x - 3}" y="${SH.top - 4}" width="${SH.w + 6}" height="9" rx="3" fill="${C.woodLight}"/>
<rect x="${SH.x}" y="${SH.top}" width="6" height="${SH.board - SH.top}" fill="${C.wood}"/><rect x="${SH.x + SH.w - 6}" y="${SH.top}" width="6" height="${SH.board - SH.top}" fill="${C.wood}"/>
${fill.map(([x, w, h, c, band]) => `<rect x="${x}" y="${SH.board - h}" width="${w}" height="${h}" rx="2" fill="${c}"/><path d="M${x + 1} ${SH.board - h + 6} H${x + w - 1} M${x + 1} ${SH.board - 6} H${x + w - 1}" stroke="${band}" stroke-width="2"/>`).join('')}
<rect x="${SH.x - 3}" y="${SH.board}" width="${SH.w + 6}" height="9" rx="3" fill="${C.woodLight}"/>
<path d="M14 ${SH.board + 9} V${SH.board + 24} L28 ${SH.board + 9} M${SH.x + SH.w - 12} ${SH.board + 9} V${SH.board + 24} L${SH.x + SH.w - 26} ${SH.board + 9}" fill="${C.wood}" stroke-width="2"/>`);
for (const [id, b] of [['gap-dots', BOOK.dots], ['gap-bands', BOOK.bands], ['gap-stars', BOOK.stars]]) {
  const s = S(id); cue('label-' + id, s.cx - 7, s.cy - 11, 14, 22);
  add(`<rect x="${s.cx - 7}" y="${s.cy - 11}" width="14" height="22" rx="3" fill="${C.cream}" stroke-width="1.5"/><rect x="${s.cx - 5}" y="${s.cy - 9}" width="10" height="18" rx="1.5" fill="${b.hue}" stroke="none"/>${motif[b.m](s.cx, s.cy, b.mc, 0.9)}`);
}

// ---------- dressing gown hook (left wall): a wooden peg and a paler patch in the gown's shape ----------
{ const s = S('gown-hook'); cue('gown-patch', s.x, s.y - 4, s.w, s.h + 4);
  add(`<path d="M${s.cx - 10} ${s.y + 10} Q${s.cx} ${s.y + 4} ${s.cx + 10} ${s.y + 10} L${s.r - 4} ${s.y + 26} L${s.r - 2} ${s.b - 4} H${s.x + 2} L${s.x + 4} ${s.y + 26} Z" fill="${C.cream}" stroke="none" opacity=".75"/>
<rect x="${s.cx - 8}" y="${s.y - 4}" width="16" height="7" rx="3" fill="${C.woodDeep}"/><path d="M${s.cx} ${s.y + 2} V${s.y + 9}" stroke-width="5" stroke="${C.ink}"/><circle cx="${s.cx}" cy="${s.y + 10}" r="4" fill="${C.wood}" stroke-width="1.75"/>`); }

// ---------- wall socket beside the headboard (spot: the moon nightlight plugs in here) ----------
{ const s = S('socket'); cue('socket-plate', s.cx - 8, s.cy - 10, 16, 20);
  add(`<rect x="${s.cx - 8}" y="${s.cy - 10}" width="16" height="20" rx="3" fill="${C.cream}" stroke-width="1.75"/><rect x="${s.cx - 5}" y="${s.cy - 7}" width="10" height="14" rx="2" fill="${C.creamDeep}" stroke-width="1.25"/><circle cx="${s.cx - 2.2}" cy="${s.cy}" r="1.4" fill="${C.soot}" stroke="none"/><circle cx="${s.cx + 2.2}" cy="${s.cy}" r="1.4" fill="${C.soot}" stroke="none"/>`); }

// ---------- nightstand (left of the bed): lace doily for Santa's cookies, a coaster for the milk ----------
const NS = { x: 22, w: 98, top: 402 };
add(`<rect x="${NS.x + 4}" y="${NS.top + 10}" width="8" height="${BASE + 24 - NS.top - 10}" fill="${C.wood}"/><rect x="${NS.x + NS.w - 12}" y="${NS.top + 10}" width="8" height="${BASE + 24 - NS.top - 10}" fill="${C.wood}"/>
<rect x="${NS.x + 2}" y="${NS.top + 10}" width="${NS.w - 4}" height="96" rx="3" fill="${C.woodLight}"/>
<rect x="${NS.x + 10}" y="${NS.top + 20}" width="${NS.w - 20}" height="30" rx="3" fill="${C.wood}"/><circle cx="${NS.x + NS.w / 2}" cy="${NS.top + 35}" r="3.2" fill="${C.goldLight}" stroke-width="1.5"/>
<rect x="${NS.x + 10}" y="${NS.top + 58}" width="${NS.w - 20}" height="38" rx="3" fill="${C.wood}"/><circle cx="${NS.x + NS.w / 2}" cy="${NS.top + 77}" r="3.2" fill="${C.goldLight}" stroke-width="1.5"/>
<path d="M${NS.x + 4} ${NS.top} H${NS.x + NS.w - 4} L${NS.x + NS.w} ${NS.top + 10} H${NS.x} Z" fill="${C.woodLight}"/>
<rect x="${NS.x - 2}" y="${NS.top + 8}" width="${NS.w + 4}" height="6" rx="2" fill="${C.wood}"/>`);
{ const d = S('nightstand-doily'), c = S('nightstand-coaster');
  cue('doily', d.cx - 24, NS.top + 1, 48, 19); cue('coaster', c.cx - 13, NS.top - 3, 26, 15);
  // doily: cream lace, scalloped edge hanging over the front; coaster: a round frost tile with the wet ring of a glass
  // (an ink-edged cream ring the size of the tumbler's foot) and a milk drop beside it: a glass stands here
  const sc = []; for (let x = d.cx - 22; x <= d.cx + 22; x += 5.5) sc.push(`<circle cx="${f(x)}" cy="${NS.top + 15}" r="3"/>`);
  add(`<g fill="${C.cream}" stroke-width="1.5">${sc.join('')}</g><path d="M${d.cx - 24} ${NS.top + 14} L${d.cx - 20} ${NS.top + 3} H${d.cx + 20} L${d.cx + 24} ${NS.top + 14} Z" fill="${C.cream}" stroke-width="1.5"/>
<path d="M${d.cx - 16} ${NS.top + 8} H${d.cx + 16}" stroke="${C.creamDeep}" stroke-width="1.75" stroke-dasharray="2 3"/>
<ellipse cx="${c.cx}" cy="${NS.top + 6.5}" rx="13" ry="4.5" fill="${C.frost}" stroke-width="1.75"/><ellipse cx="${c.cx}" cy="${NS.top + 6}" rx="7.4" ry="2.4" fill="none" stroke="${C.ink}" stroke-width="3.6"/><ellipse cx="${c.cx}" cy="${NS.top + 6}" rx="7.4" ry="2.4" fill="none" stroke="${C.cream}" stroke-width="1.6"/>
<path d="M${c.cx + 9} ${NS.top - 2.6} Q${c.cx + 12.4} ${NS.top + 1.6} ${c.cx + 9} ${NS.top + 2.4} Q${c.cx + 5.6} ${NS.top + 1.6} ${c.cx + 9} ${NS.top - 2.6} Z" fill="${C.cream}" stroke-width="1.25"/>`); }

// ---------- cubby tower (right wall): three cubbies, each with the painted outline of its plush animal ----------
const CT = { x: 300, w: 68, top: 150, boards: [214, 278, 342] };
add(`<rect x="${CT.x}" y="${CT.top}" width="${CT.w}" height="${CT.boards[2] + 8 - CT.top}" fill="${C.oat}"/>
<rect x="${CT.x}" y="${CT.top}" width="6" height="${CT.boards[2] + 8 - CT.top}" fill="${C.woodLight}"/><rect x="${CT.x + CT.w - 6}" y="${CT.top}" width="6" height="${CT.boards[2] + 8 - CT.top}" fill="${C.woodLight}"/>
<rect x="${CT.x - 4}" y="${CT.top - 4}" width="${CT.w + 8}" height="9" rx="3" fill="${C.woodLight}"/>
${CT.boards.map((y) => `<rect x="${CT.x - 2}" y="${y}" width="${CT.w + 4}" height="8" rx="2" fill="${C.woodLight}"/>`).join('')}`);
for (const [id, k] of [['cubby-bunny', 'bunny'], ['cubby-reindeer', 'reindeer'], ['cubby-penguin', 'penguin']]) {
  const s = S(id); cue('sil-' + k, s.x, s.y, s.w, s.h);
  add(`<path transform="translate(${s.x} ${s.y})" d="${PLUSH[k]}" fill="${C.woodDeep}" stroke="none"/>`);
}

// ---------- desk (right): a little lamp (glows), the red mailbox for letters to Santa ----------
const DK = { x: 270, w: 118, top: 400 };
add(`<rect x="${DK.x + 4}" y="${DK.top + 10}" width="8" height="${BASE + 26 - DK.top - 10}" fill="${C.wood}"/><rect x="${DK.x + DK.w - 12}" y="${DK.top + 10}" width="8" height="${BASE + 26 - DK.top - 10}" fill="${C.wood}"/>
<rect x="${DK.x + 2}" y="${DK.top + 10}" width="${DK.w - 4}" height="24" rx="3" fill="${C.wood}"/>
<rect x="${DK.x + 24}" y="${DK.top + 15}" width="${DK.w - 48}" height="14" rx="3" fill="${C.woodLight}"/><rect x="${DK.x + DK.w / 2 - 8}" y="${DK.top + 20}" width="16" height="4" rx="2" fill="${C.goldLight}" stroke-width="1.25"/>
<path d="M${DK.x + 4} ${DK.top} H${DK.x + DK.w - 4} L${DK.x + DK.w} ${DK.top + 10} H${DK.x} Z" fill="${C.woodLight}"/>
<rect x="${DK.x - 2}" y="${DK.top + 8}" width="${DK.w + 4}" height="6" rx="2" fill="${C.wood}"/>`);
const LAMP = { x: 284, y: 362 };
add(`<ellipse cx="${LAMP.x}" cy="${DK.top + 5}" rx="10" ry="3.5" fill="${C.pine}"/><path d="M${LAMP.x} ${DK.top + 3} V${LAMP.y + 18}" stroke="${C.ink}" stroke-width="5"/><path d="M${LAMP.x} ${DK.top + 3} V${LAMP.y + 18}" stroke="${C.pine}" stroke-width="2.4"/>
<path d="M${LAMP.x - 8} ${LAMP.y} H${LAMP.x + 8} L${LAMP.x + 14} ${LAMP.y + 20} H${LAMP.x - 14} Z" fill="${C.goldLight}"/><path d="M${LAMP.x - 13} ${LAMP.y + 16} H${LAMP.x + 13}" stroke="${C.goldDeep}" stroke-width="2"/>`);
{ const s = S('mailbox-slot'), mx = s.cx;
  cue('mailbox', mx - 16, s.b - 6, 32, DK.top + 4 - s.b + 6);
  add(`<path d="M${mx - 16} ${DK.top + 4} V${s.b + 6} Q${mx - 16} ${s.b - 6} ${mx} ${s.b - 6} Q${mx + 16} ${s.b - 6} ${mx + 16} ${s.b + 6} V${DK.top + 4} Z" fill="${C.berry}"/>
<path d="M${mx + 10} ${s.b - 2} Q${mx + 15} ${s.b + 2} ${mx + 15} ${s.b + 8} V${DK.top + 3} H${mx + 10} Z" fill="${C.berryDeep}" stroke="none"/>
<rect x="${mx - 11}" y="${s.b - 1.5}" width="22" height="5" rx="2.5" fill="${C.soot}" stroke-width="1.5"/>
<rect x="${mx - 11}" y="${s.b + 10}" width="22" height="22" rx="3" fill="${C.cream}" stroke-width="1.5"/>
<path d="M${mx - 7} ${s.b + 15} H${mx + 7} V${s.b + 25} H${mx - 7} Z M${mx - 7} ${s.b + 15} L${mx} ${s.b + 21} L${mx + 7} ${s.b + 15}" fill="none" stroke="${C.berryDeep}" stroke-width="1.75"/>
<rect x="${mx - 18}" y="${DK.top}" width="36" height="5" rx="2" fill="${C.berryDeep}"/>`); }

// ---------- the bed (seen from its foot): headboard with fairy lights draped over it, pillow, quilt ----------
const [hx0, hx1, hk] = BED.head;
add(`<rect x="${hx0}" y="${hk}" width="12" height="80" rx="3" fill="${C.woodLight}"/><rect x="${hx1 - 12}" y="${hk}" width="12" height="80" rx="3" fill="${C.woodLight}"/>
<path d="M${hx0 + 12} ${hk + 22} Q${(hx0 + hx1) / 2} ${hk - 6} ${hx1 - 12} ${hk + 22} V${hk + 76} H${hx0 + 12} Z" fill="${C.woodLight}"/>
<path d="M${hx0 + 22} ${hk + 30} Q${(hx0 + hx1) / 2} ${hk + 10} ${hx1 - 22} ${hk + 30} V${hk + 76} H${hx0 + 22} Z" fill="${C.cream}" stroke-width="1.75"/>
<circle cx="${hx0 + 6}" cy="${hk - 2}" r="6.5" fill="${C.gold}"/><circle cx="${hx1 - 6}" cy="${hk - 2}" r="6.5" fill="${C.gold}"/>`);
const headPts = swag(hx0 + 6, hx1 - 6, hk - 4, -12, 8).map(([x, y]) => [x, y]);
add(bulbs(headPts, C.pineDeep));
const [qb0, qb1, qby] = BED.quiltBack, [qf0, qf1, qfy] = BED.quiltFront;
const lerp = (a, b, t) => a + (b - a) * t;
const qx = (t, side) => (side < 0 ? lerp(qb0, qf0, t) : lerp(qb1, qf1, t));
const qy = (t) => lerp(qby, qfy, t);
// quilt: cream with frost squares (a checked quilt in perspective) and a berry border; a white sheet fold at the top
const quiltRows = [];
for (let i = 0; i < 5; i++) {
  const t0 = 0.12 + i * 0.176, t1 = t0 + 0.176;
  for (let j = 0; j < 6; j++) {
    if ((i + j) % 2) continue;
    const u0 = j / 6, u1 = (j + 1) / 6;
    const p = (t, u) => [f(lerp(qx(t, -1), qx(t, 1), u)), f(qy(t))];
    const a = p(t0, u0), b = p(t0, u1), c = p(t1, u1), d = p(t1, u0);
    quiltRows.push(`M${a} L${b} L${c} L${d} Z`);
  }
}
add(`<path d="M${qb0} ${qby} H${qb1} L${qf1} ${qfy} H${qf0} Z" fill="${C.cream}"/>
<path d="${quiltRows.join(' ')}" fill="${C.frostLight}" stroke="none"/>
<path d="M${qb0} ${qby} H${qb1} L${qf1} ${qfy} H${qf0} Z" fill="none" stroke="${C.berry}" stroke-width="5"/>
<path d="M${qb0} ${qby} H${qb1} L${qf1} ${qfy} H${qf0} Z" fill="none"/>
<path d="M${qb0 - 1} ${qby - 2} H${qb1 + 1} L${f(qx(0.12, 1))} ${f(qy(0.12))} H${f(qx(0.12, -1))} Z" fill="${C.snow}"/>`);
// pillow (under the teddy's spot; the furniture cue: a pillow takes the teddy) with a teddy head embroidered on it
// (wood, 24 x 19, the teddy's ears and muzzle), so the pillow says "teddy", not "any soft toy" (review B4)
{ const s = S('pillow');
  cue('pillow', 152, s.b - 25, 86, 31);
  add(`<path d="M150 ${s.b - 10} Q148 ${s.b - 24} 160 ${s.b - 26} Q195 ${s.b - 32} 230 ${s.b - 26} Q242 ${s.b - 24} 240 ${s.b - 10} Q242 ${s.b + 6} 230 ${s.b + 6} Q195 ${s.b + 10} 160 ${s.b + 6} Q148 ${s.b + 6} 150 ${s.b - 10} Z" fill="${C.snow}"/>
<path d="M162 ${s.b - 2} Q195 ${s.b + 4} 228 ${s.b - 2}" fill="none" stroke="${C.creamDeep}" stroke-width="2.4"/>
<g transform="translate(195 ${s.b - 10})" fill="${C.wood}" stroke="none"><circle cx="-6.6" cy="-5.6" r="3.6"/><circle cx="6.6" cy="-5.6" r="3.6"/><ellipse cx="0" cy="0" rx="8.4" ry="7.4"/></g>
<g transform="translate(195 ${s.b - 10})" fill="${C.snow}" stroke="none"><circle cx="-6.6" cy="-5.8" r="1.5"/><circle cx="6.6" cy="-5.8" r="1.5"/><ellipse cx="0" cy="2.4" rx="3.6" ry="2.6"/><circle cx="-3.2" cy="-1.8" r="1.1"/><circle cx="3.2" cy="-1.8" r="1.1"/></g>`); }

// ---------- floor: boards, the dark space under the bed, rugs ----------
const boards = [528, 552, 580, 612, 648, 690, 738, 790, 850];
add(`<rect x="-400" y="${BASE + 12}" width="1190" height="600" fill="${C.floor}" stroke="none"/>
<g stroke="${C.floorLine}" stroke-width="2">${boards.map((y) => `<path d="M-400 ${y} H790"/>`).join('')}
${boards.slice(0, -1).map((y, i) => { const step = 92 + i * 14, off = (i * 47) % step; const xs = []; for (let x = -390 + off; x < 790; x += step) xs.push(`M${x} ${y} V${boards[i + 1]}`); return `<path d="${xs.join(' ')}"/>`; }).join('')}</g>
<path d="M-400 ${BASE + 12} H790"/>`);
// a big braided rug in front of the bed (the train runs on it)
add(`<ellipse cx="200" cy="772" rx="206" ry="92" fill="${C.rug}"/>
<ellipse cx="200" cy="772" rx="192" ry="82" fill="none" stroke="${C.rugLine}" stroke-width="4"/>
<ellipse cx="200" cy="772" rx="176" ry="72" fill="none" stroke="${C.rugLine}" stroke-width="3" stroke-dasharray="1 8"/>
<ellipse cx="200" cy="772" rx="158" ry="62" fill="none" stroke="${C.rugLine}" stroke-width="4"/>`);
const [fx0, fx1, fTop, fBot] = BED.foot;
add(`<path d="M${qf0 + 4} ${qfy} H${qf1 - 4} L${fx1 - 10} ${fBot} H${fx0 + 10} Z" fill="${C.woodDark}" stroke="none"/>`);
// slipper mat (left of the bed's foot): the two soles of the slippers, toes right like the item, as ink dashed outlines
// on a pale tile (ink on frostLight 9 : 1; review A6: the old frost-deep dashes on frost were 1.7 : 1)
{ const s = S('slipper-mat'), my = s.b - 2;
  cue('slipper-mat', s.x - 6, my - 8, s.w + 12, 18);
  const sole = (x, y) => `<path d="M${x} ${y} Q${x} ${y - 3} ${x + 6} ${y - 3} H${x + 13} Q${x + 21} ${y - 4.2} ${x + 21} ${y} Q${x + 21} ${y + 4.2} ${x + 13} ${y + 3} H${x + 6} Q${x} ${y + 3} ${x} ${y} Z" fill="${C.frostLight}" stroke="${C.ink}" stroke-width="1.75" stroke-dasharray="3 2"/>`;
  add(`<ellipse cx="${s.cx}" cy="${my}" rx="${s.w / 2 + 8}" ry="9" fill="${C.frost}"/>
<ellipse cx="${s.cx}" cy="${my}" rx="${s.w / 2 + 3}" ry="6.4" fill="none" stroke="${C.cream}" stroke-width="1.5" stroke-dasharray="2 3"/>
${sole(s.cx - 22, my - 2)}${sole(s.cx + 1, my + 1.4)}`); }
// the present's rug at the foot of the bed: plain berry with a cream border (no motif, so nothing but the present
// suggests itself here; review A1 / B2: the old gold star matched the tree-top star)
{ const s = S('gift-rug'), ry = s.b - 4;
  cue('gift-rug', s.cx - 46, ry - 12, 92, 24);
  add(`<ellipse cx="${s.cx}" cy="${ry}" rx="54" ry="13" fill="${C.berry}"/><ellipse cx="${s.cx}" cy="${ry}" rx="48" ry="10" fill="none" stroke="${C.cream}" stroke-width="3"/><ellipse cx="${s.cx}" cy="${ry}" rx="40" ry="6.6" fill="none" stroke="${C.cream}" stroke-width="1.5" stroke-dasharray="3 3"/>`); }
// train rug with a wooden track loop; two carriages wait on it, the front one's coupling hook is empty (the engine)
const TR = { x0: 52, x1: 348, back: 774, front: 802 };
const trackD = `M${TR.x0 + 16} ${TR.back} H${TR.x1 - 16} A14 14 0 0 1 ${TR.x1 - 16} ${TR.front} H${TR.x0 + 16} A14 14 0 0 1 ${TR.x0 + 16} ${TR.back} Z`;
add(`<path d="${trackD}" fill="none" stroke="${C.ink}" stroke-width="12"/><path d="${trackD}" fill="none" stroke="${C.woodLight}" stroke-width="8"/><path d="${trackD}" fill="none" stroke="${C.woodDeep}" stroke-width="1.5" stroke-dasharray="1 6"/>`);
{ const s = S('track-front'), x = s.r + 6, wy = TR.back;
  const car = (x0, w, body, deep, load) => `<rect x="${x0}" y="${wy - 22}" width="${w}" height="16" rx="3" fill="${body}"/><path d="M${x0 + w - 6} ${wy - 21} V${wy - 7} H${x0 + w - 1}" fill="${deep}" stroke="none"/>${load}<circle cx="${x0 + 8}" cy="${wy - 4}" r="4.6" fill="${C.soot}" stroke-width="1.75"/><circle cx="${x0 + w - 8}" cy="${wy - 4}" r="4.6" fill="${C.soot}" stroke-width="1.75"/>`;
  cue('train-coupling', s.r - 2, wy - 30, 96, 32);
  add(`${car(x, 38, C.frost, C.frostDeep, `<rect x="${x + 6}" y="${wy - 32}" width="12" height="11" rx="2" fill="${C.cream}" stroke-width="1.75"/><rect x="${x + 20}" y="${wy - 30}" width="11" height="9" rx="2" fill="${C.goldLight}" stroke-width="1.75"/>`)}
${car(x + 44, 40, C.berry, C.berryDeep, `<path d="M${x + 48} ${wy - 22} V${wy - 34} Q${x + 64} ${wy - 40} ${x + 80} ${wy - 34} V${wy - 22} Z" fill="${C.berryLight}"/><rect x="${x + 56} " y="${wy - 32}" width="8" height="7" rx="1.5" fill="${C.cream}" stroke-width="1.5"/>`)}
<path d="M${x + 38} ${wy - 12} H${x + 44}" stroke-width="2.5"/>
<path d="M${x} ${wy - 12} H${x - 6} a2.6 2.6 0 1 1 0 5.2" fill="none" stroke="${C.ink}" stroke-width="4.4"/><path d="M${x} ${wy - 12} H${x - 6} a2.6 2.6 0 1 1 0 5.2" fill="none" stroke="${C.gold}" stroke-width="2"/>`); }

// ---------- open wicker bin for the decoys, left front (back half: dark inside and the back rim) ----------
const BIN = { x: 8, w: 78, y: 626 };
add(`<ellipse cx="${BIN.x + BIN.w / 2}" cy="${BIN.y}" rx="${BIN.w / 2}" ry="10" fill="${C.woodDark}"/>
<path d="M${BIN.x} ${BIN.y} A${BIN.w / 2} 10 0 0 1 ${BIN.x + BIN.w} ${BIN.y}" fill="none" stroke-width="7"/><path d="M${BIN.x} ${BIN.y} A${BIN.w / 2} 10 0 0 1 ${BIN.x + BIN.w} ${BIN.y}" fill="none" stroke="${C.goldDeep}" stroke-width="4"/>`);

const roomSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 390 844" overflow="visible">
<title>Kids' bedroom on christmas eve</title>
<defs>
  <pattern id="room-bedroom-paper" width="40" height="40" patternUnits="userSpaceOnUse" x="6" y="4">
    <rect width="40" height="40" fill="${C.frostLight}"/>
    <path d="M10 6 V14 M6 10 H14" stroke="${C.cream}" stroke-width="1.75" stroke-linecap="round"/>
    <circle cx="30" cy="30" r="1.8" fill="${C.cream}"/>
  </pattern>
  <clipPath id="room-bedroom-glass"><path d="${glass}"/></clipPath>
</defs>
<g stroke="${C.ink}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
${room.join('\n')}
</g>
</svg>
`;

// ---------- lit layer: fairy-light and tree-bulb halos, the desk lamp, moonlight round the window (glass masked, so
// it stays saturated), the nightlight's warm pool (target.lit: only once the nightlight is plugged in) ----------
const sock = S('socket');
const litSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 390 844" overflow="visible">
<title>Bedroom lights (glow layer)</title>
<defs>
  <radialGradient id="lit-bedroom-bulb"><stop offset="0" stop-color="${C.glow}" stop-opacity=".95"/><stop offset="1" stop-color="${C.glow}" stop-opacity="0"/></radialGradient>
  <radialGradient id="lit-bedroom-warm"><stop offset="0" stop-color="${C.flame}" stop-opacity=".7"/><stop offset="1" stop-color="${C.flame}" stop-opacity="0"/></radialGradient>
  <radialGradient id="lit-bedroom-lamp"><stop offset="0" stop-color="${C.glow}" stop-opacity=".9"/><stop offset=".55" stop-color="${C.flame}" stop-opacity=".28"/><stop offset="1" stop-color="${C.flame}" stop-opacity="0"/></radialGradient>
  <radialGradient id="lit-bedroom-moon"><stop offset="0" stop-color="${C.glowWindow}" stop-opacity=".55"/><stop offset="1" stop-color="${C.glowWindow}" stop-opacity="0"/></radialGradient>
  <mask id="lit-bedroom-noglass"><rect x="-400" y="-400" width="1190" height="1644" fill="#fff"/><path d="M${WIN.x0} ${WIN.y1} V${archY} A${RO} ${RO} 0 0 1 ${WIN.x1} ${archY} V${WIN.y1} Z" fill="#000"/></mask>
</defs>
<ellipse cx="${WIN.cx}" cy="220" rx="110" ry="140" fill="url(#lit-bedroom-moon)" mask="url(#lit-bedroom-noglass)"/>
${[...ceilPts.filter(([x]) => x > -10 && x < 400), ...headPts].map(([x, y]) => `<circle cx="${x}" cy="${y + 8}" r="12" fill="url(#lit-bedroom-bulb)"/>`).join('')}
${treeBulbs.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9" fill="url(#lit-bedroom-bulb)"/>`).join('')}
<ellipse cx="${LAMP.x}" cy="${LAMP.y + 34}" rx="46" ry="40" fill="url(#lit-bedroom-lamp)"/>
<path d="M${LAMP.x - 7} ${LAMP.y + 1} H${LAMP.x + 7} L${LAMP.x + 12.5} ${LAMP.y + 19} H${LAMP.x - 12.5} Z" fill="${C.glow}" opacity=".7"/>
<g id="lit-nightlight"><circle cx="${sock.cx}" cy="${sock.cy}" r="44" fill="url(#lit-bedroom-warm)"/></g>
</svg>
`;

// ---------- front layer: the bed's footboard (with the stocking hook), the toy chest, the bin's front ----------
const rr = (x, y, w, h, rx, fill, extra = '') => ({ kind: 'rr', x, y, w, h, rx, svg: `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"${extra}/>` });
const deco = (svg) => ({ kind: 'deco', svg });
const poly = (rects, svg) => ({ kind: 'poly', rects, svg });
const PANEL = [fTop + 8, 542]; // footboard panel top / bottom; under it the dark gap under the bed
const st = S('bedpost-hook');
const TC = { x: 282, w: 106, lid: 548, bot: 616 };
const FRONT = [
  { id: 'footboard', shapes: [
    rr(fx0, fTop - 4, 14, fBot - fTop + 4, 3, C.woodLight),
    rr(fx1 - 14, fTop - 4, 14, fBot - fTop + 4, 3, C.woodLight),
    poly([[fx0 + 14, PANEL[0], fx1 - fx0 - 28, PANEL[1] - PANEL[0]]], `<path d="M${fx0 + 14} ${PANEL[0] + 6} Q${(fx0 + fx1) / 2} ${PANEL[0] - 10} ${fx1 - 14} ${PANEL[0] + 6} V${PANEL[1]} H${fx0 + 14} Z" fill="${C.woodLight}"/>
<path d="M${fx0 + 24} ${PANEL[0] + 14} Q${(fx0 + fx1) / 2} ${PANEL[0]} ${fx1 - 24} ${PANEL[0] + 14} V${PANEL[1] - 10} H${fx0 + 24} Z" fill="${C.cream}" stroke-width="1.75"/>
<path d="M${fx0 + 14} ${PANEL[1] - 2} H${fx1 - 14}" stroke-width="2"/>`),
    deco(`<circle cx="${fx0 + 7}" cy="${fTop - 8}" r="7" fill="${C.gold}"/><circle cx="${fx1 - 7}" cy="${fTop - 8}" r="7" fill="${C.gold}"/>
<path d="M${fx0 + 4} ${fTop - 11} a3 3 0 0 1 4 -2 M${fx1 - 10} ${fTop - 11} a3 3 0 0 1 4 -2" fill="none" stroke="${C.white}" stroke-width="1.5" opacity=".6"/>
<!-- stocking hook on the left post: a gold hook and a little berry bow -->
<path d="M${fx0 + 2} ${st.y + 2} H${st.cx + 2} V${st.y + 8} a3 3 0 1 1 -6 0" fill="none" stroke="${C.ink}" stroke-width="4.6"/><path d="M${fx0 + 2} ${st.y + 2} H${st.cx + 2} V${st.y + 8} a3 3 0 1 1 -6 0" fill="none" stroke="${C.gold}" stroke-width="2.2"/>
<path d="M${fx0 + 7} ${st.y - 4} l-6 -4 v8 z M${fx0 + 7} ${st.y - 4} l6 -4 v8 z" fill="${C.berry}" stroke-width="1.5"/><circle cx="${fx0 + 7}" cy="${st.y - 4}" r="2.4" fill="${C.berryDeep}" stroke-width="1.25"/>`),
  ] },
  { id: 'toy-chest', shapes: [
    rr(TC.x + 2, TC.lid + 10, TC.w - 4, TC.bot - TC.lid - 10, 4, C.frostDeep),
    { ...rr(TC.x, TC.lid, TC.w, 14, 5, C.frost), rest: true },
    deco(`<path d="M${TC.x + 4} ${TC.lid + 24} H${TC.x + TC.w - 4} M${TC.x + 4} ${TC.bot - 12} H${TC.x + TC.w - 4}" stroke="${C.cream}" stroke-width="3"/>
<rect x="${TC.x + TC.w / 2 - 22}" y="${TC.lid + 32}" width="44" height="18" rx="4" fill="${C.cream}" stroke-width="1.75"/>
<path d="M${TC.x + TC.w / 2 - 12} ${TC.lid + 41} Q${TC.x + TC.w / 2} ${TC.lid + 47} ${TC.x + TC.w / 2 + 12} ${TC.lid + 41}" fill="none" stroke="${C.woodDeep}" stroke-width="2.4"/>
<rect x="${TC.x + TC.w / 2 - 6}" y="${TC.lid + 8}" width="12" height="11" rx="2.5" fill="${C.gold}" stroke-width="1.5"/>
<g fill="${C.gold}" stroke-width="1.5"><path d="M${TC.x + 2} ${TC.bot - 10} V${TC.bot} H${TC.x + 12} Z M${TC.x + TC.w - 2} ${TC.bot - 10} V${TC.bot} H${TC.x + TC.w - 12} Z"/></g>`),
  ] },
  { id: 'bin', shapes: [
    poly([[BIN.x + 6, BIN.y + 6, BIN.w - 12, 56]], `<path d="M${BIN.x} ${BIN.y} A${BIN.w / 2} 10 0 0 0 ${BIN.x + BIN.w} ${BIN.y} L${BIN.x + BIN.w - 8} ${BIN.y + 62} Q${BIN.x + BIN.w / 2} ${BIN.y + 70} ${BIN.x + 8} ${BIN.y + 62} Z" fill="${C.goldLight}"/>
<g stroke="${C.goldDeep}" stroke-width="1.75" fill="none"><path d="M${BIN.x + 2} ${BIN.y + 20} Q${BIN.x + BIN.w / 2} ${BIN.y + 30} ${BIN.x + BIN.w - 2} ${BIN.y + 20} M${BIN.x + 4} ${BIN.y + 36} Q${BIN.x + BIN.w / 2} ${BIN.y + 46} ${BIN.x + BIN.w - 4} ${BIN.y + 36} M${BIN.x + 6} ${BIN.y + 50} Q${BIN.x + BIN.w / 2} ${BIN.y + 60} ${BIN.x + BIN.w - 6} ${BIN.y + 50}"/><path d="M${BIN.x + 14} ${BIN.y + 10} L${BIN.x + 17} ${BIN.y + 64} M${BIN.x + 29} ${BIN.y + 12} L${BIN.x + 30} ${BIN.y + 67} M${BIN.x + 44} ${BIN.y + 12} L${BIN.x + 44} ${BIN.y + 68} M${BIN.x + 58} ${BIN.y + 11} L${BIN.x + 57} ${BIN.y + 66} M${BIN.x + 70} ${BIN.y + 9} L${BIN.x + 67} ${BIN.y + 63}" stroke-dasharray="4 4"/></g>
<path d="M${BIN.x} ${BIN.y} A${BIN.w / 2} 10 0 0 0 ${BIN.x + BIN.w} ${BIN.y} L${BIN.x + BIN.w - 8} ${BIN.y + 62} Q${BIN.x + BIN.w / 2} ${BIN.y + 70} ${BIN.x + 8} ${BIN.y + 62} Z" fill="none"/>`),
    poly([[BIN.x + 4, BIN.y, BIN.w - 8, 10]], `<path d="M${BIN.x} ${BIN.y} A${BIN.w / 2} 10 0 0 0 ${BIN.x + BIN.w} ${BIN.y}" fill="none" stroke-width="8"/><path d="M${BIN.x} ${BIN.y} A${BIN.w / 2} 10 0 0 0 ${BIN.x + BIN.w} ${BIN.y}" fill="none" stroke="${C.gold}" stroke-width="5"/>`),
  ] },
];
cue('stocking-hook', st.cx - 6, st.y - 10, fx0 + 14 - (st.cx - 6), 22);
const occluderRects = (sh) => {
  if (sh.kind === 'poly') return sh.rects;
  if (sh.kind !== 'rr') return [];
  const k = Math.round(sh.rx * 0.3);
  return k ? [[sh.x + k, sh.y, sh.w - 2 * k, sh.h], [sh.x, sh.y + k, sh.w, sh.h - 2 * k]] : [[sh.x, sh.y, sh.w, sh.h]];
};
const frontSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 390 844" overflow="visible">
<title>Bedroom front layer: footboard, toy chest, bin front</title>
<g stroke="${C.ink}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
${FRONT.map((o) => `<!-- ${o.id} -->\n` + o.shapes.map((sh) => sh.svg).join('\n')).join('\n')}
</g>
</svg>
`;
const geom = {
  _doc: 'Generated by design/scenes/bedroom/gen-room.mjs. occluders: rects [x, y, w, h] of room-front.svg shapes (rounded corners left out). cues: bounding rects of the spot cues drawn in room.svg / room-front.svg; no start may cover one.',
  occluders: FRONT.flatMap((o) => {
    const rest = o.shapes.filter((sh) => sh.rest);
    return [{ id: o.id, rects: o.shapes.filter((sh) => !sh.rest).flatMap(occluderRects) },
      ...(rest.length ? [{ id: o.id + '-lid', itemsMayRest: true, rects: rest.flatMap(occluderRects) }] : [])];
  }),
  cues,
  bin: BIN,
};
writeFileSync(new URL('room-geom.json', OUT), JSON.stringify(geom, null, 1) + '\n');
writeFileSync(new URL('room.svg', OUT), roomSvg);
writeFileSync(new URL('room-lit.svg', OUT), litSvg);
writeFileSync(new URL('room-front.svg', OUT), frontSvg);
console.log('bedroom room', roomSvg.length, 'lit', litSvg.length, 'front', frontSvg.length, 'cues', cues.length);
