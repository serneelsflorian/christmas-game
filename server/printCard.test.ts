// Run with `npm test`. F23: the printed card. Its texts (defaults, limits, what a save keeps), the PDF (pages, A4, texts,
// QR code, hostile input) and, against a real server process, the downloads: login, no-store, never on a public name.

import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { inflateSync } from 'node:zlib';
import { PDFArray, PDFDict, PDFDocument, PDFName, PDFRawStream } from 'pdf-lib';
import QRCode from 'qrcode';
import { CARD_SCENES } from '../src/sceneList.ts';
import { cardQr, printPdf, printWarnings, type PrintItem } from './printCard.ts';
import { emojiDrawing, emojiFiles, pathOps } from './printEmoji.ts';
import { PRINT_FIELDS, PRINT_LIMITS, PRINT_MESSAGE_MAX_LINE_BREAKS, printTexts } from './printTexts.ts';
import { printOf, RecipientStore, validatePrint } from './store.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TOKEN = 'q8KxZ0vR3mTfLw9JpYc2aA';
const URL_A = `https://christmas-card.example/play/#${TOKEN}`;

const item = (name: string, own: Partial<Parameters<typeof printTexts>[0]> = {}, url = URL_A): PrintItem => {
  const scene = own.scene ?? 'living-room';
  return { texts: printTexts({ name, from: '', scene, ...own }), scene, url };
};

// ---------- reading a PDF back ----------

interface Page {
  width: number;
  height: number;
  /** The text, a space between the pieces that are drawn on their own. */
  text: string;
  content: string;
  emoji: string[];
  /** Everything set as text, per panel in drawing order (front, inside left, inside right, back): mm from its top-left corner. */
  boxes: { x0: number; x1: number; y0: number; y1: number; size: number }[][];
}

const inflate = (s: unknown): string => {
  assert.ok(s instanceof PDFRawStream);
  return inflateSync(s.contents).toString('latin1');
};

async function readPdf(bytes: Uint8Array): Promise<Page[]> {
  const doc = await PDFDocument.load(bytes);
  return doc.getPages().map((page) => {
    const { width, height } = page.getSize();
    const contents = page.node.Contents();
    const content = inflate(contents instanceof PDFArray ? contents.lookup(0) : contents);
    const res = page.node.Resources()!;
    const maps = new Map<string, Map<string, string>>();
    const widths = new Map<string, Map<number, number>>();
    for (const [name, ref] of res.lookup(PDFName.of('Font'), PDFDict).entries()) {
      const cmap = inflate(doc.context.lookup((doc.context.lookup(ref) as PDFDict).get(PDFName.of('ToUnicode'))));
      const map = new Map<string, string>();
      for (const [, glyph, to] of cmap.matchAll(/<([0-9a-f]{4})> <([0-9a-f]+)>/gi)) {
        map.set(glyph.toUpperCase(), Buffer.from(to, 'hex').swap16().toString('utf16le'));
      }
      maps.set(name.asString(), map);
      const cid = (doc.context.lookup(ref) as PDFDict).lookup(PDFName.of('DescendantFonts'), PDFArray).lookup(0, PDFDict);
      const w = cid.lookup(PDFName.of('W'), PDFArray).asArray().map((v) => (v instanceof PDFArray ? v.asArray().map((n) => Number(n.toString())) : Number(v.toString())));
      const byGlyph = new Map<number, number>();
      for (let i = 0; i < w.length; i += 2) (w[i + 1] as number[]).forEach((v, k) => byGlyph.set((w[i] as number) + k, v));
      widths.set(name.asString(), byGlyph);
    }
    const text = [...content.matchAll(/BT (\/\w+) .*? \[(.*?)\] TJ ET/g)]
      .map(([, font, tj]) => [...tj.matchAll(/<([0-9a-f]+)>/gi)].flatMap(([, hex]) => hex.match(/.{4}/g)!).map((g) => maps.get(font)!.get(g.toUpperCase()) ?? '?').join(''))
      .join(' ');
    const mm = 72 / 25.4;
    const boxes = content.split(/^Q$/m).slice(0, 4).map((panel) => [
      ...[...panel.matchAll(/BT (\/\w+) ([\d.]+) Tf .*? rg ([\d.-]+) ([\d.-]+) Td \[(.*?)\] TJ ET/g)].map(([, font, s, x, y, tj]) => {
        const size = Number(s);
        let em = 0;
        for (const [, hex, kern] of tj.matchAll(/<([0-9a-f]+)>|(-?\d+)/gi)) {
          if (kern !== undefined) em -= Number(kern);
          else for (const g of hex.match(/.{4}/g)!) em += widths.get(font)!.get(parseInt(g, 16))!;
        }
        const base = 148.5 - Number(y) / mm;
        return { x0: Number(x) / mm, x1: (Number(x) + (em / 1000) * size) / mm, y0: base - (0.75 * size) / mm, y1: base + (0.25 * size) / mm, size };
      }),
      ...[...panel.matchAll(/^q ([\d.]+) 0 0 -[\d.]+ ([\d.-]+) ([\d.-]+) cm \/E\w+ Do Q$/gm)].map((m) => {
        const [side, x, top] = [Number(m[1]) * 36, Number(m[2]), Number(m[3])];
        return { x0: x / mm, x1: (x + side) / mm, y0: 148.5 - top / mm, y1: 148.5 - (top - side) / mm, size: side / 1.1 };
      }),
    ]);
    return { width, height, boxes, text, content, emoji: [...content.matchAll(/\/E(\w+) Do/g)].map((m) => m[1]) };
  });
}

