import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { runOnJS } from 'react-native-worklets';
import { AddButton, coverOf, openPlace, Percent, useMatch } from '@/components/cards';
import { goBack } from '@/components/screen';
import { Button, Card, Chip, Photo, RoundButton, Shade, T, touch } from '@/components/ui';
import { Icon, type IconName } from '@/components/icon';
import { country, place, type Place, type Sight } from '@/engine/catalog';
import { countDays } from '@/engine/dates';
import { monthOfTrip } from '@/engine/match';
import { answerOf, closedTo, deck, left, MAYBE, NOPE, routeLands, SCOPES, THEIRS, YES, type Answer } from '@/engine/swipe';
import { instead, likedIn, likeKey, special, type Instead } from '@/engine/special';
import { isKnown } from '@/engine/quiz';
import { partner, saidYes } from '@/engine/together';
import type { Mark } from '@/state/model';
import { setMark, toggleLike, useMe, useStore } from '@/state/store';
import { lift, radius, space, useColors } from '@/theme';

const SHOWN = 7;
const SEASON = { good: 'עונה טובה', ok: 'עונת ביניים', bad: 'לא העונה' } as const;

type Slide = { photo: string; sight: Sight };
/** The place first, then its attractions that have a picture, then more pictures. Each one belongs to an attraction, so a heart always has something to go to. */
function slidesOf(p: Place): Slide[] {
  const one = special(p).sight, sights = [one, ...p.sights.filter((s) => s !== one).sort((a, b) => Number(b.must) - Number(a.must))];
  const list: Slide[] = [{ photo: coverOf(p), sight: one }, ...sights.filter((s) => s.photo).map((s) => ({ photo: s.photo!, sight: s })).slice(0, 5), ...p.photos.slice(1).map((photo) => ({ photo, sight: one }))];
  return list.filter((x, i) => list.findIndex((y) => y.photo === x.photo) === i).slice(0, SHOWN);
}

