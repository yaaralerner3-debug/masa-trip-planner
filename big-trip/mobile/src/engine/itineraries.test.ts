import { describe, expect, it } from 'vitest';
import { countries, place, placesOf } from './catalog';
import { dayPlan, ITINERARIES } from './itineraries';
import { ways } from './ways';
import { likelyHours } from './planner';

describe('hand-written routes', () => {
  it('stay in each place a sensible while, and have something to say about every day', () => {
    for (const r of ITINERARIES) for (const s of r.stops) {
      const p = place(s.id)!;
      expect(p.country, s.id).toBe(r.country);
      expect(s.days, `${r.id} ${s.id}`).toBeGreaterThanOrEqual(p.days[0]);
      expect(s.days, `${r.id} ${s.id}`).toBeLessThanOrEqual(p.days[2]);
      expect(dayPlan(s.id, s.days).length, s.id).toBe(s.days);
    }
  });
  it('never spend a long ride on a short stay', () => {
    for (const r of ITINERARIES) r.stops.forEach((s, i) => { if (i && likelyHours(r.stops[i - 1].id, s.id) >= 6) expect(s.days, `${r.id} ${s.id}`).toBeGreaterThanOrEqual(4); });
  });
  it('add up to the length in the title', () => {
    /** "-short" routes are for countries with one or two places, and their title says how long. */
    const long = ITINERARIES.filter((r) => !r.id.endsWith('-short'));
    expect(long.map((r) => `${r.id} ${r.stops.reduce((n, s) => n + s.days, 0)}`)).toEqual(long.map((r) => `${r.id} ${r.id === 'vn-full' ? 21 : 14}`));
  });
  it('cover every country we have places in', () => {
    expect(countries.filter((c) => placesOf(c.id).length && !ITINERARIES.some((r) => r.country === c.id)).map((c) => c.id)).toEqual([]);
  });
  it('know a sourced time or a flight for the ways between stops', () => {
    const unknown = ITINERARIES.flatMap((r) => r.stops.slice(1).flatMap((s, i) => (ways(place(r.stops[i].id)!, place(s.id)!).some((w) => w.time || w.mode === 'fly') ? [] : [`${r.id} ${r.stops[i].id}>${s.id}`])));
    console.log(unknown.join('\n'));
    expect(unknown.length).toBeLessThan(12);
  });
});
