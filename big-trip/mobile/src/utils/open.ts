import { Alert, Linking } from 'react-native';

/** Opens a page or an app outside. Everything else in the app works without it. */
export async function openUrl(url: string) {
  try { await Linking.openURL(url); } catch { Alert.alert('הקישור לא נפתח', 'אולי אין קליטה כרגע. שאר האפליקציה עובדת גם בלי אינטרנט.'); }
}
