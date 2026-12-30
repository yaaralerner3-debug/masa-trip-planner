import type { Booking } from '../state/model';
import { schedule, type Route, type Scheduled } from './route';

export type Slot = { key: string; title: string; kind: Booking['kind']; date: string | null; booked: Booking[]; /** Not counted: a trip is ready without it. */ optional?: true };

/** Everything a trip like this one books, against what was already written down. */
export function checklist(route: Route, bookings: Booking[]) {
  const s = schedule(route), used = new Set<Booking>();
  const slot = (key: string, title: string, kind: Booking['kind'], date: string | null, optional?: true): Slot => {
    const booked = bookings.filter((b) => b.for === key);
    booked.forEach((b) => used.add(b));
    return { key, title, kind, date, booked, optional };
  };
  const before = [slot('flight:go', 'טיסה לשם', 'fly', route.start), slot('insurance', 'ביטוח נסיעות', 'other', null), slot('esim', 'אינטרנט בחו״ל (eSIM)', 'other', null)];
  const stops: (Scheduled & { slots: Slot[] })[] = s.map((x, i) => ({
    ...x,
    slots: [...(i ? [slot(`${x.id}:way`, 'איך מגיעים', 'land', x.from)] : []), slot(`${x.id}:stay`, 'לינה', 'stay', x.from), slot(`${x.id}:fun`, 'פעילויות', 'fun', x.from, true)],
  }));
  const after = [slot('flight:back', 'טיסה הביתה', 'fly', s[s.length - 1]?.to ?? null)];
  const needed = [...before, ...stops.flatMap((x) => x.slots), ...after].filter((x) => !x.optional);
  return { before, stops, after, rest: bookings.filter((b) => !used.has(b)), done: needed.filter((x) => x.booked.length).length, total: needed.length };
}
