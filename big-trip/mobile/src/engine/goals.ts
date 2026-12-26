/** Things a person wants to manage: before the trip, on the way, or some day. */
export const WHENS = [['before', 'לפני הטיול'], ['trip', 'בדרך'], ['later', 'יכול לחכות']] as const;
export type When = (typeof WHENS)[number][0];
export type Goal = { id: string; name: string; when: When; done?: true };

export const IDEAS: { name: string; when: When; tip?: string }[] = [
  { name: 'ללמוד לשחות', when: 'before', tip: 'חשוב לפני איים, סירות ושנורקל. גם אחרי שיעורים: חגורת הצלה, ים רגוע ומישהו לידך.' },
  { name: 'ללמוד לרכוב על אופניים', when: 'before', tip: 'מתחילים בפארק שטוח וריק. זה לא מכין לקטנוע.' },
  { name: 'לצייר ציור אחד בכל מקום', when: 'trip', tip: 'מחברת קטנה וצבעי מים מספיקים.' },
  { name: 'ללמוד כמה מילים בכל שפה', when: 'trip', tip: 'יש משפטים עם השמעה במסך "לדבר".' },
  { name: 'סדנת בישול', when: 'trip' },
  { name: 'לשלוח גלויה הביתה', when: 'trip' },
];
export const tipFor = (name: string) => IDEAS.find((x) => x.name === name)?.tip;

export function addGoal(l: Goal[], id: string, name: string, when: When): Goal[] {
  const n = name.trim().slice(0, 80);
  return !n || l.some((g) => g.name === n) ? l : [...l, { id, name: n, when }];
}
export const toggleGoal = (l: Goal[], id: string): Goal[] => l.map((g) => (g.id !== id ? g : g.done ? { id: g.id, name: g.name, when: g.when } : { ...g, done: true }));
export const moveGoal = (l: Goal[], id: string, when: When): Goal[] => l.map((g) => (g.id === id ? { ...g, when } : g));
export const removeGoal = (l: Goal[], id: string): Goal[] => l.filter((g) => g.id !== id);
