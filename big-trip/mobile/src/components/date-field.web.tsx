import { View } from 'react-native';
import { isDate } from '@/engine/dates';
import { space } from '@/theme';
import { T } from './ui';

export function DateField({ label, value, onChange }: { label: string; value: string | null; onChange: (d: string) => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.m, minHeight: 50 }}>
      <T style={{ flexShrink: 1 }}>{label}</T>
      <input type="date" aria-label={label} value={value || ''} onChange={(e) => isDate(e.target.value) && onChange(e.target.value)} style={{ minHeight: 44, borderRadius: 14, border: '1px solid #cfd6c9', padding: '0 12px', font: '16px Fredoka_500Medium' }} />
    </View>
  );
}
