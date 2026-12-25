import { describe, expect, it } from 'vitest';
import { emptyState, type AppState } from '../state/model';
import { place } from './catalog';
import { widgetDay, widgetDays } from './widget';

const trip = (): AppState => ({ ...emptyState(), route: { stops: [{ id: 'bangkok', days: 2 }, { id: 'chiang-mai', days: 3 }], start: '2027-02-01', way: {} }, bookings: [{ id: 'b', kind: 'fly', name: 'טיסה לצ׳יאנג מאי', date: '2027-02-03', note: '09:40, מספר ABC123' }] });
describe('the widget', () => {
  it('shows the day: the move, then what is booked, then what to do', () => {
    const d = widgetDay(trip(), '2027-02-03');
    expect(d).toMatchObject({ date: 'רביעי, 3 בפברואר' }); expect(d.place).toContain('צ');
    expect(d.lines.map((l) => l.kind).slice(0, 2)).toEqual(['move', 'book']); expect(d.lines.some((l) => l.kind === 'do')).toBe(true);
  });
  it('shows the hour of a booking and never the rest of the note', () => {
    const t = JSON.stringify(widgetDay(trip(), '2027-02-03'));
    expect(t).toContain('09:40'); expect(t).not.toContain('ABC123');
  });
  it('says when the plan is only a suggestion', () => {
    const s = trip();
    expect(widgetDay(s, '2027-02-01').sub).toContain('הצעה');
    s.picks = { bangkok: [place('bangkok')!.sights[0].id] };
    expect(widgetDay(s, '2027-02-01').sub).not.toContain('הצעה');
  });
  it('has something to say before, after, and with no route', () => {
    expect(widgetDay(trip(), '2027-01-30').sub).toContain('יומיים');
    expect(widgetDay(trip(), '2027-01-31').sub).toContain('מחר');
    expect(widgetDay(trip(), '2027-02-06').lines).toEqual([]);
    for (const s of [emptyState(), { ...trip(), route: { ...trip().route, start: null } }]) expect(widgetDay(s, '2027-02-01').sub.length).toBeGreaterThan(5);
  });
  it('changes at midnight by the clock of the phone, and never stays on an old day', () => {
    const now = new Date(2027, 1, 1, 15), l = widgetDays(trip(), now);
    expect(l[0].date).toEqual(now); expect(l[1].date).toEqual(new Date(2027, 1, 2)); expect(l[1].day.sub).toContain('יום 2 מתוך');
    expect(l.at(-1)!.day.sub).toContain('לפתוח');
  });
});
