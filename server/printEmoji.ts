// F23: emoji for the printed card, from @twemoji/svg (graphics CC-BY 4.0, README "Printed cards"). A file is read only
// when a text needs it. The SVGs use a small part of SVG (paths, circles, ellipses, groups with a fill or transform);
// it is turned into PDF drawing operators here, so an emoji stays sharp in print and costs a few KB.
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const DIR = path.dirname(createRequire(import.meta.url).resolve('@twemoji/svg/package.json'));
/** The side of every emoji's own coordinate system. */
export const EMOJI_BOX = 36;

const fileOf = (s: string): string | null => {
  const id = [...s].map((c) => c.codePointAt(0)!.toString(16)).join('-');
  return id.length < 100 && existsSync(path.join(DIR, `${id}.svg`)) ? id : null;
};

/** Could this character (a grapheme) be an emoji? Digits and the like only with their emoji marks. */
export const looksLikeEmoji = (g: string): boolean => /[\p{Extended_Pictographic}\p{Regional_Indicator}\u20E3]/u.test(g);
/** Does it ask for the picture rather than the plain sign (as in "\u2764\uFE0F" against "\u00A9")? */
export const wantsPicture = (g: string): boolean => !g.includes('\uFE0E') && /[\p{Emoji_Presentation}\p{Emoji_Modifier}\uFE0F\u20E3]/u.test(g);

/**
 * The pictures for one emoji: normally one; the parts next to each other for a joined emoji that has no picture of its
 * own (as phones do); without the skin tone when only that is missing. Null when there is nothing for it.
 */
export function emojiFiles(g: string): string[] | null {
  const plain = g.replace(/\uFE0E/g, '');
  const bare = plain.replace(/\uFE0F/g, '');
  const whole = fileOf(plain) ?? fileOf(bare);
  if (whole) return [whole];
  const toneless = bare.replace(/\p{Emoji_Modifier}/gu, '');
  if (toneless && toneless !== bare) {
    const f = emojiFiles(toneless);
    if (f) return f;
  }
  const parts = plain.includes('\u200D') ? plain.split('\u200D') : /^\p{Regional_Indicator}{2}$/u.test(plain) ? [...plain] : [];
  const files = parts.filter(Boolean).map((p) => emojiFiles(p));
  return files.length > 0 && files.every((f) => f !== null) ? files.flat() : null;
}

const n = (v: number): string => String(+v.toFixed(3));

/** An SVG elliptical arc as cubic curves (SVG 1.1 appendix F.6), absolute coordinates. */
function arc(x1: number, y1: number, rx: number, ry: number, deg: number, large: boolean, sweep: boolean, x2: number, y2: number): number[][] {
  if (rx === 0 || ry === 0) return [[x1, y1, x2, y2, x2, y2]];
  if (x1 === x2 && y1 === y2) return [];
  const phi = (deg * Math.PI) / 180;
  const [cos, sin] = [Math.cos(phi), Math.sin(phi)];
  const [dx, dy] = [(x1 - x2) / 2, (y1 - y2) / 2];
  const [xp, yp] = [cos * dx + sin * dy, -sin * dx + cos * dy];
  rx = Math.abs(rx);
  ry = Math.abs(ry);
  const grow = Math.sqrt((xp / rx) ** 2 + (yp / ry) ** 2);
  if (grow > 1) {
    rx *= grow;
    ry *= grow;
  }
  const den = (rx * yp) ** 2 + (ry * xp) ** 2;
  const k = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, ((rx * ry) ** 2 - den) / den));
  const [cxp, cyp] = [(k * rx * yp) / ry, (-k * ry * xp) / rx];
  const [cx, cy] = [cos * cxp - sin * cyp + (x1 + x2) / 2, sin * cxp + cos * cyp + (y1 + y2) / 2];
  const a1 = Math.atan2((yp - cyp) / ry, (xp - cxp) / rx);
  let da = Math.atan2((-yp - cyp) / ry, (-xp - cxp) / rx) - a1;
  if (sweep && da < 0) da += 2 * Math.PI;
  if (!sweep && da > 0) da -= 2 * Math.PI;
  const steps = Math.max(1, Math.ceil(Math.abs(da) / (Math.PI / 2) - 1e-9));
  const d = da / steps;
  const t = (4 / 3) * Math.tan(d / 4);
  const at = (x: number, y: number) => [cx + rx * x * cos - ry * y * sin, cy + rx * x * sin + ry * y * cos];
  return Array.from({ length: steps }, (_, i) => {
    const [a, b] = [a1 + i * d, a1 + (i + 1) * d];
    return [
      ...at(Math.cos(a) - t * Math.sin(a), Math.sin(a) + t * Math.cos(a)),
      ...at(Math.cos(b) + t * Math.sin(b), Math.sin(b) - t * Math.cos(b)),
      ...at(Math.cos(b), Math.sin(b)),
    ];
  });
}

