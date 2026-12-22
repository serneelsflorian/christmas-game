// F13: generates the christmas attic's room art (design/scenes/attic/room.svg, room-lit.svg, room-front.svg) and
// room-geom.json (occluder rects of the front layer, cue rects). Edit this file, not the SVGs, then run
//   node design/scenes/attic/gen-room.mjs && node design/scenes/attic/gen-items.mjs && node design/scenes/attic/gen-targets.mjs && node design/tools/check-layout.mjs attic
// Same conventions as the living room and the kitchen: viewBox 0 0 390 844, room outline 2, flat fills, art bleeds past
// the viewBox, header zone (room y < 112) holds decor only. Original art (style guide section 1).
import { writeFileSync } from 'node:fs';
import { C, f, HAT, BOX, boxPat, picto, cut, TOY } from './art.mjs';

const OUT = new URL('./', import.meta.url);
const cues = [];
const cue = (id, x, y, w, h) => { cues.push({ id, rect: [f(x), f(y), f(w), f(h)] }); return ''; };

// ---------- shared geometry (gen-targets.mjs types the same spots) ----------
const RIDGE = [195, -70], K = 0.58; // roof slopes: inner edge x = 195 -/+ (y + 70) * K
const BEAM = 232; // collar beam top (18 high); its top face is a start zone
const BASE = 560; // skirting top; the floor starts at 568
const FY = -16; // the front-layer furniture is drawn in its own coordinates and moved up by FY (art and occluder rects alike)
const slopeX = (y, side) => 195 + side * (y + 70) * K;

const room = [];
const add = (s) => room.push(s);

// ---------- roof slopes (behind), gable wall ----------
const roofLines = (side) => {
  const out = [];
  for (let d = 18; d < 420; d += 22) out.push(`M${f(RIDGE[0] + side * d)} ${RIDGE[1]} L${f(slopeX(BEAM, side) + side * d)} ${BEAM}`);
  return out.join(' ');
};
add(`<rect x="-400" y="-400" width="1190" height="${BEAM + 400}" fill="${C.wood}" stroke="none"/>
<path d="${roofLines(-1)} ${roofLines(1)}" stroke="${C.woodDeep}" stroke-width="2" fill="none"/>
<path d="M${RIDGE[0]} ${RIDGE[1]} L${f(slopeX(BEAM, -1))} ${BEAM} H${f(slopeX(BEAM, 1))} Z" fill="url(#room-attic-planks)" stroke="none"/>
<rect x="-400" y="${BEAM}" width="1190" height="${BASE - BEAM}" fill="url(#room-attic-planks)" stroke="none"/>`);
// rafters along the slope edges
const rafter = (side) => {
  const a = RIDGE, b = [slopeX(BEAM, side), BEAM];
  return `<path d="M${a[0]} ${a[1] - 6} L${f(b[0])} ${b[1]} L${f(b[0] + side * 18)} ${b[1]} L${a[0] + side * 18} ${a[1] - 6} Z" fill="${C.woodDeep}"/>
<path d="M${a[0] + side * 4} ${a[1]} L${f(b[0] + side * 5)} ${b[1]}" stroke="${C.wood}" stroke-width="2"/>`;
};
add(rafter(-1) + rafter(1));
// string lights along both rafters (gold bulbs only: no colour competes with the cues, difficulty.md section 4)
const bulbsOn = (side) => {
  const pts = [];
  for (let y = -20; y <= 214; y += 26) pts.push([f(slopeX(y, side) - side * 3), y]);
  const wire = pts.map(([x, y], i) => (i ? `Q${f((pts[i - 1][0] + x) / 2 - side * 6)} ${f((pts[i - 1][1] + y) / 2 + 8)} ${x} ${y}` : `M${x} ${y}`)).join(' ');
  return { pts, svg: `<path d="${wire}" fill="none" stroke="${C.pineDeep}" stroke-width="2"/>
${pts.map(([x, y]) => `<rect x="${x - 2.5}" y="${y}" width="5" height="4" rx="1" fill="${C.pineDeep}" stroke-width="1.25"/><ellipse cx="${x}" cy="${y + 8.5}" rx="3.6" ry="5" fill="${C.goldLight}" stroke-width="1.5"/>`).join('')}` };
};
const lightsL = bulbsOn(-1), lightsR = bulbsOn(1);
add(lightsL.svg + lightsR.svg);

