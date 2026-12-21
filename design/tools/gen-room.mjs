// Generates design/assets/room.svg and room-lit.svg. Edit this file, not the SVGs, then run:
//   node design/tools/gen-room.mjs && node design/build-preview.mjs
import { writeFileSync } from 'node:fs';
const OUT = new URL('../assets/', import.meta.url).pathname;
const C = {
  ink: '#3B2A2F', cream: '#FFF8EE', oat: '#EBDCC2', oatDeep: '#E2CEAD', oatDeeper: '#CDB28A',
  berry: '#C63F38', berryDeep: '#9E2F2C', berryLight: '#E26A5E',
  pine: '#2F7A5B', pineDeep: '#215C44', pineLight: '#4C9A75',
  gold: '#E9B44C', goldDeep: '#C28A2A', goldLight: '#F6D78A',
  frost: '#7FB0CF', frostDeep: '#4F84A6', frostLight: '#BFDCEC',
  snow: '#F8F5EF', dawn: '#F4C7B0',
  wood: '#A86E47', woodDeep: '#7E4E31', woodLight: '#C48A5E', woodDark: '#5E3A26',
  floor: '#C79061', floorLine: '#AD774D',
  stone: '#E7D7C1', stoneDeep: '#CFB89B', soot: '#4A3238',
  ember: '#F28C38', flame: '#FFC65A', rug: '#E8D3AF', rugLine: '#D3B585',
};
const f = (n) => +n.toFixed(1);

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

