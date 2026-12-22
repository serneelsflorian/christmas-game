// Builds design/jigsaw-preview.html (F14 photo jigsaw + F15 music toggle).
// Run: node design/build-jigsaw-preview.mjs   (no dependencies; reuses the F3 builder's helpers)
// Spec: docs/design/jigsaw.md and docs/design/style-guide.md section 14.
// Reference code the builder can port: design/jigsaw/jigsaw.js (+ jigsaw.css); the page flow is design/jigsaw/preview-page.js.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inlineSvg, scene, icon, ALL, itemThumb, f3Css } from './build-preview.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const read = (p) => readFileSync(join(here, p), 'utf8');

const ui = (n, attrs = 'width="24" height="24"') => inlineSvg(`assets/ui/${n}.svg`, attrs);
const ASSETS = {
  icons: {
    musicOn: ui('icon-music-on'),
    musicOff: ui('icon-music-off'),
    peek: ui('icon-peek'),
    piece: ui('icon-piece'),
    check: icon.check,
    gift: icon.gift,
    restart: icon.restart,
    bow: icon.bow,
    lock: ui('badge-lock', 'width="20" height="20"'),
    sparkle: ui('sparkle', 'width="100%" height="100%"'),
  },
  giftBody: inlineSvg('assets/reveal/gift-final-body.svg', 'width="72" height="64"'),
  giftLid: inlineSvg('assets/reveal/gift-final-lid.svg', 'width="72" height="64"'),
  roomDone: scene({ placed: ALL, progress: 1 }).replace('data-id="gift-final"', 'data-id="gift-final" style="opacity:0"'),
  roomMid: scene({ placed: ['bauble-red', 'book-red', 'stocking-red'], progress: 0.25 }),
  roomUntidy: scene({ placed: [], progress: 0 }),
  thumbs: ['bauble-red', 'book-green', 'mug-cocoa', 'stocking-red', 'gift-small'].map((id) => itemThumb(id)).join(''),
};

const pageCss = `
html,body{height:100%}
.sr-only{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}
body{overflow:hidden;background:var(--c-oat)}
body.gallery{overflow:auto;background:#EFE4D2}
.screen{position:fixed;inset:0}
.stage{position:absolute;inset:0;z-index:6}
.stage-scrim{position:absolute;inset:0;background:var(--c-scrim)}
.stage .card-layer{background:transparent;z-index:7}
.stage-gift{position:absolute;z-index:8;width:72px;height:64px;transform-origin:50% 50%;pointer-events:none}
.stage-gift > svg,.stage-lid,.stage-lid svg{position:absolute;inset:0;overflow:visible}
.stage-lid{transform-origin:36px 22px}
.stage-lock{position:absolute;left:26px;top:30px;width:20px;height:20px;opacity:0}
.stage-lock svg{display:block}
.reveal-status{position:absolute;z-index:8;left:50%;margin:0;width:max-content;max-width:calc(100% - 48px);transform:translateX(-50%);padding:var(--s-3) var(--s-5);border-radius:var(--r-lg);background:var(--c-cream);box-shadow:var(--shadow-chip);font-size:var(--fs-label);line-height:var(--lh-label);font-weight:var(--fw-medium);text-align:center;text-wrap:balance}
.jig-host{position:absolute;inset:0;z-index:7}
.toast:not(.is-shown){opacity:0}
.toast{transition:opacity 200ms var(--ease-out)}
.g{padding:24px;max-width:2400px}
.g h1{font-size:28px;margin:0 0 8px}.g h2{font-size:20px;margin:32px 0 12px}.g p{max-width:900px;line-height:1.5}
.g .row{display:flex;flex-wrap:wrap;gap:20px;align-items:flex-start}
.g figure{margin:0}.g figcaption{font-size:13px;color:var(--c-ink-soft);margin-top:6px;max-width:390px}
.g iframe{border:0;border-radius:18px;box-shadow:0 6px 24px rgba(59,42,47,.25);background:var(--c-oat);display:block}
.g .icons{display:flex;gap:24px}.g .icons figure{display:flex;flex-direction:column;align-items:center}
`;

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>F14 photo jigsaw + F15 music toggle: design preview</title>
<style>${f3Css}
${read('jigsaw/jigsaw.css')}
${pageCss}</style></head>
<body>
<script>window.ASSETS=${JSON.stringify(ASSETS)};</script>
<script>${read('jigsaw/jigsaw.js')}</script>
<script>${read('jigsaw/preview-page.js')}</script>
</body></html>`;

writeFileSync(join(here, 'jigsaw-preview.html'), html);
console.log('wrote design/jigsaw-preview.html', (html.length / 1024).toFixed(0) + ' KB');
