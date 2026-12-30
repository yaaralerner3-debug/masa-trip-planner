import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PAINT } from '@/data/photos';
import { BAR, space, useColors } from '@/theme';
import { TopIcons } from './top-icons';
import { RoundButton, T } from './ui';

export const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** A painting that melts into the page, with the name of the screen on it. */
export function Scene({ paint, title, text, back, height = 230, children }: { paint: string; title: string; text?: string; back?: boolean; height?: number; children?: ReactNode }) {
  const c = useColors(), top = useSafeAreaInsets().top;
  return (
    <View style={{ minHeight: height + top, justifyContent: 'flex-end', marginBottom: space.l }}>
      <Image source={PAINT[paint]} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top" accessible={false} />
      <LinearGradient pointerEvents="none" colors={['rgba(14,30,22,0.42)', 'rgba(14,30,22,0.28)', c.paperClear, c.paper]} locations={[0, 0.55, 0.78, 1]} style={StyleSheet.absoluteFill} />
      <View style={{ position: 'absolute', top: top + space.s, start: space.l, end: space.l, flexDirection: 'row', justifyContent: 'space-between' }}>{back ? <RoundButton dark icon="back" label="חזרה" onPress={goBack} /> : <View />}<TopIcons /></View>
      <View style={{ paddingHorizontal: space.xl, paddingTop: top + 62, paddingBottom: 54 }}>
        <T kind="title" color="#fff" style={styles.glow}>{title}</T>
        {text ? <T color="#fff" style={styles.glow}>{text}</T> : null}
        {children}
      </View>
    </View>
  );
}

/** Once the page moves, a strip behind the clock keeps the words from running into it. */
export function useStatusCover() {
  const c = useColors(), top = useSafeAreaInsets().top, [on, setOn] = useState(false);
  return {
    onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => setOn(e.nativeEvent.contentOffset.y > 12),
    cover: on && top ? <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: top, backgroundColor: c.paper }} /> : null,
  };
}

export function Screen({ children, ...scene }: { children: ReactNode } & Parameters<typeof Scene>[0]) {
  const c = useColors(), bar = useStatusCover();
  return (
    <View style={{ flex: 1 }}><ScrollView onScroll={bar.onScroll} scrollEventThrottle={32} style={{ flex: 1, backgroundColor: c.paper }} contentContainerStyle={{ paddingBottom: BAR }} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" automaticallyAdjustKeyboardInsets contentInsetAdjustmentBehavior="never">
      <Scene {...scene} />
      {children}
    </ScrollView>{bar.cover}</View>
  );
}
const styles = StyleSheet.create({ glow: { textShadowColor: 'rgba(10,24,16,0.55)', textShadowRadius: 10, textShadowOffset: { width: 0, height: 1 } } });
