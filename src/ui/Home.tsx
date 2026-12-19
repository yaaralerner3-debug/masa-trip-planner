import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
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
import { COVER_PHOTOS } from '../data/covers';
import { Line, type LineName } from './LineIcons';
import { personaInvite } from './Persona';

export type Go = (tab: 'explore' | 'route' | 'picks' | 'clips' | 'tools' | 'profile' | 'trip' | 'near' | 'recs' | 'remind' | 'gear' | 'sos' | 'journal' | 'mine' | 'persona', sub?: TripTab | RecsTab) => void;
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

type Tool = { icon: LineName; label: string; sub?: string; act: () => void; warn?: boolean };

/** Opened inside another app's built-in browser, which may not keep saved data (and Google blocks sign-in there). */
const IN_APP = typeof navigator !== 'undefined' && /Instagram|FBAN|FBAV|FB_IAB|TikTok|musical_ly|Line\//i.test(navigator.userAgent);

/** The bottom drawer with every other screen, grouped by when you need it. */
function ToolsSheet({ groups, onClose }: { groups: [string, Tool[]][]; onClose: () => void }) {
  const [leaving, setLeaving] = useState(false);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const done = useRef(false);
  const close = () => { if (leaving) return; setLeaving(true); window.setTimeout(finish, 200); };
  const finish = () => { if (done.current) return; done.current = true; onClose(); };
  useEffect(() => {
    closeBtn.current?.focus();
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  let n = 0;
  return createPortal(
    <div className={`h2-sheet-wrap${leaving ? ' leaving' : ''}`}>
      <div className="h2-scrim" onClick={close} aria-hidden="true" />
      <div className="h2-sheet" role="dialog" aria-modal="true" aria-labelledby="h2-sheet-t" onAnimationEnd={(e) => { if (leaving && e.target === e.currentTarget) finish(); }}>
        <div className="h2-grab" aria-hidden="true" />
        <div className="h2-sheet-head">
          <h2 id="h2-sheet-t">כל הכלים</h2>
          <button ref={closeBtn} type="button" className="h2-x" onClick={close} aria-label="סגירה"><Line name="close" /></button>
        </div>
        {groups.map(([title, tools]) => (
          <section key={title} className="h2-grp">
            <h3>{title}</h3>
            <div className="h2-tools">
              {tools.map((t) => (
                <button key={t.label} type="button" className={`h2-tool${t.warn ? ' warn' : ''}`} style={{ '--i': n++ } as React.CSSProperties} onClick={() => { t.act(); finish(); }}>
                  <span><Line name={t.icon} /></span>{t.label}
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>,
    document.body,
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
  const [tools, setTools] = useState(false);
  const toolsBtn = useRef<HTMLButtonElement>(null);
  const nextRem = useMemo(() => upcoming(s.reminders, new Date(), plan, 60)[0], [s.reminders, plan]);
  const hits = useMemo(() => searchPlaces(q), [q]);
  const chat = (q: string) => window.dispatchEvent(new CustomEvent('masa-chat', { detail: q }));
  const others = cloud.members.filter((m) => m.uid !== cloud.user?.uid && m.loc);

  // The path: four steps, each read from what is actually saved.
  const wanted = Object.entries(s.choices).filter(([, c]) => c === 'like' || c === 'must').map(([id]) => DEST[id]).filter(Boolean);
  const countries = wanted.filter((d) => d.kind === 'country');
  const places = wanted.filter((d) => d.kind !== 'country');
  const hasRoute = !!plan && plan.stops.length > 0;
  const steps: { title: string; sub: string; done: boolean; act: () => void }[] = [
    { title: 'מי אתם', sub: 'תאריכים, תקציב, סגנון', done: !!s.profile.onboarded && !!s.profile.startDate, act: () => go('profile') },
    { title: 'בוחרים מדינות', sub: countries.length ? `${countries.length} ${countries.length === 1 ? 'מדינה נבחרה' : 'מדינות נבחרו'}` : 'עוד לא נבחרו מדינות', done: countries.length > 0 || hasRoute, act: () => go('explore') },
    { title: 'מסמנים מקומות', sub: places.length ? `${places.length} מקומות מסומנים` : hasRoute ? 'המנוע בחר מקומות לפי המדינות' : '♥ או "אולי" בכל מדינה', done: places.length > 0 || hasRoute, act: () => go('explore') },
    { title: 'מקבלים מסלול', sub: hasRoute ? `${plan!.stops.length} תחנות, ${plan!.totalDays} ימים` : 'סדר, ימים ומעברים', done: hasRoute, act: () => go('route') },
  ];
  const nowIdx = steps.findIndex((x) => !x.done);
  const showPath = st.phase === 'before';
  const invite = personaInvite(s.persona);

  // One photo: where you are or start, else the first country you picked.
  const coverId = here ? (here.kind === 'country' ? here.id : here.country) : countries[0]?.id ?? places[0]?.country ?? 'laos';
  const cover = COVER_PHOTOS[coverId] ?? COVER_PHOTOS.laos;
  const coverName = DEST[coverId]?.he ?? '';

  const groups: [string, Tool[]][] = [
    ['לפני הטיסה', [
      { icon: 'bag', label: 'ציוד ותיקים', act: () => go('gear') },
      { icon: 'plane', label: 'טיסות ולינות', act: () => go('trip', 'bookings') },
      { icon: 'doc', label: 'מסמכים', act: () => go('trip', 'docs') },
      { icon: 'apps', label: 'אפליקציות', act: () => go('tools') },
    ]],
    ['בדרך', [
      { icon: 'sun', label: 'מה עושים היום', act: () => (here ? onOpen(here.id) : go('explore')) },
      { icon: 'pin', label: 'מה יש סביבי', act: () => go('near') },
      { icon: 'bulb', label: 'המלצות', act: () => go('recs', 'recs') },
      { icon: 'party', label: 'חגים ואירועים', act: () => go('recs', 'events') },
      { icon: 'clock', label: 'לו"ז', act: () => go('trip', 'schedule') },
      { icon: 'bus', label: 'איך מגיעים', act: () => go('route') },
      { icon: 'wallet', label: 'הוצאות', act: () => go('trip', 'expenses') },
      { icon: 'map', label: 'מפה', act: () => go('picks') },
      { icon: 'book', label: 'יומן מסע', act: () => go('journal') },
      { icon: 'sos', label: 'כרטיס חירום', act: () => go('sos'), warn: true },
    ]],
    ['ביחד ובשבילי', [
      { icon: 'users', label: cloud.tripId ? `שותפים (${cloud.members.length})` : 'שותפים', act: () => go('profile') },
      { icon: 'heart', label: 'המקומות שלי', act: () => go('mine') },
      { icon: 'user', label: 'להכיר אותי', act: () => go('persona') },
      { icon: 'video', label: 'סרטונים', act: () => go('clips') },
      { icon: 'chat', label: 'לשאול את העוזר', act: () => chat('') },
      { icon: 'globe', label: 'מדינות ומקומות', act: () => go('explore') },
      { icon: 'gear', label: 'הגדרות ועיצוב', act: () => go('profile') },
    ]],
  ];

  let i = 0;
  const at = () => ({ '--i': i++ } as React.CSSProperties);
  const nextLabel = r.missing[0] ? `הבא: ${r.missing[0].title}` : r.total ? 'הכל סגור' : '';

  return (
    <section className="home h2">
      <Garden />
      <div className="h2-hello" style={at()}>
        <small>{heDate()}</small>
        <h1>{hello()}{s.me.name ? `, ${s.me.name}` : ''}</h1>
      </div>

      <div className="h2-search" style={at()}>
        <label className="h2-q"><Line name="search" size={18} />
          <input id="home-q" type="search" placeholder="לאן? מדינה, עיר או מקום" value={q} onChange={(e) => setQ(e.target.value)} aria-label="חיפוש יעד" />
        </label>
        {hits.length > 0 && (
          <ul className="hs-list">
            {hits.map((d) => <li key={d.id}><button type="button" onClick={() => { setQ(''); onOpen(d.id); }}>{flagEmoji(d.country)} <b>{d.he}</b> <small>{KIND_HE[d.kind]}{d.kind !== 'country' ? ` · ${DEST[d.country]?.he ?? ''}` : ''}</small></button></li>)}
          </ul>
        )}
        {q.trim().length >= 2 && !hits.length && <p className="fine">לא נמצא במאגר. אפשר לנסות שם באנגלית.</p>}
      </div>

      {IN_APP && (
        <p className="h2-card h2-inapp" style={at()} role="note"><b>נפתח מתוך אפליקציה אחרת</b>בדפדפן הפנימי של אינסטגרם, פייסבוק או טיקטוק הנתונים לא נשמרים וגם אי אפשר להתחבר עם Google. פתחי את הקישור בספארי או בכרום (⋯ ← "פתיחה בדפדפן").</p>
      )}
      {cloud.ready && !cloud.user && s.profile.onboarded && (
        <button type="button" className="h2-card h2-row h2-save" style={at()} onClick={cloud.signInSave}>
          <span className="h2-ib"><Line name="user" /></span>
          <span className="h2-st"><b>לשמור הכל בחשבון Google</b><small>כדי שכלום לא יימחק, ולפתוח מכל טלפון ודפדפן</small></span>
          <Line name="chev" size={18} />
        </button>
      )}
      {cloud.err && !cloud.user && <p className="fine h2-err" style={at()}>{cloud.err}</p>}

      <div className="h2-hero-wrap" style={at()}>
        <div className="h2-hero" style={{ backgroundImage: `url("${cover.url}")` }}>
          {coverName && <span className="h2-chip">{coverName}</span>}
          <div className="h2-in">
            {st.phase === 'before' && <p className="h2-big">{st.daysTo}<span>ימים לטיסה</span></p>}
            {st.phase === 'during' && <p className="h2-big">{st.dayN}<span>{st.totalDays ? `ימים מתוך ${st.totalDays}` : 'ימים בדרך'}</span></p>}
            {st.phase === 'after' && <p className="h2-big h2-small">הטיול הסתיים. תודה שהייתם שם.</p>}
            {plan && st.phase !== 'after' && (
              <button type="button" className="h2-prog" onClick={() => go('trip', 'bookings')}>
                <span className="h2-bar"><i style={{ transform: `scaleX(${Math.max(3, r.pct) / 100})` }} /></span>
                <span className="h2-meta"><span>מוכנים {r.pct}%</span><span>{nextLabel}</span></span>
              </button>
            )}
          </div>
        </div>
        <a className="h2-credit" href={cover.page} target="_blank" rel="noreferrer">צילום: {cover.author} · {cover.license}</a>
      </div>

      {showPath && (
        <>
          <div className="h2-sec" style={at()}><h2>הדרך שלך</h2>{nowIdx >= 0 ? <small>שלב {nowIdx + 1} מתוך 4</small> : <small>הכל מוכן</small>}</div>
          <ol className="h2-card h2-steps" style={at()}>
            {steps.map((x, k) => {
              const cls = x.done ? 'done' : k === nowIdx ? 'now' : 'later';
              return (
                <li key={x.title} className={`h2-step ${cls}`}>
                  <button type="button" onClick={x.act} aria-current={k === nowIdx ? 'step' : undefined}>
                    <span className="h2-n" aria-hidden="true">{x.done ? <Line name="check" size={18} /> : k + 1}</span>
                    <span className="h2-st"><b>{x.title}</b><small>{x.done ? `${x.sub} · הושלם` : x.sub}</small></span>
                    {k === nowIdx && <span className="h2-go">קדימה</span>}
                  </button>
                </li>
              );
            })}
          </ol>
        </>
      )}

      {invite && (
        <button type="button" className="h2-card h2-row h2-invite" style={at()} onClick={() => go('persona')}>
          <span className="h2-ib t"><Line name="heart" /></span>
          <span className="h2-st"><b>{invite.title}</b><small>{invite.sub}</small></span>
          <Line name="chev" size={18} />
        </button>
      )}

      {st.phase === 'during' && next && (
        <button type="button" className="h2-card h2-row" style={at()} onClick={() => onOpen(next.id)}>
          <span className="h2-ib"><Line name="compass" /></span>
          <span className="h2-st"><small>הבא במסלול</small><b>{next.he}</b></span>
          <Line name="chev" size={18} />
        </button>
      )}

      {here && (
        <div className="h2-card h2-wx" style={at()}>
          <b>מזג האוויר ב{here.he}</b>
          {wx ? <ul className="wx">{wx.map((d) => <li key={d.date}><span>{heDay(d.date)}</span><span className="wx-ic">{wxEmoji(d.code)}</span><b>{d.tmax}°</b><small>{d.tmin}°</small><small>💧{d.rainProb}%</small></li>)}</ul>
            : <p className="fine">טוען תחזית…</p>}
          <p className="fine">תחזית חיה מ־Open-Meteo. גשם לא אומר שהטיסה או המעבר יבוטלו.</p>
        </div>
      )}

      <div className="h2-sec" style={at()}><h2>היום</h2></div>
      <div className="h2-two" style={at()}>
        <button type="button" id="home-tod" className="h2-card h2-mini" onClick={() => window.dispatchEvent(new Event('masa-tod'))}>
          <span className="h2-ib t"><Line name="dice" /></span><span className="h2-st"><b>אמת או חובה</b><small>האתגר של היום</small></span>
        </button>
        <button type="button" id="home-remind" className="h2-card h2-mini" onClick={() => go('remind')}>
          <span className="h2-ib"><Line name="bell" /></span><span className="h2-st"><b>תזכורות</b><small>{nextRem ? `${KINDS[nextRem.r.kind].emoji} ${nextRem.occ.key.slice(5, 10).split('-').reverse().join('.')}` : 'ימי הולדת, פרחים ועוד'}</small></span>
        </button>
      </div>

      <button ref={toolsBtn} type="button" className="h2-card h2-row h2-more" style={at()} onClick={() => setTools(true)} aria-haspopup="dialog">
        <span className="h2-stack" aria-hidden="true"><span><Line name="bag" size={17} /></span><span><Line name="sos" size={17} /></span><span><Line name="wallet" size={17} /></span></span>
        <span className="h2-st"><b>כל הכלים</b><small>ציוד, חירום, הוצאות ועוד {groups.reduce((a, [, t]) => a + t.length, 0) - 3}</small></span>
        <Line name="chev" size={18} />
      </button>

      {others.length > 0 && (
        <div className="h2-card h2-where" style={at()}>
          <b>איפה כולם</b>
          <ul className="where">{others.map((m) => (
            <li key={m.uid}><b>{m.name}</b>
              <small>{cloud.myLoc ? `${Math.round(km(cloud.myLoc, m.loc!))} ק"מ ממך · ` : ''}{ago(m.loc!.at)}</small>
              <a href={`https://www.google.com/maps/search/?api=1&query=${m.loc!.lat},${m.loc!.lng}`} target="_blank" rel="noreferrer">במפה ↗</a></li>
          ))}</ul>
        </div>
      )}

      {tools && <ToolsSheet groups={groups} onClose={() => { setTools(false); toolsBtn.current?.focus(); }} />}
    </section>
  );
}
