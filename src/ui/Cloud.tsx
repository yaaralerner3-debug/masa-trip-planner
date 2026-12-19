import { useEffect, useRef, useState } from 'react';
import type { Store } from '../store';
import type { AppState } from '../types';
import { buildBundle, mergeData } from '../services/share';
import {
  CLOUD_ERR_HE, MAX_MEMBERS, createTrip, inviteLink, joinTrip, lastPushed, leaveLocal, loadMine, pushMine, saveMine, savedTrip, signIn, signOutCloud,
  watchTrip, watchUser, type CloudUser, type Loc, type Member, type SavedState,
} from '../services/cloud';

export interface Cloud {
  user: CloudUser | null; ready: boolean; tripId: string | null; tripName: string; members: Member[];
  err: string; syncedAt: number; pendingJoin: string;
  setErr: (e: string) => void; setTripId: (id: string | null) => void; turnOn: () => void;
  shareLoc: boolean; setShareLoc: (v: boolean) => void; myLoc: Loc | null; locErr: string;
  /** Personal save in the Google account. */
  savedAt: number; offer: SavedState | null; note: string; acceptOffer: () => void; keepLocal: () => void; signInSave: () => void;
}

/** What goes into the account: everything except the emergency card (medical / insurance details stay on the phone). */
const personalJSON = (s: AppState) => JSON.stringify({ ...s, sos: undefined });

