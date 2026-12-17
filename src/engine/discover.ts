import type { AppState, Destination } from '../types';
import { ALL, DEST } from '../data';
import { addDays, parseDate } from './geo';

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
export function rankDeck(s: AppState, pool: Destination[] = ALL): Destination[] {
  const p = s.profile;
  const dailyBudget = p.budget / Math.max(30, p.tripDays);
  const likedCountries = new Set<string>();
  const nopeCountries = new Set<string>();
  for (const [id, c] of Object.entries(s.choices)) {
    const d = DEST[id]; if (!d) continue;
    if (c === 'like' || c === 'must') likedCountries.add(d.country);
    if (c === 'nope' && d.kind === 'country') nopeCountries.add(d.id);
  }
  const score = (d: Destination) => {
    let sc = d.interests.filter((i) => p.interests.includes(i)).length * 1.2;
    const se = seasonFitInWindow(d, s);
    sc += se === 'best' ? 1.5 : se === 'ok' ? 0.4 : -2;
    const ci = { budget: 0, mid: 1, comfort: 2 }[p.comfort];
    if (d.cost[ci] > dailyBudget * 1.3) sc -= 1;
    if (likedCountries.has(d.country)) sc += 2.5;
    if (nopeCountries.has(d.country)) sc -= 6;
    if (d.kind === 'country') sc += 4;
    if (d.base && !likedCountries.has(d.country)) sc -= 1;
    return sc;
  };
  return [...pool].sort((a, b) => score(b) - score(a));
}
