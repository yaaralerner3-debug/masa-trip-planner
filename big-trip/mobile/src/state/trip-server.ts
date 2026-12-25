import { secret } from './secret';

/**
 * The only file that knows which server keeps the shared trip (Supabase, see server/README.md).
 * The key here is the public one, made to be inside apps. What protects the trip are the rules in the database.
 * The secret key of the server is never here.
 */
const URL_ = process.env.EXPO_PUBLIC_TRIP_URL?.replace(/\/$/, ''), KEY = process.env.EXPO_PUBLIC_TRIP_KEY;
export const serverReady = !!URL_ && !!KEY;

/** offline: try later. gone: this phone no longer belongs to the trip. */
export class ServerError extends Error { constructor(readonly why: 'offline' | 'gone' | 'failed', detail = '') { super(`${why} ${detail}`); } }
type Session = { access: string; refresh: string; until: number };
const NAME = 'trip-session';

async function send(path: string, init: { method?: string; body?: unknown; token?: string }): Promise<{ status: number; body: unknown }> {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 15000);
  try {
    const r = await fetch(`${URL_}${path}`, { method: init.method ?? 'POST', signal: stop.signal, headers: { apikey: KEY!, 'Content-Type': 'application/json', ...(init.token ? { Authorization: `Bearer ${init.token}` } : {}) }, ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }) });
    const t = await r.text();
    let body: unknown = null;
    try { body = t ? JSON.parse(t) : null; } catch { /* not ours, the status tells enough */ }
    if (r.status === 429 || r.status >= 500) throw new ServerError('offline', String(r.status));
    return { status: r.status, body };
  } catch (e) { throw e instanceof ServerError ? e : new ServerError('offline'); } finally { clearTimeout(timer); }
}
async function keep(b: unknown): Promise<Session> {
  const x = b as { access_token?: string; refresh_token?: string; expires_in?: number } | null;
  if (!x?.access_token || !x.refresh_token) throw new ServerError('failed', 'session');
  const s = { access: x.access_token, refresh: x.refresh_token, until: Date.now() + ((x.expires_in ?? 3600) - 90) * 1000 };
  await secret.set(NAME, JSON.stringify(s));
  return s;
}
async function session(fresh = false): Promise<Session> {
  const raw = await secret.get(NAME);
  if (!raw) throw new ServerError('gone');
  const s = JSON.parse(raw) as Session;
  if (!fresh && s.until > Date.now()) return s;
  const r = await send('/auth/v1/token?grant_type=refresh_token', { body: { refresh_token: s.refresh } });
  if (r.status !== 200) throw new ServerError(r.status === 400 || r.status === 401 || r.status === 403 ? 'gone' : 'failed', String(r.status));
  return keep(r.body);
}
async function call(path: string, init: { method?: string; body?: unknown }): Promise<unknown> {
  let r = await send(path, { ...init, token: (await session()).access });
  if (r.status === 401) r = await send(path, { ...init, token: (await session(true)).access });
  if (r.status === 403) throw new ServerError('gone');
  if (r.status >= 400) throw new ServerError('failed', String(r.status));
  return r.body;
}
const rpc = (name: string, body: object = {}) => call(`/rest/v1/rpc/${name}`, { body });

/** An account with no name, email or password. */
export async function signIn() { const r = await send('/auth/v1/signup', { body: {} }); if (r.status !== 200) throw new ServerError('failed', String(r.status)); await keep(r.body); }
export const createTrip = (doc: unknown) => rpc('create_trip', { p_doc: doc }) as Promise<string>;
export const joinTrip = (code: string) => rpc('join_trip', { p_code: code }) as Promise<string | null>;
export const makeCode = (trip: string) => rpc('invite', { p_trip: trip }) as Promise<string>;
/** The new version, or null when the other phone saved first. */
export const saveTrip = (trip: string, rev: number, doc: unknown) => rpc('save_trip', { p_trip: trip, p_rev: rev, p_doc: doc }) as Promise<number | null>;
export const removeOthers = (trip: string) => rpc('remove_others', { p_trip: trip });
/** The newest version, or null when nothing is newer than the one already here. */
export async function readTrip(trip: string, known: number): Promise<{ rev: number; doc: unknown } | null> {
  const at = `/rest/v1/trips?id=eq.${trip}&select=`, [now] = (await call(`${at}rev`, { method: 'GET' })) as { rev: number }[];
  if (!now) throw new ServerError('gone');
  if (now.rev === known) return null;
  const [all] = (await call(`${at}rev,doc`, { method: 'GET' })) as { rev: number; doc: unknown }[];
  if (!all) throw new ServerError('gone');
  return all;
}
/** Erases this phone's account at the server, and then its key here. */
export async function forget() { if (await secret.get(NAME)) { await rpc('forget_me'); await secret.drop(NAME); } }
export const dropKey = () => secret.drop(NAME);
