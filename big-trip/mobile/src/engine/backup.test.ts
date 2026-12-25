import { describe, expect, it } from 'vitest';
import { emptyState, type AppState } from '../state/model';
import { readBackup, writeBackup } from './backup';

const full = (): AppState => {
  const s = emptyState();
  s.people = [{ ...s.people[0], id: 'p1', name: 'א', reminders: [{ id: 'r', name: 'פרחים', date: '2027-02-10', repeat: 'w', lead: 0, flowers: true }], packed: { passport: true } }];
  s.current = 'p1';
  s.route = { stops: [{ id: 'bangkok', days: 3, locked: true }], start: '2027-02-01', way: { 'bangkok~pai': 'bus' } };
  s.expenses = [{ id: 'e', what: 'אוכל', amount: 100, currency: 'THB', date: '2027-02-01', by: 'p1' }];
  s.favorites = ['pai'];
  return s;
};

describe('backup', () => {
  it('comes back exactly as it was', () => {
    const back = readBackup(writeBackup(full(), {}));
    expect(back.ok && back.state).toEqual(full());
  });
  it('carries documents when asked', () => {
    const s = full();
    s.people[0].documents = [{ id: 'd1', kind: 'pass', name: 'x.jpg', type: 'image/jpeg', size: 3, date: '2027-01-01' }];
    const back = readBackup(writeBackup(s, { d1: 'AAAA' }));
    expect(back.ok && back.files).toEqual({ d1: 'AAAA' });
  });
  it('drops document entries whose file is not in the backup', () => {
    const s = full();
    s.people[0].documents = [{ id: 'd1', kind: 'pass', name: 'x.jpg', type: 'image/jpeg', size: 3, date: '2027-01-01' }];
    const back = readBackup(writeBackup(s, {}));
    expect(back.ok && back.state.people[0].documents).toEqual([]);
    expect(back.ok && back.missing).toBe(1);
  });
  it('refuses anything that is not a backup', () => {
    for (const bad of ['', '{}', 'null', '[]', 'hello', '{"app":"other","v":1}', '{"app":"big-trip","v":99,"state":{}}', '{"app":"big-trip","v":1,"state":null}'])
      expect(readBackup(bad).ok, bad).toBe(false);
  });
  it('cleans broken fields and keeps the rest', () => {
    const raw = JSON.parse(writeBackup(full(), {}));
    raw.state.route.stops.push({ id: 'atlantis', days: 2 }, { id: 'pai', days: 'x' }, 7);
    raw.state.expenses.push({ amount: 'NaN' });
    raw.state.favorites = 'oops';
    const back = readBackup(JSON.stringify(raw));
    expect(back.ok && back.state.route.stops.map((s) => s.id)).toEqual(['bangkok', 'pai']);
    expect(back.ok && back.state.expenses).toHaveLength(1);
    expect(back.ok && back.state.favorites).toEqual([]);
  });
  it('always leaves one person selected', () => {
    const raw = JSON.parse(writeBackup(full(), {}));
    raw.state.current = 'nobody';
    const back = readBackup(JSON.stringify(raw));
    expect(back.ok && back.state.current).toBe('p1');
  });
});
