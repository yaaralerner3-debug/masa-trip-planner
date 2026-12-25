import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { DateField } from '@/components/date-field';
import { Screen } from '@/components/screen';
import { Button, Card, Chip, Field, H2, Note, RoundButton, T, touch, Wrap } from '@/components/ui';
import { place } from '@/engine/catalog';
import { fullDate, today, weekday } from '@/engine/dates';
import { stopOn } from '@/engine/route';
import { dropFile, fileUri, openFile } from '@/state/files';
import type { DiaryEntry, DocumentEntry } from '@/state/model';
import { choosePhotos, takePhoto } from '@/state/photos';
import { newId, updateMe, useMe, useStore } from '@/state/store';
import { radius, space, useColors } from '@/theme';
import { ask, tell } from '@/utils/ask';

function Pictures({ list, size, onRemove }: { list: DocumentEntry[]; size: number; onRemove?: (d: DocumentEntry) => void }) {
  const c = useColors();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.s }}>
      {list.map((d, i) => { const uri = fileUri(d); return (
        <View key={d.id}>
          <Pressable accessibilityRole="button" accessibilityLabel={`תמונה ${i + 1} מתוך ${list.length}`} onPress={() => { touch(); openFile(d).catch(() => tell('התמונה לא נפתחה')); }}><Image source={uri ? { uri } : undefined} style={{ width: size, height: size, borderRadius: radius.m, backgroundColor: c.tint }} contentFit="cover" /></Pressable>
          {onRemove ? <View style={{ position: 'absolute', top: 4, end: 4 }}><RoundButton dark icon="close" label={`להוציא תמונה ${i + 1}`} onPress={() => onRemove(d)} /></View> : null}
        </View>); })}
    </ScrollView>
  );
}

export function Diary() {
  const s = useStore(), me = useMe(), now = today(), { q } = useLocalSearchParams<{ q?: string }>();
  const blank = (question?: string): DiaryEntry => ({ id: '', date: now, text: '', photos: [], ...(question ? { question } : {}), ...(stopOn(s.route, now) ? { place: stopOn(s.route, now)!.id } : {}) });
  const [x, setX] = useState<DiaryEntry>(() => blank(q)), [busy, setBusy] = useState(false), old = me.diary.find((d) => d.id === x.id), at = x.place && place(x.place);
  const set = (y: Partial<DiaryEntry>) => setX((z) => ({ ...z, ...y }));
  const pick = async (f: () => Promise<DocumentEntry[] | null>) => {
    if (busy) return;
    setBusy(true);
    try { const l = await f(); if (l) setX((z) => ({ ...z, photos: [...z.photos, ...l] })); else tell('אין גישה למצלמה', 'אפשר לאשר בהגדרות הטלפון, או לבחור תמונה קיימת.'); } catch { tell('התמונה לא נשמרה', 'אפשר לנסות שוב, או לבחור תמונה אחרת.'); } finally { setBusy(false); }
  };
  const save = () => {
    const y = { ...x, text: x.text.trim(), id: x.id || newId() };
    updateMe((p) => ({ ...p, diary: [y, ...p.diary.filter((d) => d.id !== y.id)].sort((a, b) => b.date.localeCompare(a.date)) }));
    old?.photos.filter((d) => !y.photos.some((n) => n.id === d.id)).forEach(dropFile);
    setX(blank());
  };
  /** Photos that were never saved leave the phone. Those of a saved page stay. */
  const cancel = () => { x.photos.filter((d) => !old?.photos.some((n) => n.id === d.id)).forEach(dropFile); setX(blank()); };
  const remove = async (d: DiaryEntry) => { if (!(await ask('למחוק את הדף?', d.photos.length ? 'המילים והתמונות שבו יימחקו מהיומן.' : 'המילים יימחקו מהיומן.', 'למחוק', true))) return; updateMe((p) => ({ ...p, diary: p.diary.filter((y) => y.id !== d.id) })); d.photos.forEach(dropFile); if (d.id === x.id) setX(blank()); };
  const near = stopOn(s.route, x.date)?.id;
  return (
    <Screen paint="x-pond" title="היומן שלי" text="מילים ותמונות מהדרך" back>
      <Card>
        {x.question ? <T kind="h3">{x.question}</T> : null}
        <Field label={old ? 'לשנות את הדף' : at ? `מה היה ב${at.name}?` : 'מה עובר עליך היום?'} value={x.text} onChangeText={(text) => set({ text })} multiline maxLength={20000} style={{ minHeight: 130, textAlignVertical: 'top' }} />
        {x.photos.length ? <Pictures list={x.photos} size={110} onRemove={(d) => { if (!old?.photos.some((n) => n.id === d.id)) dropFile(d); set({ photos: x.photos.filter((n) => n.id !== d.id) }); }} /> : null}
        <View style={{ flexDirection: 'row', gap: space.s }}><Button small soft style={{ flex: 1 }} disabled={busy} title="תמונות" icon="plus" onPress={() => pick(choosePhotos)} /><Button small soft style={{ flex: 1 }} disabled={busy} title="לצלם" icon="camera" onPress={() => pick(takePhoto)} /></View>
        <DateField label="מתי" value={x.date} onChange={(date) => { const p = stopOn(s.route, date)?.id; setX(({ place: _, ...z }) => ({ ...z, date, ...(p ?? _ ? { place: p ?? _ } : {}) })); }} />
        {at ? <Wrap><Chip on title={at.name} label={`להוריד את המקום: ${at.name}`} onPress={() => setX(({ place: _, ...z }) => z)} /></Wrap> : near ? <Wrap><Chip title={`להוסיף מקום: ${place(near)!.name}`} onPress={() => set({ place: near })} /></Wrap> : null}
        <Button title="לשמור ביומן" disabled={busy || (!x.text.trim() && !x.photos.length)} onPress={save} />
        {old || x.text || x.photos.length || x.question ? <Button small soft title="לבטל" onPress={cancel} /> : null}
      </Card>
      {me.diary.length ? <H2>הדפים שלי</H2> : <Note>היומן עוד ריק. גם שורה אחת מספיקה.</Note>}
      {me.diary.map((d) => (
        <Card key={d.id}>
          <T kind="small" color="soft">{weekday(d.date)}, {fullDate(d.date)}{d.place ? `, ${place(d.place)!.name}` : ''}</T>
          {d.question ? <T kind="h3">{d.question}</T> : null}{d.text ? <T>{d.text}</T> : null}{d.photos.length ? <Pictures list={d.photos} size={150} /> : null}
          <View style={{ flexDirection: 'row', gap: space.s }}><Button small soft title="לשנות" label={`לשנות את הדף מ־${fullDate(d.date)}`} onPress={() => { if (d.id !== x.id) cancel(); setX(d); }} /><Button small soft warn title="למחוק" label={`למחוק את הדף מ־${fullDate(d.date)}`} onPress={() => remove(d)} /></View>
        </Card>))}
      <Note>היומן פרטי, ושמור רק בטלפון הזה. מה שמצלמים מכאן נשמר ביומן ולא באלבום של הטלפון. כדי לא לאבד אותו שומרים גיבוי.</Note>
    </Screen>
  );
}
