import { place } from './catalog';
import { distance } from './geo';
import { addDays, DAY, month, toUtc } from './dates';

export type Stop = { id: string; days: number; locked?: boolean };
export type Route = { stops: Stop[]; start: string | null; way: Record<string, string>; notes?: Record<string, string>; warnings?: string[] };
export type Season = 'good' | 'ok' | 'bad' | null;
export type Scheduled = Stop & { index: number; from: string | null; to: string | null; firstDay: number; season: Season };

export const totalDays = (r: Route) => r.stops.reduce((n, s) => n + s.days, 0);
const withStops = (r: Route, stops: Stop[]): Route => ({ ...r, stops });

/** A new place goes after the last stop of its country, or at the end. */
export function addStop(r: Route, id: string): Route {
  const p = place(id);
  if (!p || r.stops.some((s) => s.id === id)) return r;
  const last = r.stops.map((s) => place(s.id)?.country).lastIndexOf(p.country);
  const at = last < 0 ? r.stops.length : last + 1;
  return withStops(r, [...r.stops.slice(0, at), { id, days: Math.max(1, p.days[1]) }, ...r.stops.slice(at)]);
}
/** A locked stop is never removed, moved or changed. It has to be opened first. */
export const removeStop = (r: Route, i: number): Route => (!r.stops[i] || r.stops[i].locked ? r : withStops(r, r.stops.filter((_, k) => k !== i)));
export function setDays(r: Route, i: number, days: number): Route {
  if (!r.stops[i] || r.stops[i].locked) return r;
  return withStops(r, r.stops.map((s, k) => (k === i ? { ...s, days: Math.min(90, Math.max(1, Math.round(days))) } : s)));
}
export function moveStop(r: Route, i: number, by: 1 | -1): Route {
  const a = r.stops[i], b = r.stops[i + by];
  if (!a || !b || a.locked || b.locked) return r;
  return withStops(r, r.stops.map((s, k) => (k === i ? b : k === i + by ? a : s)));
}
export const toggleLock = (r: Route, i: number): Route => withStops(r, r.stops.map((s, k) => (k === i ? (s.locked ? { id: s.id, days: s.days } : { ...s, locked: true }) : s)));

function nearest(list: Stop[]): Stop[] {
  const km = (a: Stop, b: Stop) => distance(place(a.id)!.at, place(b.id)!.at);
  let best = list, bestKm = Infinity;
  for (const first of list) {
    const left = list.filter((s) => s !== first), chain = [first];
    let sum = 0;
    while (left.length) {
      const end = chain[chain.length - 1];
      left.sort((a, b) => km(end, a) - km(end, b));
      sum += km(end, left[0]);
      chain.push(left.shift()!);
    }
    if (sum < bestKm - 1) { bestKm = sum; best = chain; }
  }
  return best;
}
/** Shortest order by distance. Locked stops keep their place. */
export function arrange(r: Route): Route {
  const free = nearest(r.stops.filter((s) => !s.locked));
  let k = 0;
  return withStops(r, r.stops.map((s) => (s.locked ? s : free[k++])));
}

export function seasonOn(id: string, m: number): Season {
  const p = place(id);
  if (!p || !p.best.length) return null;
  return p.best.includes(m) ? 'good' : p.ok.includes(m) ? 'ok' : 'bad';
}
export function schedule(r: Route): Scheduled[] {
  let n = 0;
  return r.stops.map((s, index) => {
    const firstDay = n;
    n += s.days;
    const from = r.start && addDays(r.start, firstDay), to = r.start && addDays(r.start, n - 1);
    return { ...s, index, firstDay, from, to, season: from ? seasonOn(s.id, month(addDays(from, s.days >> 1))) : null };
  });
}
export function stopOn(r: Route, day: string): Scheduled | null {
  if (!r.start) return null;
  const n = Math.round((toUtc(day) - toUtc(r.start)) / DAY);
  return schedule(r).find((s) => n >= s.firstDay && n < s.firstDay + s.days) || null;
}
/** Months that work for all of these places together. */
export function monthsFor(ids: string[]) {
  const all = Array.from({ length: 12 }, (_, i) => i + 1);
  const good = (m: number, s: Season[]) => ids.every((id) => s.includes(seasonOn(id, m)));
  return { best: all.filter((m) => good(m, ['good', null])), ok: all.filter((m) => good(m, ['good', 'ok', null])) };
}
/** Stops in a row in the same country, for showing the route by country. */
export function byCountry(list: Scheduled[]) {
  const out: { country: string; stops: Scheduled[]; days: number }[] = [];
  for (const s of list) {
    const c = place(s.id)!.country, last = out[out.length - 1];
    if (last?.country === c) { last.stops.push(s); last.days += s.days; } else out.push({ country: c, stops: [s], days: s.days });
  }
  return out;
}
