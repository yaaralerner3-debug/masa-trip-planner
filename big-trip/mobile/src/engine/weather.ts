import type { LatLon } from './catalog';

export type DayWeather = { date: string; code: number; max: number; min: number; rain: number; chance: number | null; gusts: number };
export type Forecast = { at: number; days: DayWeather[] };
/** Kept this long before asking again. */
export const FRESH = 3 * 3600000;

/** Only the place's own coordinates from the catalogue are sent, never where the phone is. */
export const forecastUrl = ([lat, lon]: LatLon) => `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_gusts_10m_max&timezone=auto&forecast_days=7`;

/** Reads the answer without trusting it. A day with a missing number is dropped rather than guessed. */
export function readForecast(x: unknown, at: number): Forecast | null {
  const d = (x as { daily?: Record<string, unknown> } | null)?.daily;
  if (!d || !Array.isArray(d.time)) return null;
  const n = (k: string, i: number) => { const v = Array.isArray(d[k]) ? (d[k] as unknown[])[i] : null; return typeof v === 'number' && Number.isFinite(v) ? v : null; };
  const days = d.time.flatMap((date, i): DayWeather[] => {
    const code = n('weather_code', i), max = n('temperature_2m_max', i), min = n('temperature_2m_min', i), rain = n('precipitation_sum', i), gusts = n('wind_gusts_10m_max', i);
    return typeof date !== 'string' || code === null || max === null || min === null || rain === null || gusts === null ? [] : [{ date, code, max, min, rain, gusts, chance: n('precipitation_probability_max', i) }];
  });
  return days.length ? { at, days } : null;
}
export function readSaved(raw: string | null): Forecast | null {
  try { const x = JSON.parse(raw ?? 'null') as Forecast | null; return x && typeof x.at === 'number' && Array.isArray(x.days) && x.days.length ? x : null; } catch { return null; }
}
/** World Meteorological Organization weather codes. */
export function sky(code: number): string {
  if (code === 0) return 'בהיר';
  if (code <= 3) return 'מעונן חלקית';
  if (code <= 48) return 'ערפל';
  if (code <= 57) return 'טפטוף';
  if (code <= 67) return 'גשם';
  if (code <= 77) return 'שלג';
  if (code <= 82) return 'ממטרים';
  if (code <= 86) return 'ממטרי שלג';
  return 'סופת רעמים';
}
/** What matters for someone walking outside. The limits are our own rule of thumb, not an official warning. */
export function warnings(d: DayWeather): string[] {
  const snow = (d.code >= 71 && d.code <= 77) || d.code === 85 || d.code === 86;
  return [d.code >= 95 ? 'סופת רעמים' : '', d.rain >= 20 && !snow ? 'גשם חזק' : '', snow ? 'שלג' : '', d.gusts >= 60 ? 'רוח חזקה' : '', d.min <= -10 ? 'קור קיצוני' : '', d.max >= 36 ? 'חום כבד' : ''].filter(Boolean);
}
export const roughDays = (f: Forecast, now: string) => f.days.filter((d) => d.date >= now && warnings(d).length);
/** A day or more of dry, calm weather in a row, the longest first. For choosing when to start a trek. */
export function bestWindow(f: Forecast, now: string): { from: string; to: string; days: number } | null {
  let best: DayWeather[] = [], run: DayWeather[] = [];
  for (const d of f.days.filter((x) => x.date >= now)) { run = d.rain < 5 && !warnings(d).length ? [...run, d] : []; if (run.length > best.length) best = run; }
  return best.length > 1 ? { from: best[0].date, to: best[best.length - 1].date, days: best.length } : null;
}
export function ago(at: number, now: number): string {
  const h = Math.floor((now - at) / 3600000);
  return h < 1 ? 'עודכן עכשיו' : h === 1 ? 'עודכן לפני שעה' : h === 2 ? 'עודכן לפני שעתיים' : h < 24 ? `עודכן לפני ${h} שעות` : h < 48 ? 'עודכן אתמול' : `עודכן לפני ${Math.floor(h / 24)} ימים`;
}
