import { useEffect, useMemo, useState } from 'react';
import type { Store } from '../store';
import type { Plan } from '../types';
import { DEST, flagEmoji } from '../data';
import { bookingChecklist, km, readiness, tripStatus } from '../engine/trip';
import { forecast, wxEmoji, type DayForecast } from '../services/weather';
import type { Cloud } from './Cloud';
import type { TripTab } from './Trip';
import type { RecsTab } from './Recs';
import { searchPlaces } from '../engine/recs';
import { KINDS, upcoming } from '../engine/reminders';
import { KIND_HE } from '../data';

export type Go = (tab: 'explore' | 'route' | 'picks' | 'clips' | 'tools' | 'profile' | 'trip' | 'near' | 'recs' | 'remind' | 'gear' | 'sos' | 'journal' | 'mine', sub?: TripTab | RecsTab) => void;
const heDay = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('he-IL', { weekday: 'short' });
const ago = (t: number) => { const m = Math.round((Date.now() - t) / 60000); return m < 2 ? 'עכשיו' : m < 60 ? `לפני ${m} דק'` : m < 1440 ? `לפני ${Math.round(m / 60)} שע'` : `לפני ${Math.round(m / 1440)} ימים`; };

const hello = () => { const h = new Date().getHours(); return h < 5 ? 'לילה טוב' : h < 12 ? 'בוקר טוב' : h < 18 ? 'צהריים טובים' : 'ערב טוב'; };
const heDate = () => new Date().toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long' });

