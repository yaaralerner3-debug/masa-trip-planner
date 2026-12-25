import { useLocalSearchParams } from 'expo-router';
import { PlaceFit } from '@/screens/place-fit';

export default function Page() {
  return <PlaceFit id={useLocalSearchParams<{ id: string }>().id} />;
}
