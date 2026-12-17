import { useRef, useState } from 'react';
import type { Comfort, Interest, Pace, Party } from '../types';
import type { Store } from '../store';
import { INTEREST_HE } from '../data';
import { addDays, heDate, money } from '../engine/geo';
import { ShareBox } from './ShareBox';
import { FONTS, setFont, useFont, type FontKey } from './fonts';

const HOMES = [
  { name: 'Tel Aviv', he: 'תל אביב (TLV)', lat: 32.0114, lng: 34.8867, iata: 'TLV' },
  { name: 'Eilat', he: 'אילת (ETM)', lat: 29.7239, lng: 35.0114, iata: 'ETM' },
];

export function ProfileForm({ store, onDone }: { store: Store; onDone?: () => void }) {
  const font = useFont();
  const { s, setProfile, replace, reset, setMe } = store;
  const p = s.profile;
  const file = useRef<HTMLInputElement>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [msg, setMsg] = useState('');
  const toggle = (i: Interest) => setProfile({ interests: p.interests.includes(i) ? p.interests.filter((x) => x !== i) : [...p.interests, i] });
  const exportUrl = URL.createObjectURL(new Blob([JSON.stringify(s, null, 2)], { type: 'application/json' }));

  return (
    <form className="profile" onSubmit={(e) => { e.preventDefault(); setProfile({ onboarded: true }); onDone?.(); }}>
      <h2>הטיול שלך</h2>
      <p className="muted">המנוע משתמש בפרטים האלה כדי לדרג את כרטיסי הגילוי, לחשב עונות ותקציב ולבנות את המסלול.</p>
      <div className="grid2">
        <label>השם שלי<input id="p-name" value={s.me.name} onChange={(e) => setMe(e.target.value)} placeholder="יופיע ליד הביקורות והבחירות שלך" /></label>
        <label>תאריך יציאה<input id="p-start" type="date" value={p.startDate} onChange={(e) => e.target.value && setProfile({ startDate: e.target.value })} /></label>
        <label>משך (ימים)<input id="p-days" type="number" min={14} max={540} value={p.tripDays} onChange={(e) => setProfile({ tripDays: Math.max(7, Number(e.target.value) || 7) })} />
          <small>חזרה משוערת: {heDate(addDays(p.startDate, p.tripDays))}</small></label>
        <label>תקציב לאדם, כולל טיסות (USD)<input id="p-budget" type="number" min={1000} step={500} value={p.budget} onChange={(e) => setProfile({ budget: Number(e.target.value) || 0 })} />
          <small>{money(p.budget / Math.max(1, p.tripDays))} ליום בממוצע</small></label>
        <label>יוצאים מ<select id="p-home" value={p.home.iata} onChange={(e) => { const h = HOMES.find((x) => x.iata === e.target.value)!; setProfile({ home: { name: h.name, lat: h.lat, lng: h.lng, iata: h.iata } }); }}>
          {HOMES.map((h) => <option key={h.iata} value={h.iata}>{h.he}</option>)}</select></label>
        <label>הרכב<select id="p-party" value={p.party} onChange={(e) => setProfile({ party: e.target.value as Party })}>
          <option value="solo">לבד</option><option value="couple">זוג</option><option value="friends">חברים</option><option value="family">משפחה</option></select></label>
        <label>רמת נוחות<select id="p-comfort" value={p.comfort} onChange={(e) => setProfile({ comfort: e.target.value as Comfort })}>
          <option value="budget">תרמילאי (הוסטלים, אוטובוסים)</option><option value="mid">בינוני (חדר פרטי)</option><option value="comfort">נוח (מלונות, יותר טיסות)</option></select></label>
        <label>קצב<select id="p-pace" value={p.pace} onChange={(e) => setProfile({ pace: e.target.value as Pace })}>
          <option value="slow">רגוע</option><option value="normal">רגיל</option><option value="fast">מהיר</option></select></label>
      </div>
      <fieldset>
        <legend>מה מעניין אותך</legend>
        <div className="chips">
          {(Object.keys(INTEREST_HE) as Interest[]).map((i) => (
            <button type="button" key={i} className={`chip toggle ${p.interests.includes(i) ? 'on' : ''}`} aria-pressed={p.interests.includes(i)} onClick={() => toggle(i)}>{INTEREST_HE[i]}</button>
          ))}
        </div>
      </fieldset>
      {onDone && <button type="submit" className="primary">שמירה ומעבר לגילוי יעדים</button>}

      <fieldset>
        <legend>סגנון כתב</legend>
        <div className="font-pick" role="radiogroup" aria-label="סגנון כתב">
          {(Object.keys(FONTS) as FontKey[]).map((k) => (
            <button type="button" key={k} role="radio" aria-checked={font === k} className={font === k ? 'on' : ''} onClick={() => setFont(k)}>
              <b style={{ fontFamily: FONTS[k].head, fontWeight: FONTS[k].weight }}>מסע בין טרקים</b>
              <small>{FONTS[k].he}</small>
            </button>
          ))}
        </div>
      </fieldset>

      <ShareBox store={store} />
      <fieldset className="data">
        <legend>שמירה וגיבוי</legend>
        <p className="fine">כל הבחירות נשמרות אוטומטית בדפדפן הזה. לגיבוי או מעבר למכשיר אחר — ייצאו קובץ וטענו אותו שם.</p>
        <div className="row">
          <a className="pill" href={exportUrl} download="my-trip-backup.json">גיבוי לקובץ (בלי תמונות)</a>
          <button type="button" className="pill" onClick={() => file.current?.click()}>שחזור מגיבוי</button>
          <input ref={file} type="file" accept="application/json" hidden onChange={async (e) => {
            const f = e.target.files?.[0]; if (!f) return;
            try { replace(JSON.parse(await f.text())); setMsg('הנתונים נטענו.'); } catch { setMsg('הקובץ לא תקין.'); }
          }} />
          {!confirmReset ? <button type="button" className="pill nope" onClick={() => setConfirmReset(true)}>איפוס הכול</button>
            : <><span>למחוק את כל הבחירות?</span><button type="button" className="pill nope" onClick={() => { reset(); setConfirmReset(false); }}>כן, למחוק</button><button type="button" className="pill" onClick={() => setConfirmReset(false)}>ביטול</button></>}
        </div>
        {msg && <p role="status">{msg}</p>}
      </fieldset>
    </form>
  );
}
