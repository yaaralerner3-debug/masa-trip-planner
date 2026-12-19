import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { Interest, Plan } from '../types';
import type { Store } from '../store';
import { newId } from '../store';
import { DEST, INTEREST_EMOJI, INTEREST_HE, flagEmoji } from '../data';
import { EVENT_TYPE_HE, type EventType } from '../data/events';
import { EVENT_PHOTOS } from '../data/eventPhotos';
import { REC_KIND_EMOJI, REC_KIND_HE, allRecs, eventsBetween, filterRecs, routeIds, tripWindow, type Rec, type RecKind } from '../engine/recs';
import { directions, fmtKm } from '../services/nearby';
import { km } from '../engine/trip';

export type RecsTab = 'recs' | 'events';
const TAGS: Interest[] = ['food', 'party', 'nature', 'trekking', 'beach', 'diving', 'culture', 'adventure', 'relax', 'spiritual'];
const KINDS: RecKind[] = ['do', 'worth', 'book', 'heads', 'skip'];
const MONTH_HE = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
const dHe = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric' });
const google = (q: string) => `https://www.google.com/search?q=${encodeURIComponent(q)}`;

export function Recs({ store, plan, onOpen, sub, setSub }: { store: Store; plan: Plan | null; onOpen: (id: string) => void; sub: RecsTab; setSub: (t: RecsTab) => void }) {
  return (
    <section className="recs">
      <div className="seg" role="tablist" aria-label="המלצות ואירועים">
        <button role="tab" aria-selected={sub === 'recs'} className={sub === 'recs' ? 'on' : ''} onClick={() => setSub('recs')}>המלצות</button>
        <button role="tab" aria-selected={sub === 'events'} className={sub === 'events' ? 'on' : ''} onClick={() => setSub('events')}>חגים ואירועים</button>
      </div>
      {sub === 'recs' ? <RecList plan={plan} onOpen={onOpen} /> : <Events store={store} plan={plan} onOpen={onOpen} />}
    </section>
  );
}

// ---------------------------------------------------------------- recommendations

