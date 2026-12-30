import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Screen } from '@/components/screen';
import { Button, Card, Check, Chip, Field, H2, T, Wrap } from '@/components/ui';
import { GROUPS, gearFor } from '@/engine/packing';
import { newId, updateMe, useMe, useStore } from '@/state/store';
import { radius, space, useColors } from '@/theme';
import { ask } from '@/utils/ask';

export function Packing() {
  const c = useColors(), me = useMe(), route = useStore().route, [name, setName] = useState('');
  const gear = gearFor(route.stops.map((s) => s.id)), all = [...gear.map((g) => g.id), ...me.extraPacking.map((x) => x.id)], done = all.filter((id) => me.packed[id]).length;
  const toggle = (id: string) => updateMe((p) => { const packed = { ...p.packed }; if (packed[id]) delete packed[id]; else packed[id] = true; return { ...p, packed }; });
  const add = () => { const n = name.trim(); if (n) { updateMe((p) => ({ ...p, extraPacking: [...p.extraPacking, { id: newId(), name: n }] })); setName(''); } };
  const reset = async () => { if (await ask('להתחיל רשימה מחדש?', 'כל הסימונים יימחקו. הדברים שהוספת יישארו.', 'להתחיל מחדש')) updateMe((p) => ({ ...p, packed: {} })); };
  const info = (id: string) => me.gear?.[id] ?? {}, set = (id: string, v: { g?: number; n?: number; buy?: true }) => updateMe((p) => ({ ...p, gear: { ...p.gear, [id]: v } }));
  const [open, setOpen] = useState<string | null>(null);
  const weight = all.reduce((t, id) => t + (info(id).g ?? 0) * (info(id).n ?? 1), 0), unweighed = all.filter((id) => !info(id).g).length, buy = [...gear, ...me.extraPacking].filter((x) => info(x.id).buy);
  const item = (x: { id: string; name: string }, mine?: boolean) => {
    const v = info(x.id), note = [v.n && v.n > 1 ? `${v.n} יחידות` : '', v.g ? `${v.g} גרם ליחידה` : '', v.buy ? 'עוד צריך לקנות' : ''].filter(Boolean).join(' · ');
    return (
      <View key={x.id}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>
          <View style={{ flex: 1 }}><Check title={x.name} text={note} on={!!me.packed[x.id]} onPress={() => toggle(x.id)} /></View>
          <Button small soft title={open === x.id ? 'סגירה' : 'פרטים'} label={`פרטים: ${x.name}`} onPress={() => setOpen(open === x.id ? null : x.id)} />
        </View>
        {open === x.id ? (
          <View style={{ gap: space.s, paddingBottom: space.m }}>
            <Field label="משקל של אחד, בגרמים" value={v.g ? String(v.g) : ''} onChangeText={(t) => set(x.id, { ...v, g: Number(t.replace(/\D/g, '').slice(0, 5)) || undefined })} keyboardType="number-pad" />
            <Field label="כמה" value={v.n ? String(v.n) : ''} onChangeText={(t) => set(x.id, { ...v, n: Number(t.replace(/\D/g, '').slice(0, 2)) || undefined })} keyboardType="number-pad" placeholder="1" />
            <Wrap><Chip title="עוד צריך לקנות" on={!!v.buy} onPress={() => set(x.id, { ...v, buy: v.buy ? undefined : true })} /></Wrap>
            {mine ? <Button small soft warn title="למחוק מהרשימה" onPress={() => updateMe((p) => ({ ...p, extraPacking: p.extraPacking.filter((y) => y.id !== x.id) }))} /> : null}
          </View>
        ) : null}
      </View>
    );
  };
  return (
    <Screen paint="x-karst" title="ציוד" text="לפי המקומות שבמסלול" back>
      <Card><T kind="h3">{done === all.length ? 'הכול בתיק!' : `${done} מתוך ${all.length} בתיק`}</T><View style={{ height: 10, borderRadius: radius.pill, backgroundColor: c.tint }}><View style={{ height: 10, borderRadius: radius.pill, backgroundColor: c.deep, width: `${(done / all.length) * 100}%` }} /></View><Button small title="בדיקה מהירה לפני שזזים" onPress={() => router.push('/check')} />{done ? <Button small soft title="להתחיל את הרשימה מחדש" onPress={reset} /> : null}</Card>
      <Card>
        <T kind="h3">{weight ? `בתיק ${(weight / 1000).toFixed(1)} ק״ג` : 'משקל התיק'}</T>
        <T kind="small" color="soft">{weight ? (unweighed ? unweighed === 1 ? 'בלי דבר אחד שלא נשקל.' : `בלי ${unweighed} דברים שלא נשקלו.` : 'כל הדברים נשקלו.') : 'ב"פרטים" ליד כל דבר כותבים משקל, והסכום מופיע כאן.'}</T>
      </Card>
      {buy.length ? <><H2>עוד צריך לקנות</H2><Card>{buy.map((x) => <T key={x.id}>{x.name}</T>)}</Card></> : null}
      {Object.entries(GROUPS).map(([g, title]) => { const l = gear.filter((x) => x.group === g); return l.length ? <View key={g}><H2>{title}</H2><Card style={{ gap: 0 }}>{l.map((x) => item(x))}</Card></View> : null; })}
      <H2>שלי</H2>
      <Card>{me.extraPacking.map((x) => item(x, true))}
        <Field label="להוסיף דבר לרשימה" value={name} onChangeText={setName} onSubmitEditing={add} returnKeyType="done" maxLength={80} /><Button small title="להוסיף" disabled={!name.trim()} onPress={add} /></Card>
    </Screen>
  );
}