/** One place. It moves with the finger, and `leave` sends it away when a button was pressed instead. */
function SwipeCard({ p, top, leave, done }: { p: Place; top: boolean; leave: Answer | null; done: (id: string, a: Answer) => void }) {
  const width = useWindowDimensions().width, c = useColors(), me = useMe(), { found: m } = useMatch(p), land = country(p.country)!;
  const [n, setN] = useState(0), slides = useMemo(() => slidesOf(p), [p]), { sight } = slides[n], one = special(p), key = likeKey(p, sight), loved = !!me.likes[key];
  const x = useSharedValue(0), y = useSharedValue(0), gone = useSharedValue(false), pop = useSharedValue(0);
  const out = width * 1.4, finish = (a: Answer) => done(p.id, a);
  useEffect(() => {
    if (!leave || gone.value) return;
    gone.value = true;
    if (leave === MAYBE) y.value = withTiming(-1100, { duration: 260 }, () => runOnJS(finish)(leave)); else x.value = withTiming(leave === YES ? out : -out, { duration: 260 }, () => runOnJS(finish)(leave));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leave]);
  const settle = (at: number, speed: number) => {
    const a = answerOf(at, speed, width);
    if (!a) { x.value = withSpring(0, { damping: 18 }); y.value = withSpring(0, { damping: 18 }); return; }
    gone.value = true; touch();
    x.value = withTiming(a === YES ? out : -out, { duration: 200 }, () => runOnJS(finish)(a));
  };
  const next = () => { touch(); setN((n + 1) % slides.length); };
  const love = () => { touch(); if (!loved) pop.value = withSequence(withTiming(1, { duration: 160 }), withDelay(350, withTiming(0, { duration: 220 }))); toggleLike(key); };
  const pan = Gesture.Pan().enabled(top && !leave).activeOffsetX([-10, 10])
    .onUpdate((e) => { if (!gone.value) { x.value = e.translationX; y.value = e.translationY * 0.25; } })
    .onEnd((e) => { if (!gone.value) runOnJS(settle)(e.translationX, e.velocityX); });
  const taps = Gesture.Exclusive(Gesture.Tap().numberOfTaps(2).maxDelay(260).maxDistance(12).onEnd((_, ok) => { if (ok) runOnJS(love)(); }), Gesture.Tap().maxDistance(12).onEnd((_, ok) => { if (ok) runOnJS(next)(); }));
  const moving = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: y.value }, { rotate: `${interpolate(x.value, [-width, width], [-14, 14])}deg` }] }));
  const yes = useAnimatedStyle(() => ({ opacity: interpolate(x.value, [20, 110], [0, 1], 'clamp') })), no = useAnimatedStyle(() => ({ opacity: interpolate(x.value, [-110, -20], [1, 0], 'clamp') })), big = useAnimatedStyle(() => ({ opacity: pop.value, transform: [{ scale: 0.6 + pop.value * 0.4 }] }));
  const stamp = (style: typeof yes, text: string, color: string) => <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 70, start: 0, end: 0, alignItems: 'center' }, style]}><View style={{ backgroundColor: color, borderRadius: radius.pill, paddingHorizontal: space.xl, paddingVertical: space.s }}><T kind="h2" color="#fff">{text}</T></View></Animated.View>;
  return (
    <GestureDetector gesture={pan}>
      <Animated.View pointerEvents={top ? 'auto' : 'none'} accessibilityElementsHidden={!top} importantForAccessibility={top ? 'auto' : 'no-hide-descendants'} aria-hidden={!top} style={[{ position: 'absolute', top: 0, bottom: 0, start: 0, end: 0, borderRadius: radius.l, borderCurve: 'continuous', backgroundColor: c.card, touchAction: 'pan-y', userSelect: 'none' } as object, lift, moving]}>
        <View style={{ flex: 1, borderRadius: radius.l, borderCurve: 'continuous', overflow: 'hidden', justifyContent: 'flex-end' }}>
          <GestureDetector gesture={taps}>
            <View accessible accessibilityRole="imagebutton" accessibilityLabel={`${p.name}, ${land.name}. התמונה הבאה`} onAccessibilityTap={next} style={StyleSheet.absoluteFill}><Photo name={slides[n].photo} style={StyleSheet.absoluteFill} /><Shade from={0.2} /></View>
          </GestureDetector>
          {slides.length > 1 ? <View pointerEvents="none" style={{ position: 'absolute', top: space.m, start: space.l, end: space.l, flexDirection: 'row', gap: 5 }}>{slides.map((s, i) => <View key={s.photo} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i === n ? '#fff' : 'rgba(255,255,255,0.45)' }} />)}</View> : null}
          <View pointerEvents="none" style={{ position: 'absolute', top: 26, start: space.l }}><Percent p={p} light /></View>
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: '28%', start: 0, end: 0, alignItems: 'center' }, big]}><Icon name="heart" size={120} color="#fff" fill /></Animated.View>
          <View pointerEvents="none" style={{ paddingHorizontal: space.l, gap: 3 }}>
            <T kind="title" color="#fff" lines={2}>{p.name}</T>
            <T kind="small" color="#fff">{[land.name, `מומלץ ${countDays(p.days[1])}`, m.season ? SEASON[m.season] : ''].filter(Boolean).join(' · ')}</T>
            <T color="#fff" lines={3}>{p.deep?.lead ?? p.about}</T>
            {closedTo(land, me.passports) ? <T kind="bodyBold" color="#fff">אין כניסה עם הדרכון שלך</T> : null}
          </View>
          <Pressable accessibilityRole="button" accessibilityState={{ selected: loved }} aria-pressed={loved} accessibilityLabel={`${loved ? 'להוריד לב' : 'לב לאטרקציה'}: ${sight.name}`} onPress={love} style={{ margin: space.m, marginTop: space.s, padding: space.m, borderRadius: radius.m, backgroundColor: 'rgba(18,34,26,0.66)', flexDirection: 'row', alignItems: 'center', gap: space.m }}>
            <View style={{ flex: 1 }}><T kind="tiny" color="#fff">{sight === one.sight ? one.only ? 'יש רק כאן' : 'הכי מיוחד כאן' : 'אטרקציה'}</T><T kind="bodyBold" color="#fff" lines={2}>{sight.name}</T></View>
            <Icon name="heart" color="#fff" size={28} fill={loved} />
          </Pressable>
        </View>
        <View style={{ padding: space.s }}><Button small soft title="כל הפרטים" label={`כל הפרטים: ${p.name}`} onPress={() => openPlace(p.id)} /></View>
        {stamp(yes, 'כן', c.deep)}{stamp(no, 'לא', '#a8442a')}
      </Animated.View>
    </GestureDetector>
  );
}

