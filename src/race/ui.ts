// F26 (#101): the screens of the christmas race (docs/design/race.md): rules, countdown, clock, added seconds, scoreboard.
// Look, texts and motion only. What a race is, its scores and the server are the caller's.
// Names only ever go in through textContent.
import './race.css';
import watchUrl from '../../design/ui/watch.webp?url';
import starUrl from '../../design/ui/star.webp?url';
import plateUrl from '../../design/ui/count-plate.webp?url';
import { keepPictures } from '../look/ui.ts';
import { faster, ranked, resultLine, spokenTime, timeText, type BoardRow, type RaceResult } from './time.ts';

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
  rules: ['Ruim het atelier van de Kerstman zo snel mogelijk op.', `Een tip kost je ${RACE.tip} seconden, een verkeerde plek ${RACE.wrong}.`, 'Race zo vaak je wilt. Alleen je beste tijd telt.'],
  none: 'Nog niemand heeft geracet. Zet jij de eerste tijd neer?',
  best: 'Snelste tijd',
  mine: 'Jouw beste',
  fastest: 'Jouw beste, de snelste',
  start: 'Start de race',
  noRoom: 'Het atelier laadt niet. Kijk even of je internet hebt.',
  retry: 'Probeer opnieuw',
  waiting: 'Het atelier wordt klaargezet…',
  readyNow: 'Het atelier staat klaar.',
  board: 'Scorebord',
  back: 'Terug',
  again: 'Race nog eens',
  leave: 'Terug naar mijn kaart',
  yours: 'Jouw tijd',
  won: 'Jij bent de snelste!',
  added: (n: number) => `${n} seconden straftijd inbegrepen`,
  alone: 'Nog niemand anders heeft geracet.',
  unsaved: 'Je tijd is nog niet bewaard. Kijk even of je internet hebt.',
  noBoard: 'Het scorebord laadt niet. Kijk even of je internet hebt.',
  save: 'Bewaar mijn tijd',
  reload: 'Scorebord opnieuw laden',
  busy: 'Even geduld…',
  you: 'jij',
  go: 'Start!',
  runs: 'De klok loopt door.',
  on: 'Race verder',
  over: 'Begin opnieuw',
  extra: (n: number) => `${n} seconden erbij`,
};

/** Shown in the room while a time is on its way for longer than usual. */
export const WAIT_TEXT = T.busy;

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
export const raceLink = (onOpen: () => void): HTMLButtonElement => Object.assign(button('btn-text race-link', T.open, onOpen), { lang: 'nl' });

/** The same as a cream wooden button, under "Start tidying" on the start card of a later scan. */
export const raceButton = (onOpen: () => void): HTMLButtonElement => Object.assign(button('btn race-btn', T.open, onOpen), { lang: 'nl' });

// ---------- cards ----------

export interface CardHandle {
  readonly el: HTMLElement;
  remove(): void;
}

/** Open cards, the top one last. */
const stack: { layer: HTMLElement; card: HTMLElement; back: () => void }[] = [];
let held: HTMLElement[] = [];

/** Only the top card can be reached; everything else on the page waits. */
function holdPage(): void {
  for (const e of held) e.inert = false;
  const top = stack[stack.length - 1]?.layer;
  held = top ? ([...document.body.children] as HTMLElement[]).filter((e) => e !== top && !e.inert) : [];
  for (const e of held) e.inert = true;
}

// on the document: also when a tap beside the card took the focus away
function onKey(e: KeyboardEvent): void {
  const top = stack[stack.length - 1];
  if (!top) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    e.stopImmediatePropagation();
    top.back();
    return;
  }
  if (e.key !== 'Tab') return;
  const stops = [...top.card.querySelectorAll<HTMLElement>('button:not([disabled]), [tabindex="0"]')].filter((b) => b.offsetParent !== null);
  const i = stops.indexOf(document.activeElement as HTMLElement);
  const to = e.shiftKey ? (i <= 0 ? stops.length - 1 : -1) : i === -1 || i === stops.length - 1 ? 0 : -1;
  if (!stops.length || to === -1) return;
  e.preventDefault();
  stops[to].focus();
}

