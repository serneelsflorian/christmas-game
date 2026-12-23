// F20: generates the christmas office's room art (design/scenes/office/room.svg, room-lit.svg, room-front.svg) and
// room-geom.json (occluder rects of the front layer, cue rects). Edit this file, not the SVGs, then run
//   node design/scenes/office/gen-room.mjs && node design/scenes/office/gen-items.mjs && node design/scenes/office/gen-targets.mjs && node design/tools/check-layout.mjs office
// Same conventions as the other scenes: viewBox 0 0 390 844, room outline 2 (ink), flat fills, art bleeds past the
// viewBox, header zone (room y < 112) holds decor only. Spot boxes come from art.mjs (SPOT), so cues and targets share
// one source. Original art (style guide section 1): a small office on the last workday before christmas, coloured with
// the theme palette in art.mjs. No logo, wordmark or text anywhere.
import { writeFileSync } from 'node:fs';
import { C, f, motif, ornGlyph, BINDER, MUG, ORN, SPOT, BASE, DESK, COUNTER, WIN, TREE, PRINT, HAT, HAT_BRIM, HAT_POM, JUG, JUG_LID, MUG_BODY_CX } from './art.mjs';

const OUT = new URL('./', import.meta.url);
const cues = [];
const cue = (id, x, y, w, h) => { cues.push({ id, rect: [f(x), f(y), f(w), f(h)] }); return ''; };
const S = (id) => { const [x, y, w, h] = SPOT[id]; return { x, y, w, h, cx: x + w / 2, cy: y + h / 2, b: y + h, r: x + w }; };
const room = [];
const add = (s) => room.push(s);
const hook = (x, y, len = 7, r = 2.4) => `<path d="M${x} ${y} V${y + len} a${r} ${r} 0 1 0 ${r} ${r}" fill="none" stroke="${C.ink}" stroke-width="4.4"/><path d="M${x} ${y} V${y + len} a${r} ${r} 0 1 0 ${r} ${r}" fill="none" stroke="${C.gold}" stroke-width="2"/>`;

// ---------- wall (warm beige, soft panel lines), ceiling (white tiles), a plain moulded cornice under it, skirting ----
// (review A16: a plain cornice, no coloured band)
add(`<rect x="-400" y="-400" width="1190" height="${BASE + 400}" fill="${C.wall}" stroke="none"/>
<path d="${(() => { const d = []; for (let x = -386; x < 790; x += 64) d.push(`M${x} 60 V${BASE}`); return d.join(' '); })()}" stroke="${C.wallLine}" stroke-width="3"/>
<rect x="-400" y="-400" width="1190" height="444" fill="${C.lt1}" stroke="none"/>
<path d="${(() => { const d = []; for (let x = -390; x < 790; x += 60) d.push(`M${x} -40 V44`); return d.join(' ') + ' M-400 4 H790'; })()}" stroke="${C.lt2}" stroke-width="2.5"/>
<path d="M-400 44 H790" stroke-width="2"/>
<rect x="-400" y="44" width="1190" height="9" fill="${C.lt2}"/>
<rect x="-400" y="53" width="1190" height="6" rx="3" fill="${C.lt1}"/>
<path d="M-400 48.5 H790" stroke="${C.warm}" stroke-width="2"/>
<rect x="-400" y="${BASE}" width="1190" height="12" fill="${C.lt2}"/>`);

// ---------- string lights along the ceiling (header zone, decor): gold and light-orange bulbs ----------
const swag = (x0, x1, y, dip, n) => {
  const pts = [];
  for (let i = 0; i <= n; i++) { const t = i / n, x = x0 + (x1 - x0) * t; pts.push([f(x), f(y + dip * 4 * t * (1 - t))]); }
  return pts;
};
const ceilPts = [...swag(-30, 100, 62, 24, 5), ...swag(100, 230, 62, 24, 5).slice(1), ...swag(230, 360, 62, 24, 5).slice(1), ...swag(360, 430, 62, 16, 3).slice(1)];
const bulbs = (pts, wire, cols = [C.goldLight, C.orangeLight]) => `<path d="${pts.map(([x, y], i) => (i ? `L${x} ${y}` : `M${x} ${y}`)).join(' ')}" fill="none" stroke="${wire}" stroke-width="2"/>
${pts.map(([x, y], i) => `<rect x="${x - 2.4}" y="${y}" width="4.8" height="3.6" rx="1" fill="${C.grey}" stroke-width="1.25"/><ellipse cx="${x}" cy="${y + 8}" rx="3.4" ry="4.8" fill="${cols[i % cols.length]}" stroke-width="1.5"/>`).join('')}`;
const ceilLights = ceilPts.filter(([x]) => x > -10 && x < 400);
add(bulbs(ceilLights, C.grey));

// ---------- window (centre top): snowy rooftops at dusk, a rolled-up blind, a deep white sill ----------
const W = WIN, gx0 = W.x0 + 8, gx1 = W.x1 - 8, gy0 = W.y0 + 8, gy1 = W.y1 - 6;
add(`<rect x="${W.x0}" y="${W.y0}" width="${W.x1 - W.x0}" height="${W.y1 - W.y0}" rx="3" fill="${C.lt1}"/>
<g clip-path="url(#room-office-glass)" stroke="none">
  <rect x="${gx0}" y="${gy0}" width="${gx1 - gx0}" height="${gy1 - gy0}" fill="${C.blueNight}"/>
  ${[[150, 130], [170, 152], [214, 138], [232, 162], [196, 128], [160, 176], [226, 128], [184, 142], [206, 170], [146, 156], [240, 146]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 ? 1.3 : 2}" fill="${C.white}"/>`).join('')}
  <path d="M${gx0} 262 Q160 236 190 244 T${gx1} 236 V${gy1 + 4} H${gx0} Z" fill="${C.bluePale}"/>
  ${[[144, 214, 26, 20], [176, 204, 30, 26], [214, 210, 26, 20]].map(([x, y, w, h]) => `<path d="M${x} ${y + h} V${y + 8} L${x + w / 2} ${y - 6} L${x + w} ${y + 8} V${y + h} Z" fill="${C.blueDeep}" stroke="${C.ink}" stroke-width="1.5"/><path d="M${x - 2} ${y + 9} L${x + w / 2} ${y - 7} L${x + w + 2} ${y + 9} L${x + w} ${y + 5} L${x + w / 2} ${y - 2} L${x} ${y + 5} Z" fill="${C.snow}" stroke="${C.ink}" stroke-width="1.25"/><rect x="${x + w / 2 - 3}" y="${y + 10}" width="6" height="6" rx="1" fill="${C.goldLight}"/>`).join('')}
  <path d="M${gx0} 270 Q168 256 196 262 T${gx1} 258 V${gy1 + 4} H${gx0} Z" fill="${C.snow}"/>
