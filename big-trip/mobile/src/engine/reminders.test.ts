import { describe, expect, it } from 'vitest';
import { changes, idOf, dueNow, nextTime, israelNoon, planNotifications, relativeDay, type Reminder } from './reminders';

const r = (x: Partial<Reminder>): Reminder => ({ id: 'a', name: 'יום הולדת', date: '2027-02-10', repeat: '', lead: 0, flowers: false, ...x });

describe('reminders', () => {
  it('shows a one time reminder on its day', () => expect(nextTime(r({}), '2027-01-01')).toBe('2027-02-10'));
  it('rolls a yearly reminder forward', () => expect(nextTime(r({ date: '1995-02-10', repeat: 'y' }), '2027-03-01')).toBe('2028-02-10'));
  it('clips the 31st to short months', () => expect(nextTime(r({ date: '2027-01-31', repeat: 'm' }), '2027-02-10')).toBe('2027-02-28'));
  it('handles 29 February', () => expect(nextTime(r({ date: '2024-02-29', repeat: 'y' }), '2027-01-01')).toBe('2027-02-28'));
  it('moves on after it was marked done', () => {
    expect(nextTime(r({ repeat: 'w', done: '2027-02-10' }), '2027-02-10')).toBe('2027-02-17');
    expect(nextTime(r({ done: '2027-02-10' }), '2027-02-11')).toBeNull();
  });
  it('keeps a late weekly one for a few days', () => expect(nextTime(r({ repeat: 'w' }), '2027-02-12')).toBe('2027-02-10'));

  it('plans a notification ahead and on the day', () => {
    const p = planNotifications([r({ lead: 3 })], new Date(2027, 0, 1, 8));
    expect(p.map((x) => x.at)).toEqual([new Date(2027, 1, 7, 9).getTime(), new Date(2027, 1, 10, 9).getTime()]);
    expect(p[0].title).toContain('3 ימים');
  });
  it('is due from its advance notice until done', () => {
    const x = r({ lead: 3 });
    expect(dueNow([x], '2027-02-06')).toEqual([]);
    expect(dueNow([x], '2027-02-07')).toEqual([x]);
    expect(dueNow([{ ...x, done: '2027-02-10' }], '2027-02-10')).toEqual([]);
  });
  it('rings a greeting at noon in Israel, summer and winter', () => {
    expect([israelNoon('2027-01-15'), israelNoon('2027-03-26'), israelNoon('2027-10-29'), israelNoon('2027-10-31')].map((t) => new Date(t).getUTCHours())).toEqual([10, 9, 9, 10]);
    expect(planNotifications([r({ date: '2027-02-05', repeat: 'w', israel: true })], new Date(Date.UTC(2027, 1, 1)))[0].at).toBe(Date.UTC(2027, 1, 5, 10));
  });
  it('plans nothing in the past', () => expect(planNotifications([r({})], new Date(2027, 1, 10, 10))).toEqual([]));
  it('plans repeating ones ahead for a time without opening the app', () => {
    const p = planNotifications([r({ repeat: 'w' })], new Date(2027, 1, 1));
    expect(p.length).toBeGreaterThanOrEqual(8);
    expect(new Set(p.map((x) => x.at)).size).toBe(p.length);
  });
  it('stays under the 64 that iPhone allows, soonest first', () => {
    const many = Array.from({ length: 30 }, (_, i) => r({ id: String(i), repeat: 'w', lead: 1 }));
    const p = planNotifications(many, new Date(2027, 1, 1));
    expect(p.length).toBeLessThanOrEqual(60);
    expect(p.every((x, i) => !i || p[i - 1].at <= x.at)).toBe(true);
    expect(new Set(p.map((x) => x.reminder)).size).toBe(30);
  });
  it('says the day in Hebrew', () => {
    expect(relativeDay('2027-02-10', '2027-02-10')).toBe('היום');
    expect(relativeDay('2027-02-11', '2027-02-10')).toBe('מחר');
    expect(relativeDay('2027-02-15', '2027-02-10')).toBe('בעוד 5 ימים');
  });
});

describe('what is already waiting in the phone', () => {
  const a = { reminder: 'a', title: 'היום: א', body: 'x', at: 1000 }, b = { ...a, reminder: 'b', at: 2000 };
  it('leaves alone what is still right, so closing the app in the middle loses nothing', () => expect(changes([idOf(a), idOf(b)], [a, b])).toEqual({ drop: [], add: [] }));
  it('drops only what is no longer wanted and adds only what is missing', () => expect(changes([idOf(a), 'old'], [a, b])).toEqual({ drop: ['old'], add: [b] }));
  it('a new name or hour is a change', () => expect(changes([idOf(a)], [{ ...a, title: 'היום: ב' }])).toEqual({ drop: [idOf(a)], add: [{ ...a, title: 'היום: ב' }] }));
});