const ARGS: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };

/** SVG path data as PDF path operators. */
export function pathOps(data: string): string {
  const out: string[] = [];
  let [x, y, sx, sy, qx, qy] = [0, 0, 0, 0, 0, 0]; // current point, start of the subpath, last control point
  let last = '';
  let i = 0;
  const skip = () => {
    while (i < data.length && /[\s,]/.test(data[i])) i++;
  };
  /** One number; an arc's flags are a single digit that may stick to what follows. */
  const number = (flag: boolean): number => {
    skip();
    const m = (flag ? /^[01]/ : /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/i).exec(data.slice(i, i + 32));
    if (!m) throw new Error(`bad path data at ${i}`);
    i += m[0].length;
    return Number(m[0]);
  };
  let cmd = '';
  for (skip(); i < data.length; skip()) {
    if (/[a-z]/i.test(data[i])) cmd = data[i++];
    const up = cmd.toUpperCase();
    if (!(up in ARGS)) throw new Error(`bad path command "${cmd}"`);
    const rel = cmd !== up;
    const a = Array.from({ length: ARGS[up] }, (_, k) => number(up === 'A' && (k === 3 || k === 4)));
    const [ox, oy] = rel ? [x, y] : [0, 0];
    const curve = (c: number[]) => out.push(`${c.map(n).join(' ')} c`);
    if (up === 'Z') {
      out.push('h');
      [x, y] = [sx, sy];
      cmd = ''; // a new command must follow
    } else if (up === 'M') {
      [x, y] = [sx, sy] = [a[0] + ox, a[1] + oy];
      out.push(`${n(x)} ${n(y)} m`);
      cmd = rel ? 'l' : 'L';
    } else if (up === 'L' || up === 'H' || up === 'V') {
      if (up !== 'V') x = a[0] + ox;
      if (up !== 'H') y = a[up === 'V' ? 0 : 1] + oy;
      out.push(`${n(x)} ${n(y)} l`);
    } else if (up === 'A') {
      const [ex, ey] = [a[5] + ox, a[6] + oy];
      for (const c of arc(x, y, a[0], a[1], a[2], a[3] === 1, a[4] === 1, ex, ey)) curve(c);
      [x, y] = [ex, ey];
    } else {
      const p = a.map((v, k) => v + (k % 2 ? oy : ox));
      const [ex, ey] = p.slice(-2);
      if (up === 'C' || up === 'S') {
        const first = up === 'C' ? p.slice(0, 2) : /[CS]/.test(last) ? [2 * x - qx, 2 * y - qy] : [x, y];
        const second = p.slice(-4, -2);
        curve([...first, ...second, ex, ey]);
        [qx, qy] = second;
      } else {
        const q = up === 'Q' ? p.slice(0, 2) : /[QT]/.test(last) ? [2 * x - qx, 2 * y - qy] : [x, y];
        curve([x + (2 / 3) * (q[0] - x), y + (2 / 3) * (q[1] - y), ex + (2 / 3) * (q[0] - ex), ey + (2 / 3) * (q[1] - ey), ex, ey]);
        [qx, qy] = q;
      }
      [x, y] = [ex, ey];
    }
    last = up;
  }
  return out.join('\n');
}

