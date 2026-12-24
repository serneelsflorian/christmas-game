// Run with `npm test`. F6: photo checks and metadata stripping, the multipart parser, and against a
// real server process: the game API (POST <game>/api/level and /api/photo) and the admin edit flow.

import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { MultipartError, multipartBoundary, parseMultipart } from './multipart.ts';
import { cleanPhoto, detectPhotoType, exifOrientation, PHOTO_MAX_BYTES, PhotoError } from './photo.ts';
import { rateKey } from './internet.ts';
import { customTitle, fillName, startCardTexts } from '../src/levelConfig.ts';
import { levelOf, validateCardEyebrow, validateCardTitle, validateFrom, validateGreeting, validateMessage, ValidationError, type Recipient } from './store.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// 2 x 2 pixel images (made with Pillow), the base of the metadata fixtures below.
const JPEG = Buffer.from(
  '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAACAAIDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDxGiiitjI//9k=',
  'base64',
);
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGPkEpFjYGBgYmBgYGBgAAAC5gBAXKUgWwAAAABJRU5ErkJggg==', 'base64');
const WEBP = Buffer.from('UklGRh4AAABXRUJQVlA4TBEAAAAvAUAAAAdQiirUo/+BiOh/AAA=', 'base64');

const SECRET = 'SECRET-GPS-51.05N';

function jpegSegment(marker: number, payload: Buffer): Buffer {
  const head = Buffer.from([0xff, marker, 0, 0]);
  head.writeUInt16BE(payload.length + 2, 2);
  return Buffer.concat([head, payload]);
}

/** An EXIF APP1 payload (little-endian) with an orientation tag and a Make tag holding SECRET. */
function exifPayload(orientation: number): Buffer {
  const make = Buffer.from(`${SECRET}\0`, 'latin1');
  const t = Buffer.alloc(8 + 2 + 2 * 12 + 4);
  t.write('II', 0, 'latin1');
  t.writeUInt16LE(42, 2);
  t.writeUInt32LE(8, 4);
  t.writeUInt16LE(2, 8);
  // Make (0x010F), ASCII, count, offset to the string after the IFD
  t.writeUInt16LE(0x010f, 10);
  t.writeUInt16LE(2, 12);
  t.writeUInt32LE(make.length, 14);
  t.writeUInt32LE(t.length, 18);
  // Orientation (0x0112), SHORT, 1, value
  t.writeUInt16LE(0x0112, 22);
  t.writeUInt16LE(3, 24);
  t.writeUInt32LE(1, 26);
  t.writeUInt16LE(orientation, 30);
  return Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), t, make]);
}

/** The JPEG fixture with EXIF (orientation 6 + secret), a comment, XMP and a trailing "motion photo" video. */
function jpegWithMetadata(): Buffer {
  const app0End = 4 + JPEG.readUInt16BE(4); // SOI, then the JFIF APP0 segment
  return Buffer.concat([
    JPEG.subarray(0, app0End),
    jpegSegment(0xe1, exifPayload(6)),
    jpegSegment(0xfe, Buffer.from(SECRET, 'latin1')),
    jpegSegment(0xe1, Buffer.from(`http://ns.adobe.com/xap/1.0/\0<x:xmpmeta>${SECRET}</x:xmpmeta>`, 'latin1')),
    jpegSegment(0xed, Buffer.from(`Photoshop 3.0\0${SECRET}`, 'latin1')),
    JPEG.subarray(app0End),
    Buffer.from(`ftypmp42 ${SECRET} trailing video \xff\xd9`, 'latin1'),
  ]);
}

function pngChunk(type: string, data: Buffer): Buffer {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, 'latin1');
  return Buffer.concat([head, data, Buffer.alloc(4)]); // CRC not checked by the cleaner
}

function webpChunk(fourcc: string, data: Buffer): Buffer {
  const head = Buffer.alloc(8);
  head.write(fourcc, 0, 'latin1');
  head.writeUInt32LE(data.length, 4);
  return Buffer.concat([head, data, Buffer.alloc(data.length & 1)]);
}

function riff(chunks: Buffer[]): Buffer {
  const body = Buffer.concat(chunks);
  const head = Buffer.alloc(12);
  head.write('RIFF', 0, 'latin1');
  head.writeUInt32LE(4 + body.length, 4);
  head.write('WEBP', 8, 'latin1');
  return Buffer.concat([head, body]);
}

const has = (buf: Buffer, text: string) => buf.includes(Buffer.from(text, 'latin1'));

