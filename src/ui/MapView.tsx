import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { AppState, Leg, Plan } from '../types';
import { DEST, PLACES } from '../data';
import { MODE_HE, rome2rio, destPoint, homePoint } from '../engine/transport';
import { hours, money } from '../engine/geo';
import { PLATFORM_HE, embedHeight } from '../services/clips';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const MODE_COLOR: Record<string, string> = { bus: '#2f6fdf', train: '#0e8a7e', boat: '#1aa3c8', jeep: '#8a5a2b', flight: '#7a4ddb', longhaul: '#7a4ddb' };
export const STATUS_COLOR = { route: '#2f6fdf', must: '#7a4ddb', maybe: '#f08c1a', excluded: '#8b8f98', like: '#22a55a', nope: '#e5484d', none: '#b9bec7' };

export function legPopup(l: Leg, s: AppState): string {
  const name = (id: string) => esc(id === 'home' ? s.profile.home.name : DEST[id]?.he ?? id);
  const a = l.from === 'home' ? homePoint(s.profile) : destPoint(DEST[l.from]);
  const b = l.to === 'home' ? homePoint(s.profile) : destPoint(DEST[l.to]);
  const o = l.chosen;
  const alts = l.alternatives.map((x) => `<li>${MODE_HE[x.mode]} · ${hours(x.hours)} · ${money(x.price)} · ${esc(x.operators.join(', '))} — <a href="${esc(x.bookUrl)}" target="_blank" rel="noreferrer">הזמנה</a>${x.note ? `<br><small>${esc(x.note)}</small>` : ''}</li>`).join('');
  return `<div class="leg-pop" dir="rtl">
    <b>${name(l.from)} ← ${name(l.to)}</b>${l.locked ? ' <span class="badge">הוזמן</span>' : ''}
    <table><tr><td>מרחק</td><td>${l.km.toLocaleString()} ק״מ</td></tr>
    <tr><td>אמצעי</td><td>${MODE_HE[o.mode]}</td></tr>
    <tr><td>זמן</td><td>${hours(o.hours)}</td></tr>
    <tr><td>מחיר משוער</td><td>${money(o.price)} לאדם</td></tr>
    <tr><td>חברות</td><td>${esc(o.operators.join(', ') || '—')}</td></tr></table>
    ${o.note ? `<p>${esc(o.note)}</p>` : ''}
    <p><a href="${esc(o.bookUrl)}" target="_blank" rel="noreferrer">לחיפוש והזמנה ←</a> · <a href="${esc(rome2rio(a, b))}" target="_blank" rel="noreferrer">כל האפשרויות ב-Rome2rio</a></p>
    ${alts ? `<p><b>חלופות</b></p><ul>${alts}</ul>` : ''}
    <button class="lock-leg" data-key="${esc(l.from + '>' + l.to)}" data-mode="${o.mode}" data-price="${o.price}">${l.locked ? 'ביטול סימון "הוזמן"' : 'סמן כהוזמן (יישמר בחישובים הבאים)'}</button>
  </div>`;
}

const CLIP_ICON = L.divIcon({
  className: 'clip-pin', iconSize: [34, 34], iconAnchor: [17, 34], popupAnchor: [0, -30],
  html: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".6" fill="#fff"/></svg>',
});
const PICK_ICON = L.divIcon({ className: 'pick-pin', iconSize: [22, 22], iconAnchor: [11, 11] });

