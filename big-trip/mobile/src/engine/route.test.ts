import { describe, expect, it } from 'vitest';
import { addStop, arrange, moveStop, removeStop, schedule, setDays, stopOn, toggleLock, totalDays, monthsFor, type Route } from './route';

const empty: Route = { stops: [], start: null, way: {} };
const make = (...ids: string[]): Route => ids.reduce((r, id) => addStop(r, id), empty);

describe('route', () => {
  it('adds a place once, with the recommended days', () => {
    const r = addStop(make('tokyo'), 'tokyo');
    expect(r.stops).toHaveLength(1);
    expect(r.stops[0].days).toBe(5);
  });
  it('ignores places that do not exist', () => expect(make('atlantis').stops).toEqual([]));
  it('keeps a new place next to the others of its country', () => {
    expect(make('bangkok', 'tokyo', 'chiang-mai').stops.map((s) => s.id)).toEqual(['bangkok', 'chiang-mai', 'tokyo']);
  });
  it('never changes a locked stop', () => {
    let r = toggleLock(make('bangkok', 'chiang-mai', 'pai'), 0);
    expect(removeStop(r, 0)).toEqual(r);
    expect(setDays(r, 0, 9)).toEqual(r);
    expect(moveStop(r, 1, -1)).toEqual(r);
    r = toggleLock(r, 0);
    expect(removeStop(r, 0).stops).toHaveLength(2);
  });
  it('moves, and stays put at the edges', () => {
    const r = make('bangkok', 'chiang-mai');
    expect(moveStop(r, 1, -1).stops[0].id).toBe('chiang-mai');
    expect(moveStop(r, 0, -1)).toEqual(r);
    expect(moveStop(r, 1, 1)).toEqual(r);
  });
  it('keeps days between 1 and 90', () => {
    const r = make('bangkok');
    expect(setDays(r, 0, 0).stops[0].days).toBe(1);
    expect(setDays(r, 0, 500).stops[0].days).toBe(90);
  });
  it('does not change the route it was given', () => {
    const r = make('bangkok', 'pai');
    const before = JSON.stringify(r);
    removeStop(r, 0); setDays(r, 0, 3); moveStop(r, 0, 1); arrange(r);
    expect(JSON.stringify(r)).toBe(before);
  });
  it('arranges by distance and leaves locked stops in place', () => {
    const r = toggleLock({ ...empty, stops: ['tokyo', 'bangkok', 'kyoto', 'chiang-mai'].map((id) => ({ id, days: 2 })) }, 0);
    const ids = arrange(r).stops.map((s) => s.id);
    expect(ids[0]).toBe('tokyo');
    expect(Math.abs(ids.indexOf('bangkok') - ids.indexOf('chiang-mai'))).toBe(1);
  });
  it('gives every stop its dates', () => {
    const r: Route = { ...setDays(setDays(make('bangkok', 'pai'), 0, 3), 1, 2), start: '2027-02-27' };
    const s = schedule(r);
    expect(s.map((x) => [x.from, x.to])).toEqual([['2027-02-27', '2027-03-01'], ['2027-03-02', '2027-03-03']]);
    expect(totalDays(r)).toBe(5);
    expect(stopOn(r, '2027-03-02')?.id).toBe('pai');
    expect(stopOn(r, '2027-03-04')).toBeNull();
    expect(stopOn(r, '2027-02-26')).toBeNull();
  });
  it('works without a start date', () => {
    expect(schedule(make('bangkok'))[0].from).toBeNull();
    expect(stopOn(make('bangkok'), '2027-01-01')).toBeNull();
  });
  it('says how the season is on the days of the stay', () => {
    const r: Route = { ...make('chiang-mai'), start: '2027-01-10' };
    expect(schedule(r)[0].season).toBe('good');
    expect(schedule({ ...r, start: '2027-04-10' })[0].season).not.toBe('good');
  });
  it('finds months that suit everyone', () => {
    const m = monthsFor(['bangkok', 'chiang-mai']);
    expect(m.best).toContain(1);
  });
});
