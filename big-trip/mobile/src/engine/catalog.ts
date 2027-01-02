import countriesJson from '../data/countries.json';
import placesJson from '../data/places.json';
import tagsJson from '../data/tags.json';

export type LatLon = [number, number];
export type Country = {
  id: string; name: string; en: string; flag: string; region: string; about: string; tags: string[]; best: number[]; ok: number[];
  noEntry?: boolean; currency?: string;
  info?: {
    at: LatLon; cost: [number, number, number]; season: string; access: string; social: string; safety: { score: number; note: string };
    stay: { min: number; ideal: number; max: number; why: string }; pros: string[]; cons: string[]; money: string; visa: string; language: string;
  };
  sos?: { general?: string; police?: string; ambulance?: string; fire?: string; tourist?: string; note?: string };
  austrian?: { ok: boolean; text: string; url: string };
  festivals: { name: string; place?: string; months: number[]; fixed?: boolean; what: string; tip: string }[];
  rides: string[];
};
export type Sight = { id: string; name: string; days: number; must: boolean; level?: string; tags: string[]; text?: string; at?: LatLon; photo?: string; fee?: { text: string; url?: string } };
export type GuideKind = 'area' | 'move' | 'cash' | 'book' | 'watch' | 'miss';
export const GUIDE: [GuideKind, string][] = [['area', 'באיזה אזור לישון'], ['move', 'איך מסתובבים'], ['cash', 'כסף וכספומטים'], ['book', 'מה להזמין מראש'], ['watch', 'ממה להיזהר'], ['miss', 'מה רוב האנשים מפספסים']];
export type Place = {
  id: string; name: string; country: string; kind: string; about: string; tags: string[]; best: number[]; ok: number[]; at: LatLon;
  /** 1 quiet, 5 very easy to meet people. */
  social: number;
  days: [number, number, number]; daysWhy: string; access: string; season?: string; worth: string[]; skip: string[]; photos: string[];
  deep?: { lead: string; feel?: string[]; yes?: string[]; no?: string[]; said: { text: string; url: string }[]; tip?: string };
  sights: Sight[];
  voices: { text: string; user: string; when: string; post: string }[];
  google?: { of: string; score: number; count: number; url: string; quotes: { user: string; stars: number; when: string; text: string }[] };
  clips: { url: string; user: string; views: number; text: string }[];
  trails: { name: string; km: number; up: number; min: number; score: number; level: string; url: string }[];
  food: { name: string; text: string; photo?: string; url: string; note?: string; score?: number; count?: number; at?: LatLon }[];
  stays: { name: string; type: string; /** Shekels for two for a night. Missing when only a guide recommends it. */ price?: number; score?: number; count?: number; area?: string; text?: string; extras: string[]; url: string; /** Where it stands, when a map source knows a place by this name. */ at?: LatLon }[];
  /** What a travel agent would tell you before you go, each with its source. */
  guide?: { k: GuideKind; text: string; url: string }[];
  /** More to do, from guides. Lighter than an attraction: no photo and no days. */
  more?: { name: string; en: string; text: string; url: string }[];
  /** How many of the guides that were checked for the country name this place, and out of how many. */
  famous?: [named: number, of: number];
  /** When the sample prices were read, and for which night. Missing means the first batch. */
  staysAt?: { checked: string; night: string };
  rides: { text: string; url: string }[];
};

export const countries = countriesJson as unknown as Country[];
export const places = placesJson as unknown as Place[];
export const TAGS = tagsJson as Record<string, string>;
export const REGIONS: [id: string, name: string][] = [
  ['sea', 'דרום־מזרח אסיה'], ['ea', 'מזרח אסיה'], ['sas', 'דרום אסיה'], ['ca', 'מרכז אסיה'], ['oc', 'אוסטרליה והאיים'],
  ['af', 'אפריקה'], ['eu', 'אירופה'], ['na', 'צפון ומרכז אמריקה'], ['sa', 'דרום אמריקה'],
];
/** Shown only when the traveller asks for more continents. */
export const FAR_REGIONS = new Set(['af', 'eu', 'na', 'sa']);
export const LEVELS: Record<string, string> = { beginner: 'למתחילים', intermediate: 'בינוני', advanced: 'למנוסים' };

const placeById = new Map(places.map((p) => [p.id, p]));
const countryById = new Map(countries.map((c) => [c.id, c]));
export const place = (id: string) => placeById.get(id);
export const country = (id: string) => countryById.get(id);
export const placesOf = (id: string) => places.filter((p) => p.country === id);

const plain = (s: string) => s.toLowerCase().replace(/[׳'’"״]/g, '').replace(/[־-]/g, ' ').trim();
export type Hit = { country?: Country; place?: Place; sight?: Sight; /** The name of something to do that has no card of its own. */ more?: string };

/** Countries first, then places, then attractions. A name that starts with the words comes before one that contains them. */
export function search(text: string, limit = 40): Hit[] {
  const q = plain(text);
  if (!q) return [];
  const rank = (...names: string[]) => (names.some((n) => plain(n).startsWith(q)) ? 0 : names.some((n) => plain(n).includes(q)) ? 1 : 9);
  const hits: [number, Hit][] = [];
  for (const c of countries) { const r = rank(c.name, c.en); if (r < 9) hits.push([r, { country: c }]); }
  for (const p of places) {
    const r = rank(p.name, p.id);
    if (r < 9) hits.push([2 + r, { place: p }]);
    for (const s of p.sights) { const k = rank(s.name); if (k < 9) hits.push([4 + k, { place: p, sight: s }]); }
    for (const x of p.more ?? []) { const k = rank(x.name, x.en); if (k < 9) hits.push([6 + k, { place: p, more: x.name }]); }
    // "Romantic" or "beaches" finds what is marked that way, after everything that has the word in its name.
    if (q.length > 3) for (const t of p.sights) if (t.tags.some((g) => plain(TAGS[g]).startsWith(q)) && rank(t.name) === 9) hits.push([8, { place: p, sight: t }]);
  }
  return hits.sort((a, b) => a[0] - b[0]).slice(0, limit).map((h) => h[1]);
}
