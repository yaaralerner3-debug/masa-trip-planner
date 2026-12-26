import { describe, expect, it } from 'vitest';
import { ago, bestWindow, forecastUrl, readForecast, readSaved, roughDays, sky, warnings, type DayWeather } from './weather';

const d = (x: Partial<DayWeather> = {}): DayWeather => ({ date: '2027-02-01', code: 1, max: 20, min: 8, rain: 0, chance: 5, gusts: 20, ...x });
const raw = { daily: { time: ['2027-02-01', '2027-02-02'], weather_code: [95, 0], temperature_2m_max: [18.2, 20], temperature_2m_min: [7, 6], precipitation_sum: [31, 0], precipitation_probability_max: [90, null], wind_gusts_10m_max: [70, 12] } };

describe('weather', () => {
  it('sends only the place', () => expect(forecastUrl([28.2, 83.9])).toMatch(/^https:\/\/api\.open-meteo\.com\/v1\/forecast\?latitude=28\.2&longitude=83\.9&daily=/));
  it('reads a forecast', () => { const f = readForecast(raw, 5)!; expect(f.days).toHaveLength(2); expect(f.days[1]).toMatchObject({ code: 0, chance: null }); });
  it('drops a day with a missing number, and an answer that is an error', () => {
    expect(readForecast({ daily: { ...raw.daily, wind_gusts_10m_max: [70] } }, 5)!.days).toHaveLength(1);
    for (const x of [null, {}, { error: true, reason: 'limit' }, { daily: { time: [] } }, 'x']) expect(readForecast(x, 5)).toBeNull();
    for (const x of [null, '', '{', '{"at":1}', '{"at":1,"days":[]}']) expect(readSaved(x)).toBeNull();
  });
  it('warns about what matters on a trail', () => {
    expect(warnings(readForecast(raw, 5)!.days[0])).toEqual(['סופת רעמים', 'גשם חזק', 'רוח חזקה']);
    expect(warnings(d())).toEqual([]); expect(warnings(d({ code: 75, rain: 30, min: -12 }))).toEqual(['שלג', 'קור קיצוני']); expect(warnings(d({ max: 40 }))).toEqual(['חום כבד']);
    expect([0, 2, 45, 53, 63, 75, 81, 86, 96].map(sky)).toEqual(['בהיר', 'מעונן חלקית', 'ערפל', 'טפטוף', 'גשם', 'שלג', 'ממטרים', 'ממטרי שלג', 'סופת רעמים']);
  });
  it('finds the longest quiet stretch, from today on', () => {
    const days = [d(), d({ date: '2027-02-02' }), d({ date: '2027-02-03', code: 95 }), d({ date: '2027-02-04' }), d({ date: '2027-02-05' }), d({ date: '2027-02-06' })];
    expect(bestWindow({ at: 0, days }, '2027-02-01')).toEqual({ from: '2027-02-04', to: '2027-02-06', days: 3 });
    expect(bestWindow({ at: 0, days: days.slice(0, 3) }, '2027-02-02')).toBeNull();
    expect(roughDays({ at: 0, days }, '2027-02-04')).toEqual([]);
  });
  it('says how old it is', () => expect([0, 1, 2, 5, 30, 72].map((h) => ago(0, h * 3600000))).toEqual(['עודכן עכשיו', 'עודכן לפני שעה', 'עודכן לפני שעתיים', 'עודכן לפני 5 שעות', 'עודכן אתמול', 'עודכן לפני 3 ימים']));
});
