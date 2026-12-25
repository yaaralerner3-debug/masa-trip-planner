import { Fredoka_500Medium } from '@expo-google-fonts/fredoka/500Medium';
import { Fredoka_600SemiBold } from '@expo-google-fonts/fredoka/600SemiBold';
import { Fredoka_700Bold } from '@expo-google-fonts/fredoka/700Bold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router/stack';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { planAll } from '@/state/notifications';
import { useColors } from '@/theme';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const c = useColors(), [ready, failed] = useFonts({ Fredoka_500Medium, Fredoka_600SemiBold, Fredoka_700Bold });
  useEffect(() => { if (ready || failed) void SplashScreen.hideAsync(); }, [ready, failed]);
  // Repeating reminders are planned some time ahead, so every opening extends them.
  useEffect(() => { void planAll().catch(() => {}); }, []);
  if (!ready && !failed) return null;
  return <GestureHandlerRootView style={{ flex: 1 }}><Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.paper } }}><Stack.Screen name="start" options={{ gestureEnabled: false, animation: 'fade' }} /></Stack></GestureHandlerRootView>;
}
