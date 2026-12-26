import { describe, expect, it } from 'vitest';
import { emptyState } from '../state/model';
import { readBackup, writeBackup } from './backup';
import { addGoal, moveGoal, removeGoal, toggleGoal, type Goal } from './goals';

const one: Goal[] = [{ id: 'a', name: 'לשחות', when: 'before' }];
describe('goals', () => {
  it('adds once, without blanks', () => {
    expect(addGoal(one, 'b', ' לצייר ', 'trip')).toEqual([...one, { id: 'b', name: 'לצייר', when: 'trip' }]);
    expect(addGoal(one, 'b', 'לשחות', 'trip')).toBe(one);
    expect(addGoal(one, 'b', '  ', 'trip')).toBe(one);
  });
  it('marks, unmarks, moves and removes', () => {
    const on = toggleGoal(one, 'a');
    expect(on[0].done).toBe(true);
    expect(moveGoal(on, 'a', 'later')).toEqual([{ id: 'a', name: 'לשחות', when: 'later', done: true }]);
    expect(toggleGoal(on, 'a')).toEqual(one);
    expect(removeGoal(one, 'a')).toEqual([]);
  });
  it('is kept in a backup, and an older backup without it still opens', () => {
    const s = emptyState();
    s.people[0].goals = toggleGoal(one, 'a');
    const back = readBackup(writeBackup(s, {}));
    expect(back.ok && back.state.people[0].goals).toEqual(s.people[0].goals);
    const old = JSON.parse(writeBackup(emptyState(), {}));
    delete old.state.people[0].goals;
    const o = readBackup(JSON.stringify(old));
    expect(o.ok && o.state.people[0].goals).toEqual([]);
  });
});
