import { describe, expect, it } from 'vitest';
import { emptyState, type AppState } from '../state/model';
import { placeSaved, readBackup, readSpots, writeBackup } from './backup';

const full = (): AppState => {
  const s = emptyState();
  s.people = [{ ...s.people[0], id: 'p1', name: 'א', reminders: [{ id: 'r', name: 'פרחים', date: '2027-02-10', repeat: 'w', lead: 0, flowers: true }], packed: { passport: true } }];
  s.current = 'p1';
  s.route = { stops: [{ id: 'bangkok', days: 3, locked: true }], start: '2027-02-01', way: { 'bangkok~pai': 'bus' } };
  s.expenses = [{ id: 'e', what: 'אוכל', amount: 100, currency: 'THB', date: '2027-02-01', by: 'p1' }];
  s.favorites = ['pai'];
  s.previous = { stops: [{ id: 'pai', days: 2 }], start: null, way: {} };
  Object.assign(s.people[0], {
    quiz: { yes: { trek: 1, beach: 0 }, more: { trek: [0, 2] }, about: { when: 1, licence: [], fear: [0] } }, marks: { pai: 0, laos: 3 }, fits: { bangkok: [0, 1, 2, 0, 1, 1] },
    diary: [{ id: 'j1', date: '2027-02-02', text: 'היה יפה', place: 'bangkok', question: 'מה הפתיע?', photos: [] }],
  });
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
  it('opens a file from before the questionnaire and the diary', () => {
    const raw = JSON.parse(writeBackup(full(), {}));
    for (const k of ['quiz', 'marks', 'fits', 'diary']) delete raw.state.people[0][k];
    delete raw.state.previous;
    const back = readBackup(JSON.stringify(raw));
    expect(back.ok && back.state.people[0]).toMatchObject({ quiz: { yes: {}, more: {}, about: {} }, marks: {}, fits: {}, diary: [], name: 'א' });
    expect(back.ok && back.state.previous).toBeNull();
  });
  it('drops broken answers and keeps good ones', () => {
    const raw = JSON.parse(writeBackup(full(), {})), p = raw.state.people[0];
    p.quiz = { yes: { trek: 1, beach: 7, nope: 1 }, more: { trek: [0, 99, 'x'], beach: [1] }, about: { when: 55, fit: 2, fear: 3 } };
    p.marks = { pai: 9, laos: 1, atlantis: 0 };
    p.fits = { bangkok: [0], pai: 'x' };
    p.diary.push({ id: '../x', date: '2027-01-01' }, { id: 'ok', date: 'yesterday' });
    const back = readBackup(JSON.stringify(raw));
    expect(back.ok && back.state.people[0].quiz).toEqual({ yes: { trek: 1 }, more: { trek: [0] }, about: { fit: 2 } });
    expect(back.ok && back.state.people[0].marks).toEqual({ laos: 1 });
    expect(back.ok && back.state.people[0].fits).toEqual({});
    expect(back.ok && back.state.people[0].diary.map((d) => d.id)).toEqual(['j1']);
  });
  it('diary photos travel like documents, and the words stay without them', () => {
    const s = full();
    s.people[0].diary[0].photos = [{ id: 'f1', kind: 'diary', name: 'x', type: 'image/jpeg', size: 3, date: '2027-02-02' }];
    const w = readBackup(writeBackup(s, { f1: 'AAAA' })), without = readBackup(writeBackup(s, {}));
    expect(w.ok && w.state).toEqual(s);
    expect(without.ok && [without.missing, without.state.people[0].diary[0].text, without.state.people[0].diary[0].photos]).toEqual([1, 'היה יפה', []]);
  });
});

describe('positions of saved places', () => {
  it('are added by name, and nothing else changes', () => {
    const s = full();
    s.people[0].saved = [{ id: 'a', name: 'Cafe One', type: 'cafe', country: 'thailand' }, { id: 'b', name: 'Two', type: 'sight', country: 'laos' }];
    const at = readSpots(JSON.stringify({ app: 'big-trip-spots', at: { 'Cafe One': [18.8, 98.9], Bad: [200, 1], Worse: 'x' } }))!;
    expect(at).toEqual({ 'Cafe One': [18.8, 98.9] });
    const now = placeSaved(s.people, at);
    expect(now[0].saved).toEqual([{ ...s.people[0].saved[0], at: [18.8, 98.9] }, s.people[0].saved[1]]);
    const back = readBackup(writeBackup({ ...s, people: now }, {}));
    expect(back.ok && back.state.people[0].saved[0].at).toEqual([18.8, 98.9]);
    expect(readSpots(writeBackup(s, {}))).toBeNull();
    expect(readSpots('no')).toBeNull();
  });
});
