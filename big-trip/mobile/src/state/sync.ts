import { useSyncExternalStore } from 'react';
import { applyShared, canon, forSending, joinShared, mergeShared, movedLocks, readShared, uniquePerson, type Shared } from '../engine/share';
import type { AppState } from './model';
import { getState, newId, update, watch } from './store';
import { storage } from './storage';
import * as server from './trip-server';

/** `base` is the last version both sides agreed on. It is what makes it possible to tell who changed what. */
type Link = { trip: string; rev: number; base: Shared };
export type SyncView = { linked: boolean; busy: boolean; /** Last time both sides were the same. */ at: number | null; problem: 'offline' | 'gone' | 'old' | 'failed' | null; /** Locked stops that a merge moved. */ moved: string[] };
const KEY = 'trip-link';
const load = (): Link | null => { try { const l = JSON.parse(storage.get(KEY) || 'null'); const base = l && readShared(l.base); return base && typeof l.trip === 'string' && typeof l.rev === 'number' ? { trip: l.trip, rev: l.rev, base } : null; } catch { return null; } };
let link = load(), view: SyncView = { linked: !!link, busy: false, at: null, problem: null, moved: [] };
const listeners = new Set<() => void>();
const show = (v: Partial<SyncView>) => { view = { ...view, ...v }; listeners.forEach((f) => f()); };
const setLink = (l: Link | null) => { link = l; storage.set(KEY, l ? JSON.stringify(l) : ''); };
export const useSync = () => useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, () => view, () => view);
export const isLinked = () => !!link;
export const seenMoves = () => show({ moved: [] });

/** One thing at a time, so two rounds never save over each other. */
let tail: Promise<unknown> = Promise.resolve();
const inLine = <T,>(f: () => Promise<T>): Promise<T> => { const p = tail.then(f, f); tail = p.catch(() => {}); return p; };

async function round() {
  for (let tries = 0; link && tries < 6; tries++) {
    const news = await server.readTrip(link.trip, link.rev);
    if (news) {
      const theirs = readShared(news.doc);
      if (!theirs) return show({ problem: 'old' });
      const before = getState(), mine = forSending(before), merged = mergeShared(link.base, mine, theirs), moved = movedLocks(mine.route, merged.route);
      // The trip first and the base second: if the phone stops in between, the same merge simply runs again.
      if (canon(merged) !== canon(mine)) update((s) => applyShared(s, merged));
      setLink({ ...link, rev: news.rev, base: theirs });
      if (moved.length) show({ moved: [...new Set([...view.moved, ...moved])] });
    }
    const mine = forSending(getState());
    if (canon(mine) === canon(link.base)) return show({ problem: null, at: Date.now() });
    const rev = await server.saveTrip(link.trip, link.rev, mine);
    if (rev) setLink({ ...link, rev, base: mine });
  }
  if (link) show({ problem: 'failed' });
}
const why = (e: unknown) => (e instanceof server.ServerError ? e.why : 'failed');
export const syncNow = () => inLine(async () => {
  if (!link || !server.serverReady) return;
  show({ busy: true });
  try { await round(); } catch (e) {
    show({ problem: why(e) });
    // Removed from the trip: everything stays on this phone, it only stops being shared.
    if (why(e) === 'gone') { setLink(null); show({ linked: false }); await server.forget().catch(() => server.dropKey()).catch(() => {}); }
  } finally { show({ busy: false }); }
});

/** Starts sharing from this phone. */
export const startSharing = () => inLine(async () => {
  if (link) return;
  await server.forget().catch(() => server.dropKey());
  await server.signIn();
  update((s) => uniquePerson(s, newId()));
  const doc = forSending(getState()), trip = await server.createTrip(doc);
  setLink({ trip, rev: 1, base: doc });
  show({ linked: true, problem: null, at: Date.now(), moved: [] });
});
export const inviteCode = () => inLine(() => { if (!link) throw new server.ServerError('gone'); return server.makeCode(link.trip); });
/** Joins with a code. The route that was here is kept as the previous one, so it can be brought back. */
export const join = (code: string) => inLine(async (): Promise<'ok' | 'wrong' | 'old'> => {
  await server.forget().catch(() => server.dropKey());
  await server.signIn();
  const trip = await server.joinTrip(code);
  if (!trip) { await server.forget().catch(() => {}); return 'wrong'; }
  const got = await server.readTrip(trip, 0), theirs = got && readShared(got.doc);
  if (!got || !theirs) { await server.forget().catch(() => {}); return 'old'; }
  update((s) => { const me = uniquePerson(s, newId()); return { ...applyShared(me, joinShared(forSending(me), theirs)), previous: me.route.stops.length && canon(me.route) !== canon(theirs.route) ? me.route : me.previous }; });
  setLink({ trip, rev: got.rev, base: theirs });
  show({ linked: true, problem: null, moved: [], at: null });
  void syncNow();
  return 'ok';
});
/** Stops sharing. Everything stays on this phone. */
export const leave = (evenOffline = false) => inLine(async () => { await server.forget().catch((e) => { if (!evenOffline) throw e; return server.dropKey(); }); setLink(null); show({ linked: false, problem: null, at: null, moved: [] }); });
export const removeOtherPhones = () => inLine(async () => { if (link) await server.removeOthers(link.trip); });

const parts = (s: AppState) => [s.route, s.picks, s.bookings, s.expenses, s.favorites, s.budget, s.people.map((p) => p.name).join('\n'), ...s.people.flatMap((p) => [p.marks, p.likes])];
/** Runs while the app is open: at once, a moment after a change, and every half a minute. */
export function startSync(): { now: () => void; pause: () => void; stop: () => void } {
  let last = parts(getState()), soon: ReturnType<typeof setTimeout> | undefined, every: ReturnType<typeof setInterval> | undefined;
  const off = watch(() => { const p = parts(getState()); if (p.length === last.length && p.every((x, i) => x === last[i])) return; last = p; if (link) { clearTimeout(soon); soon = setTimeout(() => void syncNow(), 2000); } });
  return { now: () => { clearInterval(every); every = setInterval(() => void syncNow(), 30000); void syncNow(); }, pause: () => clearInterval(every), stop: () => { off(); clearTimeout(soon); clearInterval(every); } };
}
