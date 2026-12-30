import { LinearGradient } from 'expo-linear-gradient';
import { View } from 'react-native';
import { MONTHS } from '@/engine/dates';
import { radius, space, useColors } from '@/theme';
import { Card, T } from './ui';

const SHORT = ['ינו', 'פבר', 'מרץ', 'אפר', 'מאי', 'יוני', 'יולי', 'אוג', 'ספט', 'אוק', 'נוב', 'דצמ'];
const KINDS = {
  good: { name: 'הכי טוב', height: 1, colors: ['#8fd3a8', '#2f8a63'] },
  ok: { name: 'אפשר', height: 0.6, colors: ['#f6dc9a', '#e2b052'] },
  bad: { name: 'פחות מומלץ', height: 0.3, colors: ['#e9b3a0', '#c4715a'] },
} as const;
const HIGH = 96;

/** The months in a list, as stretches: November to February is one, across the new year. */
function stretches(l: number[]): string {
  if (l.length === 12) return 'כל השנה';
  const has = (m: number) => l.includes(((m + 11) % 12) + 1);
  return l.filter((m) => !has(m - 1)).map((from) => { let to = from; while (has(to + 1)) to++; return to === from ? MONTHS[from - 1] : `${MONTHS[from - 1]} עד ${MONTHS[(to - 1) % 12]}`; }).join(', ');
}

/** Twelve months side by side: the fuller the column, the better the time to be there. */
export function Seasons({ name, best, ok, month, text }: { name: string; best: number[]; ok: number[]; month: number | null; text?: string }) {
  const c = useColors();
  if (!best.length && !ok.length) return null;
  const kind = (m: number) => (best.includes(m) ? 'good' : ok.includes(m) ? 'ok' : 'bad');
  return (
    <Card style={{ gap: space.m }}>
      <View style={{ gap: 2 }}>
        <T kind="h3">מתי כדאי להיות ב{name}</T>
        {best.length ? <T kind="small" color="good">הכי כדאי: {stretches(best)}</T> : null}
      </View>
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {SHORT.map((short, i) => {
          const k = KINDS[kind(i + 1)], here = month === i + 1;
          return (
            <View key={short} accessible accessibilityLabel={`${MONTHS[i]}: ${k.name}${here ? ', כשאתם שם' : ''}`} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
              <View style={{ alignSelf: 'stretch', height: HIGH, justifyContent: 'flex-end', borderRadius: radius.pill, overflow: 'hidden', backgroundColor: c.tint }}>
                <LinearGradient colors={k.colors} style={{ height: HIGH * k.height, borderRadius: radius.pill }} />
              </View>
              <View style={{ alignSelf: 'stretch', borderRadius: radius.pill, paddingVertical: 1, backgroundColor: here ? c.deep : 'transparent' }}>
                <T kind="tiny" color={here ? 'onDeep' : 'soft'} center lines={1} style={{ fontSize: 11 }}>{short}</T>
              </View>
            </View>
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.m }}>
        {(['good', 'ok', 'bad'] as const).map((k) => <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}><LinearGradient colors={KINDS[k].colors} style={{ width: 12, height: 12, borderRadius: 6 }} /><T kind="tiny">{KINDS[k].name}</T></View>)}
      </View>
      {month ? <T kind="tiny" color="soft" center>החודש המסומן: {MONTHS[month - 1]}, כשאתם שם לפי המסלול.</T> : null}
      {text ? <T kind="small">{text}</T> : null}
    </Card>
  );
}
