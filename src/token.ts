/**
 * Reads the per-recipient token from the URL fragment (`#<token>`).
 * The fragment is never sent to the server. Returns null when absent.
 * Used by F6 (encrypted per-recipient loading); F0 only parses it.
 */
export function getToken(hash: string = window.location.hash): string | null {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash;
  let token: string;
  try {
    token = decodeURIComponent(raw).trim();
  } catch {
    return null;
  }
  return token.length > 0 ? token : null;
}