// ---------- texts ----------

describe('texts of the printed card (server/printTexts.ts)', () => {
  it('has a Dutch default for every text of every scene, with the name on its own line and no em-dash', () => {
    for (const { id } of CARD_SCENES) {
      const t = printTexts({ name: 'Anna', from: '', scene: id });
      const { verse, ...texts } = t;
      assert.equal(verse, true);
      for (const [k, v] of Object.entries(texts)) {
        assert.ok(v.trim(), `${id} ${k}`);
        assert.doesNotMatch(v, /\u2014|\{name\}/, `${id} ${k}`);
      }
      assert.equal(
        t.message,
        'Eerst wat ruimen, dan pas feest,\nzo is het met kerst altijd geweest.\nScan en sleep, en wees niet traag:\njouw cadeautje wacht vandaag!\nEen warme kerst, met lach en licht,\nen een nieuwjaar met een blij gezicht!',
      );
      assert.ok([...t.message].length <= PRINT_LIMITS.printMessage);
    }
    const t = printTexts({ name: 'Anna', from: '', scene: 'living-room' });
    assert.equal(t.title, 'Vrolijk kerstfeest,\nAnna!');
    assert.equal(t.instruction, 'Scan de QR-code voor je cadeautje!');
    assert.equal(t.closing, 'Tot snel!');
    assert.equal(t.from, 'Florian');
    const office = printTexts({ name: 'Anna', from: '', scene: 'office' });
    assert.equal(office.title, 'Een kaartje voor Anna');
    assert.equal(office.instruction, t.instruction);
  });

  it('F28: without a present, the standard message and line are others, the rest and typed texts stay', () => {
    for (const { id } of CARD_SCENES) {
      const r = { name: 'Anna', from: '', scene: id };
      const wish = printTexts({ ...r, noPresent: true });
      assert.deepEqual(wish, {
        ...printTexts(r),
        message: 'Geen strik, geen pakje, geen cadeau,\nmaar warme wensen, sowieso!\nEen fijne kerst, een prachtig jaar,\nvol geluk en met elkaar.\nEn heb je zin in een kerstig spel?\nScan de code, dan lukt het wel!',
        instruction: 'Zin in een spelletje?\nScan de QR-code!',
      });
      const own = { ...r, printMessage: 'Een\nTwee', printInstruction: 'Drie' };
      assert.deepEqual(printTexts({ ...own, noPresent: true }), printTexts(own));
      assert.ok(!('verse' in printTexts(own)), 'a typed text wraps as before');
    }
  });

  it("prefers the recipient's own texts and fills in {name} in all of them, once", () => {
    const own = { printTitle: 'Dag {name}', printMessage: '{name}, {NAME}', printClosing: 'Groetjes {name}', printInstruction: 'Scan maar, {name}' };
    const t = printTexts({ name: '{name} $&', from: 'Oma', scene: 'office', ...own });
    assert.deepEqual(t, { title: 'Dag {name} $&', message: '{name} $&, {name} $&', closing: 'Groetjes {name} $&', from: 'Oma', instruction: 'Scan maar, {name} $&' });
    const half = printTexts({ name: 'Jo', from: '', scene: 'office', printClosing: 'Tot in januari!', printTitle: '  ' });
    assert.equal(half.closing, 'Tot in januari!');
    assert.equal(half.from, 'Florian', 'an own closing leaves the name');
    assert.equal(half.title, 'Een kaartje voor Jo');
  });

  it('checks length, line breaks and control characters', () => {
    for (const f of PRINT_FIELDS) {
      assert.equal(validatePrint(f, '  '), '');
      assert.equal([...validatePrint(f, '😀'.repeat(PRINT_LIMITS[f]))].length, PRINT_LIMITS[f]);
      assert.throws(() => validatePrint(f, 'x'.repeat(PRINT_LIMITS[f] + 1)), /longer than/, f);
      assert.throws(() => validatePrint(f, 'a\u202Eb'), /control characters/, f);
      assert.throws(() => validatePrint(f, 'a\u0007b'), /control characters/, f);
    }
    assert.equal(validatePrint('printMessage', 'een\r\ntwee\n\n\n\ndrie '), 'een\ntwee\n\ndrie');
    assert.equal(validatePrint('printTitle', 'een\ntwee'), 'een twee');
    assert.throws(() => validatePrint('printMessage', Array(PRINT_MESSAGE_MAX_LINE_BREAKS + 2).fill('x').join('\n')), /line breaks/);
  });
});

