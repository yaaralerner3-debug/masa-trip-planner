import { useEffect, useMemo, useRef, useState } from 'react';
import type { Choice, Destination, Kind, Plan, Region } from '../types';
import type { Store } from '../store';
import { ALL, DEST, KIND_HE, REGION_HE, personDayCost, DEFAULT_REGIONS } from '../data';
import { rankDeck, seasonFitInWindow, windowMonths } from '../engine/discover';
import { articleImages, experienceImages, leadImage, type Media } from '../services/media';
import { useClimate, feel } from '../services/weather';
import { reviewLinks } from '../services/sources';
import { arrivalFor, CountryFlow, TransitFact } from './Flow';
import { selectedActs, stayDays } from '../engine/optimizer';
import { money, monthName, monthsList, parseDate } from '../engine/geo';
import { friendsChoices } from '../services/share';
import { reviewsFor, avgRating } from './OurReviews';
import { IconHeart, IconQuestion, IconStar, IconUndo, IconX, IconInfo } from './Icons';
import { Duo, type DuoName } from './DuoIcons';
import { Hills } from './Art';

const CHOICE_HE: Record<Choice, string> = { like: 'בחרת', nope: 'דחית', maybe: 'בהתלבטות', must: 'יעד חובה' };

export function Discover({ store, plan, onOpen, country }: { store: Store; plan: Plan | null; onOpen: (id: string) => void; country?: string }) {
  const { s, choose, undo } = store;
  const [region, setRegion] = useState<Region | 'all'>('all');
  const [kind, setKind] = useState<Kind | 'all'>('all');
  const [showRated, setShowRated] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [q, setQ] = useState('');

  const deck = useMemo(() => {
    const pool = ALL.filter((d) => (country ? d.country === country && d.kind !== 'country' : region === 'all' ? (s.profile.regions ?? DEFAULT_REGIONS).includes(d.region) : d.region === region) && (kind === 'all' || d.kind === kind)
      && (showRated || !s.choices[d.id]));
    return rankDeck(s, pool);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [region, kind, showRated, s.choices, s.profile, country]);

  const top = deck[0];
  const act = (c: Choice) => {
    if (!top) return;
    choose(top.id, c);
    setToast(`${top.he}: ${CHOICE_HE[c]}`);
  };
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 1600); return () => clearTimeout(t); }, [toast]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest('input,select,textarea,.sheet')) return;
      if (e.key === 'ArrowRight') act('like');
      else if (e.key === 'ArrowLeft') act('nope');
      else if (e.key === 'ArrowUp') { e.preventDefault(); act('maybe'); }
      else if (e.key.toLowerCase() === 'm') act('must');
      else if (e.key.toLowerCase() === 'z' || e.key === 'Backspace') undo();
      else if (e.key === 'Enter' && top) onOpen(top.id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const counts = useMemo(() => {
    const c = { like: 0, must: 0, maybe: 0, nope: 0 };
    for (const v of Object.values(s.choices)) c[v]++;
    return c;
  }, [s.choices]);
  const lastEv = s.history[s.history.length - 1];

  return (
    <div className={`discover${country ? ' in-country' : ''}`}>
      {!country && <div className="filters">
        <input id="f-search" list="all-dests" value={q} placeholder="חיפוש יעד (למשל: פאי, Cusco)" aria-label="חיפוש יעד"
          onChange={(e) => {
            const v = e.target.value; setQ(v);
            const hit = ALL.find((d) => `${d.he} · ${d.en}` === v || d.he === v || d.en.toLowerCase() === v.trim().toLowerCase());
            if (hit) { onOpen(hit.id); setQ(''); }
          }} />
        <datalist id="all-dests">{ALL.map((d) => <option key={d.id} value={`${d.he} · ${d.en}`} />)}</datalist>
        <select id="f-region" value={region} onChange={(e) => setRegion(e.target.value as Region | 'all')} aria-label="אזור">
          <option value="all">כל האזורים</option>
          {(Object.keys(REGION_HE) as Region[]).map((r) => <option key={r} value={r}>{REGION_HE[r]}</option>)}
        </select>
        <label className="check"><input id="f-rated" type="checkbox" checked={showRated} onChange={(e) => setShowRated(e.target.checked)} /> הצג גם מה שכבר דורג</label>
      </div>}
      {!country && <div className="cats" role="radiogroup" aria-label="סוג יעד">
        {([['all', 'הכל', 'compass'], ...(Object.keys(KIND_HE) as Kind[]).map((k) => [k, KIND_HE[k], k])] as [Kind | 'all', string, DuoName][]).map(([k, label, ic]) => (
          <button key={k} role="radio" aria-checked={kind === k} className={`cat${kind === k ? ' on' : ''}`} onClick={() => setKind(k)}>
            <span className="cat-ic"><Duo name={ic} size={26} /></span><span>{label}</span>
          </button>
        ))}
      </div>}

      <div className="deck-wrap">
        <div className="deck">
          {deck.slice(0, 3).reverse().map((d, i, arr) => (
            <SwipeCard key={d.id} d={d} store={store} plan={plan} isTop={i === arr.length - 1} depth={arr.length - 1 - i} onChoose={act} onOpen={() => onOpen(d.id)} />
          ))}
          {!top && (
            <div className="empty-deck">
              <h3>עברת על כל היעדים בסינון הזה</h3>
              <p>אפשר להרחיב את הסינון, לחזור לבחירות ולשנות אותן, או לעבור ללשונית "המסלול" ולראות מה המנוע בנה.</p>
            </div>
          )}
        </div>

        <div className="actions" role="group" aria-label="פעולות על הכרטיס">
          <button className="act undo" onClick={undo} disabled={!lastEv} title="ביטול הבחירה האחרונה (Z)"><IconUndo /><span>ביטול</span></button>
          <button className="act nope" onClick={() => act('nope')} disabled={!top} title="דחייה (חץ שמאלה)"><IconX /><span>לא</span></button>
          <button className="act maybe" onClick={() => act('maybe')} disabled={!top} title="התלבטות (חץ למעלה)"><IconQuestion /><span>אולי</span></button>
          <button className="act like" onClick={() => act('like')} disabled={!top} title="בחירה (חץ ימינה)"><IconHeart /><span>כן</span></button>
          <button className="act must" onClick={() => act('must')} disabled={!top} title="יעד חובה (M)"><IconStar /><span>חובה</span></button>
        </div>
        <p className="hint">החליקו ימינה לבחירה, שמאלה לדחייה, למעלה להתלבטות · מקלדת: ← → ↑ · M חובה · Z ביטול</p>
        <div className="tally">
          <span className="t-like">{counts.like} נבחרו</span><span className="t-must">{counts.must} חובה</span>
          <span className="t-maybe">{counts.maybe} בהתלבטות</span><span className="t-nope">{counts.nope} נדחו</span>
          <span>{deck.length} נותרו בסינון</span>
        </div>
        {top && !country && <CountryFlow country={top.kind === 'country' ? top.id : top.country} plan={plan} onOpen={onOpen} compact />}
        {toast && <div className="toast" role="status">{toast}</div>}
      </div>
    </div>
  );
}

