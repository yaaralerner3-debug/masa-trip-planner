import data from '../data/ways.json';
import { country, type LatLon, type Place } from './catalog';
import { distance, roadEstimate } from './geo';
import { formatNumber, toShekels } from './money';

export type Mode = 'fly' | 'night' | 'bus' | 'van' | 'train' | 'ntrain' | 'ferry' | 'car';
export type Range = [number, number];
export type Step = { name: string; min: number; main?: boolean; ours?: boolean; estimate?: boolean };
export type Way = {
  mode: Mode; steps: Step[] | null;
  /** Door to door, minutes. */ time: Range | null;
  /** Shekels for two. */ price: Range | null;
  ride: number; sleeps?: boolean; night?: boolean; url?: string; note?: string; checked: string; airports?: [string, string];
  flight?: { airline: string; stops: number; date: string }; small?: boolean; km?: number; estimate?: boolean; guess?: boolean;
  best?: boolean; only?: boolean; fastest?: boolean; cheapest?: boolean; long?: boolean; score?: number;
};
/** 0 cheap, 1 middle, 2 comfortable. leg: longest ride, 0 = 4h, 1 = 8h, 2 = 12h, 3 = any. */
export type Taste = { money?: 0 | 1 | 2; leg?: 0 | 1 | 2 | 3; smallPlanes?: boolean };

type Row = { mode: Mode; min: number; max: number; lo: number; hi: number; cur: string; url: string; note?: string; wholeCar?: boolean; checked?: string };
type Flight = { usd: number; min: number; airline: string; stops: number; date: string; checked?: string };
const LEGS = data.legs as unknown as Record<string, Row[]>;
const FLIGHTS = data.flights as unknown as Record<string, Flight>;
const AIRPORTS = data.airports as unknown as Record<string, { at: LatLon; small?: boolean }>;
const NEAR = data.near as Record<string, string[]>;
const BOAT = new Set(data.boat);
const ISLAND = data.island as Record<string, string>;
const NAMES = data.nameOf as Record<string, string>;
export const CHECKED = '2026-12-24';

const MODE_NAMES: Record<Mode, string> = { fly: 'טיסה', night: 'סליפר באס', bus: 'אוטובוס', van: 'מיניוואן', train: 'רכבת', ntrain: 'רכבת לילה', ferry: 'מעבורת', car: 'נהג פרטי' };
/** Minutes we add: getting there and waiting, then from the station to the bed. */
const PADS: Record<Exclude<Mode, 'fly' | 'car'>, Range> = { night: [45, 20], bus: [45, 20], train: [45, 20], ntrain: [45, 20], ferry: [30, 20], van: [15, 10] };

type Fare = { lo: number; hi: number; cur: string; url: string; note: string };
/** Taxi app tariffs, only where one was found. */
const FARES: Record<string, (km: number, min: number) => Fare> = {
  kyrgyzstan: (k) => ({ lo: 60 + 17.5 * k, hi: 60 + 17.5 * k, cur: 'KGS', url: 'https://gobytaxi.com/asia/kyrgyzstan/bishkek', note: 'הערכה לפי תעריף מונית בעיר. בדרכי הרים וג׳יפ משלמים יותר, אז סוגרים מחיר לרכב מראש' }),
  vietnam: (k, m) => ({ lo: 28473 + Math.max(0, k - 2) * 9818 + m * 442, hi: 33382 + Math.max(0, k - 2) * 12764 + m * 442, cur: 'VND', url: 'https://www.grab.com/vn/en/blog/driver/thongtindichvu/', note: 'הערכה לפי תעריף Grab ל־2026 בהאנוי ובהו צ׳י מין, מרכב רגיל עד רכב גדול. בנסיעה ארוכה סוגרים מחיר מראש' }),
  philippines: (k, m) => ({ lo: 65 + 15 * k + 2 * m, hi: 65 + 15 * k + 2 * m, cur: 'PHP', url: 'https://totalcalchub.com/ph/financial/grab-price-calculator', note: 'הערכה לפי מחשבון לא רשמי של Grab' }),
};

