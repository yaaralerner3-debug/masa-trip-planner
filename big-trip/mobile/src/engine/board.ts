import type { Booking } from '../state/model';
import { place } from './catalog';
import { addDays } from './dates';
import { schedule, totalDays, type Route, type Scheduled } from './route';

export type BoardStop = Scheduled & { stay: boolean; ride: boolean };
export type Board = { stops: BoardStop[]; days: number; countries: number; end: string | null; home: boolean; open: { moves: number; stays: number }; undated: number };
/** What is closed and what is still open. A tick needs a booking with a matching date; nothing is guessed. */
export function board(r: Route, bookings: Booking[]): Board {
  const list = schedule(r), days = totalDays(r), end = r.start && list.length ? addDays(r.start, days - 1) : null;
  const rides = bookings.filter((b) => b.date && ['fly', 'land', 'ferry'].includes(b.kind)), used = new Set<string>();
  // One ride answers one move. A night ride leaves the day before, so exact days are handed out first.
  const moves = [...list.map((s) => s.from), ...(list.length ? [end] : [])], ticked = moves.map(() => false);
  for (const back of [0, -1]) moves.forEach((day, i) => {
    if (!day || ticked[i]) return;
    const hit = rides.find((b) => !used.has(b.id) && b.date === addDays(day, back));
    if (hit) { used.add(hit.id); ticked[i] = true; }
  });
  const stops = list.map((s, i) => ({ ...s, ride: ticked[i], stay: !!s.from && bookings.some((b) => b.kind === 'stay' && !!b.date && b.date >= s.from! && b.date <= s.to!) }));
  return {
    stops, days, end, home: !!list.length && ticked[list.length],
    countries: new Set(list.map((s) => place(s.id)!.country)).size,
    open: { moves: ticked.filter((x) => !x).length, stays: stops.filter((s) => !s.stay).length },
    undated: bookings.filter((b) => !b.date).length,
  };
}
