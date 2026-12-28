import type { Place } from './catalog';
import { countDays } from './dates';

/** What there is, by kind, the way food apps do it: pick a kind, scroll, and filter. */
export const KINDS = [['places', 'יעדים'], ['sights', 'אטרקציות'], ['do', 'פעילויות'], ['food', 'מסעדות'], ['stays', 'לינה'], ['clips', 'סרטונים']] as const;
export type FeedKind = (typeof KINDS)[number][0];
export type FeedItem = { key: string; place: Place; title: string; text?: string; line?: string; photo?: string; url?: string; tags: string[]; must?: boolean };

/** Something you take part in, and not only look at. */
const DOING = /קורס|סדנ|שיעור|שייט|שנ[וי]רקול|טרק|צליל|קיאק|טיפוס|רפטינג|טיובינג|קאנו|רכיבה|סיבוב|מסיב|יוגה|אימוני|סיור|הפלגה|גלישה|פילים|רפסודה|קרבות|בבקתה|ספארי|טיול/;
/** The words "guest house", "lodge" and so on are one filter for the reader. */
const stayTag = (t: string) => (t === 'אכסניה' ? 'הוסטל' : /^מלון/.test(t) ? 'מלון' : 'בית הארחה');

function itemsOf(p: Place, kind: FeedKind): FeedItem[] {
  switch (kind) {
    case 'places': return [{ key: p.id, place: p, title: p.name, tags: p.tags }];
    case 'sights': case 'do': return p.sights.filter((s) => DOING.test(s.name) === (kind === 'do')).sort((a, b) => Number(b.must) - Number(a.must)).map((s) => ({
      key: `${p.id}/${s.id}`, place: p, title: s.name, text: s.text, photo: s.photo, tags: s.tags, must: s.must, line: s.days ? (s.days < 1 ? 'חצי יום' : countDays(s.days)) : undefined,
    }));
    case 'food': return p.food.map((f) => ({ key: `${p.id}/${f.name}`, place: p, title: f.name, text: f.text, photo: f.photo, url: f.url, tags: [], line: f.score ? `${f.score} מתוך 5` : undefined }));
    case 'stays': return p.stays.map((s) => ({ key: `${p.id}/${s.name}`, place: p, title: s.name, text: s.text ?? (s.extras.join(', ') || undefined), url: s.url, tags: [stayTag(s.type)], line: [s.price ? `כ־${s.price} ₪ ללילה לשניים` : 'לפי מדריך, בלי מחיר', s.score ? `${s.score} מתוך 10` : ''].filter(Boolean).join(' · ') }));
    case 'clips': return p.clips.map((v) => ({ key: `${p.id}/${v.url}`, place: p, title: v.text, url: v.url, tags: [], line: v.user }));
  }
}
/** One from each place in turn, so a long list does not start with thirty things in one city. */
export function feed(list: Place[], kind: FeedKind, tag?: string | null): FeedItem[] {
  const rows = list.map((p) => itemsOf(p, kind).filter((x) => !tag || x.tags.includes(tag))), out: FeedItem[] = [];
  for (let i = 0; rows.some((r) => r.length > i); i++) for (const r of rows) if (r[i]) out.push(r[i]);
  return out;
}
export const kindsIn = (list: Place[]) => KINDS.filter(([k]) => list.some((p) => itemsOf(p, k).length));
/** Tags worth a button: more than one result, and not all of them. */
export function tagsIn(list: Place[], kind: FeedKind): [tag: string, count: number][] {
  const all = feed(list, kind), n = new Map<string, number>();
  for (const x of all) for (const t of x.tags) n.set(t, (n.get(t) ?? 0) + 1);
  return [...n].filter(([, c]) => c > 1 && c < all.length).sort((a, b) => b[1] - a[1]);
}
