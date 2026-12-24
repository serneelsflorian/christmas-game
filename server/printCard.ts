// F23: the printed card as a PDF (docs/design/card.md): one A4 page per recipient, printed on one side and folded
// twice to A6. On the sheet: inside right (instruction and QR code) top left and inside left (message and closing) top
// right, both upside down; the back bottom left, the front bottom right.
//
// Built on request and never stored: it holds private links. pdf-lib writes the file; the text is laid out here,
// because it has to wrap, shrink and be cut (and pdf-lib leaves out kerning). Fonts, pictures and emoji are in the
// file once, however many pages it has. fontkit and pdf-lib load on first use, so a server that only serves the game
// never holds them in memory.
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { setImmediate as nextTurn } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import type { Font } from '@pdf-lib/fontkit';
import type { PDFFont, PDFRef } from 'pdf-lib';
import QRCode from 'qrcode';
import type { CardSceneId } from '../src/sceneList.ts';
import { EMOJI_BOX, emojiDrawing, emojiFiles, looksLikeEmoji, rgb, wantsPicture } from './printEmoji.ts';
import type { PrintTexts } from './printTexts.ts';

const require = createRequire(import.meta.url);
const PRINT_DIR = fileURLToPath(new URL('../design/print/', import.meta.url));

// ---------- the design (docs/design/card.md), mm from a panel's top-left corner, sizes in pt ----------

const MM = 72 / 25.4;
const A4 = { w: 210, h: 297 };
const PANEL = { w: 105, h: 148.5 };
const GREEN = '#17513B';
const BROWN = '#3B2618';
const ART = { x: 8, y: 8, w: 89, h: 98, r: 3 };
const QR_BOX = { x: 13, y: PANEL.h - 19 - 72, size: 72, border: 0.35, r: 2.5, colour: '#D9CDBB' };
const QR_QUIET = 4; // modules
const GIFT = { h: 17, bottom: 13 };
const PARAGRAPH_GAP = 4; // mm at the full size of the message
const COLUMN = { x: 13, w: 80 };
const SIGN_BOTTOM = PANEL.h - 18.4; // the bottom of the closing and the name
const MESSAGE_CLEAR = 6; // at least this much white between message and closing

type Face = 'serif' | 'sans';
interface Style {
  face: Face;
  /** Full size and the smallest one, pt. */
  max: number;
  min: number;
  /** Line height as a part of the size. */
  line: number;
}
const TITLE: Style & { y: number; h: number } = { face: 'serif', max: 26, min: 14, line: 1.16, y: 114, h: PANEL.h - 8 - 114 };
const MESSAGE: Style & { y: number } = { face: 'sans', max: 16, min: 11, line: 1.38, y: 24 };
const CLOSING: Style & { h: number } = { face: 'sans', max: 16, min: 11, line: 1.38, h: 24 };
const NAME: Style & { h: number } = { face: 'serif', max: 17, min: 12, line: 1.195, h: 16 };
const INSTRUCTION: Style & { y: number; h: number } = { face: 'serif', max: 18, min: 12, line: 1.25, y: 23, h: QR_BOX.y - 5 - 23 };

// ---------- fonts ----------

// Preference order: latin first, latin-ext for what it lacks. WOFF, not WOFF2: no Brotli decoder needed in memory.
const FONT_FILES: Record<Face, readonly string[]> = {
  serif: ['fraunces/files/fraunces-latin-600-normal.woff', 'fraunces/files/fraunces-latin-ext-600-normal.woff'],
  sans: ['alegreya-sans/files/alegreya-sans-latin-400-normal.woff', 'alegreya-sans/files/alegreya-sans-latin-ext-400-normal.woff'],
};
interface LoadedFont {
  id: string;
  data: Buffer;
  font: Font;
}
let fonts: Promise<Record<Face, LoadedFont[]>> | null = null;

