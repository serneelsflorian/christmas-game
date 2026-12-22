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
// Every look-alike cue repeats the item's PATTERN, not only its hue, so it works in greyscale (difficulty.md section 4).
// Motifs, centred on (cx, cy), about 10 units across. Shared by medallions, sibling-book labels and the items' own art.
const motif = {
  dots: (cx, cy, c = C.cream) => `<g fill="${c}" stroke="none"><circle cx="${cx - 2.6}" cy="${cy - 2}" r="1.6"/><circle cx="${cx + 2.4}" cy="${cy - 0.6}" r="1.6"/><circle cx="${cx - 1.2}" cy="${cy + 2.9}" r="1.6"/></g>`,
  flake: (cx, cy, c = C.cream) => `<path d="M${cx} ${cy - 4.6} V${cy + 4.6} M${cx - 4} ${cy - 2.3} L${cx + 4} ${cy + 2.3} M${cx - 4} ${cy + 2.3} L${cx + 4} ${cy - 2.3}" fill="none" stroke="${c}" stroke-width="1.75"/>`,
  holly: (cx, cy) => `<path d="M${cx - 5.5} ${cy - 1.5} Q${cx - 2} ${cy - 5} ${cx} ${cy + 1.5} Q${cx - 5} ${cy + 3} ${cx - 5.5} ${cy - 1.5} Z M${cx + 5.5} ${cy - 1.5} Q${cx + 2} ${cy - 5} ${cx} ${cy + 1.5} Q${cx + 5} ${cy + 3} ${cx + 5.5} ${cy - 1.5} Z" fill="${C.cream}" stroke="none"/><circle cx="${cx}" cy="${cy + 2.6}" r="1.9" fill="${C.berry}" stroke-width="1"/>`,
  hollyDark: (cx, cy) => `<path d="M${cx - 5} ${cy - 1} Q${cx - 2} ${cy - 4.5} ${cx} ${cy + 1.5} Q${cx - 4.5} ${cy + 3} ${cx - 5} ${cy - 1} Z M${cx + 5} ${cy - 1} Q${cx + 2} ${cy - 4.5} ${cx} ${cy + 1.5} Q${cx + 4.5} ${cy + 3} ${cx + 5} ${cy - 1} Z" fill="${C.pine}" stroke-width="1"/><circle cx="${cx}" cy="${cy + 3}" r="1.8" fill="${C.berry}" stroke-width="1"/>`,
  ribs: (cx, cy, c = C.cream) => `<path d="M${cx} ${cy - 6.9} V${cy + 6.9} M${cx} ${cy - 6.9} A3.7 6.9 0 0 0 ${cx} ${cy + 6.9} M${cx} ${cy - 6.9} A3.7 6.9 0 0 1 ${cx} ${cy + 6.9}" fill="none" stroke="${c}" stroke-width="1.5"/>`,
  zigzag: (cx, cy) => `<path d="M${cx - 5.2} ${cy + 1.2} l2.6 -2.6 l2.6 2.6 l2.6 -2.6 l2.6 2.6" fill="none" stroke="${C.cream}" stroke-width="2"/>`,
  dotsBand: (cx, cy) => `<path d="M${cx - 6} ${cy - 1.6} Q${cx} ${cy + 0.6} ${cx + 6} ${cy - 1.6}" fill="none" stroke="${C.berry}" stroke-width="2"/><g fill="${C.cream}" stroke="none"><circle cx="${cx - 3.4}" cy="${cy + 2.4}" r="1.4"/><circle cx="${cx}" cy="${cy + 3.2}" r="1.4"/><circle cx="${cx + 3.4}" cy="${cy + 2.4}" r="1.4"/></g>`,
  star: (cx, cy, c = C.gold) => { const p = []; for (let i = 0; i < 10; i++) { const r = i % 2 ? 2.2 : 5, a = (Math.PI / 5) * i - Math.PI / 2; p.push(`${f(cx + r * Math.cos(a))},${f(cy + r * Math.sin(a))}`); } return `<polygon points="${p.join(' ')}" fill="${c}" stroke-width="1.25"/>`; },
};
// Medallion: an enamel disc (18 units, cream rim = light halo) in the item's hue with the item's motif.
// Used on the mantel over each stocking hook and on the tree over each bauble spot.
const cues = []; // cue rects [x, y, w, h] exported to room-geom.json (check-layout: no start may cover a cue)
const cue = (id, x, y, w, h) => cues.push({ id, rect: [f(x), f(y), f(w), f(h)] });
const medal = (id, cx, cy, fill, m) => { cue(id, cx - 8, cy - 8, 16, 16); return `<circle cx="${cx}" cy="${cy}" r="9" fill="${C.cream}" stroke-width="1.5"/><circle cx="${cx}" cy="${cy}" r="6.9" fill="${fill}" stroke="none"/>${m(cx, cy)}`; };
// bauble cue: medallion on the branch above the spot plus a small gold hook below it, so "something hangs here"
// (cx = spot x + 17, top = spot y; the bauble's loop meets the hook)
const baubleCue = (id, cx, top, fill, m) => `<path d="M${cx} ${top - 6} V${top + 1} a2.4 2.4 0 1 0 2.4 2.4" fill="none" stroke="${C.goldDeep}" stroke-width="2"/>${medal(id, cx, top - 13, fill, m)}`;
// stocking cue: medallion on the mantel front above the hook
const stud = (id, cx, fill, m) => medal(id, cx, 325, fill, m);
// sibling volume: same body hue and band colour as the book item that belongs next to it, and the same label emblem
const sibling = (id, x, y, w, h, body, band, emblem) => { cue(id, x, y, w, h); return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="${body}"/>
<rect x="${x + 1}" y="${y + 5}" width="${w - 2}" height="4" fill="${band}" stroke="none"/><rect x="${x + 1}" y="${y + h - 10}" width="${w - 2}" height="4" fill="${band}" stroke="none"/>
<rect x="${x + 2}" y="${y + h / 2 - 7}" width="${w - 4}" height="14" rx="1.5" fill="${C.cream}" stroke-width="1.5"/>${emblem(x + w / 2, y + h / 2)}
<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="none"/>`; };
// card on the sill (decor): x, width, height, hue, motif. Drawn like the card items: a back leaf (fold) behind the front. Sill top is y 244.
const sillCard = (x, w, h, fill, m) => { cue('sill-card-' + x, x, 244 - h - 2, w + 4, h + 2); return `<path d="M${x + 3} ${245 - h} L${x + w + 3} ${243 - h} V244 H${x + 3} Z" fill="${C.stoneDeep}" stroke-width="1.75"/><rect x="${x}" y="${244 - h}" width="${w}" height="${h}" rx="2" fill="${fill}" stroke-width="1.75"/>${m(x + w / 2, 244 - h / 2)}`; };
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
${sillCard(27, 18, 24, C.frostLight, (x, y) => motif.flake(x, y, C.frostDeep))}${sillCard(76, 17, 22, C.goldLight, (x, y) => `<path d="M${x} ${y - 5} L${x + 4.5} ${y + 3} H${x - 4.5} Z" fill="${C.pine}" stroke-width="1.25"/>`)}${sillCard(136, 18, 26, C.berryLight, (x, y) => motif.star(x, y, C.cream))}
<!-- wreath -->
<path d="M187 150 V184" stroke="${C.berryDeep}" stroke-width="2"/>
<circle cx="187" cy="205" r="18" fill="none" stroke="${C.ink}" stroke-width="13"/>
<circle cx="187" cy="205" r="18" fill="none" stroke="${C.pine}" stroke-width="9"/>
<circle cx="187" cy="205" r="18" fill="none" stroke="${C.pineLight}" stroke-width="3" stroke-dasharray="3 6"/>
${[[172, 196], [200, 194], [178, 219], [203, 214]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6" fill="${C.berry}" stroke-width="1.5"/>`).join('')}
<path d="M187 223 l-9 -6 v12 z M187 223 l9 -6 v12 z" fill="${C.berry}" stroke-width="1.5"/>
<path d="M185 225 l-5 11 M189 225 l5 11" stroke="${C.berryDeep}" stroke-width="2.5"/>

