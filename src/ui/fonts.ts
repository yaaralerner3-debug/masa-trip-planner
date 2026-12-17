import { useSyncExternalStore } from 'react';

/** Hebrew type pairings (Google Fonts, all with Hebrew glyphs). Per device. */
export const FONTS = {
  crispy: { he: 'קריספי (עגול ושמנמן)', head: 'Fredoka', weight: 700, body: "'Varela Round'" },
  frank: { he: 'קלאסי אלגנטי', head: "'Frank Ruhl Libre'", weight: 300, body: 'Assistant' },
  bellefair: { he: 'מעודן', head: 'Bellefair', weight: 400, body: 'Assistant' },
  heebo: { he: 'מודרני נקי', head: 'Heebo', weight: 300, body: 'Heebo' },
  suez: { he: 'נועז', head: "'Suez One'", weight: 400, body: 'Assistant' },
  karantina: { he: 'פוסטר', head: 'Karantina', weight: 700, body: 'Assistant' },
  amatic: { he: 'כתב יד', head: "'Amatic SC'", weight: 700, body: 'Rubik' },
} as const;
export type FontKey = keyof typeof FONTS;
const KEY = 'trip-planner-font-v2';
const subs = new Set<() => void>();
let cur: FontKey = (() => { try { const v = localStorage.getItem(KEY) as FontKey; return v in FONTS ? v : 'crispy'; } catch { return 'crispy'; } })();

function apply() {
  const f = FONTS[cur];
  const r = document.documentElement;
  r.dataset.font = cur;
  r.style.setProperty('--font-head', `${f.head}, Rubik, serif`);
  r.style.setProperty('--font-body', `${f.body}, Rubik, Arial, sans-serif`);
  r.style.setProperty('--head-weight', String(f.weight));
}
apply();

export function setFont(k: FontKey) {
  cur = k; apply();
  try { localStorage.setItem(KEY, k); } catch { /* private mode */ }
  subs.forEach((f) => f());
}
export function useFont(): FontKey {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => cur);
}
