import { useEffect, useState } from 'react';

/** Visual skin: 'cinema' (dark, earthy, photo-first) or 'pastel' (soft lavender). Per device. */
export type Skin = 'bloom' | 'nature' | 'cinema' | 'pastel';
export const SKINS: Skin[] = ['bloom', 'nature', 'cinema', 'pastel'];
export const SKIN_HE: Record<Skin, string> = { bloom: 'פרחוני נוסטלגי', nature: 'טבע', cinema: 'קולנועי', pastel: 'פסטל' };
const KEY = 'trip-planner-skin-v2';
const read = (): Skin => { try { const v = localStorage.getItem(KEY) as Skin; return SKINS.includes(v) ? v : 'bloom'; } catch { return 'bloom'; } };

export function useSkin(): [Skin, (s: Skin) => void] {
  const [skin, setSkin] = useState<Skin>(read);
  useEffect(() => {
    document.documentElement.dataset.skin = skin;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', skin === 'cinema' ? '#16150f' : skin === 'bloom' ? '#fbf1df' : skin === 'nature' ? '#f6f6f0' : '#f6f3ff');
    try { localStorage.setItem(KEY, skin); } catch { /* private mode */ }
  }, [skin]);
  return [skin, setSkin];
}
