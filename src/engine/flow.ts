import type { AppState, Destination, LegOption } from '../types';
import { DEST, childrenOf } from '../data';
import { destPoint, homePoint, legOptions, pickOption, VOT, MODE_HE } from './transport';
import { selectedActs, stayDays } from './optimizer';
import { seasonFitInWindow } from './discover';
import { haversine, hours, money, monthsList } from './geo';

/**
 * "Does my route in this country flow?" — a quick, self-contained check for the places
 * the user marked in ONE country: best order, stay days, transfers, and concrete tips
 * (cheaper / faster alternatives, a place that costs too much travel, places on the way).
 */

export interface FlowLeg { from: string; to: string; opt: LegOption; alts: LegOption[] }
export interface FlowStop { id: string; days: number; why: string; cost: number; dayTrips: string[]; season: 'best' | 'ok' | 'bad' }
export type TipKind = 'cheaper' | 'faster' | 'drop' | 'add' | 'days' | 'season' | 'maybe';
export interface Tip { kind: TipKind; text: string; id?: string; act?: 'like' | 'maybe'; delta?: string }

export interface FlowCheck {
  country: string;
  stops: FlowStop[];
  legs: FlowLeg[];
  days: number; transitHours: number; transitCost: number; stayCost: number;
  verdict: 'smooth' | 'ok' | 'bumpy';
  verdictText: string;
  why: string[];
  tips: Tip[];
}

const CI = { budget: 0, mid: 1, comfort: 2 } as const;

/** Day-trip attractions are folded into the town you sleep in. */
function sleepAt(d: Destination): Destination { return d.base && DEST[d.base] ? DEST[d.base] : d; }