function RecList({ plan, onOpen }: { plan: Plan | null; onOpen: (id: string) => void }) {
  const recs = useMemo(() => allRecs(), []);
  const route = useMemo(() => routeIds(plan), [plan]);
  const [scope, setScope] = useState<string>(route.size ? 'route' : 'all');
  const [kinds, setKinds] = useState<RecKind[]>([]);
  const [tags, setTags] = useState<Interest[]>([]);
  const [q, setQ] = useState('');
  const [view, setView] = useState<'list' | 'map'>('list');
  const [me, setMe] = useState<{ lat: number; lng: number } | null>(null);
  const [locMsg, setLocMsg] = useState('');
  const [show, setShow] = useState(40);

  const countries = useMemo(() => {
    const inRoute = new Set([...route].map((id) => DEST[id]?.country));
    const all = [...new Set(recs.map((r) => r.country))].filter((c) => DEST[c]);
    return all.sort((a, b) => Number(inRoute.has(b)) - Number(inRoute.has(a)) || DEST[a].he.localeCompare(DEST[b].he, 'he'));
  }, [recs, route]);

  const list = useMemo(() => {
    const f = filterRecs(recs, { scope, kinds, tags, q }, route);
    if (me) return f.map((r) => ({ r, d: km(me, r) })).sort((a, b) => a.d - b.d);
    return f.map((r) => ({ r, d: null as number | null }));
  }, [recs, scope, kinds, tags, q, route, me]);
  useEffect(() => setShow(40), [scope, kinds, tags, q, me]);

  const near = () => {
    if (me) { setMe(null); return; }
    if (!navigator.geolocation) { setLocMsg('הדפדפן לא תומך במיקום.'); return; }
    setLocMsg('מאתר…');
    navigator.geolocation.getCurrentPosition(
      (p) => { setLocMsg(''); setMe({ lat: p.coords.latitude, lng: p.coords.longitude }); },
      (e) => setLocMsg(e.code === 1 ? 'לא ניתנה הרשאת מיקום.' : 'לא הצלחנו לקבל מיקום.'),
      { timeout: 15000, maximumAge: 300000 },
    );
  };
  const tog = <T,>(v: T[], x: T) => (v.includes(x) ? v.filter((y) => y !== x) : [...v, x]);

  // group by country, keeping order (distance order when "near me" is on)
  const shown = list.slice(0, show);
  const groups: { c: string; items: typeof shown }[] = [];
  if (me) groups.push({ c: '', items: shown });
  else for (const x of shown) { const g = groups.find((y) => y.c === x.r.country); if (g) g.items.push(x); else groups.push({ c: x.r.country, items: [x] }); }

  return (
    <>
      <button type="button" id="recs-near" className={'near-cta' + (me ? ' on' : '')} onClick={near}>
        <span aria-hidden>📍</span><span><b>{me ? 'ממוין לפי מרחק ממך' : 'מה קרוב אליי?'}</b><small>{me ? 'לחיצה מבטלת' : 'לוחצים, ואנחנו מסדרים לפי מרחק'}</small></span>
      </button>
      {locMsg && <p className="fine">{locMsg}</p>}
      <input id="recs-q" className="recs-q" type="search" placeholder="חיפוש מקום, עיר או מילה…" value={q} onChange={(e) => setQ(e.target.value)} />

      <div className="chips scroll-x" role="group" aria-label="איפה">
        {route.size > 0 && <button type="button" className={'chip toggle' + (scope === 'route' ? ' on' : '')} onClick={() => setScope('route')}>🧭 המסלול שלנו</button>}
        <button type="button" className={'chip toggle' + (scope === 'all' ? ' on' : '')} onClick={() => setScope('all')}>הכל</button>
        {countries.map((c) => <button key={c} type="button" className={'chip toggle' + (scope === c ? ' on' : '')} onClick={() => setScope(c)}>{flagEmoji(c)} {DEST[c].he}</button>)}
      </div>
      <div className="chips scroll-x" role="group" aria-label="סוג">
        {KINDS.map((k) => <button key={k} type="button" className={'chip toggle' + (kinds.includes(k) ? ' on' : '')} aria-pressed={kinds.includes(k)} onClick={() => setKinds((v) => tog(v, k))}>{REC_KIND_EMOJI[k]} {REC_KIND_HE[k]}</button>)}
      </div>
      <div className="chips scroll-x" role="group" aria-label="תחום">
        {TAGS.map((t) => <button key={t} type="button" className={'chip toggle' + (tags.includes(t) ? ' on' : '')} aria-pressed={tags.includes(t)} onClick={() => setTags((v) => tog(v, t))}>{INTEREST_EMOJI[t]} {INTEREST_HE[t]}</button>)}
      </div>

      <div className="seg recs-view" role="tablist" aria-label="תצוגה">
        <button role="tab" aria-selected={view === 'list'} className={view === 'list' ? 'on' : ''} onClick={() => setView('list')}>רשימה</button>
        <button role="tab" aria-selected={view === 'map'} className={view === 'map' ? 'on' : ''} onClick={() => setView('map')}>מפה</button>
      </div>
      <p className="near-count"><b>{list.length}</b> המלצות{scope === 'route' ? ' במסלול שלכם' : ''}</p>
      {!list.length && <p className="fine">אין התאמות. נסו להסיר סינון{scope === 'route' ? ' או לבחור "הכל"' : ''}.</p>}

      {view === 'map' ? <RecMap list={list.map((x) => x.r)} me={me} onOpen={onOpen} /> : (
        <>
          {groups.map((g, gi) => (
            <div key={g.c + gi} className="rec-group">
              {g.c && <h3 className="rec-country">{flagEmoji(g.c)} {DEST[g.c]?.he} <small>{list.filter((x) => x.r.country === g.c).length}</small></h3>}
              {g.items.map(({ r, d }) => <RecCard key={r.id} r={r} dist={d} onOpen={onOpen} />)}
            </div>
          ))}
          {list.length > show && <button type="button" className="btn" onClick={() => setShow((n) => n + 40)}>עוד המלצות ({list.length - show})</button>}
        </>
      )}
      <p className="fine">ההמלצות הן סיכום עריכה של "מסע" לפי מקורות ציבוריים, לא ביקורות או ציטוטים של מטיילים. מחירים וזמנים הם הערכה, כדאי לבדוק לפני שיוצאים. המרחק הוא בקו אווירי.</p>
    </>
  );
}

