import { useLocalSearchParams } from 'expo-router';
import { CountryScreen } from '@/screens/country';

export default function Page() {
  return <CountryScreen id={useLocalSearchParams<{ id: string }>().id} />;
}
