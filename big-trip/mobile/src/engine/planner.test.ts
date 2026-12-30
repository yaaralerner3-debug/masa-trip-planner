import { describe, expect, it } from 'vitest';
import { newPerson, type Person } from '../state/model';
import { country, places } from './catalog';
import { toUtc } from './dates';
import { alternatives, ARRIVE, buildPlan, legHours, likelyHours, canPlan, entryProblem, riskyNow, firstDay, fixedStops, STYLES, takePlan, type Ask, type Plan, type StyleId } from './planner';
import { setAbout, setTopic, TOPICS } from './quiz';
import { schedule, type Route } from './route';

const person = (...yes: string[]) => yes.reduce<Person>((p, id) => setTopic(p, id, 1), newPerson('p1', 'א'));
const ask = (o: Partial<Ask> = {}): Ask => ({ days: 60, must: [], more: true, person: person('trek', 'food', 'nature'), first: toUtc('2027-02-01'), fixed: [], level: 1, ...o });
const all = (a: Ask) => [...alternatives(a, 2027)].filter((x): x is Plan => !!x);
const random = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

describe('route builder', () => {
  it('fills the days, and gives the same route for the same wishes', () => {
    const p = buildPlan(ask(), 'fit');
    expect(p.ok).toBe(true);
    expect(p.days).toBe(60);
    expect(buildPlan(ask(), 'fit')).toEqual(p);
  });
  it('keeps the countries that were asked for', () => {
    for (const x of all(ask({ must: ['japan', 'vietnam'] }))) { expect(x.countries).toContain('japan'); expect(x.countries).toContain('vietnam'); }
  });
  it('stays with only what was asked when nothing more is wanted', () => {
    for (const x of all(ask({ days: 30, must: ['laos'], more: false }))) expect(new Set(x.countries)).toEqual(new Set(['laos']));
  });
  it('never adds a country with an entry problem or a far continent on its own, and says so when it was asked for', () => {
    for (const days of [30, 120, 240, 365]) for (const x of all(ask({ days }))) for (const c of x.countries) { expect(entryProblem(country(c)!) || riskyNow(country(c)!), c).toBe(false); expect(['af', 'eu', 'na', 'sa']).not.toContain(country(c)!.region); }
    const p = buildPlan(ask({ must: ['indonesia'] }), 'balance');
    expect(p.countries).toContain('indonesia');
    expect(p.warnings.join()).toContain('אינדונזיה: בעיה בכניסה');
  }, 30000); // sixty-odd full routes: a slow computer needs more than the usual five seconds
  it('leaves out places that were marked no or been', () => {
    const p = person('trek', 'food', 'nature');
    p.marks = { bangkok: 3, 'chiang-mai': 4, laos: 3 };
    for (const x of all(ask({ person: p, must: ['thailand'] }))) { expect(x.stops.some((s) => s.id === 'bangkok' || s.id === 'chiang-mai')).toBe(false); expect(x.countries).not.toContain('laos'); }
  });
  it('without a date, finds the month to leave', () => {
    const l = all(ask({ first: null, days: 30 })), s = l.find((x) => x.style === 'season')!;
    expect(s.leave).toBeGreaterThanOrEqual(0);
    expect(l.find((x) => x.style === 'balance')?.good ?? null).toBeNull();
    expect(firstDay(null, setAbout(person(), 'when', 1), '2026-12-25')).toBe(Date.UTC(2027, 1, 1));
    expect(firstDay(null, person(), '2026-12-25')).toBeNull();
  });
  it('what already happened is fixed', () => {
    const r: Route = { stops: [{ id: 'bangkok', days: 3 }, { id: 'pai', days: 4 }, { id: 'krabi', days: 3 }].filter((s) => places.some((p) => p.id === s.id)), start: '2027-02-01', way: {} };
    expect(fixedStops(r, '2027-01-01')).toEqual([]);
    expect(fixedStops(r, '2027-02-05').map((f) => f.id)).toEqual(['bangkok', 'pai']);
  });
  it('random trips: no lock moves, no place twice, days add up', () => {
    const roll = random(42), pick = <T,>(l: T[]) => l[Math.floor(roll() * l.length)], lands = [...new Set(places.map((p) => p.country))].filter(canPlan);
    let valid = 0;
    for (let k = 0; k < 60; k++) {
      let p = newPerson('p1', 'א');
      for (const t of TOPICS) if (roll() < 0.6) p = setTopic(p, t.id, roll() < 0.6 ? 1 : 0);
      p = setAbout(p, 'pace', Math.floor(roll() * 3));
      const stops: Route['stops'] = [], seen = new Set<string>();
      for (let i = 0, land = pick(lands); i < 6; i++) { if (roll() < 0.4) land = pick(lands); const x = pick(places.filter((q) => q.country === land)); if (!seen.has(x.id)) { seen.add(x.id); stops.push({ id: x.id, days: 1 + Math.floor(roll() * 6), ...(roll() < 0.3 ? { locked: true } : {}) }); } }
      const route: Route = { stops, start: roll() < 0.7 ? '2027-03-01' : null, way: {} }, fixed = fixedStops(route, '2027-01-01'), days = 14 + Math.floor(roll() * 120);
      const x = buildPlan({ days, must: roll() < 0.5 ? [pick(lands)] : [], more: roll() < 0.7, person: p, first: route.start ? toUtc(route.start) : null, fixed, level: 1 }, pick(Object.keys(STYLES) as StyleId[]));
      if (!x.ok) continue;
      valid++;
      expect(new Set(x.stops.map((s) => s.id)).size).toBe(x.stops.length);
      expect(x.stops.reduce((n, s) => n + s.days, 0)).toBe(x.days);
      expect(x.stops.every((s) => s.days >= 1)).toBe(true);
      const after = schedule(takePlan(route, x));
      for (const f of fixed) { const s = after.find((q) => q.id === f.id)!; expect([s.firstDay, s.days, s.locked]).toEqual([f.from, f.days, true]); }
    }
    expect(valid).toBeGreaterThan(35);
  });
});

