// Recipient storage and generated files for the admin.
// Everything written here lives in the data folder (DATA_DIR, default private/): it holds tokens.

import { randomBytes } from 'node:crypto';
import { mkdir, open, readdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import QRCode from 'qrcode';
import { isValidToken } from '../src/tokenFormat.ts';
import { renderCards, type CardsPage } from './cards.ts';
import { renderSheet } from './html.ts';

export interface Recipient {
  id: string;
  name: string;
  token: string;
  createdAt: string;
  // Later features (difficulty, present, ...) add optional fields here.
  // Unknown fields are kept as they are when the file is rewritten.
  [field: string]: unknown;
}

interface RecipientsFile {
  version: 1;
  recipients: Recipient[];
  [field: string]: unknown;
}

export const NAME_MAX_LENGTH = 40;
const ID_PATTERN = /^[0-9a-f]{8}$/;
// Matches files this tool writes into private/qr/, so stale ones can be removed
// without touching anything else that might be in that folder.
const GENERATED_QR_FILE = /-([0-9a-f]{8})\.(svg|png)$/;

// QR settings: level Q survives ~25% damage (good for printed cards),
// margin 4 modules is the quiet zone the QR spec asks for.
const QR_OPTIONS = { errorCorrectionLevel: 'Q', margin: 4 } as const;
const PNG_WIDTH = 1024;

export class ValidationError extends Error {}

/** Trims, normalises and checks a display name. Throws ValidationError. */
export function validateName(input: string): string {
  const name = input.normalize('NFC').replace(/\s+/gu, ' ').trim();
  if (name.length === 0) throw new ValidationError('Name is empty.');
  // Control characters and bidi overrides would make the printed name misleading.
  if (/[\p{Cc}\u202A-\u202E\u2066-\u2069]/u.test(name)) {
    throw new ValidationError('Name contains control characters.');
  }
  if ([...name].length > NAME_MAX_LENGTH) {
    throw new ValidationError(`Name is longer than ${NAME_MAX_LENGTH} characters.`);
  }
  return name;
}

/** ASCII file-name part derived from a name ("Zoë & Jan" -> "zoe-jan"). */
export function slugify(name: string): string {
  const slug = name
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 30)
    .replace(/-+$/g, '');
  return slug || 'recipient';
}

export function qrBaseName(r: Recipient): string {
  return `${slugify(r.name)}-${r.id}`;
}

/** Writes a file atomically: temp file in the same folder, then rename. */
async function writeAtomic(file: string, data: string | Uint8Array): Promise<void> {
  const tmp = `${file}.tmp-${process.pid}-${randomBytes(4).toString('hex')}`;
  try {
    await writeFile(tmp, data, { mode: 0o600, flush: true });
    await rename(tmp, file);
  } catch (err) {
    await unlink(tmp).catch(() => {});
    throw err;
  }
  // Make the rename itself durable (a power cut must not bring back the old file).
  const dir = await open(path.dirname(file), 'r');
  try {
    await dir.sync();
  } finally {
    await dir.close();
  }
}

function parseRecipientsFile(text: string, file: string): RecipientsFile {
  const fail = (why: string): never => {
    throw new Error(`${file} is not valid (${why}). Fix or restore it by hand; the admin will not overwrite it.`);
  };
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    fail('not JSON');
  }
  if (typeof data !== 'object' || data === null) return fail('not an object');
  const obj = data as Record<string, unknown>;
  if (obj.version !== 1) fail(`unsupported version ${JSON.stringify(obj.version)}`);
  if (!Array.isArray(obj.recipients)) fail('recipients is not a list');
  const ids = new Set<string>();
  const tokens = new Set<string>();
  for (const [i, r] of (obj.recipients as unknown[]).entries()) {
    if (typeof r !== 'object' || r === null) fail(`recipient ${i} is not an object`);
    const rec = r as Record<string, unknown>;
    if (typeof rec.id !== 'string' || !ID_PATTERN.test(rec.id)) fail(`recipient ${i} has a bad id`);
    if (typeof rec.name !== 'string' || rec.name.trim() === '') fail(`recipient ${i} has a bad name`);
    if (typeof rec.token !== 'string' || !isValidToken(rec.token)) fail(`recipient ${i} has a bad token`);
    if (typeof rec.createdAt !== 'string') fail(`recipient ${i} has a bad createdAt`);
    if (ids.has(rec.id as string)) fail(`duplicate id ${rec.id}`);
    if (tokens.has(rec.token as string)) fail(`duplicate token in recipient ${i}`);
    ids.add(rec.id as string);
    tokens.add(rec.token as string);
  }
  return obj as RecipientsFile;
}

export class RecipientStore {
  readonly dir: string;
  readonly file: string;
  readonly qrDir: string;
  readonly sheetFile: string;
  readonly cardsFile: string;
  readonly removedFile: string;
  readonly siteUrl: string;
  private data: RecipientsFile = { version: 1, recipients: [] };
  private queue: Promise<unknown> = Promise.resolve();
  private svgCache = new Map<string, string>();

  constructor(privateDir: string, siteUrl: string) {
    this.dir = privateDir;
    this.file = path.join(privateDir, 'recipients.json');
    this.qrDir = path.join(privateDir, 'qr');
    this.sheetFile = path.join(privateDir, 'qr-sheet.html');
    this.cardsFile = path.join(privateDir, 'cards.html');
    this.removedFile = path.join(privateDir, 'removed.json');
    this.siteUrl = siteUrl;
  }

