// F26 (#101): the screens of the christmas race (docs/design/race.md): rules, countdown, clock, added seconds, scoreboard.
// Look, texts and motion only. What a race is, its scores and the server are the caller's.
// Names only ever go in through textContent.
import './race.css';
import watchUrl from '../../design/ui/watch.webp?url';
import starUrl from '../../design/ui/star.webp?url';
import plateUrl from '../../design/ui/count-plate.webp?url';
import { keepPictures } from '../look/ui.ts';
import { ranked, resultLine, spokenTime, timeText, type BoardRow, type RaceResult } from './time.ts';

export const RACE = {
  /** Seconds added. */
  tip: 10,
  wrong: 5,
  /** Milliseconds per number of the countdown. */
  count: 800,
};

const T = {
  open: 'Daag de anderen uit',
  title: 'De kerstrace',
  rules: ['Iedereen ruimt hetzelfde atelier op.', `Een tip kost je ${RACE.tip} seconden, een verkeerde plek ${RACE.wrong}.`, 'Race zo vaak je wilt. Alleen je beste tijd telt.'],
  none: 'Nog niemand heeft geracet. Zet jij de eerste tijd neer?',
  best: 'Snelste tijd',
  mine: 'Jouw beste',
  fastest: 'Jouw beste, de snelste',
  start: 'Start de race',
  waiting: 'Het atelier wordt klaargezet…',
  board: 'Scorebord',
  back: 'Terug',
  again: 'Race nog eens',
  leave: 'Terug naar mijn kaart',
  yours: 'Jouw tijd',
  added: (n: number) => `Waarvan ${n} seconden voor tips en verkeerde plekken`,
  alone: 'Nog niemand anders heeft geracet.',
  unsaved: 'Je tijd is nog niet bewaard. Kijk even of je internet hebt.',
  noBoard: 'Het scorebord laadt niet. Kijk even of je internet hebt.',
  retry: 'Probeer opnieuw',
  you: 'jij',
  go: 'Start!',
  extra: (n: number) => `${n} seconden erbij`,
};

/** The race's pictures, fetched with the present's card or the start card, before anyone taps. */
export const keepRacePictures = (): void => keepPictures([watchUrl, plateUrl, starUrl]);

function node<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function pic(cls: string, src: string): HTMLImageElement {
  const i = node('img', cls);
  i.alt = '';
  i.src = src;
  i.draggable = false;
  return i;
}

function button(cls: string, label: string, onClick: () => void): HTMLButtonElement {
  const b = node('button', cls);
  b.type = 'button';
  b.append(node('span', '', label));
  b.addEventListener('click', onClick);
  return b;
}

/** "Daag de anderen uit": a quiet line with the watch, on the present's card under "Back to the room". */
export const raceLink = (onOpen: () => void): HTMLButtonElement => button('btn-text race-link', T.open, onOpen);

/** The same as a cream wooden button, under "Start tidying" on the start card of a later scan. */
export const raceButton = (onOpen: () => void): HTMLButtonElement => button('btn race-btn', T.open, onOpen);

// ---------- cards ----------

export interface CardHandle {
  readonly el: HTMLElement;
  remove(): void;
}

function openCard(cls: string, titleId: string, children: Node[]): CardHandle {
  const layer = node('div', 'card-layer race-layer');
  const card = node('section', `card ${cls}`);
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-modal', 'true');
  card.setAttribute('aria-labelledby', titleId);
  card.tabIndex = -1;
  card.append(...children);
  layer.append(card);
  document.body.append(layer);
  // Tab stays on the card
  layer.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    const stops = [...card.querySelectorAll<HTMLElement>('button, [tabindex="0"]')].filter((b) => b.offsetParent !== null);
    const i = stops.indexOf(document.activeElement as HTMLElement);
    const to = e.shiftKey ? (i <= 0 ? stops.length - 1 : -1) : i === -1 || i === stops.length - 1 ? 0 : -1;
    if (!stops.length || to === -1) return;
    e.preventDefault();
    stops[to].focus();
  });
  card.focus({ preventScroll: true });
  return { el: card, remove: () => layer.remove() };
}

function best(label: string, name: string | null, ms: number): HTMLElement {
  const p = node('p', 'race-best');
  p.append(node('span', 'race-best-label', label));
  if (name) p.append(node('span', 'race-best-name', name));
  p.append(node('b', '', timeText(ms)));
  return p;
}

