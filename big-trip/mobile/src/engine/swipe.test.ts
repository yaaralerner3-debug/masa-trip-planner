import { describe, expect, it } from 'vitest';
import { newPerson } from '../state/model';
import { country, FAR_REGIONS, places } from './catalog';
import type { Route } from './route';
import { answered, answerOf, closedTo, deck, left, MAYBE, NOPE, YES } from './swipe';

const me = newPerson('y', 'y'), th = places.filter((p) => p.country === 'thailand'), r: Route = { stops: [{ id: th[0].id, days: 3 }], start: null, way: {} }, none: Route = { stops: [], start: null, way: {} };
describe('swipe', () => {
  it('right is yes, left is no, and a small move is nothing', () => {
    expect([answerOf(200, 0, 390), answerOf(-200, 0, 390), answerOf(60, 0, 390), answerOf(40, 900, 390), answerOf(-40, -900, 390), answerOf(10, 2000, 390), answerOf(-60, 900, 390)]).toEqual([YES, NOPE, null, YES, NOPE, null, null]);
  });
  it('shows a country once each, without what is already in the route', () => {
    const d = deck('thailand', r, me, null, false);
    expect(d).toHaveLength(th.length - 1); expect(new Set(d).size).toBe(d.length); expect(d).not.toContain(th[0]);
    expect(deck('mine', r, me, null, false)).toHaveLength(d.length); expect(deck('route', r, me, null, false)).toEqual([th[0]]); expect(deck('mine', none, me, null, false)).toEqual([]);
  });
  it('the whole deck leaves out far continents and countries that cannot be entered, and mixes countries', () => {
    const d = deck('all', none, me, null, false);
    expect(d.length).toBeGreaterThan(150);
    for (const p of d) { const c = country(p.country)!; expect(FAR_REGIONS.has(c.region)).toBe(false); expect(closedTo(c, ['il'])).toBe(false); }
    expect(new Set(d.slice(0, 12).map((p) => p.country)).size).toBeGreaterThan(3);
    expect(deck('all', none, me, null, true).length).toBeGreaterThanOrEqual(d.length);
  });
  it('an answer takes a card out, taking it back returns it to its place', () => {
    const d = deck('thailand', none, me, null, false);
    expect(left(d, { [d[0].id]: YES, [d[1].id]: MAYBE })[0]).toBe(d[2]); expect(left(d, {})).toEqual(d);
    expect(answered({ [d[0].id]: YES, [d[1].id]: 0, [d[2].id]: NOPE, [d[3].id]: 4 }, YES).map((p) => p.id).sort()).toEqual([d[0].id, d[1].id].sort());
  });
});
