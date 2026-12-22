// Generates design/assets/room.svg, room-lit.svg and (F12) room-front.svg. Edit this file, not the SVGs, then run:
//   node design/tools/gen-room.mjs && node design/build-preview.mjs
import { writeFileSync } from 'node:fs';
const OUT = new URL('../assets/', import.meta.url).pathname;
const C = {
  ink: '#3B2A2F', cream: '#FFF8EE', oat: '#EBDCC2', oatDeep: '#E2CEAD', oatDeeper: '#CDB28A',
  berry: '#C63F38', berryDeep: '#9E2F2C', berryLight: '#E26A5E',
  pine: '#2F7A5B', pineDeep: '#215C44', pineLight: '#4C9A75',
  gold: '#E9B44C', goldDeep: '#C28A2A', goldLight: '#F6D78A',
  frost: '#7FB0CF', frostDeep: '#4F84A6', frostLight: '#BFDCEC',
  snow: '#F8F5EF', dawn: '#F4C7B0', white: '#FFFFFF', glow: '#FFF1C4', glowCore: '#FFFBEA', glowWindow: '#FFF6DD',
  wood: '#A86E47', woodDeep: '#7E4E31', woodLight: '#C48A5E', woodDark: '#5E3A26',
  floor: '#C79061', floorLine: '#AD774D',
  stone: '#E7D7C1', stoneDeep: '#CFB89B', soot: '#4A3238',
  ember: '#F28C38', flame: '#FFC65A', rug: '#E8D3AF', rugLine: '#D3B585',
};
const f = (n) => +n.toFixed(1);
// F12 cue helpers (docs/design/difficulty.md section 4)
// sibling volume: same body hue and band colour as the book item that belongs next to it
const sibling = (x, y, w, h, body, band) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="${body}"/>
<rect x="${x + 1}" y="${y + 5}" width="${w - 2}" height="4" fill="${band}" stroke="none"/><rect x="${x + 1}" y="${y + h - 10}" width="${w - 2}" height="4" fill="${band}" stroke="none"/>
<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="none"/>`;
// bauble bow: a small ribbon bow on the branch in the hue of the bauble that hangs there (cx = spot x + 17, top = spot y)
const bow = (cx, top, fill) => `<path d="M${cx} ${top} l-7 -5 v9 z M${cx} ${top} l7 -5 v9 z" fill="${fill}" stroke-width="1.5"/><circle cx="${cx}" cy="${top}" r="2.2" fill="${fill}" stroke-width="1.5"/>`;
// hook stud: an enamel stud on the mantel front, in the hue of the stocking that hangs below it
const stud = (cx, fill) => `<circle cx="${cx}" cy="324" r="4.5" fill="${fill}" stroke-width="1.5"/>`;
// card on the sill (decor, flat): x, width, height, hue. Sill top is y 244.
const sillCard = (x, w, h, fill) => `<rect x="${x}" y="${244 - h}" width="${w}" height="${h}" rx="2" fill="${fill}" stroke-width="1.75"/>`;
const WINDOW_DY = -22;

function tier(cx, ay, by, w) {
  const xs = [cx + w, cx + w / 3, cx - w / 3, cx - w];
  let d = `M${cx} ${ay} L${xs[0]} ${by}`;
  for (let i = 0; i < 3; i++) d += ` Q${f((xs[i] + xs[i + 1]) / 2)} ${by + 12} ${f(xs[i + 1])} ${by}`;
  d += ' Z';
  // shade: right third-ish of the tier
  const shade = `M${cx + 3} ${ay + 8} L${f(xs[0] - 1)} ${by - 1} Q${f((xs[0] + xs[1]) / 2)} ${by + 11} ${f(xs[1])} ${by} Q${f(cx + w / 6)} ${by - 10} ${f(cx + w * 0.22)} ${by - 18} Z`;
  return `<path d="${d}" fill="${C.pine}"/>
    <path d="${shade}" fill="${C.pineDeep}" stroke="none" opacity=".85"/>
    <path d="M${cx - 6} ${ay + 16} L${f(cx - w * 0.55)} ${f(by - 10)}" stroke="${C.pineLight}" stroke-width="3" fill="none"/>
    <path d="${d}" fill="none"/>`;
}
const bulbs = {
  t1: [[78.4, 343.2], [95.4, 347.6], [111.5, 346.0], [128.0, 338.4]],
  t2: [[63.1, 415.5], [83.1, 421.2], [103.9, 421.3], [125.5, 415.8], [146.8, 405.3]],
  t3: [[47.2, 483.8], [69.5, 491.7], [92.5, 494.4], [116.3, 492.0], [140.9, 484.4], [164.8, 472.4]],
};
const bulbColors = [C.berryLight, C.goldLight, C.frostLight];
const allBulbs = [...bulbs.t1, ...bulbs.t2, ...bulbs.t3];
const garlandBulbs = [[15, 110], [125, 110], [235, 110], [345, 110], [-95, 110], [455, 110]];

const room = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 390 844" overflow="visible">
<title>Christmas living room, the morning after the party</title>
<defs>
  <pattern id="room-wallpaper" width="32" height="40" patternUnits="userSpaceOnUse">
    <rect width="32" height="40" fill="${C.oat}"/>
    <rect width="12" height="40" fill="${C.oatDeep}"/>
    <circle cx="22" cy="10" r="1.6" fill="${C.oatDeep}"/>
    <circle cx="22" cy="30" r="1.6" fill="${C.oatDeep}"/>
  </pattern>
  <clipPath id="room-glass"><rect x="40" y="150" width="110" height="110" rx="4"/></clipPath>
</defs>
<g stroke="${C.ink}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">

<!-- wall + bleed (art extends past the viewBox so letterboxing shows wall, not a bar) -->
<rect x="-400" y="-400" width="1190" height="962" fill="url(#room-wallpaper)" stroke="none"/>
<rect x="-400" y="-400" width="1190" height="484" fill="${C.oatDeeper}" stroke="none"/>
<rect x="-400" y="80" width="1190" height="10" fill="${C.cream}"/>

<!-- garland swag along the top (sits behind the header) -->
<path d="M-150 90 Q-95 124 -40 90 T70 90 T180 90 T290 90 T400 90 T510 90" fill="none" stroke="${C.pineDeep}" stroke-width="11"/>
<path d="M-150 90 Q-95 124 -40 90 T70 90 T180 90 T290 90 T400 90 T510 90" fill="none" stroke="${C.pine}" stroke-width="6" stroke-dasharray="2 7"/>
${garlandBulbs.map(([x, y], i) => `<rect x="${x - 2.5}" y="${y - 5}" width="5" height="4" rx="1" fill="${C.goldDeep}" stroke-width="1.5"/><ellipse cx="${x}" cy="${y + 4}" rx="4" ry="5.5" fill="${bulbColors[(i + 1) % 3]}" stroke-width="1.5"/>`).join('\n')}
${[-40, 70, 180, 290, 400].map((x) => `<path d="M${x} 92 l-8 -6 v10 z M${x} 92 l8 -6 v10 z" fill="${C.berry}" stroke-width="1.5"/><circle cx="${x}" cy="92" r="2.5" fill="${C.berryDeep}" stroke-width="1.5"/>`).join('\n')}

<!-- floor -->
<rect x="-400" y="560" width="1190" height="600" fill="${C.floor}" stroke="none"/>
<g stroke="${C.floorLine}" stroke-width="2">
  ${[596, 636, 680, 728, 780, 836, 896].map((y) => `<path d="M-400 ${y} H790"/>`).join('')}
  ${[[596, 636, [40, 190, 330]], [636, 680, [110, 260]], [680, 728, [-10, 180, 360]], [728, 780, [70, 240]], [780, 836, [20, 150, 310]], [836, 896, [100, 270]], [562, 596, [90, 250, 380]]].map(([a, b, xs]) => xs.map((x) => `<path d="M${x} ${a} V${b}"/>`).join('')).join('')}
</g>
<rect x="-400" y="546" width="1190" height="16" fill="${C.cream}"/>

<!-- window: snowy pre-dawn (room-lit.svg brightens the glass). Lifted 22 units so the sill clears the tree star (y259) -->
<g transform="translate(0 ${WINDOW_DY})">
<rect x="30" y="140" width="130" height="130" rx="8" fill="${C.cream}"/>
<g clip-path="url(#room-glass)" stroke="none">
  <rect x="40" y="150" width="110" height="110" fill="${C.frost}"/>
  <rect x="40" y="200" width="110" height="40" fill="${C.dawn}" opacity=".45"/>
  <circle cx="68" cy="214" r="10" fill="${C.cream}" opacity=".9"/>
  <path d="M40 232 L52 212 L64 232 Z M118 228 L131 205 L144 228 Z M132 232 L141 216 L150 232 Z" fill="${C.frostDeep}"/>
  <path d="M40 238 Q72 222 104 234 T156 228 V262 H40 Z" fill="${C.snow}"/>
  ${[[52, 162], [74, 176], [116, 160], [136, 180], [88, 196], [58, 190], [128, 196], [104, 172], [142, 164]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.8" fill="${C.white}"/>`).join('')}
