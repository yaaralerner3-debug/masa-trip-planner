// Reminders: when each one is due, what is due now, and a calendar file for the phone.
// Pure: no UI, no network. Times are "floating" local time: the phone's clock wherever you are,
// so 12:00 means noon in Bangkok when you are in Bangkok.
import type { Plan, Reminder, ReminderKind, Repeat } from '../types';

export interface KindMeta { emoji: string; he: string; title: string; repeat: Repeat; time: string; weekdays?: number[]; note?: string; link?: { name: string; url: string } }
export const KINDS: Record<ReminderKind, KindMeta> = {
  facetime: { emoji: '📱', he: 'FaceTime עם המשפחה', title: 'FaceTime עם המשפחה', repeat: 'weekly', time: '19:00', weekdays: [5] },
  call: { emoji: '💞', he: 'להתקשר לבן/בת הזוג', title: 'להתקשר', repeat: 'daily', time: '21:00' },
  letter: { emoji: '✉️', he: 'לכתוב הודעה או מכתב', title: 'לכתוב מכתב או הודעה למישהו שאוהבים', repeat: 'monthly', time: '20:00' },
  flowers: { emoji: '💐', he: 'לשלוח פרחים', title: 'לשלוח פרחים', repeat: 'once', time: '10:00', link: { name: 'משלוחי פרחים בישראל', url: 'https://www.google.com/search?q=%D7%9E%D7%A9%D7%9C%D7%95%D7%97+%D7%A4%D7%A8%D7%97%D7%99%D7%9D' } },
  birthday: { emoji: '🎂', he: 'יום הולדת', title: 'יום הולדת', repeat: 'yearly', time: '09:00' },
  gifts: { emoji: '🎁', he: 'מתנות ומזכרות לפני שעוזבים', title: 'לקנות מתנות ומזכרות: מחר עוזבים', repeat: 'beforeLeave', time: '17:00' },
  laundry: { emoji: '🧺', he: 'כביסה', title: 'כביסה', repeat: 'weekly', time: '10:00', weekdays: [0] },
  gear: { emoji: '🎒', he: 'בדיקת ציוד לפני מעבר', title: 'לבדוק ציוד ולארוז: מחר עוזבים', repeat: 'beforeLeave', time: '20:00' },
  visa: { emoji: '🛂', he: 'ויזה', title: 'לטפל בוויזה', repeat: 'once', time: '10:00' },
  booking: { emoji: '📅', he: 'הזמנה', title: 'להזמין', repeat: 'once', time: '10:00' },
  backup: { emoji: '☁️', he: 'גיבוי תמונות', title: 'לגבות תמונות', repeat: 'weekly', time: '21:00', weekdays: [0] },
  tod: { emoji: '🎲', he: 'אמת או חובה', title: 'אמת או חובה של היום', repeat: 'daily', time: '12:00' },
  custom: { emoji: '⏰', he: 'משהו אחר', title: '', repeat: 'once', time: '09:00' },
};
export const REPEAT_HE: Record<Repeat, string> = { once: 'פעם אחת', daily: 'כל יום', weekly: 'כל שבוע', monthly: 'כל חודש', yearly: 'כל שנה', beforeLeave: 'יום לפני כל עזיבת יעד' };
export const WEEKDAY_HE = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'];

const pad = (n: number) => String(n).padStart(2, '0');
/** 'YYYY-MM-DDTHH:MM' of a Date in the phone's local time. */
export const localKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const addDays = (iso: string, n: number) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const dow = (iso: string) => new Date(iso + 'T12:00:00Z').getUTCDay();
const daysIn = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

export interface Occ { key: string; lead?: number }  // lead = days before a birthday

/** Every occurrence of a reminder with fromKey <= key <= toKey. */
export function occurrences(r: Reminder, fromKey: string, toKey: string, plan: Plan | null): Occ[] {
  const out: Occ[] = [];
  const from = fromKey.slice(0, 10), to = toKey.slice(0, 10);
  const push = (date: string, lead?: number) => { const key = `${date}T${r.time}`; if (key >= fromKey && key <= toKey) out.push(lead ? { key, lead } : { key }); };
  switch (r.repeat) {
    case 'once': push(r.date); break;
    case 'daily': for (let d = from > r.date ? from : r.date; d <= to; d = addDays(d, 1)) push(d); break;
    case 'weekly': {
      const wd = r.weekdays?.length ? r.weekdays : [dow(r.date)];
      for (let d = from > r.date ? from : r.date; d <= to; d = addDays(d, 1)) if (wd.includes(dow(d))) push(d);
      break;
    }
    case 'monthly': {
      const day = +r.date.slice(8, 10);
      for (let y = +from.slice(0, 4), m = +from.slice(5, 7); `${y}-${pad(m)}` <= to.slice(0, 7); m === 12 ? (y++, m = 1) : m++) {
        const d = `${y}-${pad(m)}-${pad(Math.min(day, daysIn(y, m)))}`;
        if (d >= r.date) push(d);
      }
      break;
    }
    case 'yearly': {
      const [mm, dd] = [+r.date.slice(5, 7), +r.date.slice(8, 10)];
      for (let y = +from.slice(0, 4) - 1; y <= +to.slice(0, 4) + 1; y++) {
        const d = `${y}-${pad(mm)}-${pad(Math.min(dd, daysIn(y, mm)))}`;
        if (r.leadDays) push(addDays(d, -r.leadDays), r.leadDays);
        push(d);
      }
      break;
    }
    case 'beforeLeave':
      for (const s of (plan?.stops ?? []).slice(0, -1)) { const d = addDays(s.leave, -1); if (d >= r.date) push(d); }
      break;
  }
  return out.sort((a, b) => a.key.localeCompare(b.key));
}

