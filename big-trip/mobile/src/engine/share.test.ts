import { describe, expect, it } from 'vitest';
import { moveGoal, toggleGoal } from './goals';
import { emptyState, newPerson, type AppState } from '../state/model';
import { applyShared, canon, forSending, joinShared, mergeShared, movedLocks, readCode, readShared, showCode, toShared, uniquePerson, type Shared } from './share';

const state = (): AppState => ({
  ...emptyState(), route: { stops: [{ id: 'bangkok', days: 3 }, { id: 'pai', days: 4 }, { id: 'hanoi', days: 3 }], start: '2027-02-01', way: { 'bangkok~pai': 'x' } }, picks: { bangkok: ['a', 'b'] }, favorites: ['pai'],
  bookings: [{ id: 'k1', kind: 'fly', name: 'טיסה', date: '2027-02-01', note: '' }], expenses: [{ id: 'e1', what: 'אוכל', amount: 10, currency: 'THB', date: '2027-02-01', by: 'yy' }], budget: 1000,
  people: [{ ...newPerson('yy', 'אלף'), documents: [{ id: 'doc1', kind: 'passport', name: 'SECRETDOC', type: '', size: 1, date: '' }], saved: [{ id: 's', name: 'SECRETSPOT', type: '', country: '' }], reminders: [{ id: 'r', name: 'SECRETDAY', date: '2027-01-01', repeat: '', lead: 0, flowers: false }], diary: [{ id: 'd', date: '2027-01-01', text: 'SECRETDIARY', photos: [] }], extraPacking: [{ id: 'x', name: 'SECRETITEM' }], marks: { sapa: 3 }, passports: ['at'] }],
});
const base = (): Shared => toShared(state());
const edit = (f: (s: Shared) => void) => { const s = JSON.parse(JSON.stringify(base())) as Shared; f(s); return s; };
const both = (a: (s: Shared) => void, b: (s: Shared) => void) => mergeShared(base(), edit(a), edit(b));

