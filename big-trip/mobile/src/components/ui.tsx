import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import { PAINT, PHOTOS, QUIZ } from '@/data/photos';
import { fonts, lift, radius, space, type, useColors, type Colors } from '@/theme';
import { openUrl } from '@/utils/open';
import { Icon, type IconName } from './icon';

export const touch = () => { if (Platform.OS === 'ios') void Haptics.selectionAsync(); };

type Kind = keyof typeof type;
export function T({ kind = 'body', color = 'ink', center, style, lines, children, ...rest }: { kind?: Kind; color?: keyof Colors | '#fff'; center?: boolean; style?: StyleProp<TextStyle>; lines?: number; children: ReactNode; accessibilityRole?: 'header' }) {
  const c = useColors();
  const heading = kind === 'hero' || kind === 'title' || kind === 'h2';
  return <Text accessibilityRole={heading ? 'header' : undefined} {...rest} numberOfLines={lines} maxFontSizeMultiplier={1.35} style={[type[kind], { color: color === '#fff' ? color : c[color] }, center && { textAlign: 'center' }, style]}>{children}</Text>;
}

export function Photo({ name, style, label }: { name?: string; style?: StyleProp<ViewStyle>; label?: string }) {
  const c = useColors();
  const source = name ? PHOTOS[name] ?? PAINT[name] ?? QUIZ[name] : undefined;
  return <View style={[{ backgroundColor: c.tint, overflow: 'hidden' }, style]}>{source ? <Image source={source} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} recyclingKey={name} accessibilityLabel={label} accessible={!!label} /> : null}</View>;
}
/** Darkens the bottom of a picture so white words stay readable. */
export const Shade = ({ from = 0.35 }: { from?: number }) => <LinearGradient pointerEvents="none" colors={['rgba(12,24,18,0)', 'rgba(12,24,18,0.72)']} locations={[from, 1]} style={StyleSheet.absoluteFill} />;

/** A thin line that fills up as the answers come in. */
export function Progress({ part, light, label }: { part: number; light?: boolean; label: string }) {
  const c = useColors();
  return <View accessible accessibilityRole="progressbar" accessibilityLabel={label} style={{ height: 6, borderRadius: radius.pill, backgroundColor: light ? 'rgba(255,255,255,0.35)' : c.tint, overflow: 'hidden' }}><View style={{ height: 6, borderRadius: radius.pill, backgroundColor: light ? '#fff' : c.deep, width: `${Math.round(part * 100)}%` }} /></View>;
}

export function Card({ children, style, onPress, label }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; label?: string }) {
  const c = useColors();
  const box: ViewStyle = { backgroundColor: c.card, borderRadius: radius.l, borderCurve: 'continuous', padding: space.l, gap: space.s, marginHorizontal: space.l, marginBottom: space.m };
  if (!onPress) return <View style={[box, lift, style]}>{children}</View>;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => { touch(); onPress(); }} style={({ pressed }) => [box, lift, style, pressed && { opacity: 0.85 }]}>{children}</Pressable>;
}

export function Button({ title, onPress, soft, small, disabled, icon, style, warn, label }: { title: string; onPress: () => void; soft?: boolean; small?: boolean; disabled?: boolean; icon?: IconName; style?: StyleProp<ViewStyle>; warn?: boolean; label?: string }) {
  const c = useColors();
  const ink = soft ? (warn ? c.warn : c.good) : c.onDeep;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label ?? title} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={() => { touch(); onPress(); }}
      style={({ pressed }) => [{ minHeight: small ? 44 : 54, borderRadius: radius.pill, overflow: 'hidden', justifyContent: 'center', backgroundColor: soft ? c.tint : c.deep, opacity: disabled ? 0.4 : pressed ? 0.8 : 1 }, !soft && !small && lift, style]}>
      {soft ? null : <LinearGradient colors={[c.deepEnd, c.deep]} style={StyleSheet.absoluteFill} />}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s, paddingHorizontal: small ? space.l : space.xl, paddingVertical: space.s }}>
        {icon ? <Icon name={icon} color={ink} size={20} /> : null}
        <Text maxFontSizeMultiplier={1.25} style={{ fontFamily: fonts.bold, fontSize: small ? 16 : 18, color: ink, textAlign: 'center' }}>{title}</Text>
      </View>
    </Pressable>
  );
}

export function RoundButton({ icon, label, onPress, disabled, on, dark, size = 44 }: { icon: IconName; label: string; onPress: () => void; disabled?: boolean; on?: boolean; dark?: boolean; size?: number }) {
  const c = useColors();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled, selected: on }} disabled={disabled} onPress={() => { touch(); onPress(); }}
      style={({ pressed }) => ({ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: dark ? 'rgba(18,34,26,0.55)' : on ? c.deep : c.tint, opacity: disabled ? 0.3 : pressed ? 0.7 : 1 })}>
      <Icon name={icon} color={dark || on ? '#fff' : c.good} size={22} fill={icon === 'heart' && on} />
    </Pressable>
  );
}

