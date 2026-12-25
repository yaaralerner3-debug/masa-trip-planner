import { useLocalSearchParams } from 'expo-router';
import { WayScreen } from '@/screens/way';

export default function Page() {
  return <WayScreen id={useLocalSearchParams<{ id: string }>().id} />;
}
