import type { Destination, Kind, Interest, Region, Party } from '../types';
import { southAmerica } from './southAmerica';
import { seAsia } from './seAsia';
import { southAsia } from './southAsia';
import { eastAsia } from './eastAsia';
import { centralAsia } from './centralAsia';
import { oceania } from './oceania';
import { europeWest } from './europeWest';
import { europeNorth } from './europeNorth';
import type { Comfort } from '../types';

export const ALL: Destination[] = [...seAsia, ...southAsia, ...eastAsia, ...centralAsia, ...oceania, ...europeWest, ...europeNorth, ...southAmerica];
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
  sea: 'דרום־מזרח אסיה', sas: 'הודו, נפאל וסרי לנקה', ea: 'מזרח אסיה', ca: 'מרכז אסיה', oc: 'אוסטרליה וניו זילנד', eu: 'אירופה (טרקים)', sa: 'דרום אמריקה',
};
// Europe and South America stay in the data but are hidden from discovery by default (can be enabled in the profile).
export const DEFAULT_REGIONS: Region[] = ['sea', 'sas', 'ea', 'ca', 'oc'];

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
