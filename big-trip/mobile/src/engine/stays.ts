import { addDays } from './dates';
import { schedule, type Route } from './route';

export type StayDates = { from: string; to: string };
/** Longest stay Booking lets one search for. */
const LONGEST = 30;
/** The nights of the next visit to a place, as on the route. Nothing once it has begun or when there is no date yet. */
export function stayDates(r: Route, id: string, now: string): StayDates | null {
  const s = schedule(r).find((x) => x.id === id && x.from && x.from >= now);
  return s ? { from: s.from!, to: addDays(s.from!, Math.min(LONGEST, s.days)) } : null;
}
const params = (d: StayDates | null) => (d ? `checkin=${d.from}&checkout=${d.to}&` : '') + 'group_adults=2&no_rooms=1&group_children=0';
/** The price is asked on Booking itself, for these dates, so it is always the current one. */
export const stayLink = (url: string, d: StayDates | null) => (url.startsWith('https://www.booking.com/') ? `${url}${url.includes('?') ? '&' : '?'}${params(d)}` : url);
export const staySearch = (name: string, country: string, d: StayDates | null) => `https://www.booking.com/searchresults.html?ss=${encodeURIComponent(`${name}, ${country}`)}&${params(d)}`;
/** What the sample prices are: the night they were asked for, and when they were read. */
export function stayNote(at?: { checked: string; night: string }): string {
  const say = (d: string) => `${+d.slice(8)}.${+d.slice(5, 7)}.${d.slice(0, 4)}`;
  return `מחיר לשניים ללילה לדוגמה, מ־Booking, ללילה של ${say(at?.night ?? '2027-03-10')}, נבדק ${say(at?.checked ?? '2026-12-22')}.`;
}
