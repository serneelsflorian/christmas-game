// F7: the present reveal (docs/design/reveal.md). A port of the reference script in
// design/build-reveal-preview.mjs: the opening sequence (WAAPI), the loading and error states,
// "Try again", close, reopen, "Play again", the photo viewer and the focus handling.
// Recipient text only ever goes in through textContent.
import { art, svg, svgParts } from './assets.ts';
import { ARM_GUARD, type Game } from './game.ts';
import { PhotoError } from './photoError.ts';
import { signature, type Present, type PresentSource } from './present.ts';
import type { GateContext } from './jigsaw/step.ts';
import { newUi } from './look/ui.ts';
import type { RaceWay } from './race/config.ts';
import { OPEN_MS, PIVOT, bowMarkup, paperConfetti, popOpen, preloadOpening, stageMarkup } from './look/opening.ts';

const T = {
  title: 'Je cadeautje',
  close: 'Naar de kamer',
  again: 'Speel opnieuw',
  againArmed: 'Zeker? Tik nog eens',
  loading: 'Je cadeautje wordt uitgepakt…',
  loadingSlow: 'Bijna klaar…',
  photoOpen: 'Bekijk de foto groter',
  photoClose: 'Sluit de foto',
  photoAlt: 'Foto van je cadeautje',
  errNetTitle: 'Het lint zit vast',
  errNetBody: 'Je cadeautje wil nog niet open. Kijk je internetverbinding na en probeer het opnieuw.',
  errRetry: 'Probeer opnieuw',
  errBrokenTitle: 'De strik zit in de knoop',
  errBrokenBody: 'Laat het even weten aan Florian, dan komt het in orde. Sorry!',
};

// Easings of design/tokens.css (WAAPI needs the values, not the custom properties).
const EO = 'cubic-bezier(0.22, 1, 0.36, 1)';
const EIO = 'cubic-bezier(0.65, 0, 0.35, 1)';
const SPR = 'cubic-bezier(0.34, 1.56, 0.64, 1)';
const EIN = 'cubic-bezier(0.55, 0, 1, 0.45)';
const COLORS = ['#C63F38', '#E9B44C', '#4C9A75', '#7FB0CF', '#FFF8EE', '#E26A5E', '#F6D78A'];
const STAGE_SCALE = 2.25;
const GIFT_W = 72;
const GIFT_H = 64;
/** From the tap: the gate (pop at the earliest), and how long after P input stays blocked. */
const GATE = 1170;
const BUSY_AFTER_POP = 1000;
const WAIT_LABEL = 600;
const SLOW_LABEL = 5000;
const TIMEOUT = 10000;

type ErrKind = 'network' | 'broken';

export interface Reveal {
  /** The finished present (or its bubble) was tapped. */
  open(): void;
  /** F26, the way back from the race: the card of a present that was opened before, without the opening. */
  show(): void;
  /** The level restarted: the next finish plays the full opening again. */
  reset(): void;
  destroy(): void;
}

function node<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function button(cls: string, act: string, label: string, icon = ''): HTMLButtonElement {
  const b = node('button', cls);
  b.type = 'button';
  b.dataset.act = act;
  if (icon) b.insertAdjacentHTML('beforeend', icon);
  const span = node('span', '', label);
  b.append(span);
  return b;
}

export interface RevealOptions {
  /**
   * F14: asked at the gate (after the wiggle; reduced motion: after the scrim). A promise holds the
   * opening until it resolves (the jigsaw), then F7 goes on from its gate with its timers counted
   * from then; null goes on at once, exactly as without it.
   */
  interlude?: (ctx: GateContext) => Promise<void> | null;
  /** F26: this recipient races: "Daag de anderen uit" on the card. Asked when the card is made; null: not now. */
  race?: () => RaceWay | null;
  /** F26: the present is open and its card is there. */
  onOpened?: () => void;
}

