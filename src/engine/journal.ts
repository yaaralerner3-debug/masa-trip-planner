// Trip journal: group entries by day and stop, and lay out the photo book.
import type { AppState, JournalEntry, Plan } from '../types';
import { DEST } from '../data';

const diff = (a: string, b: string) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5);

/** The stop you are in on a date, by the plan (arrive ≤ date < leave; the last day counts for the last stop). */
export function stopOn(plan: Plan | null, date: string): string | undefined {
  const st = plan?.stops ?? [];
  const s = st.find((x) => x.arrive <= date && date < x.leave) ?? (st.length && date === st[st.length - 1].leave ? st[st.length - 1] : undefined);
  return s?.id;
}
export const dayNumber = (start: string, date: string) => diff(start, date) + 1;

export interface Day { date: string; n: number; place?: string; entries: JournalEntry[] }
export function byDay(journal: JournalEntry[], start: string): Day[] {
  const m = new Map<string, JournalEntry[]>();
  for (const e of journal) m.set(e.date, [...(m.get(e.date) ?? []), e]);
  return [...m.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1)).map(([date, entries]) => ({
    date, n: dayNumber(start, date), entries: entries.sort((a, b) => a.at - b.at),
    place: entries.find((e) => e.place)?.place,
  }));
}

export interface BookPage { place: string; from: string; to: string; photos: string[]; quotes: { text: string; date: string; title?: string }[]; rating?: number }
/**
 * One page per place you wrote about or photographed, in trip order. Photos come from the journal
 * and from your own reviews of that place; favourites first. Only your own words are quoted.
 */
export function photoBook(s: Pick<AppState, 'journal' | 'reviews' | 'me'>, plan: Plan | null): BookPage[] {
  const pages = new Map<string, BookPage>();
  const page = (id: string, date: string) => {
    const p = pages.get(id) ?? { place: id, from: date, to: date, photos: [], quotes: [] };
    if (date && (!p.from || date < p.from)) p.from = date;
    if (date > p.to) p.to = date;
    pages.set(id, p); return p;
  };
  const notes = s.journal.filter((e) => e.place && DEST[e.place]).sort((a, b) => Number(!!b.fav) - Number(!!a.fav) || a.at - b.at);
  for (const e of notes) {
    const p = page(e.place!, e.date);
    p.photos.push(...(e.photos ?? []));
    if (e.text.trim() && (e.type === 'note' || e.type === 'truth')) p.quotes.push({ text: e.text.trim(), date: e.date, title: e.title });
  }
  for (const r of s.reviews.filter((r) => r.authorId === s.me.id && DEST[r.destId])) {
    const p = page(r.destId, r.visited ?? '');
    p.photos.push(...r.photos.filter((x) => !p.photos.includes(x)));
    p.rating = r.rating;
  }
  const order = (plan?.stops ?? []).map((x) => x.id);
  const rank = (id: string) => { const i = order.indexOf(id); return i < 0 ? 1e6 : i; };
  return [...pages.values()].filter((p) => p.photos.length || p.quotes.length)
    .sort((a, b) => (a.from && b.from ? (a.from < b.from ? -1 : a.from > b.from ? 1 : 0) : 0) || rank(a.place) - rank(b.place));
}

export function journalText(journal: JournalEntry[], start: string): string {
  return byDay(journal, start).reverse().map((d) => {
    const head = `יום ${d.n} · ${d.date}${d.place && DEST[d.place] ? ` · ${DEST[d.place].he}` : ''}`;
    const body = d.entries.map((e) => [e.title && `## ${e.title}`, e.prompt && `(${e.prompt})`, e.text, e.people && `עם: ${e.people}`].filter(Boolean).join('\n')).join('\n\n');
    return `${head}\n${'-'.repeat(20)}\n${body}`;
  }).join('\n\n\n');
}
