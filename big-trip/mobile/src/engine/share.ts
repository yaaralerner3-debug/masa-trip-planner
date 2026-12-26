import type { AppState, Choices } from '../state/model';
import { clean } from './backup';
import { schedule, type Route, type Stop } from './route';

/** The part of the trip both phones have. Everything else is personal and never leaves the phone. */
export type Shared = Pick<AppState, 'route' | 'picks' | 'bookings' | 'expenses' | 'favorites' | 'budget' | 'names' | 'choices'>;
export const toShared = (s: AppState): Shared => ({
  route: s.route, picks: s.picks, bookings: s.bookings, expenses: s.expenses, favorites: s.favorites, budget: s.budget,
  names: { ...s.names, ...Object.fromEntries(s.people.filter((p) => p.name).map((p) => [p.id, p.name])) },
  // Only the answers about places and the hearts. The rest of a person stays on the phone.
  choices: { ...s.choices, ...Object.fromEntries(s.people.map((p) => [p.id, { marks: p.marks, likes: p.likes }])) },
});
/** The same text for the same content, whatever the order of the keys. */
export const canon = (x: unknown): string => JSON.stringify(x, (_, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v)) ?? '';
const same = (a: unknown, b: unknown) => canon(a) === canon(b);
/** Reads what came from outside without trusting it. Null when a part is not understood, for example a place this version does not know. */
export function readShared(raw: unknown): Shared | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = clean({ ...raw, people: [] } as Record<string, unknown>, {});
  if (!r.ok) return null;
  const s = toShared({ ...r.state, people: [] });
  return same(s, raw) ? s : null;
}
/** What is sent. Goes through the same reading, so it always comes back the same. */
export const forSending = (s: AppState): Shared => { const r = clean({ ...toShared(s), people: [] } as Record<string, unknown>, {}); return r.ok ? toShared({ ...r.state, people: [] }) : toShared(s); };
export const applyShared = (s: AppState, x: Shared): AppState => ({ ...s, ...x, started: true, people: s.people.map((p) => { const name = x.names[p.id] || p.name, c = x.choices[p.id]; return name === p.name && (!c || (same(c.marks, p.marks) && same(c.likes, p.likes))) ? p : { ...p, name, ...(c ? { marks: c.marks, likes: c.likes } : {}) }; }) });

/** One value: whoever changed it wins. When both did, mine, because it is being saved now. An edit beats a removal. */
const pickOne = <T,>(base: T | undefined, mine: T | undefined, theirs: T | undefined): T | undefined => (same(mine, base) ? theirs : same(theirs, base) ? mine : mine ?? theirs);
function mergeMap<T>(base: Record<string, T>, mine: Record<string, T>, theirs: Record<string, T>, one: (b: T | undefined, m: T | undefined, t: T | undefined) => T | undefined = pickOne): Record<string, T> {
  const out: Record<string, T> = {};
  for (const k of new Set([...Object.keys(theirs), ...Object.keys(mine)])) { const v = one(base[k], mine[k], theirs[k]); if (v !== undefined) out[k] = v; }
  return out;
}
/** Keeps the order of whoever moved things, and puts what the other one added after the same neighbour. */
function mergeOrder(base: string[], mine: string[], theirs: string[], keep: Set<string>): string[] {
  const common = (l: string[]) => l.filter((x) => base.includes(x) && mine.includes(x) && theirs.includes(x)), moved = !same(common(mine), common(base));
  const [lead, other] = moved ? [mine, theirs] : [theirs, mine], out = lead.filter((x) => keep.has(x));
  other.forEach((x, i) => {
    if (!keep.has(x) || out.includes(x)) return;
    const before = other.slice(0, i).reverse().find((y) => out.includes(y));
    out.splice(before ? out.indexOf(before) + 1 : 0, 0, x);
  });
  return out;
}
function mergeList<T extends { id: string }>(base: T[], mine: T[], theirs: T[], fix: (m: T, t: T, out: T) => T = (_, __, out) => out): T[] {
  const by = (l: T[]) => Object.fromEntries(l.map((x) => [x.id, x])) as Record<string, T>, ids = (l: T[]) => l.map((x) => x.id);
  const all = mergeMap(by(base), by(mine), by(theirs), (b, m, t) => (m && t ? fix(m, t, mergeMap<unknown>(b ?? {}, m, t) as T) : pickOne(b, m, t)));
  return mergeOrder(ids(base), ids(mine), ids(theirs), new Set(Object.keys(all))).map((id) => all[id]);
}
const mergeSet = (base: string[] = [], mine: string[] = [], theirs: string[] = []) => mergeOrder(base, mine, theirs, new Set([...mine, ...theirs].filter((x) => (mine.includes(x) && theirs.includes(x)) || !base.includes(x))));
/** A stop that only one of them locked keeps the days it was locked with. */
const lockedDays = (m: Stop, t: Stop, out: Stop): Stop => (out.locked && !!m.locked !== !!t.locked ? { ...out, days: (m.locked ? m : t).days } : out);

