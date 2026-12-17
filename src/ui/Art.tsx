import type React from 'react';
/** Original inline illustrations: brand mark + onboarding hero scene (mountains, sun, plane, pins). */

export function Logo({ small }: { small?: boolean }) {
  return (
    <div className={`logo${small ? ' sm' : ''}`}>
      <svg viewBox="0 0 40 40" width={small ? 34 : 44} height={small ? 34 : 44} aria-hidden>
        <defs>
          <linearGradient id="lg-a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#8b7cf6" /><stop offset="1" stopColor="#ff9a8b" /></linearGradient>
        </defs>
        <rect x="2" y="2" width="36" height="36" rx="12" fill="url(#lg-a)" />
        <path d="M8 29l8-12 5 7 3-4 8 9z" fill="#fff" opacity=".95" />
        <circle cx="27" cy="13" r="3.5" fill="#ffe08a" />
        <path d="M9 31c6-3 16-3 22 0" stroke="#2a2160" strokeOpacity=".35" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      </svg>
      <span>מסע</span>
    </div>
  );
}

export function HeroArt() {
  return (
    <svg className="hero-art" viewBox="0 0 420 340" role="img" aria-label="איור: הרים, שמש ומטוס">
      <defs>
        <linearGradient id="h-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c9c0ff" /><stop offset="1" stopColor="#ffd9c7" /></linearGradient>
        <linearGradient id="h-sun" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffe08a" /><stop offset="1" stopColor="#ff9a8b" /></linearGradient>
        <linearGradient id="h-m1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7b6cf6" /><stop offset="1" stopColor="#4b3fb5" /></linearGradient>
        <linearGradient id="h-m2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#a99cff" /><stop offset="1" stopColor="#8a7cf0" /></linearGradient>
        <linearGradient id="h-sea" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#5ec6d8" /><stop offset="1" stopColor="#7b9cf6" /></linearGradient>
        <clipPath id="h-clip"><rect x="10" y="10" width="400" height="320" rx="44" /></clipPath>
      </defs>
      <g clipPath="url(#h-clip)">
        <rect x="0" y="0" width="420" height="340" fill="url(#h-sky)" />
        <circle cx="300" cy="120" r="54" fill="url(#h-sun)" />
        <circle cx="300" cy="120" r="78" fill="#fff" opacity=".18" />
        <path d="M60 80c10-12 30-12 38 0 12-4 22 4 20 14H48c-4-8 2-16 12-14z" fill="#fff" opacity=".85" />
        <path d="M330 58c8-9 22-9 28 0 9-3 17 3 15 10h-52c-3-6 2-12 9-10z" fill="#fff" opacity=".7" />
        <path d="M-10 260l90-120 50 60 40-50 110 130z" fill="url(#h-m2)" />
        <path d="M80 140l22 30-12-4-10 12-10-14-14 4z" fill="#fff" opacity=".9" />
        <path d="M120 290l110-150 70 80 40-40 100 110z" fill="url(#h-m1)" />
        <path d="M230 140l26 34-14-5-12 13-11-14-16 5z" fill="#fff" />
        <path d="M0 268c40-10 80 10 120 0s80-12 130 0 90 10 170-4v80H0z" fill="url(#h-sea)" />
        <path d="M30 290c20-6 40 4 60 0M180 300c22-6 42 4 64 0M300 288c18-5 36 3 54 0" stroke="#fff" strokeOpacity=".6" strokeWidth="3" fill="none" strokeLinecap="round" />
        {/* palm island */}
        <ellipse cx="360" cy="272" rx="44" ry="10" fill="#ffd9a0" />
        <path d="M360 270c3-22 1-40-6-54" stroke="#6b4a2b" strokeWidth="4" fill="none" strokeLinecap="round" />
        <path d="M354 216c-14-8-30-2-36 8 14-4 24-2 36-8zM354 216c6-14 24-18 36-10-14 2-24 6-36 10zM354 216c14-2 28 6 30 18-12-8-20-12-30-18zM354 216c-4 12-16 20-28 20 8-10 16-16 28-20z" fill="#43b58a" />
        {/* route + pins */}
        <path d="M70 222c40-50 90-20 120-60s70-40 100-20" stroke="#fff" strokeWidth="3" strokeDasharray="2 9" strokeLinecap="round" fill="none" />
        <g transform="translate(58 196)"><path d="M12 0a12 12 0 0 1 12 12c0 9-12 22-12 22S0 21 0 12A12 12 0 0 1 12 0z" fill="#ff6a88" /><circle cx="12" cy="12" r="4.5" fill="#fff" /></g>
        <g transform="translate(178 136)"><path d="M12 0a12 12 0 0 1 12 12c0 9-12 22-12 22S0 21 0 12A12 12 0 0 1 12 0z" fill="#ffb38a" /><circle cx="12" cy="12" r="4.5" fill="#fff" /></g>
        {/* plane */}
        <g transform="translate(288 118) rotate(-18)">
          <path d="M0 10l46-4c6 0 10 2 10 4s-4 4-10 4L0 10z" fill="#fff" />
          <path d="M20 8l-12-16h7l20 15zM20 12l-12 16h7l20-15zM4 9l-6-8h4l8 8z" fill="#fff" />
          <path d="M-60 10h52" stroke="#fff" strokeOpacity=".6" strokeWidth="2" strokeDasharray="6 6" strokeLinecap="round" />
        </g>
      </g>
      {/* floating cards */}
      <g transform="translate(18 34)">
        <rect width="112" height="46" rx="16" fill="#fff" opacity=".95" />
        <circle cx="24" cy="23" r="12" fill="#1f9d55" /><path d="M18 23l4 4 8-8" stroke="#fff" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="44" y="15" width="54" height="7" rx="3.5" fill="#2a2160" opacity=".8" /><rect x="44" y="27" width="38" height="6" rx="3" fill="#2a2160" opacity=".3" />
      </g>
      <g transform="translate(300 214)">
        <rect width="104" height="40" rx="14" fill="#fff" opacity=".95" />
        <path d="M22 11l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z" fill="#f5b400" />
        <rect x="40" y="13" width="50" height="6" rx="3" fill="#2a2160" opacity=".8" /><rect x="40" y="24" width="32" height="5" rx="2.5" fill="#2a2160" opacity=".3" />
      </g>
    </svg>
  );
}

