import type {
  AppState, Destination, Plan, Stop, Leg, Excluded, MaybeCost, Comfort, Pace, Profile, Choice, LegOption, Party,
} from '../types';
import { DEST, childrenOf, INTEREST_HE, dayCost } from '../data';
import { addDays, diffDays, haversine, heDate, monthsList, money, parseDate } from './geo';
import { destPoint, homePoint, legOptions, pickOption, VOT, GATEWAY, type Point } from './transport';

// ------------------------------------------------------------------ helpers

const COMFORT_IDX: Record<Comfort, 0 | 1 | 2> = { budget: 0, mix: 0, mid: 1, comfort: 2 };
const PARTY_SHARE: Record<Party, number> = { solo: 1, couple: 0.8, friends: 0.85, family: 0.75, 'friends-solo': 0.92, other: 0.9 };
const PACE_F: Record<Pace, number> = { slow: 1.3, normal: 1, fast: 0.82 };

export function defaultActs(d: Destination, p: Profile): string[] {
  return d.activities.filter((a) => a.core || a.tags.some((t) => p.interests.includes(t) && a.days <= 1)).map((a) => a.id);
}
export function selectedActs(d: Destination, s: AppState): string[] {
  return s.activities[d.id] ?? defaultActs(d, s.profile);
}

export function seasonOf(d: Destination, month: number): 'best' | 'ok' | 'bad' {
  if (d.best.includes(month)) return 'best';
  if (d.ok.includes(month)) return 'ok';
  return 'bad';
}

/** Days to stay, tailored to the activities the user picked. */
export function stayDays(d: Destination, acts: string[], p: Profile, pace: Pace = p.pace): { days: number; explain: string } {
  const chosen = d.activities.filter((a) => acts.includes(a.id));
  const { min, max, ideal } = d.stay;
  if (!chosen.length) {
    const days = clamp(Math.round(ideal * PACE_F[pace]), min, max);
    return { days, explain: `לא נבחרו פעילויות ספציפיות, לכן לפי ההמלצה הכללית (${ideal} ימים) בקצב ${PACE_HE[pace]}: ${days} ימים.` };
  }
  const actDays = chosen.reduce((s, a) => s + a.days, 0);
  let raw = (0.5 + actDays) * PACE_F[pace];
  if (p.party === 'family') raw *= 1.15;
  const rest = pace !== 'fast' && raw >= 6 ? Math.floor(raw / 6) : 0;
  raw += rest;
  const days = clamp(Math.ceil(raw - 0.15), min, max);
  const list = chosen.map((a) => `${a.he} (${fmtD(a.days)})`).join(', ');
  let explain = `בחרת: ${list} = ${fmtD(actDays)} + חצי יום התאקלמות`;
  if (pace !== 'normal') explain += `, מותאם לקצב ${PACE_HE[pace]}`;
  if (p.party === 'family') explain += ', +15% למשפחה';
  if (rest) explain += `, +${rest} יום מנוחה`;
  explain += ` → ${days} ימים`;
  if (days === max && raw > max) explain += ` (הוגבל למקסימום המומלץ ${max} — מעבר לזה כדאי לפצל)`;
  if (days === min && raw < min) explain += ` (הועלה למינימום ${min} — פחות מזה לא מצדיק את זמן ההגעה)`;
  return { days, explain: explain + '.' };
}
const PACE_HE: Record<Pace, string> = { slow: 'רגוע', normal: 'רגיל', fast: 'מהיר' };
const fmtD = (n: number) => (n === 0.5 ? 'חצי יום' : n === 1 ? 'יום' : `${n} ימים`);
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

function travelDays(h: number, longhaul: boolean) {
  if (longhaul) return h / 24 + 0.5;
  if (h <= 4) return 0.25;
  if (h <= 9) return 0.5;
  if (h <= 16) return 0.75; // night bus: you lose roughly the evening + morning
  return h / 24 + 0.3;
}

function rng(seed: number) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ------------------------------------------------------------------ candidates

type Priority = 'must' | 'like' | 'core' | 'base';
interface Cand {
  id: string; d: Destination; priority: Priority; days: number; minDays: number; dailyCost: number; actCost: number;
  dayTrips: string[]; why: string[]; whyDays: string; addedAs?: string; lockStart?: string; lockDays?: number;
}