export interface IntroOptions {
  /** The board as far as it is known; null: it did not load. */
  rows: readonly BoardRow[] | null;
  /** The workshop still loads: the button waits for this. */
  ready?: Promise<unknown> | null;
  onStart(): void;
  onBoard(): void;
  onBack(): void;
}

/** The rules and the best time so far. */
export function showRaceIntro({ rows, ready, onStart, onBoard, onBack }: IntroOptions): CardHandle {
  const front = node('div', 'card-front race-front');
  front.setAttribute('aria-hidden', 'true');
  front.append(node('i', 'card-present-shade'), pic('card-present race-watch', watchUrl));
  const page = node('div', 'card-sheet');
  const title = node('h1', 'card-title', T.title);
  title.id = 'race-title';
  const list = node('ul', 'race-rules');
  for (const r of T.rules) list.append(node('li', '', r));
  page.append(title, list);
  const all = rows ? ranked(rows) : [];
  const mine = all.find((r) => r.me);
  if (!rows) page.append(node('p', 'race-note', T.noBoard));
  else if (!all.length) page.append(node('p', 'race-note', T.none));
  else {
    const box = node('div', 'race-bests');
    if (mine?.rank !== 1) box.append(best(T.best, all[0].name, all[0].ms));
    if (mine) box.append(best(mine.rank === 1 ? T.fastest : T.mine, null, mine.ms));
    page.append(box);
  }
  let waiting = Boolean(ready);
  const start = button('btn btn-primary', waiting ? T.waiting : T.start, () => {
    if (!waiting) onStart();
  });
  if (waiting) {
    start.classList.add('is-waiting');
    start.setAttribute('aria-disabled', 'true');
    void ready?.then(() => {
      waiting = false;
      start.classList.remove('is-waiting');
      start.removeAttribute('aria-disabled');
      start.firstElementChild!.textContent = T.start;
    });
  }
  const more = node('div', 'race-more');
  more.append(button('btn-text', T.back, onBack));
  if (all.length) more.append(button('btn-text', T.board, onBoard));
  page.append(start, more);
  return openCard('start-card race-card', title.id, [front, page]);
}

export interface BoardOptions {
  rows: readonly BoardRow[] | null;
  /** After a race; left out: only the board. */
  result?: RaceResult;
  /** False: this race's time did not reach the server. */
  saved?: boolean;
  /** "Race nog eens", or "Start de race" without a result. */
  onRace(): void;
  onBack(): void;
  onRetry?(): void;
}

/** The scoreboard, with the own time on top after a race. */
export function showBoard({ rows, result, saved = true, onRace, onBack, onRetry }: BoardOptions): CardHandle {
  const all = rows ? ranked(rows) : [];
  const mine = all.find((r) => r.me);
  const head = node('div', 'race-head');
  const out: Node[] = [];
  const title = node('h1', 'card-title', result ? T.yours : T.board);
  title.id = 'race-board-title';
  const won = Boolean(result && mine?.rank === 1 && saved && rows && (result.before === null || result.ms < result.before));
  out.push(pic(`race-top${won ? ' is-star' : ''}`, won ? starUrl : watchUrl), head);
  head.append(title);
  if (result) {
    const time = node('p', 'race-time');
    time.append(Object.assign(node('span', '', timeText(result.ms)), { ariaHidden: 'true' }), node('span', 'sr-only', spokenTime(result.ms)));
    head.append(time);
    const line = rows ? resultLine(result, rows) : '';
    if (line) head.append(node('p', 'race-place', line));
    if (result.added) head.append(node('p', 'race-added', T.added(result.added)));
  }
  if (!rows || !saved) {
    const note = node('div', 'race-note is-problem');
    note.setAttribute('role', 'status');
    note.append(node('p', '', saved ? T.noBoard : T.unsaved));
    if (onRetry) note.append(button('btn-text', T.retry, onRetry));
    head.append(note);
  }
  if (all.length) {
    const list = node('ol', 'race-list');
    if (all.length > 4) {
      list.tabIndex = 0;
      list.setAttribute('aria-label', T.board);
    }
    for (const r of all) {
      const li = node('li', r.me ? 'race-row is-me' : 'race-row');
      const name = node('span', 'race-name');
      name.append(Object.assign(node('bdi', '', r.name), { title: r.name }));
      if (r.me) name.append(node('span', 'race-you', T.you));
      li.append(node('span', `race-rank${r.rank === 1 ? ' is-first' : ''}`, String(r.rank)), name, node('span', 'race-ms', timeText(r.ms)));
      list.append(li);
    }
    out.push(list);
    if (all.length === 1 && mine) out.push(node('p', 'race-alone', T.alone));
  }
  const actions = node('div', 'race-actions');
  actions.append(button('btn btn-primary', result ? T.again : T.start, onRace), button('btn-text', result ? T.leave : T.back, onBack));
  out.push(actions);
  const card = openCard('race-board', title.id, out);
  // the own row in the middle of a long list; it also sticks to the list's edge (race.css)
  const list = card.el.querySelector<HTMLElement>('.race-list');
  const me = list?.querySelector<HTMLElement>('.is-me');
  if (list && me) list.scrollTop = me.offsetTop - (list.clientHeight - me.offsetHeight) / 2;
  return card;
}

