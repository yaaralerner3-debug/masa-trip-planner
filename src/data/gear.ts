// Starter packing list for a long backpacking trip. Quantities and weights are rough estimates
// (grams for one item) to help plan, not a rule. Tags decide when an item is suggested.
import type { GearBag, GearCat } from '../types';

export type GearTag = 'base' | 'trek' | 'cold' | 'beach' | 'dive' | 'moto';
export interface GearTpl { id: string; name: string; cat: GearCat; bag: GearBag; rec: number; grams?: number; tag: GearTag; note?: string }

export const GEAR_CAT_HE: Record<GearCat, string> = {
  docs: '📄 מסמכים וכסף', clothes: '👕 בגדים', sleep: '🛏️ שינה', tech: '🔌 טכנולוגיה', health: '💊 עזרה ראשונה ובריאות',
  wash: '🧴 רחצה', trek: '🥾 טרקים', beach: '🏝️ ים', cold: '🧣 קור', misc: '🧰 שונות',
};
export const BAG_HE: Record<GearBag, string> = { big: '🎒 תיק גדול', day: '🎒 תיק יום', body: '👝 על הגוף' };
export const TAG_HE: Record<GearTag, string> = { base: 'בסיס', trek: '🥾 טרקים', cold: '❄️ קור והרים', beach: '🏝️ חופים', dive: '🤿 צלילה', moto: '🛵 קטנוע/אופנוע' };

