import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import type { SpotKind } from '@/engine/spots';
import { storage } from '@/state/storage';
import { Icon } from './icon';
import { kindOf } from './kinds';
import type { Pin } from './pin';
import { Photo, T } from './ui';

type IconName = NonNullable<Parameters<typeof Icon>[0]['name']>;
/** One color and one picture for each kind of point, the same in the chips, on the pins and around a bunch. */
export const SPOT_KINDS: { id: SpotKind; name: string; icon: IconName; color: string }[] = [
  { id: 'stay', name: 'לינה', icon: 'bed', color: '#2f6fb3' }, { id: 'food', name: 'אוכל', icon: 'food', color: '#c9542f' }, { id: 'shop', name: 'קניות', icon: 'bag', color: '#a8457f' },
  { id: 'sight', name: 'אטרקציות', icon: 'camera', color: '#2b7d5b' }, { id: 'saved', name: 'השמורים שלי', icon: 'heart', color: '#7a4fb0' },
];
const of = (k: SpotKind | undefined) => SPOT_KINDS.find((x) => x.id === k) ?? SPOT_KINDS[3];
const KEY = 'map-kinds';
/** Which kinds are shown is kept on the phone, so the map opens the way it was left. */
export const readKinds = (): SpotKind[] => { try { const l = JSON.parse(storage.get(KEY) ?? 'null'); if (Array.isArray(l)) return SPOT_KINDS.map((k) => k.id).filter((k) => l.includes(k)); } catch { /* the default is below */ } return SPOT_KINDS.map((k) => k.id); };
export const keepKinds = (l: SpotKind[]) => storage.set(KEY, JSON.stringify(l));

const SIZE = 46, R = 20;
/** One point: its photo or the picture of its kind. Several: how many, and a ring that shows of which kinds. */
export function SpotFace({ items, on }: { items: Pin[]; on?: boolean }) {
  const first = items[0], k = of(first.kind), edge = on ? '#ffd24a' : '#fff';
  if (items.length === 1) return (
    <View style={{ width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: 38, height: 38, borderRadius: 13, borderWidth: first.photo ? 3 : 2, borderColor: on ? edge : first.photo ? k.color : '#fff', backgroundColor: k.color, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', boxShadow: '0 2px 6px rgba(0,0,0,0.4)' }}>
        {first.photo ? <Photo name={first.photo} style={{ width: 34, height: 34, borderRadius: 10 }} /> : <Icon name={first.kind === 'sight' && first.tags?.length ? kindOf(first.tags)[0] : k.icon} color="#fff" size={21} />}
      </View>
    </View>
  );
  const round = 2 * Math.PI * R;
  let from = 0;
  return (
    <View style={{ width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ position: 'absolute', width: SIZE, height: SIZE, borderRadius: SIZE, backgroundColor: 'rgba(16,24,34,0.88)', boxShadow: '0 2px 6px rgba(0,0,0,0.4)' }} />
      <Svg width={SIZE} height={SIZE} style={{ position: 'absolute' }}>
        {SPOT_KINDS.map((q) => { const n = items.filter((p) => p.kind === q.id).length; if (!n) return null; const part = (n / items.length) * round, at = from; from += part; return <Circle key={q.id} cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" stroke={q.color} strokeWidth={5} strokeDasharray={`${part} ${round - part}`} strokeDashoffset={-at} />; })}
      </Svg>
      <T kind="bodyBold" color="#fff">{String(items.length)}</T>
    </View>
  );
}

const LIGHT: Record<SpotKind, string> = { stay: '#9cc6f5', food: '#ffb08a', shop: '#f0abd6', sight: '#93dcb9', saved: '#cdb0f5' };
/** The name of a point, in the color of its kind, light enough for a dark map. */
export const spotInk = (p: Pin, dark: boolean) => (dark ? LIGHT[of(p.kind).id] : of(p.kind).color);
/** On the street map a point is a round sign, like the ones Apple draws. Ours have a white edge, so they stand out. */
export function SpotDisc({ items, on }: { items: Pin[]; on?: boolean }) {
  if (items.length > 1) return <SpotFace items={items} on={on} />;
  const p = items[0], k = of(p.kind);
  return <View style={{ width: 34, height: 34, borderRadius: 17, borderWidth: 2.5, borderColor: on ? '#ffd24a' : '#fff', backgroundColor: k.color, alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 5px rgba(0,0,0,0.4)' }}><Icon name={p.kind === 'sight' && p.tags?.length ? kindOf(p.tags)[0] : k.icon} color="#fff" size={18} /></View>;
}
