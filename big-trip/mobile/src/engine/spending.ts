import type { Expense } from '../state/model';
import { place } from './catalog';
import { addDays, daysBetween, month } from './dates';
import { toShekels } from './money';
import { stopOn, totalDays, type Route } from './route';

export const CATEGORIES = [['food', 'אוכל'], ['stay', 'לינה'], ['ride', 'תחבורה'], ['fly', 'טיסות'], ['fun', 'אטרקציות'], ['gear', 'ציוד'], ['fee', 'עמלות והמרה'], ['other', 'אחר']] as const;
export type Category = (typeof CATEGORIES)[number][0];
export const categoryName = (c: string) => CATEGORIES.find((x) => x[0] === c)?.[1] ?? 'אחר';

const shekels = (e: Expense) => toShekels(e.amount, e.currency);
const sum = (l: Expense[]) => l.reduce((t, e) => t + shekels(e), 0);

/** Everything in shekels, by the saved rate. */
export function spending(list: Expense[], route: Route, today: string) {
  const cat = new Map<string, number>(), byCountry: Record<string, number> = {};
  for (const e of list) {
    cat.set(e.cat ?? 'other', (cat.get(e.cat ?? 'other') ?? 0) + shekels(e));
    const stop = stopOn(route, e.date), land = stop && place(stop.id)?.country;
    if (land) byCountry[land] = (byCountry[land] ?? 0) + shekels(e);
  }
  const total = sum(list), days = totalDays(route);
  const end = route.start ? addDays(route.start, days - 1) : null;
  const passed = route.start && today >= route.start ? Math.min(days, daysBetween(route.start, today) + 1) : 0;
  /** Days that are over, not counting today. Flights are bought once, so they are not part of a day's price. */
  const done = passed && end && today > end ? days : Math.max(0, passed - 1);
  const daily = list.filter((e) => e.cat !== 'fly' && route.start && e.date >= route.start && e.date < today);
  const perDay = done >= 3 ? Math.round(sum(daily) / done) : null;
  return {
    total,
    week: sum(list.filter((e) => e.date <= today && e.date > addDays(today, -7))),
    month: sum(list.filter((e) => e.date.slice(0, 4) === today.slice(0, 4) && month(e.date) === month(today))),
    byCategory: [...cat].sort((a, b) => b[1] - a[1]),
    byCountry,
    perDay,
    forecast: perDay === null ? null : total + perDay * (days - done),
  };
}

/** Half and half, only for expenses marked as shared. */
export function settle(list: Expense[], people: string[]): { from: string; to: string; amount: number } | null {
  if (people.length !== 2) return null;
  const [a, b] = people, paid = (id: string) => sum(list.filter((e) => e.split && e.by === id));
  const diff = Math.round((paid(a) - paid(b)) / 2);
  return diff ? { from: diff > 0 ? b : a, to: diff > 0 ? a : b, amount: Math.abs(diff) } : null;
}

/** A total budget shared out between countries, by how many days and how dear a day is there. */
export function shares(budget: number, days: Record<string, number>, price: Record<string, number>): Record<string, number> {
  const all = Object.keys(days).reduce((t, k) => t + days[k] * (price[k] ?? 0), 0);
  return all ? Object.fromEntries(Object.keys(days).map((k) => [k, Math.round((budget * days[k] * (price[k] ?? 0)) / all)])) : {};
}