// ---------- round window: snowy night turning to dawn, a crescent moon (spot: the window star on its ribbon) ----------
const WX = 195, WY = 170;
add(`<circle cx="${WX}" cy="${WY}" r="46" fill="${C.woodLight}"/>
<g clip-path="url(#room-attic-glass)" stroke="none">
  <rect x="${WX - 40}" y="${WY - 40}" width="80" height="80" fill="${C.frostDeep}"/>
  <rect x="${WX - 40}" y="${WY + 2}" width="80" height="34" fill="${C.frost}"/>
  <rect x="${WX - 40}" y="${WY + 12}" width="80" height="24" fill="${C.dawn}" opacity=".6"/>
  <path d="M${WX - 24} ${WY - 24} a11 11 0 1 0 13 14 a9 9 0 0 1 -13 -14 Z" fill="${C.snow}"/>
  ${[[WX + 16, WY - 24], [WX + 26, WY - 8], [WX - 6, WY - 30], [WX + 8, WY - 14], [WX - 28, WY + 4], [WX + 22, WY + 4]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.6" fill="${C.white}"/>`).join('')}
  <path d="M${WX - 40} ${WY + 26} L${WX - 30} ${WY + 8} L${WX - 20} ${WY + 26} Z M${WX + 18} ${WY + 24} L${WX + 27} ${WY + 9} L${WX + 36} ${WY + 24} Z" fill="${C.pineDeep}"/>
  <path d="M${WX - 40} ${WY + 28} Q${WX - 12} ${WY + 18} ${WX + 8} ${WY + 26} T${WX + 40} ${WY + 24} V${WY + 40} H${WX - 40} Z" fill="${C.snow}"/>
