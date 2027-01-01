import Svg, { Path } from 'react-native-svg';
import type { Mode } from '@/engine/ways';

const PATHS = {
  bag: 'M5.5 8.5h13l1 11.5h-15zM8.5 8.5V7.5a3.5 3.5 0 0 1 7 0v1', info: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM12 11v5.5M12 7.8v.4', trek: 'M3 19.5 9.5 8l3.5 6 2-3 6 8.5zM9.5 8V4.5l3 1.2-3 1.3',
  food: 'M7 4v6a2 2 0 0 0 4 0V4M9 4v16M17 4c-2 1.5-3 4-3 7h3v9', bed: 'M3.5 18V7M3.5 14h17v4M7.5 14v-3.5h9a4 4 0 0 1 4 3.5', beach: 'M3 17.5c2-1.6 4-1.6 6 0s4 1.6 6 0 4-1.6 6 0M12 3.5v2M12 13.5a4 4 0 1 0 0-.1M5.5 9.5h-2M20.5 9.5h-2',
  temple: 'M4 20h16M6 20v-7M18 20v-7M10 20v-4.5h4V20M3.5 13 12 8.5l8.5 4.5M6.5 8.5 12 4l5.5 4.5', museum: 'M4 20h16M5 9.5h14L12 4.5zM7 12v5M12 12v5M17 12v5', leaf: 'M5 19c0-8 5-13.5 14.5-14 .5 9-4.5 14-12 13.5M5 19c2-4.5 5-7.5 9-9.5',
  dive: 'M4 9h16v4a3 3 0 0 1-3 3h-2l-1.5-2h-3L9 16H7a3 3 0 0 1-3-3zM20 9V5', paw: 'M8 10a1.8 2.2 0 1 0 0-.1M16 10a1.8 2.2 0 1 0 0-.1M12 7.5a1.6 2 0 1 0 0-.1M12 12.5c-3 0-5 4-3.5 6s2 0 3.5 0 2 2 3.5 0-.5-6-3.5-6z', moto: 'M6 18.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 18.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 15.5h5l3-5h3.5M15 7.5h2.5l.5 8',
  party: 'M9 17.5a2.5 2.5 0 1 1-2.5-2.5A2.5 2.5 0 0 1 9 17.5V6l11-2v11.5a2.5 2.5 0 1 1-2.5-2.5', city: 'M4 20V9h6v11M10 20V4h6v16M16 20v-8h4v8M3 20h18', chat: 'M4 5h16v11H10l-5 4v-4H4z', clip: 'M4 5h16v14H4zM10 9l5 3-5 3z',
  day: 'M5 6.5h14v13H5zM5 10.5h14M9 4v4M15 4v4', route: 'M6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM8 17h7a3 3 0 0 0 0-5H9a3 3 0 0 1 0-5h7',
  discover: 'M11 17.5a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM16 16l4 4', map: 'M9 4.5 3.5 6.5v13l5.5-2 6 2 5.5-2v-13l-5.5 2zM9 4.5v13M15 6.5v13',
  me: 'M12 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM5 20c1-4 4-5.5 7-5.5s6 1.5 7 5.5',
  /* The way back in Hebrew points right, the way in points left. */ back: 'm9 5 7 7-7 7', forward: 'm15 5-7 7 7 7',
  heart: 'M12 19.5S4 15 4 9.2A4.2 4.2 0 0 1 12 7a4.2 4.2 0 0 1 8 2.2C20 15 12 19.5 12 19.5z', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', check: 'm5 12.5 4.5 4.5L19 7.5', close: 'M6 6l12 12M18 6 6 18',
  up: 'm6 14 6-6 6 6', down: 'm6 10 6 6 6-6', lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3', unlock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 6.6-1.6', trash: 'M5 7h14M10 7V4.5h4V7M7 7l1 12.5h8L17 7',
  bell: 'M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15zM10 20.5h4', cards: 'M4.5 7.5l8-2.2 3.2 11.6-8 2.2zM14.5 7h5v12h-3.2M9 10.5l2.6 1.6-1.2 2.8',
  book: 'M12 7c-2-1.5-4.500-2-7.500-2v12.500c3 0 5.500.500 7.500 2 2-1.500 4.500-2 7.500-2V5c-3 0-5.500.500-7.500 2zM12 7v12.500', camera: 'M4 8h4l1.500-2.500h5L16 8h4v11H4zM12 16.500a3.200 3.200 0 1 0 0-6.400 3.200 3.200 0 0 0 0 6.400z',
  share: 'M12 15V4M8 7.5 12 3.5l4 4M5 12v7.5h14V12', around: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 19.5a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15zM12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3',
  undo: 'M9 14 4 9l5-5M4 9h9.5a5.500 5.500 0 0 1 0 11H10', play: 'M8 5.5v13l10.5-6.5z', star: 'm12 4 2.4 5.1 5.6.7-4.1 3.9 1 5.5-4.9-2.7-4.9 2.7 1-5.5L4 9.8l5.6-.7z',
} as const;
const MODES: Record<Mode, string> = {
  fly: 'M3 13.5l18-7-5.5 14-3.5-6zM12 14.5l9-8',
  night: 'M3.5 7v11M3.5 14.5h17V18M20.5 14.5V13a3 3 0 0 0-3-3H10v4.5M6.8 12.5a1.3 1.3 0 1 0 0-2.6 1.3 1.3 0 0 0 0 2.6zM17 4.2a2.3 2.3 0 1 0 2.8 2.8 2 2 0 0 1-2.8-2.8z',
  bus: 'M5 5h14v11H5zM5 10.5h14M8 16v2.5M16 16v2.5', van: 'M3 16V8h11l5 4.5 2 1V16zM14 8v4.5h5M7 17.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM17 17.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z',
  train: 'M7 4h10a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM5 11h14M8.5 17 6.5 20M15.5 17l2 3', ntrain: 'M7 4h10a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM5 11h14M8.5 17 6.5 20M15.5 17l2 3',
  ferry: 'M4 13h16l-2.5 5.5h-11zM7 13V8.5h10V13M12 8.5V5', car: 'M5 16v-4l2-5h10l2 5v4M4 12h16M5 16h14v2.5h-2.5V16M7.5 16v2.5H5V16',
};
export type IconName = keyof typeof PATHS;

export function Icon({ name, mode, color, size = 24, fill }: { name?: IconName; mode?: Mode; color: string; size?: number; fill?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={mode ? MODES[mode] : PATHS[name!]} fill={fill ? color : 'none'} stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
