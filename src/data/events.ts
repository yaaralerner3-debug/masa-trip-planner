// Annual festivals and events that matter to a backpacker in Asia and Oceania.
// Only well-known, long-running events. Most follow a lunar calendar, so the exact dates move
// every year: those are marked `fixed: false` and the UI says "check the date". Never show a
// lunar event's day as if it were confirmed.

export type EventType = 'party' | 'festival' | 'holiday' | 'nature';

export interface TripEvent {
  id: string;
  he: string;
  country: string;          // country id
  place?: string;           // destination id where it is biggest
  type: EventType;
  months: number[];         // months it can fall in (1–12)
  fixed?: { from: string; to: string }; // MM-DD, only when the date is the same every year
  what: string;             // Hebrew: what it is
  impact?: string;          // Hebrew: practical effect (closures, crowds, book ahead)
  search: string;           // English search phrase for the official dates
}

export const EVENT_TYPE_HE: Record<EventType, string> = { party: 'מסיבות', festival: 'פסטיבלים', holiday: 'חגים', nature: 'טבע ועונה' };

export const EVENTS: TripEvent[] = [
  { id: 'songkran', he: 'סונגקראן (ראש השנה התאילנדי)', country: 'thailand', place: 'chiang-mai', type: 'festival', months: [4], fixed: { from: '04-13', to: '04-15' },
    what: 'מלחמת מים ענקית בכל המדינה. הכי גדול בצ׳יאנג מאי ובבנגקוק.', impact: 'אוטובוסים ולינה מתמלאים, להזמין מראש. לשמור את הטלפון בשקית אטומה.', search: 'Songkran festival dates' },
  { id: 'loy-krathong', he: 'לוי קראתונג ויי פנג', country: 'thailand', place: 'chiang-mai', type: 'festival', months: [10, 11],
    what: 'משיטים קישוטים על המים ובצ׳יאנג מאי משחררים אלפי פנסים לשמיים. בירח המלא של החודש ה־12 בלוח התאילנדי.', impact: 'לינה בצ׳יאנג מאי מתמלאת שבועות מראש.', search: 'Loy Krathong Yi Peng Chiang Mai dates' },
  { id: 'tet', he: 'טט (ראש השנה הווייטנאמי)', country: 'vietnam', type: 'holiday', months: [1, 2],
    what: 'החג הכי גדול בווייטנאם, לפי הלוח הירחי.', impact: 'הרבה עסקים סגורים כמה ימים, תחבורה מלאה ויקרה יותר. לתכנן מראש.', search: 'Tet Vietnam lunar new year dates' },
  { id: 'cny-sg', he: 'ראש השנה הסיני', country: 'singapore', place: 'singapore-city', type: 'holiday', months: [1, 2],
    what: 'קישוטים, שווקים ותהלוכות בצ׳יינה טאון. נחגג גם בטייוואן ובסין.', impact: 'חלק מהחנויות סגורות יומיים־שלושה, טיסות יקרות באזור.', search: 'Chinese New Year dates' },
  { id: 'holi', he: 'הולי (חג הצבעים)', country: 'india', place: 'varanasi', type: 'festival', months: [2, 3],
    what: 'זורקים אבקות צבע ומים ברחובות. נחגג גם בנפאל.', impact: 'לבוא בבגדים שלא חבל עליהם. לנשים כדאי להיות בקבוצה.', search: 'Holi festival dates' },
  { id: 'diwali', he: 'דיוואלי (חג האורות)', country: 'india', place: 'jaipur', type: 'holiday', months: [10, 11],
    what: 'מנורות, זיקוקים וקישוטים בכל הודו. בנפאל נחגג כטיהאר.', impact: 'רכבות מלאות לפני ואחרי החג.', search: 'Diwali dates' },
  { id: 'dashain', he: 'דשאין', country: 'nepal', place: 'kathmandu', type: 'holiday', months: [9, 10],
    what: 'החג הגדול של נפאל, כשבועיים.', impact: 'משרדים סגורים, אוטובוסים מלאים בנסיעות הביתה. טוב לדעת לפני טרק.', search: 'Dashain festival dates' },
  { id: 'nyepi', he: 'ניפי (יום השקט בבאלי)', country: 'indonesia', place: 'ubud', type: 'holiday', months: [3, 4],
    what: 'יום שבו כל באלי שקטה: אסור לצאת לרחוב, בלי אורות ובלי רעש. בערב שלפני יש תהלוכות של בובות ענק.', impact: 'שדה התעופה של באלי סגור ל־24 שעות. לא לקבוע טיסה ביום הזה.', search: 'Nyepi Bali date' },
  { id: 'vesak', he: 'וסאק', country: 'sri-lanka', place: 'kandy', type: 'holiday', months: [4, 5, 6],
    what: 'יום ההולדת של הבודהה: פנסים ודוכני אוכל חינם בסרי לנקה, טקסים במקדשים בכל האזור.', impact: 'בחלק מהמדינות אין מכירת אלכוהול ביום הזה.', search: 'Vesak dates' },
  { id: 'esala-perahera', he: 'אסלה פרהרה בקנדי', country: 'sri-lanka', place: 'kandy', type: 'festival', months: [7, 8],
    what: 'תהלוכות לילה עם פילים מקושטים, רקדנים ומתופפים, כעשרה לילות.', impact: 'לינה בקנדי מתמלאת ומתייקרת.', search: 'Kandy Esala Perahera dates' },
  { id: 'naadam', he: 'נאדאם', country: 'mongolia', place: 'ulaanbaatar', type: 'festival', months: [7], fixed: { from: '07-11', to: '07-13' },
    what: 'פסטיבל לאומי: היאבקות, מרוצי סוסים וחץ וקשת.', impact: 'אולן בטור מלאה, להזמין לינה וסיורים מראש.', search: 'Naadam festival' },
  { id: 'gion', he: 'גיון מצוּרי', country: 'japan', place: 'kyoto', type: 'festival', months: [7], fixed: { from: '07-01', to: '07-31' },
    what: 'פסטיבל לאורך כל יולי בקיוטו. השיא: תהלוכות המרכבות ב־17 וב־24 ביולי.', impact: 'קיוטו עמוסה ויקרה בימי התהלוכות.', search: 'Gion Matsuri schedule' },
  { id: 'hanami', he: 'פריחת הדובדבן (הנאמי)', country: 'japan', place: 'tokyo', type: 'nature', months: [3, 4],
    what: 'פיקניקים מתחת לעצי הדובדבן הפורחים. הפריחה זזה מדרום לצפון לאורך כשבועיים־שלושה.', impact: 'העונה הכי עמוסה ביפן. להזמין לינה מוקדם.', search: 'Japan cherry blossom forecast' },
  { id: 'sapporo-snow', he: 'פסטיבל השלג של סאפורו', country: 'japan', type: 'festival', months: [2],
    what: 'פסלי שלג וקרח ענקיים בעיר, כשבוע בתחילת פברואר.', search: 'Sapporo Snow Festival dates' },
  { id: 'pushkar-fair', he: 'יריד הגמלים בפושקר', country: 'india', place: 'pushkar-town', type: 'festival', months: [10, 11],
    what: 'יריד גמלים ובקר ענק עם תחרויות ושוק, לקראת הירח המלא של חודש קרטיק.', impact: 'לינה בפושקר מתייקרת מאוד.', search: 'Pushkar Camel Fair dates' },
  { id: 'hornbill', he: 'פסטיבל ההורנביל בנגאלנד', country: 'india', type: 'festival', months: [12], fixed: { from: '12-01', to: '12-10' },
    what: 'פסטיבל השבטים של נגאלנד: ריקודים, מוזיקה ואוכל מקומי.', impact: 'צריך היתר כניסה (ILP) לנגאלנד.', search: 'Hornbill Festival Nagaland' },
  { id: 'paro-tshechu', he: 'פארו צ׳צ׳ו', country: 'bhutan', place: 'paro', type: 'festival', months: [3, 4],
    what: 'ריקודי מסכות במנזר של פארו, חמישה ימים באביב.', impact: 'טיסות ומדריכים לבהוטן נתפסים מוקדם.', search: 'Paro Tshechu dates' },
  { id: 'sydney-nye', he: 'זיקוקי ראש השנה בסידני', country: 'australia', place: 'sydney', type: 'party', months: [12], fixed: { from: '12-31', to: '12-31' },
    what: 'מופע הזיקוקים מעל גשר הנמל.', impact: 'לתפוס מקום מוקדם בבוקר, חלק מנקודות התצפית בתשלום.', search: 'Sydney New Year Eve fireworks' },
];

// Monthly events tied to the full moon. Dates are calculated, so they can be off by a day,
// and organisers sometimes move a party for a Buddhist holiday.
export const MOON_EVENTS: Omit<TripEvent, 'months' | 'fixed'>[] = [
  { id: 'full-moon-party', he: 'מסיבת הירח המלא', country: 'thailand', place: 'koh-phangan', type: 'party',
    what: 'מסיבת חוף ענקית בהאד רין, קו פנגן.', impact: 'לינה באי מתמלאת. לשמור על החפצים ועל המשקה.', search: 'Full Moon Party Koh Phangan dates' },
  { id: 'hoi-an-lantern', he: 'ליל הפנסים בהוי אן', country: 'vietnam', place: 'hoi-an', type: 'festival',
    what: 'בכל ירח מלא העיר העתיקה מכבה אורות חשמל ומדליקה פנסים, ומשיטים נרות על הנהר.', search: 'Hoi An full moon lantern festival dates' },
];
