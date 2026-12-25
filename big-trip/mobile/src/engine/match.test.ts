import { describe, expect, it } from 'vitest';
import { emptyState, newPerson, type Person } from '../state/model';
import { place, places } from './catalog';
import { match, matches, monthOfTrip, sightsFor } from './match';
import { choicesOf, judge, questionsOf } from './place-fit';
import { ABOUT, aboutOf, countDone, describe as say, isKnown, setAbout, setTopic, STEPS, toggleAbout, toggleMore, TOPICS } from './quiz';

const me = () => newPerson('p1', 'א');
const likes = (...ids: string[]) => ids.reduce<Person>((p, id) => setTopic(p, id, 1), me());

describe('questionnaire', () => {
  it('has different steps, and every follow-up is a rule or real words', () => {
    expect(new Set(STEPS.map((s) => s.id)).size).toBe(STEPS.length);
    for (const t of TOPICS) for (const [, w] of t.more) if (!w.startsWith('@')) expect(() => new RegExp(w)).not.toThrow();
  });
  it('a "no" forgets the follow-ups', () => {
    const p = setTopic(toggleMore(likes('trek'), 'trek', 1), 'trek', 0);
    expect(p.quiz.more.trek).toBeUndefined();
  });
  it('money, hours and small planes are one answer with the way of travelling', () => {
    let p = setAbout(setAbout(me(), 'money', 2), 'leg', 1);
    expect(p.taste).toMatchObject({ money: 2, leg: 1 });
    p = toggleAbout(toggleAbout(p, 'fear', 2), 'fear', 0);
    expect(p.taste.smallPlanes).toBe(false);
    expect(aboutOf(p, 'fear')).toEqual([0, 2]);
    p = toggleAbout(p, 'fear', 2);
    expect(p.taste.smallPlanes).toBe(true);
    expect(aboutOf(p, 'fear')).toEqual([0]);
    p = toggleAbout(p, 'fear', -1);
    expect(aboutOf(p, 'fear')).toEqual([]);
    expect(say(p, ABOUT.find((a) => a.id === 'fear')!)).toBe('שום דבר');
  });
  it('counts what was answered', () => {
    expect(countDone(me())).toBe(0);
    expect(isKnown(likes('trek', 'beach'))).toBe(false);
    expect(isKnown(likes('trek', 'beach', 'food'))).toBe(true);
  });
});

describe('match', () => {
  it('nothing is ranked before there are answers', () => {
    expect([...matches(me(), null).values()].every((x) => x.level === null)).toBe(true);
  });
  it('who loves treks gets Nepal, who loves diving does not start there', () => {
    const t = matches(setTopic(setTopic(likes('trek'), 'beach', 0), 'night', 0), null), d = matches(setTopic(setTopic(likes('dive', 'beach'), 'trek', 0), 'city', 0), null);
    expect(t.get('nepal')!.level).toBe('top');
    expect(d.get('nepal')!.score).toBeLessThan(d.get('philippines')!.score);
  });
  it('gives reasons and warnings from what is written', () => {
    const p = setAbout(likes('trek', 'nature', 'wild'), 'fit', 0), m = match(place('everest-base-camp')!, p, null);
    expect(m.why).toContain('טרקים');
    expect(m.warn).toContain('טרק שדורש כושר');
  });
  it('the season changes the score only when the month is known', () => {
    const p = likes('beach'), x = place('koh-tao')!;
    expect(match(x, p, null).season).toBeNull();
    expect(match(x, p, x.best[0]).score).toBeGreaterThan(match(x, p, null).score);
    expect(monthOfTrip(setAbout(p, 'when', 12), null)).toBeNull();
    expect(monthOfTrip(setAbout(p, 'when', 1), null)).toBe(2);
    expect(monthOfTrip(setAbout(p, 'when', 1), '2027-07-01')).toBe(7);
  });
  it('never suggests a dive to someone who does not swim', () => {
    const p = setAbout(likes('dive'), 'swim', 0);
    for (const x of places) expect(sightsFor(x, p).some((s) => s.tags.includes('diving'))).toBe(false);
  });
});

describe('is this place for me', () => {
  it('has questions for every place, and they point at real attractions', () => {
    for (const p of places) {
      const q = questionsOf(p);
      expect(q.length, p.id).toBeGreaterThan(0);
      for (const x of q) { expect(choicesOf(x)).toHaveLength(3); for (const s of x.sights ?? []) expect(p.sights.some((y) => y.id === s), `${p.id}/${s}`).toBe(true); }
    }
  });
  it('all love is a yes, no love is a no, and the days stay in the range', () => {
    for (const p of places) {
      const n = questionsOf(p).length, yes = judge(p, Array(n + 1).fill(0)), no = judge(p, [...questionsOf(p).map((q) => (q.sights ? 2 : 0)), 1]);
      if (questionsOf(p).some((q) => q.sights)) { expect(yes.value, p.id).toBe(2); expect(no.value, p.id).toBe(0); }
      expect(yes.days).toBeGreaterThanOrEqual(p.days[0]);
      expect(yes.days).toBeLessThanOrEqual(p.days[2]);
    }
  });
  it('an empty state has nobody known', () => expect(isKnown(emptyState().people[0])).toBe(false));
});
