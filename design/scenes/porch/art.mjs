// F13 porch: palette, the small motifs shared by the porch's room art (cues) and item art (so a cue repeats exactly the
// pattern of its item, docs/design/difficulty.md section 4), and the spot geometry that gen-room.mjs draws and
// gen-targets.mjs types. Values are the F3 tokens (design/tokens.css), the same as the other scenes use.
// Self-contained on purpose (no import from another scene), so a change elsewhere never changes the porch.
export const C = {
  ink: '#3B2A2F', cream: '#FFF8EE', creamDeep: '#E7D7C1', oat: '#EBDCC2', oatDeep: '#E2CEAD', oatDeeper: '#CDB28A',
  berry: '#C63F38', berryDeep: '#9E2F2C', berryLight: '#E26A5E',
  pine: '#2F7A5B', pineDeep: '#215C44', pineLight: '#4C9A75',
  gold: '#E9B44C', goldDeep: '#C28A2A', goldLight: '#F6D78A',
  frost: '#7FB0CF', frostDeep: '#4F84A6', frostLight: '#BFDCEC',
  snow: '#F8F5EF', dawn: '#F4C7B0', white: '#FFFFFF', glow: '#FFF1C4', glowCore: '#FFFBEA', glowWindow: '#FFF6DD',
  wood: '#A86E47', woodDeep: '#7E4E31', woodLight: '#C48A5E', woodDark: '#5E3A26',
  stone: '#E7D7C1', stoneDeep: '#CFB89B', soot: '#4A3238',
  ember: '#F28C38', flame: '#FFC65A', rug: '#E8D3AF', rugLine: '#D3B585', dusk: '#5B4A6E',
};
export const f = (n) => +(+n).toFixed(2);

// Motifs centred on (cx, cy), about 9 units across at s = 1, in colour c. A cue tag and its item use the same one.
// Filled motifs have no stroke; line motifs use a 2.5 stroke at s = 1 (cue strokes >= 2.4).
export const motif = {
  heart: (cx, cy, c, s = 1) => `<path transform="translate(${f(cx)} ${f(cy)}) scale(${f(s)})" d="M0 4.6 L-4.2 0.4 Q-5.8 -1.6 -4.4 -3.4 Q-2.4 -5.4 0 -2.6 Q2.4 -5.4 4.4 -3.4 Q5.8 -1.6 4.2 0.4 Z" fill="${c}" stroke="none"/>`,
  diamond: (cx, cy, c, s = 1) => `<path transform="translate(${f(cx)} ${f(cy)}) scale(${f(s)})" d="M0 -5 L4.2 0 L0 5 L-4.2 0 Z" fill="${c}" stroke="none"/>`,
  star: (cx, cy, c, s = 1) => { const p = []; for (let i = 0; i < 10; i++) { const r = (i % 2 ? 2.2 : 5.2) * s, a = (Math.PI / 5) * i - Math.PI / 2; p.push(`${f(cx + r * Math.cos(a))} ${f(cy + 0.4 * s + r * Math.sin(a))}`); } return `<path d="M${p.join(' L')} Z" fill="${c}" stroke="none"/>`; },
  // raindrop (the big wellies; F13 review round 1: the dots stay on the bauble only, no motif is shared by two groups)
  drop: (cx, cy, c, s = 1) => `<path transform="translate(${f(cx)} ${f(cy)}) scale(${f(s)})" d="M0 -5.2 Q4.2 -0.4 4.2 1.8 A4.2 4.2 0 0 1 -4.2 1.8 Q-4.2 -0.4 0 -5.2 Z" fill="${c}" stroke="none"/>`,
  dots: (cx, cy, c, s = 1) => `<g fill="${c}" stroke="none"><circle cx="${f(cx - 2.7 * s)}" cy="${f(cy - 1.7 * s)}" r="${f(1.8 * s)}"/><circle cx="${f(cx + 2.7 * s)}" cy="${f(cy - 1.7 * s)}" r="${f(1.8 * s)}"/><circle cx="${f(cx)}" cy="${f(cy + 2.6 * s)}" r="${f(1.8 * s)}"/></g>`,
  zigzag: (cx, cy, c, s = 1) => `<path d="M${f(cx - 4.8 * s)} ${f(cy + 1.4 * s)} l${f(2.4 * s)} ${f(-2.8 * s)} l${f(2.4 * s)} ${f(2.8 * s)} l${f(2.4 * s)} ${f(-2.8 * s)} l${f(2.4 * s)} ${f(2.8 * s)}" fill="none" stroke="${c}" stroke-width="${f(2.5 * s)}" stroke-linecap="round" stroke-linejoin="round"/>`,
  checks: (cx, cy, c, s = 1) => `<g fill="${c}" stroke="none"><rect x="${f(cx - 4.4 * s)}" y="${f(cy - 4.4 * s)}" width="${f(4.2 * s)}" height="${f(4.2 * s)}" rx="${f(0.6 * s)}"/><rect x="${f(cx + 0.2 * s)}" y="${f(cy + 0.2 * s)}" width="${f(4.2 * s)}" height="${f(4.2 * s)}" rx="${f(0.6 * s)}"/></g>`,
  flake: (cx, cy, c, s = 1) => `<path d="M${f(cx)} ${f(cy - 4.6 * s)} V${f(cy + 4.6 * s)} M${f(cx - 4 * s)} ${f(cy - 2.3 * s)} L${f(cx + 4 * s)} ${f(cy + 2.3 * s)} M${f(cx - 4 * s)} ${f(cy + 2.3 * s)} L${f(cx + 4 * s)} ${f(cy - 2.3 * s)}" fill="none" stroke="${c}" stroke-width="${f(2.5 * s)}" stroke-linecap="round"/>`,
  // candy stripes: three diagonal bars
  stripes: (cx, cy, c, s = 1) => `<path d="M${f(cx - 5 * s)} ${f(cy + 1 * s)} L${f(cx - 1 * s)} ${f(cy - 4 * s)} M${f(cx - 2 * s)} ${f(cy + 4 * s)} L${f(cx + 2.6 * s)} ${f(cy - 1.8 * s)} M${f(cx + 1.6 * s)} ${f(cy + 4.6 * s)} L${f(cx + 5 * s)} ${f(cy + 0.4 * s)}" fill="none" stroke="${c}" stroke-width="${f(2.5 * s)}" stroke-linecap="round"/>`,
};