export function flowCheck(s: AppState, country: string): FlowCheck | null {
  const p = s.profile;
  const vot = VOT[p.comfort];
  const picked = childrenOf(country).filter((d) => s.choices[d.id] === 'like' || s.choices[d.id] === 'must');
  // Group into sleeping places.
  const groups = new Map<string, { d: Destination; trips: string[] }>();
  for (const d of picked) {
    const b = sleepAt(d);
    const g = groups.get(b.id) ?? { d: b, trips: [] };
    if (b.id !== d.id) g.trips.push(d.id);
    groups.set(b.id, g);
  }
  const nodes = [...groups.values()];
  if (nodes.length === 0) return null;

  // Pairwise legs (cached).
  const cache = new Map<string, LegOption[]>();
  const opts = (a: string, b: string) => {
    const k = a + '>' + b;
    if (!cache.has(k)) cache.set(k, legOptions(destPoint(DEST[a]), destPoint(DEST[b]), p.comfort));
    return cache.get(k)!;
  };
  const best = (a: string, b: string) => { const o = opts(a, b); return o.length ? pickOption(o, vot) : null; };
  const w = (a: string, b: string) => { const o = best(a, b); return o ? o.price + o.hours * vot : 1e6; };

  // Order: open path. Start at a place with an airport closest to home when possible.
  const ids = nodes.map((n) => n.d.id);
  const home = homePoint(p);
  const starts = ids.filter((id) => DEST[id].airport);
  const startPool = starts.length ? starts : ids;
  const pathCost = (o: string[]) => o.slice(1).reduce((a, id, i) => a + w(o[i], id), 0);
  let order: string[] = ids;
  if (ids.length <= 7) {
    let bestC = Infinity;
    const perm = (rest: string[], acc: string[]) => {
      if (!rest.length) {
        const c = pathCost(acc) + haversine(home.lat, home.lng, DEST[acc[0]].lat, DEST[acc[0]].lng) * 0.002;
        if (c < bestC) { bestC = c; order = acc; }
        return;
      }
      for (const x of rest) {
        if (!acc.length && !startPool.includes(x)) continue;
        perm(rest.filter((y) => y !== x), [...acc, x]);
      }
    };
    perm(ids, []);
  } else {
    // Nearest neighbour from the best start, then 2-opt.
    const start = [...startPool].sort((a, b) => haversine(home.lat, home.lng, DEST[a].lat, DEST[a].lng) - haversine(home.lat, home.lng, DEST[b].lat, DEST[b].lng))[0];
    order = [start];
    const left = new Set(ids.filter((x) => x !== start));
    while (left.size) {
      const cur = order[order.length - 1];
      const nx = [...left].sort((a, b) => w(cur, a) - w(cur, b))[0];
      order.push(nx); left.delete(nx);
    }
    for (let improved = true, guard = 0; improved && guard < 50; guard++) {
      improved = false;
      for (let i = 1; i < order.length - 1; i++) for (let j = i + 1; j < order.length; j++) {
        const cand = [...order.slice(0, i), ...order.slice(i, j + 1).reverse(), ...order.slice(j + 1)];
        if (pathCost(cand) + 1e-6 < pathCost(order)) { order = cand; improved = true; }
      }
    }
  }

  const stops: FlowStop[] = order.map((id) => {
    const g = groups.get(id)!;
    const sd = stayDays(g.d, selectedActs(g.d, s), p);
    const extra = g.trips.reduce((a, t) => a + Math.max(0.5, Math.min(1, DEST[t].stay.min)), 0);
    const days = Math.round(sd.days + extra);
    return {
      id, days, dayTrips: g.trips, season: seasonFitInWindow(g.d, s),
      why: g.d.stay.why + (g.trips.length ? ` כולל טיול יום ל${g.trips.map((t) => DEST[t].he).join(', ')}.` : ''),
      cost: g.d.cost[CI[p.comfort]] * days,
    };
  });
  const legs: FlowLeg[] = [];
  for (let i = 1; i < order.length; i++) {
    const o = opts(order[i - 1], order[i]);
    const ch = best(order[i - 1], order[i]);
    if (ch) legs.push({ from: order[i - 1], to: order[i], opt: ch, alts: o.filter((x) => x !== ch) });
  }
  const days = stops.reduce((a, x) => a + x.days, 0);
  const transitHours = legs.reduce((a, l) => a + l.opt.hours, 0);
  const transitCost = legs.reduce((a, l) => a + l.opt.price, 0);
  const stayCost = stops.reduce((a, x) => a + x.cost, 0);

  // ---- verdict
  const why: string[] = [];
  const perDay = days ? transitHours / days : 0;
  const maxLeg = legs.reduce((m, l) => (l.opt.hours > m.opt.hours ? l : m), legs[0]);
  const longLegs = legs.filter((l) => l.opt.hours >= 10).length;
  let score = 0;
  if (perDay <= 1.2) why.push(`בממוצע ${hours(perDay)} נסיעה ליום טיול. נוח מאוד.`);
  else if (perDay <= 2.5) { score += 1; why.push(`בממוצע ${hours(perDay)} נסיעה ליום טיול. סביר.`); }
  else { score += 2; why.push(`בממוצע ${hours(perDay)} נסיעה ליום טיול. הרבה זמן על הכביש.`); }
  if (maxLeg && maxLeg.opt.hours >= 18) { score += 2; why.push(`המעבר הכי ארוך: ${DEST[maxLeg.from].he} → ${DEST[maxLeg.to].he}, ${hours(maxLeg.opt.hours)}.`); }
  else if (longLegs) { score += longLegs >= 3 ? 1 : 0; why.push(`${longLegs} ${longLegs === 1 ? 'נסיעת לילה ארוכה' : 'נסיעות לילה ארוכות'} (10+ שעות).`); }
  const bad = stops.filter((x) => x.season === 'bad');
  if (bad.length) { score += 1; why.push(`${bad.map((x) => DEST[x.id].he).join(', ')} לא בעונה בתאריכים שלך.`); }
  const verdict = score <= 1 ? 'smooth' : score <= 2 ? 'ok' : 'bumpy';
  const verdictText = { smooth: 'המסלול זורם 🌼', ok: 'זורם, עם כמה מעברים ארוכים', bumpy: 'קצת קופצני, יש מה לשפר' }[verdict];

  // ---- tips
  const tips: Tip[] = [];
  for (const l of legs) {
    const cheaper = l.alts.filter((a) => a.price <= l.opt.price * 0.65 && a.hours <= l.opt.hours * 2.6 + 2).sort((a, b) => a.price - b.price)[0];
    if (cheaper) tips.push({ kind: 'cheaper', text: `${DEST[l.from].he} → ${DEST[l.to].he}: ${MODE_HE[cheaper.mode]} במקום ${MODE_HE[l.opt.mode]}`, delta: `חוסך ${money(l.opt.price - cheaper.price)} · +${hours(cheaper.hours - l.opt.hours)}` });
    const faster = l.alts.filter((a) => l.opt.hours >= 8 && a.hours <= l.opt.hours / 2).sort((a, b) => a.hours - b.hours)[0];
    if (faster) tips.push({ kind: 'faster', text: `${DEST[l.from].he} → ${DEST[l.to].he}: ${MODE_HE[faster.mode]} במקום ${MODE_HE[l.opt.mode]}`, delta: `חוסך ${hours(l.opt.hours - faster.hours)} · ${faster.price >= l.opt.price ? '+' : '−'}${money(Math.abs(faster.price - l.opt.price))}` });
  }
  // A stop that forces a big detour.
  if (order.length >= 3) {
    for (let i = 0; i < order.length; i++) {
      const id = order[i];
      if (picked.some((d) => sleepAt(d).id === id && s.choices[d.id] === 'must')) continue;
      const without = order.filter((x) => x !== id);
      const hrs = (o: string[]) => o.slice(1).reduce((a, x, k) => a + (best(o[k], x)?.hours ?? 0), 0);
      const saved = hrs(order) - hrs(without);
      if (saved >= 10 && saved >= transitHours * 0.35) {
        const st = stops.find((x) => x.id === id)!;
        tips.push({ kind: 'drop', id, act: 'maybe', text: `${DEST[id].he} מאריך את הנסיעות בהרבה`, delta: `בלעדיו: −${hours(saved)} נסיעה, −${st.days} ימים` });
      }
    }
  }
  // Places on the way (not rated yet) and the cost of "maybe" places.
  const taken = new Set(order);
  const insertCost = (id: string) => {
    let bestH = Infinity;
    for (let i = 0; i <= order.length; i++) {
      const a = order[i - 1], b = order[i];
      const h = (a ? best(a, id)?.hours ?? 99 : 0) + (b ? best(id, b)?.hours ?? 99 : 0) - (a && b ? best(a, b)?.hours ?? 0 : 0);
      if (h < bestH) bestH = h;
    }
    return bestH;
  };
  const pool = childrenOf(country).filter((d) => !d.base && !taken.has(d.id));
  const onWay = pool.filter((d) => !s.choices[d.id])
    .map((d) => ({ d, h: insertCost(d.id), fit: d.interests.filter((x) => p.interests.includes(x)).length + (seasonFitInWindow(d, s) === 'best' ? 1 : 0) }))
    .filter((x) => x.h <= 4 && x.fit >= 1)
    .sort((a, b) => b.fit - a.fit || a.h - b.h).slice(0, 2);
  for (const x of onWay) tips.push({ kind: 'add', id: x.d.id, act: 'like', text: `על הדרך: ${x.d.he}`, delta: `${x.h < 0.75 ? 'כמעט בלי תוספת נסיעה' : `+${hours(x.h)} נסיעה`} · ${x.d.stay.ideal} ימים` });
  for (const d of pool.filter((d) => s.choices[d.id] === 'maybe')) {
    const h = insertCost(d.id);
    tips.push({ kind: 'maybe', id: d.id, act: 'like', text: `להוסיף את ${d.he}?`, delta: `${h < 0.75 ? 'כמעט בלי תוספת נסיעה' : `+${hours(h)} נסיעה`} · +${d.stay.ideal} ימים · ~${money(d.cost[CI[p.comfort]] * d.stay.ideal)}` });
  }
  if (days > p.tripDays) tips.push({ kind: 'days', text: `כאן לבד ${days} ימים, יותר מכל הטיול (${p.tripDays}).`, delta: 'כדאי לוותר על יעד או לבחור קצב מהיר' });
  for (const b of bad) tips.push({ kind: 'season', id: b.id, text: `${DEST[b.id].he} לא בעונה בתאריכים שלך`, delta: `עונה טובה: ${monthsList(DEST[b.id].best)}` });

  return { country, stops, legs, days, transitHours, transitCost, stayCost, verdict, verdictText, why, tips };
}
