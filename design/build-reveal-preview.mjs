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
  se: { w: 375, h: 548, top: 0, bottom: 0, label: '375×548 (iPhone SE, Safari with toolbars)' },
  sa: { w: 360, h: 600, top: 0, bottom: 0, label: '360×600 (small Android, Chrome with toolbars)' },
};

// ---------- sample data ----------
const MSG_SHORT = 'Two tickets for the Christmas market. Hot chocolate is on me!';
const MSG_LONG = 'You get a whole day out with me: breakfast at that little bakery you love, a long winter walk by the river, and then two tickets for the Christmas concert in the evening. I already booked it, so no excuses. Thank you for being you this year, and for all the cocoa. See you soon!';
const NAME_LONG = 'Maximiliaan-Johannes';
const NAME_TWO = 'Anna-Lena van Dijk';
if (MSG_LONG.length > 280) throw new Error('sample long message must be <= 280 chars, is ' + MSG_LONG.length);
// room tag: first name only (split on the first space), at most 10 characters, then an ellipsis. The card tag shows the full name.
const roomName = (n) => { const f = n.trim().split(/\s+/)[0]; return [...f].length > 10 ? [...f].slice(0, 9).join('') + '…' : f; };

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
  tagFor: (n) => `For\u00A0${n}`, // non-breaking space: "For" never sits alone on a line
  title: 'Your present',
  from: 'With love, Florian',
  close: 'Back to the room',
  again: 'Play again',
  loading: 'Unwrapping your present…',
  loadingSlow: 'Almost there…',
  againArmed: 'Tap again to start over',
  photoOpen: 'Show the photo bigger',
  photoClose: 'Close photo',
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
// The rays SVG has gradient ids. This page inlines it once per frame, so every copy gets its own id suffix:
// with duplicate ids, url(#rays-fade) resolves to the first copy, which sits in a hidden frame, and the rays paint nothing.
// The game inlines it exactly once, never inside a <template> or a display:none node.
const raysSrc = inlineSvg('assets/reveal/burst-rays.svg', 'width="100%" height="100%"');
let raysN = 0;
const raysSvg = () => { const k = ++raysN; return raysSrc.replace(/rays-(fade|core)/g, `rays-$1-${k}`); };
const closeIcon = inlineSvg('assets/ui/icon-close.svg', 'width="24" height="24"');
const confettiSvg = {
  square: svgParts('assets/reveal/confetti-square.svg'),
  dot: svgParts('assets/reveal/confetti-dot.svg'),
  curl: svgParts('assets/reveal/confetti-curl.svg'),
  star: svgParts('assets/ui/sparkle.svg'),
};
const restartIcon20 = icon.restart.replace('width="24" height="24"', 'width="20" height="20"');

// name tag: same component in the room (size "room") and on the reveal card (size "card")
const nameTag = (text, size) => `<span class="name-tag name-tag--${size}"><span class="name-tag-body"><span class="name-tag-text">${text}</span></span></span>`;
const roomTag = (name, at = '') => `<div class="room-tag" data-for="gift-final"${at ? ` data-at="${at}"` : ''} aria-hidden="true">${nameTag(roomName(name), 'room')}</div>`;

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
    ${tag ? roomTag(tag) : ''}
    ${hud(hudState.n, 12, { done: hudState.done })}
    ${bubble ? `<button class="bubble" type="button" data-anchor="gift-final">${bubble}</button>` : ''}
    ${reveal ? revealLayer(reveal) : ''}
  </div>`;
}

function photoBlock(photo) {
  if (!photo) return '';
  const r = Math.min(4 / 3, Math.max(3 / 4, photo.w / photo.h));
  // the frame is a button: tap opens the photo full screen (section 4.4 of reveal.md)
  return `<div class="photo-slot" style="--ratio:${r.toFixed(4)}"><button class="photo-frame" type="button" data-act="photo" aria-label="${T.photoOpen}"><img src="${photo.src}" alt="${photo.alt}" width="${photo.w}" height="${photo.h}"></button></div>`;
}

function revealCard(d) {
  return `<section class="card reveal-card" aria-labelledby="reveal-title">
      ${icon.bow}
      <p class="reveal-tag">${nameTag(T.tagFor(d.name), 'card')}</p>
      <h1 id="reveal-title" class="card-title display" tabindex="-1">${T.title}</h1>
      ${photoBlock(d.photo)}
      ${d.message ? `<div class="message"><div class="message-scroll">${d.message}</div></div>` : ''}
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
      <h1 id="err-title" class="card-title" tabindex="-1">${net ? T.errNetTitle : T.errBrokenTitle}</h1>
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
    <div class="reveal-rays" aria-hidden="true">${raysSvg()}</div>
    <div class="confetti" aria-hidden="true"></div>
    <div class="stage-gift" aria-hidden="true">${bodySvg}${lidSvg}</div>
    <p class="reveal-status" role="status" hidden><span>${T.loading}</span><i></i><i></i><i></i></p>
    <div class="card-layer reveal-layer" inert>${revealCard(d)}</div>
    <div class="card-layer error-layer" inert>${errorCard(r.err)}</div>
    <div class="photo-viewer" role="dialog" aria-modal="true" aria-label="${T.photoOpen}" hidden><img alt=""><button class="icon-btn photo-close" type="button" data-act="photo-close" aria-label="${T.photoClose}">${closeIcon}</button></div>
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

const sizeFrames = ['s', 'm', 'l', 'x', 'sa', 'se'].map((k) => frame(`Worst case · ${DEV[k].label}`, k, screen({ reveal: { state: 'card', data: 'worst' } }), 'Photo + 280 chars + 20-char name')).join('')
  + ['x', 'se'].map((k) => frame(`No photo, 280 chars · ${DEV[k].label}`, k, screen({ reveal: { state: 'card', data: 'long' } }))).join('')
  + frame('Photo opened full screen (tap the photo)', 'se', screen({ reveal: { state: 'photo', data: 'worst' } }), 'Contained on the scrim, close button top right; Escape or the close button returns to the card');