/** App-wide sync: runs whatever tab is open. */
export function useCloud(store: Store): Cloud {
  const { s, apply, replace } = store;
  const sRef = useRef(s); sRef.current = s;
  const [user, setUser] = useState<CloudUser | null>(null);
  const [ready, setReady] = useState(false);
  const [tripId, setTripId] = useState<string | null>(savedTrip);
  const [tripName, setTripName] = useState('');
  const [members, setMembers] = useState<Member[]>([]);
  const [err, setErr] = useState('');
  const [syncedAt, setSyncedAt] = useState(0);
  const [pendingJoin] = useState(() => new URLSearchParams(location.search).get('join') ?? '');
  const applied = useRef<Record<string, number>>({});
  // Location sharing: off until this person turns it on on this device; only while the app is open.
  const [shareLoc, setShareLocState] = useState(() => localStorage.getItem('trip-planner-share-loc') === '1');
  const [myLoc, setMyLoc] = useState<Loc | null>(null);
  const [locErr, setLocErr] = useState('');
  const setShareLoc = (v: boolean) => { try { localStorage.setItem('trip-planner-share-loc', v ? '1' : '0'); } catch { /* private mode */ } setShareLocState(v); if (!v) setMyLoc(null); };
  useEffect(() => {
    if (!shareLoc || !user || !tripId || !navigator.geolocation) return;
    const id = navigator.geolocation.watchPosition(
      (p) => setMyLoc((prev) => {
        const next = { lat: +p.coords.latitude.toFixed(4), lng: +p.coords.longitude.toFixed(4), at: Date.now() };
        if (prev && Math.abs(prev.lat - next.lat) < 0.003 && Math.abs(prev.lng - next.lng) < 0.003 && next.at - prev.at < 10 * 60e3) return prev;
        return next;
      }),
      (e) => setLocErr(e.code === 1 ? 'לא ניתנה הרשאת מיקום בטלפון.' : 'לא הצלחנו לקבל מיקום כרגע.'),
      { enableHighAccuracy: false, maximumAge: 120000, timeout: 30000 });
    return () => navigator.geolocation.clearWatch(id);
  }, [shareLoc, user, tripId]);
  const lastSig = useRef('');

  // Only load Firebase if this device ever used it, or arrived with an invite link.
  const [wanted, setWanted] = useState(() => !!tripId || !!pendingJoin || localStorage.getItem('trip-planner-cloud-on') === '1');
  const turnOn = () => { try { localStorage.setItem('trip-planner-cloud-on', '1'); } catch { /* private mode */ } setWanted(true); };
  useEffect(() => {
    if (!wanted) { setReady(true); return; }
    let off: (() => void) | undefined;
    watchUser((u) => { setUser(u); setReady(true); }).then((f) => { off = f; }).catch((e) => { setErr(CLOUD_ERR_HE(e)); setReady(true); });
    return () => off?.();
  }, [wanted]);

  useEffect(() => {
    if (!user || !tripId) return;
    let off: (() => void) | undefined;
    applied.current = {};
    watchTrip(tripId,
      (t) => { if (!t) { setErr('הטיול נמחק או שהקוד לא נכון.'); return; } setTripName(t.name); },
      (ms) => {
        setMembers(ms);
        for (const m of ms) {
          if (!m.bundle || applied.current[m.uid] === m.at) continue;
          applied.current[m.uid] = m.at;
          const own = m.uid === user.uid;
          apply((st) => mergeData(st, { ...m.bundle!, from: { id: own ? st.me.id : 'cloud:' + m.uid, name: m.name } }).state);
        }
        setSyncedAt(Date.now());
      },
      (e) => setErr(CLOUD_ERR_HE(e)),
    ).then((f) => { off = f; }).catch((e) => setErr(CLOUD_ERR_HE(e)));
    return () => off?.();
  }, [user, tripId, apply]);

  // Push my part when it actually changed (debounced).
  useEffect(() => {
    if (!user || !tripId) return;
    const name = s.me.name || user.name || 'מטייל/ת';
    const loc = shareLoc ? myLoc : null;
    const sig = JSON.stringify([name, s.choices, s.reviews, s.clips, s.items, loc]);
    if (sig === lastSig.current) return;
    const t = setTimeout(async () => {
      try { await pushMine(tripId, name, await buildBundle(s), loc); lastSig.current = sig; setSyncedAt(Date.now()); setErr(''); }
      catch (e) { setErr(CLOUD_ERR_HE(e)); }
    }, 2500);
    return () => clearTimeout(t);
  }, [user, tripId, s, shareLoc, myLoc]);

  // ---- Personal save: restore on sign-in, then keep the account up to date ----
  const [checked, setChecked] = useState(false);
  const [savedAt, setSavedAt] = useState(0);
  const [offer, setOffer] = useState<SavedState | null>(null);
  const [note, setNote] = useState('');
  const lastSaved = useRef('');
  const restore = (c: SavedState) => {
    try { const st = JSON.parse(c.state) as AppState; replace({ ...st, sos: sRef.current.sos }); lastSaved.current = c.state; setNote('הנתונים שלך נטענו מהחשבון ✓'); }
    catch { setErr('הגיבוי בחשבון לא תקין.'); }
  };
  useEffect(() => {
    setChecked(false); setOffer(null);
    if (!user) return;
    let on = true;
    loadMine().then((c) => {
      if (!on) return;
      const cur = sRef.current;
      if (c) {
        setSavedAt(c.at);
        if (!cur.profile.onboarded) restore(c);                                     // a new or wiped browser: just bring everything back
        else if (c.at > lastPushed() && c.state !== personalJSON(cur)) setOffer(c);  // both have data: let the person choose
        else lastSaved.current = c.state;
      } else if (!cur.profile.onboarded) setNote('אין עדיין נתונים שמורים בחשבון הזה. מתחילים, והכל יישמר בו.');
      setChecked(true);
    }).catch((e) => on && setErr(CLOUD_ERR_HE(e)));  // not checked: never overwrite the account when it could not be read
    return () => { on = false; };
  }, [user]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!user || !checked || offer || !s.profile.onboarded) return;
    const json = personalJSON(s);
    if (json === lastSaved.current) return;
    const t = setTimeout(() => { saveMine(json).then((at) => { lastSaved.current = json; setSavedAt(at); }).catch((e) => setErr(CLOUD_ERR_HE(e))); }, 2500);
    return () => clearTimeout(t);
  }, [user, checked, offer, s]);
  const acceptOffer = () => { if (offer) restore(offer); setOffer(null); };
  const keepLocal = () => setOffer(null);   // the next autosave puts this phone's data in the account
  const signInSave = () => { turnOn(); setErr(''); signIn().catch((e) => setErr(CLOUD_ERR_HE(e))); };

  return { user, ready, tripId, tripName, members, err, syncedAt, pendingJoin, setErr, setTripId, turnOn, shareLoc, setShareLoc, myLoc, locErr,
    savedAt, offer, note, acceptOffer, keepLocal, signInSave };
}