describe('printed card in the store', () => {
  let dir: string;
  before(() => {
    dir = mkdtempSync(path.join(tmpdir(), 'print-store-'));
  });
  after(() => rmSync(dir, { recursive: true, force: true }));

  it('loads old data untouched, keeps what a form does not send, and takes out what is emptied', async () => {
    const file = path.join(dir, 'recipients.json');
    const photo = { ext: 'png', size: 1, updatedAt: '' };
    const old = JSON.stringify({ version: 1, recipients: [{ id: '0a1b2c3d', name: 'Anna', token: TOKEN, createdAt: '', photo, cardTitle: 'Hoi', printTitle: 42 }] });
    writeFileSync(file, old);
    const store = new RecipientStore(dir, 'https://christmas-card.example/play/');
    await store.init();
    assert.equal(readFileSync(file, 'utf8'), old);
    assert.equal(printOf(store.get('0a1b2c3d')!).printTitle, '', 'a malformed value counts as not set');
    assert.equal(existsSync(path.join(dir, 'cards.html')), false, 'no print file is stored');
    const base = { greeting: '', difficulty: 'normal', message: 'In het spel', from: '' };
    const saved = () => JSON.parse(readFileSync(file, 'utf8')).recipients[0];

    await store.updateLevel('0a1b2c3d', { ...base, printTitle: 'Dag {name}', printMessage: 'Op papier\n\nTwee', printClosing: '', printInstruction: null });
    assert.equal(saved().printTitle, 'Dag {name}');
    assert.equal(saved().printMessage, 'Op papier\n\nTwee');
    assert.ok(!('printClosing' in saved()) && !('printInstruction' in saved()));
    await store.updateLevel('0a1b2c3d', base); // a form from before F23
    assert.equal(saved().printTitle, 'Dag {name}');
    await assert.rejects(store.updateLevel('0a1b2c3d', { ...base, printTitle: 'x'.repeat(61) }), /longer than 60/);
    await store.updateLevel('0a1b2c3d', { ...base, printTitle: ' ' });
    assert.ok(!('printTitle' in saved()));
    assert.equal(saved().token, TOKEN);
    assert.deepEqual(saved().photo, photo);
    assert.equal(saved().cardTitle, 'Hoi');
    const printed = store.printItem(store.get('0a1b2c3d')!);
    assert.equal(printed.texts.title, 'Vrolijk kerstfeest,\nAnna!', 'not the title of the start card');
    assert.equal(printed.url, URL_A);
  });
});

// ---------- the PDF ----------

