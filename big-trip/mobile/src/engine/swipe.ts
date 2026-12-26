import type { Mark } from '../state/model';
import { country, FAR_REGIONS, place, places, type Country, type Place } from './catalog';
import { matches, type Traveller } from './match';
import { entryProblem, riskyNow } from './planner';
import type { Route } from './route';
import { saidYes, type Partner } from './together';

/** Swiping only writes the marks that already exist everywhere in the app, so there is one answer for each place. */
export const YES = 1, MAYBE = 2, NOPE = 3;
export type Answer = typeof YES | typeof MAYBE | typeof NOPE;
/** Either a country, or one of these. */
export const SCOPES = [['all', 'הכול'], ['mine', 'המדינות שלנו'], ['route', 'מה שבמסלול']] as const;

/** What the other one said yes to. */
export const THEIRS = 'theirs';
const scoreOf = (m: ReturnType<typeof matches>, p: Place) => m.get(p.country)!.places.find((x) => x.place.id === p.id)!.score;
const inRoute = (r: Route) => new Set(r.stops.map((s) => s.id));
export const routeLands = (r: Route) => [...new Set(r.stops.map((s) => place(s.id)!.country))];
/** No way in with the passports this person has. */
export const closedTo = (c: Country, passports: string[]) => !!c.noEntry && !(passports.includes('at') && c.austrian?.ok);

/** The cards of one scope, best first. The next ones of the same country wait a little, so it does not start with ten in a row. */
export function deck(scope: string, r: Route, me: Traveller & { passports: string[] }, month: number | null, far: boolean, other: Partner | null = null): Place[] {
  if (scope === THEIRS) { const m = matches(me, month); return places.filter((p) => saidYes(other, p.id)).sort((a, b) => scoreOf(m, b) - scoreOf(m, a)); }
  if (scope === 'route') return r.stops.map((s) => place(s.id)!);
  const has = inRoute(r), all = matches(me, month), lands = country(scope) ? [scope] : scope === 'mine' ? routeLands(r) : [...new Set(places.map((p) => p.country))].filter((id) => {
    const c = country(id)!;
    return (far || !FAR_REGIONS.has(c.region)) && !closedTo(c, me.passports) && !entryProblem({ ...c, noEntry: undefined } as Country) && !riskyNow(c);
  });
  return lands.flatMap((id) => (all.get(id)?.places ?? []).map((m, i) => ({ p: m.place, v: m.score - i * 0.25 }))).sort((a, b) => b.v - a.v).map((x) => x.p).filter((p) => !has.has(p.id));
}
export const left = (cards: Place[], marks: Record<string, Mark>) => cards.filter((p) => marks[p.id] === undefined);
/** What was answered. "Must" counts as a yes. */
export function answered(marks: Record<string, Mark>, a: Answer): Place[] {
  return places.filter((p) => marks[p.id] === a || (a === YES && marks[p.id] === 0));
}
/** How far a card has to go, or how fast, to count as an answer. Right is yes, left is no, in every language. */
export function answerOf(x: number, speed: number, width: number): Answer | null {
  const far = width * 0.28;
  if (x > far || (speed > 700 && x > 30)) return YES;
  if (x < -far || (speed < -700 && x < -30)) return NOPE;
  return null;
}