type Offer = { from: Place; loved: Sight[]; list: Instead[] };
/** A no to a place and a heart to something in it: where else there is something like it. */
function Other({ offer, on, close }: { offer: Offer; on: (p: Place) => void; close: () => void }) {
  const me = useMe();
  return (
    <ScrollView style={StyleSheet.absoluteFill} contentContainerStyle={{ paddingBottom: space.l }}>
      <Card style={{ marginHorizontal: 0 }}>
        <T kind="h2">{!offer.list.length ? 'לא מצאתי מקום דומה' : offer.list[0].loose ? 'אותו דבר בדיוק לא מצאתי, אבל אולי כאן?' : 'אולי כאן במקום?'}</T>
        <T color="soft">{`${offer.from.name} לא, אבל אהבת: ${offer.loved.map((s) => s.name).join(', ')}.`}</T>
        {offer.list.map((x) => (
          <View key={x.place.id} style={{ flexDirection: 'row', alignItems: 'center', gap: space.s, paddingTop: space.m }}>
            <Pressable accessibilityRole="button" accessibilityLabel={`${x.place.name}, ${country(x.place.country)!.name}`} onPress={() => openPlace(x.place.id)} style={{ flex: 1, flexDirection: 'row', gap: space.m, alignItems: 'center' }}>
              <Photo name={x.sight.photo ?? coverOf(x.place)} style={{ width: 96, height: 96, borderRadius: radius.m }} />
              <View style={{ flex: 1, gap: 2 }}><T kind="h3">{x.place.name}</T><T kind="tiny" color="soft">{[country(x.place.country)!.name, x.like ? `גם כאן: ${x.like}` : x.loose ? 'בסגנון דומה' : ''].filter(Boolean).join(' · ')}</T><T kind="small">{x.sight.name}</T><Percent p={x.place} /></View>
            </Pressable>
            <Chip title="כן" on={me.marks[x.place.id] === YES} label={`${me.marks[x.place.id] === YES ? 'לבטל כן' : 'כן'}: ${x.place.name}`} onPress={() => on(x.place)} />
          </View>
        ))}
        <Button soft title="להמשיך" onPress={close} />
      </Card>
    </ScrollView>
  );
}

/** Both of them said yes. */
function Match({ p, name, close }: { p: Place; name: string; close: () => void }) {
  return (
    <ScrollView style={StyleSheet.absoluteFill} contentContainerStyle={{ paddingBottom: space.l }}>
      <Card style={{ marginHorizontal: 0, padding: 0, gap: 0, overflow: 'hidden' }}>
        <View style={{ height: 260, justifyContent: 'flex-end' }}><Photo name={coverOf(p)} style={StyleSheet.absoluteFill} /><Shade from={0.2} /><View style={{ padding: space.l, gap: 2 }}><Icon name="heart" size={44} color="#fff" fill /><T kind="title" color="#fff">שניכם אמרתם כן</T></View></View>
        <View style={{ padding: space.l, gap: space.s }}><T kind="h2">{p.name}</T><T color="soft">{`גם ${name} רוצה להגיע לכאן.`}</T><AddButton id={p.id} /><Button soft title="להמשיך" onPress={close} /></View>
      </Card>
    </ScrollView>
  );
}

function Big({ icon, title, label, onPress, fill, color, disabled }: { icon?: IconName; title: string; label: string; onPress: () => void; fill?: boolean; color?: string; disabled?: boolean }) {
  const c = useColors(), size = fill ? 64 : 52;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={() => { touch(); onPress(); }} style={({ pressed }) => ({ alignItems: 'center', gap: 2, minWidth: 64, opacity: disabled ? 0.35 : pressed ? 0.7 : 1 })}>
      <View style={[{ height: size, width: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: fill ? color : c.card }, lift]}>{icon ? <Icon name={icon} size={fill ? 32 : 24} color={fill ? '#fff' : c.good} fill={icon === 'heart'} /> : <T kind="h2" color="good">?</T>}</View>
      <T kind="tiny">{title}</T>
    </Pressable>
  );
}

