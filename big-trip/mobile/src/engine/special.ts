import data from '../data/special.json';
import type { Mark } from '../state/model';
import { country, FAR_REGIONS, place, places, type Place, type Sight } from './catalog';
import { matches, type Match, type Traveller } from './match';
import { entryProblem, riskyNow } from './planner';
import type { Route } from './route';

const PICK = data.pick as Record<string, string>, COMMON = new Set(data.common);
/** The one attraction a place is known for. `only`: a named thing that exists nowhere else, and not something good that other places have too. */
export function special(p: Place): { sight: Sight; only: boolean } {
  return { sight: p.sights.find((s) => s.id === PICK[p.id]) ?? p.sights[0], only: !COMMON.has(p.id) };
}

/** From here a place gets a star. */
export const STAR = 80;
const tops = new WeakMap<object, number>();
/** 0 to 100, next to the place that fits this person most. Before there are answers there is nothing to compare, so there is no number. */
export function fitPercent(m: Match, all: ReturnType<typeof matches>, known: boolean): number | null {
  if (!known) return null;
  let top = tops.get(all);
  if (top === undefined) { const list = [...all.values()].flatMap((c) => c.places.map((x) => x.score)).sort((a, b) => b - a); tops.set(all, (top = Math.max(0.5, list[Math.floor(list.length * 0.02)] ?? 1))); }
  return Math.max(5, Math.min(100, Math.round((m.score / top) * 100)));
}
export const isStar = (percent: number | null) => percent !== null && percent >= STAR;

/** Under this part of the best matches, a place is not in this person's style. */
export const ODD = 0.33;
const bases = new WeakMap<object, number>();
/** How much a place is this person's style, 0 to 1. The season is left out: a wrong month is not a wrong character. */
export function styleOf(m: Match, all: ReturnType<typeof matches>): number {
  let top = bases.get(all);
  if (top === undefined) { const list = [...all.values()].flatMap((c) => c.places.map((x) => x.base)).sort((a, b) => b - a); bases.set(all, (top = Math.max(0.5, list[Math.floor(list.length * 0.02)] ?? 1))); }
  return m.base / top;
}
/** At least this part of the guides has to name it before we say that many people call it a must. */
export const isFamous = (p: Place) => !!p.famous && p.famous[0] >= 3 && p.famous[0] / p.famous[1] >= 0.6;
/** Many call it a must, and the answers say it is not this person's style. A question, not a no. */
export const isQuestion = (m: Match, all: ReturnType<typeof matches>, known: boolean) => known && isFamous(m.place) && styleOf(m, all) < ODD;

/** Hearts on attractions are kept by "place/attraction". */
export const likeKey = (p: Place, s: Sight) => `${p.id}/${s.id}`;
export const likedIn = (p: Place, likes: Record<string, true>) => p.sights.filter((s) => likes[likeKey(p, s)]);

