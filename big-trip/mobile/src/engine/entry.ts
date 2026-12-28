import entryJson from '../data/entry.json';
import type { Person } from '../state/model';
import { country } from './catalog';
import { addDays, countDays, shortDate, today } from './dates';
import type { Planned } from './reminders';
import { byCountry, schedule, totalDays, type Route } from './route';

export const ENTRY_CHECKED = '26.12.2026';
export type Passport = 'il' | 'at';
/** `open` and `last` are days before entering, or before leaving the country with `exit`, or before leaving home with `home`. */
type Raw = { id: string; name: string; text: string; who?: Passport; open: number; last: number; exit?: true; home?: true; url?: string };
export const RULES = entryJson as Record<string, { max: Partial<Record<Passport, number>>; source: string; official?: true; note?: string; steps: Raw[] }>;
export type Step = { key: string; name: string; text: string; url?: string; country?: string; open: string | null; last: string | null; /** After this day it no longer matters. */ until: string | null; done: boolean };
export type Entry = { key: string; country: string; days: number; from: string | null; passport: Passport; blocked: boolean; max: number | null; tooLong: boolean; source?: string; official: boolean; note?: string; steps: Step[] };

const UNKNOWN: Raw[] = [{ id: 'rule', name: 'לבדוק מה צריך כדי להיכנס', text: 'אין לנו מידע מסודר על המדינה הזאת. בודקים באתר הרשמי שלה.', open: 60, last: 30 }];

/** The passport that works better there. Israeli, unless the Austrian one opens something. */
export function passportFor(id: string, me: Pick<Person, 'passports'>): Passport {
  if (!me.passports.includes('at')) return 'il';
  return !me.passports.includes('il') || country(id)?.austrian?.ok ? 'at' : 'il';
}
const isShut = (id: string, p: Passport, steps: Raw[]) => !!country(id)?.noEntry && !(p === 'at' && country(id)?.austrian?.ok) && !steps.length;

/** Every time a border is crossed into a country on the route, with what has to be arranged for this traveller. */
export function entries(r: Route, me: Pick<Person, 'passports' | 'entry'>): Entry[] {
  const seen: Record<string, number> = {};
  return byCountry(schedule(r)).map((g) => {
    const n = (seen[g.country] = (seen[g.country] ?? 0) + 1), key = `${g.country}~${n}`, passport = passportFor(g.country, me), rule = RULES[g.country];
    const own = (rule?.steps ?? []).filter((s) => !s.who || s.who === passport), shut = isShut(g.country, passport, own);
    const from = g.stops[0].from, to = g.stops[g.stops.length - 1].to, max = rule?.max[passport] ?? null;
    const steps = (shut ? [] : rule ? own : UNKNOWN).map((s): Step => {
      const base = s.home ? r.start : s.exit ? to : from, k = `${key}~${s.id}`;
      return { key: k, name: s.name, text: s.text, url: s.url, country: g.country, open: base && addDays(base, -s.open), last: base && addDays(base, -s.last), until: s.exit ? to : from, done: !!me.entry[k] };
    });
    return { key, country: g.country, days: g.days, from, passport, blocked: shut, max, tooLong: !!max && g.days > max, source: rule?.source, official: !!rule?.official, note: rule?.note, steps };
  });
}
/** What every trip needs, whatever the countries. */
export function general(r: Route, me: Pick<Person, 'entry'>): Step[] {
  const end = r.start && addDays(r.start, totalDays(r)), at = (n: number) => r.start && addDays(r.start, -n);
  return [{ key: 'trip~passport', name: 'דרכון בתוקף לחצי שנה אחרי הטיול', text: end ? `כלומר לפחות עד ${shortDate(addDays(end, 183))} ${addDays(end, 183).slice(0, 4)}. לוודא שיש גם כמה דפים ריקים.` : 'לוודא שיש גם כמה דפים ריקים.', open: at(120), last: at(45), until: r.start, done: !!me.entry['trip~passport'] }];
}
export const allSteps = (r: Route, me: Pick<Person, 'passports' | 'entry'>): Step[] => (r.stops.length ? [...general(r, me), ...entries(r, me).flatMap((e) => e.steps)] : []);

export type When = 'done' | 'late' | 'now' | 'later' | 'none' | 'past';
export const stateOf = (s: Step, now: string): When => (s.done ? 'done' : !s.open || !s.last ? 'none' : s.until && now > s.until ? 'past' : now > s.last ? 'late' : now >= s.open ? 'now' : 'later');
export const whenText = (s: Step, now: string): string => ({ done: 'נעשה', late: `היה כדאי עד ${s.last ? shortDate(s.last) : ''}. לעשות עכשיו`, now: `עכשיו, עד ${s.last ? shortDate(s.last) : ''}`, later: `מ־${s.open ? shortDate(s.open) : ''}`, none: '', past: 'כבר עבר' })[stateOf(s, now)];
/** What is open now or already late, the most urgent first. */
export const urgent = (r: Route, me: Pick<Person, 'passports' | 'entry'>, now: string) => allSteps(r, me).filter((s) => ['late', 'now'].includes(stateOf(s, now))).sort((a, b) => a.last!.localeCompare(b.last!));
export const entryLimit = (e: Entry) => (e.max ? (e.tooLong ? `מותר ${countDays(e.max)}, ובמסלול יש ${countDays(e.days)}` : `מותר עד ${countDays(e.max)}, ובמסלול ${countDays(e.days)}`) : `במסלול ${countDays(e.days)}. לכמה זמן מותר נקבע בוויזה או בכניסה`);

/** The phone rings the day a step opens, and again on its last day if it was not ticked. Only the nearest ones. */
export function planEntry(r: Route, people: Pick<Person, 'passports' | 'entry'>[], now: Date): Planned[] {
  const out = new Map<string, Planned>(), day = today(now);
  for (const me of people) for (const s of allSteps(r, me)) {
    if (s.done || !s.open || !s.last) continue;
    const name = s.country ? `${country(s.country)!.name}: ${s.name}` : s.name;
    for (const [d, body] of [[s.open, `הזמן לסדר. עד ${shortDate(s.last)}.`], [s.last, 'זה היום האחרון שכדאי. אם כבר סידרת, אפשר לסמן במזרחולי.']] as const) {
      if (d < day) continue;
      const [y, m, q] = d.split('-').map(Number), at = new Date(y, m - 1, q, 10).getTime();
      if (at > now.getTime()) out.set(`${s.key}|${name}|${d}`, { reminder: s.key, title: name, body, at });
    }
  }
  return [...out.values()].sort((a, b) => a.at - b.at).slice(0, 16);
}
