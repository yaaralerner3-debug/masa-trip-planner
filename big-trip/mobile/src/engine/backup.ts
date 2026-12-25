import { emptyState, newPerson, type AppState, type Person } from '../state/model';
import { country, place } from './catalog';
import { isDate } from './dates';
import { RATES } from './money';
import { REPEATS } from './reminders';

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
/** Document ids become file names, so they may hold nothing but letters and digits. */
const safeId = (x: unknown) => (typeof x === 'string' && /^[\w-]{1,40}$/.test(x) ? x : '');

function readPerson(p: Obj, files: Files): Person | null {
  const id = safeId(p.id);
  if (!id) return null;
  const t = obj(p.taste) || {};
  const passports = Array.isArray(p.passports) ? p.passports.filter((x): x is string => x === 'il' || x === 'at') : [];
  return {
    ...newPerson(id, text(p.name, 40)),
    documents: list(p.documents).filter((d) => safeId(d.id) && files[d.id as string]).map((d) => ({ id: safeId(d.id), kind: text(d.kind, 20), name: text(d.name, 80), type: text(d.type, 60), size: Number(d.size) || 0, date: isDate(d.date) ? d.date : '' })),
    have: flags(p.have), packed: flags(p.packed),
    reminders: list(p.reminders).filter((r) => safeId(r.id) && text(r.name) && isDate(r.date)).map((r) => ({
      id: safeId(r.id), name: text(r.name, 80), date: r.date as string, repeat: oneOf(r.repeat, REPEATS.map((x) => x[0]), ''), lead: oneOf(r.lead, [0, 1, 3, 7], 0), flowers: r.flowers === true, ...(isDate(r.done) ? { done: r.done } : {}),
    })),
    extraPacking: list(p.extraPacking).filter((x) => safeId(x.id) && text(x.name)).map((x) => ({ id: safeId(x.id), name: text(x.name, 80) })),
    saved: list(p.saved).filter((s) => text(s.name)).map((s) => ({
      id: text(s.id, 40), name: text(s.name), type: text(s.type, 20), country: text(s.country, 40), ...(typeof s.place === 'string' && place(s.place) ? { place: s.place } : {}),
      ...(s.area ? { area: text(s.area) } : {}), ...(s.text ? { text: text(s.text, 1500) } : {}), ...(s.query ? { query: text(s.query, 300) } : {}),
    })),
    taste: { ...([0, 1, 2].includes(t.money as number) ? { money: t.money as 0 | 1 | 2 } : {}), ...([0, 1, 2, 3].includes(t.leg as number) ? { leg: t.leg as 0 | 1 | 2 | 3 } : {}), ...(typeof t.smallPlanes === 'boolean' ? { smallPlanes: t.smallPlanes } : {}) },
    address: oneOf(p.address, ['f', 'm'] as const, 'f'), passports: passports.length ? passports : ['il'],
  };
}

/** Reads a backup without trusting it: broken parts are dropped, the rest is kept. */
export function readBackup(raw: string): ReadResult {
  let j: Obj | null;
  try { j = obj(JSON.parse(raw)); } catch { return { ok: false }; }
  const s = obj(j?.state);
  if (!j || j.app !== APP || j.v !== 1 || !s) return { ok: false };
  const files = Object.fromEntries(Object.entries(obj(j.files) || {}).filter((e): e is [string, string] => !!safeId(e[0]) && typeof e[1] === 'string'));
  return clean(s, files);
}

export function clean(s: Obj, files: Files): ReadResult {
  const base = emptyState(), r = obj(s.route) || {}, seen = new Set<string>();
  const raw = list(s.people);
  const people = raw.map((p) => readPerson(p, files)).filter((p): p is Person => !!p);
  if (!people.length) people.push(base.people[0]);
  const stops = list(r.stops).filter((x) => typeof x.id === 'string' && place(x.id) && !seen.has(x.id) && seen.add(x.id))
    .map((x) => ({ id: x.id as string, days: Math.min(90, Math.max(1, Math.round(Number(x.days)) || 1)), ...(x.locked === true ? { locked: true } : {}) }));
  const strings = (o: unknown) => Object.fromEntries(Object.entries(obj(o) || {}).filter((e): e is [string, string] => typeof e[1] === 'string'));
  const state: AppState = {
    ...base, started: s.started === true, people, current: people.some((p) => p.id === s.current) ? (s.current as string) : people[0].id,
    route: {
      stops, start: isDate(r.start) ? r.start : null, way: strings(r.way), ...(obj(r.notes) ? { notes: strings(r.notes) } : {}),
      ...(Array.isArray(r.warnings) ? { warnings: r.warnings.filter((x): x is string => typeof x === 'string') } : {}),
    },
    favorites: Array.isArray(s.favorites) ? s.favorites.filter((x): x is string => typeof x === 'string' && !!(place(x) || country(x))) : [],
    expenses: list(s.expenses).filter((e) => safeId(e.id) && typeof e.amount === 'number' && e.amount > 0 && RATES[e.currency as string] && isDate(e.date))
      .map((e) => ({ id: safeId(e.id), what: text(e.what, 80), amount: e.amount as number, currency: e.currency as string, date: e.date as string, by: text(e.by, 40) })),
    budget: typeof s.budget === 'number' && s.budget > 0 ? s.budget : null, level: oneOf(s.level, [0, 1, 2] as const, 1), farRegions: s.farRegions === true,
  };
  const before = raw.reduce((n, p) => n + list(p.documents).length, 0);
  return { ok: true, state, files, missing: before - people.reduce((n, p) => n + p.documents.length, 0) };
}