<!-- F12 photo spot: a nail and a paler patch of wallpaper where the frame hung (spot wall-frame 172,242 30x38) -->
${(cue('wall-frame-patch', 172, 242, 30, 38), '')}<rect x="174" y="248" width="26" height="30" rx="3" fill="${C.cream}" stroke="none" opacity=".6"/>
<path d="M174 251 V275 Q174 278 177 278 H197 Q200 278 200 275" fill="none" stroke="${C.oatDeeper}" stroke-width="1.5"/>
<circle cx="187" cy="245" r="2" fill="${C.goldDeep}" stroke-width="1.5"/>
<!-- bookshelf. Target gaps (see targets.json): top shelf x272-306 holds shelf-top x274-298; bottom shelf: x239-271 holds shelf-bottom-1 x243-267, x300-332 holds shelf-bottom-2 x304-328 (centres 61 apart, so the snap radius 28 keeps them apart) -->
<rect x="214" y="140" width="160" height="152" rx="6" fill="${C.wood}"/>
<rect x="222" y="148" width="144" height="136" fill="${C.woodDark}"/>
<rect x="214" y="210" width="160" height="10" rx="2" fill="${C.woodLight}"/>
<rect x="214" y="282" width="160" height="10" rx="2" fill="${C.woodLight}"/>
<!-- top shelf decor books -->
<rect x="225" y="162" width="16" height="48" rx="2" fill="${C.gold}"/>
<rect x="241" y="156" width="15" height="54" rx="2" fill="${C.oatDeeper}"/>
<path d="M229 170 h8 M229 200 h8 M244 166 h9 M244 200 h9" stroke-width="1.5"/>
<!-- F12 series cue: the red volume's sibling stands left of its gap (berry, gold bands like book-red) -->
${sibling('sibling-red', 256, 160, 16, 50, C.berry, C.gold, (x, y) => motif.star(x, y))}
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
<rect x="271" y="270" width="28" height="12" rx="2" fill="${C.oatDeeper}"/>
<rect x="274" y="259" width="22" height="11" rx="2" fill="${C.woodLight}"/>
<path d="M276 276 h18 M278 264 h14" stroke-width="1.5"/>
<!-- F12 series cues: green sibling left of shelf-bottom-1, blue sibling right of shelf-bottom-2 -->
${sibling('sibling-green', 223, 234, 16, 48, C.pine, C.gold, (x, y) => motif.hollyDark(x, y))}
${sibling('sibling-blue', 332, 232, 16, 50, C.frost, C.cream, (x, y) => motif.flake(x, y, C.frostDeep))}
<rect x="348" y="238" width="14" height="44" rx="2" fill="${C.goldDeep}"/>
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
${(cue('toy-stand', 343, 548, 28, 14), '')}<ellipse cx="357" cy="553" rx="14" ry="4.5" fill="${C.woodDeep}"/>
<path d="M343 553 v4 a14 4.5 0 0 0 28 0 v-4" fill="${C.woodDeep}"/>
<!-- mantel -->
<rect x="202" y="316" width="184" height="16" rx="4" fill="${C.wood}"/>
<path d="M206 320 H382" stroke="${C.woodLight}" stroke-width="2.5"/>
<!-- stocking hooks (targets hang from these) -->
${[240, 290, 340].map((x) => `<path d="M${x} 332 v6 a3 3 0 0 0 6 0" fill="none" stroke="${C.goldDeep}" stroke-width="2.5"/>`).join('\n')}
<!-- F12 hook medallions, pattern + hue of the stocking below: berry + dots (red), frost + snowflake (frost), pine + holly (green) -->
${stud('stud-red', 243, C.berry, motif.dots)}${stud('stud-frost', 293, C.frost, (x, y) => motif.flake(x, y))}${stud('stud-green', 343, C.pine, motif.holly)}
<!-- candles on the mantel -->
<!-- F12: empty brass candle dish (spot mantel-candle, the pillar candle item goes here) -->
${(cue('candle-dish', 201, 309, 26, 9), '')}<ellipse cx="214" cy="314" rx="12.5" ry="3.6" fill="${C.goldDeep}" stroke-width="1.75"/><ellipse cx="214" cy="313" rx="8" ry="1.8" fill="${C.gold}" stroke="none"/><path d="M219 313.6 q1 2 2.4 1.4" fill="none" stroke="${C.cream}" stroke-width="1.5"/>
<!-- decor candle: same pillar (cream, berry band) on the same dish, so the empty dish on the left reads as "a candle goes here" -->
${(cue('decor-candle', 359, 286, 24, 32), '')}<ellipse cx="371" cy="314" rx="10.5" ry="3.2" fill="${C.goldDeep}" stroke-width="1.75"/>
<rect x="364" y="294" width="14" height="20" rx="2.5" fill="${C.cream}"/><rect x="364" y="302" width="14" height="4.5" fill="${C.berry}" stroke-width="1.5"/><rect x="364" y="294" width="14" height="20" rx="2.5" fill="none"/>
<path d="M371 294 v-4" stroke-width="2"/>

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
<!-- F12: fixed tree decor is neutral (gold lights only), so it never competes with the bauble cues -->
${allBulbs.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3" fill="${C.goldLight}" stroke-width="1.5"/>`).join('')}
<!-- F12 bauble cues: a medallion with the bauble's hue AND pattern plus a gold hook, one per tree spot -->
${baubleCue('medal-snow', 105, 318, C.cream, (x, y) => motif.flake(x, y, C.frostDeep))}${baubleCue('medal-red', 87, 380, C.berry, motif.zigzag)}${baubleCue('medal-gold', 135, 428, C.gold, motif.dotsBand)}${baubleCue('medal-frost', 77, 470, C.frost, motif.ribs)}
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
<circle cx="371" cy="284" r="18" fill="url(#lit-bulb)"/>
<g stroke="none">
  <path d="M294 466 C312 490 326 506 324 527 C322 547 307 554 294 554 C281 554 264 547 264 528 C264 511 277 504 281 491 C287 500 289 504 291 504 C291 492 287 481 294 466 Z" fill="${C.ember}"/>
  <path d="M294 494 C305 509 312 520 310 534 C308 547 301 552 294 552 C287 552 278 547 278 536 C278 525 285 520 287 512 C291 518 293 518 294 494 Z" fill="${C.flame}"/>
  <path d="M294 520 C300 528 302 534 301 540 C300 546 297 549 294 549 C291 549 287 546 287 541 C287 535 291 531 294 520 Z" fill="${C.glow}"/>
  <path d="M371 278 C377 285 378 288 371 291 C364 288 365 285 371 278 Z" fill="${C.flame}"/>
</g>
${allBulbs.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="2" fill="${C.glowCore}"/>`).join('')}
<!-- F12: flame of the pillar candle, shown only once candle-pillar is placed (targets.json target.lit) -->
<g id="lit-mantel-candle"><circle cx="214" cy="276" r="18" fill="url(#lit-bulb)"/><path d="M214 273 C220 280 221 283 214 286.5 C207 283 208 280 214 273 Z" fill="${C.flame}" stroke="none"/><path d="M214 279 C216.5 282 216.5 284 214 285.5 C211.5 284 211.5 282 214 279 Z" fill="${C.glow}" stroke="none"/></g>
</svg>
`;

// F12 front layer: room art drawn ABOVE items whose start.layer is "back" (and decoys placed in the basket),
// below every other item. Same viewBox. The occluder rects in room-geom.json (read by gen-targets.mjs, copied to
// targets.json "occluders") are GENERATED from these shapes, so the checker tests the real outline.
// rr = rounded rect; its occluder is a cross of two rects that leaves out the rounded corners (inset rx * 0.3).
const rr = (x, y, w, h, rx, fill, extra = '') => ({ kind: 'rr', x, y, w, h, rx, svg: `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"${extra}/>` });
const deco = (svg) => ({ kind: 'deco', svg }); // drawn, not an occluder (inside another shape, or flat on the table top)
const poly = (rects, svg) => ({ kind: 'poly', rects, svg }); // hand-listed rects for a curved path
const FRONT = [
  { id: 'armchair', shapes: [
    // back (top corners rounded; the bottom ones are under the seat and base)
    rr(-70, 700, 142, 70, 24, C.frostDeep),
    deco(`<rect x="-54" y="712" width="112" height="52" rx="14" fill="${C.frost}"/>`),
    rr(-60, 760, 124, 24, 10, C.frost), // seat cushion (spot armchair-seat: the teddy sits on it, top y 762)
    rr(-70, 780, 172, 80, 8, C.frostDeep), // base, runs off the bottom
    deco(`<path d="M-70 800 H102" stroke="${C.cream}" stroke-width="2.5" stroke-dasharray="1 7"/>`),
    // low rolled arm, 56 x 46: a front panel under a rolled top with a scroll curl on its face
    rr(60, 758, 48, 34, 6, C.frostDeep),
    rr(56, 746, 56, 24, 12, C.frost),
    deco(`<circle cx="100" cy="758" r="8" fill="${C.frost}" stroke-width="1.75"/><path d="M100 758 m0 -3.5 a3.5 3.5 0 1 1 -3.5 3.5" fill="none" stroke="${C.frostDeep}" stroke-width="1.75"/><path d="M62 752 H90" stroke="${C.frostLight}" stroke-width="2.5"/>`),
  ] },
  { id: 'coffee-table', itemsMayRest: true, shapes: [
    rr(122, 662, 12, 46, 3, C.woodDeep),
    rr(266, 662, 12, 46, 3, C.woodDeep),
    rr(128, 688, 144, 8, 2, C.wood),
    rr(108, 652, 184, 14, 5, C.woodLight),
    deco(`<path d="M114 657 H286" stroke="${C.cream}" stroke-width="2" opacity=".5"/>`),
    // F12 coaster cues: shape + motif of the mug. Cocoa: cream tile with the mug's berry band and cream diamond.
    // Candy: berry tile with cream candy stripes, cream rim as a light halo. Both rounded tiles, unlike the round cookie plate.
    (cue('coaster-cocoa', 131, 645, 38, 13), cue('coaster-candy', 227, 645, 38, 13), cue('cookie-plate', 182, 635, 32, 20), deco(`<rect x="131" y="645" width="38" height="13" rx="4" fill="${C.cream}" stroke-width="1.5"/><rect x="132" y="649" width="36" height="5" fill="${C.berry}" stroke="none"/><path d="M150 648.6 l2.9 2.9 l-2.9 2.9 l-2.9 -2.9 z" fill="${C.cream}" stroke="none"/><rect x="131" y="645" width="38" height="13" rx="4" fill="none" stroke-width="1.5"/>`),
    deco(`<rect x="227" y="645" width="38" height="13" rx="4" fill="${C.cream}" stroke-width="1.5"/><rect x="229.5" y="647.5" width="33" height="8" rx="2.5" fill="${C.berry}" stroke="none"/><g fill="${C.cream}" stroke="none">${[233, 241, 249, 257].map((x) => `<path d="M${x} 655.5 l4 -8 h3 l-4 8 z"/>`).join('')}</g><rect x="227" y="645" width="38" height="13" rx="4" fill="none" stroke-width="1.5"/>`)),
    // cookie plate: round, oat with a gold rim, bigger cookies
    deco(`<ellipse cx="198" cy="650" rx="16" ry="4.5" fill="${C.oat}" stroke-width="1.5"/><ellipse cx="198" cy="650" rx="11" ry="2.4" fill="none" stroke="${C.goldDeep}" stroke-width="1.25"/>
<circle cx="191" cy="642" r="6.5" fill="${C.woodLight}" stroke-width="1.5"/><circle cx="204.5" cy="643" r="6.5" fill="${C.goldDeep}" stroke-width="1.5"/>
<circle cx="189.5" cy="641" r="1" fill="${C.woodDark}" stroke="none"/><circle cx="193" cy="643.5" r="1" fill="${C.woodDark}" stroke="none"/><circle cx="205.5" cy="642" r="1" fill="${C.woodDark}" stroke="none"/>`),
  ] },
  { id: 'basket', shapes: [
    poly([[304, 590, 76, 22], [308, 612, 68, 16]], `<path d="M302 588 Q342 600 382 588 L376 622 Q374 628 366 628 H318 Q310 628 308 622 Z" fill="${C.woodLight}"/>
<g stroke="${C.woodDeep}" stroke-width="1.5" fill="none"><path d="M304 600 Q342 611 380 600 M306 612 Q342 622 378 612"/><path d="M318 594 v32 M330 596 v32 M342 597 v31 M354 596 v32 M366 594 v32"/></g>
<path d="M302 588 Q342 600 382 588 L376 622 Q374 628 366 628 H318 Q310 628 308 622 Z" fill="none"/>
<path d="M302 588 Q342 600 382 588" fill="none" stroke="${C.ink}" stroke-width="7"/>
<path d="M302 588 Q342 600 382 588" fill="none" stroke="${C.wood}" stroke-width="3"/>`),
  ] },
];
const occluderRects = (sh) => {
  if (sh.kind === 'poly') return sh.rects;
  if (sh.kind !== 'rr') return [];
  const k = Math.round(sh.rx * 0.3);
  return k ? [[sh.x + k, sh.y, sh.w - 2 * k, sh.h], [sh.x, sh.y + k, sh.w, sh.h - 2 * k]] : [[sh.x, sh.y, sh.w, sh.h]];
};
const front = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 390 844" overflow="visible">
<title>Room front layer: armchair, coffee table, basket front</title>
<g stroke="${C.ink}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
${FRONT.map((o) => `<!-- ${o.id} -->\n` + o.shapes.map((sh) => sh.svg).join('\n')).join('\n')}
</g>
</svg>
`;
const geom = {
  _doc: 'Generated by design/tools/gen-room.mjs. occluders: rects [x, y, w, h] of room-front.svg shapes (rounded corners left out). cues: bounding rects of the spot cues drawn in room.svg; no start may cover one.',
  occluders: FRONT.map((o) => ({ id: o.id, ...(o.itemsMayRest ? { itemsMayRest: true } : {}), rects: o.shapes.flatMap(occluderRects) })),
  cues,
};
writeFileSync(new URL('./room-geom.json', import.meta.url), JSON.stringify(geom, null, 1) + '\n');
writeFileSync(OUT + 'room-front.svg', front);
writeFileSync(OUT + 'room.svg', room);
writeFileSync(OUT + 'room-lit.svg', lit);
console.log('ok', room.length, lit.length);