// ---------- countdown ----------

/** 3, 2, 1 over the room. Resolves when the clock starts; "Start!" then leaves on its own and lets every touch through. */
export function countdown(root: HTMLElement, signal?: AbortSignal): Promise<void> {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const layer = node('div', 'race-count');
  const plate = node('div', 'race-count-plate');
  const num = node('span', '', '3');
  const live = node('p', 'sr-only');
  live.setAttribute('role', 'status');
  plate.append(num);
  layer.append(plate, live);
  root.append(layer);
  signal?.addEventListener('abort', () => layer.remove());
  const pop = () => {
    if (reduce) return;
    num.animate([{ transform: 'scale(1.5)', opacity: 0 }, { transform: 'scale(0.94)', opacity: 1, offset: 0.3 }, { transform: 'none', opacity: 1, offset: 0.45 }, { transform: 'none', opacity: 1 }], { duration: RACE.count, easing: 'ease-out' });
  };
  return new Promise((resolve) => {
    const step = (n: number) => {
      if (signal?.aborted) return;
      num.textContent = n ? String(n) : T.go;
      if (n) {
        live.textContent = String(n);
        pop();
        window.setTimeout(() => step(n - 1), RACE.count);
        return;
      }
      live.textContent = T.go;
      layer.classList.add('is-go');
      resolve();
      window.setTimeout(() => layer.remove(), 520);
    };
    step(3);
  });
}

// ---------- clock ----------

const ROLL = 160;
/** Every figure is a strip of digits that the compositor moves: a running clock paints nothing, also during a drag. */
const WHEELS = [
  { digits: 6, unit: 600_000, cls: 'is-tens' },
  { digits: 10, unit: 60_000, cls: '' },
  { digits: 6, unit: 10_000, cls: '' },
  { digits: 10, unit: 1000, cls: '' },
];

interface Point {
  x: number;
  y: number;
}

export interface RaceClock {
  readonly el: HTMLElement;
  /** From the end of the countdown. */
  start(): void;
  /** Seconds for a tip or a wrong spot. They count at once; the clock shows them when the slip, from `from` (page coordinates), lands. */
  add(seconds: number, root: HTMLElement, from: Point): void;
  /** Stops, and shows the final time. */
  stop(): number;
  /** Milliseconds so far, added seconds included. */
  now(): number;
  readonly added: number;
  /** Back to 0:00. */
  reset(): void;
  destroy(): void;
}

