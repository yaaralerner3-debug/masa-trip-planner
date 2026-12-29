import { describe, expect, it } from 'vitest';
import { emptyState, newPerson, type AppState } from '../state/model';
import { around, needsNear } from './around';
import { place, places } from './catalog';
import { calendar, dayView, festivalsOnRoute, spread, sun, togglePick, extraId, sightsOfStop } from './days';
import { checkList, dueMove, movesOf, planMoves } from './moves';
import { readBackup, writeBackup } from './backup';
import phrases from '../data/phrases.json';

const trip = (): AppState => ({ ...emptyState(), route: { stops: [{ id: 'bangkok', days: 3 }, { id: 'chiang-mai', days: 5 }], start: '2027-01-30', way: {} }, bookings: [{ id: 'b1', kind: 'fly', name: 'טיסה חזרה', date: '2027-02-02', note: '' }] });

describe('days', () => {
  it('puts every attraction on some day', () => {
    for (const p of places) for (const n of [1, 3, 6]) { const d = spread(n, p.sights); expect(d).toHaveLength(n); expect(new Set(d.flatMap((x) => x.sights)).size).toBe(p.sights.length); }
  });
  it('shows a day by its number, with the picks and the bookings of that date', () => {
    const s = trip(), me = s.people[0], sight = place('bangkok')!.sights[0];
    s.picks = togglePick({}, 'bangkok', sight.id);
    const all = [0, 1, 2].map((i) => dayView(s, me, i)!);
    expect(all.flatMap((d) => d.load.sights)).toContain(sight);
    expect(all.every((d) => !d.suggested)).toBe(true);
    expect(dayView(s, me, 3)).toMatchObject({ date: '2027-02-02', moving: true, suggested: true });
    expect(dayView(s, me, 3)!.bookings).toHaveLength(1);
    expect(dayView(s, me, 8)).toBeNull();
    expect(togglePick(s.picks, 'bangkok', sight.id)).toEqual({});
  });
  it('draws the months, across the turn of a month and of a year', () => {
    const s = trip(), g = calendar(s.route, s.bookings);
    expect(g.map((m) => m.month)).toEqual([1, 2]);
    expect(g.flatMap((m) => m.days).filter((d) => d.index !== null)).toHaveLength(8);
    expect(g[1].before).toBe(1);
    expect(g[1].days[1]).toMatchObject({ date: '2027-02-02', booked: true, index: 3 });
    expect(calendar({ ...s.route, start: '2026-12-30' }, []).map((m) => m.year)).toEqual([2026, 2027]);
  });
  it('knows the sun and the festivals', () => {
    expect(sun('thailand', place('bangkok')!.at, '2027-02-01')).toEqual([expect.stringMatching(/^6:4/), expect.stringMatching(/^18:(1|2)/)]);
    expect(sun('indonesia', [0, 0], '2027-02-01')).toBeNull();
    expect(festivalsOnRoute({ stops: [{ id: 'bangkok', days: 3 }], start: '2027-04-12', way: {} }).some((f) => f.festival.name.includes('סונגקראן'))).toBe(true);
  });
});
describe('moving', () => {
  it('finds every move and offers the nearest check once', () => {
    const s = trip(), m = movesOf(s.route, s.bookings), me = s.people[0];
    expect(m.map((x) => x.date)).toEqual(['2027-01-30', '2027-02-02', '2027-02-06']);
    expect(dueMove(m, me, '2027-01-28')).toBeNull();
    expect(dueMove(m, me, '2027-02-01')).toBe(m[1]);
    expect(dueMove(m, { ...me, checks: { [m[1].key]: { on: {}, done: '2027-02-01' } } }, '2027-02-01')).toBeNull();
    expect(planMoves(m, s.people, new Date(2027, 1, 1, 8)).map((x) => new Date(x.at).getDate())).toEqual([1, 5]);
  });
  it('asks for everything from home, and later only for what was packed', () => {
    const s = trip(), m = movesOf(s.route, []), me = { ...s.people[0], packed: { tshirt: true as const } };
    expect(checkList(me, s.route, m[0]).flatMap((g) => g.items).length).toBeGreaterThan(20);
    const later = checkList(me, s.route, m[1]).flatMap((g) => g.items.map((i) => i.id));
    expect(later).toContain('tshirt'); expect(later).toContain('passport'); expect(later).not.toContain('longsleeve');
  });
});
describe('around, phrases and backup', () => {
  it('finds what is near, nearest first', () => {
    const p = place('bangkok')!, a = around(p.at);
    expect(a.places[0].place).toBe(p);
    expect(a.sights.every((x, i) => x.km < 60 && (!i || x.km >= a.sights[i - 1].km))).toBe(true);
    expect(needsNear(p.at)[0].url).toContain('google.com/maps');
  });
  it('has a line for every phrase', () => { for (const l of Object.values(phrases.langs)) expect([0, phrases.say.length]).toContain(l.lines.length); });
  it('keeps the new things in a backup and drops broken ones', () => {
    const s = trip(); s.picks = { bangkok: [place('bangkok')!.sights[0].id] }; s.people[0].next = { mood: ['sea'], left: 30, no: ['pai'] }; s.people[0].checks = { 'a~b~2027-02-02': { on: { passport: true } } };
    const r = readBackup(writeBackup(s, {}));
    expect(r.ok && [r.state.picks, r.state.bookings, r.state.people[0].next, r.state.people[0].checks]).toEqual([s.picks, s.bookings, s.people[0].next, s.people[0].checks]);
    const bad = readBackup(writeBackup({ ...s, picks: { bangkok: ['nope'], zzz: ['a'] }, bookings: [{ id: '../x' }, 7] } as unknown as AppState, {}));
    expect(bad.ok && [bad.state.picks, bad.state.bookings]).toEqual([{}, []]);
  });
});

describe('things to do without a card of their own', () => {
  const p = places.find((x) => x.more?.length && x.sights.length)!, me = newPerson('a', ''), id = extraId(p.more![0]);
  it('can be planned next to the suggestions', () => {
    const x = sightsOfStop(p, 3, { picks: { [p.id]: [id] } }, me);
    expect(x.sights.length).toBeGreaterThan(1);
    expect(x.sights.map((s) => s.id)).toContain(id);
  });
  it('can be planned next to a chosen attraction, and survive a backup', () => {
    const picks = { [p.id]: [p.sights[0].id, id] };
    expect(sightsOfStop(p, 3, { picks }, me).sights.map((s) => s.id)).toEqual(picks[p.id]);
    const r = readBackup(writeBackup({ ...trip(), picks }, {}));
    expect(r.ok && r.state.picks).toEqual(picks);
  });
});
