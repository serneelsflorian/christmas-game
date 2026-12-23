// V1 (#72): writes PLACEHOLDER images for a rendered scene, design/scenes/<id>/render/, from the scene's flat SVG art,
// so the game's image path can be built and tested before the Blender renders exist. They are marked as such
// (a cold tint, "placeholder" on the wall, "placeholder": true in render.json) and can never go live: the build and
// npm test refuse it. The designer's files replace the whole folder.
//   node design/tools/gen-placeholder-render.mjs living-room
// Needs Playwright with Chromium (used as the rasteriser and WebP encoder); it is not a dependency of this repo:
//   npm i --no-save playwright, or NODE_PATH=<folder with playwright>
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bbox, corners } from './geom.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const SCENES = fileURLToPath(new URL('../scenes/', import.meta.url));
const ROOM = [-120, -60, 630, 964];
const PX = { room: 1.5, item: 2 };

const id = process.argv[2];
if (!id || !existsSync(path.join(SCENES, id, 'scene.json'))) {
  console.error('usage: node design/tools/gen-placeholder-render.mjs <scene id>');
  process.exit(1);
}
const dir = path.join(SCENES, id);
const out = path.join(dir, 'render');
if (existsSync(path.join(out, 'render.json')) && !JSON.parse(readFileSync(path.join(out, 'render.json'), 'utf8')).placeholder) {
  console.error(`gen-placeholder-render: ${id} has a real render, not overwritten`);
  process.exit(1);
}
const scene = JSON.parse(readFileSync(path.join(dir, 'scene.json'), 'utf8'));
const layout = JSON.parse(readFileSync(path.join(dir, scene.layout), 'utf8'));
const read = (p) => readFileSync(path.join(dir, scene.artRoot, p), 'utf8');

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent('<!doctype html><body></body>');
await page.evaluate(() => {
  /** Rasterises the part `view` of an SVG file onto a new canvas of w x h px. `hide`: ids of groups to leave out;
   *  `only`: the one group to keep. */
  window.raster = async (raw, view, w, h, { hide = [], only = null } = {}) => {
    const doc = new DOMParser().parseFromString(raw, 'image/svg+xml');
    const root = doc.documentElement;
    for (const g of hide) doc.getElementById(g)?.remove();
    if (only) {
      const keep = doc.getElementById(only);
      for (const e of [...root.children]) if (e !== keep && e.tagName !== 'defs') e.remove();
    }
    root.setAttribute('viewBox', view.join(' '));
    root.setAttribute('width', w);
    root.setAttribute('height', h);
    root.setAttribute('preserveAspectRatio', 'none');
    const img = new Image();
    img.src = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(doc)], { type: 'image/svg+xml' }));
    await img.decode();
    const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
    c.getContext('2d').drawImage(img, 0, 0, w, h);
    return c;
  };
  window.webp = (c, opaque, q) => {
    let from = c;
    if (opaque) {
      from = Object.assign(document.createElement('canvas'), { width: c.width, height: c.height });
      from.getContext('2d', { alpha: false }).drawImage(c, 0, 0);
    }
    return from.toDataURL('image/webp', q).split(',')[1];
  };
  /** A flat colour over what is drawn already (and nowhere else). */
  window.tint = (c, colour, op = 'source-atop') => {
    const g = c.getContext('2d');
    g.save();
    g.globalCompositeOperation = op;
    g.fillStyle = colour;
    g.fillRect(0, 0, c.width, c.height);
    g.restore();
  };
});

rmSync(out, { recursive: true, force: true });
const save = (src, base64) => {
  mkdirSync(path.dirname(path.join(out, src)), { recursive: true });
  writeFileSync(path.join(out, src), Buffer.from(base64, 'base64'));
};
const COLD = 'rgba(70, 140, 190, 0.22)';
const manifest = { placeholder: true, room: { off: 'room-off.webp', on: 'room-on.webp', rect: ROOM }, edge: '#b9bdb4', front: null, lit: {}, items: {}, thumb: 'thumb.webp' };

