import type { SavedSpot } from '../state/model';
import { country, FAR_REGIONS, place, type Place } from './catalog';
import { distance, roadEstimate } from './geo';
import { BEEN, matches, NO, seasonIn, type Match, type Traveller } from './match';
import { judge } from './place-fit';
import { entryProblem, riskyNow } from './planner';
import { isKnown } from './quiz';
import type { Route, Season } from './route';
import { joined, middle, pick, ways } from './ways';

/** What next: from where they are now, one good step at a time. Plain arithmetic over what is saved in the phone. */
export type Mood = { id: string; name: string; tags: string[]; /** The quiz photo that shows it. */ photo: string };
export const MOODS: Mood[] = [
  { id: 'sea', name: 'ים וחופים', tags: ['beach'], photo: 'beach' }, { id: 'wild', name: 'טבע והרים', tags: ['nature', 'trekking'], photo: 'trek' },
  { id: 'calm', name: 'שקט ולנוח', tags: ['relax', 'spiritual'], photo: 'calm' }, { id: 'fun', name: 'אנשים ומסיבות', tags: ['party'], photo: 'night' },
  { id: 'food', name: 'עיר ואוכל', tags: ['city', 'food'], photo: 'food' }, { id: 'adv', name: 'אדרנלין', tags: ['adventure', 'motorbike', 'surf'], photo: 'adv' },
  { id: 'dive', name: 'מתחת למים', tags: ['diving'], photo: 'dive' }, { id: 'old', name: 'תרבות והיסטוריה', tags: ['culture', 'history'], photo: 'culture' },
  { id: 'learn', name: 'ללמוד משהו', tags: ['courses', 'cooking'], photo: 'course' }, { id: 'odd', name: 'משהו שונה', tags: ['unique', 'wildlife'], photo: 'unique' },
];
export const LEFT: [days: number, name: string][] = [[7, 'שבוע'], [14, 'שבועיים'], [30, 'חודש'], [90, 'שלושה חודשים'], [180, 'חצי שנה'], [0, 'עוד לא יודעים']];
export const TURNS = [['near', 'פחות דרך'], ['cheap', 'יותר זול'], ['same', 'להישאר במדינה'], ['out', 'מדינה אחרת'], ['wow', 'להפתיע אותי']] as const;
export type Turn = (typeof TURNS)[number][0];
/** What is kept between visits. Up to three moods, days left (0 = unknown), and places not to offer again. */
export type NextWish = { mood: string[]; left: number; no: string[] };
export const noWish = (): NextWish => ({ mood: [], left: 0, no: [] });

export type NextAsk = {
  person: Traveller & { saved: SavedSpot[]; fits: Record<string, number[]> }; route: Route;
  /** Where they are, or null when still at home. */
  at: string | null; month: number | null; wish: NextWish; turns: Turn[]; level: 0 | 1 | 2; farRegions: boolean;
};
export type Offer = { place: Place; match: Match; days: number; score: number; moods: string[]; season: Season; saved: number; /** Minutes door to door. Null when unknown. */ road: number | null; estimate: boolean };

function roadTo(a: Place, b: Place, taste: Traveller['taste']): Pick<Offer, 'road' | 'estimate'> & { weight: number } {
  const w = pick(ways(a, b, taste)), known = w?.time ? middle(w.time) : null;
  if (known !== null) return { road: known, estimate: false, weight: known };
  if (joined(a, b)) { const r = roadEstimate(a.at, b.at).min; return { road: r, estimate: true, weight: r }; }
  // Across water or a border with nothing known: only the order of the offers uses this number, and it is never shown.
  return { road: null, estimate: true, weight: 330 + distance(a.at, b.at) / 11 };
}

