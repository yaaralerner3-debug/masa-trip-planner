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
import { placePin, type Pin } from '@/components/pin';
import { hasSatellite, Satellite } from '@/components/satellite';
import { TopIcons } from '@/components/top-icons';
import { Chip, RoundButton, T, touch } from '@/components/ui';
import { country, place, places } from '@/engine/catalog';
import { fit, group, project, zoomAt, type View as MapWindow } from '@/engine/map-view';
import { shareRoute } from '@/engine/ways';
import { useMe, useStore } from '@/state/store';
import { BAR, lift, space, useColors } from '@/theme';

const LAYERS = ['המסלול', 'אהובים', 'כל המקומות', 'אטרקציות', 'דירוג', 'לינה', 'שמורים'] as const;
const EMPTY: Partial<Record<(typeof LAYERS)[number], string>> = { המסלול: 'עוד אין מקומות במסלול.', אהובים: 'עוד לא סימנת מקומות בלב.', שמורים: 'עוד אין מקומות שמורים.' };
const ALL = places.map(placePin);
/** Only attractions whose exact position is known. */
const SIGHTS: Pin[] = places.flatMap((p) => p.sights.filter((x) => x.at).map((x) => ({ id: `${p.id}/${x.id}`, name: x.name, at: x.at!, text: [p.name, x.text].filter(Boolean).join('. '), place: p })));
/** The rating belongs to whoever gave it, so its source is written on the card. */
const RATED: Pin[] = places.filter((p) => p.google).map((p) => ({ ...placePin(p), badge: p.google!.score.toFixed(1), text: `${p.google!.of}: ${p.google!.score} מתוך 5 בגוגל, ${p.google!.count.toLocaleString('en')} ביקורות` }));
const STAYS: Pin[] = places.filter((p) => p.stays.length).map((p) => ({ ...placePin(p), text: `${p.stays.length} מקומות לינה${p.stays.some((x) => x.price) ? `, מ־${Math.min(...p.stays.flatMap((x) => x.price ?? []))} ₪ ללילה לשניים` : ''}. ${p.stays.slice(0, 2).map((x) => x.name).join(', ')}` }));
const spotOf = (id: string) => { const p = place(id); return p && placePin(p); };
export function MapScreen({ at }: { at?: string }) {
  const c = useColors(), top = useSafeAreaInsets().top, s = useStore(), me = useMe(), route = useMemo(() => s.route.stops.map((x) => spotOf(x.id)!), [s.route.stops]);
  const saved = useMemo(() => { const n = new Map<string, string[]>(); for (const x of me.saved) if (x.place && place(x.place)) n.set(x.place, [...(n.get(x.place) ?? []), x.name]); return [...n].map(([id, l]) => ({ ...spotOf(id)!, text: `${l.length === 1 ? 'שמור כאן' : `${l.length} שמורים`}: ${l.slice(0, 5).join(', ')}` })); }, [me.saved]);
  const focus = at ? spotOf(at) : undefined;
  const [layer, setLayer] = useState<(typeof LAYERS)[number]>(focus ? 'כל המקומות' : route.length ? 'המסלול' : 'כל המקומות'), [sat, setSat] = useState(hasSatellite), [size, setSize] = useState({ w: 0, h: 0 }), [view, setView] = useState<MapWindow | null>(null), [open, setOpen] = useState<Pin[]>(focus ? [focus] : []);
  const [seenAt, setSeenAt] = useState(at);
  const list = layer === 'המסלול' ? route : layer === 'אהובים' ? s.favorites.map(spotOf).filter((p): p is Pin => !!p) : { 'כל המקומות': ALL, אטרקציות: SIGHTS, דירוג: RATED, לינה: STAYS, שמורים: saved }[layer];
  // The buttons above cover this much of the map, so the route starts below them.
  const head = top + 112;
  const start = (l: Pin[]) => { const w = fit((l.length ? l : ALL).map((p) => p.at), { w: size.w, h: size.h - BAR - head }); return { ...w, y: w.y - head / w.k }; };
  if (at !== seenAt) { setSeenAt(at); if (focus) { setLayer('כל המקומות'); setOpen([focus]); if (size.w) setView(zoomAt(fit([focus.at], size), 0.35, size.w / 2, size.h / 2)); } }
  const v = view ?? (size.w ? (focus ? zoomAt(fit([focus.at], size), 0.35, size.w / 2, size.h / 2) : start(list)) : null);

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

  const share = () => { const one = open.length === 1 ? open[0] : null; void Share.share({ message: one ? `${one.name}, ${country(one.place.country)!.name}\nhttps://www.google.com/maps/search/?api=1&query=${one.at.join(',')}` : shareRoute(route.map((p) => p.place)) }).catch(() => {}); };
  const shapes = v ? shapesIn(v, size.w, size.h, 5) : [];
  const line = route.map((p, i) => `${i ? 'L' : 'M'}${project(p.at).join(' ')}`).join('');
  return (
    <View style={{ flex: 1, backgroundColor: c.sea }}>
      {sat ? <Satellite key={at ?? ''} list={list} line={layer === 'המסלול' ? route : []} focus={focus} /> : (
        <GestureDetector gesture={both}>
          <View style={{ flex: 1, overflow: 'hidden', direction: 'ltr' }} onLayout={(e: LayoutChangeEvent) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })} accessibilityLabel="מפה">
            {v ? (
              <Animated.View style={[{ width: size.w, height: size.h }, moving]}>
                <Svg width={size.w} height={size.h} viewBox={`${v.x} ${v.y} ${size.w / v.k} ${size.h / v.k}`}>
                  <G>{shapes.map((o, i) => <Path key={i} d={o.d} fill={c.land} stroke={c.coast} strokeWidth={0.9 / v.k} strokeLinejoin="round" />)}</G>
                  {layer === 'המסלול' && line ? <Path d={line} fill="none" stroke={c.good} strokeWidth={2.4 / v.k} strokeDasharray={`${7 / v.k} ${5 / v.k}`} strokeLinejoin="round" /> : null}
                </Svg>
                {group(list, v.k, 34).map((g) => {
                  const x = (g.x - v.x) * v.k, y = (g.y - v.y) * v.k, many = g.items.length > 1, first = g.items[0], on = open.some((p) => g.items.some((x) => x.id === p.id));
                  if (x < -30 || y < -30 || x > size.w + 30 || y > size.h + 30) return null;
                  return (
                    <View key={first.id} style={{ position: 'absolute', left: x - 70, top: y - 20, width: 140, alignItems: 'center' }} pointerEvents="box-none">
                      <Pressable hitSlop={4} accessibilityRole="button" accessibilityLabel={many ? `${g.items.length} מקומות ליד ${first.name}` : first.badge ? `${first.name}, ${first.badge} מתוך 5` : first.name} onPress={() => { touch(); setOpen(g.items); if (many) setView(zoomAt({ ...v, x: v.x + (x - size.w / 2) / v.k, y: v.y + (y - size.h / 2) / v.k }, 2.4, size.w / 2, size.h / 2)); }}
                        style={[{ minWidth: many || first.badge ? 38 : 26, height: many || first.badge ? 38 : 26, borderRadius: 19, marginVertical: many || first.badge ? 1 : 7, borderWidth: 2.5, borderColor: '#fff', backgroundColor: on ? '#c9542f' : c.deep, alignItems: 'center', justifyContent: 'center' }, lift]}>
                        {many ? <T kind="small" color="#fff" center style={{ lineHeight: 18 }}>{g.items.length}</T> : first.badge ? <T kind="small" color="#fff" center style={{ lineHeight: 18 }}>{first.badge}</T> : null}
                      </Pressable>
                      {!many && v.k > 14 ? <View pointerEvents="none"><T kind="tiny" center lines={1} style={{ marginTop: many || first.badge ? 0 : -6, textShadowColor: c.land, textShadowRadius: 4 }}>{first.name}</T></View> : null}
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
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}><T kind="h2" style={sat ? { backgroundColor: c.bar, paddingHorizontal: space.m, borderRadius: 14, overflow: 'hidden' } : undefined}>מפה</T>{hasSatellite ? <Chip title={sat ? 'למפה מצוירת' : 'ללוויין'} onPress={() => { setSat(!sat); setOpen([]); }} /> : null}</View><TopIcons /></View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.s }}>{LAYERS.map((l) => <Chip key={l} title={l} on={l === layer} onPress={() => { setLayer(l); setOpen([]); setView(null); }} />)}</ScrollView>
        {sat ? <T kind="tiny" style={{ backgroundColor: c.bar, padding: 6, borderRadius: 10, alignSelf: 'flex-start' }}>הלוויין צריך אינטרנט. בלי קליטה משתמשים במפה המצוירת.</T> : !list.length ? <T style={{ backgroundColor: c.bar, padding: space.m, borderRadius: 14 }}>{EMPTY[layer]}</T> : null}
      </View>
      <View style={{ position: 'absolute', end: space.l, bottom: BAR + (open.length && !sat ? 190 : space.s), gap: space.s }}><RoundButton icon="around" on label="מה יש סביבי" onPress={() => router.push('/around')} /><RoundButton icon="share" on label={open.length === 1 ? `לשתף את ${open[0].name}` : 'לשתף את המסלול'} disabled={open.length !== 1 && !route.length} onPress={share} />{sat ? null : <><RoundButton icon="plus" on label="להתקרב" onPress={() => zoom(1.8)} /><RoundButton icon="minus" on label="להתרחק" onPress={() => zoom(1 / 1.8)} /></>}</View>
      {open.length && !sat ? (
        <View style={{ position: 'absolute', bottom: BAR - 14, start: 0, end: 0 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.m, paddingHorizontal: space.l, paddingBottom: space.s }}>
            {open.slice(0, 12).map((p) => (
              <Pressable key={p.id} accessibilityRole="button" accessibilityLabel={`לפתוח את ${p.place.name}${p.name === p.place.name ? '' : `, ${p.name}`}`} onPress={() => { touch(); openPlace(p.place.id); }} style={[{ width: 270, height: 164, padding: space.l, borderRadius: 22, backgroundColor: c.card, gap: 4 }, lift]}><T kind="h3" lines={1}>{p.name}</T><T kind="small" color="soft" lines={4}>{p.text}</T></Pressable>))}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}
