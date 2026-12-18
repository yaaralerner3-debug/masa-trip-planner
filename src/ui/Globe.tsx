import { useEffect, useRef, useState } from 'react';
import type { GeoJSONSource, Map as MlMap, Marker as MlMarker } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { AppState, Plan } from '../types';
import { DEST, PLACES, DEFAULT_REGIONS } from '../data';
import { destPoint, homePoint } from '../engine/transport';
import { legPopup, STATUS_COLOR } from './MapView';

/**
 * 3D satellite globe — free, no account, no API key:
 *  - MapLibre GL (open source) with globe projection
 *  - Imagery: Sentinel-2 cloudless by EOX (CC BY-NC-SA 4.0 — fine for this personal, non-commercial app)
 *  - Elevation: AWS Open Data terrain tiles (Terrarium encoding) for 3D mountains
 * Hebrew labels are DOM markers (vector glyph servers don't ship Hebrew).
 */

const MODE_COLOR: Record<string, string> = { bus: '#3b82f6', train: '#14b8a6', boat: '#22d3ee', jeep: '#d97706', flight: '#a78bfa', longhaul: '#a78bfa' };

export function webglOk(): boolean {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

export function Globe({ s, plan, onOpen, onLegLock }: {
  s: AppState; plan: Plan | null; onOpen: (id: string) => void; onLegLock: (key: string, mode: string, price: number) => void;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<MlMap | null>(null);
  const markers = useRef(new Map<string, MlMarker>());
  const [ready, setReady] = useState(false);
  const [err, setErr] = useState('');
  const cb = useRef({ onOpen, onLegLock, s });
  cb.current = { onOpen, onLegLock, s };
  const planRef = useRef(plan); planRef.current = plan;

  // ---- init once
  useEffect(() => {
    let dead = false;
    (async () => {
      const ml = await import('maplibre-gl');
      if (dead || !el.current) return;
      const m = new ml.Map({
        container: el.current,
        center: [100, 15], zoom: 1.6, pitch: 0, maxPitch: 75,
        attributionControl: { compact: true },
        style: {
          version: 8,
          projection: { type: 'globe' },
          sky: { 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 5, 1, 7, 0] },
          sources: {
            sat: {
              type: 'raster', tileSize: 256, maxzoom: 15,
              tiles: ['https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2020_3857/default/g/{z}/{y}/{x}.jpg'],
              attribution: '<a href="https://s2maps.eu" target="_blank" rel="noreferrer">Sentinel-2 cloudless – s2maps.eu by EOX IT Services GmbH</a> (Contains modified Copernicus Sentinel data 2020)',
            },
            dem: {
              type: 'raster-dem', encoding: 'terrarium', tileSize: 256, maxzoom: 14,
              tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
              attribution: 'Terrain: <a href="https://registry.opendata.aws/terrain-tiles/" target="_blank" rel="noreferrer">AWS Terrain Tiles</a>',
            },
          },
          layers: [{ id: 'sat', type: 'raster', source: 'sat' }],
        },
      });
      m.addControl(new ml.NavigationControl({ visualizePitch: true }), 'top-left');
      // Tile hiccups (one image failing to load) are not fatal — only report real map failures.
      m.on('error', (e) => { const ev = e as unknown as { sourceId?: string; tile?: unknown }; if (ev.sourceId || ev.tile) return; setErr(String(e.error?.message ?? '')); });
      m.on('load', () => {
        el.current?.querySelector('.maplibregl-compact-show')?.classList.remove('maplibregl-compact-show');
        m.setTerrain({ source: 'dem', exaggeration: 1.4 });
        m.addSource('places', { type: 'geojson', data: { type: 'FeatureCollection', features: [] }, cluster: true, clusterRadius: 60, clusterMaxZoom: 7 });
        m.addSource('legs', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        m.addLayer({ id: 'legs-glow', type: 'line', source: 'legs', paint: { 'line-color': '#fff', 'line-width': 6, 'line-opacity': 0.35 }, layout: { 'line-cap': 'round' } });
        m.addLayer({ id: 'legs', type: 'line', source: 'legs', paint: { 'line-color': ['get', 'color'], 'line-width': 3, 'line-dasharray': [2, 1.5] }, layout: { 'line-cap': 'round' } });
        // invisible circles so clusters/points are queryable; the visuals are DOM markers
        m.addLayer({ id: 'places-hit', type: 'circle', source: 'places', paint: { 'circle-radius': 1, 'circle-opacity': 0 } });
        m.on('click', 'legs', (e) => {
          const i = Number(e.features?.[0]?.properties?.i); const l = planRef.current?.legs[i];
          if (!l) return;
          const node = document.createElement('div'); node.innerHTML = legPopup(l, cb.current.s);
          node.querySelector<HTMLButtonElement>('.lock-leg')?.addEventListener('click', (ev) => {
            const b = ev.currentTarget as HTMLButtonElement; cb.current.onLegLock(b.dataset.key!, b.dataset.mode!, Number(b.dataset.price));
          });
          new ml.Popup({ maxWidth: '320px' }).setLngLat(e.lngLat).setDOMContent(node).addTo(m);
        });
        m.on('mouseenter', 'legs', () => { m.getCanvas().style.cursor = 'pointer'; });
        m.on('mouseleave', 'legs', () => { m.getCanvas().style.cursor = ''; });
        m.on('render', () => syncMarkers(m, ml));
        setReady(true);
      });
      map.current = m;
    })().catch((e) => setErr(String(e)));
    return () => { dead = true; map.current?.remove(); map.current = null; markers.current.clear(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- data
  useEffect(() => {
    const m = map.current; if (!m || !ready) return;
    const regions = s.profile.regions ?? DEFAULT_REGIONS;
    const stopIdx = new Map(plan?.stops.map((st, i) => [st.id, i + 1]) ?? []);
    const feats = PLACES.filter((d) => regions.includes(d.region) && !d.base).map((d) => {
      const c = s.choices[d.id];
      const status = stopIdx.has(d.id) ? 'route' : c ?? 'none';
      return { type: 'Feature' as const, geometry: { type: 'Point' as const, coordinates: [d.lng, d.lat] }, properties: { id: d.id, he: d.he, status, n: stopIdx.get(d.id) ?? 0 } };
    });
    (m.getSource('places') as GeoJSONSource).setData({ type: 'FeatureCollection', features: feats });
    const pt = (id: string) => (id === 'home' ? homePoint(s.profile) : destPoint(DEST[id]));
    const legs = (plan?.legs ?? []).filter((l) => l.chosen.mode !== 'longhaul').map((l) => {
      const a = pt(l.from), b = pt(l.to);
      return { type: 'Feature' as const, geometry: { type: 'LineString' as const, coordinates: [[a.lng, a.lat], [b.lng, b.lat]] }, properties: { i: plan!.legs.indexOf(l), color: MODE_COLOR[l.chosen.mode] ?? '#fff' } };
    });
    (m.getSource('legs') as GeoJSONSource).setData({ type: 'FeatureCollection', features: legs });
    markers.current.forEach((mk) => mk.remove()); markers.current.clear();
    m.triggerRepaint();
  }, [s.choices, s.profile, plan, ready]);

  function syncMarkers(m: MlMap, ml: typeof import('maplibre-gl')) {
    if (!m.isSourceLoaded('places')) return;
    const seen = new Set<string>();
    for (const f of m.querySourceFeatures('places')) {
      const p = f.properties as Record<string, unknown>;
      const [lng, lat] = (f.geometry as GeoJSON.Point).coordinates;
      const key = p.cluster ? 'c' + p.cluster_id : 'p' + p.id;
      if (seen.has(key)) continue; seen.add(key);
      let mk = markers.current.get(key);
      if (!mk) {
        const node = document.createElement('button');
        node.type = 'button';
        if (p.cluster) {
          const n = Number(p.point_count);
          node.className = 'g-cluster'; node.textContent = String(n);
          node.style.setProperty('--sz', `${Math.min(54, 26 + Math.sqrt(n) * 4)}px`);
          node.setAttribute('aria-label', `${n} מקומות, לחצו להתקרבות`);
          node.onclick = () => (m.getSource('places') as GeoJSONSource).getClusterExpansionZoom(Number(p.cluster_id)).then((z) => m.easeTo({ center: [lng, lat], zoom: z + 0.3 }));
        } else {
          const st = String(p.status) as keyof typeof STATUS_COLOR;
          node.className = `g-pin g-${st}`; node.style.setProperty('--c', STATUS_COLOR[st] ?? STATUS_COLOR.none);
          node.innerHTML = `<i>${Number(p.n) || ''}</i><span>${String(p.he).replace(/[<>&]/g, '')}</span>`;
          node.setAttribute('aria-label', String(p.he));
          node.onclick = () => cb.current.onOpen(String(p.id));
        }
        mk = new ml.Marker({ element: node, anchor: p.cluster ? 'center' : 'bottom' }).setLngLat([lng, lat]).addTo(m);
        markers.current.set(key, mk);
      }
    }
    for (const [k, mk] of markers.current) if (!seen.has(k)) { mk.remove(); markers.current.delete(k); }
    // Hide markers on the far side of the globe (DOM markers aren't occluded automatically).
    const c = m.getCenter(); const rad = Math.PI / 180;
    const limit = m.getZoom() < 5 ? 80 : 180;
    for (const mk of markers.current.values()) {
      const p = mk.getLngLat();
      const cos = Math.sin(c.lat * rad) * Math.sin(p.lat * rad) + Math.cos(c.lat * rad) * Math.cos(p.lat * rad) * Math.cos((p.lng - c.lng) * rad);
      const ang = Math.acos(Math.max(-1, Math.min(1, cos))) / rad;
      mk.getElement().style.visibility = ang > limit ? 'hidden' : '';
    }
  }

  const tilt = () => { const m = map.current; if (m) m.easeTo({ pitch: m.getPitch() > 20 ? 0 : 60, duration: 800 }); };

  return (
    <div className="globe-wrap">
      <div ref={el} className="globe" role="application" aria-label="מפת לוויין תלת־ממדית" />
      <button type="button" className="g-tilt" onClick={tilt}>⛰️ הטיה תלת־ממדית</button>
      {err && <p className="g-err" role="status">המפה לא נטענה: {err}</p>}
    </div>
  );
}
