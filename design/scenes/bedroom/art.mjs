// F13 kids' bedroom: palette, the small motifs and silhouettes shared by the bedroom's room art (cues) and item art (so
// a cue repeats exactly the pattern or outline of its item, docs/design/difficulty.md section 4), and the spot geometry
// that gen-room.mjs draws and gen-targets.mjs types. Values are the F3 tokens (design/tokens.css), the same as the other
// scenes use. Self-contained on purpose (no import from another scene), so a change elsewhere never changes the bedroom.
export const C = {
  ink: '#3B2A2F', cream: '#FFF8EE', creamDeep: '#E7D7C1', oat: '#EBDCC2', oatDeep: '#E2CEAD', oatDeeper: '#CDB28A',
  berry: '#C63F38', berryDeep: '#9E2F2C', berryLight: '#E26A5E',
  pine: '#2F7A5B', pineDeep: '#215C44', pineLight: '#4C9A75',
  gold: '#E9B44C', goldDeep: '#C28A2A', goldLight: '#F6D78A',
  frost: '#7FB0CF', frostDeep: '#4F84A6', frostLight: '#BFDCEC',
  snow: '#F8F5EF', dawn: '#F4C7B0', white: '#FFFFFF', glow: '#FFF1C4', glowCore: '#FFFBEA', glowWindow: '#FFF6DD',
  wood: '#A86E47', woodDeep: '#7E4E31', woodLight: '#C48A5E', woodDark: '#5E3A26',
  floor: '#C79061', floorLine: '#AD774D',
  stone: '#E7D7C1', stoneDeep: '#CFB89B', soot: '#4A3238',
  ember: '#F28C38', flame: '#FFC65A', rug: '#E8D3AF', rugLine: '#D3B585', dusk: '#5B4A6E',
};
export const f = (n) => +(+n).toFixed(2);

// Motifs centred on (cx, cy), about 9 units across at s = 1, in colour c. A cue and its item use the same one.
// Filled motifs have no stroke; line motifs use a 2.5 stroke at s = 1 (cue strokes >= 2.4).
export const motif = {
  dots: (cx, cy, c, s = 1) => `<g fill="${c}" stroke="none"><circle cx="${f(cx - 2.7 * s)}" cy="${f(cy - 1.7 * s)}" r="${f(1.8 * s)}"/><circle cx="${f(cx + 2.7 * s)}" cy="${f(cy - 1.7 * s)}" r="${f(1.8 * s)}"/><circle cx="${f(cx)}" cy="${f(cy + 2.6 * s)}" r="${f(1.8 * s)}"/></g>`,
  star: (cx, cy, c, s = 1) => { const p = []; for (let i = 0; i < 10; i++) { const r = (i % 2 ? 2.2 : 5.2) * s, a = (Math.PI / 5) * i - Math.PI / 2; p.push(`${f(cx + r * Math.cos(a))} ${f(cy + 0.4 * s + r * Math.sin(a))}`); } return `<path d="M${p.join(' L')} Z" fill="${c}" stroke="none"/>`; },
  // two horizontal bars
  bands: (cx, cy, c, s = 1) => `<path d="M${f(cx - 4.6 * s)} ${f(cy - 2.4 * s)} H${f(cx + 4.6 * s)} M${f(cx - 4.6 * s)} ${f(cy + 2.4 * s)} H${f(cx + 4.6 * s)}" fill="none" stroke="${c}" stroke-width="${f(2.5 * s)}" stroke-linecap="round"/>`,
  heart: (cx, cy, c, s = 1) => `<path transform="translate(${f(cx)} ${f(cy)}) scale(${f(s)})" d="M0 4.6 L-4.2 0.4 Q-5.8 -1.6 -4.4 -3.4 Q-2.4 -5.4 0 -2.6 Q2.4 -5.4 4.4 -3.4 Q5.8 -1.6 4.2 0.4 Z" fill="${c}" stroke="none"/>`,
};

