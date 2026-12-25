import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { today } from '@/engine/dates';
import { dueNow } from '@/engine/reminders';
import { useMe } from '@/state/store';
import { space, useColors } from '@/theme';
import { RoundButton, touch } from './ui';

/** Reminders, truth or dare, and Yaruli: always one tap away. */
export function TopIcons() {
  const c = useColors(), due = dueNow(useMe().reminders, today()).length;
  return (
    <View style={{ flexDirection: 'row', gap: space.s }}>
      <View><RoundButton dark icon="bell" label={due ? `תזכורות, ${due} להיום` : 'תזכורות'} onPress={() => router.push('/reminders')} />{due ? <View pointerEvents="none" style={{ position: 'absolute', top: 2, end: 2, width: 12, height: 12, borderRadius: 6, backgroundColor: '#e8613c', borderWidth: 2, borderColor: '#fff' }} /> : null}</View>
      <RoundButton dark icon="cards" label="אמת או חובה" onPress={() => router.push('/play')} />
      <Pressable accessibilityRole="button" accessibilityLabel="יערולי" onPress={() => { touch(); router.push('/yaruli'); }} style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, overflow: 'hidden', borderWidth: 2, borderColor: '#fff', backgroundColor: c.tint, opacity: pressed ? 0.7 : 1 })}>
        <Image source={require('../../assets/yaruli/face.webp')} style={{ width: 40, height: 40 }} contentFit="cover" />
      </Pressable>
    </View>
  );
}
