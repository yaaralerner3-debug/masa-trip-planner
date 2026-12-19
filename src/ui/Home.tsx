import { useEffect, useMemo, useState } from 'react';
import type { Store } from '../store';
import type { Plan } from '../types';
import { DEST, flagEmoji } from '../data';
import { bookingChecklist, km, readiness, tripStatus } from '../engine/trip';
import { forecast, wxEmoji, type DayForecast } from '../services/weather';
import type { Cloud } from './Cloud';
import { Ring, type TripTab } from './Trip';
import type { RecsTab } from './Recs';
import { searchPlaces } from '../engine/recs';
import { KINDS, upcoming } from '../engine/reminders';
import { KIND_HE } from '../data';

export type Go = (tab: 'explore' | 'route' | 'picks' | 'clips' | 'tools' | 'profile' | 'trip' | 'near' | 'recs' | 'remind' | 'gear' | 'sos' | 'journal' | 'mine', sub?: TripTab | RecsTab) => void;
const heDay = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('he-IL', { weekday: 'short' });
const ago = (t: number) => { const m = Math.round((Date.now() - t) / 60000); return m < 2 ? 'עכשיו' : m < 60 ? `לפני ${m} דק'` : m < 1440 ? `לפני ${Math.round(m / 60)} שע'` : `לפני ${Math.round(m / 1440)} ימים`; };