interface Variant {
  key: string; name: string; tagline: string; seasonW: number; vot: number; pace: Pace;
  stayComfort: Comfort; trim: 'none' | 'mid' | 'min'; dropBadSeason: boolean; seed: number; cheap?: boolean;
}

export function variants(p: Profile): Variant[] {
  const ci = COMFORT_IDX[p.comfort];
  const cheaper: Comfort = p.comfort === 'mix' ? 'budget' : (['budget', 'budget', 'mid'] as Comfort[])[ci];
  return [
    { key: 'balanced', name: 'המאוזן', tagline: 'איזון בין עונה, תקציב, זמן מעברים וקצב שבחרת', seasonW: 70, vot: VOT[p.comfort], pace: p.pace, stayComfort: p.comfort, trim: 'mid', dropBadSeason: false, seed: 11 },
    { key: 'budget', name: 'החסכוני', tagline: 'אוטובוסים במקום טיסות, לינה זולה יותר, חיתוך ימים ביעדים יקרים', seasonW: 30, vot: 0.8, pace: p.pace, stayComfort: cheaper, trim: 'mid', dropBadSeason: false, seed: 23, cheap: true },
    { key: 'season', name: 'עונה מושלמת', tagline: 'כל יעד בחודשים הטובים שלו, גם במחיר של יותר טיסות', seasonW: 260, vot: VOT[p.comfort] + 4, pace: p.pace, stayComfort: p.comfort, trim: 'mid', dropBadSeason: true, seed: 37 },
    { key: 'max', name: 'מקסימום יעדים', tagline: 'קצב מהיר וטיסות כדי להכניס כמה שיותר מהבחירות', seasonW: 60, vot: 24, pace: 'fast', stayComfort: p.comfort, trim: 'min', dropBadSeason: false, seed: 53 },
  ];
}

function buildCands(s: AppState, v: Variant): { cands: Cand[]; pre: Excluded[] } {
  const p = s.profile;
  const share = PARTY_SHARE[p.party];
  const map = new Map<string, Cand>();
  const pre: Excluded[] = [];
  const pos = (c?: Choice) => c === 'like' || c === 'must';

  const make = (d: Destination, priority: Priority, why: string): Cand => {
    const acts = selectedActs(d, s);
    const sd = stayDays(d, acts, p, v.pace);
    const lock = s.locks[d.id];
    const days = lock?.days ?? sd.days;
    const actCost = d.activities.filter((a) => acts.includes(a.id)).reduce((t, a) => t + a.cost, 0);
    const overlap = d.interests.filter((i) => p.interests.includes(i)).map((i) => INTEREST_HE[i]);
    const whys = [why];
    if (overlap.length) whys.push(`מתאים לתחומי העניין שלך: ${overlap.join(', ')}`);
    return {
      id: d.id, d, priority, days, minDays: lock?.days ?? d.stay.min, dailyCost: dayCost(d, v.stayComfort) * share, actCost,
      dayTrips: [], why: whys, whyDays: lock?.days ? `מספר הימים נעול על ידך (${lock.days}). ${sd.explain}` : sd.explain,
      lockStart: lock?.start, lockDays: lock?.days,
    };
  };
  const add = (d: Destination, priority: Priority, why: string) => {
    const ex = map.get(d.id);
    if (ex) { if (rank(priority) > rank(ex.priority)) ex.priority = priority; return ex; }
    const c = make(d, priority, why); map.set(d.id, c); return c;
  };

  const entries = Object.entries(s.choices).filter(([, c]) => pos(c));
  // 1. concrete places first
  for (const [id, c] of entries) {
    const d = DEST[id]; if (!d || d.kind === 'country' || d.base) continue;
    add(d, c === 'must' ? 'must' : 'like', c === 'must' ? 'סימנת אותו כיעד חובה' : 'החלקת ימינה — בחרת בו');
  }
  // 2. day-trip attractions attach to their base
  for (const [id, c] of entries) {
    const d = DEST[id]; if (!d?.base) continue;
    const baseD = DEST[d.base];
    const base = add(baseD, c === 'must' ? 'must' : 'base', `נוסף כבסיס לינה עבור ${d.he}`);
    if (base.priority === 'base') base.addedAs = `בסיס ל${d.he}`;
    const acts = selectedActs(d, s);
    const extra = stayDays(d, acts, p, v.pace);
    base.days += extra.days; base.minDays += Math.max(1, Math.floor(d.stay.min));
    base.actCost += d.activities.filter((a) => acts.includes(a.id)).reduce((t, a) => t + a.cost, 0);
    base.dayTrips.push(d.id);
    base.whyDays += ` + ${d.he}: ${extra.explain}`;
    base.why.push(`${c === 'must' ? 'חובה' : 'בחרת'}: ${d.he} — טיול יום/ימים מכאן`);
  }
  // 3. countries that were liked without specific places → their core destinations
  for (const [id, c] of entries) {
    const d = DEST[id]; if (!d || d.kind !== 'country') continue;
    const kids = childrenOf(id).filter((k) => pos(s.choices[k.id]));
    if (kids.length) continue;
    for (const coreId of d.core ?? []) {
      const cd = DEST[coreId];
      if (!cd || s.choices[coreId] === 'nope') continue;
      if (cd.base) {
        const base = add(DEST[cd.base], c === 'must' ? 'must' : 'core', `יעד מרכזי ב${d.he}, שבחרת כמדינה`);
        if (!base.dayTrips.includes(cd.id)) { const ex = stayDays(cd, selectedActs(cd, s), p, v.pace); base.days += ex.days; base.dayTrips.push(cd.id); }
      } else add(cd, c === 'must' ? 'must' : 'core', `בחרת את ${d.he} בלי לבחור בה יעדים ספציפיים — זה אחד היעדים המרכזיים שלה`);
    }
  }
  // max cap for base with day trips
  for (const c of map.values()) c.days = Math.max(c.days, c.minDays);

  // trimming policy
  for (const c of map.values()) {
    if (c.lockDays) continue;
    if (v.trim === 'min') c.days = Math.max(c.minDays, Math.min(c.days, c.d.stay.min + c.dayTrips.length));
  }
  return { cands: [...map.values()], pre };
}
const rank = (p: Priority) => ({ base: 0, core: 1, like: 2, must: 3 }[p]);

