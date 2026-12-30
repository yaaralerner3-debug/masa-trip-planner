import { useSyncExternalStore } from 'react';
import { Appearance, Platform, useColorScheme, type TextStyle, type ViewStyle } from 'react-native';
import type { Look } from '../state/model';

/** The only place for colours, sizes and shadows. */
const light = {
  ink: '#1f2d25', soft: '#5d6c61', paper: '#f5f3ea', paperClear: 'rgba(245,243,234,0)', line: '#e2dfd2', card: '#fffef9', deep: '#1d5a43', deepEnd: '#2f7758',
  good: '#1d6147', warn: '#a8442a', tint: '#e4eadb', bar: 'rgba(251,251,246,0.96)', onDeep: '#ffffff', sea: '#dfe8e2', land: '#fbf9f0', coast: '#b9c4b4',
};
const dark: typeof light = {
  ink: '#eef0e6', soft: '#a9b6aa', paper: '#14201a', paperClear: 'rgba(20,32,26,0)', line: '#31423a', card: '#1e2d25', deep: '#2c6248', deepEnd: '#3a7a5b',
  good: '#8fcfac', warn: '#f0a187', tint: '#2a3d32', bar: 'rgba(30,45,37,0.97)', onDeep: '#ffffff', sea: '#182720', land: '#2a3b31', coast: '#4a6153',
};
export type Colors = typeof light;
/** The widget is drawn outside the app, so it gets its colours handed over. */
export const palettes = { light, dark };

type Tints = Partial<Colors>;
/** What each choice of colour changes, in light and in dark. Green is the base. White words stay readable on every `deep`. */
export const ACCENTS: Record<Look['color'], { name: string; light: Tints; dark: Tints }> = {
  green: { name: 'ירוק', light: {}, dark: {} },
  sea: { name: 'ים', light: { deep: '#1c567a', deepEnd: '#2b7099', good: '#1b5a80', tint: '#dfeaf2' }, dark: { deep: '#2a5f82', deepEnd: '#38769e', good: '#93c8ea', tint: '#263a47' } },
  pink: { name: 'ורוד', light: { deep: '#9c3562', deepEnd: '#b94d7b', good: '#93305b', tint: '#f6e2ea' }, dark: { deep: '#98456a', deepEnd: '#b15a81', good: '#f2a9c6', tint: '#44303a' } },
  purple: { name: 'סגול', light: { deep: '#59428a', deepEnd: '#7159a5', good: '#553e86', tint: '#e8e3f4' }, dark: { deep: '#64509a', deepEnd: '#7a66b0', good: '#c1b0f0', tint: '#342f48' } },
  sunset: { name: 'שקיעה', light: { deep: '#8f4a14', deepEnd: '#ab6023', good: '#85440f', tint: '#f5e6d5' }, dark: { deep: '#94561f', deepEnd: '#ab6c31', good: '#f0bc85', tint: '#453423' } },
};
let color: Look['color'] = 'green';
const watching = new Set<() => void>();
const made = new Map<string, Colors>();
const read = () => color;
const watch = (f: () => void) => { watching.add(f); return () => { watching.delete(f); }; };
/** The choice made on this phone. Light or dark is handed to the system, so maps and date pickers follow too. */
export function setLook(look: Look | undefined) {
  Appearance.setColorScheme?.(!look || look.mode === 'auto' ? 'unspecified' : look.mode);
  color = look && ACCENTS[look.color] ? look.color : 'green';
  watching.forEach((f) => f());
}
export function useColors(): Colors {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light', chosen = useSyncExternalStore(watch, read, read), key = `${chosen}-${scheme}`;
  let c = made.get(key);
  if (!c) made.set(key, (c = { ...palettes[scheme], ...ACCENTS[chosen][scheme] }));
  return c;
}

/** One colour for each country along a drawn route. White words are readable on all of them. */
export const ROUTE = ['#1d5a43', '#a8442a', '#2f5d8a', '#8a5a12', '#6b4a86', '#2b6f74', '#93405f'] as const;

export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 20, xxl: 32 } as const;
export const radius = { s: 12, m: 16, l: 22, pill: 999 } as const;
/** On the phone the letters are built into the app, under the names inside the font files, so opening never waits for them. */
export const fonts = Platform.OS === 'web' ? { regular: 'Fredoka_500Medium', bold: 'Fredoka_600SemiBold', heavy: 'Fredoka_700Bold' } : { regular: 'Fredoka-Medium', bold: 'Fredoka-SemiBold', heavy: 'Fredoka-Bold' };
/** Room under every scroll for the floating tab bar. */
export const BAR = 116;

/** On the phone "left" follows the reading direction, so in Hebrew it is the right side. A browser needs it said plainly. */
const start: TextStyle = Platform.OS === 'web' ? { textAlign: 'right', writingDirection: 'rtl' } : { textAlign: 'left', writingDirection: 'rtl' };
export const type = {
  hero: { fontFamily: fonts.heavy, fontSize: 44, lineHeight: 50, ...start },
  title: { fontFamily: fonts.heavy, fontSize: 38, lineHeight: 44, ...start },
  h2: { fontFamily: fonts.bold, fontSize: 24, lineHeight: 30, ...start },
  h3: { fontFamily: fonts.bold, fontSize: 19, lineHeight: 25, ...start },
  body: { fontFamily: fonts.regular, fontSize: 17, lineHeight: 25, ...start },
  bodyBold: { fontFamily: fonts.bold, fontSize: 17, lineHeight: 25, ...start },
  small: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21, ...start },
  tiny: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18, ...start },
} satisfies Record<string, TextStyle>;

export const lift: ViewStyle = { boxShadow: '0 1px 2px rgba(20,44,30,0.10), 0 8px 20px -6px rgba(20,44,30,0.18)' };
