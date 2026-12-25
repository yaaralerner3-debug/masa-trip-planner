/** Days are plain YYYY-MM-DD text, so a flight across time zones never shifts them. */
export const DAY = 86400000;
export const MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
export const WEEKDAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];

export const toUtc = (d: string) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
export const fromUtc = (t: number) => new Date(t).toISOString().slice(0, 10);
export const addDays = (d: string, n: number) => fromUtc(toUtc(d) + n * DAY);
export const daysBetween = (a: string, b: string) => Math.round((toUtc(b) - toUtc(a)) / DAY);
export const isDate = (d: unknown): d is string => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && !Number.isNaN(toUtc(d)) && fromUtc(toUtc(d)) === d;
/** The date on the phone's own clock. */
export const today = (now = new Date()) => `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
export const month = (d: string) => +d.slice(5, 7);
export const shortDate = (d: string) => `${+d.slice(8)} ב${MONTHS[month(d) - 1]}`;
export const fullDate = (d: string) => `${shortDate(d)} ${d.slice(0, 4)}`;
export const weekday = (d: string) => WEEKDAYS[new Date(toUtc(d)).getUTCDay()];
export const countDays = (n: number) => (n === 1 ? 'יום אחד' : n === 2 ? 'יומיים' : `${n} ימים`);
export const countPlaces = (n: number) => (n === 1 ? 'מקום אחד' : `${n} מקומות`);
export function span(from: string, to: string) {
  if (from === to) return shortDate(from);
  return from.slice(0, 7) === to.slice(0, 7) ? `${+from.slice(8)} עד ${shortDate(to)}` : `${shortDate(from)} עד ${shortDate(to)}`;
}
