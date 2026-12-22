// Per-device flags in localStorage, never throwing: private modes and blocked storage simply
// remember nothing (the game then behaves as on a first visit). Pure apart from the default store,
// so the node tests pass a fake one.

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** window.localStorage, or null where it is missing or reading it throws (Safari private mode, blocked cookies). */
export function deviceStore(): KeyValueStore | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function readKey(store: KeyValueStore | null, key: string): string | null {
  try {
    return store ? store.getItem(key) : null;
  } catch {
    return null;
  }
}

/** Returns whether the value was stored. */
export function writeKey(store: KeyValueStore | null, key: string, value: string): boolean {
  try {
    if (!store) return false;
    store.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}