// ---------- look-alike groups ----------
// Books (shelf above the nightstand): spine pattern AND height differ (dots / bands / stars; tall / middle / short).
// The label card at the back of each gap repeats the spine's hue and pattern.
export const BOOK = {
  dots: { hue: C.berry, deep: C.berryDeep, light: C.berryLight, m: 'dots', mc: C.cream, w: 22, h: 50 },
  bands: { hue: C.pine, deep: C.pineDeep, light: C.pineLight, m: 'bands', mc: C.cream, w: 22, h: 44 },
  stars: { hue: C.frostDeep, deep: C.soot, light: C.frost, m: 'star', mc: C.cream, w: 22, h: 38 },
};
// Plush animals (cubby tower): the cubby's back board shows the animal's silhouette (long ears / round with flippers /
// antlers), so the three differ by outline at any rotation and in greyscale. Silhouette paths are in the item's own
// 32 x 40 box; the item art draws the same outer outline.
export const PLUSH_W = 32, PLUSH_H = 40;
export const PLUSH = {
  // bunny: two tall ears, round head, pear body, feet
  bunny: 'M9.5 15 Q5.5 9 6.5 3.5 Q8 0.8 10.6 2.6 Q13.6 6 14 12.4 Q16 11.8 18 12.4 Q18.4 6 21.4 2.6 Q24 0.8 25.5 3.5 Q26.5 9 22.5 15 Q25.5 18 25 22 Q30 27 28.5 34 Q30.5 38.5 25.5 38.8 H6.5 Q1.5 38.5 3.5 34 Q2 27 7 22 Q6.5 18 9.5 15 Z',
  // penguin: egg body, flippers out, two feet
  penguin: 'M16 2 Q25.5 2 26 13 Q26 18 27 21 L31 28 Q31.6 30.5 29 30 L26.8 28.6 Q26.4 33.6 23.8 36.4 L26 38.8 H18.4 L16 37.6 L13.6 38.8 H6 L8.2 36.4 Q5.6 33.6 5.2 28.6 L3 30 Q0.4 30.5 1 28 L5 21 Q6 18 6 13 Q6.5 2 16 2 Z',
  // reindeer: antlers (two branched), head, sitting body
  reindeer: 'M8.6 11.6 L4.4 7.4 L2.4 8.6 L1.4 5.6 L4.4 4.6 L3.4 1.6 L6.4 1.2 L7.6 4.2 L10.8 8.6 Q13 7.4 16 7.4 Q19 7.4 21.2 8.6 L24.4 4.2 L25.6 1.2 L28.6 1.6 L27.6 4.6 L30.6 5.6 L29.6 8.6 L27.6 7.4 L23.4 11.6 Q24.6 14 24 17 Q23.2 19.6 21.6 20.8 Q28.4 24 28.4 31.4 Q30 37 25.8 38.8 H6.2 Q2 37 3.6 31.4 Q3.6 24 10.4 20.8 Q8.8 19.6 8 17 Q7.4 14 8.6 11.6 Z',
};
// Ornaments (the little tree in the window): three silhouettes that no earlier scene uses as ornaments (a pinecone, a
// little bird, a bell with a bow), each with its own inner pattern (cream-tipped scales / cream wing / berry bow), so
// they differ by outline AND pattern at any rotation, in greyscale and for red-green colour blindness. The tag above
// each hook draws the same glyph (orn.glyph) with an ink outline. Paths in a 24 x 28 box, hanging loop at the top centre.
export const ORN_W = 24, ORN_H = 28;
const coneOutline = (() => {
  // scale tips (y, half width): a scalloped edge, widest in the upper middle, tapering to a point
  const rows = [[9.4, 7.2], [13.6, 8.6], [17.8, 8], [21.8, 6.2], [25.2, 3.6]];
  const R = [];
  const py = 7;
  for (const [y, hw] of rows) R.push(`Q${f(12 + hw + 1.6)} ${f(y - 2.6)} ${f(12 + hw)} ${f(y + 0.6)} L${f(12 + hw * 0.62)} ${f(y + 1.2)}`);
  // left side: walk from the bottom point back up (mirror of the right side)
  const left = rows.slice().reverse().map(([y, hw], i, a) => {
    const prev = a[i + 1]; // the row above
    const nx = prev ? 12 - prev[1] * 0.62 : 12 - 3.2, ny = prev ? prev[0] + 1.2 : py;
    return `L${f(12 - hw * 0.62)} ${f(y + 1.2)} L${f(12 - hw)} ${f(y + 0.6)} Q${f(12 - hw - 1.6)} ${f(y - 2.6)} ${f(nx)} ${f(ny)}`;
  });
  return `M${f(12 - 3.2)} ${py} H${f(12 + 3.2)} ${R.join(' ')} L12 27.6 ${left.join(' ')} Z`;
})();
export const ORN = {
  cone: { hue: C.wood, deep: C.woodDeep, d: coneOutline,
    // cream (snowy) scale tips in three rows: each a 3.4-wide arc, 2.4 stroke
    pattern: (sw = 2.4) => `<path d="M6.4 14.4 Q8.4 12.2 10.4 14.4 M13.6 14.4 Q15.6 12.2 17.6 14.4 M8.2 19.4 Q10.2 17.2 12.2 19.4 M14.4 19.4 Q16.4 17.2 18.4 19.4 M10 24 Q12 22 14 24" fill="none" stroke="${C.cream}" stroke-width="${sw}" stroke-linecap="round"/>` },
  bird: { hue: C.berry, deep: C.berryDeep,
    d: 'M3.8 10.6 Q4.8 6.2 9 6.2 Q12.8 6.4 13.8 10 Q17.4 9.8 19.4 11.6 L21 6.8 Q21.8 5.8 22.2 7.2 L21.8 14.8 Q23 19.8 20.6 23.2 Q17.2 26.8 12 26.4 Q6.2 25.8 4.6 20.8 Q3.4 16.8 5.4 13.8 Q3.4 12.8 3.8 10.6 Z',
    // a cream breast and a berry-deep wing with a cream edge; gold beak; ink eye
    pattern: (sw = 1.5) => `<path d="M5.6 14.6 Q4.8 21.4 10.4 24.2 Q14.6 25.6 17 23.2 Q11 22.4 9 15.4 Z" fill="${C.cream}" stroke="none"/><path d="M10.6 15.2 Q16 12.4 21 14.6 Q19.8 21 13.4 20.8 Q11.2 19.4 10.6 15.2 Z" fill="${C.berryDeep}" stroke="${C.cream}" stroke-width="${sw}"/><path d="M4.4 9.4 L1.4 11.4 L4.8 12.8 Z" fill="${C.gold}" stroke-width="${sw * 0.8}"/><circle cx="8.6" cy="9.8" r="1.5" fill="${C.ink}" stroke="none"/>` },
  bell: { hue: C.gold, deep: C.goldDeep,
    d: 'M12 8 Q18.2 8 18.6 14.6 Q18.8 20.2 22.4 22.6 Q23.4 24.6 21 24.8 H3 Q0.6 24.6 1.6 22.6 Q5.2 20.2 5.4 14.6 Q5.8 8 12 8 Z',
    // a berry bow on its crown (two 6-unit loops and a knot) and a gold-deep clapper
    pattern: (sw = 1.5) => `<circle cx="12" cy="25.6" r="2.6" fill="${C.goldDeep}" stroke-width="${sw}"/><path d="M12 8 Q8.6 3.4 5 4 Q2.2 5 3 8.4 Q4.4 11.6 12 8 Z M12 8 Q15.4 3.4 19 4 Q21.8 5 21 8.4 Q19.6 11.6 12 8 Z" fill="${C.berry}" stroke-width="${sw}"/><circle cx="12" cy="7.6" r="2.4" fill="${C.berryDeep}" stroke-width="${sw}"/>` },
};
// The tag glyph: silhouette in the ornament's hue, its pattern, an ink outline (sw = outline width in glyph units).
export const ornGlyph = (p, sw) => `<path d="${p.d}" fill="${p.hue}" stroke="none"/>${p.pattern(sw)}<path d="${p.d}" fill="none" stroke="${C.ink}" stroke-width="${sw}"/>`;