export interface Due { r: Reminder; occ: Occ }

/** What should pop up now: the latest missed occurrence of each reminder (looking back 3 days). */
export function dueNow(list: Reminder[], now: Date, plan: Plan | null): Due[] {
  const nowKey = localKey(now);
  const back = localKey(new Date(now.getTime() - 3 * 864e5));
  const out: Due[] = [];
  for (const r of list) {
    if (!r.on || (r.snoozeUntil && r.snoozeUntil > now.getTime())) continue;
    const since = r.doneUntil && r.doneUntil > back ? r.doneUntil : back;
    const occ = occurrences(r, since, nowKey, plan).filter((o) => o.key > (r.doneUntil ?? ''));
    if (occ.length) out.push({ r, occ: occ[occ.length - 1] });
  }
  return out.sort((a, b) => a.occ.key.localeCompare(b.occ.key));
}

/** The next occurrences within `days`, soonest first. */
export function upcoming(list: Reminder[], now: Date, plan: Plan | null, days = 30): Due[] {
  const fromKey = localKey(new Date(now.getTime() + 60e3));
  const toKey = localKey(new Date(now.getTime() + days * 864e5));
  return list.filter((r) => r.on)
    .flatMap((r) => occurrences(r, fromKey, toKey, plan).filter((o) => o.key > (r.doneUntil ?? '')).map((occ) => ({ r, occ })))
    .sort((a, b) => a.occ.key.localeCompare(b.occ.key));
}

const BYDAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/[,;]/g, (c) => '\\' + c).replace(/\n/g, '\\n');
const stamp = (date: string, time: string) => date.replace(/-/g, '') + 'T' + time.replace(':', '') + '00';

/** iCalendar file: recurring reminders become repeating events with an alarm, so the phone
 *  reminds you even when Masa is closed. Floating local time (no time zone) on purpose. */
export function remindersICS(list: Reminder[], plan: Plan | null): string {
  const now = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const ev: string[] = [];
  const add = (uid: string, title: string, date: string, time: string, rrule?: string, note?: string, leadDays?: number) => {
    ev.push('BEGIN:VEVENT', `UID:${uid}@masa`, `DTSTAMP:${now}`, `DTSTART:${stamp(date, time)}`, `DURATION:PT15M`, `SUMMARY:${esc(title)}`);
    if (rrule) ev.push(`RRULE:${rrule}`);
    if (note) ev.push(`DESCRIPTION:${esc(note)}`);
    ev.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(title)}`, 'TRIGGER:PT0M', 'END:VALARM');
    if (leadDays) ev.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(`בעוד ${leadDays} ימים: ${title}`)}`, `TRIGGER:-P${leadDays}D`, 'END:VALARM');
    ev.push('END:VEVENT');
  };
  for (const r of list.filter((x) => x.on)) {
    const t = `${KINDS[r.kind].emoji} ${r.title}`;
    switch (r.repeat) {
      case 'once': add(r.id, t, r.date, r.time, undefined, r.note); break;
      case 'daily': add(r.id, t, r.date, r.time, 'FREQ=DAILY', r.note); break;
      case 'weekly': {
        const wd = r.weekdays?.length ? r.weekdays : [dow(r.date)];
        // start on the first matching day so the first event is a real one
        let d = r.date; while (!wd.includes(dow(d))) d = addDays(d, 1);
        add(r.id, t, d, r.time, `FREQ=WEEKLY;BYDAY=${wd.map((x) => BYDAY[x]).join(',')}`, r.note);
        break;
      }
      case 'monthly': add(r.id, t, r.date, r.time, 'FREQ=MONTHLY', r.note); break;
      case 'yearly': add(r.id, t, r.date, r.time, 'FREQ=YEARLY', r.note, r.leadDays); break;
      case 'beforeLeave':
        for (const o of occurrences(r, `${r.date}T00:00`, '2100-01-01T00:00', plan)) add(`${r.id}-${o.key.slice(0, 10)}`, t, o.key.slice(0, 10), r.time, undefined, r.note);
        break;
    }
  }
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Masa//Reminders//HE', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:מסע — תזכורות', ...ev, 'END:VCALENDAR'].join('\r\n');
}

export function describe(r: Reminder): string {
  const when = r.repeat === 'once' ? new Date(r.date + 'T12:00:00').toLocaleDateString('he-IL', { day: 'numeric', month: 'short', year: 'numeric' })
    : r.repeat === 'weekly' ? `כל שבוע ביום ${(r.weekdays?.length ? r.weekdays : [dow(r.date)]).map((d) => WEEKDAY_HE[d]).join(', ')}`
    : r.repeat === 'monthly' ? `כל חודש ב־${+r.date.slice(8, 10)}`
    : r.repeat === 'yearly' ? `כל שנה ב־${+r.date.slice(8, 10)}.${+r.date.slice(5, 7)}${r.leadDays ? ` (ותזכורת ${r.leadDays} ימים לפני)` : ''}`
    : REPEAT_HE[r.repeat];
  return `${when} · ${r.time}`;
}
