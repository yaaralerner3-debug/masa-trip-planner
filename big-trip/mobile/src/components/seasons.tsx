import { View } from 'react-native';
import { MONTHS } from '@/engine/dates';
import { radius, space, useColors } from '@/theme';
import { Card, T } from './ui';

const KINDS = { good: ['הכי טוב', 64], ok: ['אפשר', 40], bad: ['פחות מומלץ', 18] } as const;

/** Twelve months side by side: the taller the bar, the better the time to be there. */
export function Seasons({ name, best, ok, month, text }: { name: string; best: number[]; ok: number[]; month: number | null; text?: string }) {
  const c = useColors(), fill = { good: c.good, ok: c.coast, bad: c.line };
  if (!best.length && !ok.length) return null;
  const kind = (m: number) => (best.includes(m) ? 'good' : ok.includes(m) ? 'ok' : 'bad');
  return (
    <Card>
      <T kind="h3">מתי כדאי להיות ב{name}</T>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3 }}>
        {MONTHS.map((n, i) => (
          <View key={n} accessible accessibilityLabel={`${n}: ${KINDS[kind(i + 1)][0]}`} style={{ flex: 1, alignItems: 'center', gap: space.xs }}>
            <View style={{ alignSelf: 'stretch', height: KINDS[kind(i + 1)][1], borderRadius: radius.pill, backgroundColor: fill[kind(i + 1)], borderWidth: month === i + 1 ? 2 : 0, borderColor: c.warn }} />
            <T kind="tiny" color={month === i + 1 ? 'warn' : 'soft'} center>{i + 1}</T>
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.m }}>
        {(['good', 'ok', 'bad'] as const).map((k) => <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}><View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: fill[k] }} /><T kind="tiny">{KINDS[k][0]}</T></View>)}
      </View>
      {month ? <T kind="small" color="soft">המסגרת האדומה: {MONTHS[month - 1]}, כשאתם שם לפי המסלול.</T> : null}
      {text ? <T kind="small">{text}</T> : null}
    </Card>
  );
}
