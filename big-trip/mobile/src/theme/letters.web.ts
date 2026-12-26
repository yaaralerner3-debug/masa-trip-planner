import { Fredoka_500Medium } from '@expo-google-fonts/fredoka/500Medium';
import { Fredoka_600SemiBold } from '@expo-google-fonts/fredoka/600SemiBold';
import { Fredoka_700Bold } from '@expo-google-fonts/fredoka/700Bold';
import { useFonts } from 'expo-font';

export function useLetters() { const [ready, failed] = useFonts({ Fredoka_500Medium, Fredoka_600SemiBold, Fredoka_700Bold }); return ready || !!failed; }
