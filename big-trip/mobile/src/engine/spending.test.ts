import { describe, expect, it } from 'vitest';
import { settle, spending, shares } from './spending';
import type { Expense } from '../state/model';
import type { Route } from './route';

const route: Route = { start: '2027-03-01', way: {}, stops: [{ id: 'bangkok', days: 5 }, { id: 'tokyo', days: 5 }] };
const e = (id: string, amount: number, date: string, more: Partial<Expense> = {}): Expense => ({ id, what: 'x', amount, currency: 'ILS', date, by: 'p1', ...more });

describe('spending', () => {
  const list = [e('1', 100, '2027-03-01', { cat: 'food' }), e('2', 300, '2027-03-02', { cat: 'stay' }), e('3', 200, '2027-03-07'), e('4', 50, '2027-02-01', { cat: 'fly' })];
  const s = spending(list, route, '2027-03-08');
  it('totals by category, biggest first, with no category as other', () => {
    expect(s.total).toBe(650);
    expect(s.byCategory).toEqual([['stay', 300], ['other', 200], ['food', 100], ['fly', 50]]);
  });
  it('totals the last seven days and the current month', () => { expect(s.week).toBe(500); expect(s.month).toBe(600); });
  it('puts each expense in the country the route was in that day', () => expect(s.byCountry).toEqual({ thailand: 400, japan: 200 }));
  it('averages over the trip days so far, without flights, and forecasts the rest', () => {
    expect(s.perDay).toBe(86);
    expect(s.forecast).toBe(650 + 86 * 3);
  });
  it('does not guess before three trip days have passed', () => expect(spending(list, route, '2027-03-02').forecast).toBeNull());
});

describe('splitting', () => {
  it('says who owes whom, only for what was marked as shared', () => {
    expect(settle([e('1', 100, '2027-03-01', { split: true }), e('2', 40, '2027-03-01', { split: true, by: 'p2' }), e('3', 999, '2027-03-01')], ['p1', 'p2'])).toEqual({ from: 'p2', to: 'p1', amount: 30 });
  });
  it('is quiet when even, or when there are not two people', () => {
    expect(settle([], ['p1', 'p2'])).toBeNull();
    expect(settle([e('1', 100, '2027-03-01', { split: true })], ['p1'])).toBeNull();
  });
  it('splits a budget between countries by days and price', () => expect(shares(1000, { thailand: 5, japan: 5 }, { thailand: 1, japan: 3 })).toEqual({ thailand: 250, japan: 750 }));
});
