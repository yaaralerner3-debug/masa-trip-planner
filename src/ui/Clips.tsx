import { useMemo, useState } from 'react';
import type { Clip } from '../types';
import type { Store } from '../store';
import { DEST, PLACES, KIND_HE } from '../data';
import { parseClipUrl, nearestPlace, PLATFORM_HE, embedHeight } from '../services/clips';
import { MapView } from './MapView';
import { MapLegend } from './RoutePlanner';
import { IconPin, IconExt } from './Icons';
import type { Plan } from '../types';

const label = (id: string) => `${DEST[id].he} · ${DEST[id].en}`;

/** Small "paste a link" field used in the destination card: the place is already known. */
export function ClipQuickAdd({ store, destId }: { store: Store; destId: string }) {
  const [url, setUrl] = useState('');
  const [err, setErr] = useState('');
  const d = DEST[destId];
  const save = () => {
    const r = parseClipUrl(url);
    if ('error' in r) { setErr(r.error); return; }
    store.addClip({ id: crypto.randomUUID(), ...r, lat: d.lat, lng: d.lng, place: d.he, destId, at: Date.now() });
    setUrl(''); setErr('');
  };
  return (
    <form className="note-form" onSubmit={(e) => { e.preventDefault(); save(); }}>
      <input id={`clip-q-${destId}`} dir="ltr" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://www.instagram.com/reel/…" aria-label="קישור לסרטון" />
      <button type="submit" className="pill like" disabled={!url.trim()}>הוספת סרטון ליעד</button>
      {err && <p className="err">{err}</p>}
    </form>
  );
}

export function ClipEmbed({ c }: { c: Clip }) {
  return <iframe className={`embed e-${c.platform}`} src={c.embed} height={embedHeight(c.platform)} loading="lazy" allowFullScreen allow="autoplay; encrypted-media; picture-in-picture" title={c.place} />;
}