describe('photo type detection and cleaning (server/photo.ts)', () => {
  it('recognises JPEG, PNG and WebP by their first bytes only', () => {
    assert.equal(detectPhotoType(JPEG), 'jpg');
    assert.equal(detectPhotoType(PNG), 'png');
    assert.equal(detectPhotoType(WEBP), 'webp');
    for (const other of ['<svg xmlns="http://www.w3.org/2000/svg"/>', 'GIF89a......', '%PDF-1.4', '']) {
      assert.equal(detectPhotoType(Buffer.from(other)), null, other);
    }
  });

  it('refuses other types, empty files, damaged files and files over 8 MB', () => {
    assert.throws(() => cleanPhoto(Buffer.from('<svg/>')), PhotoError);
    assert.throws(() => cleanPhoto(Buffer.alloc(0)), PhotoError);
    assert.throws(() => cleanPhoto(JPEG.subarray(0, 300)), PhotoError);
    assert.throws(() => cleanPhoto(PNG.subarray(0, 40)), PhotoError);
    assert.throws(() => cleanPhoto(WEBP.subarray(0, 20)), PhotoError);
    const huge = Buffer.concat([JPEG, Buffer.alloc(PHOTO_MAX_BYTES)]);
    assert.throws(() => cleanPhoto(huge), /larger than 8 MB/);
  });

  it('keeps clean images byte for byte', () => {
    assert.deepEqual(cleanPhoto(JPEG).data, JPEG);
    assert.deepEqual(cleanPhoto(PNG).data, PNG);
    assert.deepEqual(cleanPhoto(WEBP).data, WEBP);
  });

  it('strips EXIF, comments and trailing data from a JPEG but keeps the orientation', () => {
    const dirty = jpegWithMetadata();
    assert.ok(has(dirty, SECRET));
    assert.equal(exifOrientation(exifPayload(6)), 6);
    const { ext, type, data } = cleanPhoto(dirty);
    assert.equal(ext, 'jpg');
    assert.equal(type, 'image/jpeg');
    assert.ok(!has(data, SECRET), 'no metadata left');
    assert.ok(!has(data, 'ftypmp42'), 'nothing after the end of the image');
    assert.deepEqual(data.subarray(-2), Buffer.from([0xff, 0xd9]));
    // a fresh minimal EXIF block with only the orientation, after the JFIF APP0
    const app1 = data.indexOf(Buffer.from('Exif\0\0', 'latin1'));
    assert.ok(app1 > 0);
    assert.ok(data.indexOf(Buffer.from('JFIF', 'latin1')) < app1);
    assert.equal(exifOrientation(data.subarray(app1, app1 + 32)), 6);
    // the image data itself is untouched: the cleaned file without the new block is the original
    const withoutExif = Buffer.concat([data.subarray(0, app1 - 4), data.subarray(app1 + 32)]);
    assert.deepEqual(withoutExif, JPEG);
  });

  it('strips text, EXIF and time chunks and trailing data from a PNG', () => {
    const iend = PNG.length - 12;
    const dirty = Buffer.concat([
      PNG.subarray(0, 33), // signature + IHDR
      pngChunk('tEXt', Buffer.from(`Author\0${SECRET}`, 'latin1')),
      pngChunk('eXIf', exifPayload(1).subarray(6)),
      pngChunk('iTXt', Buffer.from(`XML:com.adobe.xmp\0\0\0\0\0${SECRET}`, 'latin1')),
      PNG.subarray(33, iend),
      pngChunk('tIME', Buffer.alloc(7)),
      PNG.subarray(iend),
      Buffer.from(SECRET),
    ]);
    const { data } = cleanPhoto(dirty);
    assert.ok(!has(data, SECRET));
    assert.deepEqual(data, PNG);
  });

  it('rewrites JFIF to its bare form (no thumbnail) and drops JFXX', () => {
    const app0End = 4 + JPEG.readUInt16BE(4);
    const jfifThumb = Buffer.concat([JPEG.subarray(6, 6 + 12), Buffer.from([1, 1, 9, 9, 9])]); // 1x1 thumbnail
    const dirty = Buffer.concat([
      JPEG.subarray(0, 2),
      jpegSegment(0xe0, jfifThumb),
      jpegSegment(0xe0, Buffer.from(`JFXX\0\x10${SECRET}`, 'latin1')),
      JPEG.subarray(app0End),
    ]);
    const { data } = cleanPhoto(dirty);
    assert.ok(!has(data, SECRET) && !has(data, 'JFXX'));
    assert.deepEqual(data, JPEG, 'the same 16-byte JFIF header as the clean fixture');
  });

  it('keeps only allow-listed PNG chunks', () => {
    const dirty = Buffer.concat([PNG.subarray(0, 33), pngChunk('prVt', Buffer.from(SECRET)), pngChunk('sPLT', Buffer.from(SECRET)), PNG.subarray(33)]);
    assert.deepEqual(cleanPhoto(dirty).data, PNG);
  });

  it('strips EXIF and XMP chunks from a WebP and clears their VP8X flags', () => {
    const vp8l = WEBP.subarray(12);
    const vp8x = Buffer.alloc(10);
    vp8x[0] = 0x04 | 0x08; // XMP + EXIF
    const dirty = riff([webpChunk('VP8X', vp8x), vp8l, webpChunk('EXIF', exifPayload(1)), webpChunk('XMP ', Buffer.from(SECRET))]);
    assert.ok(has(dirty, SECRET));
    const { ext, data } = cleanPhoto(dirty);
    assert.equal(ext, 'webp');
    assert.ok(!has(data, SECRET));
    assert.deepEqual(data, riff([webpChunk('VP8X', Buffer.alloc(10)), vp8l]));
    assert.equal(data.readUInt32LE(4), data.length - 8);
    // unknown chunks go too; ICC, alpha and animation flags stay
    const flags = Buffer.alloc(10);
    flags[0] = 0x20 | 0x10 | 0x08 | 0x04 | 0x02 | 0x01 | 0xc0;
    const odd = riff([webpChunk('VP8X', flags), webpChunk('ICCP', Buffer.from('icc')), vp8l, webpChunk('ZZZZ', Buffer.from(SECRET))]);
    const keptFlags = Buffer.alloc(10);
    keptFlags[0] = 0x20 | 0x10 | 0x02;
    assert.deepEqual(cleanPhoto(odd).data, riff([webpChunk('VP8X', keptFlags), webpChunk('ICCP', Buffer.from('icc')), vp8l]));
  });
});

describe('multipart parser (server/multipart.ts)', () => {
  it('reads fields and a file', () => {
    const b = 'XyZ123';
    assert.equal(multipartBoundary(`multipart/form-data; boundary=${b}`), b);
    assert.equal(multipartBoundary('multipart/form-data; boundary="a b"'), 'a b');
    assert.equal(multipartBoundary('application/x-www-form-urlencoded'), null);
    const body = Buffer.concat([
      Buffer.from(`--${b}\r\nContent-Disposition: form-data; name="csrf"\r\n\r\ntok\r\n`),
      Buffer.from(`--${b}\r\nContent-Disposition: form-data; name="photo"; filename="a.jpg"\r\nContent-Type: image/jpeg\r\n\r\n`),
      JPEG,
      Buffer.from(`\r\n--${b}--\r\n`),
    ]);
    const form = parseMultipart(body, b);
    assert.equal(form.fields.get('csrf'), 'tok');
    assert.deepEqual(form.files.get('photo')?.data, JPEG);
    assert.equal(form.files.get('photo')?.filename, 'a.jpg');
  });

  it('refuses malformed bodies and too many parts', () => {
    assert.throws(() => parseMultipart(Buffer.from('garbage'), 'b'), MultipartError);
    assert.throws(() => parseMultipart(Buffer.from('--b\r\nContent-Disposition: form-data; name="x"\r\n\r\nno end'), 'b'), MultipartError);
    const many = Array.from({ length: 12 }, (_, i) => `--b\r\nContent-Disposition: form-data; name="f${i}"\r\n\r\nv\r\n`).join('') + '--b--';
    assert.throws(() => parseMultipart(Buffer.from(many), 'b'), /Too many/);
  });
});

