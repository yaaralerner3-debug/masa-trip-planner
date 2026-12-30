import Mapbox, { Camera, CircleLayer, LineLayer, MapView, ShapeSource, SymbolLayer } from '@rnmapbox/maps';
import { useEffect, useRef } from 'react';
import { BAR, space, useColors } from '@/theme';
import { openPlace } from './cards';
import type { Pin } from './pin';

/** A public token, made to sit inside an app. It comes from the build, never from the repository. */
const TOKEN = process.env.EXPO_PUBLIC_MAPBOX_TOKEN ?? '';
export const hasSatellite = TOKEN.startsWith('pk.');
if (hasSatellite) { void Mapbox.setAccessToken(TOKEN); Mapbox.setTelemetryEnabled(false); }

/**
 * The pictures come through the Static Tiles API, as Mapbox answers our account "Too Many Requests" on the raw satellite tiles
 * that its own satellite styles ask for. Names come from the streets data, and the sky is what shows around the globe.
 */
const name = ['coalesce', ['get', 'name_en'], ['get', 'name']];
const words = (id: string, layer: string, minzoom: number, size: number, filter?: unknown[]) => ({
  id, type: 'symbol', source: 'names', 'source-layer': layer, minzoom, ...(filter ? { filter } : {}),
  layout: { 'text-field': name, 'text-size': size, 'text-font': ['DIN Pro Medium', 'Arial Unicode MS Regular'], 'text-max-width': 7 },
  paint: { 'text-color': '#ffffff', 'text-halo-color': 'rgba(0,0,0,0.75)', 'text-halo-width': 1.2 },
});
const STYLE = JSON.stringify({
  version: 8,
  glyphs: 'mapbox://fonts/mapbox/{fontstack}/{range}.pbf',
  sources: {
    pictures: { type: 'raster', tiles: [`https://api.mapbox.com/styles/v1/mapbox/satellite-v9/tiles/{z}/{x}/{y}?access_token=${TOKEN}`], tileSize: 512, maxzoom: 19, attribution: '© Mapbox © Maxar' },
    names: { type: 'vector', url: 'mapbox://mapbox.mapbox-streets-v8' },
  },
  fog: { color: '#cfe2ff', 'high-color': '#3d78d8', 'horizon-blend': 0.06, 'space-color': '#0b1026', 'star-intensity': 0.7 },
  layers: [
    { id: 'sea', type: 'background', paint: { 'background-color': '#12263f' } },
    { id: 'pictures', type: 'raster', source: 'pictures' },
    { id: 'roads', type: 'line', source: 'names', 'source-layer': 'road', minzoom: 8, filter: ['match', ['get', 'class'], ['motorway', 'trunk', 'primary', 'secondary'], true, false], paint: { 'line-color': '#ffffff', 'line-opacity': 0.55, 'line-width': 1.2 } },
    words('countries', 'place_label', 1, 13, ['==', ['get', 'class'], 'country']),
    words('towns', 'place_label', 4, 13, ['==', ['get', 'class'], 'settlement']),
    words('villages', 'place_label', 10, 12, ['==', ['get', 'class'], 'settlement_subdivision']),
    words('nature', 'natural_label', 7, 12),
    words('spots', 'poi_label', 14, 12),
  ],
});

const point = (p: Pin) => [p.at[1], p.at[0]];
/** The part of the earth that holds all the pins, as far out as the whole globe. */
function around(l: Pin[]) {
  if (!l.length) return { centerCoordinate: [100, 20], zoomLevel: 1.4 };
  if (l.length === 1) return { centerCoordinate: point(l[0]), zoomLevel: 9 };
  const lat = l.map((p) => p.at[0]), lon = l.map((p) => p.at[1]), span = Math.max(Math.max(...lon) - Math.min(...lon), (Math.max(...lat) - Math.min(...lat)) * 1.6, 0.05);
  return { centerCoordinate: [(Math.min(...lon) + Math.max(...lon)) / 2, (Math.min(...lat) + Math.max(...lat)) / 2], zoomLevel: Math.max(1.2, Math.min(12, Math.log2(360 / span) - 0.4)) };
}

/** Mapbox satellite with names, a globe when far enough. It needs internet, so the drawn map is one tap away. */
export function Satellite({ list, line, focus, small }: { list: Pin[]; line: Pin[]; focus?: Pin; /** Inside a page: it stays still unless opened, so the page scrolls under the finger. */ small?: 'still' | 'move' }) {
  const c = useColors(), camera = useRef<Camera>(null), source = useRef<ShapeSource>(null), shown = focus ? [focus] : list, ids = shown.map((p) => p.id).join();
  // A new layer moves the same map, instead of drawing a new one.
  useEffect(() => { camera.current?.setCamera({ ...around(shown), animationDuration: 600 }); }, [ids]); // eslint-disable-line react-hooks/exhaustive-deps
  const points: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: list.map((p) => ({ type: 'Feature', id: p.id, properties: { pin: p.id, name: p.badge ? `${p.name} · ${p.badge}` : p.name }, geometry: { type: 'Point', coordinates: point(p) } })) };
  /** A bunch opens up, a single pin opens its page. */
  const press = async (f: GeoJSON.Feature) => {
    if (f.properties?.cluster) {
      const zoom = await source.current?.getClusterExpansionZoom(f as never);
      camera.current?.setCamera({ centerCoordinate: (f.geometry as GeoJSON.Point).coordinates, zoomLevel: (zoom ?? 8) + 0.3, animationDuration: 500 });
    } else { const p = list.find((x) => x.id === f.properties?.pin); if (p) openPlace(p.place.id); }
  };
  return (
    <MapView style={{ flex: 1 }} styleJSON={STYLE} projection="globe" scaleBarEnabled={false} logoPosition={{ bottom: small ? space.s : BAR, left: space.l }} attributionPosition={{ bottom: small ? space.s : BAR, right: space.l }} scrollEnabled={small !== 'still'} zoomEnabled={small !== 'still'} rotateEnabled={!small} pitchEnabled={!small}>
      <Camera ref={camera} defaultSettings={around(shown)} />
      {line.length > 1 ? <ShapeSource id="route" shape={{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: line.map(point) } }}><LineLayer id="route-line" style={{ lineColor: '#ffffff', lineWidth: 2, lineDasharray: [2, 1.5] }} /></ShapeSource> : null}
      <ShapeSource id="pins" ref={source} shape={points} cluster clusterRadius={44} clusterMaxZoomLevel={12} onPress={(e) => { if (e.features[0]) void press(e.features[0]); }}>
        <CircleLayer id="bunch" filter={['has', 'point_count']} style={{ circleColor: c.deep, circleRadius: 19, circleStrokeColor: '#ffffff', circleStrokeWidth: 2.5 }} />
        <SymbolLayer id="bunch-count" filter={['has', 'point_count']} style={{ textField: ['get', 'point_count_abbreviated'], textColor: '#ffffff', textSize: 14, textAllowOverlap: true }} />
        <CircleLayer id="one" filter={['!', ['has', 'point_count']]} style={{ circleColor: c.deep, circleRadius: 10, circleStrokeColor: '#ffffff', circleStrokeWidth: 3 }} />
        <SymbolLayer id="one-name" filter={['!', ['has', 'point_count']]} style={{ textField: ['get', 'name'], textColor: '#ffffff', textHaloColor: '#10201a', textHaloWidth: 1.4, textSize: 13, textOffset: [0, 1.4], textAnchor: 'top' }} />
      </ShapeSource>
    </MapView>
  );
}