const igTag = (d: Destination) => d.en.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]/g, '').toLowerCase();

function SwipeCard({ d, store, plan, isTop, depth, onChoose, onOpen }: {
  d: Destination; store: Store; plan: Plan | null; isTop: boolean; depth: number; onChoose: (c: Choice) => void; onOpen: () => void;
}) {
  const { s } = store;
  const [img, setImg] = useState<Media | null>(null);
  const [drag, setDrag] = useState({ x: 0, y: 0, active: false });
  const [leaving, setLeaving] = useState<Choice | null>(null);
  const startRef = useRef<{ x: number; y: number } | null>(null);
  const [photos, setPhotos] = useState<Media[]>([]);
  const [pi, setPi] = useState(0);
  useEffect(() => { let on = true; leadImage(d).then((m) => on && setImg(m)); return () => { on = false; }; }, [d]);
  // More real photos (article + traveler-style Commons shots) only for the card on top.
  useEffect(() => {
    if (!isTop) return;
    let on = true;
    Promise.all([articleImages(d), experienceImages(d)]).then(([a, b]) => {
      if (!on) return;
      const seen = new Set<string>(); const out: Media[] = [];
      for (const m of [...a.slice(0, 4), ...b.slice(0, 4), ...a.slice(4)]) if (m.kind === 'image' && !seen.has(m.url)) { seen.add(m.url); out.push(m); }
      setPhotos(out.slice(0, 8));
    });
    return () => { on = false; };
  }, [d, isTop]);
  const gallery = img ? [img, ...photos.filter((p) => p.url !== img.url)] : photos;
  const shown = gallery[Math.min(pi, gallery.length - 1)];
  const climate = useClimate(d, isTop);
  const arrival = isTop ? arrivalFor(d, s, plan) : null;
  const stop = plan?.stops.find((st) => st.id === d.id);
  const wm = windowMonths(s);
  const month = stop ? parseDate(stop.arrive).getMonth() + 1 : (wm.find((m) => d.best.includes(m)) ?? wm.find((m) => d.ok.includes(m)) ?? wm[0]);
  const mc = climate?.months[month - 1];
  const clips = s.clips.filter((c) => c.destId === d.id || (d.kind === 'country' && c.destId && DEST[c.destId]?.country === d.id)).length;
  const links = reviewLinks(d);

  const country = DEST[d.country];
  const season = seasonFitInWindow(d, s);
  const stay = d.kind === 'country' ? null : stayDays(d, selectedActs(d, s), s.profile);
  const T = 110;

  const onDown = (e: React.PointerEvent) => {
    if (!isTop || (e.target as HTMLElement).closest('button')) return;
    startRef.current = { x: e.clientX, y: e.clientY };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDrag({ x: 0, y: 0, active: true });
  };
  const onMove = (e: React.PointerEvent) => {
    if (!startRef.current) return;
    setDrag({ x: e.clientX - startRef.current.x, y: e.clientY - startRef.current.y, active: true });
  };
  const onUp = (e: React.PointerEvent) => {
    if (!startRef.current) return;
    startRef.current = null;
    const { x, y } = drag;
    let c: Choice | null = null;
    if (y < -T && Math.abs(y) > Math.abs(x)) c = 'maybe';
    else if (x > T) c = 'like';
    else if (x < -T) c = 'nope';
    if (c) { setLeaving(c); setTimeout(() => onChoose(c!), 180); }
    else if (Math.abs(x) < 6 && Math.abs(y) < 6) {
      const box = (e.currentTarget as HTMLElement).querySelector('.card-img')?.getBoundingClientRect();
      if (box && gallery.length > 1 && e.clientY < box.bottom - 70 && e.clientY > box.top) {
        const rel = (e.clientX - box.left) / box.width;
        if (rel > .62) setPi((i) => (i + 1) % gallery.length);
        else if (rel < .38) setPi((i) => (i - 1 + gallery.length) % gallery.length);
        else onOpen();
      } else onOpen();
    }
    setDrag({ x: 0, y: 0, active: false });
  };

  const fly = leaving === 'like' ? 'translate(140%, 0) rotate(20deg)' : leaving === 'nope' ? 'translate(-140%, 0) rotate(-20deg)'
    : leaving === 'maybe' ? 'translate(0, -140%)' : null;
  const style: React.CSSProperties = isTop
    ? { transform: fly ?? `translate(${drag.x}px, ${drag.y}px) rotate(${drag.x / 18}deg)`, transition: drag.active ? 'none' : 'transform .2s ease' }
    : { transform: `translateY(${depth * 14}px) scale(${1 - depth * 0.05})`, opacity: 1 - depth * 0.25 };
  const op = (v: number) => Math.max(0, Math.min(1, v / T));

  return (
    <article className={`card ${isTop ? 'top' : ''}`} style={style} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} aria-label={d.he}>
      <div className="card-img">
        {gallery.length > 1 && <div className="ph-bars">{gallery.map((_, i) => <i key={i} className={i === pi ? 'on' : ''} />)}</div>}
        {shown && <span className="ph-credit">{shown.author}{shown.license ? ` · ${shown.license}` : ''}</span>}
        {shown ? <img key={shown.url} src={shown.thumb} alt={d.he} draggable={false} /> : <div className="img-ph"><Hills seed={d.lat + d.lng} /><span>{d.en}</span></div>}
        {isTop && <>
          <span className="stamp like" style={{ opacity: op(drag.x) }}>כן!</span>
          <span className="stamp nope" style={{ opacity: op(-drag.x) }}>לא</span>
          <span className="stamp maybe" style={{ opacity: op(-drag.y) }}>אולי</span>
        </>}
        <div className="card-head">
          <span className={`kind k-${d.kind}`}><Duo name={d.kind} size={18} />{KIND_HE[d.kind]}</span>
          <h2>{d.he}</h2>
          <p><span className="en">{d.en}</span>{d.kind !== 'country' && country ? <span className="ctry"> · {country.he}</span> : null}</p>
        </div>
        {s.choices[d.id] && <span className={`rated r-${s.choices[d.id]}`}>{CHOICE_HE[s.choices[d.id]]}</span>}
      </div>
      <div className="card-body">
        <p className="blurb">{d.blurb}</p>
        {(() => {
          const fc = friendsChoices(s, d.id); const rs = reviewsFor(s, d.id);
          return (fc.length > 0 || rs.length > 0) && (
            <p className="who-chose">
              {fc.map((f) => <span key={f.name} className={`chip c-${f.choice}`}>{f.name}: {{ like: 'כן', must: 'חובה', maybe: 'אולי', nope: 'לא' }[f.choice]}</span>)}
              {rs.length > 0 && <span className="chip">★ {avgRating(rs).toFixed(1)} · {rs.length} ביקורות שלנו</span>}
            </p>
          );
        })()}
        <dl className="facts">
          {arrival && <TransitFact a={arrival} />}
          {mc && <div className="weather"><Duo name="sun" size={26} /><dt>מזג אוויר ב{monthName(month)}{stop ? ' (לפי המסלול)' : ''}</dt><dd>{mc.tmax}°/{mc.tmin}° · {mc.rainDays} ימי גשם<small> · {feel(mc)}</small></dd></div>}
          <div><Duo name="sun" size={26} /><dt>עונה בחלון שלך</dt><dd className={`se se-${season}`}>{season === 'best' ? 'מעולה' : season === 'ok' ? 'סבירה' : 'לא בעונה'}</dd></div>
          <div><Duo name="calendar" size={26} /><dt>עונה מומלצת</dt><dd>{monthsList(d.best)}</dd></div>
          <div><Duo name="wallet" size={26} /><dt>עלות ליום</dt><dd>{money(personDayCost(d, s.profile))}</dd></div>
          {stay && <div><Duo name="backpack" size={26} /><dt>שהייה (מינ׳/אידאלי/מקס׳)</dt><dd>{d.stay.min}/{d.stay.ideal}/{d.stay.max} · לך: {stay.days}</dd></div>}
          {d.kind === 'country' && <div><Duo name="backpack" size={26} /><dt>זמן טיפוסי במדינה</dt><dd>{d.stay.ideal} ימים</dd></div>}
        </dl>
        <div className="pc-mini">
          <ul className="pros">{d.pros.slice(0, 2).map((x) => <li key={x}>{x}</li>)}</ul>
          <ul className="cons">{d.cons.slice(0, 2).map((x) => <li key={x}>{x}</li>)}</ul>
        </div>
        <div className="chips">{d.vibe.slice(0, 4).map((v) => <span key={v} className="chip">{v}</span>)}</div>
        <div className="card-links">
          <a href={`https://www.instagram.com/explore/tags/${igTag(d)}/`} target="_blank" rel="noreferrer" className="ig"><Duo name="clips" size={18} />#{igTag(d)}{clips ? ` · ${clips} שמורים` : ''}</a>
          <a href={links.backpackers[0].url} target="_blank" rel="noreferrer"><Duo name="people" size={18} />תרמילאים ב-Reddit</a>
          <a href={links.backpackers[3].url} target="_blank" rel="noreferrer"><Duo name="village" size={18} />הוסטלים וביקורות</a>
          <a href={links.attractions[0].url} target="_blank" rel="noreferrer sponsored"><Duo name="attraction" size={18} />אטרקציות ב-GetYourGuide (קישור שותף)</a>
        </div>
        <button className="more" onClick={onOpen}><IconInfo /> תמונות, סרטונים, ביקורות ופרטים מלאים</button>
      </div>
    </article>
  );
}
