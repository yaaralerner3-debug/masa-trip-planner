import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { country, place, type Place } from '@/engine/catalog';
import { countDays } from '@/engine/dates';
import { BEEN, LEVEL_NAMES, matches, monthOfTrip, NO } from '@/engine/match';
import { fitPercent, isQuestion, isStar } from '@/engine/special';
import { isKnown } from '@/engine/quiz';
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

const SEASON_NAMES = { good: 'עונה טובה', ok: 'עונת ביניים', bad: 'לא העונה' } as const;
/** How this place fits whoever holds the phone. Null before there are enough answers. */
export function useMatch(p: Place) {
  const me = useMe(), whole = matches(me, monthOfTrip(me, useStore().route.start)), all = whole.get(p.country)!;
  const found = all.places.find((x) => x.place.id === p.id)!, known = isKnown(me), percent = fitPercent(found, whole, known);
  return { found, known, mark: me.marks[p.id], percent, star: isStar(percent), odd: !isStar(percent) && isQuestion(found, whole, known) };
}
/** The number, and a star on the places that fit the most. */
export function Percent({ p, light }: { p: Place; light?: boolean }) {
  const c = useColors(), { percent, star, odd } = useMatch(p);
  if (percent === null) return null;
  return <View accessible accessibilityLabel={`התאמה ${percent} מתוך 100${star ? ', מתאים במיוחד' : odd ? ', חובה בעיני הרבה מטיילים אבל לא בדיוק הסגנון שלך' : ''}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', borderRadius: radius.pill, paddingHorizontal: space.m, paddingVertical: 3, backgroundColor: light ? 'rgba(18,34,26,0.6)' : c.tint }}>{star ? <Icon name="star" size={18} color={light ? '#ffd873' : c.good} fill /> : odd ? <T kind="small">❓</T> : null}<T kind="small" color={light ? '#fff' : 'good'}>{`התאמה ${percent}${odd ? ' · חובה אצל רבים' : ''}`}</T></View>;
}
function FitLine({ p }: { p: Place }) {
  const { found: m, known, mark } = useMatch(p);
  if (mark === NO || mark === BEEN) return <T kind="small" color="soft">{mark === NO ? 'סימנת: לא' : 'סימנת: הייתי'}</T>;
  const line = [known && m.why.length ? `בשבילך: ${m.why.slice(0, 3).join(', ')}` : '', m.season ? SEASON_NAMES[m.season] : ''].filter(Boolean).join(' · ');
  return <>{line ? <T kind="small" color="good">{line}</T> : null}{known && m.warn.length ? <T kind="tiny" color="warn">{m.warn.join(', ')}</T> : null}</>;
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
          <Percent p={p} /><FitLine p={p} />
          <T kind="tiny" color="soft">{[showCountry ? country(p.country)?.name : '', `מומלץ ${countDays(p.days[1])}`, `${p.sights.length} אטרקציות`].filter(Boolean).join(' · ')}</T>
        </View>
      </Pressable>
      <View style={{ position: 'absolute', top: space.m, end: space.m }}><RoundButton dark={!on} on={on} icon={on ? 'check' : 'plus'} label={`${on ? 'להוציא מהמסלול' : 'להוסיף למסלול'}: ${p.name}`} onPress={toggle} /></View>
    </View>
  );
}

export function CountryCard({ id, width }: { id: string; width: number }) {
  const c = country(id)!, days = useStore().route.stops.filter((s) => place(s.id)?.country === id).reduce((n, s) => n + s.days, 0);
  const me = useMe(), m = matches(me, monthOfTrip(me, useStore().route.start)).get(id)!;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={c.name} onPress={() => { touch(); openCountry(id); }} style={({ pressed }) => [{ width, height: 172, borderRadius: radius.l, borderCurve: 'continuous', overflow: 'hidden', opacity: pressed ? 0.85 : 1 }]}>
      <Photo name={paintOf(id)} style={{ position: 'absolute', top: 0, bottom: 0, start: 0, end: 0 }} /><Shade from={0.3} />
      <View style={{ flex: 1, justifyContent: 'flex-end', padding: space.m }}>
        <T kind="h3" color="#fff" lines={2}>{c.name}</T>
        {days ? <T kind="tiny" color="#fff">{countDays(days)} במסלול</T> : null}
        {m.level === 'top' || m.level === 'mid' ? <T kind="tiny" color="#fff">{LEVEL_NAMES[m.level]}</T> : null}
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
        <T kind="small" color="soft">{w ? [w.mode === chosen ? 'בחרנו' : w.best ? 'הכי כדאי' : w.only ? 'היחיד עם מחיר וזמן' : 'הזמן ידוע', w.price ? `${w.guess ? 'הערכה: ' : ''}${formatPrice(w.price)} לשניים` : 'מחיר לא ידוע'].join(' · ') : 'מחיר לא ידוע'}</T>
        {night ? <T kind="tiny" color="soft">יש גם {modeName(night)}{night.price ? `, ${formatPrice(night.price)} לשניים` : ''}</T> : null}
      </View>
      <Icon name="forward" color={c.soft} size={18} />
    </Pressable>
  );
}
