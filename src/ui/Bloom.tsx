import { useEffect, useState } from 'react';

/** Hand-drawn style flowers for the nostalgic 'bloom' skin. Colours come from CSS variables. */

export function Daisy({ size = 40, petal = 'var(--fl-a, #fff)', heart = 'var(--fl-heart, #f2b134)', className = '', style }: {
  size?: number; petal?: string; heart?: string; className?: string; style?: React.CSSProperties;
}) {
  return (
    <svg className={`flower ${className}`} width={size} height={size} viewBox="-50 -50 100 100" aria-hidden style={style}>
      {Array.from({ length: 8 }, (_, i) => (
        <ellipse key={i} cx="0" cy="-24" rx="11" ry="21" fill={petal} stroke="var(--ink)" strokeWidth="3.2" transform={`rotate(${i * 45})`} />
      ))}
      <circle r="14" fill={heart} stroke="var(--ink)" strokeWidth="3.2" />
      <circle cx="-4" cy="-4" r="3" fill="#fff" opacity=".7" />
    </svg>
  );
}

export function Tulip({ size = 46, color = 'var(--fl-b, #e4572e)', className = '', style }: { size?: number; color?: string; className?: string; style?: React.CSSProperties }) {
  return (
    <svg className={`flower ${className}`} width={size * 0.7} height={size} viewBox="0 0 70 100" aria-hidden style={style}>
      <path d="M35 52 C34 70 36 82 35 97" stroke="var(--ink)" strokeWidth="3.5" fill="none" strokeLinecap="round" />
      <path d="M35 80 C22 70 14 72 10 62 C22 60 30 66 35 78Z" fill="var(--leaf, #8fb996)" stroke="var(--ink)" strokeWidth="3" strokeLinejoin="round" />
      <path d="M14 18 L24 30 L35 10 L46 30 L56 18 C60 40 52 56 35 56 C18 56 10 40 14 18Z" fill={color} stroke="var(--ink)" strokeWidth="3.2" strokeLinejoin="round" />
      <path d="M24 30 C26 40 30 46 35 48" stroke="var(--ink)" strokeWidth="2" fill="none" opacity=".35" />
    </svg>
  );
}

export function Sprig({ size = 40, className = '', style }: { size?: number; className?: string; style?: React.CSSProperties }) {
  return (
    <svg className={`flower ${className}`} width={size} height={size} viewBox="0 0 60 60" aria-hidden style={style}>
      <path d="M30 58 C30 40 31 24 30 6" stroke="var(--ink)" strokeWidth="3" fill="none" strokeLinecap="round" />
      {[[14, -1], [24, 1], [34, -1], [44, 1]].map(([y, sd]) => (
        <ellipse key={y} cx={30 + sd * 9} cy={y} rx="9" ry="5" fill="var(--leaf, #8fb996)" stroke="var(--ink)" strokeWidth="2.6" transform={`rotate(${sd * -35} ${30 + sd * 9} ${y})`} />
      ))}
      <circle cx="30" cy="6" r="5" fill="var(--fl-c, #f4a6b8)" stroke="var(--ink)" strokeWidth="2.6" />
    </svg>
  );
}

const TILT = [-4, 3, -2, 5, -3, 2, -5, 4, -1];
const LIFT = [0, -2, 2, -1, 3, -2, 1, -3, 1];
/** Chunky "handmade" heading: each letter slightly tilted; letters hop on hover. */
export function Wobbly({ text, as: Tag = 'span', className = '' }: { text: string; as?: 'span' | 'h1' | 'h2' | 'h3'; className?: string }) {
  return (
    <Tag className={`wobbly ${className}`} aria-label={text}>
      {[...text].map((c, i) => (
        <span key={i} aria-hidden className="wl" style={{ ['--r' as string]: `${TILT[i % TILT.length]}deg`, ['--y' as string]: `${LIFT[i % LIFT.length]}px`, ['--i' as string]: i }}>
          {c === ' ' ? '\u00a0' : c}
        </span>
      ))}
    </Tag>
  );
}

/** A small burst of flowers (used when you mark a place). Re-keys itself on every `fire`. */
export function Burst({ fire }: { fire: number }) {
  const [n, setN] = useState(0);
  useEffect(() => { if (!fire) return; setN(fire); const t = setTimeout(() => setN(0), 900); return () => clearTimeout(t); }, [fire]);
  if (!n) return null;
  return (
    <span className="burst" key={n} aria-hidden>
      {Array.from({ length: 7 }, (_, i) => (
        <span key={i} style={{ ['--a' as string]: `${i * 51 + 10}deg` }}>
          {i % 2 ? <Daisy size={22} /> : <Daisy size={18} petal="var(--fl-c, #f4a6b8)" />}
        </span>
      ))}
    </span>
  );
}

/** Onboarding hero for the 'bloom' skin. */
export function BloomHero({ onStart }: { onStart: () => void }) {
  const steps = [
    ['1', 'בוחרים מדינה', 'מגלים מדינות עם תמונות, עונות ומחירים.'],
    ['2', 'מסמנים מקומות', 'ערים, איים וטרקים בתוך המדינה, עם המלצות של תרמילאים.'],
    ['3', 'מקבלים מסלול זורם', 'סדר, ימים בכל מקום, מעברים ומחירים, וטיפים לשיפור.'],
  ];
  return (
    <header className="bloom-hero">
      <Daisy size={74} className="bh-f f1" />
      <Tulip size={84} className="bh-f f2" />
      <Daisy size={46} className="bh-f f3" petal="var(--fl-c)" />
      <Sprig size={60} className="bh-f f4" />
      <Tulip size={60} className="bh-f f5" color="var(--fl-d)" />
      <p className="bh-kicker">דרום־מזרח אסיה · מזרח אסיה · הודו ונפאל · אוקיאניה</p>
      <Wobbly as="h1" text="מסע" className="bh-title" />
      <p className="bh-sub">מתכננים את הטיול הגדול, בקטנה.</p>
      <ol className="bh-steps">
        {steps.map(([n, t, x]) => <li key={n}><b>{n}</b><span><strong>{t}</strong>{x}</span></li>)}
      </ol>
      <button className="bloom-btn" onClick={onStart}>יוצאים לדרך 🌼</button>
    </header>
  );
}
