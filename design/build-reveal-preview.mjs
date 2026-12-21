// Builds design/reveal-preview.html (F7 present reveal + F5 name tag and finale).
// Run: node design/build-reveal-preview.mjs   (no dependencies; reuses the F3 builder's helpers)
// Spec: docs/design/reveal.md and docs/design/style-guide.md section 13.
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cfg, byId, svgParts, inlineSvg, scene, icon, hud, ALL, f3Css } from './build-preview.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const GIFT = byId['gift-final'];
const OPEN_ART = 'assets/items/gift-final-open.svg';

// ---------- devices (CSS px, safe areas as simulated in the F3 preview) ----------
const DEV = {
  s: { w: 360, h: 740, top: 0, bottom: 0, label: '360×740 (Android Chrome)' },
  m: { w: 390, h: 844, top: 47, bottom: 34, label: '390×844 (iPhone, safe areas 47 / 34)' },
  l: { w: 430, h: 932, top: 59, bottom: 34, label: '430×932 (iPhone Pro Max, 59 / 34)' },
  x: { w: 390, h: 664, top: 0, bottom: 0, label: '390×664 (Safari with toolbars)' },
};

// ---------- sample data ----------
const MSG_SHORT = 'Two tickets for the Christmas market. Hot chocolate is on me!';
const MSG_LONG = 'You get a whole day out with me: breakfast at that little bakery you love, a long winter walk by the river, and then two tickets for the Christmas concert in the evening. I already booked it, so no excuses. Thank you for being you this year, and for all the cocoa. See you soon!';
const NAME_LONG = 'Maximiliaan-Johannes';
if (MSG_LONG.length > 280) throw new Error('sample long message must be <= 280 chars, is ' + MSG_LONG.length);

// sample "photos": simple inline SVG scenes (no external images), in real photo ratios
const svgUri = (s) => 'data:image/svg+xml,' + encodeURIComponent(s);
const PHOTO_PORTRAIT = { w: 1080, h: 1920, alt: 'A small cabin in the snow at night', src: svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1920"><defs><linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2B2F55"/><stop offset=".6" stop-color="#5B4A6E"/><stop offset="1" stop-color="#F4C7B0"/></linearGradient></defs><rect width="1080" height="1920" fill="url(#a)"/><circle cx="800" cy="380" r="110" fill="#FFF6DD"/><g fill="#FFF8EE" opacity=".8"><circle cx="160" cy="260" r="8"/><circle cx="420" cy="180" r="6"/><circle cx="620" cy="560" r="7"/><circle cx="240" cy="700" r="5"/><circle cx="930" cy="760" r="6"/></g><path d="M0 1300 Q540 1180 1080 1320 V1920 H0 Z" fill="#F8F5EF"/><path d="M120 1330 L250 960 L380 1330 Z M190 1150 L250 880 L310 1150 Z" fill="#215C44"/><path d="M780 1360 L880 1080 L980 1360 Z" fill="#2F7A5B"/><rect x="420" y="1120" width="300" height="230" fill="#7E4E31"/><path d="M390 1140 L570 990 L750 1140 Z" fill="#F8F5EF"/><rect x="480" y="1190" width="70" height="70" fill="#FFC65A"/><rect x="600" y="1190" width="70" height="70" fill="#FFC65A"/><path d="M0 1520 Q540 1440 1080 1540 V1920 H0 Z" fill="#E7EEF3"/></svg>`) };
const PHOTO_LANDSCAPE = { w: 1600, h: 1200, alt: 'Two concert tickets on a wooden table', src: svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1200"><rect width="1600" height="1200" fill="#A86E47"/><g fill="#7E4E31" opacity=".5"><rect y="180" width="1600" height="14"/><rect y="520" width="1600" height="14"/><rect y="880" width="1600" height="14"/></g><g transform="rotate(-8 700 600)"><rect x="260" y="380" width="760" height="320" rx="28" fill="#FFF8EE"/><rect x="820" y="380" width="200" height="320" fill="#C63F38"/><rect x="330" y="450" width="380" height="40" rx="12" fill="#3B2A2F"/><rect x="330" y="520" width="280" height="28" rx="10" fill="#6B565A"/><rect x="330" y="580" width="320" height="28" rx="10" fill="#6B565A"/></g><g transform="rotate(10 1000 760)"><rect x="660" y="620" width="760" height="320" rx="28" fill="#FFF8EE"/><rect x="1220" y="620" width="200" height="320" fill="#2F7A5B"/><rect x="730" y="690" width="380" height="40" rx="12" fill="#3B2A2F"/><rect x="730" y="760" width="280" height="28" rx="10" fill="#6B565A"/></g><circle cx="200" cy="1000" r="120" fill="#F6D78A" opacity=".85"/><circle cx="200" cy="1000" r="70" fill="#E9B44C"/></svg>`) };

const DATA = {
  photoPortrait: { name: 'Anna', message: MSG_SHORT, photo: PHOTO_PORTRAIT },
  photoLandscape: { name: 'Anna', message: MSG_SHORT, photo: PHOTO_LANDSCAPE },
  short: { name: 'Anna', message: 'A weekend in the Ardennes, just the two of us.' },
  long: { name: NAME_LONG, message: MSG_LONG },
  worst: { name: NAME_LONG, message: MSG_LONG, photo: PHOTO_PORTRAIT },
  photoOnly: { name: 'Oma & Opa', message: '', photo: PHOTO_LANDSCAPE },
};

// ---------- copy (EN; NL in docs/design/reveal.md) ----------
const T = {
  tagFor: (n) => `For ${n}`,
  title: 'Your present',
  from: 'With love, Florian',
  close: 'Back to the room',
  again: 'Play again',
  loading: 'Unwrapping your present…',
  loadingSlow: 'Almost there…',
  errNetTitle: 'The ribbon is stuck',
  errNetBody: 'Your present didn’t open just now. Check your internet and try again.',
  errNetRetry: 'Try again',
  errBrokenTitle: 'The bow got tangled',
  errBrokenBody: 'Please let Florian know, so it can be fixed. Sorry about that!',
  bubbleOpen: 'Tap to open',
  bubbleAgain: 'See your present',
};

// ---------- HTML pieces ----------
const lidSvg = inlineSvg('assets/reveal/gift-final-lid.svg', 'class="stage-lid" width="72" height="64"');
const bodySvg = inlineSvg('assets/reveal/gift-final-body.svg', 'class="stage-body" width="72" height="64"');
const raysSvg = inlineSvg('assets/reveal/burst-rays.svg', 'width="100%" height="100%"');
const confettiSvg = {
  square: svgParts('assets/reveal/confetti-square.svg'),
  dot: svgParts('assets/reveal/confetti-dot.svg'),
  curl: svgParts('assets/reveal/confetti-curl.svg'),
  star: svgParts('assets/ui/sparkle.svg'),
};
const restartIcon20 = icon.restart.replace('width="24" height="24"', 'width="20" height="20"');

