// Recipient storage and generated files for the admin.
// Everything written here lives in the data folder (DATA_DIR, default private/): it holds tokens.

import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdir, open, readdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import QRCode from 'qrcode';
import {
  CARD_EYEBROW_MAX_LENGTH,
  CARD_TITLE_MAX_LENGTH,
  DEFAULT_DIFFICULTY,
  FROM_MAX_LENGTH,
  GREETING_MAX_LENGTH,
  isDifficulty,
  MESSAGE_MAX_LENGTH,
  MESSAGE_MAX_LINE_BREAKS,
  type Difficulty,
  type LevelData,
} from '../src/levelConfig.ts';
import { type CardSceneId, DEFAULT_SCENE, isCardSceneId } from '../src/sceneList.ts';
import { isValidToken } from '../src/tokenFormat.ts';
import { CARD_HOST_IDS, cardHostIdOf, type CardHostId, isCardHostId } from './hosts.ts';
import { isPhotoExt, PHOTO_TYPES, type PhotoExt } from './photo.ts';
import { renderSheet } from './html.ts';
import type { PrintItem } from './printCard.ts';
import { PRINT_FIELDS, PRINT_LIMITS, PRINT_MESSAGE_MAX_LINE_BREAKS, type PrintField, printTexts } from './printTexts.ts';

export interface Recipient {
  id: string;
  name: string;
  token: string;
  createdAt: string;
  // F6 (all optional; a missing or malformed value counts as "not set"):
  greeting?: unknown; // string: start card text ("Intro text" in the admin)
  // F22: the start card's own title and the small line above it. Missing (every recipient from before F22) or empty
  // means the standard text; written only when set. An older build keeps the keys as unknown fields.
  cardTitle?: unknown;
  cardEyebrow?: unknown;
  difficulty?: unknown; // 'normal' | 'easy'
  message?: unknown; // string: the present message
  from?: unknown; // string: signature name on the reveal card (F7); empty or missing means "Florian"
  photo?: unknown; // { ext: 'jpg' | 'png' | 'webp', size, updatedAt }: the file is photos/<id>.<ext>
  // F14: the jigsaw photo, same shape as `photo`; the file is jigsaw/<id>.<ext> (its own folder, so it
  // never collides with the present photo). Missing means no jigsaw step. An older build keeps the
  // key as an unknown field (the file format stays version 1) and plays without the jigsaw.
  jigsaw?: unknown;
  // F11: a scene id of src/sceneList.ts. Missing (every recipient from before F11) or unknown
  // means DEFAULT_SCENE ("living-room"); written only when the admin sets one. The file format
  // stays version 1: an older build keeps the key as an unknown field and plays the living room.
  scene?: unknown;
  // F19: the card host, 'christmas-card' or 'steven-card' (server/hosts.ts). Missing (every recipient from
  // before F19) or unknown means 'christmas-card'. Decides only the link and the QR code; the token never changes.
  // The file format stays version 1: an older build keeps the key as an unknown field.
  cardHost?: unknown;
  // F23: the texts of the printed card (server/printTexts.ts), apart from the start card's. Missing or empty means the
  // Dutch default; written only when set. An older build keeps the keys as unknown fields.
  printTitle?: unknown;
  printMessage?: unknown;
  printClosing?: unknown;
  printInstruction?: unknown;
  // F26: true or false: takes part in the christmas race. Missing (every recipient from before F26): see raceOf.
  // An older build keeps the key as an unknown field.
  race?: unknown;
  // F28: true: no present, only christmas wishes (src/wishes.ts). Written only when on; missing or anything else means off.
  // An older build keeps the key as an unknown field.
  noPresent?: unknown;
  // Unknown fields are kept as they are when the file is rewritten.
  [field: string]: unknown;
}

interface RecipientsFile {
  version: 1;
  recipients: Recipient[];
  [field: string]: unknown;
}

export const NAME_MAX_LENGTH = 40;
export const ID_PATTERN = /^[0-9a-f]{8}$/;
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

const BIDI_OR_CONTROL_EXCEPT_NEWLINE = /[\u0000-\u0009\u000B-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069]/u;

