import { CATEGORIES } from './spending';
import { BOOKINGS, CARD, emptyState, filesOf, newPerson, type AppState, type Choices, type DocumentEntry, type Mark, type Person } from '../state/model';
import { country, place } from './catalog';
import { isDate } from './dates';
import { RATES } from './money';
import { ABOUT, TOPICS, type Answers } from './quiz';
import { MOODS } from './next';
import { questionsOf } from './place-fit';
import { REPEATS } from './reminders';
import type { Route } from './route';

const APP = 'big-trip';
export type Files = Record<string, string>;
export type ReadResult = { ok: true; state: AppState; files: Files; missing: number } | { ok: false };

/** One file with everything: route, answers, reminders and, when asked, the documents themselves. */
export const writeBackup = (state: AppState, files: Files) => JSON.stringify({ app: APP, v: 1, state, files });

type Obj = Record<string, unknown>;
const obj = (x: unknown): Obj | null => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Obj) : null);
const list = (x: unknown): Obj[] => (Array.isArray(x) ? x.map(obj).filter((o): o is Obj => !!o) : []);
const text = (x: unknown, max = 200) => (typeof x === 'string' ? x.slice(0, max) : '');
const flags = (x: unknown) => Object.fromEntries(Object.entries(obj(x) || {}).filter(([, v]) => v === true)) as Record<string, true>;
const oneOf = <T,>(x: unknown, all: readonly T[], or: T) => (all.includes(x as T) ? (x as T) : or);
const strings = (x: unknown) => (Array.isArray(x) ? x.filter((v): v is string => typeof v === 'string') : []);
/** Document ids become file names, so they may hold nothing but letters and digits. */
const safeId = (x: unknown) => (typeof x === 'string' && /^[\w-]{1,40}$/.test(x) ? x : '');

const isSpot = (x: unknown): x is [number, number] => Array.isArray(x) && x.length === 2 && x.every((n) => typeof n === 'number' && Number.isFinite(n)) && Math.abs(x[0]) <= 90 && Math.abs(x[1]) <= 180;

const readFiles = (x: unknown, files: Files): DocumentEntry[] =>
  list(x).filter((d) => safeId(d.id) && files[d.id as string]).map((d) => ({ id: safeId(d.id), kind: text(d.kind, 20), name: text(d.name, 80), type: text(d.type, 60), size: Number(d.size) || 0, date: isDate(d.date) ? d.date : '' }));
const whole = (n: unknown, below: number): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) < below;
const wholes = (x: unknown, below: number) => (Array.isArray(x) ? [...new Set(x.filter((n) => whole(n, below)))] : []);

function readAnswers(x: unknown): Answers {
  const q = obj(x) || {}, yes = obj(q.yes) || {}, more = obj(q.more) || {}, about = obj(q.about) || {}, out: Answers = { yes: {}, more: {}, about: {} };
  for (const t of TOPICS) {
    if (whole(yes[t.id], 2)) out.yes[t.id] = yes[t.id] as 0 | 1;
    const l = wholes(more[t.id], t.more.length);
    if (out.yes[t.id] === 1 && Array.isArray(more[t.id])) out.more[t.id] = l;
  }
  for (const a of ABOUT) {
    const v = about[a.id];
    if (a.many ? Array.isArray(v) : whole(v, a.options.length)) out.about[a.id] = a.many ? wholes(v, a.options.length) : (v as number);
  }
  return out;
}