describe('rate limit key', () => {
  it('keeps IPv4 and groups IPv6 by /64', () => {
    assert.equal(rateKey('203.0.113.7'), '203.0.113.7');
    assert.equal(rateKey('::ffff:203.0.113.7'), '203.0.113.7');
    assert.equal(rateKey('2001:db8:aa:1:1234::1'), '2001:db8:aa:1::/64');
    assert.equal(rateKey('2001:0db8:00aa:0001:ffff:ffff:ffff:ffff'), '2001:db8:aa:1::/64');
    assert.equal(rateKey('2001:db8::1'), '2001:db8:0:0::/64');
  });
});

describe('greeting and message rules', () => {
  it('normalises whitespace and keeps line breaks only in the message', () => {
    assert.equal(validateGreeting('  Hello \n  there  '), 'Hello there');
    assert.equal(validateMessage(' Dear Anna,\r\n\r\n\r\n\r\nLove,\tFlorian  '), 'Dear Anna,\n\nLove, Florian');
  });
  it('refuses control characters, bidi overrides and over-long text', () => {
    assert.throws(() => validateGreeting('a\u202Eb'), ValidationError);
    assert.throws(() => validateMessage('a\u0007b'), ValidationError);
    assert.throws(() => validateGreeting('x'.repeat(201)), ValidationError);
    assert.throws(() => validateMessage('x'.repeat(281)), /longer than 280/);
    assert.equal(validateMessage('🎄'.repeat(280)).length, 560); // counted in characters, not UTF-16 units
    assert.equal(validateMessage('1\n2\n3\n4\n5'), '1\n2\n3\n4\n5'); // 4 line breaks
    assert.throws(() => validateMessage('1\n2\n3\n4\n5\n6'), /more than 4 line breaks/);
    assert.throws(() => validateMessage('1\n\n2\n\n3\n'.repeat(1) + '\n4'), /line breaks/);
  });
});

describe('"from" (signature name) rules', () => {
  it('trims and collapses whitespace; empty means the default', () => {
    assert.equal(validateFrom('  Florian \n en  Sofie '), 'Florian en Sofie');
    assert.equal(validateFrom('   '), '');
  });
  it('allows 40 characters (code points), refuses more, control characters and bidi overrides', () => {
    assert.equal(validateFrom('x'.repeat(40)), 'x'.repeat(40));
    assert.equal(validateFrom('🎄'.repeat(40)).length, 80);
    assert.throws(() => validateFrom('x'.repeat(41)), /longer than 40/);
    assert.throws(() => validateFrom('Flo\u0007rian'), ValidationError);
    assert.throws(() => validateFrom('Flo\u202Erian'), ValidationError);
    assert.throws(() => validateFrom('Flo\u200Brian'), ValidationError); // zero-width space
    assert.throws(() => validateFrom('Flo\u200Frian'), ValidationError); // right-to-left mark
    assert.throws(() => validateFrom('Flo\u00ADrian'), ValidationError); // soft hyphen
    assert.equal(validateFrom('Papa \u{1F468}\u200D\u{1F467}'), 'Papa \u{1F468}\u200D\u{1F467}'); // ZWJ emoji are fine
  });
  it('is in the level only when set, and a malformed stored value counts as not set', () => {
    const r: Recipient = { id: '0a1b2c3d', name: 'Anna', token: 'q8KxZ0vR3mTfLw9JpYc2aA', createdAt: '' };
    assert.equal('from' in levelOf(r), false);
    assert.equal('from' in levelOf({ ...r, from: '' }), false);
    assert.equal('from' in levelOf({ ...r, from: 42 }), false);
    assert.equal(levelOf({ ...r, from: 'Papa' }).from, 'Papa');
  });
});

