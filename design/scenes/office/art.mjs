// F20 christmas office: palette, the motifs and silhouettes shared by the office's room art (cues) and item art (so a
// cue repeats exactly the pattern or outline of its item, docs/design/difficulty.md section 4), and the spot geometry
// that gen-room.mjs draws and gen-targets.mjs types. Self-contained on purpose (no import from another scene).
//
// Palette: the room is coloured after a company theme the user supplied (ten theme colours, below as `theme`), plus
// tints and shades mixed from them (`derived`) and a few F3 tokens kept for christmas and for the shared UI (`f3`).
// Outlines stay F3 ink (#3B2A2F): the HUD, cards, rings and the shared present are drawn in ink, so the office sits
// next to them like every other scene; the theme's near-black dk1 #292929 is used as a fill (monitor, chair base).
export const theme = {
  dk1: '#292929', dk2: '#1F1F1F', lt1: '#FFFFFF', lt2: '#F3F2F1',
  blue: '#0B54F5', // accent1
  orange: '#FF5E29', // accent2
  blueLight: '#4C76FF', // accent3
  orangeLight: '#FF884D', // accent4
  grey: '#424242', // accent5
  warm: '#DDD9D5', // accent6
};
export const derived = {
  blueDeep: '#0838B0', // shade of blue (item shade side, cabinet shadow)
  blueNight: '#0A2A7A', // night sky in the window
  bluePale: '#C9D6FF', // tint of blueLight (snow shadow, mug-tag halo)
  orangeDeep: '#C9421A', // shade of orange
  orangePale: '#FFD7C4', // tint of orangeLight
  greyDeep: '#2E2E2E', // shade of grey (near dk1)
  greyLight: '#7A7A7A', // tint of grey (chair base highlight, filler binders)
  warmDeep: '#BFB8B0', // carpet (a shade of warm)
  warmDeeper: '#A39B92', // carpet seams, pale-patch edges
  warmPale: '#EAE7E3', // between warm and lt2: paler patches on the wall
};
export const f3 = {
  ink: '#3B2A2F', cream: '#FFF8EE', white: '#FFFFFF', snow: '#F8F5EF',
  pine: '#2F7A5B', pineDeep: '#215C44', pineLight: '#4C9A75', // the christmas tree only
  gold: '#E9B44C', goldDeep: '#C28A2A', goldLight: '#F6D78A', // star, string-light bulbs, hooks
  glow: '#FFF1C4', glowCore: '#FFFBEA', glowWindow: '#FFF6DD', flame: '#FFC65A', // room-lit.svg only
  dawn: '#F4C7B0', dusk: '#5B4A6E', kraft: '#C9A57A', kraftDeep: '#A8875D', // decoys (no group uses these)
  wood: '#A86E47', woodDeep: '#7E4E31', woodLight: '#C48A5E',
};
export const C = { ...f3, ...theme, ...derived };
export const f = (n) => +(+n).toFixed(2);

