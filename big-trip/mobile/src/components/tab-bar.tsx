import type { ComponentProps } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { Tabs } from 'expo-router/js-tabs';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fonts, lift, radius, space, useColors } from '@/theme';
import { Icon, type IconName } from './icon';
import { touch } from './ui';

export const TABS: { name: string; title: string; icon: IconName }[] = [
  { name: 'index', title: 'היום', icon: 'day' }, { name: 'route', title: 'מסלול', icon: 'route' }, { name: 'discover', title: 'גילוי', icon: 'discover' }, { name: 'map', title: 'מפה', icon: 'map' }, { name: 'me', title: 'אני', icon: 'me' },
];
type BarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

export function TabBar({ state, navigateToTab }: BarProps) {
  const c = useColors(), bottom = useSafeAreaInsets().bottom;
  return (
    <View accessibilityRole="tablist" style={[{ position: 'absolute', start: space.m, end: space.m, bottom: Math.max(bottom, space.m), flexDirection: 'row', padding: 6, borderRadius: radius.pill, backgroundColor: c.bar, borderWidth: StyleSheet.hairlineWidth, borderColor: c.line }, lift]}>
      {state.routes.map((r, i) => {
        const tab = TABS.find((t) => t.name === r.name);
        if (!tab) return null;
        const on = state.index === i;
        return (
          <Pressable key={r.key} accessibilityRole="tab" accessibilityLabel={tab.title} accessibilityState={{ selected: on }} aria-selected={on} style={{ flex: 1, height: 56, borderRadius: radius.pill, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', gap: 1 }}
            onPress={() => { touch(); if (!on) navigateToTab(r.key); }}>
            {on ? <LinearGradient colors={[c.deepEnd, c.deep]} style={StyleSheet.absoluteFill} /> : null}
            <Icon name={tab.icon} color={on ? '#fff' : c.soft} size={23} />
            <Text allowFontScaling={false} style={{ fontFamily: on ? fonts.bold : fonts.regular, fontSize: 13, color: on ? '#fff' : c.soft }}>{tab.title}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
