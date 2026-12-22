import { describe, expect, it } from 'vitest';
import { EMPTY, back, canContinue, chooseWhen, next, nextMonths, parseSaved, setFarContinents, toggleInterest, toggleRegion, whenText, type Answers } from '../src/modules/onboarding/answers';
import { HOME_REGIONS } from '../src/modules/destinations/regions';

const TODAY = '2026-12-22';
const at = (p: Partial<Answers>): Answers => ({ ...EMPTY, ...p });

describe('when', () => {
  it('asks for a date only when there is one', () => {
    expect(chooseWhen(EMPTY, 'date').step).toBe('when');
    expect(chooseWhen(EMPTY, 'month').step).toBe('when');
    expect(chooseWhen(EMPTY, 'unknown').step).toBe('where');
  });
  it('drops the date when switching to "not known"', () => {
    const a = chooseWhen(at({ when: { kind: 'date', value: '2027-03-01' } }), 'unknown');
    expect(a.when).toEqual({ kind: 'unknown' });
  });
  it('keeps a chosen date when the same kind is picked again', () => {
    const a = chooseWhen(at({ when: { kind: 'date', value: '2027-03-01' } }), 'date');
    expect(a.when).toEqual({ kind: 'date', value: '2027-03-01' });
  });
  it.each([['', false], ['2026-12-21', false], ['2026-12-22', true], ['2027-02-30', false], ['2027-03-01', true]])('date %s can continue: %s', (value, ok) => {
    expect(canContinue(at({ step: 'when', when: { kind: 'date', value } }), TODAY)).toBe(ok);
  });
  it('does not continue with a month that has passed', () => {
    expect(canContinue(at({ step: 'when', when: { kind: 'month', value: '2026-11' } }), TODAY)).toBe(false);
    expect(canContinue(at({ step: 'when', when: { kind: 'month', value: '2026-12' } }), TODAY)).toBe(true);
  });
  it('offers 12 months across the year end', () => {
    const m = nextMonths(TODAY);
    expect(m).toHaveLength(12);
    expect(m[0]).toBe('2026-12'); expect(m[1]).toBe('2027-01'); expect(m[11]).toBe('2027-11');
  });
  it('describes the answer in words', () => {
    expect(whenText({ kind: 'date', value: '2027-03-01' })).toBe('יוצאים ב־1 במרץ 2027');
    expect(whenText({ kind: 'month', value: '2027-03' })).toBe('יוצאים בערך במרץ 2027');
    expect(whenText({ kind: 'unknown' })).toBe('עוד אין תאריך');
  });
});

describe('where', () => {
  it('starts with Asia and Oceania, without other continents', () => {
    expect(EMPTY.regions).toEqual(HOME_REGIONS); expect(EMPTY.farContinents).toBe(false);
  });
  it('cannot pick another continent before asking for them', () => {
    expect(toggleRegion(EMPTY, 'africa').regions).not.toContain('africa');
  });
  it('forgets the other continents when they are hidden again', () => {
    const a = toggleRegion(setFarContinents(EMPTY, true), 'africa');
    expect(a.regions).toContain('africa');
    expect(setFarContinents(a, false).regions).toEqual(HOME_REGIONS);
  });
  it('needs at least one region', () => {
    expect(canContinue(at({ step: 'where', regions: [] }), TODAY)).toBe(false);
  });
});

describe('interests and moving between steps', () => {
  it('toggles an interest on and off', () => {
    const a = toggleInterest(EMPTY, 'hot-springs');
    expect(a.interests).toEqual(['hot-springs']); expect(toggleInterest(a, 'hot-springs').interests).toEqual([]);
  });
  it('goes forward through every step, and stays when the answer is missing', () => {
    let a = chooseWhen(EMPTY, 'unknown');
    a = next(a, TODAY); expect(a.step).toBe('interests');
    expect(next(a, TODAY).step).toBe('interests');
    a = next(toggleInterest(a, 'waterfalls'), TODAY); expect(a.step).toBe('done');
  });
  it('goes back without losing answers, skipping the date step when there is no date', () => {
    const a = at({ step: 'where', when: { kind: 'unknown' }, interests: ['waterfalls'] });
    expect(back(a).step).toBe('start'); expect(back(a).interests).toEqual(['waterfalls']);
    expect(back(at({ step: 'where', when: { kind: 'month', value: '2027-03' } })).step).toBe('when');
  });
});

describe('saved answers', () => {
  it('come back exactly as saved', () => {
    const a = at({ step: 'done', when: { kind: 'month', value: '2027-03' }, farContinents: true, regions: ['europe'], interests: ['waterfalls'] });
    expect(parseSaved(JSON.stringify(a))).toEqual(a);
  });
  it.each([null, '', '{', '[]', 'null', '{"step":"nope"}'])('start fresh from unreadable data: %s', (raw) => {
    expect(parseSaved(raw)).toEqual(EMPTY);
  });
  it('drop unknown values, and other continents that were not asked for', () => {
    const a = parseSaved(JSON.stringify({ ...EMPTY, regions: ['east-asia', 'africa', 'moon'], interests: ['waterfalls', 'x'] }));
    expect(a.regions).toEqual(['east-asia']); expect(a.interests).toEqual(['waterfalls']);
  });
});