</g>
<rect x="${gx0}" y="${gy0}" width="${gx1 - gx0}" height="${gy1 - gy0}" fill="none" stroke-width="2"/>
<path d="M${(gx0 + gx1) / 2} ${gy0} V${gy1}" stroke="${C.lt1}" stroke-width="5"/><path d="M${(gx0 + gx1) / 2 - 2.5} ${gy0} V${gy1} M${(gx0 + gx1) / 2 + 2.5} ${gy0} V${gy1}" stroke-width="1.5"/>
<rect x="${W.x0}" y="${W.y0}" width="${W.x1 - W.x0}" height="${W.y1 - W.y0}" rx="3" fill="none"/>
<rect x="${W.x0 - 6}" y="${W.y0 - 16}" width="${W.x1 - W.x0 + 12}" height="18" rx="6" fill="${C.lt2}"/>
<path d="M${W.x0 - 2} ${W.y0 - 9} H${W.x1 + 2}" stroke="${C.warm}" stroke-width="2"/>
<path d="M${(W.x0 + W.x1) / 2} ${W.y0 + 2} V${W.y0 + 22}" stroke-width="1.5"/><circle cx="${(W.x0 + W.x1) / 2}" cy="${W.y0 + 25}" r="3" fill="${C.orange}" stroke-width="1.5"/>`);
// a short garland of lights over the window frame (decor)
const winPts = swag(W.x0 - 4, W.x1 + 4, W.y0 + 4, 16, 6);
add(bulbs(winPts, C.pineDeep, [C.goldLight]));
// the sill (top face things rest on at y W.y1 + 2, front face) and the poinsettia's saucer in its middle
const SILL = { x0: W.x0 - 12, x1: W.x1 + 12, y: W.y1 + 2 };
add(`<path d="M${SILL.x0 + 5} ${W.y1 - 4} H${SILL.x1 - 5} L${SILL.x1} ${SILL.y + 2} H${SILL.x0} Z" fill="${C.lt1}"/>
<rect x="${SILL.x0 - 2}" y="${SILL.y + 2}" width="${SILL.x1 - SILL.x0 + 4}" height="11" rx="3" fill="${C.lt2}"/>`);
{ const s = S('sill-saucer'); cue('saucer', s.cx - 20, SILL.y - 7, 40, 11);
  add(`<ellipse cx="${s.cx}" cy="${SILL.y - 1}" rx="19" ry="5" fill="${C.orangeLight}" stroke-width="1.75"/><ellipse cx="${s.cx}" cy="${SILL.y - 2}" rx="12" ry="2.6" fill="${C.orangeDeep}" stroke-width="1.5"/>
<path d="M${s.cx - 8} ${SILL.y - 2.6} Q${s.cx} ${SILL.y - 1} ${s.cx + 8} ${SILL.y - 2.6}" fill="none" stroke="${C.orangePale}" stroke-width="1.5"/>`); }

// ---------- left wall: the advent calendar's nail and paler patch, the santa hat's hook and paler patch ----------
// both patches are drawn a little inside their thing's outline, so the placed thing hides them (review A15, B10)
{ const s = S('calendar-nail'); cue('calendar-patch', s.x, s.y, s.w, s.h);
  add(`<rect x="${s.x + 5}" y="${s.y + 8}" width="${s.w - 10}" height="${s.h - 13}" rx="3" fill="${C.warmPale}" stroke="${C.patchDash}" stroke-width="1.75" stroke-dasharray="4 3"/>
<circle cx="${s.cx}" cy="${s.y + 4}" r="5" fill="${C.lt1}" stroke-width="1.5"/><circle cx="${s.cx}" cy="${s.y + 4}" r="2.2" fill="${C.grey}" stroke="none"/>`); }
// the hat patch is the hat's own silhouette (cone bent right, pompom, brim band), scaled 0.9 about its centre
{ const s = S('hat-hook'), hx = s.cx; cue('hat-patch', s.x, s.y - 4, s.w, s.h + 4);
  const hatShapes = (extra) => `<path d="${HAT}"${extra}/><rect x="${HAT_BRIM[0]}" y="${HAT_BRIM[1]}" width="${HAT_BRIM[2]}" height="${HAT_BRIM[3]}" rx="4.5"${extra}/><circle cx="${HAT_POM[0]}" cy="${HAT_POM[1]}" r="${HAT_POM[2]}"${extra}/>`;
  add(`<g transform="translate(${s.x + 2} ${s.y + 1.8}) scale(0.9)"><g fill="${C.warmPale}" stroke="${C.patchDash}" stroke-width="1.9" stroke-dasharray="4.4 3.3">${hatShapes('')}</g><g fill="${C.warmPale}" stroke="none">${hatShapes('')}</g></g>