// name tag: same component in the room (size "room") and on the reveal card (size "card")
const nameTag = (text, size) => `<span class="name-tag name-tag--${size}"><span class="name-tag-body"><span class="name-tag-text">${text}</span></span></span>`;

function scenePlus({ open = false, ...state }) {
  const keep = GIFT.art;
  if (open) GIFT.art = OPEN_ART;
  const s = scene(state);
  GIFT.art = keep;
  return s;
}

// the whole game screen, as the builder would have it at the end of the level
function screen({ room = {}, hudState = { n: 12, done: true }, bubble = null, tag = 'Anna', finale = false, reveal = null }) {
  return `<div class="screen">
    ${scenePlus({ placed: ALL, progress: 1, ...room })}
    ${finale ? '<div class="finale-glow is-peak" aria-hidden="true"></div>' : ''}
    ${tag ? `<div class="room-tag" data-for="gift-final" aria-hidden="true">${nameTag(tag, 'room')}</div>` : ''}
    ${hud(hudState.n, 12, { done: hudState.done })}
    ${bubble ? `<button class="bubble" type="button" data-anchor="gift-final">${bubble}</button>` : ''}
    ${reveal ? revealLayer(reveal) : ''}
  </div>`;
}

function photoBlock(photo) {
  if (!photo) return '';
  const r = Math.min(4 / 3, Math.max(3 / 4, photo.w / photo.h));
  return `<div class="photo-slot" style="--ratio:${r.toFixed(4)}"><figure class="photo-frame"><img src="${photo.src}" alt="${photo.alt}" width="${photo.w}" height="${photo.h}"></figure></div>`;
}

function revealCard(d) {
  return `<section class="card reveal-card" aria-labelledby="reveal-title">
      ${icon.bow}
      <p class="reveal-tag">${nameTag(T.tagFor(d.name), 'card')}</p>
      <h1 id="reveal-title" class="card-title display" tabindex="-1">${T.title}</h1>
      ${photoBlock(d.photo)}
      ${d.message ? `<div class="message" tabindex="0">${d.message}</div>` : ''}
      <p class="signature">${T.from}</p>
      <div class="reveal-actions">
        <button class="btn btn-primary" type="button" data-act="close">${T.close}</button>
        <button class="btn-text" type="button" data-act="again">${restartIcon20}<span>${T.again}</span></button>
      </div>
    </section>`;
}

function errorCard(kind) {
  const net = kind !== 'broken';
  return `<section class="card error-card" role="alertdialog" aria-labelledby="err-title" aria-describedby="err-body">
      <h1 id="err-title" class="card-title">${net ? T.errNetTitle : T.errBrokenTitle}</h1>
      <p id="err-body" class="card-body">${net ? T.errNetBody : T.errBrokenBody}</p>
      <div class="reveal-actions">
        ${net ? `<button class="btn btn-primary" type="button" data-act="retry">${T.errNetRetry}</button>
        <button class="btn-text" type="button" data-act="close">${T.close}</button>` : `<button class="btn btn-primary" type="button" data-act="close">${T.close}</button>`}
      </div>
    </section>`;
}

// reveal = { state: 'seq'|'card'|'loading'|'error'|'live', t, data, err }
function revealLayer(r) {
  const d = DATA[r.data || 'photoPortrait'];
  return `<div class="reveal" data-state="${r.state}" data-t="${r.t ?? ''}" data-err="${r.err || ''}" role="dialog" aria-modal="true" aria-labelledby="reveal-title">
    <div class="scrim scrim-snow reveal-scrim"></div>
    <div class="reveal-rays" aria-hidden="true">${raysSvg}</div>
    <div class="confetti" aria-hidden="true"></div>
    <div class="stage-gift" aria-hidden="true">${bodySvg}${lidSvg}</div>
    <p class="reveal-status" role="status"><span>${T.loading}</span><i></i><i></i><i></i></p>
    <div class="card-layer reveal-layer">${revealCard(d)}</div>
    <div class="card-layer error-layer">${errorCard(r.err)}</div>
  </div>`;
}

function frame(title, dev, body, note = '') {
  const D = DEV[dev];
  return `<div class="frame" data-dev="${dev}"><h2>${title}</h2>${note ? `<p class="frame-note">${note}</p>` : ''}
    <div class="phone-slot" style="--pw:${D.w}px;--ph:${D.h}px"><div class="phone" data-w="${D.w}" data-h="${D.h}" data-notch="${D.top ? 1 : 0}" data-home="${D.bottom ? 1 : 0}" style="--pw:${D.w}px;--ph:${D.h}px;--safe-top:${D.top}px;--safe-bottom:${D.bottom}px;--vh:${D.h / 100}px">${D.top ? '<span class="island"></span>' : '<span class="no-island"></span>'}${body}</div></div></div>`;
}

// ---------- page sections ----------
const seqTimes = [
  ['1 · Tap (0 ms)', 60, 'Present squashes, bubble and HUD fade'],
  ['2 · Fly to the stage (330 ms)', 330, 'Scrim fades in, present grows to 2.25×'],
  ['3 · Wiggle (880 ms)', 880, 'Anticipation, 600 ms'],
  ['4 · Pop (1330 ms)', 1330, 'Lid flies, light burst, confetti'],
  ['5 · Card rises (1560 ms)', 1560, 'Out of the box, spring'],
  ['6 · Settled (2900 ms)', 2900, 'Tag swung in, focus on the title'],
];
const seqFrames = seqTimes.map(([t, ms, note]) => frame(t, 'm', screen({ bubble: T.bubbleOpen, reveal: { state: 'seq', t: ms, data: 'photoLandscape' } }), note)).join('');

const cardFrames = [
  frame('a · Photo, portrait 9:16 (frame 3:4)', 'm', screen({ reveal: { state: 'card', data: 'photoPortrait' } })),
  frame('b · Photo, landscape 4:3', 'm', screen({ reveal: { state: 'card', data: 'photoLandscape' } })),
  frame('c · No photo, short message', 'm', screen({ reveal: { state: 'card', data: 'short' } })),
  frame('d · No photo, 280 chars, 20-char name', 'm', screen({ reveal: { state: 'card', data: 'long' } })),
  frame('e · Photo only, no message', 'm', screen({ reveal: { state: 'card', data: 'photoOnly' } })),
].join('');

const sizeFrames = ['s', 'm', 'l', 'x'].map((k) => frame(`Worst case · ${DEV[k].label}`, k, screen({ reveal: { state: 'card', data: 'worst' } }), 'Photo + 280 chars + 20-char name')).join('')
  + ['s', 'x'].map((k) => frame(`No photo, 280 chars · ${DEV[k].label}`, k, screen({ reveal: { state: 'card', data: 'long' } }))).join('');

