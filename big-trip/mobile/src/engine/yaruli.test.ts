import { describe, expect, it } from 'vitest';
import { emptyState } from '../state/model';
import { bestLeaving, seasonsFrom } from './route';
import { answer } from './yaruli';

const s = emptyState();
s.route = { stops: [{ id: 'bangkok', days: 3 }, { id: 'chiang-mai', days: 4 }, { id: 'hanoi', days: 2 }], start: '2027-02-01', way: {} };
const ask = (q: string, state = s, now = '2027-02-02') => answer(q, state, now);

describe('Yaruli without internet', () => {
  it('knows what is next and how to get there', () => {
    const a = ask('לאן ממשיכים אחר כך?');
    expect(a.text).toContain('צ');
    expect(a.links[0]).toMatchObject({ to: '/way/bangkok~chiang-mai' });
  });
  it('talks about the place that was asked about, not where we are', () => {
    expect(ask('מה לעשות בהאנוי').links.some((l) => l.to === '/place/hanoi')).toBe(true);
    expect(ask('איפה אוכלים בצ׳יאנג מאי').links.some((l) => l.to === '/place/chiang-mai')).toBe(true);
  });
  it('uses where we are when no place was named', () => expect(ask('מה עושים היום').text).toContain('בנגקוק'));
  it('answers from the guides about money, areas, booking and safety', () => {
    for (const [q, w] of [['באיזה אזור לישון בצ׳יאנג מאי', 'אזור'], ['יש כספומט בצ׳יאנג מאי', 'כסף'], ['מה להזמין מראש בהאנוי', 'מראש'], ['ממה להיזהר בבנגקוק', 'להיזהר']]) { const a = ask(q); expect(a.known, q).toBe(true); expect(a.text, q).toContain(w); expect(a.text.length, q).toBeGreaterThan(40); }
  });
  it('goes to the country for entry rules', () => expect(ask('צריך ויזה לוייטנאם?').links[0].to).toBe('/country/vietnam'));
  it('opens the right tools', () => {
    expect(ask('תזכירי לי יום הולדת').links[0].to).toBe('/reminders');
    expect(ask('מה לארוז').links[0].to).toBe('/packing');
    expect(ask('איפה הדרכון שלי').links[0].to).toBe('/documents');
    expect(ask('אמת או חובה').links[0].to).toBe('/play');
    expect(ask('מספר של משטרה').links[0].to).toBe('/emergency');
  });
  it('says so when it does not know', () => {
    const a = ask('מה מזג האוויר מחר');
    expect(a.text).toContain('אינטרנט');
    expect(ask('בלה בלה זזז').known).toBe(false);
  });
  it('works with an empty trip', () => {
    for (const q of ['מה עושים היום', 'לאן ממשיכים', 'כמה זה עולה', '']) expect(ask(q, emptyState()).text.length).toBeGreaterThan(5);
  });
});

describe('when to fly', () => {
  const plan = { ...emptyState(), route: { stops: [{ id: 'pai', days: 4 }, { id: 'hanoi', days: 5 }], start: null, way: {} } };
  it('finds the days that put every stop in its season', () => {
    // Pai is best from November to February, Hanoi in October, November, March and April.
    const a = answer('באיזה יום כדאי לי לטוס כדי להיות ביעדים שלי בזמן הכי טוב?', plan, '2026-12-26');
    expect(a.text).toContain('כל 9 ימים בעונה הטובה');
    expect(a.links[0].to).toBe('/route');
    const b = bestLeaving(plan.route, '2026-12-26')!;
    expect([b.good, b.bad]).toEqual([9, 0]);
    for (const d of [b.from, b.to]) expect(seasonsFrom(plan.route, d).good).toBe(9);
  });
  it('compares with the date that is written now', () => expect(answer('מתי הכי כדאי לטוס?', { ...plan, route: { ...plan.route, start: '2027-07-01' } }, '2026-12-26').text).toContain('בתאריך שרשום עכשיו, 1 ביולי 2027'));
  it('says when the written date is already right', () => { const start = bestLeaving(plan.route, '2026-12-26')!.from; expect(answer('מתי הכי כדאי לטוס?', { ...plan, route: { ...plan.route, start } }, '2026-12-26').text).toContain('כבר בתוך הטווח'); });
  it('answers about one place or one country', () => {
    expect(answer('מתי הכי כדאי לנסוע לסאפה?', plan, '2026-12-26').text).toContain('ספטמבר');
    expect(answer('מתי כדאי לטוס לוייטנאם?', plan, '2026-12-26').links[0].to).toBe('/country/vietnam');
  });
  it('never moves the date by itself, and asks for a route when there is none', () => { const before = JSON.stringify(plan); answer('מתי הכי כדאי לטוס?', plan, '2026-12-26'); expect(JSON.stringify(plan)).toBe(before); expect(answer('מתי הכי כדאי לטוס?', emptyState(), '2026-12-26').known).toBe(false); });
});
