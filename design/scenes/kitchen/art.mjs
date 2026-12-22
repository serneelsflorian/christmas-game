// F13 kitchen: palette and the small pattern motifs shared by the kitchen's room art (cues) and item art, so a cue
// repeats exactly the pattern of its item (docs/design/difficulty.md section 4). Values are the F3 tokens
// (design/tokens.css), the same as design/tools/gen-room.mjs uses for the living room.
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
  ember: '#F28C38', flame: '#FFC65A', rug: '#E8D3AF', rugLine: '#D3B585',
};
export const f = (n) => +(+n).toFixed(2);

// Motifs centred on (cx, cy), about 9 units across, scaled by s. One per look-alike item; the item and its cue use the same one.
export const motif = {
  // five-point star
  star: (cx, cy, c = C.cream, s = 1) => {
    const p = [];
    for (let i = 0; i < 10; i++) { const r = (i % 2 ? 2 : 4.6) * s, a = (Math.PI / 5) * i - Math.PI / 2; p.push(`${f(cx + r * Math.cos(a))},${f(cy + r * Math.sin(a))}`); }
    return `<polygon points="${p.join(' ')}" fill="${c}" stroke="none"/>`;
  },
  // zigzag line
  zigzag: (cx, cy, c = C.berry, s = 1, sw = 1.9) => `<path d="M${f(cx - 4.8 * s)} ${f(cy + 1.4 * s)} l${f(2.4 * s)} ${f(-2.8 * s)} l${f(2.4 * s)} ${f(2.8 * s)} l${f(2.4 * s)} ${f(-2.8 * s)} l${f(2.4 * s)} ${f(2.8 * s)}" fill="none" stroke="${c}" stroke-width="${f(sw * s)}"/>`,
  // three dots in a triangle
  dots: (cx, cy, c = C.cream, s = 1) => `<g fill="${c}" stroke="none"><circle cx="${f(cx - 2.6 * s)}" cy="${f(cy - 1.6 * s)}" r="${f(1.55 * s)}"/><circle cx="${f(cx + 2.6 * s)}" cy="${f(cy - 1.6 * s)}" r="${f(1.55 * s)}"/><circle cx="${f(cx)}" cy="${f(cy + 2.5 * s)}" r="${f(1.55 * s)}"/></g>`,
  // two diagonal candy stripes
  stripes: (cx, cy, c = C.cream, s = 1) => `<path d="M${f(cx - 4.4 * s)} ${f(cy + 1.6 * s)} L${f(cx - 0.6 * s)} ${f(cy - 4 * s)} M${f(cx + 0.6 * s)} ${f(cy + 4 * s)} L${f(cx + 4.4 * s)} ${f(cy - 1.6 * s)}" fill="none" stroke="${c}" stroke-width="${f(2.1 * s)}"/>`,
  // two holly leaves and a berry
  holly: (cx, cy, c = C.cream, s = 1) => `<path d="M${f(cx - 5 * s)} ${f(cy - 1.2 * s)} Q${f(cx - 2 * s)} ${f(cy - 4.6 * s)} ${f(cx)} ${f(cy + 1.2 * s)} Q${f(cx - 4.6 * s)} ${f(cy + 2.8 * s)} ${f(cx - 5 * s)} ${f(cy - 1.2 * s)} Z M${f(cx + 5 * s)} ${f(cy - 1.2 * s)} Q${f(cx + 2 * s)} ${f(cy - 4.6 * s)} ${f(cx)} ${f(cy + 1.2 * s)} Q${f(cx + 4.6 * s)} ${f(cy + 2.8 * s)} ${f(cx + 5 * s)} ${f(cy - 1.2 * s)} Z" fill="${c}" stroke="none"/><circle cx="${f(cx)}" cy="${f(cy + 2.4 * s)}" r="${f(1.7 * s)}" fill="${C.berry}" stroke="${C.ink}" stroke-width="${f(0.9 * s)}"/>`,
  // six-arm snowflake
  flake: (cx, cy, c = C.cream, s = 1) => `<path d="M${f(cx)} ${f(cy - 4.4 * s)} V${f(cy + 4.4 * s)} M${f(cx - 3.8 * s)} ${f(cy - 2.2 * s)} L${f(cx + 3.8 * s)} ${f(cy + 2.2 * s)} M${f(cx - 3.8 * s)} ${f(cy + 2.2 * s)} L${f(cx + 3.8 * s)} ${f(cy - 2.2 * s)}" fill="none" stroke="${c}" stroke-width="${f(1.7 * s)}"/>`,
};

// The pattern sets: [hue, motif, motif colour]. Spice jar labels and their shelf plates; utensil grips and their rail medallions.
export const SPICE = {
  cinnamon: { hue: C.berry, m: (x, y, s) => motif.star(x, y, C.cream, s) },
  // berry-deep on gold is about 5 : 1 (berry was 2.7 : 1, below the 3 : 1 cue minimum); 2.4 units wide on the plate
  ginger: { hue: C.gold, m: (x, y, s) => motif.zigzag(x, y, C.berryDeep, s, 2.5) },
  cloves: { hue: C.pine, m: (x, y, s) => motif.dots(x, y, C.cream, s) },
};
export const UTENSIL = {
  spoon: { hue: C.berry, m: (x, y, s) => motif.stripes(x, y, C.cream, s) },
  spatula: { hue: C.pine, m: (x, y, s) => motif.holly(x, y, C.cream, s) },
  whisk: { hue: C.frost, m: (x, y, s) => motif.flake(x, y, C.cream, s) },
};

// Cookie cutter outlines in a 30 x 30 box (the cutter's outer edge). The pegboard paints the same path as a silhouette.
export const CUTTER = {
  star: (() => { const p = []; for (let i = 0; i < 10; i++) { const r = i % 2 ? 6.2 : 12.8, a = (Math.PI / 5) * i - Math.PI / 2; p.push(`${f(15 + r * Math.cos(a))} ${f(16.4 + r * Math.sin(a))}`); } return 'M' + p.join(' L') + ' Z'; })(),
  tree: 'M15 4.5 L22.5 13 H19.5 L25.5 20.5 H21.5 L27.5 26.5 H17.5 V29 H12.5 V26.5 H2.5 L8.5 20.5 H4.5 L10.5 13 H7.5 Z',
  bell: 'M15 4.5 C9.5 4.5 7.8 9 7.6 14 C7.4 19 6 21.6 3.2 24.4 Q2.6 26.2 4.6 26.2 H25.4 Q27.4 26.2 26.8 24.4 C24 21.6 22.6 19 22.4 14 C22.2 9 20.5 4.5 15 4.5 Z',
};