// Look-alike groups. Each entry: hue / deep / light tones, motif name and the motif's colour on that hue (>= 3 : 1).
// Mittens (clothesline pegs): heart, diamond, star. Wellies (boot tray): raindrop, zigzag, checks.
// Ornaments (the little fir): snowflake, candy stripes, dots.
export const MITTEN = {
  heart: { hue: C.berry, deep: C.berryDeep, light: C.berryLight, m: 'heart', mc: C.cream },
  diamond: { hue: C.pine, deep: C.pineDeep, light: C.pineLight, m: 'diamond', mc: C.cream },
  star: { hue: C.gold, deep: C.goldDeep, light: C.goldLight, m: 'star', mc: C.berryDeep },
};
export const WELLY = {
  big: { hue: C.pine, deep: C.pineDeep, light: C.pineLight, m: 'drop', mc: C.cream, w: 40, h: 50 },
  mid: { hue: C.frostDeep, deep: C.soot, light: C.frost, m: 'zigzag', mc: C.cream, w: 32, h: 40 },
  small: { hue: C.berry, deep: C.berryDeep, light: C.berryLight, m: 'checks', mc: C.cream, w: 28, h: 35 },
};
export const ORN = {
  flake: { hue: C.frostDeep, deep: C.soot, light: C.frost, m: 'flake', mc: C.cream },
  stripes: { hue: C.berry, deep: C.berryDeep, light: C.berryLight, m: 'stripes', mc: C.cream },
  dots: { hue: C.gold, deep: C.goldDeep, light: C.goldLight, m: 'dots', mc: C.berryDeep },
};
// A cue tag: cream halo (w x h, ink 1.5 edge), a hue tile inside, the motif on it. F13 review round 1: 24 x 22 with the
// motif at 1.35 (was 20 x 18 at 1.05), so the glyph is about 10 CSS px at the smallest room scale.
export const tag = (cx, cy, p, { w = 24, h = 22, s = 1.35 } = {}) => `<rect x="${f(cx - w / 2)}" y="${f(cy - h / 2)}" width="${w}" height="${h}" rx="3.5" fill="${C.cream}" stroke-width="1.5"/><rect x="${f(cx - w / 2 + 2.2)}" y="${f(cy - h / 2 + 2.2)}" width="${f(w - 4.4)}" height="${f(h - 4.4)}" rx="2" fill="${p.hue}" stroke="none"/>${motif[p.m](cx, cy, p.mc, s)}`;

// ---------- spot geometry (room units, top-left + size), shared by gen-room.mjs (cues) and gen-targets.mjs ----------
export const WALL_BOTTOM = 400; // siding ends, the porch deck starts
export const DECK_EDGE = 470; // front edge of the deck (top of the top step)
export const GROUND = 558; // garden level at the foot of the steps
export const SPOT = {
  // clothesline (left wall): three pegs, a pattern tag above each; mittens 26 x 34 hang below the pegs
  'peg-heart': [17, 182, 26, 34], 'peg-diamond': [65, 182, 26, 34], 'peg-star': [113, 182, 26, 34],
  // snow shovel on its hook (left wall), wreath on the door, bird feeder on the post bracket
  'shovel-hook': [26, 222, 32, 116],
  'door-nail': [173, 230, 44, 44],
  'feeder-hook': [330, 284, 34, 44],
  // bench cushion (left end of the bench, tie ribbons on the back rail)
  'bench-ties': [262, 336, 40, 36],
  // boot tray: three compartments (equal widths; the tag on the tray's front lip is the cue), boots stand in the tray
  'tray-big': [6, 386, 40, 50], 'tray-mid': [58, 396, 32, 40], 'tray-small': [108, 401, 28, 35],
  // the present on the doormat
  doormat: [159, 402, 72, 64],
  // lantern on the right newel post cap
  'post-cap': [245, 442, 26, 40],
  // the little fir: two ornament hooks on the middle tier, one on the bottom tier
  'fir-flake': [24, 544, 26, 30], 'fir-stripes': [76, 544, 26, 30], 'fir-dots': [50, 586, 26, 30],
  // snowman: hat on the head, carrot nose, scarf at the neck, coal buttons down the front
  'snowman-head': [318, 503, 44, 34], 'snowman-nose': [340, 540, 32, 20], 'snowman-neck': [312, 564, 54, 40], 'snowman-front': [330, 608, 20, 44],
  // sled leaning on the right newel post
  'post-sled': [270, 518, 30, 84],
};
export const SNOWMAN = { cx: 340, head: [548, 20], body: [596, 26], base: [656, 36], dimples: [614, 630, 646] };
export const FIR = { cx: 66, top: 494, bottom: 622 };
