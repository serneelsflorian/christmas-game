// F23: writes design/print/<scene>.jpg, the front picture of the printed card (89 x 98 mm, server/printCard.ts).
//   node --experimental-strip-types design/tools/gen-print.mjs <scene> <picture.png>   a delivered picture: cropped to 89 : 98, JPEG. A picture of
//                                                           the whole room is cropped at CROP_TOP, any other in the centre
//   node --experimental-strip-types design/tools/gen-print.mjs <scene>                 no delivered picture yet: made from the scene's own art,
//                                                           tidy and with the lights on (rendered art when it is live)
//   node --experimental-strip-types design/tools/gen-print.mjs --back <gift.png>   gift.png, the present on the back, without its metadata
//   node --experimental-strip-types design/tools/gen-print.mjs --guide                 guide-front.jpg, the small picture in the admin's folding guide
// Look at the result, then commit it. Needs Playwright with Chromium, which is not a dependency of this repo: install
// it globally (npm i -g playwright) and run with NODE_PATH="$(npm root -g)" if require() does not find it.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RENDERED_LIVE, isSceneId } from '../../src/sceneList.ts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const OUT = path.join(ROOT, 'design', 'print');
const SIZE_MM = [89, 98];
const DPI = { min: 300, max: 400 }; // more than max is only weight
const QUALITY = 88;
const ASPECT = SIZE_MM[0] / SIZE_MM[1];
const pxFor = (dpi) => SIZE_MM.map((mm) => Math.ceil((mm / 25.4) * dpi));

// The part of the 390 x 844 room on the card: the full width, from this y down. The present is always in it.
const CROP_TOP = { 'living-room': 257.5, kitchen: 245, attic: 238, porch: 215, bedroom: 245, office: 234 };
const CROP_W = 390;
const ROOM_H = 844;
// The game draws the light of a placed lamp below everything. A candle flame looks right only above its candle.
const LIT_ABOVE = new Set(['living-room']);

const read = (...p) => readFileSync(path.join(ROOT, ...p));
const json = (...p) => JSON.parse(read(...p).toString('utf8'));
const dataUrl = (buf, type) => `data:${type};base64,${buf.toString('base64')}`;