  /** Loads recipients.json (if any) and (re)writes all QR files and the sheet. */
  async init(): Promise<void> {
    await mkdir(this.qrDir, { recursive: true, mode: 0o700 });
    let text: string | null = null;
    try {
      text = await readFile(this.file, 'utf8');
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err;
    }
    if (text !== null) this.data = parseRecipientsFile(text, this.file);
    await this.writeOutputs();
  }

  list(): readonly Recipient[] {
    return this.data.recipients;
  }

  get(id: string): Recipient | undefined {
    return this.data.recipients.find((r) => r.id === id);
  }

  urlFor(r: Recipient): string {
    return `${this.siteUrl}#${r.token}`;
  }

  async svgFor(r: Recipient): Promise<string> {
    const url = this.urlFor(r);
    let svg = this.svgCache.get(url);
    if (!svg) {
      svg = await QRCode.toString(url, { ...QR_OPTIONS, type: 'svg' });
      this.svgCache.set(url, svg);
    }
    return svg;
  }

  async pngFor(r: Recipient): Promise<Buffer> {
    return QRCode.toBuffer(this.urlFor(r), { ...QR_OPTIONS, type: 'png', width: PNG_WIDTH });
  }

  async sheetHtml(): Promise<string> {
    const items = [];
    for (const r of this.data.recipients) {
      items.push({ name: r.name, url: this.urlFor(r), svg: await this.svgFor(r) });
    }
    return renderSheet(items, this.siteUrl);
  }

  /**
   * The printable christmas cards (server/cards.ts). `fonts: 'link'` for the admin route,
   * `'embed'` for the self-contained copy (download and cards.html in the data folder).
   */
  cards(fonts: 'link' | 'embed'): CardsPage {
    return renderCards(
      this.data.recipients.map((r) => ({ name: r.name, url: this.urlFor(r) })),
      { fonts },
    );
  }

  /** Adds a recipient with a fresh 128-bit token. The token never changes afterwards. */
  add(rawName: string): Promise<Recipient> {
    return this.serial(async () => {
      const name = validateName(rawName);
      const lower = name.toLocaleLowerCase();
      if (this.data.recipients.some((r) => r.name.toLocaleLowerCase() === lower)) {
        throw new ValidationError(`There is already a recipient called "${name}".`);
      }
      let id: string;
      do id = randomBytes(4).toString('hex');
      while (this.get(id));
      let token: string;
      do token = randomBytes(16).toString('base64url');
      while (this.data.recipients.some((r) => r.token === token));
      if (!isValidToken(token)) throw new Error('Generated token has an unexpected format.');
      const recipient: Recipient = { id, name, token, createdAt: new Date().toISOString() };
      await this.save({ ...this.data, recipients: [...this.data.recipients, recipient] });
      return recipient;
    });
  }

  /** Removes one recipient. Other recipients and their tokens are untouched. */
  remove(id: string): Promise<Recipient | undefined> {
    return this.serial(async () => {
      const recipient = this.get(id);
      if (!recipient) return undefined;
      await this.recordRemoved(recipient);
      await this.save({ ...this.data, recipients: this.data.recipients.filter((r) => r.id !== id) });
      return recipient;
    });
  }

  /**
   * Appends a removed recipient (token included) to removed.json, so a mistaken removal
   * can be restored by hand: stop the server, move the record back into recipients.json.
   */
  private async recordRemoved(recipient: Recipient): Promise<void> {
    let removed: unknown[] = [];
    try {
      const data = JSON.parse(await readFile(this.removedFile, 'utf8')) as { removed?: unknown };
      if (!Array.isArray(data.removed)) throw new Error('no removed list');
      removed = data.removed;
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw new Error(`${this.removedFile} is not valid; fix or move it before removing recipients.`);
      }
    }
    removed.push({ ...recipient, removedAt: new Date().toISOString() });
    await writeAtomic(this.removedFile, JSON.stringify({ version: 1, removed }, null, 2) + '\n');
  }

  private serial<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.queue.then(fn, fn);
    this.queue = run.catch(() => {});
    return run;
  }

  private async save(next: RecipientsFile): Promise<void> {
    await writeAtomic(this.file, JSON.stringify(next, null, 2) + '\n');
    this.data = next;
    await this.writeOutputs();
  }

  private async writeOutputs(): Promise<void> {
    await mkdir(this.qrDir, { recursive: true, mode: 0o700 });
    const keep = new Set<string>();
    for (const r of this.data.recipients) {
      const base = qrBaseName(r);
      keep.add(`${base}.svg`);
      keep.add(`${base}.png`);
      await writeAtomic(path.join(this.qrDir, `${base}.svg`), await this.svgFor(r));
      await writeAtomic(path.join(this.qrDir, `${base}.png`), await this.pngFor(r));
    }
    for (const entry of await readdir(this.qrDir)) {
      if (GENERATED_QR_FILE.test(entry) && !keep.has(entry)) {
        await unlink(path.join(this.qrDir, entry)).catch(() => {});
      }
    }
    await writeAtomic(this.sheetFile, await this.sheetHtml());
    await writeAtomic(this.cardsFile, this.cards('embed').html);
  }
}