export const modeName = (w: Pick<Way, 'mode'>, countryId?: string) => {
  if (w.mode !== 'car' || !countryId) return MODE_NAMES[w.mode];
  if (['australia', 'new-zealand'].includes(countryId)) return 'רכב שכור';
  const app = country(countryId)?.rides[0];
  return app ? `${app} או נהג פרטי` : 'נהג פרטי';
};
export const legKey = (a: string, b: string) => `${a}~${b}`;
const station = (id: string) => (id === 'angkor-wat' ? 'siem-reap' : id);
/** Can one drive from a to b without a boat or a border. */
export const joined = (a: Place, b: Place) => a.country === b.country && !BOAT.has(a.id) && !BOAT.has(b.id) && ISLAND[a.id] === ISLAND[b.id];
/** Land borders that are shut to travellers, so only a plane is offered. Thailand and Cambodia: shut since June 2025, checked 1.1.2027. */
const SHUT = [['thailand', 'cambodia']];
const shut = (a: Place, b: Place) => SHUT.some((p) => p.includes(a.country) && p.includes(b.country) && a.country !== b.country);
const forTwo = (lo: number, hi: number, cur: string): Range => [toShekels(lo, cur), toShekels(hi, cur)];
export const middle = (r: Range) => (r[0] + r[1]) / 2;

/** Every way we know from a to b, the recommended one first. Whatever is not known stays null. */
export function ways(a: Place, b: Place, taste: Taste = {}): Way[] {
  if (a.id === b.id) return [];
  const rows = (LEGS[legKey(station(a.id), station(b.id))] || LEGS[legKey(station(b.id), station(a.id))] || []).filter((r) => r.mode === 'fly' || !shut(a, b));
  const out: Way[] = [];
  const abroad = a.country !== b.country;
  for (const r of rows) {
    if (r.mode === 'car' || r.mode === 'fly') continue;
    const [before, after] = PADS[r.mode];
    const night = r.mode === 'night' || r.mode === 'ntrain';
    const known = r.min > 0;
    out.push({
      mode: r.mode, night, ride: r.max, sleeps: night && (r.min + r.max) / 2 >= 420, url: r.url, note: r.note || undefined, checked: r.checked ?? CHECKED,
      steps: known ? [{ name: 'להגיע ולחכות', min: before, ours: true }, { name: MODE_NAMES[r.mode], min: (r.min + r.max) / 2, main: true }, { name: 'למלון', min: after, ours: true }] : null,
      time: known ? [r.min + before + after, r.max + before + after] : null,
      price: r.hi ? forTwo(r.lo * 2, r.hi * 2, r.cur) : null,
    });
  }
  const plane = flight(a, b, rows.find((r) => r.mode === 'fly'), abroad);
  if (plane) out.push(plane);
  const car = drive(a, b, rows.find((r) => r.mode === 'car'));
  if (car) out.push(car);
  return rank(out, taste);
}

function flight(a: Place, b: Place, row: Row | undefined, abroad: boolean): Way | null {
  const from = NEAR[a.id] || [], to = NEAR[b.id] || [];
  let known: Flight | null = null, pa = from[0], pb = to[0];
  search: for (const x of from) for (const y of to) {
    const f = FLIGHTS[`${x}-${y}`] || FLIGHTS[`${y}-${x}`];
    if (f) { known = f; pa = x; pb = y; break search; }
  }
  const km = distance(a.at, b.at);
  if (!pa || !pb || pa === pb || !(known || row || km > 300 || (!joined(a, b) && km > 120))) return null;
  const boatA = BOAT.has(a.id), boatB = BOAT.has(b.id), boat = boatA || boatB;
  const d1 = roadEstimate(a.at, AIRPORTS[pa].at), d2 = roadEstimate(AIRPORTS[pb].at, b.at);
  const far = (!boatA && d1.km > 150) || (!boatB && d2.km > 150);
  const air = row?.min || known?.min;
  const base: Way = {
    mode: 'fly', airports: [pa, pb], steps: null, time: null, ride: 0, checked: row?.checked ?? known?.checked ?? CHECKED, url: row?.url,
    price: row?.hi ? forTwo(row.lo * 2, row.hi * 2, row.cur) : known ? forTwo(known.usd * 2, known.usd * 2, 'USD') : null,
    flight: known && !row ? { airline: known.airline, stops: known.stops, date: known.date } : undefined,
    note: row?.note || (shut(a, b) ? 'הגבול היבשתי סגור, אז רק בטיסה' : boat ? 'צריך גם סירה בין השדה למקום, והזמן שלה עוד לא ידוע' : far ? 'השדה רחוק, וזמן הדרך אליו עוד לא ידוע' : undefined),
  };
  if (boat || far || !air) return base;
  const steps: Step[] = [
    { name: `לשדה ${pa}`, min: d1.min, estimate: true }, { name: 'צ׳ק־אין', min: abroad ? 180 : 120, ours: true }, { name: 'באוויר', min: air, main: true },
    { name: 'לצאת', min: 45, ours: true }, { name: 'למלון', min: d2.min, estimate: true },
  ];
  const total = steps.reduce((s, x) => s + x.min, 0);
  return { ...base, steps, time: [total, total], ride: air, small: !!(AIRPORTS[pa].small && AIRPORTS[pb].small) };
}

