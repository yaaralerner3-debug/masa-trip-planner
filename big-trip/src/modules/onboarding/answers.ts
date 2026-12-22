import { HOME_REGIONS, isFar, isRegion, type RegionId } from '../destinations/regions';

export const INTERESTS = {
  'old-forests': 'יערות עתיקים', 'quiet-temples': 'מקדשים שקטים', 'hot-springs': 'מעיינות חמים', 'mountain-villages': 'כפרים בהרים',
  'local-markets': 'שווקים מקומיים', 'street-food': 'אוכל רחוב', 'hidden-beaches': 'חופים נסתרים', waterfalls: 'מפלים',
  'starry-skies': 'שמיים מלאי כוכבים', 'slow-trains': 'רכבות איטיות', homestays: 'לישון אצל מקומיים', 'sunset-walks': 'הליכות שקיעה',
} as const;
export type InterestId = keyof typeof INTERESTS;

export type Step = 'start' | 'when' | 'where' | 'interests' | 'done';
const STEPS: Step[] = ['start', 'when', 'where', 'interests', 'done'];
export type When = { kind: 'date'; value: string } | { kind: 'month'; value: string } | { kind: 'unknown' };
export interface Answers { step: Step; when: When; farContinents: boolean; regions: RegionId[]; interests: InterestId[] }

export const EMPTY: Answers = { step: 'start', when: { kind: 'unknown' }, farContinents: false, regions: [...HOME_REGIONS], interests: [] };

const isDate = (v: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(v + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
};
const isMonth = (v: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(v);

export function chooseWhen(a: Answers, kind: When['kind']): Answers {
  if (kind === 'unknown') return { ...a, when: { kind }, step: 'where' };
  return { ...a, when: a.when.kind === kind ? a.when : { kind, value: '' }, step: 'when' };
}

/** `today` is the local date, YYYY-MM-DD. */
export function canContinue(a: Answers, today: string): boolean {
  switch (a.step) {
    case 'when':
      if (a.when.kind === 'date') return isDate(a.when.value) && a.when.value >= today;
      if (a.when.kind === 'month') return isMonth(a.when.value) && a.when.value >= today.slice(0, 7);
      return true;
    case 'where': return a.regions.length > 0;
    case 'interests': return a.interests.length > 0;
    default: return false;
  }
}

export const next = (a: Answers, today: string): Answers =>
  canContinue(a, today) ? { ...a, step: STEPS[STEPS.indexOf(a.step) + 1] } : a;

export function back(a: Answers): Answers {
  if (a.step === 'start') return a;
  if (a.step === 'where' && a.when.kind === 'unknown') return { ...a, step: 'start' };
  return { ...a, step: STEPS[STEPS.indexOf(a.step) - 1] };
}

const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
export const toggleInterest = (a: Answers, id: InterestId): Answers => ({ ...a, interests: toggle(a.interests, id) });
export const toggleRegion = (a: Answers, id: RegionId): Answers =>
  isFar(id) && !a.farContinents ? a : { ...a, regions: toggle(a.regions, id) };
export const setFarContinents = (a: Answers, on: boolean): Answers =>
  ({ ...a, farContinents: on, regions: on ? a.regions : a.regions.filter((r) => !isFar(r)) });

export function nextMonths(today: string, count = 12): string[] {
  const [y, m] = today.split('-').map(Number);
  return Array.from({ length: count }, (_, i) => {
    const n = m - 1 + i;
    return `${y + Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, '0')}`;
  });
}

const MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
export const monthText = (v: string) => `${MONTHS[Number(v.slice(5, 7)) - 1]} ${v.slice(0, 4)}`;
export function whenText(w: When): string {
  if (w.kind === 'unknown') return 'עוד אין תאריך';
  if (w.kind === 'month') return `יוצאים בערך ב${monthText(w.value)}`;
  return `יוצאים ב־${Number(w.value.slice(8))} ב${monthText(w.value)}`;
}

/** Saved answers may be old, partial or damaged: keep what is valid, start fresh otherwise. */
export function parseSaved(raw: string | null): Answers {
  try {
    const s = JSON.parse(raw ?? '');
    if (!s || !STEPS.includes(s.step)) return EMPTY;
    const w = s.when;
    const when: When | null =
      w?.kind === 'unknown' ? { kind: 'unknown' }
      : w?.kind === 'date' && (w.value === '' || isDate(w.value)) ? { kind: 'date', value: w.value }
      : w?.kind === 'month' && (w.value === '' || isMonth(w.value)) ? { kind: 'month', value: w.value }
      : null;
    if (!when) return EMPTY;
    const farContinents = s.farContinents === true;
    const regions = (Array.isArray(s.regions) ? s.regions : []).filter((r: unknown) => isRegion(r) && (farContinents || !isFar(r)));
    const interests = (Array.isArray(s.interests) ? s.interests : []).filter((i: unknown) => typeof i === 'string' && Object.hasOwn(INTERESTS, i));
    return { step: s.step, when, farContinents, regions, interests };
  } catch { return EMPTY; }
}