</g>
<path d="M${WX} ${WY - 36} V${WY + 36} M${WX - 36} ${WY} H${WX + 36}" stroke="${C.cream}" stroke-width="4"/>
<circle cx="${WX}" cy="${WY}" r="36" fill="none" stroke="${C.cream}" stroke-width="4"/>
<circle cx="${WX}" cy="${WY}" r="38" fill="none"/><circle cx="${WX}" cy="${WY}" r="34" fill="none" stroke-width="1.5"/>
<circle cx="${WX}" cy="${WY}" r="46" fill="none"/>`);
// F13 cue (window star): a berry ribbon with a bow at the top of the window and an empty gold hook at its end
add(`${cue('star-ribbon', WX - 10, WY - 48, 20, 44)}<path d="M${WX} ${WY - 38} V${WY - 6}" stroke="${C.berryDeep}" stroke-width="4"/><path d="M${WX} ${WY - 38} V${WY - 6}" stroke="${C.berry}" stroke-width="2"/>
<path d="M${WX} ${WY - 6} V${WY - 1} a3 3 0 1 0 3 3" fill="none" stroke="${C.ink}" stroke-width="4.4"/><path d="M${WX} ${WY - 6} V${WY - 1} a3 3 0 1 0 3 3" fill="none" stroke="${C.gold}" stroke-width="2.2"/>
<path d="M${WX} ${WY - 40} l-9 -6 v12 z M${WX} ${WY - 40} l9 -6 v12 z" fill="${C.berry}" stroke-width="1.5"/><circle cx="${WX}" cy="${WY - 40}" r="3" fill="${C.berryDeep}" stroke-width="1.5"/>`);

// ---------- wreath spot (left of the window): a big nail and a paler ring where the wreath hung ----------
const WR = [108, 188];
add(`${cue('wreath-ring', WR[0] - 22, WR[1] - 30, 44, 52)}<circle cx="${WR[0]}" cy="${WR[1]}" r="16" fill="none" stroke="${C.cream}" stroke-width="12" opacity=".8"/>
<path d="M${WR[0]} ${WR[1] - 25} V${WR[1] - 19}" stroke-width="2.4"/><circle cx="${WR[0]}" cy="${WR[1] - 25}" r="3.4" fill="${C.soot}" stroke-width="1.5"/>`);

// ---------- reel holder (right of the window): two arms and a dowel (spot: the string-light reel) ----------
// the right-hand strand's loose end runs down from the last bulb to the holder: "wind the rest up here"
const RH = [279, 189];
add(`<path d="M${lightsR.pts.at(-2)[0]} ${lightsR.pts.at(-2)[1] + 4} Q326 210 306 196 Q298 186 ${RH[0] + 18} ${RH[1] - 20}" fill="none" stroke="${C.pineDeep}" stroke-width="2"/>
${cue('reel-holder', RH[0] - 22, RH[1] - 22, 44, 34)}<g fill="${C.cream}" stroke="${C.oatDeeper}" stroke-width="2" opacity=".9"><path d="M${RH[0] - 14.5} ${RH[1] - 14.5} h6 v6 h17 v-6 h6 v29 h-6 v-5 h-17 v5 h-6 Z"/></g>
<rect x="${RH[0] - 22}" y="${RH[1] - 22}" width="44" height="7" rx="2.5" fill="${C.woodDeep}"/>
<rect x="${RH[0] - 21}" y="${RH[1] - 17}" width="6" height="28" rx="2" fill="${C.wood}"/><rect x="${RH[0] + 15}" y="${RH[1] - 17}" width="6" height="28" rx="2" fill="${C.wood}"/>
<rect x="${RH[0] - 16}" y="${RH[1] - 3}" width="32" height="6" rx="3" fill="${C.woodLight}"/>
<circle cx="${RH[0] - 18}" cy="${RH[1] - 18.5}" r="1.3" fill="${C.ink}" stroke="none"/><circle cx="${RH[0] + 18}" cy="${RH[1] - 18.5}" r="1.3" fill="${C.ink}" stroke="none"/>`);

// ---------- collar beam with three lantern hooks; under each hook a lantern-shaped outline on the wall whose window
// shows the lantern's shape (F13 review round 1: the old round tags on the beam read as "a star hangs here" and sat
// 37 units from the spot centre; the outline is centred on the spot and the placed lantern covers it) ----------
// [cue id, target x (lantern box left), shape]; the hook and the lantern's ring are at target x + 13
const LANTERNS = [['tag-star', 143, 'star'], ['tag-heart', 193, 'heart'], ['tag-moon', 243, 'moon']];
const LANT_Y = 258; // lantern box top (gen-targets.mjs types the same)
const LANT_GHOST = 'M10 4.5 A3 3 0 1 1 16 4.5 L21 12 L22 14 V32.5 H23 V37.5 H3 V32.5 H4 V14 L5 12 Z';
add(`<rect x="-400" y="${BEAM}" width="1190" height="18" fill="${C.wood}"/>
<path d="M-400 ${BEAM + 4} H790" stroke="${C.woodLight}" stroke-width="2"/>
<path d="M-400 ${BEAM + 18} H790" stroke="${C.woodDeep}" stroke-width="3"/>
${[16, 92, 300, 374].map((x) => `<circle cx="${x}" cy="${BEAM + 9}" r="2.4" fill="${C.woodDark}" stroke-width="1.25"/>`).join('')}
${LANTERNS.map(([id, tx, s]) => { const x = tx + 13, cy = LANT_Y + 20, k = 0.86; cue(id, f(x - 10 * k), f(cy - 16 * k), f(20 * k), f(34 * k)); return `<g transform="translate(${x} ${cy}) scale(${k}) translate(-13 -20)"><path d="${LANT_GHOST}" fill="${C.cream}" stroke="${C.soot}" stroke-width="2.8"/><rect x="6.5" y="14.5" width="13" height="16" rx="1.5" fill="${C.soot}" stroke="none"/>${cut(s, 13, 22.5, 11.5, C.cream)}<path d="M4 32.5 H22" stroke="${C.soot}" stroke-width="2.2"/></g>
<path d="M${x} ${BEAM + 17} V${BEAM + 24} a2.8 2.8 0 1 0 2.8 2.8" fill="none" stroke="${C.ink}" stroke-width="4.4"/><path d="M${x} ${BEAM + 17} V${BEAM + 24} a2.8 2.8 0 1 0 2.8 2.8" fill="none" stroke="${C.soot}" stroke-width="2.4"/>`; }).join('\n')}`);

// ---------- peg rail with three knitted-pattern tags (spots: three bobble hats) ----------
// F13 review round 1: the rail ends at x 134, clear of the star lantern's spot; each tag's centre is 23 units from its
// hat's spot centre (inside the snap radius 24).
const PEGS = [['tag-dots', 18, HAT.dots], ['tag-zigzag', 66, HAT.zigzag], ['tag-flake', 114, HAT.flake]];
add(`<rect x="2" y="258" width="132" height="32" rx="3" fill="${C.woodLight}"/>
<path d="M4 262 H132" stroke="${C.wood}" stroke-width="2"/>
${PEGS.map(([id, x, p]) => { cue(id, x - 9, 265, 18, 16); return `<rect x="${x - 9}" y="265" width="18" height="16" rx="3" fill="${C.cream}" stroke-width="1.5"/><rect x="${x - 7}" y="267" width="14" height="12" rx="1.5" fill="${p.hue}" stroke="none"/>${p.m(x, 273, 1)}<circle cx="${x}" cy="285.5" r="3.6" fill="${C.woodDark}" stroke-width="1.5"/>`; }).join('\n')}`);

// ---------- tall shelf unit (left) ----------
// level 1: three box slots, a plate on the board's front lip under each (F13 review round 1: plate centre 18 from the
// slot centre, inside the snap radius; top band = the box's lid pattern, below it the box's pictogram); level 2: old books with a gap beside a bookend (album);
// level 3: folded blankets; its bottom board is a start zone (things get shoved in there).
const SH = { x: 2, w: 144, top: 322 };
const BOXES = [['plate-baubles', 26, BOX.baubles, 'bauble'], ['plate-lights', 74, BOX.lights, 'bulb'], ['plate-angels', 122, BOX.angels, 'angel']];
add(`<rect x="${SH.x}" y="${SH.top}" width="${SH.w}" height="${BASE - SH.top}" fill="${C.woodDark}"/>
<rect x="${SH.x}" y="${SH.top}" width="8" height="${BASE - SH.top}" fill="${C.wood}"/><rect x="${SH.x + SH.w - 8}" y="${SH.top}" width="8" height="${BASE - SH.top}" fill="${C.wood}"/>
<rect x="${SH.x - 3}" y="${SH.top - 4}" width="${SH.w + 6}" height="10" rx="3" fill="${C.wood}"/>
<rect x="${SH.x}" y="374" width="${SH.w}" height="8" fill="${C.woodLight}"/>
<rect x="${SH.x}" y="468" width="${SH.w}" height="8" fill="${C.woodLight}"/>
<rect x="${SH.x}" y="${BASE - 8}" width="${SH.w}" height="8" fill="${C.woodLight}"/>
${BOXES.map(([id, x, b, pic]) => { cue(id, x - 13, 368, 26, 21); return `<rect x="${x - 13}" y="368" width="26" height="21" rx="3" fill="${C.cream}" stroke-width="1.5"/><path d="M${x - 12.25} 374.5 V371 Q${x - 12.25} 368.75 ${x - 10} 368.75 H${x + 10} Q${x + 12.25} 368.75 ${x + 12.25} 371 V374.5 Z" fill="${b.hue}" stroke="none"/>${boxPat(b.pat, x - 12, 369, x + 12, 374.5)}<path d="M${x - 12.25} 374.75 H${x + 12.25}" stroke-width="1.25"/>${picto(pic, x, 381.8, 13, b.hue)}`; }).join('\n')}`);
const book = (x, w, h, fill, band, lean = 0) => `<g transform="rotate(${lean} ${x + w / 2} 468)"><rect x="${x}" y="${468 - h}" width="${w}" height="${h}" rx="2" fill="${fill}"/><path d="M${x + 1} ${468 - h + 6} H${x + w - 1} M${x + 1} 462 H${x + w - 1}" stroke="${band}" stroke-width="2"/></g>`;
add(`${book(11, 12, 50, C.oatDeeper, C.woodDeep)}${book(24, 10, 44, C.woodLight, C.cream)}${book(35, 13, 52, C.stoneDeep, C.woodDeep)}${book(49, 10, 40, C.wood, C.goldLight)}${book(60, 12, 47, C.oatDeeper, C.woodDeep)}${book(73, 11, 42, C.creamDeep, C.wood)}
<path d="M88 468 V438 Q88 434 92 434 H98 V468 Z" fill="${C.soot}"/><rect x="88" y="464" width="16" height="4" fill="${C.soot}" stroke="none"/>
${cue('album-gap', 104, 426, 34, 42)}`);
add(`<g transform="translate(0 -16)"><rect x="10" y="548" width="56" height="20" rx="5" fill="${C.berry}"/><path d="M12 556 H64" stroke="${C.cream}" stroke-width="2" stroke-dasharray="3 3"/>
<rect x="13" y="530" width="50" height="18" rx="5" fill="${C.oatDeeper}"/><path d="M16 539 H60" stroke="${C.cream}" stroke-width="2"/></g>`);

// ---------- toy shelf (centre) with painted silhouettes (spots: nutcracker, snow globe, music box) ----------
const TOYS = [['sil-nutcracker', 166, 336, 22, 50, 'nutcracker'], ['sil-globe', 198, 352, 30, 34, 'globe'], ['sil-musicbox', 232, 358, 38, 28, 'musicbox']];
add(`<rect x="156" y="318" width="120" height="70" rx="4" fill="${C.woodLight}"/>
<path d="M160 323 H272" stroke="${C.wood}" stroke-width="2" opacity=".7"/>
${TOYS.map(([id, x, y, w, h, s]) => { cue(id, x, y, w, h); return `<path transform="translate(${x} ${y})" d="${TOY[s]}" fill="${C.woodDark}" stroke="none"/>`; }).join('\n')}
<rect x="152" y="386" width="128" height="8" rx="2" fill="${C.wood}"/>
<path d="M162 394 V404 L170 394 M270 394 V404 L262 394" fill="${C.woodDeep}" stroke-width="2"/>`);

// ---------- skates spot (centre wall): a big nail and a paler patch where the skates hung ----------
const SK = [222, 416, 40, 46];
add(`${cue('skates-patch', SK[0], SK[1] - 4, SK[2], SK[3] + 4)}<rect x="${SK[0] + 3}" y="${SK[1] + 4}" width="${SK[2] - 6}" height="${SK[3] - 6}" rx="8" fill="${C.cream}" stroke="none" opacity=".8"/>
<circle cx="${SK[0] + SK[2] / 2}" cy="${SK[1]}" r="3.4" fill="${C.soot}" stroke-width="1.5"/>`);

// ---------- floor lamp (between the shelves), its shade glows in room-lit.svg ----------
const LX = 176;
add(`<rect x="${LX - 2.5}" y="436" width="5" height="${BASE - 434}" fill="${C.woodDark}" stroke-width="1.5"/>
<ellipse cx="${LX}" cy="${BASE + 2}" rx="15" ry="4" fill="${C.woodDark}"/>
<path d="M${LX - 17} 404 H${LX + 17} L${LX + 26} 436 H${LX - 26} Z" fill="${C.cream}"/>
<path d="M${LX - 24} 428 H${LX + 24}" stroke="${C.berry}" stroke-width="3"/><path d="M${LX - 15} 410 H${LX + 15}" stroke="${C.berry}" stroke-width="2"/>`);

// ---------- sled spot (right wall): two big hooks and a paler patch in the sled's shape ----------
add(`<rect x="286" y="266" width="92" height="26" rx="10" fill="${C.cream}" stroke="none" opacity=".8"/>
${[300, 360].map((x) => { cue('sled-hook-' + x, x - 4, 250, 20, 22); return `<path d="M${x} 250 V262 Q${x} 270 ${x + 7} 270 Q${x + 12} 270 ${x + 12} 264" fill="none" stroke="${C.ink}" stroke-width="5.4"/><path d="M${x} 250 V262 Q${x} 270 ${x + 7} 270 Q${x + 12} 270 ${x + 12} 264" fill="none" stroke="${C.soot}" stroke-width="2.6"/>`; }).join('')}`);

// ---------- dress form (right): bare neck and shoulders (spot: the scarf) ----------
add(`<path d="M330 476 V${BASE + 8}" stroke="${C.ink}" stroke-width="6"/><path d="M330 476 V${BASE + 8}" stroke="${C.woodDark}" stroke-width="3"/>
<path d="M314 ${BASE + 16} L330 ${BASE + 6} L346 ${BASE + 16}" fill="none" stroke="${C.ink}" stroke-width="6"/><path d="M314 ${BASE + 16} L330 ${BASE + 6} L346 ${BASE + 16}" fill="none" stroke="${C.woodDark}" stroke-width="3"/>
<path d="M322 340 V350 Q300 352 297 366 Q296 384 304 398 Q308 410 306 420 Q300 448 308 470 Q312 478 330 478 Q348 478 352 470 Q360 448 354 420 Q352 410 356 398 Q364 384 363 366 Q360 352 338 350 V340 Z" fill="${C.creamDeep}"/>
<path d="M340 352 Q360 354 362 368 Q362 384 354 398 Q350 410 352 422 Q358 448 350 470 Q346 476 336 477 Q348 450 344 424 Q342 404 352 384 Q356 366 340 352 Z" fill="${C.stoneDeep}" stroke="none"/>
<path d="M330 352 V476" stroke="${C.oatDeeper}" stroke-width="1.5" stroke-dasharray="3 3"/>
<path d="M307 420 Q330 426 353 420" fill="none" stroke="${C.berry}" stroke-width="2.5"/>
<rect x="321" y="333" width="18" height="9" rx="3" fill="${C.wood}"/><circle cx="330" cy="330" r="4" fill="${C.woodDark}" stroke-width="1.5"/>
${cue('form-neck', 318, 326, 24, 28)}`);

// ---------- skirting, floorboards, rug, trap door with the ladder top ----------
const boards = [568, 590, 616, 646, 680, 720, 764, 810, 860];
add(`<rect x="-400" y="${BASE}" width="1190" height="600" fill="${C.floor}" stroke="none"/>
<g stroke="${C.floorLine}" stroke-width="2">${boards.map((y) => `<path d="M-400 ${y} H790"/>`).join('')}
${boards.slice(0, -1).map((y, i) => { const step = 92 + i * 14, off = (i * 47) % step; const xs = []; for (let x = -390 + off; x < 790; x += step) xs.push(`M${x} ${y} V${boards[i + 1]}`); return `<path d="${xs.join(' ')}"/>`; }).join('')}</g>
<rect x="-400" y="${BASE}" width="1190" height="8" fill="${C.woodDeep}"/>
<ellipse cx="195" cy="752" rx="178" ry="50" fill="${C.rug}"/>
<ellipse cx="195" cy="752" rx="160" ry="40" fill="none" stroke="${C.rugLine}" stroke-width="4"/>
<ellipse cx="195" cy="752" rx="138" ry="30" fill="none" stroke="${C.rugLine}" stroke-width="4" stroke-dasharray="1 9"/>
<ellipse cx="195" cy="752" rx="114" ry="20" fill="none" stroke="${C.rugLine}" stroke-width="4"/>
<!-- trap door, propped open, the ladder's top rungs showing (below room y 810: decor only) -->
<rect x="230" y="818" width="112" height="70" fill="${C.soot}"/>
<path d="M226 818 L346 818 L364 804 L244 804 Z" fill="${C.woodLight}"/>
<path d="M266 804 L250 818 M306 804 L290 818" stroke="${C.wood}" stroke-width="2"/>
<rect x="252" y="814" width="7" height="60" rx="2" fill="${C.wood}"/><rect x="312" y="814" width="7" height="60" rx="2" fill="${C.wood}"/>
<rect x="255" y="828" width="60" height="6" rx="2" fill="${C.woodLight}"/>
<circle cx="296" cy="810" r="3.5" fill="none" stroke="${C.goldDeep}" stroke-width="2"/>`);

// ---------- wicker basket for the decoys (back half: the dark inside and the back rim) ----------
add(`<g transform="translate(0 ${FY})"><path d="M312 626 Q312 608 349 606 Q386 608 386 626 Z" fill="${C.woodDark}"/>
<path d="M312 624 Q312 608 349 606 Q386 608 386 624" fill="none" stroke-width="7"/><path d="M312 624 Q312 608 349 606 Q386 608 386 624" fill="none" stroke="${C.goldDeep}" stroke-width="4"/></g>`);

const roomSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 390 844" overflow="visible">
<title>Christmas attic on decorating day</title>
<defs>
  <pattern id="room-attic-planks" width="26" height="120" patternUnits="userSpaceOnUse" x="4">
    <rect width="26" height="120" fill="${C.oat}"/>
    <path d="M1 0 V120" stroke="${C.oatDeep}" stroke-width="2"/>
    <path d="M14 30 V34" stroke="${C.oatDeeper}" stroke-width="1.5" stroke-linecap="round"/>
    <path d="M7 86 Q9 83 11 86" fill="none" stroke="${C.oatDeep}" stroke-width="1.5" stroke-linecap="round"/>
  </pattern>
  <clipPath id="room-attic-glass"><circle cx="${WX}" cy="${WY}" r="36"/></clipPath>
</defs>
<g stroke="${C.ink}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
${room.join('\n')}
</g>
</svg>
`;