describe('what leaves the phone', () => {
  it('has only the shared part', () => {
    const sent = JSON.stringify(forSending(state()));
    expect(Object.keys(forSending(state())).sort()).toEqual(['bookings', 'budget', 'expenses', 'favorites', 'goals', 'names', 'picks', 'route']);
    for (const w of ['SECRET', 'passport', 'sapa', 'quiz', 'marks', 'diary', 'documents']) expect(sent).not.toContain(w);
  });
  it('comes back the same, and refuses what it does not understand', () => {
    const s = forSending(state());
    expect(canon(readShared(JSON.parse(canon(s))))).toBe(canon(s));
    expect(readShared({ ...s, route: { ...s.route, stops: [...s.route.stops, { id: 'moon', days: 2 }] } })).toBeNull();
    expect(readShared({ ...s, future: 1 })).toBeNull();
    expect(readShared(null)).toBeNull();
  });
  it('keeps everything personal when it applies the other side', () => {
    const s = state(), n = applyShared(s, edit((x) => { x.budget = 5; x.names.yy = 'בית'; }));
    expect(n.budget).toBe(5); expect(n.people[0]).toEqual({ ...s.people[0], name: 'בית' });
  });
});
describe('two phones changing at once', () => {
  it('keeps both changes', () => {
    const r = both((s) => { s.route.stops.splice(1, 0, { id: 'sapa', days: 2 }); s.expenses.unshift({ ...s.expenses[0], id: 'e2' }); s.picks.bangkok = ['a', 'b', 'c']; }, (s) => { s.route.stops.push({ id: 'krabi', days: 5 }); s.route.stops[0].days = 6; s.expenses.unshift({ ...s.expenses[0], id: 'e3' }); s.picks.bangkok = ['b']; s.budget = 7; });
    expect(r.route.stops.map((x) => `${x.id}${x.days}`)).toEqual(['bangkok6', 'sapa2', 'pai4', 'hanoi3', 'krabi5']);
    expect(r.expenses.map((x) => x.id).sort()).toEqual(['e1', 'e2', 'e3']);
    expect(r.picks.bangkok).toEqual(['b', 'c']); expect(r.budget).toBe(7);
  });
  it('removes what one removed, unless the other just changed it', () => {
    expect(both((s) => { s.route.stops.splice(1, 1); }, () => {}).route.stops.map((x) => x.id)).toEqual(['bangkok', 'hanoi']);
    expect(both((s) => { s.route.stops.splice(1, 1); }, (s) => { s.route.stops[1].days = 9; }).route.stops[1]).toEqual({ id: 'pai', days: 9 });
    expect(both((s) => { s.bookings = []; }, () => {}).bookings).toEqual([]);
  });
  it('keeps the new order from either side', () => {
    const turn = (s: Shared) => { s.route.stops.reverse(); };
    expect(both(turn, (s) => { s.route.stops[0].days = 1; }).route.stops.map((x) => x.id)).toEqual(['hanoi', 'pai', 'bangkok']);
    expect(both((s) => { s.route.stops[0].days = 1; }, turn).route.stops.map((x) => x.id)).toEqual(['hanoi', 'pai', 'bangkok']);
  });
  it('a lock wins over a change of days, and a moved lock is noticed', () => {
    for (const r of [both((s) => { s.route.stops[1].locked = true; }, (s) => { s.route.stops[1].days = 9; }), both((s) => { s.route.stops[1].days = 9; }, (s) => { s.route.stops[1].locked = true; })]) expect(r.route.stops[1]).toEqual({ id: 'pai', days: 4, locked: true });
    const a = edit((s) => { s.route.stops[2].locked = true; }), b = mergeShared(base(), a, edit((s) => { s.route.stops[0].days = 5; }));
    expect(movedLocks(a.route, b.route)).toEqual(['hanoi']); expect(movedLocks(a.route, a.route)).toEqual([]);
  });
  it('keeps the marks and the lines of both in the shared list', () => {
    const start = edit((s) => { s.goals = [{ id: 'a', name: 'א', when: 'before' }, { id: 'b', name: 'ב', when: 'trip', done: true }]; }), copy = () => JSON.parse(JSON.stringify(start)) as Shared, m = copy(), t = copy();
    m.goals = [...toggleGoal(m.goals, 'a'), { id: 'idea-cook', name: 'ג', when: 'trip' }]; t.goals = [...moveGoal(toggleGoal(t.goals, 'b'), 'a', 'later'), { id: 'idea-cook', name: 'ג', when: 'trip' }];
    expect(mergeShared(start, m, t).goals).toEqual([{ id: 'a', name: 'א', when: 'later', done: true }, { id: 'b', name: 'ב', when: 'trip' }, { id: 'idea-cook', name: 'ג', when: 'trip' }]);
    expect(joinShared(m, base()).goals).toEqual(m.goals);
  });
  it('ends the same on both phones', () => {
    const a = edit((s) => { s.budget = 1; s.route.stops.push({ id: 'sapa', days: 2 }); }), b = edit((s) => { s.budget = 2; s.favorites = []; }), saved = mergeShared(base(), a, b);
    expect(canon(mergeShared(b, b, saved))).toBe(canon(saved)); expect(canon(mergeShared(base(), base(), saved))).toBe(canon(saved));
  });
});
describe('joining', () => {
  it('takes the shared route and keeps bookings and expenses of both', () => {
    const r = joinShared(edit((s) => { s.route.stops = [{ id: 'sapa', days: 1 }]; s.expenses[0].id = 'mine'; }), base());
    expect(r.route).toEqual(base().route); expect(r.expenses.map((x) => x.id).sort()).toEqual(['e1', 'mine']);
  });
  it('gives the first person a name of its own', () => {
    const s = uniquePerson({ ...emptyState(), expenses: [{ id: 'e', what: '', amount: 1, currency: 'ILS', date: '', by: 'p1' }] }, 'new');
    expect([s.current, s.people[0].id, s.expenses[0].by]).toEqual(['new', 'new', 'new']);
  });
  it('reads a code however it was typed', () => { expect(readCode(' abcd-efgh jk23 ')).toBe('ABCDEFGHJK23'); expect(showCode('ABCDEFGHJK23')).toBe('ABCD-EFGH-JK23'); });
});
