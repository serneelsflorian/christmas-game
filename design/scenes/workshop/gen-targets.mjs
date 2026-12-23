// Santa's workshop (F26): writes targets.json (schema version 2, docs/design/difficulty.md section 9) next to this file.
//   node design/scenes/workshop/gen-targets.mjs     then: node design/tools/check-layout.mjs workshop --layout=targets.json
// Normal mode only: no easy starts, no ghosts, no present (no `last`, nothing locked). No flat art: the scene exists as render/ only.
// Homes, cues, occluders and starts are typed here; the floor starts came out of a packing run and were then fixed.
import { writeFileSync } from 'node:fs';

// id: [group, w, h, home x, home y, snapRadius, spot]
const HOMES = {
  'tin-star': ['tin', 36, 38, 10, 158, 28, 'shelf-star'], 'tin-zigzag': ['tin', 36, 38, 70, 158, 28, 'shelf-zigzag'], 'tin-dots': ['tin', 36, 38, 130, 158, 28, 'shelf-dots'],
  'doll-small': ['doll', 28, 38, 14, 282, 28, 'stand-small'], 'doll-medium': ['doll', 36, 50, 68, 270, 28, 'stand-medium'], 'doll-large': ['doll', 44, 62, 124, 258, 28, 'stand-large'],
  'roll-holly': ['roll', 26, 64, 103, 344, 28, 'rack-holly'], 'roll-candy': ['roll', 26, 64, 163, 344, 28, 'rack-candy'], 'roll-trees': ['roll', 26, 64, 223, 344, 28, 'rack-trees'],
  'boot-stripes': ['boot', 42, 44, 165, 491, 30, 'bench-stripes'], 'boot-flake': ['boot', 42, 44, 233, 491, 30, 'bench-flake'], 'boot-checks': ['boot', 42, 44, 301, 491, 30, 'bench-checks'],
  hammer: ['hammer', 36, 62, 184, 260, 34, 'peg-hammer'], saw: ['saw', 88, 38, 224, 264, 36, 'peg-saw'],
  robot: ['robot', 42, 54, 264, 364, 34, 'stand-robot'], drum: ['drum', 50, 46, 318, 372, 34, 'stand-drum'],
  lantern: ['lantern', 34, 54, 351, 172, 34, 'hook-lantern'], 'santa-hat': ['hat', 48, 44, 44, 350, 34, 'peg-hat'],
  'sleigh-bells': ['bells', 42, 68, 334, 258, 36, 'hook-bells'], 'wish-list': ['list', 42, 62, 299, 162, 34, 'cork-list'],
};
const SCRAPS = { 'candy-broken': [42, 32], 'pencil-snapped': [44, 28], 'paper-ball': [32, 30], offcut: [44, 32] };
const BASKET = { x: 10, y: 570, width: 74, height: 36 };
const SLOTS = [[10, 568, 38, 34], [46, 568, 38, 34], [22, 578, 38, 32], [42, 580, 38, 32]];

const CUES = {
  'card-star': [16, 208, 24, 19], 'card-zigzag': [76, 208, 24, 19], 'card-dots': [136, 208, 24, 19],
  'sil-doll-small': [14, 282, 28, 38], 'sil-doll-medium': [68, 270, 36, 50], 'sil-doll-large': [124, 258, 44, 62],
  'swatch-holly': [103, 411, 26, 20], 'swatch-candy': [163, 411, 26, 20], 'swatch-trees': [223, 411, 26, 20],
  'tag-stripes': [173, 463, 26, 20], 'tag-flake': [241, 463, 26, 20], 'tag-checks': [309, 463, 26, 20],
  'sil-hammer': [184, 260, 36, 62], 'sil-saw': [224, 264, 88, 38], 'sil-robot': [264, 364, 42, 54], 'sil-drum': [318, 372, 50, 46],
  'patch-lantern': [351, 172, 34, 54], 'patch-hat': [44, 350, 48, 44], 'patch-bells': [334, 258, 42, 68], 'patch-list': [299, 162, 42, 62], 'crate-sign': [12, 615, 70, 34],
};
const OCCLUDERS = [
  { id: 'crate', rects: [[6, 602, 82, 60]] },
  { id: 'sack', rects: [[121, 590, 70, 12], [114, 600, 84, 14], [109, 612, 94, 56]] },
  { id: 'sleigh', rects: [[246, 602, 12, 22], [252, 590, 22, 40], [262, 618, 150, 46], [330, 602, 80, 20], [240, 680, 170, 9], [280, 662, 8, 20], [350, 662, 8, 20]] },
];
const ZONES = [
  { id: 'floor', x: 4, y: 543, width: 382, height: 265 }, { id: 'sill', x: 172, y: 192, width: 122, height: 58 },
  { id: 'stove', x: 2, y: 398, width: 92, height: 46 }, { id: 'bench-left', x: 100, y: 484, width: 60, height: 60 }, { id: 'bench-right', x: 344, y: 484, width: 44, height: 62 },
];
// starts: [x centre, y centre, rotation, extra]; first the ones on and behind furniture, then the open floor
const starts = {
  'doll-medium': [201, 221, 90, {}], 'candy-broken': [261, 222, -14, {}], 'doll-small': [44, 421, 90, {}], 'tin-dots': [130, 516, 90, {}],
  'paper-ball': [369, 518, 8, {}],
  'roll-trees': [140, 585, -24, { layer: 'back', hidden: true }], 'tin-star': [212, 624, 64, { layer: 'back', hidden: true }],
  'santa-hat': [296, 609, -24, { layer: 'back', hidden: true }], 'boot-flake': [357, 594, 28, { layer: 'back', hidden: true }],
  saw: [53.9, 733.7, -24, {}],
  'wish-list': [197.0, 769.0, -28, {'under': 'boot-stripes'}],
  'doll-large': [353.3, 715.3, 90, {}],
  'sleigh-bells': [259.3, 766.7, -42, {}],
  'roll-holly': [239, 569, 68, {}],
  'roll-candy': [40.3, 784.3, 73, {}],
  robot: [105.2, 771.3, 74, {}],
  drum: [351.5, 775.1, 22, {}],
  hammer: [215.8, 705.1, -52, {}],
  lantern: [123.6, 697.8, 67, {}],
  'boot-stripes': [163.2, 772.6, 74, {}],
  'boot-checks': [285.5, 722.8, -44, {}],
  'tin-zigzag': [34.4, 686.3, 91, {}],
  offcut: [159.7, 725.4, -23, {}],
  'pencil-snapped': [319.5, 764.4, 38, {'under': 'drum', 'hidden': true}],
};