export function CloudBox({ cloud }: { cloud: Cloud }) {
  const { user, tripId, tripName, members, err, syncedAt, pendingJoin, setErr, setTripId } = cloud;
  const [code, setCode] = useState(pendingJoin);
  const [name, setName] = useState('הטיול שלנו');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const run = async (f: () => Promise<void>) => { setBusy(true); setErr(''); try { await f(); } catch (e) { setErr(CLOUD_ERR_HE(e)); } setBusy(false); };

  return (
    <fieldset className="share cloud">
      <legend>החשבון שלי וטיול משותף</legend>
      <p className="fine">כשמתחברים עם Google, כל מה ששמרת באפליקציה נשמר בחשבון: אפשר לפתוח מכל טלפון ודפדפן וכלום לא יימחק. בנוסף, מתחברים עם Google, ורק מי שקיבל ממך קוד הזמנה רואה את הטיול (עד {MAX_MEMBERS} אנשים). כל אחד שומר על ההחלקות שלו ורואה מה האחרים בחרו; ביקורות וסרטונים מתמזגים אוטומטית. התמונות והמסמכים עצמם נשארים בטלפון.</p>
      {!user ? (
        <button type="button" className="pill like" id="cloud-signin" disabled={busy}
          onClick={() => { cloud.turnOn(); run(signIn); }}>{/* signs in and turns on the personal save */}
          {busy ? 'מתחבר…' : 'התחברות עם Google'}
        </button>
      ) : (
        <>
          <p>מחובר/ת: <b>{user.name || user.email}</b> <button type="button" className="linkish" onClick={() => run(signOutCloud)}>התנתקות</button></p>
          <p className="fine cloud-saved">{cloud.savedAt ? `✓ כל הנתונים שלך נשמרים בחשבון (עדכון אחרון ${new Date(cloud.savedAt).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' })}). כרטיס החירום נשאר רק בטלפון.` : 'הנתונים יישמרו בחשבון בעוד רגע…'}</p>
          {!tripId ? (
            <div className="cloud-start">
              <label>יצירת טיול חדש <input id="cloud-name" value={name} onChange={(e) => setName(e.target.value)} /></label>
              <button type="button" className="pill like" disabled={busy} onClick={() => run(async () => setTripId(await createTrip(name)))}>יצירה</button>
              <label>או הצטרפות עם קוד / קישור <input id="cloud-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="הדביקו כאן את הקישור מזיו" /></label>
              <button type="button" className="pill" disabled={busy || !code.trim()} onClick={() => run(async () => { setTripId(await joinTrip(code)); history.replaceState(null, '', location.pathname + location.hash); })}>הצטרפות</button>
            </div>
          ) : (
            <div className="cloud-trip">
              <p><b>{tripName || '…'}</b> · {members.length}/{MAX_MEMBERS} מטיילים: {members.map((m) => m.name).join(', ') || '…'}</p>
              {syncedAt > 0 && <p className="fine">✓ מסונכרן ({new Date(syncedAt).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' })})</p>}
              {members.length < MAX_MEMBERS && (
                <p>הזמנת חבר/ה:{' '}
                  <button type="button" className="pill" onClick={async () => {
                    const url = inviteLink(tripId);
                    if (navigator.share) { try { await navigator.share({ title: 'הצטרפות לטיול במסע', url }); return; } catch { /* cancelled */ } }
                    await navigator.clipboard?.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000);
                  }}>{copied ? 'הקישור הועתק ✓' : 'שליחת קישור הזמנה'}</button>
                </p>
              )}
              <label className="check"><input type="checkbox" id="cloud-share-loc" checked={cloud.shareLoc} onChange={(e) => cloud.setShareLoc(e.target.checked)} /> לשתף את המיקום שלי עם הקבוצה (רק כשהאפליקציה פתוחה, ברמת דיוק של בערך 300 מטר)</label>
              {cloud.shareLoc && cloud.locErr && <p className="warn">{cloud.locErr}</p>}
              <button type="button" className="linkish" onClick={() => { if (confirm('לעזוב את הטיול המשותף במכשיר הזה? הנתונים שלך נשארים בטלפון.')) { leaveLocal(); setTripId(null); } }}>ניתוק המכשיר מהטיול</button>
            </div>
          )}
        </>
      )}
      {err && <p className="warn">{err}</p>}
    </fieldset>
  );
}
