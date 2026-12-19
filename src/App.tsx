import { PondHero } from './ui/PondHero';
import { useEffect, useRef, useState } from 'react';
import type { Plan } from './types';
import { useAppState } from './store';
import { Discover } from './ui/Discover';
import { DetailSheet } from './ui/DetailSheet';
import { RoutePlanner } from './ui/RoutePlanner';
import { Picks } from './ui/Picks';
import { ProfileForm } from './ui/Profile';
import { Clips } from './ui/Clips';
import { Chat } from './ui/Chat';
import { Duo, type DuoName } from './ui/DuoIcons';
import { CinemaHero, HeroArt, Logo, NatureHero } from './ui/Art';
import { useSkin, SKINS, SKIN_HE, SKIN_ICON } from './ui/skin';
import { installFx } from './ui/fx';
import { DEST } from './data';
import { Explore } from './ui/Explore';
import { Nearby } from './ui/Nearby';
import { Recs, type RecsTab } from './ui/Recs';
import { Reminders, DueBanner } from './ui/Reminders';
import { TruthOrDare } from './ui/TruthOrDare';
import { Gear } from './ui/Gear';
import { Journal } from './ui/Journal';
import { MyPlaces } from './ui/MyPlaces';
import { Sos } from './ui/Sos';
import { Tools } from './ui/Tools';
import { Home } from './ui/Home';
import { PersonaQuiz } from './ui/Persona';
import { TripLog, type TripTab } from './ui/Trip';
import { useCloud } from './ui/Cloud';
import { BloomHero, Daisy, Tulip, Wobbly } from './ui/Bloom';
import { leadImage } from './services/media';

