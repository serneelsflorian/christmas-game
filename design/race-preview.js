// The page behind race-preview.html: src/race/ui.ts over the real demo room. Not part of the build.
import '../src/main.ts';
import { showStartCard } from '../src/cards.ts';
import { createReveal } from '../src/reveal.ts';
import { sceneFor, renderedSceneFor } from '../src/scenes.ts';
import { countdown, createClock, raceButton, raceLink, showBoard, showPause, showRaceIntro, RACE } from '../src/race/ui.ts';

const q = new URLSearchParams(location.search);
const screen = q.get('screen') ?? 'intro';
const N = Number(q.get('n') ?? 7);
const NAMES = ['Sofie', 'Jan-Willem', 'Lotte', 'Bram', 'Oma Rita', 'Alexandra-Charlotte Vandenbroeckhoven', 'Tijs', 'Noor', 'Pieter', 'Emma', 'Wout', 'Ines & Karel', 'Fien', 'Mats', 'Louise', 'Arthur', 'Mila', 'Senne', 'Jules', 'Elena', 'Kobe', 'Roos', 'Thibault', 'Amber', 'Nand', 'Juna', 'Warre', 'Lien', 'Stan', 'Zita'];
const others = (n) => NAMES.slice(0, n).map((name, i) => ({ name, ms: 98_200 + i * 5_300 + (i % 3) * 700 }));
const me = (ms) => ({ name: 'Anna', ms, me: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (s) => { let e; while (!(e = document.querySelector(s))) await wait(50); return e; };
const root = document.getElementById('app');
const nop = () => {};
const start = await until('.start-layer .btn-primary:not(.is-waiting)');
if (screen !== 'start') { start.click(); await wait(400); } else document.querySelector('.start-layer').remove();
const pill = root.querySelector('.counter-group');
const clock = createClock();
if (!['start', 'reveal'].includes(screen)) {
  document.querySelector('.coach')?.remove(); document.querySelector('.g-demo')?.remove();
  pill.classList.add('is-race');
  pill.querySelector('.counter-row').prepend(clock.el);
}
const mid = (e) => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
const add = (s, at) => clock.add(s, root, at);
const intro = (rows, ready) => { const c = showRaceIntro({ rows, ready, onStart: () => { c.remove(); void run(); }, onBoard: () => { const b = showBoard({ rows, onRace: () => { b.remove(); c.remove(); void run(); }, onBack: () => b.remove() }); }, onBack: () => c.remove() }); };
async function run() { clock.reset(); await countdown(root); clock.start(); }
const board = (rows, result, extra = {}) => showBoard({ rows, result, onRace: nop, onBack: nop, ...extra });
const done = (ms) => { clock.start(); clock.stop(); pill.classList.add('is-done'); pill.querySelector('.counter').classList.add('is-done'); return ms; };
window.race = { clock, add, run, mid, pill };
const S = {
  intro: () => intro([...others(N), me(121_400)]),
  best: () => intro([...others(N), me(91_400)]),
  first: () => intro([]),
  pause: () => showPause({ onOn: nop, onAgain: nop, onLeave: nop }),
  offline: () => intro(null),
  noroom: () => intro(others(N), Promise.resolve(false)),
  loading: () => intro(others(N), new Promise(nop)),
  count: run,
  play: () => clock.start(),
  long: () => { const n = Date.now; Date.now = () => n() - 754_000; clock.start(); Date.now = n; document.dispatchEvent(new Event('visibilitychange')); },
  tip: async () => { clock.start(); await wait(600); add(RACE.tip, { x: mid(pill.querySelector('.help-chip')).x, y: 60 }); },
  wrong: async () => { clock.start(); await wait(600); add(RACE.wrong, { x: 120, y: 520 }); },
  finish: () => board([...others(N), me(112_300)], { ms: 112_300, added: 15, before: null }),
  won: () => board([...others(N), me(91_400)], { ms: 91_400, added: 0, before: 103_000 }),
  tie: () => board([...others(N), me(others(3)[2].ms)], { ms: others(3)[2].ms, added: 5, before: 150_000 }),
  worse: () => board([...others(N), me(112_300)], { ms: 131_000, added: 25, before: 112_300 }),
  unsaved: () => board(null, { ms: 112_300, added: 10, before: null }, { saved: false, onRetry: nop }),
  unsavedrows: () => board([...others(N), me(150_000)], { ms: 112_300, added: 25, before: 150_000 }, { saved: false, onRetry: () => wait(1500) }),
  noboard: () => board(null, { ms: 112_300, added: 0, before: null }, { onRetry: nop }),
  last: () => board([...others(N), me(300_000)], { ms: 300_000, added: 45, before: null }),
  middle: () => board([...others(N), me(others(N)[N >> 1].ms + 10)], { ms: others(N)[N >> 1].ms + 10, added: 45, before: null }),
  alone: () => board([me(112_300)], { ms: 112_300, added: 0, before: null }),
  board: () => board([...others(N), me(112_300)]),
  start: () => showStartCard({ name: 'Anna', scene: 'living-room', difficulty: 'normal' }, renderedSceneFor('living-room') ?? sceneFor('living-room'), null, 180, nop, { race: Promise.resolve({ button: raceButton, open: nop }) }),
  reveal: async () => {
    const c = Object.assign(document.createElement('canvas'), { width: 1200, height: 800 }); const g = c.getContext('2d');
    g.fillStyle = '#9cc3d6'; g.fillRect(0, 0, 1200, 800); g.fillStyle = '#7d9a6b'; g.beginPath(); g.ellipse(400, 800, 700, 300, 0, 0, 7); g.fill();
    const img = new Image(); img.src = c.toDataURL(); await img.decode();
    const text = { tag: 'Voor\u00A0Anna', message: q.get('msg') ?? 'Een dag naar de sauna, met ons twee!', from: 'Florian' };
    const full = { ...text, photo: { img, width: 1200, height: 800 } };
    const box = root.querySelector('.hud');
    createReveal(root, { parts: { hud: box, bubble: box, present: box, tag: box }, presentBox: () => ({ x: 160, y: 500, width: 72, height: 64 }), setInert: nop, showOpened: nop, focusBubble: nop, restart: nop },
      { text, ready: true, load: async () => full, reload: async () => full, dispose: nop }, { race: () => ({ button: raceLink, open: () => intro(others(N)) }) }).open();
  },
};
await S[screen]();
document.documentElement.dataset.shown = '1';
