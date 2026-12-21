// Text widths from a font file, so the print cards can apply the card's name rule
// (docs/design/card.md section 5) on the server, without JavaScript in the page.
// Reads WOFF 1.0 files (zlib tables): cmap, hmtx, GSUB ligatures ("liga") and GPOS pair kerning
// ("kern"), the features a browser applies by default to Latin text in Fredoka. No other shaping
// (contextual forms, marks): enough for names, checked against Chrome's own measurement.

import { inflateSync } from 'node:zlib';

class Reader {
  readonly b: Buffer;
  constructor(b: Buffer) {
    this.b = b;
  }
  u16(o: number): number {
    return this.b.readUInt16BE(o);
  }
  i16(o: number): number {
    return this.b.readInt16BE(o);
  }
  u32(o: number): number {
    return this.b.readUInt32BE(o);
  }
  tag(o: number): string {
    return this.b.toString('latin1', o, o + 4);
  }
}

function woffTables(file: Buffer): Map<string, Reader> {
  const r = new Reader(file);
  if (r.tag(0) !== 'wOFF') throw new Error('not a WOFF 1.0 font');
  const tables = new Map<string, Reader>();
  const count = r.u16(12);
  for (let i = 0; i < count; i++) {
    const e = 44 + i * 20;
    const [offset, compLength, origLength] = [r.u32(e + 4), r.u32(e + 8), r.u32(e + 12)];
    const raw = file.subarray(offset, offset + compLength);
    tables.set(r.tag(e), new Reader(compLength < origLength ? inflateSync(raw) : Buffer.from(raw)));
  }
  return tables;
}

function readCmap(t: Reader): Map<number, number> {
  const map = new Map<number, number>();
  const n = t.u16(2);
  let best = -1;
  let bestFormat = 0;
  for (let i = 0; i < n; i++) {
    const [platform, encoding, offset] = [t.u16(4 + i * 8), t.u16(6 + i * 8), t.u32(8 + i * 8)];
    const format = t.u16(offset);
    const unicode = platform === 0 || (platform === 3 && (encoding === 1 || encoding === 10));
    if (unicode && (format === 12 || (format === 4 && bestFormat !== 12))) {
      best = offset;
      bestFormat = format;
    }
  }
  if (best < 0) throw new Error('font has no Unicode cmap');
  if (bestFormat === 12) {
    const groups = t.u32(best + 12);
    for (let g = 0; g < groups; g++) {
      const o = best + 16 + g * 12;
      const [start, end, gid] = [t.u32(o), t.u32(o + 4), t.u32(o + 8)];
      for (let c = start; c <= end; c++) map.set(c, gid + c - start);
    }
    return map;
  }
  const segX2 = t.u16(best + 6);
  const ends = best + 14;
  const starts = ends + segX2 + 2;
  const deltas = starts + segX2;
  const rangeOffsets = deltas + segX2;
  for (let s = 0; s < segX2; s += 2) {
    const [end, start, delta, ro] = [t.u16(ends + s), t.u16(starts + s), t.i16(deltas + s), t.u16(rangeOffsets + s)];
    for (let c = start; c <= end && c !== 0xffff; c++) {
      let gid: number;
      if (ro === 0) gid = (c + delta) & 0xffff;
      else {
        const g = t.u16(rangeOffsets + s + ro + (c - start) * 2);
        gid = g === 0 ? 0 : (g + delta) & 0xffff;
      }
      if (gid !== 0) map.set(c, gid);
    }
  }
  return map;
}

function coverageIndex(t: Reader, o: number, gid: number): number {
  const format = t.u16(o);
  const n = t.u16(o + 2);
  if (format === 1) {
    for (let i = 0; i < n; i++) if (t.u16(o + 4 + i * 2) === gid) return i;
  } else if (format === 2) {
    for (let i = 0; i < n; i++) {
      const r = o + 4 + i * 6;
      if (gid >= t.u16(r) && gid <= t.u16(r + 2)) return t.u16(r + 4) + gid - t.u16(r);
    }
  }
  return -1;
}

function classOf(t: Reader, o: number, gid: number): number {
  const format = t.u16(o);
  if (format === 1) {
    const start = t.u16(o + 2);
    const n = t.u16(o + 4);
    return gid >= start && gid < start + n ? t.u16(o + 6 + (gid - start) * 2) : 0;
  }
  if (format === 2) {
    const n = t.u16(o + 2);
    for (let i = 0; i < n; i++) {
      const r = o + 4 + i * 6;
      if (gid >= t.u16(r) && gid <= t.u16(r + 2)) return t.u16(r + 4);
    }
  }
  return 0;
}