export function offers(q: NextAsk): Offer[] {
  const p = q.person, here = q.at ? place(q.at) : undefined, all = matches(p, q.month), known = isKnown(p), has = new Set(q.route.stops.map((s) => s.id)), out: Offer[] = [];
  const top = Math.max(0.01, ...[...all.values()].flatMap((c) => c.places.map((m) => m.base)));
  const calm = q.wish.mood.includes('calm'), green = ['calm', 'wild', 'sea'].some((k) => q.wish.mood.includes(k)), turn = (t: Turn) => q.turns.includes(t);
  for (const c of all.values()) {
    const land = c.country, mark = p.marks[land.id], home = here?.country === land.id, asked = mark === 0 || mark === 1 || q.route.stops.some((s) => place(s.id)?.country === land.id);
    if (!land.info || mark === NO || mark === BEEN) continue;
    if (!home && !asked && (entryProblem(land) || riskyNow(land) || (FAR_REGIONS.has(land.region) && !q.farRegions && country(here?.country ?? '')?.region !== land.region))) continue;
    if (here && ((turn('same') && !home) || (turn('out') && home))) continue;
    for (const m of c.places) {
      const x = m.place, fit = p.fits[x.id] ? judge(x, p.fits[x.id]) : null;
      if (x.id === q.at || has.has(x.id) || q.wish.no.includes(x.id) || p.marks[x.id] === NO || p.marks[x.id] === BEEN || fit?.value === 0) continue;
      const days = fit?.days || x.days[1];
      if (q.wish.left && days > q.wish.left) continue;
      const moods = MOODS.filter((k) => q.wish.mood.includes(k.id) && k.tags.some((t) => x.tags.includes(t))).map((k) => k.name), saved = p.saved.filter((s) => s.place === x.id).length, season = seasonIn(x, q.month);
      const strong = Math.min(5, 1 + x.sights.filter((s) => s.must).length) / 5;
      const score = (q.wish.mood.length ? (moods.length / q.wish.mood.length) * 1.5 : 0) + (known ? (Math.max(0, m.base) / top) * 1.1 : 0) + strong * (turn('wow') ? -0.5 : 0.6)
        + (season === 'good' ? 0.45 : season === 'bad' ? -1.1 : 0) + (saved ? 0.25 : 0) + (p.marks[x.id] === 0 ? 0.8 : p.marks[x.id] === 1 ? 0.4 : 0) + (mark === 0 ? 0.6 : mark === 1 ? 0.3 : 0) + (fit?.value === 2 ? 0.5 : 0)
        - (turn('cheap') ? land.info.cost[q.level] / 60 : 0) - (calm && x.tags.includes('party') ? 0.7 : 0) - (green && x.kind === 'city' ? 0.45 : 0) + (turn('wow') && !saved ? 0.3 : 0);
      out.push({ place: x, match: m, days, score, moods, season, saved, road: null, estimate: true });
    }
  }
  out.sort((a, b) => b.score - a.score);
  if (!here) return out.slice(0, 40);
  // The road is counted only for places that could win: the strongest ones and the nearest ones.
  const near = [...out].sort((a, b) => distance(here.at, a.place.at) - distance(here.at, b.place.at)).slice(0, 22);
  return [...new Set([...out.slice(0, 30), ...near])].map((o) => {
    const { weight, ...r } = roadTo(here, o.place, p.taste), h = weight / 60;
    return { ...o, ...r, score: o.score - (h * 0.1 + h / o.days / 7) * (turn('near') ? 2.4 : 1) * (q.wish.left && q.wish.left <= 14 ? 1.7 : 1) };
  }).sort((a, b) => b.score - a.score);
}
/** A few that differ from each other, and not three towns of the same kind. */
export function different(list: Offer[], n = 3): Offer[] {
  const out: Offer[] = [], left = [...list];
  const value = (x: Offer) => x.score - out.reduce((s, y) => s + (y.place.country === x.place.country ? 0.18 : 0) + (y.place.tags[0] === x.place.tags[0] ? 0.15 : 0), 0);
  while (out.length < n && left.length) { left.sort((a, b) => value(b) - value(a)); out.push(left.shift()!); }
  return out;
}
export function whyOffer(o: Offer): string {
  const all = [...new Set([...o.moods, ...o.match.why])].slice(0, 3), out: string[] = [];
  if (all.length) out.push(`${o.moods.length ? 'כי בא לך' : 'כי אהבת'} ${all.join(', ')}.`);
  if (o.saved) out.push(o.saved === 1 ? 'שמור אצלך שם מקום אחד.' : `שמורים אצלך שם ${o.saved} מקומות.`);
  return out.join(' ') || 'אחד המקומות המרכזיים באזור.';
}
/** Puts a place right after where they are. When something later is locked, it goes after it, so no locked date moves. */
export function insertNext(r: Route, id: string, at: string | null, days: number): { route: Route; late: boolean } {
  const p = place(id);
  if (!p || r.stops.some((s) => s.id === id)) return { route: r, late: false };
  let stops = r.stops;
  if (at && !stops.length) stops = [{ id: at, days: place(at)!.days[1] }];
  const i = at ? stops.findIndex((s) => s.id === at) : -1, spot = at ? (i < 0 ? stops.length : i + 1) : 0, locked = stops.reduce((n, s, k) => (s.locked ? k : n), -1), to = Math.max(spot, locked + 1);
  return { route: { ...r, stops: [...stops.slice(0, to), { id, days: Math.max(1, days) }, ...stops.slice(to)] }, late: to > spot };
}