function openCard(cls: string, titleId: string, children: Node[], back: () => void, describedBy = ''): CardHandle {
  const layer = node('div', 'card-layer race-layer');
  layer.lang = 'nl';
  const card = node('section', cls);
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-modal', 'true');
  card.setAttribute('aria-labelledby', titleId);
  if (describedBy) card.setAttribute('aria-describedby', describedBy);
  card.tabIndex = -1;
  card.append(...children);
  layer.append(card);
  // the second tap of a double tap must not land on the next card's button, nor do the same thing twice
  let deaf = performance.now() + 350;
  layer.addEventListener(
    'click',
    (e) => {
      const t = performance.now();
      if (t < deaf) e.stopPropagation();
      else if ((e.target as Element).closest('button')) deaf = t + 500;
    },
    { capture: true },
  );
  const from = document.activeElement as HTMLElement | null;
  const entry = { layer, card, back };
  document.body.append(layer);
  if (!stack.length) document.addEventListener('keydown', onKey, { capture: true });
  stack.push(entry);
  holdPage();
  card.focus({ preventScroll: true });
  return {
    el: card,
    remove() {
      const i = stack.indexOf(entry);
      if (i === -1) return;
      stack.splice(i, 1);
      layer.remove();
      holdPage();
      if (!stack.length) document.removeEventListener('keydown', onKey, { capture: true });
      if (from?.isConnected) from.focus({ preventScroll: true });
    },
  };
}

function best(label: string, name: string | null, ms: number): HTMLElement {
  const p = node('p', 'race-best');
  p.append(node('span', 'race-best-label', label));
  if (name) p.append(node('span', 'race-best-name', name));
  p.append(node('b', '', timeText(ms)));
  return p;
}

export interface IntroOptions {
  /** The board as far as it is known; null: it did not load. A promise: the times come in when it settles. */
  rows: readonly BoardRow[] | null | Promise<readonly BoardRow[] | null>;
  /** The workshop still loads: the button waits until this settles. False: it did not load, the button tries again. */
  ready?: Promise<boolean> | null;
  onStart(): void;
  /** Try to load the workshop again: remove this card and show a new one. */
  onRetry?(): void;
  onBoard(): void;
  onBack(): void;
}

/** The rules and the best time so far. */
export function showRaceIntro({ rows, ready, onStart, onRetry, onBoard, onBack }: IntroOptions): CardHandle {
  const front = node('div', 'card-front race-front');
  front.setAttribute('aria-hidden', 'true');
  front.append(node('i', 'card-present-shade'), pic('card-present race-watch', watchUrl));
  const page = node('div', 'card-sheet');
  const title = node('h1', 'card-title', T.title);
  title.id = 'race-title';
  const list = node('ul', 'race-rules');
  for (const r of T.rules) list.append(node('li', '', r));
  page.append(title, list);
  const more = node('div', 'race-more');
  more.append(button('btn-text', T.back, onBack));
  let times: HTMLElement = node('p', 'race-note', T.busy);
  page.append(times);
  let failed = false;
  const fill = (known: readonly BoardRow[] | null) => {
    const all = known ? ranked(known) : [];
    const mine = all.find((r) => r.me);
    let next: HTMLElement;
    if (!all.length) next = node('p', 'race-note', known ? T.none : T.noBoard);
    else {
      next = node('div', 'race-bests');
      if (mine?.rank !== 1) next.append(best(T.best, all[0].name, all[0].ms));
      if (mine) next.append(best(mine.rank === 1 ? T.fastest : T.mine, null, mine.ms));
      more.append(button('btn-text', T.board, onBoard));
    }
    next.hidden = failed; // one problem at a time
    times.replaceWith(next);
    times = next;
  };
  if (rows instanceof Promise) void rows.then(fill, () => fill(null));
  else fill(rows);
  const live = node('p', 'sr-only');
  live.setAttribute('role', 'status');
  let waiting = Boolean(ready);
  const start = button('btn btn-primary', waiting ? T.waiting : T.start, () => {
    if (failed) onRetry?.();
    else if (!waiting) onStart();
  });
  if (waiting) {
    start.classList.add('is-waiting');
    start.setAttribute('aria-disabled', 'true');
    const open = (ok: boolean) => {
      waiting = false;
      failed = !ok;
      start.classList.remove('is-waiting');
      start.removeAttribute('aria-disabled');
      start.firstElementChild!.textContent = ok ? T.start : T.retry;
      live.textContent = ok ? T.readyNow : T.noRoom;
      if (ok) return;
      const note = node('div', 'race-note is-problem');
      note.append(node('p', '', T.noRoom));
      times.before(note);
      times.hidden = true;
    };
    ready?.then(open, () => open(false));
  }
  page.append(start, more, live);
  return openCard('card start-card race-card', title.id, [front, page], onBack);
}