function drive(a: Place, b: Place, row: Row | undefined): Way | null {
  if (!row && !(joined(a, b) && distance(a.at, b.at) < 700)) return null;
  const r = roadEstimate(a.at, b.at);
  const fare = row?.hi ? null : FARES[a.country]?.(r.km, r.min);
  // Our road estimate is good enough for a rough fare, not for a promised time.
  const min: Range | null = row?.min ? [row.min, row.max] : null;
  return {
    mode: 'car', km: r.km, estimate: true, ride: min ? min[1] : r.min, checked: row?.checked ?? CHECKED, guess: !!fare,
    steps: min && [{ name: 'ברכב', min: middle(min), main: true }], time: min && [min[0] + 10, min[1] + 10],
    price: row?.hi ? forTwo(row.lo, row.hi, row.cur) : fare ? forTwo(fare.lo, fare.hi, fare.cur) : null,
    url: row?.url || fare?.url, note: [row?.note, fare?.note].filter(Boolean).join('. ') || undefined,
  };
}

/** One pick out of all: money plus time, by the traveller's own taste. */
function rank(list: Way[], taste: Taste): Way[] {
  const hour = [12, 25, 60][taste.money ?? 1];
  const limit = [240, 480, 720, 1e9][taste.leg ?? 2];
  const full = list.filter((w) => w.time && w.price);
  for (const w of full) {
    const sleeps = !!w.sleeps && (taste.leg === 3 || taste.leg === undefined);
    w.long = w.ride > limit && !sleeps;
    w.score = middle(w.price!) + ((2 * hour * middle(w.time!)) / 60) * (sleeps ? 0.45 : 1) + (w.long ? 250 + w.ride - limit : 0) + (w.small && taste.smallPlanes === false ? 400 : 0);
  }
  const least = (l: Way[], f: (w: Way) => number) => l.reduce((x, y) => (f(y) < f(x) ? y : x));
  if (full.length > 1) least(full, (w) => w.score!).best = true;
  else if (full[0]) full[0].only = true;
  // More than half a day on the road, when there is a plane: the plane. Unless sleeping on the way is what was asked for.
  const best = list.find((w) => w.best || w.only), plane = list.find((w) => w.mode === 'fly' && w.time);
  if (best && plane && best !== plane && taste.leg !== 3 && middle(best.time!) > 720) { delete best.best; delete best.only; plane.best = true; }
  const timed = list.filter((w) => w.time), priced = list.filter((w) => w.price);
  if (timed.length > 1) least(timed, (w) => middle(w.time!)).fastest = true;
  if (priced.length > 1) least(priced, (w) => middle(w.price!)).cheapest = true;
  const n = (v: unknown) => (v ? 1 : 0);
  return list.sort((a, b) => n(b.best) - n(a.best) || n(b.time && b.price) - n(a.time && a.price) || n(b.time) - n(a.time) || (a.score || 0) - (b.score || 0));
}

/** What to show in a list: the traveller's choice, else the recommendation. */
/** What to take. When no way has both a time and a price, the quickest one whose time is known. */
export const pick = (list: Way[], chosen?: string) => list.find((w) => w.mode === chosen) || list.find((w) => w.best || w.only)
  || list.filter((w) => w.time).sort((a, b) => middle(a.time!) - middle(b.time!))[0];

