// Pick today's truth / dare. Same pick all day (seeded by date), "another one" moves on.
import type { Destination, Kind } from '../types';
import { DARES, TRUTHS, type Where } from '../data/truthDare';
import { LANG } from '../services/apps';

const WHERE: Record<Kind, Where> = { country: 'any', city: 'city', village: 'village', island: 'beach', beach: 'beach', reserve: 'nature', trek: 'nature', attraction: 'any' };

function seed(s: string): number { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

export function fill(text: string, d: Destination | null): string {
  const lang = d ? LANG[d.country]?.[1] : undefined;
  return text.replace(/\{place\}/g, d?.he ?? 'המקום הזה').replace(/\{lang\}/g, lang ?? 'השפה המקומית');
}

export function dareOptions(d: Destination | null, solo: boolean): string[] {
  const w = d ? WHERE[d.kind] : 'any';
  return DARES.filter((x) => (x.where === 'any' || x.where === w) && (!x.solo || solo)).map((x) => x.text);
}

/** n = how many times "another one" was pressed today. */
export function pick(type: 'truth' | 'dare', date: string, n: number, d: Destination | null, solo: boolean): string {
  const list = type === 'truth' ? TRUTHS : dareOptions(d, solo);
  return fill(list[(seed(date + type) + n) % list.length], d);
}