// ------------------------------------------------------------------ simulation

interface Sim {
  stops: { c: Cand; arrive: number; days: number; season: 'best' | 'ok' | 'bad' }[];
  legs: { a: Point; b: Point; opt: LegOption; all: LegOption[]; km: number; locked: boolean }[];
  totalDays: number; travelHours: number; transport: number; stay: number;
  seasonPen: number; lockPen: number; frag: number; obj: number; flights: number;
}

class LegCache {
  m = new Map<string, LegOption[]>();
  constructor(private comfort: Comfort) {}
  get(a: Point, b: Point) {
    const k = a.id + '>' + b.id;
    let v = this.m.get(k);
    if (!v) { v = legOptions(a, b, this.comfort); this.m.set(k, v); }
    return v;
  }
}

function simulate(seq: Cand[], s: AppState, v: Variant, cache: LegCache): Sim {
  const p = s.profile;
  const home = homePoint(p);
  let t = 0, travelHours = 0, transport = 0, stay = 0, seasonPen = 0, lockPen = 0, frag = 0, flights = 0;
  const stops: Sim['stops'] = [];
  const legs: Sim['legs'] = [];
  const start = parseDate(p.startDate);
  const monthAt = (day: number) => { const d = new Date(start); d.setDate(d.getDate() + Math.floor(day)); return d.getMonth() + 1; };
  const seen = new Set<string>();
  let prevCountry = '';
  let prev: Point = home;

  const doLeg = (a: Point, b: Point) => {
    const all = cache.get(a, b);
    const lk = s.legLocks[a.id + '>' + b.id];
    let opt = pickOption(all, v.vot);
    if (lk) { const m = all.find((o) => o.mode === lk.mode) ?? opt; opt = { ...m, price: lk.price ?? m.price }; }
    const km = haversine(a.lat, a.lng, b.lat, b.lng);
    legs.push({ a, b, opt, all, km, locked: !!lk });
    travelHours += opt.hours; transport += opt.price;
    if (opt.mode === 'flight' || opt.mode === 'longhaul') flights++;
    t += travelDays(opt.hours, opt.mode === 'longhaul');
  };

  for (let i = 0; i < seq.length; i++) {
    const c = seq[i];
    const pt = destPoint(c.d);
    doLeg(prev, pt);
    if (c.lockStart) {
      const want = diffDays(p.startDate, c.lockStart);
      if (t < want) {
        // stretch the previous stop (if allowed) instead of wasting days
        const last = stops[stops.length - 1];
        const gap = want - t;
        if (last && !last.c.lockDays) {
          const room = Math.max(0, last.c.d.stay.max + last.c.dayTrips.length * 2 - last.days);
          const take = Math.min(room, Math.floor(gap));
          last.days += take; stay += take * last.c.dailyCost;
          lockPen += (gap - take) * 0.6;
        } else lockPen += gap * 0.6;
        t = want;
      } else if (t > want + 0.5) lockPen += (t - want) * 40;
    }
    let pen = 0;
    let worst: 'best' | 'ok' | 'bad' = 'best';
    for (let k = 0; k < c.days; k++) {
      const se = seasonOf(c.d, monthAt(t + k));
      const w = se === 'bad' ? (c.d.strictSeason ? 4 : 1) : se === 'ok' ? 0.3 : 0;
      pen += w;
      if (se === 'bad') worst = 'bad'; else if (se === 'ok' && worst === 'best') worst = 'ok';
    }
    // a stop is "in season" by majority of its days
    const arrive = t;
    const mid = seasonOf(c.d, monthAt(t + c.days / 2));
    stops.push({ c, arrive, days: c.days, season: worst === 'bad' && mid !== 'bad' ? 'ok' : mid });
    seasonPen += pen;
    stay += c.days * c.dailyCost + c.actCost;
    t += c.days;
    if (c.d.country !== prevCountry) { if (seen.has(c.d.country)) frag++; seen.add(c.d.country); prevCountry = c.d.country; }
    prev = pt;
  }
  if (seq.length) doLeg(prev, home);

  // booked legs that are no longer adjacent
  for (const k of Object.keys(s.legLocks)) {
    const [a, b] = k.split('>');
    if (!legs.some((l) => l.a.id === a && l.b.id === b) && seq.some((c) => c.id === a) && seq.some((c) => c.id === b)) lockPen += 25;
  }
  // gateway-only places (Machu Picchu, EBC…) should sit next to their gateway when it is a stop
  let gatePen = 0;
  seq.forEach((c, i) => {
    const gws = GATEWAY[c.id]; if (!gws) return;
    if (!seq.some((x) => gws.includes(x.id))) return;
    if (!gws.includes(seq[i - 1]?.id)) gatePen++;
    if (!gws.includes(seq[i + 1]?.id)) gatePen++;
  });
  const totalDays = Math.ceil(t);
  const over = Math.max(0, totalDays - p.tripDays);
  const obj = transport + travelHours * v.vot + seasonPen * v.seasonW + frag * 400 + gatePen * 250 + lockPen * 200 + over * 150 + stay * 0.02;
  return { stops, legs, totalDays, travelHours, transport, stay, seasonPen, lockPen, frag, obj, flights };
}

