import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import type { MyPlace, MyPlaceType, Plan } from '../types';
import type { Store } from '../store';
import { newId } from '../store';
import { DEST } from '../data';
import { MYTYPE_HE, importPlaces, mapsLink, norm, parseList, type ImportResult } from '../engine/myPlaces';
import { routeIds } from '../engine/recs';

type Scope = 'route' | 'asia' | 'all';
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const PREC_HE = { dest: 'לפי היעד', area: 'משוער, לפי האזור', country: 'רק המדינה ידועה', none: 'אין מיקום' } as const;

export function MyPlaces({ store, plan, onOpen }: { store: Store; plan: Plan | null; onOpen: (id: string) => void }) {
  const { s, setMyPlaces } = store;
  const all = s.myPlaces;
  const route = useMemo(() => new Set(routeIds(plan)), [plan]);
  const [scope, setScope] = useState<Scope>('asia');
  const [types, setTypes] = useState<MyPlaceType[]>([]);
  const [check, setCheck] = useState(false);
  const [q, setQ] = useState('');
  const [view, setView] = useState<'list' | 'map'>('list');
  const [res, setRes] = useState<ImportResult | null>(null);

  const list = useMemo(() => {
    const nq = norm(q);
    return all.filter((p) => (scope === 'all' || (scope === 'asia' ? !!p.country : !!p.dest && route.has(p.dest)))
      && (!types.length || types.includes(p.type))
      && (!check || p.suspicious || p.unsure || p.noAddress)
      && (!nq || norm([p.name, p.areaHe, p.desc, p.address].join(' ')).includes(nq)));
  }, [all, scope, types, check, q, route]);
  const groups = useMemo(() => {
    const g = new Map<string, Map<string, MyPlace[]>>();
    for (const p of list) {
      const c = p.countryHe || 'אחר'; const a = p.areaHe ?? 'בלי אזור מזוהה';
      if (!g.has(c)) g.set(c, new Map());
      g.get(c)!.set(a, [...(g.get(c)!.get(a) ?? []), p]);
    }
    return [...g.entries()].sort((a, b) => sumOf(b[1]) - sumOf(a[1]));
  }, [list]);
  const patch = (id: string, p: Partial<MyPlace>) => setMyPlaces((l) => l.map((x) => (x.id === id ? { ...x, ...p } : x)));
  const counts = { asia: all.filter((p) => p.country).length, route: all.filter((p) => p.dest && route.has(p.dest)).length, check: all.filter((p) => p.suspicious || p.unsure || p.noAddress).length };

  return (
    <section className="mine">
      <Importer empty={!all.length} onImport={(text) => { const parsed = parseList(text); const r = importPlaces(all, parsed, newId); setMyPlaces(() => r.list); setRes(r.res); }} />
      {res && (
        <div className="card-lite mine-res" role="status">
          <b>✓ נקלטו {res.total} שורות</b>
          <span>{res.added.length} מקומות חדשים{res.merged ? ` · ${res.merged} כפילויות אוחדו` : ''}{res.updated ? ` · ${res.updated} כבר היו שמורים` : ''}</span>
          {res.added.length > 0 && <span>{res.added.filter((p) => p.country).length} באזורים של מסע · {res.added.filter((p) => !p.country).length} מחוץ להם (נשמרים, מוסתרים כברירת מחדל)</span>}
          {res.added.some((p) => p.suspicious) && <span>⚠️ {res.added.filter((p) => p.suspicious).length} כתובות נראות במדינה הלא נכונה: מסומנות לבדיקה</span>}
          <button type="button" className="linkish" onClick={() => setRes(null)}>סגירה</button>
        </div>
      )}
      {all.length > 0 && <>
        <input id="mine-q" type="search" className="mine-q" placeholder="🔎 חיפוש ברשימה" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="chips scroll-x" role="group" aria-label="אילו מקומות">
          <button type="button" className={`chip ${scope === 'route' ? 'on' : ''}`} onClick={() => setScope('route')}>🧭 במסלול ({counts.route})</button>
          <button type="button" className={`chip ${scope === 'asia' ? 'on' : ''}`} onClick={() => setScope('asia')}>🌏 אסיה ואוקיאניה ({counts.asia})</button>
          <button type="button" className={`chip ${scope === 'all' ? 'on' : ''}`} onClick={() => setScope('all')}>הכל ({all.length})</button>
          <button type="button" className={`chip ${check ? 'on' : ''}`} onClick={() => setCheck(!check)}>⚠️ לבדוק ({counts.check})</button>
        </div>
        <div className="chips scroll-x" role="group" aria-label="סוג">
          {(Object.keys(MYTYPE_HE) as MyPlaceType[]).map((t) => <button key={t} type="button" className={`chip ${types.includes(t) ? 'on' : ''}`} onClick={() => setTypes((a) => (a.includes(t) ? a.filter((x) => x !== t) : [...a, t]))}>{MYTYPE_HE[t]}</button>)}
        </div>
        <div className="seg mine-view" role="tablist">
          <button role="tab" aria-selected={view === 'list'} className={view === 'list' ? 'on' : ''} onClick={() => setView('list')}>☰ רשימה</button>
          <button role="tab" aria-selected={view === 'map'} className={view === 'map' ? 'on' : ''} onClick={() => setView('map')}>🗺️ מפה</button>
        </div>
        <p className="fine">{list.length} מקומות. המיקום על המפה הוא מרכז העיר או האזור, לא הכתובת המדויקת. לכתובת: "📍 במפות".</p>
        {scope === 'route' && !list.length && <p className="card-lite">אין עדיין מקומות שמורים ביעדים שבמסלול. אפשר לבחור "אסיה ואוקיאניה" ולפתוח יעד כדי להוסיף אותו למסלול.</p>}
        {view === 'map' ? <MineMap list={list} onOpen={onOpen} /> : (
          <div className="mine-groups">
            {groups.map(([c, areas], gi) => (
              <details key={c + (q ? "-q" : "")} className="mine-country" open={groups.length <= 3 || gi === 0 || !!q || [...areas.values()].some((ps) => ps.some((p) => p.dest && route.has(p.dest)))}>
                <summary><b>{c}</b> <small>{sumOf(areas)}</small></summary>
                {[...areas.entries()].sort((a, b) => b[1].length - a[1].length).map(([a, ps]) => (
                  <div key={a} className="mine-area">
                    <h4>{a} <small>{ps.length}</small>{ps[0].dest && <button type="button" className="linkish" onClick={() => onOpen(ps[0].dest!)}>ליעד ←</button>}{ps[0].dest && route.has(ps[0].dest) && <i className="mine-on">במסלול</i>}</h4>
                    <ul>{ps.map((p) => <Item key={p.id} p={p} patch={patch} remove={() => setMyPlaces((l) => l.filter((x) => x.id !== p.id))} />)}</ul>
                  </div>
                ))}
              </details>
            ))}
          </div>
        )}
        <details className="card-lite">
          <summary>ניהול הרשימה</summary>
          <p className="fine">🔒 הרשימה נשמרת רק בטלפון הזה. היא לא עולה לאתר, לגיטהאב או לענן, ולא נשלחת לזיו.</p>
          <button type="button" className="linkish danger" onClick={() => { if (confirm('למחוק את כל המקומות השמורים מהטלפון?')) { setMyPlaces(() => []); setRes(null); } }}>מחיקת כל הרשימה</button>
        </details>
      </>}
    </section>
  );
}
const sumOf = (m: Map<string, MyPlace[]>) => [...m.values()].reduce((a, b) => a + b.length, 0);