<!-- window: snowy dawn -->
<rect x="30" y="140" width="130" height="130" rx="8" fill="${C.cream}"/>
<g clip-path="url(#room-glass)" stroke="none">
  <rect x="40" y="150" width="110" height="110" fill="${C.frostLight}"/>
  <rect x="40" y="200" width="110" height="40" fill="${C.dawn}" opacity=".7"/>
  <circle cx="68" cy="214" r="10" fill="${C.cream}" opacity=".9"/>
  <path d="M40 232 L52 212 L64 232 Z M118 228 L131 205 L144 228 Z M132 232 L141 216 L150 232 Z" fill="${C.frostDeep}"/>
  <path d="M40 238 Q72 222 104 234 T156 228 V262 H40 Z" fill="${C.snow}"/>
  ${[[52, 162], [74, 176], [116, 160], [136, 180], [88, 196], [58, 190], [128, 196], [104, 172], [142, 164]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.8" fill="#fff"/>`).join('')}
</g>
<rect x="93" y="150" width="4" height="110" fill="${C.cream}" stroke="none"/>
<rect x="40" y="203" width="110" height="4" fill="${C.cream}" stroke="none"/>
<rect x="40" y="150" width="110" height="110" rx="4" fill="none"/>
<rect x="22" y="266" width="146" height="12" rx="4" fill="${C.cream}"/>

<!-- wreath -->
<path d="M187 150 V184" stroke="${C.berryDeep}" stroke-width="2"/>
<circle cx="187" cy="205" r="18" fill="none" stroke="${C.ink}" stroke-width="13"/>
<circle cx="187" cy="205" r="18" fill="none" stroke="${C.pine}" stroke-width="9"/>
<circle cx="187" cy="205" r="18" fill="none" stroke="${C.pineLight}" stroke-width="3" stroke-dasharray="3 6"/>
${[[172, 196], [200, 194], [178, 219], [203, 214]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6" fill="${C.berry}" stroke-width="1.5"/>`).join('')}
<path d="M187 223 l-9 -6 v12 z M187 223 l9 -6 v12 z" fill="${C.berry}" stroke-width="1.5"/>
<path d="M185 225 l-5 11 M189 225 l5 11" stroke="${C.berryDeep}" stroke-width="2.5"/>

<!-- bookshelf (target gaps: top shelf x274-298, bottom shelf x278-326) -->
<rect x="214" y="140" width="160" height="152" rx="6" fill="${C.wood}"/>
<rect x="222" y="148" width="144" height="136" fill="${C.woodDark}"/>
<rect x="214" y="210" width="160" height="10" rx="2" fill="${C.woodLight}"/>
<rect x="214" y="282" width="160" height="10" rx="2" fill="${C.woodLight}"/>
<!-- top shelf decor books -->
<rect x="225" y="162" width="16" height="48" rx="2" fill="${C.gold}"/>
<rect x="241" y="156" width="17" height="54" rx="2" fill="${C.frostDeep}"/>
<rect x="258" y="166" width="14" height="44" rx="2" fill="${C.pineLight}"/>
<path d="M229 170 h8 M229 200 h8 M245 166 h9 M245 200 h9 M262 174 h6" stroke-width="1.5"/>
<!-- snow globe -->
<rect x="306" y="200" width="28" height="10" rx="3" fill="${C.woodDeep}"/>
<circle cx="320" cy="187" r="14" fill="${C.frostLight}"/>
<path d="M309 194 Q320 188 331 194 L331 196 Q320 201 309 196 Z" fill="${C.snow}" stroke="none"/>
<path d="M320 178 l5 10 h-10 z" fill="${C.pine}" stroke-width="1.5"/>
<path d="M312 180 a9 9 0 0 1 6 -6" stroke="#fff" stroke-width="2" fill="none"/>
<!-- leaning book -->
<rect x="346" y="160" width="14" height="50" rx="2" fill="${C.berry}" transform="rotate(12 346 210)"/>
<!-- bottom shelf decor -->
<rect x="226" y="270" width="46" height="12" rx="2" fill="${C.frost}"/>
<rect x="230" y="259" width="40" height="11" rx="2" fill="${C.berryLight}"/>
<path d="M232 276 h34 M236 264 h28" stroke-width="1.5"/>
<rect x="332" y="232" width="15" height="50" rx="2" fill="${C.goldDeep}"/>
<rect x="347" y="238" width="15" height="44" rx="2" fill="${C.pineDeep}"/>
<path d="M336 240 h7 M336 272 h7 M351 246 h7" stroke-width="1.5"/>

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
<!-- mantel -->
<rect x="202" y="316" width="184" height="16" rx="4" fill="${C.wood}"/>
<path d="M206 320 H382" stroke="${C.woodLight}" stroke-width="2.5"/>
<!-- stocking hooks (targets hang from these) -->
<path d="M252 332 v6 a3 3 0 0 0 6 0" fill="none" stroke="${C.goldDeep}" stroke-width="2.5"/>
<path d="M336 332 v6 a3 3 0 0 0 6 0" fill="none" stroke="${C.goldDeep}" stroke-width="2.5"/>
<!-- candles on the mantel -->
<rect x="209" y="296" width="10" height="20" rx="2" fill="${C.cream}"/>
<path d="M214 296 v-4"/>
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
<polygon points="105.0,259.0 109.0,268.5 119.3,269.4 111.5,276.1 113.8,286.1 105.0,280.8 96.2,286.1 98.5,276.1 90.7,269.4 101.0,268.5" fill="${C.gold}"/>
<path d="M101 268 l-3 5" stroke="#fff" stroke-width="2" opacity=".7"/>
<rect x="96" y="516" width="18" height="22" fill="${C.woodDeep}"/>
<path d="M80 540 H130 L125 576 H85 Z" fill="${C.berry}"/>
<path d="M118 540 H130 L125 576 H116 Z" fill="${C.berryDeep}" stroke="none"/>
<path d="M80 540 H130 L125 576 H85 Z" fill="none"/>
<rect x="75" y="532" width="60" height="11" rx="3" fill="${C.berryLight}"/>

<!-- decor gift (always there, not an item) -->
<rect x="22" y="562" width="42" height="30" rx="3" fill="${C.pine}"/>
<rect x="20" y="555" width="46" height="10" rx="3" fill="${C.pineLight}"/>
<path d="M43 555 V592" stroke="${C.gold}" stroke-width="5" stroke-linecap="butt"/>
<path d="M43 555 V592" stroke-width="1.5" stroke-dasharray="0"/>
<path d="M43 556 c-4 -8 -12 -6 -10 -1 c1 2 6 2 10 1 z M43 556 c4 -8 12 -6 10 -1 c-1 2 -6 2 -10 1 z" fill="${C.gold}" stroke-width="1.5"/>
<rect x="20" y="555" width="46" height="10" rx="3" fill="none"/>
<rect x="22" y="565" width="42" height="27" rx="3" fill="none"/>

<!-- coffee table with coasters (mug targets) and cookie plate -->
<rect x="122" y="662" width="12" height="46" rx="3" fill="${C.woodDeep}"/>
<rect x="266" y="662" width="12" height="46" rx="3" fill="${C.woodDeep}"/>
<rect x="128" y="688" width="144" height="8" rx="2" fill="${C.wood}"/>
<rect x="108" y="652" width="184" height="14" rx="5" fill="${C.woodLight}"/>
<path d="M114 657 H286" stroke="${C.cream}" stroke-width="2" opacity=".5"/>
<ellipse cx="149" cy="652" rx="19" ry="3.5" fill="${C.frost}" stroke-width="1.5"/>
<ellipse cx="245" cy="652" rx="19" ry="3.5" fill="${C.frost}" stroke-width="1.5"/>
<ellipse cx="197" cy="650" rx="18" ry="4.5" fill="${C.cream}" stroke-width="1.5"/>
<circle cx="190" cy="643" r="6" fill="${C.woodLight}" stroke-width="1.5"/>
<circle cx="203" cy="644" r="6" fill="${C.goldDeep}" stroke-width="1.5"/>
<circle cx="189" cy="642" r="1" fill="${C.woodDark}" stroke="none"/><circle cx="204" cy="643" r="1" fill="${C.woodDark}" stroke="none"/>
</g>
</svg>
`;

// Glow layer: same viewBox, transparent everywhere except lights. Opacity follows progress.
const lit = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 390 844" overflow="visible">
<title>Room lights (glow layer)</title>
<defs>
  <radialGradient id="lit-warm"><stop offset="0" stop-color="${C.flame}" stop-opacity=".75"/><stop offset="1" stop-color="${C.flame}" stop-opacity="0"/></radialGradient>
  <radialGradient id="lit-bulb"><stop offset="0" stop-color="#FFF1C4" stop-opacity=".95"/><stop offset="1" stop-color="#FFF1C4" stop-opacity="0"/></radialGradient>
</defs>
<rect x="40" y="150" width="110" height="110" rx="4" fill="#FFF6DD" opacity=".35"/>
<ellipse cx="294" cy="520" rx="120" ry="110" fill="url(#lit-warm)"/>
<circle cx="105" cy="272" r="30" fill="url(#lit-bulb)"/>
${allBulbs.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9" fill="url(#lit-bulb)"/>`).join('')}
${garlandBulbs.map(([x, y]) => `<circle cx="${x}" cy="${y + 4}" r="13" fill="url(#lit-bulb)"/>`).join('')}
<circle cx="214" cy="288" r="18" fill="url(#lit-bulb)"/>
<circle cx="372" cy="292" r="18" fill="url(#lit-bulb)"/>
<g stroke="none">
  <path d="M294 466 C312 490 326 506 324 527 C322 547 307 554 294 554 C281 554 264 547 264 528 C264 511 277 504 281 491 C287 500 289 504 291 504 C291 492 287 481 294 466 Z" fill="${C.ember}"/>
  <path d="M294 494 C305 509 312 520 310 534 C308 547 301 552 294 552 C287 552 278 547 278 536 C278 525 285 520 287 512 C291 518 293 518 294 494 Z" fill="${C.flame}"/>
  <path d="M294 520 C300 528 302 534 301 540 C300 546 297 549 294 549 C291 549 287 546 287 541 C287 535 291 531 294 520 Z" fill="#FFF1C4"/>
  <path d="M214 281 C220 288 221 291 214 294 C207 291 208 288 214 281 Z" fill="${C.flame}"/>
  <path d="M372 285 C378 292 379 295 372 298 C365 295 366 292 372 285 Z" fill="${C.flame}"/>
</g>
${allBulbs.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="2" fill="#FFFBEA"/>`).join('')}
</svg>
`;
writeFileSync(OUT + 'room.svg', room);
writeFileSync(OUT + 'room-lit.svg', lit);
console.log('ok', room.length, lit.length);
