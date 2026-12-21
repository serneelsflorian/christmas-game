// F6: loads the recipient's level from the game server, or falls back to the demo level.
//
// The token comes from the URL fragment (never sent with the page request) and is only ever
// sent in the body of a same-origin POST: never in a URL, never stored, never logged.
import { DEFAULT_DIFFICULTY, DROPPED_ITEMS, FROM_MAX_LENGTH, isDifficulty, type Difficulty, type LevelData } from './levelConfig.ts';
import { isValidToken } from './tokenFormat.ts';
import level from '../design/targets.json';

/** Why the demo is shown: no token in the link, a malformed one, an unknown one, or no server answer. */
export type DemoReason = 'none' | 'invalid' | 'unknown' | 'unavailable';

/** Why the present photo did not arrive: "network" can be retried, "broken" cannot (reveal.md section 7). */
export class PhotoError extends Error {
  constructor(readonly kind: 'network' | 'broken') {
    super(`photo ${kind}`);
  }
}

export type Loaded =
  /** `fetchPhoto` is null without a photo; each call fetches it again (throws PhotoError). */
  | { kind: 'recipient'; level: LevelData; fetchPhoto: (() => Promise<Blob>) | null }
  | { kind: 'demo'; reason: DemoReason; level: LevelData };

export const DEMO_LEVEL: LevelData = {
  name: '',
  greeting: '',
  difficulty: DEFAULT_DIFFICULTY,
  present: {
    message: 'This was the demo. Your own present is waiting behind the QR code on your christmas card.',
    hasPhoto: false,
  },
};

const LEVEL_TIMEOUT_MS = 5000;
const PHOTO_TIMEOUT_MS = 15000;
const PHOTO_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

/** The API sits next to the game: /play/api/... in production, /christmas-game/api/... for a Pages build. */
const apiUrl = (name: 'level' | 'photo') => `${import.meta.env.BASE_URL}api/${name}`;

/** GitHub Pages is a static preview: there is no server to ask, so it goes straight to the demo. */
const hasServer = () => !window.location.hostname.endsWith('.github.io');

// Plain AbortController + setTimeout: AbortSignal.timeout/any are missing on older iPhones.
async function post(name: 'level' | 'photo', token: string, timeoutMs: number, signal?: AbortSignal): Promise<Response> {
  const ac = new AbortController();
  const timer = window.setTimeout(() => ac.abort(), timeoutMs);
  const onAbort = () => ac.abort();
  signal?.addEventListener('abort', onAbort);
  if (signal?.aborted) ac.abort();
  try {
    const res = await fetch(apiUrl(name), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
      cache: 'no-store',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: ac.signal,
    });
    // Read the body inside the timeout too.
    const body = await res.arrayBuffer();
    return new Response(body, { status: res.status, headers: res.headers });
  } finally {
    window.clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

/** Checks the server's answer field by field; anything odd becomes a safe default. */
export function parseLevel(value: unknown): LevelData | null {
  if (typeof value !== 'object' || value === null) return null;
  const v = value as Record<string, unknown>;
  if (typeof v.name !== 'string' || v.name.trim() === '') return null;
  const out: LevelData = {
    name: v.name.slice(0, 80),
    greeting: typeof v.greeting === 'string' ? v.greeting.slice(0, 400) : '',
    difficulty: isDifficulty(v.difficulty) ? v.difficulty : DEFAULT_DIFFICULTY,
  };
  const p = v.present as Record<string, unknown> | undefined;
  if (typeof p === 'object' && p !== null) {
    const message = typeof p.message === 'string' && p.message.trim() !== '' ? p.message.slice(0, 1000) : undefined;
    out.present = { ...(message ? { message } : {}), hasPhoto: p.hasPhoto === true };
  }
  if (typeof v.from === 'string' && v.from.trim() !== '') out.from = [...v.from.trim()].slice(0, FROM_MAX_LENGTH).join('');
  return out;
}

export async function loadLevel(token: string | null, signal?: AbortSignal): Promise<Loaded> {
  const demo = (reason: DemoReason): Loaded => ({ kind: 'demo', reason, level: DEMO_LEVEL });
  if (token === null) return demo('none');
  if (!isValidToken(token)) return demo('invalid');
  if (!hasServer()) return demo('unavailable');
  let res: Response;
  try {
    res = await post('level', token, LEVEL_TIMEOUT_MS, signal);
  } catch {
    return demo('unavailable');
  }
  if (!res.ok || !(res.headers.get('content-type') ?? '').startsWith('application/json')) return demo('unavailable');
  let body: unknown;
  try {
    body = await res.json();
  } catch {
    return demo('unavailable');
  }
  if (typeof body === 'object' && body !== null && (body as { found?: unknown }).found === false) return demo('unknown');
  const data = parseLevel(body);
  if (!data) return demo('unavailable');
  const hasPhoto = data.present?.hasPhoto === true;
  return {
    kind: 'recipient',
    level: data,
    // The photo comes as a blob (the reveal shows it through a blob: URL; the page CSP allows img-src blob:).
    fetchPhoto: hasPhoto
      ? async () => {
          let r: Response;
          try {
            r = await post('photo', token, PHOTO_TIMEOUT_MS, signal);
          } catch {
            throw new PhotoError('network');
          }
          // 404: the server has no photo for this token after all (removed since the level loaded): retrying won't help
          if (r.status === 404) throw new PhotoError('broken');
          if (!r.ok) throw new PhotoError('network');
          const type = (r.headers.get('content-type') ?? '').split(';')[0].trim();
          if (!PHOTO_TYPES.has(type)) throw new PhotoError('broken');
          return r.blob();
        }
      : null,
  };
}

/** Items of the level for a difficulty (targets.json ids; the big present is always in). */
export function itemsFor(difficulty: Difficulty): string[] {
  const dropped = new Set(DROPPED_ITEMS[difficulty]);
  return level.items.map((d) => d.id).filter((id) => !dropped.has(id));
}