// ---------- room and front ----------
const litIds = [...new Set(layout.items.map((i) => i.target.lit).filter(Boolean))];
const room = await page.evaluate(
  async ({ room, lit, litIds, R, px, COLD }) => {
    const [w, h] = [R[2] * px, R[3] * px];
    const word = (c) => {
      const g = c.getContext('2d');
      g.save();
      g.scale(px, px);
      g.translate(-R[0], -R[1]);
      g.font = '600 26px sans-serif';
      g.textAlign = 'center';
      g.fillStyle = 'rgba(20, 60, 90, 0.75)';
      g.fillText('placeholder', 195, 126);
      g.restore();
    };
    const off = await raster(room, R, w, h);
    tint(off, COLD);
    tint(off, 'rgb(196, 190, 208)', 'multiply');
    word(off);
    const on = await raster(room, R, w, h);
    tint(on, COLD);
    on.getContext('2d').drawImage(await raster(lit, R, w, h, { hide: litIds }), 0, 0);
    word(on);
    return { off: webp(off, true, 0.8), on: webp(on, true, 0.8) };
  },
  { room: read(layout.layers.room), lit: read(layout.layers.lit), litIds, R: ROOM, px: PX.room, COLD },
);
save('room-off.webp', room.off);
save('room-on.webp', room.on);

const front = await page.evaluate(
  async ({ raw, R, px, COLD }) => {
    document.body.innerHTML = raw;
    const b = document.querySelector('svg').getBBox();
    document.body.innerHTML = '';
    const even = (v, up) => 2 * Math[up ? 'ceil' : 'floor'](v / 2);
    const x0 = Math.max(R[0], even(b.x - 4, false));
    const y0 = Math.max(R[1], even(b.y - 4, false));
    const x1 = Math.min(R[0] + R[2], even(b.x + b.width + 4, true));
    const y1 = Math.min(R[1] + R[3], even(b.y + b.height + 4, true));
    const rect = [x0, y0, x1 - x0, y1 - y0];
    const [w, h] = [rect[2] * px, rect[3] * px];
    const off = await raster(raw, rect, w, h);
    tint(off, COLD);
    tint(off, 'rgba(0, 0, 0, 0.2)');
    const on = await raster(raw, rect, w, h);
    tint(on, COLD);
    return { rect, off: webp(off, false, 0.8), on: webp(on, false, 0.8) };
  },
  { raw: read(layout.layers.front), R: ROOM, px: PX.room, COLD },
);
manifest.front = { off: 'front-off.webp', on: 'front-on.webp', rect: front.rect };
save('front-off.webp', front.off);
save('front-on.webp', front.on);

for (const g of litIds) {
  const t = layout.items.find((i) => i.target.lit === g).target;
  const rect = [t.x - 40, t.y - 40, t.width + 80, t.height + 80];
  const src = `lit/${g}.webp`;
  save(src, await page.evaluate(async ({ raw, rect, g, px }) => webp(await raster(raw, rect, rect[2] * px, rect[3] * px, { only: g }), false, 0.8), { raw: read(layout.layers.lit), rect, g, px: PX.item }));
  manifest.lit[g] = { src, rect };
}

// ---------- items ----------
const upright = (raw, w, h, pad) =>
  page.evaluate(async ({ raw, w, h, pad, px }) => {
    const [, , vw, vh] = new DOMParser().parseFromString(raw, 'image/svg+xml').documentElement.getAttribute('viewBox').split(/\s+/).map(Number);
    const [ax, ay] = [(pad * vw) / w, (pad * vh) / h];
    const c = await raster(raw, [-ax, -ay, vw + 2 * ax, vh + 2 * ay], (w + 2 * pad) * px, (h + 2 * pad) * px);
    return webp(c, false, 0.85);
  }, { raw, w, h, pad, px: PX.item });

