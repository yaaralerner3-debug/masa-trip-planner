import { addDays, DAY, daysBetween, fromUtc, shortDate, toUtc, today } from './dates';

export type Repeat = '' | 'w' | 'w2' | 'm' | 'y';
export type Reminder = { id: string; name: string; date: string; repeat: Repeat; lead: number; flowers: boolean; done?: string; /** Rings at noon in Israel, wherever the phone is. */ israel?: boolean };
export const REPEATS: [Repeat, string][] = [['', 'פעם אחת'], ['w', 'כל שבוע'], ['w2', 'כל שבועיים'], ['m', 'כל חודש'], ['y', 'כל שנה']];
export const LEADS: [number, string][] = [[0, 'ביום עצמו'], [1, 'יום לפני'], [3, '3 ימים לפני'], [7, 'שבוע לפני']];
const HOUR = 9;
/** Noon in Israel as a moment in time. Summer time there: from the Friday before the last Sunday of March to the last Sunday of October. */
export function israelNoon(day: string): number {
  const y = +day.slice(0, 4), lastSunday = (m: number) => { const d = new Date(Date.UTC(y, m + 1, 0)); return addDays(fromUtc(d.getTime()), -d.getUTCDay()); };
  const summer = day >= addDays(lastSunday(2), -2) && day < lastSunday(9);
  return toUtc(day) + (summer ? 9 : 10) * 3600000;
}
/** iPhone keeps at most 64 waiting notifications for an app. */
const MOST = 60;

function occurrence(r: Reminder, k: number): string {
  if (r.repeat === 'w' || r.repeat === 'w2') return addDays(r.date, k * (r.repeat === 'w' ? 7 : 14));
  const d = new Date(toUtc(r.date));
  const m = d.getUTCMonth() + (r.repeat === 'm' ? k : 0), y = d.getUTCFullYear() + (r.repeat === 'y' ? k : 0);
  const length = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return fromUtc(Date.UTC(y, m, Math.min(d.getUTCDate(), length)));
}
/** The next one not yet marked done. One that slipped by a few days ago still shows. */
export function nextTime(r: Reminder, now: string): string | null {
  if (!r.repeat) return r.done ? null : r.date;
  const late = r.repeat === 'w' ? 3 : r.repeat === 'w2' ? 5 : 7;
  for (let k = 0; k < 6000; k++) {
    const d = occurrence(r, k);
    if ((!r.done || d > r.done) && toUtc(d) >= toUtc(now) - late * DAY) return d;
  }
  return null;
}
/** What should be shown today, counting the advance notice. */
export const dueNow = (list: Reminder[], now: string) => list.filter((r) => { const d = nextTime(r, now); return !!d && toUtc(d) - r.lead * DAY <= toUtc(now); });
export function relativeDay(d: string, now: string): string {
  const n = daysBetween(now, d);
  if (n === 0) return 'היום';
  if (n === 1) return 'מחר';
  if (n === 2) return 'מחרתיים';
  if (n === -1) return 'היה אתמול';
  if (n < 0) return `היה לפני ${-n} ימים`;
  return n < 15 ? `בעוד ${n} ימים` : shortDate(d);
}

export type Planned = { reminder: string; title: string; body: string; at: number };
/** Everything the phone should ring for, planned ahead so it works with no reception and without opening the app. */
export function planNotifications(list: Reminder[], now: Date): Planned[] {
  const day = today(now), rounds: Planned[][] = [];
  for (const r of list) {
    let k = 0, planned = 0;
    let d = nextTime(r, day);
    const mine: Planned[] = [];
    while (d && planned < (r.repeat ? 16 : 1) && k < 6000) {
      for (const lead of r.lead ? [r.lead, 0] : [0]) {
        const [y, m, q] = addDays(d, -lead).split('-').map(Number);
        const at = r.israel ? israelNoon(addDays(d, -lead)) : new Date(y, m - 1, q, HOUR).getTime();
        if (at > now.getTime()) mine.push({ reminder: r.id, at, title: `${lead === 0 ? 'היום' : lead === 1 ? 'מחר' : lead === 7 ? 'בעוד שבוע' : `בעוד ${lead} ימים`}: ${r.name}`, body: r.flowers ? 'אפשר להזמין פרחים מתוך האפליקציה.' : 'תזכורת ממזרחולי' });
      }
      planned++;
      if (!r.repeat) break;
      d = nextTime({ ...r, done: d }, day);
      k++;
    }
    mine.forEach((p, i) => (rounds[i] ||= []).push(p));
  }
  // First notification of every reminder comes before the second of any.
  return rounds.map((l) => l.sort((a, b) => a.at - b.at)).flat().slice(0, MOST).sort((a, b) => a.at - b.at);
}
/** The same notification always has the same id, so what already waits in the phone can be left alone. */
export const idOf = (p: Planned) => [p.at, p.reminder, p.title, p.body].join('|');
/** Only the difference. Clearing everything first would lose every reminder if the app is closed halfway. */
export function changes(waiting: string[], wanted: Planned[]): { drop: string[]; add: Planned[] } {
  const want = new Set(wanted.map(idOf)), have = new Set(waiting);
  return { drop: waiting.filter((id) => !want.has(id)), add: wanted.filter((p) => !have.has(idOf(p))) };
}
