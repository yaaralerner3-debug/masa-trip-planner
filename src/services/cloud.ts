/**
 * Shared trip (up to 7 people) on Firebase's free Spark plan: Google sign-in + Firestore.
 * The web config below is public by design (it identifies the project, it is not a secret);
 * access is enforced by the Firestore security rules in firestore.rules.
 *
 * Model:
 *   trips/{tripId}            { name, owner, members: uid[], createdAt }
 *   trips/{tripId}/members/{uid}  { name, at, bundle }   // each person writes only their own doc
 * The trip id (random, 20 chars) is the invite code. Photos stay on the phone (file sharing still works for them).
 */
import type { Bundle } from './share';

const CONFIG = {
  apiKey: 'AIzaSyASPKi1qpXkBmB6RrofNrXCh4Z4EKry_D4',
  authDomain: 'masa-aaf69.firebaseapp.com',
  projectId: 'masa-aaf69',
  storageBucket: 'masa-aaf69.firebasestorage.app',
  messagingSenderId: '555260767751',
  appId: '1:555260767751:web:a289857e1ce97e3cb104a2',
};

export const MAX_MEMBERS = 7;
const TRIP_KEY = 'trip-planner-cloud-trip';

export interface CloudUser { uid: string; name: string; email: string | null }
export interface Loc { lat: number; lng: number; at: number }
export interface Member { uid: string; name: string; at: number; bundle: Bundle | null; loc?: Loc | null }

type Mods = {
  app: typeof import('firebase/app'); auth: typeof import('firebase/auth'); fs: typeof import('firebase/firestore');
};
let mods: Promise<Mods> | null = null;
let handles: { auth: import('firebase/auth').Auth; db: import('firebase/firestore').Firestore } | null = null;

async function boot() {
  if (!mods) mods = Promise.all([import('firebase/app'), import('firebase/auth'), import('firebase/firestore')]).then(([app, auth, fs]) => ({ app, auth, fs }));
  const m = await mods;
  if (!handles) {
    const app = m.app.getApps()[0] ?? m.app.initializeApp(CONFIG);
    handles = { auth: m.auth.getAuth(app), db: m.fs.initializeFirestore(app, { ignoreUndefinedProperties: true }) };
  }
  return { m, ...handles };
}

const toUser = (u: import('firebase/auth').User | null): CloudUser | null => (u ? { uid: u.uid, name: u.displayName ?? '', email: u.email } : null);

export async function watchUser(cb: (u: CloudUser | null) => void): Promise<() => void> {
  const { m, auth } = await boot();
  await m.auth.getRedirectResult(auth).catch(() => null);
  return m.auth.onAuthStateChanged(auth, (u) => cb(toUser(u)));
}

export async function signIn(): Promise<void> {
  const { m, auth } = await boot();
  const provider = new m.auth.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try { await m.auth.signInWithPopup(auth, provider); }
  catch (e) {
    const code = (e as { code?: string }).code ?? '';
    if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') await m.auth.signInWithRedirect(auth, provider);
    else if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') throw e;
  }
}

export async function signOutCloud(): Promise<void> { const { m, auth } = await boot(); await m.auth.signOut(auth); }

export const savedTrip = (): string | null => { try { return localStorage.getItem(TRIP_KEY); } catch { return null; } };
const saveTrip = (id: string | null) => { try { if (id) localStorage.setItem(TRIP_KEY, id); else localStorage.removeItem(TRIP_KEY); } catch { /* private mode */ } };

export async function createTrip(name: string): Promise<string> {
  const { m, auth, db } = await boot();
  const uid = auth.currentUser?.uid; if (!uid) throw new Error('not-signed-in');
  const ref = m.fs.doc(m.fs.collection(db, 'trips'));
  await m.fs.setDoc(ref, { name: name || 'הטיול שלנו', owner: uid, members: [uid], createdAt: Date.now() });
  saveTrip(ref.id);
  return ref.id;
}

export async function joinTrip(code: string): Promise<string> {
  const { m, auth, db } = await boot();
  const uid = auth.currentUser?.uid; if (!uid) throw new Error('not-signed-in');
  const id = code.trim().replace(/.*[?&]join=/, '').replace(/[^A-Za-z0-9]/g, '');
  if (id.length < 15) throw new Error('bad-code');
  await m.fs.updateDoc(m.fs.doc(db, 'trips', id), { members: m.fs.arrayUnion(uid) });
  saveTrip(id);
  return id;
}