const stateFrames = [
  frame('Loading (data not ready at the pop)', 'm', screen({ reveal: { state: 'loading', data: 'photoPortrait' } }), 'Waiting wiggle loops; label after 600 ms'),
  frame('Error · could not load', 'm', screen({ reveal: { state: 'error', err: 'network', data: 'photoPortrait' } })),
  frame('Error · could not decrypt', 'm', screen({ reveal: { state: 'error', err: 'broken', data: 'photoPortrait' } })),
  frame('Closed · back in the tidy room', 'm', screen({ room: { open: true }, bubble: T.bubbleAgain }), 'Present shown open; tap it or the bubble to reopen'),
].join('');

const f5Frames = [
  frame('F5 · Locked present carries the tag (5 / 12)', 'm', `<div class="screen">${scenePlus({ placed: ['bauble-red', 'book-red', 'stocking-red', 'mug-cocoa', 'gift-small'], progress: 5 / 12 })}<div class="room-tag" data-for="gift-final" data-at="start" aria-hidden="true">${nameTag('Anna', 'room')}</div>${hud(5, 12)}</div>`),
  frame('F5 · 20-char name, 390×664 (smallest room)', 'x', `<div class="screen">${scenePlus({ placed: ALL.filter((id) => id !== 'gift-final'), progress: 11 / 12 })}<div class="room-tag" data-for="gift-final" data-at="start" aria-hidden="true">${nameTag(NAME_LONG, 'room')}</div>${hud(11, 12)}</div>`),
  frame('F5 · 12 / 12: finale glow + "All tidy!"', 'm', screen({ bubble: T.bubbleOpen, finale: true })),
  frame('F5 · 20-char name placed, 360×740', 's', screen({ bubble: T.bubbleOpen, tag: NAME_LONG })),
].join('');

// brightness ladder (progress -> dim / lit) for the doc
const ladder = Array.from({ length: 13 }, (_, n) => {
  const p = n / 12;
  return `<div class="ladder-step"><div class="ladder-room">${scenePlus({ placed: [], progress: p }).replace('class="scene"', 'class="scene mini"')}</div><small><b>${n}</b> / 12<br>dim ${(0.28 * (1 - p)).toFixed(3)} · lit ${p.toFixed(2)}</small></div>`;
}).filter((_, i) => [0, 3, 6, 9, 11, 12].includes(i)).join('');

