import { describe, expect, it } from 'vitest';
import data from '../data/special.json';
import { newPerson } from '../state/model';
import { country, place, places } from './catalog';
import { matches } from './match';
import { isKnown, TOPICS } from './quiz';
import { fitPercent, instead, isFamous, isQuestion, isStar, likedIn, likeKey, ODD, special, STAR, styleOf } from './special';

const none = { stops: [], start: null, way: {} }, blank = newPerson('a', 'a');
const me = { ...blank, quiz: { ...blank.quiz, yes: Object.fromEntries(TOPICS.map((t, i) => [t.id, i % 2 ? 0 : 1])) as Record<string, 0 | 1> } };
const q = (x: Partial<typeof me> = {}) => ({ me: { ...me, ...x }, route: none, month: null, far: false });
describe('special', () => {
  it('every place has one attraction of its own', () => { for (const p of places) expect(p.sights.some((s) => s.id === (data.pick as Record<string, string>)[p.id]), p.id).toBe(true); expect(data.common.every((id) => place(id))).toBe(true); });
  it('gives a number only after there are answers, and a star only to a few', () => {
    const all = matches(me, null), n = [...all.values()].flatMap((c) => c.places.map((m) => fitPercent(m, all, true)!)), stars = n.filter(isStar).length;
    expect(isKnown(me)).toBe(true); expect(Math.min(...n)).toBeGreaterThanOrEqual(5); expect(Math.max(...n)).toBe(100); expect(stars).toBeGreaterThan(3); expect(stars).toBeLessThan(places.length / 3);
    expect(fitPercent([...all.values()][0].places[0], all, false)).toBeNull(); expect(isStar(null)).toBe(false); expect(isStar(STAR)).toBe(true);
  });
  it('finds the same kind of thing somewhere else', () => {
    const p = place('cao-bang')!, falls = p.sights.find((s) => s.name.includes('מפל'))!, list = instead(p, [falls], q());
    expect(likedIn(p, { [likeKey(p, falls)]: true })).toEqual([falls]);
    expect(list).toHaveLength(3); for (const x of list) { expect(x.sight.name).toContain('מפל'); expect(x.place.id).not.toBe('cao-bang'); }
    expect(new Set(list.map((x) => x.place.id)).size).toBe(3);
    const first = list[0].place.id;
    expect(instead(p, [falls], q({ marks: { [first]: 3 } })).some((x) => x.place.id === first)).toBe(false);
    expect(instead(p, [falls], { ...q(), route: { ...none, stops: [{ id: first, days: 2 }] } }).some((x) => x.place.id === first)).toBe(false);
  });
  it('almost every special attraction has something like it, and never in a country that is closed', () => {
    let empty = 0;
    for (const p of places) { const l = instead(p, [special(p).sight], q()); if (!l.length) empty++; for (const x of l) expect(country(x.place.country)!.noEntry).toBeFalsy(); }
    expect(empty).toBeLessThan(places.length * 0.35);
  });
});

describe('famous but not my style', () => {
  const all = matches(me, null), list = [...all.values()].flatMap((c) => c.places), odd = list.filter((m) => isQuestion(m, all, true));
  it('asks only about places that many guides name and that are not the style', () => {
    expect(odd.length).toBeGreaterThan(0); expect(odd.length).toBeLessThan(list.length / 3);
    for (const m of odd) { expect(isFamous(m.place)).toBe(true); expect(styleOf(m, all)).toBeLessThan(ODD); }
  });
  it('does not change with the month of the trip', () => {
    const july = matches(me, 7);
    expect([...july.values()].flatMap((c) => c.places).filter((m) => isQuestion(m, july, true)).map((m) => m.place.id).sort()).toEqual(odd.map((m) => m.place.id).sort());
  });
  it('says nothing before there are answers', () => expect(list.some((m) => isQuestion(m, all, false))).toBe(false));
});
describe('what a travel agent would say', () => {
  it('has a source for every line, and no empty lines', () => {
    for (const p of places) for (const x of [...(p.guide ?? []), ...(p.more ?? []), ...p.food, ...p.stays]) { expect(x.url, p.id).toMatch(/^https:\/\//); if ('k' in x) expect(x.text.length).toBeGreaterThan(11); }
    expect(places.filter((p) => p.guide && p.more).length).toBeGreaterThan(285);
  });
  it('never shows a name twice in the same list', () => { for (const p of places) for (const l of [p.stays, p.food, p.more ?? []]) expect(new Set(l.map((x) => x.name)).size, p.id).toBe(l.length); });
});
