import type { Taste } from './ways';

/** What a person answered. A follow-up is the position of the option in its topic. */
export type Answers = { yes: Record<string, 0 | 1>; more: Record<string, number[]>; about: Record<string, number | number[]> };
export const noAnswers = (): Answers => ({ yes: {}, more: {}, about: {} });
export type Asked = { quiz: Answers; taste: Taste };

/** A photo each, yes or no. `more` is [label, words to look for in what is written about a place]. Words that start with @ are rules in match.ts. */
type Topic = { id: string; ask: string; tags: string[]; more: [label: string, words: string][] };
export const TOPICS: Topic[] = [
{id:'nature',ask: 'טבע פראי?', tags: ['nature'], more: [['מפלים','מפל'],['ג׳ונגלים',"ג['׳]?ונגל|יער גשם|יערות גשם"],['מערות','מער(ה|ת|ות)( |$|,|\\.)'],['אגמים','אגם|אגמי'],['הרי געש','געש'],['מעיינות חמים','מעיינות חמים|אונסן|חמים'],['כוכבים','כוכבים']]},
{id:'trek',ask: 'טרקים?', tags: ['trekking'], more: [['כמה שעות','@short'],['יום שלם','@day'],['כמה ימים ברצף','@long'],['פסגות וזריחות','פסג|זריח'],['לישון בשטח','קמפינג|אוהל|יורט|לינת שטח|בקתה|בקתות']]},
{id:'beach',ask: 'חופים?', tags: ['beach'], more: [['שנורקלינג','שנורקל'],['לקפוץ בין איים','איים|שייט'],['לגונות','לגונ'],['חופים נסתרים','נסתר|מבודד|שקט']]},
{id:'dive',ask: 'מתחת למים?', tags: ['diving'], more: [['קורס צלילה ראשון','קורס|Open Water|PADI'],['כבר יש תעודה','צלילה|צלילות'],['צבים ומנטות','צבי|צב |מנטה|מנטות|כריש'],['ספינות טרופות','טרופ']]},
{id:'surf',ask: 'גלישה?', tags: ['surf'], more: [['פעם ראשונה','@surf0'],['קצת ניסיון','@surf0'],['עומדים על הגל','@surf1']]},
{id:'wild',ask: 'חיות בטבע?', tags: ['wildlife'], more: [['ספארי','ספארי'],['פילים','פיל'],['קופים ואורנגאוטנים','קופ|אורנגאוט'],['דולפינים ולווייתנים','דולפינ|לווייתנ|לוויתנ'],['ציפורים','ציפור']]},
{id:'adv',ask: 'אדרנלין?', tags: ['adventure'], more: [['רפטינג','רפטינג'],['קיאקים','קיאק'],['באנג׳י',"באנג"],['טיפוס','טיפוס'],['סוסים','סוס'],['רחיפה','רחיפה|פראגליי?ד|מצנח'],['אומגה','אומג|זיפליין']]},
{id:'moto',ask: 'על שני גלגלים?', tags: ['motorbike'], more: [['לרכוב לבד','אופנוע|קטנוע'],['מאחורי נהג מקומי','אופנוע|איזי ריידר'],['אופניים','אופניים']]},
{id:'culture',ask: 'מקדשים ומסורת?', tags: ['culture'], more: [['מקדשים שקטים','מקדש|פגוד'],['כפרים','כפר'],['פסטיבלים','פסטיבל'],['מלאכות מקומיות','מלאכ|אריג|קרמיק|משי|סדנ'],['לישון אצל מקומיים','הומסטיי|אצל מקומיים|אצל משפח|אירוח']]},
{id:'history',ask: 'מקומות עתיקים?', tags: ['history'], more: [['ערים עתיקות','עתיק'],['ארמונות ומבצרים','ארמון|ארמונות|מבצר|טירה|טירת'],['מוזיאונים','מוזיאון'],['סיפורי מלחמה','מלחמ']]},
{id:'food',ask: 'לאכול הכול?', tags: ['food'], more: [['אוכל רחוב','אוכל רחוב|דוכנ'],['שווקים','שוק |שווק|שוק$'],['קורס בישול','בישול'],['תה וקפה','קפה|מטעי תה|תה ']]},
{id:'night',ask: 'מסיבות?', tags: ['party'], more: [['מסיבות חוף','מסיב'],['ברים ומוזיקה','בר |ברים|מוזיק|חיי לילה'],['הוסטלים חברתיים','הוסטל|חברתי']]},
{id:'calm',ask: 'פשוט לנוח?', tags: ['relax'], more: [['ספא ועיסויים','ספא|עיסוי|מסאז'],['ערסל מול המים','חוף|נהר|אגם'],['מרחצאות','מרחצ|אונסן|מעיינות חמים']]},
{id:'spirit',ask: 'שקט פנימי?', tags: ['spiritual'], more: [['יוגה','יוגה'],['מדיטציה','מדיטצ|ויפאסנה'],['מנזרים','מנזר']]},
{id:'course',ask: 'ללמוד משהו בדרך?', tags: ['courses','cooking'], more: [['בישול','בישול'],['קרמיקה','קרמיק|קדר'],['אמנויות לחימה','מואי|לחימה|קונג'],['צורפות','צורפ'],['ציור וצילום','ציור|צילום'],['שפה','שפה|שפת'],['תפירה','תפיר|חייט']]},
{id:'city',ask: 'ערים גדולות?', tags: ['city'], more: [['נוף מלמעלה','תצפית|מגדל|גג'],['קניות','קניות|שופינג'],['פארקי שעשועים','שעשוע|דיסני|יוניברסל'],['שכונות ובתי קפה','שכונ|קפה']]},
{id:'unique',ask: 'משהו שלא עשית אף פעם?', tags: ['unique'], more: [['רכבות יפות','רכבת'],['התנדבות','התנדב'],['כדור פורח','כדור פורח|כדורים פורחים'],['לינה מיוחדת','יורט|סירת מגורים|לינה ב|בית עץ|בקת']]}];

