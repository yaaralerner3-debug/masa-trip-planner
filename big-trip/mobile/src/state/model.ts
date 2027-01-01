import { noWish, type NextWish } from '../engine/next';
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
export type SavedSpot = { id: string; name: string; type: string; country: string; place?: string; area?: string; text?: string; query?: string; /** Where it is. Kept only on the phone, like the rest of the list. */ at?: [number, number] };
/** Answers about places and hearts on attractions. The other phone sees them too. */
export type Choices = { marks: Record<string, Mark>; likes: Record<string, true> };
export const CARD = [['blood', 'סוג דם'], ['allergy', 'אלרגיות'], ['meds', 'תרופות קבועות'], ['insurance', 'ביטוח: חברה, פוליסה וטלפון'], ['contact', 'את מי להודיע, וטלפון']] as const;
export type CardField = (typeof CARD)[number][0];
export type Person = {
  id: string; name: string; documents: DocumentEntry[]; have: Record<string, true>; reminders: Reminder[]; packed: Record<string, true>;
  extraPacking: { id: string; name: string }[];
  /** Weight of one in grams, how many, and whether it still has to be bought, by item. */
  gear?: Record<string, { g?: number; n?: number; buy?: true }>;
  /** What someone helping needs to know. Never leaves the phone except in a backup. */
  card?: Partial<Record<CardField, string>>; saved: SavedSpot[]; taste: Taste; address: 'f' | 'm'; passports: string[];
  quiz: Answers; marks: Record<string, Mark>; fits: Record<string, number[]>; diary: DiaryEntry[];
  /** Hearts on attractions, by "place/attraction". */
  likes: Record<string, true>;
  next: NextWish;
  /** Gear checks by move. `done` is the day it was finished. */
  checks: Record<string, { on: Record<string, true>; done?: string }>;
  /** Entry steps that were done: visas, arrival cards. */
  entry: Record<string, true>;
};
export const BOOKINGS = [['fly', 'טיסה'], ['stay', 'לינה'], ['land', 'רכבת או אוטובוס'], ['ferry', 'מעבורת'], ['fun', 'אטרקציה'], ['other', 'אחר']] as const;
export type Booking = { id: string; kind: (typeof BOOKINGS)[number][0]; name: string; date: string | null; note: string; /** What on the trip this closes, as the checklist names it. */ for?: string; /** Last night of a stay is the night before this. */ until?: string; /** Last day to cancel without losing the money. */ cancelBy?: string };
export type Expense = { id: string; what: string; amount: number; currency: string; date: string; by: string; cat?: string; /** Paid for both, half each. */ split?: true };
/** How the app looks on this phone. Never shared with the other one. */
export const LOOK_MODES = [['auto', 'לפי הטלפון'], ['light', 'בהיר'], ['dark', 'כהה']] as const;
export type Look = { color: 'green' | 'sea' | 'pink' | 'purple' | 'sunset'; mode: (typeof LOOK_MODES)[number][0] };
export type AppState = {
  look?: Look;
  v: 1; started: boolean; current: string; people: Person[]; route: Route; favorites: string[]; expenses: Expense[]; budget: number | null; level: 0 | 1 | 2; farRegions: boolean;
  /** The route before an automatic one replaced it, so the change can be undone later too. */
  previous: Route | null;
  /** Attractions picked for the route, by place. Shared, like the route. */
  picks: Record<string, string[]>; bookings: Booking[];
  /** First names of whoever shares the trip, by person, also from the other phone. */
  names: Record<string, string>;
  /** The answers of whoever shares the trip, by person, as they came from the other phone. */
  choices: Record<string, Choices>;
};

export const newPerson = (id: string, name: string): Person => ({
  id, name, documents: [], have: {}, reminders: [], packed: {}, extraPacking: [], saved: [], taste: {}, address: 'f', passports: ['il'],
  quiz: noAnswers(), marks: {}, fits: {}, diary: [], next: noWish(), checks: {}, entry: {}, likes: {},
});
export const emptyState = (): AppState => ({
  v: 1, started: false, current: 'p1', people: [newPerson('p1', '')], route: { stops: [], start: null, way: {} }, favorites: [], expenses: [], budget: null, level: 1, farRegions: false, previous: null, picks: {}, bookings: [], names: {}, choices: {},
});

/** Every file a person owns on the phone: documents and diary photos. */
export const filesOf = (p: Person): DocumentEntry[] => [...p.documents, ...p.diary.flatMap((d) => d.photos)];
