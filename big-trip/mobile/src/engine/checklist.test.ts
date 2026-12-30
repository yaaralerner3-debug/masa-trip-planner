import { describe, expect, it } from 'vitest';
import type { Booking } from '../state/model';
import { checklist } from './checklist';

const route = { stops: [{ id: 'bangkok', days: 3 }, { id: 'pai', days: 4 }], start: '2027-03-01', way: {} };
const book = (f: string): Booking => ({ id: f, kind: 'other', name: 'x', date: null, note: '', for: f });

describe('what is still missing', () => {
  it('asks for the flights, the insurance, a sim, a bed in every place and the way between them', () => {
    const c = checklist(route, []);
    expect(c.before.map((x) => x.key)).toEqual(['flight:go', 'insurance', 'esim']);
    expect(c.after.map((x) => x.key)).toEqual(['flight:back']);
    expect(c.stops.map((s) => s.slots.map((x) => x.key))).toEqual([['bangkok:stay', 'bangkok:fun'], ['pai:way', 'pai:stay', 'pai:fun']]);
    expect([c.done, c.total]).toEqual([0, 7]);
  });
  it('dates each thing as on the route', () => {
    const c = checklist(route, []);
    expect([c.before[0].date, c.stops[1].slots[0].date, c.after[0].date]).toEqual(['2027-03-01', '2027-03-04', '2027-03-07']);
  });
  it('counts what was booked, and not attractions', () => {
    const c = checklist(route, [book('insurance'), book('pai:stay'), book('pai:stay'), book('bangkok:fun')]);
    expect([c.done, c.total]).toEqual([2, 7]);
    expect(c.stops[1].slots[1].booked).toHaveLength(2);
  });
  it('keeps what belongs to no place in the route', () => {
    expect(checklist(route, [book('hanoi:stay'), { ...book('x'), for: undefined }]).rest.map((b) => b.id)).toEqual(['hanoi:stay', 'x']);
  });
});