// ------------------------------------------------------------------ ordering (simulated annealing)

function greedyOrder(cands: Cand[], s: AppState): Cand[] {
  const home = homePoint(s.profile);
  const locked = cands.filter((c) => c.lockStart).sort((a, b) => a.lockStart!.localeCompare(b.lockStart!));
  const rest = cands.filter((c) => !c.lockStart);
  const out: Cand[] = [];
  let cur: { lat: number; lng: number } = home;
  // visit countries as blocks, nearest first
  while (rest.length) {
    let bi = 0, bd = Infinity;
    rest.forEach((c, i) => { const d = haversine(cur.lat, cur.lng, c.d.lat, c.d.lng) * (out.length && c.d.country !== out[out.length - 1].d.country ? 1.8 : 1); if (d < bd) { bd = d; bi = i; } });
    const c = rest.splice(bi, 1)[0]; out.push(c); cur = c.d;
  }
  // insert locked by date position (rough)
  for (const l of locked) {
    let pos = out.length;
    let acc = 0;
    const want = diffDays(s.profile.startDate, l.lockStart!);
    for (let i = 0; i < out.length; i++) { acc += out[i].days + 0.5; if (acc > want) { pos = i; break; } }
    out.splice(pos, 0, l);
  }
  return out;
}

function optimizeOrder(cands: Cand[], s: AppState, v: Variant, cache: LegCache): Cand[] {
  if (cands.length <= 1) return cands;
  const rand = rng(v.seed + cands.length * 7);
  let cur = greedyOrder(cands, s);
  let curObj = simulate(cur, s, v, cache).obj;
  let best = cur, bestObj = curObj;
  const n = cur.length;
  const iters = Math.min(26000, 3000 + n * n * 60);
  for (let it = 0; it < iters; it++) {
    const T = 400 * Math.pow(0.002, it / iters);
    const next = cur.slice();
    const r = rand();
    const i = Math.floor(rand() * n), j = Math.floor(rand() * n);
    if (i === j) continue;
    const [lo, hi] = i < j ? [i, j] : [j, i];
    if (r < 0.45) { // 2-opt reverse
      const seg = next.slice(lo, hi + 1).reverse(); next.splice(lo, hi - lo + 1, ...seg);
    } else if (r < 0.8) { // relocate
      const [x] = next.splice(i, 1); next.splice(j, 0, x);
    } else if (r < 0.92) { // swap
      [next[i], next[j]] = [next[j], next[i]];
    } else { // move a whole country block
      const country = next[i].d.country;
      const block = next.filter((c) => c.d.country === country);
      const others = next.filter((c) => c.d.country !== country);
      const at = Math.floor(rand() * (others.length + 1));
      others.splice(at, 0, ...block);
      next.splice(0, n, ...others);
    }
    const o = simulate(next, s, v, cache).obj;
    if (o < curObj || rand() < Math.exp((curObj - o) / T)) {
      cur = next; curObj = o;
      if (o < bestObj) { best = next; bestObj = o; }
    }
  }
  return best;
}

