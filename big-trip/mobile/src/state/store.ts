import { useSyncExternalStore } from 'react';
import { clean } from '../engine/backup';
import { emptyState, filesOf, type AppState, type Mark, type Person } from './model';
import { storage } from './storage';

const KEY = 'state';
/** Set when what was saved could not be read. The broken text is kept aside, never erased. */
export let recovered = false;

function load(): AppState {
  const raw = storage.get(KEY);
  if (!raw) return emptyState();
  try {
    const s = JSON.parse(raw);
    // Documents are files of their own, so every entry counts as present here.
    const files = Object.fromEntries((s.people || []).flatMap((p: Partial<Person>) => filesOf({ documents: [], diary: [], ...p } as Person)).map((d: { id: string }) => [d.id, 'kept']));
    const r = clean(s, files);
    if (r.ok) return r.state;
  } catch { /* handled below */ }
  storage.set(`${KEY}-broken`, raw);
  recovered = true;
  return emptyState();
}

let state = load();
const listeners = new Set<() => void>();
export const watch = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };

export const getState = () => state;
export function update(f: (s: AppState) => AppState) {
  const next = f(state);
  if (next === state) return;
  storage.set(KEY, JSON.stringify(next));
  state = next;
  listeners.forEach((l) => l());
}
export const useStore = () => useSyncExternalStore(watch, getState, getState);

export const currentPerson = (s: AppState) => s.people.find((p) => p.id === s.current) || s.people[0];
export const useMe = () => currentPerson(useStore());
export const updateMe = (f: (p: Person) => Person) => update((s) => ({ ...s, people: s.people.map((p) => (p.id === s.current ? f(p) : p)) }));
/** A second tap on the same mark takes it off. */
export const mark = (id: string, m: Mark) => updateMe((p) => { const marks = { ...p.marks }; if (marks[id] === m) delete marks[id]; else marks[id] = m; return { ...p, marks }; });
/** Sets the answer for a place, or takes it off, whatever it was before. */
export const setMark = (id: string, m: Mark | undefined) => updateMe((p) => { const marks = { ...p.marks }; if (m === undefined) delete marks[id]; else marks[id] = m; return { ...p, marks }; });
export const toggleLike = (key: string) => updateMe((p) => { const likes = { ...p.likes }; if (likes[key]) delete likes[key]; else likes[key] = true; return { ...p, likes }; });
export const updateRoute = (f: (r: AppState['route']) => AppState['route']) => update((s) => { const route = f(s.route); return route === s.route ? s : { ...s, route }; });
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
