import type { AppState, Booking, Person } from '../state/model';
import { country, place, type LatLon, type Place, type Sight } from './catalog';
import { addDays, DAY, month, toUtc } from './dates';
import { sightsFor } from './match';
import { one } from './quiz';
import { schedule, type Route, type Scheduled } from './route';

export type DayLoad = { hours: number; sights: Sight[] };
/** Spreads attractions over the days of a stop: the long ones first, an easy day of arrival, and a free day in the middle of a long stay. */
export function spread(days: number, list: Sight[], pace: 0 | 1 | 2 = 1): DayLoad[] {
  const cap = [0.5, 1, 1.5][pace], out: DayLoad[] = Array.from({ length: days }, () => ({ hours: 0, sights: [] })), size = (s: Sight) => s.days || 0.5;
  const lightest = () => out.reduce((x, y) => (y.hours < x.hours ? y : x));
  let long = false;
  for (const s of [...list].sort((a, b) => size(b) - size(a))) {
    const h = size(s);
    if (h >= 1) {
      const n = Math.min(days, Math.ceil(h)), free = (i: number) => out.slice(i, i + n).every((d) => !d.hours);
      let at = -1;
      for (let i = days > n ? 1 : 0; i + n <= days && at < 0; i++) if (free(i)) at = i;
      if (at < 0 && free(0)) at = 0;
      if (at < 0) { const d = lightest(); d.hours += h / n; d.sights.push(s); continue; }
      if (n > 1) long = true;
      for (let k = 0; k < n; k++) { out[at + k].hours += 1; out[at + k].sights.push(s); }
    } else {
      const d = out.find((x, k) => x.hours + h <= (k === 0 && days > 1 ? 0.5 : cap) + 0.01) ?? lightest();
      d.hours += h;
      d.sights.push(s);
    }
  }
  if (!long && days >= 4 && !out[days - 1].hours) out.splice(Math.ceil(days / 2) - 1, 0, out.pop()!);
  return out;
}
export const loadName = (h: number) => (h === 0 ? 'יום פנוי' : h <= 0.5 ? 'יום קליל' : h <= 1 ? 'יום מלא' : 'יום עמוס');

/** The attractions of a stop: what was picked, and before anything is picked, a suggestion by the answers. */
/** A thing to do with no card of its own, as something that can be planned. Its length is not known. */
export const extraId = (x: { en: string }) => `more:${x.en}`;
export const extrasOf = (p: Place): Sight[] => (p.more ?? []).map((x) => ({ id: extraId(x), name: x.name, text: x.text, days: 0, must: false, tags: [] }));
export function sightsOfStop(p: Place, days: number, s: Pick<AppState, 'picks'>, me: Person): { sights: Sight[]; suggested: boolean } {
  const picked = s.picks[p.id];
  const extras = extrasOf(p).filter((x) => picked?.includes(x.id)), own = p.sights.filter((x) => picked?.includes(x.id));
  if (own.length) return { sights: [...own, ...extras], suggested: false };
  const room = Math.max(0.5, days * [0.5, 0.8, 1.1][one(me, 'pace') ?? 1]), out: Sight[] = [];
  let used = 0;
  for (const x of sightsFor(p, me)) { const h = x.days || 0.5; if (h <= days && (used + h <= room + 0.01 || !out.length)) { out.push(x); used += h; } }
  return { sights: [...out, ...extras], suggested: !extras.length };
}
export function togglePick(picks: Record<string, string[]>, placeId: string, id: string): Record<string, string[]> {
  const now = picks[placeId] ?? [], next = now.includes(id) ? now.filter((x) => x !== id) : [...now, id], out = { ...picks };
  if (next.length) out[placeId] = next; else delete out[placeId];
  return out;
}
const OUTSIDE = new Set(['nature', 'trekking', 'beach', 'diving', 'surf', 'adventure', 'motorbike', 'wildlife']);
/** For a rainy day: things that by their name happen indoors. */
export const indoors = (p: Place) => p.sights.filter((s) => /מוזיאון|סדנ|ספא|עיסוי|בישול|מופע|בית קפה|גלריה|אקווריום/.test(s.name) && !s.tags.some((t) => OUTSIDE.has(t))).slice(0, 3);