</g>
<rect x="93" y="150" width="4" height="110" fill="${C.cream}" stroke="none"/>
<rect x="40" y="203" width="110" height="4" fill="${C.cream}" stroke="none"/>
<rect x="40" y="150" width="110" height="110" rx="4" fill="none"/>
<rect x="22" y="266" width="146" height="12" rx="4" fill="${C.cream}"/>
</g>

<!-- F12 card row on the sill: decor cards with two gaps, a narrow one (card-tall) and a wide one (card-wide) -->
${sillCard(27, 18, 24, C.frostLight)}${sillCard(76, 17, 22, C.goldLight)}${sillCard(136, 18, 26, C.berryLight)}
<path d="M31 230 h10 M80 232 h9 M140 228 h10" stroke-width="1.5"/>
<!-- wreath -->
<path d="M187 150 V184" stroke="${C.berryDeep}" stroke-width="2"/>
<circle cx="187" cy="205" r="18" fill="none" stroke="${C.ink}" stroke-width="13"/>
<circle cx="187" cy="205" r="18" fill="none" stroke="${C.pine}" stroke-width="9"/>
<circle cx="187" cy="205" r="18" fill="none" stroke="${C.pineLight}" stroke-width="3" stroke-dasharray="3 6"/>
${[[172, 196], [200, 194], [178, 219], [203, 214]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6" fill="${C.berry}" stroke-width="1.5"/>`).join('')}
<path d="M187 223 l-9 -6 v12 z M187 223 l9 -6 v12 z" fill="${C.berry}" stroke-width="1.5"/>
<path d="M185 225 l-5 11 M189 225 l5 11" stroke="${C.berryDeep}" stroke-width="2.5"/>

<!-- F12 photo spot: a nail and a paler patch of wallpaper where the frame hung (spot wall-frame 172,242 30x38) -->
<rect x="174" y="248" width="26" height="30" rx="3" fill="${C.cream}" stroke="none" opacity=".6"/>
<path d="M174 251 V275 Q174 278 177 278 H197 Q200 278 200 275" fill="none" stroke="${C.oatDeeper}" stroke-width="1.5"/>
<circle cx="187" cy="245" r="2" fill="${C.goldDeep}" stroke-width="1.5"/>
<!-- bookshelf. Target gaps (see targets.json): top shelf x272-306 holds shelf-top x274-298; bottom shelf x272-332 holds shelf-bottom-1 x276-300 and shelf-bottom-2 x304-328 (4 units clear on every side) -->
<rect x="214" y="140" width="160" height="152" rx="6" fill="${C.wood}"/>
<rect x="222" y="148" width="144" height="136" fill="${C.woodDark}"/>
<rect x="214" y="210" width="160" height="10" rx="2" fill="${C.woodLight}"/>
<rect x="214" y="282" width="160" height="10" rx="2" fill="${C.woodLight}"/>
<!-- top shelf decor books -->
<rect x="225" y="162" width="16" height="48" rx="2" fill="${C.gold}"/>
<rect x="241" y="156" width="17" height="54" rx="2" fill="${C.oatDeeper}"/>
<path d="M229 170 h8 M229 200 h8 M245 166 h9 M245 200 h9" stroke-width="1.5"/>
<!-- F12 series cue: the red volume's sibling stands left of its gap (berry, gold bands like book-red) -->
${sibling(258, 160, 14, 50, C.berry, C.gold)}
<!-- snow globe -->
<rect x="306" y="200" width="28" height="10" rx="3" fill="${C.woodDeep}"/>
<circle cx="320" cy="187" r="14" fill="${C.frostLight}"/>
<path d="M309 194 Q320 188 331 194 L331 196 Q320 201 309 196 Z" fill="${C.snow}" stroke="none"/>
<path d="M320 178 l5 10 h-10 z" fill="${C.pine}" stroke-width="1.5"/>
<path d="M312 180 a9 9 0 0 1 6 -6" stroke="${C.white}" stroke-width="2" fill="none"/>
<!-- upright decor book (oat tone: no item uses it, so it never reads as "put me away") -->
<rect x="344" y="162" width="14" height="48" rx="2" fill="${C.oatDeeper}"/>
<path d="M347 170 h8 M347 200 h8" stroke-width="1.5"/>
<!-- bottom shelf decor -->
<rect x="226" y="270" width="30" height="12" rx="2" fill="${C.oatDeeper}"/>
<rect x="229" y="259" width="25" height="11" rx="2" fill="${C.woodLight}"/>
<path d="M231 276 h20 M233 264 h17" stroke-width="1.5"/>
<!-- F12 series cues: green sibling left of shelf-bottom-1, blue sibling right of shelf-bottom-2 -->
${sibling(258, 234, 14, 48, C.pine, C.gold)}
${sibling(332, 232, 15, 50, C.frost, C.cream)}
<rect x="347" y="238" width="15" height="44" rx="2" fill="${C.goldDeep}"/>
<path d="M351 246 h7" stroke-width="1.5"/>

<!-- fireplace -->
<rect x="214" y="330" width="160" height="230" fill="${C.stone}"/>
<g stroke="${C.stoneDeep}" stroke-width="2">
  <path d="M216 372 H372 M216 414 H372 M216 456 H372 M216 498 H372 M216 540 H372"/>
  <path d="M250 332 V372 M330 332 V372 M232 372 V414 M292 372 V414 M352 372 V414 M236 414 V456 M352 414 V456 M232 456 V498 M356 456 V498 M236 498 V540 M352 498 V540"/>
</g>
<rect x="214" y="330" width="160" height="230" fill="none"/>
<path d="M248 560 V454 Q248 420 294 420 Q340 420 340 454 V560 Z" fill="${C.soot}"/>
<path d="M258 560 V460 Q258 432 294 432 Q330 432 330 460 V560 Z" fill="${C.ink}" stroke="none" opacity=".55"/>
<!-- logs + embers (fire itself lives in room-lit.svg) -->
<rect x="262" y="536" width="64" height="12" rx="6" fill="${C.woodDeep}" transform="rotate(-8 294 542)"/>
<rect x="262" y="536" width="64" height="12" rx="6" fill="${C.wood}" transform="rotate(8 294 542)"/>
<path d="M276 552 h36" stroke="${C.ember}" stroke-width="3"/>
<circle cx="286" cy="530" r="2" fill="${C.ember}" stroke="none"/><circle cx="304" cy="528" r="1.6" fill="${C.ember}" stroke="none"/>
<rect x="204" y="554" width="180" height="16" rx="4" fill="${C.stoneDeep}"/>
<!-- F12 toy stand on the hearth (spot hearth-stand: the toy soldier) -->
<ellipse cx="357" cy="553" rx="14" ry="4.5" fill="${C.woodDeep}"/>
<path d="M343 553 v4 a14 4.5 0 0 0 28 0 v-4" fill="${C.woodDeep}"/>
<!-- mantel -->
<rect x="202" y="316" width="184" height="16" rx="4" fill="${C.wood}"/>
<path d="M206 320 H382" stroke="${C.woodLight}" stroke-width="2.5"/>
<!-- stocking hooks (targets hang from these) -->
<path d="M252 332 v6 a3 3 0 0 0 6 0" fill="none" stroke="${C.goldDeep}" stroke-width="2.5"/>
<path d="M294 332 v6 a3 3 0 0 0 6 0" fill="none" stroke="${C.goldDeep}" stroke-width="2.5"/>
<path d="M336 332 v6 a3 3 0 0 0 6 0" fill="none" stroke="${C.goldDeep}" stroke-width="2.5"/>
<!-- F12 hook studs: berry (red stocking), frost (frost stocking), pine (green stocking) -->
${stud(255, C.berry)}${stud(297, C.frost)}${stud(339, C.pine)}
<!-- candles on the mantel -->
<!-- F12: empty brass candle dish (spot mantel-candle, the pillar candle item goes here) -->
<path d="M205 316 Q205 311 213 311 Q221 311 221 316 Z" fill="${C.gold}" stroke-width="1.75"/><path d="M213 311 v-4" stroke-width="1.75"/>
<rect x="367" y="300" width="10" height="16" rx="2" fill="${C.cream}"/>
<path d="M372 300 v-4"/>

<!-- rug -->
<ellipse cx="200" cy="718" rx="180" ry="70" fill="${C.rug}"/>
<ellipse cx="200" cy="718" rx="160" ry="56" fill="none" stroke="${C.rugLine}" stroke-width="4"/>
<ellipse cx="200" cy="718" rx="136" ry="44" fill="none" stroke="${C.rugLine}" stroke-width="4" stroke-dasharray="1 9"/>
<ellipse cx="200" cy="718" rx="110" ry="32" fill="none" stroke="${C.rugLine}" stroke-width="4"/>

<!-- christmas tree -->
${tier(105, 372, 520, 86)}
${tier(105, 316, 440, 66)}
${tier(105, 278, 366, 44)}
<g fill="none" stroke="${C.goldLight}" stroke-width="2">
  <path d="M72 340 Q104 358 134 334"/>
  <path d="M56 412 Q100 436 152 402"/>
  <path d="M40 480 Q100 514 172 468"/>
</g>
${allBulbs.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="3" fill="${bulbColors[i % 3]}" stroke-width="1.5"/>`).join('')}
<circle cx="112" cy="303" r="4.5" fill="${C.gold}" stroke-width="1.5"/>
<circle cx="124" cy="384" r="5" fill="${C.frost}" stroke-width="1.5"/>
<circle cx="104" cy="464" r="5" fill="${C.berry}" stroke-width="1.5"/>
<circle cx="152" cy="502" r="5" fill="${C.gold}" stroke-width="1.5"/>
<!-- F12 bauble bows: one per tree spot, in the hue of the bauble that hangs there -->
${bow(105, 318, C.cream)}${bow(87, 380, C.berry)}${bow(135, 428, C.gold)}${bow(77, 470, C.frost)}
<polygon points="105.0,259.0 109.0,268.5 119.3,269.4 111.5,276.1 113.8,286.1 105.0,280.8 96.2,286.1 98.5,276.1 90.7,269.4 101.0,268.5" fill="${C.gold}"/>
<path d="M101 268 l-3 5" stroke="${C.white}" stroke-width="2" opacity=".7"/>
<!-- short wooden planter: bottom at y556, 10 units above the present target (y566) -->
<rect x="97" y="516" width="16" height="20" fill="${C.woodDeep}"/>
<path d="M86 538 H124 L120 556 H90 Z" fill="${C.wood}"/>
<path d="M86 538 H124 L120 556 H90 Z" fill="none"/>
<rect x="82" y="531" width="46" height="9" rx="3" fill="${C.woodLight}"/>


<!-- F12 basket (back half: the opening). The front half is in room-front.svg; decoys placed in the basket sit between the two -->
<ellipse cx="342" cy="588" rx="40" ry="9" fill="${C.woodDark}"/>
</g>
</svg>
`;

// Glow layer: same viewBox, transparent everywhere except lights. Opacity follows progress.
const lit = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 390 844" overflow="visible">
<title>Room lights (glow layer)</title>
<defs>
  <radialGradient id="lit-warm"><stop offset="0" stop-color="${C.flame}" stop-opacity=".75"/><stop offset="1" stop-color="${C.flame}" stop-opacity="0"/></radialGradient>
  <radialGradient id="lit-bulb"><stop offset="0" stop-color="${C.glow}" stop-opacity=".95"/><stop offset="1" stop-color="${C.glow}" stop-opacity="0"/></radialGradient>
</defs>
<g transform="translate(0 ${WINDOW_DY})"><rect x="40" y="150" width="110" height="110" rx="4" fill="${C.glowWindow}" opacity=".55"/></g>
<ellipse cx="294" cy="520" rx="120" ry="110" fill="url(#lit-warm)"/>
<circle cx="105" cy="272" r="30" fill="url(#lit-bulb)"/>
${allBulbs.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9" fill="url(#lit-bulb)"/>`).join('')}
${garlandBulbs.map(([x, y]) => `<circle cx="${x}" cy="${y + 4}" r="13" fill="url(#lit-bulb)"/>`).join('')}
<circle cx="372" cy="292" r="18" fill="url(#lit-bulb)"/>
<g stroke="none">
  <path d="M294 466 C312 490 326 506 324 527 C322 547 307 554 294 554 C281 554 264 547 264 528 C264 511 277 504 281 491 C287 500 289 504 291 504 C291 492 287 481 294 466 Z" fill="${C.ember}"/>
  <path d="M294 494 C305 509 312 520 310 534 C308 547 301 552 294 552 C287 552 278 547 278 536 C278 525 285 520 287 512 C291 518 293 518 294 494 Z" fill="${C.flame}"/>
  <path d="M294 520 C300 528 302 534 301 540 C300 546 297 549 294 549 C291 549 287 546 287 541 C287 535 291 531 294 520 Z" fill="${C.glow}"/>
  <path d="M372 285 C378 292 379 295 372 298 C365 295 366 292 372 285 Z" fill="${C.flame}"/>
</g>
${allBulbs.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="2" fill="${C.glowCore}"/>`).join('')}
</svg>
`;

// F12 front layer: room art drawn ABOVE items whose start.layer is "back" (and decoys placed in the basket),
// below every other item. Same viewBox. Its outline is mirrored as rects in targets.json "occluders" for check-layout.
const front = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 390 844" overflow="visible">
<title>Room front layer: armchair, coffee table, basket front</title>
<g stroke="${C.ink}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
<!-- armchair, bottom-left, runs off the left edge (bleed). Seat top y 762 (spot armchair-seat: the teddy) -->
<path d="M-70 770 V724 Q-70 700 -46 700 H48 Q72 700 72 724 V770 Z" fill="${C.frostDeep}"/>
<rect x="-54" y="712" width="112" height="56" rx="14" fill="${C.frost}"/>
<rect x="-60" y="760" width="130" height="24" rx="10" fill="${C.frost}"/>
<rect x="-70" y="780" width="172" height="80" rx="8" fill="${C.frostDeep}"/>
<path d="M-70 800 H102" stroke="${C.cream}" stroke-width="2.5" stroke-dasharray="1 7"/>
<rect x="62" y="730" width="38" height="98" rx="16" fill="${C.frostDeep}"/>
<ellipse cx="81" cy="738" rx="19" ry="8" fill="${C.frost}"/>
<!-- coffee table with coasters (mug targets) and cookie plate (moved here from room.svg in F12) -->
<rect x="122" y="662" width="12" height="46" rx="3" fill="${C.woodDeep}"/>
<rect x="266" y="662" width="12" height="46" rx="3" fill="${C.woodDeep}"/>
<rect x="128" y="688" width="144" height="8" rx="2" fill="${C.wood}"/>
<rect x="108" y="652" width="184" height="14" rx="5" fill="${C.woodLight}"/>
<path d="M114 657 H286" stroke="${C.cream}" stroke-width="2" opacity=".5"/>
<!-- F12 coaster cue: coaster hue = mug body hue (cream for the cocoa mug, berry for the candy-stripe mug) -->
<ellipse cx="149" cy="652" rx="19" ry="3.5" fill="${C.cream}" stroke-width="1.5"/>
<ellipse cx="245" cy="652" rx="19" ry="3.5" fill="${C.berry}" stroke-width="1.5"/>
<ellipse cx="197" cy="650" rx="18" ry="4.5" fill="${C.cream}" stroke-width="1.5"/>
<circle cx="190" cy="643" r="6" fill="${C.woodLight}" stroke-width="1.5"/>
<circle cx="203" cy="644" r="6" fill="${C.goldDeep}" stroke-width="1.5"/>
<circle cx="189" cy="642" r="1" fill="${C.woodDark}" stroke="none"/><circle cx="204" cy="643" r="1" fill="${C.woodDark}" stroke="none"/>
<!-- basket front half -->
<path d="M302 588 Q342 600 382 588 L376 622 Q374 628 366 628 H318 Q310 628 308 622 Z" fill="${C.woodLight}"/>
<g stroke="${C.woodDeep}" stroke-width="1.5" fill="none"><path d="M304 600 Q342 611 380 600 M306 612 Q342 622 378 612"/><path d="M318 594 v32 M330 596 v32 M342 597 v31 M354 596 v32 M366 594 v32"/></g>
<path d="M302 588 Q342 600 382 588 L376 622 Q374 628 366 628 H318 Q310 628 308 622 Z" fill="none"/>
<path d="M302 588 Q342 600 382 588" fill="none" stroke="${C.ink}" stroke-width="7"/>
<path d="M302 588 Q342 600 382 588" fill="none" stroke="${C.wood}" stroke-width="3"/>
</g>
</svg>
`;
writeFileSync(OUT + 'room-front.svg', front);
writeFileSync(OUT + 'room.svg', room);
writeFileSync(OUT + 'room-lit.svg', lit);
console.log('ok', room.length, lit.length);
