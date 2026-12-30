import type { AppState, Person } from '../state/model';
import { country, place, type Place } from './catalog';
import { countDays, MONTHS } from './dates';
import { monthOfTrip } from './match';
import { ABOUT, describe, isKnown, TOPICS } from './quiz';
import { schedule, stopOn } from './route';

/** What a link can carry safely. Hebrew takes six characters for each letter in a link. */
const LINK = 7000;
const names = (l: string[]) => l.join(', ');

/** The question with what a travel agent has to know. No names of people, no documents, no passports, no bookings, no diary. */
export function brief(question: string, s: AppState, me: Person, now: string, about?: Place): string {
  const stops = schedule(s.route), here = stopOn(s.route, now), m = monthOfTrip(me, s.route.start), at = about ?? (here ? place(here.id) : undefined);
  const lands = [...new Set(stops.map((x) => place(x.id)!.country))].map((id) => { const l = stops.filter((x) => place(x.id)!.country === id); return `${country(id)!.name} ${countDays(l.reduce((n, x) => n + x.days, 0))}`; });
  const i = at ? stops.findIndex((x) => x.id === at.id) : -1, near = i < 0 ? [] : stops.slice(Math.max(0, i - 1), i + 3).map((x) => `${place(x.id)!.name} (${x.days}${x.from ? `, מ־${x.from}` : ''})`);
  const yes = TOPICS.filter((t) => me.quiz.yes[t.id] === 1).map((t) => t.ask.replace('?', '')), no = TOPICS.filter((t) => me.quiz.yes[t.id] === 0).map((t) => t.ask.replace('?', ''));
  const about2 = isKnown(me) ? ABOUT.filter((a) => ['fit', 'pace', 'sleep', 'money', 'leg', 'fear'].includes(a.id)).map((a) => [a.ask.replace('?', ''), describe(me, a)]).filter(([, v]) => v !== 'עוד לא ענית').map(([k, v]) => `${k}: ${v}`) : [];
  return [
    question.trim(), '',
    'לענות כמו סוכנת נסיעות טובה, בעברית פשוטה וקצרה: המלצה אחת ברורה, למה, ומה החלופה. לבדוק באינטרנט מחירים, שעות וזמינות של עכשיו, עם קישור לכל נתון. מה שלא נמצא: להגיד שלא ידוע.',
    'הפרטים: זוג, טיול ארוך.',
    ...(s.route.start ? [`יציאה: ${s.route.start}.`] : m ? [`יציאה בערך ב${MONTHS[m - 1]}.`] : []),
    ...(lands.length ? [`המסלול: ${names(lands)}.`] : []),
    ...(at ? [`המקום: ${at.name}, ${country(at.country)!.name}.${near.length > 1 ? ` סביבו במסלול: ${names(near)}.` : ''}`] : []),
    ...(yes.length ? [`${me.address === 'm' ? 'אוהב' : 'אוהבת'}: ${names(yes)}.`] : []), ...(no.length ? [`פחות: ${names(no)}.`] : []), ...(about2.length ? [`${about2.join('. ')}.`] : []),
  ].join('\n');
}

/** Opens a new chat in Claude, on the account of whoever holds the phone. A long text goes only through the clipboard. */
export function consultLink(text: string): string {
  const url = `https://claude.ai/new?q=${encodeURIComponent(text)}`;
  return url.length <= LINK ? url : 'https://claude.ai/new';
}
