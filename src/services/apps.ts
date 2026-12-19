// Recommended travel apps. No app here has a free public API we can call from the browser,
// so the app links out (deep links / search) and never books, pays or signs in on the user's behalf.
import type { Destination } from '../types';

export interface TravelApp {
  id: string; name: string; emoji: string; what: string; tip: string;
  account: 'yes' | 'optional' | 'no'; offline: boolean; site: string; group: 'move' | 'money' | 'weather' | 'nav' | 'stay';
}

export const APP_GROUP_HE: Record<TravelApp['group'], string> = {
  move: 'מעברים ונסיעות', stay: 'לינה', money: 'כסף והוצאות', weather: 'מזג אוויר', nav: 'ניווט, טרקים ותיעוד',
};

export const TRAVEL_APPS: TravelApp[] = [
  { id: '12go', name: '12Go', emoji: '🚌', group: 'move', account: 'optional', offline: false, site: 'https://12go.asia/en',
    what: 'כרטיסים לאוטובוסים, רכבות, מעבורות וטיסות פנים בדרום־מזרח אסיה.', tip: 'הכרטיס מגיע במייל: צלמו מסך לפני שעולים, לפעמים אין קליטה בתחנה.' },
  { id: 'agoda', name: 'Agoda', emoji: '🛏️', group: 'stay', account: 'optional', offline: false, site: 'https://www.agoda.com',
    what: 'הוסטלים ומלונות, חזק במיוחד באסיה.', tip: 'השוו מחיר מול Hostelworld ומול הזמנה ישירה. בדקו מדיניות ביטול לפני תשלום.' },
  { id: 'grab', name: 'Grab', emoji: '🛵', group: 'move', account: 'yes', offline: false, site: 'https://www.grab.com',
    what: 'ה"גט" של המזרח: מוניות, טרמפ על קטנוע ומשלוחי אוכל.', tip: 'פותחים חשבון עם מספר הטלפון הישראלי לפני הטיסה, כי צריך SMS לאימות.' },
  { id: 'bolt', name: 'Bolt', emoji: '🚕', group: 'move', account: 'yes', offline: false, site: 'https://bolt.eu',
    what: 'חלופה ל־Grab, לפעמים זולה יותר. זמינה רק בחלק מהמדינות.', tip: 'כדאי להשוות מחיר בין Grab ל־Bolt באותה נסיעה.' },
  { id: 'xe', name: 'XE', emoji: '💱', group: 'money', account: 'no', offline: true, site: 'https://www.xe.com',
    what: 'המרת מטבע. שומר את השער האחרון ועובד גם בלי אינטרנט.', tip: 'פתחו את האפליקציה כשיש Wi-Fi כדי שהשער יתעדכן.' },
  { id: 'travelspend', name: 'TravelSpend', emoji: '🧾', group: 'money', account: 'optional', offline: true, site: 'https://play.google.com/store/search?q=TravelSpend&c=apps',
    what: 'מעקב הוצאות בטיול בכמה מטבעות, עם חלוקה בין שותפים.', tip: 'אפשר לשתף תקציב עם זיו ולראות מי שילם מה.' },
  { id: 'translate', name: 'Google Translate', emoji: '🈯', group: 'nav', account: 'no', offline: true, site: 'https://translate.google.com',
    what: 'תרגום, כולל מצלמה לתפריטים ושלטים.', tip: 'הורידו את השפה של כל מדינה מראש (אפשרות "תרגום אופליין"), כך זה עובד בלי אינטרנט.' },
  { id: 'accuweather', name: 'AccuWeather', emoji: '🌤️', group: 'weather', account: 'no', offline: false, site: 'https://www.accuweather.com',
    what: 'תחזית לפי שעה ולפי ימים.', tip: 'תחזית של יותר מ־5 ימים היא הערכה בלבד.' },
  { id: 'windy', name: 'Windy', emoji: '🌧️', group: 'weather', account: 'no', offline: false, site: 'https://www.windy.com',
    what: 'מפת גשם, רוח וגלים. מעולה לבדוק אם סופה מתקרבת לפני מעבורת או טרק.', tip: 'שכבת "Rain" מראה איפה יורד גשם בשעות הקרובות.' },
  { id: 'alltrails', name: 'AllTrails', emoji: '🥾', group: 'nav', account: 'yes', offline: false, site: 'https://www.alltrails.com',
    what: 'מסלולי הליכה וטרקים עם ביקורות ועדכונים טריים מהשטח.', tip: 'הורדת מפה לאופליין דורשת מנוי בתשלום. בגרסה החינמית: מסתכלים על המסלול מראש.' },
  { id: 'mapsme', name: 'MAPS.ME', emoji: '🧭', group: 'nav', account: 'no', offline: true, site: 'https://maps.me',
    what: 'ניווט בלי אינטרנט, כולל שבילים קטנים.', tip: 'הורידו את המפה של כל מדינה ב־Wi-Fi לפני שמגיעים אליה.' },
  { id: 'polarsteps', name: 'Polarsteps', emoji: '📍', group: 'nav', account: 'yes', offline: true, site: 'https://www.polarsteps.com',
    what: 'מסמן אוטומטית איפה הייתם ובונה מפת טיול ויומן. אפשר לשתף עם המשפחה.', tip: 'צורך סוללה. אפשר להגדיר מעקב פחות תכוף.' },
];

