// ---------- Data model (static, curated) ----------

export type Kind =
  | 'country' | 'city' | 'village' | 'island' | 'reserve' | 'beach' | 'trek' | 'attraction';

export type Interest =
  | 'nature' | 'trekking' | 'beach' | 'party' | 'culture' | 'food' | 'adventure'
  | 'diving' | 'wildlife' | 'relax' | 'spiritual' | 'city' | 'history'
  | 'surf' | 'cooking' | 'courses' | 'motorbike' | 'unique';

// South America, Southeast Asia, South Asia (India/Nepal/Sri Lanka), East Asia, Central Asia, Oceania, Europe (treks)
export type Region = 'sea' | 'sas' | 'ea' | 'ca' | 'oc';

export interface Activity {
  id: string;            // unique inside the destination
  he: string;            // Hebrew name
  days: number;          // time it really takes, in days (0.5 = half day)
  cost: number;          // USD per person, typical, excluding lodging
  tags: Interest[];
  core?: boolean;        // part of the "standard" visit
  note?: string;         // short Hebrew practical note
  level?: 'beginner' | 'all' | 'advanced'; // who it suits (e.g. surf lessons for beginners)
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
  cover?: string;        // English Wikipedia article whose lead photo is a landscape of this place (country cards)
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
  hidden?: boolean;      // quiet, lesser-known gem (off the main backpacker trail)
  book?: { what: string; ahead: string }[]; // Hebrew: what must be booked in advance, and how long before
  tips?: { worth: string[]; skip: string[] }; // Hebrew editorial: what is really worth it / what is overrated (NOT quotes)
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

export type Comfort = 'budget' | 'mix' | 'mid' | 'comfort';
export type Pace = 'slow' | 'normal' | 'fast';
export type Party = 'solo' | 'couple' | 'friends' | 'family' | 'friends-solo' | 'other';

export interface Profile {
  startDate: string;   // YYYY-MM-DD
  tripDays: number;
  budget: number;      // USD per person, everything incl. flights
  noBudget?: boolean;  // no budget limit
  partyNote?: string;  // free text when party === 'other'
  interestsOther?: string; // free text: other things I love
  landing?: string;    // destination id where the trip starts (first landing)
  regions?: Region[];  // regions in this trip (undefined = all)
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
  items: TripItem[];                          // shared trip log: bookings, schedule, expenses, documents
  reminders: Reminder[];                      // personal, this device only (not synced)
  journal: JournalEntry[];                    // personal, this device only (not synced)
  gear: GearItem[];                           // personal packing list, this device only
  sos: SosInfo;                               // emergency card + backpack tag, this device only (never synced)
  myPlaces: MyPlace[];                        // the traveller's own saved places (imported list), this device only
  persona?: Persona;                          // "getting to know you" questionnaire, this device only (never synced)
}

export type Fear = 'heights' | 'water' | 'flying' | 'crowds' | 'animals' | 'dark';
/** Answers to the personality questionnaire. Every field is optional: any question can be skipped. */
export interface Persona {
  ratings: Partial<Record<Interest, number>>; // 0–5 how much you want this
  fitness?: number;                           // 0–5
  swim?: 'no' | 'basic' | 'strong';
  licenses?: ('car' | 'moto' | 'dive')[];
  fears?: Fear[];
  social?: 'quiet' | 'mix' | 'party';
  maxLeg?: number;                            // hours you are willing to sit on one bus/train
  surf?: 'never' | 'tried' | 'surfer';
  moto?: 'ride' | 'passenger' | 'no';
  step: number;                               // where to continue from
  skipped: string[];                          // question ids skipped
  done: boolean;
  at?: number;
}

export type MyPlaceType = 'sight' | 'nature' | 'cafe' | 'food' | 'shop' | 'stay' | 'other';
export interface MyPlace {
  id: string;
  key: string;           // normalized name + area, for de-duplication and re-imports
  name: string;
  type: MyPlaceType;
  countryHe: string;     // as in the list
  country?: string;      // app country id, if the app knows it
  areaHe?: string;       // the area we matched (city / region)
  dest?: string;         // app destination id, if matched
  lat?: number; lng?: number;
  precision: 'dest' | 'area' | 'country' | 'none'; // pins are approximate: never an exact address
  address?: string;
  desc?: string;
  unsure?: boolean;      // "זיהוי סביר — כדאי לוודא"
  noAddress?: boolean;
  suspicious?: string;   // why the address looks wrong
  links: string[];       // any URLs that came with the list (map, source videos, site)
  sources: number;       // how many source videos the list mentioned
  dupes?: number;        // how many duplicates were merged into this one
  visited?: boolean; fav?: boolean; note?: string;
  at: number;
}

export type GearBag = 'big' | 'day' | 'body';
export type GearCat = 'docs' | 'clothes' | 'sleep' | 'tech' | 'health' | 'wash' | 'trek' | 'beach' | 'cold' | 'misc';
export interface GearItem {
  id: string;
  name: string;
  cat: GearCat;
  bag: GearBag;
  rec: number;           // recommended quantity
  qty: number;           // what you actually take
  grams?: number;        // weight of one, estimate
  have: boolean;         // owned / bought
  packed: boolean;
  checked?: boolean;     // "before moving on" check, reset each move
  note?: string;
  tpl?: string;          // template id it came from
}
export interface SosContact { name: string; rel?: string; phone: string }
export interface SosInfo {
  name?: string; phone?: string; email?: string;
  blood?: string; allergies?: string; meds?: string; conditions?: string;
  insurer?: string; policy?: string; insurerPhone?: string;
  passport?: string;
  contacts: SosContact[];
}

export type ReminderKind = 'facetime' | 'call' | 'letter' | 'flowers' | 'birthday' | 'gifts' | 'laundry' | 'gear' | 'visa' | 'booking' | 'backup' | 'tod' | 'custom';
export type Repeat = 'once' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'beforeLeave';
export interface Reminder {
  id: string;
  kind: ReminderKind;
  title: string;
  note?: string;
  repeat: Repeat;
  date: string;          // YYYY-MM-DD: the date (once), the first date (daily/weekly/monthly), the birthday (yearly)
  time: string;          // HH:MM, phone's local time (abroad = local time there)
  weekdays?: number[];   // weekly: 0 = Sunday … 6 = Saturday
  leadDays?: number;     // yearly (birthdays): also remind this many days before
  person?: string;       // birthdays
  on: boolean;
  doneUntil?: string;    // 'YYYY-MM-DDTHH:MM' of the last occurrence marked done
  snoozeUntil?: number;  // epoch ms
  createdAt: number;
}

export interface JournalEntry {
  id: string;
  at: number;
  date: string;          // YYYY-MM-DD
  type: 'truth' | 'dare' | 'note';
  prompt?: string;       // the question / challenge
  text: string;          // what you wrote
  place?: string;        // destination id
  done?: boolean;        // dare completed
  // full journal entries (type 'note')
  title?: string;
  mood?: 1 | 2 | 3 | 4 | 5;
  photos?: string[];     // photo ids in IndexedDB (this device)
  people?: string;       // who you were with / met
  fav?: boolean;         // goes first in the photo book
}

/** One entry in the shared trip log. Merged between partners by id, newest updatedAt wins; deleted = tombstone. */
export type TripItem = {
  id: string; updatedAt: number; by: string; deleted?: boolean;
} & (
  | { kind: 'booking'; key: string; title: string; status: 'todo' | 'booked'; price?: number; currency?: string; note?: string; link?: string }
  | { kind: 'event'; date: string; time?: string; title: string; place?: string }
  | { kind: 'expense'; date: string; amount: number; currency: string; cat: ExpenseCat; title: string; paidBy: string }
  | { kind: 'doc'; title: string; fileId: string; mime: string; size: number }
);
export type ExpenseCat = 'stay' | 'food' | 'transport' | 'activities' | 'shopping' | 'other';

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
