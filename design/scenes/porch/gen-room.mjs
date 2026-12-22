// F13: generates the snowy porch's room art (design/scenes/porch/room.svg, room-lit.svg, room-front.svg) and
// room-geom.json (occluder rects of the front layer, cue rects). Edit this file, not the SVGs, then run
//   node design/scenes/porch/gen-room.mjs && node design/scenes/porch/gen-items.mjs && node design/scenes/porch/gen-targets.mjs && node design/tools/check-layout.mjs porch
// Same conventions as the other scenes: viewBox 0 0 390 844, room outline 2, flat fills, art bleeds past the viewBox,
// header zone (room y < 112) holds decor only. Original art (style guide section 1).
import { writeFileSync } from 'node:fs';
import { C, f, MITTEN, WELLY, ORN, tag, motif, SPOT, SNOWMAN, FIR, WALL_BOTTOM, DECK_EDGE, GROUND } from './art.mjs';

const OUT = new URL('./', import.meta.url);
const cues = [];
const cue = (id, x, y, w, h) => { cues.push({ id, rect: [f(x), f(y), f(w), f(h)] }); return ''; };
const S = (id) => { const [x, y, w, h] = SPOT[id]; return { x, y, w, h, cx: x + w / 2, cy: y + h / 2 }; };

const FASCIA = [96, 114]; // porch roof fascia (top, bottom); string lights and icicles hang below it
const room = [];
const add = (s) => room.push(s);

