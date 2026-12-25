import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { TabBar, TABS } from '@/components/tab-bar';
import { getState } from '@/state/store';

export default function TabsLayout() {
  if (!getState().started) return <Redirect href="/start" />;
  return <Tabs tabBar={(p) => <TabBar {...p} />} screenOptions={{ headerShown: false }}>{TABS.map((t) => <Tabs.Screen key={t.name} name={t.name} options={{ title: t.title }} />)}</Tabs>;
}