export const GEAR: GearTpl[] = [
  // documents & money (on the body)
  { id: 'passport', name: 'דרכון (בתוקף 6 חודשים לפחות אחרי החזרה)', cat: 'docs', bag: 'body', rec: 1, grams: 40, tag: 'base' },
  { id: 'passport-copy', name: 'צילומי דרכון ותמונות פספורט לוויזות', cat: 'docs', bag: 'big', rec: 6, grams: 5, tag: 'base' },
  { id: 'cards', name: 'שני כרטיסי אשראי מחברות שונות (אחד גיבוי בתיק הגדול)', cat: 'docs', bag: 'body', rec: 2, grams: 10, tag: 'base' },
  { id: 'cash-usd', name: 'דולרים במזומן לחירום ולוויזות', cat: 'docs', bag: 'body', rec: 1, grams: 20, tag: 'base' },
  { id: 'insurance-doc', name: 'פוליסת ביטוח (מודפסת + בטלפון)', cat: 'docs', bag: 'big', rec: 1, grams: 10, tag: 'base' },
  { id: 'license', name: 'רישיון נהיגה בינלאומי', cat: 'docs', bag: 'body', rec: 1, grams: 20, tag: 'moto', note: 'עם דרגת אופנוע אם רוכבים' },
  { id: 'money-belt', name: 'פאוץ׳ / חגורת כסף נסתרת', cat: 'docs', bag: 'body', rec: 1, grams: 60, tag: 'base' },
  // clothes
  { id: 'tshirt', name: 'חולצות קצרות (נושמות, מתייבשות מהר)', cat: 'clothes', bag: 'big', rec: 5, grams: 150, tag: 'base' },
  { id: 'longsleeve', name: 'חולצה ארוכה דקה (שמש, יתושים, מקדשים)', cat: 'clothes', bag: 'big', rec: 2, grams: 200, tag: 'base' },
  { id: 'pants', name: 'מכנסיים ארוכים קלים', cat: 'clothes', bag: 'big', rec: 2, grams: 350, tag: 'base' },
  { id: 'shorts', name: 'מכנסיים קצרים', cat: 'clothes', bag: 'big', rec: 2, grams: 200, tag: 'base' },
  { id: 'underwear', name: 'תחתונים', cat: 'clothes', bag: 'big', rec: 7, grams: 50, tag: 'base' },
  { id: 'socks', name: 'גרביים', cat: 'clothes', bag: 'big', rec: 5, grams: 50, tag: 'base' },
  { id: 'sarong', name: 'סרונג / צעיף (כיסוי במקדשים, מגבת, שמיכה)', cat: 'clothes', bag: 'day', rec: 1, grams: 200, tag: 'base' },
  { id: 'rain-jacket', name: 'מעיל גשם קל', cat: 'clothes', bag: 'day', rec: 1, grams: 300, tag: 'base' },
  { id: 'fleece', name: 'פליז', cat: 'clothes', bag: 'big', rec: 1, grams: 400, tag: 'base' },
  { id: 'sandals', name: 'סנדלים / כפכפים', cat: 'clothes', bag: 'big', rec: 1, grams: 400, tag: 'base' },
  { id: 'shoes', name: 'נעלי הליכה נוחות', cat: 'clothes', bag: 'body', rec: 1, grams: 800, tag: 'base' },
  { id: 'hat', name: 'כובע שמש', cat: 'clothes', bag: 'day', rec: 1, grams: 80, tag: 'base' },
  // sleep
  { id: 'sleep-sheet', name: 'סדין שינה (ליינר)', cat: 'sleep', bag: 'big', rec: 1, grams: 250, tag: 'base' },
  { id: 'earplugs', name: 'אטמי אוזניים ורטייה לעיניים', cat: 'sleep', bag: 'day', rec: 1, grams: 20, tag: 'base' },
  { id: 'padlock', name: 'מנעול קטן ללוקר', cat: 'sleep', bag: 'big', rec: 2, grams: 60, tag: 'base' },
  { id: 'sleeping-bag', name: 'שק שינה (לפי הטמפרטורה בטרק)', cat: 'sleep', bag: 'big', rec: 1, grams: 1100, tag: 'trek', note: 'בנפאל ובפאמיר אפשר גם לשכור במקום' },
  // tech
  { id: 'phone', name: 'טלפון + כיסוי עמיד', cat: 'tech', bag: 'body', rec: 1, grams: 200, tag: 'base' },
  { id: 'charger', name: 'מטען וכבלים', cat: 'tech', bag: 'day', rec: 1, grams: 120, tag: 'base' },
  { id: 'powerbank', name: 'סוללה ניידת (בתיק היד בטיסה, לא במזוודה)', cat: 'tech', bag: 'day', rec: 1, grams: 250, tag: 'base' },
  { id: 'adapter', name: 'מתאם חשמל אוניברסלי', cat: 'tech', bag: 'day', rec: 1, grams: 100, tag: 'base' },
  { id: 'headphones', name: 'אוזניות', cat: 'tech', bag: 'day', rec: 1, grams: 50, tag: 'base' },
  { id: 'headlamp', name: 'פנס ראש', cat: 'tech', bag: 'day', rec: 1, grams: 80, tag: 'base' },
  { id: 'esim', name: 'eSIM / סים מקומי', cat: 'tech', bag: 'body', rec: 1, tag: 'base' },
  // health
  { id: 'firstaid', name: 'ערכת עזרה ראשונה (פלסטרים, חבישה, אלכוג׳ל)', cat: 'health', bag: 'big', rec: 1, grams: 300, tag: 'base' },
  { id: 'meds', name: 'תרופות קבועות לכל הטיול + מרשם באנגלית', cat: 'health', bag: 'day', rec: 1, grams: 100, tag: 'base' },
  { id: 'painkillers', name: 'משככי כאבים, אנטי־היסטמין, נגד שלשול, מלחי החזר נוזלים', cat: 'health', bag: 'big', rec: 1, grams: 150, tag: 'base', note: 'להתייעץ במרפאת מטיילים' },
  { id: 'repellent', name: 'דוחה יתושים', cat: 'health', bag: 'day', rec: 1, grams: 100, tag: 'base' },
  { id: 'sunscreen', name: 'קרם הגנה', cat: 'health', bag: 'day', rec: 1, grams: 150, tag: 'base' },
  { id: 'sanitizer', name: 'ג׳ל לחיטוי ידיים', cat: 'health', bag: 'day', rec: 1, grams: 60, tag: 'base' },
  { id: 'water-filter', name: 'בקבוק עם מסנן / טבליות טיהור', cat: 'health', bag: 'day', rec: 1, grams: 200, tag: 'trek' },
  // wash
  { id: 'towel', name: 'מגבת מיקרופייבר', cat: 'wash', bag: 'big', rec: 1, grams: 250, tag: 'base' },
  { id: 'toiletries', name: 'תיק רחצה (מברשת, משחה, דאודורנט, שמפו מוצק)', cat: 'wash', bag: 'big', rec: 1, grams: 500, tag: 'base' },
  { id: 'laundry', name: 'חבל כביסה, אטבים וסבון כביסה', cat: 'wash', bag: 'big', rec: 1, grams: 100, tag: 'base' },
  { id: 'tissues', name: 'טישו ומגבונים לחים', cat: 'wash', bag: 'day', rec: 1, grams: 80, tag: 'base' },
  // trek
  { id: 'boots', name: 'נעלי טרק מורגלות', cat: 'trek', bag: 'body', rec: 1, grams: 1200, tag: 'trek' },
  { id: 'trek-socks', name: 'גרבי טרק', cat: 'trek', bag: 'big', rec: 3, grams: 80, tag: 'trek' },
  { id: 'poles', name: 'מקלות הליכה', cat: 'trek', bag: 'big', rec: 1, grams: 500, tag: 'trek', note: 'אפשר לקנות או לשכור בקטמנדו ובפוקהרה' },
  { id: 'rain-cover', name: 'כיסוי גשם לתיק', cat: 'trek', bag: 'big', rec: 1, grams: 120, tag: 'trek' },
  { id: 'dry-bags', name: 'שקיות אטומות למים', cat: 'trek', bag: 'big', rec: 3, grams: 50, tag: 'trek' },
  { id: 'snacks', name: 'חטיפי אנרגיה', cat: 'trek', bag: 'day', rec: 6, grams: 50, tag: 'trek' },
  { id: 'whistle', name: 'משרוקית ושמיכת הישרדות', cat: 'trek', bag: 'day', rec: 1, grams: 80, tag: 'trek' },
  // cold
  { id: 'down', name: 'מעיל פוך', cat: 'cold', bag: 'big', rec: 1, grams: 500, tag: 'cold' },
  { id: 'thermal', name: 'תרמי עליון ותחתון', cat: 'cold', bag: 'big', rec: 2, grams: 200, tag: 'cold' },
  { id: 'beanie', name: 'כובע צמר וכפפות', cat: 'cold', bag: 'day', rec: 1, grams: 120, tag: 'cold' },
  { id: 'buff', name: 'באף / צווארון', cat: 'cold', bag: 'day', rec: 1, grams: 40, tag: 'cold' },
  { id: 'sunglasses', name: 'משקפי שמש (UV, חשוב בגובה)', cat: 'cold', bag: 'day', rec: 1, grams: 30, tag: 'cold' },
  // beach
  { id: 'swimsuit', name: 'בגד ים', cat: 'beach', bag: 'big', rec: 2, grams: 100, tag: 'beach' },
  { id: 'rashguard', name: 'חולצת לייקרה (שמש בשנורקל)', cat: 'beach', bag: 'big', rec: 1, grams: 150, tag: 'beach' },
  { id: 'phone-pouch', name: 'כיס אטום לטלפון', cat: 'beach', bag: 'day', rec: 1, grams: 40, tag: 'beach' },
  { id: 'reef-sunscreen', name: 'קרם הגנה ידידותי לשונית', cat: 'beach', bag: 'day', rec: 1, grams: 100, tag: 'beach' },
  { id: 'mask', name: 'מסכת שנורקל', cat: 'beach', bag: 'big', rec: 1, grams: 250, tag: 'dive', note: 'אפשר לשכור במקום' },
  { id: 'dive-card', name: 'תעודת צולל + פנקס צלילות', cat: 'docs', bag: 'big', rec: 1, grams: 20, tag: 'dive' },
  // moto
  { id: 'helmet-note', name: 'קסדה (לשכור תמיד עם הקטנוע, לא לוותר)', cat: 'misc', bag: 'body', rec: 1, tag: 'moto' },
  // misc
  { id: 'daypack', name: 'תיק יום מתקפל', cat: 'misc', bag: 'big', rec: 1, grams: 300, tag: 'base' },
  { id: 'bottle', name: 'בקבוק מים רב־פעמי', cat: 'misc', bag: 'day', rec: 1, grams: 150, tag: 'base' },
  { id: 'ziplocks', name: 'שקיות זיפלוק', cat: 'misc', bag: 'big', rec: 6, grams: 5, tag: 'base' },
  { id: 'pen', name: 'עט (טפסי גבול ומכס)', cat: 'misc', bag: 'day', rec: 1, grams: 10, tag: 'base' },
  { id: 'knife', name: 'אולר (רק בתיק הגדול בטיסה)', cat: 'misc', bag: 'big', rec: 1, grams: 80, tag: 'base' },
  { id: 'tag', name: 'תג לתיק עם פרטי קשר', cat: 'misc', bag: 'big', rec: 1, grams: 10, tag: 'base' },
];
