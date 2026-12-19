// Recommendations along the route + festivals on your dates. Pure: no network, no UI.
import type { Destination, Interest, Plan } from '../types';
import { ALL, DEST } from '../data';
import { EVENTS, MOON_EVENTS, type TripEvent } from '../data/events';

export type RecKind = 'do' | 'worth' | 'book' | 'heads' | 'skip';
export const REC_KIND_HE: Record<RecKind, string> = { do: 'מה לעשות', worth: 'שווה במיוחד', book: 'להזמין מראש', heads: 'שימו לב', skip: 'פחות שווה' };
export const REC_KIND_EMOJI: Record<RecKind, string> = { do: '🎯', worth: '⭐', book: '📅', heads: '⚠️', skip: '👎' };

export interface Rec {
  id: string; kind: RecKind; destId: string; country: string; title: string; note?: string;
  days?: number; cost?: number; tags: Interest[]; lat: number; lng: number;
}

/** Every editorial item in the data, one per activity / tip / booking note / caveat. */
export function allRecs(list: Destination[] = ALL): Rec[] {
  const out: Rec[] = [];
  for (const d of list) {
    if (d.kind === 'country') continue;
    const base = { destId: d.id, country: d.country, lat: d.lat, lng: d.lng };
    for (const a of d.activities) out.push({ ...base, id: `${d.id}:a:${a.id}`, kind: 'do', title: a.he, note: a.note, days: a.days, cost: a.cost, tags: a.tags });
    d.tips?.worth.forEach((t, i) => out.push({ ...base, id: `${d.id}:w:${i}`, kind: 'worth', title: t, tags: d.interests }));
    d.book?.forEach((b, i) => out.push({ ...base, id: `${d.id}:b:${i}`, kind: 'book', title: b.what, note: b.ahead, tags: d.interests }));
    d.cons.forEach((c, i) => out.push({ ...base, id: `${d.id}:c:${i}`, kind: 'heads', title: c, tags: d.interests }));
    d.tips?.skip.forEach((t, i) => out.push({ ...base, id: `${d.id}:s:${i}`, kind: 'skip', title: t, tags: d.interests }));
  }
  return out;
}

/** Destination ids that count as "on our route": the plan's stops plus day trips based in them. */
export function routeIds(plan: Plan | null): Set<string> {
  const stops = new Set((plan?.stops ?? []).map((s) => s.id));
  for (const d of ALL) if (d.base && stops.has(d.base)) stops.add(d.id);
  return stops;
}

export interface RecFilter { scope: 'route' | 'all' | string; kinds: RecKind[]; tags: Interest[]; q: string }

export function filterRecs(recs: Rec[], f: RecFilter, route: Set<string>): Rec[] {
  const q = f.q.trim().toLowerCase();
  return recs.filter((r) => {
    if (f.scope === 'route' ? !route.has(r.destId) : f.scope !== 'all' && r.country !== f.scope) return false;
    if (f.kinds.length && !f.kinds.includes(r.kind)) return false;
    if (f.tags.length && !r.tags.some((t) => f.tags.includes(t))) return false;
    if (q) {
      const d = DEST[r.destId];
      const hay = `${r.title} ${r.note ?? ''} ${d?.he ?? ''} ${d?.en ?? ''} ${DEST[r.country]?.he ?? ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

// ---------------------------------------------------------------- events

/** Full moons (UTC dates) between two ISO dates. Mean synodic month: may be off by a day. */
export function fullMoons(fromISO: string, toISO: string): string[] {
  const SYN = 29.530588853 * 864e5;
  const first = Date.UTC(2000, 0, 6, 18, 14) + SYN / 2; // full moon after the 6 Jan 2000 new moon
  const from = Date.parse(fromISO), to = Date.parse(toISO) + 864e5;
  const out: string[] = [];
  for (let t = first + Math.ceil((from - first) / SYN) * SYN; t < to; t += SYN) out.push(new Date(t).toISOString().slice(0, 10));
  return out;
}

export interface EventHit {
  ev: TripEvent; from?: string; to?: string;  // exact dates when known (fixed) or calculated (moon)
  certainty: 'fixed' | 'calc' | 'month';      // fixed every year / calculated (±1 day) / only the month is known
  month: number;                              // for grouping
  onRoute: boolean;
}

const addMonths = (iso: string, n: number) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 10); };

/** Events in a date window. Fixed and moon events get real dates; lunar ones only a month. */
export function eventsBetween(fromISO: string, toISO: string, route: Set<string>): EventHit[] {
  const routeCountries = new Set([...route].map((id) => DEST[id]?.country).filter(Boolean));
  const on = (ev: TripEvent) => (ev.place ? route.has(ev.place) : false) || routeCountries.has(ev.country);
  const out: EventHit[] = [];
  const y0 = +fromISO.slice(0, 4), y1 = +toISO.slice(0, 4);
  // months touched by the window (year-month pairs)
  const months: { y: number; m: number }[] = [];
  for (let d = fromISO.slice(0, 7) + '-01'; d <= toISO; d = addMonths(d, 1)) months.push({ y: +d.slice(0, 4), m: +d.slice(5, 7) });
  for (const ev of EVENTS) {
    if (ev.fixed) {
      for (let y = y0; y <= y1; y++) {
        const from = `${y}-${ev.fixed.from}`, to = `${y}-${ev.fixed.to}`;
        if (to >= fromISO && from <= toISO) out.push({ ev, from, to, certainty: 'fixed', month: +from.slice(5, 7), onRoute: on(ev) });
      }
    } else {
      const hit = months.find((x) => ev.months.includes(x.m));
      if (hit) out.push({ ev, certainty: 'month', month: hit.m, onRoute: on(ev) });
    }
  }
  for (const date of fullMoons(fromISO, toISO)) {
    for (const m of MOON_EVENTS) {
      const ev: TripEvent = { ...m, months: [+date.slice(5, 7)] };
      out.push({ ev: { ...ev, id: `${m.id}:${date}` }, from: date, to: date, certainty: 'calc', month: +date.slice(5, 7), onRoute: on(ev) });
    }
  }
  const key = (h: EventHit) => (h.from ?? `${(months.find((x) => x.m === h.month)?.y ?? y0)}-${String(h.month).padStart(2, '0')}-15`);
  return out.sort((a, b) => key(a).localeCompare(key(b)));
}

export function tripWindow(plan: Plan | null, startDate: string): [string, string] {
  const end = plan?.stops.length ? plan.stops[plan.stops.length - 1].leave : addMonths(startDate, 6);
  return [startDate, end];
}

/** Quick place search for the home screen. Hebrew or English, prefix matches first. */
export function searchPlaces(q: string, limit = 8): Destination[] {
  const s = q.trim().toLowerCase();
  if (s.length < 2) return [];
  const score = (d: Destination) => {
    const he = d.he.toLowerCase(), en = d.en.toLowerCase();
    if (he.startsWith(s) || en.startsWith(s)) return 0;
    if (he.includes(s) || en.includes(s)) return 1;
    if ((DEST[d.country]?.he ?? '').includes(s)) return 2;
    return 9;
  };
  return ALL.map((d) => [score(d), d] as const).filter(([n]) => n < 9).sort((a, b) => a[0] - b[0] || (a[1].kind === 'country' ? -1 : 0)).slice(0, limit).map(([, d]) => d);
}
