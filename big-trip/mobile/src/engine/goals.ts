/** Things to manage: before the trip, on the way, or some day. One list for both phones. */
export const WHENS = [['before', 'לפני הטיול'], ['trip', 'בדרך'], ['later', 'יכול לחכות']] as const;
export type When = (typeof WHENS)[number][0];
export type Goal = { id: string; name: string; when: When; done?: true };

/** Fixed ids, so the same idea added on both phones becomes one line. */
export const IDEAS: { id: string; name: string; when: When; tip?: string }[] = [
  { id: 'idea-swim', name: 'ללמוד לשחות', when: 'before', tip: 'חשוב לפני איים, סירות ושנורקל. גם אחרי שיעורים: חגורת הצלה, ים רגוע ומישהו לידך.' },
  { id: 'idea-bike', name: 'ללמוד לרכוב על אופניים', when: 'before', tip: 'מתחילים בפארק שטוח וריק. זה לא מכין לקטנוע.' },
  { id: 'idea-draw', name: 'לצייר ציור אחד בכל מקום', when: 'trip', tip: 'מחברת קטנה וצבעי מים מספיקים.' },
  { id: 'idea-words', name: 'ללמוד כמה מילים בכל שפה', when: 'trip', tip: 'יש משפטים עם השמעה במסך "לדבר".' },
  { id: 'idea-cook', name: 'סדנת בישול', when: 'trip' },
  { id: 'idea-postcard', name: 'לשלוח גלויה הביתה', when: 'trip' },
];
export const tipFor = (name: string) => IDEAS.find((x) => x.name === name)?.tip;

export function addGoal(l: Goal[], id: string, name: string, when: When): Goal[] {
  const n = name.trim().slice(0, 80);
  return !n || l.some((g) => g.name === n || g.id === id) ? l : [...l, { id, name: n, when }];
}
export const toggleGoal = (l: Goal[], id: string): Goal[] => l.map((g) => (g.id !== id ? g : g.done ? { id: g.id, name: g.name, when: g.when } : { ...g, done: true }));
export const moveGoal = (l: Goal[], id: string, when: When): Goal[] => l.map((g) => (g.id === id ? { ...g, when } : g));
export const removeGoal = (l: Goal[], id: string): Goal[] => l.filter((g) => g.id !== id);
