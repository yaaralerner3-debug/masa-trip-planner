import { describe, expect, it } from 'vitest';
import { newPerson } from '../state/model';
import { country, places } from './catalog';
import { isDate } from './dates';
import { allSteps, entries, planEntry, RULES, stateOf, urgent, whenText } from './entry';
import type { Route } from './route';

const first = (c: string) => places.find((p) => p.country === c)!.id;
const route = (start: string | null, ...l: [string, number][]): Route => ({ stops: l.map(([c, days]) => ({ id: first(c), days })), start, way: {} });
const ziv = { ...newPerson('z', 'z'), passports: ['il'] }, yaara = { ...newPerson('y', 'y'), passports: ['il', 'at'] };
const r = route('2027-02-01', ['thailand', 25], ['china', 16], ['indonesia', 24]);

describe('entry', () => {
  it('has a source for every country and a known country for every rule', () => {
    for (const [id, x] of Object.entries(RULES)) {
      expect(country(id), id).toBeTruthy(); expect(x.source).toMatch(/^https:/);
      for (const s of x.steps) { expect(s.open).toBeGreaterThan(s.last); if (s.url) expect(s.url).toMatch(/^https:/); }
      for (const who of ['il', 'at']) { const ids = x.steps.filter((s) => !s.who || s.who === who).map((s) => s.id); expect(new Set(ids).size).toBe(ids.length); }
    }
  });
  it('gives each traveller the steps of the passport that works there', () => {
    const of = (me: typeof ziv, c: string) => entries(r, me).find((e) => e.country === c)!;
    expect(of(ziv, 'china').steps.map((s) => s.name)).toContain('ויזת תייר, L');
    expect(of(yaara, 'china')).toMatchObject({ passport: 'at', max: 30 });
    expect(of(yaara, 'china').steps.map((s) => s.name)).not.toContain('ויזת תייר, L');
    expect(of(ziv, 'indonesia').steps[0].name).toContain('Calling');
    expect(of(yaara, 'indonesia').steps[0].name).toContain('e-VOA');
    expect(of(yaara, 'thailand').passport).toBe('il');
  });
  it('counts back from entering, from leaving home and from leaving the country', () => {
    const china = entries(r, ziv)[1];
    expect(china.from).toBe('2027-02-26');
    expect(china.steps.find((s) => s.key.endsWith('visa'))).toMatchObject({ open: '2026-12-03', last: '2027-01-11' });
    expect(china.steps.find((s) => s.key.endsWith('card'))).toMatchObject({ open: '2027-02-23', last: '2027-02-25' });
    const laos = entries(route('2027-02-01', ['laos', 12]), ziv)[0];
    expect(laos.steps.find((s) => s.key.endsWith('out'))).toMatchObject({ open: '2027-02-09', last: '2027-02-11' });
  });
  it('warns when the stay is longer than allowed, and says when there is no entry', () => {
    expect(entries(route(null, ['thailand', 31]), ziv)[0].tooLong).toBe(true);
    expect(entries(route(null, ['thailand', 30]), ziv)[0].tooLong).toBe(false);
    expect(entries(route(null, ['malaysia', 5]), ziv)[0]).toMatchObject({ blocked: true, steps: [] });
  });
  it('keeps two visits to one country apart', () => expect(entries(route(null, ['thailand', 5], ['laos', 5]), ziv).map((e) => e.key)).toEqual(['thailand~1', 'laos~1']));
  it('shows no dates before there is a start, and plans nothing', () => {
    const x = route(null, ['thailand', 5]);
    expect(allSteps(x, ziv).every((s) => stateOf(s, '2026-12-26') === 'none' && whenText(s, '2026-12-26') === '')).toBe(true);
    expect(planEntry(x, [ziv], new Date(2026, 11, 26))).toEqual([]);
    expect(allSteps(route('2027-02-01'), ziv)).toEqual([]);
  });
  it('knows what is open, late and done', () => {
    const s = entries(r, ziv)[1].steps[0];
    expect([stateOf(s, '2026-12-02'), stateOf(s, '2026-12-03'), stateOf(s, '2027-01-11'), stateOf(s, '2027-01-12'), stateOf({ ...s, done: true }, '2027-01-12')]).toEqual(['later', 'now', 'now', 'late', 'done']);
    expect(urgent(r, ziv, '2026-12-26').map((x) => x.key)).toEqual(['trip~passport', 'china~1~visa', 'indonesia~1~visa'].sort((a, b) => ({ 'trip~passport': 0, 'china~1~visa': 1, 'indonesia~1~visa': 2 })[a]! - ({ 'trip~passport': 0, 'china~1~visa': 1, 'indonesia~1~visa': 2 })[b]!));
  });
  it('stops asking once inside the country', () => { expect(urgent(r, ziv, '2027-02-26').some((x) => x.country === 'china')).toBe(true); expect(urgent(r, ziv, '2027-02-27').some((x) => x.country === 'china' || x.country === 'thailand')).toBe(false); });
  it('rings on the first and the last day, not for the past or for what was done', () => {
    const now = new Date(2026, 11, 26, 12), all = planEntry(r, [ziv], now), of = (k: string) => all.filter((x) => x.reminder === k).length;
    expect([of('china~1~visa'), of('thailand~1~card')]).toEqual([1, 2]);
    expect(all.length).toBeLessThanOrEqual(16); expect(all.every((x) => x.at > now.getTime())).toBe(true);
    expect(planEntry(r, [{ ...ziv, entry: { 'china~1~visa': true } }], now).some((x) => x.reminder === 'china~1~visa')).toBe(false);
    expect(planEntry(r, [ziv, { ...ziv }], now).length).toBe(all.length);
  });
  it('gives a whole date for every step of every country', () => {
    for (const c of new Set(places.map((p) => p.country))) for (const me of [ziv, yaara]) for (const s of allSteps(route('2027-02-01', [c, 3]), me)) expect(isDate(s.open) && isDate(s.last)).toBe(true);
  });
});
