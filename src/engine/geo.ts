export function haversine(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const R = 6371;
  const toR = (d: number) => (d * Math.PI) / 180;
  const dLat = toR(bLat - aLat);
  const dLng = toR(bLng - aLng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toR(aLat)) * Math.cos(toR(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

// ---- dates (all local, date-only, no timezone drift) ----
export function parseDate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}
export function fmtDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
export function addDays(s: string, n: number): string {
  const d = parseDate(s);
  d.setDate(d.getDate() + Math.round(n));
  return fmtDate(d);
}
export function diffDays(a: string, b: string): number {
  return Math.round((parseDate(b).getTime() - parseDate(a).getTime()) / 86400000);
}
export function todayStr(): string { return fmtDate(new Date()); }

const HE_MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
export const monthName = (m: number) => HE_MONTHS[(m - 1 + 12) % 12];
export function heDate(s: string): string {
  const d = parseDate(s);
  return `${d.getDate()} ב${HE_MONTHS[d.getMonth()]}`;
}
export function monthsList(ms: number[]): string {
  if (!ms.length) return '—';
  const sorted = [...ms].sort((a, b) => a - b);
  // compress into ranges, wrapping around the year
  const set = new Set(sorted);
  const ranges: [number, number][] = [];
  let start = sorted.find((m) => !set.has(m === 1 ? 12 : m - 1)) ?? sorted[0];
  if (sorted.length === 12) return 'כל השנה';
  let seen = 0;
  while (seen < sorted.length) {
    let end = start;
    seen++;
    while (set.has(end === 12 ? 1 : end + 1) && seen < sorted.length) { end = end === 12 ? 1 : end + 1; seen++; }
    ranges.push([start, end]);
    const next = sorted.find((m) => !ranges.some(([s, e]) => inRange(m, s, e)));
    if (next === undefined) break;
    start = next;
  }
  return ranges.map(([s, e]) => (s === e ? monthName(s) : `${monthName(s)}–${monthName(e)}`)).join(', ');
}
function inRange(m: number, s: number, e: number) { return s <= e ? m >= s && m <= e : m >= s || m <= e; }

export const money = (n: number) => '$' + Math.round(n).toLocaleString('en-US');
export const hours = (h: number) => (h < 1 ? `${Math.round(h * 60)} דק׳` : `${Math.round(h * 10) / 10} שע׳`);
