import type { Reminder } from '../engine/reminders';
import type { Route } from '../engine/route';
import type { Taste } from '../engine/ways';

export type DocumentEntry = { id: string; kind: string; name: string; type: string; size: number; date: string };
export type SavedSpot = { id: string; name: string; type: string; country: string; place?: string; area?: string; text?: string; query?: string };
export type Person = {
  id: string; name: string; documents: DocumentEntry[]; have: Record<string, true>; reminders: Reminder[]; packed: Record<string, true>;
  extraPacking: { id: string; name: string }[]; saved: SavedSpot[]; taste: Taste; address: 'f' | 'm'; passports: string[];
};
export type Expense = { id: string; what: string; amount: number; currency: string; date: string; by: string };
export type AppState = {
  v: 1; started: boolean; current: string; people: Person[]; route: Route; favorites: string[]; expenses: Expense[]; budget: number | null; level: 0 | 1 | 2; farRegions: boolean;
};

export const newPerson = (id: string, name: string): Person => ({
  id, name, documents: [], have: {}, reminders: [], packed: {}, extraPacking: [], saved: [], taste: {}, address: 'f', passports: ['il'],
});
export const emptyState = (): AppState => ({
  v: 1, started: false, current: 'p1', people: [newPerson('p1', '')], route: { stops: [], start: null, way: {} }, favorites: [], expenses: [], budget: null, level: 1, farRegions: false,
});
