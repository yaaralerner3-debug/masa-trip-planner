// Pure helpers for the home screen and the "my trip" log. No network, no UI.
import type { AppState, Plan, Stop, TripItem, ExpenseCat } from '../types';
import { DEST } from '../data';
import { reviewLinks } from '../services/sources';

export const todayISO = () => new Date().toISOString().slice(0, 10);
const dayMs = 864e5;
const diffDays = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / dayMs);

export interface TripStatus {
  phase: 'before' | 'during' | 'after';
  daysTo: number;          // days until departure (before)
  dayN: number;            // 1-based day of the trip (during)
  totalDays: number;
  current: Stop | null;    // where you are today (during) or the first stop (before)
  next: Stop | null;       // the stop after `current`
}

export function tripStatus(plan: Plan | null, startDate: string, today = todayISO()): TripStatus {
  const total = plan?.totalDays ?? 0;
  const stops = plan?.stops ?? [];
  const d = diffDays(startDate, today);
  if (d < 0) return { phase: 'before', daysTo: -d, dayN: 0, totalDays: total, current: stops[0] ?? null, next: stops[1] ?? null };
  const end = stops.length ? stops[stops.length - 1].leave : startDate;
  if (stops.length && today > end) return { phase: 'after', daysTo: 0, dayN: total, totalDays: total, current: null, next: null };
  const i = stops.findIndex((s) => s.arrive <= today && today < s.leave);
  const idx = i >= 0 ? i : Math.max(0, stops.findIndex((s) => s.arrive > today) - 1);
  return { phase: 'during', daysTo: 0, dayN: d + 1, totalDays: total, current: stops[idx] ?? null, next: stops[idx + 1] ?? null };
}

export interface CheckItem { key: string; title: string; cat: 'flight' | 'stay' | 'transport' | 'insurance'; stopId?: string; date?: string; links: { name: string; url: string }[] }

/** What normally has to be booked for this plan: the flight out, a bed in every stop, long transfers, insurance. */
export function bookingChecklist(plan: Plan | null, s: AppState): CheckItem[] {
  if (!plan) return [];
  const out: CheckItem[] = [];
  const first = plan.stops[0] && DEST[plan.stops[0].id];
  if (first) {
    const iata = first.airport ?? '';
    out.push({ key: `flight:home>${first.id}`, title: `טיסה ל${first.he}`, cat: 'flight', stopId: first.id, date: plan.stops[0].arrive, links: [
      { name: 'Google Flights', url: `https://www.google.com/travel/flights?q=${encodeURIComponent(`Flights from ${s.profile.home.iata} to ${iata || first.en} on ${plan.stops[0].arrive}`)}` },
      { name: 'Kayak', url: `https://www.kayak.com/flights/${s.profile.home.iata}-${iata}/${plan.stops[0].arrive}` },
    ] });
  }
  out.push({ key: 'insurance', title: 'ביטוח נסיעות', cat: 'insurance', links: [] });
  for (const st of plan.stops) {
    const d = DEST[st.id]; if (!d) continue;
    const l = reviewLinks(d);
    out.push({ key: `stay:${st.id}`, title: `לינה ב${d.he}`, cat: 'stay', stopId: st.id, date: st.arrive, links: l.lodging });
  }
  for (const leg of plan.legs) {
    if (leg.from === 'home' || leg.to === 'home') continue;
    if (leg.chosen.mode !== 'flight' && leg.chosen.mode !== 'train' && leg.chosen.mode !== 'boat' && leg.chosen.hours < 6) continue;
    const a = DEST[leg.from], b = DEST[leg.to]; if (!a || !b) continue;
    const arrive = plan.stops.find((x) => x.id === leg.to)?.arrive;
    out.push({ key: `leg:${leg.from}>${leg.to}`, title: `${a.he} ← ${b.he}`, cat: 'transport', date: arrive, links: leg.chosen.bookUrl ? [{ name: leg.chosen.operators[0] ?? 'הזמנה', url: leg.chosen.bookUrl }] : [] });
  }
  return out;
}

export const live = (items: TripItem[]) => items.filter((x) => !x.deleted);

export function readiness(check: CheckItem[], items: TripItem[]) {
  const booked = new Set(live(items).filter((x) => x.kind === 'booking' && x.status === 'booked').map((x) => (x as { key: string }).key));
  const done = check.filter((c) => booked.has(c.key)).length;
  const missing = check.filter((c) => !booked.has(c.key));
  return { done, total: check.length, pct: check.length ? Math.round((done / check.length) * 100) : 0, missing, booked };
}

export const EXPENSE_HE: Record<ExpenseCat, string> = { stay: 'לינה', food: 'אוכל', transport: 'תחבורה', activities: 'אטרקציות', shopping: 'קניות', other: 'אחר' };

/** Totals per currency, and who paid how much (expenses are split equally between the people who appear). */
export function expenseSummary(items: TripItem[], people: string[]) {
  const ex = live(items).filter((x): x is Extract<TripItem, { kind: 'expense' }> => x.kind === 'expense');
  const byCur: Record<string, { total: number; byCat: Partial<Record<ExpenseCat, number>>; paid: Record<string, number> }> = {};
  for (const e of ex) {
    const c = (byCur[e.currency] ??= { total: 0, byCat: {}, paid: {} });
    c.total += e.amount; c.byCat[e.cat] = (c.byCat[e.cat] ?? 0) + e.amount; c.paid[e.paidBy] = (c.paid[e.paidBy] ?? 0) + e.amount;
  }
  const who = [...new Set([...people, ...ex.map((e) => e.paidBy)])].filter(Boolean);
  const balances = Object.fromEntries(Object.entries(byCur).map(([cur, c]) => {
    const share = who.length ? c.total / who.length : 0;
    return [cur, who.map((p) => ({ name: p, paid: c.paid[p] ?? 0, balance: Math.round(((c.paid[p] ?? 0) - share) * 100) / 100 }))];
  }));
  return { byCur, balances, people: who, count: ex.length };
}

/** iCalendar file with the plan's stops and the schedule, for Google / Apple calendar. */
export function toICS(plan: Plan | null, items: TripItem[]): string {
  const esc = (t: string) => t.replace(/[\\,;]/g, (m) => '\\' + m).replace(/\n/g, '\\n');
  const d8 = (iso: string) => iso.replace(/-/g, '');
  const ev: string[] = [];
  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  for (const st of plan?.stops ?? []) {
    const d = DEST[st.id]; if (!d) continue;
    ev.push(['BEGIN:VEVENT', `UID:stop-${st.id}-${st.arrive}@masa`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${d8(st.arrive)}`, `DTEND;VALUE=DATE:${d8(st.leave)}`, `SUMMARY:${esc('📍 ' + d.he)}`, 'END:VEVENT'].join('\r\n'));
  }
  for (const x of live(items)) {
    if (x.kind !== 'event') continue;
    const start = x.time ? `DTSTART:${d8(x.date)}T${x.time.replace(':', '')}00` : `DTSTART;VALUE=DATE:${d8(x.date)}`;
    ev.push(['BEGIN:VEVENT', `UID:${x.id}@masa`, `DTSTAMP:${stamp}`, start, `SUMMARY:${esc(x.title)}`, ...(x.place ? [`LOCATION:${esc(x.place)}`] : []), 'END:VEVENT'].join('\r\n'));
  }
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//masa//trip//HE', 'CALSCALE:GREGORIAN', ...ev, 'END:VCALENDAR'].join('\r\n');
}

/** Distance in km (for "where is everyone"). */
export function km(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371, r = Math.PI / 180;
  const x = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}