export function leaveLocal() { saveTrip(null); }

export async function pushMine(tripId: string, name: string, bundle: Bundle, loc: Loc | null = null): Promise<void> {
  const { m, auth, db } = await boot();
  const uid = auth.currentUser?.uid; if (!uid) return;
  const slim: Bundle = { ...bundle, photos: {} };
  await m.fs.setDoc(m.fs.doc(db, 'trips', tripId, 'members', uid), { name, at: Date.now(), bundle: slim, loc });
}

export async function watchTrip(tripId: string, onTrip: (t: { name: string; members: string[]; owner: string } | null) => void, onMembers: (ms: Member[]) => void, onError: (e: unknown) => void): Promise<() => void> {
  const { m, db } = await boot();
  const u1 = m.fs.onSnapshot(m.fs.doc(db, 'trips', tripId), (d) => onTrip(d.exists() ? (d.data() as { name: string; members: string[]; owner: string }) : null), onError);
  const u2 = m.fs.onSnapshot(m.fs.collection(db, 'trips', tripId, 'members'), (q) => onMembers(q.docs.map((d) => ({ uid: d.id, ...(d.data() as Omit<Member, 'uid'>) }))), onError);
  return () => { u1(); u2(); };
}

// ---------- Personal save: users/{uid} holds this person's whole app state, readable only by them ----------
const PUSHED_KEY = 'trip-planner-cloud-pushed';
const rulesErr = (e: unknown): never => { if (String((e as { code?: string }).code ?? '').includes('permission-denied')) throw new Error('users-rules'); throw e; };
export interface SavedState { state: string; at: number }

export async function loadMine(): Promise<SavedState | null> {
  const { m, auth, db } = await boot();
  const uid = auth.currentUser?.uid; if (!uid) return null;
  const d = await m.fs.getDoc(m.fs.doc(db, 'users', uid)).catch(rulesErr);
  return d.exists() ? (d.data() as SavedState) : null;
}

/** Saves the state as one JSON string (Firestore documents are capped at 1 MB; photos are not in the state). */
export async function saveMine(state: string): Promise<number> {
  const { m, auth, db } = await boot();
  const uid = auth.currentUser?.uid; if (!uid) throw new Error('not-signed-in');
  if (state.length > 900_000) throw new Error('too-big');
  const at = Date.now();
  await m.fs.setDoc(m.fs.doc(db, 'users', uid), { state, at, v: 1 }).catch(rulesErr);
  try { localStorage.setItem(PUSHED_KEY, String(at)); } catch { /* private mode */ }
  return at;
}
export const lastPushed = (): number => { try { return Number(localStorage.getItem(PUSHED_KEY)) || 0; } catch { return 0; } };

export function inviteLink(tripId: string): string {
  return `${location.origin}${location.pathname}?join=${tripId}`;
}

export const CLOUD_ERR_HE = (e: unknown): string => {
  const code = (e as { code?: string }).code ?? (e as Error).message ?? '';
  if (code.includes('permission-denied')) return 'אין הרשאה: או שהקוד לא נכון, או שהטיול כבר מלא (עד 7 אנשים), או שכללי האבטחה עוד לא פורסמו בפיירבייס.';
  if (code.includes('not-found')) return 'לא נמצא טיול עם הקוד הזה.';
  if (code.includes('unauthorized-domain')) return 'הכתובת של האתר לא מאושרת בפיירבייס (Authorized domains).';
  if (code.includes('users-rules')) return 'השמירה בחשבון עוד לא הופעלה: צריך לפרסם בפיירבייס את כללי האבטחה המעודכנים (Firestore → Rules).';
  if (code.includes('too-big')) return 'יש יותר מדי נתונים לשמירה אחת בחשבון. גיבוי לקובץ עדיין עובד.';
  if (code.includes('bad-code')) return 'הקוד קצר מדי. הדביקו את כל הקישור או הקוד.';
  if (code.includes('network') || code.includes('unavailable')) return 'אין חיבור לאינטרנט כרגע. השינויים יישלחו כשיחזור.';
  return 'משהו השתבש: ' + code;
};
