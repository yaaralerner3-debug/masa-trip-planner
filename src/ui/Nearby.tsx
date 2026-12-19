import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { Plan } from '../types';
import type { Store } from '../store';
import type { Cloud } from './Cloud';
import { DEST } from '../data';
import { tripStatus } from '../engine/trip';
import { NEAR_CATS, NEAR_CAT, directions, fetchNearby, fmtKm, type NearCat, type NearPlace } from '../services/nearby';

type Center = { lat: number; lng: number; label: string; mine?: boolean };
const RADII = [1, 3, 5, 10, 20];
const CATS_KEY = 'trip-planner-near-cats';

function loadCats(): NearCat[] {
  try { const v = JSON.parse(localStorage.getItem(CATS_KEY) || 'null'); if (Array.isArray(v) && v.length) return v.filter((c) => c in NEAR_CAT); } catch { /* ignore */ }
  return ['food', 'atm', 'pharmacy'];
}

const ago = (t: number) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'עכשיו' : m < 60 ? `לפני ${m} דק׳` : `לפני ${Math.round(m / 60)} שע׳`; };

export function Nearby({ store, plan, cloud }: { store: Store; plan: Plan | null; cloud: Cloud }) {
  const st = tripStatus(plan, store.s.profile.startDate);
  const stops = useMemo(() => (plan?.stops ?? []).map((x) => DEST[x.id]).filter(Boolean), [plan]);
  const first = (st.current && DEST[st.current.id]) || stops[0] || null;
  const [center, setCenter] = useState<Center | null>(first ? { lat: first.lat, lng: first.lng, label: first.he } : null);
  const [radius, setRadius] = useState(3);
  const [cats, setCats] = useState<NearCat[]>(loadCats);
  const [list, setList] = useState<NearPlace[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [locBusy, setLocBusy] = useState(false);
  const [show, setShow] = useState(40);

  useEffect(() => { localStorage.setItem(CATS_KEY, JSON.stringify(cats)); }, [cats]);

  useEffect(() => {
    if (!center || !cats.length) { setList(null); return; }
    const ac = new AbortController();
    setBusy(true); setErr(''); setShow(40);
    const t = setTimeout(() => {
      fetchNearby(cats, center.lat, center.lng, radius, ac.signal)
        .then((r) => setList(r))
        .catch((e) => { if (ac.signal.aborted) return; setList(null); setErr(e.message === 'busy' ? 'השרת של OpenStreetMap עמוס כרגע. נסו שוב בעוד דקה.' : navigator.onLine ? 'לא הצלחנו להביא נתונים. נסו שוב או הקטינו את הרדיוס.' : 'אין חיבור לאינטרנט.'); })
        .finally(() => !ac.signal.aborted && setBusy(false));
    }, 600);
    return () => { clearTimeout(t); ac.abort(); };
  }, [center, cats, radius]);

  const useMine = () => {
    if (!navigator.geolocation) { setErr('הדפדפן לא תומך במיקום.'); return; }
    setLocBusy(true); setErr('');
    navigator.geolocation.getCurrentPosition(
      (p) => { setLocBusy(false); setCenter({ lat: p.coords.latitude, lng: p.coords.longitude, label: 'המיקום שלי', mine: true }); },
      (e) => { setLocBusy(false); setErr(e.code === 1 ? 'לא ניתנה הרשאת מיקום. אפשר לבחור תחנה מהמסלול במקום.' : 'לא הצלחנו לקבל מיקום. נסו שוב.'); },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  };

  const toggle = (c: NearCat) => setCats((v) => (v.includes(c) ? v.filter((x) => x !== c) : [...v, c]));
  const uid = cloud.user?.uid;
  const friends = useMemo(() => cloud.members.filter((m) => m.uid !== uid && m.loc).map((m) => ({ name: m.name, lat: m.loc!.lat, lng: m.loc!.lng, at: m.loc!.at })), [cloud.members, uid]);

  return (
    <section className="near">
      <div className="near-where">
        <button type="button" id="near-me" className="btn primary" onClick={useMine} disabled={locBusy}>{locBusy ? 'מאתר…' : '📍 המיקום שלי'}</button>
        <select id="near-stop" aria-label="או תחנה מהמסלול" value={center && !center.mine ? `${center.lat},${center.lng}` : ''} onChange={(e) => { const d = stops.find((x) => `${x.lat},${x.lng}` === e.target.value); if (d) setCenter({ lat: d.lat, lng: d.lng, label: d.he }); }}>
          <option value="">או תחנה מהמסלול…</option>
          {stops.map((d) => <option key={d.id} value={`${d.lat},${d.lng}`}>{d.he}</option>)}
        </select>
      </div>
      <p className="fine">המיקום שלך משמש רק לחיפוש הזה, לא נשמר ולא נשלח לשותפים (לשיתוף מיקום יש מתג נפרד בלשונית הטיול).</p>

      <div className="chips near-cats" role="group" aria-label="מה לחפש">
        {NEAR_CATS.map((c) => <button key={c.id} type="button" className={'chip toggle' + (cats.includes(c.id) ? ' on' : '')} aria-pressed={cats.includes(c.id)} onClick={() => toggle(c.id)}>{c.emoji} {c.he}</button>)}
      </div>
      <div className="seg near-radius" role="radiogroup" aria-label="רדיוס">
        {RADII.map((r) => <button key={r} type="button" role="radio" aria-checked={radius === r} className={radius === r ? 'on' : ''} onClick={() => setRadius(r)}>{r} ק״מ</button>)}
      </div>

      {center && <NearMap center={center} radius={radius} list={list ?? []} friends={friends} />}

      {!center && <p className="fine near-empty">אין עדיין מסלול. לחצו "המיקום שלי" כדי לחפש סביבכם.</p>}
      {err && <p className="err" role="alert">{err}</p>}
      {busy && <p className="fine">מחפש ב־OpenStreetMap סביב {center?.label}…</p>}
      {!busy && list && <p className="near-count"><b>{list.length}</b> תוצאות ברדיוס {radius} ק״מ סביב {center?.label}</p>}
      {!busy && list && !list.length && <p className="fine near-empty">לא נמצא כלום במפה. נסו רדיוס גדול יותר, או חפשו ב־Google Maps:</p>}

      <ul className="near-list">
        {(list ?? []).slice(0, show).map((p) => (
          <li key={p.id} className="near-item">
            <span className="near-emoji" aria-hidden>{NEAR_CAT[p.cat].emoji}</span>
            <div className="near-main">
              <b>{p.name}</b>{p.nameEn && <small dir="auto"> · {p.nameEn}</small>}
              <div className="near-meta">
                <span>{fmtKm(p.km)} (בקו אווירי)</span>{p.cuisine && <span> · {p.cuisine}</span>}
                {p.hours && <div dir="ltr" className="near-hours">🕒 {p.hours}</div>}
              </div>
              <div className="near-links">
                <a href={directions(p)} target="_blank" rel="noopener">ניווט ↗</a>
                {p.phone && <a href={`tel:${p.phone.split(/[;,]/)[0].replace(/\s/g, '')}`}>חיוג</a>}
                {p.website && <a href={p.website} target="_blank" rel="noopener">אתר ↗</a>}
                <a href={p.osm} target="_blank" rel="noopener">במפה ↗</a>
              </div>
            </div>
          </li>
        ))}
      </ul>
      {list && list.length > show && <button type="button" className="btn" onClick={() => setShow((n) => n + 40)}>עוד תוצאות ({list.length - show})</button>}
      {center && <p><a href={`https://www.google.com/maps/search/${encodeURIComponent(cats.map((c) => NEAR_CAT[c].he).join(' '))}/@${center.lat},${center.lng},15z`} target="_blank" rel="noopener">לחפש גם ב־Google Maps ↗</a> (שם יש דירוגים ושעות מעודכנות יותר)</p>}
      <p className="fine">נתונים אמיתיים מ־OpenStreetMap (מתנדבים, © תורמי OpenStreetMap). חלק מהמקומות חסרים או לא מעודכנים, ושעות הפתיחה כפי שנרשמו במפה. מרחק בקו אווירי, לא דרך הכביש. אין כאן דירוגים או מחירים כי אין להם מקור חינמי אמין.</p>
    </section>
  );
}

function NearMap({ center, radius, list, friends }: { center: Center; radius: number; list: NearPlace[]; friends: { name: string; lat: number; lng: number; at: number }[] }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!el.current || map.current) return;
    const m = L.map(el.current, { zoomControl: true });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(m);
    layer.current = L.layerGroup().addTo(m);
    map.current = m;
    return () => { m.remove(); map.current = null; };
  }, []);

  useEffect(() => {
    const m = map.current, g = layer.current;
    if (!m || !g) return;
    g.clearLayers();
    L.circle([center.lat, center.lng], { radius: radius * 1000, color: '#e85d3a', weight: 1, fillOpacity: 0.04 }).addTo(g);
    L.circleMarker([center.lat, center.lng], { radius: 8, color: '#fff', weight: 3, fillColor: center.mine ? '#2f7bf6' : '#e85d3a', fillOpacity: 1 }).bindTooltip(center.label).addTo(g);
    const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
    for (const p of list.slice(0, 200)) {
      L.marker([p.lat, p.lng], { icon: L.divIcon({ className: 'near-pin', html: NEAR_CAT[p.cat].emoji, iconSize: [26, 26] }) })
        .bindPopup(`<b>${esc(p.name)}</b><br>${fmtKm(p.km)}${p.hours ? `<br><span dir="ltr">${esc(p.hours)}</span>` : ''}<br><a href="${directions(p)}" target="_blank" rel="noopener">ניווט ↗</a>`)
        .addTo(g);
    }
    for (const f of friends) {
      L.marker([f.lat, f.lng], { icon: L.divIcon({ className: 'near-friend', html: `👤 ${esc(f.name)}`, iconSize: undefined }) })
        .bindPopup(`${esc(f.name)} · ${ago(f.at)}<br><a href="${directions(f)}" target="_blank" rel="noopener">ניווט ↗</a>`).addTo(g);
    }
    m.fitBounds(L.latLng(center.lat, center.lng).toBounds(radius * 2000), { padding: [8, 8] });
  }, [center, radius, list, friends]);

  return <div ref={el} className="near-map" aria-label="מפה של מה שסביב" />;
}
