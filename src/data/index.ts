import type { Destination, Kind, Interest, Region, Party } from '../types';
import { seAsia } from './seAsia';
import { southAsia } from './southAsia';
import { eastAsia } from './eastAsia';
import { centralAsia } from './centralAsia';
import { oceania } from './oceania';
import type { Comfort } from '../types';

import { moreAsia } from './moreAsia';
export const ALL: Destination[] = [...moreAsia, ...seAsia, ...southAsia, ...eastAsia, ...centralAsia, ...oceania];
export const DEST: Record<string, Destination> = Object.fromEntries(ALL.map((d) => [d.id, d]));
export const COUNTRIES = ALL.filter((d) => d.kind === 'country');
export const PLACES = ALL.filter((d) => d.kind !== 'country');

export const childrenOf = (countryId: string) => PLACES.filter((d) => d.country === countryId);

export const KIND_HE: Record<Kind, string> = {
  country: 'מדינה', city: 'עיר', village: 'כפר / עיירה', island: 'אי', reserve: 'שמורת טבע',
  beach: 'חוף', trek: 'טרק', attraction: 'אטרקציה',
};

export const INTEREST_HE: Record<Interest, string> = {
  nature: 'טבע ונופים', trekking: 'טרקים', beach: 'חופים', party: 'מסיבות וחיי לילה', culture: 'תרבות מקומית',
  food: 'אוכל', adventure: 'אקסטרים והרפתקאות', diving: 'צלילה ושנורקל', wildlife: 'חיות בר',
  relax: 'מנוחה וצ׳יל', spiritual: 'רוחניות', city: 'ערים', history: 'היסטוריה וארכיאולוגיה',
  surf: 'גלישה', cooking: 'קורסי בישול', courses: 'קורסים וסדנאות', motorbike: 'רכיבה על אופנוע', unique: 'חוויות מיוחדות',
};
export const INTEREST_EMOJI: Record<Interest, string> = {
  nature: '🌿', trekking: '🥾', beach: '🏖️', party: '🎉', culture: '🏮', food: '🍜', adventure: '🧗', diving: '🤿', wildlife: '🐘',
  relax: '🌴', spiritual: '🧘', city: '🏙️', history: '🏛️', surf: '🏄', cooking: '👩‍🍳', courses: '🎓', motorbike: '🏍️', unique: '✨',
};
export const LEVEL_HE = { beginner: 'למתחילים', all: 'לכל הרמות', advanced: 'למנוסים' } as const;

/** Daily cost (USD/person) for a comfort level. 'mix' = mostly hostels with some private rooms / hotels. */
export function dayCost(d: Destination, c: Comfort): number {
  if (c === 'mix') return Math.round((d.cost[0] * 0.6 + d.cost[1] * 0.4));
  return d.cost[{ budget: 0, mid: 1, comfort: 2 }[c]];
}
/** Sharing rooms/taxis lowers the per-person cost. One table used by every screen and the optimizer. */
export const PARTY_SHARE: Record<Party, number> = { solo: 1, couple: 0.8, friends: 0.85, family: 0.75, 'friends-solo': 0.92, other: 0.9 };
/** THE per-person daily cost shown everywhere (cards, country page, details, flow, route). */
export function personDayCost(d: Destination, p: { comfort: Comfort; party: Party }, comfort: Comfort = p.comfort): number {
  return Math.round(dayCost(d, comfort) * PARTY_SHARE[p.party]);
}
export const COMFORT_HE: Record<Comfort, string> = { budget: 'תרמילאי', mix: 'שילוב', mid: 'בינוני', comfort: 'נוח' };

export const REGION_HE: Record<Region, string> = {
  sea: 'דרום־מזרח אסיה', sas: 'הודו, נפאל וסרי לנקה', ea: 'מזרח אסיה', ca: 'מרכז אסיה', oc: 'אוקיאניה',
};
// Europe and South America stay in the data but are hidden from discovery by default (can be enabled in the profile).
// Central Asia ('ca') is not part of the default trip. Its data stays in the app, only hidden from the default views.
export const DEFAULT_REGIONS: Region[] = ['sea', 'sas', 'ea', 'oc'];

// Stable, valid-data sanity check used by tests and dev builds.
export function validateData(): string[] {
  const errs: string[] = [];
  const ids = new Set<string>();
  for (const d of ALL) {
    if (ids.has(d.id)) errs.push(`duplicate id ${d.id}`);
    ids.add(d.id);
    if (!DEST[d.country]) errs.push(`${d.id}: unknown country ${d.country}`);
    if (d.base && !DEST[d.base]) errs.push(`${d.id}: unknown base ${d.base}`);
    for (const c of d.core ?? []) if (!DEST[c]) errs.push(`${d.id}: unknown core ${c}`);
    if (d.kind !== 'country' && d.stay.min > d.stay.max) errs.push(`${d.id}: stay min>max`);
  }
  return errs;
}

// Landscape photo for each country card (Wikipedia article whose lead image is a real landscape photo, not a flag or map).
const COVERS: Record<string, string> = {
  thailand: 'Khao Sok National Park', laos: 'Kuang Si Falls', vietnam: 'Ban Gioc–Detian Falls', cambodia: 'Angkor Wat',
  philippines: 'Chocolate Hills', indonesia: 'Mount Bromo', malaysia: 'Mount Kinabalu', nepal: 'Annapurna Massif',
  india: 'Taj Mahal', 'sri-lanka': 'Sigiriya', kyrgyzstan: 'Song-Kul', uzbekistan: 'Registan', kazakhstan: 'Charyn Canyon',
  tajikistan: 'Iskanderkul', japan: 'Kamikōchi', 'south-korea': 'Seoraksan', taiwan: 'Taroko National Park',
  china: 'Zhangjiajie National Forest Park', mongolia: 'Gorkhi-Terelj National Park', australia: 'Uluru', 'new-zealand': 'Milford Sound',
};
for (const d of COUNTRIES) if (!d.cover && COVERS[d.id]) d.cover = COVERS[d.id];

const FLAG_CODE: Record<string, string> = {
  thailand: 'TH', laos: 'LA', vietnam: 'VN', cambodia: 'KH', philippines: 'PH', indonesia: 'ID', malaysia: 'MY', singapore: 'SG',
  myanmar: 'MM', brunei: 'BN', 'timor-leste': 'TL', nepal: 'NP', india: 'IN', 'sri-lanka': 'LK', bhutan: 'BT', maldives: 'MV',
  bangladesh: 'BD', pakistan: 'PK', kyrgyzstan: 'KG', uzbekistan: 'UZ', kazakhstan: 'KZ', tajikistan: 'TJ', turkmenistan: 'TM',
  japan: 'JP', 'south-korea': 'KR', taiwan: 'TW', china: 'CN', mongolia: 'MN', australia: 'AU', 'new-zealand': 'NZ', fiji: 'FJ',
};
/** Flag emoji for a country id (regional indicator letters). */
export function flagEmoji(countryId: string): string {
  const c = FLAG_CODE[countryId];
  return c ? String.fromCodePoint(...[...c].map((ch) => 0x1f1a5 + ch.charCodeAt(0))) : '';
}

/** Countries where entry on an Israeli passport is impossible or in doubt (see each visaIL; must be verified). */
export const IL_PASSPORT_BLOCKED = new Set(['malaysia', 'brunei', 'bangladesh', 'pakistan', 'maldives']);