function loadFonts(): Promise<Record<Face, LoadedFont[]>> {
  fonts ??= (async () => {
    const { default: fontkit } = await import('@pdf-lib/fontkit');
    const load = (face: Face) =>
      FONT_FILES[face].map((file, i) => {
        const data = readFileSync(require.resolve(`@fontsource/${file}`));
        return { id: `${face}${i}`, data, font: fontkit.create(data) };
      });
    return { serif: load('serif'), sans: load('sans') };
  })();
  fonts.catch(() => (fonts = null));
  return fonts;
}

// ---------- text to pieces ----------

/** One character as the reader sees it: a text character of one font, or one emoji picture. */
type Piece = { font: number; text: string } | { emoji: string };
/** Pieces that stay together, unless the text would not fit otherwise. */
interface Word {
  pieces: Piece[];
  /** A space before it (gone at the start of a line). */
  space: boolean;
  /** The part of a word after a hyphen. */
  hyphen?: boolean;
}
interface Block {
  words: Word[];
  /** Starts a new paragraph (after an empty line). */
  gap: boolean;
}

const EMOJI_SIZE = 1.1; // em
const EMOJI_ADVANCE = 1.2;
const EMOJI_BELOW = 0.2; // below the baseline

const graphemes = new Intl.Segmenter('nl', { granularity: 'grapheme' });

class Setter {
  /** Characters that no font has, and what is printed instead ('' for nothing). */
  readonly replaced = new Map<string, string>();
  private readonly widths = new Map<string, number>();
  private readonly fonts: Record<Face, LoadedFont[]>;

  constructor(loaded: Record<Face, LoadedFont[]>) {
    this.fonts = loaded;
  }

  private fontFor(text: string, face: Face): number {
    const cps = [...text].map((c) => c.codePointAt(0)!);
    // a mark that is still on its own after NFC would need its own placing: treated as missing
    return /\p{M}/u.test(text) ? -1 : this.fonts[face].findIndex(({ font }) => cps.every((cp) => font.hasGlyphForCodePoint(cp)));
  }

  private piecesOf(g: string, face: Face): Piece[] {
    const text = g.replace(/[\uFE0E\uFE0F]/g, '');
    const font = this.fontFor(text, face);
    if (looksLikeEmoji(g) && (font < 0 || wantsPicture(g))) {
      const files = emojiFiles(g);
      if (files) return files.map((emoji) => ({ emoji }));
    }
    if (font >= 0) return [{ font, text }];
    // the plain letter below its accents, or a compatible spelling (a full-width letter, a ligature)
    const plain = [...text.normalize('NFKD').replace(/\p{M}/gu, '')].filter((c) => this.fontFor(c, face) >= 0).join('');
    this.replaced.set(g, plain.trim());
    return [...plain].map((c) => ({ font: this.fontFor(c, face), text: c }));
  }

  /** Splits a text at its line breaks and at the places where a line may end. */
  blocks(raw: string, face: Face): Block[] {
    const out: Block[] = [];
    let gap = false;
    // Invisible characters go, except the ones that join an emoji (they are dropped with it, or drawn by it).
    const clean = raw.normalize('NFC').replace(/\r\n?/g, '\n').replace(/[^\S\n]+/g, ' ').replace(/(?!\n)\p{Cc}|(?![\u200D\u{E0020}-\u{E007F}])\p{Cf}/gu, '');
    for (const line of clean.split('\n')) {
      if (!line.trim()) {
        gap = out.length > 0;
        continue;
      }
      const words: Word[] = [];
      for (const chunk of line.trim().split(' ')) {
        if (!chunk) continue;
        let word: Word = { pieces: [], space: true };
        const chars = [...graphemes.segment(chunk)].map((s) => s.segment.replace(/^\u200D+$|^[\u{E0020}-\u{E007F}]+$/gu, '')).filter(Boolean);
        chars.forEach((g, i) => {
          // a line may also end after a hyphen between longer parts (Anne-Marie, not QR-code) and between two pictures
          const hyphen = i >= 4 && chars[i - 1] === '-' && chars.length - i >= 3;
          this.piecesOf(g, face).forEach((piece, k) => {
            const before = word.pieces.at(-1);
            const afterHyphen = hyphen && k === 0;
            if (before && (afterHyphen || ('emoji' in piece && 'emoji' in before))) {
              words.push(word);
              word = { pieces: [], space: false, hyphen: afterHyphen };
            }
            word.pieces.push(piece);
          });
        });
        if (word.pieces.length > 0) words.push(word);
      }
      // one emoji at the end stays with the word before it, never alone on a line
      const end = words.at(-1);
      const beforeEnd = words.at(-2);
      if (end && beforeEnd && end.space && end.pieces.length === 1 && 'emoji' in end.pieces[0] && !('emoji' in beforeEnd.pieces.at(-1)!)) {
        words.splice(-2, 2, { pieces: [...beforeEnd.pieces, ...this.piecesOf(' ', face), ...end.pieces], space: beforeEnd.space });
      }
      if (words.length > 0) {
        out.push({ words, gap });
        gap = false;
      }
    }
    return out;
  }