/** The restart knob during a race: on, over again, or away. The clock goes on under it. */
export function showPause({ onOn, onAgain, onLeave }: { onOn(): void; onAgain(): void; onLeave(): void }): CardHandle {
  const page = node('div', 'race-body');
  const title = node('h1', 'card-title', T.title);
  title.id = 'race-pause-title';
  const actions = node('div', 'race-actions');
  actions.append(button('btn btn-primary', T.on, onOn), button('btn-text', T.over, onAgain), button('btn-text', T.leave, onLeave));
  page.append(title, node('p', 'race-alone', T.runs), actions);
  return openCard('card race-board no-list', title.id, [pic('race-top', watchUrl), page], onOn);
}

export interface BoardOptions {
  /** null: it did not load. After a race the own row may still hold the old best: the result goes in here. */
  rows: readonly BoardRow[] | null;
  /** After a race; left out: only the board. */
  result?: RaceResult;
  /** False: this race's time did not reach the server. */
  saved?: boolean;
  /** "Race nog eens", or "Start de race" without a result. */
  onRace(): void;
  onBack(): void;
  /** Save the time again, or load the board again. The button waits for the promise; then remove this card and show a new one. */
  onRetry?(): void | Promise<unknown>;
}

/** The scoreboard, with the own time on top after a race. */
export function showBoard({ rows, result, saved = true, onRace, onBack, onRetry }: BoardOptions): CardHandle {
  const known = rows && result ? withResult(rows, result) : rows;
  const all = known ? ranked(known) : [];
  const mine = all.find((r) => r.me);
  const head = node('div', 'race-head');
  const better = Boolean(result && (result.before === null || faster(result.ms, result.before)));
  const won = Boolean(better && all.length > 1 && mine?.rank === 1 && !mine.shared);
  const star = won || (better && all.length === 1);
  const title = node('h1', 'card-title', won ? T.won : result ? T.yours : T.board);
  title.id = 'race-board-title';
  const body = node('div', 'race-body');
  body.append(head);
  head.append(title);
  if (result) {
    const time = node('p', 'race-time');
    time.append(Object.assign(node('span', '', timeText(result.ms)), { ariaHidden: 'true' }), node('span', 'sr-only', spokenTime(result.ms)));
    head.append(time);
    if (result.added) head.append(node('p', 'race-added', T.added(result.added)));
    const line = known ? resultLine(result, known) : '';
    if (line) head.append(node('p', 'race-place', line));
  }
  const unsaved = Boolean(result && !saved);
  const retry = (cls: string, label: string) => {
    const b = button(cls, label, () => {
      const wait = onRetry?.();
      if (!wait) return;
      const text = b.firstElementChild!;
      b.disabled = true;
      text.textContent = T.busy;
      const done = () => {
        b.disabled = false;
        text.textContent = label;
      };
      wait.then(done, done);
    });
    return b;
  };
  if (!rows || unsaved) {
    const note = node('div', 'race-note is-problem');
    note.append(node('p', '', unsaved ? T.unsaved : T.noBoard));
    if (onRetry && !unsaved) note.append(retry('btn-text', T.reload));
    head.append(note);
  }
  if (all.length) {
    const list = node('ol', all.length < 3 ? 'race-list is-short' : 'race-list');
    if (all.length > 4) {
      list.tabIndex = 0;
      list.setAttribute('aria-label', T.board);
    }
    for (const r of all) {
      const li = node('li', r.me ? 'race-row is-me' : 'race-row');
      const name = node('span', 'race-name');
      name.append(Object.assign(node('bdi', '', r.name), { title: r.name, lang: '' }));
      if (r.me) name.append(node('span', 'race-you', T.you));
      li.append(node('span', `race-rank${r.rank === 1 ? ' is-first' : ''}`, String(r.rank)), name, node('span', 'race-ms', timeText(r.ms)));
      list.append(li);
    }
    body.append(list);
    if (all.length === 1 && mine) body.append(node('p', 'race-alone', T.alone));
  }
  const actions = node('div', 'race-actions');
  const leave = button('btn-text', result ? T.leave : T.back, onBack);
  // the time that is not kept yet comes first
  if (unsaved && onRetry) actions.append(retry('btn btn-primary', T.save), button('btn-text', T.again, onRace), leave);
  else actions.append(button('btn btn-primary', result ? T.again : T.start, onRace), leave);
  body.append(actions);
  head.id = 'race-board-head';
  const card = openCard(`card race-board${result ? ' has-result' : ''}${won ? ' is-won' : ''}${all.length ? '' : ' no-list'}`, title.id, [pic(`race-top${star ? ' is-star' : ''}`, star ? starUrl : watchUrl), body], onBack, result ? head.id : '');
  // A long list ends in half a row, so it shows that it goes on. It opens at the top when the own row is in sight
  // there, else around the own row, which also sticks to the list's edge (race.css). Not by the row's offsetTop: that includes the sticking.
  const list = card.el.querySelector<HTMLElement>('.race-list');
  const own = list ? [...list.children].findIndex((e) => e.classList.contains('is-me')) : -1;
  if (list && list.scrollHeight > list.clientHeight + 1) {
    const row = (list.firstElementChild as HTMLElement).offsetHeight;
    const fit = Math.max(2, Math.floor(list.clientHeight / row - 0.5));
    list.style.maxHeight = `${(fit + 0.5) * row + 2}px`;
    if (own >= fit) list.scrollTop = (own - Math.floor(fit / 2)) * row;
  }
  if (won) celebrate(card.el);
  return card;
}

