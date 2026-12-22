// F12: builds design/difficulty-preview.html: start state in normal and easy, the hint ring, and the tidy end state,
// all at 390x844, from design/targets.json (schema v2). Run: node design/build-difficulty-preview.mjs (no dependencies).
// F13: with a scene id, builds design/scene-preview-<id>.html from design/scenes/<id>/ (scene.json, its v2 layout and
// art) with the same frames (#normal, #easy, #hint, #tidy, #easy-tidy, #debug):
//   node design/build-difficulty-preview.mjs kitchen
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cfg as lrCfg, svgParts as lrParts, nested as lrNested, itemAt as lrItemAt, hud, f3Css } from './build-preview.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SCENE = process.argv[2] && process.argv[2] !== 'living-room' ? process.argv[2] : null;
// Scene mode: the same helpers as build-preview.mjs, reading art from the scene folder (paths relative to its artRoot).
const sceneDir = SCENE ? join(here, 'scenes', SCENE) : null;
const sceneCfg = SCENE ? JSON.parse(readFileSync(join(sceneDir, 'scene.json'), 'utf8')) : null;
const artDir = SCENE ? join(sceneDir, sceneCfg.artRoot ?? '') : null;
const partsAt = (file) => {
  const src = readFileSync(file, 'utf8');
  const open = src.match(/<svg[^>]*>/)[0];
  const inner = src.slice(src.indexOf(open) + open.length, src.lastIndexOf('</svg>')).replace(/<title>[\s\S]*?<\/title>/, '').trim();
  return { viewBox: open.match(/viewBox="([^"]+)"/)[1], inner };
};
const cfg = SCENE ? JSON.parse(readFileSync(join(sceneDir, sceneCfg.layout), 'utf8')) : lrCfg;
const svgParts = SCENE ? (p) => partsAt(join(artDir, p)) : lrParts;
const nestedAt = (parts, x, y, w, h, cls = '') => `<svg class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${parts.viewBox}" overflow="visible">${parts.inner}</svg>`;
const nested = SCENE ? (p, x, y, w, h, cls = '') => nestedAt(svgParts(p), x, y, w, h, cls) : lrNested;
const itemAt = SCENE
  ? (it, box, { rot = 0, cls = '', badge = false } = {}) => {
      const cx = box.x + it.width / 2, cy = box.y + it.height / 2;
      const b = badge && it.lockBadge ? nestedAt(partsAt(join(here, 'assets/ui/badge-lock.svg')), box.x + it.lockBadge.x, box.y + it.lockBadge.y, it.lockBadge.size, it.lockBadge.size, 'lock-badge') : '';
      return `<g class="item ${cls}" data-id="${it.id}" transform="rotate(${rot} ${cx} ${cy})"><g class="art">${nested(it.art, box.x, box.y, it.width, it.height)}</g>${b}</g>`;
    }
  : lrItemAt;
const room = svgParts(SCENE ? cfg.layers.room : 'assets/room.svg').inner;
const lit = svgParts(SCENE ? cfg.layers.lit : 'assets/room-lit.svg').inner;
const front = svgParts(SCENE ? cfg.layers.front : 'assets/room-front.svg').inner;
const NAME = SCENE ? sceneCfg.id.replace(/-/g, ' ') : 'living room';

