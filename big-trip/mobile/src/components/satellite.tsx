import MapView, { Marker, Polyline } from 'react-native-maps';
import { useColors } from '@/theme';
import { openPlace } from './cards';
import type { Pin } from './pin';

/** Apple's satellite map. It needs internet, so the drawn map stays the default. */
export function Satellite({ list, line, focus }: { list: Pin[]; line: Pin[]; focus?: Pin }) {
  const c = useColors(), point = (p: Pin) => ({ latitude: p.at[0], longitude: p.at[1] });
  return (
    <MapView style={{ flex: 1 }} mapType="hybrid" showsUserLocation={false} initialRegion={focus ? { ...point(focus), latitudeDelta: 1.5, longitudeDelta: 1.5 } : { latitude: 20, longitude: 110, latitudeDelta: 60, longitudeDelta: 60 }}>
      {list.map((p) => <Marker key={p.id} coordinate={point(p)} title={p.badge ? `${p.name}, ${p.badge} מתוך 5` : p.name} pinColor={c.deep} onCalloutPress={() => openPlace(p.place.id)} />)}
      {line.length > 1 ? <Polyline coordinates={line.map(point)} strokeColor="#fff" strokeWidth={2} /> : null}
    </MapView>
  );
}
