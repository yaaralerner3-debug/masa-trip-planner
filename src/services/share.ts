/**
 * Sharing between travel partners without a server: one person sends a file (WhatsApp, mail, Drive),
 * the other *merges* it. Reviews, photos and clips are combined; choices of the friend are kept
 * separately so each person keeps their own swipes but sees the other's.
 */
import type { AppState, Choice, Clip, Review, TripItem } from '../types';
import { blobToDataUrl, dataUrlToBlob, getPhoto, hasPhoto, putPhoto } from './photos';

export interface Bundle {
  kind: 'masa-share'; v: 1; at: number;
  from: { id: string; name: string };
  choices: Record<string, Choice>;
  reviews: Review[]; clips: Clip[];
  items?: TripItem[];
  photos: Record<string, string>; // id -> data URL
}

export async function buildBundle(s: AppState): Promise<Bundle> {
  const photos: Record<string, string> = {};
  for (const r of s.reviews) for (const id of r.photos) {
    const b = await getPhoto(id).catch(() => undefined);
    if (b) photos[id] = await blobToDataUrl(b);
  }
  return { kind: 'masa-share', v: 1, at: Date.now(), from: s.me, choices: s.choices, reviews: s.reviews, clips: s.clips, items: s.items, photos };
}

export function bundleFile(b: Bundle): File {
  const d = new Date(); const p = (n: number) => String(n).padStart(2, '0');
  const name = `trip-update-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.json`;
  return new File([JSON.stringify(b)], name, { type: 'application/json' });
}

export function isBundle(x: unknown): x is Bundle {
  return !!x && typeof x === 'object' && (x as Bundle).kind === 'masa-share';
}

export interface MergeResult { state: AppState; added: number; updated: number; photos: number; clips: number; friend: string }

export async function mergeBundle(st: AppState, b: Bundle): Promise<MergeResult> {
  let photos = 0;
  for (const [id, url] of Object.entries(b.photos ?? {})) {
    if (!(await hasPhoto(id))) { await putPhoto(id, await dataUrlToBlob(url)); photos++; }
  }
  return { ...mergeData(st, b), photos };
}

/** Merge reviews, clips and the partner's choices (no photos). Pure and synchronous. */
export function mergeData(st: AppState, b: Bundle): Omit<MergeResult, 'photos'> {
  const byId = new Map(st.reviews.map((r) => [r.id, r]));
  let added = 0, updated = 0;
  for (const r of b.reviews ?? []) {
    const ex = byId.get(r.id);
    if (!ex) { byId.set(r.id, r); added++; } else if (r.updatedAt > ex.updatedAt) { byId.set(r.id, r); updated++; }
  }
  const urls = new Set(st.clips.map((c) => c.url));
  const newClips = (b.clips ?? []).filter((c) => !urls.has(c.url));
  const self = b.from.id === st.me.id;
  const friends = self ? st.friends : { ...st.friends, [b.from.id]: { name: b.from.name || 'חבר/ה', choices: b.choices ?? {}, at: b.at } };
  return {
    state: { ...st, reviews: [...byId.values()].sort((a, c) => c.at - a.at), clips: [...st.clips, ...newClips], friends, items: mergeItems(st.items ?? [], b.items ?? []) },
    added, updated, clips: newClips.length, friend: self ? '' : b.from.name || 'חבר/ה',
  };
}

/** "Dana: yes" chips — what the travel partners chose for a destination. */
export function friendsChoices(s: AppState, id: string): { name: string; choice: Choice }[] {
  return Object.values(s.friends).filter((f) => f.choices[id]).map((f) => ({ name: f.name, choice: f.choices[id] }));
}

/** Union of two trip logs: for each id the newest version wins (tombstones included). */
export function mergeItems(a: TripItem[], b: TripItem[]): TripItem[] {
  const m = new Map(a.map((x) => [x.id, x]));
  let changed = false;
  for (const x of b) { const ex = m.get(x.id); if (!ex || x.updatedAt > ex.updatedAt) { m.set(x.id, x); changed = true; } }
  return changed ? [...m.values()] : a;
}
