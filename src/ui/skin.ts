import { useEffect, useState } from 'react';

/** Visual skin, per device. 'bloom' = floral, 'tech' = technical / dark glass. */
export type Skin = 'bloom' | 'tech' | 'nature' | 'cinema' | 'pastel';
export const SKINS: Skin[] = ['bloom', 'tech', 'nature', 'cinema', 'pastel'];
export const SKIN_HE: Record<Skin, string> = { bloom: 'פרחוני', tech: 'טכני', nature: 'טבע', cinema: 'קולנועי', pastel: 'פסטל' };
export const SKIN_DESC: Record<Skin, string> = {
  bloom: 'חמים, צבעוני ונשי: פרחים, כרטיסים בולטים וצללים בסגנון מדבקה',
  tech: 'כהה וטכני: זכוכית, תאורת ניאון, רשת ומספרים חדים',
  nature: 'ירוק ורגוע, בהשראת שבילים ויערות',
  cinema: 'כהה ונקי, תמונות גדולות במרכז',
  pastel: 'בהיר ורך בגוונים של לילך',
};
export const SKIN_ICON: Record<Skin, string> = { bloom: '🌼', tech: '◈', nature: '🌿', cinema: '☾', pastel: '☀' };
const THEME: Record<Skin, string> = { bloom: '#fbf1df', tech: '#060a14', nature: '#f6f6f0', cinema: '#16150f', pastel: '#f6f3ff' };
const KEY = 'trip-planner-skin-v2';
const read = (): Skin => { try { const v = localStorage.getItem(KEY) as Skin; return SKINS.includes(v) ? v : 'bloom'; } catch { return 'bloom'; } };

export function useSkin(): [Skin, (s: Skin) => void] {
  const [skin, setSkin] = useState<Skin>(read);
  useEffect(() => {
    document.documentElement.dataset.skin = skin;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME[skin]);
    try { localStorage.setItem(KEY, skin); } catch { /* private mode */ }
    window.dispatchEvent(new CustomEvent('masa-skin', { detail: skin }));
  }, [skin]);
  // keep several hook users (header button, picker) in sync
  useEffect(() => {
    const h = (e: Event) => setSkin((e as CustomEvent<Skin>).detail);
    window.addEventListener('masa-skin', h);
    return () => window.removeEventListener('masa-skin', h);
  }, []);
  return [skin, setSkin];
}
