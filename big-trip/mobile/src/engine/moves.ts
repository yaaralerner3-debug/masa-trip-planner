import type { Booking, Person } from '../state/model';
import { place } from './catalog';
import { addDays, shortDate } from './dates';
import { GROUPS, gearFor } from './packing';
import type { Planned } from './reminders';
import { schedule, totalDays, type Route } from './route';

export type Move = { key: string; date: string; text: string; home?: boolean };
/** Every time the bags move: leaving home, each move, a booked ride, and the way back. */
export function movesOf(r: Route, bookings: Booking[]): Move[] {
  const l = schedule(r);
  if (!r.start || !l.length) return [];
  const name = (id: string) => place(id)!.name, last = l[l.length - 1], out: Move[] = [{ key: `go~${l[0].id}`, date: r.start, text: `יוצאים מהבית ל${name(l[0].id)}`, home: true }];
  l.slice(1).forEach((s, i) => out.push({ key: `${l[i].id}~${s.id}`, date: s.from!, text: `עוברים מ${name(l[i].id)} ל${name(s.id)}` }));
  out.push({ key: `${last.id}~home`, date: addDays(r.start, totalDays(r) - 1), text: `חוזרים הביתה מ${name(last.id)}` });
  for (const b of bookings) if (b.date && ['fly', 'land', 'ferry'].includes(b.kind) && !out.some((m) => m.date === b.date)) out.push({ key: `b${b.id}`, date: b.date, text: b.name });
  return out.map((m) => ({ ...m, key: `${m.key}~${m.date}` })).sort((a, b) => a.date.localeCompare(b.date));
}
/** The check that should be offered now: today's move, else tomorrow's. */
export const dueMove = (all: Move[], me: Person, now: string) => { const open = all.filter((m) => !me.checks[m.key]?.done); return open.find((m) => m.date === now) ?? open.find((m) => m.date === addDays(now, 1)) ?? null; };
/** A check that belongs to no move, for whenever one feels like it. */
export const checkNow = (now: string): Move => ({ key: `now~${now}`, date: now, text: 'עוברים על הרשימה ומסמנים מה שביד' });

const NEVER_WITHOUT = ['passport', 'phone', 'cards', 'cash-usd', 'charger', 'powerbank', 'adapter', 'meds', 'headphones'];
const FORGOTTEN = [['s1', 'מתחת למיטה ובין הסדינים'], ['s2', 'במקלחת ועל הווים בדלת'], ['s3', 'בשקעים'], ['s4', 'בלוקר, בכספת ובמקרר'], ['s5', 'על חבל הכביסה'], ['s6', 'מזכרות ומתנות מכאן, לפני שעוזבים']];
export type CheckGroup = { title: string; items: { id: string; name: string }[] };
/** What to tick: never without, where things are forgotten, then what was packed. From home it is the whole list. */
export function checkList(me: Person, r: Route, m: Move): CheckGroup[] {
  const all = [...gearFor(r.stops.map((s) => s.id)).map((g) => ({ id: g.id, name: g.name, group: g.group })), ...me.extraPacking.map((x) => ({ ...x, group: 'own' }))];
  const first = NEVER_WITHOUT.map((id) => all.find((g) => g.id === id)).filter((g): g is (typeof all)[number] => !!g), packed = all.filter((g) => me.packed[g.id]), rest = (m.home || !packed.length ? all : packed).filter((g) => !NEVER_WITHOUT.includes(g.id));
  return [
    { title: 'לא זזים בלי', items: first }, ...(m.home ? [] : [{ title: 'להציץ רגע', items: FORGOTTEN.map(([id, name]) => ({ id, name })) }]),
    ...[...Object.entries(GROUPS), ['own', 'הוספתי לבד']].map(([id, title]) => ({ title, items: rest.filter((g) => g.group === id) })).filter((g) => g.items.length),
  ];
}
/** The evening before every move the phone rings by itself. Only the nearest ones, to leave room for the reminders. */
export function planMoves(all: Move[], people: Person[], now: Date): Planned[] {
  return all.filter((m) => people.some((p) => !p.checks[m.key]?.done)).map((m) => {
    const [y, k, d] = addDays(m.date, -1).split('-').map(Number);
    return { reminder: m.key, title: 'מחר זזים. בדיקת ציוד', body: `${shortDate(m.date)}: ${m.text}`, at: new Date(y, k - 1, d, 19).getTime() };
  }).filter((x) => x.at > now.getTime()).sort((a, b) => a.at - b.at).slice(0, 10);
}

/** A reminder the evening before the last day to cancel a booking. */
export function planCancels(bookings: Booking[], now: Date): Planned[] {
  return bookings.filter((b) => b.cancelBy).map((b) => {
    const [y, m, d] = addDays(b.cancelBy!, -1).split('-').map(Number);
    return { reminder: `cancel~${b.id}`, title: 'מחר היום האחרון לביטול', body: `${b.name}, עד ${shortDate(b.cancelBy!)}`, at: new Date(y, m - 1, d, 18).getTime() };
  }).filter((x) => x.at > now.getTime()).sort((a, b) => a.at - b.at).slice(0, 10);
}