describe('start card title and small line (F22)', () => {
  const r: Recipient = { id: '0a1b2c3d', name: 'Anna', token: 'q8KxZ0vR3mTfLw9JpYc2aA', createdAt: '' };
  it('are one line with a limit; joined emoji and accents are fine', () => {
    assert.equal(validateCardTitle('  Hi \n {name}  '), 'Hi {name}');
    assert.equal(validateCardTitle('Zoe\u0308 \u{1F468}\u200D\u{1F467}'), 'Zo\u00EB \u{1F468}\u200D\u{1F467}');
    assert.equal(validateCardTitle('🎄'.repeat(60)).length, 120);
    assert.throws(() => validateCardTitle('x'.repeat(61)), /The title is longer than 60/);
    assert.equal(validateCardEyebrow('x'.repeat(40)).length, 40);
    assert.throws(() => validateCardEyebrow('x'.repeat(41)), /longer than 40/);
    for (const bad of ['a\u0007b', 'a\u202Eb', 'a\u200Fb']) {
      assert.throws(() => validateCardTitle(bad), ValidationError);
      assert.throws(() => validateCardEyebrow(bad), ValidationError);
    }
  });
  it('are in the level only when set', () => {
    const before = JSON.stringify(levelOf(r));
    assert.equal(JSON.stringify(levelOf({ ...r, cardTitle: '', cardEyebrow: 42 })), before);
    assert.equal(levelOf({ ...r, cardTitle: 'Hi {name}' }).cardTitle, 'Hi {name}');
    assert.equal(levelOf({ ...r, cardEyebrow: 'For' }).cardEyebrow, 'For');
  });
  it('{name} is filled in once, whatever the name holds', () => {
    assert.equal(fillName('{name} and {name}', 'Bo'), 'Bo and Bo');
    for (const name of ['$&', '$1$`', '{name}', '<b>', '\\']) assert.equal(fillName('Hi {name}!', name), `Hi ${name}!`);
    assert.equal(fillName('{ name } {nam}', 'Bo'), '{ name } {nam}');
  });
  it('the card has the own texts, or exactly the standard ones', () => {
    const std = { defaultGreeting: 'Std' };
    const own = { ownTitle: true };
    const none = { ownTitle: false };
    assert.deepEqual(startCardTexts({ name: 'Anna 🎄', greeting: ' ' }, std), {
      eyebrow: 'Een kerstkaartje voor jou',
      title: 'Vrolijk kerstfeest, Anna 🎄!',
      body: 'Std',
      ...none,
    });
    assert.deepEqual(startCardTexts({ name: '', greeting: '' }, std), { eyebrow: 'Een kerstkaartje', title: 'Vrolijk kerstfeest!', body: 'Std', ...none });
    assert.deepEqual(startCardTexts({ name: 'Bo', greeting: 'Dear {name}', cardTitle: 'Go {name}', cardEyebrow: 'To {name}' }, std), {
      eyebrow: 'To Bo',
      title: 'Go Bo',
      body: 'Dear Bo',
      ...own,
    });
  });
  it("a scene's own title and small line come after the recipient's; with {name} not in the demo", () => {
    const scene = { defaultGreeting: 'Std', cardTitle: 'Hi {name}!', cardEyebrow: 'A card for you' };
    const pick = (lv: object, sc = scene) => {
      const t = startCardTexts({ name: 'Bo', greeting: '', ...lv }, sc);
      return [t.eyebrow, t.title, t.ownTitle];
    };
    assert.deepEqual(pick({}), ['A card for you', 'Hi Bo!', true]);
    assert.deepEqual(pick({ cardTitle: 'Yo', cardEyebrow: ' ' }), ['', 'Yo', true]);
    assert.deepEqual(pick({ cardTitle: 'Yo', cardEyebrow: 'For {name}' }), ['For Bo', 'Yo', true]);
    assert.deepEqual(pick({ cardTitle: 'Yo' }, { defaultGreeting: 'Std' } as typeof scene), ['', 'Yo', true]);
    assert.deepEqual(pick({}, { defaultGreeting: 'Std', cardTitle: 'Hi!' } as typeof scene), ['', 'Hi!', true]);
    assert.deepEqual(pick({ name: '' }), ['A card for you', 'Vrolijk kerstfeest!', false]);
    assert.deepEqual(pick({ name: '' }, { ...scene, cardTitle: 'Hi there!' }), ['A card for you', 'Hi there!', true]);
  });
  it('an emoji at the end of an own title stays with the last word, on the card only', () => {
    const shown = (cardTitle: string, name = 'Bo') => startCardTexts({ name, greeting: '', cardTitle }, { defaultGreeting: '' }).title;
    assert.equal(shown('Well done Bo 🎄'), 'Well done Bo\u00A0🎄');
    assert.equal(shown('Well done 🎄 🎁'), 'Well done\u00A0🎄\u00A0🎁');
    assert.equal(shown('Hi ❤️'), 'Hi\u00A0❤️');
    assert.equal(shown('Hi \u{1F468}\u{1F3FD}\u200D\u{1F467}'), 'Hi\u00A0\u{1F468}\u{1F3FD}\u200D\u{1F467}');
    assert.equal(shown('Hi 🇧🇪'), 'Hi\u00A0🇧🇪');
    assert.equal(shown('🎄 for you 2'), '🎄 for you 2');
    assert.equal(shown('Hi {name}', 'Bo 🎁'), 'Hi Bo\u00A0🎁');
    assert.equal(customTitle({ name: 'Bo', cardTitle: 'Hi {name} 🎄' }), 'Hi Bo 🎄', 'the tab title has the plain space');
    assert.equal(customTitle({ name: 'Bo' }), '');
  });
});

// ---------- against a real server ----------

const freePort = (): Promise<number> =>
  new Promise((resolve, reject) => {
    const s = createServer();
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address() as { port: number };
      s.close(() => resolve(port));
    });
    s.on('error', reject);
  });

interface Raw {
  status: number;
  headers: Record<string, string | string[] | undefined>;
  body: Buffer;
}

