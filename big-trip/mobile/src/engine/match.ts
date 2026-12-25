import type { Mark } from '../state/model';
import { countries, placesOf, TAGS, type Country, type Place, type Sight } from './catalog';
import { month as monthOf } from './dates';
import { isKnown, one, picked, TOPICS, type Asked } from './quiz';
import type { Season } from './route';

/** Everything the match looks at in a person. */
export type Traveller = Asked & { marks: Record<string, Mark> };
export type Match = { place: Place; score: number; /** The score without the season, for the route builder. */ base: number; why: string[]; warn: string[]; season: Season };
export type Level = 'top' | 'mid' | 'low' | 'few';
export type CountryMatch = { country: Country; places: Match[]; score: number; fitting: number; why: string[]; season: Season; level: Level | null };
export const LEVEL_NAMES: Record<Level, string> = { top: 'מתאים במיוחד', mid: 'מתאים לך', low: 'פחות בשבילך', few: 'עוד אין מספיק מידע' };

const CAVE = /מער(ה|ת|ות)( |$|,|\.)/;
const texts = new Map<string, string>();
/** What is written about a place: its name, the short text and its attractions. */
const textOf = (p: Place) => { let t = texts.get(p.id); if (t === undefined) texts.set(p.id, (t = [p.name, p.about, ...p.sights.map((s) => s.name)].join(' | '))); return t; };
function mentions(p: Place, words: string): boolean {
  const walks = p.sights.filter((s) => s.tags.includes('trekking')), waves = p.sights.filter((s) => s.tags.includes('surf'));
  switch (words) {
    case '@short': return walks.some((s) => s.days <= 0.5);
    case '@day': return walks.some((s) => s.days > 0.5 && s.days <= 1);
    case '@long': return p.kind === 'trek' || walks.some((s) => s.days > 1);
    case '@surf0': return waves.some((s) => s.level !== 'advanced');
    case '@surf1': return waves.length > 0;
    default: return new RegExp(words).test(textOf(p));
  }
}
export const seasonIn = (x: { best: number[]; ok: number[] }, m: number | null): Season => (!m || !x.best.length ? null : x.best.includes(m) ? 'good' : x.ok.includes(m) ? 'ok' : 'bad');
/** The month of the trip: the date that was set, or the answer to "when". */
export function monthOfTrip(p: Asked, start: string | null): number | null {
  if (start) return monthOf(start);
  const w = one(p, 'when');
  return w !== undefined && w < 12 ? w + 1 : null;
}

/** One place for one person: what pulls them there, and what to watch for. Only from what is written about the place. */
export function match(place: Place, p: Asked, m: number | null): Match {
  let base = 0;
  const why: [weight: number, text: string][] = [], warn: string[] = [];
  const has = (t: string) => place.tags.includes(t) || place.sights.some((s) => s.tags.includes(t)), fear = (i: number) => picked(p, 'fear', i);
  for (const t of TOPICS) {
    const yes = p.quiz.yes[t.id];
    if (yes === undefined) continue;
    const main = t.tags.some((x) => place.tags.includes(x));
    if (!yes) { if (main) base -= 0.7; continue; }
    if (main) { base += 1; why.push([1, TAGS[t.tags[0]]]); }
    for (const n of p.quiz.more[t.id] ?? []) {
      const [label, words] = t.more[n];
      if (mentions(place, words) && (main || t.tags.some(has) || !words.startsWith('@'))) { base += 1.4; why.push([2, label]); }
    }
  }
  const fit = one(p, 'fit'), swim = one(p, 'swim'), evening = one(p, 'evening');
  if (place.kind === 'trek' && fit === 0) { base -= 1.5; warn.push('טרק שדורש כושר'); } else if (fit === 0 && place.sights.some((s) => s.level === 'advanced' && s.tags.includes('trekking'))) warn.push('יש הליכות למנוסים');
  if (has('diving') && (swim === 0 || fear(1))) { base -= 0.8; warn.push('יש פעילות במים'); }
  if (has('motorbike') && p.quiz.yes.moto && p.quiz.more.moto?.includes(0) && !picked(p, 'licence', 1)) warn.push('לרכיבה לבד צריך רישיון אופנוע');
  if (evening === 2) base += (place.social - 3) * 0.4;
  if (evening === 0) { base -= (place.social - 3) * 0.4; if (place.social >= 5) warn.push('רועש וחברתי מאוד'); }
  if (fear(4) && place.kind === 'reserve') { base -= 0.5; warn.push('שמורה עם חיות בר'); }
  if (fear(5) && CAVE.test(textOf(place))) warn.push('יש ביקור במערה');
  if (fear(3) && place.kind === 'city') { base -= 0.5; warn.push('עיר צפופה'); }
  const season = seasonIn(place, m);
  return { place, base, score: base + (season === 'good' ? 0.8 : season === 'bad' ? -1.2 : 0), why: [...new Set(why.sort((a, b) => b[0] - a[0]).map((w) => w[1]))], warn: [...new Set(warn)], season };
}