// opts: tidy (every item of the mode placed), placed (ids placed), hint (id: hint ring on its spot), outline (debug boxes)
function scene(mode, { tidy = false, placed: placedIds = [], hint = null, outline = false, targets = false } = {}) {
  const items = cfg.items.filter((i) => i.modes.includes(mode));
  const placed = new Set(tidy ? items.map((i) => i.id) : placedIds);
  const p = tidy ? 1 : placed.size / items.length;
  // easy: normal-only non-decoy items are fixed decor, drawn placed at their spot (difficulty.md section 1)
  const decor = mode === 'easy' && cfg.modes.easy.otherItems === 'decor' ? cfg.items.filter((i) => i.easy?.decor) : [];
  const startOf = (it) => (mode === 'easy' && it.easy?.start ? it.easy.start : it.start);
  const out = [`<svg class="scene" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${NAME[0].toUpperCase() + NAME.slice(1)}, ${mode}${tidy ? ', tidy' : ''}">`, room];
  out.push(`<rect x="-400" y="-400" width="1190" height="1644" fill="#5B4A6E" opacity="${(0.28 * (1 - p)).toFixed(3)}" style="mix-blend-mode:multiply"/>`);
  // target.lit groups (the pillar candle's flame) only show once their item is placed (or is easy decor)
  let litNow = lit;
  for (const it of cfg.items) if (it.target.lit && !placed.has(it.id) && !decor.includes(it)) litNow = litNow.replace(`<g id="${it.target.lit}">`, `<g id="${it.target.lit}" display="none">`);
  out.push(`<g opacity="${p.toFixed(3)}">${litNow}</g>`);
  if (mode === 'easy') for (const it of items) if (it.ghost && !placed.has(it.id)) out.push(`<g class="ghost">${nested(it.ghost, it.target.x, it.target.y, it.target.width, it.target.height)}</g>`);
  if (hint) {
    const t = cfg.items.find((i) => i.id === hint).target, ring = cfg.modes.normal.help.ring;
    const x = t.x - ring.pad, y = t.y - ring.pad, w = t.width + 2 * ring.pad, h = t.height + 2 * ring.pad;
    out.push(`<rect class="hint-ring-edge" x="${x}" y="${y}" width="${w}" height="${h}" rx="${ring.rx}"/><rect class="hint-ring" x="${x}" y="${y}" width="${w}" height="${h}" rx="${ring.rx}"/>`);
  }
  const back = [], top = [];
  for (const it of decor) top.push(itemAt(it, it.target, { cls: 'is-placed is-decor' }));
  let slot = 0;
  for (const it of items) {
    if (placed.has(it.id)) {
      if (it.decoy) { const sl = cfg.basket.slots[slot++]; back.push(itemAt(it, { x: sl.x + (sl.width - it.width) / 2, y: sl.y + (sl.height - it.height) / 2 }, { cls: 'is-placed' })); }
      else top.push(itemAt(it, it.target, { cls: 'is-placed' }));
    }
  }
  for (const it of items) {
    if (placed.has(it.id)) continue;
    const s = startOf(it);
    const locked = it.locked && !tidy;
    const html = itemAt(it, s, { rot: s.rotation, cls: (locked ? 'is-locked' : 'is-loose') + (hint === it.id ? ' is-hinted' : ''), badge: locked });
    (mode === 'normal' && s.layer === 'back' ? back : top).push(html);
  }
  out.push(...back);
  out.push(`<g class="front" style="filter:brightness(${(1 - 0.19 * (1 - p)).toFixed(3)})">${front}</g>`);
  out.push(...top);
  if (outline) {
    for (const it of items) {
      const s = startOf(it);
      out.push(`<rect class="dbg" x="${s.x}" y="${s.y}" width="${it.width}" height="${it.height}" transform="rotate(${s.rotation} ${s.x + it.width / 2} ${s.y + it.height / 2})"/>`);
    }
    for (const o of cfg.occluders) for (const [x, y, w, h] of o.rects) out.push(`<rect class="dbg-occ" x="${x}" y="${y}" width="${w}" height="${h}"/>`);
    for (const c of cfg.cues) out.push(`<rect class="dbg-cue" x="${c.rect[0]}" y="${c.rect[1]}" width="${c.rect[2]}" height="${c.rect[3]}"/>`);
  }
  if (targets) for (const it of items) out.push(`<rect class="dbg-target" x="${it.target.x}" y="${it.target.y}" width="${it.target.width}" height="${it.target.height}"/>`);
  out.push('</svg>');
  return out.join('\n');
}