const size = (id) => (HOMES[id] ? HOMES[id].slice(1, 3) : SCRAPS[id]);
const ids = [...Object.keys(HOMES), ...Object.keys(SCRAPS)];
const home = (id) => { const h = HOMES[id]; return h ? { x: h[3], y: h[4], width: h[1], height: h[2] } : { ...BASKET }; };
// drawing order: hidden ones and flat things first
const order = [...ids].sort((a, b) => rank(a) - rank(b));
function rank(id) { return starts[id][3].layer === 'back' ? 0 : starts[id][3].under ? 1 : ids.some((o) => starts[o][3].under === id) ? 3 : 2; }
const items = order.map((id) => {
  const [w, h] = size(id), d = !HOMES[id], [x, y, r, extra] = starts[id], H = HOMES[id];
  return { id, group: d ? 'decoy' : H[0], key: d ? 'basket' : H[6], width: w, height: h, ...(d ? { decoy: true } : {}), modes: ['normal'],
    target: d ? { spot: 'basket', ...BASKET, layer: 'back' } : { spot: H[6], x: H[3], y: H[4], width: w, height: h, ...(id === 'lantern' ? { lit: 'lit-lantern' } : {}), ...(H[0] === 'roll' ? { layer: 'back' } : {}) },
    snapRadius: d ? 40 : H[5], start: { x: +(x - w / 2).toFixed(1), y: +(y - h / 2).toFixed(1), rotation: r, ...extra } };
});
const easyFirst = ['robot', 'drum', 'hammer', 'saw', 'lantern', 'sleigh-bells'];
const helpRank = (i) => (i.decoy ? 9 : i.start.hidden ? 6 : easyFirst.includes(i.id) ? 1 : 3);
const data = {
  version: 2, _doc: "F26 Santa's workshop, the room of the race. Schema v2 (docs/design/difficulty.md section 9). Normal mode only: no easy starts, no ghosts, no last item, no flat art. Room units, boxes are x/y TOP-LEFT + width/height, rotation in degrees around the centre. items[] order is the stacking order of loose items. Generated by gen-targets.mjs in this folder.",
  viewBox: [0, 0, 390, 844], safePlayRect: { x: 0, y: 142, width: 390, height: 668 },
  modes: { normal: { matching: 'key', ghosts: 'never', help: { idleMs: 25000, repeatMs: 20000, wrongDropsForRing: 2, order: [...items].sort((a, b) => helpRank(a) - helpRank(b)).map((i) => i.id), ring: { shape: 'rounded-rect', pad: 4, rx: 8 } }, timeTargetSec: 180 },
    easy: { matching: 'group', ghosts: 'never', help: null, otherItems: null, timeTargetSec: 60, _doc: 'Not played in this scene: no item lists it.' } },
  basket: { key: 'basket', ...BASKET, slots: SLOTS.map(([x, y, width, height]) => ({ x, y, width, height })), layer: 'back', _doc: 'The open scrap crate.' },
  occluders: OCCLUDERS.map((o) => ({ ...o, layer: 'front' })), cues: Object.entries(CUES).map(([id, rect]) => ({ id, rect })), startZones: ZONES, items,
};
const line = (o) => JSON.stringify(o);
let s = JSON.stringify({ ...data, items: '@I', cues: '@C', occluders: '@O', startZones: '@Z' }, null, 1);
for (const [k, l] of [['@I', items], ['@C', data.cues], ['@O', data.occluders], ['@Z', ZONES]]) s = s.replace(`"${k}"`, () => `[\n  ${l.map(line).join(',\n  ')}\n ]`);
writeFileSync(new URL('targets.json', import.meta.url), s + '\n');