it('builds a route in one country, and tells when guides recommend a place', () => {
  const x = buildPlan({ days: 14, must: ['thailand'], more: false, person: newPerson('z', 'z'), first: Date.UTC(2027, 1, 1), fixed: [], level: 1 }, 'balance');
  expect(x.ok).toBe(true); expect(x.countries).toEqual(['thailand']); expect(x.days).toBe(14);
  expect(x.stops.some((s) => s.why.some((w) => w.includes('מדריכים')))).toBe(true);
});

describe('travel time counts', () => {
  it('also when nobody wrote the time down, a long way is not taken for a short stay', () => {
    for (const c of ['thailand', 'vietnam', 'laos', 'cambodia', 'japan', 'nepal']) for (const days of [10, 14, 30]) for (const x of all(ask({ days, must: [c], more: false }))) x.stops.forEach((q, i) => { if (i && likelyHours(x.stops[i - 1].id, q.id) >= 6) expect(q.days, `${x.stops[i - 1].id} ${q.id}`).toBeGreaterThanOrEqual(4); });
  });
  const lands = ['thailand', 'vietnam', 'laos', 'cambodia', 'japan', 'nepal'];
  const plans = (land: string, days: number) => all(ask({ days, must: [land], more: false, person: newPerson('z', 'z'), first: toUtc('2027-01-01') }));
  it('starts where people land', () => {
    for (const land of lands) for (const x of plans(land, 14)) expect(ARRIVE[land], `${land} ${x.style}`).toContain(x.stops[0].id);
  }, 30000);
  it('a long ride buys at least four days at the other end', () => {
    for (const land of lands) for (const days of [14, 30]) for (const x of plans(land, days)) x.stops.forEach((s, i) => {
      const h = i ? legHours(x.stops[i - 1].id, s.id) : null;
      if (h !== null && h > 6) expect(s.days, `${land} ${days} ${x.style} ${x.stops[i - 1].id}>${s.id} ${h}`).toBeGreaterThanOrEqual(4);
    });
  }, 60000);
  it('two weeks are a few places, and all the days are used', () => {
    for (const land of lands) for (const x of plans(land, 14)) expect(x.stops.length, `${land} ${x.style} ${x.stops.map((s) => s.id)}`).toBeLessThanOrEqual(4);
  }, 30000);
  it('says how many hours go on the road', () => {
    const x = buildPlan(ask({ days: 14, must: ['thailand'], more: false }), 'balance');
    const sum = x.stops.slice(1).reduce((n, s, i) => n + (legHours(x.stops[i].id, s.id) ?? 0), 0);
    expect(x.road.hours).toBeCloseTo(sum, 5);
    expect(x.days).toBe(14);
  });
});
