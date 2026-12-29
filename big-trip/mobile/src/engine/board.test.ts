import { describe, expect, it } from 'vitest';
import type { Booking } from '../state/model';
import { board } from './board';
import type { Route } from './route';

const route: Route = { stops: [{ id: 'bangkok', days: 3 }, { id: 'chiang-mai', days: 4 }, { id: 'pai', days: 2 }], start: '2027-03-01', way: {} };
const b = (id: string, kind: Booking['kind'], date: string | null): Booking => ({ id, kind, name: id, date, note: '' });

describe('trip board', () => {
  it('counts every arrival, the way home and a bed in every stop as open when nothing is booked', () => {
    const x = board(route, []);
    expect([x.open.moves, x.open.stays, x.stops.length, x.days, x.countries]).toEqual([4, 3, 3, 9, 1]);
    expect([x.end, x.home]).toEqual(['2027-03-09', false]);
  });
  it('ticks a bed only for a date inside the stop', () => {
    const x = board(route, [b('a', 'stay', '2027-03-03'), b('c', 'stay', '2027-03-08')]);
    expect(x.stops.map((s) => s.stay)).toEqual([true, false, true]);
    expect(x.open.stays).toBe(1);
  });
  it('ticks a ride on the day of the move or the night before, once', () => {
    const x = board(route, [b('night', 'land', '2027-03-03'), b('fly', 'fly', '2027-03-01'), b('back', 'fly', '2027-03-09')]);
    expect(x.stops.map((s) => s.ride)).toEqual([true, true, false]);
    expect([x.home, x.open.moves]).toEqual([true, 1]);
  });
  it('does not guess without a date', () => {
    const x = board({ ...route, start: null }, [b('a', 'stay', '2027-03-03'), b('n', 'fly', null)]);
    expect([x.end, x.open.stays, x.open.moves, x.undated]).toEqual([null, 3, 4, 1]);
  });
  it('is empty for an empty route', () => {
    expect(board({ stops: [], start: null, way: {} }, []).open).toEqual({ moves: 0, stays: 0 });
  });
});
