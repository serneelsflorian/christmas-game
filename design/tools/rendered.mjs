// V1 (#72): checks the rendered version of a scene, design/scenes/<id>/render/ (render.json and its WebP images). The
// format and these rules are described in design/scenes/README.md, "Rendered scenes". Used by check-layout.mjs, the
// tests (server/rendered.test.ts) and every build (vite.config.ts). No dependencies: WebP headers are read here.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bbox, corners } from './geom.mjs';
import { RACE_ONLY_SCENES } from '../../src/sceneList.ts';

export const SCENES = fileURLToPath(new URL('../scenes/', import.meta.url));
export const BUDGET = 1.5 * 1024 * 1024;
const MIN_DENSITY = 1.5; // px per room unit; below it an image looks soft (warning)
const THUMB = [256, 380];
// How far a phone shows past the 390 x 844 room: 390 x 664 CSS px shows 53 units left and right, 360 x 800 shows 12
// above and below (warning).
const BLEED = { x: 53, y: 12 };

/** Size and alpha of a WebP file from its header (lossy, lossless and extended), or null when it is not a whole one. */
export function webpInfo(buf) {
  if (buf.length < 30 || buf.length < buf.readUInt32LE(4) + 8 || buf.toString('latin1', 0, 4) !== 'RIFF' || buf.toString('latin1', 8, 12) !== 'WEBP') return null;
  const u24 = (o) => buf[o] | (buf[o + 1] << 8) | (buf[o + 2] << 16);
  switch (buf.toString('latin1', 12, 16)) {
    case 'VP8X':
      return { width: u24(24) + 1, height: u24(27) + 1, alpha: (buf[20] & 0x10) !== 0 };
    case 'VP8L': {
      if (buf[20] !== 0x2f) return null;
      const b = buf.readUInt32LE(21);
      return { width: (b & 0x3fff) + 1, height: ((b >>> 14) & 0x3fff) + 1, alpha: ((b >>> 28) & 1) === 1 };
    }
    case 'VP8 ':
      if (u24(23) !== 0x2a019d) return null;
      return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff, alpha: false };
    default:
      return null;
  }
}

/**
 * F26 (#101): a room for the race only. It has no flat version, no easy mode, no start card and no big present: all its
 * things are ordinary ones.
 */
export const isRaceOnly = (id) => RACE_ONLY_SCENES.includes(id);

/** Ids of the scenes that have a render/ folder. */
export function renderedScenes(scenes = SCENES) {
  return readdirSync(scenes, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(path.join(scenes, d.name, 'render')))
    .map((d) => d.name);
}

const isRect = (r) => Array.isArray(r) && r.length === 4 && r.every((v) => typeof v === 'number' && Number.isFinite(v)) && r[2] > 0 && r[3] > 0;
const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
/** Share of box b (x0, y0, x1, y1) that rect r covers. */
function covered(r, b) {
  const w = Math.min(r[0] + r[2], b[2]) - Math.max(r[0], b[0]);
  const h = Math.min(r[1] + r[3], b[3]) - Math.max(r[1], b[1]);
  return w <= 0 || h <= 0 ? 0 : (w * h) / ((b[2] - b[0]) * (b[3] - b[1]));
}

/** Texts of scene.json that render.json may replace, with their longest length. */
export const TEXTS = { roomLabel: 200, defaultGreeting: 200, cardTitle: 60, cardEyebrow: 40, presentPlace: 40, basketWord: 16 };

const inside = (r, o, slack = 1) => r[0] >= o[0] - slack && r[1] >= o[1] - slack && r[0] + r[2] <= o[0] + o[2] + slack && r[1] + r[3] <= o[1] + o[3] + slack;

function listFiles(dir, prefix = '') {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? listFiles(path.join(dir, e.name), `${prefix}${e.name}/`) : [prefix + e.name]));
}

/**
 * Checks one rendered scene. `errors` must be empty for a build; `warnings` are for the designer to look at.
 * `layoutFile` is the layout it is played with (its own, or the scene's).
 */
