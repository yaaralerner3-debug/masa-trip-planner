import { useEffect, useRef } from 'react';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { BAR, useColors } from '@/theme';
import { openPlace } from './cards';
import type { Pin } from './pin';

const point = (p: Pin) => ({ latitude: p.at[0], longitude: p.at[1] });
/** The part of the earth that holds all the pins, with some air around them. */
function around(l: Pin[]) {
  if (!l.length) return { latitude: 20, longitude: 100, latitudeDelta: 70, longitudeDelta: 70 };
  const lat = l.map((p) => p.at[0]), lon = l.map((p) => p.at[1]), mid = (a: number[]) => (Math.min(...a) + Math.max(...a)) / 2, span = (a: number[]) => Math.min(120, Math.max(1.5, (Math.max(...a) - Math.min(...a)) * 1.4));
  return { latitude: mid(lat), longitude: mid(lon), latitudeDelta: span(lat), longitudeDelta: span(lon) };
}

/** Apple's satellite map, a globe when far enough. It needs internet, so the drawn map is one tap away. */
export function Satellite({ list, line, focus }: { list: Pin[]; line: Pin[]; focus?: Pin }) {
  const c = useColors(), map = useRef<MapView>(null), shown = focus ? [focus] : list, ids = shown.map((p) => p.id).join();
  // A new layer moves the same map, instead of drawing a new one.
  useEffect(() => { map.current?.animateToRegion(around(shown), 500); }, [ids]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <MapView ref={map} style={{ flex: 1 }} mapType="hybridFlyover" showsUserLocation={false} initialRegion={around(shown)} mapPadding={{ top: 0, left: 0, right: 0, bottom: BAR }}>
      {list.map((p) => <Marker key={p.id} coordinate={point(p)} title={p.badge ? `${p.name}, ${p.badge} מתוך 5` : p.name} description="לחיצה כאן פותחת" pinColor={c.deep} onCalloutPress={() => openPlace(p.place.id)} />)}
      {line.length > 1 ? <Polyline coordinates={line.map(point)} strokeColor="#fff" strokeWidth={2} /> : null}
    </MapView>
  );
}