export function createReveal(root: HTMLElement, game: Game, present: PresentSource, opts: RevealOptions = {}): Reveal {
  const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const ac = new AbortController();
  const { signal } = ac;

  /** V8 (#74): the new UI's present, light, confetti and card (docs/design/ui.md). */
  const v8 = newUi();
  const pivot = v8 ? PIVOT : '36px 62px';

  // ---------- DOM (reveal.md section 10) ----------
  const R = node('div', 'reveal');
  R.setAttribute('role', 'dialog');
  R.setAttribute('aria-modal', 'true');
  // named from the start: the title does not exist yet while the present loads or under an error card
  R.setAttribute('aria-label', `Je cadeautje van ${present.text.from}`);
  R.hidden = true;
  const scrim = node('div', 'scrim scrim-snow reveal-scrim');
  const rays = node('div', 'reveal-rays');
  rays.setAttribute('aria-hidden', 'true');
  if (v8) rays.append(node('div', 'rays-light'));
  else rays.innerHTML = svg(art.rays, 'width="100%" height="100%"'); // inlined exactly once (gradient ids)
  const confetti = node('div', 'confetti');
  confetti.setAttribute('aria-hidden', 'true');
  const status = node('p', 'reveal-status');
  status.setAttribute('role', 'status');
  status.hidden = true;
  /** V8: the three moving dots say it, so no ellipsis in the text as well. */
  const dotless = (s: string) => (v8 ? s.replace('…', '') : s);
  const statusLabel = node('span', '', dotless(T.loading));
  status.append(statusLabel, node('i', ''), node('i', ''), node('i', ''));
  const cardLayer = node('div', 'card-layer reveal-layer');
  cardLayer.inert = true;
  const errLayer = node('div', 'card-layer error-layer');
  errLayer.inert = true;
  const viewer = node('div', 'photo-viewer');
  viewer.setAttribute('role', 'dialog');
  viewer.setAttribute('aria-modal', 'true');
  viewer.setAttribute('aria-label', T.photoOpen);
  viewer.hidden = true;
  const viewerImg = node('img', '');
  viewerImg.alt = '';
  const viewerClose = node('button', 'icon-btn photo-close');
  viewerClose.type = 'button';
  viewerClose.dataset.act = 'photo-close';
  viewerClose.setAttribute('aria-label', T.photoClose);
  viewerClose.innerHTML = svg(art.iconClose, 'width="24" height="24"');
  viewer.append(viewerImg, viewerClose);
  R.append(scrim, rays, confetti, status, cardLayer, errLayer, viewer);
  root.append(R);

  // the stage present: created per opening, never in reduced motion
  let stage: HTMLElement | null = null;
  function makeStage(): HTMLElement {
    const s = node('div', 'stage-gift');
    s.setAttribute('aria-hidden', 'true');
    if (v8) s.innerHTML = stageMarkup();
    else s.innerHTML =
      svg(art.giftBody, `class="stage-body" width="${GIFT_W}" height="${GIFT_H}"`) +
      svg(art.giftLid, `class="stage-lid" width="${GIFT_W}" height="${GIFT_H}"`);
    R.insertBefore(s, status);
    return s;
  }

  const stageParts = (s: HTMLElement) => s.querySelectorAll<HTMLElement | SVGElement>('.stage-body, .stage-lid');

  // ---------- the reveal card, built once when the present first arrives ----------
  let card: HTMLElement | null = null;
  let againBtn: HTMLButtonElement | null = null;
  let photoFrame: HTMLButtonElement | null = null;
  let messageBox: HTMLElement | null = null;
  let raceWay: RaceWay | null = null;

  function buildCard(p: Present): HTMLElement {
    if (card) return card;
    const c = node('section', 'card reveal-card');
    c.insertAdjacentHTML('beforeend', v8 ? bowMarkup() : svg(art.cardBow, 'class="card-bow" width="120" height="64"'));
    const tagP = node('p', 'reveal-tag');
    const tagShape = node('span', 'name-tag name-tag--card');
    const tagBody = node('span', 'name-tag-body');
    tagBody.append(node('span', 'name-tag-text', p.tag));
    tagShape.append(tagBody);
    tagP.append(tagShape);
    c.append(tagP);
    const title = node('h1', 'card-title display', T.title);
    title.id = 'reveal-title';
    title.tabIndex = -1;
    c.append(title);
    if (p.photo) {
      const slot = node('div', 'photo-slot');
      const ratio = Math.min(v8 ? 16 / 9 : 4 / 3, Math.max(v8 ? 9 / 16 : 3 / 4, p.photo.width / p.photo.height));
      slot.style.setProperty('--ratio', ratio.toFixed(4));
      photoFrame = button('photo-frame', 'photo', '');
      photoFrame.textContent = '';
      photoFrame.setAttribute('aria-label', T.photoOpen);
      const img = p.photo.img;
      img.alt = T.photoAlt;
      img.decoding = 'async';
      photoFrame.append(img);
      slot.append(photoFrame);
      c.append(slot);
    }
    if (p.message) {
      messageBox = node('div', 'message');
      const scroll = node('div', 'message-scroll', p.message);
      if (!v8) scroll.addEventListener(
        'scroll',
        () => messageBox?.classList.toggle('is-end', scroll.scrollTop + scroll.clientHeight >= scroll.scrollHeight - 2),
        { signal },
      );
      messageBox.append(scroll);
      if (v8 && p.message.length <= 90) messageBox.classList.add('is-short');
      c.append(messageBox);
    }
    // "Liefs, " then the name in its own bidi-isolated span (signature() keeps the non-breaking space)
    const sig = node('p', 'signature', signature('', present.text.scene));
    sig.append(node('span', 'signature-name', p.from));
    c.append(sig);
    const actions = node('div', 'reveal-actions');
    const closeBtn = button('btn btn-primary', 'close', T.close);
    againBtn = button('btn-text', 'again', T.again, svg(art.iconRestart, 'width="20" height="20"'));
    actions.append(closeBtn);
    raceWay = opts.race?.() ?? null;
    if (raceWay) {
      actions.classList.add('has-race');
      actions.append(raceWay.button(() => closeReveal('race')));
    }
    actions.append(againBtn);
    c.append(actions);
    cardLayer.append(c);
    card = c;
    if (v8) fitCard(); // before the card is seen
    return c;
  }

  /**
   * V8: the message never scrolls in a window of its own. The photo gives way first (src/look/ui.css); if that is not
   * enough the whole card keeps its length, runs off the lower edge of the screen and scrolls, buttons and all.
   */
  function fitCard() {
    const text = messageBox?.firstElementChild as HTMLElement | undefined;
    if (text) messageBox?.classList.toggle('is-long', text.offsetHeight > 4.5 * parseFloat(getComputedStyle(text).lineHeight));
    const last = card?.lastElementChild as HTMLElement | null | undefined;
    if (!card || !last) return;
    cardLayer.classList.remove('is-tall');
    cardLayer.classList.toggle('is-tall', last.offsetTop + last.offsetHeight > card.clientHeight + 1);
  }

  /** Fade and a tab stop only while the message really scrolls (reveal.md section 4.2). */
  function measureMessage() {
    if (v8) return fitCard();
    if (!messageBox) return;
    const s = messageBox.firstElementChild as HTMLElement;
    messageBox.classList.remove('is-scrollable');
    const scrolls = s.scrollHeight > s.clientHeight + 1;
    messageBox.classList.toggle('is-scrollable', scrolls);
    if (scrolls) {
      s.tabIndex = 0;
      s.setAttribute('role', 'region');
      s.setAttribute('aria-label', 'Bericht');
    } else {
      s.removeAttribute('tabindex');
      s.removeAttribute('role');
      s.removeAttribute('aria-label');
    }
  }

  // ---------- helpers ----------
  const reduce = () => reduceQuery.matches;
  /** Every animation of the current opening, so close can cancel it. */
  let anims: Animation[] = [];
  const an = (el: Element | null | undefined, keys: Keyframe[], o: KeyframeAnimationOptions): Animation | null => {
    if (!el) return null;
    const a = el.animate(keys, { fill: 'both', ...o });
    anims.push(a);
    return a;
  };
  let timers: number[] = [];
  const later = (ms: number, fn: () => void) => {
    timers.push(window.setTimeout(fn, Math.max(0, ms)));
  };
  const clearTimers = () => {
    timers.forEach((t) => window.clearTimeout(t));
    timers = [];
  };
  const busy = (on: boolean) => R.classList.toggle('is-busy', on);
  const isBusy = () => R.classList.contains('is-busy');
  function layerOn(L: HTMLElement, on: boolean) {
    L.classList.toggle('is-on', on);
    L.inert = !on;
  }

  function safe(name: string): number {
    const probe = node('div', '');
    probe.style.cssText = `position:absolute;visibility:hidden;height:var(${name})`;
    root.append(probe);
    const h = probe.offsetHeight;
    probe.remove();
    return h;
  }
  function dims() {
    return { w: root.clientWidth, h: root.clientHeight, top: safe('--safe-top'), bottom: safe('--safe-bottom') };
  }
  function stageCentre() {
    const d = dims();
    return { x: d.w / 2, y: d.top + (d.h - d.top - d.bottom) * 0.42 };
  }
  const stageAt = (c: { x: number; y: number }, s: number) => `translate(${c.x - GIFT_W / 2}px, ${c.y - GIFT_H / 2}px) scale(${s})`;

  function raysTop() {
    if (card) rays.style.top = `${cardLayer.offsetTop + card.offsetTop + 8}px`;
  }

  // ---------- opening (reveal.md section 3) ----------
  /** The tap time of the current opening, and the attempt counter (a late answer of an older attempt is ignored). */
  let t0 = 0;
  let attempt = 0;
  let opened = false;
  let addPop: ((P: number) => void) | null = null;
  let stuck: Animation[] = [];

  function hideRoom(delay: number) {
    const { hud, bubble, present: gift, tag } = game.parts;
    if (reduce()) {
      an(hud, [{ opacity: 1 }, { opacity: 0 }], { duration: 200 });
      an(bubble, [{ opacity: 1 }, { opacity: 0 }], { duration: 150 });
      an(gift, [{ opacity: 1 }, { opacity: 0 }], { duration: 1, delay: 200 });
      an(tag, [{ opacity: 1 }, { opacity: 0 }], { duration: 1, delay: 200 });
      return;
    }
    an(gift, [{ opacity: 1 }, { opacity: 0 }], { duration: 1, delay });
    an(tag, [{ opacity: 1 }, { opacity: 0 }], { duration: 120, delay: 60 });
    an(bubble, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.8 }], { duration: 150, easing: EO });
    an(hud, [{ opacity: 1 }, { opacity: 0 }], { duration: 200 });
  }

  function resetOverlay() {
    clearTimers();
    for (const a of anims) a.cancel();
    anims = [];
    for (const a of stuck) a.cancel();
    stuck = [];
    for (const a of R.getAnimations({ subtree: true })) if (!(a instanceof CSSAnimation)) a.cancel();
    confetti.replaceChildren();
    stage?.remove();
    stage = null;
    R.querySelector('.stage-front')?.remove();
    for (const e of [status, rays, scrim, confetti]) e.removeAttribute('style');
    status.hidden = true;
    layerOn(cardLayer, false);
    layerOn(errLayer, false);
    errLayer.classList.remove('no-gift');
    errLayer.replaceChildren();
    closePhoto(true);
    busy(false);
    addPop = null;
  }

  function play() {
    resetOverlay();
    R.hidden = false;
    game.setInert(true);
    busy(true);
    t0 = performance.now();
    const myAttempt = ++attempt;
    const c = stageCentre();
    if (reduce()) {
      // scrim (0..200), then the card and the static rays (200 ms) once the data is ready; no stage present
      an(scrim, [{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
      hideRoom(0);
      addPop = (P) => {
        layerOn(cardLayer, true);
        cardLayer.inert = true;
        raysTop();
        an(rays, [{ opacity: 0 }, { opacity: v8 ? 0 : 0.45 }], { duration: 200, delay: P });
        if (card) an(card, [{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay: P });
      };
      later(200, () => atGate(myAttempt, null, stageCentre(), () => gate(myAttempt, t0, 0, 200)));
      return;
    }
    stage = makeStage();
    const g = game.presentBox();
    const gs = g.width / GIFT_W;
    const from = { x: g.x + g.width / 2, y: g.y + g.height / 2 };
    hideRoom(90);
    // 2 fly (90..570) + scrim
    an(scrim, [{ opacity: 0 }, { opacity: 1 }], { duration: 480, delay: 90, easing: EO });
    an(
      stage,
      [
        { opacity: 1, transform: stageAt(from, gs * 0.94) },
        { opacity: 1, transform: stageAt(from, gs), offset: 0.01 },
        { opacity: 1, transform: stageAt(c, STAGE_SCALE) },
      ],
      { duration: 480, delay: 90, easing: EO },
    );
    // 3 wiggle (570..1170) on the inner parts, so the stage transform stays put
    const wig: Keyframe[] = [
      { transform: 'rotate(0)' },
      { transform: 'rotate(-7deg) scale(1.04,.96)' },
      { transform: 'rotate(7deg) scale(.97,1.03)' },
      { transform: 'rotate(-5deg) scale(1.03,.97)' },
      { transform: 'rotate(4deg)' },
      { transform: 'rotate(-2deg)' },
      { transform: 'rotate(0)' },
    ];
    for (const el of stageParts(stage)) {
      el.style.transformOrigin = pivot;
      an(el, wig, { duration: 600, delay: 570, easing: EIO, composite: 'add' });
    }
    const st = stage;
    addPop = (P) => pop(st, c, P);
    later(GATE, () => atGate(myAttempt, st, c, () => gate(myAttempt, t0, WAIT_LABEL, GATE)));
  }

  /** F14: the jigsaw interlude at the gate, if there is one; then the gate, its timers from the hand-over. */
  function atGate(myAttempt: number, st: HTMLElement | null, c: { x: number; y: number }, now: () => void) {
    if (myAttempt !== attempt) return;
    const held = opts.interlude?.({ host: R, stage: st, scrim, centre: c, stageAt }) ?? null;
    if (!held) return now();
    void held.then(() => {
      if (myAttempt === attempt) gate(myAttempt, performance.now(), WAIT_LABEL, 0);
    });
  }

  /** 4 to 6: lid, burst, confetti, card rise, content, bow, tag swing. P is on the opening's timeline (ms from the tap). */
  function pop(st: HTMLElement, c: { x: number; y: number }, P: number) {
    if (!card) return;
    if (v8) {
      layerOn(cardLayer, true);
      cardLayer.inert = true;
      popOpen({ an, stage: st, layer: cardLayer, card, rays, confetti, c, at: stageAt(c, STAGE_SCALE), scale: STAGE_SCALE, P });
      for (const b of paperConfetti(confetti, c.x, c.y + 6, 44)) {
        const a = an(b.el, b.keys, { duration: b.ms, delay: P + 40 + b.delay });
        if (a) a.onfinish = () => b.el.remove();
      }
      return;
    }
    const lid = st.querySelector('.stage-lid');
    const body = st.querySelector('.stage-body');
    an(
      lid,
      [
        { transform: 'translate(0,0) rotate(0)' },
        { transform: 'translate(-26px,-70px) rotate(-28deg)', opacity: 1, offset: 0.7 },
        { transform: 'translate(-34px,-84px) rotate(-34deg)', opacity: 0 },
      ],
      { duration: 420, delay: P, easing: EO },
    );
    // the layer is on from P; the card itself stays at opacity 0 (backwards fill) until P + 300
    layerOn(cardLayer, true);
    cardLayer.inert = true;
    const rTop = cardLayer.offsetTop + card.offsetTop + 8;
    const rd = c.y - rTop;
    rays.style.top = `${rTop}px`;
    an(
      rays,
      [
        { opacity: 0, transform: `translateY(${rd}px) scale(.35)` },
        { opacity: 1, transform: `translateY(${rd}px) scale(1.15)`, offset: 0.3 },
        { opacity: 0.6, transform: 'translateY(0) scale(1)', offset: 0.65 },
        { opacity: 0.45, transform: 'translateY(0) scale(1)' },
      ],
      { duration: 1100, delay: P, easing: EO },
    );
    for (const piece of makeConfetti(c.x, c.y - 30, 36)) an(piece.el, piece.keys, { duration: 1600, delay: P + piece.delay });
    // confetti drops behind the card once the card is half visible (P + 365)
    an(confetti, [{ zIndex: 9 }, { zIndex: 9, offset: 0.98 }, { zIndex: 7 }], { duration: 100, delay: P + 265 });
    an(
      body,
      [
        { transform: 'translateY(0)', opacity: 1 },
        { transform: 'translateY(30px)', opacity: 0 },
      ],
      { duration: 300, delay: P + 260, easing: EIN },
    );
    // 5 card rise: spring on translate only (overshoot capped at 6 px), scale peaks at 1.02
    const ccy = cardLayer.offsetTop + card.offsetTop + card.offsetHeight / 2;
    const dy = c.y - ccy;
    const ov = -Math.sign(dy) * Math.min(6, Math.abs(dy) * 0.19);
    an(card, [{ opacity: 0 }, { opacity: 1, offset: 0.25 }, { opacity: 1 }], { duration: 520, delay: P + 300 });
    an(
      card,
      [
        { translate: `0 ${dy}px`, easing: EO },
        { translate: `0 ${ov}px`, offset: 0.62, easing: EIO },
        { translate: '0 0' },
      ],
      { duration: 520, delay: P + 300 },
    );
    an(
      card,
      [
        { scale: '.2', easing: EO },
        { scale: '1.02', offset: 0.7, easing: EIO },
        { scale: '1' },
      ],
      { duration: 520, delay: P + 300 },
    );
    an(card.querySelector('.card-bow'), [{ transform: 'scale(0)' }, { transform: 'scale(1)' }], { duration: 280, delay: P + 700, easing: SPR });
    let i = 0;
    for (const el of card.querySelectorAll('.photo-slot, .message, .signature, .reveal-actions')) {
      an(
        el,
        [
          { opacity: 0, transform: 'translateY(8px)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 200, delay: P + 420 + 60 * i++, easing: EO },
      );
    }
    // 6 tag swing on its eyelet; the far end moves 8 px at most
    const nt = card.querySelector<HTMLElement>('.reveal-tag .name-tag');
    if (nt) {
      const w = nt.offsetWidth;
      const amp = Math.min(6, (Math.asin(Math.min(1, 8 / Math.max(8, w - 14))) * 180) / Math.PI);
      an(
        nt,
        [
          { transform: 'rotate(0)', easing: EIO },
          { transform: `rotate(${amp}deg)`, offset: 0.3, easing: EIO },
          { transform: `rotate(${-0.6 * amp}deg)`, offset: 0.55, easing: EIO },
          { transform: `rotate(${0.25 * amp}deg)`, offset: 0.78, easing: EIO },
          { transform: 'rotate(0)' },
        ],
        { duration: 900, delay: P + 840 },
      );
    }
  }

  function makeConfetti(cx: number, cy: number, n: number) {
    const kinds = ['square', 'dot', 'curl', 'star', 'square', 'curl'] as const;
    const out: { el: SVGSVGElement; keys: Keyframe[]; delay: number }[] = [];
    for (let i = 0; i < n; i++) {
      const k = kinds[i % kinds.length];
      const parts = svgParts(art.confetti[k]);
      const size = k === 'star' ? 18 : k === 'curl' ? 20 : k === 'dot' ? 11 : 13;
      const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      el.setAttribute('viewBox', parts.viewBox);
      el.setAttribute('width', String(size));
      el.setAttribute('height', String(size * (k === 'curl' ? 0.75 : 1)));
      el.innerHTML = parts.inner; // static asset markup
      el.style.color = COLORS[i % COLORS.length];
      confetti.append(el);
      // out to the sides (-160..-105 and -75..-20 deg), never straight up over the tag and title
      const deg = (i % 2 ? -75 : -160) + ((i * 53) % 55);
      const a = (deg * Math.PI) / 180;
      const dist = 110 + ((i * 37) % 140);
      const spin = ((i * 71) % 360) - 180;
      const x1 = cx + Math.cos(a) * dist;
      const y1 = cy + Math.sin(a) * dist;
      const x2 = x1 + (((i * 29) % 60) - 30);
      const y2 = y1 + 260 + ((i * 41) % 160);
      out.push({
        el,
        delay: (i % 4) * 30,
        keys: [
          { transform: `translate(${cx}px,${cy}px) rotate(0deg) scale(.4)`, opacity: 0 },
          { transform: `translate(${x1}px,${y1}px) rotate(${spin / 2}deg) scale(1)`, opacity: 1, offset: 0.22, easing: EIN },
          { transform: `translate(${x2}px,${y2}px) rotate(${spin}deg) scale(1)`, opacity: 0 },
        ],
      });
    }
    return out;
  }

  // ---------- gate, loading, pop (sections 3 and 6) ----------
  /** At the gate: pop now, or wait (loading state), or fail. tRef = the tap (or "Try again" tap) the 5 s / 10 s count from. */
  function gate(myAttempt: number, tRef: number, labelAfter: number, earliest: number, pending?: Promise<Present>) {
    if (myAttempt !== attempt) return;
    const load = pending ?? present.load();
    if (present.ready) {
      void load.then((p) => go(myAttempt, p, earliest));
      return;
    }
    waitWiggle();
    const since = performance.now() - tRef;
    statusLabel.textContent = dotless(T.loading);
    later(labelAfter, () => {
      if (myAttempt !== attempt) return;
      placeStatus();
      status.animate(
        [
          { opacity: 0, transform: 'translate(-50%, 8px)' },
          { opacity: 1, transform: 'translate(-50%, 0)' },
        ],
        { duration: reduce() ? 0 : 200, fill: 'both' },
      );
    });
    later(SLOW_LABEL - since, () => {
      if (myAttempt === attempt) statusLabel.textContent = dotless(T.loadingSlow);
    });
    later(TIMEOUT - since, () => {
      if (myAttempt === attempt) fail('network');
    });
    load.then(
      (p) => {
        if (myAttempt === attempt && !errLayer.classList.contains('is-on')) go(myAttempt, p, earliest);
      },
      (err: unknown) => {
        if (myAttempt === attempt) fail(err instanceof PhotoError ? err.kind : 'broken');
      },
    );
  }

  function placeStatus() {
    status.hidden = false;
    const c = stageCentre();
    status.style.top = reduce() ? `${c.y - status.offsetHeight / 2}px` : `${c.y + GIFT_H + 8 + 28}px`;
  }

  function waitWiggle() {
    if (reduce() || !stage) return;
    for (const el of stageParts(stage)) {
      el.style.transformOrigin = pivot;
      el.animate(
        [
          { transform: 'rotate(0)' },
          { transform: 'rotate(-3deg)', offset: 0.15 },
          { transform: 'rotate(3deg)', offset: 0.3 },
          { transform: 'rotate(-2deg)', offset: 0.45 },
          { transform: 'rotate(0)', offset: 0.6 },
          { transform: 'rotate(0)' },
        ],
        { duration: 1200, iterations: Infinity, easing: EIO },
      ).id = 'wait';
    }
  }

  function stopWait() {
    clearTimers();
    for (const a of status.getAnimations()) a.cancel();
    status.hidden = true;
    if (stage) for (const el of stageParts(stage)) for (const a of el.getAnimations()) if (a.id === 'wait') a.cancel();
  }

  function go(myAttempt: number, p: Present, earliest: number) {
    if (myAttempt !== attempt || !addPop) return;
    stopWait();
    buildCard(p);
    const now = performance.now() - t0;
    const P = Math.max(earliest, now);
    const before = anims.length;
    addPop(P);
    for (const a of anims.slice(before)) a.currentTime = now;
    later(P + (reduce() ? 200 : v8 ? OPEN_MS : BUSY_AFTER_POP) - now, () => {
      if (myAttempt !== attempt) return;
      cardLayer.inert = false;
      busy(false);
      opened = true;
      opts.onOpened?.();
      quietUntil = Math.max(quietUntil, performance.now() + 700);
      measureMessage();
      card?.querySelector<HTMLElement>('#reveal-title')?.focus({ preventScroll: true });
    });
  }

  // ---------- errors and "Try again" (section 7) ----------
  function errorCard(kind: ErrKind): HTMLElement {
    const c = node('section', 'card error-card');
    c.setAttribute('role', 'alertdialog');
    c.setAttribute('aria-labelledby', 'err-title');
    c.setAttribute('aria-describedby', 'err-body');
    const title = node('h1', 'card-title', kind === 'network' ? T.errNetTitle : T.errBrokenTitle);
    title.id = 'err-title';
    title.tabIndex = -1;
    const body = node('p', 'card-body', kind === 'network' ? T.errNetBody : T.errBrokenBody);
    body.id = 'err-body';
    const actions = node('div', 'reveal-actions');
    if (kind === 'network') actions.append(button('btn btn-primary', 'retry', T.errRetry), button('btn-text', 'close', T.close));
    else actions.append(button('btn btn-primary', 'close', T.close));
    c.append(title, body, actions);
    return c;
  }

  function stuckSpot(): string {
    const c = errLayer.querySelector<HTMLElement>('.error-card');
    const top = errLayer.offsetTop + (c?.offsetTop ?? 0);
    return `translate(${root.clientWidth / 2 - GIFT_W / 2}px, ${v8 ? top + 14 - GIFT_H * 1.3 : top - GIFT_H * 1.6 + 52}px) scale(1.6)`;
  }

  function fail(kind: ErrKind) {
    if (errLayer.classList.contains('is-on')) return;
    stopWait();
    busy(true);
    errLayer.replaceChildren(errorCard(kind));
    layerOn(errLayer, true);
    errLayer.inert = true;
    const ec = errLayer.querySelector<HTMLElement>('.error-card')!;
    if (reduce() || !stage) {
      ec.classList.add('no-gift');
      errLayer.classList.add('no-gift');
    } else {
      if (v8) stage.style.zIndex = '9'; // it stands on the card's edge, in front of it
      for (const a of stage.getAnimations()) a.pause();
      for (const el of stageParts(stage)) for (const a of el.getAnimations()) a.cancel();
      stuck = [
        stage.animate([{ transform: getComputedStyle(stage).transform }, { transform: stuckSpot() }], { duration: 420, easing: EO, fill: 'forwards' }),
        stage.querySelector('.stage-lid')!.animate([{ transform: 'none' }, { transform: 'translate(4px,-7px) rotate(-9deg)' }], {
          duration: 280,
          easing: SPR,
          fill: 'forwards',
        }),
      ];
    }
    const dur = reduce() ? 200 : 420;
    ec.animate(
      [
        { opacity: 0, transform: reduce() ? 'none' : 'translateY(24px)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: dur, easing: EO, fill: 'both' },
    );
    const myAttempt = attempt;
    later(dur, () => {
      if (myAttempt !== attempt) return;
      errLayer.inert = false;
      busy(false);
      ec.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
    });
  }

  function retry() {
    if (stage && v8) stage.style.zIndex = '';
    const ec = errLayer.querySelector<HTMLElement>('.error-card');
    busy(true);
    const myAttempt = ++attempt;
    const t1 = performance.now();
    t0 = t1; // the pop's timeline restarts at this tap
    ec?.animate(
      [
        { opacity: 1, transform: 'none' },
        { opacity: 0, transform: 'translateY(16px)' },
      ],
      { duration: reduce() ? 0 : 200, easing: EIN, fill: 'forwards' },
    );
    later(reduce() ? 0 : 200, () => {
      layerOn(errLayer, false);
      errLayer.classList.remove('no-gift');
    });
    if (!reduce() && stage) {
      const c = stageCentre();
      const lid = stage.querySelector<SVGElement>('.stage-lid')!;
      const back = [
        stage.animate([{ transform: getComputedStyle(stage).transform }, { transform: stageAt(c, STAGE_SCALE) }], { duration: 420, easing: EO, fill: 'forwards' }),
        lid.animate([{ transform: getComputedStyle(lid).transform }, { transform: 'none' }], { duration: 420, easing: EO, fill: 'forwards' }),
      ];
      for (const a of stuck) a.cancel();
      stuck = back;
      // the stage copy stays visible with its own transform from here on (the opening's keyframes no longer apply)
      const st = stage;
      for (const a of anims) if ((a.effect as KeyframeEffect | null)?.target === st) a.cancel();
      st.style.opacity = '1';
      addPop = (P) => pop(st, c, P);
    } else {
      addPop = (P) => {
        layerOn(cardLayer, true);
        cardLayer.inert = true;
        raysTop();
        an(rays, [{ opacity: 0 }, { opacity: v8 ? 0 : 0.45 }], { duration: 200, delay: P });
        if (card) an(card, [{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay: P });
      };
    }
    const fresh = present.reload(); // a fresh fetch, counted from this tap; the gate waits on this one
    // once the present is back on the stage: the gate again, the pill at once, 5 s / 10 s from this tap
    const wait = reduce() ? 0 : 420;
    later(wait, () => gate(myAttempt, t1, 0, wait, fresh));
  }

  // ---------- close, reopen, play again (section 5) ----------
  function closeReveal(how: 'close' | 'again' | 'race' = 'close') {
    if (R.hidden || isBusy()) return;
    const dur = reduce() ? 120 : 200;
    const fromError = errLayer.classList.contains('is-on');
    busy(true);
    for (const el of R.querySelectorAll<HTMLElement>('.reveal-layer.is-on, .error-layer.is-on, .reveal-rays, .reveal-scrim, .stage-gift, .confetti')) {
      const isLayer = el.classList.contains('card-layer');
      an(
        el,
        [
          { opacity: getComputedStyle(el).opacity, transform: isLayer ? 'none' : getComputedStyle(el).transform },
          { opacity: 0, transform: isLayer ? 'translateY(16px)' : getComputedStyle(el).transform },
        ],
        { duration: dur, easing: EIN, fill: 'forwards' },
      );
    }
    const myAttempt = ++attempt;
    later(dur, () => {
      if (myAttempt !== attempt) return;
      resetOverlay();
      R.hidden = true;
      game.setInert(false);
      disarmAgain();
      if (!reduce()) game.parts.hud.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
      if (how === 'again') {
        opened = false;
        game.restart(); // the start card comes back and takes focus
      } else if (fromError || !opened) {
        game.focusBubble(); // closed present, "Tap to open" stays
      } else {
        game.showOpened();
        if (how === 'race') raceWay?.open();
      }
    });
  }

  function reopen() {
    resetOverlay();
    if (!card) return play();
    R.hidden = false;
    game.setInert(true);
    busy(true);
    hideRoom(0);
    layerOn(cardLayer, true);
    cardLayer.inert = true;
    raysTop();
    const dur = reduce() ? 200 : 420;
    an(scrim, [{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
    an(rays, [{ opacity: 0 }, { opacity: v8 ? 0 : 0.45 }], { duration: 420 });
    an(
      card,
      [
        { opacity: 0, transform: reduce() ? 'none' : 'translateY(24px)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: dur, easing: EO },
    );
    if (!reduce()) an(card.querySelector('.card-bow'), [{ transform: 'scale(0)' }, { transform: 'scale(1)' }], { duration: 280, delay: 100, easing: SPR });
    measureMessage();
    const myAttempt = ++attempt;
    later(dur, () => {
      if (myAttempt !== attempt) return;
      cardLayer.inert = false;
      busy(false);
      measureMessage();
      card?.querySelector<HTMLElement>('#reveal-title')?.focus({ preventScroll: true });
    });
  }

  let armTimer = 0;
  let armedAt = 0;
  function disarmAgain() {
    window.clearTimeout(armTimer);
    if (!againBtn) return;
    againBtn.classList.remove('is-armed');
    againBtn.querySelector('span')!.textContent = T.again;
  }
  function armAgain() {
    if (!againBtn) return;
    if (againBtn.classList.contains('is-armed')) {
      if (performance.now() - armedAt < ARM_GUARD) return; // a double tap is one tap: the question must be read first
      window.clearTimeout(armTimer);
      closeReveal('again');
      return;
    }
    armedAt = performance.now();
    againBtn.classList.add('is-armed');
    againBtn.querySelector('span')!.textContent = T.againArmed;
    armTimer = window.setTimeout(disarmAgain, 3000);
  }

  // ---------- photo viewer (section 4.3) ----------
  function openPhoto() {
    const src = photoFrame?.querySelector('img');
    if (!src) return;
    viewerImg.src = src.src;
    viewerImg.alt = src.alt;
    viewer.hidden = false;
    cardLayer.inert = true;
    if (!reduce()) {
      viewer.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: EO });
      viewerImg.animate([{ transform: 'scale(.92)' }, { transform: 'none' }], { duration: 240, easing: EO });
    }
    viewerClose.focus({ preventScroll: true });
  }
  function closePhoto(silent = false) {
    if (viewer.hidden) return;
    viewer.hidden = true;
    viewerImg.removeAttribute('src');
    if (silent) return;
    cardLayer.inert = false;
    photoFrame?.focus({ preventScroll: true });
  }

  // ---------- input ----------
  /** Tab and Shift+Tab stay inside the active part (photo viewer, reveal card or error card). */
  function trap(e: KeyboardEvent) {
    // F14: the jigsaw dialog inside the overlay keeps Tab to itself (src/jigsaw/view.ts)
    if (R.querySelector('[data-focus-trap]')) return;
    const scope = !viewer.hidden ? viewer : R.querySelector<HTMLElement>('.card-layer.is-on:not([inert])');
    if (!scope) return e.preventDefault();
    const stops = [...scope.querySelectorAll<HTMLElement>('button, [tabindex="0"]')].filter(
      (el) => !(el as HTMLButtonElement).disabled && el.offsetParent !== null,
    );
    if (!stops.length) return e.preventDefault();
    // the focused title (tabindex -1) is not a stop: from it, Shift+Tab goes to the last stop, Tab to the first
    const i = stops.indexOf(document.activeElement as HTMLElement);
    if (e.shiftKey && i <= 0) {
      e.preventDefault();
      stops[stops.length - 1].focus();
    } else if (!e.shiftKey && (i === -1 || i === stops.length - 1)) {
      e.preventDefault();
      stops[0].focus();
    }
  }

  // V8: whoever goes on tapping while the present opens must not close it, or open the photo, by accident: such taps
  // count for nothing until 700 ms after the opening, and until the burst has paused for 500 ms
  let quietUntil = 0;
  R.addEventListener(
    'pointerdown',
    () => {
      const now = performance.now();
      if (isBusy() || now < quietUntil) quietUntil = Math.max(quietUntil, now + 500);
    },
    { capture: true, signal },
  );
  const tooSoon = () => v8 && performance.now() < quietUntil;

  R.addEventListener(
    'click',
    (e) => {
      if (isBusy()) return;
      const target = e.target as HTMLElement;
      const a = target.closest<HTMLElement>('[data-act]');
      if (!a) {
        if (target === viewer || (v8 && target === viewerImg)) return closePhoto();
        if (tooSoon()) return;
        if (target.classList.contains('card-layer') && target.classList.contains('is-on')) closeReveal();
        return;
      }
      switch (a.dataset.act) {
        case 'close':
          return closeReveal();
        case 'again':
          return armAgain();
        case 'photo':
          return tooSoon() ? undefined : openPhoto();
        case 'photo-close':
          return closePhoto();
        case 'retry':
          return retry();
      }
    },
    { signal },
  );
  document.addEventListener(
    'keydown',
    (e) => {
      if (R.hidden) return;
      if (e.key === 'Tab') return trap(e);
      if (e.key !== 'Escape' || isBusy()) return;
      if (!viewer.hidden) closePhoto();
      else closeReveal();
    },
    { signal },
  );
  window.addEventListener(
    'resize',
    () => {
      if (R.hidden || !cardLayer.classList.contains('is-on')) return;
      raysTop();
      measureMessage();
    },
    { signal },
  );

  if (v8) {
    const t = window.setTimeout(() => preloadOpening(!!opts.interlude), 1500); // after the room's own pictures
    signal.addEventListener('abort', () => window.clearTimeout(t));
  }

  return {
    open() {
      if (!R.hidden) return;
      if (opened) reopen();
      else play();
    },
    show() {
      void present.load().then(
        (p) => {
          if (signal.aborted || !R.hidden) return;
          buildCard(p);
          opened = true;
          reopen();
        },
        () => {}, // the present is there to tap
      );
    },
    reset() {
      opened = false;
      disarmAgain();
    },
    destroy() {
      attempt++; // a pending load or timer of this overlay must not act on it any more
      ac.abort();
      resetOverlay();
      window.clearTimeout(armTimer);
      R.remove();
    },
  };
}
