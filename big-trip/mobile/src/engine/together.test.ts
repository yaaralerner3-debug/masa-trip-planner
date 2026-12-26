import { expect, it } from 'vitest';
import { emptyState, newPerson, type AppState, type Mark } from '../state/model';
import { applyShared, canon, forSending, joinShared, mergeShared, readShared } from './share';
import { deck, THEIRS } from './swipe';
import { bothYes, partner } from './together';

/** Each phone knows both people, like the real ones, or only its own. */
const phone = (current: string, ids: string[], marks: Record<string, Mark> = {}): AppState => ({ ...emptyState(), current, people: ids.map((id) => ({ ...newPerson(id, id === 'aa' ? 'אלף' : 'בית'), marks: id === current ? marks : {} })) });
const names = (s: AppState) => bothYes(s.people.find((p) => p.id === s.current)!, partner(s)).map((p) => p.id).sort();
for (const ids of [['aa', 'bb'], null]) it(`both see what both want, ${ids ? 'with both people on each phone' : 'with one person on each phone'}`, () => {
  let a = phone('aa', ids ?? ['aa'], { sapa: 1, pai: 1, hanoi: 3 }), b = phone('bb', ids ?? ['bb'], { sapa: 0, pai: 2 });
  let base = forSending(a);
  expect(canon(readShared(JSON.parse(canon(base))))).toBe(canon(base));
  b = applyShared(b, joinShared(forSending(b), base)); const saved = forSending(b);
  a = applyShared(a, mergeShared(base, forSending(a), saved)); base = saved;
  expect(names(a)).toEqual(['sapa']); expect(names(b)).toEqual(['sapa']); expect(partner(a)).toMatchObject({ name: 'בית', started: true }); expect(canon(forSending(a))).toBe(canon(forSending(b)));
  expect(deck(THEIRS, b.route, b.people.find((p) => p.id === 'bb')!, null, false, partner(b)).map((p) => p.id).sort()).toEqual(['pai', 'sapa']);
  // Both change at once: one agrees to Pai, the other takes Sapa back and adds a heart.
  const set = (s: AppState, id: string, f: (p: AppState['people'][0]) => AppState['people'][0]) => ({ ...s, people: s.people.map((p) => (p.id === id ? f(p) : p)) });
  a = set(a, 'aa', (p) => ({ ...p, marks: { pai: 1, hanoi: 3 } })); b = set(b, 'bb', (p) => ({ ...p, marks: { ...p.marks, pai: 1 }, likes: { 'singapore-city/sg-gardens': true } }));
  const first = forSending(a), all = mergeShared(base, forSending(b), first);
  b = applyShared(b, all); a = applyShared(a, mergeShared(first, first, all));
  expect(names(a)).toEqual(['pai']); expect(names(b)).toEqual(['pai']); expect(partner(a)!.likes).toEqual({ 'singapore-city/sg-gardens': true }); expect(canon(forSending(a))).toBe(canon(forSending(b)));
});
it('alone there is nobody to compare with', () => { const s = phone('aa', ['aa'], { sapa: 1 }); expect(partner(s)).toBeNull(); expect(names(s)).toEqual([]); expect(partner(phone('aa', ['aa', 'bb']))!.started).toBe(false); });