/** Leaf sprigs and blooms, drawn here (illustration, not a photo). */
function Garden() {
  return (
    <svg className="hg-garden" viewBox="0 0 390 250" preserveAspectRatio="xMaxYMin slice" aria-hidden="true">
      <defs>
        <g id="hg-sprig"><path d="M4 120C30 90 50 60 70 8" stroke="#6E8F68" strokeWidth="3" fill="none" strokeLinecap="round" /><path d="M22 96c-14-2-22-12-24-24 14 1 23 10 24 24zM36 74c0-13 7-24 19-28 1 13-6 24-19 28zM48 52c-12-4-19-14-18-27 12 4 19 14 18 27zM15 108c10 5 22 4 30-3-10-5-22-5-30 3z" fill="#8FB08A" /></g>
        <g id="hg-bloom">{[0, 72, 144, 216, 288].map((a, i) => <ellipse key={a} cy="-14" rx="8" ry="16" fill={i % 2 ? '#EBA1B4' : '#F2B8C6'} transform={`rotate(${a})`} />)}<circle r="6" fill="#F3CF6A" /></g>
      </defs>
      <use href="#hg-sprig" transform="translate(338 -6) scale(1.2)" />
      <use href="#hg-sprig" transform="translate(110 50) scale(-1.3 1.3)" opacity=".55" />
      <use href="#hg-bloom" transform="translate(60 150) scale(.9)" />
      <use href="#hg-bloom" transform="translate(130 70) scale(.5)" opacity=".9" />
    </svg>
  );
}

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
    { icon: '✈️', label: 'טיסות והזמנות', act: () => go('trip', 'bookings') },
    { icon: '🚌', label: 'איך מגיעים', sub: next?.he, act: () => go('route') },
    { icon: '📌', label: 'המקומות שלי', sub: s.myPlaces.length ? `${s.myPlaces.length} שמורים` : 'ייבוא מאינסטגרם', act: () => go('mine') },
    { icon: '🆘', label: 'כרטיס חירום', sub: 'מספרים, ביטוח, אנשי קשר', act: () => go('sos') },
    { icon: '💡', label: 'המלצות לפי אזור', sub: 'בערים של המסלול', act: () => go('recs', 'recs') },
    { icon: '🎉', label: 'חגים ואירועים', sub: 'בתאריכים שלכם', act: () => go('recs', 'events') },
    { icon: '📍', label: 'מה יש סביבי', sub: 'אוכל, כספומט, מכבסה…', act: () => go('near') },
    { icon: '🕒', label: 'לו"ז', act: () => go('trip', 'schedule') },
    { icon: '💸', label: 'הוצאות', act: () => go('trip', 'expenses') },
    { icon: '📄', label: 'מסמכים', act: () => go('trip', 'docs') },
    { icon: '🗺️', label: 'מפה', act: () => go('picks') },
    { icon: '🌏', label: 'מדינות ומקומות', act: () => go('explore') },
    { icon: '📲', label: 'אפליקציות', act: () => go('tools') },
    { icon: '👥', label: 'שותפים', sub: cloud.tripId ? `${cloud.members.length} בטיול` : undefined, act: () => go('profile') },
    { icon: '🎬', label: 'סרטונים', act: () => go('clips') },
    { icon: '💬', label: 'לשאול את העוזר', act: () => chat('') },
    { icon: '🎨', label: 'עיצוב', sub: 'פרחוני או טכני', act: () => go('profile') },
  ];

  return (
    <section className="home hg">
      <div className="hg-top">
        <button type="button" id="home-tod" onClick={() => window.dispatchEvent(new Event('masa-tod'))}><span aria-hidden>🎲</span><span><b>אמת או חובה</b><small>אתגר של היום</small></span></button>
        <button type="button" id="home-remind" onClick={() => go('remind')}><span aria-hidden>⏰</span><span><b>תאריכים ותזכורות</b><small>{nextRem ? `${KINDS[nextRem.r.kind].emoji} ${nextRem.occ.key.slice(5, 10).split('-').reverse().join('.')}` : 'ימי הולדת, פרחים…'}</small></span></button>
      </div>
      <div className="home-search">
        <div className="hs-row">
        <input id="home-q" type="search" placeholder="🔎 לאן? מדינה, עיר או מקום" value={q} onChange={(e) => setQ(e.target.value)} aria-label="חיפוש יעד" />
        </div>
        {hits.length > 0 && (
          <ul className="hs-list">
            {hits.map((d) => <li key={d.id}><button type="button" onClick={() => { setQ(''); onOpen(d.id); }}>{flagEmoji(d.country)} <b>{d.he}</b> <small>{KIND_HE[d.kind]}{d.kind !== 'country' ? ` · ${DEST[d.country]?.he ?? ''}` : ''}</small></button></li>)}
          </ul>
        )}
        {q.trim().length >= 2 && !hits.length && <p className="fine">לא נמצא במאגר. אפשר לנסות שם באנגלית.</p>}
      </div>
      <Garden />
      <div className="hg-hello">
        <small>{heDate()}</small>
        <h1>{hello()}{s.me.name ? `,` : ''}{s.me.name ? <><br />{s.me.name}</> : ''}</h1>
      </div>
      <div className="hg-card">
        {st.phase === 'before' && <div className="hg-row"><div><p className="hg-num">{st.daysTo}</p><p className="hg-cap">ימים לטיסה</p></div>{here && <div className="hg-first"><small>תחנה ראשונה</small><b>{here.he}</b><small>{DEST[here.country]?.he ?? ''} {flagEmoji(here.country)}</small></div>}</div>}
        {st.phase === 'during' && <div className="hg-row"><div><p className="hg-num">{st.dayN}</p><p className="hg-cap">{st.totalDays ? `ימים מתוך ${st.totalDays}` : 'ימים בדרך'}</p></div>{here && <div className="hg-first"><small>עכשיו ב</small><b>{here.he}</b><small>{next ? `הבא: ${next.he}` : ''} {flagEmoji(here.country)}</small></div>}</div>}
        {st.phase === 'after' && <p className="hg-cap">הטיול הסתיים 🌼 תודה שהיית שם.</p>}
        {!here && st.phase === 'before' && <p className="fine">בחרו יעדים כדי לבנות מסלול.</p>}
        {plan && <button type="button" className="hg-prog" onClick={() => go('trip', 'bookings')} aria-label="מוכנות ההזמנות">
          <span className="hg-bar"><i style={{ width: `${Math.max(3, r.pct)}%` }} /></span>
          <span className="hg-pl"><span>מוכנים: {r.pct}%</span><span>{r.missing.length ? `נשארו ${r.missing.length} דברים` : 'הכל סגור'}</span></span>
        </button>}
      </div>

      {r.missing[0] && st.phase !== 'after' ? (
        <button className="hg-next" onClick={() => go('trip', 'bookings')}>
          <span className="hg-dot" aria-hidden>✈️</span>
          <span><small>הצעד הבא</small><b>חסר: {r.missing[0].title}</b></span>
          <i aria-hidden>‹</i>
        </button>
      ) : next ? (
        <button className="hg-next" onClick={() => onOpen(next.id)}>
          <span className="hg-dot" aria-hidden>🧭</span>
          <span><small>הבא במסלול</small><b>{next.he}</b></span>
          <i aria-hidden>‹</i>
        </button>
      ) : null}

      <div className="hg-quick">
        {([['🧭', 'מסלול', () => go('route')], ['🛏️', 'לינות', () => go('trip', 'bookings')], ['🧳', 'ציוד', () => go('gear')], ['📔', 'יומן', () => go('journal')]] as [string, string, () => void][]).map(([ic, lb, fn]) => (
          <button key={lb} type="button" onClick={fn}><span aria-hidden>{ic}</span><b>{lb}</b></button>
        ))}
      </div>

      {here && (
        <div className="wx-card">
          <b>מזג האוויר ב{here.he}</b>
          {wx ? <ul className="wx">{wx.map((d) => <li key={d.date}><span>{heDay(d.date)}</span><span className="wx-ic">{wxEmoji(d.code)}</span><b>{d.tmax}°</b><small>{d.tmin}°</small><small>💧{d.rainProb}%</small></li>)}</ul>
            : <p className="fine">טוען תחזית…</p>}
          <p className="fine">תחזית חיה מ־Open-Meteo. גשם לא אומר שהטיסה או המעבר יבוטלו.</p>
        </div>
      )}

      <h2 className="hg-h2">עוד בכלים שלכם</h2>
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
