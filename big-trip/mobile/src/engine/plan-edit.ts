import { country, place, placesOf } from './catalog';
import { BEEN, NO } from './match';
import { ARRIVE, buildPlan, canPlan, chain, measure, recommended, type Ask, type Laid, type Plan, type PlanStop } from './planner';

/** Changing a suggested plan by hand, before it becomes the route. Every change returns a whole new plan with its numbers counted again. */
export type Who = Pick<Ask, 'person' | 'first' | 'level'>;
export type Block = { country: string; stops: PlanStop[]; days: number; fixed: boolean };

export const blocks = (x: Plan): Block[] => x.stops.reduce<Block[]>((l, q) => {
  const last = l[l.length - 1];
  if (last?.country === q.country) { last.stops.push(q); last.days += q.days; last.fixed ||= !!q.fixed; } else l.push({ country: q.country, stops: [q], days: q.days, fixed: !!q.fixed });
  return l;
}, []);

const again = (x: Plan, stops: Laid[], who: Who): Plan => (stops.length ? { ...measure(stops, who, x.style), ...(who.first === x.first && x.leave !== undefined ? { leave: x.leave } : {}) } : x);
/** The same order with another day to leave. */
export const remake = (x: Plan, who: Who): Plan => again(x, x.stops, who);
/** The road inside every country is put in order again, as it is now entered and left from somewhere else. */
function join(l: Block[]): Laid[] {
  const out: Laid[] = [];
  l.forEach((b, i) => {
    const before = out[out.length - 1]?.id ?? null, after = l[i + 1]?.stops[0].id ?? null, order = b.fixed ? b.stops : chain(b.stops, before, after);
    out.push(...order.map((o) => b.stops.find((s) => s.id === o.id)!));
  });
  return out;
}

/** Whether a country can go to another turn: nothing fixed moves, and nothing jumps over it. */
export const canMove = (x: Plan, from: number, to: number) => { const l = blocks(x); return !!l[from] && !!l[to] && from !== to && !l.slice(Math.min(from, to), Math.max(from, to) + 1).some((b) => b.fixed); };
export function moveLand(x: Plan, from: number, to: number, who: Who): Plan {
  if (!canMove(x, from, to)) return x;
  const l = blocks(x), [b] = l.splice(from, 1);
  l.splice(to, 0, b);
  // Two visits to one country that now touch become one.
  const merged = l.reduce<Block[]>((o, q) => { const last = o[o.length - 1]; if (last?.country === q.country) o[o.length - 1] = { ...last, stops: [...last.stops, ...q.stops], days: last.days + q.days, fixed: last.fixed || q.fixed }; else o.push(q); return o; }, []);
  return again(x, join(merged), who);
}
/** The earliest turn a country can take: the first one, or right after what is fixed. */
export const earliest = (x: Plan, k: number) => { let to = k; while (to > 0 && canMove(x, k, to - 1)) to--; return to; };
export function dropLand(x: Plan, k: number, who: Who): Plan {
  const l = blocks(x);
  return !l[k] || l[k].fixed || l.length < 2 ? x : again(x, join(l.filter((_, i) => i !== k)), who);
}
export function dropStop(x: Plan, id: string, who: Who): Plan {
  return x.stops.length < 2 || x.stops.find((s) => s.id === id)?.fixed ? x : again(x, x.stops.filter((s) => s.id !== id), who);
}
export function stopDays(x: Plan, id: string, by: number, who: Who): Plan {
  return again(x, x.stops.map((s) => (s.id === id && !s.fixed ? { ...s, days: Math.min(90, Math.max(1, s.days + by)) } : s)), who);
}
/** One more day goes to the place that is the shortest for what it has, one less comes off the longest. */
export function landDays(x: Plan, k: number, by: 1 | -1, who: Who): Plan {
  const full = (s: PlanStop) => s.days / place(s.id)!.days[1], free = (blocks(x)[k]?.stops ?? []).filter((s) => !s.fixed && (by > 0 || s.days > 1));
  if (!free.length) return x;
  return stopDays(x, free.reduce((a, b) => ((by > 0 ? full(b) < full(a) : full(b) > full(a)) ? b : a)).id, by, who);
}
/** One step inside the same country. */
export const canStep = (x: Plan, i: number, by: 1 | -1) => { const a = x.stops[i], b = x.stops[i + by]; return !!a && !!b && a.country === b.country && !a.fixed && !b.fixed; };
export function stepStop(x: Plan, i: number, by: 1 | -1, who: Who): Plan {
  if (!canStep(x, i, by)) return x;
  const l = [...x.stops];
  [l[i], l[i + by]] = [l[i + by], l[i]];
  return again(x, l, who);
}
/** Places of a country that are not in the plan, the most recommended first. What was marked "no" or "been" stays out. */
export const missing = (x: Plan, land: string, who: Who) => placesOf(land).filter((p) => !x.stops.some((s) => s.id === p.id) && who.person.marks[p.id] !== NO && who.person.marks[p.id] !== BEEN).sort((a, b) => recommended(b) - recommended(a));
export function putStop(x: Plan, id: string, who: Who): Plan {
  const p = place(id), l = blocks(x), k = l.map((b) => b.country).lastIndexOf(p?.country ?? '');
  if (!p || k < 0 || x.stops.some((s) => s.id === id)) return x;
  const s: Laid = { id, days: p.days[0], why: [] };
  l[k] = { ...l[k], stops: [...l[k].stops, s as PlanStop] };
  return again(x, join(l), who);
}
/** A country goes at the end, with the days it is worth. */
export function putLand(x: Plan, land: string, who: Who, farRegions?: boolean): Plan {
  if (!canPlan(land) || x.countries.includes(land)) return x;
  const made = buildPlan({ ...who, days: country(land)!.info!.stay.ideal, must: [land], more: false, fixed: [], farRegions }, x.style), got = made.stops.filter((s) => s.country === land);
  return got.length ? again(x, join([...blocks(x), { country: land, stops: got, days: 0, fixed: false }]), who) : x;
}
/** Locked places whose date moved because something before them changed. */
export const shifted = (was: Plan, now: Plan) => now.stops.filter((s) => s.fixed && was.stops.find((q) => q.id === s.id)?.from !== s.from).map((s) => s.id);
/** A trip that opens where no flight from Israel usually lands. */
export const noGate = (x: Plan) => { const s = x.stops[0]; return !!s && !s.fixed && !!ARRIVE[s.country] && !ARRIVE[s.country].includes(s.id); };
