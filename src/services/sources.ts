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

/** GetYourGuide partner (affiliate) ID. It is public by design: it appears in every link. */
export const GYG_PARTNER_ID = 'RRN7O6C';
/** Search link on GetYourGuide for a place or activity. Always shown to the user as an affiliate link. */
export const gygUrl = (query: string, campaign = 'masa-app') =>
  `https://www.getyourguide.com/s/?q=${encodeURIComponent(query)}&partner_id=${GYG_PARTNER_ID}&cmp=${campaign}`;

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
      { name: 'GetYourGuide – אטרקציות וסיורים (קישור שותף)', url: gygUrl(d.en) },
      { name: 'Google Maps – מקומות, טלפון וביקורות', url: `https://www.google.com/maps/search/${encodeURIComponent('things to do ' + d.en)}` },
    ],
    // Lodging: hostels / hotels
    lodging: [
      { name: 'Hostelworld – הוסטלים', url: `https://www.hostelworld.com/search?search_keywords=${encodeURIComponent(d.en)}` },
      { name: 'Agoda – הוסטלים ומלונות', url: `https://www.agoda.com/search?textToSearch=${encodeURIComponent(d.en)}` },
      { name: 'Booking – מלונות ובתי הארחה', url: `https://www.booking.com/searchresults.html?ss=${encodeURIComponent(d.en)}` },
      { name: 'Google Maps – הוסטלים, דירוג וביקורות', url: `https://www.google.com/maps/search/${encodeURIComponent('hostels in ' + d.en)}` },
      { name: 'Google Maps – מלונות, דירוג וביקורות', url: `https://www.google.com/maps/search/${encodeURIComponent('hotels in ' + d.en)}` },
    ],
    israeli: [
      { name: 'מזרחניק – חיפוש באתר', url: g(`site:mizrahnik.co.il ${d.he}`) },
      { name: 'למטייל – פורומים וכתבות', url: g(`site:lametayel.co.il ${d.he}`) },
      { name: 'ויקימסע בעברית', url: `https://he.wikivoyage.org/w/index.php?search=${encodeURIComponent(d.he)}` },
      { name: 'יוטיוב – סרטוני מטיילים ישראלים', url: `https://www.youtube.com/results?search_query=${encodeURIComponent(d.he + ' טיול')}` },
    ],
  };
}

// ------------------------------------------------------------------ Mizrahnik (מזרחניק)
// Their terms (privacy-terms §7) forbid copying content without written permission, and their llms.txt asks to
// credit "Mizrahnik" and link back. So we deep-link to their pages per country — we never copy their text.
const MZ = 'https://mizrahnik.co.il';
const MZ_COUNTRIES = ['thailand', 'vietnam', 'japan', 'south-korea', 'india', 'sri-lanka', 'nepal', 'philippines', 'cambodia', 'laos', 'mongolia', 'china', 'indonesia', 'taiwan', 'singapore'];
const MZ_PLAN: Record<string, string> = { thailand: 'plan-thailand', vietnam: 'plan-vietnam', nepal: 'plan-nepal', philippines: 'plan-philippines', laos: 'plan-laos', china: 'plan-china', taiwan: 'plan-taiwan', mongolia: 'plan-mongolia', japan: 'plan-app-japan', india: 'plan-india-long' };
const MZ_WA: Record<string, string> = { thailand: 'לתאילנד', vietnam: 'לויאטנם', japan: 'ליפן', laos: 'ללאוס', mongolia: 'למונגוליה', nepal: 'לנפאל', 'sri-lanka': 'לסרי-לנקה', philippines: 'לפיליפינים', cambodia: 'לקמבודיה', india: 'להודו', taiwan: 'לטאיוואן', 'south-korea': 'לדרום-קוריאה', singapore: 'לסינגפור' };

export interface MzLink { name: string; url: string }
/** Mizrahnik pages for a country (empty when they don't cover it). Verified to exist on 18.12.2026. */
export function mizrahnikLinks(countryId: string): MzLink[] {
  if (!MZ_COUNTRIES.includes(countryId)) return [];
  const out: MzLink[] = [{ name: 'המדריך למדינה', url: `${MZ}/${countryId}/` }];
  if (MZ_PLAN[countryId]) out.push({ name: 'תכנון מסלול', url: `${MZ}/${MZ_PLAN[countryId]}/` });
  out.push({ name: 'ויזה לישראלים', url: `${MZ}/guide/${countryId}-visa/` });
  out.push({ name: 'המלצות לינה', url: `${MZ}/hotels/${countryId}/` });
  if (MZ_WA[countryId]) out.push({ name: 'קבוצות וואטסאפ של מטיילים', url: `${MZ}/${encodeURIComponent('קבוצות-וואטסאפ-' + MZ_WA[countryId])}/` });
  return out;
}
/** General Mizrahnik guides (money, SIM, transport, gear, Israeli houses) for the trip-tools screens. */
export const MIZRAHNIK_GENERAL: MzLink[] = [
  { name: 'כסף, כרטיסים ומשיכות', url: `${MZ}/guide/money/` },
  { name: 'כרטיס SIM', url: `${MZ}/guide/sim-card/` },
  { name: 'תחבורה במזרח', url: `${MZ}/guide/transportation/` },
  { name: 'רשימת ציוד', url: `${MZ}/guide/backpacking-gear-list-asia/` },
  { name: 'הכנות לפני הטיול', url: `${MZ}/guide/pre-trip/` },
  { name: 'בתי חב״ד ובתים ישראליים', url: `${MZ}/israeli-houses/` },
  { name: 'מזג אוויר ועונות', url: `${MZ}/guide/weather/` },
];