type Tab = 'home' | 'mine' | 'journal' | 'gear' | 'sos' | 'remind' | 'recs' | 'near' | 'explore' | 'discover' | 'picks' | 'route' | 'trip' | 'clips' | 'tools' | 'profile' | 'persona';
const TABS: [Tab, string, string, DuoName][] = [
  ['home', 'היום שלי', 'בית', 'sun'],
  ['explore', 'מדינות ומקומות', 'מדינות', 'compass'],
  ['route', 'המסלול', 'מסלול', 'route'],
  ['picks', 'הבחירות והמפה', 'מפה', 'map'],
  ['trip', 'המסע שלי', 'המסע שלי', 'calendar'],
  ['remind', 'תזכורות', 'תזכורות', 'calendar'],
  ['mine', 'המקומות שלי', 'שמורים', 'map'],
  ['journal', 'יומן מסע', 'יומן', 'clips'],
  ['gear', 'ציוד ותיקים', 'ציוד', 'backpack'],
  ['sos', 'כרטיס חירום', 'חירום', 'people'],
  ['recs', 'המלצות ואירועים', 'המלצות', 'compass'],
  ['near', 'מה יש סביבי', 'סביבי', 'map'],
  ['clips', 'סרטוני השראה', 'סרטונים', 'clips'],
  ['tools', 'כלים לטיול', 'כלים', 'wallet'],
  ['profile', 'הטיול שלי', 'הטיול', 'backpack'],
  ['persona', 'להכיר אתכם', 'שאלון', 'people'],
];
/** Opening screen shared by every skin (the older per-skin heroes are kept below). */
const POND_OPENING = true;
const BOTTOM: Tab[] = ['home', 'explore', 'route', 'picks', 'trip'];
const FEATURES = [
  { icon: 'compass', title: 'גילוי בהחלקה', text: 'כרטיס לכל מדינה, עיר, אי, טרק ואטרקציה. ימינה = אהבתי, שמאלה = לא, למעלה = אולי.' },
  { icon: 'trek', title: 'טרקים ואטרקציות', text: 'תמונות אמיתיות, סרטונים, יתרונות וחסרונות, עונה, עלויות וכמה ימים באמת צריך.' },
  { icon: 'map', title: 'מפה חיה', text: 'כל הבחירות על מפה אמיתית. ה"אולי" בכתום, עם הזמן והעלות להוסיף אותם.' },
  { icon: 'route', title: 'מסלול חכם', text: 'מנוע שבונה 3+ חלופות לפי עונה, תקציב ותחבורה — ומסביר כל החלטה.' },
  { icon: 'clips', title: 'סרטוני השראה', text: 'מדביקים קישור מאינסטגרם, והסרטון מסומן על המפה במקום שלו.' },
  { icon: 'people', title: 'ביחד עם החבר', text: 'ביקורות ותמונות משלכם, ושיתוף הבחירות בין שני הטלפונים.' },
  { icon: 'bot', title: 'עוזר AI', text: 'שואלים כל שאלה על הטיול, והעוזר עונה לפי הנתונים והמסלול שלכם.' },
] as const;
const SUB: Record<Tab, string> = {
  home: 'מה קורה בטיול עכשיו, ומה הדבר הבא',
  mine: 'המקומות ששמרת מאינסטגרם ומכל מקום: על המפה, לפי אזור ולפי המסלול',
  journal: 'מה קרה כל יום, עם תמונות, מצב רוח ואנשים, וספר תמונות להדפסה',
  gear: 'מה לוקחים, באיזה תיק, מה לקנות, ובדיקה לפני שעוזבים',
  sos: 'מספרי חירום לפי מדינה, ביטוח, אנשי קשר ומידע רפואי: נשמר רק בטלפון',
  remind: 'ימי הולדת, פרחים, שיחות הביתה, כביסה ועוד: בזמן המקומי, גם ביומן של הטלפון',
  recs: 'מה שווה לעשות לאורך המסלול, ממה להיזהר, ומה קורה בתאריכים שלכם',
  near: 'אוכל, כספומטים, מכבסות, בתי מרקחת ועוד סביבכם: נתונים אמיתיים מ־OpenStreetMap',
  trip: 'הזמנות, לו"ז, הוצאות ומסמכים: משותף לכל הקבוצה',
  explore: 'בוחרים מדינה, מסמנים מקומות, ומקבלים מסלול זורם',
  discover: 'החליקו ימינה למה שמדליק, שמאלה למה שלא',
  picks: 'כל מה שבחרתם — על המפה',
  route: 'המנוע בונה ומשווה את המסלולים בשבילכם',
  clips: 'סרטונים מהרשת, מסומנים על המפה',
  tools: 'אפליקציות, קישורים ודברים שכדאי להכין',
  profile: 'תאריכים, תקציב, סגנון — ושיתוף עם החבר',
  persona: 'כמה שאלות קצרות כדי שההמלצות יתאימו לכם',
};

