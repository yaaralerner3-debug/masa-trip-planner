import { useLocalSearchParams } from 'expo-router';
import { PlanScreen } from '@/screens/build';

export default function Page() {
  return <PlanScreen style={useLocalSearchParams<{ style: string }>().style} />;
}
