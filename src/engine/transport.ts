import type { Destination, LegOption, Mode, Comfort, Profile } from '../types';
import { DEST, PLACES } from '../data';
import { haversine } from './geo';

/**
 * Transport model. All prices/times are ESTIMATES derived from distance and
 * regional averages, plus a table of well-known special connections.
 * Every leg links to a real search/booking page where live prices are shown.
 */

export interface Point { id: string; lat: number; lng: number; en: string; airport?: string; country: string; region: string }

export const homePoint = (p: Profile): Point => ({
  id: 'home', lat: p.home.lat, lng: p.home.lng, en: p.home.name, airport: p.home.iata, country: 'home', region: 'home',
});
export const destPoint = (d: Destination): Point => ({
  id: d.id, lat: d.lat, lng: d.lng, en: d.en, airport: d.airport, country: d.country, region: d.region,
});

const REG = {
  sa:  { busKmh: 52, busPerKm: 0.055, flightBase: 60, flightPerKm: 0.085 },
  sea: { busKmh: 42, busPerKm: 0.035, flightBase: 40, flightPerKm: 0.07 },
  sas: { busKmh: 35, busPerKm: 0.022, flightBase: 45, flightPerKm: 0.06 },
  // Rough averages (estimates, not quotes): East Asia has fast trains/expensive buses; Oceania and Europe are pricey.
  ea:  { busKmh: 60, busPerKm: 0.09, flightBase: 60, flightPerKm: 0.08 },
  ca:  { busKmh: 45, busPerKm: 0.03, flightBase: 50, flightPerKm: 0.07 },
  oc:  { busKmh: 70, busPerKm: 0.12, flightBase: 70, flightPerKm: 0.09 },
  eu:  { busKmh: 65, busPerKm: 0.07, flightBase: 40, flightPerKm: 0.06 },
} as const;

/** Islands that are effectively reached overland (bus + short car ferry in one ticket). */
const OVERLAND_ISLANDS = new Set(['koh-lanta', 'four-thousand-islands', 'lake-titicaca-puno', 'copacabana-isla-del-sol']);

/** Places that can only be reached by air (or are on separate islands). */
function landmass(p: Point): string {
  if (p.id === 'galapagos') return 'galapagos';
  if (p.id === 'machu-picchu') return 'machu-picchu';
  if (p.id === 'everest-base-camp') return 'khumbu';
  if (p.id === 'komodo') return 'flores';
  // A sea island is its own landmass: no "bus" between Koh Phangan and Koh Tao, only boats or flights.
  if (DEST[p.id]?.kind === 'island' && !OVERLAND_ISLANDS.has(p.id)) return 'isl:' + p.id;
  if (p.country === 'philippines') return 'ph:' + p.id;
  if (p.country === 'indonesia') return 'java-bali-lombok';
  return p.region;
}

const slug = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
const r2r = (a: Point, b: Point) =>
  `https://www.rome2rio.com/map/${encodeURIComponent(a.en.replace(/ /g, '-'))}/${encodeURIComponent(b.en.replace(/ /g, '-'))}`;
export const rome2rio = r2r;
const gflights = (a: string, b: string, date?: string) =>
  `https://www.google.com/travel/flights?q=${encodeURIComponent(`Flights from ${a} to ${b}${date ? ' on ' + date : ''} one way`)}`;

function busUrl(a: Point, b: Point) {
  if (a.region === 'sea' || (a.region === 'sas' && a.country === 'nepal')) return `https://12go.asia/en/travel/${slug(a.en)}/${slug(b.en)}`;
  if (a.region === 'sas') return 'https://www.redbus.in/';
  return `https://www.busbud.com/en/search?origin=${encodeURIComponent(a.en)}&destination=${encodeURIComponent(b.en)}`;
}

function ops(country: string, key: 'busOps' | 'airlines'): string[] {
  return DEST[country]?.[key] ?? [];
}

/** nearest destination in same country that has an airport — used as a flight hub */
function hubFor(p: Point): { airport: string; groundKm: number } | null {
  if (p.airport) return { airport: p.airport, groundKm: 0 };
  if (p.id === 'home') return null;
  let best: { airport: string; groundKm: number } | null = null;
  for (const d of PLACES) {
    if (!d.airport || d.country !== p.country) continue;
    const km = haversine(p.lat, p.lng, d.lat, d.lng);
    if (km < 450 && (!best || km < best.groundKm)) best = { airport: d.airport, groundKm: km };
  }
  return best;
}

