import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { country, place, type Place } from '@/engine/catalog';
import { countDays } from '@/engine/dates';
import { formatPrice, formatRange, legKey, modeName, pick, ways } from '@/engine/ways';
import { updateRoute, useMe, useStore } from '@/state/store';
import { addStop, removeStop } from '@/engine/route';
import { lift, radius, space, useColors } from '@/theme';
import { tell } from '@/utils/ask';
import { Icon } from './icon';
import { Button, Photo, RoundButton, Shade, T, touch } from './ui';

export const openPlace = (id: string) => router.push({ pathname: '/place/[id]', params: { id } });
export const openCountry = (id: string) => router.push({ pathname: '/country/[id]', params: { id } });
export const openWay = (a: string, b: string) => router.push({ pathname: '/way/[id]', params: { id: legKey(a, b) } });
const paintOf = (id: string) => id.toLowerCase();
/** A place without a photo of its own shows the painting of its country. */
export const coverOf = (p: Place) => p.photos[0] ?? paintOf(p.country);

export function useInRoute(id: string) {
  const i = useStore().route.stops.findIndex((s) => s.id === id);
  const toggle = () => updateRoute((r) => {
    if (i < 0) return addStop(r, id);
    if (r.stops[i].locked) { tell('המקום נעול', 'קודם לפתוח אותו במסלול.'); return r; }
    return removeStop(r, i);
  });
  return [i >= 0, toggle] as const;
}
export function AddButton({ id, small }: { id: string; small?: boolean }) {
  const [on, toggle] = useInRoute(id);
  return <Button small={small} soft={on} icon={on ? 'check' : 'plus'} title={on ? 'במסלול' : 'להוסיף למסלול'} label={`${on ? 'להוציא מהמסלול' : 'להוסיף למסלול'}: ${place(id)?.name}`} onPress={toggle} />;
}

/** Big picture card of a place. The plus is separate, so a tap on the card only opens it. */
export function PlaceCard({ p, width, showCountry }: { p: Place; width?: number; showCountry?: boolean }) {
  const c = useColors(), [on, toggle] = useInRoute(p.id);
  return (
    <View style={[{ width, borderRadius: radius.l, borderCurve: 'continuous', backgroundColor: c.card, marginBottom: space.m }, lift]}>
      <Pressable accessibilityRole="button" accessibilityLabel={p.name} onPress={() => { touch(); openPlace(p.id); }} style={{ borderRadius: radius.l, borderCurve: 'continuous', overflow: 'hidden' }}>
        <Photo name={coverOf(p)} style={{ height: 190 }} />
        <View style={{ position: 'absolute', height: 190, start: 0, end: 0, justifyContent: 'flex-end', padding: space.l }}><Shade /><T kind="h2" color="#fff" lines={2}>{p.name}</T></View>
        <View style={{ padding: space.l, gap: 4 }}>
          <T kind="small" lines={3}>{p.deep?.lead ?? p.about}</T>
          <T kind="tiny" color="soft">{[showCountry ? country(p.country)?.name : '', `מומלץ ${countDays(p.days[1])}`, `${p.sights.length} אטרקציות`].filter(Boolean).join(' · ')}</T>
        </View>
      </Pressable>
      <View style={{ position: 'absolute', top: space.m, end: space.m }}><RoundButton dark={!on} on={on} icon={on ? 'check' : 'plus'} label={`${on ? 'להוציא מהמסלול' : 'להוסיף למסלול'}: ${p.name}`} onPress={toggle} /></View>
    </View>
  );
}

export function CountryCard({ id, width }: { id: string; width: number }) {
  const c = country(id)!, days = useStore().route.stops.filter((s) => place(s.id)?.country === id).reduce((n, s) => n + s.days, 0);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={c.name} onPress={() => { touch(); openCountry(id); }} style={({ pressed }) => [{ width, height: 172, borderRadius: radius.l, borderCurve: 'continuous', overflow: 'hidden', opacity: pressed ? 0.85 : 1 }]}>
      <Photo name={paintOf(id)} style={{ position: 'absolute', top: 0, bottom: 0, start: 0, end: 0 }} /><Shade from={0.3} />
      <View style={{ flex: 1, justifyContent: 'flex-end', padding: space.m }}>
        <T kind="h3" color="#fff" lines={2}>{c.name}</T>
        {days ? <T kind="tiny" color="#fff">{countDays(days)} במסלול</T> : null}
      </View>
    </Pressable>
  );
}

/** One line between two stops: what to take, how long, how much. */
export function WayLine({ a, b }: { a: Place; b: Place }) {
  const c = useColors(), me = useMe(), chosen = useStore().route.way[legKey(a.id, b.id)];
  const list = ways(a, b, me.taste), w = pick(list, chosen), night = list.find((x) => x.night && x !== w);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`איך מגיעים מ${a.name} ל${b.name}`} onPress={() => { touch(); openWay(a.id, b.id); }}
      style={({ pressed }) => ({ flexDirection: 'row', gap: space.m, alignItems: 'center', marginHorizontal: space.l, marginBottom: space.m, padding: space.m, borderRadius: radius.m, backgroundColor: c.tint, opacity: pressed ? 0.75 : 1 })}>
      <Icon mode={(w ?? list[0])?.mode ?? 'car'} color={c.good} size={28} />
      <View style={{ flex: 1 }}>
        <T kind="bodyBold">{w ? `${modeName(w, a.country)}${w.time ? `, ${formatRange(w.time)}` : ''}` : list[0] ? `${modeName(list[0], a.country)}, הזמן לא ידוע` : 'עוד אין מידע על המעבר הזה'}</T>
        <T kind="small" color="soft">{w ? [w.mode === chosen ? 'בחרנו' : w.best ? 'הכי כדאי' : 'היחיד עם מחיר וזמן', w.price ? `${formatPrice(w.price)} לשניים` : 'מחיר לא ידוע'].join(' · ') : 'מחיר לא ידוע'}</T>
        {night ? <T kind="tiny" color="soft">יש גם {modeName(night)}{night.price ? `, ${formatPrice(night.price)} לשניים` : ''}</T> : null}
      </View>
      <Icon name="forward" color={c.soft} size={18} />
    </Pressable>
  );
}