function RecCard({ r, dist, onOpen }: { r: Rec; dist: number | null; onOpen: (id: string) => void }) {
  const d = DEST[r.destId];
  return (
    <article className={`rec-card rk-${r.kind}`}>
      <span className="rec-badge" aria-hidden>{REC_KIND_EMOJI[r.kind]}</span>
      <div className="rec-main">
        <b>{r.title}</b>
        <div className="rec-meta">{d?.he}{dist != null && <> · {fmtKm(dist)}</>} · <span className="rec-kind">{REC_KIND_HE[r.kind]}</span></div>
        {r.note && <p className="rec-note">{r.note}</p>}
        {r.kind === 'do' && (r.days || r.cost != null) && <div className="rec-meta">{r.days ? `${r.days} ${r.days === 1 ? 'יום' : 'ימים'}` : ''}{r.cost ? ` · ~$${r.cost} לאדם (הערכה)` : r.cost === 0 ? ' · חינם' : ''}</div>}
        <div className="near-links">
          <button type="button" className="linkish" onClick={() => onOpen(r.destId)}>על המקום</button>
          <a href={directions(r)} target="_blank" rel="noopener">הוראות הגעה ↗</a>
        </div>
      </div>
    </article>
  );
}

function RecMap({ list, me, onOpen }: { list: Rec[]; me: { lat: number; lng: number } | null; onOpen: (id: string) => void }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const cb = useRef(onOpen); cb.current = onOpen;
  useEffect(() => {
    if (!el.current || map.current) return;
    const m = L.map(el.current).setView([15, 100], 3);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(m);
    layer.current = L.layerGroup().addTo(m);
    map.current = m;
    m.on('popupopen', (e) => e.popup.getElement()?.querySelector<HTMLButtonElement>('.open-dest')?.addEventListener('click', (ev) => cb.current((ev.currentTarget as HTMLButtonElement).dataset.id!)));
    return () => { m.remove(); map.current = null; };
  }, []);
  useEffect(() => {
    const m = map.current, g = layer.current;
    if (!m || !g) return;
    g.clearLayers();
    const by = new Map<string, Rec[]>();
    for (const r of list) by.set(r.destId, [...(by.get(r.destId) ?? []), r]);
    const pts: L.LatLngExpression[] = [];
    const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
    for (const [id, rs] of by) {
      const d = DEST[id]; if (!d) continue;
      pts.push([d.lat, d.lng]);
      L.marker([d.lat, d.lng], { icon: L.divIcon({ className: 'rec-pin', html: `<b>${rs.length}</b>`, iconSize: [30, 30] }) })
        .bindPopup(`<b>${esc(d.he)}</b><ul class="rec-pop">${rs.slice(0, 6).map((r) => `<li>${REC_KIND_EMOJI[r.kind]} ${esc(r.title)}</li>`).join('')}</ul>${rs.length > 6 ? `<small>ועוד ${rs.length - 6}</small><br>` : ''}<button class="open-dest" data-id="${id}">לכל ההמלצות במקום</button>`)
        .addTo(g);
    }
    if (me) { L.circleMarker([me.lat, me.lng], { radius: 8, color: '#fff', weight: 3, fillColor: '#2f7bf6', fillOpacity: 1 }).bindTooltip('אני').addTo(g); pts.push([me.lat, me.lng]); }
    if (pts.length) m.fitBounds(L.latLngBounds(pts), { padding: [24, 24], maxZoom: 11 });
  }, [list, me]);
  return <div ref={el} className="near-map recs-map" aria-label="מפת המלצות" />;
}

// ---------------------------------------------------------------- events