export function formatMinutes(min: number): string {
  const r = min < 90 ? Math.max(5, Math.round(min / 5) * 5) : Math.round(min / 30) * 30;
  if (r < 60 || (r > 60 && r < 90)) return `${r} דקות`;
  const h = Math.floor(r / 60), half = r % 60 ? ' וחצי' : '';
  return h === 1 ? `שעה${half}` : h === 2 ? `שעתיים${half}` : `${h}${half} שעות`;
}
export function formatRange([lo, hi]: Range): string {
  const a = formatMinutes(lo), b = formatMinutes(hi);
  if (a === b) return a;
  const unit = b.split(' ').pop()!;
  return `${a.endsWith(` ${unit}`) ? a.slice(0, -unit.length - 1) : a} עד ${b}`;
}
export function formatPrice([lo, hi]: Range): string {
  const f = (v: number) => formatNumber(v < 200 ? Math.round(v / 5) * 5 : Math.round(v / 10) * 10);
  return `${f(lo) === f(hi) ? f(lo) : `${f(lo)} עד ${f(hi)}`}\u00a0₪`;
}
/** Why this one, in a sentence. */
export function reason(w: Way, list: Way[]): string {
  const fast = list.find((x) => x.fastest), cheap = list.find((x) => x.cheapest), out: string[] = [];
  if (w.fastest && w.cheapest) out.push('גם הכי מהיר וגם הכי זול');
  else if (w.cheapest) out.push(`הכי זול${fast && fast !== w && w.time ? `, וארוך מ${MODE_NAMES[fast.mode]} בכ־${formatMinutes(Math.max(5, middle(w.time) - middle(fast.time!)))}` : ''}`);
  else if (w.fastest) out.push(`הכי מהיר${cheap && cheap !== w && w.price ? `, ועולה כ־${formatPrice([middle(w.price) - middle(cheap.price!), middle(w.price) - middle(cheap.price!)])} יותר מ${MODE_NAMES[cheap.mode]}` : ''}`);
  else out.push('האיזון הכי טוב בין זמן למחיר');
  if (w.sleeps) out.push('ישנים בדרך וחוסכים לילה במלון');
  return `${out.join('. ')}.`;
}

const slug = (p: Place) => NAMES[p.id] || p.id.replace(/-(loop|circuit|trek|base-camp|city|tour|wat)\b/g, '');
const mapName = (p: Place) => `${slug(p).replace(/-/g, ' ')}, ${country(p.country)?.en}`;
/** Where to book or check now. No personal detail is ever part of these links. */
export function links(w: Way, a: Place, b: Place, date?: string | null): { name: string; url: string }[] {
  const maps = (mode: string) => ({ name: 'גוגל מפות', url: `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(mapName(a))}&destination=${encodeURIComponent(mapName(b))}&travelmode=${mode}` });
  if (w.mode === 'fly' && w.airports) {
    const [x, y] = w.airports;
    return [
      { name: 'Google Flights', url: `https://www.google.com/travel/flights?q=${encodeURIComponent(`Flights from ${x} to ${y}${date ? ` on ${date}` : ''} one way for 2`)}` },
      { name: 'Skyscanner', url: `https://www.skyscanner.co.il/transport/flights/${x.toLowerCase()}/${y.toLowerCase()}/${date ? `${date.slice(2).replace(/-/g, '')}/` : ''}?adultsv2=2` },
    ];
  }
  if (w.mode === 'car') return [...(country(a.country)?.rides.includes('Grab') ? [{ name: 'Grab', url: 'https://www.grab.com/' }] : []), maps('driving')];
  const kind = { night: 'bus', bus: 'bus', van: 'van', train: 'train', ntrain: 'train', ferry: 'ferry', fly: 'flight' }[w.mode];
  return [{ name: '12Go', url: `https://12go.asia/en/${kind}/${slug(a)}/${slug(b)}?people=2${date ? `&date=${date}` : ''}` }, maps('transit')];
}
export const mapsLink = (p: Place, sight?: { name: string; at?: LatLon }) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(sight ? (sight.at ? sight.at.join(',') : `${sight.name}, ${mapName(p)}`) : mapName(p))}`;
/** The route as words and a map link. Google takes nine places at most, so the link holds the first nine and says so. */
export function shareRoute(list: Place[]): string {
  const some = list.slice(0, 9);
  return `המסלול שלנו: ${list.map((p) => p.name).join(', ')}\n${some.length === 1 ? mapsLink(some[0]) : `https://www.google.com/maps/dir/${some.map((p) => p.at.join(',')).join('/')}`}${list.length > 9 ? '\n(במפה מופיעים תשעת המקומות הראשונים)' : ''}`;
}
