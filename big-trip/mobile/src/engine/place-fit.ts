import written from '../data/questions.json';
import type { Place, Sight } from './catalog';
import { countDays } from './dates';
import { TOPICS } from './quiz';

/** "Is this place for me?": a few questions about the place itself. Something to love, or something to live with. */
export type Question = { ask: string; short: string; sights?: string[]; help?: string; need?: boolean };
export const PACES: [name: string, factor: number, plus: number][] = [['מהר, להספיק הרבה', 1, 0.5], ['מאוזן', 1.2, 0.5], ['לאט, בלי שעון', 1.5, 1]];
export const VERDICTS = ['כנראה לא', 'אולי', 'כן, זה בשבילך'] as const;
export const choicesOf = (q: Question) => (q.sights ? ['בדיוק בשבילי', 'נחמד', 'פחות'] : q.need ? ['יש', 'קצת', 'אין'] : ['אין בעיה', 'אפשר לחיות עם זה', 'מפריע לי']);

const made = new Map<string, Question[]>();
/** Places without hand-written questions get them from their own attractions, grouped by kind, and from the way there. */
export function questionsOf(p: Place): Question[] {
  const ready = (written as Record<string, Question[]>)[p.id] ?? made.get(p.id);
  if (ready) return ready;
  const groups = new Map<unknown, Sight[]>();
  for (const s of p.sights) { const tag = s.tags[0] ?? p.tags[0], t = TOPICS.find((x) => x.tags.includes(tag)); groups.set(t, [...(groups.get(t) ?? []), s]); }
  const best = [...groups.values()].map((l) => [...l].sort((a, b) => Number(b.must) - Number(a.must))).sort((a, b) => Number(b[0].must) - Number(a[0].must)).slice(0, 4);
  const out: Question[] = best.map((l) => ({ ask: `${l.slice(0, 2).map((s) => s.name).join(', ')}?`, short: l[0].name, sights: l.slice(0, 2).map((s) => s.id) }));
  if (p.access) out.push({ ask: p.access.replace(/\.?$/, '.'), short: 'הדרך לשם', help: 'לתת למקום מספיק ימים, כדי שהדרך תשתלם.' });
  made.set(p.id, out);
  return out;
}

const EVENING = /ערב|שקיעה|מסיבת חוף|עטלפים|שוק הלילה/;
export type Verdict = { value: 0 | 1 | 2; days: number; needed: number; todo: { name: string; time: string }[]; loved: number; of: number; hard: Question[]; soso: Question[]; skip: string[] };
/** Plain arithmetic on the answers, so the same answers always give the same result. The last answer is the pace. */
export function judge(p: Place, answers: number[]): Verdict {
  const qs = questionsOf(p), love = qs.map((q, i) => [q, answers[i]] as const).filter(([q]) => q.sights), rest = qs.map((q, i) => [q, answers[i]] as const).filter(([q]) => !q.sights);
  const got = love.reduce((n, [, a]) => n + 2 - a, 0), cost = rest.reduce((n, [, a]) => n + (a === 1 ? 0.1 : a === 2 ? 0.28 : 0), 0);
  const r = (love.length ? got / (love.length * 2) : 0.5) - cost, stop = rest.some(([q, a]) => q.need && a === 2), value = stop || r < 0.35 ? 0 : r < 0.6 ? 1 : 2;
  const see = love.flatMap(([q, a]) => (a === 2 ? [] : q.sights!.slice(0, a ? 1 : undefined))).map((id) => p.sights.find((s) => s.id === id)).filter((s) => !!s);
  const time = see.filter((s) => !EVENING.test(s.name)).reduce((n, s) => n + (s.days || 0.5), 0), [, factor, plus] = PACES[answers[qs.length] ?? 1];
  const needed = Math.ceil(time * factor + plus), [min, , max] = p.days;
  return {
    value, needed, days: value ? Math.min(max, Math.max(min, needed)) : min, loved: love.filter(([, a]) => a === 0).length, of: love.length,
    todo: see.map((s) => ({ name: s.name, time: EVENING.test(s.name) ? 'בערב' : s.days < 1 ? 'חצי יום' : countDays(s.days) })),
    hard: rest.filter(([, a]) => a === 2).map(([q]) => q), soso: rest.filter(([, a]) => a === 1).map(([q]) => q), skip: love.filter(([, a]) => a === 2).map(([q]) => q.short),
  };
}