interface Special { a: string; b: string; opt: Omit<LegOption, 'bookUrl'> & { bookUrl?: string } }
const SPECIALS: Special[] = [
  // Gulf of Thailand islands: direct high-speed catamarans. Typical published ranges — verify on 12Go.
  { a: 'koh-phangan', b: 'koh-tao', opt: { mode: 'boat', hours: 1.5, price: 20, operators: ['Lomprayah', 'Seatran Discovery', 'Songserm'], bookUrl: 'https://12go.asia/en/travel/koh-phangan/koh-tao', note: 'מעבורת מהירה ישירה בין האיים (בערך 1–2 שעות, לפי החברה והים).' } },
  { a: 'cusco', b: 'machu-picchu', opt: { mode: 'train', hours: 3.8, price: 75, operators: ['PeruRail', 'Inca Rail'], bookUrl: 'https://www.perurail.com/', note: 'רכבת מפוראי/אויאנטייטמבו לאגואס קליינטס. החלופה הזולה: ואן להידרואלקטריקה + 2.5 שע׳ הליכה (~$20).' } },
  { a: 'cusco', b: 'machu-picchu', opt: { mode: 'bus', hours: 9, price: 22, operators: ['ואנים מקומיים לאידרואלקטריקה'], note: 'ואן 6–7 שעות + הליכה לאורך המסילה. זול מאוד, מתיש.' } },
  { a: 'sacred-valley', b: 'machu-picchu', opt: { mode: 'train', hours: 1.6, price: 60, operators: ['PeruRail', 'Inca Rail'], bookUrl: 'https://www.perurail.com/' } },
  { a: 'san-pedro-atacama', b: 'uyuni', opt: { mode: 'jeep', hours: 14, price: 230, operators: ['סוכנויות ג׳יפים בסן פדרו'], note: 'סיור ג׳יפים של 3 ימים דרך הלגונות שמסתיים באויוני — כולל לינה ואוכל. הזמינו דרך סוכנות מקומית.' } },
  { a: 'bangkok', b: 'chiang-mai', opt: { mode: 'train', hours: 12.5, price: 35, operators: ['State Railway of Thailand'], bookUrl: 'https://www.dticket.railway.co.th/', note: 'רכבת לילה עם מיטות — חוסכת לילה במלון.' } },
  { a: 'vang-vieng', b: 'luang-prabang', opt: { mode: 'train', hours: 1.3, price: 22, operators: ['Laos–China Railway (LCR)'], bookUrl: 'https://12go.asia/en/travel/vang-vieng/luang-prabang', note: 'כרטיסים נמכרים מהר; הזמינו כמה ימים מראש.' } },
  { a: 'hanoi', b: 'lan-ha-bay', opt: { mode: 'boat', hours: 4, price: 18, operators: ['Daiichi / Hoang Long (אוטובוס+מעבורת לקאט בה)'], bookUrl: 'https://12go.asia/en/travel/hanoi/cat-ba-island' } },
  { a: 'kathmandu', b: 'everest-base-camp', opt: { mode: 'flight', hours: 3, price: 230, operators: ['Tara Air', 'Sita Air', 'Summit Air'], bookUrl: 'https://www.taraair.com/', note: 'טיסה ללוקלה, תלויה מאוד במזג האוויר — השאירו יומיים רזרבה. בעונה הטיסות יוצאות לרוב ממנתלי (5 שע׳ נסיעה).' } },
  { a: 'el-nido', b: 'coron', opt: { mode: 'boat', hours: 4, price: 45, operators: ['Montenegro Lines', 'Jomalia Shipping'], bookUrl: 'https://12go.asia/en/travel/el-nido/coron' } },
  { a: 'ubud', b: 'gili-islands', opt: { mode: 'boat', hours: 4, price: 35, operators: ['Eka Jaya', 'BlueWater Express'], bookUrl: 'https://12go.asia/en/travel/bali/gili-trawangan' } },
  { a: 'ubud', b: 'nusa-penida', opt: { mode: 'boat', hours: 1.8, price: 15, operators: ['Maruti Express', 'Angel Billabong (מסאנור)'], bookUrl: 'https://12go.asia/en/travel/sanur/nusa-penida' } },
];

export interface TransportPrefs { valueOfHour: number; comfort: Comfort }
export const VOT: Record<Comfort, number> = { budget: 3, mix: 6, mid: 8, comfort: 22 };

function surcharge(p: Point) {
  const d = DEST[p.id];
  return d?.islandAccess ?? null;
}