describe('the PDF (server/printCard.ts)', () => {
  it('has a picture for every scene, big enough for its place, without metadata', () => {
    for (const { id } of CARD_SCENES) {
      const jpg = readFileSync(path.join(ROOT, 'design', 'print', `${id}.jpg`));
      assert.equal(jpg.readUInt16BE(0), 0xffd8, id);
      let at = 2;
      while (![0xc0, 0xc2].includes(jpg[at + 1])) {
        assert.ok(jpg[at + 1] < 0xe1 || jpg[at + 1] > 0xfe || (jpg[at + 1] > 0xef && jpg[at + 1] < 0xfe), `${id} has no metadata segment`);
        at += 2 + jpg.readUInt16BE(at + 2);
      }
      const [h, w] = [jpg.readUInt16BE(at + 5), jpg.readUInt16BE(at + 7)];
      assert.ok(Math.abs(w / h - 89 / 98) < 0.002, `${id} ${w} x ${h} is 89 : 98`);
      assert.ok(w >= 1052 && h >= 1158, `${id} is ${w} x ${h} px`);
    }
    const png = readFileSync(path.join(ROOT, 'design', 'print', 'gift.png'));
    for (let at = 8; at < png.length; at += 12 + png.readUInt32BE(at)) assert.match(png.toString('latin1', at + 4, at + 8), /^(IHDR|PLTE|tRNS|IDAT|IEND)$/);
  });

  it('makes one A4 page per recipient, with the right texts, and shares what they have in common', async () => {
    const one = await printPdf([item('Zoë Ünlü-Őry')]);
    const [page] = await readPdf(one);
    assert.ok(Math.abs(page.width - 595.276) < 0.01 && Math.abs(page.height - 841.89) < 0.01);
    assert.equal(
      page.text.replace(/\s+/g, ' '),
      'Vrolijk kerstfeest, Zoë Ünlü- Ő ry! Eerst wat ruimen, dan pas feest, zo is het met kerst altijd geweest. Scan en sleep, en wees niet traag: jouw cadeautje wacht vandaag! Een warme kerst, met lach en licht, en een nieuwjaar met een blij gezicht! Tot snel! Florian Scan de QR-code voor je cadeautje!',
    );
    const all = await printPdf(Array.from({ length: 30 }, (_, i) => item(`Naam ${i}`, {}, `https://christmas-card.example/play/#${String(i).padStart(22, 'x')}`)));
    const pages = await readPdf(all);
    assert.equal(pages.length, 30);
    pages.forEach((p, i) => assert.match(p.text, new RegExp(`Naam ${i}!`)));
    assert.ok(all.length < one.length * 1.8, `30 cards are ${all.length} bytes, one is ${one.length}`);
  });

  it('F28: leaves the gift off the back of a card without a present, only there', async () => {
    const wish = { ...item('Anna'), noPresent: true };
    const gifts = async (items: Parameters<typeof printPdf>[0]) => {
      const { PDFDocument, PDFDict, PDFName } = await import('pdf-lib');
      const doc = await PDFDocument.load(await printPdf(items));
      return doc.getPages().map((p) => p.node.Resources()!.lookup(PDFName.of('XObject'), PDFDict).has(PDFName.of('Gift')));
    };
    assert.deepEqual(await gifts([wish]), [false]);
    assert.deepEqual(await gifts([item('Bo'), wish, item('Cas')]), [true, false, true]);
  });

  it("puts exactly the recipient's link in the QR code: ECC M, four modules of white around it", async () => {
    const qr = cardQr(URL_A);
    const want = QRCode.create([{ data: Buffer.from(URL_A), mode: 'byte' }], { errorCorrectionLevel: 'M' });
    assert.equal(qr.modules, want.modules.size);
    const [page] = await readPdf(await printPdf([item('Anna')]));
    const drawn = new Uint8Array(qr.modules ** 2);
    for (const [, x, y, n] of page.content.matchAll(/^(\d+) (\d+) (\d+) 1 re$/gm)) drawn.fill(1, Number(y) * qr.modules + Number(x), Number(y) * qr.modules + Number(x) + Number(n));
    assert.deepEqual([...drawn], [...want.modules.data].map(Number));
    const [, unit, left] = /q ([\d.]+) 0 0 -[\d.]+ ([\d.]+) [\d.]+ cm 0 0 0 rg/.exec(page.content)!.map(Number);
    const mm = 72 / 25.4;
    assert.ok(Math.abs(unit * (qr.modules + 8) - 71.3 * mm) < 0.01, 'fills the box');
    assert.ok(Math.abs(left - 13.35 * mm - 4 * unit) < 0.01, 'quiet zone');
  });

  it('keeps each line of the standard verses whole, at a readable size, also with a long name', async () => {
    const cards = CARD_SCENES.flatMap(({ id }) => [false, true].map((noPresent) => item('Maximiliaan-Alexander van den Broeckhov', { scene: id, noPresent, from: 'W'.repeat(40), printClosing: 'W'.repeat(80), printInstruction: 'W'.repeat(80) })));
    const pages = await readPdf(await printPdf(cards));
    for (const [i, page] of pages.entries()) {
      const lines = page.boxes[1].slice(0, 6);
      assert.equal(new Set(lines.map((b) => b.size)).size, 1);
      assert.ok(lines[0].size >= 15, `card ${i}: ${lines[0].size} pt`);
      for (const line of cards[i].texts.message.split('\n')) assert.ok(page.text.includes(line), `card ${i}: "${line}" is in one piece`);
      assert.ok(lines.every((b, n) => b.x1 <= 93.1 && (n === 0 || b.y0 > lines[n - 1].y0)));
    }
  });

  it('keeps every text inside its box, whatever is typed, and says when it had to cut', async () => {
    const wide = { printTitle: 'W'.repeat(60), printMessage: 'W'.repeat(500), printClosing: 'W'.repeat(80), printInstruction: 'W'.repeat(80), from: 'W'.repeat(40) };
    const cards = [
      item('W'.repeat(40), wide),
      item('Maximiliaan-Alexander van den Broeckhove'),
      item('😀'.repeat(40), { printMessage: '🎄'.repeat(500) }),
      item('Jo', { printMessage: Array(11).fill('regel').join('\n') }),
      // joined emoji without a picture of their own: one character to the reader, but many pictures
      item('Jo', { printTitle: Array(30).fill('🎄').join('\u200D'), printMessage: Array(250).fill('😀').join('\u200D'), printClosing: Array(40).fill('🎁').join('\u200D'), printInstruction: Array(40).fill('🎁').join('\u200D') }),
    ];
    const pages = await readPdf(await printPdf(cards));
    // the boxes of the design: x from, to, y from, to (docs/design/card.md)
    const inside = { front: [8, 97, 113, 141], left: [13, 93, 23.5, 131], right: [13, 93, 22.5, 53] };
    pages.forEach((page, i) => {
      Object.entries(inside).forEach(([name, [x0, x1, y0, y1]], k) => {
        const boxes = page.boxes[k];
        assert.ok(boxes.length > 0, `card ${i} ${name}`);
        for (const b of boxes) {
          assert.ok(b.x0 >= x0 - 0.1 && b.x1 <= x1 + 0.1 && b.y0 >= y0 && b.y1 <= y1, `card ${i} ${name} ${JSON.stringify(b)}`);
          assert.ok(b.size >= 10.99, `card ${i} ${name} ${b.size} pt`);
        }
        boxes.forEach((b, n) => {
          for (const o of boxes.slice(n + 1)) {
            const over = Math.min(b.x1, o.x1) - Math.max(b.x0, o.x0) > 0.2 && Math.min(b.y1, o.y1) - Math.max(b.y0, o.y0) > 0.2;
            assert.ok(!over, `card ${i} ${name}: ${JSON.stringify(b)} overlaps ${JSON.stringify(o)}`);
          }
        });
      });
    });
    assert.equal(pages[4].boxes[0].length, 30, 'every joined picture is there');
    assert.ok((await printWarnings(cards[4].texts)).some((w) => /The message is too long/.test(w)));
    const cut = await printWarnings(cards[0].texts);
    assert.ok(cut.some((w) => /The message is too long .*cut off/.test(w)), cut.join('\n'));
    assert.match(pages[0].text, /…/);
    assert.deepEqual(await printWarnings(cards[1].texts), []);
    assert.match(pages[1].text, /Maximiliaan-Alexander van den Broeckhove!/);
    assert.deepEqual(await printWarnings(cards[3].texts), []);
  });

  it('turns the two top panels 180 degrees and leaves the bottom two upright', async () => {
    const [page] = await readPdf(await printPdf([item('Anna')]));
    const placed = page.content.split(/^Q$/m).slice(0, 4).map((p) => /q (-?1) 0 0 (-?1) ([\d.]+) ([\d.]+) cm/.exec(p)!.slice(1).map(Number));
    const [w, h] = [595.276, 841.89];
    // front bottom right, inside left top right, inside right top left, back bottom left; a turned one starts at its top right corner
    const want = [[1, 1, w / 2, 0], [-1, -1, w, h], [-1, -1, w / 2, h], [1, 1, 0, 0]];
    placed.forEach((m, i) => m.forEach((v, k) => assert.ok(Math.abs(v - want[i][k]) < 0.01, `panel ${i}: ${m}`)));
  });

  it('prints HTML as text and drops control characters, and names what the fonts do not have', async () => {
    const texts = item('<b>x</b> & \u0000\u202E"y"').texts;
    const [page] = await readPdf(await printPdf([{ texts, scene: 'porch', url: URL_A }]));
    assert.match(page.text.replace(/\s+/g, ' '), /<b>x<\/b> & "y"!/);
    const odd = item('李 Ạnna');
    assert.match((await readPdf(await printPdf([odd])))[0].text, /Anna!/);
    const warnings = await printWarnings(odd.texts);
    assert.ok(warnings.some((w) => w.includes('leaves out "李"')));
    assert.ok(warnings.some((w) => w.includes('"Ạ" (printed as "A")')));
    // a name of which nothing is left must not break anything either
    assert.equal((await readPdf(await printPdf([item('李', { printTitle: '{name}' })]))).length, 1);
    assert.ok((await printWarnings(item('李', { printTitle: '{name}' }).texts)).some((w) => /title is empty/.test(w)));
  });

  it('draws emoji: joined ones, skin tones, flags, keycaps, and the parts of an unknown family', async () => {
    assert.deepEqual(emojiFiles('👨‍👩‍👧‍👦'), ['1f468-200d-1f469-200d-1f467-200d-1f466']);
    assert.deepEqual(emojiFiles('👍🏽'), ['1f44d-1f3fd']);
    assert.deepEqual(emojiFiles('🇧🇪'), ['1f1e7-1f1ea']);
    assert.deepEqual(emojiFiles('❤️'), ['2764']);
    assert.deepEqual(emojiFiles('1️⃣'), ['31-20e3']);
    assert.deepEqual(emojiFiles('🎄\u200D🎁'), ['1f384', '1f381']); // two pieces: a line may end between them
    assert.equal(emojiFiles('../../package'), null);
    const [page] = await readPdf(await printPdf([item('👍🏽🇧🇪', { printMessage: 'Dag ❤️ en © en 1' })]));
    assert.deepEqual(page.emoji, ['1f44d_1f3fd', '1f1e7_1f1ea', '2764']);
    assert.match(page.text, /© en 1/);
    assert.deepEqual(await printWarnings(item('👍🏽🇧🇪').texts), []);
    assert.match(emojiDrawing('1f384').ops, / c\n/);
    assert.equal(pathOps('M1 2h3a1 1 0 012 0z'), '1 2 m\n4 2 l\n4 1.448 4.448 1 5 1 c\n5.552 1 6 1.448 6 2 c\nh');
  });
});