// ---------- lit layer: a warm halo around the window (the glass itself stays saturated), bulbs, the lamp, the lanterns ----------
const litSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 390 844" overflow="visible">
<title>Attic lights (glow layer)</title>
<defs>
  <radialGradient id="lit-attic-warm"><stop offset="0" stop-color="${C.flame}" stop-opacity=".75"/><stop offset="1" stop-color="${C.flame}" stop-opacity="0"/></radialGradient>
  <radialGradient id="lit-attic-bulb"><stop offset="0" stop-color="${C.glow}" stop-opacity=".95"/><stop offset="1" stop-color="${C.glow}" stop-opacity="0"/></radialGradient>
  <radialGradient id="lit-attic-lamp"><stop offset="0" stop-color="${C.glow}" stop-opacity=".9"/><stop offset=".55" stop-color="${C.flame}" stop-opacity=".3"/><stop offset="1" stop-color="${C.flame}" stop-opacity="0"/></radialGradient>
  <mask id="lit-attic-noglass"><rect x="-400" y="-400" width="1190" height="1644" fill="#fff"/><circle cx="${WX}" cy="${WY}" r="46" fill="#000"/></mask>
</defs>
<circle cx="${WX}" cy="${WY}" r="70" fill="url(#lit-attic-bulb)" mask="url(#lit-attic-noglass)"/>
${[...lightsL.pts, ...lightsR.pts].map(([x, y]) => `<circle cx="${x}" cy="${y + 8.5}" r="11" fill="url(#lit-attic-bulb)"/>`).join('')}
<g id="lit-lamp">
  <ellipse cx="${LX}" cy="458" rx="72" ry="64" fill="url(#lit-attic-lamp)"/>
  <path d="M${LX - 16} 405 H${LX + 16} L${LX + 24.5} 435 H${LX - 24.5} Z" fill="${C.glow}" opacity=".75"/>
