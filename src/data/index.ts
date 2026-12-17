import type { Destination, Kind, Interest, Region } from '../types';
import { southAmerica } from './southAmerica';
import { seAsia } from './seAsia';
import { southAsia } from './southAsia';

export const ALL: Destination[] = [...southAmerica, ...seAsia, ...southAsia];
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
};

export const REGION_HE: Record<Region, string> = { sa: 'דרום אמריקה', sea: 'דרום־מזרח אסיה', sas: 'הודו ונפאל' };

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