export function Chip({ title, on, onPress, disabled, label }: { title: string; on?: boolean; onPress: () => void; disabled?: boolean; label?: string }) {
  const c = useColors();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !!on, disabled: !!disabled }} aria-pressed={!!on} accessibilityLabel={label ?? title} disabled={disabled} onPress={() => { touch(); onPress(); }}
      style={{ minHeight: 44, paddingHorizontal: space.l, borderRadius: radius.pill, justifyContent: 'center', backgroundColor: on ? c.deep : c.card, borderWidth: 1, borderColor: on ? c.deep : c.line, opacity: disabled ? 0.55 : 1 }}>
      <Text maxFontSizeMultiplier={1.25} style={{ fontFamily: fonts.bold, fontSize: 16, color: on ? c.onDeep : c.good }}>{title}</Text>
    </Pressable>
  );
}

export function Row({ title, text, right, onPress, first }: { title: string; text?: string; right?: ReactNode; onPress?: () => void; first?: boolean }) {
  const c = useColors();
  const inside = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: 60, paddingVertical: space.m, borderTopWidth: first ? 0 : StyleSheet.hairlineWidth, borderColor: c.line }}>
      <View style={{ flex: 1 }}><T kind="h3">{title}</T>{text ? <T kind="small" color="soft">{text}</T> : null}</View>
      {right ?? (onPress ? <Icon name="forward" color={c.soft} size={20} /> : null)}
    </View>
  );
  return onPress ? <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={() => { touch(); onPress(); }}>{inside}</Pressable> : inside;
}

export function Check({ title, text, on, onPress }: { title: string; text?: string; on: boolean; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable accessibilityRole="checkbox" accessibilityLabel={title} accessibilityState={{ checked: on }} aria-checked={on} onPress={() => { touch(); onPress(); }} style={{ flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: 50, paddingVertical: space.s }}>
      <View style={{ width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: on ? c.deep : c.soft, backgroundColor: on ? c.deep : 'transparent', alignItems: 'center', justifyContent: 'center' }}>{on ? <Icon name="check" color="#fff" size={18} /> : null}</View>
      <View style={{ flex: 1 }}><T color={on ? 'soft' : 'ink'}>{title}</T>{text ? <T kind="tiny" color="soft">{text}</T> : null}</View>
    </Pressable>
  );
}

export function Field({ label, ...rest }: { label: string } & TextInputProps) {
  const c = useColors();
  const [focus, setFocus] = useState(false), box = useRef<ComponentRef<typeof TextInput>>(null);
  return (
    <View style={{ gap: space.xs }}>
      {/* A tap on the words above opens the field too. The field itself already says its name to VoiceOver. */}
      <Pressable accessible={false} onPress={() => box.current?.focus()}><T kind="small" color="soft">{label}</T></Pressable>
      <TextInput ref={box} accessibilityLabel={label} placeholderTextColor={c.soft} {...rest} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
        style={[type.body, { minHeight: 50, borderRadius: radius.m, borderWidth: 1.5, borderColor: focus ? c.good : c.line, backgroundColor: c.paper, color: c.ink, paddingHorizontal: space.l, paddingVertical: space.s, lineHeight: 22 }]} />
    </View>
  );
}

export const H2 = ({ children }: { children: ReactNode }) => <T kind="h2" style={{ marginHorizontal: space.xl, marginTop: space.xxl, marginBottom: space.m }}>{children}</T>;
export const Note = ({ children }: { children: ReactNode }) => <T kind="small" color="soft" style={{ marginHorizontal: space.xl, marginBottom: space.m }}>{children}</T>;
export function LinkText({ title, url }: { title: string; url: string }) {
  return <Pressable accessibilityRole="link" accessibilityLabel={title} hitSlop={10} onPress={() => openUrl(url)}><T kind="small" color="good" style={{ textDecorationLine: 'underline', paddingVertical: 4 }}>{title}</T></Pressable>;
}
export const Wrap = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s, alignItems: 'center' }, style]}>{children}</View>;
export function Bullets({ items, color = 'ink' }: { items: string[]; color?: 'ink' | 'soft' }) {
  return <View style={{ gap: 6 }}>{items.map((t) => <View key={t} style={{ flexDirection: 'row', gap: space.s }}><T color="good">•</T><T color={color} style={{ flex: 1 }}>{t}</T></View>)}</View>;
}
