import type { AppState } from '../state/model';
import { countries, country, GUIDE, place, places, type GuideKind, type Place } from './catalog';
import { countDays, fullDate, month, MONTHS } from './dates';
import { formatNumber, toShekels } from './money';
import { bestLeaving, schedule, seasonOn, seasonsFrom, stopOn } from './route';
import { formatPrice, formatRange, legKey, modeName, pick, ways } from './ways';

export type Answer = { text: string; links: { title: string; to: string }[]; known: boolean };
const plain = (s: string) => s.replace(/[׳'’"״?!.,]/g, '').replace(/[־-]/g, ' ').toLowerCase();

/** The longest name that appears in the question wins, so "קו פי פי" is not taken for something shorter. */
function named<X extends { name: string; id: string }>(q: string, list: X[]): X | undefined {
  const words = ` ${q} `;
  return list.map((x) => ({ x, n: plain(x.name.split(' (')[0]) })).filter(({ n, x }) => new RegExp(`(^|[^א-ת])[ובלמהש]{0,2}${n.replace(/[^\wא-ת ]/g, '')}([^א-ת]|$)`).test(words) || words.includes(` ${x.id.replace(/-/g, ' ')} `))
    .sort((a, b) => b.n.length - a.n.length)[0]?.x;
}

const months = (l: number[]) => l.map((m) => MONTHS[m - 1]).join(', ');
function whenToFly(b: NonNullable<ReturnType<typeof bestLeaving>>, s: AppState): string {
  const tell = (x: { good: number; bad: number }) => (x.good === b.days ? `כל ${countDays(b.days)} בעונה הטובה` : `${x.good} מתוך ${b.days} ימים בעונה הטובה${x.bad ? `, ${x.bad} לא בעונה` : ''}`);
  const now = s.route.start && s.route.start >= b.from && s.route.start <= b.to ? null : s.route.start && seasonsFrom(s.route, s.route.start), weak = b.weak.filter((w) => w.season === 'bad').slice(0, 3).map((w) => place(w.id)!.name);
  return [
    b.from === b.to ? `הכי טוב לצאת ב־${fullDate(b.from)}: ${tell(b)}.` : `הכי טוב לצאת בין ${fullDate(b.from)} ל־${fullDate(b.to)}: ${tell(b)}.`,
    ...(weak.length ? [`גם אז חלק מהימים לא בעונה ב: ${weak.join(', ')}. סדר אחר של המסלול יכול לעזור.`] : []),
    ...(s.route.start && !now ? [`התאריך שלכם, ${fullDate(s.route.start)}, כבר בתוך הטווח הזה.`] : now ? [`בתאריך שרשום עכשיו, ${fullDate(s.route.start!)}: ${tell(now)}.`] : []),
    ...(s.bookings.some((x) => x.date) ? ['יש הזמנות עם תאריך, אז לבדוק אותן לפני שמזיזים.'] : []),
    'זה לפי העונות בכל מקום ולפי הסדר של עכשיו. מחיר הטיסה לא נכלל, ואותו בודקים באינטרנט.',
  ].join(' ');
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

  const asked = named(q, places), askedLand = named(q, countries);
  if (has('מתי', 'איזה יום', 'איזה תאריך', 'איזה חודש', 'עונה') && has('כדאי', 'הכי טוב', 'מומלץ', 'עונה', 'לטוס', 'לצאת') && !has('הזמנ')) {
    const x = asked ?? askedLand;
    if (x) return x.best.length ? say(`הזמן הכי טוב ל${x.name}: ${months(x.best)}.${x.ok.length ? ` בסדר גם: ${months(x.ok)}.` : ''}${asked?.season ? ` ${asked.season}` : ''}`, { title: `לפתוח את ${x.name}`, to: asked ? `/place/${x.id}` : `/country/${x.id}` }) : say(`על העונות ב${x.name} עוד אין לי מידע.`);
    if (stopOn(s.route, now)) return say('אתם כבר בדרך. אפשר לבחור לאן ממשיכים לפי העונה.', { title: 'מה הלאה?', to: '/next' });
    const b = bestLeaving(s.route, now);
    if (b) return say(whenToFly(b, s), { title: s.route.start ? 'לשנות תאריך במסלול' : 'לבחור תאריך במסלול', to: '/route' }, { title: 'לבנות מסלול לפי העונות', to: '/build' });
  }

  const guide = (k: GuideKind) => p?.guide?.filter((g) => g.k === k) ?? [], tell = (k: GuideKind): Answer | null => { const l = guide(k); return l.length ? say(`${p!.name}, ${GUIDE.find((g) => g[0] === k)![1]}: ${l.map((g) => g.text).join(' ')}`, open(p!)) : null; };
  const kind: GuideKind | null = has('איזה אזור', 'איזו שכונה', 'באיזה מלון אזור', 'שכונה') ? 'area' : has('כספומט', 'מזומן', 'אשראי') ? 'cash' : has('מראש') ? 'book' : has('להיזהר', 'עוקץ', 'עוקצ', 'מסוכן', 'בטוח', 'רמאו', 'רמאי') ? 'watch' : has('להסתובב', 'מסתובבים', 'תחבורה') ? 'move' : has('מפספס', 'לא מוכר', 'סודי') ? 'miss' : null;
  const known = kind && tell(kind);
  if (known) return known;
  if (has('אמת', 'חובה', 'משחק')) return say('יאללה, מי מתחיל?', { title: 'אמת או חובה', to: '/play' });
  if (has('מה הלאה', 'לאן הלאה', 'תחנה הבאה')) return say('אומרים לי מה בא לכם וכמה זמן נשאר, ואני מציעה שלושה מקומות שונים.', { title: 'מה הלאה?', to: '/next' });
  if (has('סביבי', 'קרוב אליי', 'קרוב אלי', 'בסביבה')) return say('אטרקציות לפי מרחק, גם בלי אינטרנט.', { title: 'מה יש סביבי', to: '/around' });
  if (has('לוח שנה', 'יום אחרי יום', 'לפי ימים')) return say('כל יום עם מה שעושים בו, ההזמנות והחגים בדרך.', { title: 'יום אחרי יום', to: '/calendar' });
  if (has('הזמנה', 'הזמנות', 'הזמנתי')) return say(s.bookings.length ? s.bookings.length === 1 ? 'רשומה הזמנה אחת.' : `רשומות ${s.bookings.length} הזמנות.` : 'עוד לא נרשמו הזמנות.', { title: 'להזמנות', to: '/bookings' });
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
    return say(`התחזית לשבוע הקרוב במסך מזג האוויר, וצריך בשבילה אינטרנט. ${p ? `מה שידוע על ${p.name}: ${season ? `${MONTHS[m! - 1]} הוא ${season}. ` : ''}${p.season ?? ''}` : ''}`, { title: 'למזג האוויר', to: '/weather' }, ...(p ? [open(p)] : []));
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
    return say(`ב${p.name} כדאי: ${p.sights.filter((x) => x.must).concat(p.sights.filter((x) => !x.must)).slice(0, 3).map((x) => x.name).join(', ')}.${p.more?.length ? ` ויש עוד: ${p.more.slice(0, 3).map((x) => x.name).join(', ')}.` : ''} מומלץ ${countDays(p.days[1])}.`, open(p));
  if (land && named(q, countries)) return say(land.about, { title: `לפתוח את ${land.name}`, to: `/country/${land.id}` });
  return { known: false, text: stops.length ? 'את זה אני עוד לא יודעת לענות בלי אינטרנט. אפשר לשאול על מקום, אוכל, לינה, מעבר, ויזה או ציוד.' : 'עוד אין מסלול. קודם בוחרים כמה מקומות, ואז אפשר לשאול אותי עליהם.', links: [choose] };
}