/** The thing at a start's rotation with a soft shadow on the floor to its lower right. */
async function loose(raw, it, start) {
  const b = bbox(corners({ x: 0, y: 0, width: it.width, height: it.height, rotation: start.rotation }));
  const x = Math.floor(b[0]) - 6, y = Math.floor(b[1]) - 6;
  const rect = [x, y, Math.ceil(b[2]) + 10 - x, Math.ceil(b[3]) + 12 - y];
  const image = await page.evaluate(async ({ raw, rect, w, h, rot, px }) => {
    const vb = new DOMParser().parseFromString(raw, 'image/svg+xml').documentElement.getAttribute('viewBox').split(/\s+/).map(Number);
    const thing = await raster(raw, vb, w * px * 2, h * px * 2);
    const c = Object.assign(document.createElement('canvas'), { width: rect[2] * px, height: rect[3] * px });
    const g = c.getContext('2d');
    const draw = (dx, dy) => {
      g.setTransform(px, 0, 0, px, (w / 2 - rect[0] + dx) * px, (h / 2 - rect[1] + dy) * px);
      g.rotate((rot * Math.PI) / 180);
      g.drawImage(thing, -w / 2, -h / 2, w, h);
      g.setTransform(1, 0, 0, 1, 0, 0);
    };
    g.filter = `brightness(0) blur(${1.6 * px}px) opacity(0.45)`;
    draw(2, 4);
    g.filter = 'none';
    draw(0, 0);
    return webp(c, false, 0.85);
  }, { raw, rect, w: it.width, h: it.height, rot: start.rotation, px: PX.item });
  return { rect, image };
}

for (const it of layout.items) {
  const raw = read(it.art);
  const pad = 2;
  const rect = [-pad, -pad, it.width + 2 * pad, it.height + 2 * pad];
  const entry = (manifest.items[it.id] = {});
  const add = (key, suffix, r, image) => {
    entry[key] = { src: `items/${it.id}${suffix}.webp`, rect: r };
    save(entry[key].src, image);
  };
  add('upright', '', rect, await upright(raw, it.width, it.height, pad));
  const l = await loose(raw, it, it.start);
  add('loose', '-loose', l.rect, l.image);
  if (it.easy?.start && it.easy.start.rotation !== it.start.rotation) {
    const e = await loose(raw, it, it.easy.start);
    add('looseEasy', '-loose-easy', e.rect, e.image);
  }
  // things that hang have no shadow under them (this list fits the living room)
  if (!it.decoy && !['bauble', 'stocking'].includes(it.group)) {
    const w = 2 * Math.round(it.width / 2) + 12;
    const r = [Math.round((it.width - w) / 2), it.height - 7, w, 14];
    add('shadow', '-shadow', r, await page.evaluate(({ w, h, px }) => {
      const c = Object.assign(document.createElement('canvas'), { width: w * px, height: h * px });
      const g = c.getContext('2d');
      g.scale((w * px) / 2, (h * px) / 2);
      const grad = g.createRadialGradient(1, 1, 0, 1, 1, 1);
      grad.addColorStop(0, 'rgba(43, 28, 36, 0.55)');
      grad.addColorStop(0.6, 'rgba(43, 28, 36, 0.3)');
      grad.addColorStop(1, 'rgba(43, 28, 36, 0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, 2, 2);
      return webp(c, false, 0.85);
    }, { w, h: 14, px: PX.item }));
  }
  if (it.modes.includes('easy')) entry.ghost = { ...entry.upright };
  if (it.last) add('open', '-open', rect, await upright(read(scene.openArt), it.width, it.height, pad));
}

// ---------- thumbnail: the tidy room, from the flat one ----------
save('thumb.webp', await page.evaluate(async ({ raw, crop, COLD }) => {
  const c = await raster(raw, crop, 256, 380);
  tint(c, COLD);
  return webp(c, true, 0.8);
}, { raw: readFileSync(path.join(dir, 'thumb.svg'), 'utf8'), crop: scene.thumb?.crop ?? [0, 100, 390, 579], COLD }));

writeFileSync(path.join(out, 'render.json'), `${JSON.stringify(manifest, null, 2).replace(/\[\s+([^\]{}]+?)\s+\]/g, (_, v) => `[${v.replace(/\s+/g, ' ')}]`)}\n`);
await browser.close();
console.log(`gen-placeholder-render: ${id} -> design/scenes/${id}/render/ (run node design/tools/check-layout.mjs ${id})`);
