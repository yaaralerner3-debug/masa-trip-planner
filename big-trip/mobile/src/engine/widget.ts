import type { AppState } from '../state/model';
import { place } from './catalog';
import { addDays, countDays, daysBetween, shortDate, today, weekday } from './dates';
import { dayView } from './days';
import { schedule, totalDays } from './route';

export type WidgetLine = { kind: 'move' | 'book' | 'do'; text: string };
export type WidgetDay = { date: string; place: string; sub: string; lines: WidgetLine[] };
/** What one day looks like on the home screen. Of a booking only its name and hour are shown, because anyone near the phone can see it. */
export function widgetDay(s: AppState, date: string): WidgetDay {
  const r = s.route, out = { date: `${weekday(date)}, ${shortDate(date)}`, place: 'הטיול הגדול', lines: [] as WidgetLine[] }, me = s.people.find((p) => p.id === s.current) ?? s.people[0];
  if (!r.stops.length) return { ...out, sub: 'עוד אין מקומות במסלול' };
  const first = place(r.stops[0].id)!.name;
  if (!r.start) return { ...out, place: first, sub: 'חסר תאריך יציאה' };
  const n = daysBetween(r.start, date);
  if (n < 0) return { ...out, place: first, sub: n === -1 ? 'מחר יוצאים!' : `יוצאים בעוד ${countDays(-n)}` };
  if (n >= totalDays(r)) return { ...out, sub: 'הטיול הסתיים' };
  const d = dayView(s, me, n)!, before = d.moving ? schedule(r)[d.stop.index - 1] : null;
  return {
    ...out, place: place(d.stop.id)!.name, sub: `יום ${n - d.stop.firstDay + 1} מתוך ${d.stop.days}${d.suggested && d.load.sights.length ? ' · הצעה ליום' : ''}`,
    lines: [
      ...(before ? [{ kind: 'move' as const, text: `מגיעים מ${place(before.id)!.name}` }] : []),
      ...d.bookings.map((b) => ({ kind: 'book' as const, text: [b.note.match(/\b([01]?\d|2[0-3]):[0-5]\d\b/)?.[0], b.name].filter(Boolean).join(' ') })).sort((a, b) => a.text.localeCompare(b.text)),
      ...d.load.sights.map((x) => ({ kind: 'do' as const, text: x.name })),
    ],
  };
}
/** Three weeks ahead, one change at every midnight, so it stays right without opening the app. After that it asks to be opened. */
export function widgetDays(s: AppState, now: Date): { date: Date; day: WidgetDay }[] {
  const t = today(now), at = (n: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + n), out = Array.from({ length: 21 }, (_, i) => ({ date: i ? at(i) : now, day: widgetDay(s, addDays(t, i)) }));
  return [...out, { date: at(21), day: { date: '', place: 'הטיול הגדול', sub: 'לפתוח את האפליקציה כדי לעדכן', lines: [] } }];
}
