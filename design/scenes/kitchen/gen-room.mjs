// F13: generates the christmas kitchen's room art (design/scenes/kitchen/room.svg, room-lit.svg, room-front.svg) and
// room-geom.json (occluder rects of the front layer, cue rects). Edit this file, not the SVGs, then run
//   node design/scenes/kitchen/gen-room.mjs && node design/scenes/kitchen/gen-targets.mjs && node design/tools/check-layout.mjs kitchen
// Same conventions as design/tools/gen-room.mjs (living room): viewBox 0 0 390 844, room outline 2, flat fills,
// art bleeds past the viewBox, header zone (room y < 112) holds decor only. Original art (style guide section 1).
import { writeFileSync } from 'node:fs';
import { C, f, SPICE, UTENSIL, CUTTER } from './art.mjs';

const OUT = new URL('./', import.meta.url);
const cues = [];
const cue = (id, x, y, w, h) => { cues.push({ id, rect: [f(x), f(y), f(w), f(h)] }); return ''; };

// ---------- cue helpers (difficulty.md section 4) ----------
// Medallion on the utensil rail: cream rim (light halo) + the grip's hue and pattern.
const medal = (id, cx, cy, p) => { cue(id, cx - 8, cy - 8, 16, 16); return `<circle cx="${cx}" cy="${cy}" r="9" fill="${C.cream}" stroke-width="1.5"/><circle cx="${cx}" cy="${cy}" r="6.9" fill="${p.hue}" stroke="none"/>${p.m(cx, cy, 0.95)}`; };
// Label plate under a spice-rack slot: same hue band and motif as the jar's label.
// F13 review: the plate is fixed to the shelf lip right under its slot, so its centre is within the jar's snap radius.
const plate = (id, cx, y, p) => { cue(id, cx - 9, y, 18, 16); return `<rect x="${cx - 9}" y="${y}" width="18" height="16" rx="3" fill="${C.cream}" stroke-width="1.5"/><rect x="${cx - 7}" y="${y + 2}" width="14" height="12" rx="1.5" fill="${p.hue}" stroke="none"/>${p.m(cx, y + 8, 0.95)}`; };
// Painted silhouette of a cookie cutter on the pegboard (+ the peg it hangs from).
const silhouette = (id, x, y, shape) => { cue(id, x, y, 30, 30); return `<g transform="translate(${x} ${y})"><path d="${CUTTER[shape]}" fill="${C.woodDark}" stroke="none"/>${shape === 'bell' ? `<circle cx="15" cy="27.6" r="2.4" fill="${C.woodDark}" stroke="none"/>` : ''}</g><rect x="${x + 13}" y="${y - 4}" width="4" height="7" rx="1.5" fill="${C.woodDark}" stroke-width="1.25"/>`; };

const room = [];
const add = (s) => room.push(s);

// ---------- wall, top band, garland ----------
add(`<rect x="-400" y="-400" width="1190" height="962" fill="url(#room-kitchen-wall)" stroke="none"/>
<rect x="-400" y="-400" width="1190" height="484" fill="${C.oatDeeper}" stroke="none"/>
<rect x="-400" y="80" width="1190" height="10" fill="${C.cream}"/>`);
// garland swag with dried orange slices and small bulbs (behind the header)
const swag = 'M-150 92 Q-95 124 -40 92 T70 92 T180 92 T290 92 T400 92 T510 92';
const oranges = [[15, 112], [235, 112], [455, 112], [-205, 112]];
const bulbs = [[125, 112], [345, 112], [-95, 112]];
add(`<path d="${swag}" fill="none" stroke="${C.pineDeep}" stroke-width="11"/>
<path d="${swag}" fill="none" stroke="${C.pine}" stroke-width="6" stroke-dasharray="2 7"/>
${oranges.map(([x, y]) => `<path d="M${x} 98 V${y - 8}" stroke="${C.berryDeep}" stroke-width="1.5"/><circle cx="${x}" cy="${y}" r="8" fill="${C.ember}" stroke-width="1.5"/><circle cx="${x}" cy="${y}" r="5.6" fill="${C.goldLight}" stroke="none"/><path d="M${x} ${y - 5} V${y + 5} M${x - 4.3} ${y - 2.5} L${x + 4.3} ${y + 2.5} M${x - 4.3} ${y + 2.5} L${x + 4.3} ${y - 2.5}" stroke="${C.ember}" stroke-width="1.25"/><circle cx="${x}" cy="${y}" r="1.2" fill="${C.cream}" stroke="none"/>`).join('')}
${bulbs.map(([x, y]) => `<rect x="${x - 2.5}" y="${y - 7}" width="5" height="4" rx="1" fill="${C.goldDeep}" stroke-width="1.5"/><ellipse cx="${x}" cy="${y + 2}" rx="4" ry="5.5" fill="${C.goldLight}" stroke-width="1.5"/>`).join('')}
${[-40, 70, 180, 290, 400].map((x) => `<path d="M${x} 94 l-8 -6 v10 z M${x} 94 l8 -6 v10 z" fill="${C.berry}" stroke-width="1.5"/><circle cx="${x}" cy="94" r="2.5" fill="${C.berryDeep}" stroke-width="1.5"/>`).join('')}`);