const popcount = (v: number): number => {
  let n = 0;
  for (let x = v; x; x >>= 1) n += x & 1;
  return n;
};

/** X advance adjustment from a value record (0 when the format has none). */
function xAdvance(t: Reader, o: number, format: number): number {
  if (!(format & 0x4)) return 0;
  return t.i16(o + popcount(format & 0x3) * 2);
}

/** The "kern" feature's lookups, each as the offsets of its PairPos subtables, in lookup order. */
function kernLookups(t: Reader): number[][] {
  const features = t.u16(6);
  const lookups = t.u16(8);
  const indices = new Set<number>();
  for (let i = 0; i < t.u16(features); i++) {
    const rec = features + 2 + i * 6;
    if (t.tag(rec) !== 'kern') continue;
    const f = features + t.u16(rec + 4);
    for (let k = 0; k < t.u16(f + 2); k++) indices.add(t.u16(f + 4 + k * 2));
  }
  const out: number[][] = [];
  for (const li of [...indices].sort((a, b) => a - b)) {
    const subtables: number[] = [];
    out.push(subtables);
    const l = lookups + t.u16(lookups + 2 + li * 2);
    const type = t.u16(l);
    for (let s = 0; s < t.u16(l + 4); s++) {
      let sub = l + t.u16(l + 6 + s * 2);
      let subType = type;
      if (type === 9) {
        subType = t.u16(sub + 2);
        sub += t.u32(sub + 4);
      }
      if (subType === 2) subtables.push(sub);
    }
  }
  return out;
}

/** One lookup: the first subtable that has the pair applies (as in HarfBuzz). */
function lookupKern(t: Reader, subtables: readonly number[], left: number, right: number): number {
  for (const s of subtables) {
    const ci = coverageIndex(t, s + t.u16(s + 2), left);
    if (ci < 0) continue;
    const [format, vf1, vf2] = [t.u16(s), t.u16(s + 4), t.u16(s + 6)];
    const size1 = popcount(vf1) * 2;
    const size2 = popcount(vf2) * 2;
    if (format === 1) {
      const set = s + t.u16(s + 10 + ci * 2);
      const n = t.u16(set);
      for (let i = 0; i < n; i++) {
        const rec = set + 2 + i * (2 + size1 + size2);
        if (t.u16(rec) === right) return xAdvance(t, rec + 2, vf1);
      }
      continue; // not in this pair set: the next subtable may have it
    }
    if (format === 2) {
      const c1 = classOf(t, s + t.u16(s + 8), left);
      const c2 = classOf(t, s + t.u16(s + 10), right);
      const class2Count = t.u16(s + 14);
      if (c1 >= t.u16(s + 12) || c2 >= class2Count) return 0;
      return xAdvance(t, s + 16 + (c1 * class2Count + c2) * (size1 + size2), vf1);
    }
  }
  return 0;
}

/** GSUB "liga": first glyph -> ligatures starting with it, in the font's order (first match wins). */
function readLigatures(t: Reader): Map<number, { rest: number[]; glyph: number }[]> {
  const out = new Map<number, { rest: number[]; glyph: number }[]>();
  const features = t.u16(6);
  const lookups = t.u16(8);
  const indices = new Set<number>();
  for (let i = 0; i < t.u16(features); i++) {
    const rec = features + 2 + i * 6;
    if (t.tag(rec) !== 'liga') continue;
    const f = features + t.u16(rec + 4);
    for (let k = 0; k < t.u16(f + 2); k++) indices.add(t.u16(f + 4 + k * 2));
  }
  for (const li of [...indices].sort((a, b) => a - b)) {
    const l = lookups + t.u16(lookups + 2 + li * 2);
    const type = t.u16(l);
    for (let s = 0; s < t.u16(l + 4); s++) {
      let sub = l + t.u16(l + 6 + s * 2);
      let subType = type;
      if (type === 7) {
        subType = t.u16(sub + 2);
        sub += t.u32(sub + 4);
      }
      if (subType !== 4) continue;
      const cov = sub + t.u16(sub + 2);
      const glyphs: number[] = [];
      if (t.u16(cov) === 1) for (let i = 0; i < t.u16(cov + 2); i++) glyphs.push(t.u16(cov + 4 + i * 2));
      else
        for (let i = 0; i < t.u16(cov + 2); i++) {
          const r = cov + 4 + i * 6;
          for (let g = t.u16(r); g <= t.u16(r + 2); g++) glyphs.push(g);
        }
      glyphs.forEach((first, ci) => {
        const set = sub + t.u16(sub + 6 + ci * 2);
        for (let k = 0; k < t.u16(set); k++) {
          const lig = set + t.u16(set + 2 + k * 2);
          const rest: number[] = [];
          for (let c = 1; c < t.u16(lig + 2); c++) rest.push(t.u16(lig + 4 + (c - 1) * 2));
          const list = out.get(first) ?? [];
          list.push({ rest, glyph: t.u16(lig) });
          out.set(first, list);
        }
      });
    }
  }
  return out;
}