describe('runtime files', () => {
  it('has what the PDF needs in the production dependencies, pinned, and in the image', () => {
    const pkg = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as { dependencies: Record<string, string> };
    for (const dep of ['pdf-lib', '@pdf-lib/fontkit', '@twemoji/svg', '@fontsource/fraunces', '@fontsource/alegreya-sans']) assert.match(pkg.dependencies[dep] ?? '', /^\d+\.\d+\.\d+$/, dep);
    assert.match(readFileSync(path.join(ROOT, 'Dockerfile'), 'utf8'), /^COPY design\/print \.\/design\/print$/m);
  });
});

// ---------- a real server ----------

const freePort = (): Promise<number> =>
  new Promise((resolve, reject) => {
    const s = createServer();
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address() as { port: number };
      s.close(() => resolve(port));
    });
    s.on('error', reject);
  });

describe('printed cards on a running server', () => {
  const PUBLIC = ['card.example', 'second-card.example'];
  const password = 'test-password-for-cards-1234';
  const ID = '0a1b2c3d';
  let child: ChildProcess;
  let local = '';
  let port = 0;
  let dataDir: string;
  let cookie = '';
  let csrf = '';

  const call = (p: string, headers: Record<string, string> = {}, body?: string): Promise<{ status: number; headers: Record<string, string | string[] | undefined>; body: Buffer }> =>
    new Promise((resolve, reject) => {
      const req = request({ host: '127.0.0.1', port, method: body === undefined ? 'GET' : 'POST', path: p, headers: { Host: local, ...headers } }, (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (d: Buffer) => chunks.push(d));
        res.on('end', () => resolve({ status: res.statusCode!, headers: res.headers, body: Buffer.concat(chunks) }));
      });
      req.on('error', reject);
      req.end(body);
    });
  const form = (p: string, fields: Record<string, string>, origin = `http://${local}`) =>
    call(p, { Origin: origin, Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' }, new URLSearchParams(fields).toString());
  const page = async (p: string) => (await call(p, { Cookie: cookie })).body.toString('utf8');

  before(async () => {
    dataDir = mkdtempSync(path.join(tmpdir(), 'print-test-'));
    writeFileSync(
      path.join(dataDir, 'recipients.json'),
      JSON.stringify({
        version: 1,
        recipients: [
          { id: ID, name: 'Zoë "<x>"', token: TOKEN, createdAt: '' },
          { id: '0a1b2c3e', name: '李', token: 'bbbbbbbbbbbbbbbbbbbbbb', createdAt: '', scene: 'office', cardHost: 'steven-card' },
        ],
      }),
    );
    port = await freePort();
    local = `127.0.0.1:${port}`;
    child = spawn(process.execPath, ['--experimental-strip-types', '--disable-warning=ExperimentalWarning', 'server/index.ts'], {
      cwd: ROOT,
      env: {
        PATH: process.env.PATH,
        ADMIN_PASSWORD: password,
        DATA_DIR: dataDir,
        PORT: String(port),
        HOST: '127.0.0.1',
        PUBLIC_BASE_URL: `https://${PUBLIC[0]}/play/`,
        PUBLIC_HOST: PUBLIC[0],
        PUBLIC_ALIASES: PUBLIC[1],
        CARD_HOSTS: `steven-card=${PUBLIC[1]}`,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    await new Promise<void>((resolve, reject) => {
      let out = '';
      child.stdout!.on('data', (d: Buffer) => {
        out += d;
        if (out.includes('listening')) resolve();
      });
      child.stderr!.on('data', (d: Buffer) => (out += d));
      child.on('exit', (code) => reject(new Error(`server exited ${code}: ${out}`)));
    });
    const login = await form('/admin/login', { password });
    assert.equal(login.status, 303);
    cookie = String(login.headers['set-cookie']).split(';')[0];
    csrf = /name="csrf" value="([^"]+)"/.exec(await page('/admin'))![1];
  });

  after(() => {
    child?.kill('SIGTERM');
    rmSync(dataDir, { recursive: true, force: true });
  });

  it('downloads one card and all cards, never cached, with safe file names', async () => {
    const one = await call(`/admin/recipients/${ID}/card.pdf`, { Cookie: cookie });
    assert.equal(one.status, 200);
    assert.equal(one.headers['content-type'], 'application/pdf');
    assert.equal(one.headers['cache-control'], 'no-store');
    assert.equal(one.headers['content-disposition'], `attachment; filename="card-zoe-x-${ID}.pdf"`);
    assert.equal((await readPdf(one.body)).length, 1);
    const all = await call('/admin/cards.pdf', { Cookie: cookie });
    assert.equal(all.headers['content-disposition'], 'attachment; filename="cards-all.pdf"');
    const pages = await readPdf(all.body);
    assert.equal(pages.length, 2);
    assert.match(pages[1].text, /Een kaartje voor/);
    // each page has the code of its own recipient's link, on their own card host
    [`https://${PUBLIC[0]}/play/#${TOKEN}`, `https://${PUBLIC[1]}/play/#bbbbbbbbbbbbbbbbbbbbbb`].forEach((url, i) => {
      const runs = [...pages[i].content.matchAll(/^(\d+) (\d+) (\d+) 1 re$/gm)].map((m) => m.slice(1).map(Number));
      assert.deepEqual(runs, cardQr(url).runs);
    });
    assert.equal((await call('/admin/recipients/ffffffff/card.pdf', { Cookie: cookie })).status, 404);
  });

  it('needs the login, and does not exist on a public name', async () => {
    for (const p of [`/admin/recipients/${ID}/card.pdf`, '/admin/cards.pdf', '/admin/folding', '/admin/print/gift.png']) {
      assert.equal((await call(p)).status, 401, p);
      for (const name of PUBLIC) {
        for (const headers of [{ Host: name }, { Host: local, 'X-Forwarded-Host': name }] as Record<string, string>[]) {
          const res = await call(p, { ...headers, Cookie: cookie });
          assert.equal(res.status, 404, `${name}${p}`);
          assert.equal(res.body.length, 0);
        }
      }
      assert.equal((await call(p, { Host: 'other.example', Cookie: cookie })).status, 421);
    }
    assert.equal((await call('/admin/cards', { Cookie: cookie })).status, 404, 'the old print page is gone');
  });

  it('has the four fields with their defaults in grey, saves them, and warns', async () => {
    const before = await page(`/admin/recipients/${ID}`);
    assert.match(before, /<legend>Printed card<\/legend>/);
    assert.match(before, /name="printTitle"[^>]*value="" placeholder="Vrolijk kerstfeest, Zoë &quot;&lt;x&gt;&quot;!"/);
    assert.match(before, /<textarea id="printMessage"[^>]*placeholder="Eerst wat ruimen[^"]*blij gezicht!"><\/textarea>/);
    assert.match(before, new RegExp(`href="/admin/recipients/${ID}/card\\.pdf"`));
    assert.doesNotMatch(before, /id="print-warnings"/);
    const fields = { csrf, greeting: '', difficulty: 'normal', message: '', from: '' };
    const save = await form(`/admin/recipients/${ID}`, { ...fields, printTitle: '', printMessage: 'W'.repeat(500), printClosing: '<i>Dag</i>', printInstruction: '' });
    assert.equal(save.status, 303);
    const after = await page(`/admin/recipients/${ID}`);
    assert.match(after, /id="print-warnings".*The message is too long/s);
    assert.match(after, /name="printClosing"[^>]*value="&lt;i&gt;Dag&lt;\/i&gt;"/);
    const bad = await form(`/admin/recipients/${ID}`, { ...fields, printTitle: 'y'.repeat(61) });
    assert.equal(bad.status, 400);
    assert.match(bad.body.toString(), /printed card&#39;s title is longer than 60.*value="y{61}"/s);
    assert.equal((await form(`/admin/recipients/${ID}`, { ...fields, csrf: 'x', printTitle: 'Dag' })).status, 403);
    assert.equal((await form(`/admin/recipients/${ID}`, { ...fields, printTitle: 'Dag' }, `https://${PUBLIC[0]}`)).status, 403);
    const stored = JSON.parse(readFileSync(path.join(dataDir, 'recipients.json'), 'utf8')).recipients[0];
    assert.equal(stored.token, TOKEN);
    assert.ok(!('printTitle' in stored));
    // every field at its longest, in emoji, still fits in one form
    const full = Object.fromEntries(PRINT_FIELDS.map((k) => [k, '🎄'.repeat(PRINT_LIMITS[k])]));
    const most = { cardTitle: '🎄'.repeat(60), cardEyebrow: '🎄'.repeat(40), greeting: '🎄'.repeat(200), message: '🎄'.repeat(280), from: '🎄'.repeat(40) };
    assert.equal((await form(`/admin/recipients/${ID}`, { ...fields, ...most, ...full })).status, 303);
  });

  it('lists a download per recipient, one for all, the warnings and the folding guide', async () => {
    const list = await page('/admin');
    assert.match(list, /href="\/admin\/cards\.pdf"/);
    assert.match(list, /href="\/admin\/recipients\/0a1b2c3e\/card\.pdf"/);
    assert.match(list, /Printed card: [^<]*leaves out &quot;李&quot;/);
    const guide = await call('/admin/folding', { Cookie: cookie });
    const html = guide.body.toString();
    assert.equal(html.match(/<svg viewBox="-16/g)?.length, 6);
    assert.match(html, /100 %.*one-sided.*A4/s);
    assert.doesNotMatch(html, /<script/);
    for (const [, src] of html.matchAll(/href="(\/admin\/print\/[^"]+)"/g)) {
      const pic = await call(src, { Cookie: cookie });
      assert.equal(pic.status, 200, src);
      assert.match(String(pic.headers['content-type']), /^image\//);
    }
    assert.equal((await call('/admin/print/living-room.jpg', { Cookie: cookie })).status, 404, 'only the pictures of the guide');
  });
});