// ---------- sky (night turning to dawn in room-lit.svg), stars, a crescent moon ----------
add(`<rect x="-400" y="-400" width="1190" height="${FASCIA[0] + 400}" fill="${C.frostDeep}" stroke="none"/>
<rect x="-400" y="40" width="1190" height="${FASCIA[0] - 40}" fill="${C.frost}" stroke="none" opacity=".45"/>
<g fill="${C.white}" stroke="none">${[[24, 20], [70, 52], [118, 14], [150, 62], [212, 30], [246, 70], [336, 66], [372, 24], [-30, 60], [420, 50], [96, -20], [270, -10]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 ? 1.4 : 2}"/>`).join('')}</g>
<path d="M298 22 a16 16 0 1 0 18 22 a13 13 0 0 1 -18 -22 Z" fill="${C.snow}"/>`);

// ---------- porch roof: snow piled on top, cream fascia, a shadow under it ----------
const snowTop = (() => { const p = [`M-400 ${FASCIA[0] + 2}`, 'V70']; for (let x = -400; x < 790; x += 30) p.push(`Q${x + 15} ${x % 60 ? 62 : 58} ${x + 30} ${x % 90 ? 70 : 68}`); p.push(`V${FASCIA[0] + 2} Z`); return p.join(' '); })();
add(`<path d="${snowTop}" fill="${C.snow}"/>
<path d="M-400 84 Q-200 80 0 86 T400 84 T790 86" fill="none" stroke="${C.frostLight}" stroke-width="3"/>
<rect x="-400" y="${FASCIA[0]}" width="1190" height="${FASCIA[1] - FASCIA[0]}" fill="${C.cream}"/>
<path d="M-400 ${FASCIA[0] + 6} H790" stroke="${C.creamDeep}" stroke-width="2"/>`);

// ---------- house wall: clapboard siding ----------
add(`<rect x="-400" y="${FASCIA[1]}" width="1190" height="${WALL_BOTTOM - FASCIA[1]}" fill="${C.oat}" stroke="none"/>
<path d="${(() => { const d = []; for (let y = FASCIA[1] + 18; y < WALL_BOTTOM; y += 18) d.push(`M-400 ${y} H790`); return d.join(' '); })()}" stroke="${C.oatDeep}" stroke-width="3"/>
<path d="${(() => { const d = []; for (let y = FASCIA[1] + 18; y < WALL_BOTTOM; y += 18) d.push(`M-400 ${y + 2.5} H790`); return d.join(' '); })()}" stroke="${C.oatDeeper}" stroke-width="1" opacity=".55"/>
<path d="M-400 ${FASCIA[1]} H790" stroke="${C.oatDeeper}" stroke-width="4" opacity=".6"/>`);

// ---------- front door (berry) with a cream frame and a glowing fanlight; the wreath spot: nail + paler ring ----------
const D = { x: 152, y: 214, w: 86, trim: 8 };
const dcx = D.x + D.w / 2;
add(`<path d="M${D.x - D.trim} ${WALL_BOTTOM} V${D.y - 6} Q${D.x - D.trim} ${D.y - 52} ${dcx} ${D.y - 54} Q${D.x + D.w + D.trim} ${D.y - 52} ${D.x + D.w + D.trim} ${D.y - 6} V${WALL_BOTTOM} Z" fill="${C.cream}"/>
<path d="M${D.x} ${D.y - 6} Q${D.x} ${D.y - 44} ${dcx} ${D.y - 45} Q${D.x + D.w} ${D.y - 44} ${D.x + D.w} ${D.y - 6} Z" fill="${C.goldLight}"/>
<path d="M${dcx} ${D.y - 6} V${D.y - 44} M${dcx} ${D.y - 6} L${D.x + 14} ${D.y - 32} M${dcx} ${D.y - 6} L${D.x + D.w - 14} ${D.y - 32}" stroke="${C.cream}" stroke-width="3"/>
<path d="M${D.x} ${D.y - 6} Q${D.x} ${D.y - 44} ${dcx} ${D.y - 45} Q${D.x + D.w} ${D.y - 44} ${D.x + D.w} ${D.y - 6} Z" fill="none"/>
<rect x="${D.x}" y="${D.y}" width="${D.w}" height="${WALL_BOTTOM - D.y}" fill="${C.berry}"/>
<g fill="none" stroke="${C.berryDeep}" stroke-width="3"><rect x="${D.x + 10}" y="${D.y + 70}" width="${D.w / 2 - 15}" height="44" rx="3"/><rect x="${dcx + 5}" y="${D.y + 70}" width="${D.w / 2 - 15}" height="44" rx="3"/><rect x="${D.x + 10}" y="${D.y + 132}" width="${D.w / 2 - 15}" height="44" rx="3"/><rect x="${dcx + 5}" y="${D.y + 132}" width="${D.w / 2 - 15}" height="44" rx="3"/></g>
<rect x="${dcx - 15}" y="${D.y + 120}" width="30" height="6" rx="2" fill="${C.gold}" stroke-width="1.5"/>
<circle cx="${D.x + D.w - 11}" cy="${D.y + 106}" r="4" fill="${C.gold}" stroke-width="1.5"/>
<path d="M${D.x - D.trim} ${D.y - 6} H${D.x + D.w + D.trim}" stroke-width="2"/>`);
const WR = S('door-nail');
add(`${cue('door-ring', WR.x - 2, WR.y - 4, WR.w + 4, WR.h + 4)}<circle cx="${WR.cx}" cy="${WR.cy + 1}" r="15.5" fill="none" stroke="${C.berryLight}" stroke-width="12" opacity=".9"/>
<path d="M${WR.cx} ${WR.y + 2} V${WR.y + 7}" stroke-width="2.4"/><circle cx="${WR.cx} " cy="${WR.y + 2}" r="3.8" fill="${C.soot}" stroke="${C.cream}" stroke-width="2.4"/>`.replace(`cx="${WR.cx} "`, `cx="${WR.cx}"`));

// ---------- wall lamp left of the door (decor; glows in room-lit.svg, glass stays warm in both states). F13 review round 1:
// a round globe sconce on a curved bracket arm, so it shares no silhouette with the candle lantern item ----------
const GL = { cx: 124, cy: 266, r: 11 }; // the globe; it sits in a collar on a curved arm from a back plate on the wall
add(`<rect x="106" y="${GL.cy + 4}" width="9" height="24" rx="3" fill="${C.soot}"/>
<path d="M115 ${GL.cy + 20} Q${GL.cx} ${GL.cy + 22} ${GL.cx} ${GL.cy + 12}" fill="none" stroke="${C.ink}" stroke-width="5.4"/><path d="M115 ${GL.cy + 20} Q${GL.cx} ${GL.cy + 22} ${GL.cx} ${GL.cy + 12}" fill="none" stroke="${C.soot}" stroke-width="2.6"/>
<circle cx="${GL.cx}" cy="${GL.cy}" r="${GL.r}" fill="${C.goldLight}"/>
<path d="M${GL.cx + 3} ${GL.cy - GL.r + 1} A${GL.r - 1} ${GL.r - 1} 0 0 1 ${GL.cx} ${GL.cy + GL.r - 1} Q${GL.cx + 9} ${GL.cy + 1} ${GL.cx + 3} ${GL.cy - GL.r + 1} Z" fill="${C.gold}" stroke="none" opacity=".6"/>
<circle cx="${GL.cx - 1}" cy="${GL.cy + 1}" r="3.6" fill="${C.glowCore}" stroke="none"/>
<circle cx="${GL.cx - 4}" cy="${GL.cy - 4}" r="2" fill="${C.white}" stroke="none" opacity=".75"/>
<rect x="${GL.cx - 7}" y="${GL.cy + GL.r - 3}" width="14" height="6" rx="2" fill="${C.soot}"/>`);

// ---------- window (right): warm room inside with a little lit tree, cream frame, window box with greens ----------
const W = { x: 266, y: 152, w: 100, h: 92 };
add(`<rect x="${W.x - 8}" y="${W.y - 8}" width="${W.w + 16}" height="${W.h + 16}" rx="3" fill="${C.cream}"/>
<g clip-path="url(#room-porch-glass)" stroke="none">
  <rect x="${W.x}" y="${W.y}" width="${W.w}" height="${W.h}" fill="${C.goldLight}"/>
  <rect x="${W.x}" y="${W.y + W.h - 22}" width="${W.w}" height="22" fill="${C.gold}" opacity=".55"/>
  <path d="M${W.x} ${W.y} H${W.x + 18} Q${W.x + 10} ${W.y + 40} ${W.x + 18} ${W.y + W.h} H${W.x} Z M${W.x + W.w} ${W.y} H${W.x + W.w - 18} Q${W.x + W.w - 10} ${W.y + 40} ${W.x + W.w - 18} ${W.y + W.h} H${W.x + W.w} Z" fill="${C.berry}"/>
  <path d="M${W.x + 64} ${W.y + 22} L${W.x + 80} ${W.y + 52} H${W.x + 74} L${W.x + 86} ${W.y + 78} H${W.x + 42} L${W.x + 54} ${W.y + 52} H${W.x + 48} Z" fill="${C.pineDeep}"/>
  ${[[W.x + 60, W.y + 46], [W.x + 70, W.y + 40], [W.x + 56, W.y + 64], [W.x + 74, W.y + 62], [W.x + 64, W.y + 72]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.2" fill="${C.flame}"/>`).join('')}
  <path d="M${W.x + 64} ${W.y + 13} l2 4.4 4.6 .4 -3.5 3 1 4.6 -4.1 -2.4 -4.1 2.4 1 -4.6 -3.5 -3 4.6 -.4 Z" fill="${C.gold}"/>
</g>
<rect x="${W.x}" y="${W.y}" width="${W.w}" height="${W.h}" fill="none"/>
<path d="M${W.x + W.w / 2} ${W.y} V${W.y + W.h} M${W.x} ${W.y + W.h / 2} H${W.x + W.w}" stroke="${C.cream}" stroke-width="5"/>
<path d="M${W.x + W.w / 2 - 2.5} ${W.y} V${W.y + W.h} M${W.x + W.w / 2 + 2.5} ${W.y} V${W.y + W.h} M${W.x} ${W.y + W.h / 2 - 2.5} H${W.x + W.w} M${W.x} ${W.y + W.h / 2 + 2.5} H${W.x + W.w}" stroke-width="1.25"/>
<path d="M${W.x - 6} ${W.y - 8} Q${W.x + 20} ${W.y - 18} ${W.x + W.w / 2} ${W.y - 10} Q${W.x + W.w - 20} ${W.y - 18} ${W.x + W.w + 6} ${W.y - 8}" fill="${C.snow}"/>`);
const WB = { x: W.x - 10, y: W.y + W.h + 10, w: W.w + 20, h: 22 };
add(`${[...Array(9)].map((_, i) => { const x = WB.x + 8 + i * 13, t = WB.y - 10 - (i % 3) * 3; return `<path d="M${x} ${WB.y + 2} L${x - 5} ${t + 4} M${x} ${WB.y + 2} L${x + 1} ${t} M${x} ${WB.y + 2} L${x + 6} ${t + 5}" stroke="${C.pineDeep}" stroke-width="4"/>`; }).join('')}
${[[WB.x + 22, WB.y - 6], [WB.x + 27, WB.y - 3], [WB.x + 70, WB.y - 8], [WB.x + 75, WB.y - 4], [WB.x + 100, WB.y - 6]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6" fill="${C.berry}" stroke-width="1.25"/>`).join('')}
<rect x="${WB.x}" y="${WB.y}" width="${WB.w}" height="${WB.h}" rx="3" fill="${C.wood}"/>
<path d="M${WB.x + 2} ${WB.y + 6} H${WB.x + WB.w - 2}" stroke="${C.woodLight}" stroke-width="2"/>
<path d="M${WB.x - 2} ${WB.y + 1} Q${WB.x + 30} ${WB.y - 5} ${WB.x + 60} ${WB.y + 1} T${WB.x + WB.w + 2} ${WB.y + 1}" fill="none" stroke="${C.snow}" stroke-width="4"/>`);

// ---------- clothesline (left): line from the porch post to a screw-eye by the door (tied off with a knot, F13 review
// round 1: no open hook); three pegs, and from each peg hangs a pattern tag (20 x 21, centred on the mitten's hand, so
// the placed mitten covers it and the tag is well inside the snap radius) ----------
const PEGS = [['peg-heart', MITTEN.heart], ['peg-diamond', MITTEN.diamond], ['peg-star', MITTEN.star]];
const lineY = (x) => 166 + 8 * Math.sin((Math.PI * (x - 8)) / 138);
const EYE = [148, f(lineY(146))];
add(`<path d="M8 ${f(lineY(8))} ${[...Array(24)].map((_, i) => { const x = 8 + (i + 1) * 5.75; return `L${f(x)} ${f(lineY(x))}`; }).join(' ')}" fill="none" stroke="${C.woodDeep}" stroke-width="2"/>
<path d="M${EYE[0] + 3} ${EYE[1]} H${EYE[0] + 8}" stroke-width="2.4"/><circle cx="${EYE[0]}" cy="${EYE[1]}" r="3" fill="none" stroke-width="2.4"/>
<circle cx="${EYE[0] - 4.5}" cy="${EYE[1] + 0.5}" r="2.6" fill="${C.woodDeep}" stroke-width="1.25"/><path d="M${EYE[0] - 5} ${EYE[1] + 3} q-1 4 1 7" fill="none" stroke="${C.woodDeep}" stroke-width="2"/>
${PEGS.map(([id, p]) => { const s = S(id), y = lineY(s.cx), tx = s.cx + 2.5, ty = s.y + 15; cue('tag-' + id.slice(4), tx - 10, ty - 10.5, 20, 21); return `<path d="M${s.cx} ${f(s.y)} V${ty - 10.5}" stroke="${C.woodDeep}" stroke-width="1.5"/>${tag(tx, ty, p, { w: 20, h: 21 })}<rect x="${s.cx - 3.5}" y="${f(y - 6)}" width="7" height="${f(s.y - y + 8)}" rx="2" fill="${C.woodLight}" stroke-width="1.5"/><path d="M${s.cx} ${f(y - 3)} V${f(s.y)}" stroke="${C.wood}" stroke-width="1.25"/>`; }).join('\n')}`);

// ---------- snow shovel spot (left wall): a big hook and a paler patch in the shovel's shape ----------
const SH = S('shovel-hook');
add(`${cue('shovel-patch', SH.x, SH.y - 6, SH.w, SH.h + 6)}<path d="M${SH.cx - 4} ${SH.y + 8} H${SH.cx + 4} V${SH.y + 82} H${SH.cx - 4} Z M${SH.x + 3} ${SH.y + 80} H${SH.x + SH.w - 3} V${SH.y + SH.h - 6} Q${SH.cx} ${SH.y + SH.h + 2} ${SH.x + 3} ${SH.y + SH.h - 6} Z" fill="${C.cream}" stroke="none" opacity=".85"/>
<path d="M${SH.cx} ${SH.y - 4} V${SH.y + 6} Q${SH.cx} ${SH.y + 12} ${SH.cx + 6} ${SH.y + 12} Q${SH.cx + 10} ${SH.y + 12} ${SH.cx + 10} ${SH.y + 7}" fill="none" stroke="${C.ink}" stroke-width="5.4"/><path d="M${SH.cx} ${SH.y - 4} V${SH.y + 6} Q${SH.cx} ${SH.y + 12} ${SH.cx + 6} ${SH.y + 12} Q${SH.cx + 10} ${SH.y + 12} ${SH.cx + 10} ${SH.y + 7}" fill="none" stroke="${C.soot}" stroke-width="2.6"/>
<circle cx="${SH.cx}" cy="${SH.y - 5}" r="3" fill="${C.soot}" stroke-width="1.5"/>`);

// ---------- bird feeder spot: bracket on the right porch post, an empty hook, a robin waiting on the bracket ----------
const FD = S('feeder-hook');
add(`<path d="M${FD.cx - 8} ${FD.y - 12} H392" stroke="${C.ink}" stroke-width="8"/><path d="M${FD.cx - 8} ${FD.y - 12} H392" stroke="${C.woodDark}" stroke-width="4.5"/>
<path d="M372 ${FD.y - 12} L388 ${FD.y + 6}" stroke="${C.ink}" stroke-width="6"/><path d="M372 ${FD.y - 12} L388 ${FD.y + 6}" stroke="${C.woodDark}" stroke-width="3"/>
${cue('feeder-hook', FD.cx - 9, FD.y - 18, 18, 20)}<path d="M${FD.cx} ${FD.y - 9} V${FD.y - 2} a3.4 3.4 0 1 0 3.4 3.4" fill="none" stroke="${C.ink}" stroke-width="5"/><path d="M${FD.cx} ${FD.y - 9} V${FD.y - 2} a3.4 3.4 0 1 0 3.4 3.4" fill="none" stroke="${C.gold}" stroke-width="2.4"/>
<g transform="translate(366 ${FD.y - 16})"><path d="M-8 0 Q-9 -10 0 -11 Q5 -11 7 -7 L11 -6 L7 -4 Q8 1 3 1 Z" fill="${C.woodDeep}" stroke-width="1.5"/><path d="M-6 -1 Q-5 -7 1 -6 Q4 -3 2 0 Z" fill="${C.ember}" stroke="none"/><path d="M-8 -2 L-14 -6" stroke-width="2.4"/><circle cx="3" cy="-8" r="1" fill="${C.ink}" stroke="none"/></g>
<path d="M${FD.cx + 14} ${FD.y - 16} l1.5 -1 M${FD.cx + 20} ${FD.y - 16} l1 -1.5" stroke="${C.oatDeeper}" stroke-width="1.75"/>`);

// ---------- bench under the window: back rails and seat (front apron and legs are in room-front.svg) ----------
const BN = { x: 250, w: 130, seat: 372, top: 318, feet: 416 };
const CU = S('bench-ties');
add(`<rect x="${BN.x + 6}" y="${BN.top}" width="9" height="${BN.seat - BN.top}" rx="2" fill="${C.wood}"/><rect x="${BN.x + BN.w - 15}" y="${BN.top}" width="9" height="${BN.seat - BN.top}" rx="2" fill="${C.wood}"/>
<rect x="${BN.x + 2}" y="${BN.top + 6}" width="${BN.w - 4}" height="11" rx="3" fill="${C.woodLight}"/>
<rect x="${BN.x + 2}" y="${BN.top + 26}" width="${BN.w - 4}" height="10" rx="3" fill="${C.woodLight}"/>
<rect x="${BN.x}" y="${BN.seat}" width="${BN.w}" height="9" rx="3" fill="${C.woodLight}"/>
<path d="M${BN.x + 2} ${BN.seat} Q${BN.x + 70} ${BN.seat - 4} ${BN.x + BN.w - 2} ${BN.seat}" fill="none" stroke="${C.snow}" stroke-width="3" opacity="0"/>
${cue('bench-ties', CU.x - 2, BN.top + 22, CU.w + 4, 22)}${[CU.x + 7, CU.x + CU.w - 7].map((x) => `<path d="M${x} ${BN.top + 31} l-7 -5 v10 z M${x} ${BN.top + 31} l7 -5 v10 z" fill="${C.berry}" stroke-width="2"/><path d="M${x - 1} ${BN.top + 33} l-3 8 M${x + 1} ${BN.top + 33} l3 8" stroke="${C.berryDeep}" stroke-width="2.5"/><circle cx="${x}" cy="${BN.top + 31}" r="2.6" fill="${C.berryDeep}" stroke-width="1.5"/>`).join('')}
<path d="M${CU.x + 2} ${BN.seat + 1} H${CU.x + CU.w - 2}" stroke="${C.cream}" stroke-width="3" opacity=".9"/>`);

// ---------- porch deck, boot tray with three compartments and a pattern tag above each, doormat ----------
add(`<rect x="-400" y="${WALL_BOTTOM - 4}" width="1190" height="6" fill="${C.cream}"/>
<rect x="-400" y="${WALL_BOTTOM + 2}" width="1190" height="${DECK_EDGE - WALL_BOTTOM - 2}" fill="${C.woodLight}" stroke="none"/>
<path d="${[WALL_BOTTOM + 16, WALL_BOTTOM + 32, WALL_BOTTOM + 50].map((y) => `M-400 ${y} H790`).join(' ')}" stroke="${C.wood}" stroke-width="2"/>
<path d="${[[WALL_BOTTOM + 16, WALL_BOTTOM + 32, 40], [WALL_BOTTOM + 32, WALL_BOTTOM + 50, 70], [WALL_BOTTOM + 50, DECK_EDGE, 20]].map(([a, b, o]) => { const d = []; for (let x = -390 + o; x < 790; x += 110) d.push(`M${x} ${a} V${b}`); return d.join(' '); }).join(' ')}" stroke="${C.wood}" stroke-width="2"/>`);
// F13 review round 1: the pattern tags sit on the tray's front lip, under each compartment (tag centre 17 to 25 from the
// spot centre, inside the snap radius); the placed boots cover their top half.
const TRAY = { x: 2, y: WALL_BOTTOM + 24, w: 144, h: 22 };
const BOOTS = [['tray-big', WELLY.big], ['tray-mid', WELLY.mid], ['tray-small', WELLY.small]];
const TAG_Y = TRAY.y + 12;
add(`<path d="M${TRAY.x + 4} ${TRAY.y} H${TRAY.x + TRAY.w - 4} L${TRAY.x + TRAY.w} ${TRAY.y + TRAY.h} H${TRAY.x} Z" fill="${C.soot}"/>
<path d="M${TRAY.x + 6} ${TRAY.y + 3} H${TRAY.x + TRAY.w - 6}" stroke="${C.woodDark}" stroke-width="2"/>
<path d="M51 ${TRAY.y + 1} V${TRAY.y + TRAY.h - 1} M99 ${TRAY.y + 1} V${TRAY.y + TRAY.h - 1}" stroke="${C.ink}" stroke-width="4"/>
${BOOTS.map(([id, p]) => { const s = S(id); cue('tag-' + id, s.cx - 12, TAG_Y - 10, 24, 20); return tag(s.cx, TAG_Y, p, { w: 24, h: 20 }); }).join('\n')}`);
const MAT = { x: 148, y: DECK_EDGE - 22, w: 94, h: 18 };
add(`<rect x="${MAT.x}" y="${MAT.y}" width="${MAT.w}" height="${MAT.h}" rx="3" fill="${C.oatDeeper}"/>
<rect x="${MAT.x + 5}" y="${MAT.y + 4}" width="${MAT.w - 10}" height="${MAT.h - 8}" rx="2" fill="none" stroke="${C.berry}" stroke-width="2.5"/>
<path d="M${MAT.x + 16} ${MAT.y + 9} H${MAT.x + MAT.w - 16}" stroke="${C.pine}" stroke-width="2" stroke-dasharray="4 5"/>`);

// ---------- deck edge, lattice skirting, snowbank ----------
add(`<rect x="-400" y="${DECK_EDGE}" width="1190" height="12" fill="${C.wood}"/>
<rect x="-400" y="${DECK_EDGE + 12}" width="1190" height="46" fill="${C.woodDark}"/>
<path d="${(() => { const d = []; for (let x = -400; x < 790; x += 16) d.push(`M${x} ${DECK_EDGE + 12} l23 46 M${x + 23} ${DECK_EDGE + 12} l-23 46`); return d.join(' '); })()}" stroke="${C.woodLight}" stroke-width="3"/>
<path d="M-400 ${DECK_EDGE} Q-200 ${DECK_EDGE - 7} 0 ${DECK_EDGE - 3} Q60 ${DECK_EDGE - 8} 120 ${DECK_EDGE - 3} L130 ${DECK_EDGE + 4} Q60 ${DECK_EDGE + 9} 0 ${DECK_EDGE + 5} Q-200 ${DECK_EDGE + 8} -400 ${DECK_EDGE + 5} Z M260 ${DECK_EDGE + 4} Q320 ${DECK_EDGE - 8} 380 ${DECK_EDGE - 3} Q590 ${DECK_EDGE - 6} 790 ${DECK_EDGE} V${DECK_EDGE + 5} Q590 ${DECK_EDGE + 8} 380 ${DECK_EDGE + 6} Q320 ${DECK_EDGE + 9} 260 ${DECK_EDGE + 4} Z" fill="${C.snow}"/>`);

// ---------- garden: snow ground, drifts against the skirting, a cleared stone path from the steps ----------
const G0 = DECK_EDGE + 48;
add(`<path d="M-400 ${G0 + 4} Q-200 ${G0 - 6} 0 ${G0 - 4} Q60 ${G0 - 14} 120 ${G0 - 2} L270 ${G0 - 2} Q330 ${G0 - 16} 390 ${G0 - 6} Q590 ${G0} 790 ${G0 - 4} V1300 H-400 Z" fill="${C.snow}"/>
<path d="M-40 ${G0 + 18} Q40 ${G0 + 8} 110 ${G0 + 20} M282 ${G0 + 14} Q340 ${G0 + 4} 410 ${G0 + 16}" fill="none" stroke="${C.frostLight}" stroke-width="3"/>
<path d="M-400 690 Q-100 680 0 694 Q60 702 110 696 M-40 760 Q40 752 120 764 M250 716 Q300 708 400 718 M-400 830 Q-100 820 0 834" fill="none" stroke="${C.frostLight}" stroke-width="3" opacity=".8"/>`);
// footprints in the snow: someone walked from the gate (bottom left) up to the path (decor, flat, no outline)
const FOOT = [];
for (let i = 0; i < 9; i++) {
  const t = i / 8, x = 18 + 118 * t + 10 * Math.sin(t * 3), y = 838 - 196 * t, a = -38 + 20 * t, side = i % 2 ? 1 : -1;
  const ox = side * 5 * Math.cos((a * Math.PI) / 180), oy = side * 5 * Math.sin((a * Math.PI) / 180);
  FOOT.push(`<ellipse cx="${f(x + ox)}" cy="${f(y + oy)}" rx="3.6" ry="5.4" transform="rotate(${f(a)} ${f(x + ox)} ${f(y + oy)})"/>`);
}
add(`<g fill="${C.frostLight}" stroke="none" opacity=".9">${FOOT.join('')}</g>`);
const path = [];
for (let r = 0; r < 9; r++) {
  const y = GROUND + 6 + r * 30, k = r * 3.4, x0 = 144 - k, x1 = 246 + k, mid = (x0 + x1) / 2 + (r % 2 ? 10 : -10);
  path.push(`<rect x="${f(x0 + 2)}" y="${y}" width="${f(mid - x0 - 6)}" height="24" rx="7" fill="${C.stone}"/><rect x="${f(mid + 2)}" y="${y}" width="${f(x1 - mid - 6)}" height="24" rx="7" fill="${C.stone}"/>`);
  path.push(`<path d="M${f(x0 + 8)} ${y + 20} H${f(mid - 8)} M${f(mid + 8)} ${y + 20} H${f(x1 - 8)}" stroke="${C.stoneDeep}" stroke-width="2.5" opacity=".9"/>`);
}
add(`<path d="M138 ${GROUND + 2} L252 ${GROUND + 2} L290 900 L100 900 Z" fill="${C.frostLight}" stroke="none" opacity=".6"/>
${path.join('\n')}`);

// ---------- steps (three, snowy treads) and two newel posts; the lantern spot: a brass plate with a candle ring on the right cap ----------
const steps = [[150, 240, DECK_EDGE + 6, DECK_EDGE + 28], [146, 244, DECK_EDGE + 34, DECK_EDGE + 56], [142, 248, DECK_EDGE + 62, GROUND]];
add(steps.map(([x0, x1, y0, y1], i) => `<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" fill="${C.woodDeep}"/><rect x="${x0 - 2}" y="${y1}" width="${x1 - x0 + 4}" height="${i < 2 ? 6 : 6}" rx="2" fill="${C.woodLight}"/><path d="M${x0 + 4} ${y1 + 1} Q${(x0 + x1) / 2} ${y1 - 4} ${x1 - 4} ${y1 + 1}" fill="none" stroke="${C.snow}" stroke-width="3.5"/>`).join('\n'));
const LT = S('post-cap');
const post = (cx, right) => `<rect x="${cx - 9}" y="${LT.y + LT.h + 8}" width="18" height="${GROUND + 32 - LT.y - LT.h - 8}" fill="${C.cream}"/>
<path d="M${cx + 4} ${LT.y + LT.h + 9} V${GROUND + 31}" stroke="${C.creamDeep}" stroke-width="4"/><rect x="${cx - 9}" y="${LT.y + LT.h + 8}" width="18" height="${GROUND + 32 - LT.y - LT.h - 8}" fill="none"/>
<rect x="${cx - 13}" y="${LT.y + LT.h}" width="26" height="9" rx="2.5" fill="${C.cream}"/>
${right ? '' : `<path d="M${cx - 13} ${LT.y + LT.h + 2} Q${cx - 6} ${LT.y + LT.h - 6} ${cx} ${LT.y + LT.h - 3} Q${cx + 8} ${LT.y + LT.h - 7} ${cx + 13} ${LT.y + LT.h + 2} Z" fill="${C.snow}" stroke-width="1.75"/>`}
`;
add(post(132, false) + post(LT.cx, true));
add(`${cue('post-plate', LT.x - 1, LT.y + LT.h - 6, LT.w + 2, 12)}<rect x="${LT.x + 2}" y="${LT.y + LT.h - 4}" width="${LT.w - 4}" height="5" rx="2" fill="${C.gold}" stroke-width="2.4"/>
<ellipse cx="${LT.cx}" cy="${LT.y + LT.h - 4}" rx="7" ry="2.4" fill="${C.goldDeep}" stroke-width="1.5"/>`);
// sled spot: an empty rope loop on the right post and two runner grooves in the snow where the sled stood
const SL = S('post-sled');
add(`${cue('sled-loop', LT.cx + 6, SL.y + 8, 16, 18)}<path d="M${LT.cx + 9} ${SL.y + 12} q9 2 9 8 q0 6 -7 5" fill="none" stroke="${C.ink}" stroke-width="5"/><path d="M${LT.cx + 9} ${SL.y + 12} q9 2 9 8 q0 6 -7 5" fill="none" stroke="${C.berry}" stroke-width="2.6"/>
<rect x="${LT.cx + 6}" y="${SL.y + 9}" width="5" height="7" rx="1.5" fill="${C.woodDark}" stroke-width="1.25"/>
${cue('sled-mark', SL.x + 2, SL.y + SL.h - 18, SL.w - 4, 18)}<g fill="${C.frostLight}" stroke="${C.frost}" stroke-width="1.5">${[SL.x + 6, SL.x + SL.w - 6].map((x) => `<rect x="${x - 2.5}" y="${SL.y + SL.h - 16}" width="5" height="16" rx="2.5"/>`).join('')}</g>`);
// F13 review round 1: two solid pale runner grooves inside the spot box where the sled stood (no dashed outline: the
// dashed line is the snowman's cue language only)

// ---------- the little fir (the planter is in room-front.svg): three tiers, gold lights, a star; ornament hooks with tags ----------
const FIR_LIGHTS = [[-14, 24], [12, 30], [-32, 72], [2, 66], [34, 76], [-20, 116], [22, 114], [44, 120], [-46, 122]].map(([dx, dy]) => [FIR.cx + dx, FIR.top + dy]);
const tier = (top, bot, hw, topHw) => `<path d="M${FIR.cx - topHw} ${top} L${FIR.cx - hw} ${bot} Q${FIR.cx} ${bot + 8} ${FIR.cx + hw} ${bot} L${FIR.cx + topHw} ${top} Q${FIR.cx} ${top - 6} ${FIR.cx - topHw} ${top} Z" fill="${C.pine}"/><path d="M${FIR.cx + hw * 0.45} ${bot + 2.5} Q${FIR.cx + hw * 0.8} ${bot} ${FIR.cx + hw - 1} ${bot - 1} L${FIR.cx + topHw * 0.5} ${top + 4} Z" fill="${C.pineDeep}" stroke="none"/><path d="M${FIR.cx - hw + 4} ${bot - 2} Q${FIR.cx - hw * 0.4} ${bot - 6} ${FIR.cx - hw * 0.1} ${bot + 1} M${FIR.cx + hw * 0.1} ${bot + 1} Q${FIR.cx + hw * 0.5} ${bot - 6} ${FIR.cx + hw - 4} ${bot - 2}" fill="none" stroke="${C.snow}" stroke-width="3"/>`;
add(`<rect x="${FIR.cx - 6}" y="${FIR.bottom - 22}" width="12" height="30" fill="${C.woodDeep}"/>
${tier(FIR.bottom - 54, FIR.bottom, 58, 18)}
${tier(FIR.bottom - 96, FIR.bottom - 46, 44, 12)}
${tier(FIR.top + 4, 564, 28, 2)}
${FIR_LIGHTS.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6" fill="${C.goldLight}" stroke-width="1.25"/>`).join('')}
<path d="M${FIR.cx} ${FIR.top - 14} l3.6 7.4 8 1 -5.8 5.4 1.6 8 -7.4 -4.2 -7.4 4.2 1.6 -8 -5.8 -5.4 8 -1 Z" fill="${C.gold}" stroke-width="1.75"/>`);
const ORNS = [['fir-flake', ORN.flake], ['fir-stripes', ORN.stripes], ['fir-dots', ORN.dots]];
add(ORNS.map(([id, p]) => { const s = S(id); const tx = s.cx, ty = s.y - 14.5; cue('tag-' + id, tx - 11, ty - 10, 22, 20); return `<path d="M${s.cx} ${s.y - 4} V${s.y + 1} a2.4 2.4 0 1 0 2.4 2.4" fill="none" stroke="${C.ink}" stroke-width="4.8"/><path d="M${s.cx} ${s.y - 4} V${s.y + 1} a2.4 2.4 0 1 0 2.4 2.4" fill="none" stroke="${C.gold}" stroke-width="2.4"/>${tag(tx, ty, p, { w: 22, h: 20, s: 1.25 })}`; }).join('\n'));

// ---------- snowman (in room.svg, so ghosts and hint rings on its spots stay visible): bare head with a pale hat ring,
// a nose hole, a bare neck line, three dimples down the front; a snowdrift in front of its base is in room-front.svg ----------
const SM = SNOWMAN;
add(`<path d="M${SM.cx - 26} ${SM.body[0] - 6} L${SM.cx - 52} ${SM.body[0] - 28} M${SM.cx - 44} ${SM.body[0] - 21} l-4 -10 M${SM.cx + 26} ${SM.body[0] - 6} L${SM.cx + 52} ${SM.body[0] - 26} M${SM.cx + 44} ${SM.body[0] - 20} l6 -8" stroke="${C.ink}" stroke-width="6"/><path d="M${SM.cx - 26} ${SM.body[0] - 6} L${SM.cx - 52} ${SM.body[0] - 28} M${SM.cx - 44} ${SM.body[0] - 21} l-4 -10 M${SM.cx + 26} ${SM.body[0] - 6} L${SM.cx + 52} ${SM.body[0] - 26} M${SM.cx + 44} ${SM.body[0] - 20} l6 -8" stroke="${C.woodDeep}" stroke-width="3"/>
    <circle cx="${SM.cx}" cy="${SM.base[0]}" r="${SM.base[1]}" fill="${C.snow}"/>
    <circle cx="${SM.cx}" cy="${SM.body[0]}" r="${SM.body[1]}" fill="${C.snow}"/>
    <circle cx="${SM.cx}" cy="${SM.head[0]}" r="${SM.head[1]}" fill="${C.snow}"/>
    <path d="M${SM.cx + 14} ${SM.base[0] - 30} A${SM.base[1]} ${SM.base[1]} 0 0 1 ${SM.cx + 8} ${SM.base[0] + SM.base[1] - 1} Q${SM.cx + 34} ${SM.base[0] + 12} ${SM.cx + 14} ${SM.base[0] - 30} Z M${SM.cx + 12} ${SM.body[0] - 24} A${SM.body[1]} ${SM.body[1]} 0 0 1 ${SM.cx + 8} ${SM.body[0] + SM.body[1] - 1} Q${SM.cx + 26} ${SM.body[0] + 8} ${SM.cx + 12} ${SM.body[0] - 24} Z M${SM.cx + 10} ${SM.head[0] - 18} A${SM.head[1]} ${SM.head[1]} 0 0 1 ${SM.cx + 6} ${SM.head[0] + SM.head[1] - 1} Q${SM.cx + 20} ${SM.head[0] + 6} ${SM.cx + 10} ${SM.head[0] - 18} Z" fill="${C.frostLight}" stroke="none"/>
<circle cx="${SM.cx}" cy="${SM.base[0]}" r="${SM.base[1]}" fill="none"/><circle cx="${SM.cx}" cy="${SM.body[0]}" r="${SM.body[1]}" fill="none"/><circle cx="${SM.cx}" cy="${SM.head[0]}" r="${SM.head[1]}" fill="none"/>
<circle cx="${SM.cx - 8}" cy="${SM.head[0] - 6}" r="2.8" fill="${C.soot}" stroke="none"/><circle cx="${SM.cx + 8}" cy="${SM.head[0] - 6}" r="2.8" fill="${C.soot}" stroke="none"/>
<path d="M${SM.cx - 9} ${SM.head[0] + 10} Q${SM.cx} ${SM.head[0] + 15} ${SM.cx + 9} ${SM.head[0] + 10}" fill="none" stroke="${C.soot}" stroke-width="2.5" stroke-dasharray="0.1 4.4"/>
<circle cx="${SM.cx + 1}" cy="${SM.head[0] + 2}" r="3.2" fill="${C.frostDeep}" stroke-width="1.5"/>
<path d="M${SM.cx - 12} ${SM.head[0] - 15} Q${SM.cx} ${SM.head[0] - 23} ${SM.cx + 12} ${SM.head[0] - 15}" fill="none" stroke="${C.frostDeep}" stroke-width="2.4" stroke-dasharray="3 3"/>
<path d="M${SM.cx - 20} ${SM.body[0] - 20} Q${SM.cx} ${SM.body[0] - 12} ${SM.cx + 20} ${SM.body[0] - 20}" fill="none" stroke="${C.frostDeep}" stroke-width="2.4" stroke-dasharray="3 3"/>
${SM.dimples.map((y) => `<ellipse cx="${SM.cx}" cy="${y}" rx="4.6" ry="3.8" fill="${C.frostLight}" stroke="${C.frostDeep}" stroke-width="2.4"/>`).join('')}`);

// ---------- wicker basket for the decoys (back half: the dark inside and the back rim) ----------
const BK = { x: 296, y: 776, w: 84 };
add(`<path d="M${BK.x} ${BK.y + 2} Q${BK.x} ${BK.y - 14} ${BK.x + BK.w / 2} ${BK.y - 16} Q${BK.x + BK.w} ${BK.y - 14} ${BK.x + BK.w} ${BK.y + 2} Z" fill="${C.woodDark}"/>
<path d="M${BK.x} ${BK.y} Q${BK.x} ${BK.y - 14} ${BK.x + BK.w / 2} ${BK.y - 16} Q${BK.x + BK.w} ${BK.y - 14} ${BK.x + BK.w} ${BK.y}" fill="none" stroke-width="7"/><path d="M${BK.x} ${BK.y} Q${BK.x} ${BK.y - 14} ${BK.x + BK.w / 2} ${BK.y - 16} Q${BK.x + BK.w} ${BK.y - 14} ${BK.x + BK.w} ${BK.y}" fill="none" stroke="${C.goldDeep}" stroke-width="4"/>`);

// ---------- porch posts (decor) with a pine garland wound round them, string lights and icicles under the fascia ----------
const postL = (x) => `<rect x="${x}" y="${FASCIA[1]}" width="22" height="${DECK_EDGE - FASCIA[1]}" fill="${C.cream}"/><path d="M${x + 15} ${FASCIA[1] + 1} V${DECK_EDGE - 1}" stroke="${C.creamDeep}" stroke-width="5"/><rect x="${x}" y="${FASCIA[1]}" width="22" height="${DECK_EDGE - FASCIA[1]}" fill="none"/>
${[...Array(7)].map((_, i) => { const y = FASCIA[1] + 20 + i * 54; return `<path d="M${x - 3} ${y} Q${x + 11} ${y + 12} ${x + 25} ${y + 22}" fill="none" stroke="${C.pineDeep}" stroke-width="7"/><path d="M${x - 3} ${y} Q${x + 11} ${y + 12} ${x + 25} ${y + 22}" fill="none" stroke="${C.pine}" stroke-width="3" stroke-dasharray="3 4"/>`; }).join('')}`;
add(postL(-14) + postL(382));
const BULBS = [];
for (let x = -10; x <= 400; x += 32) BULBS.push([x, FASCIA[1] + 10 + ((x + 10) % 64 ? 4 : 0)]);
add(`<path d="${BULBS.map(([x, y], i) => (i ? `Q${x - 16} ${y + 10} ${x} ${y}` : `M${x} ${y}`)).join(' ')}" fill="none" stroke="${C.pineDeep}" stroke-width="2"/>
${BULBS.map(([x], i) => { const ix = x + 16, L = [14, 22, 10, 18, 26, 12][i % 6], w = 3.2; return `<path d="M${ix - w} ${FASCIA[1] + 1} Q${ix - w * 0.6} ${FASCIA[1] + L * 0.6} ${ix - 0.6} ${FASCIA[1] + L} Q${ix} ${FASCIA[1] + L + 2.4} ${ix + 0.6} ${FASCIA[1] + L} Q${ix + w * 0.5} ${FASCIA[1] + L * 0.5} ${ix + w} ${FASCIA[1] + 1} Z" fill="${C.frostLight}" stroke-width="1.5"/><path d="M${ix - 1.2} ${FASCIA[1] + 3} V${FASCIA[1] + L * 0.55}" stroke="${C.white}" stroke-width="1.25" opacity=".8"/>`; }).join('')}
${BULBS.map(([x, y]) => `<rect x="${x - 2.5}" y="${y}" width="5" height="4" rx="1" fill="${C.pineDeep}" stroke-width="1.25"/><ellipse cx="${x}" cy="${y + 8.5}" rx="3.6" ry="5" fill="${C.goldLight}" stroke-width="1.5"/>`).join('')}`);

const roomSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 390 844" overflow="visible">
<title>Snowy front porch on christmas eve</title>
<defs>
  <clipPath id="room-porch-glass"><rect x="${W.x}" y="${W.y}" width="${W.w}" height="${W.h}"/></clipPath>
</defs>
<g stroke="${C.ink}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
${room.join('\n')}
</g>
</svg>
`;

// ---------- lit layer: dawn over the sky, halos around the window, fanlight and lamp (glass stays saturated), bulbs, fir lights, lantern ----------
const litSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 390 844" overflow="visible">
<title>Porch lights and dawn (glow layer)</title>
<defs>
  <radialGradient id="lit-porch-warm"><stop offset="0" stop-color="${C.flame}" stop-opacity=".75"/><stop offset="1" stop-color="${C.flame}" stop-opacity="0"/></radialGradient>
  <radialGradient id="lit-porch-bulb"><stop offset="0" stop-color="${C.glow}" stop-opacity=".95"/><stop offset="1" stop-color="${C.glow}" stop-opacity="0"/></radialGradient>
  <radialGradient id="lit-porch-halo"><stop offset="0" stop-color="${C.glow}" stop-opacity=".9"/><stop offset=".5" stop-color="${C.flame}" stop-opacity=".28"/><stop offset="1" stop-color="${C.flame}" stop-opacity="0"/></radialGradient>
  <linearGradient id="lit-porch-dawn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.frost}"/><stop offset=".45" stop-color="${C.frostLight}"/><stop offset=".75" stop-color="${C.dawn}"/><stop offset="1" stop-color="${C.goldLight}"/></linearGradient>
  <mask id="lit-porch-noglass"><rect x="-400" y="-400" width="1190" height="1644" fill="#fff"/><rect x="${W.x - 8}" y="${W.y - 8}" width="${W.w + 16}" height="${W.h + 16}" fill="#000"/><path d="M${D.x - D.trim} ${D.y - 6} Q${D.x - D.trim} ${D.y - 52} ${dcx} ${D.y - 54} Q${D.x + D.w + D.trim} ${D.y - 52} ${D.x + D.w + D.trim} ${D.y - 6} Z" fill="#000"/><circle cx="${GL.cx}" cy="${GL.cy}" r="${GL.r + 1}" fill="#000"/></mask>
</defs>
<rect x="-400" y="-200" width="1190" height="${FASCIA[0] + 200 - 20}" fill="url(#lit-porch-dawn)"/>
<rect x="-400" y="-400" width="1190" height="200" fill="${C.frost}"/>
<g mask="url(#lit-porch-noglass)">
  <ellipse cx="${W.x + W.w / 2}" cy="${W.y + W.h / 2}" rx="96" ry="88" fill="url(#lit-porch-halo)"/>
  <ellipse cx="${dcx}" cy="${D.y - 20}" rx="70" ry="50" fill="url(#lit-porch-halo)"/>
  <circle cx="${GL.cx}" cy="${GL.cy}" r="54" fill="url(#lit-porch-halo)"/>
</g>
${BULBS.map(([x, y]) => `<circle cx="${x}" cy="${y + 8.5}" r="11" fill="url(#lit-porch-bulb)"/>`).join('')}
${FIR_LIGHTS.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="8" fill="url(#lit-porch-bulb)"/>`).join('')}
<circle cx="${FIR.cx}" cy="${FIR.top - 4}" r="18" fill="url(#lit-porch-bulb)"/>
<g id="lit-lantern"><circle cx="${LT.cx}" cy="${LT.y + 24}" r="34" fill="url(#lit-porch-warm)"/></g>
</svg>
`;

// ---------- front layer: bench apron and legs, the fir's planter, a snowdrift at the snowman's base, the basket front ----------
const rr = (x, y, w, h, rx, fill, extra = '') => ({ kind: 'rr', x, y, w, h, rx, svg: `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"${extra}/>` });
const deco = (svg) => ({ kind: 'deco', svg });
const poly = (rects, svg) => ({ kind: 'poly', rects, svg });
const FRONT = [
  { id: 'bench', shapes: [
    rr(BN.x + 4, BN.seat + 8, 10, BN.feet - BN.seat - 8, 2, C.wood),
    rr(BN.x + BN.w - 14, BN.seat + 8, 10, BN.feet - BN.seat - 8, 2, C.wood),
    rr(BN.x + 10, BN.feet - 18, BN.w - 20, 8, 2, C.wood),
    rr(BN.x - 2, BN.seat + 6, BN.w + 4, 9, 3, C.woodLight),
    deco(`<path d="M${BN.x + 2} ${BN.seat + 10.5} H${BN.x + BN.w - 2}" stroke="${C.wood}" stroke-width="2"/>`),
  ] },
  { id: 'planter', shapes: [
    poly([[24, 626, 84, 40]], `<path d="M20 622 H112 L106 670 Q66 676 26 670 Z" fill="${C.berry}"/><path d="M94 623 H111 L105 669 Q98 671 90 671 Z" fill="${C.berryDeep}" stroke="none"/><path d="M20 622 H112 L106 670 Q66 676 26 670 Z" fill="none"/>
<path d="M24 640 H108 M25 654 H107" stroke="${C.cream}" stroke-width="3" stroke-dasharray="2 6"/>`),
    rr(14, 614, 104, 14, 4, C.berryDeep),
    deco(`<path d="M18 616 Q40 610 60 616 Q80 610 114 616" fill="none" stroke="${C.snow}" stroke-width="4"/>`),
  ] },
  { id: 'snowdrift', shapes: [
    poly([[290, 676, 100, 26], [300, 670, 80, 6]], `<path d="M276 716 Q290 680 312 676 Q336 664 362 668 Q386 670 402 684 V716 Z" fill="${C.snow}" stroke="none"/>
<path d="M352 668 Q384 670 400 685 V700 Q384 704 370 700 Q382 688 352 668 Z" fill="${C.frostLight}" stroke="none"/>
<path d="M278 708 Q290 680 312 676 Q336 664 362 668 Q386 670 402 684" fill="none"/>
<path d="M300 690 Q320 684 336 688" fill="none" stroke="${C.frostLight}" stroke-width="3"/>`),
  ] },
  { id: 'basket', shapes: [
    poly([[BK.x + 6, BK.y + 6, BK.w - 12, 50]], `<path d="M${BK.x - 2} ${BK.y - 2} Q${BK.x + BK.w / 2} ${BK.y + 12} ${BK.x + BK.w + 2} ${BK.y - 2} L${BK.x + BK.w - 6} ${BK.y + 56} Q${BK.x + BK.w / 2} ${BK.y + 64} ${BK.x + 6} ${BK.y + 56} Z" fill="${C.goldLight}"/>
<g stroke="${C.goldDeep}" stroke-width="1.75" fill="none"><path d="M${BK.x + 1} ${BK.y + 16} Q${BK.x + BK.w / 2} ${BK.y + 26} ${BK.x + BK.w - 1} ${BK.y + 16} M${BK.x + 3} ${BK.y + 30} Q${BK.x + BK.w / 2} ${BK.y + 40} ${BK.x + BK.w - 3} ${BK.y + 30} M${BK.x + 4} ${BK.y + 44} Q${BK.x + BK.w / 2} ${BK.y + 54} ${BK.x + BK.w - 4} ${BK.y + 44}"/><path d="M${BK.x + 14} ${BK.y + 6} L${BK.x + 16} ${BK.y + 58} M${BK.x + 28} ${BK.y + 8} L${BK.x + 29} ${BK.y + 60} M${BK.x + 42} ${BK.y + 9} V${BK.y + 61} M${BK.x + 56} ${BK.y + 8} L${BK.x + 55} ${BK.y + 60} M${BK.x + 70} ${BK.y + 6} L${BK.x + 68} ${BK.y + 58}" stroke-dasharray="4 4"/></g>
<path d="M${BK.x - 2} ${BK.y - 2} Q${BK.x + BK.w / 2} ${BK.y + 12} ${BK.x + BK.w + 2} ${BK.y - 2} L${BK.x + BK.w - 6} ${BK.y + 56} Q${BK.x + BK.w / 2} ${BK.y + 64} ${BK.x + 6} ${BK.y + 56} Z" fill="none"/>
<path d="M${BK.x + 14} ${BK.y + 62} Q${BK.x + BK.w / 2} ${BK.y + 70} ${BK.x + BK.w - 14} ${BK.y + 62}" fill="none" stroke="${C.frostLight}" stroke-width="3"/>`),
    poly([[BK.x + 2, BK.y - 2, BK.w - 4, 9]], `<path d="M${BK.x - 2} ${BK.y - 2} Q${BK.x + BK.w / 2} ${BK.y + 12} ${BK.x + BK.w + 2} ${BK.y - 2}" fill="none" stroke-width="8"/><path d="M${BK.x - 2} ${BK.y - 2} Q${BK.x + BK.w / 2} ${BK.y + 12} ${BK.x + BK.w + 2} ${BK.y - 2}" fill="none" stroke="${C.gold}" stroke-width="5"/>`),
  ] },
];
// occluder rects: rounded rects without their corners; poly shapes list their own inner rects
const occluderRects = (sh) => {
  if (sh.kind === 'poly') return sh.rects;
  if (sh.kind !== 'rr') return [];
  const k = Math.round(sh.rx * 0.3);
  return k ? [[sh.x + k, sh.y, sh.w - 2 * k, sh.h], [sh.x, sh.y + k, sh.w, sh.h - 2 * k]] : [[sh.x, sh.y, sh.w, sh.h]];
};
const frontSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 390 844" overflow="visible">
<title>Porch front layer: bench front, planter, snowdrift, basket front</title>
<g stroke="${C.ink}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
${FRONT.map((o) => `<!-- ${o.id} -->\n` + o.shapes.map((sh) => sh.svg).join('\n')).join('\n')}
</g>
</svg>
`;
// snowman cues (bare head, nose hole, bare neck, dimples) are drawn in room.svg; their rects are cue rects too
cue('snowman-head-ring', SM.cx - 14, SM.head[0] - 22, 28, 9); // under the placed hat's brim (F13 review round 1)
cue('snowman-nose-hole', SM.cx - 4, SM.head[0] - 2, 10, 8);
cue('snowman-neck', SM.cx - 22, SM.body[0] - 24, 44, 12);
cue('snowman-dimples', SM.cx - 6, SM.dimples[0] - 5, 12, SM.dimples[2] - SM.dimples[0] + 10);
const geom = {
  _doc: 'Generated by design/scenes/porch/gen-room.mjs. occluders: rects [x, y, w, h] of room-front.svg shapes (rounded corners left out). cues: bounding rects of the spot cues drawn in room.svg / room-front.svg; no start may cover one.',
  occluders: FRONT.map((o) => ({ id: o.id, ...(o.itemsMayRest ? { itemsMayRest: true } : {}), rects: o.shapes.flatMap(occluderRects) })),
  cues,
};
writeFileSync(new URL('room-geom.json', OUT), JSON.stringify(geom, null, 1) + '\n');
writeFileSync(new URL('room.svg', OUT), roomSvg);
writeFileSync(new URL('room-lit.svg', OUT), litSvg);
writeFileSync(new URL('room-front.svg', OUT), frontSvg);
console.log('porch room', roomSvg.length, 'lit', litSvg.length, 'front', frontSvg.length, 'cues', cues.length);
