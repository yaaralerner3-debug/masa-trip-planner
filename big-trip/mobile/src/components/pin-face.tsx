import { View } from 'react-native';
import { radius, useColors } from '@/theme';
import type { Pin } from './pin';
import { Photo, T } from './ui';

export const FACE = 50;
/** A place on the map: its picture in a round frame, with how many are bunched there, or its rating. */
export function PinFace({ items, on }: { items: Pin[]; on?: boolean }) {
  const c = useColors(), first = items[0], mark = items.length > 1 ? String(items.length) : first.badge;
  return (
    <View style={{ width: FACE + 12, height: FACE + 6, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ borderWidth: 3, borderColor: on ? '#c9542f' : '#fff', borderRadius: FACE, backgroundColor: c.deep, boxShadow: '0 2px 8px rgba(0,0,0,0.35)' }}>
        <Photo name={(items.find((p) => p.photo) ?? first).photo} style={{ width: FACE - 6, height: FACE - 6, borderRadius: FACE }} />
      </View>
      {mark ? <View style={{ position: 'absolute', top: 0, right: 0, minWidth: 22, height: 22, borderRadius: radius.pill, paddingHorizontal: 4, backgroundColor: c.deep, borderWidth: 1.5, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' }}><T kind="tiny" color="#fff" style={{ lineHeight: 16 }}>{mark}</T></View> : null}
    </View>
  );
}