// Grab's markets as known to us; availability changes, so the UI says to check in the app.
const GRAB = new Set(['singapore', 'malaysia', 'indonesia', 'thailand', 'vietnam', 'philippines', 'cambodia']);

export const LANG: Record<string, [string, string]> = {
  thailand: ['th', 'תאית'], laos: ['lo', 'לאית'], vietnam: ['vi', 'וייטנאמית'], cambodia: ['km', 'חמרית'],
  philippines: ['tl', 'פיליפינית'], indonesia: ['id', 'אינדונזית'], malaysia: ['ms', 'מלאית'],
  japan: ['ja', 'יפנית'], 'south-korea': ['ko', 'קוריאנית'], taiwan: ['zh-TW', 'סינית מסורתית'], china: ['zh-CN', 'סינית'],
  mongolia: ['mn', 'מונגולית'], nepal: ['ne', 'נפאלית'], india: ['hi', 'הינדי'], 'sri-lanka': ['si', 'סינהלית'],
  kyrgyzstan: ['ky', 'קירגיזית'], uzbekistan: ['uz', 'אוזבקית'], kazakhstan: ['kk', 'קזחית'], tajikistan: ['tg', 'טג׳יקית'],
};

export const CURRENCY: Record<string, string> = {
  thailand: 'THB', laos: 'LAK', vietnam: 'VND', cambodia: 'KHR', philippines: 'PHP', indonesia: 'IDR', malaysia: 'MYR',
  singapore: 'SGD', japan: 'JPY', 'south-korea': 'KRW', taiwan: 'TWD', china: 'CNY', mongolia: 'MNT', nepal: 'NPR',
  india: 'INR', 'sri-lanka': 'LKR', kyrgyzstan: 'KGS', uzbekistan: 'UZS', kazakhstan: 'KZT', tajikistan: 'TJS',
  australia: 'AUD', 'new-zealand': 'NZD',
};

export interface PlaceLink { app: string; label: string; url: string; note?: string }

export function placeAppLinks(d: Destination, countryEn: string): PlaceLink[] {
  const c = d.kind === 'country' ? d.id : d.country;
  const q = encodeURIComponent(`${d.en}, ${countryEn}`);
  const out: PlaceLink[] = [
    { app: 'windy', label: 'Windy: מפת גשם כאן', url: `https://www.windy.com/?rain,${d.lat.toFixed(3)},${d.lng.toFixed(3)},${d.kind === 'country' ? 6 : 9}` },
    { app: 'accuweather', label: 'AccuWeather: תחזית', url: `https://www.accuweather.com/en/search-locations?query=${encodeURIComponent(d.en)}` },
  ];
  const cur = CURRENCY[c];
  if (cur) out.push({ app: 'xe', label: `XE: שקל ← ${cur}`, url: `https://www.xe.com/currencyconverter/convert/?Amount=100&From=ILS&To=${cur}` });
  const lang = LANG[c];
  if (lang) out.push({ app: 'translate', label: `תרגום ל${lang[1]}`, url: `https://translate.google.com/?sl=iw&tl=${lang[0]}&op=translate`, note: `להוריד ${lang[1]} לאופליין מראש` });
  if (d.kind !== 'country') out.push({ app: 'gmaps', label: 'ניווט לכאן (Google Maps)', url: `https://www.google.com/maps/dir/?api=1&destination=${d.lat},${d.lng}` });
  if (GRAB.has(c) && d.kind !== 'country') out.push({ app: 'grab', label: 'הזמנת Grab לכאן', url: `grab://open?screenType=BOOKING&dropOffLatitude=${d.lat}&dropOffLongitude=${d.lng}&dropOffName=${encodeURIComponent(d.en)}`, note: 'ניסיוני: אם היעד לא מופיע, הקלידו אותו באפליקציה' });
  else if (GRAB.has(c)) out.push({ app: 'grab', label: 'Grab פועל במדינה', url: 'https://www.grab.com', note: 'לבדוק זמינות בעיר עצמה באפליקציה' });
  if (d.kind === 'trek' || d.interests.includes('trekking'))
    out.push({ app: 'alltrails', label: 'AllTrails: מסלולים באזור', url: `https://www.google.com/search?q=site%3Aalltrails.com+${q}` });
  return out;
}

const KEY = 'trip-planner-apps';
export function loadApps(): Record<string, boolean> { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } }
export function saveApps(v: Record<string, boolean>) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* private mode */ } }
