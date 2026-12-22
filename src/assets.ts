// F3 art, inlined into the bundle as SVG markup (no asset requests, works at any base path).
// The room and item art is per scene: src/scenes.ts (F11).
import badgeLockRaw from '../design/assets/ui/badge-lock.svg?raw';
import sparkleRaw from '../design/assets/ui/sparkle.svg?raw';
import iconGiftRaw from '../design/assets/ui/icon-gift.svg?raw';
import iconCheckRaw from '../design/assets/ui/icon-check.svg?raw';
import iconRestartRaw from '../design/assets/ui/icon-restart.svg?raw';
import iconPhoneRaw from '../design/assets/ui/icon-phone-upright.svg?raw';
import cardBowRaw from '../design/assets/ui/card-bow.svg?raw';
import iconCloseRaw from '../design/assets/ui/icon-close.svg?raw';
// F14 jigsaw HUD, F15 music toggle
import iconPeekRaw from '../design/assets/ui/icon-peek.svg?raw';
import iconPieceRaw from '../design/assets/ui/icon-piece.svg?raw';
import iconMusicOnRaw from '../design/assets/ui/icon-music-on.svg?raw';
import iconMusicOffRaw from '../design/assets/ui/icon-music-off.svg?raw';
// F18 how-to-play guide
import iconHintRaw from '../design/assets/ui/icon-hint.svg?raw';
import iconHintLitRaw from '../design/assets/ui/icon-hint-lit.svg?raw';
import iconHowRaw from '../design/assets/ui/icon-how.svg?raw';
import iconGlowRaw from '../design/assets/ui/icon-glow.svg?raw';
import iconEdgeRaw from '../design/assets/ui/icon-edge.svg?raw';
// F7 reveal
import raysRaw from '../design/assets/reveal/burst-rays.svg?raw';
import giftBodyRaw from '../design/assets/reveal/gift-final-body.svg?raw';
import giftLidRaw from '../design/assets/reveal/gift-final-lid.svg?raw';
import confettiSquareRaw from '../design/assets/reveal/confetti-square.svg?raw';
import confettiDotRaw from '../design/assets/reveal/confetti-dot.svg?raw';
import confettiCurlRaw from '../design/assets/reveal/confetti-curl.svg?raw';

/** Decorative inline SVG: drops <title>, hides it from assistive tech, optional extra attributes. */
export function svg(raw: string, attrs = ''): string {
  return raw
    .replace(/<\?xml[^>]*>/, '')
    .replace(/<title>[\s\S]*?<\/title>/, '')
    .replace('<svg', `<svg aria-hidden="true" focusable="false" ${attrs}`)
    .trim();
}

export const art = {
  badgeLock: badgeLockRaw,
  sparkle: sparkleRaw,
  iconGift: iconGiftRaw,
  iconCheck: iconCheckRaw,
  iconRestart: iconRestartRaw,
  iconPhone: iconPhoneRaw,
  cardBow: cardBowRaw,
  iconClose: iconCloseRaw,
  iconPeek: iconPeekRaw,
  iconPiece: iconPieceRaw,
  iconMusicOn: iconMusicOnRaw,
  iconMusicOff: iconMusicOffRaw,
  iconHint: iconHintRaw,
  iconHintLit: iconHintLitRaw,
  iconHow: iconHowRaw,
  iconGlow: iconGlowRaw,
  iconEdge: iconEdgeRaw,
  rays: raysRaw,
  giftBody: giftBodyRaw,
  giftLid: giftLidRaw,
  confetti: { square: confettiSquareRaw, dot: confettiDotRaw, curl: confettiCurlRaw, star: sparkleRaw },
};

/** viewBox and inner markup of an SVG file (to build an <svg> element with createElementNS). */
export function svgParts(raw: string): { viewBox: string; inner: string } {
  const open = /<svg[^>]*>/.exec(raw)?.[0] ?? '<svg>';
  const viewBox = /viewBox="([^"]+)"/.exec(open)?.[1] ?? '0 0 24 24';
  const inner = raw
    .slice(raw.indexOf(open) + open.length, raw.lastIndexOf('</svg>'))
    .replace(/<title>[\s\S]*?<\/title>/, '')
    .trim();
  return { viewBox, inner };
}