function Importer({ empty, onImport }: { empty: boolean; onImport: (t: string) => void }) {
  const [text, setText] = useState('');
  const body = (
    <div className="mine-import">
      <p>מדביקים כאן את רשימת המקומות (למשל הקובץ "המקומות של יערה" מאינסטגרם), או מקום אחד בכל שורה, או קישורים מגוגל מפות.</p>
      <textarea id="mine-text" rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder={'תאילנד (79 · מצפון לדרום)\nWhite Temple\nאטרקציה · Chiang Rai\n…'} />
      <button type="button" id="mine-import" className="btn primary" disabled={!text.trim()} onClick={() => { onImport(text); setText(''); }}>📥 ייבוא</button>
      <p className="fine">מקומות שכבר שמורים לא יוכפלו, אז אפשר לייבא שוב רשימה מעודכנת. הכל נשמר רק בטלפון.</p>
    </div>
  );
  return empty
    ? <div className="card-lite"><h2>📌 המקומות שלי</h2>{body}</div>
    : <details className="card-lite"><summary>📥 ייבוא או עדכון רשימה</summary>{body}</details>;
}

function Item({ p, patch, remove }: { p: MyPlace; patch: (id: string, x: Partial<MyPlace>) => void; remove: () => void }) {
  return (
    <li className={`mine-item ${p.visited ? 'visited' : ''}`}>
      <div className="mi-head">
        <span aria-hidden>{MYTYPE_HE[p.type].split(' ')[0]}</span>
        <b>{p.name}</b>
        <button type="button" className={`mi-fav ${p.fav ? 'on' : ''}`} onClick={() => patch(p.id, { fav: !p.fav })} aria-pressed={!!p.fav} aria-label="מועדף">{p.fav ? '⭐' : '☆'}</button>
      </div>
      {p.desc && <p>{p.desc}</p>}
      <div className="mi-tags">
        {p.unsure && <i className="t-warn">זיהוי סביר, לוודא</i>}
        {p.noAddress && <i className="t-warn">אין כתובת</i>}
        {p.suspicious && <i className="t-bad">⚠️ {p.suspicious}</i>}
        {(p.dupes ?? 0) > 0 && <i>אוחד מ־{(p.dupes ?? 0) + 1} שמירות</i>}
        {p.sources > 1 && <i>{p.sources} סרטונים</i>}
        <i className="t-soft">📍 {PREC_HE[p.precision]}</i>
      </div>
      <div className="mi-acts">
        <a href={mapsLink(p)} target="_blank" rel="noreferrer">📍 במפות</a>
        {p.links.filter((u) => !/google\.[^/]+\/maps|maps\.app/.test(u)).slice(0, 3).map((u, i) => <a key={u} href={u} target="_blank" rel="noreferrer">{/instagram|tiktok|youtu/.test(u) ? `🎬 סרטון ${i + 1}` : '🔗 קישור'}</a>)}
        <label className="row-check"><input type="checkbox" checked={!!p.visited} onChange={(e) => patch(p.id, { visited: e.target.checked })} /> הייתי</label>
        <button type="button" className="linkish danger" onClick={remove}>הסרה</button>
      </div>
    </li>
  );
}