export type DayView = { date: string; index: number; stop: Scheduled; load: DayLoad; suggested: boolean; moving: boolean; bookings: Booking[] };
/** One day of the trip. Without a start date there are day numbers only. */
export function dayView(s: AppState, me: Person, index: number): Omit<DayView, 'date'> & { date: string | null } | null {
  const stop = schedule(s.route).find((x) => index >= x.firstDay && index < x.firstDay + x.days), p = stop && place(stop.id);
  if (!stop || !p) return null;
  const { sights, suggested } = sightsOfStop(p, stop.days, s, me), date = s.route.start && addDays(s.route.start, index);
  return { date, index, stop, suggested, load: spread(stop.days, sights, (one(me, 'pace') ?? 1) as 0 | 1 | 2)[index - stop.firstDay], moving: index === stop.firstDay && index > 0, bookings: date ? s.bookings.filter((b) => b.date === date) : [] };
}

export type MonthGrid = { year: number; month: number; /** Empty boxes before the 1st, Sunday first. */ before: number; days: { date: string; index: number | null; country: string | null; booked: boolean }[] };
export function calendar(r: Route, bookings: Booking[]): MonthGrid[] {
  if (!r.start || !r.stops.length) return [];
  const byDay = schedule(r).flatMap((s) => Array.from({ length: s.days }, () => place(s.id)!.country)), booked = new Set(bookings.map((b) => b.date)), out: MonthGrid[] = [], end = addDays(r.start, byDay.length - 1);
  for (let y = +r.start.slice(0, 4), m = month(r.start); out.length < 60 && `${y}-${String(m).padStart(2, '0')}` <= end.slice(0, 7); m === 12 ? (y++, (m = 1)) : m++) {
    const first = `${y}-${String(m).padStart(2, '0')}-01`, length = new Date(Date.UTC(y, m, 0)).getUTCDate();
    out.push({ year: y, month: m, before: new Date(toUtc(first)).getUTCDay(), days: Array.from({ length }, (_, i) => {
      const date = addDays(first, i), n = Math.round((toUtc(date) - toUtc(r.start!)) / DAY), inside = n >= 0 && n < byDay.length;
      return { date, index: inside ? n : null, country: inside ? byDay[n] : null, booked: booked.has(date) };
    }) });
  }
  return out;
}
/** Festivals that happen in a country while the route is there. The exact dates change every year, so they always carry a link to check. */
export function festivalsOnRoute(r: Route) {
  if (!r.start) return [];
  const months = new Map<string, Set<number>>();
  for (const s of schedule(r)) { const c = place(s.id)!.country, set = months.get(c) ?? new Set<number>(); for (let k = 0; k < s.days; k++) set.add(month(addDays(s.from!, k))); months.set(c, set); }
  return [...months].flatMap(([id, set]) => (country(id)?.festivals ?? []).filter((f) => f.months.some((m) => set.has(m))).map((f) => ({ country: country(id)!, festival: f })));
}

/** Hours from UTC, only for countries with one clock all over and no summer time. */
const CLOCK: Record<string, number> = { thailand: 7, vietnam: 7, cambodia: 7, laos: 7, myanmar: 6.5, malaysia: 8, singapore: 8, philippines: 8, brunei: 8, 'timor-leste': 9, nepal: 5.75, 'sri-lanka': 5.5, bhutan: 6, maldives: 5, bangladesh: 6, pakistan: 5, japan: 9, 'south-korea': 9, china: 8, taiwan: 8, uzbekistan: 5, kyrgyzstan: 6, tajikistan: 5 };
/** Sunrise and sunset by the standard formula, good to a few minutes. */
export function sun(countryId: string, [la, lo]: LatLon, date: string): [rise: string, set: string] | null {
  const zone = CLOCK[countryId];
  if (zone === undefined) return null;
  const r = Math.PI / 180, n = Math.round((toUtc(date) - Date.UTC(+date.slice(0, 4), 0, 0)) / DAY), g = ((2 * Math.PI) / 365) * (n - 1);
  const shift = 229.18 * (75e-6 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const tilt = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g);
  const h = Math.acos(Math.cos(90.833 * r) / (Math.cos(la * r) * Math.cos(tilt)) - Math.tan(la * r) * Math.tan(tilt)) / r;
  if (Number.isNaN(h)) return null;
  const text = (min: number) => { const m = Math.round((min + zone * 60 + 1440) % 1440) % 1440; return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };
  return [text(720 - 4 * (lo + h) - shift), text(720 - 4 * (lo - h) - shift)];
}