// ------------------------------------------------------------------ main entry

function valueOf(c: Cand, s: AppState, season: 'best' | 'ok' | 'bad') {
  const p = s.profile;
  const base = { must: 100, like: 1.4, core: 0.9, base: 1 }[c.priority];
  const match = c.d.interests.filter((i) => p.interests.includes(i)).length * 0.18;
  const se = season === 'best' ? 0.4 : season === 'ok' ? 0.1 : -0.5;
  return base + match + se + c.dayTrips.length * 0.5;
}

function insertionCost(seq: Cand[], c: Cand, s: AppState, v: Variant, cache: LegCache, baseSim: Sim) {
  let best: { pos: number; sim: Sim } | null = null;
  for (let i = 0; i <= seq.length; i++) {
    const next = seq.slice(); next.splice(i, 0, c);
    const sim = simulate(next, s, v, cache);
    if (!best || sim.obj < best.sim.obj) best = { pos: i, sim };
  }
  const sim = best!.sim;
  const st = sim.stops[best!.pos];
  return {
    addDays: sim.totalDays - baseSim.totalDays,
    addCost: Math.round(sim.transport + sim.stay - baseSim.transport - baseSim.stay),
    after: seq[best!.pos - 1]?.id, before: seq[best!.pos]?.id,
    season: st.season, date: addDays(s.profile.startDate, Math.floor(st.arrive)),
  };
}

export function buildPlans(s: AppState): Plan[] {
  const plans = variants(s.profile).map((v) => buildPlan(s, v));
  const sig = (p: Plan) => p.stops.map((x) => x.id + ':' + x.days).join('|') + p.legs.map((l) => l.chosen.mode).join('');
  plans.forEach((p, i) => {
    const twin = plans.slice(0, i).find((q) => sig(q) === sig(p));
    if (twin) p.warnings.unshift(`בבחירות הנוכחיות חלופה זו יוצאת זהה ל"${twin.name}" — אין כאן פשרה שצריך לעשות. הוסיפו יעדים או קצרו את הטיול כדי לראות הבדלים.`);
  });
  return plans;
}