// ---------- CSS (F7 + F5 additions; the builder's real CSS follows docs/design/reveal.md) ----------
const css = `${f3Css}
/* preview chrome: frames of any device size */
.phone-slot{width:calc(var(--pw) * var(--k,1));height:calc(var(--ph) * var(--k,1))}
.phone{width:var(--pw);height:var(--ph)}
.no-island{display:none}
.phone[data-notch="0"]::before,.phone[data-home="0"]::after{display:none}
.frame-note{margin:-8px 0 0;font-size:var(--fs-caption);line-height:var(--lh-caption);color:var(--c-ink-soft);max-width:calc(var(--pw,390px) * var(--k,1))}
.section-title{max-width:1100px;margin:var(--s-12) auto var(--s-6);text-align:center}
.section-title h2{font-size:var(--fs-title);line-height:var(--lh-title);margin:0 0 var(--s-2)}
.section-title p{margin:0;color:var(--c-ink-soft)}
.frames.seq{--k:.62}
.play-bar{display:flex;justify-content:center;margin:0 0 var(--s-6)}
.play-bar .btn{width:auto;padding:0 var(--s-6)}
.ladder{display:flex;gap:var(--s-4);justify-content:center;flex-wrap:wrap}
.ladder-step{display:flex;flex-direction:column;align-items:center;gap:var(--s-2);font-size:var(--fs-caption);line-height:var(--lh-caption);text-align:center;color:var(--c-ink-soft)}
.ladder-room{position:relative;width:117px;height:253px;border-radius:16px;overflow:hidden;border:2px solid var(--c-ink);background:var(--c-oat)}
.ladder-room .scene{width:100%;height:100%;display:block}
.ladder-room .scene .dim{mix-blend-mode:multiply}

/* ================= F5: name tag ================= */
.name-tag{position:relative;display:inline-block;vertical-align:top;filter:drop-shadow(0 2px 0 rgba(59,42,47,.18))}
.name-tag-body{display:block;background:var(--c-ink);border-radius:0 6px 6px 0;
  clip-path:polygon(10px 0,100% 0,100% 100%,10px 100%,0 calc(100% - 10px),0 10px)}
.name-tag-text{display:block;margin:2px;background:var(--c-tag);border-radius:0 4px 4px 0;color:var(--c-ink);font-weight:var(--fw-semibold);
  clip-path:polygon(9.2px 0,100% 0,100% 100%,9.2px 100%,0 calc(100% - 9.2px),0 9.2px);overflow-wrap:anywhere;text-wrap:balance}
/* eyelet + string loop, both relative to the tag's own box */
.name-tag::before{content:"";position:absolute;z-index:1;left:8px;top:50%;width:7px;height:7px;margin-top:-3.5px;border-radius:50%;background:var(--c-cream);box-shadow:0 0 0 1.5px var(--c-ink)}
.name-tag::after{content:"";position:absolute;left:6px;bottom:50%;width:16px;height:14px;margin-bottom:2px;border:2px solid var(--c-ink);border-bottom:0;border-right:0;border-radius:14px 0 0 0;transform:rotate(30deg);transform-origin:0 100%}
.name-tag--room .name-tag-text{font-size:13px;line-height:16px;padding:3px 8px 3px 18px;max-width:112px}
.name-tag--card .name-tag-text{font-size:17px;line-height:20px;padding:4px 14px 4px 24px}
.name-tag--card::before{left:9px;width:8px;height:8px;margin-top:-4px}
/* room tag: HTML overlay in CSS px, centred on gift-final's ribbon cross (item units 36, 44), tilted */
.room-tag{position:absolute;z-index:4;left:0;top:0;pointer-events:none;transform-origin:center;white-space:normal}
.room-tag .name-tag{transform:rotate(var(--tag-tilt));transform-origin:12px 50%}
.room-tag.is-swing .name-tag{animation:tag-swing var(--dur-tag-swing) var(--ease-out) both}
@keyframes tag-swing{0%{transform:rotate(-24deg)}30%{transform:rotate(8deg)}55%{transform:rotate(-12deg)}78%{transform:rotate(-4deg)}100%{transform:rotate(var(--tag-tilt))}}

/* finale glow at 12 / 12: warm pulse over the tree, once */
.finale-glow{position:absolute;inset:0;z-index:3;pointer-events:none;mix-blend-mode:screen;opacity:0;
  background:radial-gradient(circle at var(--gx,27%) var(--gy,50%),rgba(255,241,196,.95) 0,rgba(255,241,196,.45) 22%,rgba(255,241,196,0) 55%)}
.finale-glow.is-peak{opacity:.55}
.finale-glow.is-play{animation:finale var(--dur-finale) var(--ease-in-out) both}
@keyframes finale{0%{opacity:0}35%{opacity:.6}100%{opacity:0}}

/* ================= F7: reveal ================= */
.reveal{position:absolute;inset:0;z-index:6}
.reveal[hidden]{display:none}
.reveal .card-layer{z-index:8}
.reveal-scrim{z-index:6}
.reveal-rays{position:absolute;z-index:7;left:50%;top:var(--rays-y,42%);width:560px;height:560px;margin:-280px 0 0 -280px;opacity:0;pointer-events:none}
.reveal-rays svg{display:block;animation:rays-spin var(--dur-rays-spin) linear infinite}
@keyframes rays-spin{to{transform:rotate(360deg)}}
.confetti{position:absolute;inset:0;z-index:9;pointer-events:none;overflow:hidden}
.confetti svg{position:absolute;left:0;top:0;overflow:visible}
.stage-gift{position:absolute;z-index:7;left:0;top:0;width:72px;height:64px;transform-origin:50% 50%;opacity:0;pointer-events:none}
.stage-gift svg{position:absolute;inset:0;overflow:visible}
.stage-lid{transform-origin:36px 22px}
.reveal-status{position:absolute;z-index:8;left:50%;top:0;margin:0;transform:translateX(-50%);display:flex;align-items:center;gap:var(--s-1);white-space:nowrap;
  padding:var(--s-3) var(--s-5);border-radius:var(--r-pill);background:var(--c-cream);box-shadow:var(--shadow-chip);
  font-size:var(--fs-label);line-height:var(--lh-label);font-weight:var(--fw-medium);opacity:0;pointer-events:none}
.reveal-status span{margin-right:var(--s-1)}
.reveal-status i{width:5px;height:5px;border-radius:50%;background:var(--c-gold-deep);animation:dot 1.2s var(--ease-in-out) infinite}
.reveal-status i:nth-of-type(2){animation-delay:.15s}.reveal-status i:nth-of-type(3){animation-delay:.3s}
@keyframes dot{0%,60%,100%{transform:translateY(0);opacity:.5}30%{transform:translateY(-4px);opacity:1}}
.reveal .card-layer{opacity:0;pointer-events:none}
.reveal .card-layer.is-on{opacity:1;pointer-events:auto}

/* reveal card: F3 frame (cream, 2 px ink, radius 28, bow), tightened for the budget in reveal.md */
.reveal-card{padding:var(--s-10) var(--s-6) var(--s-2);container-type:inline-size;align-items:stretch}
.reveal-tag{margin:0 0 var(--s-3);line-height:0}
.reveal-card .card-title.display{margin:0 0 var(--s-4)}
.reveal-card .card-title:focus{outline:none}
.reveal-card > .photo-slot{flex:0 1000 auto;min-height:var(--photo-min);height:min(calc(38 * var(--vh, 1dvh)),calc(100cqw / var(--ratio)),300px);display:flex;justify-content:center;margin:0 0 var(--s-4)}
.photo-frame{height:100%;max-width:100%;aspect-ratio:var(--ratio);margin:0;border:2px solid var(--c-ink);border-radius:var(--r-lg);overflow:hidden;background:var(--c-frost-light);
  transform:rotate(-1.5deg);box-shadow:0 3px 0 rgba(59,42,47,.14)}
.photo-frame img{display:block;width:100%;height:100%;object-fit:contain}
.reveal-card > .message{flex:0 1 auto;min-height:calc(2 * var(--lh-body));overflow-y:auto;overscroll-behavior:contain;margin:0 0 var(--s-3);
  font-size:var(--fs-body);line-height:var(--lh-body);white-space:pre-line;text-wrap:pretty;border-radius:var(--r-sm)}
.message.is-scrollable{-webkit-mask-image:linear-gradient(#000 calc(100% - 28px),transparent);mask-image:linear-gradient(#000 calc(100% - 28px),transparent)}
.message.is-scrollable.is-end{-webkit-mask-image:none;mask-image:none}
.message:focus-visible{outline:none;box-shadow:var(--focus-ring)}
.reveal-card .signature{margin:0 0 var(--s-5)}
.reveal-actions{display:flex;flex-direction:column;gap:var(--s-1)}
.reveal-actions .btn{flex:none}
.btn-text{height:var(--tap-min);display:flex;align-items:center;justify-content:center;gap:var(--s-2);border:0;background:none;border-radius:var(--r-pill);cursor:pointer;
  color:var(--c-ink-soft);font-size:var(--fs-label);line-height:var(--lh-label);font-weight:var(--fw-semibold)}
.btn-text svg{stroke:currentColor}
.btn-text svg *{stroke:currentColor}
.btn-text:active,.btn-text.is-pressed{color:var(--c-ink);background:rgba(235,220,194,.6)}
.btn-text:focus-visible{outline:none;box-shadow:var(--focus-ring)}
/* error card: same frame, no bow; the stuck present rests on its top edge */
.error-layer{padding-top:calc(var(--safe-top) + var(--s-4) + 112px)}
.error-card{padding:60px var(--s-6) var(--s-2)}
.error-card .card-title{margin:0 0 var(--s-2)}
.error-card .card-body{margin:0 0 var(--s-5)}

/* bubble anchored by JS; clamped 8 px from the screen edge, tail stays on the tip */
.bubble[data-anchor]{left:0;top:0}
.bubble[data-anchor]::before{margin-left:var(--tail-shift,0px)}

/* ---------- #reveal: live, full viewport ---------- */
body.live{background:var(--c-oat);overflow:hidden}
body.live .page{padding:0;max-width:none}
body.live .page > :not(.live-slot){display:none}
.live-slot{display:none}
body.live .live-slot{display:block}
body.live .live-slot .phone-slot{width:100vw;height:100vh;height:100dvh}
body.live .live-slot .phone{width:100%;height:100%;transform:none;border-radius:0;box-shadow:none;--safe-top:env(safe-area-inset-top,0px)!important;--safe-bottom:env(safe-area-inset-bottom,0px)!important;--vh:1dvh!important}
body.live .live-slot .phone::before,body.live .live-slot .phone::after,body.live .island{display:none}
body.live .live-slot .frame h2{display:none}
.live-tools{position:fixed;z-index:30;left:8px;bottom:calc(8px + env(safe-area-inset-bottom,0px));display:none;gap:4px;flex-wrap:wrap;font-size:12px}
body.live.tools .live-tools{display:flex}
.page-head .variants{display:flex;flex-wrap:wrap;gap:var(--s-2);justify-content:center;margin-top:var(--s-3)}
.page-head .variants a{padding:4px 10px;border-radius:999px;background:var(--c-cream);box-shadow:var(--shadow-chip);font-size:var(--fs-caption);text-decoration:none;color:var(--c-ink)}
.live-tools a{padding:4px 8px;border-radius:999px;background:rgba(255,248,238,.85);color:var(--c-ink);text-decoration:none;box-shadow:var(--shadow-chip)}
@media (prefers-reduced-motion:reduce){.reveal-status i,.reveal-rays svg,.room-tag.is-swing .name-tag{animation:none}}
`;

