import { useCallback, useEffect, useState } from 'react';
import type { AppState, Choice, Clip, GearItem, MyPlace, Persona, JournalEntry, SosInfo, Lock, LegLock, Profile, Reminder, Review, TripItem } from './types';
import { DEST } from './data';

const KEY = 'trip-planner-state-v1';

export const DEFAULT_PROFILE: Profile = {
  startDate: '2027-02-01', tripDays: 150, budget: 12000, party: 'solo', comfort: 'budget', pace: 'normal',
  interests: ['nature', 'trekking', 'culture', 'adventure'],
  home: { name: 'Tel Aviv', lat: 32.0114, lng: 34.8867, iata: 'TLV' }, onboarded: false,
};

export const EMPTY: AppState = {
  profile: DEFAULT_PROFILE, choices: {}, history: [], activities: {}, locks: {}, legLocks: {}, notes: {}, selectedPlan: 0, clips: [],
  me: { id: '', name: '' }, reviews: [], friends: {}, items: [], reminders: [], journal: [], gear: [], sos: { contacts: [] }, myPlaces: [],
};

function load(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return withMe(EMPTY);
    const s = JSON.parse(raw);
    return withMe(prune({ ...EMPTY, ...s, profile: { ...DEFAULT_PROFILE, ...s.profile } }));
  } catch {
    // Never let a read error wipe the data: keep the unreadable copy aside before the app saves over it.
    try { const raw = localStorage.getItem(KEY); if (raw) localStorage.setItem(`${KEY}-unreadable-${Date.now()}`, raw); } catch { /* full or private */ }
    return withMe(EMPTY);
  }
}
/** Drop saved data that points at destinations no longer in the app (South America and Europe were removed). */
export function prune(s: AppState): AppState {
  const keep = <T,>(o: Record<string, T> = {}) => Object.fromEntries(Object.entries(o).filter(([k]) => !!DEST[k])) as Record<string, T>;
  return {
    ...s, choices: keep(s.choices), activities: keep(s.activities), locks: keep(s.locks), notes: keep(s.notes),
    legLocks: Object.fromEntries(Object.entries(s.legLocks ?? {}).filter(([k]) => k.split('>').every((id) => !!DEST[id] || id === 'home'))),
    history: (s.history ?? []).filter((h) => !!DEST[h.id]),
    profile: { ...s.profile, regions: undefined, landing: s.profile.landing && DEST[s.profile.landing] ? s.profile.landing : undefined },
    friends: Object.fromEntries(Object.entries(s.friends ?? {}).map(([k, f]) => [k, { ...f, choices: keep(f.choices) }])),
  };
}
const newId = () => (crypto.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36));
function withMe(s: AppState): AppState {
  return s.me?.id ? s : { ...s, me: { id: newId(), name: s.me?.name ?? '' } };
}
export { newId };

