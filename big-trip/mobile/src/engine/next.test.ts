import { describe, expect, it } from 'vitest';
import { newPerson } from '../state/model';
import { country, place, places } from './catalog';
import { riskyNow, entryProblem } from './planner';
import { different, insertNext, offers, type NextAsk } from './next';

const ask = (x: Partial<NextAsk> = {}): NextAsk => ({ person: newPerson('a', ''), route: { stops: [], start: null, way: {} }, at: 'bangkok', month: 2, wish: { mood: [], left: 0, no: [] }, turns: [], level: 1, farRegions: false, ...x });

describe('what next', () => {
  it('never offers the same place, one on the route, or one that was turned down', () => {
    const l = offers(ask({ route: { stops: [{ id: 'pai', days: 3 }], start: null, way: {} }, wish: { mood: [], left: 0, no: ['khao-sok'] } })).map((o) => o.place.id);
    expect(l.length).toBeGreaterThan(10);
    for (const id of ['bangkok', 'pai', 'khao-sok']) expect(l).not.toContain(id);
  });
  it('never offers a dangerous or closed country, unless it was asked for', () => {
    const lands = new Set(places.map((p) => p.country).filter((c) => riskyNow(country(c)!) || entryProblem(country(c)!)));
    expect(lands.has('myanmar')).toBe(true);
    for (const at of ['bangkok', 'chiang-mai', 'dushanbe', null]) for (const o of offers(ask({ at }))) if (o.place.country !== (at && place(at)!.country)) expect(lands.has(o.place.country)).toBe(false);
    const p = { ...newPerson('a', ''), marks: { myanmar: 0 as const } };
    expect(offers(ask({ at: null, month: 12, person: p })).some((o) => o.place.country === 'myanmar')).toBe(true);
  });
  it('listens: sea, time left, staying in the country', () => {
    expect(different(offers(ask({ wish: { mood: ['sea'], left: 0, no: [] } }))).every((o) => o.moods.includes('ים וחופים'))).toBe(true);
    expect(offers(ask({ wish: { mood: [], left: 3, no: [] } })).every((o) => o.days <= 3)).toBe(true);
    expect(offers(ask({ turns: ['same'] })).every((o) => o.place.country === 'thailand')).toBe(true);
    expect(offers(ask({ turns: ['out'] })).every((o) => o.place.country !== 'thailand')).toBe(true);
  });
  it('says the road is an estimate, or unknown, when it is', () => {
    for (const o of offers(ask())) if (o.road === null) expect(o.estimate).toBe(true);
  });
  it('goes in right after here, and never before something locked', () => {
    const r = { stops: [{ id: 'bangkok', days: 3 }, { id: 'pai', days: 2 }, { id: 'hanoi', days: 3, locked: true }], start: '2027-02-01', way: {} };
    expect(insertNext(r, 'krabi-none', 'bangkok', 2).route).toBe(r);
    const x = insertNext(r, 'sapa', 'bangkok', 2);
    expect(x.late).toBe(true);
    expect(x.route.stops.map((s) => s.id)).toEqual(['bangkok', 'pai', 'hanoi', 'sapa']);
    const free = insertNext({ ...r, stops: r.stops.slice(0, 2) }, 'sapa', 'bangkok', 2);
    expect(free.route.stops.map((s) => s.id)).toEqual(['bangkok', 'sapa', 'pai']);
    expect(insertNext({ ...r, stops: [] }, 'sapa', 'bangkok', 2).route.stops.map((s) => s.id)).toEqual(['bangkok', 'sapa']);
  });
});