// ---------- motifs: centred on (cx, cy), about 10 units across at s = 1, colour c. No motif is used by two groups. ----
// Filled motifs have no stroke; line motifs use a 2.5 stroke at s = 1 (pattern elements >= 3 units at tag scale).
export const motif = {
  // binders
  dots: (cx, cy, c, s = 1) => `<g fill="${c}" stroke="none"><circle cx="${f(cx - 2.8 * s)}" cy="${f(cy - 2.6 * s)}" r="${f(1.9 * s)}"/><circle cx="${f(cx + 2.8 * s)}" cy="${f(cy - 2.6 * s)}" r="${f(1.9 * s)}"/><circle cx="${f(cx - 2.8 * s)}" cy="${f(cy + 2.6 * s)}" r="${f(1.9 * s)}"/><circle cx="${f(cx + 2.8 * s)}" cy="${f(cy + 2.6 * s)}" r="${f(1.9 * s)}"/></g>`,
  // two diagonal bars
  slash: (cx, cy, c, s = 1) => `<path d="M${f(cx - 5 * s)} ${f(cy + 1.4 * s)} L${f(cx - 0.6 * s)} ${f(cy - 4.6 * s)} M${f(cx + 0.6 * s)} ${f(cy + 4.6 * s)} L${f(cx + 5 * s)} ${f(cy - 1.4 * s)}" fill="none" stroke="${c}" stroke-width="${f(2.6 * s)}" stroke-linecap="round"/>`,
  // a 2 x 2 check (two filled squares on the diagonal)
  checks: (cx, cy, c, s = 1) => `<g fill="${c}" stroke="none"><rect x="${f(cx - 4.6 * s)}" y="${f(cy - 4.6 * s)}" width="${f(4.6 * s)}" height="${f(4.6 * s)}" rx="${f(0.6 * s)}"/><rect x="${f(cx)}" y="${f(cy)}" width="${f(4.6 * s)}" height="${f(4.6 * s)}" rx="${f(0.6 * s)}"/></g>`,
  // mugs
  flake: (cx, cy, c, s = 1) => `<path d="M${f(cx)} ${f(cy - 5 * s)} V${f(cy + 5 * s)} M${f(cx - 4.3 * s)} ${f(cy - 2.5 * s)} L${f(cx + 4.3 * s)} ${f(cy + 2.5 * s)} M${f(cx - 4.3 * s)} ${f(cy + 2.5 * s)} L${f(cx + 4.3 * s)} ${f(cy - 2.5 * s)}" fill="none" stroke="${c}" stroke-width="${f(1.8 * s)}" stroke-linecap="round"/>`,
  // a little fir: three stacked triangles on a trunk
  fir: (cx, cy, c, s = 1) => `<path transform="translate(${f(cx)} ${f(cy)}) scale(${f(s)})" d="M0 -5.6 L3.4 -1.6 H1.8 L4.6 2.4 H0.9 V5.4 H-0.9 V2.4 H-4.6 L-1.8 -1.6 H-3.4 Z" fill="${c}" stroke="none"/>`,
  // three wavy rings round a mug (horizontal waves)
  waves: (cx, cy, c, s = 1) => `<path d="M${f(cx - 5 * s)} ${f(cy - 2.6 * s)} q${f(1.25 * s)} ${f(-1.8 * s)} ${f(2.5 * s)} 0 t${f(2.5 * s)} 0 t${f(2.5 * s)} 0 t${f(2.5 * s)} 0 M${f(cx - 5 * s)} ${f(cy + 2.6 * s)} q${f(1.25 * s)} ${f(-1.8 * s)} ${f(2.5 * s)} 0 t${f(2.5 * s)} 0 t${f(2.5 * s)} 0 t${f(2.5 * s)} 0" fill="none" stroke="${c}" stroke-width="${f(2 * s)}" stroke-linecap="round"/>`,
};

// ---------- look-alike groups ----------
// Ring binders on the wall shelf: spine hue + pattern (dots / slash / checks), repeated on the label card in each gap.
export const BINDER_W = 22, BINDER_H = 48;
export const BINDER = {
  dots: { hue: C.orange, deep: C.orangeDeep, light: C.orangeLight, m: 'dots', mc: C.white },
  slash: { hue: C.blue, deep: C.blueDeep, light: C.blueLight, m: 'slash', mc: C.white },
  checks: { hue: C.grey, deep: C.greyDeep, light: C.greyLight, m: 'checks', mc: C.white },
};
// Mugs on the coffee-corner rail: mug hue + motif (snowflake / fir / waves); the tag above each hook shows the same
// motif on the same hue, so in greyscale the motif (not the hue) tells them apart.
export const MUG_W = 30, MUG_H = 28;
export const MUG = {
  flake: { hue: C.blue, deep: C.blueDeep, light: C.blueLight, m: 'flake', mc: C.white },
  fir: { hue: C.orange, deep: C.orangeDeep, light: C.orangeLight, m: 'fir', mc: C.white },
  waves: { hue: C.grey, deep: C.greyDeep, light: C.greyLight, m: 'waves', mc: C.white },
};
// Ornaments on the office tree: three silhouettes (a long icicle drop, a heart, a round bauble) each with its own
// pattern (spiral bands / stitched edge and a button / a wide white band with three diamonds), so they differ by outline at
// any rotation, in greyscale and for colour-blind players. Paths in a 24 x 30 box, hanging loop at the top centre.
export const ORN_W = 24, ORN_H = 30;
export const ORN = {
  icicle: { hue: C.blue, deep: C.blueDeep,
    d: 'M12 5 Q17.6 5 17.8 10 Q17.6 17 12 29 Q6.4 17 6.2 10 Q6.4 5 12 5 Z',
    // white spiral bands, three slanted arcs
    pattern: (sw = 2.4) => `<path d="M7 10.6 Q12 8.4 17.4 12 M8 15.8 Q12 13.8 16.4 17.2 M9.6 21 Q12 19.6 14.6 22.2" fill="none" stroke="${C.white}" stroke-width="${sw}" stroke-linecap="round"/>` },
  heart: { hue: C.orange, deep: C.orangeDeep,
    d: 'M12 28 L3.4 18.2 Q0 14 2.2 10 Q4.8 5.6 9.2 7 Q11 7.6 12 9.6 Q13 7.6 14.8 7 Q19.2 5.6 21.8 10 Q24 14 20.6 18.2 Z',
    // a white stitched inner edge (dashes) and a white button in the middle
    pattern: (sw = 2) => `<path d="M12 24.4 L5.6 17.2 Q3.4 14.2 4.8 11.4 Q6.6 8.6 9.4 9.6 Q11 10.4 12 12.6 Q13 10.4 14.6 9.6 Q17.4 8.6 19.2 11.4 Q20.6 14.2 18.4 17.2 Z" fill="none" stroke="${C.white}" stroke-width="${sw}" stroke-dasharray="3 2.6" stroke-linecap="round"/><circle cx="12" cy="16" r="2.6" fill="${C.white}" stroke-width="${sw * 0.6}"/>` },
  bauble: { hue: C.grey, deep: C.greyDeep,
    d: 'M12 7 A10.6 10.6 0 1 1 11.99 7 Z',
    // a wide white band across the middle with three grey diamonds on it, and a gold cap
    pattern: (sw = 1.5) => `<path d="M1.8 15.6 Q12 13.4 22.2 15.6 V21 Q12 18.8 1.8 21 Z" fill="${C.white}" stroke="none"/><path d="M6 17.6 l2 -2 l2 2 l-2 2 Z M10 17.2 l2 -2 l2 2 l-2 2 Z M14 17.6 l2 -2 l2 2 l-2 2 Z" fill="${C.grey}" stroke="none"/>` },
};
export const ORN_CAP = (sw = 1.75) => `<rect x="9" y="3.6" width="6" height="4.4" rx="1.2" fill="${C.goldLight}" stroke-width="${sw}"/><path d="M10.4 3.6 A1.8 1.8 0 1 1 13.6 3.6" fill="none" stroke-width="${sw}"/>`;
// The tag glyph: silhouette in the ornament's hue, its pattern, an ink outline (sw = outline width in glyph units).
export const ornGlyph = (p, sw) => `<path d="${p.d}" fill="${p.hue}" stroke="none"/>${p.pattern(sw)}<path d="${p.d}" fill="none" stroke="${C.ink}" stroke-width="${sw}"/>`;

