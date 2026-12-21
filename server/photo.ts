// Present photos (F6): type detection by magic bytes and metadata stripping, in plain Node.
//
// Only JPEG, PNG and WebP are accepted, recognised by their first bytes (the browser's file name
// and Content-Type are ignored). Before a photo is stored, everything that can carry personal
// metadata is removed without re-encoding the image:
//   JPEG  every APPn segment except JFIF (APP0, rewritten to its bare 16-byte form without a
//         thumbnail), an ICC profile (APP2) and Adobe (APP14); comments; anything after the
//         end-of-image marker (motion-photo videos, preview images). The EXIF orientation is kept in
//         a fresh, minimal EXIF block so phone photos stay upright.
//   PNG   only an allow-list of image chunks is kept (PNG_KEEP); text, EXIF, time and any unknown or
//         private chunk goes, and anything after IEND. Orientation metadata (eXIf) is dropped too.
//   WebP  only an allow-list of chunks is kept (WEBP_KEEP): EXIF and XMP go, with their VP8X flags.
//         Orientation metadata is dropped (browsers ignore it in WebP anyway).
// A file that does not parse cleanly is refused.

export const PHOTO_MAX_BYTES = 8 * 1024 * 1024;

export const PHOTO_TYPES = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
} as const;
export type PhotoExt = keyof typeof PHOTO_TYPES;

export function isPhotoExt(value: unknown): value is PhotoExt {
  return typeof value === 'string' && Object.hasOwn(PHOTO_TYPES, value);
}

export class PhotoError extends Error {}