/** Places reachable only through one gateway town (no road / no airport). */
export const GATEWAY: Record<string, string[]> = {
  'machu-picchu': ['cusco', 'sacred-valley'], 'everest-base-camp': ['kathmandu'], 'galapagos': ['quito', 'guayaquil'],
};

/** All realistic options between two points. */
export function legOptions(a: Point, b: Point, comfort: Comfort, date?: string): LegOption[] {
  for (const [x, y, rev] of [[a, b, false], [b, a, true]] as const) {
    const gws = GATEWAY[y.id];
    if (!gws || gws.includes(x.id)) continue;
    const gwId = gws.find((g) => DEST[g]);
    if (!gwId) continue;
    const gw = destPoint(DEST[gwId]);
    const first = rev ? legOptions(y, gw, comfort, date) : legOptions(x, gw, comfort, date);
    const second = rev ? legOptions(gw, x, comfort, date) : legOptions(gw, y, comfort, date);
    const s2 = pickOption(second, VOT[comfort]);
    return first.map((o) => ({
      ...o, hours: o.hours + s2.hours + 1, price: o.price + s2.price,
      operators: rev ? [...s2.operators, ...o.operators] : [...o.operators, ...s2.operators],
      note: `דרך ${DEST[gwId].he} (אין גישה ישירה): ${rev ? `${MODE_HE[s2.mode]} ואז ${MODE_HE[o.mode]}` : `${MODE_HE[o.mode]} ואז ${MODE_HE[s2.mode]}`}.${o.note ? ' ' + o.note : ''}`,
    }));
  }
  const km = haversine(a.lat, a.lng, b.lat, b.lng);
  const out: LegOption[] = [];

  // Long haul (home or cross-region)
  if (a.region !== b.region) {
    const ha = hubFor(a), hb = hubFor(b);
    const airA = ha?.airport ?? a.en, airB = hb?.airport ?? b.en;
    const layover = km > 9000 ? 5 : km > 5000 ? 2.5 : 0;
    out.push({
      mode: 'longhaul', hours: 3 + km / 780 + layover + ((ha?.groundKm ?? 0) + (hb?.groundKm ?? 0)) / 50,
      price: Math.round(140 + km * 0.07 + (comfort === 'comfort' ? 250 : 0)),
      operators: longhaulOps(a, b), bookUrl: gflights(airA, airB, date),
      note: layover ? 'כולל קונקשן. מחיר משוער לכרטיס בכיוון אחד — בדקו גם כרטיס הלוך־חזור פתוח (Open Jaw).' : 'מחיר משוער לכרטיס בכיוון אחד.',
    });
    return addIsland(out, a, b);
  }

  const R = REG[a.region as keyof typeof REG];
  const roadKm = km * 1.35;
  const border = a.country !== b.country;
  const comfortMul = comfort === 'comfort' ? 1.6 : comfort === 'mid' ? 1.2 : 1;

  for (const s of SPECIALS) {
    if ((s.a === a.id && s.b === b.id) || (s.b === a.id && s.a === b.id)) {
      out.push({ bookUrl: r2r(a, b), ...s.opt, price: Math.round(s.opt.price * (s.opt.mode === 'flight' ? 1 : comfortMul)) });
    }
  }
  const hasSpecial = (m: Mode) => out.some((o) => o.mode === m);

  // Overland
  if (landmass(a) === landmass(b) && !hasSpecial('bus')) {
    const h = roadKm / R.busKmh + (border ? 2.5 : 0) + 0.5;
    if (h <= 48) {
      out.push({
        mode: 'bus', hours: h, price: Math.round((roadKm * R.busPerKm + 4) * comfortMul + (border ? 5 : 0)),
        operators: border ? [...ops(a.country, 'busOps').slice(0, 2), ...ops(b.country, 'busOps').slice(0, 1)] : ops(a.country, 'busOps').slice(0, 3),
        bookUrl: busUrl(a, b),
        note: border ? 'כולל מעבר גבול יבשתי (~2–3 שעות).' : h > 9 ? 'מומלץ אוטובוס לילה (קאמה/סמי־קאמה) — חוסך לילה בהוסטל.' : undefined,
      });
    }
  }
  // Rail networks where trains are the backpacker standard
  const railCountry = a.country === b.country && (a.country === 'india' || a.country === 'vietnam');
  const noRail = ['ha-giang-loop', 'lan-ha-bay', 'da-lat', 'phong-nha', 'leh-ladakh', 'manali', 'parvati-valley', 'mcleod-ganj', 'goa', 'hampi', 'kerala-backwaters'];
  if (railCountry && !hasSpecial('train') && !noRail.includes(a.id) && !noRail.includes(b.id) && roadKm < 2600) {
    out.push({
      mode: 'train', hours: roadKm / (a.country === 'india' ? 50 : 45) + 0.5,
      price: Math.round(roadKm * (a.country === 'india' ? (comfort === 'budget' ? 0.012 : 0.03) : 0.045) + 3),
      operators: a.country === 'india' ? ['Indian Railways (IRCTC)'] : ['Vietnam Railways'],
      bookUrl: a.country === 'india' ? 'https://www.irctc.co.in/' : 'https://12go.asia/en/travel/' + slug(a.en) + '/' + slug(b.en),
      note: a.country === 'india' ? 'מקומות ברכבות נגמרים מוקדם — הזמינו 2–4 שבועות מראש (מכסת Tatkal/Foreign Tourist Quota).' : 'רכבת שינה (Soft sleeper) — נוח ובטוח.',
    });
  }
  // Domestic / regional flights
  const ha = hubFor(a), hb = hubFor(b);
  if (ha && hb && ha.airport !== hb.airport && km > 220 && !hasSpecial('flight')) {
    const ground = (ha.groundKm + hb.groundKm) * 1.35 / R.busKmh;
    out.push({
      mode: 'flight', hours: 2.6 + km / 650 + ground + (border ? 3 : 0),
      price: Math.round((R.flightBase + km * R.flightPerKm) * (border ? 1.6 : 1) * (a.id === 'galapagos' || b.id === 'galapagos' ? 1.8 : 1) + (comfort === 'comfort' ? 30 : 0)),
      operators: border ? [...new Set([...ops(a.country, 'airlines').slice(0, 2), ...ops(b.country, 'airlines').slice(0, 2)])] : ops(a.country, 'airlines').slice(0, 3),
      bookUrl: gflights(ha.airport, hb.airport, date),
      note: [border ? 'טיסה בינלאומית אזורית — לרוב עם קונקשן בבירה.' : '', ground > 0.2 ? `כולל ~${Math.round(ground)} שע׳ נסיעה קרקעית משדה התעופה ${ha.groundKm ? ha.airport : hb.airport}.` : ''].filter(Boolean).join(' ') || undefined,
    });
  }
  if (!out.length) {
    // e.g. inter-island without ferry data: fallback to boat estimate
    out.push({ mode: 'boat', hours: km / 25 + 1, price: Math.round(km * 0.12 + 10), operators: ['מעבורות מקומיות'], bookUrl: r2r(a, b), note: 'הערכה גסה — בדקו ב-Rome2rio.' });
  }
  return addIsland(out, a, b);
}

