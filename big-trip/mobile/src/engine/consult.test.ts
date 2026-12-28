import { expect, it } from 'vitest';
import { emptyState } from '../state/model';
import { place } from './catalog';
import { brief, consultLink } from './consult';

const s = emptyState();
s.route = { stops: [{ id: 'bangkok', days: 3 }, { id: 'chiang-mai', days: 4 }], start: '2027-02-01', way: {} };
const me = { ...s.people[0], name: 'שם פרטי', passports: ['il', 'at'], quiz: { yes: { trek: 1 as const, food: 1 as const, night: 0 as const }, more: {}, about: { fit: 1 } } };

it('gives Claude the question, the route and the style, and nothing private', () => {
  const t = brief('איפה כדאי לישון?', { ...s, people: [me] }, me, '2027-01-01', place('chiang-mai'));
  expect(t.startsWith('איפה כדאי לישון?')).toBe(true);
  for (const w of ['צ', '2027-02-01', 'תאילנד 7 ימים', 'טרקים', 'פחות: מסיבות']) expect(t).toContain(w);
  for (const w of ['שם פרטי', 'דרכון']) expect(t).not.toContain(w);
});
it('works with an empty trip, and keeps the link short', () => {
  const e = emptyState();
  expect(brief('שלום', e, e.people[0], '2027-01-01')).toContain('שלום');
  expect(consultLink('שלום')).toContain('?q=');
  expect(consultLink('א'.repeat(5000))).toBe('https://claude.ai/new');
});