/** Start card text: one paragraph, at most GREETING_MAX_LENGTH characters. Empty means the default copy. */
export function validateGreeting(input: string): string {
  const text = input.normalize('NFC').replace(/\s+/gu, ' ').trim();
  if (/[\p{Cc}\u202A-\u202E\u2066-\u2069]/u.test(text)) throw new ValidationError('The intro text contains control characters.');
  if ([...text].length > GREETING_MAX_LENGTH) {
    throw new ValidationError(`The intro text is longer than ${GREETING_MAX_LENGTH} characters.`);
  }
  return text;
}

/** Several lines of plain text: line breaks kept (at most one empty line in a row), spaces tidied; `what` names it in the errors. */
function validateLines(input: string, what: string, max: number, maxLineBreaks: number): string {
  const text = input
    .normalize('NFC')
    .replace(/\r\n?/g, '\n')
    .replace(/\t/g, ' ')
    .split('\n')
    .map((line) => line.replace(/[^\S\n]+/gu, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (BIDI_OR_CONTROL_EXCEPT_NEWLINE.test(text)) throw new ValidationError(`${what} contains control characters.`);
  if ([...text].length > max) throw new ValidationError(`${what} is longer than ${max} characters.`);
  if ((text.match(/\n/g) ?? []).length > maxLineBreaks) {
    throw new ValidationError(`${what} has more than ${maxLineBreaks} line breaks (at most ${maxLineBreaks + 1} lines).`);
  }
  return text;
}

/** Present message: at most MESSAGE_MAX_LENGTH characters and MESSAGE_MAX_LINE_BREAKS line breaks. */
export const validateMessage = (input: string): string => validateLines(input, 'The message', MESSAGE_MAX_LENGTH, MESSAGE_MAX_LINE_BREAKS);

/** One line of text, at most `max` characters; `what` names it in the errors. */
function validateLine(input: string, what: string, max: number): string {
  const text = input.normalize('NFC').replace(/\s+/gu, ' ').trim();
  // Format characters (bidi marks, zero-width spaces, ...) are refused too, except the zero-width joiner and non-joiner (emoji, Persian and Indic names) and emoji tag characters (subdivision flags).
  if (/[\p{Cc}\u202A-\u202E\u2066-\u2069]/u.test(text) || /(?![\u200C\u200D\u{E0020}-\u{E007F}])\p{Cf}/u.test(text)) {
    throw new ValidationError(`${what} contains control characters.`);
  }
  if ([...text].length > max) throw new ValidationError(`${what} is longer than ${max} characters.`);
  return text;
}

/** Signature name on the reveal card: one line, at most FROM_MAX_LENGTH characters. Empty means the default ("Florian"). */
export const validateFrom = (input: string): string => validateLine(input, 'The "from" name', FROM_MAX_LENGTH);
/** F22: the start card's title and the small line above it. Empty means the standard text. */
export const validateCardTitle = (input: string): string => validateLine(input, 'The title', CARD_TITLE_MAX_LENGTH);
export const validateCardEyebrow = (input: string): string => validateLine(input, 'The small line above the title', CARD_EYEBROW_MAX_LENGTH);

/** F23: a text of the printed card. Empty means its default. */
export function validatePrint(field: PrintField, input: string): string {
  const max = PRINT_LIMITS[field];
  switch (field) {
    case 'printTitle':
      return validateLine(input, "The printed card's title", max);
    case 'printMessage':
      return validateLines(input, "The printed card's message", max, PRINT_MESSAGE_MAX_LINE_BREAKS);
    case 'printClosing':
      return validateLine(input, "The printed card's closing", max);
    case 'printInstruction':
      return validateLine(input, 'The line next to the QR code', max);
  }
}

/** A scene id from the admin form; only ids in src/sceneList.ts that a card can have are accepted. */
export function validateScene(input: string): CardSceneId {
  if (!isCardSceneId(input)) throw new ValidationError('Unknown scene.');
  return input;
}

/** F19: a card host id from the admin form; only the ids in server/hosts.ts are accepted. */
export function validateCardHost(input: string): CardHostId {
  if (!isCardHostId(input)) throw new ValidationError('Unknown card host.');
  return input;
}

export function validateDifficulty(input: string): Difficulty {
  if (!isDifficulty(input)) throw new ValidationError('Unknown difficulty.');
  return input;
}

// Readers for the optional fields: whatever is in the file, they return a safe value.
export const greetingOf = (r: Recipient): string => (typeof r.greeting === 'string' ? r.greeting : '');
export const cardTitleOf = (r: Recipient): string => (typeof r.cardTitle === 'string' ? r.cardTitle : '');
export const cardEyebrowOf = (r: Recipient): string => (typeof r.cardEyebrow === 'string' ? r.cardEyebrow : '');
export const messageOf = (r: Recipient): string => (typeof r.message === 'string' ? r.message : '');
export const fromOf = (r: Recipient): string => (typeof r.from === 'string' ? r.from : '');
/** F23: the recipient's own texts for the printed card, '' for the default. */
export const printOf = (r: Recipient): Record<PrintField, string> =>
  Object.fromEntries(PRINT_FIELDS.map((k) => [k, typeof r[k] === 'string' ? r[k] : ''])) as Record<PrintField, string>;
export const difficultyOf = (r: Recipient): Difficulty => (isDifficulty(r.difficulty) ? r.difficulty : DEFAULT_DIFFICULTY);
export const sceneOf = (r: Recipient): CardSceneId => (isCardSceneId(r.scene) ? r.scene : DEFAULT_SCENE);
export const cardHostOf = (r: Recipient): CardHostId => cardHostIdOf(r.cardHost);
/** F26: whether a recipient takes part in the race. The only place that knows the default for a record without the field: on, except on the second card host. */
export const raceOf = (r: Recipient): boolean => (typeof r.race === 'boolean' ? r.race : cardHostOf(r) !== 'steven-card');
/** F28: a card without a present, only with christmas wishes. */
export const noPresentOf = (r: Recipient): boolean => r.noPresent === true;
/** The stored image kinds: the present photo (F6) and the jigsaw photo (F14). Each has its record key and folder. */
export type ImageKind = 'photo' | 'jigsaw';

function imageExtOf(r: Recipient, kind: ImageKind): PhotoExt | null {
  const p = r[kind] as { ext?: unknown } | null | undefined;
  return typeof p === 'object' && p !== null && isPhotoExt(p.ext) ? p.ext : null;
}
export const photoExtOf = (r: Recipient): PhotoExt | null => imageExtOf(r, 'photo');
export const jigsawExtOf = (r: Recipient): PhotoExt | null => imageExtOf(r, 'jigsaw');

/** What the game gets for a recipient (POST <game>/api/level). */
export function levelOf(r: Recipient): LevelData {
  const message = messageOf(r);
  const hasPhoto = photoExtOf(r) !== null;
  const level: LevelData = { name: r.name, greeting: greetingOf(r), difficulty: difficultyOf(r), scene: sceneOf(r) };
  if (message || hasPhoto) level.present = { ...(message ? { message } : {}), hasPhoto };
  const from = fromOf(r);
  if (from) level.from = from;
  // F22: the same
  const cardTitle = cardTitleOf(r);
  if (cardTitle) level.cardTitle = cardTitle;
  const cardEyebrow = cardEyebrowOf(r);
  if (cardEyebrow) level.cardEyebrow = cardEyebrow;
  // F14: additive and only when set, so the answer for everybody else is exactly as before.
  if (jigsawExtOf(r)) level.jigsaw = { hasPhoto: true };
  level.race = raceOf(r);
  if (noPresentOf(r)) level.noPresent = true; // F28: only when on, so the answer for everybody else is exactly as before
  return level;
}

const tokenDigest = (token: string): Buffer => createHash('sha256').update(token, 'utf8').digest();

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
export async function writeAtomic(file: string, data: string | Uint8Array): Promise<void> {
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
  readonly removedFile: string;
  readonly photoDir: string;
  readonly jigsawDir: string;
  readonly siteUrl: string;
  /** F19: the game URL of every card host; a recipient's link is the one of their card host plus #<token>. */
  readonly cardSites: Readonly<Record<CardHostId, string>>;
  private data: RecipientsFile = { version: 1, recipients: [] };
  private queue: Promise<unknown> = Promise.resolve();
  private svgCache = new Map<string, string>();
  /** SHA-256 of every recipient's token, in list order; rebuilt whenever the list is loaded or saved. */
  private digests: { r: Recipient; digest: Buffer }[] = [];

  private setData(next: RecipientsFile): void {
    this.data = next;
    this.digests = next.recipients.map((r) => ({ r, digest: tokenDigest(r.token) }));
  }

  /** `siteUrl` is the default card host's game URL; `cardSites` (F19) the others, which default to `siteUrl`. */
  constructor(privateDir: string, siteUrl: string, cardSites: Partial<Record<CardHostId, string>> = {}) {
    this.dir = privateDir;
    this.file = path.join(privateDir, 'recipients.json');
    this.qrDir = path.join(privateDir, 'qr');
    this.sheetFile = path.join(privateDir, 'qr-sheet.html');
    this.removedFile = path.join(privateDir, 'removed.json');
    this.photoDir = path.join(privateDir, 'photos');
    this.jigsawDir = path.join(privateDir, 'jigsaw');
    this.siteUrl = siteUrl;
    this.cardSites = Object.fromEntries(CARD_HOST_IDS.map((id) => [id, cardSites[id] ?? siteUrl])) as Record<CardHostId, string>;
  }

  /** Loads recipients.json (if any) and (re)writes all QR files and the sheet. */
  async init(): Promise<void> {
    await mkdir(this.qrDir, { recursive: true, mode: 0o700 });
    await mkdir(this.photoDir, { recursive: true, mode: 0o700 });
    await mkdir(this.jigsawDir, { recursive: true, mode: 0o700 });
    let text: string | null = null;
    try {
      text = await readFile(this.file, 'utf8');
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err;
    }
    if (text !== null) this.setData(parseRecipientsFile(text, this.file));
    await this.writeOutputs();
  }

  list(): readonly Recipient[] {
    return this.data.recipients;
  }

  get(id: string): Recipient | undefined {
    return this.data.recipients.find((r) => r.id === id);
  }

  /**
   * The recipient whose token matches, or undefined. Compares the SHA-256 of the candidate with
   * every recipient's in constant time and always walks the whole list, so the answer time does
   * not depend on whether, or where, the token matched. Any string is accepted (no format check
   * before the comparison: a malformed token costs the same as an unknown one).
   */
  findByToken(candidate: string): Recipient | undefined {
    const want = tokenDigest(candidate.slice(0, 256));
    let found: Recipient | undefined;
    for (const { r, digest } of this.digests) {
      if (timingSafeEqual(digest, want) && found === undefined) found = r;
    }
    return found;
  }

  private dirOf(kind: ImageKind): string {
    return kind === 'photo' ? this.photoDir : this.jigsawDir;
  }

  /** A stored image of a recipient (the present photo or the jigsaw photo): its path and Content-Type, or null. */
  imageFor(r: Recipient, kind: ImageKind): { file: string; type: string; ext: PhotoExt } | null {
    const ext = imageExtOf(r, kind);
    return ext ? { file: path.join(this.dirOf(kind), `${r.id}.${ext}`), type: PHOTO_TYPES[ext], ext } : null;
  }

  /** The stored present photo of a recipient: its path and Content-Type, or null. */
  photoFor(r: Recipient): { file: string; type: string; ext: PhotoExt } | null {
    return this.imageFor(r, 'photo');
  }

  /** F14: the stored jigsaw photo of a recipient, or null. */
  jigsawFor(r: Recipient): { file: string; type: string; ext: PhotoExt } | null {
    return this.imageFor(r, 'jigsaw');
  }

  /**
   * Saves the start card text, difficulty, present message and signature name (already validated by the caller or not),
   * and the scene, (F19) card host, (F26) race, (F28) no present, (F22) start card title and small line and (F23) printed card texts when given (null
   * or undefined: the stored value, or its absence, stays as it is; an empty text of F22 or F23 is taken out).
   * A new card host rewrites the QR files and the sheet (save -> writeOutputs); the token stays.
   */
  updateLevel(
    id: string,
    input: {
      greeting: string;
      difficulty: string;
      message: string;
      from: string;
      scene?: string | null;
      cardHost?: string | null;
      cardTitle?: string | null;
      cardEyebrow?: string | null;
      race?: boolean | null;
      noPresent?: boolean | null;
    } & Partial<Record<PrintField, string | null>>,
  ): Promise<Recipient> {
    return this.serial(async () => {
      const current = this.get(id);
      if (!current) throw new ValidationError('No recipient with that id.');
      const next: Recipient = {
        ...current,
        greeting: validateGreeting(input.greeting),
        difficulty: validateDifficulty(input.difficulty),
        message: validateMessage(input.message),
        from: validateFrom(input.from),
      };
      if (input.cardTitle != null) {
        next.cardTitle = validateCardTitle(input.cardTitle);
        if (!next.cardTitle) delete next.cardTitle;
      }
      if (input.cardEyebrow != null) {
        next.cardEyebrow = validateCardEyebrow(input.cardEyebrow);
        if (!next.cardEyebrow) delete next.cardEyebrow;
      }
      for (const field of PRINT_FIELDS) {
        const text = input[field];
        if (text == null) continue;
        next[field] = validatePrint(field, text);
        if (!next[field]) delete next[field];
      }
      if (input.scene != null) next.scene = validateScene(input.scene);
      if (input.cardHost != null) next.cardHost = validateCardHost(input.cardHost);
      if (input.race != null) next.race = input.race;
      if (input.noPresent === true) next.noPresent = true;
      else if (input.noPresent === false) delete next.noPresent;
      await this.save({ ...this.data, recipients: this.data.recipients.map((r) => (r.id === id ? next : r)) });
      return next;
    });
  }

  /**
   * Stores a cleaned image (server/photo.ts cleanPhoto) as photos/<id>.<ext> (present photo) or
   * jigsaw/<id>.<ext> (F14 jigsaw photo), mode 600, replacing any older one of the same kind.
   */
  setImage(id: string, kind: ImageKind, photo: { ext: PhotoExt; data: Buffer }): Promise<void> {
    return this.serial(async () => {
      const current = this.get(id);
      if (!current) throw new ValidationError('No recipient with that id.');
      const old = this.imageFor(current, kind);
      const dir = this.dirOf(kind);
      await mkdir(dir, { recursive: true, mode: 0o700 });
      await writeAtomic(path.join(dir, `${id}.${photo.ext}`), photo.data);
      const next: Recipient = { ...current, [kind]: { ext: photo.ext, size: photo.data.length, updatedAt: new Date().toISOString() } };
      await this.save({ ...this.data, recipients: this.data.recipients.map((r) => (r.id === id ? next : r)) });
      if (old && old.ext !== photo.ext) await unlink(old.file).catch(() => {});
    });
  }

  removeImage(id: string, kind: ImageKind): Promise<void> {
    return this.serial(async () => {
      const current = this.get(id);
      if (!current) return;
      const old = this.imageFor(current, kind);
      const next: Recipient = { ...current };
      delete next[kind];
      await this.save({ ...this.data, recipients: this.data.recipients.map((r) => (r.id === id ? next : r)) });
      if (old) await unlink(old.file).catch(() => {});
    });
  }

  setPhoto(id: string, photo: { ext: PhotoExt; data: Buffer }): Promise<void> {
    return this.setImage(id, 'photo', photo);
  }

  removePhoto(id: string): Promise<void> {
    return this.removeImage(id, 'photo');
  }

  /** The recipient's link: their card host's game URL plus #<token>. Also what their QR code holds. */
  urlFor(r: Recipient): string {
    return `${this.cardSites[cardHostOf(r)]}#${r.token}`;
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
    const sites = [...new Set(this.data.recipients.map((r) => this.cardSites[cardHostOf(r)]))];
    return renderSheet(items, sites.length > 0 ? sites : [this.siteUrl]);
  }

  /** F23: what the printed card of a recipient says and shows (server/printCard.ts), with the same link as their QR code. */
  printItem(r: Recipient): PrintItem {
    const scene = sceneOf(r);
    return { texts: printTexts({ name: r.name, from: fromOf(r), scene, noPresent: noPresentOf(r), ...printOf(r) }), scene, url: this.urlFor(r), noPresent: noPresentOf(r) };
  }

  /**
   * Adds a recipient with a fresh 128-bit token. The token never changes afterwards.
   * `scene` (F11) and `cardHost` (F19) are stored only when given; without them the recipient plays
   * DEFAULT_SCENE and gets a DEFAULT_CARD_HOST link. `race` (F26) is always stored: a new recipient takes part on every card host.
   * `noPresent` (F28) is stored only when on.
   */
  add(rawName: string, rawScene?: string | null, rawCardHost?: string | null, race = true, noPresent = false): Promise<Recipient> {
    return this.serial(async () => {
      const name = validateName(rawName);
      const scene = rawScene == null ? undefined : validateScene(rawScene);
      const cardHost = rawCardHost == null ? undefined : validateCardHost(rawCardHost);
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
      const recipient: Recipient = { id, name, token, createdAt: new Date().toISOString(), ...(scene ? { scene } : {}), ...(cardHost ? { cardHost } : {}), race, ...(noPresent ? { noPresent } : {}) };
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
    this.setData(next);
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
  }
}
