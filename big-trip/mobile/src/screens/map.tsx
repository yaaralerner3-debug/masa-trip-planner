import { useMemo, useState } from 'react';
import { type LayoutChangeEvent, Pressable, ScrollView, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { runOnJS } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { G, Path } from 'react-native-svg';
import { openPlace } from '@/components/cards';
import { Satellite } from '@/components/satellite';
import { TopIcons } from '@/components/top-icons';
import { Chip, RoundButton, T, touch } from '@/components/ui';
import land from '@/data/land.json';
import { place, places, type Place } from '@/engine/catalog';
import { fit, group, project, zoomAt, type View as MapWindow } from '@/engine/map-view';
import { useStore } from '@/state/store';
import { BAR, lift, space, useColors } from '@/theme';

const LAYERS = ['המסלול', 'אהובים', 'כל המקומות'] as const;
/** Bounds of every outline once, so only what is on screen gets drawn. */
const SHAPES = (land as string[]).map((d) => {
  const n = d.match(/-?[\d.]+/g)!.map(Number), xs = n.filter((_, i) => i % 2 === 0), ys = n.filter((_, i) => i % 2);
  return { d, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
});

export function MapScreen({ at }: { at?: string }) {
  const c = useColors(), top = useSafeAreaInsets().top, s = useStore(), route = useMemo(() => s.route.stops.map((x) => place(x.id)!), [s.route.stops]);
  const focus = at ? place(at) : undefined;
  const [layer, setLayer] = useState<(typeof LAYERS)[number]>(focus ? 'כל המקומות' : route.length ? 'המסלול' : 'כל המקומות'), [sat, setSat] = useState(false), [size, setSize] = useState({ w: 0, h: 0 }), [view, setView] = useState<MapWindow | null>(null), [open, setOpen] = useState<Place[]>(focus ? [focus] : []);
  const [seenAt, setSeenAt] = useState(at);
  const list = layer === 'המסלול' ? route : layer === 'אהובים' ? s.favorites.map(place).filter((p): p is Place => !!p) : places;
  const start = (l: Place[]) => fit((l.length ? l : places).map((p) => p.at), { w: size.w, h: size.h - BAR });
  if (at !== seenAt) { setSeenAt(at); if (focus) { setLayer('כל המקומות'); setOpen([focus]); if (size.w) setView(zoomAt(fit([focus.at], size), 0.35, size.w / 2, size.h / 2)); } }
  const v = view ?? (size.w ? (focus ? zoomAt(fit([focus.at], size), 0.35, size.w / 2, size.h / 2) : start(list)) : null);

  // While the fingers move, the picture itself moves. When they lift, it is drawn again, sharp.
  const dx = useSharedValue(0), dy = useSharedValue(0), scale = useSharedValue(1), fx = useSharedValue(0), fy = useSharedValue(0);
  const moving = useAnimatedStyle(() => ({ transform: [{ translateX: dx.value + (fx.value - size.w / 2) * (1 - scale.value) }, { translateY: dy.value + (fy.value - size.h / 2) * (1 - scale.value) }, { scale: scale.value }] }));
  const settle = (x: number, y: number, by: number, px: number, py: number) => {
    if (v) { const z = zoomAt(v, by, px, py); setView({ ...z, x: z.x - x / z.k, y: z.y - y / z.k }); }
    dx.value = 0; dy.value = 0; scale.value = 1;
  };
  const pan = Gesture.Pan().averageTouches(true).onUpdate((e) => { dx.value = e.translationX; dy.value = e.translationY; });
  const pinch = Gesture.Pinch().onStart((e) => { fx.value = e.focalX; fy.value = e.focalY; }).onUpdate((e) => { scale.value = e.scale; });
  const both = Gesture.Simultaneous(pan.onEnd(() => { if (scale.value === 1) runOnJS(settle)(dx.value, dy.value, 1, 0, 0); }), pinch.onEnd(() => { runOnJS(settle)(dx.value, dy.value, scale.value, fx.value, fy.value); }));
  const zoom = (by: number) => v && setView(zoomAt(v, by, size.w / 2, size.h / 2));

  const shapes = v ? SHAPES.filter((o) => o.x1 > v.x - 5 && o.x0 < v.x + size.w / v.k + 5 && o.y1 > v.y - 5 && o.y0 < v.y + size.h / v.k + 5) : [];
  const line = route.map((p, i) => `${i ? 'L' : 'M'}${project(p.at).join(' ')}`).join('');
  return (
    <View style={{ flex: 1, backgroundColor: c.sea }}>
      {sat ? <Satellite key={`${layer}${at}`} list={list} line={layer === 'המסלול' ? route : []} focus={focus} /> : (
        <GestureDetector gesture={both}>
          <View style={{ flex: 1, overflow: 'hidden', direction: 'ltr' }} onLayout={(e: LayoutChangeEvent) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })} accessibilityLabel="מפה">
            {v ? (
              <Animated.View style={[{ width: size.w, height: size.h }, moving]}>
                <Svg width={size.w} height={size.h} viewBox={`${v.x} ${v.y} ${size.w / v.k} ${size.h / v.k}`}>
                  <G>{shapes.map((o, i) => <Path key={i} d={o.d} fill={c.land} stroke={c.coast} strokeWidth={0.9 / v.k} strokeLinejoin="round" />)}</G>
                  {layer === 'המסלול' && line ? <Path d={line} fill="none" stroke={c.good} strokeWidth={2.4 / v.k} strokeDasharray={`${7 / v.k} ${5 / v.k}`} strokeLinejoin="round" /> : null}
                </Svg>
                {group(list, v.k, 34).map((g) => {
                  const x = (g.x - v.x) * v.k, y = (g.y - v.y) * v.k, many = g.items.length > 1, first = g.items[0], on = open.some((p) => g.items.includes(p));
                  if (x < -30 || y < -30 || x > size.w + 30 || y > size.h + 30) return null;
                  return (
                    <View key={first.id} style={{ position: 'absolute', left: x - 70, top: y - 20, width: 140, alignItems: 'center' }} pointerEvents="box-none">
                      <Pressable hitSlop={4} accessibilityRole="button" accessibilityLabel={many ? `${g.items.length} מקומות ליד ${first.name}` : first.name} onPress={() => { touch(); setOpen(g.items); if (many) setView(zoomAt({ ...v, x: v.x + (x - size.w / 2) / v.k, y: v.y + (y - size.h / 2) / v.k }, 2.4, size.w / 2, size.h / 2)); }}
                        style={[{ minWidth: many ? 38 : 26, height: many ? 38 : 26, borderRadius: 19, marginVertical: many ? 1 : 7, borderWidth: 2.5, borderColor: '#fff', backgroundColor: on ? '#c9542f' : c.deep, alignItems: 'center', justifyContent: 'center' }, lift]}>
                        {many ? <T kind="small" color="#fff" center style={{ lineHeight: 18 }}>{g.items.length}</T> : null}
                      </Pressable>
                      {!many && v.k > 14 ? <T kind="tiny" center lines={1} style={{ marginTop: -6, textShadowColor: c.land, textShadowRadius: 4 }}>{first.name}</T> : null}
                    </View>
                  );
                })}
              </Animated.View>
            ) : null}
          </View>
        </GestureDetector>
      )}
      <View pointerEvents="box-none" style={{ position: 'absolute', top: top + space.s, start: space.l, end: space.l, gap: space.s }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T kind="h2">מפה</T><TopIcons /></View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.s }}>{LAYERS.map((l) => <Chip key={l} title={l} on={l === layer} onPress={() => { setLayer(l); setOpen([]); setView(null); }} />)}<Chip title="לוויין" on={sat} onPress={() => { setSat(!sat); setOpen([]); }} /></ScrollView>
        {sat ? <T kind="tiny" style={{ backgroundColor: c.bar, padding: 6, borderRadius: 10, alignSelf: 'flex-start' }}>הלוויין צריך אינטרנט. בלי קליטה משתמשים במפה המצוירת.</T> : !list.length ? <T style={{ backgroundColor: c.bar, padding: space.m, borderRadius: 14 }}>{layer === 'אהובים' ? 'עוד לא סימנת מקומות בלב.' : 'עוד אין מקומות במסלול.'}</T> : null}
      </View>
      {sat ? null : <View style={{ position: 'absolute', end: space.l, bottom: BAR + (open.length ? 190 : space.s), gap: space.s }}><RoundButton icon="plus" on label="להתקרב" onPress={() => zoom(1.8)} /><RoundButton icon="minus" on label="להתרחק" onPress={() => zoom(1 / 1.8)} /></View>}
      {open.length && !sat ? (
        <View style={{ position: 'absolute', bottom: BAR - 14, start: 0, end: 0 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.m, paddingHorizontal: space.l, paddingBottom: space.s }}>
            {open.slice(0, 12).map((p) => (
              <Pressable key={p.id} accessibilityRole="button" accessibilityLabel={`לפתוח את ${p.name}`} onPress={() => { touch(); openPlace(p.id); }} style={[{ width: 270, height: 164, padding: space.l, borderRadius: 22, backgroundColor: c.card, gap: 4 }, lift]}><T kind="h3" lines={1}>{p.name}</T><T kind="small" color="soft" lines={4}>{p.deep?.lead ?? p.about}</T></Pressable>))}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}