function addIsland(opts: LegOption[], a: Point, b: Point): LegOption[] {
  const extra = [surcharge(a), surcharge(b)].filter(Boolean) as { hours: number; cost: number; operator: string }[];
  if (!extra.length) return opts;
  return opts.map((o) => o.mode === 'boat' ? o : ({
    ...o,
    hours: o.hours + extra.reduce((s, e) => s + e.hours, 0),
    price: o.price + extra.reduce((s, e) => s + e.cost, 0),
    note: [o.note, `כולל קטע ימי: ${extra.map((e) => e.operator).join(', ')}.`].filter(Boolean).join(' '),
  }));
}

function longhaulOps(a: Point, b: Point): string[] {
  const r = a.region === 'home' ? b.region : b.region === 'home' ? a.region : 'x';
  if (r === 'sa') return ['LATAM', 'Iberia', 'Air Europa', 'TAP (קונקשן באירופה)'];
  if (r === 'sea') return ['El Al (ישיר לבנגקוק)', 'Etihad', 'flydubai', 'Turkish Airlines'];
  if (r === 'sas') return ['El Al / Air India (ישיר לדלהי ומומבאי)', 'flydubai', 'Qatar Airways'];
  return ['Emirates', 'Qatar Airways', 'Turkish Airlines', 'LATAM'];
}

/** Pick the best option given how much the traveller values an hour. */
export function pickOption(opts: LegOption[], vot: number): LegOption {
  return [...opts].sort((x, y) => x.price + x.hours * vot - (y.price + y.hours * vot))[0];
}

export const MODE_HE: Record<Mode, string> = {
  bus: 'אוטובוס', flight: 'טיסה', train: 'רכבת', boat: 'מעבורת / סירה', jeep: 'ג׳יפים', longhaul: 'טיסה בינ״ל',
};