const mergeChoices = (b: Choices | undefined, m: Choices | undefined, t: Choices | undefined): Choices | undefined => (m || t ? { marks: mergeMap(b?.marks ?? {}, m?.marks ?? b?.marks ?? {}, t?.marks ?? b?.marks ?? {}), likes: mergeMap(b?.likes ?? {}, m?.likes ?? b?.likes ?? {}, t?.likes ?? b?.likes ?? {}) } : undefined);
export function mergeShared(base: Shared, mine: Shared, theirs: Shared): Shared {
  const b = base.route, m = mine.route, t = theirs.route, notes = mergeMap(b.notes ?? {}, m.notes ?? {}, t.notes ?? {}), warnings = pickOne(b.warnings, m.warnings, t.warnings);
  return {
    route: { stops: mergeList(b.stops, m.stops, t.stops, lockedDays), start: pickOne(b.start, m.start, t.start) ?? null, way: mergeMap(b.way, m.way, t.way), ...(m.notes || t.notes ? { notes } : {}), ...(warnings ? { warnings } : {}) },
    picks: mergeMap(base.picks, mine.picks, theirs.picks, (x, y, z) => { const l = mergeSet(x, y, z); return l.length ? l : undefined; }),
    bookings: mergeList(base.bookings, mine.bookings, theirs.bookings), expenses: mergeList(base.expenses, mine.expenses, theirs.expenses),
    favorites: mergeSet(base.favorites, mine.favorites, theirs.favorites), budget: pickOne(base.budget, mine.budget, theirs.budget) ?? null, names: mergeMap(base.names, mine.names, theirs.names),
    choices: mergeMap(base.choices, mine.choices, theirs.choices, mergeChoices),
  };
}
/** Joining: the route is the one that was shared. Bookings, expenses and hearts of both are kept. */
export function joinShared(mine: Shared, theirs: Shared): Shared {
  const none: Shared = { route: { stops: [], start: null, way: {} }, picks: {}, bookings: [], expenses: [], favorites: [], budget: null, names: {}, choices: {} }, all = mergeShared(none, mine, theirs);
  return { ...theirs, bookings: all.bookings, expenses: all.expenses, favorites: all.favorites, names: { ...mine.names, ...theirs.names }, choices: all.choices, budget: theirs.budget ?? mine.budget };
}
/** Locked stops whose first day changed, so the app can say so instead of staying quiet. */
export function movedLocks(before: Route, after: Route): string[] {
  const then = new Map(schedule(before).filter((s) => s.locked).map((s) => [s.id, s.from ?? s.firstDay]));
  return schedule(after).filter((s) => s.locked && then.has(s.id) && then.get(s.id) !== (s.from ?? s.firstDay)).map((s) => s.id);
}
/** Two phones that never met both call their first person p1, so the name becomes unique before joining. */
export function uniquePerson(s: AppState, id: string): AppState {
  if (!s.people.some((p) => p.id === 'p1')) return s;
  return { ...s, current: s.current === 'p1' ? id : s.current, people: s.people.map((p) => (p.id === 'p1' ? { ...p, id } : p)), expenses: s.expenses.map((e) => (e.by === 'p1' ? { ...e, by: id } : e)) };
}
export const readCode = (x: string) => x.toUpperCase().replace(/[^A-Z0-9]/g, '');
export const showCode = (x: string) => x.match(/.{1,4}/g)?.join('-') ?? x;
