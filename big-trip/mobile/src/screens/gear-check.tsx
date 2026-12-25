import { useState } from 'react';
import { View } from 'react-native';
import { goBack, Screen } from '@/components/screen';
import { Button, Card, Check, H2, T } from '@/components/ui';
import { shortDate, today } from '@/engine/dates';
import { checkList, checkNow, dueMove, movesOf } from '@/engine/moves';
import { planAll } from '@/state/notifications';
import { updateMe, useMe, useStore } from '@/state/store';
import { space } from '@/theme';
import { ask } from '@/utils/ask';

/** Before every move: a quick pass over what is easily left behind. */
export function GearCheck() {
  const s = useStore(), me = useMe(), now = today(), [move] = useState(() => dueMove(movesOf(s.route, s.bookings), me, now) ?? checkNow(now)), on = me.checks[move.key]?.on ?? {}, groups = checkList(me, s.route, move), all = groups.flatMap((g) => g.items), left = all.filter((x) => !on[x.id]);
  const set = (f: (v: Record<string, true>) => Record<string, true>, done?: string) => updateMe((p) => { const { [move.key]: old, ...rest } = p.checks; return { ...p, checks: { ...Object.fromEntries(Object.entries(rest).slice(-11)), [move.key]: { on: f(old?.on ?? {}), ...(done ? { done } : {}) } } }; });
  const flip = (id: string) => set((v) => { const n = { ...v }; if (n[id]) delete n[id]; else n[id] = true; return n; });
  const finish = async () => {
    if (left.length && !(await ask('לסיים בכל זאת?', `עוד לא סומנו: ${left.slice(0, 4).map((x) => x.name.split(' (')[0]).join(', ')}${left.length > 4 ? ` ועוד ${left.length - 4}` : ''}.`, 'לסיים'))) return;
    set(() => ({}), now); void planAll().catch(() => {}); goBack();
  };
  return (
    <Screen paint="x-karst" title="בדיקת ציוד" text={`${move.key.startsWith('now') || move.date === now ? '' : `${shortDate(move.date)}: `}${move.text}`} back>
      <Card><T kind="h3">{left.length ? `${all.length - left.length} מתוך ${all.length}` : 'הכול כאן. אפשר לזוז.'}</T></Card>
      {groups.map((g) => <View key={g.title}><H2>{g.title}</H2><Card style={{ gap: 0 }}>{g.items.map((x) => <Check key={x.id} title={x.name} on={!!on[x.id]} onPress={() => flip(x.id)} />)}{g.items.some((x) => !on[x.id]) ? <Button small soft title="הכול כאן" label={`הכול כאן: ${g.title}`} onPress={() => set((v) => ({ ...v, ...Object.fromEntries(g.items.map((x) => [x.id, true as const])) }))} /> : null}</Card></View>)}
      <View style={{ paddingHorizontal: space.l, gap: space.s }}><Button title="סיימתי לבדוק" onPress={finish} /><Button soft title="להמשיך אחר כך" onPress={goBack} /></View>
    </Screen>
  );
}