/** What an attraction is, by the words in its name. The word shown is the first one. */
const THINGS: [string, RegExp][] = [
  ['מפל', /מפל/], ['מערה', /מער(ה|ת|ות)(?!ב)/], ['טרסות אורז', /טרסות|שדות (ה)?אורז/], ['הר געש', /מכתש|הר געש|לוע|אייג'ן|ברומו/], ['אגם', /אגם|אגמי|לגונ/], ['זריחה או שקיעה', /זריחה|שקיעה/],
  ['מקדש', /מקדש|פגוד|וואט |ואט |סטופ|מנזר/], ['שוק', /שוק|בזאר/], ['מבצר או עיר עתיקה', /מבצר|מצודה|חומ(ת|ות|ה)|העיר העתיקה|ארמון|העיר הישנה/], ['שייט בנהר', /סירת|רפסוד|קיאק|בנהר|קאנו|טיובינג|הצף/], ['שייט באיים', /שייט (שני?רקול|איים|ארבעת|האיים|יום)|לאיים|איי /],
  ['שנורקל או צלילה', /שנ[וי]*רקול|שנורקל|צליל|שונית/], ['מנטות', /מנט(ות|ה)/], ['צבי ים', /צב(ים|י ים)/], ['פילים', /פיל(ים)( |$)|פילים/], ['קופי אדם', /אורנגאוטנ|גיבונ/], ['ספארי', /ספארי|חיות בר/], ['פינגווינים', /פינגווינ/], ['קואלות', /קואלות/],
  ['לולאת אופנוע', /קטנוע|אופנוע|Easy Rider|רכיבה בלולאה|נסיעה בלולאה/], ['אופניים', /אופניים/], ['גלישה', /גלישה/], ['טיפוס', /טיפוס (סלעים|ל?סלע)/], ['פסגה', /פסג(ה|ת)|פיק/], ['לילה בכפר', /הומסטיי|לילה ב(כפר|בית)|לינה ב(כפר|יורט|מקדש)|יורט|על כלונסאות/], ['סוסים', /סוס/], ['קרחון', /קרחון/],
  ['אוכל', /אוכל|הוקר|Hawker/], ['בישול', /בישול/], ['קפה או תה', /קפה|תה( |$)/], ['מעיינות חמים', /מעיינות|אונסן|חמים/], ['דיונות', /דיונ|מדבר/], ['ים עננים', /עננים/], ['זוהר בחושך', /פלנקטון|תולעי הזוהר/], ['גשר', /גשר/], ['קניון', /קניון|ערוץ/], ['יער', /יער|ג'ונגל|ג׳ונגל/], ['חוף', /חוף|חופי|ביץ/], ['מסיבה', /מסיב/], ['קברים', /קבר|קבורה/], ['היסטוריה של מלחמה', /מלחמה|מנהרות|ההרג|כלא|השלום/], ['אמנות רחוב', /אמנות רחוב|ציורי קיר/], ['מוזיאון', /מוזיאון/], ['כפר מסורתי', /כפר(י)? (מסורתי|עתיק|האנוק|ההאנוק)|האנוק/], ['צוקים', /צוק(ים|י)/], ['קניונינג', /קניונינג|סנפלינג/], ['כפר דייגים', /דייגים/],
];
/** A view or a boat says how, and not what, so they come after everything else in the name. */
const SOFT = new Set(['זריחה או שקיעה', 'שייט בנהר', 'שייט באיים', 'גשר', 'חוף', 'יער']);
/** The things in a name, the main one first: whatever is written first. */
const KIND = new Map(Object.entries(data.kinds as Record<string, string>).map(([p, k]) => [PICK[p], k]));
const known = new WeakMap<Sight, string[]>();
const thingsOf = (s: Sight) => { let l = known.get(s); if (!l) known.set(s, (l = readThings(s))); return l; };
const readThings = (s: Sight): string[] => [...new Set([...(KIND.has(s.id) ? [KIND.get(s.id)!] : []), ...THINGS.map(([n, r]) => ({ n, at: s.name.search(r) })).filter((x) => x.at >= 0).sort((a, b) => Number(SOFT.has(a.n)) - Number(SOFT.has(b.n)) || a.at - b.at).map((x) => x.n)])];
/** Tags that say what you do there, unlike "nature", which almost everything has. */
const DOES = new Set(['trekking', 'diving', 'surf', 'wildlife', 'motorbike', 'cooking', 'party']);

/** How much two attractions are the same style. One shared tag says too little, unless it is all there is. */
const tags2 = (want: string[], s: Sight) => { const n = want.filter((t) => s.tags.includes(t)).length; return n >= Math.min(2, want.length) ? n : 0; };

export type Instead = { place: Place; sight: Sight; /** What the two share, in a word or two. */ like: string; /** Not the same thing, only the same style. */ loose?: true };
type Ask = { me: Traveller & { passports: string[] }; route: Route; month: number | null; far: boolean };
/** Other places with the same kind of thing, for someone who wants the attraction and not the place around it. */
export function instead(from: Place, loved: Sight[], q: Ask, limit = 3): Instead[] {
  const all = matches(q.me, q.month), inRoute = new Set(q.route.stops.map((s) => s.id)), lands = new Set(q.route.stops.map((s) => place(s.id)!.country)), marks = q.me.marks as Record<string, Mark | undefined>, out: (Instead & { v: number })[] = [];
  const found = new Set<string>(), want = loved.map((s) => ({ things: thingsOf(s), tags: s.tags.filter((t) => DOES.has(t)), all: s.tags }));
  for (const p of places) {
    const land = country(p.country)!, near = lands.has(p.country) || p.country === from.country;
    if (p.id === from.id || inRoute.has(p.id) || marks[p.id] !== undefined && marks[p.id] !== 2) continue;
    if (land.noEntry && !(q.me.passports.includes('at') && land.austrian?.ok)) continue;
    if (!near && (entryProblem({ ...land, noEntry: undefined }) || riskyNow(land) || (FAR_REGIONS.has(land.region) && !q.far))) continue;
    const m = all.get(p.country)!.places.find((x) => x.place.id === p.id)!;
    let best: (Instead & { v: number }) | null = null, loose: (Instead & { v: number }) | null = null;
    for (const s of p.sights) {
      const has = thingsOf(s);
      for (const w of want) {
        const same = w.things.filter((t) => has.includes(t)), tags = w.tags.filter((t) => s.tags.includes(t));
        if (tags2(w.all, s) && (!loose || tags2(w.all, s) + Number(s.must) > tags2(w.all, loose.sight) + Number(loose.sight.must))) loose = { place: p, sight: s, like: '', loose: true, v: -100 + tags2(w.all, s) * 1.2 + Math.max(-1, m.score * 0.4) + (p.country === from.country ? 0.8 : near ? 0.5 : 0) + (p.kind === from.kind ? 0.8 : 0) };
        // The main thing has to be there too. Only an attraction whose name says nothing is compared by what you do there.
        if (w.things.length ? !has.includes(w.things[0]) : !tags.length) continue;
        const v = same.length * 1.5 + (has[0] === w.things[0] ? 1.5 : 0) + tags.length * 0.5 + (s.must ? 0.8 : 0) + Math.max(-1, Math.min(2, m.score * 0.25)) + (p.country === from.country ? 0.8 : near ? 0.5 : 0);
        if (!best || v > best.v) best = { place: p, sight: s, like: w.things[0] ?? '', v };
      }
    }
    if (best) { out.push(best); found.add(p.id); } else if (loose) out.push(loose);
  }
  // Something that is only in the same style is shown when there is nothing closer.
  return out.filter((x) => !found.size || found.has(x.place.id)).sort((a, b) => b.v - a.v).slice(0, limit).map(({ v: _, ...x }) => x);
}