export function useAppState() {
  const [s, set] = useState<AppState>(load);
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode */ } }, [s]);

  const choose = useCallback((id: string, choice: Choice) => set((st) => {
    const prev = st.choices[id];
    return { ...st, choices: { ...st.choices, [id]: choice }, history: [...st.history, { id, choice, prev, at: Date.now() }].slice(-300) };
  }), []);

  const clearChoice = useCallback((id: string) => set((st) => {
    const choices = { ...st.choices }; const prev = choices[id]; delete choices[id];
    return { ...st, choices, history: prev ? [...st.history, { id, choice: prev, prev, at: Date.now() }] : st.history };
  }), []);

  const undo = useCallback(() => set((st) => {
    const last = st.history[st.history.length - 1];
    if (!last) return st;
    const choices = { ...st.choices };
    if (last.prev) choices[last.id] = last.prev; else delete choices[last.id];
    return { ...st, choices, history: st.history.slice(0, -1) };
  }), []);

  const setProfile = useCallback((p: Partial<Profile>) => set((st) => ({ ...st, profile: { ...st.profile, ...p } })), []);
  const setActivities = useCallback((id: string, acts: string[]) => set((st) => ({ ...st, activities: { ...st.activities, [id]: acts } })), []);
  const setLock = useCallback((id: string, lock: Lock | null) => set((st) => {
    const locks = { ...st.locks }; if (lock) locks[id] = lock; else delete locks[id]; return { ...st, locks };
  }), []);
  const setLegLock = useCallback((key: string, lock: LegLock | null) => set((st) => {
    const legLocks = { ...st.legLocks }; if (lock) legLocks[key] = lock; else delete legLocks[key]; return { ...st, legLocks };
  }), []);
  const addNote = useCallback((id: string, text: string, tone: 'pos' | 'neg') => set((st) => ({
    ...st, notes: { ...st.notes, [id]: [...(st.notes[id] ?? []), { text, tone, at: Date.now() }] },
  })), []);
  const removeNote = useCallback((id: string, at: number) => set((st) => ({
    ...st, notes: { ...st.notes, [id]: (st.notes[id] ?? []).filter((n) => n.at !== at) },
  })), []);
  const addClip = useCallback((c: Clip) => set((st) => ({ ...st, clips: [c, ...st.clips.filter((x) => x.url !== c.url)] })), []);
  const updateClip = useCallback((id: string, patch: Partial<Clip>) => set((st) => ({ ...st, clips: st.clips.map((c) => (c.id === id ? { ...c, ...patch } : c)) })), []);
  const removeClip = useCallback((id: string) => set((st) => ({ ...st, clips: st.clips.filter((c) => c.id !== id) })), []);
  const setMe = useCallback((name: string) => set((st) => ({ ...st, me: { ...st.me, name } })), []);
  const saveReview = useCallback((r: Review) => set((st) => ({ ...st, reviews: [r, ...st.reviews.filter((x) => x.id !== r.id)] })), []);
  const deleteReview = useCallback((id: string) => set((st) => ({ ...st, reviews: st.reviews.filter((x) => x.id !== id) })), []);
  const selectPlan = useCallback((i: number) => set((st) => ({ ...st, selectedPlan: i })), []);
  const replace = useCallback((next: AppState) => set(withMe({ ...EMPTY, ...next, profile: { ...DEFAULT_PROFILE, ...next.profile } })), []);
  const apply = useCallback((fn: (st: AppState) => AppState) => set(fn), []);
  const putItem = useCallback((it: TripItem) => set((st) => ({ ...st, items: [...st.items.filter((x) => x.id !== it.id), { ...it, updatedAt: Date.now() }] })), []);
  const removeItem = useCallback((id: string) => set((st) => ({ ...st, items: st.items.map((x) => (x.id === id ? { ...x, deleted: true, updatedAt: Date.now() } : x)) })), []);
  const putReminder = useCallback((r: Reminder) => set((st) => ({ ...st, reminders: [...st.reminders.filter((x) => x.id !== r.id), r] })), []);
  const removeReminder = useCallback((id: string) => set((st) => ({ ...st, reminders: st.reminders.filter((x) => x.id !== id) })), []);
  const addJournal = useCallback((e: JournalEntry) => set((st) => ({ ...st, journal: [e, ...st.journal.filter((x) => x.id !== e.id)] })), []);
  const removeJournal = useCallback((id: string) => set((st) => ({ ...st, journal: st.journal.filter((x) => x.id !== id) })), []);
  const setGear = useCallback((fn: (g: GearItem[]) => GearItem[]) => set((st) => ({ ...st, gear: fn(st.gear) })), []);
  const setSos = useCallback((patch: Partial<SosInfo>) => set((st) => ({ ...st, sos: { ...st.sos, ...patch } })), []);
  const setPersona = useCallback((patch: Partial<Persona>) => set((st) => ({ ...st, persona: { ratings: {}, step: 0, skipped: [], done: false, ...st.persona, ...patch, at: Date.now() } })), []);
  const setMyPlaces = useCallback((fn: (p: MyPlace[]) => MyPlace[]) => set((st) => ({ ...st, myPlaces: fn(st.myPlaces) })), []);
  const reset = useCallback(() => set((st) => ({ ...EMPTY, me: st.me })), []);

  return { s, choose, clearChoice, undo, setProfile, setActivities, setLock, setLegLock, addNote, removeNote, selectPlan, replace, reset, addClip, updateClip, removeClip, setMe, saveReview, deleteReview, apply, putItem, removeItem, putReminder, removeReminder, addJournal, removeJournal, setGear, setSos, setMyPlaces, setPersona };
}
export type Store = ReturnType<typeof useAppState>;