type About = { id: string; ask: string; options: string[]; many?: boolean; none?: string };
export const ABOUT: About[] = [
  { id: 'when', ask: 'מתי יוצאים?', options: ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר', 'עוד לא יודעים'] },
  { id: 'fit', ask: 'איך הכושר?', options: ['מתחילים לאט', 'סבבה עם יום הליכה', 'הרים זה הבית'] },
  { id: 'swim', ask: 'ובמים?', options: ['בלי שחייה', 'שחייה, לא רחוק', 'שחייה חזקה'] },
  { id: 'licence', ask: 'יש רישיון?', many: true, options: ['רכב', 'אופנוע', 'צלילה'], none: 'אין' },
  { id: 'fear', ask: 'ממה עדיף להימנע?', many: true, options: ['גבהים', 'מים עמוקים', 'טיסות קטנות', 'צפיפות', 'חיות', 'מערות וחושך'], none: 'שום דבר' },
  { id: 'evening', ask: 'איך נראה ערב טוב?', options: ['שקט וספר', 'קצת מזה וקצת מזה', 'אנשים ומוזיקה'] },
  { id: 'pace', ask: 'באיזה קצב?', options: ['מעט מקומות, הרבה זמן', 'מאוזן', 'לראות כמה שיותר'] },
  { id: 'rest', ask: 'כל כמה זמן יום מנוחה?', options: ['כל שלושה ימים', 'פעם בשבוע', 'כשנתעייף'] },
  { id: 'leg', ask: 'כמה שעות נסיעה ברצף?', options: ['עד 4', 'עד 8', 'עד 12', 'גם לילה שלם'] },
  { id: 'sleep', ask: 'איפה ישנים?', options: ['הוסטלים', 'גם וגם', 'חדר פרטי ונוח'] },
  { id: 'money', ask: 'ומה עם הכסף?', options: ['כמה שפחות', 'מאוזן', 'בלי הגבלה'] },
  { id: 'length', ask: 'לכמה זמן?', options: ['עד חודש', 'חודש עד שלושה', 'שלושה עד שישה', 'יותר מחצי שנה'] },
];
export type Step = ({ kind: 'topic' } & Topic) | ({ kind: 'about' } & About);
export const STEPS: Step[] = [...TOPICS.map((t) => ({ kind: 'topic' as const, ...t })), ...ABOUT.map((a) => ({ kind: 'about' as const, ...a }))];

/** Money, hours in a row and small planes are the same answers the "how I like to travel" screen shows, so they live once, in taste. */
export function aboutOf(p: Asked, id: string): number | number[] | undefined {
  if (id === 'money') return p.taste.money;
  if (id === 'leg') return p.taste.leg;
  const v = p.quiz.about[id];
  if (id !== 'fear') return v;
  const rest = Array.isArray(v) ? v.filter((i) => i !== 2) : [];
  if (p.taste.smallPlanes === false) return [...rest, 2].sort();
  return v === undefined ? undefined : rest;
}
export const one = (p: Asked, id: string) => { const v = aboutOf(p, id); return typeof v === 'number' ? v : undefined; };
export const picked = (p: Asked, id: string, i: number) => { const v = aboutOf(p, id); return Array.isArray(v) && v.includes(i); };
export const isDone = (p: Asked, s: Step) => (s.kind === 'topic' ? p.quiz.yes[s.id] !== undefined : aboutOf(p, s.id) !== undefined);
export const countDone = (p: Asked) => STEPS.filter((s) => isDone(p, s)).length;
/** Enough to say what fits: three topics, and something in them that is liked. */
export const isKnown = (p: Asked) => Object.keys(p.quiz.yes).length > 2 && Object.values(p.quiz.yes).includes(1);

const withQuiz = <P extends Asked>(p: P, quiz: Partial<Answers>): P => ({ ...p, quiz: { ...p.quiz, ...quiz } });
export function setTopic<P extends Asked>(p: P, id: string, yes: 0 | 1): P {
  const more = { ...p.quiz.more };
  if (!yes) delete more[id];
  return withQuiz(p, { yes: { ...p.quiz.yes, [id]: yes }, more });
}
const flip = (l: number[], i: number) => (l.includes(i) ? l.filter((x) => x !== i) : [...l, i].sort((a, b) => a - b));
export const toggleMore = <P extends Asked>(p: P, id: string, i: number): P => withQuiz(p, { more: { ...p.quiz.more, [id]: flip(p.quiz.more[id] ?? [], i) } });
export function setAbout<P extends Asked>(p: P, id: string, i: number): P {
  if (id === 'money') return { ...p, taste: { ...p.taste, money: i as Taste['money'] } };
  if (id === 'leg') return { ...p, taste: { ...p.taste, leg: i as Taste['leg'] } };
  return withQuiz(p, { about: { ...p.quiz.about, [id]: i } });
}
/** -1 means "none of these", which is an answer too. */
export function toggleAbout<P extends Asked>(p: P, id: string, i: number): P {
  const now = aboutOf(p, id), next = i < 0 ? [] : flip(Array.isArray(now) ? now : [], i);
  const q = withQuiz(p, { about: { ...p.quiz.about, [id]: next.filter((x) => id !== 'fear' || x !== 2) } });
  return id === 'fear' ? { ...q, taste: { ...q.taste, smallPlanes: !next.includes(2) } } : q;
}
export function describe(p: Asked, a: About): string {
  const v = aboutOf(p, a.id);
  if (v === undefined) return 'עוד לא ענית';
  return Array.isArray(v) ? v.map((i) => a.options[i]).join(', ') || a.none! : a.options[v];
}