/** Cinematic full-bleed hero: misty layered mountains (always) + a real photo that fades in when it loads. */
export function CinemaHero({ photo, children }: { photo?: string | null; children: React.ReactNode }) {
  return (
    <header className="cine-hero">
      <svg className="cine-bg" viewBox="0 0 400 600" preserveAspectRatio="xMidYMid slice" aria-hidden>
        <defs>
          <linearGradient id="c-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#d9d3c3" /><stop offset=".55" stopColor="#8f8a76" /><stop offset="1" stopColor="#2b2a20" /></linearGradient>
          <linearGradient id="c-m1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f4f1ea" /><stop offset=".25" stopColor="#bfb9a8" /><stop offset="1" stopColor="#4a4636" /></linearGradient>
          <linearGradient id="c-m2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6d6852" /><stop offset="1" stopColor="#26251b" /></linearGradient>
          <linearGradient id="c-fog" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#e8e4d8" stopOpacity="0" /><stop offset=".5" stopColor="#e8e4d8" stopOpacity=".55" /><stop offset="1" stopColor="#e8e4d8" stopOpacity="0" /></linearGradient>
        </defs>
        <rect width="400" height="600" fill="url(#c-sky)" />
        <path d="M-20 420L120 170l40 40 50-90 70 120 40-30 140 210v190H-20z" fill="url(#c-m1)" />
        <path d="M210 120l-22 52 16-10 8 18 10-24 14 14z" fill="#fff" opacity=".85" />
        <rect y="300" width="400" height="140" fill="url(#c-fog)" />
        <path d="M-20 520l90-90 60 40 80-80 90 70 120-50v300H-20z" fill="url(#c-m2)" />
        <rect y="430" width="400" height="120" fill="url(#c-fog)" opacity=".6" />
      </svg>
      {photo && <img className="cine-photo" src={photo} alt="" onLoad={(e) => e.currentTarget.classList.add('in')} />}
      <div className="cine-shade" />
      <div className="cine-content">{children}</div>
    </header>
  );
}

