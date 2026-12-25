import DateTimePicker from '@react-native-community/datetimepicker';
import { View } from 'react-native';
import { fromUtc, today, toUtc } from '@/engine/dates';
import { space, useColors } from '@/theme';
import { T } from './ui';

/** The iPhone's own date picker. It works in UTC so a day never slips. */
export function DateField({ label, value, onChange }: { label: string; value: string | null; onChange: (d: string) => void }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.m, minHeight: 50 }}>
      <T style={{ flexShrink: 1 }}>{label}</T>
      <DateTimePicker value={new Date(toUtc(value || today()))} mode="date" display="compact" locale="he-IL" timeZoneName="UTC" accentColor={c.good} onValueChange={(_, d) => onChange(fromUtc(d.getTime()))} />
    </View>
  );
}