<rect x="${hx - 8}" y="${s.y - 4}" width="16" height="7" rx="3" fill="${C.grey}"/>${hook(hx, s.y + 2, 6, 2.6)}`); }

// ---------- the office tree (left, on the carpet): three tiers, gold bulbs (decor), an orange pot ----------
const tiers = [[TREE.tip, 362, 34], [330, 432, 50], [392, 502, 60]];
const tierPath = ([a, b, hw]) => `M${TREE.cx} ${a} Q${TREE.cx + hw * 0.4} ${(a + b) / 2 - 4} ${TREE.cx + hw} ${b} Q${TREE.cx} ${b + 8} ${TREE.cx - hw} ${b} Q${TREE.cx - hw * 0.4} ${(a + b) / 2 - 4} ${TREE.cx} ${a} Z`;
add(`<rect x="${TREE.cx - 5}" y="496" width="10" height="12" fill="${C.woodDeep}"/>
${[...tiers].reverse().map((t) => `<path d="${tierPath(t)}" fill="${C.pine}"/><path d="M${TREE.cx + 4} ${t[0] + 12} Q${TREE.cx + t[2] * 0.5} ${(t[0] + t[1]) / 2} ${TREE.cx + t[2] - 4} ${t[1] - 1} Q${TREE.cx + t[2] * 0.4} ${t[1] + 3} ${TREE.cx + 6} ${t[1] + 4} Z" fill="${C.pineDeep}" stroke="none"/>`).join('\n')}
<path d="M${TREE.cx - 32} 504 H${TREE.cx + 32} L${TREE.cx + 26} 552 H${TREE.cx - 26} Z" fill="${C.orange}"/>
<path d="M${TREE.cx + 16} 506 H${TREE.cx + 30.5} L${TREE.cx + 25} 550.6 H${TREE.cx + 14} Q${TREE.cx + 22} 530 ${TREE.cx + 16} 506 Z" fill="${C.orangeDeep}" stroke="none"/>
<path d="M${TREE.cx - 32} 504 H${TREE.cx + 32} L${TREE.cx + 26} 552 H${TREE.cx - 26} Z" fill="none"/>
<rect x="${TREE.cx - 35}" y="500" width="70" height="10" rx="3" fill="${C.lt1}"/>`);
const treeBulbs = [[46, 326], [76, 320], [38, 352], [88, 356], [26, 404], [98, 400], [60, 406], [18, 470], [104, 474], [44, 486], [80, 488]];
add(`<path d="M44 326 Q62 336 80 318 M30 400 Q60 414 102 398 M14 472 Q60 492 108 472" fill="none" stroke="${C.goldLight}" stroke-width="1.75"/>
${treeBulbs.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.8" fill="${C.goldLight}" stroke-width="1.25"/>`).join('')}`);
// the bare tip: a white clip plate (14 x 16, ink edge) with a gold spring holder on it, where the star clips on
{ const s = S('tree-top'), cx = TREE.cx; cue('tree-tip', cx - 7, s.y + 10, 14, 16);
  add(`<path d="M${cx} ${TREE.tip + 2} V${s.y + 20}" stroke="${C.ink}" stroke-width="5"/><path d="M${cx} ${TREE.tip + 2} V${s.y + 20}" stroke="${C.gold}" stroke-width="2.6"/>
<rect x="${cx - 7}" y="${s.y + 10}" width="14" height="16" rx="5" fill="${C.lt1}" stroke-width="1.5"/>
<path d="M${cx - 4.5} ${s.y + 22} Q${cx} ${s.y + 18.6} ${cx + 4.5} ${s.y + 22} M${cx - 4.5} ${s.y + 17.4} Q${cx} ${s.y + 14} ${cx + 4.5} ${s.y + 17.4}" fill="none" stroke="${C.ink}" stroke-width="4"/><path d="M${cx - 4.5} ${s.y + 22} Q${cx} ${s.y + 18.6} ${cx + 4.5} ${s.y + 22} M${cx - 4.5} ${s.y + 17.4} Q${cx} ${s.y + 14} ${cx + 4.5} ${s.y + 17.4}" fill="none" stroke="${C.goldDeep}" stroke-width="2"/>`); }
// ornament tags: a 22 x 26 white card showing the ornament (silhouette, pattern, ink outline 1.2 units at room scale)
// above a gold hook; the card's bottom edge is 2 above the spot's top (17 from the spot centre: inside snap 24)
const TAG = { w: 22, h: 26, g: 0.72 };
for (const [id, p, psw] of [['orn-heart', ORN.heart, 2.4], ['orn-icicle', ORN.icicle, 2.4], ['orn-bauble', ORN.bauble, 1.5]]) {
  const s = S(id), ty = s.y - 2 - TAG.h;
  cue('tag-' + id, s.cx - TAG.w / 2, ty, TAG.w, TAG.h + 2);
  add(`${hook(s.cx, s.y - 3, 7)}
<rect x="${s.cx - TAG.w / 2}" y="${ty}" width="${TAG.w}" height="${TAG.h}" rx="4" fill="${C.lt1}" stroke-width="1.5"/>
<g transform="translate(${f(s.cx - 12 * TAG.g)} ${f(ty + TAG.h / 2 - 17.4 * TAG.g)}) scale(${TAG.g})">${ornGlyph(p, f(1.2 / TAG.g), psw)}</g>`);
}

// ---------- desk (under the window): white top on a dark steel frame, a drawer pedestal, the monitor ----------
const D = DESK;
add(`<rect x="${D.x0 + 6}" y="${D.top + 8}" width="7" height="${BASE + 14 - D.top - 8}" fill="${C.grey}"/><rect x="${D.x1 - 13}" y="${D.top + 8}" width="7" height="${BASE + 14 - D.top - 8}" fill="${C.grey}"/>
<rect x="${D.x0 + 12}" y="${D.top + 8}" width="${D.x1 - D.x0 - 24}" height="34" fill="${C.warmDeep}"/>
<rect x="${D.x0 + 14}" y="${D.top + 12}" width="42" height="${BASE + 10 - D.top - 12}" rx="3" fill="${C.lt2}"/>
${[0, 1, 2].map((i) => `<rect x="${D.x0 + 18}" y="${D.top + 17 + i * 30}" width="34" height="25" rx="2.5" fill="${C.lt1}" stroke-width="1.5"/><rect x="${D.x0 + 28}" y="${D.top + 22 + i * 30}" width="14" height="4" rx="2" fill="${C.orange}" stroke-width="1.25"/>`).join('')}
<path d="M${D.x0 + 3} ${D.top - 6} H${D.x1 - 3} L${D.x1} ${D.top + 4} H${D.x0} Z" fill="${C.lt1}"/>
<rect x="${D.x0 - 2}" y="${D.top + 3}" width="${D.x1 - D.x0 + 4}" height="7" rx="2" fill="${C.lt2}"/>`);
// monitor: a grey bezel (review A17 / B7: grey with a dk2 shade side and a light rim, not a black block) and a night
// scene on the screen: a crescent moon over one lit house in the snow (no star, snowflake, fir or dots: item motifs; A18)
const MON = { x0: 144, x1: 222, y0: 340, y1: 398 };
{ const sx0 = MON.x0 + 5, sx1 = MON.x1 - 5, sy0 = MON.y0 + 5, sy1 = MON.y1 - 7;
  add(`<path d="M${(MON.x0 + MON.x1) / 2 - 5} ${MON.y1} V${D.top - 12} M${(MON.x0 + MON.x1) / 2 + 5} ${MON.y1} V${D.top - 12}" stroke-width="2"/><rect x="${(MON.x0 + MON.x1) / 2 - 5}" y="${MON.y1}" width="10" height="${D.top - 12 - MON.y1}" fill="${C.greyLight}" stroke="none"/>
<rect x="${(MON.x0 + MON.x1) / 2 - 18}" y="${D.top - 13}" width="36" height="7" rx="3" fill="${C.grey}"/>
<rect x="${MON.x0}" y="${MON.y0}" width="${MON.x1 - MON.x0}" height="${MON.y1 - MON.y0}" rx="4" fill="${C.grey}"/>
<path d="M${MON.x1 - 5} ${MON.y0 + 1.5} H${MON.x1 - 3} Q${MON.x1 - 1} ${MON.y0 + 1.5} ${MON.x1 - 1} ${MON.y0 + 4} V${MON.y1 - 4} Q${MON.x1 - 1} ${MON.y1 - 1} ${MON.x1 - 4} ${MON.y1 - 1} H${MON.x0 + 6} L${MON.x0 + 4} ${MON.y1 - 5} H${MON.x1 - 5} Z" fill="${C.dk2}" stroke="none"/>
<path d="M${MON.x0 + 3} ${MON.y1 - 6} V${MON.y0 + 4} Q${MON.x0 + 3} ${MON.y0 + 2.6} ${MON.x0 + 5} ${MON.y0 + 2.6} H${MON.x1 - 8}" fill="none" stroke="${C.greyLight}" stroke-width="1.5"/>
<rect x="${MON.x0}" y="${MON.y0}" width="${MON.x1 - MON.x0}" height="${MON.y1 - MON.y0}" rx="4" fill="none"/>
<g stroke="none"><rect x="${sx0}" y="${sy0}" width="${sx1 - sx0}" height="${sy1 - sy0}" rx="1.5" fill="${C.blueNight}"/>
<path d="M${sx0 + 22} ${sy0 + 5} a8 8 0 1 0 6 12 a6.4 6.4 0 1 1 -6 -12 Z" fill="${C.snow}"/>
<path d="M${sx0} ${sy1 - 9} Q${sx0 + 30} ${sy1 - 16} ${sx1} ${sy1 - 10} V${sy1} H${sx0} Z" fill="${C.bluePale}"/>
<path d="M${sx1 - 30} ${sy1 - 10} V${sy1 - 20} L${sx1 - 21} ${sy1 - 28} L${sx1 - 12} ${sy1 - 20} V${sy1 - 10} Z" fill="${C.blue}"/>
<path d="M${sx1 - 32} ${sy1 - 19} L${sx1 - 21} ${sy1 - 29} L${sx1 - 10} ${sy1 - 19}" fill="none" stroke="${C.snow}" stroke-width="2.4"/>
<rect x="${sx1 - 24}" y="${sy1 - 18}" width="6" height="6" rx="1" fill="${C.goldLight}"/></g>
<rect x="${sx0}" y="${sy0}" width="${sx1 - sx0}" height="${sy1 - sy0}" rx="1.5" fill="none" stroke-width="1.25"/>
<circle cx="${MON.x1 - 9}" cy="${MON.y1 - 3.5}" r="1.4" fill="${C.orangeLight}" stroke="none"/>`); }
// lamp: a white base ring drawn on the desk where the lamp stands, with its cable running off the back edge
{ const s = S('lamp-base'); cue('lamp-ring', s.cx - 13, D.top - 8, 26, 10);
  add(`<path d="M${s.cx + 6} ${D.top - 3} Q${s.cx + 18} ${D.top - 6} ${s.cx + 22} ${D.top - 7}" fill="none" stroke="${C.grey}" stroke-width="2.4"/>
<ellipse cx="${s.cx}" cy="${D.top - 3}" rx="12" ry="3.6" fill="${C.warmPale}" stroke="${C.ink}" stroke-width="1.75" stroke-dasharray="3 2.4"/>`); }
// desk mat (grey felt) where the keyboard lies, its cable end waiting at the back
{ const s = S('desk-mat'); cue('desk-mat', s.x - 4, D.top - 7, s.w + 8, 11);
  add(`<path d="M${s.x - 2} ${D.top - 5.5} H${s.r + 2} L${s.r + 5} ${D.top + 3} H${s.x - 5} Z" fill="${C.grey}" stroke-width="1.75"/>
<path d="M${s.cx + 8} ${D.top - 12} Q${s.cx + 12} ${D.top - 8} ${s.cx + 4} ${D.top - 6}" fill="none" stroke="${C.grey}" stroke-width="2.4"/>`); }
// mousepad: an orange pad with a white rim
{ const s = S('mousepad'); cue('mousepad', s.cx - 15, D.top - 7, 30, 11);
  add(`<path d="M${s.cx - 12} ${D.top - 5.5} H${s.cx + 12} L${s.cx + 15} ${D.top + 3} H${s.cx - 15} Z" fill="${C.orange}" stroke-width="1.75"/><path d="M${s.cx - 10} ${D.top - 3} H${s.cx + 10}" stroke="${C.orangePale}" stroke-width="1.5"/>`); }

// ---------- coffee corner (right): white tiles, binder shelf, mug rail, kitchen-roll holder, machine, counter ----------
const CO = COUNTER;
add(`<rect x="${CO.x0}" y="266" width="${CO.x1 - CO.x0 + 400}" height="${CO.top - 266}" fill="url(#room-office-tiles)"/>
<path d="M${CO.x0} 266 V${CO.top}" stroke-width="2"/>`);
// binder shelf: back board, top board, filler box files (kraft and white, no pattern a binder uses), the bottom board
const SH = { x0: CO.x0 - 2, top: 186, board: 252 };
add(`<rect x="${SH.x0}" y="${SH.top}" width="${400}" height="${SH.board - SH.top}" fill="${C.warmDeep}"/>
<rect x="${SH.x0 - 3}" y="${SH.top - 6}" width="${400}" height="8" rx="3" fill="${C.lt1}"/>
<rect x="${SH.x0}" y="${SH.top}" width="5" height="${SH.board - SH.top}" fill="${C.lt2}"/>`);
const fillers = [[285, 23, C.kraft], [333, 23, C.lt2], [381, 14, C.kraft]];
add(fillers.map(([x, w, c]) => `<path d="M${x} ${SH.board} V${SH.board - 46} H${x + w} V${SH.board} Z" fill="${c}"/><circle cx="${x + w / 2}" cy="${SH.board - 12}" r="3" fill="${C.lt1}" stroke-width="1.5"/>`).join(''));
add(`<rect x="${SH.x0 - 3}" y="${SH.board}" width="400" height="9" rx="3" fill="${C.lt1}"/>`);
// a pine garland with gold bulbs along the shelf's top board (decor; gold only, so it competes with no cue)
const shelfPts = swag(SH.x0 - 2, 400, SH.top - 2, 8, 6);
add(`<path d="${shelfPts.map(([x, y], i) => (i ? `L${x} ${y}` : `M${x} ${y}`)).join(' ')}" fill="none" stroke="${C.ink}" stroke-width="7"/><path d="${shelfPts.map(([x, y], i) => (i ? `L${x} ${y}` : `M${x} ${y}`)).join(' ')}" fill="none" stroke="${C.pine}" stroke-width="4.4"/>
${shelfPts.slice(1, -1).map(([x, y]) => `<circle cx="${x}" cy="${y + 1}" r="2.6" fill="${C.goldLight}" stroke-width="1.25"/>`).join('')}`);
for (const [id, b] of [['gap-dots', BINDER.dots], ['gap-slash', BINDER.slash], ['gap-checks', BINDER.checks]]) {
  // label card 18 x 28 with a 14 x 24 hue panel and a 13-unit pattern (s 1.3; review A10)
  const s = S(id); cue('label-' + id, s.cx - 9, s.cy - 14, 18, 28);
  add(`<rect x="${s.cx - 9}" y="${s.cy - 14}" width="18" height="28" rx="3" fill="${C.lt1}" stroke-width="1.5"/><rect x="${s.cx - 7}" y="${s.cy - 12}" width="14" height="24" rx="1.5" fill="${b.hue}" stroke="none"/>${motif[b.m](s.cx, s.cy, b.mc, 1.3)}`);
}
// mug rail: a steel bar with three gold hooks (where the handle goes); from the rail beside each hook hangs a 20 x 21 tag
// with the mug's motif on its hue, inside the top of the spot and centred on the mug's body, so the placed mug covers it
// (the porch's mitten tags; review A11 / B9: the tag centre is 2 units from the spot centre, well inside snap 24)
const RAIL = 300;
add(`<rect x="${CO.x0 + 2}" y="${RAIL - 3}" width="400" height="6" rx="3" fill="${C.greyLight}"/>`);
for (const [id, m] of [['hook-flake', MUG.flake], ['hook-fir', MUG.fir], ['hook-waves', MUG.waves]]) {
  const s = S(id), hx = s.x + 25, tcx = f(s.x + MUG_BODY_CX), ty = s.y + 5, tw = 20, th = 21;
  cue('tag-' + id, tcx - tw / 2, ty, tw, th);
  add(`${hook(hx, RAIL, 6, 2.4)}
<path d="M${tcx} ${RAIL + 2} V${ty + 2}" stroke-width="1.5"/>
<rect x="${f(tcx - tw / 2)}" y="${ty}" width="${tw}" height="${th}" rx="3.5" fill="${C.lt1}" stroke-width="1.5"/><rect x="${f(tcx - tw / 2 + 2)}" y="${ty + 2}" width="${tw - 4}" height="${th - 4}" rx="2" fill="${m.hue}" stroke="none"/>${motif[m.m](tcx, ty + th / 2, m.mc, 1.3)}`);
}
// kitchen-roll holder: two grey brackets and a bare wooden dowel between them
{ const s = S('roll-holder'), y = s.cy; cue('roll-dowel', s.x - 4, y - 10, s.w + 8, 16);
  add(`<rect x="${s.x - 4}" y="${y - 10}" width="7" height="16" rx="2.5" fill="${C.grey}"/><rect x="${s.r - 3}" y="${y - 10}" width="7" height="16" rx="2.5" fill="${C.grey}"/>
<rect x="${s.x + 3}" y="${y - 2.5}" width="${s.w - 6}" height="5" rx="2.5" fill="${C.woodLight}" stroke-width="1.5"/>`); }
// filter coffee maker (review A2 / B6 / A17 / B7): a grey hood with the filter basket under it, a water tank with a
// window on the right, a light back panel with a pale jug-shaped patch (the jug's own outline, inset, like the hat
// patch), and a round warmer plate as wide as the jug: it says "jug", not "cup"
const MACH = { x0: 322, x1: 392, y0: 336 };
{ const s = S('hot-plate'), M = MACH, tx = s.r + 2;
  cue('hot-plate', s.x - 2, s.y, s.w + 4, CO.top - s.y);
  add(`<rect x="${M.x0 + 2}" y="${M.y0 + 20}" width="${tx - M.x0 - 2}" height="${CO.top - M.y0 - 20}" fill="${C.warm}"/>
<g transform="translate(${s.x} ${s.y}) translate(13.6 20) scale(0.88) translate(-13.6 -20)"><g fill="${C.lt2}" stroke="${C.patchDash}" stroke-width="1.9" stroke-dasharray="4.4 3.3"><path d="${JUG}"/><rect x="${JUG_LID[0]}" y="${JUG_LID[1]}" width="${JUG_LID[2]}" height="${JUG_LID[3]}" rx="2.4"/></g><g fill="${C.lt2}" stroke="none"><path d="${JUG}"/><rect x="${JUG_LID[0]}" y="${JUG_LID[1]}" width="${JUG_LID[2]}" height="${JUG_LID[3]}" rx="2.4"/></g></g>
<rect x="${tx}" y="${M.y0}" width="${M.x1 - tx + 20}" height="${CO.top - M.y0}" rx="3" fill="${C.grey}"/>
<rect x="${tx + 6}" y="${M.y0 + 30}" width="18" height="44" rx="3" fill="${C.bluePale}" stroke-width="1.5"/>
<path d="M${tx + 6.75} ${M.y0 + 52} H${tx + 23.25} V${M.y0 + 71} Q${tx + 23.25} ${M.y0 + 73.25} ${tx + 21} ${M.y0 + 73.25} H${tx + 9} Q${tx + 6.75} ${M.y0 + 73.25} ${tx + 6.75} ${M.y0 + 71} Z" fill="${C.blueLight}" stroke="none"/>
<path d="M${tx + 9} ${M.y0 + 34} V${M.y0 + 48}" stroke="${C.lt1}" stroke-width="2"/>
<path d="M${tx + 1.5} ${M.y0 + 24} V${CO.top - 10}" stroke="${C.greyLight}" stroke-width="1.5"/>
<circle cx="${tx + 15}" cy="${CO.top - 14}" r="3" fill="${C.orange}" stroke-width="1.25"/>
<rect x="${M.x0}" y="${M.y0}" width="${M.x1 - M.x0 + 20}" height="22" rx="4" fill="${C.grey}"/>
<path d="M${M.x0 + 4} ${M.y0 + 3.5} H${M.x1 + 20}" stroke="${C.greyLight}" stroke-width="1.75"/>
<path d="M${M.x0 + 1} ${M.y0 + 17} H${M.x1 + 20} V${M.y0 + 21} H${M.x0 + 4} Q${M.x0 + 1} ${M.y0 + 21} ${M.x0 + 1} ${M.y0 + 18} Z" fill="${C.dk2}" stroke="none"/>
<rect x="${M.x0}" y="${M.y0}" width="${M.x1 - M.x0 + 20}" height="22" rx="4" fill="none"/>
<path d="M${s.cx - 13} ${M.y0 + 22} H${s.cx + 13} L${s.cx + 8} ${M.y0 + 34} H${s.cx - 8} Z" fill="${C.greyLight}"/>
<path d="M${s.cx - 11} ${M.y0 + 24.5} L${s.cx - 8} ${M.y0 + 22.5} L${s.cx - 5} ${M.y0 + 24.5} L${s.cx - 2} ${M.y0 + 22.5} L${s.cx + 1} ${M.y0 + 24.5} L${s.cx + 4} ${M.y0 + 22.5} L${s.cx + 7} ${M.y0 + 24.5} L${s.cx + 10} ${M.y0 + 22.5}" fill="none" stroke="${C.lt1}" stroke-width="1.5"/>
<rect x="${s.cx - 22}" y="${M.y0 + 25}" width="10" height="5" rx="2" fill="${C.grey}" stroke-width="1.5"/>
<rect x="${M.x0 - 2}" y="${CO.top - 7}" width="${M.x1 - M.x0 + 22}" height="7" rx="2" fill="${C.grey}"/>
<path d="M${M.x0 + 1} ${CO.top - 5} H${M.x1 + 20}" stroke="${C.greyLight}" stroke-width="1.25"/>
<ellipse cx="${s.cx}" cy="${CO.top - 7}" rx="16" ry="3.6" fill="${C.dk2}" stroke-width="1.5"/><ellipse cx="${s.cx}" cy="${CO.top - 7.3}" rx="11" ry="2" fill="none" stroke="${C.orangeDeep}" stroke-width="1.5"/>`); }
// counter: white worktop, blue cabinet doors with orange handles, grey kick plate
add(`<rect x="${CO.x0 + 2}" y="${CO.top + 10}" width="400" height="${BASE + 10 - CO.top - 10}" fill="${C.blue}"/>
${[0, 1, 2].map((i) => `<rect x="${CO.x0 + 8 + i * 46}" y="${CO.top + 16}" width="40" height="${BASE - CO.top - 22}" rx="3" fill="${C.blue}" stroke-width="1.75"/><rect x="${CO.x0 + 8 + i * 46 + (i % 2 ? 6 : 28)}" y="${CO.top + 26}" width="5" height="18" rx="2.5" fill="${C.orange}" stroke-width="1.5"/>`).join('')}
<path d="M${CO.x0 + 2} ${CO.top + 16} V${BASE + 10}" stroke-width="2"/>
<rect x="${CO.x0 - 4}" y="${CO.top}" width="400" height="11" rx="3" fill="${C.lt1}"/>
<path d="M${CO.x0} ${CO.top + 3} H790" stroke="${C.lt2}" stroke-width="2"/>`);

// ---------- carpet: square tiles on a straight grid in two close warm tones (review A5: no brick bond); a small warm
// oval rug with a solid woven border (A8: no dashed line, that is cue language; A3 / B3: warm, not a pale-blue slab);
// the present's blue rug by the tree ----------
const rows = [546, 572, 604, 642, 686, 736, 792, 856];
{ const tiles = [];
  rows.slice(0, -1).forEach((y, i) => { for (let j = 0, x = -398; x < 790; j++, x += 56) tiles.push(`<rect x="${x}" y="${y}" width="56" height="${rows[i + 1] - y}" fill="${(i + j) % 2 ? C.carpetAlt : C.carpet}"/>`); });
  add(`<rect x="-400" y="${BASE + 12}" width="1190" height="600" fill="${C.carpet}" stroke="none"/>
<g stroke="none">${tiles.join('')}</g>
<g stroke="${C.carpetSeam}" stroke-width="1.5">${rows.map((y) => `<path d="M-400 ${y} H790"/>`).join('')}<path d="${(() => { const d = []; for (let x = -398; x < 790; x += 56) d.push(`M${x} ${BASE + 12} V900`); return d.join(' '); })()}"/></g>
<path d="M-400 ${BASE + 12} H790"/>`); }
const RUGO = { cx: 196, cy: 734, rx: 158, ry: 66 };
add(`<ellipse cx="${RUGO.cx}" cy="${RUGO.cy}" rx="${RUGO.rx}" ry="${RUGO.ry}" fill="${C.orangePale}"/>
<ellipse cx="${RUGO.cx}" cy="${RUGO.cy}" rx="${RUGO.rx - 7}" ry="${RUGO.ry - 6}" fill="none" stroke="${C.orangeLight}" stroke-width="7"/>
<ellipse cx="${RUGO.cx}" cy="${RUGO.cy}" rx="${RUGO.rx - 12.5}" ry="${RUGO.ry - 11}" fill="none" stroke="${C.ink}" stroke-width="1.25"/>
<ellipse cx="${RUGO.cx}" cy="${RUGO.cy}" rx="${RUGO.rx - 1.5}" ry="${RUGO.ry - 0.5}" fill="none" stroke="${C.ink}" stroke-width="1.25"/>`);
{ const s = S('gift-rug'), ry = s.b - 4;
  cue('gift-rug', s.cx - 46, ry - 12, 92, 24);
  add(`<ellipse cx="${s.cx}" cy="${ry}" rx="54" ry="13" fill="${C.blueLight}"/><ellipse cx="${s.cx}" cy="${ry}" rx="47" ry="9.6" fill="none" stroke="${C.lt1}" stroke-width="3"/>`); }
// open waste bin for the decoys, front right under the printer cabinet (back half: dark inside and back rim)
const BIN = { x: 310, w: 72, y: 732 };
add(`<ellipse cx="${BIN.x + BIN.w / 2}" cy="${BIN.y}" rx="${BIN.w / 2}" ry="10" fill="${C.grey}"/>
<path d="M${BIN.x} ${BIN.y} A${BIN.w / 2} 10 0 0 1 ${BIN.x + BIN.w} ${BIN.y}" fill="none" stroke-width="7"/><path d="M${BIN.x} ${BIN.y} A${BIN.w / 2} 10 0 0 1 ${BIN.x + BIN.w} ${BIN.y}" fill="none" stroke="${C.lt2}" stroke-width="4"/>`);
// a wreath over the binder shelf (christmas green and gold, a red bow; decor, not a spot: nothing hangs on it)
{ const cx = 322, cy = 138, r = 15;
  const leaves = []; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; leaves.push(`M${f(cx + (r - 3.5) * Math.cos(a))} ${f(cy + (r - 3.5) * Math.sin(a))} L${f(cx + (r + 3.5) * Math.cos(a + 0.35))} ${f(cy + (r + 3.5) * Math.sin(a + 0.35))}`); }
  const berries = [0.4, 1.3, 2.3, 3.4, 4.4, 5.5].map((a) => `<circle cx="${f(cx + r * Math.cos(a))}" cy="${f(cy + r * Math.sin(a))}" r="2.6" fill="${C.goldLight}" stroke-width="1.25"/>`).join('');
  add(`<path d="M${cx} ${cy - r - 4} V${cy - r - 14}" stroke-width="1.5"/><circle cx="${cx}" cy="${cy - r - 15}" r="2" fill="${C.grey}" stroke-width="1.25"/>
<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${C.ink}" stroke-width="13"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${C.pine}" stroke-width="9.6"/>
<path d="${leaves.join(' ')}" stroke="${C.pineDeep}" stroke-width="2"/>${berries}
<path d="M${cx} ${cy + r} L${cx - 5} ${cy + r + 12} M${cx} ${cy + r} L${cx + 5} ${cy + r + 12}" stroke="${C.ink}" stroke-width="5"/><path d="M${cx} ${cy + r} L${cx - 5} ${cy + r + 12} M${cx} ${cy + r} L${cx + 5} ${cy + r + 12}" stroke="${C.red}" stroke-width="2.6"/>
<path d="M${cx} ${cy + r} L${cx - 9} ${cy + r - 5} V${cy + r + 5} Z M${cx} ${cy + r} L${cx + 9} ${cy + r - 5} V${cy + r + 5} Z" fill="${C.red}" stroke-width="1.5"/><circle cx="${cx}" cy="${cy + r}" r="2.6" fill="${C.redDeep}" stroke-width="1.5"/>`); }

const roomSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 390 844" overflow="visible">
<title>Christmas office on the last workday before christmas</title>
<defs>
  <pattern id="room-office-tiles" width="24" height="16" patternUnits="userSpaceOnUse" x="${COUNTER.x0}" y="266"><rect width="24" height="16" fill="${C.lt1}"/><path d="M0 0.75 H24 M0.75 0 V16" stroke="${C.warm}" stroke-width="1.5"/></pattern>
  <clipPath id="room-office-glass"><rect x="${gx0}" y="${gy0}" width="${gx1 - gx0}" height="${gy1 - gy0}"/></clipPath>
</defs>
<g stroke="${C.ink}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
${room.join('\n')}
</g>
</svg>
`;

// ---------- lit layer: string-light and tree-bulb halos, a warm glow over the window, the monitor's glow, the coffee
// machine's light, the desk lamp's pool (target.lit: only once the lamp is placed) ----------
const lamp = S('lamp-base');
const litSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 390 844" overflow="visible">
<title>Office lights (glow layer)</title>
<defs>
  <radialGradient id="lit-office-bulb"><stop offset="0" stop-color="${C.glow}" stop-opacity=".95"/><stop offset="1" stop-color="${C.glow}" stop-opacity="0"/></radialGradient>
  <radialGradient id="lit-office-warm"><stop offset="0" stop-color="${C.flame}" stop-opacity=".75"/><stop offset=".5" stop-color="${C.orangeLight}" stop-opacity=".22"/><stop offset="1" stop-color="${C.orangeLight}" stop-opacity="0"/></radialGradient>
  <radialGradient id="lit-office-screen"><stop offset="0" stop-color="${C.bluePale}" stop-opacity=".7"/><stop offset="1" stop-color="${C.bluePale}" stop-opacity="0"/></radialGradient>
  <radialGradient id="lit-office-window"><stop offset="0" stop-color="${C.glowWindow}" stop-opacity=".5"/><stop offset="1" stop-color="${C.glowWindow}" stop-opacity="0"/></radialGradient>
  <radialGradient id="lit-office-tree"><stop offset="0" stop-color="${C.glow}" stop-opacity=".5"/><stop offset="1" stop-color="${C.glow}" stop-opacity="0"/></radialGradient>
  <mask id="lit-office-noglass"><rect x="-400" y="-400" width="1190" height="1644" fill="#fff"/><rect x="${W.x0}" y="${W.y0}" width="${W.x1 - W.x0}" height="${W.y1 - W.y0}" fill="#000"/><rect x="${MON.x0}" y="${MON.y0}" width="${MON.x1 - MON.x0}" height="${MON.y1 - MON.y0}" fill="#000"/></mask>
</defs>
<ellipse cx="${(W.x0 + W.x1) / 2}" cy="${(W.y0 + W.y1) / 2}" rx="110" ry="130" fill="url(#lit-office-window)" mask="url(#lit-office-noglass)"/>
<ellipse cx="${TREE.cx}" cy="410" rx="86" ry="120" fill="url(#lit-office-tree)"/>
<ellipse cx="${TREE.cx + 30}" cy="572" rx="130" ry="46" fill="url(#lit-office-warm)" opacity=".6"/>
${[...ceilLights, ...winPts, ...shelfPts.slice(1, -1).map(([x, y]) => [x, y - 7])].map(([x, y]) => `<circle cx="${x}" cy="${y + 8}" r="12" fill="url(#lit-office-bulb)"/>`).join('')}
${treeBulbs.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9" fill="url(#lit-office-bulb)"/>`).join('')}
<ellipse cx="${(MON.x0 + MON.x1) / 2}" cy="${(MON.y0 + MON.y1) / 2 + 10}" rx="66" ry="52" fill="url(#lit-office-screen)" mask="url(#lit-office-noglass)"/>
<circle cx="${S('hot-plate').r + 17}" cy="${COUNTER.top - 14}" r="10" fill="url(#lit-office-bulb)"/>
<g id="lit-lamp"><ellipse cx="${lamp.cx + 4}" cy="${DESK.top - 10}" rx="58" ry="40" fill="url(#lit-office-warm)"/><circle cx="${lamp.x + 22}" cy="${lamp.y + 16}" r="16" fill="url(#lit-office-bulb)"/></g>
</svg>
`;

// ---------- front layer: the office chair (in front of the desk), the printer on its cabinet, the bin's front ----------
const rr = (x, y, w, h, rx, fill, extra = '') => ({ kind: 'rr', x, y, w, h, rx, svg: `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"${extra}/>` });
const deco = (svg) => ({ kind: 'deco', svg });
const poly = (rects, svg) => ({ kind: 'poly', rects, svg });
const CH = { cx: 228, back: [196, 454, 64, 58], seatY: 516 };
const P = PRINT, pd = S('paper-drawer'), b0 = 296, b1 = P.x1 - 4; // printer body x b0 to b1 (on the cabinet, x P.x0 to P.x1 + 20)
const BEAN = { cx: 36, cy: 820 };
const FRONT = [
  { id: 'chair', shapes: [
    { ...rr(CH.back[0], CH.back[1], CH.back[2], CH.back[3], 14, C.orange), rest: true },
    deco(`<path d="${`M${CH.back[0] + CH.back[2] - 14} ${CH.back[1] + 4} Q${CH.back[0] + CH.back[2] - 3} ${CH.back[1] + 8} ${CH.back[0] + CH.back[2] - 2} ${CH.back[1] + 22} V${CH.back[1] + CH.back[3] - 12} Q${CH.back[0] + CH.back[2] - 3} ${CH.back[1] + CH.back[3] - 2} ${CH.back[0] + CH.back[2] - 14} ${CH.back[1] + CH.back[3] - 1} Q${CH.back[0] + CH.back[2] - 6} ${CH.back[1] + 30} ${CH.back[0] + CH.back[2] - 14} ${CH.back[1] + 4} Z`}" fill="${C.orangeDeep}" stroke="none"/>
<rect x="${CH.back[0]}" y="${CH.back[1]}" width="${CH.back[2]}" height="${CH.back[3]}" rx="14" fill="none"/>
<path d="M${CH.back[0] + 12} ${CH.back[1] + 14} Q${CH.cx} ${CH.back[1] + 8} ${CH.back[0] + CH.back[2] - 12} ${CH.back[1] + 14}" fill="none" stroke="${C.orangePale}" stroke-width="2.4"/>
<rect x="${CH.cx - 4}" y="${CH.back[1] + CH.back[3]}" width="8" height="8" fill="${C.grey}"/>`),
    // seat: its top face is the occluder chair-seat (itemsMayRest), the cushion front below it
    { ...rr(CH.cx - 40, CH.seatY - 4, 80, 14, 7, C.orangeLight), rest: true },
    rr(CH.cx - 38, CH.seatY + 8, 76, 12, 5, C.orange),
    rr(CH.cx - 5, CH.seatY + 20, 10, 40, 2, C.grey),
    deco(`<path d="M${CH.cx} ${CH.seatY + 58} L${CH.cx - 40} ${CH.seatY + 72} M${CH.cx} ${CH.seatY + 58} L${CH.cx + 40} ${CH.seatY + 72} M${CH.cx} ${CH.seatY + 58} L${CH.cx - 14} ${CH.seatY + 78} M${CH.cx} ${CH.seatY + 58} L${CH.cx + 14} ${CH.seatY + 78}" stroke="${C.ink}" stroke-width="7.5"/><path d="M${CH.cx} ${CH.seatY + 58} L${CH.cx - 40} ${CH.seatY + 72} M${CH.cx} ${CH.seatY + 58} L${CH.cx + 40} ${CH.seatY + 72} M${CH.cx} ${CH.seatY + 58} L${CH.cx - 14} ${CH.seatY + 78} M${CH.cx} ${CH.seatY + 58} L${CH.cx + 14} ${CH.seatY + 78}" stroke="${C.greyLight}" stroke-width="4"/>
${[[-40, 72], [40, 72], [-14, 78], [14, 78]].map(([dx, dy]) => `<circle cx="${CH.cx + dx}" cy="${CH.seatY + dy + 4}" r="4.4" fill="${C.grey}" stroke-width="1.75"/>`).join('')}`),
    poly([[CH.cx - 40, CH.seatY + 62, 80, 12]], ''),
  ] },
  { id: 'printer', shapes: [
    // printer body (white; review A1: no dark window, it must not read as a microwave): a white lid, an output slot with
    // a printed sheet sliding out onto a sloped output tray, a small control strip with a screen and buttons, and at the
    // bottom a pulled-out paper cassette (light floor, two paper guides, open top) where the ream goes
    rr(b0, 540, b1 - b0, P.top - 540, 6, C.lt2),
    deco(`<rect x="${b0 - 2}" y="535" width="${b1 - b0 + 4}" height="10" rx="4" fill="${C.lt1}"/>
<path d="M${b0 + 2} 541 H${b1 - 2}" stroke="${C.warm}" stroke-width="1.5"/>
<rect x="${b0 + 8}" y="548" width="50" height="4" rx="2" fill="${C.grey}" stroke-width="1.25"/>
<path d="M${b0 + 4} 560 H${b0 + 62} L${b0 + 66} 567 H${b0} Z" fill="${C.greyLight}" stroke-width="1.5"/>
<path d="M${b0 + 11} 550 H${b0 + 55} L${b0 + 59} 562 H${b0 + 7} Z" fill="${C.lt1}" stroke-width="1.5"/>
<path d="M${b0 + 15} 555 H${b0 + 38} M${b0 + 15} 558.6 H${b0 + 48}" stroke="${C.warmDeeper}" stroke-width="1.25"/>
<rect x="${b1 - 16}" y="547" width="13" height="22" rx="2.5" fill="${C.warm}" stroke-width="1.5"/>
<rect x="${b1 - 13.5}" y="550" width="8" height="6" rx="1" fill="${C.blueLight}" stroke-width="1.25"/>
<circle cx="${b1 - 12.6}" cy="563" r="2" fill="${C.orange}" stroke-width="1.25"/><circle cx="${b1 - 6.6}" cy="563" r="2" fill="${C.greyLight}" stroke-width="1.25"/>
<path d="M${pd.x - 4} ${pd.y + 1} H${pd.r + 4}" stroke="${C.grey}" stroke-width="3"/>
<path d="M${pd.x - 6} ${pd.y + 3} H${pd.r + 6} L${pd.r + 8} ${pd.b + 2} H${pd.x - 8} Z" fill="${C.lt1}" stroke-width="1.75"/>
<path d="M${pd.x - 3} ${pd.y + 6} H${pd.r + 3} L${pd.r + 4.6} ${pd.b + 1} H${pd.x - 4.6} Z" fill="${C.warmPale}" stroke-width="1.25"/>
<rect x="${pd.x + 1}" y="${pd.y + 8}" width="3" height="${pd.h - 9}" rx="1" fill="${C.greyLight}" stroke-width="1"/><rect x="${pd.r - 4}" y="${pd.y + 8}" width="3" height="${pd.h - 9}" rx="1" fill="${C.greyLight}" stroke-width="1"/>
<rect x="${pd.x - 10}" y="${pd.b + 1}" width="${pd.w + 20}" height="10" rx="3" fill="${C.lt1}" stroke-width="1.75"/>
<rect x="${pd.cx - 9}" y="${pd.b + 4.4}" width="18" height="3.4" rx="1.7" fill="${C.grey}" stroke-width="1"/>`),
    // the cabinet it stands on: warm grey with white doors
    { ...rr(P.x0, P.top - 6, P.x1 - P.x0 + 20, 14, 4, C.lt1), rest: false },
    rr(P.x0 + 4, P.top + 8, P.x1 - P.x0 + 12, 92, 4, C.warm),
    deco(`<rect x="${P.x0 + 12}" y="${P.top + 16}" width="44" height="76" rx="3" fill="${C.lt2}" stroke-width="1.75"/><rect x="${P.x0 + 62}" y="${P.top + 16}" width="44" height="76" rx="3" fill="${C.lt2}" stroke-width="1.75"/>
<rect x="${P.x0 + 48}" y="${P.top + 40}" width="4" height="16" rx="2" fill="${C.orange}" stroke-width="1.25"/><rect x="${P.x0 + 66}" y="${P.top + 40}" width="4" height="16" rx="2" fill="${C.orange}" stroke-width="1.25"/>`),
  ] },
  { id: 'bin', shapes: [
    poly([[BIN.x + 6, BIN.y + 6, BIN.w - 12, 58]], `<path d="M${BIN.x} ${BIN.y} A${BIN.w / 2} 10 0 0 0 ${BIN.x + BIN.w} ${BIN.y} L${BIN.x + BIN.w - 8} ${BIN.y + 66} Q${BIN.x + BIN.w / 2} ${BIN.y + 72} ${BIN.x + 8} ${BIN.y + 66} Z" fill="${C.greyLight}"/>
<g stroke="${C.grey}" stroke-width="1.75" fill="none"><path d="M${BIN.x + 3} ${BIN.y + 24} Q${BIN.x + BIN.w / 2} ${BIN.y + 34} ${BIN.x + BIN.w - 3} ${BIN.y + 24} M${BIN.x + 5} ${BIN.y + 44} Q${BIN.x + BIN.w / 2} ${BIN.y + 54} ${BIN.x + BIN.w - 5} ${BIN.y + 44}"/>
<path d="M${BIN.x + 14} ${BIN.y + 10} L${BIN.x + 18} ${BIN.y + 66} M${BIN.x + 27} ${BIN.y + 12} L${BIN.x + 29} ${BIN.y + 69} M${BIN.x + 38} ${BIN.y + 12} V${BIN.y + 70} M${BIN.x + 49} ${BIN.y + 12} L${BIN.x + 47} ${BIN.y + 69} M${BIN.x + 62} ${BIN.y + 10} L${BIN.x + 58} ${BIN.y + 66}"/></g>
<path d="M${BIN.x} ${BIN.y} A${BIN.w / 2} 10 0 0 0 ${BIN.x + BIN.w} ${BIN.y} L${BIN.x + BIN.w - 8} ${BIN.y + 66} Q${BIN.x + BIN.w / 2} ${BIN.y + 72} ${BIN.x + 8} ${BIN.y + 66} Z" fill="none"/>`),
    poly([[BIN.x + 4, BIN.y, BIN.w - 8, 10]], `<path d="M${BIN.x} ${BIN.y} A${BIN.w / 2} 10 0 0 0 ${BIN.x + BIN.w} ${BIN.y}" fill="none" stroke-width="8"/><path d="M${BIN.x} ${BIN.y} A${BIN.w / 2} 10 0 0 0 ${BIN.x + BIN.w} ${BIN.y}" fill="none" stroke="${C.lt2}" stroke-width="5"/>`),
  ] },
  // a beanbag with a knitted throw in the front left corner (review A3 / B3: a cosy, fixed floor piece with no item
  // motif; theme light orange, a cream throw with a pine and a red stripe and a fringe)
  { id: 'beanbag', shapes: [
    poly([[BEAN.cx - 52, BEAN.cy - 34, 106, 70], [BEAN.cx - 40, BEAN.cy - 46, 84, 12]], `<path d="M${BEAN.cx - 64} ${BEAN.cy + 40} Q${BEAN.cx - 70} ${BEAN.cy - 10} ${BEAN.cx - 40} ${BEAN.cy - 40} Q${BEAN.cx - 10} ${BEAN.cy - 58} ${BEAN.cx + 30} ${BEAN.cy - 44} Q${BEAN.cx + 66} ${BEAN.cy - 30} ${BEAN.cx + 64} ${BEAN.cy + 40} Z" fill="${C.orangeLight}"/>
<path d="M${BEAN.cx + 22} ${BEAN.cy - 40} Q${BEAN.cx + 62} ${BEAN.cy - 26} ${BEAN.cx + 62} ${BEAN.cy + 40} H${BEAN.cx + 30} Q${BEAN.cx + 50} ${BEAN.cy} ${BEAN.cx + 22} ${BEAN.cy - 40} Z" fill="${C.orange}" stroke="none"/>
<path d="M${BEAN.cx - 40} ${BEAN.cy - 22} Q${BEAN.cx - 10} ${BEAN.cy - 4} ${BEAN.cx + 30} ${BEAN.cy - 18}" fill="none" stroke="${C.orangeDeep}" stroke-width="2"/>
<path d="M${BEAN.cx - 46} ${BEAN.cy - 28} Q${BEAN.cx - 30} ${BEAN.cy - 44} ${BEAN.cx - 8} ${BEAN.cy - 46}" fill="none" stroke="${C.orangePale}" stroke-width="3"/>
<path d="M${BEAN.cx - 64} ${BEAN.cy + 40} Q${BEAN.cx - 70} ${BEAN.cy - 10} ${BEAN.cx - 40} ${BEAN.cy - 40} Q${BEAN.cx - 10} ${BEAN.cy - 58} ${BEAN.cx + 30} ${BEAN.cy - 44} Q${BEAN.cx + 66} ${BEAN.cy - 30} ${BEAN.cx + 64} ${BEAN.cy + 40}" fill="none"/>
<path d="M${BEAN.cx + 2} ${BEAN.cy - 30} Q${BEAN.cx + 30} ${BEAN.cy - 40} ${BEAN.cx + 50} ${BEAN.cy - 24} L${BEAN.cx + 46} ${BEAN.cy + 10} Q${BEAN.cx + 26} ${BEAN.cy + 2} ${BEAN.cx + 6} ${BEAN.cy + 8} Z" fill="${C.cream}"/>
<path d="M${BEAN.cx + 5} ${BEAN.cy - 2} Q${BEAN.cx + 26} ${BEAN.cy - 8} ${BEAN.cx + 47.4} ${BEAN.cy + 2}" fill="none" stroke="${C.pine}" stroke-width="3.4"/>
<path d="M${BEAN.cx + 4} ${BEAN.cy - 9} Q${BEAN.cx + 26} ${BEAN.cy - 15} ${BEAN.cx + 48} ${BEAN.cy - 5}" fill="none" stroke="${C.red}" stroke-width="2.4"/>
<path d="M${BEAN.cx + 2} ${BEAN.cy - 30} Q${BEAN.cx + 30} ${BEAN.cy - 40} ${BEAN.cx + 50} ${BEAN.cy - 24} L${BEAN.cx + 46} ${BEAN.cy + 10} Q${BEAN.cx + 26} ${BEAN.cy + 2} ${BEAN.cx + 6} ${BEAN.cy + 8} Z" fill="none"/>
<path d="${[0, 1, 2, 3, 4, 5, 6].map((i) => `M${BEAN.cx + 9 + i * 6} ${BEAN.cy + 7 - i * 0.2} v5`).join(' ')}" stroke="${C.ink}" stroke-width="1.5"/>`),
  ] },
];
cue('paper-drawer', pd.x - 4, pd.y - 2, pd.w + 8, pd.h + 12);
const occluderRects = (sh) => {
  if (sh.kind === 'poly') return sh.rects;
  if (sh.kind !== 'rr') return [];
  const k = Math.round(sh.rx * 0.3);
  return k ? [[sh.x + k, sh.y, sh.w - 2 * k, sh.h], [sh.x, sh.y + k, sh.w, sh.h - 2 * k]] : [[sh.x, sh.y, sh.w, sh.h]];
};
const frontSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 390 844" overflow="visible">
<title>Office front layer: chair, printer cabinet, bin front, beanbag</title>
<g stroke="${C.ink}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
${FRONT.map((o) => `<!-- ${o.id} -->\n` + o.shapes.map((sh) => sh.svg).join('\n')).join('\n')}
</g>
</svg>
`;
const geom = {
  _doc: 'Generated by design/scenes/office/gen-room.mjs. occluders: rects [x, y, w, h] of room-front.svg shapes (rounded corners left out). cues: bounding rects of the spot cues drawn in room.svg / room-front.svg; no start may cover one.',
  occluders: FRONT.flatMap((o) => {
    const rest = o.shapes.filter((sh) => sh.rest);
    return [{ id: o.id, rects: o.shapes.filter((sh) => !sh.rest).flatMap(occluderRects) },
      ...(rest.length ? [{ id: o.id + '-seat', itemsMayRest: true, rects: rest.flatMap(occluderRects) }] : [])];
  }),
  cues,
  bin: BIN,
};
writeFileSync(new URL('room-geom.json', OUT), JSON.stringify(geom, null, 1) + '\n');
writeFileSync(new URL('room.svg', OUT), roomSvg);
writeFileSync(new URL('room-lit.svg', OUT), litSvg);
writeFileSync(new URL('room-front.svg', OUT), frontSvg);
console.log('office room', roomSvg.length, 'lit', litSvg.length, 'front', frontSvg.length, 'cues', cues.length);
