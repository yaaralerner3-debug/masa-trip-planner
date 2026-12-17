import type { ClipPlatform } from '../types';
import { PLACES } from '../data';
import { haversine } from '../engine/geo';

/**
 * Turns a share link into the platform's official embed URL. The video stays hosted on the
 * platform (official embed = allowed use); we only store the link and the place the user chose.
 */
export function parseClipUrl(raw: string): { platform: ClipPlatform; embed: string; url: string } | { error: string } {
  let u: URL;
  try { u = new URL(raw.trim()); } catch { return { error: 'זה לא נראה כמו קישור. העתיקו את הקישור מכפתור "שיתוף" ← "העתקת קישור".' }; }
  const host = u.hostname.replace(/^www\.|^m\./, '');
  if (host === 'instagram.com' || host === 'instagr.am') {
    const m = u.pathname.match(/\/(?:[^/]+\/)?(p|reel|reels|tv)\/([A-Za-z0-9_-]+)/);
    if (!m) return { error: 'זה קישור לפרופיל באינסטגרם. צריך קישור לפוסט או לריל מסוים (instagram.com/reel/…).' };
    return { platform: 'instagram', embed: `https://www.instagram.com/p/${m[2]}/embed/captioned/`, url: `https://www.instagram.com/${m[1] === 'reels' ? 'reel' : m[1]}/${m[2]}/` };
  }
  if (host === 'youtu.be' || host.endsWith('youtube.com')) {
    const id = host === 'youtu.be' ? u.pathname.slice(1) : u.searchParams.get('v') ?? u.pathname.match(/\/(?:shorts|embed|live)\/([\w-]+)/)?.[1];
    if (!id) return { error: 'לא מצאתי מזהה סרטון בקישור של יוטיוב.' };
    return { platform: 'youtube', embed: `https://www.youtube.com/embed/${id}`, url: `https://www.youtube.com/watch?v=${id}` };
  }
  if (host.endsWith('tiktok.com')) {
    const id = u.pathname.match(/\/video\/(\d+)/)?.[1];
    if (!id) return { error: 'קישור מקוצר של טיקטוק (vm.tiktok.com) לא נתמך. פתחו אותו בדפדפן והעתיקו את הקישור המלא.' };
    return { platform: 'tiktok', embed: `https://www.tiktok.com/embed/v2/${id}`, url: u.origin + u.pathname };
  }
  return { error: 'כרגע נתמכים קישורים מאינסטגרם, יוטיוב וטיקטוק.' };
}

export function nearestPlace(lat: number, lng: number, maxKm = 60) {
  let best: { id: string; km: number } | null = null;
  for (const d of PLACES) {
    const km = haversine(lat, lng, d.lat, d.lng);
    if (km <= maxKm && (!best || km < best.km)) best = { id: d.id, km };
  }
  return best;
}

export const PLATFORM_HE: Record<ClipPlatform, string> = { instagram: 'אינסטגרם', youtube: 'יוטיוב', tiktok: 'טיקטוק' };
export const embedHeight = (p: ClipPlatform) => (p === 'youtube' ? 200 : p === 'tiktok' ? 560 : 520);
