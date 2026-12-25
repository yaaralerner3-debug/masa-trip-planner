import { useLocalSearchParams } from 'expo-router';
import { MapScreen } from '@/screens/map';

export default function Page() {
  return <MapScreen at={useLocalSearchParams<{ at?: string }>().at} />;
}
