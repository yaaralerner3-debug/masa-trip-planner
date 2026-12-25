import { AppState } from 'react-native';
import { Fredoka_500Medium } from '@expo-google-fonts/fredoka/500Medium';
import { Fredoka_600SemiBold } from '@expo-google-fonts/fredoka/600SemiBold';
import { Fredoka_700Bold } from '@expo-google-fonts/fredoka/700Bold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router/stack';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { planAll } from '@/state/notifications';
import { startSync } from '@/state/sync';
import { refreshWidget } from '@/state/today-widget';
import { getState, watch } from '@/state/store';
import { useColors } from '@/theme';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const c = useColors(), [ready, failed] = useFonts({ Fredoka_500Medium, Fredoka_600SemiBold, Fredoka_700Bold });
  useEffect(() => { if (ready || failed) void SplashScreen.hideAsync(); }, [ready, failed]);
  // The home screen widget follows every change, and the clock of wherever the phone is now.
  useEffect(() => {
    refreshWidget();
    let wait: ReturnType<typeof setTimeout> | undefined;
    const stop = watch(() => { clearTimeout(wait); wait = setTimeout(refreshWidget, 1500); }), sub = AppState.addEventListener('change', refreshWidget);
    return () => { clearTimeout(wait); stop(); sub.remove(); };
  }, []);
  // Repeating reminders are planned some time ahead, so every opening extends them.
  useEffect(() => { const sync = startSync(); sync.now(); const sub = AppState.addEventListener('change', (x) => (x === 'active' ? sync.now() : sync.pause())); return () => { sub.remove(); sync.stop(); }; }, []);
  // A changed route or booking moves the evening-before gear reminders too.
  useEffect(() => {
    void planAll().catch(() => {});
    let route = getState().route, bookings = getState().bookings, wait: ReturnType<typeof setTimeout> | undefined;
    const stop = watch(() => { const s = getState(); if (s.route === route && s.bookings === bookings) return; route = s.route; bookings = s.bookings; clearTimeout(wait); wait = setTimeout(() => void planAll().catch(() => {}), 3000); });
    return () => { clearTimeout(wait); stop(); };
  }, []);
  if (!ready && !failed) return null;
  return <GestureHandlerRootView style={{ flex: 1 }}><Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.paper } }}><Stack.Screen name="start" options={{ gestureEnabled: false, animation: 'fade' }} /></Stack></GestureHandlerRootView>;
}