export function MapView({ s, plan, onOpen, onLegLock, focusLeg, showAll, pickMode, onPick, picked, focusClip, onReady }: {
  s: AppState; plan: Plan | null; onOpen: (id: string) => void; onLegLock: (key: string, mode: string, price: number) => void;
  focusLeg?: number | null; showAll?: boolean; pickMode?: boolean; onPick?: (lat: number, lng: number) => void;
  picked?: [number, number] | null; focusClip?: string | null; onReady?: (m: L.Map | null) => void;
}) {
  const clipMarkers = useRef(new Map<string, L.Marker>());
  const pickLayer = useRef<L.LayerGroup | null>(null);
  const openClip = useRef<string | null>(null); // keep a playing clip open across redraws
  const redrawing = useRef(false);
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const legLines = useRef<L.Polyline[]>([]);
  const fitted = useRef('');
  const cb = useRef({ onOpen, onLegLock, onPick, pickMode });
  cb.current = { onOpen, onLegLock, onPick, pickMode };
  const onReadyRef = useRef(onReady); onReadyRef.current = onReady;

  useEffect(() => {
    if (!el.current || map.current) return;
    const m = L.map(el.current, { worldCopyJump: true, zoomControl: true }).setView([0, 20], 2);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(m);
    layer.current = L.layerGroup().addTo(m);
    pickLayer.current = L.layerGroup().addTo(m);
    map.current = m;
    onReadyRef.current?.(m);
    m.on('click', (e) => { if (cb.current.pickMode) cb.current.onPick?.(e.latlng.lat, e.latlng.lng); });
    m.on('popupopen', (e) => {
      const node = e.popup.getElement();
      node?.querySelector<HTMLButtonElement>('.lock-leg')?.addEventListener('click', (ev) => {
        const t = ev.currentTarget as HTMLButtonElement;
        cb.current.onLegLock(t.dataset.key!, t.dataset.mode!, Number(t.dataset.price));
        m.closePopup();
      });
      node?.querySelector<HTMLButtonElement>('.open-dest')?.addEventListener('click', (ev) => cb.current.onOpen((ev.currentTarget as HTMLButtonElement).dataset.id!));
    });
    const ro = new ResizeObserver(() => m.invalidateSize());
    ro.observe(el.current);
    return () => { ro.disconnect(); onReadyRef.current?.(null); m.remove(); map.current = null; };
  }, []);

  useEffect(() => {
    const m = map.current, g = layer.current;
    if (!m || !g) return;
    redrawing.current = true;
    g.clearLayers();
    legLines.current = [];
    const inRoute = new Set(plan?.stops.map((x) => x.id) ?? []);
    const dayTrip = new Set(plan?.stops.flatMap((x) => x.dayTrips) ?? []);
    const excluded = new Set(plan?.excluded.map((x) => x.id) ?? []);
    const maybeInfo = new Map(plan?.maybes.map((x) => [x.id, x]) ?? []);
    const pts: L.LatLngExpression[] = [];

    // legs
    plan?.legs.forEach((l, i) => {
      const a = l.from === 'home' ? homePoint(s.profile) : DEST[l.from];
      const b = l.to === 'home' ? homePoint(s.profile) : DEST[l.to];
      const longhaul = l.chosen.mode === 'longhaul';
      const line = L.polyline([[a.lat, a.lng], [b.lat, b.lng]], {
        color: MODE_COLOR[l.chosen.mode], weight: longhaul ? 2 : 4, opacity: longhaul ? 0.5 : 0.9,
        dashArray: l.chosen.mode === 'flight' || longhaul ? '8 8' : undefined,
      }).bindPopup(legPopup(l, s), { maxWidth: 340 }).bindTooltip(`${MODE_HE[l.chosen.mode]} · ${hours(l.chosen.hours)} · ${money(l.chosen.price)}`, { sticky: true });
      // fat invisible hit area for touch
      L.polyline([[a.lat, a.lng], [b.lat, b.lng]], { weight: 18, opacity: 0 }).on('click', (e) => line.openPopup(e.latlng)).addTo(g);
      line.addTo(g);
      legLines.current[i] = line;
    });

    const pool = showAll ? PLACES : PLACES.filter((d) => s.choices[d.id] || inRoute.has(d.id) || dayTrip.has(d.id) || s.reviews.some((r) => r.destId === d.id));
    for (const d of pool) {
      const ch = s.choices[d.id];
      if (ch === 'nope' && !showAll) continue;
      let status: keyof typeof STATUS_COLOR = 'none';
      if (inRoute.has(d.id) || dayTrip.has(d.id)) status = ch === 'must' ? 'must' : 'route';
      else if (ch === 'maybe') status = 'maybe';
      else if (excluded.has(d.id) || ch === 'like' || ch === 'must') status = plan ? 'excluded' : ch === 'must' ? 'must' : 'like';
      else if (ch === 'nope') status = 'nope';
      const idx = plan?.stops.findIndex((x) => x.id === d.id) ?? -1;
      const rv = s.reviews.filter((r) => r.destId === d.id);
      const ours = rv.length ? ` ★${(rv.reduce((a, r) => a + r.rating, 0) / rv.length).toFixed(1)}` : '';
      const r = status === 'none' ? (rv.length ? 7 : 4) : 8;
      const mk = L.circleMarker([d.lat, d.lng], {
        radius: r, color: rv.length ? '#e8b100' : '#fff', weight: rv.length ? 3 : 2, fillColor: STATUS_COLOR[status], fillOpacity: status === 'none' ? 0.7 : 1,
      });
      const mi = maybeInfo.get(d.id);
      const label = (idx >= 0 ? `${idx + 1}. ${d.he}` : d.he) + ours;
      const extra = mi ? `<br>להוספה: +${mi.addDays} ימים, +${money(mi.addCost)}` : status === 'excluded' ? '<br>לא שובץ — ראו הסבר במסלול' : dayTrip.has(d.id) ? '<br>טיול יום מבסיס במסלול' : '';
      mk.bindTooltip(esc(label) + extra, { direction: 'top', permanent: idx >= 0 && !showAll, className: idx >= 0 ? 'stop-label' : '' });
      mk.bindPopup(`<div dir="rtl"><b>${esc(d.he)}</b><br>${esc(d.en)}${extra}<br><button class="open-dest" data-id="${d.id}">פרטים ובחירה</button></div>`);
      mk.addTo(g);
      if (status !== 'none' && status !== 'nope') pts.push([d.lat, d.lng]);
    }
    clipMarkers.current.clear();
    for (const c of s.clips ?? []) {
      const d = c.destId ? DEST[c.destId] : null;
      const mk = L.marker([c.lat, c.lng], { icon: CLIP_ICON, zIndexOffset: 500 })
        .bindTooltip(`${PLATFORM_HE[c.platform]} · ${esc(c.place)}`, { direction: 'top' })
        .bindPopup(`<div dir="rtl" class="clip-pop"><b>${esc(c.place)}</b>${c.note ? `<p>${esc(c.note)}</p>` : ''}
          <iframe src="${esc(c.embed)}" width="320" height="${embedHeight(c.platform)}" loading="lazy" allowfullscreen allow="autoplay; encrypted-media; picture-in-picture" title="${esc(c.place)}"></iframe>
          <p><a href="${esc(c.url)}" target="_blank" rel="noreferrer">פתיחה ב${PLATFORM_HE[c.platform]}</a>${d ? ` · <button class="open-dest" data-id="${d.id}">${esc(d.he)} – פרטים ובחירה</button>` : ''}</p></div>`, { maxWidth: 340, minWidth: 320 });
      mk.on('popupopen', () => { openClip.current = c.id; });
      mk.on('popupclose', () => { if (!redrawing.current) openClip.current = null; });
      mk.addTo(g);
      clipMarkers.current.set(c.id, mk);
      pts.push([c.lat, c.lng]);
    }
    const sig = pts.map(String).join('|');
    if (pts.length && sig !== fitted.current && !openClip.current) { m.fitBounds(L.latLngBounds(pts), { padding: [40, 40], maxZoom: 7 }); fitted.current = sig; }
    redrawing.current = false;
    if (openClip.current) clipMarkers.current.get(openClip.current)?.openPopup();
  }, [s, plan, showAll]);

  useEffect(() => {
    const g = pickLayer.current; if (!g) return;
    g.clearLayers();
    if (picked) L.marker(picked, { icon: PICK_ICON, interactive: false }).addTo(g);
    el.current?.classList.toggle('picking', !!pickMode);
  }, [picked, pickMode]);

  useEffect(() => {
    if (!focusClip || !map.current) return;
    const mk = clipMarkers.current.get(focusClip.split(':')[0]);
    if (mk) { map.current.setView(mk.getLatLng(), Math.max(map.current.getZoom(), 7), { animate: false }); mk.openPopup(); }
  }, [focusClip, s.clips]);

  useEffect(() => {
    if (focusLeg == null) return;
    const line = legLines.current[focusLeg];
    if (line && map.current) { map.current.fitBounds(line.getBounds(), { padding: [60, 60], maxZoom: 8 }); line.openPopup(); }
  }, [focusLeg]);

  return <div ref={el} className="map" role="region" aria-label="מפת המסלול" />;
}
