import { noAnswers, type Answers } from '../engine/quiz';
import type { Reminder } from '../engine/reminders';
import type { Route } from '../engine/route';
import type { Taste } from '../engine/ways';

export type DocumentEntry = { id: string; kind: string; name: string; type: string; size: number; date: string };
/** Photos of the diary are kept as files, exactly like documents. */
export type DiaryEntry = { id: string; date: string; text: string; place?: string; question?: string; photos: DocumentEntry[] };
/** Must, want, maybe, no, been there. The number is the position in MARKS. */
export const MARKS = ['חובה', 'רוצה', 'אולי', 'לא', 'הייתי'] as const;
export type Mark = 0 | 1 | 2 | 3 | 4;
export type SavedSpot = { id: string; name: string; type: string; country: string; place?: string; area?: string; text?: string; query?: string };
export type Person = {
  id: string; name: string; documents: DocumentEntry[]; have: Record<string, true>; reminders: Reminder[]; packed: Record<string, true>;
  extraPacking: { id: string; name: string }[]; saved: SavedSpot[]; taste: Taste; address: 'f' | 'm'; passports: string[];
  quiz: Answers; marks: Record<string, Mark>; fits: Record<string, number[]>; diary: DiaryEntry[];
};
export type Expense = { id: string; what: string; amount: number; currency: string; date: string; by: string };
export type AppState = {
  v: 1; started: boolean; current: string; people: Person[]; route: Route; favorites: string[]; expenses: Expense[]; budget: number | null; level: 0 | 1 | 2; farRegions: boolean;
  /** The route before an automatic one replaced it, so the change can be undone later too. */
  previous: Route | null;
};

export const newPerson = (id: string, name: string): Person => ({
  id, name, documents: [], have: {}, reminders: [], packed: {}, extraPacking: [], saved: [], taste: {}, address: 'f', passports: ['il'],
  quiz: noAnswers(), marks: {}, fits: {}, diary: [],
});
export const emptyState = (): AppState => ({
  v: 1, started: false, current: 'p1', people: [newPerson('p1', '')], route: { stops: [], start: null, way: {} }, favorites: [], expenses: [], budget: null, level: 1, farRegions: false, previous: null,
});

/** Every file a person owns on the phone: documents and diary photos. */
export const filesOf = (p: Person): DocumentEntry[] => [...p.documents, ...p.diary.flatMap((d) => d.photos)];
