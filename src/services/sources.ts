/**
 * Licensed traveller-written content. Wikivoyage is written by travellers and licensed CC BY-SA 4.0,
 * so it can be shown with attribution. Nothing here is invented or paraphrased into fake "reviews".
 */
import type { Destination } from '../types';

export interface SourceBlock { title: string; text: string[]; url: string; license: string; lang: 'en' | 'he' }

const cache = new Map<string, Promise<SourceBlock[]>>();

async function parse(host: string, params: Record<string, string>) {
  const q = new URLSearchParams({ format: 'json', origin: '*', redirects: '1', ...params });
  const r = await fetch(`https://${host}/w/api.php?${q}`);
  if (!r.ok) throw new Error(String(r.status));
  const j = await r.json();
  if (j.error) throw new Error(j.error.info);
  return j.parse;
}

function htmlToParas(html: string, max = 1400): string[] {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('.mw-editsection, table, figure, style, sup, .thumb, .noprint, .listing-metadata, h2, h3').forEach((n) => n.remove());
  const out: string[] = [];
  let len = 0;
  doc.querySelectorAll('p, li').forEach((n) => {
    const t = (n.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (t.length < 25 || len > max) return;
    out.push(t); len += t.length;
  });
  return out;
}

async function sectionsOf(host: string, page: string, want: RegExp[], lang: 'en' | 'he'): Promise<SourceBlock[]> {
  const meta = await parse(host, { action: 'parse', page, prop: 'sections' });
  const url = `https://${host}/wiki/${encodeURIComponent(meta.title.replace(/ /g, '_'))}`;
  const license = 'CC BY-SA 4.0 · כותבי ויקימסע';
  const out: SourceBlock[] = [];
  const lead = await parse(host, { action: 'parse', page, section: '0', prop: 'text' });
  const leadText = htmlToParas(lead.text['*'], 700);
  if (leadText.length) out.push({ title: lang === 'he' ? 'פתיח (ויקימסע בעברית)' : 'Overview', text: leadText, url, license, lang });
  for (const re of want) {
    const s = meta.sections.find((x: any) => re.test(x.line) && Number(x.toclevel) === 1);
    if (!s) continue;
    const sec = await parse(host, { action: 'parse', page, section: s.index, prop: 'text' });
    const text = htmlToParas(sec.text['*']);
    if (text.length) out.push({ title: s.line, text, url: url + '#' + encodeURIComponent(s.anchor), license, lang });
  }
  return out;
}

export function wikivoyage(d: Destination): Promise<SourceBlock[]> {
  const key = 'en:' + (d.wikivoyage ?? '');
  if (!d.wikivoyage) return Promise.resolve([]);
  if (!cache.has(key)) cache.set(key, sectionsOf('en.wikivoyage.org', d.wikivoyage, [/^Stay safe/i, /^Get around/i], 'en').catch(() => []));
  return cache.get(key)!;
}

export function heWikivoyage(d: Destination): Promise<SourceBlock[]> {
  const title = d.heWikivoyage ?? d.he;
  const key = 'he:' + title;
  if (!cache.has(key)) cache.set(key, sectionsOf('he.wikivoyage.org', title, [/בטיחות|שמירה/, /התניידות/], 'he').catch(() => []));
  return cache.get(key)!;
}

/** Outbound search links to trustworthy review communities (we link, we never quote unverified text). */
export function reviewLinks(d: Destination) {
  const g = (q: string) => `https://www.google.com/search?q=${encodeURIComponent(q)}`;
  return {
    backpackers: [
      { name: 'Reddit r/backpacking', url: `https://www.reddit.com/r/backpacking/search/?q=${encodeURIComponent(d.en)}` },
      { name: 'Reddit r/solotravel', url: `https://www.reddit.com/r/solotravel/search/?q=${encodeURIComponent(d.en)}` },
      { name: 'Tripadvisor – פורום ביקורות', url: g(`site:tripadvisor.com ${d.en} reviews`) },
      { name: 'Hostelworld – ביקורות הוסטלים', url: `https://www.hostelworld.com/search?search_keywords=${encodeURIComponent(d.en)}` },
    ],
    // Attractions & tours: GetYourGuide (search link only — no API key, no scraped prices)
    attractions: [
      { name: 'GetYourGuide – אטרקציות וסיורים', url: `https://www.getyourguide.com/s/?q=${encodeURIComponent(d.en)}` },
      { name: 'Google Maps – מקומות, טלפון וביקורות', url: `https://www.google.com/maps/search/${encodeURIComponent('things to do ' + d.en)}` },
    ],
    // Lodging: hostels / hotels
    lodging: [
      { name: 'Hostelworld – הוסטלים', url: `https://www.hostelworld.com/search?search_keywords=${encodeURIComponent(d.en)}` },
      { name: 'Agoda – הוסטלים ומלונות', url: `https://www.agoda.com/search?textToSearch=${encodeURIComponent(d.en)}` },
    ],
    israeli: [
      { name: 'מזרחניק – חיפוש באתר', url: g(`site:mizrahnik.co.il ${d.he}`) },
      { name: 'למטייל – פורומים וכתבות', url: g(`site:lametayel.co.il ${d.he}`) },
      { name: 'ויקימסע בעברית', url: `https://he.wikivoyage.org/w/index.php?search=${encodeURIComponent(d.he)}` },
      { name: 'יוטיוב – סרטוני מטיילים ישראלים', url: `https://www.youtube.com/results?search_query=${encodeURIComponent(d.he + ' טיול')}` },
    ],
  };
}
