// F3 art, inlined into the bundle as SVG markup (no asset requests, works at any base path).
import roomRaw from '../design/assets/room.svg?raw';
import roomLitRaw from '../design/assets/room-lit.svg?raw';
import badgeLockRaw from '../design/assets/ui/badge-lock.svg?raw';
import sparkleRaw from '../design/assets/ui/sparkle.svg?raw';
import iconGiftRaw from '../design/assets/ui/icon-gift.svg?raw';
import iconCheckRaw from '../design/assets/ui/icon-check.svg?raw';
import iconRestartRaw from '../design/assets/ui/icon-restart.svg?raw';
import iconPhoneRaw from '../design/assets/ui/icon-phone-upright.svg?raw';
import cardBowRaw from '../design/assets/ui/card-bow.svg?raw';

const items = import.meta.glob('../design/assets/items/*.svg', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const ghosts = import.meta.glob('../design/assets/targets/*.svg', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

/** Decorative inline SVG: drops <title>, hides it from assistive tech, optional extra attributes. */
export function svg(raw: string, attrs = ''): string {
  return raw
    .replace(/<\?xml[^>]*>/, '')
    .replace(/<title>[\s\S]*?<\/title>/, '')
    .replace('<svg', `<svg aria-hidden="true" focusable="false" ${attrs}`)
    .trim();
}

/** Looks up an item or ghost file by its targets.json path, e.g. "assets/items/bauble-red.svg". */
export function artFor(path: string): string {
  const key = `../design/${path}`;
  const raw = items[key] ?? ghosts[key];
  if (!raw) throw new Error(`Missing art: ${path}`);
  return raw;
}

export const art = {
  room: roomRaw,
  roomLit: roomLitRaw,
  badgeLock: badgeLockRaw,
  sparkle: sparkleRaw,
  iconGift: iconGiftRaw,
  iconCheck: iconCheckRaw,
  iconRestart: iconRestartRaw,
  iconPhone: iconPhoneRaw,
  cardBow: cardBowRaw,
};