/** Rolling green hills with a winding trail — the "nature" skin's signature scene. `seed` varies the ridges. */
export function Hills({ seed = 1, className, trail = true }: { seed?: number; className?: string; trail?: boolean }) {
  const r = (i: number) => { const x = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453; return x - Math.floor(x); };
  const ridge = (base: number, amp: number, k: number) => {
    const pts = Array.from({ length: 6 }, (_, i) => [i * 80, base - r(i + k) * amp]);
    let d = `M-10 ${pts[0][1]}`;
    for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1]; const [x1, y1] = pts[i]; d += ` C${x0 + 40} ${y0} ${x1 - 40} ${y1} ${x1} ${y1}`; }
    return d + ' L410 300 L-10 300Z';
  };
  const id = `h${Math.round(seed * 1000) % 100000}`;
  return (
    <svg className={`hills ${className ?? ''}`} viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <defs>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f3f5ef" /><stop offset="1" stopColor="#dde7d2" /></linearGradient>
        <linearGradient id={`${id}a`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c3d2b3" /><stop offset="1" stopColor="#a9bd94" /></linearGradient>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#9fbb78" /><stop offset="1" stopColor="#7d9c55" /></linearGradient>
        <linearGradient id={`${id}c`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7fa352" /><stop offset="1" stopColor="#557a33" /></linearGradient>
        <linearGradient id={`${id}d`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5e8a37" /><stop offset="1" stopColor="#3b5e22" /></linearGradient>
      </defs>
      <rect width="400" height="300" fill={`url(#${id}s)`} />
      <path d={ridge(120, 40, 1)} fill={`url(#${id}a)`} />
      <path d={ridge(165, 45, 9)} fill={`url(#${id}b)`} />
      <path d={ridge(210, 40, 17)} fill={`url(#${id}c)`} />
      {trail && <path d="M235 300C230 270 170 262 190 240S255 222 222 205 190 192 205 180" stroke="#efe9d2" strokeWidth="7" strokeLinecap="round" fill="none" opacity=".9" />}
      <path d={ridge(262, 30, 25)} fill={`url(#${id}d)`} />
      {trail && <path d="M250 300C246 288 236 282 238 270" stroke="#efe9d2" strokeWidth="10" strokeLinecap="round" fill="none" opacity=".85" />}
      {Array.from({ length: 7 }, (_, i) => {
        const x = 20 + r(i + 40) * 360, y = 205 + r(i + 50) * 60, s = 3.5 + r(i + 60) * 5;
        return <g key={i}><ellipse cx={x} cy={y} rx={s} ry={s * 1.15} fill="#2f4d1b" opacity=".85" /><ellipse cx={x - s * .3} cy={y - s * .35} rx={s * .45} ry={s * .5} fill="#4f7a2c" /></g>;
      })}
    </svg>
  );
}

export interface Feature { icon: string; title: string; text: string }

/** Light, airy hero with a trail of numbered feature stops. */
export function NatureHero({ features, iconFor, onStart }: { features: Feature[]; iconFor: (n: string) => React.ReactNode; onStart: () => void }) {
  const n = String(features.length).padStart(2, '0');
  return (
    <header className="nat-hero">
      <div className="nat-top"><Logo small /><span className="nat-tag">הטיול הגדול · 2027</span></div>
      <div className="nat-stage">
        <Hills seed={3.7} className="nat-bg" />
        <div className="nat-copy">
          <h1>מסע<br />בין טרקים</h1>
          <p>גילוי יעדים בהחלקה, מחקר אמיתי ומסלול חכם — מתוכנן בשבילכם, מאפס.</p>
          <button className="arrow-btn light" onClick={onStart}>בואו נתחיל <span className="sq">↙</span></button>
        </div>
      </div>
      <section className="trail" aria-label="מה יש באפליקציה">
        <svg className="trail-line" viewBox="0 0 1000 60" preserveAspectRatio="none" aria-hidden><path d="M0 30C120 0 200 60 330 30S540 0 660 30 880 60 1000 30" /></svg>
        <ol>
          {features.map((f, i) => (
            <li key={f.title} className="stop-card">
              <div className="stop-ic">{iconFor(f.icon)}</div>
              <span className="stop-n">{String(i + 1).padStart(2, '0')}<small>/{n}</small></span>
              <h3>{f.title}</h3>
              <p>{f.text}</p>
            </li>
          ))}
        </ol>
      </section>
    </header>
  );
}
