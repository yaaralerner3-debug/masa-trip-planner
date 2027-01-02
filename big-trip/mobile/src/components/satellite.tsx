import Mapbox, { Camera, LineLayer, MapView, MarkerView, ShapeSource } from '@rnmapbox/maps';
import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { CLOSE, group } from '@/engine/map-view';
import { BAR, space } from '@/theme';
import { openPlace } from './cards';
import type { Pin } from './pin';
import { PinFace } from './pin-face';
import { SpotFace } from './spot-face';
import { T } from './ui';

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
  if (l.length === 1) return { centerCoordinate: point(l[0]), zoomLevel: 11 };
  const lat = l.map((p) => p.at[0]), lon = l.map((p) => p.at[1]), span = Math.max(Math.max(...lon) - Math.min(...lon), (Math.max(...lat) - Math.min(...lat)) * 1.6, 0.05);
  return { centerCoordinate: [(Math.min(...lon) + Math.max(...lon)) / 2, (Math.min(...lat) + Math.max(...lat)) / 2], zoomLevel: Math.max(1.2, Math.min(12, Math.log2(360 / span) - 0.4)) };
}

/** Mapbox satellite with names, a globe when far enough. It needs internet, so the drawn map is one tap away. */
export function Satellite({ list, points, line, focus, small, open, onOpen, onClose }: { list: Pin[]; /** Exact points: hotels, food, shops, attractions. Seen from close up, or from any distance when they stand alone. */ points?: { list: Pin[]; always?: boolean }; line: Pin[]; focus?: Pin; open?: Pin[]; onOpen?: (items: Pin[]) => void; onClose?: (close: boolean) => void; /** Inside a page: it stays still unless opened, so the page scrolls under the finger. */ small?: 'still' | 'move' }) {
  const camera = useRef<Camera>(null), shown = focus ? [focus] : line.length ? line : list, ids = shown.map((p) => p.id).join();
  /** What is on screen now: how close, and the corners. */
  const [seen, setSeen] = useState<{ zoom: number; ne?: number[]; sw?: number[] }>(() => ({ zoom: around(shown).zoomLevel }));
  // A new layer moves the same map, instead of drawing a new one.
  useEffect(() => { camera.current?.setCamera({ ...around(shown), animationDuration: 600 }); }, [ids]); // eslint-disable-line react-hooks/exhaustive-deps
  // Far out the globe has no corners to speak of. Close in, only what is on screen gets a picture, so the map stays light.
  const inside = (p: Pin) => { const { zoom, ne, sw } = seen; return zoom < 4 || !ne || !sw || ne[0] < sw[0] || (p.at[0] <= ne[1] && p.at[0] >= sw[1] && p.at[1] <= ne[0] && p.at[1] >= sw[0]); };
  const close = !!points && (points.always || seen.zoom >= CLOSE), dots = close ? points.list.filter(inside) : [], covered = new Set(points?.always ? [] : dots.map((p) => p.place?.id));
  // Close up, the points of a city take the place of its picture.
  const groups = group(list.filter((p) => inside(p) && !covered.has(p.id)), (512 * 2 ** seen.zoom) / 360, 62).sort((a, b) => b.items.length - a.items.length).slice(0, 45);
  const near = group(dots, (512 * 2 ** seen.zoom) / 360, 50).sort((a, b) => b.items.length - a.items.length).slice(0, 60);
  /** A bunch opens up, a single pin opens its page. */
  const press = (items: Pin[]) => {
    if (items.length > 1) camera.current?.setCamera({ centerCoordinate: point(items[0]), zoomLevel: seen.zoom + 2, animationDuration: 500 });
    else if (items[0].place) openPlace(items[0].place.id);
  };
  /** A bunch of points opens up too, until they stand on the same spot. Then all of them are listed. */
  const pressPoint = (items: Pin[]) => { if (items.length > 1 && seen.zoom < 17) camera.current?.setCamera({ centerCoordinate: point(items[0]), zoomLevel: seen.zoom + 2, animationDuration: 500 }); else onOpen?.(items); };
  return (
    <MapView style={{ flex: 1 }} styleJSON={STYLE} projection="globe" scaleBarEnabled={false} logoPosition={{ bottom: small ? space.s : BAR, left: space.l }} attributionPosition={{ bottom: small ? space.s : BAR, left: space.l + 92 }} scrollEnabled={small !== 'still'} zoomEnabled={small !== 'still'} rotateEnabled={!small} pitchEnabled={!small}
      onPress={() => onOpen?.([])} onMapIdle={(e) => { onClose?.(e.properties.zoom >= CLOSE); setSeen({ zoom: e.properties.zoom, ne: e.properties.bounds.ne, sw: e.properties.bounds.sw }); }}>
      <Camera ref={camera} defaultSettings={around(shown)} />
      {line.length > 1 ? <ShapeSource id="route" shape={{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: line.map(point) } }}><LineLayer id="route-line" style={{ lineColor: '#ffffff', lineWidth: 2, lineDasharray: [2, 1.5] }} /></ShapeSource> : null}
      {groups.map((g) => {
        const first = g.items[0], many = g.items.length > 1;
        return (
          <MarkerView key={first.id} coordinate={point(first)} allowOverlap>
            <View collapsable={false} style={{ alignItems: 'center' }}>
              <Pressable accessibilityRole="button" accessibilityLabel={many ? `${g.items.length} מקומות ליד ${first.name}` : first.name} onPress={() => press(g.items)}><PinFace items={g.items} /></Pressable>
              {!many && seen.zoom > 5 ? <T kind="tiny" color="#fff" center lines={1} style={{ maxWidth: 120, textShadowColor: '#000', textShadowRadius: 4 }}>{first.name}</T> : null}
            </View>
          </MarkerView>
        );
      })}
      {near.map((g) => {
        const first = g.items[0], many = g.items.length > 1;
        return (
          <MarkerView key={`p${first.id}`} coordinate={point(first)} allowOverlap>
            <View collapsable={false} style={{ alignItems: 'center' }}>
              <Pressable accessibilityRole="button" accessibilityLabel={many ? `${g.items.length} נקודות ליד ${first.name}` : first.name} onPress={() => pressPoint(g.items)}><SpotFace items={g.items} on={open?.some((p) => g.items.some((x) => x.id === p.id))} /></Pressable>
              {!many && seen.zoom > 11.5 ? <T kind="tiny" color="#fff" center lines={1} style={{ maxWidth: 120, textShadowColor: '#000', textShadowRadius: 4 }}>{first.name}</T> : null}
            </View>
          </MarkerView>
        );
      })}
    </MapView>
  );
}