// ---------- page script: the reference sequence (WAAPI), also used to freeze the keyframe frames ----------
const script = `
(function(){
var ROOM={w:390,h:844}, GIFT=${JSON.stringify({ target: GIFT.target, start: GIFT.start, w: GIFT.width, h: GIFT.height, bubble: GIFT.bubble })};
var CONF=${JSON.stringify(Object.fromEntries(Object.entries(confettiSvg).map(([k, v]) => [k, { vb: v.viewBox, inner: v.inner }])))};
var COLORS=['#C63F38','#E9B44C','#4C9A75','#7FB0CF','#FFF8EE','#E26A5E','#F6D78A'];
var reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
var EO='cubic-bezier(0.22, 1, 0.36, 1)', EIO='cubic-bezier(0.65, 0, 0.35, 1)', SPR='cubic-bezier(0.34, 1.56, 0.64, 1)', EIN='cubic-bezier(0.55, 0, 1, 0.45)';

function safe(ph,v){var p=document.createElement('div');p.style.cssText='position:absolute;visibility:hidden;height:var('+v+')';ph.appendChild(p);var h=p.offsetHeight;p.remove();return h;}
function dims(screen){var ph=screen.closest('.phone');
  return {w:ph.offsetWidth||+ph.dataset.w,h:ph.offsetHeight||+ph.dataset.h,top:safe(ph,'--safe-top'),bottom:safe(ph,'--safe-bottom'),ph:ph};}
function roomT(d){var s=Math.min(d.w/ROOM.w,d.h/ROOM.h);return {s:s,ox:(d.w-ROOM.w*s)/2,oy:(d.h-ROOM.h*s)/2};}
// present box on screen (CSS px), at its target or start spot
function giftBox(d,at){var t=roomT(d),b=at==='start'?{x:GIFT.start.x,y:GIFT.start.y,r:GIFT.start.rotation}:{x:GIFT.target.x,y:GIFT.target.y,r:0};
  return {x:t.ox+b.x*t.s,y:t.oy+b.y*t.s,w:GIFT.w*t.s,h:GIFT.h*t.s,s:t.s,r:b.r};}

// F5 name tag: centre on the ribbon cross (item units 36,44), rotate with the item
function placeTags(screen){var d=dims(screen);
  screen.querySelectorAll('.room-tag').forEach(function(tag){var g=giftBox(d,tag.dataset.at);
    var cx=g.x+36*g.s,cy=g.y+44*g.s;tag.style.transform='translate('+(cx-tag.offsetWidth/2)+'px,'+(cy-tag.offsetHeight/2)+'px) rotate('+g.r+'deg)';});
  screen.querySelectorAll('.bubble[data-anchor]').forEach(function(b){var t=roomT(d);var x=t.ox+GIFT.bubble.x*t.s;b.style.left=Math.max(x,8+b.offsetWidth/2+8)+'px';b.style.top=(t.oy+GIFT.bubble.y*t.s)+'px';b.style.setProperty('--tail-shift',(x-Math.max(x,8+b.offsetWidth/2+8))+'px');});
  var fg=screen.querySelector('.finale-glow');if(fg){var t=roomT(d);fg.style.setProperty('--gx',(t.ox+105*t.s)+'px');fg.style.setProperty('--gy',(t.oy+430*t.s)+'px');}
}

function stageCentre(d){return {x:d.w/2,y:d.top+(d.h-d.top-d.bottom)*0.42};}

function makeConfetti(layer,cx,cy,n){var out=[];var kinds=['square','dot','curl','star','square','curl'];
  for(var i=0;i<n;i++){var k=kinds[i%kinds.length],c=CONF[k];var size=k==='star'?18:k==='curl'?20:k==='dot'?11:13;
    var el=document.createElementNS('http://www.w3.org/2000/svg','svg');el.setAttribute('viewBox',c.vb);el.setAttribute('width',size);el.setAttribute('height',size*(k==='curl'?.75:1));
    el.innerHTML=c.inner;el.style.color=COLORS[i%COLORS.length];layer.appendChild(el);
    // deterministic spread: angles -160..-20 deg, distance 110..250 px
    var a=(-160+((i*53)%140))*Math.PI/180,dist=110+((i*37)%140),spin=((i*71)%360)-180;
    var x1=cx+Math.cos(a)*dist,y1=cy+Math.sin(a)*dist,x2=x1+((i*29)%60-30),y2=y1+260+((i*41)%160);
    out.push({el:el,k:[{transform:'translate('+cx+'px,'+cy+'px) rotate(0deg) scale(.4)',opacity:0},
      {transform:'translate('+x1+'px,'+y1+'px) rotate('+spin/2+'deg) scale(1)',opacity:1,offset:.22,easing:EIN},
      {transform:'translate('+x2+'px,'+y2+'px) rotate('+spin+'deg) scale(1)',opacity:0}],delay:(i%4)*30});}
  return out;}

// Build the full opening timeline. Returns {anims:[], pop:ms}. All times from the tap.
function buildSequence(screen,opts){opts=opts||{};var d=dims(screen),R=screen.querySelector('.reveal'),A=[];
  var g=giftBox(d),c=stageCentre(d),S=2.25;
  var stage=R.querySelector('.stage-gift'),lid=R.querySelector('.stage-lid'),body=R.querySelector('.stage-body');
  var card=R.querySelector('.reveal-layer'),cardEl=card.querySelector('.reveal-card'),rays=R.querySelector('.reveal-rays');
  var roomGift=screen.querySelector('.scene [data-id="gift-final"]'),tag=screen.querySelector('.room-tag'),bubble=screen.querySelector('.bubble'),hudEl=screen.querySelector('.hud');
  card.classList.add('is-on');
  function an(el,k,o){if(!el)return;var a=el.animate(k,Object.assign({fill:'both'},o));A.push(a);return a;}
  var gx=g.x+g.w/2-36,gy=g.y+g.h/2-32,sx=c.x-36,sy=c.y-32;
  var P=1170; // pop
  if(reduce){
    an(R.querySelector('.reveal-scrim'),[{opacity:0},{opacity:1}],{duration:200});
    an(hudEl,[{opacity:1},{opacity:0}],{duration:200});an(bubble,[{opacity:1},{opacity:0}],{duration:150});
    an(roomGift,[{opacity:1},{opacity:0}],{duration:1,delay:200});an(tag,[{opacity:1},{opacity:0}],{duration:1,delay:200});
    var rTop0=card.offsetTop+cardEl.offsetTop+8;rays.style.top=rTop0+'px';
    var rm=function(P){an(rays,[{opacity:0},{opacity:.45}],{duration:200,delay:P});an(card,[{opacity:0},{opacity:1}],{duration:200,delay:P});};
    if(!opts.wait)rm(0);
    return {anims:A,pop:0,end:200,stage:stage,addPop:rm};
  }
  // 1 tap
  an(roomGift,[{opacity:1},{opacity:0}],{duration:1,delay:90});
  an(tag,[{opacity:1},{opacity:0}],{duration:120,delay:60});
  an(bubble,[{opacity:1,scale:1},{opacity:0,scale:.8}],{duration:150,easing:EO});
  an(hudEl,[{opacity:1},{opacity:0}],{duration:200});
  // 2 fly (90..570) + scrim
  an(R.querySelector('.reveal-scrim'),[{opacity:0},{opacity:1}],{duration:480,delay:90,easing:EO});
  an(stage,[{opacity:1,transform:'translate('+gx+'px,'+gy+'px) scale('+(g.s*.94)+')'},
    {opacity:1,transform:'translate('+gx+'px,'+gy+'px) scale('+g.s+')',offset:.01},
    {opacity:1,transform:'translate('+sx+'px,'+sy+'px) scale('+S+')'}],{duration:480,delay:90,easing:EO});
  // 3 wiggle (570..1170), on the inner parts so the stage transform stays put
  var wig=[{transform:'rotate(0)'},{transform:'rotate(-7deg) scale(1.04,.96)'},{transform:'rotate(7deg) scale(.97,1.03)'},{transform:'rotate(-5deg) scale(1.03,.97)'},{transform:'rotate(4deg)'},{transform:'rotate(-2deg)'},{transform:'rotate(0)'}];
  [body,lid].forEach(function(el){el.style.transformOrigin='36px 62px';an(el,wig,{duration:600,delay:570,easing:EIO,composite:'add'});});
  if(opts.wait){return {anims:A,pop:P,stage:stage,waiting:true,addPop:addPop};}
  addPop(P);
  function addPop(P){
    // 4 pop: lid flies, burst, confetti
    an(lid,[{transform:'translate(0,0) rotate(0)'},{transform:'translate(-26px,-70px) rotate(-28deg)',opacity:1,offset:.7},{transform:'translate(-34px,-84px) rotate(-34deg)',opacity:0}],{duration:420,delay:P,easing:EO});
    var rTop=card.offsetTop+cardEl.offsetTop+8,rd=c.y-rTop;rays.style.top=rTop+'px';
    an(rays,[{opacity:0,transform:'translateY('+rd+'px) scale(.35)'},{opacity:1,transform:'translateY('+rd+'px) scale(1.15)',offset:.3},{opacity:.6,transform:'translateY(0) scale(1)',offset:.65},{opacity:.45,transform:'translateY(0) scale(1)'}],{duration:1100,delay:P,easing:EO});
    var cf=makeConfetti(R.querySelector('.confetti'),c.x,c.y-30,36);
    cf.forEach(function(p){an(p.el,p.k,{duration:1600,delay:P+p.delay});});
    // body sinks
    an(body,[{transform:'translateY(0)',opacity:1},{transform:'translateY(30px)',opacity:0}],{duration:300,delay:P+260,easing:EIN});
    // 5 card rises out of the box
    var ccy=cardEl.offsetTop+cardEl.offsetHeight/2+card.offsetTop; var dy=c.y-ccy;
    an(cardEl,[{opacity:0,transform:'translateY('+dy+'px) scale(.2)'},{opacity:1,transform:'translateY('+(dy*.6)+'px) scale(.5)',offset:.25},{opacity:1,transform:'translateY(0) scale(1)'}],{duration:520,delay:P+300,easing:SPR});
    an(cardEl.querySelector('.card-bow'),[{transform:'scale(0)'},{transform:'scale(1)'}],{duration:280,delay:P+700,easing:SPR});
    an(cardEl.querySelector('.reveal-tag .name-tag'),[{transform:'rotate(-24deg)'},{transform:'rotate(8deg)',offset:.3},{transform:'rotate(-6deg)',offset:.55},{transform:'rotate(2deg)',offset:.78},{transform:'rotate(0)'}],{duration:900,delay:P+740,easing:EO});
    var i=0;cardEl.querySelectorAll('.photo-slot,.message,.signature,.reveal-actions').forEach(function(el){an(el,[{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:200,delay:P+580+60*(i++),easing:EO});});
  }
  return {anims:A,pop:P,end:P+1640,stage:stage,addPop:addPop};
}

function freeze(seq,t){seq.anims.forEach(function(a){a.pause();a.currentTime=t;});}
function measureMessage(screen){screen.querySelectorAll('.message').forEach(function(m){var sc=m.scrollHeight>m.clientHeight+1;m.classList.toggle('is-scrollable',sc);
  if(!m._bound){m._bound=1;m.addEventListener('scroll',function(){m.classList.toggle('is-end',m.scrollTop+m.clientHeight>=m.scrollHeight-2);});}});}

// static states
function showCard(screen){var R=screen.querySelector('.reveal');R.querySelector('.reveal-layer').classList.add('is-on');R.querySelector('.reveal-scrim').style.opacity=1;
  var d=dims(screen),c=stageCentre(d);var rays=R.querySelector('.reveal-rays');var cardEl=R.querySelector('.reveal-card');
  rays.style.top=(R.querySelector('.reveal-layer').offsetTop+cardEl.offsetTop+8)+'px';rays.style.opacity=.45;
  hideRoom(screen);measureMessage(screen);}
function hideRoom(screen){var h=screen.querySelector('.hud');if(h)h.style.opacity=0;var b=screen.querySelector('.bubble');if(b)b.style.opacity=0;
  var g=screen.querySelector('.scene [data-id="gift-final"]');if(g)g.style.opacity=0;var t=screen.querySelector('.room-tag');if(t)t.style.opacity=0;}
function showStage(screen,lidAjar){var R=screen.querySelector('.reveal'),d=dims(screen),c=stageCentre(d);var st=R.querySelector('.stage-gift');
  R.querySelector('.reveal-scrim').style.opacity=1;st.style.opacity=1;st.style.transform='translate('+(c.x-36)+'px,'+(c.y-32)+'px) scale(2.25)';hideRoom(screen);return {st:st,c:c,R:R};}
function showLoading(screen){var o=showStage(screen);var s=o.R.querySelector('.reveal-status');s.style.opacity=1;s.style.top=(o.c.y+72+28)+'px';
  waitWiggle(o.st);}
function waitWiggle(st){if(reduce)return;st.querySelectorAll('svg').forEach(function(el){el.style.transformOrigin='36px 62px';el.animate([{transform:'rotate(0)'},{transform:'rotate(-3deg)',offset:.15},{transform:'rotate(3deg)',offset:.3},{transform:'rotate(-2deg)',offset:.45},{transform:'rotate(0)',offset:.6},{transform:'rotate(0)'}],{duration:1200,iterations:Infinity,easing:EIO});});}
function showError(screen){var R=screen.querySelector('.reveal');var o=showStage(screen);var L=R.querySelector('.error-layer');L.classList.add('is-on');
  var card=L.querySelector('.error-card');var top=L.offsetTop+card.offsetTop;var cx=dims(screen).w/2;
  o.st.style.transform='translate('+(cx-36)+'px,'+(top-64*1.6+52)+'px) scale(1.6)';o.st.style.transformOrigin='50% 50%';
  var lid=o.st.querySelector('.stage-lid');lid.style.transform='translate(4px,-7px) rotate(-9deg)';}

function init(screen){placeTags(screen);var R=screen.querySelector('.reveal');if(!R)return;var st=R.dataset.state;
  if(st==='seq'){var s=buildSequence(screen);freeze(s,+R.dataset.t);measureMessage(screen);}
  else if(st==='card')showCard(screen);
  else if(st==='loading')showLoading(screen);
  else if(st==='error')showError(screen);
}

// ---------- live (#reveal and the "play" button) ----------
function resetScreen(screen){var R=screen.querySelector('.reveal');
  screen.getAnimations({subtree:true}).forEach(function(a){if(!(window.CSSAnimation&&a instanceof CSSAnimation))a.cancel();});
  R.querySelector('.confetti').innerHTML='';
  R.querySelectorAll('.stage-gift,.stage-gift svg,.reveal-status,.reveal-rays,.reveal-scrim').forEach(function(el){el.removeAttribute('style');});
  R.querySelectorAll('.is-on').forEach(function(el){el.classList.remove('is-on');});
  ['.hud','.bubble','.room-tag'].forEach(function(q){var e=screen.querySelector(q);if(e)e.style.opacity='';});
  var g=screen.querySelector('.scene [data-id="gift-final"]');if(g)g.style.opacity='';
  R.hidden=false;}
function play(screen,o){o=o||{};resetScreen(screen);var R=screen.querySelector('.reveal');
  var delay=+(o.delay||0),fail=o.fail;
  var ready=new Promise(function(res,rej){setTimeout(function(){fail?rej(fail):res();},delay);});
  var state='wait',seq=buildSequence(screen,{wait:true});seq.anims.forEach(function(a){a.play();});
  var t0=performance.now(),statusT,timeoutT;
  ready.then(function(){state='ok';},function(e){state=e;});
  function atPop(){
    if(state==='wait'){
      waitWiggle(seq.stage);var d=dims(screen),c=stageCentre(d);
      statusT=setTimeout(function(){var s=R.querySelector('.reveal-status');s.style.top=(c.y+72+28)+'px';s.animate([{opacity:0,transform:'translate(-50%,8px)'},{opacity:1,transform:'translate(-50%,0)'}],{duration:200,fill:'both'});},600);
      ready.then(go,function(){fail2();});timeoutT=setTimeout(function(){state='network';fail2();},10000);return;}
    if(state!=='ok')return fail2();go();}
  function go(){clearTimeout(statusT);clearTimeout(timeoutT);var s=R.querySelector('.reveal-status');s.getAnimations().forEach(function(a){a.cancel();});
    seq.stage.querySelectorAll('svg').forEach(function(el){el.getAnimations().forEach(function(a){if(a.effect.getComputedTiming().iterations===Infinity)a.cancel();});});
    var now=performance.now()-t0;var P=Math.max(seq.pop,now);
    var before=seq.anims.length;seq.addPop(P);seq.anims.slice(before).forEach(function(a){a.currentTime=now;a.play();});
    setTimeout(function(){measureMessage(screen);var h=R.querySelector('#reveal-title')||R.querySelector('h1');h&&h.focus({preventScroll:true});},Math.max(0,P+1000-now));}
  function fail2(){clearTimeout(statusT);clearTimeout(timeoutT);var s=R.querySelector('.reveal-status');s.getAnimations().forEach(function(a){a.cancel();});s.style.opacity=0;
    R.dataset.err=state==='broken'?'broken':'network';
    var L=R.querySelector('.error-layer');L.innerHTML=errorHtml(R.dataset.err);L.classList.add('is-on');
    var st=seq.stage;st.getAnimations().forEach(function(a){a.pause();});var card=L.querySelector('.error-card');var top=L.offsetTop+card.offsetTop;var cx=dims(screen).w/2,c=stageCentre(dims(screen));
    st.animate([{transform:getComputedStyle(st).transform},{transform:'translate('+(cx-36)+'px,'+(top-64*1.6+52)+'px) scale(1.6)'}],{duration:reduce?0:420,easing:EO,fill:'forwards'});
    seq.stage.querySelectorAll('svg').forEach(function(el){el.getAnimations().forEach(function(a){a.cancel();});});
    st.querySelector('.stage-lid').animate([{transform:'none'},{transform:'translate(4px,-7px) rotate(-9deg)'}],{duration:reduce?0:280,easing:SPR,fill:'forwards'});
    card.animate([{opacity:0,transform:'translateY(24px)'},{opacity:1,transform:'none'}],{duration:reduce?200:420,easing:EO,fill:'both'});
    setTimeout(function(){card.querySelector('h1').setAttribute('tabindex','-1');card.querySelector('h1').focus({preventScroll:true});},420);}
  setTimeout(atPop,reduce?0:seq.pop);
  screen._sim=o;}
var ERR=${JSON.stringify({ network: errorCard('network'), broken: errorCard('broken') })};
function errorHtml(k){return ERR[k];}

function closeReveal(screen){var R=screen.querySelector('.reveal');var dur=reduce?120:200;
  var parts=R.querySelectorAll('.reveal-layer.is-on,.error-layer.is-on,.reveal-rays,.reveal-scrim,.stage-gift,.confetti');
  parts.forEach(function(el){el.animate([{opacity:getComputedStyle(el).opacity},{opacity:0,transform:(el.classList.contains('reveal-layer')?'translateY(16px)':getComputedStyle(el).transform)}],{duration:dur,easing:EIN,fill:'forwards'});});
  setTimeout(function(){resetScreen(screen);R.hidden=true;openRoom(screen,true);},dur);}
// the room after the reveal: present open, bubble "See your present"
var OPEN=${JSON.stringify(svgParts(OPEN_ART).inner)};
function openRoom(screen,anim){var g=screen.querySelector('.scene [data-id="gift-final"] .art svg');if(g&&!g.dataset.open){g.innerHTML=OPEN;g.dataset.open=1;}
  var b=screen.querySelector('.bubble');if(b){b.textContent='${T.bubbleAgain}';b.style.animation='none';b.offsetWidth;b.style.animation='';}
  var h=screen.querySelector('.hud');if(h&&anim)h.animate([{opacity:0},{opacity:1}],{duration:200});
  var t=screen.querySelector('.room-tag');if(t&&anim){t.classList.remove('is-swing');t.offsetWidth;t.classList.add('is-swing');}
  screen._opened=true;}
function reopen(screen){resetScreen(screen);var R=screen.querySelector('.reveal');var L=R.querySelector('.reveal-layer');L.classList.add('is-on');hideRoom(screen);
  var cardEl=L.querySelector('.reveal-card');var rays=R.querySelector('.reveal-rays');rays.style.top=(L.offsetTop+cardEl.offsetTop+8)+'px';
  R.querySelector('.reveal-scrim').animate([{opacity:0},{opacity:1}],{duration:200,fill:'both'});
  rays.animate([{opacity:0},{opacity:.45}],{duration:420,fill:'both'});
  cardEl.animate([{opacity:0,transform:'translateY(24px)'},{opacity:1,transform:'none'}],{duration:reduce?200:420,easing:EO,fill:'both'});
  cardEl.querySelector('.card-bow').animate([{transform:'scale(0)'},{transform:'scale(1)'}],{duration:280,delay:100,easing:SPR,fill:'both'});
  measureMessage(screen);setTimeout(function(){R.querySelector('#reveal-title').focus({preventScroll:true});},420);}
function playAgain(screen){closeReveal(screen);setTimeout(function(){var g=screen.querySelector('.scene [data-id="gift-final"] .art svg');
  if(g&&g.dataset.open){g.innerHTML=g._closed;delete g.dataset.open;}var b=screen.querySelector('.bubble');if(b)b.textContent='${T.bubbleOpen}';screen._opened=false;},220);}

function wireLive(screen){var R=screen.querySelector('.reveal');var g=screen.querySelector('.scene [data-id="gift-final"]');
  var art=g&&g.querySelector('.art svg');if(art)art._closed=art.innerHTML;
  function open(){if(!R.hidden&&R.dataset.busy)return;if(screen._opened)reopen(screen);else play(screen,screen._opts);}
  g&&g.addEventListener('click',open);g&&(g.style.cursor='pointer');
  var b=screen.querySelector('.bubble');b&&b.addEventListener('click',open);
  R.addEventListener('click',function(e){var a=e.target.closest('[data-act]');
    if(!a){if(e.target.classList.contains('card-layer')&&e.target.classList.contains('is-on'))closeReveal(screen);return;}
    if(a.dataset.act==='close')closeReveal(screen);
    if(a.dataset.act==='again')playAgain(screen);
    if(a.dataset.act==='retry'){var o=Object.assign({},screen._opts,{fail:null,delay:900});play(screen,o);}});
  screen.addEventListener('keydown',function(e){if(e.key==='Escape'&&!R.hidden)closeReveal(screen);});
  R.hidden=true;}

function fit(){var live=location.hash.indexOf('#reveal')===0;document.body.classList.toggle('live',live);
  var k=Math.min(1,(document.documentElement.clientWidth-32)/390);document.documentElement.style.setProperty('--k',live?1:k.toFixed(4));}
function params(){var q={};(location.hash.split('?')[1]||'').split('&').forEach(function(p){var kv=p.split('=');if(kv[0])q[kv[0]]=decodeURIComponent(kv[1]||'');});return q;}

addEventListener('hashchange',function(){location.reload();});addEventListener('resize',fit);fit();
(document.fonts?document.fonts.ready:Promise.resolve()).then(function(){
  document.querySelectorAll('.frames:not(.live) .screen').forEach(init);
  // demo frame with a play button
  var demo=document.querySelector('#demo .screen');if(demo){wireLive(demo);demo._opts={};document.querySelector('#demo-play').addEventListener('click',function(){demo._opened=false;play(demo,{});});}
  var live=document.querySelector('.live-slot .screen');
  if(live&&document.body.classList.contains('live')){var q=params();
    if(q.data){/* swap card content */var t=document.getElementById('tpl-'+q.data);if(t)live.querySelector('.reveal-layer').innerHTML=t.innerHTML;}
    document.body.classList.toggle('tools',q.tools==='1');placeTags(live);wireLive(live);live._opts={delay:q.delay||0,fail:q.fail||null};
    if(q.auto!=='0')setTimeout(function(){play(live,live._opts);},q.auto?+q.auto:900);}
  else if(live)placeTags(live);
});
})();
`;