export function Home({ store, plan, cloud, go, onOpen }: { store: Store; plan: Plan | null; cloud: Cloud; go: Go; onOpen: (id: string) => void }) {
  const { s } = store;
  const st = tripStatus(plan, s.profile.startDate);
  const here = st.current ? DEST[st.current.id] : null;
  const next = st.next ? DEST[st.next.id] : null;
  const check = useMemo(() => bookingChecklist(plan, s), [plan, s]);
  const r = readiness(check, s.items);
  const [wx, setWx] = useState<DayForecast[] | null>(null);
  useEffect(() => { setWx(null); if (!here) return; let on = true; forecast(here.lat, here.lng).then((f) => on && setWx(f)); return () => { on = false; }; }, [here]);
  const [q, setQ] = useState('');
  const nextRem = useMemo(() => upcoming(s.reminders, new Date(), plan, 60)[0], [s.reminders, plan]);
  const hits = useMemo(() => searchPlaces(q), [q]);
  const chat = (q: string) => window.dispatchEvent(new CustomEvent('masa-chat', { detail: q }));
  const others = cloud.members.filter((m) => m.uid !== cloud.user?.uid && m.loc);

  const tiles: { icon: string; label: string; sub?: string; act: () => void }[] = [
    { icon: '🗓️', label: 'מה עושים היום', sub: here?.he, act: () => (here ? onOpen(here.id) : go('explore')) },
    { icon: '🛏️', label: 'איפה ישנים', act: () => go('trip', 'bookings') },
    { icon: '✈️', label: 'טיסות והזמנות', act: () => go('trip', 'bookings') },
    { icon: '🚌', label: 'איך מגיעים', sub: next?.he, act: () => go('route') },
    { icon: '⏰', label: 'תזכורות', sub: nextRem ? `${KINDS[nextRem.r.kind].emoji} ${nextRem.occ.key.slice(5, 10).split('-').reverse().join('.')}` : 'ימי הולדת, פרחים…', act: () => go('remind') },
    { icon: '📌', label: 'המקומות שלי', sub: s.myPlaces.length ? `${s.myPlaces.length} שמורים` : 'ייבוא מאינסטגרם', act: () => go('mine') },
    { icon: '📔', label: 'יומן מסע', sub: s.journal.some((j) => j.type === 'note') ? `${s.journal.filter((j) => j.type === 'note').length} ימים כתובים` : 'מה קרה היום?', act: () => go('journal') },
    { icon: '🧳', label: 'ציוד ותיקים', sub: s.gear.length ? `${s.gear.filter((g) => g.packed).length}/${s.gear.length} ארוז` : 'רשימה לפי המסלול', act: () => go('gear') },
    { icon: '🆘', label: 'כרטיס חירום', sub: 'מספרים, ביטוח, אנשי קשר', act: () => go('sos') },
    { icon: '🎲', label: 'אמת או חובה', sub: 'אתגר של היום', act: () => window.dispatchEvent(new Event('masa-tod')) },
    { icon: '💡', label: 'המלצות לפי אזור', sub: 'בערים של המסלול', act: () => go('recs', 'recs') },
    { icon: '🎉', label: 'חגים ואירועים', sub: 'בתאריכים שלכם', act: () => go('recs', 'events') },
    { icon: '📍', label: 'מה יש סביבי', sub: 'אוכל, כספומט, מכבסה…', act: () => go('near') },
    { icon: '🕒', label: 'לו"ז', act: () => go('trip', 'schedule') },
    { icon: '💸', label: 'הוצאות', act: () => go('trip', 'expenses') },
    { icon: '📄', label: 'מסמכים', act: () => go('trip', 'docs') },
    { icon: '🧭', label: 'המסלול', act: () => go('route') },
    { icon: '🗺️', label: 'מפה', act: () => go('picks') },
    { icon: '🌏', label: 'מדינות ומקומות', act: () => go('explore') },
    { icon: '📲', label: 'אפליקציות', act: () => go('tools') },
    { icon: '👥', label: 'שותפים', sub: cloud.tripId ? `${cloud.members.length} בטיול` : undefined, act: () => go('profile') },
    { icon: '🎬', label: 'סרטונים', act: () => go('clips') },
    { icon: '💬', label: 'לשאול את העוזר', act: () => chat('') },
    { icon: '🎨', label: 'עיצוב', sub: 'פרחוני או טכני', act: () => go('profile') },
  ];

  return (
    <section className="home">
      <div className="home-search">
        <div className="hs-row">
        <input id="home-q" type="search" placeholder="🔎 לאן? מדינה, עיר או מקום" value={q} onChange={(e) => setQ(e.target.value)} aria-label="חיפוש יעד" />
        <button type="button" className="hh-tod" id="home-tod" onClick={() => window.dispatchEvent(new Event('masa-tod'))} aria-label="אמת או חובה" title="אמת או חובה"><span aria-hidden>🎲</span></button>
        </div>
        {hits.length > 0 && (
          <ul className="hs-list">
            {hits.map((d) => <li key={d.id}><button type="button" onClick={() => { setQ(''); onOpen(d.id); }}>{flagEmoji(d.country)} <b>{d.he}</b> <small>{KIND_HE[d.kind]}{d.kind !== 'country' ? ` · ${DEST[d.country]?.he ?? ''}` : ''}</small></button></li>)}
          </ul>
        )}
        {q.trim().length >= 2 && !hits.length && <p className="fine">לא נמצא במאגר. אפשר לנסות שם באנגלית.</p>}
      </div>
      <div className="home-hero">
        {st.phase === 'before' && <><p className="hh-big">עוד <b>{st.daysTo}</b> ימים</p><p>{here ? <>נוחתים ב{here.he} {flagEmoji(here.country)}</> : 'בחרו יעדים כדי לבנות מסלול'}</p></>}
        {st.phase === 'during' && <><p className="hh-big">יום <b>{st.dayN}</b>{st.totalDays ? ` מתוך ${st.totalDays}` : ''}</p><p>{here ? <>אתם ב{here.he} {flagEmoji(here.country)}{next ? ` · הבא: ${next.he}` : ''}</> : ''}</p></>}
        {st.phase === 'after' && <p className="hh-big">הטיול הסתיים 🌼</p>}
        {plan && <button className="hh-ring" onClick={() => go('trip', 'bookings')} aria-label="מוכנות ההזמנות"><Ring pct={r.pct} /></button>}
      </div>

      {r.missing[0] && st.phase !== 'after' ? (
        <button className="suggest" onClick={() => go('trip', 'bookings')}>
          <span className="sg-ic" aria-hidden>✨</span>
          <span><small>מה הבא</small><b>חסר: {r.missing[0].title}</b><small>{r.missing.length > 1 ? `ועוד ${r.missing.length - 1} דברים לסגור` : 'הדבר האחרון ברשימה'}</small></span>
        </button>
      ) : next ? (
        <button className="suggest" onClick={() => onOpen(next.id)}>
          <span className="sg-ic" aria-hidden>✨</span>
          <span><small>הבא במסלול</small><b>{next.he}</b><small>מה עושים שם ואיפה ישנים</small></span>
        </button>
      ) : null}

      {here && (
        <div className="wx-card">
          <b>מזג האוויר ב{here.he}</b>
          {wx ? <ul className="wx">{wx.map((d) => <li key={d.date}><span>{heDay(d.date)}</span><span className="wx-ic">{wxEmoji(d.code)}</span><b>{d.tmax}°</b><small>{d.tmin}°</small><small>💧{d.rainProb}%</small></li>)}</ul>
            : <p className="fine">טוען תחזית…</p>}
          <p className="fine">תחזית חיה מ־Open-Meteo. גשם לא אומר שהטיסה או המעבר יבוטלו.</p>
        </div>
      )}

      <div className="tiles">
        {tiles.map((t) => <button key={t.label} className="tile" onClick={t.act}><span className="t-ic" aria-hidden>{t.icon}</span><b>{t.label}</b>{t.sub && <small>{t.sub}</small>}</button>)}
      </div>

      {others.length > 0 && (
        <div className="card-lite">
          <b>איפה כולם</b>
          <ul className="where">{others.map((m) => (
            <li key={m.uid}><b>{m.name}</b>
              <small>{cloud.myLoc ? `${Math.round(km(cloud.myLoc, m.loc!))} ק"מ ממך · ` : ''}{ago(m.loc!.at)}</small>
              <a href={`https://www.google.com/maps/search/?api=1&query=${m.loc!.lat},${m.loc!.lng}`} target="_blank" rel="noreferrer">במפה ↗</a></li>
          ))}</ul>
        </div>
      )}
    </section>
  );
}