export function buildPlan(s: AppState, v: Variant): Plan {
  const p = s.profile;
  const cache = new LegCache(v.key === 'budget' ? 'budget' : p.comfort);
  const { cands: all } = buildCands(s, v);
  let inc = all.slice();
  const excluded: Excluded[] = [];
  const warnings: string[] = [];

  // budget variant: shorten stays in places that cost well above the median
  if (v.cheap && inc.length) {
    const med = [...inc].map((c) => c.dailyCost).sort((a, b) => a - b)[Math.floor(inc.length / 2)];
    for (const c of inc) if (!c.lockDays && c.priority !== 'must' && c.dailyCost >= med * 1.25) {
      const before = c.days;
      c.days = Math.max(c.minDays, Math.round((c.minDays + c.days) / 2));
      if (c.days < before) c.whyDays += ` במסלול החסכוני קוצר מ-${before} ל-${c.days} ימים כי זה יעד יקר יחסית לשאר המסלול (${money(c.dailyCost)} ליום).`;
    }
  }
  let seq = optimizeOrder(inc, s, v, cache);
  let sim = simulate(seq, s, v, cache);

  // trimming toward min before dropping
  const trimAll = (target: 'mid' | 'min') => {
    for (const c of inc) {
      if (c.lockDays || c.priority === 'must') continue;
      const goal = target === 'min' ? c.minDays : Math.max(c.minDays, Math.round((c.minDays + c.days) / 2));
      c.days = Math.min(c.days, goal);
    }
  };
  const overrun = () => sim.totalDays - p.tripDays > 0 || sim.transport + sim.stay > p.budget;
  if (overrun() && v.trim !== 'none') { trimAll(v.trim); sim = simulate(seq, s, v, cache); }
  if (overrun()) { trimAll('min'); sim = simulate(seq, s, v, cache); }

  // season-strict drop
  const dropFor = (c: Cand, reason: 'time' | 'budget' | 'season') => {
    inc = inc.filter((x) => x !== c);
    excluded.push({ id: c.id, reasons: [reason], needs: [] });
  };
  if (v.dropBadSeason) {
    for (const st of sim.stops) if (st.season === 'bad' && st.c.priority !== 'must' && !st.c.lockStart) dropFor(st.c, 'season');
    seq = optimizeOrder(inc, s, v, cache); sim = simulate(seq, s, v, cache);
  } else {
    for (const st of sim.stops) if (st.season === 'bad' && st.c.d.strictSeason && st.c.priority !== 'must' && !st.c.lockStart) dropFor(st.c, 'season');
    if (excluded.length) { seq = optimizeOrder(inc, s, v, cache); sim = simulate(seq, s, v, cache); }
  }

  // drop lowest value-per-cost until it fits
  for (let guard = 0; guard < 60 && overrun(); guard++) {
    const timeOver = sim.totalDays > p.tripDays;
    const removable = sim.stops.filter((st) => st.c.priority !== 'must' && !st.c.lockStart && !st.c.lockDays);
    if (!removable.length) break;
    let worst: { c: Cand; score: number } | null = null;
    for (const st of removable) {
      const without = seq.filter((x) => x !== st.c);
      const ws = simulate(without, s, v, cache);
      const saved = timeOver ? Math.max(0.5, sim.totalDays - ws.totalDays) : Math.max(20, sim.transport + sim.stay - ws.transport - ws.stay);
      const score = valueOf(st.c, s, st.season) / saved;
      if (!worst || score < worst.score) worst = { c: st.c, score };
    }
    dropFor(worst!.c, timeOver ? 'time' : 'budget');
    seq = optimizeOrder(inc, s, v, cache); sim = simulate(seq, s, v, cache);
  }
  if (sim.totalDays > p.tripDays) warnings.push(`יעדי החובה והנעולים לבדם דורשים ${sim.totalDays} ימים — יותר מ-${p.tripDays} הימים שהגדרת.`);
  if (sim.transport + sim.stay > p.budget) warnings.push(`גם אחרי צמצום, המסלול עולה ${money(sim.transport + sim.stay)} — מעל התקציב (${money(p.budget)}).`);

  // free days → give back toward ideal on the highest value stops
  let slack = p.tripDays - sim.totalDays;
  if (slack > 0 && v.key !== 'max' && !v.cheap) {
    const ranked = [...seq].sort((a, b) => valueOf(b, s, 'best') - valueOf(a, s, 'best'));
    let progressed = true;
    while (slack > 0 && progressed) {
      progressed = false;
      for (const c of ranked) {
        if (slack <= 0) break;
        if (c.lockDays) continue;
        const full = stayDays(c.d, selectedActs(c.d, s), p, v.pace).days + c.dayTrips.length;
        if (c.days < full) { c.days++; slack--; progressed = true; }
      }
    }
    sim = simulate(seq, s, v, cache);
    if (sim.totalDays > p.tripDays || sim.transport + sim.stay > p.budget) { /* revert one by one */
      for (const c of ranked) { while ((sim.totalDays > p.tripDays || sim.transport + sim.stay > p.budget) && c.days > c.minDays && !c.lockDays) { c.days--; sim = simulate(seq, s, v, cache); } }
    }
    const left = p.tripDays - sim.totalDays;
    if (left >= 3) warnings.push(`נשארו ${left} ימים פנויים — אפשר להוסיף יעדים מההתלבטויות (מוצג בכתום) או להאריך שהייה.`);
  }

  // ---------- explanations for excluded
  for (const ex of excluded) {
    const c = all.find((x) => x.id === ex.id)!;
    const ins = insertionCost(seq, c, s, v, cache, sim);
    ex.addDays = Math.max(0, ins.addDays); ex.addCost = Math.max(0, ins.addCost);
    const r = ex.reasons[0];
    ex.reasons = [];
    if (c.dayTrips.length) ex.reasons.push(`(כולל גם את ${c.dayTrips.map((t) => DEST[t].he).join(', ')}, שיוצאים אליהם מכאן.)`);
    if (r === 'season') {
      ex.reasons.push(`בחלון התאריכים שלך הוא נופל על עונה לא מתאימה (העונה המומלצת: ${monthsList(c.d.best)}). ${c.d.seasonNote}`);
      ex.needs.push(`להזיז את הטיול כך שתגיעו אליו ב${monthsList(c.d.best)}`, `או לסמן אותו כ"חובה" — ואז הוא ישובץ גם מחוץ לעונה`);
    } else if (r === 'time') {
      ex.reasons.push(`אין מספיק ימים: הוספתו דורשת עוד ~${ex.addDays} ימים (שהייה + מעברים) ולפי הערכת המנוע הוא פחות תורם לתחומי העניין שלך ביחס לזמן שהוא דורש.`);
      ex.needs.push(`להאריך את הטיול ב-${ex.addDays} ימים`, 'או לוותר על יעד אחר באותו אזור', 'או לסמן אותו כ"חובה"');
    } else {
      ex.reasons.push(`חורג מהתקציב: הוספתו מוסיפה כ-${money(ex.addCost)} (לינה, פעילויות ומעברים).`);
      ex.needs.push(`להגדיל את התקציב ב-${money(ex.addCost)}`, 'או לעבור לרמת נוחות זולה יותר', 'או לסמן אותו כ"חובה"');
    }
    if (ins.season === 'bad' && r !== 'season') ex.reasons.push('בנוסף, במיקום הטוב ביותר במסלול הוא ייפול מחוץ לעונה.');
  }
  // destinations swiped right but impossible to place at all (data)
  // ---------- maybe (orange) destinations: price of adding them
  const maybes: MaybeCost[] = [];
  for (const [id, ch] of Object.entries(s.choices)) {
    if (ch !== 'maybe') continue;
    const d = DEST[id]; if (!d) continue;
    if (d.kind === 'country') {
      const coreIds = [...new Set((d.core ?? []).map((k) => DEST[k]?.base ?? k))].filter((k) => DEST[k] && !seq.some((c) => c.id === k));
      if (!coreIds.length) continue;
      const tmp = coreIds.map((k) => buildSingle(DEST[k], s, v));
      let cur = seq.slice(); let curSim = sim;
      for (const c of tmp) { const ins = insertionCost(cur, c, s, v, cache, curSim); const pos = ins.after ? cur.findIndex((x) => x.id === ins.after) + 1 : 0; cur.splice(pos, 0, c); curSim = simulate(cur, s, v, cache); }
      maybes.push({ id, addDays: curSim.totalDays - sim.totalDays, addCost: Math.round(curSim.transport + curSim.stay - sim.transport - sim.stay), season: 'ok', date: '' });
      continue;
    }
    if (d.base) {
      const inRoute = seq.find((c) => c.id === d.base);
      const sd = stayDays(d, selectedActs(d, s), p, v.pace);
      const actCost = d.activities.filter((a) => selectedActs(d, s).includes(a.id)).reduce((t, a) => t + a.cost, 0);
      if (inRoute) {
        const st = sim.stops.find((x) => x.c === inRoute)!;
        maybes.push({ id, addDays: sd.days, addCost: Math.round(sd.days * inRoute.dailyCost + actCost), after: inRoute.id, season: seasonOf(d, parseDate(addDays(p.startDate, st.arrive)).getMonth() + 1), date: addDays(p.startDate, Math.floor(st.arrive)) });
        continue;
      }
      const baseC = buildSingle(DEST[d.base], s, v); baseC.days += sd.days; baseC.actCost += actCost;
      const ins = insertionCost(seq, baseC, s, v, cache, sim);
      maybes.push({ id, ...ins });
      continue;
    }
    const ins = insertionCost(seq, buildSingle(d, s, v), s, v, cache, sim);
    maybes.push({ id, ...ins });
  }

  // ---------- final stops with explanations
  const stops: Stop[] = sim.stops.map((st, i) => {
    const arrive = addDays(p.startDate, Math.floor(st.arrive));
    const leave = addDays(arrive, st.days);
    const leg = sim.legs[i];
    const prevName = leg.a.id === 'home' ? p.home.name : DEST[leg.a.id]?.he;
    const seasonTxt = st.season === 'best' ? 'בדיוק בעונה המומלצת' : st.season === 'ok' ? 'בעונת מעבר — סביר, לא אידאלי' : 'מחוץ לעונה המומלצת';
    let whyDates = `מגיעים ב-${heDate(arrive)}: ${seasonTxt} (מומלץ: ${monthsList(st.c.d.best)}). ${st.c.d.seasonNote}`;
    whyDates += ` ממוקם אחרי ${prevName} (${Math.round(leg.km).toLocaleString()} ק״מ) כדי לצמצם חזרות ונסיעות.`;
    if (st.c.lockStart) whyDates = `התאריך נעול על ידך (${heDate(st.c.lockStart)}). ` + whyDates;
    let whyDays = st.c.whyDays;
    if (st.days !== st.c.days) whyDays += ` הוארך ל-${st.days} ימים כדי להגיע בדיוק לתאריך הנעול של היעד הבא.`;
    const full = stayDays(st.c.d, selectedActs(st.c.d, s), p, v.pace).days + st.c.dayTrips.length;
    if (st.days < full && !st.c.lockDays) whyDays += ` במסלול הזה קוצר ל-${st.days} ימים (מתוך ${full}) כדי לעמוד בזמן/בתקציב; ${st.c.d.stay.why}`;
    else whyDays += ` טווח מומלץ: ${st.c.d.stay.min}–${st.c.d.stay.max} ימים. ${st.c.d.stay.why}`;
    return {
      id: st.c.id, arrive, leave, days: st.days, cost: Math.round(st.days * st.c.dailyCost + st.c.actCost), season: st.season,
      why: st.c.why, whyDates, whyDays, addedAs: st.c.addedAs, dayTrips: st.c.dayTrips, locked: !!(st.c.lockStart || st.c.lockDays),
    };
  });
  const legs: Leg[] = sim.legs.map((l) => ({
    from: l.a.id, to: l.b.id, km: Math.round(l.km), chosen: l.opt,
    alternatives: l.all.filter((o) => o !== l.opt && !(o.mode === l.opt.mode && o.price === l.opt.price)), locked: l.locked,
  }));
  const goodDays = sim.stops.reduce((a, st) => a + (st.season === 'best' ? st.days : st.season === 'ok' ? st.days * 0.5 : 0), 0);
  const allDays = sim.stops.reduce((a, st) => a + st.days, 0) || 1;
  return {
    key: v.key, name: v.name, tagline: v.tagline, stops, legs, totalDays: sim.totalDays, travelHours: Math.round(sim.travelHours),
    cost: { stay: Math.round(sim.stay), transport: Math.round(sim.transport), total: Math.round(sim.stay + sim.transport) },
    seasonScore: Math.round((goodDays / allDays) * 100), flights: sim.flights, excluded, maybes, warnings,
  };
}

function buildSingle(d: Destination, s: AppState, v: Variant): Cand {
  const p = s.profile;
  const acts = selectedActs(d, s);
  const sd = stayDays(d, acts, p, v.pace);
  return {
    id: d.id, d, priority: 'like', days: sd.days, minDays: d.stay.min, dailyCost: dayCost(d, v.stayComfort) * PARTY_SHARE[p.party],
    actCost: d.activities.filter((a) => acts.includes(a.id)).reduce((t, a) => t + a.cost, 0), dayTrips: [], why: [], whyDays: sd.explain,
  };
}
