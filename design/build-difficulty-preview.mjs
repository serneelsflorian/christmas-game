// F12: builds design/difficulty-preview.html: start state in normal and easy, the hint ring, and the tidy end state,
// all at 390x844, from design/targets.json (schema v2). Run: node design/build-difficulty-preview.mjs (no dependencies).
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cfg, svgParts, nested, itemAt, hud, f3Css } from './build-preview.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const room = svgParts('assets/room.svg').inner;
const lit = svgParts('assets/room-lit.svg').inner;
const front = svgParts('assets/room-front.svg').inner;

function scene(mode, { tidy = false, hint = null, outline = false } = {}) {
  const items = cfg.items.filter((i) => i.modes.includes(mode));
  const p = tidy ? 1 : 0;
  const startOf = (it) => (mode === 'easy' && it.easy ? it.easy.start : it.start);
  const out = [`<svg class="scene" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Living room, ${mode}${tidy ? ', tidy' : ''}">`, room];
  out.push(`<rect x="-400" y="-400" width="1190" height="1644" fill="#5B4A6E" opacity="${(0.28 * (1 - p)).toFixed(3)}" style="mix-blend-mode:multiply"/>`);
  out.push(`<g opacity="${p}">${lit}</g>`);
  if (mode === 'easy' && !tidy) for (const it of items) if (it.ghost) out.push(`<g class="ghost">${nested(it.ghost, it.target.x, it.target.y, it.target.width, it.target.height)}</g>`);
  if (hint) {
    const t = cfg.items.find((i) => i.id === hint).target;
    const rr = Math.max(t.width, t.height) / 2 + 6;
    out.push(`<circle class="hint-ring" cx="${t.x + t.width / 2}" cy="${t.y + t.height / 2}" r="${rr}"/>`);
  }
  const back = [], top = [];
  for (const it of items) {
    if (tidy) (it.target.layer === 'back' ? back : top).push(itemAt(it, it.target, { cls: 'is-placed' }));
    else {
      const s = startOf(it);
      const locked = it.locked;
      const html = itemAt(it, s, { rot: s.rotation, cls: (locked ? 'is-locked' : 'is-loose') + (hint === it.id ? ' is-hinted' : ''), badge: locked });
      (mode === 'normal' && s.layer === 'back' ? back : top).push(html);
    }
  }
  out.push(...back);
  out.push(`<g class="front" style="filter:brightness(${(1 - 0.19 * (1 - p)).toFixed(3)})">${front}</g>`);
  out.push(...top);
  if (outline) for (const it of items) {
    const s = startOf(it);
    out.push(`<rect class="dbg" x="${s.x}" y="${s.y}" width="${it.width}" height="${it.height}" transform="rotate(${s.rotation} ${s.x + it.width / 2} ${s.y + it.height / 2})"/>`);
  }
  out.push('</svg>');
  return out.join('\n');
}

const n = (mode) => cfg.items.filter((i) => i.modes.includes(mode)).length;
const frame = (title, body, note = '') => `<div class="frame"><h2>${title}</h2><div class="phone-slot"><div class="phone"><span class="island"></span>${body}</div></div>${note ? `<p class="note">${note}</p>` : ''}</div>`;
const legend = cfg.items.map((it) => `<tr><td>${it.id}</td><td>${it.group}</td><td>${it.key}</td><td>${it.decoy ? 'decoy' : ''}</td><td>${it.start.layer === 'back' ? 'behind front layer' : ''}</td><td>${it.modes.join(', ')}</td></tr>`).join('');

const css = f3Css + `
.scene .hint-ring{fill:#F6D78A;fill-opacity:.35;stroke:#C28A2A;stroke-width:2.5;stroke-dasharray:6 5}
.scene .is-hinted{outline:none}
.scene .dbg{fill:none;stroke:#C63F38;stroke-width:1;stroke-dasharray:2 2}
.note{max-width:390px;font-size:13px;line-height:18px;color:var(--c-ink-soft);margin:0}
table{border-collapse:collapse;font-size:13px}td,th{padding:4px 8px;border-top:1px solid var(--c-oat);text-align:left}
`;
const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>F12 difficulty preview: living room</title>
<link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@400;500;600&display=swap" rel="stylesheet">
<style>${css}</style></head>
<body><main class="page">
<header class="page-head"><h1>F12 harder puzzles: living room</h1>
<p>Start states for normal (${n('normal')} things) and easy (${n('easy')} things), a normal-mode hint, and the tidy room. Rules: docs/design/difficulty.md. Single frames: <a href="#normal">#normal</a> · <a href="#easy">#easy</a> · <a href="#tidy">#tidy</a> · <a href="#debug">#debug</a>.</p></header>
<div class="frames">
${frame(`a · Normal start (0 / ${n('normal')}), no ghosts`, hud(0, n('normal')) + scene('normal'), 'Three things start behind the armchair or the table (front layer), one under the present. Four things belong nowhere and go in the basket.')}
${frame(`b · Easy start (0 / ${n('easy')}), ghosts on`, hud(0, n('easy')) + scene('easy'), 'Same room, v1 rules: ghosts always on, any item fits any spot of its group.')}
${frame('c · Normal, stuck help after 25 s idle', hud(5, n('normal')) + scene('normal', { hint: 'card-wide' }), 'The hinted item wobbles and a gold ring pulses on its own spot (here the wide gap on the sill).')}
${frame(`d · Tidy (${n('normal')} / ${n('normal')})`, hud(n('normal'), n('normal'), { done: true }) + scene('normal', { tidy: true }))}
${frame('e · Normal start, start boxes outlined', hud(0, n('normal')) + scene('normal', { outline: true }), 'Debug: dashed boxes are the item boxes check-layout tests.')}
</div>
<div class="sheet"><section class="panel"><h2>Items (${cfg.items.length})</h2><table><tr><th>id</th><th>group</th><th>key (spot)</th><th></th><th>start</th><th>modes</th></tr>${legend}</table></section></div>
</main>
<script>
(function(){
  function fit(){
    var h=location.hash, map={'#normal':1,'#easy':2,'#tidy':4,'#debug':5}, one=map[h];
    document.body.classList.toggle('play-only',!!one);
    document.querySelectorAll('.frame').forEach(function(f,i){f.style.display=(!one||i===one-1)?'flex':'none'});
    var k=Math.min(1,(document.documentElement.clientWidth-32)/390);
    document.documentElement.style.setProperty('--k',one?1:k.toFixed(4));
  }
  addEventListener('resize',fit);addEventListener('hashchange',fit);fit();
})();
</script>
</body></html>`;
writeFileSync(join(here, 'difficulty-preview.html'), html);
console.log('difficulty-preview.html', (html.length / 1024).toFixed(0) + ' KB');