  /** Runs of one font, for measuring and drawing. */
  runs(pieces: readonly Piece[]): Piece[] {
    const out: Piece[] = [];
    for (const p of pieces) {
      const last = out.at(-1);
      if ('font' in p && last && 'font' in last && last.font === p.font) last.text += p.text;
      else out.push('font' in p ? { ...p } : p);
    }
    return out;
  }

  /** Glyphs of a run and how much each advances, in em. */
  layout(run: { font: number; text: string }, face: Face): { advance: number; kern: number }[] {
    const { font } = this.fonts[face][run.font];
    const { glyphs, positions } = font.layout(run.text);
    return glyphs.map((g, i) => ({ advance: positions[i].xAdvance / font.unitsPerEm, kern: (positions[i].xAdvance - g.advanceWidth) / font.unitsPerEm }));
  }

  /** Width in em. */
  width(pieces: readonly Piece[], face: Face): number {
    let sum = 0;
    for (const run of this.runs(pieces)) {
      if ('emoji' in run) {
        sum += EMOJI_ADVANCE;
        continue;
      }
      const key = `${face}${run.font}${run.text}`;
      let w = this.widths.get(key);
      if (w === undefined) {
        w = this.layout(run, face).reduce((s, g) => s + g.advance, 0);
        this.widths.set(key, w);
      }
      sum += w;
    }
    return sum;
  }

  space(face: Face): Piece {
    return this.piecesOf(' ', face)[0];
  }

  /** Ascent and descent of a line at this size, pt. */
  metrics(face: Face, size: number): { up: number; down: number } {
    const { font } = this.fonts[face][0];
    return { up: (font.ascent / font.unitsPerEm) * size, down: (-font.descent / font.unitsPerEm) * size };
  }
}

// ---------- fitting ----------

interface Line {
  pieces: Piece[];
  /** Top of the line below the top of the text, pt. */
  top: number;
}
interface Fitted {
  face: Face;
  size: number;
  /** Line height, pt. */
  line: number;
  lines: Line[];
  height: number;
  cut: boolean;
}

/** Breaks the blocks into lines of at most `width` em; null when a word is wider and `split` does not allow cutting it up. */
function wrap(set: Setter, blocks: readonly Block[], face: Face, width: number, split: boolean): { pieces: Piece[]; gap: boolean }[] | null {
  const out: { pieces: Piece[]; gap: boolean }[] = [];
  const space = set.space(face);
  const spaceW = set.width([space], face);
  for (const block of blocks) {
    let line: Piece[] = [];
    let lineW = 0;
    let gap = block.gap;
    const flush = () => {
      if (line.length > 0) {
        out.push({ pieces: line, gap });
        gap = false;
      }
      line = [];
      lineW = 0;
    };
    for (const [i, word] of block.words.entries()) {
      const w = set.width(word.pieces, face);
      // Anne-Marie goes to the next line as a whole when it fits there; only a longer one ends a line at its hyphen
      let whole = w;
      for (let k = i + 1; !word.hyphen && block.words[k]?.hyphen; k++) whole += set.width(block.words[k].pieces, face);
      if (whole > w && whole <= width && lineW + spaceW + whole > width) flush();
      const lead = line.length > 0 && word.space ? spaceW : 0;
      if (lineW + lead + w <= width) {
        if (lead) line.push(space);
        line.push(...word.pieces);
        lineW += lead + w;
        continue;
      }
      flush();
      if (w <= width) {
        line = [...word.pieces];
        lineW = w;
        continue;
      }
      if (!split) return null;
      for (const piece of word.pieces) {
        if (line.length > 0 && set.width([...line, piece], face) > width) flush();
        line.push(piece);
      }
      lineW = set.width(line, face);
    }
    flush();
  }
  return out;
}

