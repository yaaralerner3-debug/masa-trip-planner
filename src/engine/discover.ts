import type { AppState, Destination } from '../types';
import { ALL, DEST, personDayCost } from '../data';
import { addDays, parseDate } from './geo';
import { interestWeight, personaBonus } from './persona';

/** Months covered by the user's trip window. */
export function windowMonths(s: AppState): number[] {
  const out = new Set<number>();
  for (let i = 0; i <= s.profile.tripDays; i += 10) out.add(parseDate(addDays(s.profile.startDate, i)).getMonth() + 1);
  return [...out];
}

export function seasonFitInWindow(d: Destination, s: AppState): 'best' | 'ok' | 'bad' {
  const ms = windowMonths(s);
  if (ms.some((m) => d.best.includes(m))) return 'best';
  if (ms.some((m) => d.ok.includes(m))) return 'ok';
  return 'bad';
}

/**
 * Discovery ranking: what to show next. Mixes interests, season fit for the trip window,
 * budget fit and "momentum" (places near what you already liked), and keeps countries
 * early in the deck so a broad choice comes before the details.
 */
/** The score behind rankDeck, for one destination (higher = show earlier). */
export function deckScorer(s: AppState): (d: Destination) => number {
  const p = s.profile;
  const dailyBudget = p.budget / Math.max(30, p.tripDays);
  const likedCountries = new Set<string>();
  const nopeCountries = new Set<string>();
  for (const [id, c] of Object.entries(s.choices)) {
    const d = DEST[id]; if (!d) continue;
    if (c === 'like' || c === 'must') likedCountries.add(d.country);
    if (c === 'nope' && d.kind === 'country') nopeCountries.add(d.id);
  }
  return (d: Destination) => {
    let sc = d.interests.reduce((a, i) => a + interestWeight(s, i), 0) + personaBonus(s, d);
    const se = seasonFitInWindow(d, s);
    sc += se === 'best' ? 1.5 : se === 'ok' ? 0.4 : -2;
    if (!p.noBudget && personDayCost(d, p) > dailyBudget * 1.3) sc -= 1;
    if (likedCountries.has(d.country)) sc += 2.5;
    if (nopeCountries.has(d.country)) sc -= 6;
    if (d.kind === 'country') sc += 4;
    if (d.base && !likedCountries.has(d.country)) sc -= 1;
    return sc;
  };
}

export function rankDeck(s: AppState, pool: Destination[] = ALL): Destination[] {
  const score = deckScorer(s);
  return [...pool].sort((a, b) => score(b) - score(a));
}