// ---------- spot geometry (room units, top-left + size), shared by gen-room.mjs (cues) and gen-targets.mjs ----------
export const BASE = 534; // skirting top; the carpet starts at 546
export const DESK = { x0: 106, x1: 250, top: 434 }; // desk top surface (things stand with their bottom on it + 6)
export const COUNTER = { x0: 254, x1: 392, top: 424 }; // coffee-corner counter top
export const WIN = { x0: 128, x1: 250, y0: 112, y1: 294 }; // window frame; the sill top is at y1 + 2
export const TREE = { cx: 60, tip: 298 };
export const PRINT = { x0: 278, x1: 392, top: 602 }; // printer cabinet (front layer); the printer stands on it
export const SPOT = {
  // the office tree (left): star on the tip, three ornament hooks with a tag above each
  'tree-top': [45, 270, 30, 30],
  'orn-heart': [48, 360, ORN_W, ORN_H],
  'orn-icicle': [20, 434, ORN_W, ORN_H],
  'orn-bauble': [76, 434, ORN_W, ORN_H],
  // wall left of the window: advent calendar on its nail, santa hat on its hook
  'calendar-nail': [10, 164, 46, 58],
  'hat-hook': [72, 198, 40, 36],
  // window sill: the poinsettia's saucer in the middle
  'sill-saucer': [168, 254, 38, 42],
  // desk: lamp on its base ring (left), keyboard on the desk mat, mouse on the mousepad
  'lamp-base': [110, 380, 30, 56],
  'desk-mat': [150, 418, 64, 20],
  'mousepad': [224, 412, 20, 26],
  // binder shelf over the coffee corner: three gaps 48 apart, a label card in each
  'gap-dots': [262, 204, BINDER_W, BINDER_H], 'gap-slash': [310, 204, BINDER_W, BINDER_H], 'gap-checks': [358, 204, BINDER_W, BINDER_H],
  // mug rail: three hooks 48 apart, a tag above each
  'hook-flake': [258, 306, MUG_W, MUG_H], 'hook-fir': [306, 306, MUG_W, MUG_H], 'hook-waves': [354, 306, MUG_W, MUG_H],
  // kitchen-roll holder on the wall over the counter; the coffee jug on the machine's hot plate
  'roll-holder': [266, 346, 44, 24],
  'hot-plate': [332, 382, 30, 36],
  // printer (front right): the ream goes in its open paper drawer
  'paper-drawer': [320, 568, 40, 22],
  // the big present on the blue rug in front of the tree
  'gift-rug': [104, 550, 72, 64],
};
