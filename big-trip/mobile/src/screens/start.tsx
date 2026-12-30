import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Card, Check, Field, T } from '@/components/ui';
import { PAINT } from '@/data/photos';
import { update, updateMe, useMe } from '@/state/store';
import { space } from '@/theme';

export function Start() {
  const me = useMe(), inset = useSafeAreaInsets(), [name, setName] = useState(me.name), [ports, setPorts] = useState(me.passports);
  const port = (k: (typeof ports)[number]) => setPorts(ports.includes(k) ? (ports.length > 1 ? ports.filter((x) => x !== k) : ports) : [...ports, k]);
  const go = () => { updateMe((p) => ({ ...p, name: name.trim(), passports: ports })); update((s) => ({ ...s, started: true })); router.replace('/'); router.push({ pathname: '/tour', params: { first: '1' } }); };
  return (
    <View style={{ flex: 1, backgroundColor: '#2c3b2c' }}>
      <Image source={PAINT['x-pond']} style={StyleSheet.absoluteFill} contentFit="cover" accessible={false} />
      <LinearGradient colors={['rgba(14,30,22,0.5)', 'rgba(14,30,22,0.05)', 'rgba(14,30,22,0.55)']} style={StyleSheet.absoluteFill} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, justifyContent: 'space-between', paddingTop: inset.top + 70, paddingBottom: inset.bottom + space.xl }}>
          <T kind="hero" color="#fff" center style={{ fontSize: 58, lineHeight: 64, textShadowColor: 'rgba(10,24,16,0.6)', textShadowRadius: 14 }}>מזרחולי</T>
          <Card style={{ marginBottom: 0 }}><Field label="איך קוראים לך?" value={name} onChangeText={setName} maxLength={40} returnKeyType="done" onSubmitEditing={go} /><T kind="bodyBold">איזה דרכון יש לך? אפשר לסמן את שניהם</T><Check title="ישראלי" on={ports.includes('il')} onPress={() => port('il')} /><Check title="אוסטרי" on={ports.includes('at')} onPress={() => port('at')} /><T kind="small" color="soft">לפי זה מוצגים כללי הכניסה. כרגע יש מידע רק על שני אלה.</T><Button title="להתחיל" onPress={go} /><Button soft title="יש לי קובץ גיבוי" onPress={() => { updateMe((p) => ({ ...p, name: name.trim(), passports: ports })); update((s) => ({ ...s, started: true })); router.replace('/'); router.push('/backup'); }} /></Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