const help = cfg.modes.normal.help.order;
const n = (mode) => cfg.items.filter((i) => i.modes.includes(mode)).length;
// F13 review: every frame inlines the same room / lit / item SVGs, so their ids (patterns, gradients, clip paths) repeat.
// A hash view hides the other frames with display:none, and url(#id) would then resolve to a hidden copy (no wallpaper,
// tiles or glow). Prefix the ids per frame so each frame only references its own defs.
let frameNo = 0;
const scopeIds = (body) => {
  const pre = `f${++frameNo}-`;
  const ids = new Set([...body.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
  return body
    .replace(/\bid="([^"]+)"/g, (_, id) => `id="${pre}${id}"`)
    .replace(/url\(#([^)]+)\)/g, (m, id) => (ids.has(id) ? `url(#${pre}${id})` : m))
    .replace(/((?:xlink:)?href)="#([^"]+)"/g, (m, a, id) => (ids.has(id) ? `${a}="#${pre}${id}"` : m));
};
const frame = (title, body, note = '') => `<div class="frame"><h2>${title}</h2><div class="phone-slot"><div class="phone"><span class="island"></span>${scopeIds(body)}</div></div>${note ? `<p class="note">${note}</p>` : ''}</div>`;
const legend = cfg.items.map((it) => `<tr><td>${it.id}</td><td>${it.group}</td><td>${it.key}</td><td>${it.decoy ? 'decoy' : ''}</td><td>${it.start.layer === 'back' ? 'behind front layer' : ''}${it.start.under ? 'under ' + it.start.under : ''}${it.start.hidden ? ' (hidden)' : ''}</td><td>${it.modes.join(', ')}</td></tr>`).join('');

const css = f3Css + `
.scene .hint-ring{fill:#F6D78A;fill-opacity:.35;stroke:#C28A2A;stroke-width:2.5;stroke-dasharray:6 5}
.scene .hint-ring-edge{fill:none;stroke:#3B2A2F;stroke-width:5.5;stroke-opacity:.85}
.scene .dbg-occ{fill:#4F84A6;fill-opacity:.18;stroke:#4F84A6;stroke-width:1}
.scene .dbg-cue{fill:none;stroke:#2F7A5B;stroke-width:1.2}
.scene .is-hinted{outline:none}
.scene .dbg{fill:none;stroke:#C63F38;stroke-width:1;stroke-dasharray:2 2}${SCENE ? '\n.scene .dbg-target{fill:#F6D78A;fill-opacity:.25;stroke:#C28A2A;stroke-width:1.2;stroke-dasharray:3 2}' : ''}
.note{max-width:390px;font-size:13px;line-height:18px;color:var(--c-ink-soft);margin:0}
table{border-collapse:collapse;font-size:13px}td,th{padding:4px 8px;border-top:1px solid var(--c-oat);text-align:left}
`;
const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${SCENE ? 'F13 scene preview: ' + NAME : 'F12 difficulty preview: living room'}</title>
<link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@400;500;600&display=swap" rel="stylesheet">
<style>${css}</style></head>
<body><main class="page">
<header class="page-head"><h1>${SCENE ? 'F13 scene: ' + NAME : 'F12 harder puzzles: living room'}</h1>
<p>Start states for normal (${n('normal')} things) and easy (${n('easy')} things), a normal-mode hint, and the tidy room. Rules: docs/design/difficulty.md. Single frames: <a href="#normal">#normal</a> · <a href="#easy">#easy</a> · <a href="#hint">#hint</a> · <a href="#tidy">#tidy</a> · <a href="#easy-tidy">#easy-tidy</a> · <a href="#debug">#debug</a>.</p></header>
<div class="frames">
${frame(`a · Normal start (0 / ${n('normal')}), no ghosts`, hud(0, n('normal')) + scene('normal'), SCENE ? `${cfg.items.filter((i) => i.start.layer === 'back').length} things start behind the front layer and ${cfg.items.filter((i) => i.start.under).length} under another thing (start.hidden). ${cfg.items.filter((i) => i.decoy).length} things belong nowhere and go in the ${SCENE === 'kitchen' ? 'crate' : 'basket'}.` : 'Three things start behind the armchair or the table (front layer) and one under the present (start.hidden). Four things belong nowhere and go in the basket.')}
${frame(`b · Easy start (0 / ${n('easy')}), ghosts on`, hud(0, n('easy')) + scene('easy'), `v1 rules: ghosts always on, any item fits any spot of its group. The other ${SCENE ? cfg.items.filter((i) => i.easy?.decor).length : 16} things are already in place as fixed decor (easy.decor), so every cue in the room is filled.`)}
${frame(`c · Normal, stuck help after 25 s idle (5 / ${n('normal')})`, hud(5, n('normal')) + scene('normal', { placed: help.slice(0, 5), hint: help[5] }), `Five things placed (the first of help.order). The next one in help.order (${help[5]}) wobbles and a gold ring with a dark edge pulses around its own spot.`)}
${frame(`d · Tidy (${n('normal')} / ${n('normal')})`, hud(n('normal'), n('normal'), { done: true }) + scene('normal', { tidy: true }))}
${frame(`e · Easy tidy (${n('easy')} / ${n('easy')})`, hud(n('easy'), n('easy'), { done: true }) + scene('easy', { tidy: true }), `Easy end state: the ${n('easy')} easy things plus the fixed decor fill every spot; the ${SCENE === 'kitchen' ? 'crate' : 'basket'} stays empty (decoys are not in easy).`)}
${frame('f · Normal start, debug', hud(0, n('normal')) + scene('normal', { outline: true }), 'Debug: dashed red = item boxes check-layout tests, blue = occluder rects (generated from room-front.svg shapes), green = cue rects no start may cover.')}${SCENE ? '\n' + frame('g · Normal start, debug: targets', hud(0, n('normal')) + scene('normal', { outline: true, targets: true }), 'Debug: dashed gold = every target box (the spot each thing belongs to).') : ''}
</div>
<div class="sheet"><section class="panel"><h2>Items (${cfg.items.length})</h2><table><tr><th>id</th><th>group</th><th>key (spot)</th><th></th><th>start</th><th>modes</th></tr>${legend}</table></section></div>
</main>
<script>
(function(){
  function fit(){
    var h=location.hash, map={'#normal':1,'#easy':2,'#hint':3,'#tidy':4,'#easy-tidy':5,'#debug':6${SCENE ? ",'#debug-targets':7" : ''}}, one=map[h];
    document.body.classList.toggle('play-only',!!one);
    document.querySelectorAll('.frame').forEach(function(f,i){f.style.display=(!one||i===one-1)?'flex':'none'});
    var k=Math.min(1,(document.documentElement.clientWidth-32)/390);
    document.documentElement.style.setProperty('--k',one?1:k.toFixed(4));
  }
  addEventListener('resize',fit);addEventListener('hashchange',fit);fit();
})();
</script>
</body></html>`;
const outName = SCENE ? `scene-preview-${SCENE}.html` : 'difficulty-preview.html';
writeFileSync(join(here, outName), html);
console.log(outName, (html.length / 1024).toFixed(0) + ' KB');
