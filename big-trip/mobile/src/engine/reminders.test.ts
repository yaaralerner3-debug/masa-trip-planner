import { describe, expect, it } from 'vitest';
import { dueNow, nextTime, planNotifications, relativeDay, type Reminder } from './reminders';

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