export class FontMetrics {
  readonly unitsPerEm: number;
  private readonly cmap: Map<number, number>;
  private readonly advances: number[];
  private readonly gpos: Reader | undefined;
  private readonly kern: number[][];
  private readonly ligatures: Map<number, { rest: number[]; glyph: number }[]>;

  constructor(woff: Buffer) {
    const tables = woffTables(woff);
    const need = (tag: string): Reader => {
      const t = tables.get(tag);
      if (!t) throw new Error(`font has no ${tag} table`);
      return t;
    };
    this.unitsPerEm = need('head').u16(18);
    this.cmap = readCmap(need('cmap'));
    const numMetrics = need('hhea').u16(34);
    const hmtx = need('hmtx');
    this.advances = [];
    for (let i = 0; i < numMetrics; i++) this.advances.push(hmtx.u16(i * 4));
    this.gpos = tables.get('GPOS');
    this.kern = this.gpos ? kernLookups(this.gpos) : [];
    const gsub = tables.get('GSUB');
    this.ligatures = gsub ? readLigatures(gsub) : new Map();
  }

  glyph(codePoint: number): number | undefined {
    return this.cmap.get(codePoint);
  }

  advance(gid: number): number {
    return this.advances[Math.min(gid, this.advances.length - 1)];
  }

  /** Replaces ligature sequences ("liga") in a run of this font's glyphs. */
  ligate(glyphs: readonly number[]): number[] {
    const out: number[] = [];
    for (let i = 0; i < glyphs.length; ) {
      const match = this.ligatures.get(glyphs[i])?.find((l) => l.rest.every((g, k) => glyphs[i + 1 + k] === g));
      out.push(match ? match.glyph : glyphs[i]);
      i += match ? 1 + match.rest.length : 1;
    }
    return out;
  }

  kerning(left: number, right: number): number {
    // every lookup of the feature applies in turn, so their adjustments add up
    const gpos = this.gpos;
    return gpos ? this.kern.reduce((sum, subtables) => sum + lookupKern(gpos, subtables, left, right), 0) : 0;
  }
}

/** Parses a CSS unicode-range value ("U+0000-00FF,U+0131") into [first, last] pairs. */
export function parseUnicodeRange(value: string): [number, number][] {
  return value.split(',').map((part) => {
    const [a, b] = part.trim().replace(/^U\+/i, '').split('-');
    return [parseInt(a, 16), parseInt(b ?? a, 16)];
  });
}

export interface Subset {
  metrics: FontMetrics;
  ranges: readonly [number, number][];
}

/**
 * One family split into unicode-range subsets (as @fontsource ships it), used the way a
 * browser does: each character from the first subset (in preference order) whose range
 * covers it and that has a glyph for it; kerning only between glyphs of the same subset.
 */
export class SubsetFamily {
  private readonly subsets: readonly Subset[];
  constructor(subsets: readonly Subset[]) {
    this.subsets = subsets;
  }

  /** Width in em, and the characters no subset has (the browser would draw those in a fallback font). */
  measure(text: string): { em: number; missing: string[] } {
    // Split into runs of one subset font (null: no subset has the character).
    const runs: { font: FontMetrics | null; glyphs: number[] }[] = [];
    const missing: string[] = [];
    for (const ch of text.normalize('NFC')) {
      const cp = ch.codePointAt(0)!;
      let font: FontMetrics | null = null;
      let gid = 0;
      for (const { metrics, ranges } of this.subsets) {
        if (!ranges.some(([a, b]) => cp >= a && cp <= b)) continue;
        const g = metrics.glyph(cp);
        if (g !== undefined) {
          font = metrics;
          gid = g;
          break;
        }
      }
      if (!font) missing.push(ch);
      const last = runs.at(-1);
      if (last && last.font === font && font) last.glyphs.push(gid);
      else runs.push({ font, glyphs: [gid] });
    }
    let em = 0;
    for (const { font, glyphs } of runs) {
      if (!font) {
        em += glyphs.length; // fallback glyphs: a full em each, so the name shrinks rather than overflows
        continue;
      }
      const shaped = font.ligate(glyphs);
      let units = 0;
      shaped.forEach((gid, i) => {
        units += font.advance(gid);
        if (i > 0) units += font.kerning(shaped[i - 1], gid);
      });
      em += units / font.unitsPerEm;
    }
    return { em, missing };
  }
}
