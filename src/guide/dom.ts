// F18: the guide's DOM pieces shared by the room (src/game.ts) and the jigsaw (src/jigsaw/view.ts):
// the help chip in the counter pill, the help bubble, the coach panel and the placement rule applied to
// a panel or a top toast (docs/design/guide.md 2.1, 2.5, 2.6, 2.8). Styles: the F18 block of src/style.css.
import { GUIDE, GUIDE_TEXT } from './config.ts';
import { placeInSlot, placeInSlots, type Rect, type SlotResult } from './geometry.ts';

export interface GuideIcons {
  hint: string;
  hintLit: string;
  how: string;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

/** V8: in the new UI a slip or toast of one sentence has no full stop. */
export function slip(text: string): string {
  return document.documentElement.dataset.ui === 'new' && !/[.!?\u2026] /.test(text) ? text.replace(/\.$/, '') : text;
}

/** V8: a slip of two lines is as wide as its longest line, not as its widest allowed size. */
export function shrinkToText(e: HTMLElement): void {
  e.style.width = '';
  const r = document.createRange();
  r.selectNodeContents(e);
  const w = r.getBoundingClientRect().width;
  const cs = getComputedStyle(e);
  const side = ['paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth'] as const;
  if (w) e.style.width = `${Math.ceil(w + 1 + side.reduce((n, k) => n + parseFloat(cs[k]), 0))}px`;
}

/** Wraps the counter in one cream pill with the help chip on its right end (2.1). */
export function counterGroup(counter: HTMLElement, icons: GuideIcons): { group: HTMLElement; chip: HTMLButtonElement } {
  const group = el('div', 'counter-group');
  const chip = el('button', 'help-chip');
  chip.type = 'button';
  chip.setAttribute('aria-label', GUIDE_TEXT.helpAria);
  chip.setAttribute('aria-haspopup', 'dialog');
  chip.setAttribute('aria-expanded', 'false');
  const off = el('span', 'ic-off');
  off.innerHTML = icons.hint; // static asset markup
  const lit = el('span', 'ic-lit');
  lit.innerHTML = icons.hintLit;
  chip.append(off, lit);
  counter.replaceWith(group);
  group.append(counter, chip);
  return { group, chip };
}

export interface Bubble {
  el: HTMLElement;
  tipBtn: HTMLButtonElement;
  howBtn: HTMLButtonElement;
  setTitle(text: string): void;
}

/** The help bubble (2.5): the count of what is left, "Give me a tip" and "How to play". */
export function buildBubble(icons: GuideIcons): Bubble {
  const p = el('div', 'guide-panel help-bubble');
  p.setAttribute('role', 'dialog');
  p.setAttribute('aria-label', GUIDE_TEXT.helpDialog);
  const title = el('p', 'help-title');
  title.id = `help-title-${Math.random().toString(36).slice(2, 8)}`;
  p.setAttribute('aria-describedby', title.id);
  const actions = el('div', 'help-actions');
  const tipBtn = el('button', 'guide-btn is-main');
  tipBtn.type = 'button';
  tipBtn.innerHTML = icons.hintLit;
  tipBtn.append(GUIDE_TEXT.btnTip);
  const howBtn = el('button', 'guide-btn');
  howBtn.type = 'button';
  howBtn.innerHTML = icons.how;
  howBtn.append(GUIDE_TEXT.btnHow);
  actions.append(tipBtn, howBtn);
  p.append(title, actions);
  return { el: p, tipBtn, howBtn, setTitle: (t) => (title.textContent = t) };
}

/** The coach panel (2.6): tap-through rows of an icon tile and a short text; the last row is the bulb's. */
export function buildCoach(rows: { icon: string; text: string; help?: boolean }[], extra = ''): HTMLElement {
  const p = el('div', `guide-panel coach${extra ? ` ${extra}` : ''}`);
  p.setAttribute('role', 'note');
  const list = el('ul', 'coach-list');
  for (const r of rows) {
    const li = el('li', `coach-row${r.help ? ' is-help' : ''}`);
    const ic = el('span', 'coach-ic');
    ic.innerHTML = r.icon; // static asset markup
    li.append(ic, el('span', '', r.text));
    list.append(li);
  }
  p.append(list);
  return p;
}

/** Text of a panel for the polite status region (the toast), announced once. */
export const panelText = (p: HTMLElement) => [...p.querySelectorAll('.coach-row span:last-child, .help-title')].map((e) => e.textContent).join(' ');

export interface SlotFrame {
  /** Safe-area top and bottom (CSS px) and the host's height. */
  safeTop: number;
  safeBottom: number;
  height: number;
  width: number;
}

const slotOf = (f: SlotFrame, kind: 'panel' | 'toast') => ({
  top0: f.safeTop + 60 + (kind === 'panel' ? GUIDE.panelGap : GUIDE.toastGap),
  maxBottom: f.height - f.safeBottom - GUIDE.placeBottomGap,
  centreX: f.width / 2,
});

/** Where placeBySlot would put a panel, without moving it: for many tries, its size is read once. */
export function trySlot(e: HTMLElement, f: SlotFrame, boxes: readonly Rect[]): (clear: readonly Rect[]) => SlotResult & { rect: Rect } {
  const slot = { ...slotOf(f, 'panel'), width: e.offsetWidth, height: e.offsetHeight, boxes };
  const left = slot.centreX - slot.width / 2;
  return (clear) => {
    const r = placeInSlot({ ...slot, clear });
    return { ...r, rect: { left, top: r.y, right: left + slot.width, bottom: r.y + slot.height } };
  };
}

/**
 * Places a panel or a toast by the rule of 2.8 (top slot first, then lower in 4 px steps) and returns the
 * result. A panel in the top slot points its tail at the chip; lower it has none (.is-free).
 */
export function placeBySlot(
  e: HTMLElement,
  f: SlotFrame,
  boxes: readonly Rect[],
  kind: 'panel' | 'toast',
  chip?: HTMLElement | null,
  /** The panel has a compact form (.is-compact, the help bubble): a second size candidate, used only when the full one fits nowhere. */
  compact = false,
  /** V8: what must stay wholly in view (the coach's example). */
  clear: readonly Rect[] = [],
): SlotResult {
  const slot = { ...slotOf(f, kind), boxes, clear };
  let r: SlotResult;
  if (compact) {
    e.classList.remove('is-compact');
    const full = { width: e.offsetWidth, height: e.offsetHeight };
    e.classList.add('is-compact');
    const small = { width: e.offsetWidth, height: e.offsetHeight };
    const pick = placeInSlots(slot, [full, small]);
    e.classList.toggle('is-compact', pick.size === 1);
    r = pick;
  } else r = placeInSlot({ ...slot, width: e.offsetWidth, height: e.offsetHeight });
  e.style.top = `${r.y}px`;
  if (kind === 'panel') {
    e.classList.toggle('is-free', r.free);
    if (chip) {
      const host = e.offsetParent?.getBoundingClientRect();
      const c = chip.getBoundingClientRect();
      const left = f.width / 2 - e.offsetWidth / 2;
      e.style.setProperty('--tail-x', `${Math.round(c.left - (host?.left ?? 0) + c.width / 2 - left)}px`);
    }
  }
  e.dataset.cover = r.cover.toFixed(3);
  return r;
}

/** Dev builds: the placement rule's assertion (checkGuideCover, like checkHeaderZone). */
export function checkGuideCover(what: string, r: SlotResult): void {
  if (r.cover > GUIDE.coverMax) console.warn(`[guide] ${what} covers ${(r.cover * 100).toFixed(0)} % of a ring or thing (max ${GUIDE.coverMax * 100} %)`);
}

const pendingAnnounce = new WeakMap<HTMLElement, number>();
/**
 * Says `text` in a live region, also when it equals what the region already holds (a bubble reopened with the
 * same title): clear it now, set it on the next frame, so screen readers see a change.
 */
export function announce(region: HTMLElement, text: string): void {
  const prev = pendingAnnounce.get(region);
  if (prev !== undefined) cancelAnimationFrame(prev);
  region.textContent = '';
  pendingAnnounce.set(
    region,
    requestAnimationFrame(() => {
      pendingAnnounce.delete(region);
      region.textContent = text;
    }),
  );
}