/** The clock in the plate, in the present's place: put `el` first in `.counter-row` and `is-race` on `.counter-group`. */
export function createClock(): RaceClock {
  const el = node('span', 'race-clock');
  el.setAttribute('aria-hidden', 'true');
  let began: number | null = null;
  let final: number | null = null;
  let added = 0;
  let wheels: Animation[] = [];
  let long = 0;
  let landing = 0; // seconds that count already while their slip is still flying
  const strips = WHEELS.map(({ digits, cls }, i) => {
    if (i === 2) el.append(node('span', 'race-colon', ':'));
    const cell = node('span', `race-digit ${cls}`);
    const strip = node('span', 'race-strip');
    for (let d = 0; d <= digits; d++) strip.append(node('span', '', String(d % digits)));
    cell.append(strip);
    el.append(cell);
    return strip;
  });
  // Date.now, not performance.now: that one stands still on a sleeping iPhone, and the race goes on
  const now = () => final ?? (began === null ? 0 : Math.max(0, Date.now() - began) + added * 1000);

  function turn(running: boolean) {
    window.clearTimeout(long);
    for (const a of wheels) a.cancel();
    const roll = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : ROLL;
    const t = running ? now() - landing * 1000 : now();
    if (running && t < 600_000) long = window.setTimeout(() => el.classList.add('is-long'), 600_000 - t);
    el.classList.toggle('is-long', t >= 600_000);
    wheels = strips.map((strip, i) => {
      const { digits, unit } = WHEELS[i];
      const at = (d: number) => `translateY(${(-d * 100) / (digits + 1)}%)`;
      const total = digits * unit;
      const keys: Keyframe[] = [];
      for (let d = 0; d < digits; d++) keys.push({ transform: at(d), offset: d / digits }, { transform: at(d), offset: (d + 1) / digits - roll / total });
      keys.push({ transform: at(digits), offset: 1 });
      const a = strip.animate(keys, { duration: total, iterations: Infinity });
      if (!running) a.pause();
      // stopped: the figure stands still between two rolls
      a.currentTime = running ? t : Math.floor(t / 1000) * 1000;
      return a;
    });
  }
  const resync = () => {
    if (document.visibilityState === 'visible' && began !== null && final === null) turn(true);
  };
  document.addEventListener('visibilitychange', resync);
  turn(false);
  return {
    el,
    start() {
      began = Date.now();
      final = null;
      added = 0;
      landing = 0;
      turn(true);
    },
    add(seconds, root, from) {
      if (began === null || final !== null) return;
      added += seconds;
      landing += seconds;
      flyAdded(root, seconds, from, el, () => {
        landing = Math.max(0, landing - seconds);
        if (began === null || final !== null) return;
        turn(true);
        el.closest('.counter-group')?.animate([{ transform: 'none' }, { transform: 'scale(1.09)', offset: 0.35 }, { transform: 'none' }], { duration: 320, easing: 'ease-out' });
      });
    },
    stop() {
      final = now();
      turn(false);
      return final;
    },
    now,
    get added() {
      return added;
    },
    reset() {
      began = final = null;
      added = landing = 0;
      turn(false);
    },
    destroy() {
      document.removeEventListener('visibilitychange', resync);
      window.clearTimeout(long);
      for (const a of wheels) a.cancel();
      el.remove();
    },
  };
}

/**
 * "+5" or "+10" where it happens: at the drop, or at the bulb. A paper slip that jumps up and flies into the clock.
 * `at` and `to` are in CSS px of `root`: the finger or the bulb's lower edge, and the middle of the clock.
 */
function flyAdded(root: HTMLElement, seconds: number, at: Point, clock: HTMLElement, land: () => void): void {
  const box = root.getBoundingClientRect();
  const c = clock.getBoundingClientRect();
  const to = { x: c.x + c.width / 2 - box.x, y: c.y + c.height / 2 - box.y };
  const slip = node('div', 'race-added-slip');
  slip.setAttribute('role', 'status');
  slip.append(Object.assign(node('span', '', `+${seconds}`), { ariaHidden: 'true' }), node('span', 'sr-only', T.extra(seconds)));
  root.append(slip);
  const half = slip.offsetWidth / 2;
  const x = Math.min(Math.max(at.x - box.x, half + 8), root.clientWidth - half - 8);
  // clear of the finger; near the top it goes below
  const above = at.y - box.y - 64;
  const y = above > 96 ? above : above + 108;
  const pos = (px: number, py: number, s: number) => `translate(${px}px, ${py}px) translate(-50%, -50%) scale(${s})`;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const a = slip.animate(
    reduce
      ? [{ transform: pos(x, y, 1), opacity: 1 }, { transform: pos(x, y, 1), opacity: 1, offset: 0.85 }, { transform: pos(x, y, 1), opacity: 0 }]
      : [
          { transform: pos(x, y + 14, 0.5), opacity: 0, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' },
          { transform: pos(x, y, 1), opacity: 1, offset: 0.2 },
          { transform: pos(x, y, 1), opacity: 1, offset: 0.62, easing: 'cubic-bezier(0.55, 0, 0.75, 0.6)' },
          { transform: pos(to.x, to.y, 0.45), opacity: 0.9 },
        ],
    { duration: 1000, fill: 'both' },
  );
  window.setTimeout(land, reduce ? 0 : 980);
  a.onfinish = () => slip.remove();
}
