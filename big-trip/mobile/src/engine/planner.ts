import type { SavedSpot } from '../state/model';
import { countries, country, FAR_REGIONS, place, places, type Country, type Place } from './catalog';
import { countDays, DAY, toUtc } from './dates';
import { distance } from './geo';
import { BEEN, match, NO, seasonIn, sightsFor, type Traveller } from './match';
import { isKnown, one } from './quiz';
import { schedule, type Route, type Season, type Stop } from './route';
import { middle, pick, ways, type Taste } from './ways';

/**
 * The route builder. Plain rules, no guessing: dates, locks, seasons, distances and days are all counted here.
 * Yaruli may suggest later, this decides what is allowed.
 */
type Style = {
  title: string; text: string;
  /** How much the match, the seasons, the distances and the prices count. */
  fit: number; season: number; near: number; cheap: number;
  /** Longer stays, and a stronger pull to places close by. */
  longer?: number; close?: number; social?: boolean; tags?: string[];
};
export const STYLES = {
  fit: { title: 'הכי מתאים לך', text: 'קודם כול מה שסימנת בהיכרות', fit: 1.7, season: 0.8, near: 0.8, cheap: 0 },
  balance: { title: 'מאוזן', text: 'קצת מהכול, בלי להקצין', fit: 1, season: 1.2, near: 1, cheap: 0.3 },
  season: { title: 'מזג האוויר הכי טוב', text: 'סדר המדינות הולך אחרי העונות', fit: 1, season: 3.2, near: 0.4, cheap: 0 },
  moves: { title: 'הכי מעט מעברים', text: 'פחות מקומות, יותר זמן בכל אחד', fit: 0.9, season: 0.5, near: 2.6, cheap: 0, longer: 0.55, close: 2.4 },
  cheap: { title: 'חסכוני', text: 'יותר ימים במדינות שזול בהן', fit: 0.8, season: 1.1, near: 1, cheap: 1 },
  nature: { title: 'טבע ואקסטרים', text: 'הרים, ים, חיות והרפתקאות', fit: 0.8, season: 1, near: 0.8, cheap: 0, tags: ['nature', 'trekking', 'adventure', 'wildlife', 'diving', 'surf', 'motorbike'] },
  social: { title: 'חברתי', text: 'מקומות שקל להכיר בהם אנשים', fit: 0.8, season: 0.7, near: 0.8, cheap: 0, social: true, tags: ['party', 'food'] },
} satisfies Record<string, Style>;
export type StyleId = keyof typeof STYLES;

export type Fixed = { id: string; country: string; days: number; from: number; why: string; locked: boolean };
export type Wish = { days: number; must: string[]; more: boolean };
export type Ask = Wish & {
  person: Traveller & { saved?: SavedSpot[] };
  /** The first day in UTC time, or null when nobody knows yet. */
  first: number | null; fixed: Fixed[]; level: 0 | 1 | 2; farRegions?: boolean;
};
export type PlanStop = { id: string; country: string; days: number; from: number; fixed?: string; locked?: boolean; why: string[]; season: Season; see: string[] };
export type Plan = {
  style: StyleId; ok: boolean; stops: PlanStop[]; countries: string[]; daysIn: Record<string, number>; days: number; km: number;
  /** Share of the days in the best season, 0 to 1. Null without a date. */
  good: number | null; badDays: number;
  /** Dollars for one person, without flights: an estimate from the daily average of each country. */
  usd: number; warnings: string[]; first: number | null; leave?: number;
  /** Hours between the places, door to door, and how many of the rides have no known time. */
  road: { hours: number; unknown: number };
};