/** The own row with this race in it. */
function withResult(rows: readonly BoardRow[], { ms, before, name }: RaceResult): BoardRow[] {
  const best = before === null ? ms : Math.min(ms, before);
  if (rows.some((r) => r.me)) return rows.map((r) => (r.me ? { ...r, ms: Math.min(r.ms, best) } : r));
  return name ? [...rows, { name, ms: best, me: true }] : [...rows];
}

/** First place: the star jumps up out of a handful of paper confetti. Moved by the compositor, gone after two seconds. */
function celebrate(card: HTMLElement): void {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  card.querySelector('.race-top')?.animate([{ transform: 'translateY(26px) scale(0.3) rotate(-50deg)' }, { transform: 'scale(1.18) rotate(8deg)', offset: 0.6 }, { transform: 'none' }], { duration: 620, easing: 'ease-out' });
  const box = node('div', 'race-confetti');
  box.setAttribute('aria-hidden', 'true');
  card.prepend(box);
  const colours = ['#b3202a', '#e0a83a', '#1f6349', '#fff1d6', '#8fb9d8'];
  const N = 34;
  for (let i = 0; i < N; i++) {
    const bit = node('i', i % 3 ? '' : 'is-round');
    bit.style.background = colours[i % colours.length];
    box.append(bit);
    const side = (i / (N - 1)) * 2 - 1;
    const x = side * 190 + (Math.random() - 0.5) * 50;
    const up = -60 - Math.random() * 90 * (1.2 - Math.abs(side));
    const turn = (Math.random() - 0.5) * 900;
    bit.animate(
      [
        { transform: 'translate(0, 0) scale(0.4)', opacity: 1, easing: 'cubic-bezier(0.15, 0.7, 0.4, 1)' },
        { transform: `translate(${x * 0.75}px, ${up}px) rotate(${turn * 0.4}deg)`, opacity: 1, offset: 0.35, easing: 'cubic-bezier(0.5, 0, 0.9, 0.7)' },
        { transform: `translate(${x}px, ${up + 330}px) rotate(${turn}deg)`, opacity: 0 },
      ],
      { duration: 1500 + Math.random() * 600, delay: 160, fill: 'both' },
    );
  }
  window.setTimeout(() => box.remove(), 2400);
}

// ---------- countdown ----------

/**
 * 3, 2, 1 over the room, which cannot be reached meanwhile. Resolves true when the clock starts; "Start!" then leaves on
 * its own and lets every touch through. Resolves false when `signal` aborts it.
 */