const stateFrames = [
  frame('Loading (data not ready at the pop)', 'm', screen({ reveal: { state: 'loading', data: 'photoPortrait' } }), 'Waiting wiggle loops; label after 600 ms'),
  frame('Error · could not load', 'm', screen({ reveal: { state: 'error', err: 'network', data: 'photoPortrait' } })),
  frame('Error · could not decrypt', 'm', screen({ reveal: { state: 'error', err: 'broken', data: 'photoPortrait' } })),
  frame('Closed · back in the tidy room', 'm', screen({ room: { open: true }, bubble: T.bubbleAgain }), 'Present shown open; tap it or the bubble to reopen'),
].join('');

const f5Frames = [
  frame('F5 · Locked present carries the tag (5 / 12)', 'm', `<div class="screen">${scenePlus({ placed: ['bauble-red', 'book-red', 'stocking-red', 'mug-cocoa', 'gift-small'], progress: 5 / 12 })}${roomTag('Anna', 'start')}${hud(5, 12)}</div>`),
  frame('F5 · 20-char name → "Maximilia…", 390×664 (smallest room), candy mug placed', 'x', `<div class="screen">${scenePlus({ placed: ALL.filter((id) => id !== 'gift-final'), progress: 11 / 12 })}${roomTag(NAME_LONG, 'start')}${hud(11, 12)}</div>`, 'Room tag: first name only, 10 characters at most. The card tag shows the full name.'),
  frame('F5 · 12 / 12: finale glow + "All tidy!"', 'm', screen({ bubble: T.bubbleOpen, finale: true })),
  frame('F5 · "Anna-Lena van Dijk" placed, 360×740', 's', screen({ bubble: T.bubbleOpen, tag: NAME_TWO }), 'Shows "Anna-Lena" (first word)'),
  frame('F5 · 20-char name placed, 390×664', 'x', screen({ bubble: T.bubbleOpen, tag: NAME_LONG })),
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
.phone{width:var(--pw);height:var(--ph);container:phone / size}  /* stands in for the viewport: the compact rule below is @media (max-height:700px) in the game */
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
/* eyelet, relative to the tag's own box */
.name-tag::before{content:"";position:absolute;z-index:1;left:8px;top:50%;width:7px;height:7px;margin-top:-3.5px;border-radius:50%;background:var(--c-cream);box-shadow:0 0 0 1.5px var(--c-ink)}
/* card size: eyelet 8 px at left 9, text starts 28 px in (11 px clear of the eyelet), no string; 2 lines at most */
.name-tag--card .name-tag-text{font-size:17px;line-height:20px;padding:4px 14px 4px 28px;max-width:260px;
  display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;line-clamp:2;overflow:hidden}
.name-tag--card::before{left:9px;width:8px;height:8px;margin-top:-4px}
.reveal-tag .name-tag{transform-origin:13px 50%}  /* swing pivots on the eyelet */
/* room size: mirrored (cut corners and eyelet on the right), one line, first name only, tied to the bow */
.name-tag--room .name-tag-body{border-radius:5px 0 0 5px;clip-path:polygon(0 0,calc(100% - 9px) 0,100% 9px,100% calc(100% - 9px),calc(100% - 9px) 100%,0 100%)}
.name-tag--room .name-tag-text{font-size:12px;line-height:14px;padding:2px 16px 2px 6px;max-width:calc(var(--tag-room-max) + 22px);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
  border-radius:3px 0 0 3px;clip-path:polygon(0 0,calc(100% - 8.2px) 0,100% 8.2px,100% calc(100% - 8.2px),calc(100% - 8.2px) 100%,0 100%)}
.name-tag--room::before{left:auto;right:6px;width:6px;height:6px;margin-top:-3px}
/* string: a short loop from the eyelet up to the knot on the lid */
.name-tag--room::after{content:"";position:absolute;right:-5px;bottom:50%;width:13px;height:9px;border:2px solid var(--c-ink);border-left:0;border-bottom:0;border-radius:0 10px 0 0}
/* room tag: HTML overlay in CSS px. Its eyelet sits on gift-final's lid at item units (12, 18), under the left bow loop;
   the tag rests outward to the left of the box, tilted up (--tag-tilt-room), so the box front stays clear */
.room-tag{position:absolute;z-index:4;left:0;top:0;pointer-events:none;transform-origin:calc(100% - 9px) 50%;white-space:nowrap}
.room-tag .name-tag{transform:rotate(var(--tag-tilt-room));transform-origin:calc(100% - 9px) 50%}
.room-tag.is-swing .name-tag{animation:tag-swing var(--dur-tag-swing) var(--ease-out) both}
@keyframes tag-swing{0%{transform:rotate(-8deg)}30%{transform:rotate(22deg)}55%{transform:rotate(8deg)}78%{transform:rotate(15deg)}100%{transform:rotate(var(--tag-tilt-room))}}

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
.reveal-status[hidden]{display:none}
.reveal-status span{margin-right:var(--s-1)}
.reveal-status i{width:5px;height:5px;border-radius:50%;background:var(--c-gold-deep);animation:dot 1.2s var(--ease-in-out) infinite}
.reveal-status i:nth-of-type(2){animation-delay:.15s}.reveal-status i:nth-of-type(3){animation-delay:.3s}
@keyframes dot{0%,60%,100%{transform:translateY(0);opacity:.5}30%{transform:translateY(-4px);opacity:1}}
.reveal .card-layer{opacity:0;pointer-events:none;visibility:hidden}  /* plus the inert attribute: never focusable or announced while off */
.reveal .card-layer.is-on{opacity:1;pointer-events:auto;visibility:visible}
.reveal.is-busy .card-layer{pointer-events:none}  /* opening sequence: no input until the card is interactive (P + 1000) */

/* reveal card: F3 frame (cream, 2 px ink, radius 28, bow), tightened for the budget in reveal.md */
.reveal-card{padding:var(--s-10) var(--s-6) var(--s-2);container-type:inline-size;align-items:stretch}
.reveal-tag{margin:0 0 var(--s-3);line-height:0}
.reveal-card .card-title.display{margin:0 0 var(--s-4)}
/* every programmatically focused title (reveal and error cards): no UA outline */
.card-title[tabindex="-1"]:focus{outline:none}
.reveal{--photo-min:clamp(120px,calc(24 * var(--vh, 1dvh)),160px)}
.reveal-card > .photo-slot{flex:0 1000 auto;min-height:var(--photo-min);height:min(calc(38 * var(--vh, 1dvh)),calc(100cqw / var(--ratio)),300px);display:flex;justify-content:center;margin:0 0 var(--s-4)}
.photo-frame{display:block;height:100%;max-width:100%;aspect-ratio:var(--ratio);margin:0;padding:0;font:inherit;cursor:zoom-in;border:2px solid var(--c-ink);border-radius:var(--r-lg);overflow:hidden;background:var(--c-frost-light);
  transform:rotate(-1.5deg);box-shadow:0 3px 0 rgba(59,42,47,.14)}
.photo-frame:focus-visible{outline:none;box-shadow:0 3px 0 rgba(59,42,47,.14),var(--focus-ring)}
.photo-frame img{display:block;width:100%;height:100%;object-fit:contain}
/* message: the outer box is the flex item and carries the focus ring; the inner box scrolls and carries the fade mask */
.reveal-card > .message{flex:0 1 auto;min-height:0;display:flex;flex-direction:column;margin:0 0 var(--s-3);border-radius:var(--r-sm)}
.message-scroll{flex:0 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;border-radius:inherit;
  font-size:var(--fs-body);line-height:var(--lh-body);white-space:pre-line;text-wrap:pretty}
.reveal-card > .message.is-scrollable{min-height:calc(2 * var(--lh-body))}
.message.is-scrollable .message-scroll{-webkit-mask-image:linear-gradient(#000 calc(100% - 28px),transparent);mask-image:linear-gradient(#000 calc(100% - 28px),transparent)}
.message.is-scrollable.is-end .message-scroll{-webkit-mask-image:none;mask-image:none}
.message-scroll:focus-visible{outline:none}
.message:has(.message-scroll:focus-visible){box-shadow:var(--focus-ring)}
.reveal-card .signature{margin:0 0 var(--s-5);text-wrap:balance;overflow-wrap:anywhere}
/* 16 px gap: 12 px of clear space under the primary button's 4 px ledge */
.reveal-actions{display:flex;flex-direction:column;gap:var(--s-4)}
.reveal-actions .btn{flex:none}
.btn-text{height:var(--tap-min);display:flex;align-items:center;justify-content:center;gap:var(--s-2);border:0;background:none;border-radius:var(--r-pill);cursor:pointer;
  color:var(--c-ink-soft);font-size:var(--fs-label);line-height:var(--lh-label);font-weight:var(--fw-semibold)}
.btn-text svg{stroke:currentColor}
.btn-text svg *{stroke:currentColor}
.btn-text:active,.btn-text.is-pressed{color:var(--c-ink);background:rgba(235,220,194,.6)}
.btn-text:focus-visible{outline:none;box-shadow:var(--focus-ring)}
/* "Play again" armed (first tap): berry label, 3 s, like the HUD restart */
.btn-text.is-armed{color:var(--c-berry)}
.btn-text.is-armed svg,.btn-text.is-armed svg *{stroke:var(--c-berry)}
/* error card: same frame, no bow; the stuck present rests on its top edge */
.error-layer{padding-top:calc(var(--safe-top) + var(--s-4) + 112px)}
.error-card{padding:60px var(--s-6) var(--s-2)}
.error-card.no-gift{padding-top:var(--s-8)}  /* reduced motion: no present on the stage, so no room kept for it */
.error-layer.no-gift{padding-top:calc(var(--safe-top) + var(--s-4) + var(--bow-overhang))}

/* photo full screen: on its own darker scrim above the card, contained, close button top right */
.photo-viewer{position:absolute;inset:0;z-index:12;display:flex;align-items:center;justify-content:center;background:rgba(30,18,26,.88);
  padding:calc(var(--safe-top) + 76px) var(--s-4) calc(var(--safe-bottom) + var(--s-6))}
.photo-viewer[hidden]{display:none}
.photo-viewer img{display:block;max-width:100%;max-height:100%;object-fit:contain;border:2px solid var(--c-ink);border-radius:var(--r-lg);background:var(--c-frost-light)}
.photo-close{position:absolute;top:calc(var(--safe-top) + var(--s-4));right:var(--s-4)}

/* compact: short screens (@media (max-height: 700px) in the game). Spacing gives way before the photo and the message do */
@container phone (max-height: 700px){
  .reveal-card{padding-top:var(--s-8)}
  .reveal-tag{margin-bottom:var(--s-2)}
  .reveal-card .card-title.display{font-size:var(--fs-title);line-height:var(--lh-title);margin-bottom:var(--s-3)}
  .reveal-card > .photo-slot{margin-bottom:var(--s-3)}
  .reveal-card .signature{margin-bottom:var(--s-3)}
  .reveal-actions{gap:var(--s-3)}
}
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

// F5 room tag: its eyelet sits on the lid at item units (12, 18), under the left bow loop, rotated with the item.
// The tag rests outward to the left (eyelet on its right end), tilted up by --tag-tilt-room, so the box front stays clear.
// If its far end would leave the screen, slide it right until it is 4 px inside.
var TAG_AT={x:12,y:18},EYE=9;
function placeTags(screen){var d=dims(screen);
  screen.querySelectorAll('.room-tag').forEach(function(tag){var g=giftBox(d,tag.dataset.at),r=g.r*Math.PI/180;
    var dx=TAG_AT.x-36,dy=TAG_AT.y-32,ax=g.x+(36+dx*Math.cos(r)-dy*Math.sin(r))*g.s,ay=g.y+(32+dx*Math.sin(r)+dy*Math.cos(r))*g.s;
    var w=tag.offsetWidth,h=tag.offsetHeight,tilt=parseFloat(getComputedStyle(tag).getPropertyValue('--tag-tilt-room'))||14,th=(g.r+tilt)*Math.PI/180;
    var far=ax-(w-EYE)*Math.cos(th)-h/2*Math.abs(Math.sin(th)),shift=Math.max(0,4-far);
    tag.style.transform='translate('+(ax-(w-EYE)+shift)+'px,'+(ay-h/2)+'px) rotate('+g.r+'deg)';});
  // bubble: tail tip on the anchor; the pill is clamped 8 px inside both screen edges and the tail slides along
  screen.querySelectorAll('.bubble[data-anchor]').forEach(function(b){var t=roomT(d);var x=t.ox+GIFT.bubble.x*t.s,bw=b.offsetWidth;
    var left=Math.min(Math.max(x,bw/2+16),d.w-bw/2);b.style.left=left+'px';b.style.top=(t.oy+GIFT.bubble.y*t.s)+'px';b.style.setProperty('--tail-shift',(x-left)+'px');});
  var fg=screen.querySelector('.finale-glow');if(fg){var t=roomT(d);fg.style.setProperty('--gx',(t.ox+105*t.s)+'px');fg.style.setProperty('--gy',(t.oy+430*t.s)+'px');}
}

function stageCentre(d){return {x:d.w/2,y:d.top+(d.h-d.top-d.bottom)*0.42};}

// confetti aims out to the sides (-160..-105 and -75..-20 deg), never straight up over the card's tag and title
function makeConfetti(layer,cx,cy,n){var out=[];var kinds=['square','dot','curl','star','square','curl'];
  for(var i=0;i<n;i++){var k=kinds[i%kinds.length],c=CONF[k];var size=k==='star'?18:k==='curl'?20:k==='dot'?11:13;
    var el=document.createElementNS('http://www.w3.org/2000/svg','svg');el.setAttribute('viewBox',c.vb);el.setAttribute('width',size);el.setAttribute('height',size*(k==='curl'?.75:1));
    el.innerHTML=c.inner;el.style.color=COLORS[i%COLORS.length];layer.appendChild(el);
    var deg=(i%2?-75:-160)+((i*53)%55),a=deg*Math.PI/180,dist=110+((i*37)%140),spin=((i*71)%360)-180;
    var x1=cx+Math.cos(a)*dist,y1=cy+Math.sin(a)*dist,x2=x1+((i*29)%60-30),y2=y1+260+((i*41)%160);
    out.push({el:el,k:[{transform:'translate('+cx+'px,'+cy+'px) rotate(0deg) scale(.4)',opacity:0},
      {transform:'translate('+x1+'px,'+y1+'px) rotate('+spin/2+'deg) scale(1)',opacity:1,offset:.22,easing:EIN},
      {transform:'translate('+x2+'px,'+y2+'px) rotate('+spin+'deg) scale(1)',opacity:0}],delay:(i%4)*30});}
  return out;}

// Build the full opening timeline. Returns {anims, pop, ready, addPop}. All times from the tap.
// The card layer is NOT shown here: addPop() turns it on, and its own keyframes keep the card at opacity 0 until P + 300.
// Never show the card layer before the pop, during loading, or under an error card.
function buildSequence(screen,opts){opts=opts||{};var d=dims(screen),R=screen.querySelector('.reveal'),A=[];
  var g=giftBox(d),c=stageCentre(d),S=2.25;
  var stage=R.querySelector('.stage-gift'),lid=R.querySelector('.stage-lid'),body=R.querySelector('.stage-body');
  var card=R.querySelector('.reveal-layer'),cardEl=card.querySelector('.reveal-card'),rays=R.querySelector('.reveal-rays'),conf=R.querySelector('.confetti');
  var roomGift=screen.querySelector('.scene [data-id="gift-final"]'),tag=screen.querySelector('.room-tag'),bubble=screen.querySelector('.bubble'),hudEl=screen.querySelector('.hud');
  R.classList.add('is-busy');
  function an(el,k,o){if(!el)return;var a=el.animate(k,Object.assign({fill:'both'},o));A.push(a);return a;}
  function cardOn(){card.classList.add('is-on');}
  var gx=g.x+g.w/2-36,gy=g.y+g.h/2-32,sx=c.x-36,sy=c.y-32;
  if(reduce){
    // scrim fades in (0..200), then the card and the static rays fade in (200 ms) once the data is ready. No stage present, lid, confetti.
    an(R.querySelector('.reveal-scrim'),[{opacity:0},{opacity:1}],{duration:200});
    an(hudEl,[{opacity:1},{opacity:0}],{duration:200});an(bubble,[{opacity:1},{opacity:0}],{duration:150});
    an(roomGift,[{opacity:1},{opacity:0}],{duration:1,delay:200});an(tag,[{opacity:1},{opacity:0}],{duration:1,delay:200});
    var rm=function(P){cardOn();rays.style.top=(card.offsetTop+cardEl.offsetTop+8)+'px';
      an(rays,[{opacity:0},{opacity:.45}],{duration:200,delay:P});an(cardEl,[{opacity:0},{opacity:1}],{duration:200,delay:P});};
    if(!opts.wait)rm(200);
    return {anims:A,pop:200,ready:200,stage:stage,addPop:rm};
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
  var P0=1170; // the gate
  if(!opts.wait)addPop(P0);
  return {anims:A,pop:P0,ready:1000,stage:stage,addPop:addPop};
  function addPop(P){
    // 4 pop: lid flies, burst, confetti
    an(lid,[{transform:'translate(0,0) rotate(0)'},{transform:'translate(-26px,-70px) rotate(-28deg)',opacity:1,offset:.7},{transform:'translate(-34px,-84px) rotate(-34deg)',opacity:0}],{duration:420,delay:P,easing:EO});
    cardOn(); // the layer is on from P, but the card itself stays at opacity 0 (backwards fill below) until P + 300
    var rTop=card.offsetTop+cardEl.offsetTop+8,rd=c.y-rTop;rays.style.top=rTop+'px';
    an(rays,[{opacity:0,transform:'translateY('+rd+'px) scale(.35)'},{opacity:1,transform:'translateY('+rd+'px) scale(1.15)',offset:.3},{opacity:.6,transform:'translateY(0) scale(1)',offset:.65},{opacity:.45,transform:'translateY(0) scale(1)'}],{duration:1100,delay:P,easing:EO});
    var cf=makeConfetti(conf,c.x,c.y-30,36);
    cf.forEach(function(p){an(p.el,p.k,{duration:1600,delay:P+p.delay});});
    // confetti drops behind the card once the card is half visible (P + 365)
    an(conf,[{zIndex:9},{zIndex:9,offset:.98},{zIndex:7}],{duration:100,delay:P+265});
    // body sinks
    an(body,[{transform:'translateY(0)',opacity:1},{transform:'translateY(30px)',opacity:0}],{duration:300,delay:P+260,easing:EIN});
    // 5 card rises out of the box. The spring is on translate only, with its overshoot capped at 6 px past the resting place
    // (a free --ease-spring would overshoot 19 % of the travel and push the card off short screens); scale eases out with a 1.02 peak
    var ccy=cardEl.offsetTop+cardEl.offsetHeight/2+card.offsetTop; var dy=c.y-ccy,ov=-Math.sign(dy)*Math.min(6,Math.abs(dy)*.19);
    an(cardEl,[{opacity:0},{opacity:1,offset:.25},{opacity:1}],{duration:520,delay:P+300});
    an(cardEl,[{translate:'0 '+dy+'px',easing:EO},{translate:'0 '+ov+'px',offset:.62,easing:EIO},{translate:'0 0'}],{duration:520,delay:P+300});
    an(cardEl,[{scale:'.2',easing:EO},{scale:'1.02',offset:.7,easing:EIO},{scale:'1'}],{duration:520,delay:P+300});
    an(cardEl.querySelector('.card-bow'),[{transform:'scale(0)'},{transform:'scale(1)'}],{duration:280,delay:P+700,easing:SPR});
    // content: photo, message, signature, buttons from P + 420, 60 ms apart (no blank card)
    var i=0;cardEl.querySelectorAll('.photo-slot,.message,.signature,.reveal-actions').forEach(function(el){an(el,[{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:200,delay:P+420+60*(i++),easing:EO});});
    // 6 tag swing, after the card settles (P + 840), on the eyelet; amplitude so the far end moves 8 px at most
    var nt=cardEl.querySelector('.reveal-tag .name-tag'),w=nt.offsetWidth,amp=Math.min(6,Math.asin(Math.min(1,8/Math.max(8,w-14)))*180/Math.PI);
    an(nt,[{transform:'rotate(0)',easing:EIO},{transform:'rotate('+amp+'deg)',offset:.3,easing:EIO},{transform:'rotate('+(-.6*amp)+'deg)',offset:.55,easing:EIO},{transform:'rotate('+(.25*amp)+'deg)',offset:.78,easing:EIO},{transform:'rotate(0)'}],{duration:900,delay:P+840});
  }
}

function freeze(seq,t){seq.anims.forEach(function(a){a.pause();a.currentTime=t;});}
// message: fade + tab stop only while it really scrolls
function measureMessage(screen){screen.querySelectorAll('.message').forEach(function(m){var s=m.querySelector('.message-scroll');m.classList.remove('is-scrollable');
  var sc=s.scrollHeight>s.clientHeight+1;m.classList.toggle('is-scrollable',sc);
  if(sc){s.setAttribute('tabindex','0');s.setAttribute('role','region');s.setAttribute('aria-label','Message');}else{s.removeAttribute('tabindex');s.removeAttribute('role');s.removeAttribute('aria-label');}
  if(!s._bound){s._bound=1;s.addEventListener('scroll',function(){m.classList.toggle('is-end',s.scrollTop+s.clientHeight>=s.scrollHeight-2);});}});}
function layerOn(L,on){L.classList.toggle('is-on',on);L.inert=!on;}

// static states
function showCard(screen){var R=screen.querySelector('.reveal');layerOn(R.querySelector('.reveal-layer'),true);R.querySelector('.reveal-scrim').style.opacity=1;
  var rays=R.querySelector('.reveal-rays');var cardEl=R.querySelector('.reveal-card');
  rays.style.top=(R.querySelector('.reveal-layer').offsetTop+cardEl.offsetTop+8)+'px';rays.style.opacity=.45;
  hideRoom(screen);measureMessage(screen);}
function hideRoom(screen){var h=screen.querySelector('.hud');if(h)h.style.opacity=0;var b=screen.querySelector('.bubble');if(b)b.style.opacity=0;
  var g=screen.querySelector('.scene [data-id="gift-final"]');if(g)g.style.opacity=0;var t=screen.querySelector('.room-tag');if(t)t.style.opacity=0;}
function showStage(screen){var R=screen.querySelector('.reveal'),d=dims(screen),c=stageCentre(d);var st=R.querySelector('.stage-gift');
  R.querySelector('.reveal-scrim').style.opacity=1;st.style.opacity=1;st.style.transform='translate('+(c.x-36)+'px,'+(c.y-32)+'px) scale(2.25)';hideRoom(screen);return {st:st,c:c,R:R};}
function placeStatus(R,c){var s=R.querySelector('.reveal-status');s.hidden=false;s.style.top=reduce?(c.y-s.offsetHeight/2)+'px':(c.y+72+28)+'px';return s;}
function showLoading(screen){var o=showStage(screen);var s=placeStatus(o.R,o.c);s.style.opacity=1;waitWiggle(o.st);}
function waitWiggle(st){if(reduce)return;st.querySelectorAll('svg').forEach(function(el){el.style.transformOrigin='36px 62px';el.animate([{transform:'rotate(0)'},{transform:'rotate(-3deg)',offset:.15},{transform:'rotate(3deg)',offset:.3},{transform:'rotate(-2deg)',offset:.45},{transform:'rotate(0)',offset:.6},{transform:'rotate(0)'}],{duration:1200,iterations:Infinity,easing:EIO});});}
function stuckSpot(screen,L){var card=L.querySelector('.error-card');var top=L.offsetTop+card.offsetTop;var cx=dims(screen).w/2;return 'translate('+(cx-36)+'px,'+(top-64*1.6+52)+'px) scale(1.6)';}
function showError(screen){var R=screen.querySelector('.reveal');var o=showStage(screen);var L=R.querySelector('.error-layer');layerOn(L,true);
  o.st.style.transform=stuckSpot(screen,L);o.st.querySelector('.stage-lid').style.transform='translate(4px,-7px) rotate(-9deg)';}
function showPhoto(screen){showCard(screen);openPhoto(screen,true);}

function init(screen){placeTags(screen);var R=screen.querySelector('.reveal');if(!R)return;var st=R.dataset.state;
  if(st==='seq'){var s=buildSequence(screen);freeze(s,+R.dataset.t);measureMessage(screen);}
  else if(st==='card')showCard(screen);
  else if(st==='photo')showPhoto(screen);
  else if(st==='loading')showLoading(screen);
  else if(st==='error')showError(screen);
}

// ---------- live (#reveal and the "play" button) ----------
function roomInert(screen,on){['.scene','.hud','.bubble'].forEach(function(q){var e=screen.querySelector(q);if(e)e.inert=on;});}
function resetScreen(screen){var R=screen.querySelector('.reveal');
  screen.getAnimations({subtree:true}).forEach(function(a){if(!(window.CSSAnimation&&a instanceof CSSAnimation))a.cancel();});
  R.querySelector('.confetti').innerHTML='';
  R.querySelectorAll('.stage-gift,.stage-gift svg,.reveal-status,.reveal-rays,.reveal-scrim').forEach(function(el){el.removeAttribute('style');});
  R.querySelector('.reveal-status').hidden=true;
  R.querySelectorAll('.card-layer').forEach(function(L){layerOn(L,false);L.classList.remove('no-gift');});
  closePhoto(screen,true);R.classList.remove('is-busy');
  ['.hud','.bubble','.room-tag'].forEach(function(q){var e=screen.querySelector(q);if(e)e.style.opacity='';});
  var g=screen.querySelector('.scene [data-id="gift-final"]');if(g)g.style.opacity='';
  R.hidden=false;roomInert(screen,true);}

// loading timings are measured from the tap (t0): pill at gate + 600 (reduced motion: at once), "Almost there…" at 5 s, error at 10 s
function play(screen,o){o=o||{};resetScreen(screen);var R=screen.querySelector('.reveal');
  var seq=buildSequence(screen,{wait:true});seq.anims.forEach(function(a){a.play();});
  var t0=performance.now();screen._run={seq:seq,t0:t0};
  var ready=fetchPresent(o.delay,o.fail);
  setTimeout(function(){gate(screen,ready,t0,reduce?0:600);},seq.pop);
  screen._sim=o;}
function fetchPresent(delay,fail){var p={state:'wait'};p.promise=new Promise(function(res,rej){setTimeout(function(){if(fail){p.state=fail;rej(fail);}else{p.state='ok';res();}},+(delay||0));});p.promise.catch(function(){});return p;}
// at the gate: pop now, or wait (loading state), or fail. tRef = the tap (or the "Try again" tap) that the 5 s / 10 s are counted from
function gate(screen,ready,tRef,labelAfter){var R=screen.querySelector('.reveal'),run=screen._run,seq=run.seq;
  if(ready.state==='ok')return go(screen);
  if(ready.state!=='wait')return fail(screen,ready.state);
  waitWiggle(seq.stage);var c=stageCentre(dims(screen)),s=R.querySelector('.reveal-status'),label=s.querySelector('span'),since=performance.now()-tRef;
  label.textContent='${T.loading}';
  run.timers=[
    setTimeout(function(){placeStatus(R,c);s.animate([{opacity:0,transform:'translate(-50%,8px)'},{opacity:1,transform:'translate(-50%,0)'}],{duration:reduce?0:200,fill:'both'});},labelAfter),
    setTimeout(function(){label.textContent='${T.loadingSlow}';},Math.max(0,5000-since)),
    setTimeout(function(){ready.state='network';fail(screen,'network');},Math.max(0,10000-since))];
  ready.promise.then(function(){if(R.querySelector('.error-layer').classList.contains('is-on'))return;go(screen);},function(e){fail(screen,e);});}
function stopWait(screen){var R=screen.querySelector('.reveal'),run=screen._run;(run.timers||[]).forEach(clearTimeout);run.timers=[];
  var s=R.querySelector('.reveal-status');s.getAnimations().forEach(function(a){a.cancel();});s.hidden=true;
  run.seq.stage.querySelectorAll('svg').forEach(function(el){el.getAnimations().forEach(function(a){if(a.effect.getComputedTiming().iterations===Infinity)a.cancel();});});}
// the pop: P is counted on the opening's own timeline (from the first tap), so the new keyframes line up with the running ones
function go(screen){var R=screen.querySelector('.reveal'),run=screen._run,seq=run.seq;stopWait(screen);
  var now=performance.now()-run.t0;var P=Math.max(seq.pop,now);
  var before=seq.anims.length;seq.addPop(P);seq.anims.slice(before).forEach(function(a){a.currentTime=now;a.play();});
  setTimeout(function(){var L=R.querySelector('.reveal-layer');L.inert=false;R.classList.remove('is-busy');measureMessage(screen);
    R.querySelector('#reveal-title').focus({preventScroll:true});},Math.max(0,P+seq.ready-now));}
function fail(screen,kind){var R=screen.querySelector('.reveal'),run=screen._run,seq=run.seq;if(R.querySelector('.error-layer').classList.contains('is-on'))return;stopWait(screen);
  var err=kind==='broken'?'broken':'network';R.dataset.err=err;
  var L=R.querySelector('.error-layer');L.innerHTML=ERR[err];layerOn(L,true);
  var card=L.querySelector('.error-card'),st=seq.stage;
  if(reduce){card.classList.add('no-gift');L.classList.add('no-gift');}
  else{st.getAnimations().forEach(function(a){a.pause();});
    st.querySelectorAll('svg').forEach(function(el){el.getAnimations().forEach(function(a){a.cancel();});});
    run.stuck=[st.animate([{transform:getComputedStyle(st).transform},{transform:stuckSpot(screen,L)}],{duration:420,easing:EO,fill:'forwards'}),
      st.querySelector('.stage-lid').animate([{transform:'none'},{transform:'translate(4px,-7px) rotate(-9deg)'}],{duration:280,easing:SPR,fill:'forwards'})];}
  var dur=reduce?200:420;card.animate([{opacity:0,transform:reduce?'none':'translateY(24px)'},{opacity:1,transform:'none'}],{duration:dur,easing:EO,fill:'both'});
  setTimeout(function(){R.classList.remove('is-busy');card.querySelector('h1').focus({preventScroll:true});},dur);}
// "Try again": error card fades out and drops 16 px (200 ms); the present glides back to the stage centre at 2.25x and the lid closes (420 ms);
// then the loading state with a fresh timeout measured from this tap; on success the sequence continues from P = now (lid pops).
function retry(screen){var R=screen.querySelector('.reveal'),run=screen._run,seq=run.seq,L=R.querySelector('.error-layer'),card=L.querySelector('.error-card');
  R.classList.add('is-busy');var t1=performance.now(),c=stageCentre(dims(screen)),st=seq.stage;
  card.animate([{opacity:1,transform:'none'},{opacity:0,transform:'translateY(16px)'}],{duration:reduce?0:200,easing:EIN,fill:'forwards'});
  setTimeout(function(){layerOn(L,false);},reduce?0:200);
  if(!reduce){var lid=st.querySelector('.stage-lid');
    var back=[st.animate([{transform:getComputedStyle(st).transform},{transform:'translate('+(c.x-36)+'px,'+(c.y-32)+'px) scale(2.25)'}],{duration:420,easing:EO,fill:'forwards'}),
      lid.animate([{transform:getComputedStyle(lid).transform},{transform:'none'}],{duration:420,easing:EO,fill:'forwards'})];
    (run.stuck||[]).forEach(function(a){a.cancel();});run.stuck=back;}
  var ready=fetchPresent(screen._sim.retryDelay||900,screen._sim.retryFail||null);
  // once the present is back on the stage: the gate again, pill at once, 5 s / 10 s counted from this tap
  setTimeout(function(){gate(screen,ready,t1,0);},reduce?0:420);}

var ERR=${JSON.stringify({ network: errorCard('network'), broken: errorCard('broken') })};

function closeReveal(screen,how){var R=screen.querySelector('.reveal');if(R.hidden||R.classList.contains('is-busy'))return;var dur=reduce?120:200;
  var fromError=R.querySelector('.error-layer').classList.contains('is-on');R.classList.add('is-busy');
  var parts=R.querySelectorAll('.reveal-layer.is-on,.error-layer.is-on,.reveal-rays,.reveal-scrim,.stage-gift,.confetti');
  parts.forEach(function(el){el.animate([{opacity:getComputedStyle(el).opacity},{opacity:0,transform:(el.classList.contains('card-layer')?'translateY(16px)':getComputedStyle(el).transform)}],{duration:dur,easing:EIN,fill:'forwards'});});
  setTimeout(function(){resetScreen(screen);R.hidden=true;roomInert(screen,false);
    if(how==='again')return restartRoom(screen);
    if(fromError){var b=screen.querySelector('.bubble');if(b)b.focus({preventScroll:true});return;} // closed present, "Tap to open" stays
    openRoom(screen,true);},dur);}
// the room after the reveal: present open, bubble "See your present"; focus goes to the bubble
var OPEN=${JSON.stringify(svgParts(OPEN_ART).inner)};
function openRoom(screen,anim){var g=screen.querySelector('.scene [data-id="gift-final"] .art svg');if(g&&!g.dataset.open){g.innerHTML=OPEN;g.dataset.open=1;}
  var b=screen.querySelector('.bubble');if(b){b.textContent='${T.bubbleAgain}';b.style.animation='none';b.offsetWidth;b.style.animation='';placeTags(screen);b.focus({preventScroll:true});}
  var h=screen.querySelector('.hud');if(h&&anim)h.animate([{opacity:0},{opacity:1}],{duration:200});
  var t=screen.querySelector('.room-tag');if(t&&anim){t.classList.remove('is-swing');t.offsetWidth;t.classList.add('is-swing');}
  screen._opened=true;}
function reopen(screen){resetScreen(screen);var R=screen.querySelector('.reveal');var L=R.querySelector('.reveal-layer');R.classList.add('is-busy');L.classList.add('is-on');hideRoom(screen);
  var cardEl=L.querySelector('.reveal-card');var rays=R.querySelector('.reveal-rays');rays.style.top=(L.offsetTop+cardEl.offsetTop+8)+'px';
  R.querySelector('.reveal-scrim').animate([{opacity:0},{opacity:1}],{duration:200,fill:'both'});
  rays.animate([{opacity:0},{opacity:.45}],{duration:420,fill:'both'});
  cardEl.animate([{opacity:0,transform:'translateY(24px)'},{opacity:1,transform:'none'}],{duration:reduce?200:420,easing:EO,fill:'both'});
  cardEl.querySelector('.card-bow').animate([{transform:'scale(0)'},{transform:'scale(1)'}],{duration:280,delay:100,easing:SPR,fill:'both'});
  measureMessage(screen);setTimeout(function(){L.inert=false;R.classList.remove('is-busy');measureMessage(screen);R.querySelector('#reveal-title').focus({preventScroll:true});},reduce?200:420);}
// "Play again" needs two taps (like the HUD restart): the first arms it for 3 s
function armAgain(screen,btn){if(btn.classList.contains('is-armed')){clearTimeout(btn._t);closeReveal(screen,'again');return;}
  btn.classList.add('is-armed');btn._label=btn.querySelector('span').textContent;btn.querySelector('span').textContent='${T.againArmed}';
  btn._t=setTimeout(function(){btn.classList.remove('is-armed');btn.querySelector('span').textContent=btn._label;},3000);}
// the F3 restart (the preview skips the glide back): present closed and locked again, focus on the counter
function restartRoom(screen){var g=screen.querySelector('.scene [data-id="gift-final"] .art svg');
  if(g&&g.dataset.open){g.innerHTML=g._closed;delete g.dataset.open;}var b=screen.querySelector('.bubble');if(b)b.textContent='${T.bubbleOpen}';screen._opened=false;
  var h=screen.querySelector('.hud');if(h)h.animate([{opacity:0},{opacity:1}],{duration:200});
  var ct=screen.querySelector('.counter');if(ct){ct.setAttribute('tabindex','-1');ct.focus({preventScroll:true});}
  var ag=screen.querySelector('[data-act="again"]');if(ag){ag.classList.remove('is-armed');ag.querySelector('span').textContent='${T.again}';}}

// photo full screen: the card goes inert, focus to the close button; on close focus returns to the photo
function openPhoto(screen,instant){var R=screen.querySelector('.reveal'),V=R.querySelector('.photo-viewer'),src=R.querySelector('.reveal-layer .photo-frame img');if(!src)return;
  var img=V.querySelector('img');img.src=src.src;img.alt=src.alt;V.hidden=false;R.querySelector('.reveal-layer').inert=true;
  if(!instant)V.animate([{opacity:0},{opacity:1}],{duration:reduce?0:200,easing:EO});
  if(!instant)img.animate([{transform:'scale(.92)'},{transform:'none'}],{duration:reduce?0:240,easing:EO});
  if(!instant)V.querySelector('.photo-close').focus({preventScroll:true});}
function closePhoto(screen,silent){var R=screen.querySelector('.reveal'),V=R.querySelector('.photo-viewer');if(!V||V.hidden)return;V.hidden=true;
  if(silent)return;var L=R.querySelector('.reveal-layer');L.inert=false;var f=L.querySelector('.photo-frame');if(f)f.focus({preventScroll:true});}

// focus stays inside the active part of the dialog
function trap(R,e){var scope=R.querySelector('.photo-viewer:not([hidden])')||R.querySelector('.card-layer.is-on:not([inert])');if(!scope){e.preventDefault();return;}
  var f=[].slice.call(scope.querySelectorAll('button,[tabindex="0"]')).filter(function(el){return !el.disabled&&el.offsetParent!==null;});if(!f.length){e.preventDefault();return;}
  // the focused title (tabindex -1) is not a stop: from it, Shift+Tab goes to the last stop and Tab to the first
  var i=f.indexOf(document.activeElement);
  if(e.shiftKey&&i<=0){e.preventDefault();f[f.length-1].focus();}else if(!e.shiftKey&&(i===-1||i===f.length-1)){e.preventDefault();f[0].focus();}}

function wireLive(screen){var R=screen.querySelector('.reveal');var g=screen.querySelector('.scene [data-id="gift-final"]');
  var art=g&&g.querySelector('.art svg');if(art)art._closed=art.innerHTML;
  function open(){if(!R.hidden)return;if(screen._opened)reopen(screen);else play(screen,screen._opts);}
  g&&g.addEventListener('click',open);g&&(g.style.cursor='pointer');
  var b=screen.querySelector('.bubble');b&&b.addEventListener('click',open);
  R.addEventListener('click',function(e){if(R.classList.contains('is-busy'))return;var a=e.target.closest('[data-act]');
    if(!a){if(e.target.classList.contains('photo-viewer'))return closePhoto(screen);
      if(e.target.classList.contains('card-layer')&&e.target.classList.contains('is-on'))closeReveal(screen);return;}
    if(a.dataset.act==='close')closeReveal(screen);
    if(a.dataset.act==='again')armAgain(screen,a);
    if(a.dataset.act==='photo')openPhoto(screen);
    if(a.dataset.act==='photo-close')closePhoto(screen);
    if(a.dataset.act==='retry')retry(screen);});
  screen.addEventListener('keydown',function(e){if(R.hidden)return;
    if(e.key==='Tab')return trap(R,e);
    if(e.key!=='Escape'||R.classList.contains('is-busy'))return;
    if(!R.querySelector('.photo-viewer').hidden)closePhoto(screen);else closeReveal(screen);});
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
    document.body.classList.toggle('tools',q.tools==='1');placeTags(live);wireLive(live);live._opts={delay:q.delay||0,fail:q.fail||null,retryDelay:q.retry?+q.retry:900,retryFail:q.retryfail||null};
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

  <div class="section-title"><h2>3 · Six screen sizes, worst case</h2><p>The buttons never leave the screen: the photo shrinks first (to 160 px, 131 at 548 tall), then the message scrolls with a fade. Below 700 px tall the compact layout takes space from the spacing first. Tap the photo to see it full screen.</p></div>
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