function build(p: Asked, m: number | null): Map<string, CountryMatch> {
  const out = new Map<string, CountryMatch>(), known = isKnown(p);
  for (const country of countries) {
    const places = placesOf(country.id).map((x) => match(x, p, m)).sort((a, b) => b.score - a.score), count = new Map<string, number>();
    for (const x of places) for (const w of x.why) count.set(w, (count.get(w) ?? 0) + 1);
    out.set(country.id, {
      country, places, score: places.slice(0, 6).reduce((n, x) => n + Math.max(0, x.score), 0) / 6, fitting: places.filter((x) => x.why.length && x.score >= 1).length,
      why: [...count].sort((a, b) => b[1] - a[1]).map(([w]) => w), season: seasonIn(country, m), level: null,
    });
  }
  const best = Math.max(0.01, ...[...out.values()].map((x) => x.score));
  if (known) for (const x of out.values()) x.level = x.places.length < 3 ? 'few' : x.score >= best * 0.72 ? 'top' : x.score >= best * 0.45 ? 'mid' : 'low';
  return out;
}
let last: { quiz: unknown; taste: unknown; m: number | null; out: Map<string, CountryMatch> } | null = null;
/** Every country for one person. The last result is kept, because many cards ask for the same one. */
export function matches(p: Asked, m: number | null) {
  if (last?.quiz !== p.quiz || last.taste !== p.taste || last.m !== m) last = { quiz: p.quiz, taste: p.taste, m, out: build(p, m) };
  return last.out;
}

export const NO = 3, BEEN = 4;
/** What to do at one place: what must not be missed and what fits, leaving out what the person cannot or prefers not to do. */
export function sightsFor(place: Place, p: Asked, extra?: string[]): Sight[] {
  const yes = new Set<string>(), no = new Set<string>(), fear = (i: number) => picked(p, 'fear', i);
  for (const t of TOPICS) if (p.quiz.yes[t.id] === 1) t.tags.forEach((x) => yes.add(x)); else if (p.quiz.yes[t.id] === 0) t.tags.forEach((x) => no.add(x));
  const closed = (s: Sight) => (s.level === 'advanced' && one(p, 'fit') === 0) || (s.tags.includes('diving') && (one(p, 'swim') === 0 || fear(1))) || (fear(5) && CAVE.test(s.name)) || (fear(0) && /באנג|גשר (זכוכית|תלוי)|צניחה|מצוק/.test(s.name));
  const value = (s: Sight) => (s.must ? 2 : 0) + (s.tags.some((t) => yes.has(t)) ? 1.6 : 0) - (s.tags.length && s.tags.every((t) => no.has(t)) ? 3 : 0) + (extra && s.tags.some((t) => extra.includes(t)) ? 1 : 0) - s.days * 0.05;
  return place.sights.filter((s) => !closed(s)).map((s) => [value(s), s] as const).filter(([v]) => v > -1).sort((a, b) => b[0] - a[0]).map(([, s]) => s);
}