// ---------- backsplash tiles (behind the counter run, under the fridge) ----------
add(`<rect x="-400" y="252" width="690" height="174" fill="url(#room-kitchen-tiles)" stroke="none"/>
<path d="M-400 252 H290" stroke-width="2"/>`);

// ---------- window with a snowy morning, a gingham valance and a small wreath ----------
add(`<rect x="18" y="124" width="122" height="116" rx="8" fill="${C.cream}"/>
<g clip-path="url(#room-kitchen-glass)" stroke="none">
  <rect x="28" y="134" width="102" height="96" fill="${C.frost}"/>
  <rect x="28" y="176" width="102" height="34" fill="${C.dawn}" opacity=".45"/>
  <circle cx="110" cy="190" r="8" fill="${C.cream}" opacity=".9"/>
  <path d="M28 214 L40 192 L52 214 Z M92 212 L103 194 L114 212 Z M108 214 L117 199 L126 214 Z" fill="${C.frostDeep}"/>
  <path d="M28 216 Q56 204 84 214 T132 210 V232 H28 Z" fill="${C.snow}"/>
  ${[[40, 146], [62, 160], [104, 148], [120, 166], [50, 180], [96, 176], [70, 142], [116, 140]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.8" fill="${C.white}"/>`).join('')}
</g>
<rect x="77" y="134" width="4" height="96" fill="${C.cream}" stroke="none"/>
<rect x="28" y="180" width="102" height="4" fill="${C.cream}" stroke="none"/>
<rect x="28" y="134" width="102" height="96" rx="3" fill="none"/>
<!-- valance: cream with berry stripes and a scalloped hem -->
<path d="M12 118 H146 V132 ${[0, 1, 2, 3, 4, 5].map((i) => `Q${f(146 - 11.2 - 22.33 * i)} 142 ${f(146 - 22.33 * (i + 1))} 132`).join(' ')} Z" fill="${C.cream}"/>
<g stroke="none" fill="${C.berry}">${[22, 44, 66, 88, 110, 132].map((x) => `<rect x="${x - 3}" y="119" width="6" height="12"/>`).join('')}</g>
<path d="M12 118 H146 V132 ${[0, 1, 2, 3, 4, 5].map((i) => `Q${f(146 - 11.2 - 22.33 * i)} 142 ${f(146 - 22.33 * (i + 1))} 132`).join(' ')} Z" fill="none"/>
<rect x="8" y="114" width="142" height="6" rx="3" fill="${C.wood}"/>
<!-- small wreath on the mullion cross -->
<circle cx="79" cy="182" r="12" fill="none" stroke="${C.ink}" stroke-width="10"/>
<circle cx="79" cy="182" r="12" fill="none" stroke="${C.pine}" stroke-width="6.5"/>
<circle cx="79" cy="182" r="12" fill="none" stroke="${C.pineLight}" stroke-width="2.5" stroke-dasharray="2.5 5"/>
${[[69, 176], [89, 177], [72, 192], [88, 190]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.2" fill="${C.berry}" stroke-width="1.25"/>`).join('')}
<path d="M79 194 l-7 -5 v10 z M79 194 l7 -5 v10 z" fill="${C.berry}" stroke-width="1.5"/>
<!-- sill -->
<rect x="8" y="238" width="142" height="12" rx="4" fill="${C.cream}"/>
<!-- F13 cue (candy-jar): a lace doily hanging over the sill edge where the jar stands -->
${cue('doily', 102, 234, 36, 18)}<path d="M102 238 H138 V242 ${[0, 1, 2, 3, 4, 5].map((i) => `Q${f(138 - 3 - 6 * i)} 252 ${f(138 - 6 * (i + 1))} 243`).join(' ')} V238 Z" fill="${C.snow}" stroke-width="1.5"/>
<g fill="${C.oatDeeper}" stroke="none">${[105, 111, 117, 123, 129, 135].map((x) => `<circle cx="${x}" cy="244.5" r="1.1"/>`).join('')}</g>
<ellipse cx="120" cy="238" rx="18" ry="2.6" fill="${C.snow}" stroke-width="1.5"/>`);

// ---------- utensil rail with three medallions + hooks (spots: spoon, spatula, whisk) ----------
// F13 review: medallions 50 apart (snap 25)
const RAIL = [['medal-spoon', 26, UTENSIL.spoon], ['medal-spatula', 76, UTENSIL.spatula], ['medal-whisk', 126, UTENSIL.whisk]];
add(`<rect x="10" y="265" width="138" height="6" rx="3" fill="${C.goldDeep}"/>
<circle cx="10" cy="268" r="4.5" fill="${C.gold}" stroke-width="1.75"/><circle cx="148" cy="268" r="4.5" fill="${C.gold}" stroke-width="1.75"/>
${RAIL.map(([id, x, p]) => `<path d="M${x} 276 V283 a2.6 2.6 0 1 0 2.6 2.6" fill="none" stroke="${C.goldDeep}" stroke-width="2"/>${medal(id, x, 268, p)}`).join('\n')}`);

// ---------- spice rack (spots: three jars) with label plates ----------
// F13 review: slots 48 apart (snap 24); a flat top board (a start zone: things can lie on top of the rack).
const RACK = [['plate-cinnamon', 169, SPICE.cinnamon], ['plate-ginger', 217, SPICE.ginger], ['plate-cloves', 265, SPICE.cloves]];
add(`<rect x="148" y="170" width="138" height="56" rx="3" fill="${C.wood}"/>
<rect x="154" y="178" width="126" height="44" fill="${C.woodDark}"/>
<rect x="144" y="164" width="146" height="8" rx="3" fill="${C.woodLight}"/>
<path d="M150 167.5 H284" stroke="${C.cream}" stroke-width="1.5" opacity=".5"/>
<rect x="145" y="219" width="144" height="9" rx="2.5" fill="${C.woodLight}"/>
${RACK.map(([id, x, p]) => plate(id, x, 220, p)).join('\n')}`);

// ---------- pegboard with cookie-cutter silhouettes (spots: star, tree, bell) ----------
// F13 review: pegs 48 apart (snap 24)
const PEG = [['sil-star', 154, 'star'], ['sil-tree', 202, 'tree'], ['sil-bell', 250, 'bell']];
const holes = [];
for (let y = 262; y <= 310; y += 12) for (let x = 155; x <= 281; x += 12) if (!PEG.some(([, px]) => x > px - 4 && x < px + 34 && y > 262 && y < 306)) holes.push(`<circle cx="${x}" cy="${y}" r="1.3"/>`);
add(`<rect x="148" y="256" width="138" height="58" rx="4" fill="${C.woodLight}"/>
<g fill="${C.wood}" stroke="none">${holes.join('')}</g>
${PEG.map(([id, x, s]) => silhouette(id, x, 274, s)).join('\n')}`);

// ---------- rolling-pin brackets (spot: rolling pin) ----------
const bracket = (id, x) => { cue(id, x, 334, 18, 16); return `<path d="M${x} 334 H${x + 3} A6 6 0 0 0 ${x + 15} 334 H${x + 18} V346 Q${x + 18} 350 ${x + 14} 350 H${x + 4} Q${x} 350 ${x} 346 Z" fill="${C.woodDeep}"/><circle cx="${x + 9}" cy="345" r="1.4" fill="${C.goldDeep}" stroke="none"/>`; };
add(`${bracket('bracket-left', 170)}${bracket('bracket-right', 246)}`);

// ---------- counter run ----------
add(`<rect x="-400" y="424" width="690" height="14" fill="${C.woodLight}"/>
<path d="M-400 428 H288" stroke="${C.cream}" stroke-width="2" opacity=".5"/>`);
// F13 size cue (bowls): three cream-rimmed frost mats, as wide as each bowl's foot (large, medium, small)
const mat = (id, cx, rx) => { cue(id, cx - rx - 1, 418, 2 * rx + 2, 12); return `<ellipse cx="${cx}" cy="424" rx="${rx}" ry="5.5" fill="${C.cream}" stroke-width="1.5"/><ellipse cx="${cx}" cy="424" rx="${rx - 4}" ry="3" fill="${C.frost}" stroke="none"/>`; };
add(`${mat('mat-large', 37, 22)}${mat('mat-medium', 94, 17)}${mat('mat-small', 139, 12)}`);
// cooling rack (spot: baking tray)
add(`${cue('cooling-rack', 158, 410, 74, 14)}<path d="M164 418 v6 M226 418 v6 M176 418 v6 M214 418 v6" stroke-width="2"/>
<rect x="160" y="412" width="70" height="6" rx="2" fill="${C.cream}"/>
<path d="M168 412 v6 M178 412 v6 M188 412 v6 M198 412 v6 M208 412 v6 M218 412 v6" stroke="${C.frostDeep}" stroke-width="1.5"/>
<rect x="160" y="412" width="70" height="6" rx="2" fill="none"/>`);
// open cookie tin, pine with a gold band and a star (spot above it: the lid)
add(`${cue('cookie-tin', 236, 392, 48, 32)}<ellipse cx="260" cy="401" rx="21" ry="5" fill="${C.woodDark}"/>
<circle cx="250" cy="398" r="6" fill="${C.woodLight}" stroke-width="1.5"/><circle cx="263" cy="396" r="6" fill="${C.goldDeep}" stroke-width="1.5"/><circle cx="272" cy="399" r="5" fill="${C.woodLight}" stroke-width="1.5"/>
<g fill="${C.cream}" stroke="none"><circle cx="248" cy="397" r="1"/><circle cx="252" cy="399" r="1"/><circle cx="263" cy="395" r="1.1"/><circle cx="271" cy="398" r="1"/></g>
<path d="M239 401 V420 Q239 424 243 424 H277 Q281 424 281 420 V401 A21 5 0 0 1 239 401 Z" fill="${C.pine}"/>
<rect x="239.5" y="410" width="41" height="4.5" fill="${C.gold}" stroke-width="1.5"/>
<path d="M239 401 A21 5 0 0 0 281 401" fill="none" stroke="${C.cream}" stroke-width="2"/>
<path d="M239 401 A21 5 0 0 0 281 401" fill="none" stroke-width="1"/>`);

// ---------- base cabinets (pine), oven, kick plate ----------
add(`<rect x="-400" y="438" width="548" height="114" fill="${C.pine}"/>
<rect x="14" y="444" width="126" height="26" rx="3" fill="${C.pine}"/>
<rect x="-120" y="444" width="126" height="26" rx="3" fill="${C.pine}"/>
<rect x="14" y="476" width="60" height="70" rx="3" fill="${C.pine}"/><rect x="80" y="476" width="60" height="70" rx="3" fill="${C.pine}"/>
<rect x="-52" y="476" width="60" height="70" rx="3" fill="${C.pine}"/>
<g fill="none" stroke="${C.pineDeep}" stroke-width="2"><rect x="21" y="483" width="46" height="56" rx="2"/><rect x="87" y="483" width="46" height="56" rx="2"/></g>
<g fill="${C.gold}" stroke-width="1.5"><rect x="67" y="454" width="20" height="5" rx="2.5"/><circle cx="66" cy="500" r="3"/><circle cx="88" cy="500" r="3"/></g>
<!-- oven -->
<rect x="148" y="438" width="116" height="114" fill="${C.cream}"/>
<rect x="148" y="440" width="116" height="16" fill="${C.soot}"/>
${[166, 186, 226, 246].map((x) => `<circle cx="${x}" cy="448" r="4.2" fill="${C.cream}" stroke-width="1.5"/>`).join('')}
<circle cx="206" cy="448" r="2.6" fill="${C.ember}" stroke-width="1.25"/>
<rect x="154" y="460" width="104" height="86" rx="5" fill="${C.cream}"/>
<rect x="166" y="482" width="80" height="50" rx="6" fill="${C.soot}"/>
<path d="M172 524 H240" stroke="${C.woodDark}" stroke-width="3"/>
<!-- oven door bar (spot: the tea towel hangs over its middle; snap covers the whole bar) -->
${cue('oven-bar', 158, 462, 96, 12)}<path d="M166 472 V466 M246 472 V466" stroke-width="2.5"/>
<rect x="160" y="463" width="92" height="5" rx="2.5" fill="${C.goldDeep}"/>
<rect x="264" y="438" width="26" height="114" fill="${C.pine}"/>
<rect x="268" y="444" width="18" height="102" rx="3" fill="${C.pine}"/><rect x="275" y="452" width="4" height="16" rx="2" fill="${C.gold}" stroke-width="1.5"/>
<rect x="-400" y="546" width="690" height="10" fill="${C.woodDark}"/>`);

// ---------- fridge (retro, frost-light) ----------
add(`<path d="M290 556 V156 Q290 140 306 140 H392 V556 Z" fill="${C.frostLight}"/>
<path d="M294 222 V158 Q294 144 308 144 H392" fill="none" stroke="${C.cream}" stroke-width="2"/>
<path d="M290 224 H392" stroke-width="2"/>
<rect x="377" y="176" width="6" height="36" rx="3" fill="${C.cream}"/>
<rect x="377" y="234" width="6" height="64" rx="3" fill="${C.cream}"/>
<path d="M296 548 h8 v8 h-8 z M378 548 h8 v8 h-8 z" fill="${C.woodDark}"/>
<!-- poinsettia on top -->
<path d="M322 140 L326 122 H352 L356 140 Z" fill="${C.berryDeep}"/><rect x="323" y="120" width="32" height="6" rx="2" fill="${C.berry}"/>
${[[-90, 14], [-30, 13], [30, 13], [-150, 13], [150, 12], [90, 8]].map(([a, r]) => { const rad = (a * Math.PI) / 180, x = 339 + r * Math.cos(rad), y = 112 + r * 0.7 * Math.sin(rad); return `<path d="M339 112 Q${f((339 + x) / 2 - 4 * Math.sin(rad))} ${f((112 + y) / 2 + 4 * Math.cos(rad))} ${f(x)} ${f(y)} Q${f((339 + x) / 2 + 4 * Math.sin(rad))} ${f((112 + y) / 2 - 4 * Math.cos(rad))} 339 112 Z" fill="${C.berry}" stroke-width="1.5"/>`; }).join('')}
<circle cx="339" cy="112" r="3" fill="${C.gold}" stroke-width="1.25"/>
<!-- kid's drawing on the freezer: a snowman -->
<g transform="rotate(-5 344 180)"><rect x="322" y="154" width="44" height="52" rx="2" fill="${C.cream}" stroke-width="1.75"/>
<g fill="${C.white}" stroke="${C.frostDeep}" stroke-width="1.5"><circle cx="344" cy="188" r="10"/><circle cx="344" cy="171" r="7"/></g>
<path d="M341 170 h1 M346 170 h1" stroke="${C.ink}" stroke-width="1.75"/><path d="M344 173 l5 1.5 l-5 1" fill="${C.ember}" stroke="none"/>
<path d="M336 177 Q344 181 352 177" stroke="${C.berry}" stroke-width="2.5" fill="none"/>
<path d="M326 200 Q344 196 362 200" stroke="${C.frost}" stroke-width="1.5" fill="none"/></g>
<circle cx="344" cy="156" r="4" fill="${C.pine}" stroke-width="1.5"/>
<!-- christmas card on the door (decor), held by a gold magnet -->
<g transform="rotate(4 316 262)"><rect x="301" y="244" width="30" height="38" rx="2" fill="${C.berry}" stroke-width="1.75"/>
<circle cx="316" cy="265" r="7" fill="${C.cream}" stroke-width="1.25"/><rect x="313.5" y="255" width="5" height="4" rx="1" fill="${C.gold}" stroke-width="1.25"/><path d="M310.5 265 Q316 268 321.5 265" fill="none" stroke="${C.berry}" stroke-width="1.5"/></g>
<circle cx="315" cy="245" r="3.6" fill="${C.gold}" stroke-width="1.5"/>
<!-- F13 cue (recipe card): an empty gold clip magnet on the door -->
${cue('recipe-clip', 346, 236, 16, 18)}<rect x="347" y="237" width="14" height="10" rx="3" fill="${C.gold}" stroke-width="1.75"/>
<path d="M349.5 247 V253 M358.5 247 V253" stroke="${C.goldDeep}" stroke-width="3"/><path d="M349.5 247 V253 M358.5 247 V253" stroke-width="1"/>
<circle cx="354" cy="242" r="1.6" fill="${C.cream}" stroke="none"/>
<!-- F13 cue (oven mitts): a magnetic hook on the door -->
${cue('mitt-hook', 332, 356, 16, 16)}<path d="M340 371 V376 a2.6 2.6 0 1 0 2.6 2.6" fill="none" stroke="${C.goldDeep}" stroke-width="2"/>
<circle cx="340" cy="364" r="8" fill="${C.cream}" stroke-width="1.5"/><circle cx="340" cy="364" r="5.6" fill="${C.berry}" stroke="none"/><path d="M340 367 l-3 -3 a1.8 1.8 0 0 1 3 -2 a1.8 1.8 0 0 1 3 2 z" fill="${C.cream}" stroke="none"/>
<!-- lower door: a little photo strip -->
<g transform="rotate(-3 332 476)"><rect x="314" y="448" width="36" height="52" rx="2" fill="${C.cream}" stroke-width="1.75"/>
<rect x="318" y="452" width="28" height="20" rx="1" fill="${C.frost}" stroke-width="1.25"/><path d="M318 468 Q326 460 334 466 T346 464 V472 H318 Z" fill="${C.snow}" stroke="none"/>
<rect x="318" y="476" width="28" height="20" rx="1" fill="${C.dawn}" stroke-width="1.25"/><circle cx="332" cy="484" r="4" fill="${C.berryLight}" stroke="none"/></g>
<circle cx="332" cy="449" r="3.6" fill="${C.frostDeep}" stroke-width="1.5"/>`);

// ---------- floor (terracotta tiles), runner rug ----------
const rows = [556, 576, 600, 630, 666, 708, 756, 812, 876];
add(`<rect x="-400" y="556" width="1190" height="600" fill="${C.floor}" stroke="none"/>
<g stroke="${C.floorLine}" stroke-width="2">${rows.map((y) => `<path d="M-400 ${y} H790"/>`).join('')}
${rows.slice(0, -1).map((y, i) => { const step = 30 + i * 6, off = (i * 13) % step; const xs = []; for (let x = -390 + off; x < 790; x += step) xs.push(`M${x} ${y} V${rows[i + 1]}`); return `<path d="${xs.join(' ')}"/>`; }).join('')}</g>
<rect x="-400" y="552" width="690" height="6" fill="${C.woodDark}" stroke="none"/>
<rect x="24" y="710" width="342" height="88" rx="12" fill="${C.rug}"/>
<rect x="36" y="720" width="318" height="68" rx="8" fill="none" stroke="${C.rugLine}" stroke-width="4"/>
<rect x="48" y="730" width="294" height="48" rx="6" fill="none" stroke="${C.rugLine}" stroke-width="4" stroke-dasharray="1 9"/>`);

// ---------- table (back part: cloth top), gingerbread house, present mat ----------
add(`<rect x="48" y="612" width="256" height="24" rx="8" fill="${C.cream}"/>
<path d="M58 620 H294" stroke="${C.creamDeep}" stroke-width="2"/>`);
// F13 cue (present): a pine placemat with a gold stitched edge on the table
add(`${cue('present-mat', 194, 616, 88, 16)}<rect x="196" y="619" width="84" height="12" rx="3" fill="${C.pine}" stroke-width="1.75"/>
<rect x="199.5" y="622" width="77" height="6" rx="2" fill="none" stroke="${C.gold}" stroke-width="1.5" stroke-dasharray="3 3"/>`);
// gingerbread house (the room's christmas centrepiece; its windows glow in room-lit.svg)
add(`${cue('gingerbread-house', 76, 556, 70, 76)}<rect x="122" y="568" width="9" height="18" fill="${C.wood}"/><rect x="120" y="565" width="13" height="5" rx="1.5" fill="${C.snow}"/>
<rect x="86" y="596" width="50" height="34" fill="${C.woodLight}"/>
<path d="M78 602 L111 566 L144 602 Z" fill="${C.wood}"/>
<path d="M78 602 L111 566 L144 602 L139 606 Q134 600 128 606 Q122 600 116 606 Q111 600 106 606 Q100 600 94 606 Q88 600 83 606 Z" fill="none"/>
<path d="M82 598 L111 568 L140 598" fill="none" stroke="${C.snow}" stroke-width="4"/>
<path d="M78 602 L111 566 L144 602" fill="none" stroke-width="2"/>
<path d="M78 602 Q83 608 88 602 Q94 608 100 602 Q105 608 111 602 Q116 608 122 602 Q127 608 133 602 Q138 608 144 602" fill="none" stroke="${C.snow}" stroke-width="3"/>
${[[96, 590, C.berry], [111, 580, C.pine], [126, 590, C.gold], [104, 594, C.gold], [118, 594, C.berry]].map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="2.6" fill="${c}" stroke-width="1.25"/>`).join('')}
<path d="M104 630 V618 Q104 611 111 611 Q118 611 118 618 V630 Z" fill="${C.woodDeep}"/>
<circle cx="115" cy="621" r="1.2" fill="${C.gold}" stroke="none"/>
<rect x="90" y="610" width="10" height="10" rx="1.5" fill="${C.soot}"/><rect x="122" y="610" width="10" height="10" rx="1.5" fill="${C.soot}"/>
<path d="M95 610 V620 M90 615 H100 M127 610 V620 M122 615 H132" stroke="${C.snow}" stroke-width="1.5"/>
<path d="M90 626 H100 M122 626 H132" stroke="${C.berry}" stroke-width="2.5" stroke-dasharray="2 2"/>`);

// ---------- crate for the decoys (back half: the open inside; the front panel is in room-front.svg) ----------
// F13 review: reads as an open crate: dark inner back wall (18 units above the front rim), side rims, no lid; x <= 386.
add(`<path d="M306 570 H380 L386 592 H300 Z" fill="${C.woodDark}"/>
<path d="M309 576 H377" stroke="${C.woodDeep}" stroke-width="1.5"/>
<path d="M306 570 H380" stroke="${C.wood}" stroke-width="4"/><path d="M306 570 H380" fill="none"/>
<path d="M306 570 L300 592 M380 570 L386 592" stroke="${C.wood}" stroke-width="4"/>`);

const roomSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 390 844" overflow="visible">
<title>Christmas kitchen on baking day</title>
<defs>
  <pattern id="room-kitchen-wall" width="30" height="30" patternUnits="userSpaceOnUse">
    <rect width="30" height="30" fill="${C.oat}"/>
    <path d="M15 4 l3 4 l-3 4 l-3 -4 z" fill="${C.oatDeep}"/>
    <circle cx="0" cy="23" r="1.5" fill="${C.oatDeep}"/><circle cx="30" cy="23" r="1.5" fill="${C.oatDeep}"/>
  </pattern>
  <pattern id="room-kitchen-tiles" width="28" height="16" patternUnits="userSpaceOnUse" y="252">
    <rect width="28" height="16" fill="${C.cream}"/>
    <path d="M0 0.5 H28 M0 8.5 H28 M0.5 0 V8 M14.5 8 V16" stroke="${C.oatDeep}" stroke-width="1.5" fill="none"/>
  </pattern>
  <clipPath id="room-kitchen-glass"><rect x="28" y="134" width="102" height="96" rx="3"/></clipPath>
</defs>
<g stroke="${C.ink}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
${room.join('\n')}
</g>
</svg>
`;

// ---------- lit layer: daylight on the window, oven glow, bulbs, gingerbread windows ----------
const litSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 390 844" overflow="visible">
<title>Kitchen lights (glow layer)</title>
<defs>
  <radialGradient id="lit-kitchen-warm"><stop offset="0" stop-color="${C.flame}" stop-opacity=".7"/><stop offset="1" stop-color="${C.flame}" stop-opacity="0"/></radialGradient>
  <radialGradient id="lit-kitchen-bulb"><stop offset="0" stop-color="${C.glow}" stop-opacity=".95"/><stop offset="1" stop-color="${C.glow}" stop-opacity="0"/></radialGradient>
</defs>
<!-- daylight on the glass, with the wreath on the mullion cut out so it stays saturated when the room is tidy (F13 review) -->
<path d="M31 134 H127 Q130 134 130 137 V227 Q130 230 127 230 H31 Q28 230 28 227 V137 Q28 134 31 134 Z M79 164 A18.5 18.5 0 1 0 79 201 A18.5 18.5 0 1 0 79 164 Z M79 175.5 A6.5 6.5 0 1 1 79 188.5 A6.5 6.5 0 1 1 79 175.5 Z" fill="${C.glowWindow}" fill-rule="evenodd" opacity=".55"/>
<g id="lit-oven">
  <ellipse cx="206" cy="507" rx="78" ry="56" fill="url(#lit-kitchen-warm)"/>
  <rect x="168" y="484" width="76" height="46" rx="5" fill="${C.ember}" opacity=".85"/>
  <rect x="174" y="490" width="64" height="30" rx="4" fill="${C.flame}"/>
  <path d="M176 512 Q190 504 206 512 T236 512" fill="none" stroke="${C.glow}" stroke-width="3" stroke-linecap="round"/>
  <path d="M172 524 H240" stroke="${C.woodDark}" stroke-width="3" stroke-linecap="round"/>
  <circle cx="206" cy="448" r="7" fill="url(#lit-kitchen-bulb)"/>
</g>
${bulbs.map(([x, y]) => `<circle cx="${x}" cy="${y + 2}" r="13" fill="url(#lit-kitchen-bulb)"/>`).join('')}
<g id="lit-gingerbread">
  <circle cx="111" cy="612" r="34" fill="url(#lit-kitchen-warm)"/>
  <rect x="91" y="611" width="8" height="8" rx="1" fill="${C.flame}"/><rect x="123" y="611" width="8" height="8" rx="1" fill="${C.flame}"/>
  <path d="M95 611 V619 M91 615 H99 M127 611 V619 M123 615 H131" stroke="${C.goldDeep}" stroke-width="1.5"/>
</g>
</svg>
`;

// ---------- front layer: table cloth + legs, chair, crate front ----------
const rr = (x, y, w, h, rx, fill, extra = '') => ({ kind: 'rr', x, y, w, h, rx, svg: `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"${extra}/>` });
const deco = (svg) => ({ kind: 'deco', svg });
const poly = (rects, svg) => ({ kind: 'poly', rects, svg });
const hem = (x0, x1, y, n, d) => { const w = (x1 - x0) / n; let p = ''; for (let i = 0; i < n; i++) p += ` Q${f(x1 - w * i - w / 2)} ${y + d} ${f(x1 - w * (i + 1))} ${y}`; return p; };
const CHX = -16; // chair x offset
const FRONT = [
  { id: 'table', shapes: [ // F13 review: not itemsMayRest (the drape hangs; only the table top band, room.svg, holds things)
    // F13 review: shorter drape (hem at y 664, scallops to 668) legs standing at y 726 (the table is behind the rug), for more floor in front of it
    rr(64, 662, 12, 64, 3, C.woodDeep),
    rr(276, 662, 12, 64, 3, C.woodDeep),
    // occluder rect down to the scallop tips (y 668)
    poly([[46, 630, 260, 38]], `<path d="M46 632 Q46 628 50 628 H302 Q306 628 306 632 V664${hem(46, 306, 664, 10, 8)} Z" fill="${C.cream}"/>`),
    deco(`<rect x="47" y="648" width="258" height="8" fill="${C.berry}" stroke="none"/><g fill="${C.cream}" stroke="none">${Array.from({ length: 21 }, (_, i) => `<rect x="${50 + i * 12.4}" y="650" width="4" height="4"/>`).join('')}</g><path d="M47 648 H305 M47 656 H305" stroke-width="1.5"/>`),
    deco(`<path d="M46 632 Q46 628 50 628 H302 Q306 628 306 632 V664${hem(46, 306, 664, 10, 8)} Z" fill="none"/><path d="M70 634 V644 M176 634 V644 M282 634 V644" stroke="${C.creamDeep}" stroke-width="2" fill="none"/>`),
  ] },
  { id: 'chair', itemsMayRest: true, shapes: [ // a flat thing may lie on the seat, in front of the chair back (start zone 7)
    // ladder-back kitchen chair at the left end of the table, partly off screen (F13 review: moved 16 left for floor room)
    rr(4 + CHX, 590, 10, 200, 3, C.wood),
    rr(52 + CHX, 590, 10, 200, 3, C.wood),
    rr(-2 + CHX, 582, 70, 14, 6, C.wood),
    deco(`<path d="M${4 + CHX} 588 H${62 + CHX}" stroke="${C.woodLight}" stroke-width="2.5"/>`),
    rr(12 + CHX, 608, 42, 9, 3, C.woodLight),
    rr(12 + CHX, 630, 42, 9, 3, C.woodLight),
    rr(-6 + CHX, 680, 78, 15, 5, C.wood),
    rr(-2 + CHX, 668, 70, 15, 7, C.pine),
    deco(`<path d="M${4 + CHX} 676 H${62 + CHX}" stroke="${C.pineLight}" stroke-width="2" stroke-dasharray="1 6"/><path d="M${14 + CHX} 695 V700 M${52 + CHX} 695 V700" stroke="${C.woodDeep}" stroke-width="2"/>`),
    rr(4 + CHX, 738, 58, 7, 2, C.woodDeep),
  ] },
  { id: 'crate', shapes: [
    poly([[300, 590, 86, 50]], `<rect x="300" y="590" width="86" height="50" rx="3" fill="${C.woodLight}"/>
<g stroke="${C.woodDeep}" stroke-width="1.5" fill="none"><path d="M302 607 H384 M302 624 H384"/><path d="M310 594 V638 M376 594 V638"/></g>
<path d="M321 615.5 l4 -3 l4 3 l-4 3 z M357 615.5 l4 -3 l4 3 l-4 3 z" fill="${C.berry}" stroke-width="1.25"/>
<path d="M301 591.5 H385" stroke="${C.wood}" stroke-width="3"/>
<rect x="300" y="590" width="86" height="50" rx="3" fill="none"/>`),
  ] },
];
const occluderRects = (sh) => {
  if (sh.kind === 'poly') return sh.rects;
  if (sh.kind !== 'rr') return [];
  const k = Math.round(sh.rx * 0.3);
  return k ? [[sh.x + k, sh.y, sh.w - 2 * k, sh.h], [sh.x, sh.y + k, sh.w, sh.h - 2 * k]] : [[sh.x, sh.y, sh.w, sh.h]];
};
const frontSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 390 844" overflow="visible">
<title>Kitchen front layer: table cloth, chair, crate front</title>
<g stroke="${C.ink}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
${FRONT.map((o) => `<!-- ${o.id} -->\n` + o.shapes.map((sh) => sh.svg).join('\n')).join('\n')}
</g>
</svg>
`;
const geom = {
  _doc: 'Generated by design/scenes/kitchen/gen-room.mjs. occluders: rects [x, y, w, h] of room-front.svg shapes (rounded corners left out). cues: bounding rects of the spot cues drawn in room.svg; no start may cover one.',
  occluders: FRONT.map((o) => ({ id: o.id, ...(o.itemsMayRest ? { itemsMayRest: true } : {}), rects: o.shapes.flatMap(occluderRects) })),
  cues,
};
writeFileSync(new URL('room-geom.json', OUT), JSON.stringify(geom, null, 1) + '\n');
writeFileSync(new URL('room.svg', OUT), roomSvg);
writeFileSync(new URL('room-lit.svg', OUT), litSvg);
writeFileSync(new URL('room-front.svg', OUT), frontSvg);
console.log('kitchen room', roomSvg.length, 'lit', litSvg.length, 'front', frontSvg.length, 'cues', cues.length);