function Events({ store, plan, onOpen }: { store: Store; plan: Plan | null; onOpen: (id: string) => void }) {
  const route = useMemo(() => routeIds(plan), [plan]);
  const [from, to] = tripWindow(plan, store.s.profile.startDate);
  const [scope, setScope] = useState<'dates' | 'route' | 'year'>('dates');
  const [types, setTypes] = useState<EventType[]>([]);
  const hits = useMemo(() => {
    const [a, b] = scope === 'year' ? [from, `${+from.slice(0, 4) + 1}${from.slice(4)}`] : [from, to];
    return eventsBetween(a, b, route).filter((h) => (scope !== 'route' || h.onRoute) && (!types.length || types.includes(h.ev.type)));
  }, [from, to, route, scope, types]);
  const { putItem } = store;
  const [added, setAdded] = useState<string[]>([]);

  let lastMonth = -1;
  return (
    <>
      <div className="chips scroll-x" role="group" aria-label="מתי">
        <button type="button" className={'chip toggle' + (scope === 'dates' ? ' on' : '')} onClick={() => setScope('dates')}>בתאריכים שלכם</button>
        {route.size > 0 && <button type="button" className={'chip toggle' + (scope === 'route' ? ' on' : '')} onClick={() => setScope('route')}>🧭 במסלול ובתאריכים</button>}
        <button type="button" className={'chip toggle' + (scope === 'year' ? ' on' : '')} onClick={() => setScope('year')}>כל השנה</button>
      </div>
      <div className="chips scroll-x" role="group" aria-label="סוג">
        {(Object.keys(EVENT_TYPE_HE) as EventType[]).map((t) => <button key={t} type="button" className={'chip toggle' + (types.includes(t) ? ' on' : '')} onClick={() => setTypes((v) => (v.includes(t) ? v.filter((x) => x !== t) : [...v, t]))}>{EVENT_TYPE_HE[t]}</button>)}
      </div>
      <p className="fine">{scope === 'year' ? 'שנה מתחילת הטיול' : `${dHe(from)} – ${dHe(to)}`} · {hits.length} אירועים</p>
      {!hits.length && <p className="fine">אין אירועים מהרשימה בתאריכים האלה.</p>}
      <ol className="ev-list">
        {hits.map((h) => {
          const head = h.month !== lastMonth ? (lastMonth = h.month, <li key={'m' + h.ev.id} className="ev-month">{MONTH_HE[h.month - 1]}</li>) : null;
          const place = h.ev.place ? DEST[h.ev.place] : null;
          const photo = EVENT_PHOTOS[h.ev.id.split(':')[0]];
          const when = h.certainty === 'fixed' ? (h.from === h.to ? dHe(h.from!) : `${dHe(h.from!)}–${dHe(h.to!)}`) : h.certainty === 'calc' ? `בערך ${dHe(h.from!)}` : `${h.ev.months.map((m) => MONTH_HE[m - 1]).join(' / ')}`;
          return [head, (
            <li key={h.ev.id} className={'ev' + (h.onRoute ? ' on-route' : '')}>
              <div className="ev-date"><b>{h.from ? +h.from.slice(8, 10) : '?'}</b><small>{h.from ? MONTH_HE[+h.from.slice(5, 7) - 1].slice(0, 3) : 'לבדוק'}</small></div>
              {photo && <a className="ev-photo" href={photo.page} target="_blank" rel="noopener" aria-label={`תמונה של ${h.ev.he} בוויקישיתוף`}><img src={photo.url} alt={h.ev.he} loading="lazy" decoding="async" onError={(e) => { (e.currentTarget.parentElement as HTMLElement).style.display = 'none'; }} /></a>}
              <div className="ev-main">
                <b>{h.ev.he}</b>
                <div className="rec-meta">{flagEmoji(h.ev.country)} {place?.he ?? DEST[h.ev.country]?.he} · {EVENT_TYPE_HE[h.ev.type]}{h.onRoute && ' · 🧭 במסלול'}</div>
                <div className={'ev-when c-' + h.certainty}>{when} · {h.certainty === 'fixed' ? 'תאריך קבוע כל שנה' : h.certainty === 'calc' ? 'מחושב לפי הירח, יכול לזוז ביום' : 'התאריך המדויק משתנה כל שנה, לבדוק'}</div>
                <p className="rec-note">{h.ev.what}</p>
                {h.ev.impact && <p className="rec-note ev-impact">💡 {h.ev.impact}</p>}
                {photo && <a className="ev-credit" href={photo.page} target="_blank" rel="noopener">צילום: {photo.author} · {photo.license}</a>}
                <div className="near-links">
                  <a href={google(`${h.ev.search} ${h.from?.slice(0, 4) ?? from.slice(0, 4)}`)} target="_blank" rel="noopener">לבדוק תאריכים ↗</a>
                  {place && <button type="button" className="linkish" onClick={() => onOpen(place.id)}>על המקום</button>}
                  {h.from && <button type="button" className="linkish" disabled={added.includes(h.ev.id)} onClick={() => { putItem({ id: newId(), kind: 'event', date: h.from!, title: h.ev.he, place: place?.he, by: store.s.me.name || 'אני', updatedAt: 0 }); setAdded((v) => [...v, h.ev.id]); }}>{added.includes(h.ev.id) ? 'נוסף ללו"ז ✓' : 'להוסיף ללו"ז'}</button>}
                </div>
              </div>
            </li>
          )];
        })}
      </ol>
      <p className="fine">רשימה קבועה של אירועים שנתיים מוכרים, לא אירועים חיים: אין מקור חינמי ואמין לכל המסיבות והאירועים באסיה. חגים לפי הלוח הירחי זזים כל שנה, אז מסומן רק החודש. תמיד לבדוק באתר התיירות הרשמי.</p>
    </>
  );
}