/** An SVG file as a nested <svg> in a box, its ids made unique so that two files never share a gradient or clip. */
let nested = 0;
function nest(raw, { x, y, width, height }) {
  const open = /<svg[^>]*>/.exec(raw)[0];
  const viewBox = /viewBox="([^"]+)"/.exec(open)[1];
  const p = `n${nested++}-`;
  const inner = raw
    .slice(raw.indexOf(open) + open.length, raw.lastIndexOf('</svg>'))
    .replace(/<title>[\s\S]*?<\/title>/, '')
    .replace(/\bid="/g, `id="${p}`)
    .replace(/url\(#/g, `url(#${p}`)
    .replace(/href="#/g, `href="#${p}`);
  return `<svg x="${x}" y="${y}" width="${width}" height="${height}" viewBox="${viewBox}" preserveAspectRatio="none">${inner}</svg>`;
}

/** The tidy room, lights on, bottom to top as the game stacks it: room, back layer, front furniture, items. */
function sceneSvg(id) {
  const dir = ['design', 'scenes', id];
  const cfg = json(...dir, 'scene.json');
  const rendered = RENDERED_LIVE[id] ? json(...dir, 'render', 'render.json') : null;
  const layout = rendered?.layout ? json(...dir, 'render', rendered.layout) : json(...dir, cfg.layout);
  const full = { x: 0, y: 0, width: layout.viewBox[2], height: layout.viewBox[3] };
  const svg = (file, box) => nest(read(...dir, cfg.artRoot, file).toString('utf8'), box);
  const pic = ({ src, rect: [x, y, w, h] }, at = { x: 0, y: 0 }) =>
    `<image x="${at.x + x}" y="${at.y + y}" width="${w}" height="${h}" preserveAspectRatio="none" href="${dataUrl(read(...dir, 'render', src), 'image/webp')}"/>`;
  const back = [];
  const top = [];
  const lit = [];
  let slot = 0;
  for (const it of layout.items) {
    if (!it.modes.includes('normal')) continue;
    let box = it.target;
    if (it.decoy) {
      const sl = layout.basket.slots[slot++];
      box = { x: sl.x + (sl.width - it.width) / 2, y: sl.y + (sl.height - it.height) / 2, width: it.width, height: it.height };
    }
    const art = rendered?.items[it.id];
    // a rendered thing keeps the soft shadow it has when it stands in its place
    const drawn = art ? (art.shadow && !it.decoy ? pic(art.shadow, box) : '') + pic(art.upright, box) : svg(it.art, box);
    (it.decoy || it.target.layer === 'back' ? back : top).push(drawn);
    if (rendered && it.target.lit && rendered.lit[it.target.lit]) lit.push(pic(rendered.lit[it.target.lit]));
  }
  const room = rendered ? pic({ src: rendered.room.on, rect: rendered.room.rect }) : svg(cfg.room, full) + svg(cfg.roomLit, full); // the lit file is only the light
  const flames = (rendered?.flames ?? []).map((f) => pic(f));
  const front = rendered ? pic({ src: rendered.front.on, rect: rendered.front.rect }) : layout.layers?.front ? svg(layout.layers.front, full) : '';
  const crop = `0 ${CROP_TOP[id]} ${CROP_W} ${CROP_W / ASPECT}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${crop}" preserveAspectRatio="xMidYMid slice">${[room, ...flames, ...(LIT_ABOVE.has(id) ? [] : lit), ...back, front, ...top, ...(LIT_ABOVE.has(id) ? lit : [])].join('\n')}</svg>`;
}

/** A JPEG without its metadata: only the JFIF header stays of the APPn and comment segments (no profile means sRGB). */
function bareJpeg(jpg) {
  const out = [jpg.subarray(0, 2)];
  let at = 2;
  while (jpg[at + 1] !== 0xda) {
    const end = at + 2 + jpg.readUInt16BE(at + 2);
    const marker = jpg[at + 1];
    if (marker === 0xe0 || !((marker >= 0xe1 && marker <= 0xef) || marker === 0xfe)) out.push(jpg.subarray(at, end));
    at = end;
  }
  return Buffer.concat([...out, jpg.subarray(at)]);
}

/** A PNG with only the chunks that make the picture. */
function barePng(png) {
  const out = [png.subarray(0, 8)];
  for (let at = 8; at < png.length; ) {
    const end = at + 12 + png.readUInt32BE(at);
    if (['IHDR', 'PLTE', 'tRNS', 'IDAT', 'IEND'].includes(png.toString('latin1', at + 4, at + 8))) out.push(png.subarray(at, end));
    at = end;
  }
  return Buffer.concat(out);
}

/** Takes the picture of `html` that fills a page of w x h px. */
async function shoot(html, [width, height], quality = QUALITY) {
  let chromium;
  try {
    ({ chromium } = createRequire(import.meta.url)('playwright'));
  } catch {
    throw new Error('Playwright is not installed: npm i -g playwright, then NODE_PATH="$(npm root -g)" node design/tools/gen-print.mjs ...');
  }
  const browser = await chromium.launch({ args: ['--force-color-profile=srgb'] });
  try {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.setContent(`<style>body{margin:0;background:#fff}body>*{display:block;width:100vw;height:100vh;object-fit:cover}</style>${html}`);
    await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
    await page.waitForTimeout(500); // <image> elements inside the SVG have no decode()
    return bareJpeg(await page.screenshot({ type: 'jpeg', quality }));
  } finally {
    await browser.close();
  }
}

const [scene, delivered] = process.argv.slice(2);
if (scene === '--guide') {
  const src = dataUrl(read('design', 'print', 'living-room.jpg'), 'image/jpeg');
  writeFileSync(path.join(OUT, 'guide-front.jpg'), await shoot(`<img src="${src}">`, [267, 294], 82));
  console.log('gen-print: design/print/guide-front.jpg');
} else if (scene === '--back') {
  if (!delivered) throw new Error('usage: gen-print.mjs --back <gift.png>');
  writeFileSync(path.join(OUT, 'gift.png'), barePng(readFileSync(delivered)));
  console.log('gen-print: design/print/gift.png');
} else {
  if (!isSceneId(scene)) throw new Error(`usage: gen-print.mjs <scene> [picture.png]; unknown scene "${scene ?? ''}"`);
  let html;
  let size = pxFor(DPI.max);
  if (delivered) {
    if (!existsSync(delivered)) throw new Error(`${delivered} is not there`);
    const png = readFileSync(delivered);
    if (png.length < 24 || png.toString('latin1', 1, 4) !== 'PNG') throw new Error(`${delivered} is not a PNG`);
    const [w, h] = [png.readUInt32BE(16), png.readUInt32BE(20)];
    // the largest 89 : 98 part of it, never enlarged
    const cropW = Math.min(w, h * ASPECT);
    if (cropW < size[0]) size = [Math.round(cropW), Math.round(cropW / ASPECT)];
    const [minW, minH] = pxFor(DPI.min);
    if (size[0] < minW || size[1] < minH) {
      console.warn(`gen-print: WARNING ${delivered} is ${w} x ${h} px: ${Math.round((cropW / SIZE_MM[0]) * 25.4)} dpi on the card, it needs at least ${minW} x ${minH} px (${DPI.min} dpi)`);
    }
    // the whole 390 x 844 room, at any size: the same part of it as the card always shows
    const wholeRoom = Math.abs((h / w) * CROP_W - ROOM_H) < 1;
    const lost = 1 - (cropW * (cropW / ASPECT)) / (w * h);
    if (!wholeRoom && lost > 0.02) console.warn(`gen-print: WARNING ${Math.round(lost * 100)} % of ${delivered} is cropped away (it is not 89 : 98)`);
    const at = wholeRoom ? (CROP_TOP[scene] / (ROOM_H - CROP_W / ASPECT)) * 100 : 50;
    html = `<img style="object-position:50% ${at}%" src="${dataUrl(png, 'image/png')}">`;
  } else {
    // rendered art has 2.5 to 3 px per room unit: 3 is all there is
    if (RENDERED_LIVE[scene]) size = [CROP_W * 3, Math.round((CROP_W * 3) / ASPECT)];
    html = sceneSvg(scene);
  }
  const jpeg = await shoot(html, size);
  writeFileSync(path.join(OUT, `${scene}.jpg`), jpeg);
  console.log(`gen-print: design/print/${scene}.jpg, ${size.join(' x ')} px, ${Math.round(jpeg.length / 1024)} KB`);
}
