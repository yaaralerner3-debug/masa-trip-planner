import type { AppState, Choices } from '../state/model';
import { places, type Place } from './catalog';

export const NAMES: Record<number, string> = { 0: 'חובה', 1: 'כן', 2: 'אולי', 3: 'לא', 4: 'כבר היה שם' };
export type Partner = Choices & { id: string; name: string; /** Has answered about at least one place. */ started: boolean };
const isYes = (m: number | undefined) => m === 0 || m === 1;

/** Whoever else is on the trip. The answers come from the other phone, or from this one when both use it. With more than one, whoever answered most. */
export function partner(s: AppState): Partner | null {
  const all = new Map<string, Partner>();
  for (const [id, c] of Object.entries(s.choices)) all.set(id, { ...c, id, name: s.names[id] || 'השני', started: false });
  for (const p of s.people) all.set(p.id, { id: p.id, name: p.name || 'השני', marks: p.marks, likes: p.likes, started: false });
  all.delete(s.current);
  const best = [...all.values()].sort((a, b) => Object.keys(b.marks).length - Object.keys(a.marks).length)[0];
  return best ? { ...best, started: places.some((p) => best.marks[p.id] !== undefined) } : null;
}
export const saidYes = (c: Pick<Choices, 'marks'> | null, id: string) => !!c && isYes(c.marks[id]);
/** Places both of them want. */
export const bothYes = (me: Pick<Choices, 'marks'>, other: Partner | null): Place[] => (other ? places.filter((p) => isYes(me.marks[p.id]) && isYes(other.marks[p.id])) : []);
