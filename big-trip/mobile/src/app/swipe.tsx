import { useLocalSearchParams } from 'expo-router';
import { SwipeScreen } from '@/screens/swipe';

export default function Page() {
  return <SwipeScreen first={useLocalSearchParams<{ scope?: string }>().scope} />;
}
