import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import type { AppState } from '../types';
import { LAYERS, LAYER, WARN_NOTE, distKm, fetchLayers, lookupLinks, type LayerId, type MapPlace } from '../services/mapLayers';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const MIN_ZOOM = 13;
const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const ESRI_LABELS = 'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}';
const ESRI_CREDIT = 'Tiles &copy; Esri, Maxar, Earthstar Geographics and the GIS User Community';
const icon = (emoji: string, color: string) => L.divIcon({ className: 'lay-pin', iconSize: [30, 30], iconAnchor: [15, 15], popupAnchor: [0, -14], html: `<span style="background:${color}">${emoji}</span>` });

interface Row { id: string; name: string; emoji: string; color: string; lat: number; lng: number; note?: string }

/** Layers on top of the 2D map: satellite that zooms to the streets, OSM-based place layers, a list of what is in view. */
export function MapLayersPanel({ map, s, onOpen, start }: { map: L.Map | null; s: AppState; onOpen: (id: string) => void; start?: [number, number] }) {
  const [sat, setSat] = useState(false);
  const [on, setOn] = useState<LayerId[]>([]);
  const [mine, setMine] = useState(false);
  const [warn, setWarn] = useState(false);
  const [open, setOpen] = useState(false);
  const [places, setPlaces] = useState<MapPlace[]>([]);
  const [status, setStatus] = useState<'idle' | 'loading' | 'zoom' | 'busy' | 'error' | 'geo'>('idle');
  const [view, setView] = useState(0); // bumps on every moveend so the list follows the map
  const group = useRef<L.LayerGroup | null>(null);
  const markers = useRef(new Map<string, L.Marker>());
  const cache = useRef(new Map<string, MapPlace[]>());
  const optsRef = useRef({ onOpen });
  optsRef.current = { onOpen };

  // satellite base (+ place names on top)
  useEffect(() => {
    if (!map) return;
    if (!sat) return;
    const base = L.tileLayer(ESRI, { maxZoom: 20, maxNativeZoom: 18, attribution: ESRI_CREDIT });
    const names = L.tileLayer(ESRI_LABELS, { maxZoom: 20, maxNativeZoom: 18 });
    base.addTo(map); names.addTo(map);
    return () => { map.removeLayer(base); map.removeLayer(names); };
  }, [map, sat]);

  useEffect(() => {
    if (!map) return;
    group.current = L.layerGroup().addTo(map);
    const bump = () => setView((v) => v + 1);
    map.on('moveend', bump);
    return () => { map.off('moveend', bump); group.current?.remove(); group.current = null; };
  }, [map]);

  // fetch OSM places for what is in view (debounced, cached by rounded box)
  useEffect(() => {
    if (!map || !on.length) { setPlaces([]); setStatus('idle'); return; }
    if (map.getZoom() < MIN_ZOOM) { setPlaces([]); setStatus('zoom'); return; }
    const b = map.getBounds();
    const box = { south: b.getSouth(), west: b.getWest(), north: b.getNorth(), east: b.getEast() };
    const key = [on.join(','), ...[box.south, box.west, box.north, box.east].map((n) => n.toFixed(2))].join('|');
    const hit = cache.current.get(key);
    if (hit) { setPlaces(hit); setStatus('idle'); return; }
    const ctl = new AbortController();
    const tm = setTimeout(() => {
      setStatus('loading');
      fetchLayers(on, box, ctl.signal)
        .then((r) => { cache.current.set(key, r); setPlaces(r); setStatus('idle'); })
        .catch((e) => { if (e?.name !== 'AbortError') setStatus(e?.message === 'busy' ? 'busy' : 'error'); });
    }, 700);
    return () => { clearTimeout(tm); ctl.abort(); };
  }, [map, on, view]);

  const rows: Row[] = useMemo(() => {
    const r: Row[] = places.map((p) => ({ id: p.id, name: p.name, emoji: LAYER[p.layer].emoji, color: LAYER[p.layer].color, lat: p.lat, lng: p.lng, note: p.israelEmbassy ? 'שגרירות ישראל' : undefined }));
    if (mine) for (const m of s.myPlaces) if (m.lat != null && m.lng != null) r.push({ id: 'my/' + m.id, name: m.name, emoji: '📸', color: '#C13584', lat: m.lat, lng: m.lng, note: m.precision === 'dest' || m.precision === 'area' ? 'מיקום משוער' : undefined });
    return r;
  }, [places, mine, s.myPlaces]);

  // draw markers
  useEffect(() => {
    const g = group.current; if (!g) return;
    g.clearLayers(); markers.current.clear();
    const byId = new Map(places.map((p) => [p.id, p]));
    for (const r of rows) {
      const p = byId.get(r.id);
      const lay = p ? LAYER[p.layer] : null;
      const links = p
        ? `<p><a href="${esc(p.osm)}" target="_blank" rel="noreferrer">ב־OpenStreetMap</a> · <a href="https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}" target="_blank" rel="noreferrer">במפות גוגל</a></p>
           ${p.phone ? `<p>☎ ${esc(p.phone)}</p>` : ''}${p.hours ? `<p>🕒 ${esc(p.hours)}</p>` : ''}${p.website && /^https?:\/\//.test(p.website) ? `<p><a href="${esc(p.website)}" target="_blank" rel="noreferrer">אתר</a></p>` : ''}
           <p class="lay-links">${lookupLinks(p).map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noreferrer">${esc(l.he)} ↗</a>`).join(' ')}</p>
           <p class="fine">${lay?.caveat ? esc(lay.caveat) + ' ' : ''}מידע ממתנדבי OSM: ייתכן שחסר או לא עדכני, כדאי לוודא לפני שמגיעים.</p>`
        : `<p class="fine">📸 נשמר מרשימת האינסטגרם שלכם. הסימון משוער ואינו כתובת מדויקת.</p>`;
      const mk = L.marker([r.lat, r.lng], { icon: icon(r.emoji, r.color) }).bindPopup(`<div dir="rtl"><b>${esc(r.name)}</b>${r.note ? `<br><small>${esc(r.note)}</small>` : ''}${links}</div>`, { maxWidth: 280 });
      mk.addTo(g); markers.current.set(r.id, mk);
    }
  }, [rows, places]);

  const inView = useMemo(() => {
    if (!map) return [];
    const c = map.getCenter(), b = map.getBounds();
    return rows.filter((r) => b.contains([r.lat, r.lng])).map((r) => ({ r, d: distKm({ lat: c.lat, lng: c.lng }, r) })).sort((a, b2) => a.d - b2.d).slice(0, 60);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, rows, view]);

  const toggle = (id: LayerId) => {
    const adding = !on.includes(id);
    setOn((v) => (adding ? [...v, id] : v.filter((x) => x !== id)));
    // places only load at neighbourhood zoom: take the user there instead of leaving a blank map
    if (adding && map && map.getZoom() < MIN_ZOOM) map.setView(start ?? map.getCenter(), start ? 14 : MIN_ZOOM);
  };
  const here = () => {
    if (!map || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((p) => { map.setView([p.coords.latitude, p.coords.longitude], 16); setSat(true); if (!on.length) setOn(['hostel', 'hotel']); }, () => setStatus('geo'), { enableHighAccuracy: true, timeout: 12000 });
  };
  const jump = (r: Row) => { map?.setView([r.lat, r.lng], Math.max(map.getZoom(), 17)); setTimeout(() => markers.current.get(r.id)?.openPopup(), 250); };
  const msg = status === 'zoom' ? 'קרבו את המפה (עד רמת שכונה) כדי לראות מקומות' : status === 'loading' ? 'טוען מקומות…' : status === 'busy' ? 'השרת של OpenStreetMap עמוס כרגע. נסו שוב עוד רגע' : status === 'error' ? 'לא הצלחתי לטעון מקומות. בדקו חיבור ונסו שוב עוד רגע' : status === 'geo' ? 'אין אישור מיקום. אפשר לאשר בהגדרות הדפדפן או להזיז את המפה ידנית' : '';

  return (
    <div className="lay">
      <div className="lay-chips" role="group" aria-label="שכבות במפה">
        <button type="button" className={`lay-chip ${sat ? 'on' : ''}`} aria-pressed={sat} onClick={() => setSat((v) => !v)}>🛰️ לוויין</button>
        <button type="button" className="lay-chip" onClick={here}>📍 מה יש סביבי</button>
        <button type="button" className={`lay-chip ${mine ? 'on' : ''}`} aria-pressed={mine} onClick={() => setMine((v) => !v)}>📸 אינסטגרם</button>
        {LAYERS.map((l) => <button key={l.id} type="button" className={`lay-chip ${on.includes(l.id) ? 'on' : ''}`} aria-pressed={on.includes(l.id)} onClick={() => toggle(l.id)}>{l.emoji} {l.he}</button>)}
        <button type="button" className={`lay-chip warn ${warn ? 'on' : ''}`} aria-pressed={warn} onClick={() => setWarn((v) => !v)}>⚠️ אזהרות</button>
      </div>
      {warn && <div className="lay-note" role="note">{WARN_NOTE}<br /><a href="https://www.gov.il/he/service/travel-warnings" target="_blank" rel="noreferrer">לחיפוש באתר הממשלתי ↗</a></div>}
      {msg && <div className="lay-status" role="status">{msg}</div>}
      <div className={`lay-sheet ${open ? 'up' : ''}`}>
        <button type="button" className="lay-handle" onClick={() => setOpen((v) => !v)} aria-expanded={open}><i />{inView.length ? `${inView.length} מקומות באזור` : 'אין מקומות להצגה'}</button>
        {open && <ul>
          {inView.map(({ r, d }) => <li key={r.id}><button type="button" onClick={() => jump(r)}><span aria-hidden>{r.emoji}</span><b>{r.name}</b><small>{r.note ? r.note + ' · ' : ''}{d < 1 ? `${Math.round(d * 1000)} מ'` : `${d.toFixed(1)} ק"מ`} מהמרכז</small></button></li>)}
          {!inView.length && <li className="fine">הדליקו שכבה וקרבו את המפה.</li>}
          <li className="fine">הנתונים מ־OpenStreetMap: חלקיים ולא תמיד מעודכנים. {sat ? 'תמונות לוויין: Esri ושותפים.' : ''}</li>
        </ul>}
      </div>
    </div>
  );
}
