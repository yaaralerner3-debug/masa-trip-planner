import { AppState } from 'react-native';
import { Stack } from 'expo-router/stack';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { planAll } from '@/state/notifications';
import { startSync } from '@/state/sync';
import { refreshWidget } from '@/state/today-widget';
import { getState, useStore, watch } from '@/state/store';
import { setLook, useColors } from '@/theme';
import { useLetters } from '@/theme/letters';

void SplashScreen.preventAutoHideAsync();
/** The first screen comes before any work in the background. */
const AFTER = 1200;

export default function RootLayout() {
  const c = useColors(), ready = useLetters(), look = useStore().look;
  useEffect(() => setLook(look), [look]);
  useEffect(() => { if (ready) void SplashScreen.hideAsync(); }, [ready]);
  // The home screen widget follows every change, and the clock of wherever the phone is now.
  useEffect(() => {
    let wait: ReturnType<typeof setTimeout> | undefined = setTimeout(refreshWidget, AFTER);
    const stop = watch(() => { clearTimeout(wait); wait = setTimeout(refreshWidget, 1500); }), sub = AppState.addEventListener('change', refreshWidget);
    return () => { clearTimeout(wait); stop(); sub.remove(); };
  }, []);
  // Repeating reminders are planned some time ahead, so every opening extends them.
  useEffect(() => { const sync = startSync(), wait = setTimeout(sync.now, AFTER); const sub = AppState.addEventListener('change', (x) => (x === 'active' ? sync.now() : sync.pause())); return () => { clearTimeout(wait); sub.remove(); sync.stop(); }; }, []);
  // A changed route or booking moves the evening-before gear reminders too.
  useEffect(() => {
    let route = getState().route, bookings = getState().bookings, people = getState().people, wait: ReturnType<typeof setTimeout> | undefined = setTimeout(() => void planAll().catch(() => {}), AFTER);
    const stop = watch(() => { const s = getState(); if (s.route === route && s.bookings === bookings && s.people === people) return; route = s.route; bookings = s.bookings; people = s.people; clearTimeout(wait); wait = setTimeout(() => void planAll().catch(() => {}), 3000); });
    return () => { clearTimeout(wait); stop(); };
  }, []);
  if (!ready) return null;
  return <GestureHandlerRootView style={{ flex: 1 }}><Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.paper } }}><Stack.Screen name="start" options={{ gestureEnabled: false, animation: 'fade' }} /><Stack.Screen name="swipe" options={{ gestureEnabled: false }} /></Stack></GestureHandlerRootView>;
}