/**
 * Sets a text in a box: at the full size, or in steps of half a point down to the smallest. Words are cut up only when
 * no size fits otherwise. `wholeLines`: a size at which a line of the text would break in two does not fit either, as long
 * as a smaller one keeps them whole. What still does not fit is cut off with an ellipsis, so it never leaves the box.
 */
function fit(set: Setter, raw: string, style: Style, box: { w: number; h: number }, { balance = false, wholeLines = false } = {}): Fitted {
  const { face } = style;
  const blocks = set.blocks(raw, face);
  const [boxW, boxH] = [box.w * MM, box.h * MM];
  const place = (broken: { pieces: Piece[]; gap: boolean }[], size: number): Fitted => {
    const line = size * style.line;
    let top = 0;
    const lines = broken.map((l, i) => {
      if (l.gap && i > 0) top += PARAGRAPH_GAP * MM * (size / style.max);
      const at = { pieces: l.pieces, top };
      top += line;
      return at;
    });
    return { face, size, line, lines, height: top, cut: false };
  };
  for (const [whole, split] of [...(wholeLines ? [[true, false]] : []), [false, false], [false, true]]) {
    for (let size = style.max; size >= style.min; size -= 0.5) {
      const width = boxW / size;
      let broken = wrap(set, blocks, face, width, split);
      if (!broken || (whole && broken.length > blocks.length) || place(broken, size).height > boxH) continue;
      if (balance && broken.length > blocks.length) {
        // a centred title: lines of about the same length, never one lost word; best of all with a line end after a comma
        const atPause = (l: { pieces: Piece[] }[]) => l.slice(0, -1).some(({ pieces }) => /[,.:;!?]$/.test((pieces.at(-1) as { text?: string }).text ?? ''));
        let paused = atPause(broken);
        for (let w = width - 0.25; w > width / 2; w -= 0.25) {
          const tighter = wrap(set, blocks, face, w, split);
          if (!tighter || tighter.length > broken.length) break;
          if (paused && !atPause(tighter)) continue;
          broken = tighter;
          paused = atPause(tighter);
        }
      }
      return place(broken, size);
    }
  }
  const all = wrap(set, blocks, face, boxW / style.min, true)!;
  let count = all.length;
  while (count > 1 && place(all.slice(0, count), style.min).height > boxH) count--;
  const kept = all.slice(0, count);
  const dots = set.blocks('…', face)[0].words[0].pieces;
  const last = kept[count - 1].pieces;
  while (last.length > 0) {
    const end = last.at(-1)!;
    if (set.width([...last, ...dots], face) <= boxW / style.min && !('text' in end && /[\s.,;:!?-]/.test(end.text))) break;
    last.pop();
  }
  last.push(...dots);
  return { ...place(kept, style.min), cut: true };
}

// ---------- one card ----------

interface CardPlan {
  title: Fitted;
  message: Fitted;
  closing: Fitted;
  from: Fitted;
  instruction: Fitted;
  warnings: string[];
}

