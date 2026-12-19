import type { AppState, Destination, Interest, Persona } from '../types';
import { INTEREST_HE } from '../data';

/**
 * How much one interest is worth in the ranking. A questionnaire rating (0–5) wins;
 * otherwise the plain interests list from the profile (1.2, as before).
 * 2 is neutral, 5 pulls hard, 0 pushes away.
 */
export function interestWeight(s: AppState, i: Interest): number {
  const r = s.persona?.ratings?.[i];
  if (typeof r === 'number') return (r - 2) * 0.6;
  return s.profile.interests.includes(i) ? 1.2 : 0;
}

/** Extra ranking points from the questionnaire beyond interests: social style and fears. */
export function personaBonus(s: AppState, d: Destination): number {
  const p = s.persona; if (!p) return 0;
  let sc = 0;
  if (p.social === 'party') sc += (d.social.score - 3) * 0.4;
  if (p.social === 'quiet') sc -= (d.social.score - 3) * 0.4;
  if (p.fears?.includes('water') && d.interests.includes('diving') && !(p.ratings.diving! >= 3)) sc -= 1;
  if (typeof p.maxLeg === 'number' && d.islandAccess && d.islandAccess.hours > p.maxLeg) sc -= 0.8;
  return sc;
}

/** Interests rated 4–5: these join the profile's interests when the questionnaire ends. */
export function lovedInterests(p?: Persona): Interest[] {
  return Object.entries(p?.ratings ?? {}).filter(([, r]) => (r ?? 0) >= 4).map(([i]) => i as Interest);
}

export interface PersonaNote { tone: 'ok' | 'warn'; text: string }

const has = (d: Destination, i: Interest) => d.interests.includes(i) || d.activities.some((a) => a.tags.includes(i));

/**
 * Personal notes for one place, read only from fields the place already has
 * (interests, activity tags and levels, kind, social score, boat hop). Nothing invented.
 */
export function personaNotes(d: Destination, p?: Persona): PersonaNote[] {
  if (!p) return [];
  const out: PersonaNote[] = [];
  const loved = d.interests.filter((i) => (p.ratings[i] ?? 0) >= 4);
  if (loved.length) out.push({ tone: 'ok', text: `מתאים למה שסימנתם: ${loved.map((i) => INTEREST_HE[i]).join(', ')}.` });

  const water = has(d, 'diving') || has(d, 'surf');
  if (water && (p.swim === 'no' || p.fears?.includes('water')))
    out.push({ tone: 'warn', text: 'יש כאן פעילויות במים. סימנתם שמים זה לא הצד החזק שלכם: אפשר ליהנות מהחוף, ובשנורקל לבקש אפוד הצלה.' });

  const surfActs = d.activities.filter((a) => a.tags.includes('surf'));
  if (surfActs.length && p.surf === 'never') {
    if (surfActs.some((a) => a.level === 'beginner' || a.level === 'all')) out.push({ tone: 'ok', text: 'יש כאן גלישה שמתאימה למתחילים.' });
    else if (surfActs.every((a) => a.level === 'advanced')) out.push({ tone: 'warn', text: 'הגלישה כאן מסומנת למנוסים.' });
  }

  if (has(d, 'motorbike') && p.moto !== 'no') {
    if (p.moto === 'passenger' || !p.licenses?.includes('moto'))
      out.push({ tone: 'warn', text: 'רכיבה עצמית דורשת רישיון אופנוע וביטוח שמכסה אותה. אפשר לרכוב כנוסעים מאחורי נהג מקומי.' });
  }

  if (d.kind === 'trek' && typeof p.fitness === 'number' && p.fitness <= 2)
    out.push({ tone: 'warn', text: `זה טרק (${d.stay.min}–${d.stay.max} ימים). סימנתם כושר בינוני ומטה: כדאי להתאמן לפני ולתכנן ימי מנוחה.` });
  const hard = d.activities.filter((a) => a.level === 'advanced' && a.tags.includes('trekking'));
  if (d.kind !== 'trek' && hard.length && typeof p.fitness === 'number' && p.fitness <= 2)
    out.push({ tone: 'warn', text: `${hard[0].he}: מסומן למנוסים.` });

  if (p.social === 'quiet' && d.social.score >= 5) out.push({ tone: 'warn', text: 'מקום חברתי ורועש מאוד. אם אתם מחפשים שקט, חפשו לינה קצת מחוץ למרכז.' });
  if (p.social === 'party' && d.social.score <= 2) out.push({ tone: 'warn', text: 'שקט כאן, מעט תרמילאים בערבים.' });

  if (typeof p.maxLeg === 'number' && d.islandAccess && d.islandAccess.hours > p.maxLeg)
    out.push({ tone: 'warn', text: `ההגעה בסירה לוקחת כ־${d.islandAccess.hours} שעות, יותר ממה שסימנתם (${p.maxLeg}).` });

  if (p.fears?.includes('animals') && d.kind === 'reserve') out.push({ tone: 'warn', text: 'שמורת טבע עם חיות בר. סיורים מודרכים שומרים מרחק.' });
  return out;
}

/** One Hebrew line for the assistant's context. */
export function personaLine(p?: Persona): string {
  if (!p) return '';
  const r = Object.entries(p.ratings).filter(([, v]) => typeof v === 'number').map(([i, v]) => `${INTEREST_HE[i as Interest]} ${v}/5`).join(', ');
  const bits = [
    r && `דירוג תחומים: ${r}`,
    typeof p.fitness === 'number' && `כושר ${p.fitness}/5`,
    p.swim && `שחייה: ${{ no: 'לא שוחה', basic: 'בסיסית', strong: 'טובה' }[p.swim]}`,
    p.licenses?.length && `רישיונות: ${p.licenses.map((l) => ({ car: 'רכב', moto: 'אופנוע', dive: 'צלילה' }[l])).join(', ')}`,
    p.fears?.length && `נמנעים מ: ${p.fears.map((f) => FEAR_HE[f]).join(', ')}`,
    p.social && `סגנון חברתי: ${{ quiet: 'שקט', mix: 'מעורב', party: 'מסיבות' }[p.social]}`,
    typeof p.maxLeg === 'number' && `מקסימום ${p.maxLeg} שעות נסיעה ברצף`,
  ].filter(Boolean);
  return bits.length ? `שאלון אישי: ${bits.join(' · ')}` : '';
}

export const FEAR_HE = { heights: 'גבהים', water: 'מים עמוקים', flying: 'טיסות קטנות', crowds: 'צפיפות', animals: 'חיות', dark: 'מערות וחושך' } as const;
