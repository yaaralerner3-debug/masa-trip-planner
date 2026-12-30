import { describe, expect, it } from 'vitest';
import { place } from './catalog';
import { DAYS, ITINERARIES } from './itineraries';
import { likelyHours } from './planner';

describe('hand-written routes', () => {
  it('stay in each place a sensible while, and have something to say about every day', () => {
    for (const r of ITINERARIES) for (const s of r.stops) {
      const p = place(s.id)!;
      expect(p.country, s.id).toBe(r.country);
      expect(s.days, `${r.id} ${s.id}`).toBeGreaterThanOrEqual(p.days[0]);
      expect(s.days, `${r.id} ${s.id}`).toBeLessThanOrEqual(p.days[2]);
      expect(DAYS[s.id].length, s.id).toBeGreaterThanOrEqual(s.days);
    }
  });
  it('never spend a long ride on a short stay', () => {
    for (const r of ITINERARIES) r.stops.forEach((s, i) => { if (i && likelyHours(r.stops[i - 1].id, s.id) >= 6) expect(s.days, `${r.id} ${s.id}`).toBeGreaterThanOrEqual(4); });
  });
  it('add up to the length in the title', () => {
    expect(ITINERARIES.map((r) => r.stops.reduce((n, s) => n + s.days, 0))).toEqual([14, 21, 14, 14]);
  });
});