export function detectPhotoType(buf: Uint8Array): PhotoExt | null {
  const b = Buffer.from(buf.buffer, buf.byteOffset, buf.byteLength);
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  if (b.length >= 8 && b.subarray(0, 8).equals(PNG_SIGNATURE)) return 'png';
  if (b.length >= 12 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  return null;
}

/** Checks and cleans an uploaded photo. Throws PhotoError with a message for the admin. */
export function cleanPhoto(input: Uint8Array): { ext: PhotoExt; type: string; data: Buffer } {
  const buf = Buffer.from(input.buffer, input.byteOffset, input.byteLength);
  if (buf.length === 0) throw new PhotoError('Choose a photo first.');
  if (buf.length > PHOTO_MAX_BYTES) throw new PhotoError(`The photo is larger than ${PHOTO_MAX_BYTES / (1024 * 1024)} MB.`);
  const ext = detectPhotoType(buf);
  if (!ext) throw new PhotoError('Only JPEG, PNG and WebP photos are accepted.');
  let data: Buffer;
  try {
    data = ext === 'jpg' ? cleanJpeg(buf) : ext === 'png' ? cleanPng(buf) : cleanWebp(buf);
  } catch (err) {
    if (err instanceof PhotoError) throw err;
    throw new PhotoError(`The ${ext.toUpperCase()} file is damaged or not supported.`);
  }
  return { ext, type: PHOTO_TYPES[ext], data };
}

// ---------- JPEG ----------

const bad = (): never => {
  throw new PhotoError('The photo file is damaged or not supported.');
};

function startsWith(buf: Buffer, start: number, text: string): boolean {
  return buf.length >= start + text.length && buf.toString('latin1', start, start + text.length) === text;
}

/** EXIF orientation (1-8) from an APP1 payload, or 0. */
export function exifOrientation(payload: Buffer): number {
  if (!startsWith(payload, 0, 'Exif\0\0')) return 0;
  const t = payload.subarray(6);
  if (t.length < 8) return 0;
  const order = t.toString('latin1', 0, 2);
  if (order !== 'II' && order !== 'MM') return 0;
  const le = order === 'II';
  const u16 = (o: number) => (le ? t.readUInt16LE(o) : t.readUInt16BE(o));
  const u32 = (o: number) => (le ? t.readUInt32LE(o) : t.readUInt32BE(o));
  if (u16(2) !== 42) return 0;
  const ifd = u32(4);
  if (ifd + 2 > t.length) return 0;
  const count = u16(ifd);
  for (let i = 0; i < count; i++) {
    const e = ifd + 2 + i * 12;
    if (e + 12 > t.length) return 0;
    if (u16(e) === 0x0112 && u16(e + 2) === 3) {
      const v = u16(e + 8);
      return v >= 1 && v <= 8 ? v : 0;
    }
  }
  return 0;
}

/** A minimal APP1 segment holding only the orientation tag. */
function orientationSegment(orientation: number): Buffer {
  const payload = Buffer.from([
    ...Buffer.from('Exif\0\0', 'latin1'),
    0x4d, 0x4d, 0x00, 0x2a, 0x00, 0x00, 0x00, 0x08, // big-endian TIFF header, IFD0 at 8
    0x00, 0x01, // one entry
    0x01, 0x12, 0x00, 0x03, 0x00, 0x00, 0x00, 0x01, 0x00, orientation, 0x00, 0x00, // Orientation, SHORT, 1
    0x00, 0x00, 0x00, 0x00, // no next IFD
  ]);
  const head = Buffer.from([0xff, 0xe1, 0, 0]);
  head.writeUInt16BE(payload.length + 2, 2);
  return Buffer.concat([head, payload]);
}

/**
 * The segment to keep for a marker, or null to drop it. JFIF APP0 is rewritten to its bare 16-byte
 * form (version, units, density) with a 0 x 0 thumbnail; JFXX (thumbnail extension) is dropped.
 */
function keepJpegSegment(marker: number, segment: Buffer, payload: Buffer): Buffer | null {
  if (marker === 0xe0) {
    if (!startsWith(payload, 0, 'JFIF\0') || payload.length < 12) return null;
    const app0 = Buffer.alloc(18);
    app0.writeUInt16BE(0xffe0, 0);
    app0.writeUInt16BE(16, 2);
    payload.copy(app0, 4, 0, 12); // "JFIF\0", version (2), units (1), X and Y density (2 + 2)
    return app0; // thumbnail width and height stay 0
  }
  return keepOtherSegment(marker, payload) ? segment : null;
}

function keepOtherSegment(marker: number, payload: Buffer): boolean {
  if (marker === 0xe2) return startsWith(payload, 0, 'ICC_PROFILE\0');
  if (marker === 0xee) return startsWith(payload, 0, 'Adobe');
  if (marker >= 0xe0 && marker <= 0xef) return false; // other APPn: EXIF, XMP, IPTC, MPF, maker data
  if (marker === 0xfe) return false; // comment
  return true;
}

function cleanJpeg(buf: Buffer): Buffer {
  const out: Buffer[] = [];
  let orientation = 0;
  let i = 2; // after SOI
  let inScan = false;
  let scanStart = 0;
  for (;;) {
    if (inScan) {
      // Entropy-coded data: FF 00 is a stuffed byte, FF D0-D7 a restart marker; any other marker ends the scan.
      let j = i;
      for (;;) {
        if (j + 1 >= buf.length) bad();
        if (buf[j] === 0xff) {
          const n = buf[j + 1];
          if (n === 0x00 || (n >= 0xd0 && n <= 0xd7) || n === 0xff) {
            j += n === 0xff ? 1 : 2;
            continue;
          }
          break;
        }
        j++;
      }
      out.push(buf.subarray(scanStart, j));
      inScan = false;
      i = j;
    }
    if (i + 1 >= buf.length || buf[i] !== 0xff) bad();
    while (buf[i] === 0xff && i + 1 < buf.length && buf[i + 1] === 0xff) i++; // fill bytes
    const marker = buf[i + 1];
    if (marker === 0xd9) {
      out.push(Buffer.from([0xff, 0xd9])); // end of image: drop anything after it
      break;
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      out.push(buf.subarray(i, i + 2));
      i += 2;
      continue;
    }
    if (i + 4 > buf.length) bad();
    const len = buf.readUInt16BE(i + 2);
    if (len < 2 || i + 2 + len > buf.length) bad();
    const payload = buf.subarray(i + 4, i + 2 + len);
    if (marker === 0xe1 && orientation === 0) orientation = exifOrientation(payload);
    const kept = keepJpegSegment(marker, buf.subarray(i, i + 2 + len), payload);
    if (kept) out.push(kept);
    i += 2 + len;
    if (marker === 0xda) {
      inScan = true;
      scanStart = i;
    }
  }
  if (!out.some((s) => s[0] === 0xff && s[1] === 0xda)) bad(); // no image data
  const soi = Buffer.from([0xff, 0xd8]);
  const extra = orientation > 1 ? [orientationSegment(orientation)] : [];
  // JFIF wants its APP0 first; the orientation block follows it.
  if (out.length > 0 && out[0][1] === 0xe0) return Buffer.concat([soi, out[0], ...extra, ...out.slice(1)]);
  return Buffer.concat([soi, ...extra, ...out]);
}

// ---------- PNG ----------

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const PNG_KEEP = new Set([
  'IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS', 'gAMA', 'cHRM', 'sRGB', 'iCCP', 'pHYs', 'sBIT', 'bKGD', 'cICP',
  'acTL', 'fcTL', 'fdAT', // APNG
]);

function cleanPng(buf: Buffer): Buffer {
  const out: Buffer[] = [PNG_SIGNATURE];
  let i = 8;
  let first = true;
  for (;;) {
    if (i + 12 > buf.length) bad();
    const len = buf.readUInt32BE(i);
    const type = buf.toString('latin1', i + 4, i + 8);
    if (!/^[A-Za-z]{4}$/.test(type)) bad();
    if (first && type !== 'IHDR') bad();
    first = false;
    const end = i + 12 + len;
    if (end > buf.length) bad();
    if (PNG_KEEP.has(type)) out.push(buf.subarray(i, end));
    i = end;
    if (type === 'IEND') break; // drop anything after it
  }
  return Buffer.concat(out);
}

// ---------- WebP ----------

const WEBP_KEEP = new Set(['VP8 ', 'VP8L', 'VP8X', 'ALPH', 'ANIM', 'ANMF', 'ICCP']);
// VP8X flags that may stay set: ICC profile, alpha, animation (EXIF 0x08 and XMP 0x04 go).
const VP8X_KEEP_FLAGS = 0x20 | 0x10 | 0x02;

function cleanWebp(buf: Buffer): Buffer {
  const riffEnd = 8 + buf.readUInt32LE(4);
  if (riffEnd > buf.length || riffEnd < 20) bad();
  const chunks: Buffer[] = [];
  let i = 12;
  let first = true;
  while (i < riffEnd) {
    if (i + 8 > riffEnd) bad();
    const fourcc = buf.toString('latin1', i, i + 4);
    const size = buf.readUInt32LE(i + 4);
    if (i + 8 + size > riffEnd) bad();
    const end = i + 8 + size + (size & 1);
    if (first && !['VP8 ', 'VP8L', 'VP8X'].includes(fourcc)) bad();
    first = false;
    if (WEBP_KEEP.has(fourcc)) {
      // header + data, then a zero pad byte for odd sizes (the original pad byte is not copied)
      const chunk = Buffer.concat([buf.subarray(i, i + 8 + size), Buffer.alloc(size & 1)]);
      if (fourcc === 'VP8X' && size >= 1) chunk[8] &= VP8X_KEEP_FLAGS;
      chunks.push(chunk);
    }
    i = end;
  }
  const body = Buffer.concat(chunks);
  const head = Buffer.alloc(12);
  head.write('RIFF', 0, 'latin1');
  head.writeUInt32LE(4 + body.length, 4);
  head.write('WEBP', 8, 'latin1');
  return Buffer.concat([head, body]);
}
