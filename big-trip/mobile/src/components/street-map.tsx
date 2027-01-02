import { getForegroundPermissionsAsync } from 'expo-location';
import { useEffect, useRef, useState } from 'react';
import { useColorScheme, useWindowDimensions, View } from 'react-native';
import MapView, { Marker, Polyline, type MapViewProps, type Region } from 'react-native-maps';
import { CLOSE, group } from '@/engine/map-view';
import { BAR, space, useColors } from '@/theme';
import type { SpotKind } from '@/engine/spots';
import { openPlace } from './cards';
import type { Pin } from './pin';
import { PinFace } from './pin-face';
import type { Satellite } from './satellite';
import { SpotDisc, spotInk } from './spot-face';
import { T } from './ui';

const at = (p: Pin) => ({ latitude: p.at[0], longitude: p.at[1] });
/** The part of the earth that holds all the pins. One pin alone gets its city around it. */
function around(l: Pin[]): Region {
  if (!l.length) return { latitude: 20, longitude: 100, latitudeDelta: 90, longitudeDelta: 90 };
  if (l.length === 1) return { ...at(l[0]), latitudeDelta: 0.09, longitudeDelta: 0.09 };
  const lat = l.map((p) => p.at[0]), lon = l.map((p) => p.at[1]), [a, b, c, d] = [Math.min(...lat), Math.max(...lat), Math.min(...lon), Math.max(...lon)];
  return { latitude: (a + b) / 2, longitude: (c + d) / 2, latitudeDelta: Math.min(120, Math.max(0.05, (b - a) * 1.5)), longitudeDelta: Math.min(160, Math.max(0.05, (d - c) * 1.3)) };
}

type Own = NonNullable<MapViewProps['pointsOfInterestFilter']>;
/** What Apple calls the same kinds of places, so that a layer keeps only its kind: ours and theirs. */
const OWN: Record<SpotKind, Own> = {
  stay: ['hotel', 'campground'], food: ['restaurant', 'cafe', 'bakery', 'foodMarket', 'brewery', 'winery'], shop: ['store', 'foodMarket'], saved: [],
  sight: ['museum', 'landmark', 'nationalMonument', 'castle', 'fortress', 'beach', 'nationalPark', 'park', 'hiking', 'aquarium', 'zoo', 'marina', 'theater'],
};

/** Apple's own map: streets, buildings and the places Apple knows, with our points on top. Free and without a key, but it needs internet. */
export function StreetMap({ list, points, line, focus, open, onOpen, onClose, own = 'all' }: Omit<Parameters<typeof Satellite>[0], 'small'> & { /** Which of Apple's places stay: all of them, or only these kinds. */ own?: 'all' | SpotKind[] }) {
  const c = useColors(), night = useColorScheme() === 'dark', { width } = useWindowDimensions(), map = useRef<MapView>(null), shown = focus ? [focus] : line.length ? line : list, theirs = own === 'all' ? [] : [...new Set(own.flatMap((k) => OWN[k]))], ids = shown.map((p) => p.id).join();
  const [seen, setSeen] = useState<Region>(() => around(shown)), [me, setMe] = useState(false), first = useRef(true);
  // The blue dot shows only for someone who already allowed it in "what is around me". Nothing is asked here.
  useEffect(() => { void getForegroundPermissionsAsync().then((p) => setMe(p.granted)).catch(() => {}); }, []);
  useEffect(() => { if (first.current) first.current = false; else map.current?.animateToRegion(around(shown), 600); }, [ids]); // eslint-disable-line react-hooks/exhaustive-deps
  const k = width / seen.longitudeDelta, zoom = Math.log2((k * 360) / 512);
  const inside = (p: Pin) => Math.abs(p.at[0] - seen.latitude) < seen.latitudeDelta * 0.6 && Math.abs(p.at[1] - seen.longitude) < seen.longitudeDelta * 0.6;
  const close = !!points && (points.always || zoom >= CLOSE), dots = close ? points.list.filter(inside) : [], covered = new Set(points?.always ? [] : dots.map((p) => p.place?.id));
  const many = <X extends { items: Pin[] }>(l: X[], most: number) => l.sort((a, b) => b.items.length - a.items.length).slice(0, most);
  const groups = many(group(list.filter((p) => (zoom < 4 || inside(p)) && !covered.has(p.id)), k, 62), 45), near = many(group(dots, k, zoom > 15 ? 34 : 50), 60);
  const into = (p: Pin) => map.current?.animateToRegion({ ...at(p), latitudeDelta: seen.latitudeDelta / 4, longitudeDelta: seen.longitudeDelta / 4 }, 500);
  return (
    <MapView ref={map} style={{ flex: 1 }} initialRegion={around(shown)} userInterfaceStyle={night ? 'dark' : 'light'} showsPointsOfInterests={own === 'all'} pointsOfInterestFilter={theirs} showsBuildings showsCompass={false} showsUserLocation={me} mapPadding={{ top: 0, left: space.s, right: space.s, bottom: BAR }}
      onPress={(e) => { if (e.nativeEvent.action !== 'marker-press') onOpen?.([]); }}
      onRegionChangeComplete={(r) => { setSeen(r); onClose?.(Math.log2(((width / r.longitudeDelta) * 360) / 512) >= CLOSE); }}>
      {line.length > 1 ? <Polyline coordinates={line.map(at)} strokeColor={c.good} strokeWidth={3} lineDashPattern={[8, 6]} /> : null}
      {groups.map((g) => {
        const p = g.items[0], one = g.items.length === 1, named = one && zoom > 5;
        return (
          <Marker key={p.id} coordinate={at(p)} centerOffset={{ x: 0, y: named ? 9 : 0 }} accessibilityLabel={one ? p.name : `${g.items.length} מקומות ליד ${p.name}`} onPress={() => { if (!one) into(p); else if (p.place) openPlace(p.place.id); }}>
            <View collapsable={false} style={{ alignItems: 'center' }}><PinFace items={g.items} />{named ? <T kind="tiny" center lines={1} style={{ maxWidth: 120, height: 18, textShadowColor: c.card, textShadowRadius: 4 }}>{p.name}</T> : null}</View>
          </Marker>
        );
      })}
      {near.map((g) => {
        const p = g.items[0], one = g.items.length === 1, named = one && zoom > 11.5;
        return (
          <Marker key={`p${p.id}`} coordinate={at(p)} centerOffset={{ x: 0, y: named ? 9 : 0 }} zIndex={2} accessibilityLabel={one ? p.name : `${g.items.length} נקודות ליד ${p.name}`} onPress={() => { if (!one && zoom < 17) into(p); else onOpen?.(g.items); }}>
            <View collapsable={false} style={{ alignItems: 'center' }}><SpotDisc items={g.items} on={open?.some((o) => g.items.some((x) => x.id === o.id))} />{named ? <T kind="tiny" center lines={1} style={{ color: spotInk(p, night), maxWidth: 130, height: 18, textShadowColor: night ? '#000' : '#fff', textShadowRadius: 4 }}>{p.name}</T> : null}</View>
          </Marker>
        );
      })}
    </MapView>
  );
}