const templates = Object.entries(DATA).map(([k, d]) => `<template id="tpl-${k}">${revealCard(d)}</template>`).join('');
const liveLinks = [['photoPortrait', 'portrait photo'], ['photoLandscape', 'landscape photo'], ['short', 'no photo'], ['long', 'long'], ['worst', 'worst case']]
  .map(([k, l]) => `<a href="#reveal?data=${k}">${l}</a>`).join('') + '<a href="#reveal?delay=3000">slow (3 s)</a><a href="#reveal?fail=network&delay=1500">error</a><a href="#reveal?fail=broken">broken</a><a href="#reveal?auto=0">tap to start</a><a href="#">all frames</a>';

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#EBDCC2">
<title>F7 present reveal + F5 name tag: christmas tidy-up</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@400;500;600&display=swap" rel="stylesheet">
<style>${css}</style>
</head>
<body>
<main class="page">
  <header class="page-head">
    <h1>The present reveal</h1>
    <p>F7 design preview (spec: docs/design/reveal.md), plus the F5 name tag and finale. <a href="#reveal">Open the live reveal at your phone's size</a>. Variants (add <code>&amp;tools=1</code> for an on-screen switcher):</p><div class="variants">${liveLinks}</div>
  </header>

  <div class="section-title"><h2>1 · Opening sequence</h2><p>Frozen from the same timeline the live version runs (390×844, landscape photo). Total 2.8 s; the card is readable at about 2 s.</p></div>
  <div class="frames seq">${seqFrames}</div>
  <div class="section-title"><h2>Try it</h2><p>Tap the present or the bubble, or press play. Close, reopen and play again all work.</p></div>
  <div class="play-bar"><button class="btn btn-primary" id="demo-play" type="button">Play the opening</button></div>
  <div class="frames" id="demo">${frame('Live demo · 390×844', 'm', screen({ bubble: T.bubbleOpen, reveal: { state: 'live', data: 'photoLandscape' } }))}</div>

  <div class="section-title"><h2>2 · Reveal card</h2><p>Photo frame takes the photo's ratio clamped to 3:4 … 4:3; the photo is contained, never cropped.</p></div>
  <div class="frames">${cardFrames}</div>

  <div class="section-title"><h2>3 · Four screen sizes, worst case</h2><p>The buttons never leave the screen: the photo shrinks first (to 96 px), then the message scrolls with a fade.</p></div>
  <div class="frames">${sizeFrames}</div>

  <div class="section-title"><h2>4 · Loading, error, closed</h2></div>
  <div class="frames">${stateFrames}</div>

  <div class="section-title"><h2>5 · F5: name tag, brightness, finale</h2><p>The tag is an HTML overlay in CSS px, so it stays readable when the room scales down.</p></div>
  <div class="frames">${f5Frames}</div>
  <div class="section-title"><p>Brightness per step: dim overlay opacity = .28 × (1 − n/12), lit layer opacity = n/12</p></div>
  <div class="ladder">${ladder}</div>

  <div class="live-slot"><div class="frames live">${frame('', 'm', screen({ bubble: T.bubbleOpen, reveal: { state: 'live', data: 'photoPortrait' } }))}</div></div>
</main>
<nav class="live-tools" aria-label="Preview options">${liveLinks.replace(/href="#reveal\?([^"]*)"/g, 'href="#reveal?$1&amp;tools=1"')}</nav>
${templates}
<script>${script}</script>
</body>
</html>
`;
writeFileSync(join(here, 'reveal-preview.html'), html);
console.log('reveal-preview.html', (html.length / 1024).toFixed(0) + ' KB');
