import { useState } from 'react';
import { Linking, View } from 'react-native';
import { DateField } from '@/components/date-field';
import { Screen } from '@/components/screen';
import { Button, Card, Check, Chip, Field, H2, LinkText, Note, RoundButton, T, Wrap } from '@/components/ui';
import { addDays, fullDate, today, toUtc } from '@/engine/dates';
import { LEADS, nextTime, relativeDay, REPEATS, type Reminder } from '@/engine/reminders';
import { allowed, planAll } from '@/state/notifications';
import { newId, updateMe, useMe } from '@/state/store';
import { space, useColors } from '@/theme';
import { ask, tell } from '@/utils/ask';

const nextFriday = (d: string) => addDays(d, (5 - new Date(toUtc(d)).getUTCDay() + 7) % 7);
const IDEAS: [string, Partial<Reminder>][] = [
  ['שבת שלום', { name: 'לשלוח שבת שלום', date: nextFriday(today()), repeat: 'w', israel: true }],
  ['יום הולדת', { name: 'יום הולדת ל', repeat: 'y', lead: 3, flowers: true }], ['יום השנה', { name: 'יום השנה שלנו', repeat: 'y', lead: 3, flowers: true }], ['פרחים כל שבועיים', { name: 'פרחים', repeat: 'w2', flowers: true }],
  ['להתקשר הביתה', { name: 'להתקשר הביתה', repeat: 'w' }], ['לגבות תמונות', { name: 'לגבות תמונות', repeat: 'w' }],
];
const blank = (): Reminder => ({ id: '', name: '', date: today(), repeat: '', lead: 0, flowers: false });

export function Reminders() {
  const c = useColors(), me = useMe(), now = today(), [form, setForm] = useState<Reminder | null>(null), [off, setOff] = useState(false);
  const list = me.reminders.map((r) => ({ r, d: nextTime(r, now) })).sort((a, b) => (a.d ?? '9').localeCompare(b.d ?? '9'));
  const set = (x: Partial<Reminder>) => setForm((f) => f && { ...f, ...x });
  const store = (f: (l: Reminder[]) => Reminder[]) => { updateMe((p) => ({ ...p, reminders: f(p.reminders) })); void planAll(); };
  const save = async () => {
    if (!form?.name.trim()) return tell('חסר שם', 'למשל: יום הולדת לאמא.');
    const r = { ...form, name: form.name.trim() };
    if (!r.repeat && r.date < now) return tell('התאריך כבר עבר', 'לבחור תאריך אחר, או שהתזכורת תחזור כל שנה.');
    setOff(!(await allowed(true)));
    store((l) => (r.id ? l.map((x) => (x.id === r.id ? { ...r, done: undefined } : x)) : [...l, { ...r, id: newId() }]));
    setForm(null);
  };
  const remove = async (r: Reminder) => { if (await ask('למחוק את התזכורת?', r.name, 'למחוק', true)) { store((l) => l.filter((x) => x.id !== r.id)); setForm(null); } };
  return (
    <Screen paint="x-karst" title="תזכורות" text="הטלפון מזכיר לבד, בתשע בבוקר. גם בלי קליטה" back>
      {off ? <Card><T kind="h3" color="warn">ההתראות כבויות</T><T>התזכורת נשמרה, אבל הטלפון לא יצלצל עד שמאשרים התראות בהגדרות.</T><Button small title="לפתוח הגדרות" onPress={() => Linking.openSettings()} /></Card> : null}
      {form ? (
        <Card>
          <T kind="h2">{form.id ? 'לשנות תזכורת' : 'תזכורת חדשה'}</T>
          <Field label="מה להזכיר" value={form.name} onChangeText={(name) => set({ name })} placeholder="יום הולדת לאמא" maxLength={80} />
          <DateField label="תאריך" value={form.date} onChange={(date) => set({ date })} />
          <T kind="small" color="soft">כל כמה זמן</T><Wrap>{REPEATS.map(([k, n]) => <Chip key={k} title={n} on={form.repeat === k} onPress={() => set({ repeat: k })} />)}</Wrap>
          {form.israel ? <T kind="small">מצלצל ב־12:00 שעון ישראל, איפה שלא תהיו.</T> : null}<T kind="small" color="soft">מתי להזכיר</T><Wrap>{LEADS.map(([k, n]) => <Chip key={k} title={n} on={form.lead === k} onPress={() => set({ lead: k })} />)}</Wrap>
          <Check title="לצרף קישור להזמנת פרחים" on={form.flowers} onPress={() => set({ flowers: !form.flowers })} />
          <Button title="לשמור" onPress={save} /><Button soft title="לבטל" onPress={() => setForm(null)} />
          {form.id ? <Button soft warn title="למחוק" onPress={() => remove(form)} /> : null}
        </Card>
      ) : <><View style={{ paddingHorizontal: space.l, paddingBottom: space.m }}><Button icon="plus" title="תזכורת חדשה" onPress={() => setForm(blank())} /></View><Wrap style={{ paddingHorizontal: space.l }}>{IDEAS.map(([n, x]) => <Chip key={n} title={n} onPress={() => setForm({ ...blank(), ...x })} />)}</Wrap></>}
      {list.length ? <H2>מה קרוב</H2> : form ? null : <Note>{'\n'}עוד אין תזכורות.</Note>}
      {list.map(({ r, d }) => (
        <Card key={r.id}>
          <View style={{ flexDirection: 'row', gap: space.m, alignItems: 'center' }}><View style={{ flex: 1 }}><T kind="h3">{r.name}</T><T kind="small" color={d && d <= now ? 'warn' : 'soft'}>{d ? [relativeDay(d, now), fullDate(d), REPEATS.find(([k]) => k === r.repeat && k)?.[1]].filter(Boolean).join(' · ') : 'נעשה'}</T></View>{d ? <RoundButton icon="check" label={`סיימתי: ${r.name}`} onPress={() => store((l) => l.map((x) => (x.id === r.id ? { ...x, done: d } : x)))} /> : null}</View>
          <View style={{ flexDirection: 'row', gap: space.l, borderTopWidth: 1, borderColor: c.line, paddingTop: space.s }}>
            <Button small soft title="לשנות" label={`לשנות: ${r.name}`} onPress={() => setForm(r)} />{r.flowers ? <View style={{ justifyContent: 'center' }}><LinkText title="להזמין פרחים" url={`https://www.google.com/search?q=${encodeURIComponent('משלוח פרחים')}`} /></View> : null}
          </View>
        </Card>))}
    </Screen>
  );
}
