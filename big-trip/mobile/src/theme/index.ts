import { Platform, useColorScheme, type TextStyle, type ViewStyle } from 'react-native';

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
export const useColors = (): Colors => (useColorScheme() === 'dark' ? dark : light);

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