function MineMap({ list, onOpen }: { list: MyPlace[]; onOpen: (id: string) => void }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const cb = useRef(onOpen); cb.current = onOpen;
  useEffect(() => {
    if (!el.current || map.current) return;
    const m = L.map(el.current).setView([15, 100], 3);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(m);
    layer.current = L.layerGroup().addTo(m); map.current = m;
    m.on('popupopen', (e) => e.popup.getElement()?.querySelector<HTMLButtonElement>('.open-dest')?.addEventListener('click', (ev) => cb.current((ev.currentTarget as HTMLButtonElement).dataset.id!)));
    return () => { m.remove(); map.current = null; };
  }, []);
  useEffect(() => {
    const m = map.current, g = layer.current; if (!m || !g) return;
    g.clearLayers();
    const by = new Map<string, MyPlace[]>();
    for (const p of list) if (p.lat != null && p.lng != null && p.precision !== 'country') { const k = `${p.lat},${p.lng}`; by.set(k, [...(by.get(k) ?? []), p]); }
    const pts: L.LatLngExpression[] = [];
    for (const ps of by.values()) {
      const p0 = ps[0]; pts.push([p0.lat!, p0.lng!]);
      L.marker([p0.lat!, p0.lng!], { icon: L.divIcon({ className: `rec-pin mine-pin${p0.precision === 'area' ? ' approx' : ''}`, html: `<b>${ps.length}</b>`, iconSize: [32, 32] }) })
        .bindPopup(`<b>${esc(p0.areaHe ?? p0.countryHe)}</b>${p0.precision === 'area' ? '<br><small>מיקום משוער לפי האזור</small>' : ''}<ul class="rec-pop">${ps.slice(0, 8).map((p) => `<li>${MYTYPE_HE[p.type].split(' ')[0]} ${esc(p.name)}</li>`).join('')}</ul>${ps.length > 8 ? `<small>ועוד ${ps.length - 8}</small><br>` : ''}${p0.dest && DEST[p0.dest] ? `<button class="open-dest" data-id="${p0.dest}">ל${esc(DEST[p0.dest].he)}</button>` : ''}`)
        .addTo(g);
    }
    if (pts.length) m.fitBounds(L.latLngBounds(pts), { padding: [24, 24], maxZoom: 10 });
  }, [list]);
  const countryOnly = list.filter((p) => p.precision === 'country' || p.precision === 'none').length;
  return <>
    <div ref={el} className="near-map recs-map" aria-label="מפת המקומות שלי" />
    {countryOnly > 0 && <p className="fine">{countryOnly} מקומות בלי אזור מזוהה לא מופיעים על המפה (הם ברשימה).</p>}
  </>;
}

/** Small block for a destination's detail sheet. */
export function MineHere({ store, destId }: { store: Store; destId: string }) {
  const d = DEST[destId];
  const ps = store.s.myPlaces.filter((p) => (d?.kind === 'country' ? p.country === destId : p.dest === destId));
  if (!ps.length) return null;
  return (
    <section className="mine-here card-lite" id="sec-mine">
      <h3>📌 שמרת כאן {ps.length === 1 ? 'מקום אחד' : `${ps.length} מקומות`}</h3>
      <ul>{ps.slice(0, 12).map((p) => <li key={p.id}>{MYTYPE_HE[p.type].split(' ')[0]} <a href={mapsLink(p)} target="_blank" rel="noreferrer">{p.name}</a>{p.visited ? ' ✓' : ''}</li>)}</ul>
      {ps.length > 12 && <small>ועוד {ps.length - 12} ב"המקומות שלי"</small>}
    </section>
  );
}