</g>
${LANTERNS.map(([, tx, s]) => `<g id="lit-lantern-${s}"><circle cx="${tx + 13}" cy="${LANT_Y + 22}" r="28" fill="url(#lit-attic-warm)"/></g>`).join('\n')}
</svg>
`;

// ---------- front layer: rocking horse, trunk, basket front ----------
const rr = (x, y, w, h, rx, fill, extra = '') => ({ kind: 'rr', x, y, w, h, rx, svg: `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"${extra}/>` });
const deco = (svg) => ({ kind: 'deco', svg });
const poly = (rects, svg) => ({ kind: 'poly', rects, svg });
const FRONT = [
  { id: 'rocking-horse', shapes: [
    deco(`<path d="M46 640 L36 670 M108 640 L118 670" stroke="${C.ink}" stroke-width="11"/><path d="M46 640 L36 670 M108 640 L118 670" stroke="${C.woodDeep}" stroke-width="7"/>`),
    poly([[22, 668, 110, 6]], `<path d="M6 664 Q72 684 142 662 L144 670 Q72 694 4 672 Z" fill="${C.berryDeep}"/>`),
    rr(30, 640, 11, 30, 3, C.woodLight),
    rr(100, 640, 11, 30, 3, C.woodLight),
    rr(24, 612, 98, 34, 16, C.snow),
    poly([[106, 592, 16, 24], [112, 580, 30, 16]], `<path d="M102 618 L106 592 Q108 576 124 574 Q136 573 146 586 L150 594 Q150 600 143 600 L132 598 L126 620 Z" fill="${C.snow}"/>`),
    deco(`<g fill="${C.stoneDeep}" stroke="none"><circle cx="40" cy="624" r="3"/><circle cx="52" cy="634" r="2.5"/><circle cx="100" cy="628" r="3"/><circle cx="88" cy="636" r="2.2"/><circle cx="116" cy="604" r="2.4"/></g>
<path d="M104 590 Q112 572 128 572 L124 580 Q116 586 112 600 Q108 610 106 616 Z" fill="${C.woodDark}" stroke-width="1.5"/>
<path d="M26 620 Q10 622 12 648 Q18 640 26 634 Z" fill="${C.woodDark}" stroke-width="1.5"/>
<circle cx="132" cy="584" r="1.8" fill="${C.ink}" stroke="none"/>
<path d="M128 590 L146 590 M132 586 L136 598" stroke="${C.berry}" stroke-width="2"/>
<path d="M58 612 Q72 602 86 612 L86 626 Q72 630 58 626 Z" fill="${C.berry}"/><path d="M60 614 Q72 606 84 614" fill="none" stroke="${C.gold}" stroke-width="1.75"/>
<path d="M72 627 V638" stroke-width="1.5"/><rect x="68" y="637" width="8" height="5" rx="1.5" fill="${C.gold}" stroke-width="1.5"/>`),
  ] },
  { id: 'trunk', shapes: [
    rr(172, 622, 132, 62, 4, C.pine),
    { ...rr(168, 604, 140, 22, 7, C.pineDeep), rest: true }, // the lid: things may lie on its ends (own occluder entry, itemsMayRest)
    deco(`<g fill="${C.woodDark}" stroke-width="1.75"><rect x="190" y="604" width="10" height="80"/><rect x="276" y="604" width="10" height="80"/></g>
<path d="M170 626 H306" stroke-width="2"/>
<g fill="${C.gold}" stroke-width="1.5"><path d="M172 674 V684 H182 Z M304 674 V684 H294 Z"/><rect x="230" y="618" width="16" height="16" rx="3"/></g>
<circle cx="238" cy="627" r="2" fill="${C.soot}" stroke="none"/>
<rect x="208" y="644" width="60" height="20" rx="3" fill="${C.cream}" stroke-width="1.5"/><path d="M216 651 H252 M216 657 H244" stroke="${C.oatDeeper}" stroke-width="1.75"/>`),
  ] },
  { id: 'basket', shapes: [
    poly([[318, 630, 62, 52]], `<path d="M310 624 Q349 638 388 624 L380 684 Q349 692 318 684 Z" fill="${C.goldLight}"/>
<g stroke="${C.goldDeep}" stroke-width="1.75" fill="none"><path d="M313 642 Q349 652 385 642 M315 656 Q349 666 383 656 M316 670 Q349 680 382 670"/><path d="M324 632 L326 686 M337 634 L338 688 M350 635 V689 M363 634 L362 688 M376 632 L374 686" stroke-dasharray="4 4"/></g>
<path d="M310 624 Q349 638 388 624 L380 684 Q349 692 318 684 Z" fill="none"/>`),
    poly([[314, 624, 70, 8]], `<path d="M310 624 Q349 638 388 624" fill="none" stroke-width="8"/><path d="M310 624 Q349 638 388 624" fill="none" stroke="${C.gold}" stroke-width="5"/>`),
  ] },
];
const occluderRects = (sh) => {
  if (sh.kind === 'poly') return sh.rects.map(([x, y, w, h]) => [x, y + FY, w, h]);
  if (sh.kind !== 'rr') return [];
  const k = Math.round(sh.rx * 0.3);
  const y = sh.y + FY;
  return k ? [[sh.x + k, y, sh.w - 2 * k, sh.h], [sh.x, y + k, sh.w, sh.h - 2 * k]] : [[sh.x, y, sh.w, sh.h]];
};
const frontSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 390 844" overflow="visible">
<title>Attic front layer: rocking horse, trunk, basket front</title>
<g stroke="${C.ink}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
<g transform="translate(0 ${FY})">
${FRONT.map((o) => `<!-- ${o.id} -->\n` + o.shapes.map((sh) => sh.svg).join('\n')).join('\n')}
</g>
</g>
</svg>
`;
const geom = {
  _doc: 'Generated by design/scenes/attic/gen-room.mjs. occluders: rects [x, y, w, h] of room-front.svg shapes (rounded corners left out). cues: bounding rects of the spot cues drawn in room.svg; no start may cover one.',
  occluders: FRONT.flatMap((o) => {
    const rest = o.shapes.filter((sh) => sh.rest);
    return [{ id: o.id, ...(o.itemsMayRest ? { itemsMayRest: true } : {}), rects: o.shapes.filter((sh) => !sh.rest).flatMap(occluderRects) },
      ...(rest.length ? [{ id: o.id + '-lid', itemsMayRest: true, rects: rest.flatMap(occluderRects) }] : [])];
  }),
  cues,
};
writeFileSync(new URL('room-geom.json', OUT), JSON.stringify(geom, null, 1) + '\n');
writeFileSync(new URL('room.svg', OUT), roomSvg);
writeFileSync(new URL('room-lit.svg', OUT), litSvg);
writeFileSync(new URL('room-front.svg', OUT), frontSvg);
console.log('attic room', roomSvg.length, 'lit', litSvg.length, 'front', frontSvg.length, 'cues', cues.length);
