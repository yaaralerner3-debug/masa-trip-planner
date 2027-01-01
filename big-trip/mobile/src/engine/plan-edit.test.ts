import { describe, expect, it } from 'vitest';
import { newPerson } from '../state/model';
import { toUtc } from './dates';
import { blocks, canMove, canStep, dropLand, dropStop, earliest, landDays, missing, moveLand, noGate, putLand, putStop, shifted, stepStop, stopDays, type Who } from './plan-edit';
import { ARRIVE, buildPlan, type Plan } from './planner';

const who: Who = { person: newPerson('p1', 'א'), first: toUtc('2027-02-01'), level: 1 };
const plan = buildPlan({ ...who, days: 60, must: ['thailand', 'vietnam', 'laos'], more: false, fixed: [] }, 'balance');
/** Days run one after the other with no hole, no place twice, and the sums agree. */
const sound = (x: Plan) => {
  let n = 0;
  for (const s of x.stops) { expect(s.from).toBe(n); expect(s.days).toBeGreaterThan(0); n += s.days; }
  expect(x.days).toBe(n);
  expect(Object.values(x.daysIn).reduce((a, b) => a + b, 0)).toBe(n);
  expect(new Set(x.stops.map((s) => s.id)).size).toBe(x.stops.length);
};

describe('changing a suggested plan', () => {
  it('any country can be the first one, with the same places and days', () => {
    for (let k = 0; k < blocks(plan).length; k++) {
      const land = blocks(plan)[k].country, x = moveLand(plan, k, earliest(plan, k), who);
      sound(x);
      expect(x.countries[0]).toBe(land);
      expect(x.stops.map((s) => s.id).sort()).toEqual(plan.stops.map((s) => s.id).sort());
      expect(x.daysIn).toEqual(plan.daysIn);
      expect(ARRIVE[land] && x.stops.some((s) => ARRIVE[land].includes(s.id)) ? noGate(x) : false).toBe(false);
    }
  });
  it('seasons, roads and money follow the change', () => {
    const x = moveLand(plan, 0, blocks(plan).length - 1, who), y = stopDays(plan, plan.stops[0].id, 5, who);
    expect(x.stops.map((s) => s.from)).not.toEqual(plan.stops.map((s) => s.from));
    expect(x.road).not.toEqual(plan.road);
    expect(y.days).toBe(plan.days + 5);
    expect(y.usd).toBeGreaterThan(plan.usd);
    expect(buildPlan({ ...who, days: 60, must: ['thailand', 'vietnam', 'laos'], more: false, fixed: [] }, 'balance')).toEqual(plan);
  });
  it('days per country, places in and out, a country in and out', () => {
    const more = landDays(plan, 0, 1, who), less = landDays(plan, 0, -1, who), land = plan.countries[0];
    expect(more.daysIn[land]).toBe(plan.daysIn[land] + 1);
    expect(less.daysIn[land]).toBe(plan.daysIn[land] - 1);
    const out = dropStop(plan, plan.stops[1].id, who), back = putStop(out, plan.stops[1].id, who), no = dropLand(plan, 1, who), japan = putLand(plan, 'japan', who);
    for (const x of [more, less, out, back, no, japan]) sound(x);
    expect(out.stops.length).toBe(plan.stops.length - 1);
    expect(back.stops.length).toBe(plan.stops.length);
    expect(no.countries).not.toContain(plan.countries[1]);
    expect(japan.countries[japan.countries.length - 1]).toBe('japan');
    expect(missing(plan, land, who).some((p) => plan.stops.some((s) => s.id === p.id))).toBe(false);
  });
  it('places step only inside their country', () => {
    const last = blocks(plan)[0].stops.length - 1;
    expect(canStep(plan, last, 1)).toBe(false);
    expect(stepStop(plan, last, 1, who)).toBe(plan);
    if (last > 0) expect(stepStop(plan, 0, 1, who).stops[1].id).toBe(plan.stops[0].id);
  });
  it('what is fixed stays where it is', () => {
    const first = plan.stops[0], x = { ...plan, stops: plan.stops.map((s, i) => (i ? s : { ...s, fixed: 'נעול', locked: true })) };
    expect(canMove(x, 0, 1)).toBe(false);
    expect(canMove(x, 1, 0)).toBe(false);
    expect(earliest(x, 2)).toBe(1);
    expect(dropLand(x, 0, who)).toBe(x);
    expect(dropStop(x, first.id, who)).toBe(x);
    expect(stopDays(x, first.id, 3, who).stops[0].days).toBe(first.days);
    expect(shifted(x, landDays(x, 1, 1, who))).toEqual([]);
  });
  it('a long play never breaks the plan, and it never empties', () => {
    let x = plan, seed = 7;
    const r = (n: number) => (seed = (seed * 16807) % 2147483647) % n;
    for (let i = 0; i < 150; i++) {
      const n = blocks(x).length, s = x.stops[r(x.stops.length)];
      x = [() => moveLand(x, r(n), r(n), who), () => landDays(x, r(n), r(2) ? 1 : -1, who), () => stepStop(x, r(x.stops.length), 1, who), () => dropStop(x, s.id, who), () => { const m = missing(x, s.country, who)[0]; return m ? putStop(x, m.id, who) : x; }, () => stopDays(x, s.id, -2, who), () => (n > 2 ? dropLand(x, r(n), who) : putLand(x, ['japan', 'laos', 'sri-lanka'][r(3)], who))][r(7)]();
      sound(x);
    }
    for (const q of [...x.stops]) x = dropStop(x, q.id, who);
    expect(x.stops.length).toBe(1);
  });
});