function planCard(loaded: Record<Face, LoadedFont[]>, t: PrintTexts): CardPlan {
  const set = new Setter(loaded);
  const title = fit(set, t.title, TITLE, { w: ART.w, h: TITLE.h }, { balance: true });
  const instruction = fit(set, t.instruction, INSTRUCTION, { w: COLUMN.w, h: INSTRUCTION.h });
  const closing = fit(set, t.closing, CLOSING, { w: COLUMN.w, h: CLOSING.h });
  const from = fit(set, t.from, NAME, { w: COLUMN.w, h: NAME.h });
  const signTop = SIGN_BOTTOM - (closing.height + from.height) / MM;
  const message = fit(set, t.message, MESSAGE, { w: COLUMN.w, h: signTop - MESSAGE_CLEAR - MESSAGE.y }, { wholeLines: t.verse });

  const warnings: string[] = [];
  const parts: [Fitted, string][] = [
    [title, 'The title'],
    [message, 'The message'],
    [closing, 'The closing'],
    [from, 'The "Signed by" name'],
    [instruction, 'The line next to the QR code'],
  ];
  for (const [f, what] of parts) {
    if (f.cut) warnings.push(`${what} is too long for the printed card, even in the smallest letters: it is cut off with "…". Make it shorter.`);
    else if (f.lines.length === 0) warnings.push(`${what} is empty on the printed card: none of its characters can be printed.`);
  }
  const left = [...set.replaced].filter(([, by]) => !by).map(([c]) => `"${c}"`);
  const other = [...set.replaced].filter(([, by]) => by).map(([c, by]) => `"${c}" (printed as "${by}")`);
  if (left.length > 0) warnings.push(`The printed card leaves out ${left.join(' ')}: its fonts do not have ${left.length === 1 ? 'that character' : 'those characters'}.`);
  if (other.length > 0) warnings.push(`The fonts of the printed card do not have ${other.join(', ')}.`);
  return { title, message, closing, from, instruction, warnings };
}

const plans = new Map<string, readonly string[]>();
const MAX_PLANS = 200;

/** Reasons to look again before printing this card, for the admin. Empty: fine. */
export async function printWarnings(texts: PrintTexts): Promise<readonly string[]> {
  const key = JSON.stringify(texts);
  let found = plans.get(key);
  if (!found) {
    found = planCard(await loadFonts(), texts).warnings;
    if (plans.size >= MAX_PLANS) plans.delete(plans.keys().next().value as string);
    plans.set(key, found);
  }
  return found;
}

// ---------- QR code ----------

/** Error correction M, the smallest version that fits. All dark modules, as runs [x, y, length] without the quiet zone. */
export function cardQr(url: string): { version: number; modules: number; runs: [number, number, number][] } {
  const qr = QRCode.create([{ data: Buffer.from(url, 'utf8'), mode: 'byte' as const }], { errorCorrectionLevel: 'M' });
  const size = qr.modules.size;
  const runs: [number, number, number][] = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!qr.modules.get(y, x)) continue;
      const from = x;
      while (x + 1 < size && qr.modules.get(y, x + 1)) x++;
      runs.push([from, y, x - from + 1]);
    }
  }
  return { version: qr.version, modules: size, runs };
}

// ---------- the PDF ----------

export interface PrintItem {
  texts: PrintTexts;
  scene: CardSceneId;
  /** The recipient's link: what the QR code holds. */
  url: string;
  /** F28: without a present, the back stays white. */
  noPresent?: boolean;
}

const f = (v: number): string => String(+v.toFixed(3));

/** A rounded rectangle as a path; mm in, pt out, y up from the panel's bottom. */
function roundedRect(x: number, y: number, w: number, h: number, r: number): string {
  const [l, b, R, t] = [x * MM, (PANEL.h - y - h) * MM, (x + w) * MM, (PANEL.h - y) * MM];
  const c = r * MM;
  const k = c * (1 - 0.5523);
  const p = (...v: number[]) => v.map(f).join(' ');
  return [
    `${p(l + c, b)} m ${p(R - c, b)} l ${p(R - k, b, R, b + k, R, b + c)} c`,
    `${p(R, t - c)} l ${p(R, t - k, R - k, t, R - c, t)} c`,
    `${p(l + c, t)} l ${p(l + k, t, l, t - k, l, t - c)} c`,
    `${p(l, b + c)} l ${p(l, b + k, l + k, b, l + c, b)} c h`,
  ].join('\n');
}

