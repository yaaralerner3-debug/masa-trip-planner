import { describe, expect, it } from 'vitest';
import { emptyState } from '../state/model';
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
