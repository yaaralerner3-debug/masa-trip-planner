import * as Location from 'expo-location';
import type { LatLon } from '../engine/catalog';

/** Asks the phone where it is, once. GPS works with no reception, and the answer is never saved or sent. */
export async function whereAmI(): Promise<{ ok: true; at: LatLon } | { ok: false; why: 'no' | 'failed' }> {
  if (!(await Location.requestForegroundPermissionsAsync()).granted) return { ok: false, why: 'no' };
  try {
    const fresh = (await Location.getLastKnownPositionAsync({ maxAge: 120000, requiredAccuracy: 200 })) ?? (await Promise.race([Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }), new Promise<null>((r) => { setTimeout(() => r(null), 30000); })]));
    return fresh ? { ok: true, at: [fresh.coords.latitude, fresh.coords.longitude] } : { ok: false, why: 'failed' };
  } catch { return { ok: false, why: 'failed' }; }
}