let building: Promise<unknown> = Promise.resolve();

/** One page per item, in order. One PDF at a time: a second request waits, so the memory use stays that of one. */
export function printPdf(items: readonly PrintItem[]): Promise<Buffer> {
  const next = building.then(() => build(items));
  building = next.catch(() => {});
  return next;
}

async function build(items: readonly PrintItem[]): Promise<Buffer> {
  const [{ PDFDocument, PDFName, PrintScaling }, { default: fontkit }, loaded] = await Promise.all([import('pdf-lib'), import('@pdf-lib/fontkit'), loadFonts()]);
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit as Parameters<typeof doc.registerFontkit>[0]);
  doc.setTitle(items.length === 1 ? 'Printed card' : 'Printed cards');
  doc.setLanguage('nl');
  // print dialogs that listen to it start at 100 %
  doc.catalog.getOrCreateViewerPreferences().setPrintScaling(PrintScaling.None);
  const ctx = doc.context;

  // everything that pages share, embedded on first use
  const fontRefs = new Map<string, PDFFont>();
  const fontOf = async (l: LoadedFont): Promise<PDFFont> => {
    let font = fontRefs.get(l.id);
    if (!font) fontRefs.set(l.id, (font = await doc.embedFont(l.data, { subset: true })));
    return font;
  };
  const art = new Map<CardSceneId, PDFRef>();
  const artOf = async (scene: CardSceneId): Promise<PDFRef> => {
    let ref = art.get(scene);
    if (!ref) art.set(scene, (ref = (await doc.embedJpg(await readFile(`${PRINT_DIR}${scene}.jpg`))).ref));
    return ref;
  };
  const gift = items.every((i) => i.noPresent) ? null : await doc.embedPng(await readFile(`${PRINT_DIR}gift.png`));
  const emoji = new Map<string, PDFRef>();
  const emojiOf = (file: string): PDFRef => {
    let ref = emoji.get(file);
    if (!ref) {
      const { ops, opacities } = emojiDrawing(file);
      const states = Object.fromEntries(opacities.map((o) => [`O${o}`, { Type: 'ExtGState', ca: o / 100 }]));
      ref = ctx.register(
        ctx.flateStream(ops, { Type: 'XObject', Subtype: 'Form', BBox: [0, 0, EMOJI_BOX, EMOJI_BOX], Resources: { ExtGState: states } }),
      );
      emoji.set(file, ref);
    }
    return ref;
  };

  for (const item of items) {
    const plan = planCard(loaded, item.texts);
    const set = new Setter(loaded);
    const page = doc.addPage([A4.w * MM, A4.h * MM]);
    const ops: string[] = [];
    const use = { Font: {} as Record<string, PDFRef>, XObject: {} as Record<string, PDFRef> };

    const drawText = async (t: Fitted, x: number, y: number, colour: string, centreIn = 0) => {
      const { up, down } = set.metrics(t.face, t.size);
      for (const line of t.lines) {
        const runs = set.runs(line.pieces);
        let left = x * MM + (centreIn ? (centreIn * MM - set.width(line.pieces, t.face) * t.size) / 2 : 0);
        const base = (PANEL.h - y) * MM - line.top - (t.line - up - down) / 2 - up;
        for (const run of runs) {
          if ('emoji' in run) {
            const name = `E${run.emoji.replaceAll('-', '_')}`;
            use.XObject[name] = emojiOf(run.emoji);
            const s = (EMOJI_SIZE * t.size) / EMOJI_BOX;
            const ex = left + ((EMOJI_ADVANCE - EMOJI_SIZE) / 2) * t.size;
            // the picture has y down
            ops.push(`q ${f(s)} 0 0 ${f(-s)} ${f(ex)} ${f(base + (EMOJI_SIZE - EMOJI_BELOW) * t.size)} cm /${name} Do Q`);
            left += EMOJI_ADVANCE * t.size;
            continue;
          }
          const face = loaded[t.face][run.font];
          const font = await fontOf(face);
          use.Font[face.id] = font.ref;
          const glyphs = set.layout(run, t.face);
          const codes = font.encodeText(run.text).asString().match(/.{4}/g) ?? [];
          let tj = '';
          let hex = '';
          codes.forEach((code, i) => {
            hex += code;
            const kern = Math.round((glyphs[i]?.kern ?? 0) * 1000);
            if (kern !== 0) {
              tj += `<${hex}> ${-kern} `;
              hex = '';
            }
          });
          if (hex) tj += `<${hex}>`;
          ops.push(`BT /${face.id} ${f(t.size)} Tf ${rgb(colour)} rg ${f(left)} ${f(base)} Td [${tj}] TJ ET`);
          left += glyphs.reduce((s, g) => s + g.advance, 0) * t.size;
        }
      }
    };
    /** Draws a panel at its place on the sheet (mm from the top-left corner), upside down or not. */
    const panel = async (x: number, y: number, turned: boolean, draw: () => Promise<void> | void) => {
      const [l, b] = [x * MM, (A4.h - y - PANEL.h) * MM];
      ops.push(`q ${turned ? `-1 0 0 -1 ${f(l + PANEL.w * MM)} ${f(b + PANEL.h * MM)}` : `1 0 0 1 ${f(l)} ${f(b)}`} cm`);
      await draw();
      ops.push('Q');
    };

    // In reading order, so that copied text and screen readers start at the front.
    await panel(PANEL.w, PANEL.h, false, async () => {
      use.XObject.Art = await artOf(item.scene);
      const [w, h] = [ART.w * MM, ART.h * MM];
      ops.push(`q ${roundedRect(ART.x, ART.y, ART.w, ART.h, ART.r)} W n ${f(w)} 0 0 ${f(h)} ${f(ART.x * MM)} ${f((PANEL.h - ART.y - ART.h) * MM)} cm /Art Do Q`);
      await drawText(plan.title, ART.x, TITLE.y, GREEN, ART.w);
    });
    await panel(PANEL.w, 0, true, async () => {
      await drawText(plan.message, COLUMN.x, MESSAGE.y, BROWN);
      const fromTop = SIGN_BOTTOM - plan.from.height / MM;
      await drawText(plan.closing, COLUMN.x, fromTop - plan.closing.height / MM, BROWN);
      await drawText(plan.from, COLUMN.x, fromTop, GREEN);
    });
    await panel(0, 0, true, async () => {
      await drawText(plan.instruction, COLUMN.x, INSTRUCTION.y, GREEN);
      const { x, y, size, border, r, colour } = QR_BOX;
      ops.push(`${rgb(colour)} RG ${f(border * MM)} w ${roundedRect(x + border / 2, y + border / 2, size - border, size - border, r - border / 2)} S`);
      const { modules, runs } = cardQr(item.url);
      const unit = ((size - 2 * border) * MM) / (modules + 2 * QR_QUIET);
      const [left, top] = [(x + border) * MM + QR_QUIET * unit, (PANEL.h - y - border) * MM - QR_QUIET * unit];
      // module units, y down; one fill, so there are no hairlines between the rows
      ops.push(`q ${unit.toFixed(6)} 0 0 ${(-unit).toFixed(6)} ${f(left)} ${f(top)} cm 0 0 0 rg`, ...runs.map(([mx, my, len]) => `${mx} ${my} ${len} 1 re`), 'f Q');
    });
    if (gift && !item.noPresent) await panel(0, PANEL.h, false, () => {
      use.XObject.Gift = gift.ref;
      const [w, h] = [(GIFT.h * MM * gift.width) / gift.height, GIFT.h * MM];
      ops.push(`q ${f(w)} 0 0 ${f(h)} ${f((PANEL.w * MM - w) / 2)} ${f(GIFT.bottom * MM)} cm /Gift Do Q`);
    });

    page.node.set(PDFName.of('Resources'), ctx.obj(use));
    page.node.set(PDFName.of('Contents'), ctx.register(ctx.flateStream(ops.join('\n'))));
    await nextTurn(); // the game's own requests go first
  }
  const bytes = await doc.save();
  return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}