/** Where a flight from far away really lands, by country. A trip starts in one of these. */
export const ARRIVE: Record<string, string[]> = {
  singapore: ['singapore-city'], 'timor-leste': ['dili'], bhutan: ['paro'], maldives: ['maafushi'], fiji: ['nadi'],
  thailand: ['bangkok'], laos: ['vientiane', 'luang-prabang'], vietnam: ['hanoi', 'ho-chi-minh-city', 'da-nang'], cambodia: ['phnom-penh', 'siem-reap'],
  indonesia: ['ubud', 'canggu', 'yogyakarta'], malaysia: ['kuala-lumpur'], nepal: ['kathmandu'], 'sri-lanka': ['negombo-colombo'],
  japan: ['tokyo', 'osaka'], 'south-korea': ['seoul'], taiwan: ['taipei'], china: ['beijing', 'shanghai'], mongolia: ['ulaanbaatar'],
  kyrgyzstan: ['bishkek'], uzbekistan: ['tashkent'], kazakhstan: ['almaty'], tajikistan: ['dushanbe'], australia: ['sydney', 'melbourne'], 'new-zealand': ['auckland'],
};
/** A ride longer than this is only worth it for a stay of a few days. */
const LONG_RIDE = 6, WORTH_IT = 4;
/** A short trip has room for only a few places. */
const SHORT_TRIP = 21, DAYS_EACH = 4.5;
/** The ride the app recommends, in hours. Null when nobody knows. */
export function legHours(a: string, b: string, taste: Taste = {}): number | null {
  const w = pick(ways(place(a)!, place(b)!, taste));
  return w?.time ? middle(w.time) / 60 : null;
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const monthAt = (first: number | null, day: number) => (first === null ? null : new Date(first + Math.floor(day) * DAY).getUTCMonth() + 1);
const seasonValue = (x: { best: number[]; ok: number[] }, m: number | null) => { const s = seasonIn(x, m); return s === null ? 0 : s === 'good' ? 1 : s === 'ok' ? 0.3 : -1; };
/** The same "random" every time, so the same wishes always give the same route. */
const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

const far = new Map<string, number>();
const kept = (key: string, count: () => number) => { let v = far.get(key); if (v === undefined) far.set(key, (v = count())); return v; };
/** For choosing only, never shown: the hours of a ride, guessed from the distance when nobody wrote them down.
    Roads wind, and a bus does about 45 km an hour. Very far is a flight, a day all the same. */
export function likelyHours(a: string, b: string, taste: Taste = {}): number {
  const known = legHours(a, b, taste), far = km(a, b);
  return known ?? (far > 600 ? 7 : (far * 1.35) / 45);
}
const km = (a: string, b: string) => kept(a < b ? `${a}~${b}` : `${b}~${a}`, () => distance(place(a)!.at, place(b)!.at));
const kmLand = (a: string, b: string) => (a === b ? 0 : kept(a < b ? `@${a}~${b}` : `@${b}~${a}`, () => distance(country(a)!.info!.at, country(b)!.info!.at)));

/** How much guides and travellers push for a place, 0 to 1.8: the share of guides that name it, and what people wrote about it. */
export const recommended = (x: Place) => (x.famous ? (1.5 * x.famous[0]) / x.famous[1] : 0) + Math.min(0.3, x.voices.length * 0.1);

/** Entry is a problem with an Israeli passport: such a country is never added on its own, only when asked for, and then it is said out loud. */
export const entryProblem = (c: Country) => !!c.noEntry || /אין יחסים דיפלומטיים|לאסור כניסה/.test(c.info?.visa ?? '');
/** Our own safety note says 2 out of 5 or less: same rule. */
export const riskyNow = (c: Country) => (c.info?.safety.score ?? 5) <= 2;
/** What to know about the countries of a route, by the days in each. */
export function landWarnings(daysIn: Record<string, number>): string[] {
  const lands = Object.keys(daysIn).map((id) => country(id)!), long = lands.filter((c) => daysIn[c.id] > 30);
  return [
    ...lands.filter(entryProblem).map((c) => `${c.name}: בעיה בכניסה עם דרכון ישראלי.`),
    ...lands.filter(riskyNow).map((c) => `${c.name}: ${c.info!.safety.note}`),
    ...(long.length ? [`יותר מחודש: ${long.map((c) => `${c.name} (${countDays(daysIn[c.id])})`).join(', ')}. לבדוק שהוויזה מספיקה.`] : []),
  ];
}
export const canPlan = (id: string) => !!country(id)?.info && places.some((p) => p.country === id);

/** What must not move: locked stops, and days that already passed or are happening now. */
export function fixedStops(r: Route, day: string): Fixed[] {
  const now = r.start ? Math.round((toUtc(day) - toUtc(r.start)) / DAY) : null;
  return schedule(r).flatMap((s) => {
    const why = now !== null && now >= s.firstDay ? 'כבר קרה או קורה עכשיו' : s.locked ? 'נעול' : '';
    return why ? [{ id: s.id, country: place(s.id)!.country, days: s.days, from: s.firstDay, why, locked: !!s.locked }] : [];
  });
}

/** Shortest order through a list, entering from one place and leaving toward another. */
export function chain(list: Stop[], from: string | null, to: string | null): Stop[] {
  if (list.length < 2) return list;
  const land = place(list[0].id)!.country, jump = (q: string | null) => !!q && place(q)!.country !== land && kmLand(place(q)!.country, land) > 700;
  if (jump(from)) from = null;
  if (jump(to)) to = null;
  /** Arriving from far away is easier where there is an international airport. */
  const door = (id: string) => (ARRIVE[land]?.includes(id) ? 0 : 220);
  const gates = from ? [] : list.filter((x) => ARRIVE[land]?.includes(x.id));
  const size = (o: Stop[]) => {
    let s = from ? km(from, o[0].id) : door(o[0].id);
    for (let i = 1; i < o.length; i++) s += km(o[i - 1].id, o[i].id);
    const end = o[o.length - 1].id;
    return s + (to ? km(end, to) : door(end));
  };
  let best = list, bestSize = Infinity;
  for (const first of from ? [list.reduce((a, b) => (km(from!, a.id) <= km(from!, b.id) ? a : b))] : gates.length ? gates : list) {
    const left = list.filter((x) => x !== first);
    let o = [first];
    while (left.length) { const e = o[o.length - 1].id; left.sort((a, b) => km(e, a.id) - km(e, b.id)); o.push(left.shift()!); }
    for (let again = true; again; ) {
      again = false;
      for (let i = from || gates.length ? 1 : 0; i < o.length - 1; i++) for (let j = i + 1; j < o.length; j++) {
        const n = [...o.slice(0, i), ...o.slice(i, j + 1).reverse(), ...o.slice(j + 1)];
        if (size(n) < size(o) - 1) { o = n; again = true; }
      }
    }
    const s = size(o);
    if (s < bestSize) { bestSize = s; best = o; }
  }
  return best;
}

type Gap = { from: number; days: number; before: Fixed | null; after: Fixed | null };

export function buildPlan(a: Ask, id: StyleId): Plan {
  const style: Style = STYLES[id], p = a.person, pace = (one(p, 'pace') ?? 1) as 0 | 1 | 2, fixed = a.fixed, fixedIds = new Set(fixed.map((f) => f.id));
  const total = Math.max(a.days, ...fixed.map((f) => f.from + f.days)), when = (d: number) => monthAt(a.first, d);

  // 1. How much each place is worth to this person, before seasons.
  const value = new Map<string, number>(), why = new Map<string, string[]>(), tripMonth = when(0);
  for (const x of places) {
    if ((p.marks[x.id] === NO || p.marks[x.id] === BEEN) && !fixedIds.has(x.id)) continue;
    const m = match(x, p, tripMonth), saved = p.saved?.filter((s) => s.place === x.id).length ?? 0;
    let v = m.base * style.fit + Math.min(2, x.sights.filter((s) => s.must).length * 0.3) + Math.min(1.6, Math.sqrt(saved) * 0.5) + (p.marks[x.id] === 0 ? 6 : p.marks[x.id] === 1 ? 2 : 0) + recommended(x);
    if (style.tags) v += 1.3 * Math.min(3, x.tags.filter((t) => style.tags!.includes(t)).length);
    if (style.social) v += (x.social - 3) * 1.2;
    value.set(x.id, v);
    why.set(x.id, [...m.why.slice(0, 2), ...(saved ? [`${saved} שמורים`] : []), ...(x.famous && recommended(x) >= 0.9 ? [`מוזכר ב־${x.famous[0]} מתוך ${x.famous[1]} מדריכים`] : [])]);
  }
  const placesIn = new Map<string, Place[]>();
  for (const x of places) if (value.has(x.id)) placesIn.set(x.country, [...(placesIn.get(x.country) ?? []), x]);

  // 2. How much each country is worth, how many days it can hold and how many it needs.
  const all = countries.map((c) => c.id).filter(canPlan), room = new Map<string, number>(), worth = new Map<string, number>(), need = new Map<string, number>();
  const cost = (c: string) => costOf(c, a.level);
  for (const c of all) {
    const l = placesIn.get(c) ?? [], top = l.map((x) => value.get(x.id)!).sort((x, y) => y - x).slice(0, 6);
    room.set(c, l.reduce((n, x) => n + x.days[2], 0));
    worth.set(c, top.reduce((n, v) => n + v, 0) / 6 - (style.cheap * cost(c)) / 22);
  }
  const low = Math.min(...worth.values()), high = Math.max(...worth.values()), part = (c: string) => (worth.get(c)! - low) / (high - low || 1);
  for (const c of all) {
    const ideal = country(c)!.info!.stay.ideal * [1.25, 1, 0.8][pace] * (0.75 + 0.5 * part(c)) * (style.cheap ? clamp(48 / cost(c), 0.45, 1.3) ** style.cheap : 1);
    need.set(c, Math.min(room.get(c)!, ideal, a.more && total >= 40 ? Math.max(14, total * 0.45) : 1e3));
  }

  // 3. Which countries: what was asked, and then what fits, until the days are full.
  const fixedLands = [...new Set(fixed.map((f) => f.country))], dropped: string[] = [], unknown = a.must.filter((c) => !all.includes(c) || (!room.get(c) && !fixedLands.includes(c)));
  let chosen = [...new Set([...fixedLands, ...a.must])].filter((c) => all.includes(c) && (room.get(c) || fixedLands.includes(c)));
  while (chosen.length > 1 && total / chosen.length < 4) {
    const w = chosen.filter((c) => !fixedLands.includes(c)).sort((x, y) => worth.get(x)! - worth.get(y)!)[0];
    if (!w) break;
    chosen = chosen.filter((c) => c !== w);
    dropped.push(w);
  }
  if (a.more) for (;;) {
    const sum = chosen.reduce((n, c) => n + need.get(c)!, 0);
    if (sum >= total * 0.92) break;
    const free = all.filter((c) => !chosen.includes(c) && p.marks[c] !== NO && p.marks[c] !== BEEN && !entryProblem(country(c)!) && !riskyNow(country(c)!) && (a.farRegions || !FAR_REGIONS.has(country(c)!.region)) && room.get(c)! >= 2);
    if (!free.length) break;
    const pull = (c: string) => 3 * part(c) * style.fit - (chosen.length ? (Math.min(...chosen.map((k) => kmLand(k, c))) / 1500) * Math.max(0.6, style.near) : 0)
      + style.season * 0.5 * seasonValue(country(c)!, when(Math.min(total - 1, sum + 5))) + (p.marks[c] === 0 ? 5 : p.marks[c] === 1 ? 1.5 : 0) - (need.get(c)! > (total - sum) * 2.2 ? 1.5 : 0);
    chosen.push(free.map((c) => [pull(c), c] as const).sort((x, y) => y[0] - x[0])[0][1]);
  }

  // 4. The order of the countries, in the gaps between what must not move.
  const free = chosen.filter((c) => !fixedLands.includes(c)), gaps: Gap[] = [];
  { let at = 0, before: Fixed | null = null; for (const f of fixed) { gaps.push({ from: at, days: f.from - at, before, after: f }); at = f.from + f.days; before = f; } gaps.push({ from: at, days: total - at, before, after: null }); }
  const open = gaps.map((_, i) => i).filter((i) => gaps[i].days >= 3 && !(gaps[i].before && gaps[i].after && gaps[i].before!.country === gaps[i].after!.country));
  if (!open.length) dropped.push(...free.splice(0));
  const usedIn = (c: string) => fixed.filter((f) => f.country === c).reduce((n, f) => n + f.days, 0);
  const members = (g: Gap, lands: string[]) => {
    const m: [land: string, weight: number][] = [];
    if (g.before) m.push([g.before.country, 0.55]);
    for (const c of lands) m.push([c, 1]);
    if (g.after && g.after.country !== g.before?.country) m.push([g.after.country, 0.55]);
    return m;
  };
  /** Splits the days of a gap between its countries, within what each can hold. */
  const share = (m: [string, number][], n: number) => {
    const w = m.map(([c, k]) => Math.max(0.01, need.get(c)! * k - (k < 1 ? usedIn(c) * 0.5 : 0))), max = m.map(([c, k]) => (k < 1 ? Math.max(0, room.get(c)! - usedIn(c)) : room.get(c)!)), d = w.map(() => 0);
    let left = n;
    for (let r = 0; r < 8 && left > 0; r++) {
      const i = w.map((_, j) => j).filter((j) => d[j] < max[j]), t = i.reduce((s, j) => s + w[j], 0), now = left;
      if (!i.length) break;
      for (const j of i) { const x = Math.min(max[j] - d[j], (now * w[j]) / t); d[j] += x; left -= x; }
      if (left < 0.01) break;
    }
    const out = d.map(Math.floor);
    let k = Math.round(n - Math.max(0, left)) - out.reduce((s, v) => s + v, 0);
    for (const [, j] of d.map((v, j) => [v - out[j], j]).sort((x, y) => y[0] - x[0])) if (k > 0 && out[j] < max[j]) { out[j]++; k--; }
    m.forEach(([, q], j) => { if (q < 1 && out[j] === 1 && m.length > 1) { const z = out.findIndex((v, i) => i !== j && v > 1 && v < max[i]); if (z >= 0) { out[j] = 0; out[z]++; } } });
    return out;
  };
  const score = (f: string[][]) => {
    let s = 0, last: string | null = null;
    gaps.forEach((g, i) => {
      const m = members(g, f[i]);
      if (g.before) last = g.before.country;
      if (m.length && g.days > 0) {
        const d = share(m, g.days);
        let t = g.from;
        m.forEach(([c], j) => {
          if (!d[j]) { if (f[i].includes(c)) s -= 6; return; }
          let q = 0;
          for (let k = 0; k < 4; k++) q += seasonValue(country(c)!, when(t + (d[j] * (k + 0.5)) / 4)) / 4;
          s += (style.season * 4 * q * d[j]) / total;
          if (last && last !== c) s -= (style.near * kmLand(last, c)) / 1800;
          if (f[i].includes(c) && d[j] < 4) s -= 1.2;
          last = c;
          t += d[j];
        });
        s -= (g.days - d.reduce((x, y) => x + y, 0)) * 0.4;
      } else if (f[i].length) s -= 99;
      if (g.after && last && last !== g.after.country) s -= (style.near * kmLand(last, g.after.country)) / 1800;
    });
    return s;
  };
  let order: string[][] = gaps.map(() => []), orderScore = -Infinity;
  if (free.length) {
    const roll = dice(7), insert = (f: string[][], g: number, i: number, c: string) => f.map((x, k) => (k === g ? [...x.slice(0, i), c, ...x.slice(i)] : x));
    for (let round = 0; round < Math.min(8, 1 + free.length * 2); round++) {
      let f: string[][] = gaps.map(() => []);
      const queue = [...free];
      if (round) for (let i = queue.length - 1; i > 0; i--) { const j = Math.floor(roll() * (i + 1)); [queue[i], queue[j]] = [queue[j], queue[i]]; }
      for (const c of queue) {
        let best = f, bestScore = -Infinity;
        for (const g of open) for (let i = 0; i <= f[g].length; i++) { const n = insert(f, g, i, c), s = score(n); if (s > bestScore) { bestScore = s; best = n; } }
        f = best;
      }
      for (let again = true; again; ) {
        again = false;
        let now = score(f);
        const better = (n: string[][]) => { const s = score(n); if (s > now + 1e-6) { now = s; f = n; again = true; } };
        for (const c of free) { const base = f.map((x) => x.filter((y) => y !== c)); for (const g of open) for (let i = 0; i <= base[g].length; i++) better(insert(base, g, i, c)); }
        for (const g of open) for (let i = 0; i < f[g].length - 1; i++) for (let j = i + 1; j < f[g].length; j++) better(f.map((x, k) => (k === g ? [...x.slice(0, i), ...x.slice(i, j + 1).reverse(), ...x.slice(j + 1)] : x)));
      }
      const s = score(f);
      if (s > orderScore) { orderScore = s; order = f; }
    }
  }

  // 5. The places inside each country.
  const taken = new Set(fixedIds), stops: (Stop & { fixed?: string })[] = [], slow = [0.4, 0, -0.5][pace] + (style.longer ?? 0);
  let short = 0, ok = true;
  const wanted = (x: Place) => { const [min, mid, max] = x.days; return clamp(Math.round(slow >= 0 ? mid + (max - mid) * slow : mid + (mid - min) * slow), min, max); };
  const daysOf = (id: string) => place(id)!.days;
  const fill = (c: string, n: number, day: number, from: string | null, to: string | null): [Stop[], number] => {
    const m = when(day + (n >> 1)), l: Stop[] = [];
    let left = n;
    const more = () => (placesIn.get(c) ?? []).filter((x) => !taken.has(x.id));
    const pull = (x: Place) => {
      const near = l.length ? Math.min(...l.map((q) => km(q.id, x.id))) : from && place(from)!.country === c ? km(from, x.id) : 0;
      return (value.get(x.id)! / Math.sqrt(wanted(x))) * 1.6 + style.season * 1.1 * seasonValue(x, m) - (near / 420) * (style.close ?? 1) * (p.taste.leg === 0 ? 1.5 : 1) - (x.kind === 'trek' && one(p, 'fit') === 0 ? 3 : 0);
    };
    const best = (list: Place[]) => list.map((x) => [pull(x), x] as const).sort((x, y) => y[0] - x[0])[0]?.[1];
    // A trip that lands in this country starts where the plane does.
    if (!from || kmLand(place(from)!.country, c) > 700) {
      const gate = best(more().filter((q) => ARRIVE[c]?.includes(q.id) && q.days[0] <= left));
      if (gate) { const d = Math.min(wanted(gate), left); l.push({ id: gate.id, days: d }); taken.add(gate.id); left -= d; }
    }
    // A short trip is a few places. When those cannot hold all the days, one more comes in.
    let most = a.days <= SHORT_TRIP ? Math.max(l.length, 1, Math.round(n / DAYS_EACH)) : Infinity;
    const over = (q: Stop) => (q.days - daysOf(q.id)[1]) / daysOf(q.id)[2];
    for (;;) {
      while (left > 0 && l.length < most) {
        const fits = more().filter((q) => q.days[0] <= left), slots = most - l.length;
        const roomy = slots < Infinity ? fits.filter((q) => q.days[2] >= Math.min(WORTH_IT, left / slots)) : fits;
        const x = best(roomy.length ? roomy : fits);
        if (!x || (l.length > 1 && left <= 2 && l.some((q) => q.days < daysOf(q.id)[2]))) break;
        const d = Math.min(wanted(x), left);
        l.push({ id: x.id, days: d });
        taken.add(x.id);
        left -= d;
      }
      while (left > 0) {
        const r = l.filter((q) => q.days < daysOf(q.id)[2]).sort((x, y) => over(x) - over(y) || value.get(y.id)! - value.get(x.id)!)[0];
        if (!r) break;
        r.days++;
        left--;
      }
      if (left > 0 && most < Infinity && more().some((q) => q.days[0] <= left)) { most = l.length + 1; continue; }
      break;
    }
    if (left > 0 && !l.length) { const x = best(more().filter((q) => q.kind !== 'trek')); if (x) { l.push({ id: x.id, days: left }); taken.add(x.id); left = 0; } }
    // A long ride for a short stay is not worth it: stay longer there, or do not go.
    let order = chain(l, from, to);
    for (let round = 0; round < 24; round++) {
      const bad = order.find((q, i) => { const prev = i ? order[i - 1].id : from; if (!prev || q.days >= WORTH_IT) return false; return likelyHours(prev, q.id, p.taste) >= LONG_RIDE; });
      if (!bad) break;
      const need = WORTH_IT - bad.days, spare = (q: Stop) => (q === bad ? 0 : Math.max(0, q.days - Math.max(WORTH_IT, daysOf(q.id)[0])));
      if (daysOf(bad.id)[2] >= WORTH_IT && order.reduce((n, q) => n + spare(q), 0) >= need) {
        for (let k = 0; k < need; k++) { order.reduce((a, b) => (spare(b) > spare(a) ? b : a)).days--; bad.days++; }
        continue;
      }
      if (p.marks[bad.id] === 0 || order.length === 1) break;
      let free = bad.days;
      const rest = order.filter((q) => q !== bad);
      while (free > 0) {
        const r = rest.filter((q) => q.days < daysOf(q.id)[2]).sort((x, y) => over(x) - over(y))[0];
        if (!r) break;
        r.days++;
        free--;
      }
      left += free;
      order = chain(rest, from, to);
    }
    return [order, left];
  };
  gaps.forEach((g, i) => {
    const m = members(g, order[i]), d = g.days > 0 ? share(m, g.days) : [], got: Stop[] = [];
    let t = g.from, missing = g.days > 0 ? (m.length ? Math.max(0, g.days - d.reduce((x, y) => x + y, 0)) : g.days) : 0;
    m.forEach(([c], j) => {
      if (!d[j]) return;
      const next = m.slice(j + 1).find((_, k) => d[j + 1 + k])?.[0], to = g.after && (c === g.after.country || !next) ? g.after.id : null;
      const [l, left] = fill(c, d[j], t, got[got.length - 1]?.id ?? g.before?.id ?? null, to);
      got.push(...l);
      t += d[j] - left;
      missing += left;
    });
    const full = (q: Stop) => q.days / daysOf(q.id)[2];
    while (missing > 0) {
      const r = got.filter((q) => full(q) < (g.after ? 2 : 1)).sort((x, y) => full(x) - full(y))[0];
      if (!r) break;
      r.days++;
      missing--;
    }
    if (missing > 0) { if (g.after) ok = false; else short = missing; }
    stops.push(...got);
    if (g.after) stops.push({ id: g.after.id, days: g.after.days, fixed: g.after.why, ...(g.after.locked ? { locked: true } : {}) });
  });

  // 6. Checks and numbers. A plan that moved something fixed, or that visits a country twice, is not valid.
  const x = measure(stops.map((q) => ({ ...q, why: why.get(q.id) ?? [] })), a, id), done = x.stops, lands = x.countries, daysIn = x.daysIn;
  for (const f of fixed) { const s = done.find((q) => q.id === f.id); if (!s || s.from !== f.from || s.days !== f.days) ok = false; }
  if (new Set(done.map((s) => s.id)).size !== done.length) ok = false;
  /** Returning to a country is allowed only when what is fixed already does so. */
  const twice = (l: string[]) => l.length - new Set(l).size, fixedOrder = fixed.map((f) => f.country).filter((c, i, l) => c !== l[i - 1]);
  if (twice(lands) > twice(fixedOrder)) ok = false;
  const name = (c: string) => country(c)?.name ?? c, warnings: string[] = [];
  if (unknown.length) warnings.push(`עוד אין מספיק מידע כדי לתכנן את ${unknown.map(name).join(', ')}.`);
  if (dropped.length) warnings.push(`לא נכנסו בזמן הזה: ${dropped.map(name).join(', ')}.`);
  const lost = free.filter((c) => !daysIn[c] && !dropped.includes(c));
  if (lost.length) warnings.push(`לא נמצא מקום ל${lost.map(name).join(', ')}.`);
  if (short) warnings.push(`אין מספיק מקומות מוכרים לכל הזמן, אז המסלול קצר ב־${countDays(short)}. אפשר להוסיף מדינה.`);
  const own = landWarnings(daysIn).length;
  return { ...x, ok: ok && done.length > 0, warnings: [...x.warnings.slice(0, own), ...warnings, ...x.warnings.slice(own)] };
}

const costOf = (c: string, level: 0 | 1 | 2) => country(c)?.info?.cost[level] ?? 0;
export type Laid = Pick<PlanStop, 'id' | 'days' | 'fixed' | 'locked' | 'why'>;
/** Dates, seasons, attractions, roads and money for stops in a given order. The same numbers for a plan that was built and for one that was changed by hand. */
export function measure(stops: Laid[], a: Pick<Ask, 'person' | 'first' | 'level'>, id: StyleId): Plan {
  const p = a.person, style: Style = STYLES[id], pace = (one(p, 'pace') ?? 1) as 0 | 1 | 2, when = (d: number) => monthAt(a.first, d);
  const pacing = [0.6, 0.85, 1.2][pace], resting = [3, 7, 9][one(p, 'rest') ?? 1];
  let n = 0;
  const done: PlanStop[] = stops.map((s) => {
    const x = place(s.id)!, from = n, hours = Math.max(0.5, (s.days - (s.days < 3 ? 0 : Math.floor(s.days / resting))) * pacing - 0.25), see: string[] = [];
    n += s.days;
    let used = 0;
    for (const q of sightsFor(x, p, style.tags)) { const h = q.days || 0.5; if (h <= s.days && (used + h <= hours + 0.01 || !see.length)) { see.push(q.id); used += h; } }
    return { id: s.id, days: s.days, why: s.why, ...(s.fixed ? { fixed: s.fixed } : {}), ...(s.locked ? { locked: true } : {}), country: x.country, from, season: seasonIn(x, when(from + (s.days >> 1))), see };
  });
  const lands: string[] = [], daysIn: Record<string, number> = {};
  for (const s of done) if (lands[lands.length - 1] !== s.country) lands.push(s.country);
  let good = 0, badDays = 0, dist = 0, hours = 0, unsure = 0;
  done.forEach((s, i) => {
    daysIn[s.country] = (daysIn[s.country] ?? 0) + s.days;
    for (let k = 0; k < s.days; k++) { const v = seasonIn(place(s.id)!, when(s.from + k)); if (v === 'good') good++; if (v === 'bad') badDays++; }
    if (!i) return;
    dist += km(done[i - 1].id, s.id);
    const h = legHours(done[i - 1].id, s.id, p.taste);
    if (h === null) unsure++; else hours += h;
  });
  const uniq = [...new Set(lands)], warnings = landWarnings(daysIn), tight = uniq.filter((c) => daysIn[c] < (country(c)!.info?.stay.min ?? 0)), wet = done.filter((s) => s.season === 'bad');
  if (tight.length) warnings.push(`קצר יחסית: ${tight.map((c) => `${country(c)!.name} (${countDays(daysIn[c])}, מומלץ לפחות ${country(c)!.info!.stay.min})`).join(', ')}.`);
  if (wet.length) warnings.push(`לא בעונה: ${wet.slice(0, 5).map((s) => place(s.id)!.name).join(', ')}${wet.length > 5 ? ` ועוד ${wet.length - 5}` : ''}.`);
  return { road: { hours, unknown: unsure }, style: id, ok: done.length > 0, stops: done, countries: lands, daysIn, days: n, km: dist, good: n && a.first !== null ? good / n : null, badDays, usd: uniq.reduce((s, c) => s + costOf(c, a.level) * daysIn[c], 0), warnings, first: a.first };
}

/** The first day used for seasons: the date that was set, or the month from the questionnaire. */
export function firstDay(start: string | null, p: Traveller, day: string): number | null {
  if (start) return toUtc(start);
  const m = one(p, 'when');
  if (m === undefined || m > 11) return null;
  const year = +day.slice(0, 4) + (m < +day.slice(5, 7) ? 1 : 0);
  return Date.UTC(year, m, 1);
}
export const stylesFor = (p: Traveller): StyleId[] => (Object.keys(STYLES) as StyleId[]).filter((s) => s !== 'fit' || isKnown(p));

/** One alternative at a time, so the screen can breathe between them. Without a date, the weather one also finds when to leave. */
export function* alternatives(a: Ask, year: number): Generator<Plan | null> {
  const seen = new Set<string>();
  for (const id of stylesFor(a.person)) {
    let plan: Plan | null = null;
    if (id === 'season' && a.first === null) {
      const rate = (x: Plan) => x.good! - x.badDays / x.days;
      for (let m = 0; m < 12; m++) {
        const x = buildPlan({ ...a, first: Date.UTC(year, m, 1) }, id);
        if (x.ok && (!plan || rate(x) > rate(plan))) plan = { ...x, leave: m };
        yield null;
      }
    } else plan = buildPlan(a, id);
    const key = plan?.stops.map((s) => s.id + s.days).join();
    if (!plan?.ok || seen.has(key!)) { yield null; continue; }
    seen.add(key!);
    yield plan;
  }
}
/** Turns a plan into the route. Notes per country and the ways that were picked stay. Warnings of the old route do not. */
export const takePlan = ({ warnings: _, ...r }: Route, plan: Plan): Route => ({ ...r, stops: plan.stops.map((s) => ({ id: s.id, days: s.days, ...(s.locked ? { locked: true } : {}) })) });