// ---------- spot geometry (room units, top-left + size), shared by gen-room.mjs (cues) and gen-targets.mjs ----------
export const BASE = 516; // skirting top; the floor starts at 528
export const WIN = { cx: 195, x0: 146, x1: 244, y0: 94, y1: 316, dy: -2 }; // window frame (outer), sill top at y1; dy: the glass contents and the tree are drawn 2 units higher than their coordinates
export const SPOT = {
  // the little tree on the window sill: star on top, two ornament hooks on the middle tier, one on the bottom tier
  'tree-top': [180, 156, 30, 30],
  'orn-cone': [158, 214, ORN_W, ORN_H], 'orn-bell': [208, 214, ORN_W, ORN_H], 'orn-bird': [183, 258, ORN_W, ORN_H],
  // book shelf (left wall): three gaps in the row, 48 apart, label card at the back of each gap
  'gap-dots': [8, 186, 22, 50], 'gap-bands': [56, 192, 22, 44], 'gap-stars': [104, 198, 22, 38],
  // dressing gown on its hook (left wall, under the shelf)
  'gown-hook': [42, 262, 44, 96],
  // plug-in moon nightlight in the wall socket beside the headboard
  socket: [96, 340, 26, 30],
  // nightstand: plate of cookies on the doily, glass of milk on the coaster
  'nightstand-doily': [30, 384, 40, 24], 'nightstand-coaster': [86, 374, 22, 34],
  // cubby tower (right wall): three plush animals, one per cubby, 64 apart
  'cubby-bunny': [318, 174, PLUSH_W, PLUSH_H], 'cubby-reindeer': [318, 238, PLUSH_W, PLUSH_H], 'cubby-penguin': [318, 302, PLUSH_W, PLUSH_H],
  // desk: the letter goes in the slot of the little red mailbox
  'mailbox-slot': [342, 346, 34, 24],
  // bed: teddy on the pillow, stocking on the hook of the footboard's left post
  pillow: [176, 350, 38, 46],
  'bedpost-hook': [72, 484, 32, 62],
  // slippers on the bedside mat (in front of the nightstand, left of the bed's foot)
  'slipper-mat': [12, 552, 52, 28],
  // the train engine at the front of the train on the track (rug)
  'track-front': [92, 744, 50, 34],
  // the present on the red rug at the foot of the bed
  'gift-rug': [159, 590, 72, 64],
};
export const BED = { head: [128, 262, 338], quiltBack: [136, 254, 392], quiltFront: [116, 274, 484], foot: [110, 280, 472, 586] };