export function checkRender(id, scenes = SCENES) {
  const dir = path.join(scenes, id);
  const render = path.join(dir, 'render');
  const errors = [];
  const warnings = [];
  const result = { errors, warnings, info: '', placeholder: false, layoutFile: null, things: null, labels: {} };
  const stop = (msg) => {
    errors.push(msg);
    return result;
  };
  if (!existsSync(path.join(render, 'render.json'))) return stop('render/render.json is missing');
  let m;
  try {
    m = JSON.parse(readFileSync(path.join(render, 'render.json'), 'utf8'));
  } catch (e) {
    return stop(`render/render.json is not valid JSON: ${e.message}`);
  }
  if (!isObject(m)) return stop('render/render.json must be an object');
  result.placeholder = m.placeholder === true;

  // ---------- the layout ----------
  const scene = JSON.parse(readFileSync(path.join(dir, 'scene.json'), 'utf8'));
  const flatFile = path.join(dir, scene.layout);
  let layoutFile = flatFile;
  if (m.layout !== undefined) {
    if (typeof m.layout !== 'string' || !/^[\w-]+\.json$/.test(m.layout)) return stop(`layout: "${m.layout}" must be the name of a .json file in render/`);
    layoutFile = path.join(render, m.layout);
    if (!existsSync(layoutFile)) return stop(`layout: render/${m.layout} is missing`);
  }
  result.layoutFile = layoutFile;
  const layout = JSON.parse(readFileSync(layoutFile, 'utf8'));
  const byId = new Map(layout.items.map((i) => [i.id, i]));
  const count = (mode) => layout.items.filter((i) => i.modes?.includes(mode)).length;
  result.things = { normal: count('normal'), easy: count('easy') };
  // the game styles the big present by its id
  const last = layout.items.filter((i) => i.last).map((i) => i.id);
  const raceOnly = isRaceOnly(id);
  if (raceOnly) {
    for (const i of last) errors.push(`layout: ${i} is "last", a room for the race has no big present`);
    if (result.things.easy) errors.push(`layout: ${result.things.easy} things in easy, a room for the race is normal only`);
  } else if (last.join() !== 'gift-final') errors.push(`layout: exactly one item must be "last", the big present "gift-final" (got ${last.join(', ') || 'none'})`);

  // the reveal draws the same present, at this size (src/reveal.ts GIFT_W, GIFT_H)
  const size = (l) => l.items.filter((i) => i.last).map((i) => `${i.width} x ${i.height}`).join();
  const flatSize = raceOnly ? '' : size(JSON.parse(readFileSync(flatFile, 'utf8')));
  if (!raceOnly && last.length === 1 && size(layout) !== flatSize) errors.push(`layout: gift-final is ${size(layout)}, it must stay ${flatSize} (the size of the present in the reveal)`);

  // ---------- texts of the rendered version, over scene.json ----------
  if (m.labels !== undefined && !(isObject(m.labels) && Object.values(m.labels).every((l) => typeof l === 'string' && l.trim()))) {
    errors.push('labels: must be an object of texts by item id');
  } else result.labels = m.labels ?? {};
  for (const l of Object.keys(result.labels)) if (!byId.has(l)) errors.push(`labels: "${l}" is not an item of the layout`);
  const labels = { ...scene.labels, ...result.labels };
  for (const i of byId.keys()) if (!labels[i]) errors.push(`labels: ${i} has no label in scene.json or render.json`);
  if (m.startThumbs !== undefined && !Array.isArray(m.startThumbs)) errors.push('startThumbs: must be a list of item ids');
  else for (const t of m.startThumbs ?? scene.startThumbs ?? []) if (!byId.has(t)) errors.push(`startThumbs: "${t}" is not an item of the layout${m.startThumbs ? '' : ' (from scene.json: give render.json its own startThumbs)'}`);

  if (Array.isArray(m.startThumbs) && m.startThumbs.length === 0) errors.push('startThumbs: must name at least one item');
  for (const [k, max] of Object.entries(TEXTS)) {
    const t = m[k];
    if (t === undefined) continue;
    if (typeof t !== 'string' || !t.trim()) errors.push(`${k}: must be a text (leave it out to keep the one of scene.json)`);
    else if (/[\p{Cc}\u202A-\u202E\u2066-\u2069]/u.test(t)) errors.push(`${k}: must be one line, without control characters`);
    else if ([...t].length > max) errors.push(`${k}: ${[...t].length} characters, at most ${max}`);
  }
  if (m.glow === undefined && !scene.glow) errors.push('glow: must be in scene.json or render.json, the game cannot build the room without it');
  if (m.glow !== undefined) {
    const { x, y } = isObject(m.glow) ? m.glow : {};
    const [, , W, H] = layout.viewBox;
    if (!Number.isFinite(x) || !Number.isFinite(y)) errors.push('glow: must be { "x": .., "y": .. }, the centre of the finale glow');
    else if (x < 0 || y < 0 || x > W || y > H) errors.push(`glow: ${x} ${y} must lie in the room, 0 0 ${W} ${H}`);
  }

  // ---------- images ----------
  const used = new Map();
  /**
   * Checks one image file against its rect; returns its size. `alpha`: true (must have it), false (must not), or
   * 'pose' (a thing: encoders drop the alpha of one that fills its image, so none is only a warning).
   */
  function image(name, src, rect, alpha) {
    if (typeof src !== 'string' || !/^[\w-]+(\/[\w-]+)*\.webp$/.test(src)) {
      errors.push(`${name}: "${src}" must be the path of a .webp file inside render/`);
      return null;
    }
    const file = path.join(render, src);
    used.set(src, true);
    if (!existsSync(file)) {
      errors.push(`${name}: render/${src} is missing`);
      return null;
    }
    const info = webpInfo(readFileSync(file));
    if (!info) {
      errors.push(`${name}: render/${src} is not a whole WebP image`);
      return null;
    }
    if (alpha === 'pose' && !info.alpha) warnings.push(`${name}: render/${src} has no alpha channel, so it fills its whole rect (right only for a thing that is a full rectangle)`);
    if (alpha === true && !info.alpha) errors.push(`${name}: render/${src} must have an alpha channel`);
    if (!alpha && info.alpha) errors.push(`${name}: render/${src} must be opaque (no alpha channel)`);
    if (rect) {
      // some scale must give both sides within a pixel
      const lo = Math.max((info.width - 1) / rect[2], (info.height - 1) / rect[3]);
      const hi = Math.min((info.width + 1) / rect[2], (info.height + 1) / rect[3]);
      const density = Math.min(info.width / rect[2], info.height / rect[3]);
      if (lo > hi) errors.push(`${name}: render/${src} is ${info.width} x ${info.height} px, which is not the shape of its rect ${rect[2]} x ${rect[3]}`);
      else if (density < MIN_DENSITY - 0.01) warnings.push(`${name}: render/${src} has only ${density.toFixed(2)} px per room unit (min ${MIN_DENSITY}, 2 to 3 is the wish)`);
    }
    return info;
  }
  /** An { src, rect } entry. */
  function entry(name, e, alpha = true) {
    if (!isObject(e) || !isRect(e.rect)) {
      errors.push(`${name}: must be { "src": "...webp", "rect": [x, y, width, height] }`);
      return null;
    }
    image(name, e.src, e.rect, alpha);
    return e.rect;
  }
  function pair(name, p, alpha) {
    if (!isObject(p) || !isRect(p.rect)) {
      errors.push(`${name}: must be { "off": "...webp", "on": "...webp", "rect": [x, y, width, height] }`);
      return null;
    }
    const off = image(`${name}.off`, p.off, p.rect, alpha);
    const on = image(`${name}.on`, p.on, p.rect, alpha);
    if (off && on && (off.width !== on.width || off.height !== on.height)) errors.push(`${name}: off is ${off.width} x ${off.height} px and on is ${on.width} x ${on.height} px, they must be the same size`);
    return p.rect;
  }

  const known = ['placeholder', 'room', 'edge', 'front', 'flames', 'lit', 'items', 'thumb', 'layout', 'labels', 'startThumbs', 'glow', ...Object.keys(TEXTS)];
  for (const k of Object.keys(m)) if (!known.includes(k) && !k.startsWith('_')) errors.push(`unknown field "${k}" (known: ${known.join(', ')})`);
  if (!/^#[0-9a-f]{6}$/i.test(m.edge ?? '')) errors.push(`edge: "${m.edge}" must be a colour like #caa57f`);

  const [, , W, H] = layout.viewBox;
  const room = pair('room', m.room, false);
  if (room) {
    if (!inside([0, 0, W, H], room, 0)) errors.push(`room: its rect must cover the whole room, 0 0 ${W} ${H}`);
    else {
      if (-room[0] < BLEED.x || room[0] + room[2] - W < BLEED.x) warnings.push(`room: less than ${BLEED.x} units of extra room left or right (short phones show the edge colour)`);
      if (-room[1] < BLEED.y || room[1] + room[3] - H < BLEED.y) warnings.push(`room: less than ${BLEED.y} units of extra room above or below (tall phones show the edge colour)`);
    }
  }
  const front = pair('front', m.front, true);
  if (front && room && !inside(front, room)) errors.push('front: its rect must lie inside the room rect');
  if (front && room) {
    for (const o of layout.occluders ?? []) {
      if ((o.layer ?? 'front') !== 'front') continue;
      const rects = o.rects.map(([x, y, w, h]) => [Math.max(x, room[0]), Math.max(y, room[1]), Math.min(x + w, room[0] + room[2]), Math.min(y + h, room[1] + room[3])]);
      if (rects.some((b) => b[2] > b[0] && b[3] > b[1] && covered(front, b) < 0.98)) warnings.push(`front: its rect does not cover all of occluder ${o.id}`);
    }
  }

  // ---------- lit ----------
  if (m.lit !== undefined && !isObject(m.lit)) errors.push('lit: must be an object of images by target.lit id');
  const lit = isObject(m.lit) ? m.lit : {};
  const wantLit = new Set(layout.items.map((i) => i.target.lit).filter(Boolean));
  for (const l of wantLit) if (!lit[l]) errors.push(`lit: no image for "${l}" (target.lit of ${layout.items.find((i) => i.target.lit === l).id})`);
  for (const [l, e] of Object.entries(lit)) {
    if (!wantLit.has(l)) errors.push(`lit: "${l}" is not a target.lit id of the layout`);
    const r = entry(`lit.${l}`, e);
    if (r && room && !inside(r, room)) errors.push(`lit.${l}: its rect must lie inside the room rect (absolute room units)`);
  }

  // ---------- flames ----------
  const flameParts = ['src', 'rect', 'origin', 'from', 'grow'];
  if (m.flames !== undefined && !Array.isArray(m.flames)) errors.push('flames: must be a list of { src, rect, from }');
  else for (const [i, f] of (m.flames ?? []).entries()) {
    const name = `flames[${i}]`;
    const r = entry(name, f);
    if (!isObject(f)) continue;
    for (const k of Object.keys(f)) if (!flameParts.includes(k)) errors.push(`${name}: unknown field "${k}" (known: ${flameParts.join(', ')})`);
    if (r && room && !inside(r, room)) errors.push(`${name}: its rect must lie inside the room rect (absolute room units)`);
    if (!(typeof f.from === 'number' && f.from >= 0 && f.from <= 1)) errors.push(`${name}: from must be a number from 0 to 1 (the progress from which it burns)`);
    if (f.grow !== undefined && typeof f.grow !== 'boolean') errors.push(`${name}: grow must be true or false`);
    if (f.origin !== undefined) {
      const o = f.origin;
      if (!Array.isArray(o) || o.length !== 2 || !o.every(Number.isFinite)) errors.push(`${name}: origin must be [x, y]`);
      else if (r && !inside([o[0], o[1], 0, 0], r)) errors.push(`${name}: origin ${o.join(' ')} must lie in its rect (absolute room units, the foot of the flame)`);
    }
  }

  // ---------- items ----------
  const parts = ['upright', 'shadow', 'loose', 'looseEasy', 'ghost', 'open'];
  if (!isObject(m.items)) errors.push('items: must be an object of images by item id');
  const items = isObject(m.items) ? m.items : {};
  for (const i of Object.keys(items)) if (!byId.has(i)) errors.push(`items: "${i}" is not an item of the layout`);
  for (const it of layout.items) {
    const a = items[it.id];
    if (!isObject(a)) {
      errors.push(`items: ${it.id} is missing`);
      continue;
    }
    for (const k of Object.keys(a)) if (!parts.includes(k)) errors.push(`items.${it.id}: unknown field "${k}" (known: ${parts.join(', ')})`);
    const name = (k) => `items.${it.id}.${k}`;
    const own = [0, 0, it.width, it.height];
    /** The image must cover most of the thing's (rotated) box, and not be far bigger than it. */
    const fits = (k, box, min) => {
      const r = entry(name(k), a[k], 'pose');
      if (!r) return;
      const share = covered(r, box);
      if (share < min) errors.push(`${name(k)}: its rect covers only ${(share * 100).toFixed(0)} % of the item's box (rects are relative to the box's top-left)`);
      if (r[2] * r[3] > 6 * (box[2] - box[0]) * (box[3] - box[1])) errors.push(`${name(k)}: its rect is more than 6 times the item's box`);
    };
    if (!a.upright) errors.push(`${name('upright')} is missing`);
    else fits('upright', own, 0.75);
    const lying = (start) => bbox(corners({ x: 0, y: 0, width: it.width, height: it.height, rotation: start.rotation ?? 0 }));
    const easyStart = it.easy?.start;
    const inEasy = it.modes?.includes('easy');
    if (a.loose) fits('loose', lying(it.start), 0.6);
    else warnings.push(`${name('loose')} is missing: the upright image is shown rotated by ${it.start.rotation}`);
    if (a.looseEasy) {
      if (!inEasy || !easyStart) errors.push(`${name('looseEasy')}: ${it.id} has no start of its own in easy`);
      else fits('looseEasy', lying(easyStart), 0.6);
    } else if (inEasy && easyStart && easyStart.rotation !== it.start.rotation) warnings.push(`${name('looseEasy')} is missing: easy shows the upright image rotated by ${easyStart.rotation} (its normal start is ${it.start.rotation})`);
    if (a.shadow) {
      const r = entry(name('shadow'), a.shadow);
      if (r && covered(r, [-it.width / 2, -it.height / 2, 1.5 * it.width, 1.5 * it.height]) === 0) errors.push(`${name('shadow')}: its rect is not near the item (rects are relative to the box's top-left)`);
      if (it.decoy) warnings.push(`${name('shadow')}: things in the basket show no shadow`);
    }
    if (a.ghost) {
      fits('ghost', own, 0.75);
      if (!inEasy) warnings.push(`${name('ghost')}: only easy items have a ghost`);
    }
    if (it.last && !a.open) errors.push(`${name('open')} is missing (the present after the reveal)`);
    if (a.open) {
      if (!it.last) errors.push(`${name('open')}: only the big present has one`);
      else fits('open', own, 0.6);
    }
  }

  // ---------- thumbnail, budget, leftovers ----------
  if (m.thumb !== 'thumb.webp') errors.push('thumb: must be "thumb.webp" (the admin serves that file)');
  else {
    used.set('thumb.webp', true);
    const file = path.join(render, 'thumb.webp');
    const t = existsSync(file) ? webpInfo(readFileSync(file)) : null;
    if (!t) errors.push('thumb: render/thumb.webp is missing or not a whole WebP image');
    else if (t.width !== THUMB[0] || t.height !== THUMB[1]) warnings.push(`thumb: ${t.width} x ${t.height} px, want ${THUMB.join(' x ')} (128 x 190 at 2x)`);
  }
  let bytes = 0;
  const files = listFiles(render);
  for (const f of files) {
    bytes += statSync(path.join(render, f)).size;
    if (!used.has(f) && f !== 'render.json' && f !== m.layout) warnings.push(`render/${f} is not used by render.json`);
  }
  if (bytes > BUDGET) errors.push(`the files are ${(bytes / 1024 / 1024).toFixed(2)} MB together (max 1.5)`);
  result.info = `${result.placeholder ? 'PLACEHOLDER, ' : ''}${files.length} files, ${(bytes / 1024).toFixed(0)} KB${m.layout ? `, own layout ${m.layout}` : ''}`;
  return result;
}