export function App() {
  const store = useAppState();
  const cloud = useCloud(store);
  const [skin, setSkin] = useSkin();
  const [heroPhoto, setHeroPhoto] = useState<string | null>(null);
  const { s } = store;
  const fromHash = (): [Tab, string | null] => {
    const [t, c] = location.hash.slice(1).split('/');
    return [(['home', 'mine', 'journal', 'gear', 'sos', 'remind', 'recs', 'near', 'explore', 'discover', 'picks', 'route', 'trip', 'clips', 'tools', 'profile', 'persona'].includes(t) ? t : 'home') as Tab, c && DEST[c] ? c : null];
  };
  const [tab, setTab] = useState<Tab>(() => (new URLSearchParams(location.search).get('join') ? 'profile' : fromHash()[0]));
  const [country, setCountry] = useState<string | null>(() => fromHash()[1]);
  const [detail, setDetail] = useState<string | null>(null);
  const [tripSub, setTripSub] = useState<TripTab>('bookings');
  const [recsSub, setRecsSub] = useState<RecsTab>('recs');
  const [tod, setTod] = useState(false);
  useEffect(() => { const h = () => setTod(true); window.addEventListener('masa-tod', h); return () => window.removeEventListener('masa-tod', h); }, []);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [busy, setBusy] = useState(false);
  const worker = useRef<Worker | null>(null);
  const seq = useRef(0);

  useEffect(() => {
    const w = new Worker(new URL('./engine/worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (e: MessageEvent<{ seq: number; plans: Plan[] }>) => {
      if (e.data.seq === seq.current) { setPlans(e.data.plans); setBusy(false); }
    };
    worker.current = w;
    return () => w.terminate();
  }, []);

  // Recalculate whenever anything that affects the route changes (debounced, off the main thread).
  const key = JSON.stringify([s.profile, s.choices, s.activities, s.locks, s.legLocks]);
  useEffect(() => {
    setBusy(true);
    const t = setTimeout(() => { seq.current++; worker.current?.postMessage({ seq: seq.current, state: s }); }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // pushState (not replaceState) so the phone/browser back button walks back through tabs and countries
  useEffect(() => { const h = '#' + tab + (tab === 'explore' && country ? '/' + country : ''); if (location.hash !== h) history.pushState(null, '', h); }, [tab, country]);
  useEffect(() => { window.scrollTo(0, 0); }, [tab, country, s.profile.onboarded]);
  useEffect(() => installFx(), []);
  // Back button: popstate fires on every browser, hashchange not always (iOS). An open destination sheet takes one history entry,
  // so "back" closes the sheet first instead of leaving the page.
  const detailRef = useRef<string | null>(null);
  detailRef.current = detail;
  useEffect(() => {
    const h = () => {
      if (detailRef.current) { setDetail(null); return; }
      const [t, c] = fromHash(); setTab(t); setCountry(c);
    };
    // Screens without a `go` prop (e.g. the profile form) ask to switch tab with this event.
    const g = (e: Event) => { const t = (e as CustomEvent<string>).detail; if (TABS.some(([k]) => k === t)) { setDetail(null); setTab(t as Tab); } };
    window.addEventListener('popstate', h);
    window.addEventListener('masa-go', g);
    return () => { window.removeEventListener('popstate', h); window.removeEventListener('masa-go', g); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const sheetPushed = useRef(false);
  useEffect(() => {
    if (detail && !sheetPushed.current) { history.pushState({ sheet: 1 }, '', location.href); sheetPushed.current = true; }
    if (!detail) sheetPushed.current = false;
  }, [detail]);
  const closeDetail = () => { if (sheetPushed.current && history.state?.sheet) history.back(); else setDetail(null); };

  useEffect(() => {
    if (s.profile.onboarded || skin !== 'cinema') return;
    let on = true; leadImage(DEST['torres-del-paine']).then((m) => on && m && setHeroPhoto(m.url)); return () => { on = false; };
  }, [s.profile.onboarded, skin]);

  const plan = plans[Math.min(s.selectedPlan, plans.length - 1)] ?? null;

  if (!s.profile.onboarded) {
    return (
      <div className="app onboarding">
        {POND_OPENING ? (
          <PondHero onStart={() => document.getElementById('start')?.scrollIntoView({ behavior: 'smooth' })} onLogin={cloud.signInSave}
            status={cloud.err || cloud.note || (cloud.user ? 'בודק אם יש נתונים שמורים בחשבון…' : '')} />
        ) : skin === 'bloom' ? (
          <BloomHero onStart={() => document.getElementById('start')?.scrollIntoView({ behavior: 'smooth' })} />
        ) : skin === 'nature' ? (
          <NatureHero features={[...FEATURES]} iconFor={(n) => <Duo name={n as DuoName} size={34} />} onStart={() => document.getElementById('start')?.scrollIntoView({ behavior: 'smooth' })} />
        ) : skin === 'cinema' ? (
          <CinemaHero photo={heroPhoto}>
            <Logo />
            <h1>גלו את פלאי<br />הטיול הגדול</h1>
            <p className="spaced">South America · Asia</p>
            <p>מחליקים על יעדים, קוראים מה באמת מחכה שם, ומנוע חכם בונה לכם את המסלול — מאפס.</p>
            <a className="ghost-btn" href="#start" onClick={(e) => { e.preventDefault(); document.getElementById('start')?.scrollIntoView({ behavior: 'smooth' }); }}>מתחילים</a>
          </CinemaHero>
        ) : (
          <header className="hero">
            <div className="hero-text">
              <Logo />
              <h1>הטיול הגדול שלכם,<br /><span className="grad-text">מתחיל בהחלקה.</span></h1>
              <p>מגלים יעדים כמו בטינדר, קוראים מה באמת מחכה שם, ומנוע חכם בונה לכם את המסלול הטוב ביותר — מאפס.</p>
            </div>
            <HeroArt />
          </header>
        )}
        <main className="wrap" id="start"><ProfileForm store={store} cloud={cloud} onDone={() => setTab('explore')} /></main>
      </div>
    );
  }

  const hello = s.me?.name ? `היי ${s.me.name}` : 'היי';
  const cur = TABS.find((t) => t[0] === tab) ?? (['discover', 'החלקה על כל היעדים', 'החלקה', 'compass'] as [Tab, string, string, DuoName]);
  return (
    <div className="app">
      <header className="topbar">
        {skin === 'bloom' ? <span className="bloom-logo" aria-label="מסע"><Daisy size={30} /><Wobbly text="מסע" /></span> : <Logo small />}
        <nav className="tabs" role="tablist">
          {TABS.map(([k, t, , ic]) => (
            <button key={k} role="tab" aria-selected={tab === k || (k === 'explore' && tab === 'discover')} className={tab === k || (k === 'explore' && tab === 'discover') ? 'on' : ''} onClick={() => { setTab(k); if (k === 'explore') setCountry(null); }}>
              <Duo name={ic} size={22} />{t}{k === 'route' && plan?.stops.length ? <span className="count">{plan.stops.length}</span> : null}
            </button>
          ))}
        </nav>
        <button className="skin-btn" onClick={() => setTab('profile')} aria-label="הגדרות הטיול ושותפים" title="הגדרות הטיול ושותפים">👤</button>
        {(() => { const next = SKINS[(SKINS.indexOf(skin) + 1) % SKINS.length]; return (
          <button className="skin-btn" onClick={() => setSkin(next)} aria-label={`מעבר לעיצוב ${SKIN_HE[next]}`} title={`מעבר לעיצוב ${SKIN_HE[next]}`}>
            {SKIN_ICON[skin]}
          </button>); })()}
      </header>
      {!(tab === 'explore' && country) && tab !== 'home' && tab !== 'persona' && <div className={`greet wrap g-${tab}`}>
        <div>
          <p className="hello">{hello} 👋 <span className="sec-n">{String(TABS.indexOf(cur) + 1).padStart(2, '0')}<small>/0{TABS.length}</small></span></p>
          {skin === 'bloom' ? <h2><Wobbly text={cur[1]} /></h2> : <h2><Duo name={cur[3]} size={30} /> {cur[1]}</h2>}
          <p className="muted">{SUB[tab]}</p>
        </div>
        {plan && plan.stops.length > 0 && (
          <button className="mini-stat" onClick={() => setTab('route')}>
            <Duo name="calendar" size={28} />
            <span><b>{plan.stops.length} עצירות</b><small>{plan.totalDays} ימים · ${Math.round(plan.cost.total).toLocaleString('en-US')}</small></span>
          </button>
        )}
      </div>}
      {skin === 'bloom' && <div className="garden" aria-hidden><Tulip size={70} className="g1" /><Daisy size={44} className="g2" /><Tulip size={52} className="g3" color="var(--fl-d)" /><Daisy size={30} className="g4" petal="var(--fl-c)" /></div>}
      <DueBanner store={store} plan={plan} onTod={() => setTod(true)} />
      {cloud.offer && (
        <div className="wrap cloud-offer" role="alertdialog" aria-label="נתונים שמורים בחשבון">
          <p><b>יש בחשבון שלך נתונים שמורים מ־{new Date(cloud.offer.at).toLocaleString('he-IL', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })}</b><br />והם שונים ממה שיש בטלפון הזה. מה להשאיר?</p>
          <div><button type="button" className="pq-main" onClick={cloud.acceptOffer}>לטעון מהחשבון</button>
            <button type="button" className="pq-link" onClick={cloud.keepLocal}>להשאיר את מה שבטלפון</button></div>
        </div>
      )}
      {tod && <TruthOrDare store={store} plan={plan} onClose={() => setTod(false)} />}
      <main className="wrap main">
        {(tab === 'explore' || tab === 'discover') && !country && (
          <div className="seg top-seg" role="tablist" aria-label="איך לגלות">
            <button role="tab" aria-selected={tab === 'explore'} className={tab === 'explore' ? 'on' : ''} onClick={() => setTab('explore')}>לפי מדינה</button>
            <button role="tab" aria-selected={tab === 'discover'} className={tab === 'discover' ? 'on' : ''} onClick={() => setTab('discover')}>החלקה על הכל</button>
          </div>
        )}
        {tab === 'explore' && <Explore store={store} plan={plan} country={country} setCountry={setCountry} onOpen={setDetail} goRoute={() => setTab('route')} />}
        {tab === 'discover' && <Discover store={store} plan={plan} onOpen={setDetail} />}
        {tab === 'picks' && <Picks store={store} plan={plan} onOpen={setDetail} />}
        {tab === 'route' && <RoutePlanner store={store} plans={plans} busy={busy} onOpen={setDetail} />}
        {tab === 'clips' && <Clips store={store} plan={plan} onOpen={setDetail} />}
        {tab === 'home' && <Home store={store} plan={plan} cloud={cloud} onOpen={setDetail} go={(t, sub) => { if (sub === 'recs' || sub === 'events') setRecsSub(sub); else if (sub) setTripSub(sub); setTab(t); if (t === 'explore') setCountry(null); }} />}
        {tab === 'trip' && <TripLog store={store} plan={plan} people={cloud.members.filter((m) => m.uid !== cloud.user?.uid).map((m) => m.name)} sub={tripSub} setSub={setTripSub} />}
        {tab === 'remind' && <Reminders store={store} plan={plan} />}
        {tab === 'mine' && <MyPlaces store={store} plan={plan} onOpen={setDetail} />}
        {tab === 'journal' && <Journal store={store} plan={plan} />}
        {tab === 'gear' && <Gear store={store} plan={plan} />}
        {tab === 'sos' && <Sos store={store} plan={plan} goNear={() => { localStorage.setItem('trip-planner-near-cats', JSON.stringify(['medical', 'pharmacy'])); setTab('near'); }} />}
        {tab === 'recs' && <Recs store={store} plan={plan} onOpen={setDetail} sub={recsSub} setSub={setRecsSub} />}
        {tab === 'near' && <Nearby store={store} plan={plan} cloud={cloud} />}
        {tab === 'tools' && <Tools />}
        {tab === 'persona' && <PersonaQuiz store={store} onExit={() => { setTab(store.s.persona?.done ? 'explore' : 'home'); setCountry(null); }} />}
        {tab === 'profile' && <ProfileForm store={store} cloud={cloud} />}
      </main>
      <nav className="bottom-nav" aria-label="ניווט">
        {TABS.filter(([k]) => BOTTOM.includes(k)).map(([k, , short, ic]) => (
          <button key={k} className={tab === k || (k === 'explore' && tab === 'discover') ? 'on' : ''} aria-current={tab === k ? 'page' : undefined} onClick={() => { setTab(k); if (k === 'explore') setCountry(null); }}>
            <Duo name={ic} size={26} /><span>{short}</span>
            {k === 'route' && plan?.stops.length ? <i className="dot-count">{plan.stops.length}</i> : null}
          </button>
        ))}
      </nav>
      <Chat store={store} plans={plans} onOpen={setDetail} />
      {detail && <DetailSheet id={detail} store={store} onClose={closeDetail} onOpen={setDetail} />}
    </div>
  );
}
