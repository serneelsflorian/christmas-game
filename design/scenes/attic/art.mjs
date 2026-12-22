// F13 attic: palette and the small motifs shared by the attic's room art (cues) and item art, so a cue repeats
// exactly the pattern or pictogram of its item (docs/design/difficulty.md section 4). Values are the F3 tokens
// (design/tokens.css), the same as the living room and the kitchen use. Self-contained on purpose (no import from
// the kitchen), so a change to another scene never changes the attic.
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

// Knit motifs centred on (cx, cy), about 9 units across, scaled by s. A hat's knit band and its peg tag use the same one.
export const motif = {
  // zigzag line
  zigzag: (cx, cy, c = C.berry, s = 1) => `<path d="M${f(cx - 4.8 * s)} ${f(cy + 1.4 * s)} l${f(2.4 * s)} ${f(-2.8 * s)} l${f(2.4 * s)} ${f(2.8 * s)} l${f(2.4 * s)} ${f(-2.8 * s)} l${f(2.4 * s)} ${f(2.8 * s)}" fill="none" stroke="${c}" stroke-width="${f(2.5 * s)}"/>`,
  // three dots in a triangle
  dots: (cx, cy, c = C.cream, s = 1) => `<g fill="${c}" stroke="none"><circle cx="${f(cx - 2.6 * s)}" cy="${f(cy - 1.6 * s)}" r="${f(1.75 * s)}"/><circle cx="${f(cx + 2.6 * s)}" cy="${f(cy - 1.6 * s)}" r="${f(1.75 * s)}"/><circle cx="${f(cx)}" cy="${f(cy + 2.5 * s)}" r="${f(1.75 * s)}"/></g>`,
  // six-arm snowflake
  flake: (cx, cy, c = C.cream, s = 1) => `<path d="M${f(cx)} ${f(cy - 4.4 * s)} V${f(cy + 4.4 * s)} M${f(cx - 3.8 * s)} ${f(cy - 2.2 * s)} L${f(cx + 3.8 * s)} ${f(cy + 2.2 * s)} M${f(cx - 3.8 * s)} ${f(cy + 2.2 * s)} L${f(cx + 3.8 * s)} ${f(cy - 2.2 * s)}" fill="none" stroke="${c}" stroke-width="${f(2.5 * s)}"/>`,
};

// The bobble hats: [hue, deep tone, knit motif]. The hat's knit band and the tag above its peg carry the same pair.
export const HAT = {
  dots: { hue: C.berry, deep: C.berryDeep, light: C.berryLight, m: (x, y, s) => motif.dots(x, y, C.cream, s) },
  zigzag: { hue: C.gold, deep: C.goldDeep, light: C.goldLight, m: (x, y, s) => motif.zigzag(x, y, C.berryDeep, s) },
  flake: { hue: C.pine, deep: C.pineDeep, light: C.pineLight, m: (x, y, s) => motif.flake(x, y, C.cream, s) },
};

// Pictograms, drawn in a 20 x 20 box (centred on 10, 10), filled. The decoration boxes' labels and the shelf plates under
// their slots use the same pictogram: a bauble, a light bulb, an angel. Shapes differ, so they read in greyscale.
export const PICTO = {
  bauble: `<circle cx="10" cy="11.6" r="6.6"/><rect x="7.6" y="2.6" width="4.8" height="3.6" rx="1"/>`,
  bulb: `<path d="M10 2.4 C5.8 2.4 4.4 6 4.6 8.6 C4.8 11 6.6 12.2 7.2 13.8 H12.8 C13.4 12.2 15.2 11 15.4 8.6 C15.6 6 14.2 2.4 10 2.4 Z"/><rect x="7" y="14.6" width="6" height="3.6" rx="1"/>`,
  angel: `<circle cx="10" cy="5.4" r="2.6"/><path d="M10 8.4 L14.6 18 H5.4 Z"/><path d="M9 10.2 Q3 6.6 2.2 11.4 Q4.6 13.2 8.6 12.4 Z M11 10.2 Q17 6.6 17.8 11.4 Q15.4 13.2 11.4 12.4 Z"/>`,
};
export const BOX = {
  baubles: { hue: C.berry, deep: C.berryDeep, light: C.berryLight, p: PICTO.bauble },
  lights: { hue: C.pine, deep: C.pineDeep, light: C.pineLight, p: PICTO.bulb },
  angels: { hue: C.frostDeep, deep: C.soot, light: C.frost, p: PICTO.angel },
};
// pictogram placed with its centre at (cx, cy), size s (units across), in colour c
export const picto = (name, cx, cy, s, c) => `<g transform="translate(${f(cx - s / 2)} ${f(cy - s / 2)}) scale(${f(s / 20)})" fill="${c}" stroke="none">${PICTO[name]}</g>`;

// Lantern window cut-outs, in a 12 x 12 box centred on (6, 6): star, heart, moon. The lantern's glowing window and the
// tag on the beam above its hook show the same shape.
export const CUT = {
  star: (() => { const p = []; for (let i = 0; i < 10; i++) { const r = i % 2 ? 2.4 : 5.8, a = (Math.PI / 5) * i - Math.PI / 2; p.push(`${f(6 + r * Math.cos(a))} ${f(6.4 + r * Math.sin(a))}`); } return 'M' + p.join(' L') + ' Z'; })(),
  heart: 'M6 11.2 L1.4 6.4 Q-0.2 4.4 1.2 2.4 Q3.4 0.2 6 3 Q8.6 0.2 10.8 2.4 Q12.2 4.4 10.6 6.4 Z',
  moon: 'M8.4 0.8 A5.6 5.6 0 1 0 11.4 9.6 A4.6 4.6 0 0 1 8.4 0.8 Z',
};
export const cut = (name, cx, cy, s, c) => `<path transform="translate(${f(cx - s / 2)} ${f(cy - s / 2)}) scale(${f(s / 12)})" d="${CUT[name]}" fill="${c}" stroke="none"/>`;

// Toy-shelf silhouettes (the shelf's painted back board shows the outline of the toy that stands there).
// Paths in each toy's own box; the item art draws the same outer outline.
export const TOY = {
  // nutcracker-style guard, 22 x 50: tall hat, head, jacket, legs on a round base
  nutcracker: 'M5 9 V3.5 Q5 1.5 7 1.5 H15 Q17 1.5 17 3.5 V9 H18 V12 H4 V9 Z M5.5 12 H16.5 V20 H5.5 Z M4 20 H18 Q19.5 20 19.5 21.5 V34 H2.5 V21.5 Q2.5 20 4 20 Z M4.5 34 H10.2 V44 H4.5 Z M11.8 34 H17.5 V44 H11.8 Z M2 44 H20 Q21 44 21 45.5 V48.5 H1 V45.5 Q1 44 2 44 Z',
  // snow globe, 30 x 34: glass ball on a wooden base
  globe: 'M15 1.5 A12.5 12.5 0 0 1 24.2 22.5 H27 Q28.5 22.5 28.5 24 L26.5 32.5 H3.5 L1.5 24 Q1.5 22.5 3 22.5 H5.8 A12.5 12.5 0 0 1 15 1.5 Z',
  // music box, 38 x 28: lidded box with a winding key on the side
  musicbox: 'M4 9 H32 V26.5 H4 Z M3 4 Q3 2 5 2 H31 Q33 2 33 4 V9 H3 Z M32 15 H35 V13 H37 V21 H35 V19 H32 Z',
};