describe('game API and admin edit flow on a running server', () => {
  const PUBLIC = 'card.example';
  const password = 'test-password-for-levels-1234';
  const TOKEN = 'q8KxZ0vR3mTfLw9JpYc2aA';
  const OTHER = 'Zm9vYmFyYmF6cXV4MTIzNA';
  const ID = '0a1b2c3d';
  let child: ChildProcess;
  let base: string;
  let host: string;
  let dataDir: string;
  let cookie = '';
  let csrf = '';
  let ipCounter = 0;
  /** A fresh client address for each test, so the per-client rate limit of one test does not leak into another. */
  const nextIp = () => `198.51.100.${++ipCounter}`;

  before(async () => {
    dataDir = mkdtempSync(path.join(tmpdir(), 'level-test-'));
    mkdirSync(dataDir, { recursive: true });
    writeFileSync(
      path.join(dataDir, 'recipients.json'),
      JSON.stringify({
        version: 1,
        futureTopLevel: 'kept',
        recipients: [
          { id: ID, name: 'Anna <3', token: TOKEN, createdAt: '2026-12-20T10:00:00.000Z', futureField: { a: 1 } },
          { id: 'ffff0000', name: 'Bram', token: OTHER, createdAt: '2026-12-20T10:00:00.000Z', difficulty: 'bogus', message: 42 },
        ],
      }),
    );
    const port = await freePort();
    host = `127.0.0.1:${port}`;
    base = `http://${host}`;
    child = spawn(process.execPath, ['--experimental-strip-types', '--disable-warning=ExperimentalWarning', 'server/index.ts'], {
      cwd: ROOT,
      env: {
        PATH: process.env.PATH,
        ADMIN_PASSWORD: password,
        DATA_DIR: dataDir,
        PORT: String(port),
        HOST: '127.0.0.1',
        PUBLIC_BASE_URL: `https://${PUBLIC}/play/`,
        PUBLIC_HOST: PUBLIC,
        TRUST_PROXY: '1',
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
    const login = await fetch(`${base}/admin/login`, {
      method: 'POST',
      redirect: 'manual',
      headers: { Origin: base, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ password }),
    });
    assert.equal(login.status, 303);
    cookie = login.headers.get('set-cookie')!.split(';')[0];
    const index = await (await fetch(`${base}/admin`, { headers: { Cookie: cookie } })).text();
    csrf = /name="csrf" value="([^"]+)"/.exec(index)![1];
  });

  after(() => {
    child?.kill('SIGTERM');
    rmSync(dataDir, { recursive: true, force: true });
  });

  // node:http, because fetch() can set neither Host nor a body on every method we test.
  const raw = (method: string, p: string, headers: Record<string, string>, body?: string | Buffer): Promise<Raw> =>
    new Promise((resolve, reject) => {
      const req = request({ host: '127.0.0.1', port: new URL(base).port, method, path: p, headers: { Host: host, ...headers } }, (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (d: Buffer) => chunks.push(d));
        res.on('end', () => resolve({ status: res.statusCode!, headers: res.headers, body: Buffer.concat(chunks) }));
      });
      req.on('error', reject);
      req.end(body);
    });

  const api = (endpoint: 'level' | 'photo', body: unknown, headers: Record<string, string> = {}) =>
    raw('POST', `/play/api/${endpoint}`, { 'Content-Type': 'application/json', 'CF-Connecting-IP': nextIp(), ...headers }, typeof body === 'string' ? body : JSON.stringify(body));

  const json = (r: Raw) => JSON.parse(r.body.toString('utf8')) as Record<string, unknown>;

  const recipientsFile = () => JSON.parse(readFileSync(path.join(dataDir, 'recipients.json'), 'utf8'));

  it('answers a known token with the level, never cached, no CORS', async () => {
    const r = await api('level', { token: TOKEN });
    assert.equal(r.status, 200);
    assert.equal(r.headers['cache-control'], 'no-store');
    assert.equal(r.headers['access-control-allow-origin'], undefined);
    assert.match(String(r.headers['content-type']), /^application\/json/);
    assert.deepEqual(json(r), { found: true, name: 'Anna <3', greeting: '', difficulty: 'normal', scene: 'living-room', race: true });
  });

  it('treats malformed stored fields as not set', async () => {
    assert.deepEqual(json(await api('level', { token: OTHER })), { found: true, name: 'Bram', greeting: '', difficulty: 'normal', scene: 'living-room', race: true });
  });

  it('gives unknown, malformed and missing tokens the very same answer', async () => {
    const answers = [];
    for (const body of [{ token: 'AAAAAAAAAAAAAAAAAAAAAA' }, { token: 'short' }, { token: `${TOKEN} ` }, { token: 5 }, {}, { token: 'x'.repeat(500) }]) {
      const r = await api('level', body);
      answers.push([r.status, r.body.toString(), r.headers['content-type'], r.headers['cache-control']]);
    }
    for (const a of answers) assert.deepEqual(a, [200, '{"found":false}', 'application/json; charset=utf-8', 'no-store']);
    const photo = await api('photo', { token: 'AAAAAAAAAAAAAAAAAAAAAA' });
    assert.equal(photo.status, 404);
    assert.equal(photo.body.toString(), '{"error":"not_found"}');
  });

  it('takes the token only from a JSON POST body', async () => {
    const ip = nextIp();
    const get = await raw('GET', `/play/api/level?token=${TOKEN}`, { 'CF-Connecting-IP': ip });
    assert.equal(get.status, 405);
    assert.equal(get.headers.allow, 'POST');
    const form = await raw('POST', '/play/api/level', { 'Content-Type': 'application/x-www-form-urlencoded', 'CF-Connecting-IP': ip }, `token=${TOKEN}`);
    assert.equal(form.status, 415);
    assert.equal((await api('level', '{"token":')).status, 400);
    assert.equal(json(await api('level', 'null')).found, false);
  });

  it('refuses bodies over 1 KB', async () => {
    const r = await api('level', JSON.stringify({ token: TOKEN, pad: 'x'.repeat(2000) }));
    assert.equal(r.status, 413);
  });

  it('refuses cross-site callers', async () => {
    assert.equal((await api('level', { token: TOKEN }, { Origin: 'https://evil.example' })).status, 403);
    assert.equal((await api('level', { token: TOKEN }, { 'Sec-Fetch-Site': 'cross-site' })).status, 403);
    assert.equal((await api('level', { token: TOKEN }, { Origin: base, 'Sec-Fetch-Site': 'same-origin' })).status, 200);
  });

  it('limits each client to 60 calls per 10 minutes, per client address', async () => {
    const ip = nextIp();
    for (let i = 0; i < 60; i++) {
      assert.equal((await api('level', { token: 'AAAAAAAAAAAAAAAAAAAAAA' }, { 'CF-Connecting-IP': ip })).status, 200);
    }
    const limited = await api('level', { token: TOKEN }, { 'CF-Connecting-IP': ip });
    assert.equal(limited.status, 429);
    assert.ok(Number(limited.headers['retry-after']) > 0);
    assert.equal(limited.headers['cache-control'], 'no-store');
    assert.equal((await api('photo', { token: TOKEN }, { 'CF-Connecting-IP': ip })).status, 429);
    assert.equal((await api('level', { token: TOKEN })).status, 200, 'another client is not affected');
  });

  it('is reachable on the public name, which still serves nothing outside /play', async () => {
    const r = await raw('POST', '/play/api/level', { Host: PUBLIC, 'Content-Type': 'application/json', 'CF-Connecting-IP': nextIp() }, JSON.stringify({ token: TOKEN }));
    assert.equal(r.status, 200);
    assert.equal(json(r).name, 'Anna <3');
    for (const p of ['/api/level', '/admin/recipients/0a1b2c3d', '/admin/recipients/0a1b2c3d/photo', '/healthz']) {
      const off = await raw('POST', p, { Host: PUBLIC, 'Content-Type': 'application/json', Cookie: cookie }, JSON.stringify({ token: TOKEN }));
      assert.equal(off.status, 404, p);
      assert.equal(off.body.length, 0, p);
    }
  });

  // ---------- admin ----------

  const adminForm = (p: string, fields: Record<string, string>) =>
    fetch(`${base}${p}`, {
      method: 'POST',
      redirect: 'manual',
      headers: { Origin: base, Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(fields),
    });

  const upload = (file: Buffer, name: string, withCsrf = true) => {
    const fd = new FormData();
    if (withCsrf) fd.set('csrf', csrf);
    fd.set('photo', new Blob([file]), name);
    return fetch(`${base}/admin/recipients/${ID}/photo`, { method: 'POST', redirect: 'manual', headers: { Origin: base, Cookie: cookie }, body: fd });
  };

  it('has an edit page per recipient, behind the login, with escaped values', async () => {
    assert.equal((await fetch(`${base}/admin/recipients/${ID}`, { redirect: 'manual' })).status, 401);
    const res = await fetch(`${base}/admin/recipients/${ID}`, { headers: { Cookie: cookie } });
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /Anna &lt;3: level and present/);
    assert.doesNotMatch(html, /Anna <3/);
    assert.match(html, /enctype="multipart\/form-data"/);
    assert.equal((await fetch(`${base}/admin/recipients/deadbeef`, { headers: { Cookie: cookie } })).status, 404);
  });

  it('refuses edits without the form token', async () => {
    const res = await adminForm(`/admin/recipients/${ID}`, { greeting: 'x', difficulty: 'easy', message: 'y', from: 'Mallory' });
    assert.equal(res.status, 403);
    assert.equal(recipientsFile().recipients[0].from, undefined, 'nothing was saved');
    assert.equal((await upload(JPEG, 'a.jpg', false)).status, 403);
    const cross = await fetch(`${base}/admin/recipients/${ID}`, {
      method: 'POST',
      redirect: 'manual',
      headers: { Origin: 'https://evil.example', Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ csrf, greeting: 'x', difficulty: 'easy', message: '', from: 'Mallory' }),
    });
    assert.equal(cross.status, 403);
    assert.equal(recipientsFile().recipients[0].from, undefined, 'nothing was saved');
  });

  it('saves greeting, difficulty and message, keeps unknown fields, and the game sees them', async () => {
    const bad = await adminForm(`/admin/recipients/${ID}`, { csrf, greeting: 'x'.repeat(201), difficulty: 'easy', message: '<b>hi</b>' });
    assert.equal(bad.status, 400);
    const badHtml = await bad.text();
    assert.match(badHtml, /longer than 200 characters/);
    assert.match(badHtml, /&lt;b&gt;hi&lt;\/b&gt;/, 'the submitted message is shown again, escaped');
    assert.equal((await adminForm(`/admin/recipients/${ID}`, { csrf, greeting: 'Hi', difficulty: 'hard', message: '' })).status, 400);

    const ok = await adminForm(`/admin/recipients/${ID}`, { csrf, greeting: ' Hello <you> ', difficulty: 'easy', message: 'Line 1\r\nLine 2 & <3' });
    assert.equal(ok.status, 303);
    assert.equal(ok.headers.get('location'), `/admin/recipients/${ID}?saved=1`);
    const file = recipientsFile();
    assert.equal(file.futureTopLevel, 'kept');
    const rec = file.recipients.find((r: { id: string }) => r.id === ID);
    assert.deepEqual(rec.futureField, { a: 1 });
    assert.equal(rec.token, TOKEN, 'the token never changes');
    assert.equal(rec.greeting, 'Hello <you>');
    assert.equal(rec.difficulty, 'easy');
    assert.equal(rec.message, 'Line 1\nLine 2 & <3');
    assert.deepEqual(json(await api('level', { token: TOKEN })), {
      found: true,
      name: 'Anna <3',
      greeting: 'Hello <you>',
      difficulty: 'easy',
      scene: 'living-room',
      race: true,
      present: { message: 'Line 1\nLine 2 & <3', hasPhoto: false },
    });
    const list = await (await fetch(`${base}/admin`, { headers: { Cookie: cookie } })).text();
    assert.match(list, /easy · message · no photo/);
  });

  it('saves the start card title and small line; a form without them keeps them, empty clears them (F22)', async () => {
    const fields = { csrf, greeting: 'Hello <you>', difficulty: 'easy', message: 'Line 1\nLine 2 & <3' };
    const page = async () => (await fetch(`${base}/admin/recipients/${ID}`, { headers: { Cookie: cookie } })).text();
    const record = () => recipientsFile().recipients.find((r: { id: string }) => r.id === ID);
    const first = await page();
    assert.match(first, /name="cardEyebrow"[^>]* maxlength="40" value="" placeholder="Een kerstkaartje voor jou"/);
    assert.match(first, /name="cardTitle"[^>]* maxlength="60" value="" placeholder="Vrolijk kerstfeest, Anna &lt;3!"/);
    assert.match(first, /The start card says "Vrolijk kerstfeest, Anna &lt;3!"/);
    const order = ['name="cardEyebrow"', 'name="cardTitle"', 'name="greeting"'].map((s) => first.indexOf(s));
    assert.deepEqual(order, [...order].sort((a, b) => a - b));

    const before = record();
    const levelBefore = (await api('level', { token: TOKEN })).body.toString();
    assert.equal((await adminForm(`/admin/recipients/${ID}`, { ...fields, cardTitle: '', cardEyebrow: ' ' })).status, 303);
    assert.deepEqual(record(), { ...before, from: '' });
    assert.equal((await api('level', { token: TOKEN })).body.toString(), levelBefore, 'the answer is byte for byte as before');

    const bad = await adminForm(`/admin/recipients/${ID}`, { ...fields, greeting: 'New', cardTitle: '<i>' + 'x'.repeat(60), cardEyebrow: 'Typed "line"' });
    assert.equal(bad.status, 400);
    const badHtml = await bad.text();
    assert.match(badHtml, /The title is longer than 60 characters/);
    assert.match(badHtml, /value="&lt;i&gt;x{60}"/);
    assert.match(badHtml, /value="Typed &quot;line&quot;"/);
    assert.match(badHtml, />New<\/textarea>/);
    assert.equal(record().cardTitle, undefined, 'nothing was saved');

    assert.equal((await adminForm(`/admin/recipients/${ID}`, { ...fields, cardTitle: ' Go <{name}> 🎄 ', cardEyebrow: 'For' })).status, 303);
    assert.equal(record().cardTitle, 'Go <{name}> 🎄');
    assert.equal(record().token, TOKEN);
    const level = json(await api('level', { token: TOKEN }));
    assert.equal(level.cardTitle, 'Go <{name}> 🎄');
    assert.equal(level.cardEyebrow, 'For');
    assert.equal('cardTitle' in json(await api('level', { token: OTHER })), false);
    const set = await page();
    assert.match(set, /The start card says "Go &lt;Anna &lt;3&gt;\u00A0🎄"/);
    assert.match(set, /value="Go &lt;\{name\}&gt; 🎄"/);

    // a form opened before the deploy has neither field
    assert.equal((await adminForm(`/admin/recipients/${ID}`, fields)).status, 303);
    assert.equal(record().cardTitle, 'Go <{name}> 🎄');
    assert.equal(record().cardEyebrow, 'For');
    assert.equal((await adminForm(`/admin/recipients/${ID}`, { ...fields, cardTitle: '', cardEyebrow: '' })).status, 303);
    assert.equal('cardTitle' in record(), false);
    assert.equal((await api('level', { token: TOKEN })).body.toString(), levelBefore);
  });

  it('saves a "from" name, validates it on the server, and only that token gets it', async () => {
    const page = await (await fetch(`${base}/admin/recipients/${ID}`, { headers: { Cookie: cookie } })).text();
    assert.match(page, /<input id="from" name="from" type="text" maxlength="40" value="" placeholder="Florian"/);
    const fields = { csrf, greeting: 'Hello <you>', difficulty: 'easy', message: 'Line 1\nLine 2 & <3' };

    const long = await adminForm(`/admin/recipients/${ID}`, { ...fields, from: '<i>' + 'x'.repeat(38) });
    assert.equal(long.status, 400);
    const longHtml = await long.text();
    assert.match(longHtml, /longer than 40 characters/);
    assert.match(longHtml, /value="&lt;i&gt;x{38}"/, 'the submitted name is shown again, escaped');
    assert.equal((await adminForm(`/admin/recipients/${ID}`, { ...fields, from: 'Flo\u202Erian' })).status, 400);
    assert.equal(recipientsFile().recipients[0].from, '', 'a refused name is not saved');

    const ok = await adminForm(`/admin/recipients/${ID}`, { ...fields, from: '  Papa & <Mama>  ' });
    assert.equal(ok.status, 303);
    assert.equal(recipientsFile().recipients[0].from, 'Papa & <Mama>');
    assert.equal(recipientsFile().recipients[0].token, TOKEN, 'the token never changes');
    assert.match(await (await fetch(`${base}/admin/recipients/${ID}`, { headers: { Cookie: cookie } })).text(), /value="Papa &amp; &lt;Mama&gt;"/);

    assert.equal(json(await api('level', { token: TOKEN })).from, 'Papa & <Mama>');
    assert.equal('from' in json(await api('level', { token: OTHER })), false, 'another recipient does not get it');
    assert.equal((await api('level', { token: 'AAAAAAAAAAAAAAAAAAAAAA' })).body.toString(), '{"found":false}');

    // empty again: back to the default, and the field leaves the API answer
    assert.equal((await adminForm(`/admin/recipients/${ID}`, { ...fields, from: ' ' })).status, 303);
    assert.equal('from' in json(await api('level', { token: TOKEN })), false);
    assert.equal((await adminForm(`/admin/recipients/${ID}`, { ...fields, from: 'Papa' })).status, 303);
  });

  it('accepts a photo only by its bytes, strips its metadata and stores it privately', async () => {
    const svg = await upload(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'), 'evil.jpg');
    assert.equal(svg.status, 400);
    assert.match(await svg.text(), /Only JPEG, PNG and WebP/);

    const big = await upload(Buffer.concat([JPEG, Buffer.alloc(PHOTO_MAX_BYTES + 100 * 1024)]), 'big.jpg');
    assert.equal(big.status, 413);
    assert.match(await big.text(), /larger than 8 MB/);

    const res = await upload(jpegWithMetadata(), 'IMG_0001.HEIC.jpg');
    assert.equal(res.status, 303);
    assert.equal(res.headers.get('location'), `/admin/recipients/${ID}?saved=photo`);
    const photoDir = path.join(dataDir, 'photos');
    assert.deepEqual(readdirSync(photoDir), [`${ID}.jpg`]);
    assert.equal(statSync(path.join(photoDir, `${ID}.jpg`)).mode & 0o777, 0o600);
    assert.equal(statSync(photoDir).mode & 0o777, 0o700);
    const stored = readFileSync(path.join(photoDir, `${ID}.jpg`));
    assert.ok(!has(stored, SECRET));

    const level = json(await api('level', { token: TOKEN }));
    assert.deepEqual(level.present, { message: 'Line 1\nLine 2 & <3', hasPhoto: true });
    const photo = await api('photo', { token: TOKEN });
    assert.equal(photo.status, 200);
    assert.equal(photo.headers['content-type'], 'image/jpeg');
    assert.equal(photo.headers['cache-control'], 'no-store');
    assert.equal(photo.headers['x-content-type-options'], 'nosniff');
    assert.deepEqual(photo.body, stored);
    assert.equal(Number(photo.headers['content-length']), stored.length);
    assert.equal((await api('photo', { token: OTHER })).status, 404, 'another recipient does not get it');

    const admin = await fetch(`${base}/admin/recipients/${ID}/photo`, { headers: { Cookie: cookie } });
    assert.equal(admin.headers.get('content-type'), 'image/jpeg');
    assert.equal((await fetch(`${base}/admin/recipients/${ID}/photo`)).status, 401);
  });

  it('replaces a photo of another type and removes it', async () => {
    assert.equal((await upload(PNG, 'b.png')).status, 303);
    assert.deepEqual(readdirSync(path.join(dataDir, 'photos')), [`${ID}.png`]);
    assert.equal((await api('photo', { token: TOKEN })).headers['content-type'], 'image/png');
    assert.equal((await adminForm(`/admin/recipients/${ID}/photo/remove`, {})).status, 403);
    assert.equal((await adminForm(`/admin/recipients/${ID}/photo/remove`, { csrf })).status, 303);
    assert.deepEqual(readdirSync(path.join(dataDir, 'photos')), []);
    assert.deepEqual(json(await api('level', { token: TOKEN })).present, { message: 'Line 1\nLine 2 & <3', hasPhoto: false });
    assert.equal((await api('photo', { token: TOKEN })).status, 404);
    assert.equal(recipientsFile().recipients[0].photo, undefined);
  });

  // Last: it uses up the global ceiling of this server.
  it('no present, only wishes (F28): off by default, kept by a form without the checkbox, the game hears it only when on', async () => {
    const level = async () => (await api('level', { token: TOKEN })).body.toString();
    const stored = () => recipientsFile().recipients.find((r: { id: string }) => r.id === ID);
    const save = (more: [string, string][], message = '') =>
      fetch(`${base}/admin/recipients/${ID}`, {
        method: 'POST',
        redirect: 'manual',
        headers: { Origin: base, Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams([['csrf', csrf], ['greeting', ''], ['difficulty', 'normal'], ['message', message], ['from', ''], ...more]),
      });
    const edit = async () => (await fetch(`${base}/admin/recipients/${ID}`, { headers: { Cookie: cookie } })).text();
    const list = async () => (await fetch(`${base}/admin`, { headers: { Cookie: cookie } })).text();
    const OFF: [string, string][] = [['noPresent', '0']];
    const ON: [string, string][] = [...OFF, ['noPresent', '1']];

    assert.equal((await save([])).status, 303);
    const plain = await level();
    assert.doesNotMatch(plain, /noPresent/);
    assert.ok(!('noPresent' in stored()));
    const plainEdit = await edit();
    assert.match(plainEdit, /name="noPresent" value="1"> No present, only christmas wishes/);
    assert.match(plainEdit, /Dan staat je cadeautje klaar onder de boom\..*Message on the present card.*Scan de QR-code voor je cadeautje!/s);

    assert.equal((await save(ON)).status, 303);
    assert.equal(stored().noPresent, true);
    assert.equal(stored().token, TOKEN);
    assert.equal(await level(), plain.replace(/}$/, ',"noPresent":true}'), 'the only change');
    const wishEdit = await edit();
    assert.match(wishEdit, /name="noPresent" value="1" checked>/);
    assert.match(wishEdit, /Your own christmas wish \(optional\).*placeholder="Fijne kerst en een prachtig nieuwjaar, vol geluk en met elkaar!"/s);
    assert.match(wishEdit, /placeholder="Zin in een spelletje\? Scan de QR-code!"/);
    assert.match(wishEdit, /er een kerstverrassing voor je klaar onder de boom/);
    assert.doesNotMatch(wishEdit, /cadeautje/);
    assert.match(await list(), /no present, only wishes</);

    assert.equal((await save([], 'Dag')).status, 303); // a form opened before F28
    assert.equal(stored().noPresent, true);
    assert.match(await list(), /no present, only wishes · own wish</);

    assert.equal((await save(OFF)).status, 303);
    assert.ok(!('noPresent' in stored()));
    assert.equal(await level(), plain);

    const add = (name: string, more: [string, string][]) =>
      fetch(`${base}/admin/recipients`, {
        method: 'POST',
        redirect: 'manual',
        headers: { Origin: base, Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams([['csrf', csrf], ['name', name], ...more]),
      });
    const byName = (name: string) => recipientsFile().recipients.find((r: { name: string }) => r.name === name);
    for (const [name, more, want] of [['Wens', ON, true], ['Pak', OFF, undefined], ['Oud', [], undefined]] as const) {
      assert.equal((await add(name, [...more])).status, 303);
      assert.equal(byName(name).noPresent, want, name);
    }
    assert.match(await (await add('Wens', ON)).text(), /name="noPresent" value="1" checked>/, 'shown again after an error');
  });

  it('ignores a CF-Connecting-IP that is not an address, and has a global ceiling', async () => {
    // a bogus header falls back to the socket address, it does not open a fresh bucket per value
    const bogus = await api('level', { token: TOKEN }, { 'CF-Connecting-IP': 'not-an-ip' });
    assert.equal(bogus.status, 200);
    let status = 200;
    let calls = 0;
    for (let n = 0; n < 60 && status !== 429; n++) {
      const ip = `203.0.113.${n}`;
      for (let i = 0; i < 60 && status !== 429; i++, calls++) {
        status = (await api('level', { token: 'AAAAAAAAAAAAAAAAAAAAAA' }, { 'CF-Connecting-IP': ip })).status;
      }
    }
    assert.equal(status, 429);
    assert.ok(calls > 2800 && calls <= 3001, String(calls));
  });
});
