import { useRef, useState } from 'react';
import type { Comfort, Interest, Pace, Party, Region } from '../types';
import type { Store } from '../store';
import { ALL, DEST, INTEREST_HE, INTEREST_EMOJI, REGION_HE, DEFAULT_REGIONS, COUNTRIES } from '../data';
import { addDays, heDate, money } from '../engine/geo';
import { ShareBox } from './ShareBox';
import { CloudBox, type Cloud } from './Cloud';
import { FONTS, setFont, useFont, type FontKey } from './fonts';

const HOMES = [
  { name: 'Tel Aviv', he: 'תל אביב (TLV)', lat: 32.0114, lng: 34.8867, iata: 'TLV' },
  { name: 'Eilat', he: 'אילת (ETM)', lat: 29.7239, lng: 35.0114, iata: 'ETM' },
];

const POPULAR_LANDINGS = ['bangkok', 'delhi', 'kathmandu', 'hanoi', 'ho-chi-minh-city', 'tokyo', 'seoul', 'taipei', 'ubud', 'bishkek', 'sydney', 'auckland'];

export function ProfileForm({ store, onDone, cloud }: { store: Store; onDone?: () => void; cloud?: Cloud }) {
  const font = useFont();
  const { s, setProfile, replace, reset, setMe, choose, clearChoice, setLock } = store;
  const p = s.profile;
  const [sureQ, setSureQ] = useState('');
  const regions = p.regions ?? DEFAULT_REGIONS;
  const sure = Object.keys(s.choices).filter((id) => s.choices[id] === 'must' && DEST[id]);
  // Every place with an airport, whatever regions are selected; popular first landings from Israel on top.
  const landings = ALL.filter((d) => d.kind !== 'country' && d.airport);
  const popular = POPULAR_LANDINGS.map((id) => DEST[id]).filter(Boolean);
  const byCountry = [...new Set(landings.map((d) => d.country))].map((c) => ({ c, list: landings.filter((d) => d.country === c).sort((a, b) => a.he.localeCompare(b.he, 'he')) }))
    .sort((a, b) => (DEST[a.c]?.he ?? '').localeCompare(DEST[b.c]?.he ?? '', 'he'));
  // Landing = a must-visit stop locked to the departure date, so the optimizer starts there.
  const setLanding = (id: string) => {
    if (p.landing && p.landing !== id && s.locks[p.landing]?.start === p.startDate) setLock(p.landing, null);
    const r = id ? DEST[id]?.region : undefined;
    setProfile({ landing: id || undefined, ...(r && !regions.includes(r) ? { regions: [...regions, r] } : {}) });
    if (id) { choose(id, 'must'); setLock(id, { ...s.locks[id], start: p.startDate }); }
  };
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
        <label>תאריך יציאה<input id="p-start" type="date" value={p.startDate} onChange={(e) => { const v = e.target.value; if (!v) return; if (p.landing && s.locks[p.landing]?.start === p.startDate) setLock(p.landing, { ...s.locks[p.landing], start: v }); setProfile({ startDate: v }); }} /></label>
        <label>משך (ימים)<input id="p-days" type="number" min={14} max={540} value={p.tripDays} onChange={(e) => setProfile({ tripDays: Math.max(7, Number(e.target.value) || 7) })} />
          <small>חזרה משוערת: {heDate(addDays(p.startDate, p.tripDays))}</small></label>
        <label>תקציב לאדם, כולל טיסות (USD)<input id="p-budget" type="number" min={1000} step={500} value={p.budget} disabled={p.noBudget} onChange={(e) => setProfile({ budget: Number(e.target.value) || 0 })} />
          <small>{p.noBudget ? 'בלי מגבלת תקציב — המנוע לא יחתוך יעדים בגלל מחיר' : `${money(p.budget / Math.max(1, p.tripDays))} ליום בממוצע`}</small>
          <span className="check"><input id="p-nobudget" type="checkbox" checked={!!p.noBudget} onChange={(e) => setProfile({ noBudget: e.target.checked })} /> ללא תקציב</span></label>
        <label>יוצאים מ<select id="p-home" value={p.home.iata} onChange={(e) => { const h = HOMES.find((x) => x.iata === e.target.value)!; setProfile({ home: { name: h.name, lat: h.lat, lng: h.lng, iata: h.iata } }); }}>
          {HOMES.map((h) => <option key={h.iata} value={h.iata}>{h.he}</option>)}</select></label>
        <label>נוחתים ב…<select id="p-landing" value={p.landing ?? ''} onChange={(e) => setLanding(e.target.value)}>
          <option value="">המנוע יבחר לפי המסלול</option>
          <optgroup label="נחיתות נפוצות מישראל">{popular.map((d) => <option key={'p-' + d.id} value={d.id}>{d.he} · {DEST[d.country]?.he}</option>)}</optgroup>
          {byCountry.map(({ c, list }) => <optgroup key={c} label={DEST[c]?.he ?? c}>{list.map((d) => <option key={d.id} value={d.id}>{d.he} ({d.airport})</option>)}</optgroup>)}</select>
          <small>{p.landing ? `הנחיתה תהיה בתחנה הראשונה, ב־${heDate(p.startDate)}` : 'אפשר להשאיר ריק'}</small></label>
        <label>הרכב<select id="p-party" value={p.party} onChange={(e) => setProfile({ party: e.target.value as Party })}>
          <option value="solo">לבד</option><option value="couple">זוג</option><option value="friends">חברים</option><option value="friends-solo">מתחילים עם חברים, ממשיכים לבד</option><option value="family">משפחה</option><option value="other">אחר</option></select>
          {p.party === 'other' && <input id="p-party-note" value={p.partyNote ?? ''} onChange={(e) => setProfile({ partyNote: e.target.value })} placeholder="ספרו במילים שלכם" />}</label>
        <label>רמת נוחות<select id="p-comfort" value={p.comfort} onChange={(e) => setProfile({ comfort: e.target.value as Comfort })}>
          <option value="budget">תרמילאי (הוסטלים, אוטובוסים)</option><option value="mix">שילוב (רוב הזמן הוסטלים, לפעמים מלון וטיסות פנים)</option><option value="mid">בינוני (חדר פרטי)</option><option value="comfort">נוח (מלונות, יותר טיסות)</option></select></label>
        <label>קצב<select id="p-pace" value={p.pace} onChange={(e) => setProfile({ pace: e.target.value as Pace })}>
          <option value="slow">רגוע</option><option value="normal">רגיל</option><option value="fast">מהיר</option></select></label>
      </div>
      <fieldset>
        <legend>מה מעניין אותך</legend>
        <div className="chips">
          {(Object.keys(INTEREST_HE) as Interest[]).map((i) => (
            <button type="button" key={i} className={`chip toggle ${p.interests.includes(i) ? 'on' : ''}`} aria-pressed={p.interests.includes(i)} onClick={() => toggle(i)}>{INTEREST_EMOJI[i]} {INTEREST_HE[i]}</button>
          ))}
        </div>
        <label className="full">אחר<input id="p-int-other" value={p.interestsOther ?? ''} onChange={(e) => setProfile({ interestsOther: e.target.value })} placeholder="למשל: יוגה, צילום לילה, פסטיבלים…" /></label>
      </fieldset>
      <fieldset>
        <legend>אזורים בטיול</legend>
        <div className="chips">
          {(Object.keys(REGION_HE) as Region[]).filter((r) => COUNTRIES.some((c) => c.region === r)).map((r) => (
            <button type="button" key={r} className={`chip toggle ${regions.includes(r) ? 'on' : ''}`} aria-pressed={regions.includes(r)}
              onClick={() => setProfile({ regions: regions.includes(r) ? regions.filter((x) => x !== r) : [...regions, r] })}>{REGION_HE[r]}</button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>יעדים שאני בטוח מבקר בהם</legend>
        <p className="fine">יסומנו כחובה. עם תאריך — המסלול ייבנה סביבו ולא יזיז אותו.</p>
        <ul className="sure-list">
          {sure.map((id) => (
            <li key={id}><b>{DEST[id].he}</b>
              <input type="date" aria-label={`תאריך ב${DEST[id].he}`} value={s.locks[id]?.start ?? ''} onChange={(e) => setLock(id, { ...s.locks[id], start: e.target.value || undefined })} />
              <button type="button" className="linkish" onClick={() => { clearChoice(id); setLock(id, null); }}>הסרה</button></li>
          ))}
        </ul>
        <div className="row">
          <input id="p-sure-q" list="p-sure-opts" value={sureQ} onChange={(e) => setSureQ(e.target.value)} placeholder="הקלידו יעד (למשל סאפה)" />
          <datalist id="p-sure-opts">{ALL.map((d) => <option key={d.id} value={d.he} />)}</datalist>
          <button type="button" className="pill" onClick={() => { const d = ALL.find((x) => x.he === sureQ.trim()); if (d) { choose(d.id, 'must'); setSureQ(''); } }}>הוספה</button>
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

      {cloud && <CloudBox cloud={cloud} />}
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
