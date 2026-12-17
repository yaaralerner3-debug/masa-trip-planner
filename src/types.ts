// ---------- Data model (static, curated) ----------

export type Kind =
  | 'country' | 'city' | 'village' | 'island' | 'reserve' | 'beach' | 'trek' | 'attraction';

export type Interest =
  | 'nature' | 'trekking' | 'beach' | 'party' | 'culture' | 'food' | 'adventure'
  | 'diving' | 'wildlife' | 'relax' | 'spiritual' | 'city' | 'history';

export type Region = 'sa' | 'sea' | 'sas'; // South America, Southeast Asia, South Asia (India/Nepal)

export interface Activity {
  id: string;            // unique inside the destination
  he: string;            // Hebrew name
  days: number;          // time it really takes, in days (0.5 = half day)
  cost: number;          // USD per person, typical, excluding lodging
  tags: Interest[];
  core?: boolean;        // part of the "standard" visit
  note?: string;         // short Hebrew practical note
}

export interface Rating { score: 1 | 2 | 3 | 4 | 5; note: string } // Hebrew note

export interface Destination {
  id: string;            // kebab-case, globally unique
  kind: Kind;
  he: string;            // Hebrew name
  en: string;            // English name
  country: string;       // country id (a Destination of kind 'country'); for a country = its own id
  region: Region;
  lat: number;
  lng: number;
  wiki: string;          // exact English Wikipedia article title (used to fetch real photos)
  commonsQuery?: string; // English search phrase for Wikimedia Commons (defaults to `en`)
  wikivoyage?: string;   // exact English Wikivoyage article title, if one exists
  heWikivoyage?: string; // exact Hebrew Wikivoyage article title, only if you are sure it exists
  blurb: string;         // 2–3 Hebrew sentences: what is this place, for a backpacker
  vibe: string[];        // 3–5 Hebrew character tags
  interests: Interest[];
  best: number[];        // months 1–12 that are the recommended season
  ok: number[];          // shoulder months (acceptable). Months in neither list = bad season
  strictSeason?: boolean;// true if off-season makes it closed/dangerous (high passes, monsoon seas)
  seasonNote: string;    // Hebrew: why these months
  cost: [number, number, number]; // USD per person per day: [budget, mid, comfort] incl. bed, food, local transport
  access: Rating;        // how easy to get there
  social: Rating;        // backpacker social life
  safety: Rating;
  stay: { min: number; ideal: number; max: number; why: string }; // days + Hebrew reasoning
  activities: Activity[];
  pros: string[];        // Hebrew, editorial (not reviews)
  cons: string[];        // Hebrew, editorial
  airport?: string;      // IATA code of airport at / within ~1h of the place
  base?: string;         // for day-trip attractions: id of the destination you sleep in
  islandAccess?: { hours: number; cost: number; operator: string }; // extra boat/ferry hop
  // ----- country-only fields -----
  core?: string[];       // country: ids of the must-see destinations, used when the country itself is liked
  currency?: string;
  visaIL?: string;       // Hebrew: entry rules for Israeli passport holders (mark "יש לאמת מול משרד החוץ")
  busOps?: string[];     // real bus / ground operators
  airlines?: string[];   // real domestic / regional airlines
  languages?: string;
}

// ---------- User state ----------

export type Choice = 'like' | 'nope' | 'maybe' | 'must';

export interface ChoiceEvent { id: string; choice: Choice; prev?: Choice; at: number }

export type Comfort = 'budget' | 'mid' | 'comfort';
export type Pace = 'slow' | 'normal' | 'fast';
export type Party = 'solo' | 'couple' | 'friends' | 'family';

export interface Profile {
  startDate: string;   // YYYY-MM-DD
  tripDays: number;
  budget: number;      // USD per person, everything incl. flights
  party: Party;
  comfort: Comfort;
  pace: Pace;
  interests: Interest[];
  home: { name: string; lat: number; lng: number; iata: string };
  onboarded: boolean;
}

export interface Lock { start?: string; days?: number; note?: string } // fixed dates for a destination
export interface LegLock { mode: Mode; price?: number; ref?: string; date?: string } // booked leg

export interface AppState {
  profile: Profile;
  choices: Record<string, Choice>;
  history: ChoiceEvent[];
  activities: Record<string, string[]>;      // destId -> selected activity ids
  locks: Record<string, Lock>;
  legLocks: Record<string, LegLock>;          // "a>b"
  notes: Record<string, { text: string; tone: 'pos' | 'neg'; at: number }[]>;
  selectedPlan: number;
  clips: Clip[];
  me: { id: string; name: string };
  reviews: Review[];
  friends: Record<string, { name: string; choices: Record<string, Choice>; at: number }>;
}

export interface Review {
  id: string; destId: string; authorId: string; author: string;
  rating: 1 | 2 | 3 | 4 | 5; text: string; visited?: string; // YYYY-MM-DD
  photos: string[];   // photo ids stored in IndexedDB
  at: number; updatedAt: number;
}

export type ClipPlatform = 'instagram' | 'youtube' | 'tiktok';
export interface Clip {
  id: string; url: string; platform: ClipPlatform; embed: string;
  lat: number; lng: number; place: string; destId?: string; note?: string; at: number;
}

// ---------- Engine output ----------

export type Mode = 'bus' | 'flight' | 'train' | 'boat' | 'jeep' | 'longhaul';

export interface LegOption {
  mode: Mode; hours: number; price: number; operators: string[]; bookUrl: string; note?: string;
}

export interface Leg {
  from: string; to: string;           // dest ids or 'home'
  km: number;
  chosen: LegOption;
  alternatives: LegOption[];
  locked?: boolean;
}

export interface Stop {
  id: string;
  arrive: string; leave: string;      // YYYY-MM-DD
  days: number;
  cost: number;                       // stay + activities, per person
  season: 'best' | 'ok' | 'bad';
  why: string[];                      // why included
  whyDates: string;
  whyDays: string;
  addedAs?: string;                   // e.g. base for an attraction
  dayTrips: string[];                 // attraction ids done from here
  locked?: boolean;
}

export interface Excluded { id: string; reasons: string[]; needs: string[]; addDays?: number; addCost?: number }

export interface MaybeCost { id: string; addDays: number; addCost: number; after?: string; before?: string; season: 'best' | 'ok' | 'bad'; date: string }

export interface Plan {
  key: string; name: string; tagline: string;
  stops: Stop[]; legs: Leg[];
  totalDays: number; travelHours: number;
  cost: { stay: number; transport: number; total: number };
  seasonScore: number;                // 0..100
  flights: number;
  excluded: Excluded[];
  maybes: MaybeCost[];
  warnings: string[];
}