const readChoices = (p: Obj): Choices => ({
  marks: Object.fromEntries(Object.entries(obj(p.marks) || {}).filter(([k, v]) => (place(k) || country(k)) && whole(v, 5))) as Record<string, Mark>,
  likes: Object.fromEntries(Object.entries(flags(p.likes)).filter(([k]) => { const [a, b] = k.split('/'); return !!place(a)?.sights.some((s) => s.id === b); })),
});
function readPerson(p: Obj, files: Files): Person | null {
  const id = safeId(p.id);
  if (!id) return null;
  const t = obj(p.taste) || {};
  const passports = Array.isArray(p.passports) ? p.passports.filter((x): x is string => x === 'il' || x === 'at') : [];
  return {
    ...newPerson(id, text(p.name, 40)),
    documents: readFiles(p.documents, files),
    have: flags(p.have), packed: flags(p.packed), entry: flags(p.entry),
    ...readChoices(p),
    reminders: list(p.reminders).filter((r) => safeId(r.id) && text(r.name) && isDate(r.date)).map((r) => ({
      id: safeId(r.id), name: text(r.name, 80), date: r.date as string, repeat: oneOf(r.repeat, REPEATS.map((x) => x[0]), ''), lead: oneOf(r.lead, [0, 1, 3, 7], 0), flowers: r.flowers === true, ...(r.israel === true ? { israel: true } : {}), ...(isDate(r.done) ? { done: r.done } : {}),
    })),
    extraPacking: list(p.extraPacking).filter((x) => safeId(x.id) && text(x.name)).map((x) => ({ id: safeId(x.id), name: text(x.name, 80) })),
    ...(obj(p.gear) ? { gear: Object.fromEntries(Object.entries(obj(p.gear)!).filter(([k, v]) => safeId(k) && obj(v)).slice(0, 400).map(([k, v]) => { const o = obj(v)!; return [k, { ...(whole(o.g, 100000) && o.g ? { g: o.g } : {}), ...(whole(o.n, 100) && o.n ? { n: o.n } : {}), ...(o.buy === true ? { buy: true as const } : {}) }]; })) } : {}),
    ...(obj(p.card) ? { card: Object.fromEntries(CARD.map(([k]) => [k, text(obj(p.card)![k], 200)]).filter(([, v]) => v)) } : {}),
    saved: list(p.saved).filter((s) => text(s.name)).map((s) => ({
      id: text(s.id, 40), name: text(s.name), type: text(s.type, 20), country: text(s.country, 40), ...(typeof s.place === 'string' && place(s.place) ? { place: s.place } : {}),
      ...(s.area ? { area: text(s.area) } : {}), ...(s.text ? { text: text(s.text, 1500) } : {}), ...(s.query ? { query: text(s.query, 300) } : {}), ...(isSpot(s.at) ? { at: s.at } : {}),
    })),
    taste: { ...([0, 1, 2].includes(t.money as number) ? { money: t.money as 0 | 1 | 2 } : {}), ...([0, 1, 2, 3].includes(t.leg as number) ? { leg: t.leg as 0 | 1 | 2 | 3 } : {}), ...(typeof t.smallPlanes === 'boolean' ? { smallPlanes: t.smallPlanes } : {}) },
    address: oneOf(p.address, ['f', 'm'] as const, 'f'), passports: passports.length ? passports : ['il'],
    quiz: readAnswers(p.quiz),
    fits: Object.fromEntries(Object.entries(obj(p.fits) || {}).filter((e): e is [string, number[]] => { const x = place(e[0]); return !!x && Array.isArray(e[1]) && e[1].length === questionsOf(x).length + 1 && e[1].every((n) => whole(n, 3)); })),
    diary: list(p.diary).filter((d) => safeId(d.id) && isDate(d.date)).map((d) => ({
      id: safeId(d.id), date: d.date as string, text: text(d.text, 20000), ...(typeof d.place === 'string' && place(d.place) ? { place: d.place } : {}), ...(d.question ? { question: text(d.question, 400) } : {}), photos: readFiles(d.photos, files),
    })),
    next: { mood: strings(obj(p.next)?.mood).filter((m) => MOODS.some((x) => x.id === m)).slice(-3), left: Math.min(400, Math.max(0, Math.round(Number(obj(p.next)?.left)) || 0)), no: strings(obj(p.next)?.no).filter((x) => place(x)).slice(-60) },
    checks: Object.fromEntries(Object.entries(obj(p.checks) || {}).filter(([k, v]) => k.length < 120 && obj(v)).slice(-12).map(([k, v]) => { const o = obj(v)!; return [k, { on: flags(o.on), ...(isDate(o.done) ? { done: o.done } : {}) }]; })),
  };
}

function readRoute(r: Obj): Route {
  const seen = new Set<string>();
  const stops = list(r.stops).filter((x) => typeof x.id === 'string' && place(x.id) && !seen.has(x.id) && seen.add(x.id))
    .map((x) => ({ id: x.id as string, days: Math.min(90, Math.max(1, Math.round(Number(x.days)) || 1)), ...(x.locked === true ? { locked: true } : {}) }));
  const words = (o: unknown) => Object.fromEntries(Object.entries(obj(o) || {}).filter((e): e is [string, string] => typeof e[1] === 'string'));
  return {
    stops, start: isDate(r.start) ? r.start : null, way: words(r.way), ...(obj(r.notes) ? { notes: words(r.notes) } : {}),
    ...(Array.isArray(r.warnings) ? { warnings: r.warnings.filter((x): x is string => typeof x === 'string') } : {}),
  };
}