export function SwipeScreen({ first }: { first?: string }) {
  const s = useStore(), me = useMe(), c = useColors(), inset = useSafeAreaInsets(), lands = routeLands(s.route), other = partner(s);
  const [scope, setScope] = useState(first && (country(first) || SCOPES.some(([k]) => k === first) || (first === THEIRS && other?.started)) ? first : 'all'), [leaving, setLeaving] = useState<{ id: string; a: Answer } | null>(null), [back, setBack] = useState<{ id: string; was: Mark | undefined }[]>([]);
  // The order stays put while swiping: it follows the answers of the quiz and the route, and not every new mark.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const cards = useMemo(() => deck(scope, s.route, me, monthOfTrip(me, s.route.start), s.farRegions, other), [scope, scope === THEIRS ? other?.marks : null, s.route, me.id, me.quiz, me.taste, me.passports, s.farRegions]), rest = left(cards, me.marks), top = rest[0];
  const [offer, setOffer] = useState<Offer | null>(null), [both, setBoth] = useState<Place | null>(null), stopped = !!offer || !!both;
  const done = (id: string, a: Answer) => {
    const p = place(id)!, loved = a === NOPE ? likedIn(p, me.likes) : [];
    setBack((l) => [...l, { id, was: me.marks[id] }]); setMark(id, a); setLeaving(null);
    if (a === YES && saidYes(other, id)) setBoth(p);
    if (loved.length) setOffer({ from: p, loved, list: instead(p, loved, { me, route: s.route, month: monthOfTrip(me, s.route.start), far: s.farRegions }) });
  };
  const take = (p: Place) => { const on = me.marks[p.id] === YES; setMark(p.id, on ? undefined : YES); if (!on) setBack((l) => [...l, { id: p.id, was: me.marks[p.id] }]); };
  const press = (a: Answer) => { if (top && !leaving && !stopped) setLeaving({ id: top.id, a }); };
  const undo = () => { const last = back[back.length - 1]; if (!last || leaving) return; setOffer(null); setBoth(null); setMark(last.id, last.was); setBack(back.slice(0, -1)); };
  const go = (k: string) => { setLeaving(null); setOffer(null); setBoth(null); setBack([]); setScope(k); };
  // The country it was opened from comes first, so the chosen button is in sight.
  const from = first && country(first) ? [first] : [], theirs: [string, string][] = other?.started ? [[THEIRS, `הכן של ${other.name}`]] : [], named = (id: string): [string, string] => [id, country(id)!.name];
  const chips: [string, string][] = [...from.map(named), ...(first === THEIRS ? theirs : []), ...SCOPES.filter(([k]) => k === 'all' || lands.length).map(([k, n]): [string, string] => [k, n]), ...(first === THEIRS ? [] : theirs), ...lands.filter((x) => !from.includes(x)).map(named)];
  return (
    <View style={{ flex: 1, overflow: 'hidden', backgroundColor: c.paper, paddingTop: inset.top + space.s, paddingBottom: Math.max(inset.bottom, space.m) }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m, paddingHorizontal: space.l, paddingBottom: space.s }}>
        <RoundButton icon="back" label="חזרה" onPress={goBack} />
        <View style={{ flex: 1 }}><T kind="h2">כן או לא?</T><T kind="tiny" color="soft">{top ? rest.length === 1 ? 'נשאר מקום אחד' : `נשארו ${rest.length} מקומות` : 'עברת על הכול'}</T></View>
        <Button small soft title="מה שבחרתי" onPress={() => router.push('/choices')} />
      </View>
      <View><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.s, paddingHorizontal: space.l, paddingBottom: space.m }}>{chips.map(([k, n]) => <Chip key={k} title={n} on={k === scope} onPress={() => go(k)} />)}</ScrollView></View>
      <View style={{ flex: 1, marginHorizontal: space.l }}>
        {/* The next card is already there, so its picture is ready when the first one leaves. */}
        {both ? <Match p={both} name={other?.name ?? ''} close={() => setBoth(null)} /> : offer ? <Other offer={offer} on={take} close={() => setOffer(null)} /> : top ? rest.slice(0, 2).reverse().map((p) => <SwipeCard key={p.id} p={p} top={p === top} leave={leaving?.id === p.id ? leaving.a : null} done={done} />) : (
          <Card style={{ marginHorizontal: 0 }}><T kind="h2">סיימנו כאן</T><T>{cards.length ? 'אפשר לשנות כל תשובה, או לעבור למדינה אחרת.' : scope === THEIRS ? 'כאן יופיעו מקומות שהשני אמר עליהם כן.' : 'כל המקומות כאן כבר במסלול.'}</T><Button title="מה שבחרתי" onPress={() => router.push('/choices')} />{scope !== 'all' ? <Button soft title="להמשיך לכל המקומות" onPress={() => go('all')} /> : null}</Card>
        )}
      </View>
      {isKnown(me) || !top || stopped ? null : <Pressable accessibilityRole="link" onPress={() => router.push('/quiz')} style={{ paddingTop: space.s }}><T kind="small" color="good" center>כדי לראות ציון התאמה וכוכבים: כמה שאלות היכרות</T></Pressable>}
      {/* In Hebrew the first one is on the right, the same side the finger goes to for a yes. */}
      <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-end', gap: space.l, paddingTop: space.l }}>
        <Big icon="heart" title="כן" label="כן" fill color={c.deep} disabled={!top || stopped} onPress={() => press(YES)} />
        <Big title="אולי" label="אולי" disabled={!top || stopped} onPress={() => press(MAYBE)} />
        <Big icon="undo" title="לבטל" label="לבטל את האחרון" disabled={!back.length} onPress={undo} />
        <Big icon="close" title="לא" label="לא" fill color="#a8442a" disabled={!top || stopped} onPress={() => press(NOPE)} />
      </View>
    </View>
  );
}
