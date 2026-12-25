import type { AppState } from '../state/model';
import { countries, country, place, places, type Place } from './catalog';
import { countDays, month, MONTHS } from './dates';
import { formatNumber, toShekels } from './money';
import { schedule, seasonOn, stopOn } from './route';
import { formatPrice, formatRange, legKey, modeName, pick, ways } from './ways';

export type Answer = { text: string; links: { title: string; to: string }[]; known: boolean };
const plain = (s: string) => s.replace(/[׳'’"״?!.,]/g, '').replace(/[־-]/g, ' ').toLowerCase();

/** The longest name that appears in the question wins, so "קו פי פי" is not taken for something shorter. */
function named<X extends { name: string; id: string }>(q: string, list: X[]): X | undefined {
  const words = ` ${q} `;
  return list.map((x) => ({ x, n: plain(x.name.split(' (')[0]) })).filter(({ n, x }) => new RegExp(`(^|[^א-ת])[ובלמהש]{0,2}${n.replace(/[^\wא-ת ]/g, '')}([^א-ת]|$)`).test(words) || words.includes(` ${x.id.replace(/-/g, ' ')} `))
    .sort((a, b) => b.n.length - a.n.length)[0]?.x;
}

/** Plain rules over what is saved in the phone. Nothing is guessed: with no answer it says so. */
export function answer(question: string, s: AppState, now: string): Answer {
  const q = plain(question), has = (...w: string[]) => w.some((x) => q.includes(x));
  const say = (text: string, ...links: Answer['links']): Answer => ({ text, links, known: true });
  const stops = schedule(s.route), here = stopOn(s.route, now) ?? stops[0] ?? null;
  const p: Place | undefined = named(q, places) ?? (here ? place(here.id) : undefined);
  const land = named(q, countries) ?? (p && country(p.country));
  const open = (x: Place) => ({ title: `לפתוח את ${x.name}`, to: `/place/${x.id}` });
  const choose = { title: 'לבחור מקומות', to: '/discover' };

  if (has('אמת', 'חובה', 'משחק')) return say('יאללה, מי מתחיל?', { title: 'אמת או חובה', to: '/play' });
  if (has('מה הלאה', 'לאן הלאה', 'תחנה הבאה')) return say('אומרים לי מה בא לכם וכמה זמן נשאר, ואני מציעה שלושה מקומות שונים.', { title: 'מה הלאה?', to: '/next' });
  if (has('סביבי', 'קרוב אליי', 'קרוב אלי', 'בסביבה')) return say('אטרקציות לפי מרחק, גם בלי אינטרנט.', { title: 'מה יש סביבי', to: '/around' });
  if (has('לוח שנה', 'יום אחרי יום', 'לפי ימים')) return say('כל יום עם מה שעושים בו, ההזמנות והחגים בדרך.', { title: 'יום אחרי יום', to: '/calendar' });
  if (has('הזמנה', 'הזמנות', 'הזמנתי')) return say(s.bookings.length ? `רשומות ${s.bookings.length} הזמנות.` : 'עוד לא נרשמו הזמנות.', { title: 'להזמנות', to: '/bookings' });
  if (has('איך אומרים', 'לתרגם', 'תרגום', 'תרגמ', 'שפה')) return say('יש משפטים בסיסיים עם השמעה, וקישור לתרגום חופשי.', { title: 'לדבר', to: '/talk' });
  if (has('גראב', 'grab', 'בולט', 'bolt', 'מונית')) return say('לכל מדינה יש אפליקציית נסיעות אחרת.', { title: 'נסיעות בעיר', to: '/rides' });
  if (has('esim', 'כרטיס סים', 'חבילת גלישה', 'חיסון')) return say('הכול במקום אחד, כדי לסדר עוד בבית.', { title: 'לפני הטיסה', to: '/before' });
  if (has('יומן')) return say('כותבים שורה או מוסיפים תמונה, והתאריך והמקום נכנסים לבד.', { title: 'ליומן', to: '/diary' });
  if (has('מסלול') && has('תבנ', 'לבנות', 'בני', 'תכנ')) return say('אומרים לי כמה זמן ומה חייב להיות, ואני בונה כמה חלופות. מה שנעול לא זז.', { title: 'לבנות לי מסלול', to: '/build' });
  if (has('מתאים לי', 'מתאימים לי', 'מתאימה לי', 'להתאים')) return say('זה לפי התשובות שלך בהיכרות. אפשר לשנות אותן מתי שרוצים.', { title: 'מה מתאים לי', to: '/quiz' });
  if (has('תזכיר', 'תזכורת', 'הולדת', 'פרחים')) return say('כותבים שם ותאריך, והטלפון יזכיר לבד, גם בלי קליטה.', { title: 'לתזכורות', to: '/reminders' });
  if (has('חירום', 'משטרה', 'אמבולנס', 'גנבו')) return say('מספרי החירום לפי המדינות שלכם, בלחיצה אחת.', { title: 'חירום', to: '/emergency' });
  if (has('לארוז', 'ציוד', 'תיק')) return say('יש רשימה לפי המקומות שבמסלול, ובדיקה מהירה לפני כל מעבר.', { title: 'לרשימת הציוד', to: '/packing' }, { title: 'בדיקה לפני שזזים', to: '/check' });
  if (has('מזג', 'תחזית', 'גשם')) {
    const m = here?.from ? month(now) : null, season = p && m ? { good: 'חודש טוב', ok: 'חודש בסדר', bad: 'לא העונה' }[seasonOn(p.id, m) ?? 'ok'] : '';
    return say(`תחזית אמיתית צריכה אינטרנט, והיא תתווסף בהמשך. ${p ? `מה שידוע על ${p.name}: ${season ? `${MONTHS[m! - 1]} הוא ${season}. ` : ''}${p.season ?? ''}` : ''}`, ...(p ? [open(p)] : []));
  }
  if (has('ויזה', 'כניסה', 'להיכנס') && land) return say(land.noEntry ? `ל${land.name} אין כניסה עם דרכון ישראלי.` : land.info?.visa ?? `כללי הכניסה ל${land.name} עוד לא ידועים לי.`, { title: `לפתוח את ${land.name}`, to: `/country/${land.id}` });
  if (has('דרכון', 'מסמך', 'מסמכים', 'ביטוח', 'ויזה')) return say('כל המסמכים שמורים רק בטלפון הזה.', { title: 'למסמכים', to: '/documents' });
  if (has('הוצאנו', 'תקציב', 'להמיר', 'המרה', 'שקל') || (has('כמה') && has('עולה', 'כסף'))) {
    const sum = s.expenses.reduce((n, e) => n + toShekels(e.amount, e.currency), 0);
    return say(sum ? `עד עכשיו רשומים ${formatNumber(sum)} ₪.` : 'עוד לא נרשמו הוצאות.', { title: 'לכסף ולהמרה', to: '/money' });
  }
  if (has('ממשיכ', 'אחר כך', 'הבא', 'להגיע', 'מגיעים', 'נוסעים')) {
    const to = named(q, places) ? stops.find((x) => x.id === p?.id) : here ? stops[here.index + 1] : undefined, from = to && stops[to.index - 1];
    if (!to || !from) return p && named(q, places) ? say(p.access, open(p)) : say(stops.length ? 'זאת התחנה האחרונה במסלול.' : 'עוד אין מסלול. קודם בוחרים כמה מקומות.', stops.length ? { title: 'למסלול', to: '/route' } : choose);
    const a = place(from.id)!, b = place(to.id)!, w = pick(ways(a, b), s.route.way[legKey(a.id, b.id)]);
    return say(`מ${a.name} ל${b.name}: ${w ? `${modeName(w, a.country)}${w.time ? `, ${formatRange(w.time)}` : ''}${w.price ? `, ${formatPrice(w.price)} לשניים` : ', המחיר לא ידוע'}.` : 'עוד אין לי מספיק מידע כדי להמליץ.'}`, { title: 'להשוות את כל הדרכים', to: `/way/${legKey(a.id, b.id)}` }, open(b));
  }
  if (p && has('אוכל', 'אוכלים', 'לאכול', 'מסעד')) return say(p.food.length ? `ב${p.name}: ${p.food.slice(0, 3).map((f) => `${f.name}, ${f.text}`).join(' ')}` : `על מסעדות ב${p.name} עוד אין לי מידע.`, open(p));
  if (p && has('לישון', 'ישנים', 'מלון', 'הוסטל', 'לינה')) return say(p.stays.length ? `ב${p.name}: ${p.stays.slice(0, 3).map((x) => x.name).join(', ')}.` : `על לינה ב${p.name} עוד אין לי מידע.`, open(p));
  if (p && (named(q, places) || has('עושים', 'לעשות', 'היום', 'לראות', 'אטרקצ')))
    return say(`ב${p.name} כדאי: ${p.sights.filter((x) => x.must).concat(p.sights.filter((x) => !x.must)).slice(0, 3).map((x) => x.name).join(', ')}. מומלץ ${countDays(p.days[1])}.`, open(p));
  if (land && named(q, countries)) return say(land.about, { title: `לפתוח את ${land.name}`, to: `/country/${land.id}` });
  return { known: false, text: stops.length ? 'את זה אני עוד לא יודעת לענות בלי אינטרנט. אפשר לשאול על מקום, אוכל, לינה, מעבר, ויזה או ציוד.' : 'עוד אין מסלול. קודם בוחרים כמה מקומות, ואז אפשר לשאול אותי עליהם.', links: [choose] };
}