export function Clips({ store, plan, onOpen }: { store: Store; plan: Plan | null; onOpen: (id: string) => void }) {
  const { s, addClip, removeClip, updateClip, choose } = store;
  const [url, setUrl] = useState('');
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<[number, number] | null>(null);
  const [destId, setDestId] = useState<string | undefined>();
  const [place, setPlace] = useState('');
  const [note, setNote] = useState('');
  const [pickMode, setPickMode] = useState(false);
  const [msg, setMsg] = useState('');
  const [focus, setFocus] = useState<string | null>(null);
  const [relocate, setRelocate] = useState<string | null>(null);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);

  const parsed = useMemo(() => (url.trim() ? parseClipUrl(url) : null), [url]);
  const options = useMemo(() => PLACES.map((d) => d.id).sort((a, b) => DEST[a].he.localeCompare(DEST[b].he, 'he')), []);

  const pickDest = (text: string) => {
    setQuery(text);
    const id = options.find((o) => label(o) === text || DEST[o].he === text || DEST[o].en.toLowerCase() === text.toLowerCase());
    if (id) { setDestId(id); setPicked([DEST[id].lat, DEST[id].lng]); setPlace(DEST[id].he); setPickMode(false); }
  };
  const onPick = (lat: number, lng: number) => {
    if (relocate) {
      const n = nearestPlace(lat, lng);
      updateClip(relocate, { lat, lng, destId: n?.id, place: n ? DEST[n.id].he : 'נקודה על המפה' });
      setRelocate(null); setPickMode(false); setMsg('המיקום עודכן.');
      return;
    }
    setPicked([lat, lng]);
    const n = nearestPlace(lat, lng);
    setDestId(n?.id);
    setPlace(n ? DEST[n.id].he : place || 'נקודה על המפה');
    setQuery(n ? label(n.id) : '');
    setPickMode(false);
  };
  const paste = async () => {
    try { setUrl(await navigator.clipboard.readText()); } catch { setMsg('הדפדפן לא איפשר קריאה מהלוח — הדביקו ידנית (לחיצה ארוכה ← הדבקה).'); }
  };
  const canSave = parsed && !('error' in parsed) && picked;
  const save = () => {
    if (!parsed || 'error' in parsed || !picked) return;
    addClip({ id: crypto.randomUUID(), ...parsed, lat: picked[0], lng: picked[1], place: place.trim() || 'נקודה על המפה', destId, note: note.trim() || undefined, at: Date.now() });
    setUrl(''); setQuery(''); setPicked(null); setDestId(undefined); setPlace(''); setNote('');
    setMsg(destId && !s.choices[destId] ? `נשמר. רוצים להוסיף את ${DEST[destId].he} לבחירות? הכפתורים ליד הסרטון.` : 'הסרטון נשמר וסומן על המפה.');
  };

  return (
    <div className="route">
      <div className="route-main">
        <section>
          <h2>סרטוני השראה</h2>
          <p className="muted">ראיתם ריל שגרם לכם לרצות לנסוע? הדביקו את הקישור, סמנו איפה זה — והסרטון יופיע כסיכה על המפה, בכרטיס היעד ובמסלול.</p>
          <form className="clip-form" onSubmit={(e) => { e.preventDefault(); save(); }}>
            <label>1. קישור לסרטון (אינסטגרם, יוטיוב או טיקטוק)
              <span className="row">
                <input id="clip-url" dir="ltr" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://www.instagram.com/reel/…" />
                <button type="button" className="pill" onClick={paste}>הדבקה</button>
              </span>
              {parsed && 'error' in parsed && <span className="err">{parsed.error}</span>}
              {parsed && !('error' in parsed) && <span className="ok-msg">זוהה סרטון מ{PLATFORM_HE[parsed.platform]}.</span>}
            </label>
            <label>2. איפה זה צולם?
              <span className="row">
                <input id="clip-place" list="clip-places" value={query} onChange={(e) => pickDest(e.target.value)} placeholder="הקלידו יעד, למשל: קוסקו, פאי, El Chaltén" />
                <button type="button" className={`pill ${pickMode && !relocate ? 'on must' : ''}`} onClick={() => { setRelocate(null); setPickMode(!pickMode); }}><IconPin /> {pickMode && !relocate ? 'לחצו על המפה…' : 'סימון על המפה'}</button>
              </span>
              <datalist id="clip-places">{options.map((o) => <option key={o} value={label(o)} />)}</datalist>
              {picked && <span className="ok-msg">{destId ? `משויך ל: ${DEST[destId].he} (${KIND_HE[DEST[destId].kind]})` : 'נקודה חופשית — לא נמצא יעד מוכר בטווח 60 ק״מ'}</span>}
            </label>
            {picked && !destId && <label>שם המקום<input id="clip-name" value={place} onChange={(e) => setPlace(e.target.value)} /></label>}
            <label>3. הערה (לא חובה)<input id="clip-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="למשל: התצפית בזריחה, הוסטל עם הבריכה" /></label>
            <button type="submit" className="primary" disabled={!canSave}>שמירה וסימון במפה</button>
            {msg && <p role="status">{msg}</p>}
          </form>
          <p className="fine">אינסטגרם לא חושף את מיקום הסרטון לאפליקציות חיצוניות, ולכן את המיקום בוחרים אתם. הסרטון עצמו נשאר באינסטגרם ומוצג בנגן הרשמי — הוא יופיע רק אם החשבון ציבורי.</p>
        </section>

        <section>
          <h2>הסרטונים שלי ({s.clips.length})</h2>
          {!s.clips.length && <p className="muted">עוד אין סרטונים.</p>}
          <ul className="clip-list">
            {s.clips.map((c) => {
              const ch = c.destId ? s.choices[c.destId] : undefined;
              return (
                <li key={c.id}>
                  <div className="clip-head">
                    <b>{c.place}</b> <small>{PLATFORM_HE[c.platform]}</small>
                    {c.note && <p>{c.note}</p>}
                  </div>
                  <ClipEmbed c={c} />
                  <div className="row">
                    <button className="pill" onClick={() => setFocus(c.id + ':' + Date.now())}><IconPin /> במפה</button>
                    <a className="pill" href={c.url} target="_blank" rel="noreferrer">פתיחה <IconExt /></a>
                    <button className="pill" onClick={() => { setRelocate(c.id); setPickMode(true); setMsg('לחצו על המפה כדי לקבוע מיקום חדש לסרטון.'); }}>שינוי מיקום</button>
                    {c.destId && <button className="linkish" onClick={() => onOpen(c.destId!)}>פרטי {DEST[c.destId].he}</button>}
                    {confirmDel === c.id
                      ? <><button className="pill nope" onClick={() => { removeClip(c.id); setConfirmDel(null); }}>כן, למחוק</button><button className="pill" onClick={() => setConfirmDel(null)}>ביטול</button></>
                      : <button className="pill nope" onClick={() => setConfirmDel(c.id)}>מחיקה</button>}
                  </div>
                  {c.destId && (
                    <div className="row">
                      <span className="muted">{ch ? `הבחירה שלך ל${DEST[c.destId].he}: ${{ like: 'כן', must: 'חובה', maybe: 'אולי', nope: 'לא' }[ch]}` : `עוד לא דירגתם את ${DEST[c.destId].he}:`}</span>
                      {ch !== 'like' && <button className="pill like" onClick={() => choose(c.destId!, 'like')}>כן</button>}
                      {ch !== 'maybe' && <button className="pill maybe" onClick={() => choose(c.destId!, 'maybe')}>אולי</button>}
                      {ch !== 'must' && <button className="pill must" onClick={() => choose(c.destId!, 'must')}>חובה</button>}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      </div>
      <aside className="route-map">
        <MapView s={s} plan={plan} onOpen={onOpen} onLegLock={() => {}} pickMode={pickMode} onPick={onPick} picked={picked} focusClip={focus} />
        <MapLegend />
        {pickMode && <p className="pick-hint">{relocate ? 'לחצו על המפה למיקום החדש' : 'לחצו על המפה במקום שבו צולם הסרטון'}</p>}
      </aside>
    </div>
  );
}
