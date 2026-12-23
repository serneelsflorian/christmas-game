// F14 section 7: "solved before on this device". The key holds the first 8 hex characters of the
// token's SHA-256, never the token itself. Without crypto.subtle (an insecure context) or storage,
// nothing is remembered: the jigsaw then plays as on a first visit, with "Solve it for me" at 60 s.
import { readKey, writeKey, type KeyValueStore } from '../storage.ts';

export const SOLVED_PREFIX = 'cg-jigsaw:';

/** "cg-jigsaw:" + the first 8 hex characters of SHA-256(token), or null if it cannot be hashed here. */
export const solvedKey = (token: string): Promise<string | null> => deviceKey(SOLVED_PREFIX, token);

/** The same with another prefix, for the other things this device remembers of a card. */
export async function deviceKey(prefix: string, token: string): Promise<string | null> {
  try {
    const subtle = globalThis.crypto?.subtle;
    if (!subtle) return null;
    const digest = new Uint8Array(await subtle.digest('SHA-256', new TextEncoder().encode(token)));
    const hex = Array.from(digest.slice(0, 4), (b) => b.toString(16).padStart(2, '0')).join('');
    return prefix + hex;
  } catch {
    return null;
  }
}

export function wasSolved(store: KeyValueStore | null, key: string | null): boolean {
  return key !== null && readKey(store, key) === '1';
}

export function markSolved(store: KeyValueStore | null, key: string | null): void {
  if (key !== null) writeKey(store, key, '1');
}