/** Reads a backup without trusting it: broken parts are dropped, the rest is kept. */
/** A small file that only says where saved places are. It adds to what is on the phone and replaces nothing. */
export function readSpots(raw: string): Record<string, [number, number]> | null {
  try {
    const j = obj(JSON.parse(raw)), l = j?.app === `${APP}-spots` ? obj(j.at) : null;
    return l && Object.fromEntries(Object.entries(l).filter((e): e is [string, [number, number]] => isSpot(e[1])));
  } catch { return null; }
}
/** By name, as the same place has another id on the other phone. */
export const placeSaved = (people: Person[], at: Record<string, [number, number]>) => people.map((p) => ({ ...p, saved: p.saved.map((x) => (Object.hasOwn(at, x.name) ? { ...x, at: at[x.name] } : x)) }));

export function readBackup(raw: string): ReadResult {
  let j: Obj | null;
  try { j = obj(JSON.parse(raw)); } catch { return { ok: false }; }
  const s = obj(j?.state);
  if (!j || j.app !== APP || j.v !== 1 || !s) return { ok: false };
  const files = Object.fromEntries(Object.entries(obj(j.files) || {}).filter((e): e is [string, string] => !!safeId(e[0]) && typeof e[1] === 'string'));
  return clean(s, files);
}

export function clean(s: Obj, files: Files): ReadResult {
  const base = emptyState();
  const raw = list(s.people);
  const people = raw.map((p) => readPerson(p, files)).filter((p): p is Person => !!p);
  if (!people.length) people.push(base.people[0]);
  const state: AppState = {
    ...base, started: s.started === true, people, current: people.some((p) => p.id === s.current) ? (s.current as string) : people[0].id,
    route: readRoute(obj(s.route) || {}), previous: obj(s.previous) ? readRoute(s.previous as Obj) : null,
    favorites: Array.isArray(s.favorites) ? s.favorites.filter((x): x is string => typeof x === 'string' && !!(place(x) || country(x))) : [],
    expenses: list(s.expenses).filter((e) => safeId(e.id) && typeof e.amount === 'number' && e.amount > 0 && RATES[e.currency as string] && isDate(e.date))
      .map((e) => ({ id: safeId(e.id), what: text(e.what, 80), amount: e.amount as number, currency: e.currency as string, date: e.date as string, by: text(e.by, 40), ...(CATEGORIES.some((c) => c[0] === e.cat) ? { cat: e.cat as string } : {}), ...(e.split === true ? { split: true as const } : {}) })),
    budget: typeof s.budget === 'number' && s.budget > 0 ? s.budget : null, level: oneOf(s.level, [0, 1, 2] as const, 1), farRegions: s.farRegions === true,
    ...(obj(s.look) ? { look: { color: oneOf(obj(s.look)!.color, ['green', 'sea', 'pink', 'purple', 'sunset'] as const, 'green'), mode: oneOf(obj(s.look)!.mode, ['auto', 'light', 'dark'] as const, 'auto') } } : {}),
    picks: Object.fromEntries(Object.entries(obj(s.picks) || {}).map(([k, v]) => [k, strings(v).filter((x) => place(k)?.sights.some((q) => q.id === x) || place(k)?.more?.some((q) => `more:${q.en}` === x))] as const).filter(([, v]) => v.length)),
    names: Object.fromEntries(Object.entries(obj(s.names) || {}).filter(([k, v]) => safeId(k) && text(v, 40)).slice(0, 12).map(([k, v]) => [k, text(v, 40)])),
    choices: Object.fromEntries(Object.entries(obj(s.choices) || {}).filter(([k, v]) => safeId(k) && obj(v)).slice(0, 12).map(([k, v]) => [k, readChoices(obj(v)!)])),
    bookings: list(s.bookings).filter((b) => safeId(b.id) && text(b.name)).map((b) => ({ id: safeId(b.id), kind: oneOf(b.kind, BOOKINGS.map((x) => x[0]), 'fly'), name: text(b.name, 80), date: isDate(b.date) ? b.date : null, note: text(b.note, 200), ...(text(b.for, 80) ? { for: text(b.for, 80) } : {}), ...(isDate(b.until) ? { until: b.until } : {}), ...(isDate(b.cancelBy) ? { cancelBy: b.cancelBy } : {}) })),
  };
  const before = raw.reduce((n, p) => n + list(p.documents).length + list(p.diary).reduce((m, d) => m + list(d.photos).length, 0), 0);
  return { ok: true, state, files, missing: before - people.reduce((n, p) => n + filesOf(p).length, 0) };
}
