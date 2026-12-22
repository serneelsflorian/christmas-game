// Builds design/guide-preview.html: F18 how-to-play guide and tip system (docs/design/guide.md).
// Run: node design/build-guide-preview.mjs   (no dependencies; reuses the F3 builder's CSS and the F14 reference jigsaw)
// One self-contained page. Default view: a gallery of every state in phone-sized frames. A hash shows one state at the
// device's real size (what the screenshots use), e.g. #coach, #rings?scene=attic, #tip1, #jig-coach. See the gallery.
// Reference CSS for the builder: design/guide/guide.css. The page script: design/guide/preview-page.js.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { f3Css, inlineSvg } from './build-preview.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const read = (p) => readFileSync(join(here, p), 'utf8');

const parts = (file) => {
  const src = readFileSync(file, 'utf8');
  const open = src.match(/<svg[^>]*>/)[0];
  const inner = src.slice(src.indexOf(open) + open.length, src.lastIndexOf('</svg>')).replace(/<title>[\s\S]*?<\/title>/, '').trim();
  return { vb: open.match(/viewBox="([^"]+)"/)[1], inner };
};

// Scene data: the same files the game reads (scene.json + its v2 layout + art).
function sceneData(id) {
  const dir = join(here, 'scenes', id);
  const sc = JSON.parse(readFileSync(join(dir, 'scene.json'), 'utf8'));
  const lay = JSON.parse(readFileSync(join(dir, sc.layout), 'utf8'));
  const art = (p) => parts(join(dir, sc.artRoot ?? '', p));
  return {
    id,
    labels: sc.labels,
    presentPlace: sc.presentPlace,
    room: art(lay.layers.room).inner,
    lit: art(lay.layers.lit).inner,
    front: art(lay.layers.front).inner,
    basket: lay.basket,
    order: lay.modes.normal.help.order,
    items: lay.items.map((i) => ({
      id: i.id,
      w: i.width,
      h: i.height,
      art: art(i.art),
      ghost: i.ghost ? art(i.ghost) : null,
      modes: i.modes,
      decoy: !!i.decoy,
      locked: !!i.locked,
      lockBadge: i.lockBadge ?? null,
      start: i.start,
      easy: i.easy ?? null,
      target: i.target,
    })),
  };
}

const ui = (n, attrs = 'width="24" height="24"') => inlineSvg(`assets/ui/${n}.svg`, attrs);
const DATA = {
  scenes: Object.fromEntries(['living-room', 'attic', 'porch', 'kitchen', 'bedroom'].map((id) => [id, sceneData(id)])),
  icons: {
    restart: ui('icon-restart'),
    gift: ui('icon-gift'),
    check: ui('icon-check'),
    musicOff: ui('icon-music-off'),
    hint: ui('icon-hint'),
    hintLit: ui('icon-hint-lit'),
    how: ui('icon-how'),
    spot: ui('icon-spot'),
    glow: ui('icon-glow'),
    basket: ui('icon-basket'),
    edge: ui('icon-edge'),
    lock: ui('badge-lock'),
    peek: ui('icon-peek'),
    piece: ui('icon-piece'),
    sparkle: ui('sparkle', 'width="100%" height="100%"'),
    badge: parts(join(here, 'assets/ui/badge-lock.svg')),
    sparkleParts: parts(join(here, 'assets/ui/sparkle.svg')),
  },
};

// The F14 preview's sample photo (a christmas scene drawn on a canvas), reused for the jigsaw frames.
const jigPage = read('jigsaw/preview-page.js');
const makePhoto = jigPage.slice(jigPage.indexOf('  const PHOTOS = {'), jigPage.indexOf('  // ---------- helpers ----------'));

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>F18 how-to-play guide and tips: design preview</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@400;500;600&display=swap" rel="stylesheet">
<style>${f3Css}
${read('jigsaw/jigsaw.css')}
${read('guide/guide.css')}</style></head>
<body>
<script>window.GUIDE_DATA=${JSON.stringify(DATA)};</script>
<script>${read('jigsaw/jigsaw.js')}</script>
<script>window.makePhoto=(function(){${makePhoto}return makePhoto;})();</script>
<script>${read('guide/preview-page.js')}</script>
</body></html>`;

writeFileSync(join(here, 'guide-preview.html'), html);
console.log('wrote design/guide-preview.html', (html.length / 1024).toFixed(0) + ' KB');
