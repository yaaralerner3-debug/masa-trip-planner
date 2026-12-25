import { useLocalSearchParams } from 'expo-router';
import { PlaceScreen } from '@/screens/place';

export default function Page() {
  return <PlaceScreen id={useLocalSearchParams<{ id: string }>().id} />;
}
