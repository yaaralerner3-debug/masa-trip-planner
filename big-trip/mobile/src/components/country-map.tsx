import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform, useWindowDimensions, View } from 'react-native';
import { radius, space } from '@/theme';
import { placesOf } from '@/engine/catalog';
import { placePin } from './pin';
import { RouteSketch } from './route-sketch';
import { hasSatellite, Satellite } from './satellite';
import { Chip, T, Wrap } from './ui';

/** All the places of one country on a small satellite map. The drawn one stands in without a key or without internet. */
export function CountryMap({ id, name }: { id: string; name: string }) {
  const places = useMemo(() => placesOf(id), [id]), pins = useMemo(() => places.map(placePin), [places]), ids = useMemo(() => places.map((p) => p.id), [places]);
  const real = hasSatellite && Platform.OS !== 'web', { width } = useWindowDimensions();
  const [sat, setSat] = useState(real), [big, setBig] = useState(false), w = width - space.l * 2, h = big ? 460 : 220;
  if (!pins.length) return null;
  return (
    <View style={{ marginHorizontal: space.l, marginBottom: space.l, gap: space.s }}>
      <View style={{ height: h, borderRadius: radius.l, overflow: 'hidden' }}>
        {sat ? <Satellite list={pins} line={[]} small={big ? 'move' : 'still'} /> : <RouteSketch ids={ids} width={w} height={h} dotsOnly label={`מפה של ${name} עם ${pins.length} המקומות`} />}
      </View>
      <Wrap>
        <Chip title={big ? 'להקטין' : 'להגדיל'} onPress={() => setBig(!big)} />
        {real ? <Chip title={sat ? 'מפה מצוירת' : 'לוויין'} onPress={() => setSat(!sat)} /> : null}
        <Chip title="למפה המלאה" onPress={() => router.navigate('/map')} />
      </Wrap>
      <T kind="tiny" color="soft">{sat ? 'לוחצים על נקודה כדי לפתוח את המקום. הלוויין צריך אינטרנט.' : real ? 'עובדת גם בלי אינטרנט.' : 'מפה מצוירת. הלוויין מופיע באייפון.'}</T>
    </View>
  );
}