export function countdown(root: HTMLElement, signal?: AbortSignal): Promise<boolean> {
  if (signal?.aborted) return Promise.resolve(false);
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const layer = node('div', 'race-count');
  layer.lang = 'nl';
  const plate = node('div', 'race-count-plate');
  const num = node('span', '');
  num.setAttribute('aria-hidden', 'true');
  const live = node('p', 'sr-only');
  live.setAttribute('role', 'status');
  plate.append(num);
  layer.append(node('i', 'race-count-veil'), plate, live);
  const waiting = ([...root.children] as HTMLElement[]).filter((e) => !e.inert);
  for (const e of waiting) e.inert = true;
  const release = () => {
    for (const e of waiting) e.inert = false;
  };
  root.append(layer);
  const pop = () => {
    if (reduce) return;
    num.animate([{ transform: 'scale(1.5)', opacity: 0 }, { transform: 'scale(0.94)', opacity: 1, offset: 0.3 }, { transform: 'none', opacity: 1, offset: 0.45 }, { transform: 'none', opacity: 1 }], { duration: RACE.count, easing: 'ease-out' });
  };
  return new Promise((resolve) => {
    let timer = 0;
    const stop = () => {
      window.clearTimeout(timer);
      layer.remove();
      release();
      resolve(false);
    };
    signal?.addEventListener('abort', stop, { once: true });
    const step = (n: number) => {
      num.textContent = n ? String(n) : T.go;
      // a status is read when its text changes, not when it arrives with text in it
      window.setTimeout(() => (live.textContent = num.textContent), 30);
      if (n) {
        pop();
        timer = window.setTimeout(() => step(n - 1), RACE.count);
        return;
      }
      layer.classList.add('is-go');
      release();
      resolve(true);
      timer = window.setTimeout(() => {
        layer.remove();
        signal?.removeEventListener('abort', stop);
      }, 820);
    };
    step(3);
  });
}

// ---------- clock ----------

const ROLL = 160;
/** The figures hold at 99:59; the time itself goes on. */
const LAST = 5_999_000;
/** Every figure is a strip of digits that the compositor moves: a running clock paints nothing, also during a drag. */
const WHEELS = [
  { digits: 10, unit: 600_000, cls: 'is-tens' },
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
  /** Seconds for a tip or a wrong spot. They count at once; the clock shows them when the slip, from `from` (a touch's clientX and clientY), lands. */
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
  const slips = new Set<() => void>();
  const clear = () => {
    for (const drop of slips) drop();
    slips.clear();
    landing = 0;
  };
  const bump = () => el.closest('.counter-group')?.animate([{ transform: 'none' }, { transform: 'scale(1.09)', offset: 0.35 }, { transform: 'none' }], { duration: 320, easing: 'ease-out' });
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
      if (!running || t >= LAST) a.pause();
      // stopped: the figure stands still between two rolls
      a.currentTime = Math.min(LAST, running ? t : Math.floor(t / 1000) * 1000);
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
      clear();
      began = Date.now();
      final = null;
      added = 0;
      turn(true);
      bump();
    },
    add(seconds, root, from) {
      if (began === null || final !== null) return;
      added += seconds;
      landing += seconds;
      const drop = flyAdded(root, seconds, from, el, () => {
        slips.delete(drop);
        landing -= seconds;
        turn(true);
        bump();
      });
      slips.add(drop);
    },
    stop() {
      if (final !== null) return final;
      final = now();
      clear();
      turn(false);
      return final;
    },
    now,
    get added() {
      return added;
    },
    reset() {
      clear();
      began = final = null;
      added = 0;
      turn(false);
    },
    destroy() {
      clear();
      began = null;
      document.removeEventListener('visibilitychange', resync);
      window.clearTimeout(long);
      for (const a of wheels) a.cancel();
      el.remove();
    },
  };
}

/**
 * "+5" or "+10" where it happens: at the drop, or at the bulb. A paper slip that jumps up and flies into the clock.
 * `at`: the finger, or the middle of the bulb. Returns what takes the slip away before it lands.
 */
function flyAdded(root: HTMLElement, seconds: number, at: Point, clock: HTMLElement, land: () => void): () => void {
  const box = root.getBoundingClientRect();
  const c = clock.getBoundingClientRect();
  const to = { x: c.x + c.width / 2 - box.x, y: c.y + c.height / 2 - box.y };
  const slip = node('div', 'race-added-slip');
  slip.lang = 'nl';
  slip.setAttribute('role', 'status');
  const seen = node('span', '', `+${seconds}`);
  seen.setAttribute('aria-hidden', 'true');
  seen.append(node('small', '', ' sec'));
  const said = node('span', 'sr-only');
  slip.append(seen, said);
  window.setTimeout(() => (said.textContent = T.extra(seconds)), 30);
  root.append(slip);
  const half = slip.offsetWidth / 2;
  const x = Math.min(Math.max(at.x - box.x, half + 8), root.clientWidth - half - 8);
  // clear of the finger; near the top (the bulb) on the spot itself, so the tip below it stays in sight
  const above = at.y - box.y - 64;
  const y = above > 96 ? above : at.y - box.y;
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
  const timer = window.setTimeout(land, reduce ? 0 : 980);
  a.onfinish = () => slip.remove();
  return () => {
    window.clearTimeout(timer);
    a.cancel();
    slip.remove();
  };
}
