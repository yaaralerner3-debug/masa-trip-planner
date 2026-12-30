import type { Booking } from '../state/model';
import { country, place } from './catalog';
import { addDays, countDays, shortDate } from './dates';
import { distance } from './geo';
import { arrange, type Route, type Stop } from './route';

const km = (l: Stop[]) => l.reduce((n, s, i) => (i ? n + distance(place(l[i - 1].id)!.at, place(s.id)!.at) : 0), 0);

/** What looks off in a route. Straight lines and the recommended stay, nothing about prices or timetables. */
export function routeAdvice(route: Route): string[] {
  const stops = route.stops.filter((s) => place(s.id)), out: string[] = [];
  const lands = stops.map((s) => place(s.id)!.country).filter((c, i, l) => c !== l[i - 1]);
  for (const c of new Set(lands.filter((c, i) => lands.indexOf(c) !== i))) out.push(`המסלול הלוך ושוב: יוצאים מ${country(c)!.name} וחוזרים אליה.`);
  const now = km(stops), best = km(arrange({ ...route, stops }).stops);
  if (now > best * 1.25 + 300) out.push(`בסדר הנוכחי יש בערך ${Math.round((now - best) / 100) * 100} ק״מ מיותרים בקו אווירי. אפשר "לסדר לפי קרבה".`);
  for (const s of stops) {
    const p = place(s.id)!, [min, , max] = p.days;
    if (s.days < min) out.push(`ב${p.name} ${countDays(s.days)}, ומומלץ לפחות ${countDays(min)}. כדאי להאריך.`);
    else if (s.days > max + 2) out.push(`ב${p.name} ${countDays(s.days)}, ובדרך כלל מספיקים ${countDays(max)}. אפשר לקצר.`);
  }
  return out;
}

const RIDES = ['fly', 'land', 'ferry'];
/** Bookings that cannot both happen. A stay without an end is one night. */
export function conflicts(list: Booking[]): string[] {
  const dated = list.filter((x) => x.date), out: string[] = [];
  const end = (x: Booking) => (x.until && x.until > x.date! ? x.until : addDays(x.date!, 1));
  dated.forEach((a, i) => dated.slice(i + 1).forEach((b) => {
    if (a.kind === 'stay' && b.kind === 'stay') {
      if (a.date! < end(b) && b.date! < end(a)) out.push(`שתי לינות על אותו לילה: ${a.name} ו־${b.name}.`);
    } else if (RIDES.includes(a.kind) && RIDES.includes(b.kind)) {
      if (a.date === b.date) out.push(`שתי נסיעות ב־${shortDate(a.date!)}: ${a.name} ו־${b.name}. לבדוק את השעות.`);
    } else {
      const [bed, ride] = a.kind === 'stay' ? [a, b] : [b, a];
      if (bed.kind === 'stay' && RIDES.includes(ride.kind) && ride.date! > bed.date! && ride.date! < end(bed)) out.push(`${ride.name} יוצא לפני שהלינה ב${bed.name} נגמרת.`);
    }
  }));
  return out;
}
