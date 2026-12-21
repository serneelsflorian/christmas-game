/**
 * Format of recipient tokens, shared by the site and the local admin tool.
 *
 * A token is 128 random bits (16 bytes) encoded as base64url without padding,
 * which is always exactly 22 characters from [A-Za-z0-9_-]. These characters
 * are left untouched by decodeURIComponent(), so getToken() in token.ts returns
 * them unchanged.
 */
export const TOKEN_PATTERN = /^[A-Za-z0-9_-]{22}$/;

export function isValidToken(token: string): boolean {
  return TOKEN_PATTERN.test(token);
}
