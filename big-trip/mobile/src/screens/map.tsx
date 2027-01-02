import { router } from 'expo-router';
import { useLayoutEffect, useMemo, useState } from 'react';
import { type LayoutChangeEvent, Pressable, ScrollView, Share, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { runOnJS } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { G, Path } from 'react-native-svg';
import { openPlace } from '@/components/cards';
import { shapesIn } from '@/components/land';
import { Icon } from '@/components/icon';
import { placePin, type Pin } from '@/components/pin';
import { FACE, PinFace } from '@/components/pin-face';
import { hasSatellite, Satellite } from '@/components/satellite';
import { StreetMap } from '@/components/street-map';
import { storage } from '@/state/storage';
import { keepKinds, readKinds, SPOT_KINDS, SpotFace } from '@/components/spot-face';
import { TopIcons } from '@/components/top-icons';
import { Chip, RoundButton, T, touch } from '@/components/ui';
import { country, place, places } from '@/engine/catalog';
import { today } from '@/engine/dates';
import { CLOSE_K, fit, group, project, zoomAt, type View as MapWindow } from '@/engine/map-view';
import { linkOf, savedSpots, spotLink, SPOTS, type SpotKind } from '@/engine/spots';
import { stayDates, type StayDates } from '@/engine/stays';
import { shareRoute } from '@/engine/ways';
import { useMe, useStore } from '@/state/store';
import { BAR, lift, radius, space, useColors } from '@/theme';
import { openUrl } from '@/utils/open';

const LAYERS = ['הכול', 'המסלול', 'אהובים', 'רומנטי', 'שמורים', 'רק יעדים', 'דירוג'] as const;
/** Apple's street map, the satellite, and the drawn one that works without internet. The last one used is kept on the phone. */
type Look = 'streets' | 'satellite' | 'drawn';
const LOOKS: Look[] = hasSatellite ? ['streets', 'satellite', 'drawn'] : ['streets', 'drawn'], TO: Record<Look, string> = { streets: 'למפת רחובות', satellite: 'ללוויין', drawn: 'למפה מצוירת' };
const readLook = (): Look => LOOKS.find((l) => l === storage.get('map-look')) ?? 'streets';
const EMPTY: Partial<Record<(typeof LAYERS)[number], string>> = { המסלול: 'עוד אין מקומות במסלול.', אהובים: 'עוד לא סימנת מקומות בלב.', שמורים: 'עוד אין מקומות שמורים.' };
const ALL = places.map(placePin);
/** The rating belongs to whoever gave it, so its source is written on the card. */
const RATED: Pin[] = places.filter((p) => p.google).map((p) => ({ ...placePin(p), badge: p.google!.score.toFixed(1), text: `${p.google!.of}: ${p.google!.score} מתוך 5 בגוגל, ${p.google!.count.toLocaleString('en')} ביקורות` }));
/** Places with something for two, and what it is. */
const COUPLE: Pin[] = places.flatMap((p) => { const l = p.sights.filter((x) => x.tags.includes('romantic')); return l.length ? [{ ...placePin(p), text: l.map((x) => x.name).join(' · ') }] : []; });
const COUPLE_SPOTS = SPOTS.filter((x) => x.tags?.includes('romantic')), KINDS = SPOT_KINDS.map((k) => k.id);
const spotOf = (id: string) => { const p = place(id); return p && placePin(p); };
export function MapScreen({ at }: { at?: string }) {
  const c = useColors(), top = useSafeAreaInsets().top, s = useStore(), me = useMe(), route = useMemo(() => s.route.stops.map((x) => spotOf(x.id)!), [s.route.stops]);
  const saved = useMemo(() => { const n = new Map<string, string[]>(); for (const x of me.saved) if (x.place && place(x.place)) n.set(x.place, [...(n.get(x.place) ?? []), x.name]); return [...n].map(([id, l]) => ({ ...spotOf(id)!, text: `${l.length === 1 ? 'שמור כאן' : `${l.length} שמורים`}: ${l.slice(0, 5).join(', ')}` })); }, [me.saved]);
  const focus = at ? spotOf(at) : undefined;
  const [layer, setLayer] = useState<(typeof LAYERS)[number]>('הכול'), [look, setLook] = useState(readLook), [size, setSize] = useState({ w: 0, h: 0 }), [view, setView] = useState<MapWindow | null>(null), [open, setOpen] = useState<Pin[]>(focus ? [focus] : []);
  const sat = look !== 'drawn', next = LOOKS[(LOOKS.indexOf(look) + 1) % LOOKS.length], Real = look === 'satellite' ? Satellite : StreetMap;
  const [seenAt, setSeenAt] = useState(at);
  const list = layer === 'המסלול' ? route : layer === 'אהובים' ? s.favorites.map(spotOf).filter((p) => !!p) : { הכול: ALL, 'רק יעדים': ALL, רומנטי: COUPLE, דירוג: RATED, שמורים: saved }[layer];
  const path = layer === 'המסלול' || layer === 'הכול' ? route : [];
  const mine = useMemo(() => savedSpots(me.saved), [me.saved]), [kinds, setKinds] = useState(readKinds), [near, setNear] = useState(false);
  /** The saved ones are seen from any distance on their own layer. Everything else waits until a city fills the screen. */
  const alone = layer === 'שמורים', bare = layer === 'רק יעדים' || layer === 'דירוג', every = kinds.length === KINDS.length, points = useMemo<Pin[]>(() => (alone ? mine : bare ? [] : layer === 'רומנטי' ? COUPLE_SPOTS : [...SPOTS.filter((x) => kinds.includes(x.kind)), ...(kinds.includes('saved') ? mine : [])]), [alone, bare, layer, mine, kinds]);
  const show = (l: SpotKind[]) => { setKinds(l); keepKinds(l); setOpen([]); };
  /** From everything, one press leaves only that kind. More presses add kinds, and taking off the last one brings everything back. */
  const toggle = (id: SpotKind) => { const l = every ? [id] : kinds.includes(id) ? kinds.filter((x) => x !== id) : [...kinds, id]; show(l.length ? l : KINDS); };
  const byKind = !alone && !bare && layer !== 'רומנטי';
  // The buttons above cover this much of the map, so the route starts below them.
  const head = top + 160;
  const start = (l: Pin[]) => { const w = fit((l.length ? l : ALL).map((p) => p.at), { w: size.w, h: size.h - BAR - head }); return { ...w, y: w.y - head / w.k }; };
  if (at !== seenAt) { setSeenAt(at); if (focus) { setLayer('הכול'); setOpen([focus]); if (size.w) setView(zoomAt(fit([focus.at], size), 0.35, size.w / 2, size.h / 2)); } }
  const v = view ?? (size.w ? (focus ? zoomAt(fit([focus.at], size), 0.35, size.w / 2, size.h / 2) : start(path.length ? path : list)) : null);

  // While the fingers move, the picture itself moves. When they lift, it is drawn again, sharp.
  const dx = useSharedValue(0), dy = useSharedValue(0), scale = useSharedValue(1), fx = useSharedValue(0), fy = useSharedValue(0);
  const moving = useAnimatedStyle(() => ({ transform: [{ translateX: dx.value + (fx.value - size.w / 2) * (1 - scale.value) }, { translateY: dy.value + (fy.value - size.h / 2) * (1 - scale.value) }, { scale: scale.value }] }));
  const settle = (x: number, y: number, by: number, px: number, py: number) => {
    if (v) { const z = zoomAt(v, by, px, py); setView({ ...z, x: z.x - x / z.k, y: z.y - y / z.k }); setOpen([]); }
  };
  // The moved picture goes back only once the new one is drawn, or it jumps for a moment.
  useLayoutEffect(() => { dx.value = 0; dy.value = 0; scale.value = 1; }, [view, dx, dy, scale]);
  const pan = Gesture.Pan().averageTouches(true).onUpdate((e) => { dx.value = e.translationX; dy.value = e.translationY; });
  const pinch = Gesture.Pinch().onStart((e) => { fx.value = e.focalX; fy.value = e.focalY; }).onUpdate((e) => { scale.value = e.scale; });
  const both = Gesture.Simultaneous(pan.onEnd(() => { if (scale.value === 1) runOnJS(settle)(dx.value, dy.value, 1, 0, 0); }), pinch.onEnd(() => { runOnJS(settle)(dx.value, dy.value, scale.value, fx.value, fy.value); }));
  const zoom = (by: number) => v && setView(zoomAt(v, by, size.w / 2, size.h / 2));

  const share = () => { const one = open.length === 1 ? open[0] : null, at = one?.place && country(one.place.country)?.name; void Share.share({ message: one ? `${one.name}${at ? `, ${at}` : ''}\n${one.kind ? spotLink(one.name, one.at) : `https://www.google.com/maps/search/?api=1&query=${one.at.join(',')}`}` : shareRoute(route.map((p) => p.place)) }).catch(() => {}); };
  const dots = v && (alone || v.k >= CLOSE_K) ? points.filter((p) => { const [x, y] = project(p.at); return (x - v.x) * v.k > -30 && (y - v.y) * v.k > -30 && (x - v.x) * v.k < size.w + 30 && (y - v.y) * v.k < size.h + 30; }) : [];
  // Close up, the points of a city take the place of its picture.
  const covered = new Set(alone ? [] : dots.map((p) => p.place?.id));
  const shapes = v ? shapesIn(v, size.w, size.h, 5) : [];
  const line = route.map((p, i) => `${i ? 'L' : 'M'}${project(p.at).join(' ')}`).join('');
  return (
    <View style={{ flex: 1, backgroundColor: c.sea }}>
      {sat ? <Real key={`${look}${at ?? ''}`} list={list} points={{ list: points, always: alone }} line={path} own={byKind ? (every ? 'all' : kinds) : []} focus={focus} open={open} onOpen={setOpen} onClose={setNear} /> : (
        <GestureDetector gesture={both}>
          <View style={{ flex: 1, overflow: 'hidden', direction: 'ltr' }} onLayout={(e: LayoutChangeEvent) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })} accessibilityLabel="מפה">
            {v ? (
              <Animated.View style={[{ width: size.w, height: size.h }, moving]}>
                <Svg width={size.w} height={size.h} viewBox={`${v.x} ${v.y} ${size.w / v.k} ${size.h / v.k}`}>
                  <G>{shapes.map((o, i) => <Path key={i} d={o.d} fill={c.land} stroke={c.coast} strokeWidth={0.9 / v.k} strokeLinejoin="round" />)}</G>
                  {path.length && line ? <Path d={line} fill="none" stroke={c.good} strokeWidth={2.4 / v.k} strokeDasharray={`${7 / v.k} ${5 / v.k}`} strokeLinejoin="round" /> : null}
                </Svg>
                {group(list.filter((p) => !covered.has(p.id)), v.k, 58).map((g) => {
                  const x = (g.x - v.x) * v.k, y = (g.y - v.y) * v.k, many = g.items.length > 1, first = g.items[0], on = open.some((p) => g.items.some((x) => x.id === p.id));
                  if (x < -30 || y < -30 || x > size.w + 30 || y > size.h + 30) return null;
                  return (
                    <View key={first.id} style={{ position: 'absolute', left: x - 70, top: y - (FACE + 6) / 2, width: 140, alignItems: 'center' }} pointerEvents="box-none">
                      <Pressable hitSlop={4} accessibilityRole="button" accessibilityLabel={many ? `${g.items.length} מקומות ליד ${first.name}` : first.badge ? `${first.name}, ${first.badge} מתוך 5` : first.name} onPress={() => { touch(); setOpen(g.items); if (many) setView(zoomAt({ ...v, x: v.x + (x - size.w / 2) / v.k, y: v.y + (y - size.h / 2) / v.k }, 2.4, size.w / 2, size.h / 2)); }}>
                        <PinFace items={g.items} on={on} />
                      </Pressable>
                      {!many && v.k > 14 ? <View pointerEvents="none"><T kind="tiny" center lines={1} style={{ textShadowColor: c.land, textShadowRadius: 4 }}>{first.name}</T></View> : null}
                    </View>
                  );
                })}
                {group(dots, v.k, 50).map((g) => {
                  const x = (g.x - v.x) * v.k, y = (g.y - v.y) * v.k, many = g.items.length > 1, first = g.items[0];
                  return (
                    <View key={`p${first.id}`} style={{ position: 'absolute', left: x - 70, top: y - 23, width: 140, alignItems: 'center' }} pointerEvents="box-none">
                      <Pressable hitSlop={4} accessibilityRole="button" accessibilityLabel={many ? `${g.items.length} נקודות ליד ${first.name}` : first.name} onPress={() => { touch(); setOpen(g.items); if (many) setView(zoomAt({ ...v, x: v.x + (x - size.w / 2) / v.k, y: v.y + (y - size.h / 2) / v.k }, 2.4, size.w / 2, size.h / 2)); }}>
                        <SpotFace items={g.items} on={open.some((p) => g.items.some((q) => q.id === p.id))} />
                      </Pressable>
                      {!many && v.k > CLOSE_K * 8 ? <View pointerEvents="none"><T kind="tiny" center lines={1} style={{ textShadowColor: c.land, textShadowRadius: 4 }}>{first.name}</T></View> : null}
                    </View>
                  );
                })}
              </Animated.View>
            ) : null}
          </View>
        </GestureDetector>
      )}
      <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: top, backgroundColor: sat ? c.bar : c.sea }} />
      <View pointerEvents="box-none" style={{ position: 'absolute', top: top + space.s, start: space.l, end: space.l, gap: space.s }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}><T kind="h2" style={sat ? { backgroundColor: c.bar, paddingHorizontal: space.m, borderRadius: 14, overflow: 'hidden' } : undefined}>מפה</T><Chip title={TO[next]} onPress={() => { setLook(next); storage.set('map-look', next); setNear(false); setOpen([]); }} /></View><TopIcons /></View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.s }}>{LAYERS.map((l) => <Chip key={l} title={l} on={l === layer} onPress={() => { setLayer(l); setOpen([]); setView(null); }} />)}</ScrollView>
        {!byKind ? null : <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.s }}><Chip title="כל הסוגים" on={every} onPress={() => show(KINDS)} />{SPOT_KINDS.map((k) => { const on = !every && kinds.includes(k.id); return (
          <Pressable key={k.id} accessibilityRole="switch" accessibilityState={{ checked: on }} accessibilityLabel={`להראות ${k.name}`} onPress={() => { touch(); toggle(k.id); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: space.m, borderRadius: radius.pill, backgroundColor: on ? k.color : c.bar, borderWidth: 2, borderColor: k.color }}><Icon name={k.icon} color={on ? '#fff' : c.ink} size={18} /><T kind="small" color={on ? '#fff' : 'ink'}>{k.name}</T></Pressable>); })}</ScrollView>}
        {alone ? me.saved.length > mine.length ? <T kind="tiny" style={{ backgroundColor: c.bar, padding: 6, borderRadius: 10, alignSelf: 'flex-start' }}>{mine.length ? `ל־${mine.length} מתוך ${me.saved.length} השמורים יש מיקום מדויק.` : 'לשמורים עוד אין מיקום מדויק, אז הם מופיעים לפי עיר.'}</T> : null : points.length && !(sat ? near : v && v.k >= CLOSE_K) ? <T kind="tiny" style={{ backgroundColor: c.bar, padding: 6, borderRadius: 10, alignSelf: 'flex-start' }}>מתקרבים לעיר כדי לראות נקודות מדויקות.{sat ? ' המפה הזאת צריכה אינטרנט.' : ''}</T> : null}
        {sat ? null : !list.length ? <T style={{ backgroundColor: c.bar, padding: space.m, borderRadius: 14 }}>{EMPTY[layer]}</T> : null}
      </View>
      <View style={{ position: 'absolute', end: space.l, bottom: BAR + (open.length ? 200 : space.s), gap: space.s }}><RoundButton icon="around" on label="מה יש סביבי" onPress={() => router.push('/around')} /><RoundButton icon="share" on label={open.length === 1 ? `לשתף את ${open[0].name}` : 'לשתף את המסלול'} disabled={open.length !== 1 && !route.length} onPress={share} />{sat ? null : <><RoundButton icon="plus" on label="להתקרב" onPress={() => zoom(1.8)} /><RoundButton icon="minus" on label="להתרחק" onPress={() => zoom(1 / 1.8)} /></>}</View>
      {open.length ? (
        <View style={{ position: 'absolute', bottom: BAR + (sat ? 26 : -14), start: 0, end: 0 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.m, paddingHorizontal: space.l, paddingBottom: space.s }}>
            {open.slice(0, 12).map((p) => p.kind ? <SpotCard key={p.id} p={p} dates={p.place ? stayDates(s.route, p.place.id, today()) : null} /> : (
              <Pressable key={p.id} accessibilityRole="button" accessibilityLabel={`לפתוח את ${p.name}`} onPress={() => { touch(); openPlace(p.place!.id); }} style={[{ width: 270, height: 164, padding: space.l, borderRadius: 22, backgroundColor: c.card, gap: 4 }, lift]}><T kind="h3" lines={1}>{p.name}</T><T kind="small" color="soft" lines={4}>{p.text}</T></Pressable>))}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}

/** What one point is, and where to go from it. */
function SpotCard({ p, dates }: { p: Pin; dates: StayDates | null }) {
  const c = useColors(), k = SPOT_KINDS.find((x) => x.id === p.kind)!, link = linkOf(p, dates);
  return (
    <View style={[{ width: 290, height: 172, padding: space.l, borderRadius: 22, backgroundColor: c.card, gap: 4 }, lift]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}><View style={{ width: 28, height: 28, borderRadius: 9, backgroundColor: k.color, alignItems: 'center', justifyContent: 'center' }}><Icon name={k.icon} color="#fff" size={17} /></View><View style={{ flex: 1 }}><T kind="h3" lines={1}>{p.name}</T></View></View>
      <View style={{ flex: 1 }}><T kind="small" color="soft" lines={3}>{p.text}</T></View>
      <View style={{ flexDirection: 'row', gap: space.s }}>{link ? <Chip title={link.title} label={`${p.name}, ${link.title}`} onPress={() => openUrl(link.url)} /> : null}<Chip title="גוגל מפות" label={`${p.name} בגוגל מפות`} onPress={() => openUrl(spotLink(p.name, p.at))} />{p.place ? <Chip title="לעיר" label={`לפתוח את ${p.place.name}`} onPress={() => openPlace(p.place!.id)} /> : null}</View>
    </View>
  );
}