const NAMED: Record<string, string> = { azure: '#F0FFFF', green: '#008000', navy: '#000080', red: '#FF0000' };

/** "#rgb", "#rrggbb" or one of the names above as three numbers 0 to 1. */
export function rgb(colour: string): string {
  let hex = (NAMED[colour] ?? colour).slice(1);
  if (hex.length === 3) hex = [...hex].map((c) => c + c).join('');
  if (!/^[0-9a-f]{6}$/i.test(hex)) hex = '000000';
  return [0, 2, 4].map((k) => n(parseInt(hex.slice(k, k + 2), 16) / 255)).join(' ');
}

function matrix(transform: string): string {
  const m = /^(matrix|rotate)\(([^)]*)\)$/.exec(transform.trim());
  if (!m) throw new Error(`unknown transform "${transform}"`);
  const v = m[2].trim().split(/[\s,]+|(?=-)/).filter(Boolean).map(Number);
  if (m[1] === 'matrix') return v.map(n).join(' ');
  const [deg, cx = 0, cy = 0] = v;
  const [c, s] = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
  return [c, s, -s, c, cx - c * cx + s * cy, cy - s * cx - c * cy].map((x) => String(+x.toFixed(5))).join(' ');
}

export interface EmojiDrawing {
  /** PDF operators in the SVG's own coordinates (y down, 0 to EMOJI_BOX). */
  ops: string;
  /** Opacities used, as /O<percent> graphics states. */
  opacities: number[];
}

/** The drawing of one picture of emojiFiles(). */
export function emojiDrawing(file: string): EmojiDrawing {
  const svg = readFileSync(path.join(DIR, `${file}.svg`), 'utf8').replace(/<defs>[\s\S]*?<\/defs>|<clipPath[\s\S]*?<\/clipPath>/g, '');
  const ops: string[] = [];
  const opacities = new Set<number>();
  const groups: { fill: string; opacity: number }[] = [{ fill: '#000000', opacity: 1 }];
  for (const [, close, tag, rest] of svg.matchAll(/<(\/?)(\w+)([^>]*?)\/?>/g)) {
    if (close) {
      if (tag === 'g') {
        groups.pop();
        ops.push('Q');
      }
      continue;
    }
    const at: Record<string, string> = Object.fromEntries([...rest.matchAll(/([\w:-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
    const parent = groups.at(-1)!;
    const fill = at.fill ?? parent.fill;
    const opacity = parent.opacity * Number(at.opacity ?? 1) * Number(at['fill-opacity'] ?? 1);
    const transform = at.transform ? `${matrix(at.transform)} cm` : '';
    if (tag === 'g') {
      groups.push({ fill, opacity });
      ops.push('q', transform);
      continue;
    }
    let shape = '';
    if (tag === 'path') shape = pathOps(at.d ?? '');
    else if (tag === 'circle' || tag === 'ellipse') {
      const [cx, cy, rx, ry] = [Number(at.cx ?? 0), Number(at.cy ?? 0), Number(at.rx ?? at.r), Number(at.ry ?? at.r)];
      shape = pathOps(`M${cx - rx} ${cy}A${rx} ${ry} 0 1 0 ${cx + rx} ${cy}A${rx} ${ry} 0 1 0 ${cx - rx} ${cy}Z`);
    }
    if (!shape || fill === 'none') continue;
    const percent = Math.round(opacity * 100);
    if (percent < 100) opacities.add(percent);
    ops.push('q', transform, percent < 100 ? `/O${percent} gs` : '', `${rgb(fill)} rg`, shape, at['fill-rule'] === 'evenodd' ? 'f*' : 'f', 'Q');
  }
  return { ops: ops.filter(Boolean).join('\n'), opacities: [...opacities] };
}
