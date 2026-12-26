import { useState } from 'react';
import { View } from 'react-native';
import { Screen } from '@/components/screen';
import { Button, Card, Check, Chip, Field, H2, Note, T, Wrap } from '@/components/ui';
import { addGoal, IDEAS, moveGoal, removeGoal, tipFor, toggleGoal, WHENS, type Goal, type When } from '@/engine/goals';
import { newId, update, useStore } from '@/state/store';
import { radius, useColors } from '@/theme';

export function Goals() {
  const c = useColors(), l = useStore().goals, [name, setName] = useState(''), [when, setWhen] = useState<When>('before'), [open, setOpen] = useState<string | null>(null);
  const set = (f: (g: Goal[]) => Goal[]) => update((s) => ({ ...s, goals: f(s.goals) }));
  const add = () => { if (name.trim()) { set((g) => addGoal(g, newId(), name, when)); setName(''); } };
  const done = l.filter((g) => g.done).length, ideas = IDEAS.filter((x) => !l.some((g) => g.name === x.name));
  return (
    <Screen paint="x-karst" title="להספיק" text="מה בא לכם ללמוד ולעשות" back>
      {l.length ? <Card><T kind="h3">{done === l.length ? 'הספקתם הכול!' : `${done} מתוך ${l.length}`}</T><View style={{ height: 10, borderRadius: radius.pill, backgroundColor: c.tint }}><View style={{ height: 10, borderRadius: radius.pill, backgroundColor: c.deep, width: `${(done / l.length) * 100}%` }} /></View></Card> : null}
      {WHENS.map(([w, title]) => { const mine = l.filter((g) => g.when === w); return mine.length ? <View key={w}><H2>{title}</H2><Card>{mine.map((g) => (
        <View key={g.id}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}><View style={{ flex: 1 }}><Check title={g.name} text={tipFor(g.name)} on={!!g.done} onPress={() => set((x) => toggleGoal(x, g.id))} /></View><Button small soft title={open === g.id ? 'סגירה' : 'שינוי'} label={`${open === g.id ? 'סגירה' : 'שינוי'}: ${g.name}`} onPress={() => setOpen(open === g.id ? null : g.id)} /></View>
          {open === g.id ? <Wrap>{WHENS.map(([k, t]) => <Chip key={k} title={t} on={g.when === k} onPress={() => { set((x) => moveGoal(x, g.id, k)); setOpen(null); }} />)}<Button small soft warn title="למחוק" label={`למחוק: ${g.name}`} onPress={() => { set((x) => removeGoal(x, g.id)); setOpen(null); }} /></Wrap> : null}
        </View>))}</Card></View> : null; })}
      <H2>להוסיף</H2>
      <Card><Field label="מה עוד בא לכם להספיק?" value={name} onChangeText={setName} onSubmitEditing={add} returnKeyType="done" maxLength={80} />
        <Wrap>{WHENS.map(([k, t]) => <Chip key={k} title={t} on={when === k} onPress={() => setWhen(k)} />)}</Wrap><Button small title="להוסיף" disabled={!name.trim()} onPress={add} /></Card>
      {ideas.length ? <><H2>רעיונות</H2><Card><Wrap>{ideas.map((x) => <Chip key={x.name} title={`+ ${x.name}`} label={`להוסיף: ${x.name}`} onPress={() => set((g) => addGoal(g, x.id, x.name, x.when))} />)}</Wrap></Card></> : null}
      <Note>רשימה אחת לשניכם. כשהטלפונים מחוברים, כל שינוי וסימון מופיע גם בטלפון השני.</Note>
    </Screen>
  );
}
