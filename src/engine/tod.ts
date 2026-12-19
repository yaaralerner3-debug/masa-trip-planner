// Pick today's truth / dare. Same pick all day (seeded by date), "another one" moves on.
import type { Destination, Kind } from '../types';
import { DARES, TRUTHS, type Dare, type Size, type Where } from '../data/truthDare';
import { LANG } from '../services/apps';

const WHERE: Record<Kind, Where> = { country: 'any', city: 'city', village: 'village', island: 'beach', beach: 'beach', reserve: 'nature', trek: 'nature', attraction: 'any' };

function seed(s: string): number { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

export function fill(text: string, d: Destination | null): string {
  const lang = d ? LANG[d.country]?.[1] : undefined;
  return text.replace(/\{place\}/g, d?.he ?? 'המקום הזה').replace(/\{lang\}/g, lang ?? 'השפה המקומית');
}

/**
 * Dares that fit where you are. Multi-day missions are about what's ahead, so they ignore
 * the kind of place you're in now. Country-only dares (7-Eleven) need you to be in, or have
 * on your route, one of those countries.
 */
export function dares(d: Destination | null, solo: boolean, size?: Size | 'all', route: string[] = []): Dare[] {
  const w = d ? WHERE[d.kind] : 'any';
  return DARES.filter((x) => {
    const sz = x.size ?? 'quick';
    if (size && size !== 'all' && sz !== size) return false;
    if (x.solo && !solo) return false;
    if (x.countries) {
      const ok = d ? x.countries.includes(d.country) : route.length === 0 || route.some((c) => x.countries!.includes(c));
      if (!ok) return false;
    }
    return x.where === 'any' || x.where === w || sz === 'multi';
  });
}

export function dareOptions(d: Destination | null, solo: boolean): string[] { return dares(d, solo).map((x) => x.text); }

export interface Card { text: string; size?: Size; list?: number; safety?: string }

/** n = how many times "another one" was pressed today. */
export function pickCard(type: 'truth' | 'dare', date: string, n: number, d: Destination | null, solo: boolean, size: Size | 'all' = 'all', route: string[] = []): Card {
  if (type === 'truth') return { text: fill(TRUTHS[(seed(date + type) + n) % TRUTHS.length], d) };
  const list = dares(d, solo, size, route);
  if (!list.length) return { text: 'אין כרגע אתגר בגודל הזה כאן. אפשר לבחור גודל אחר.' };
  const x = list[(seed(date + type + size) + n) % list.length];
  return { text: fill(x.text, d), size: x.size ?? 'quick', list: x.list, safety: x.safety };
}

export function pick(type: 'truth' | 'dare', date: string, n: number, d: Destination | null, solo: boolean): string {
  return pickCard(type, date, n, d, solo).text;
}
