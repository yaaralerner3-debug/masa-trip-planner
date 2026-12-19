import { useEffect, useMemo, useRef } from 'react';
import { pondScene } from './pondArt';

/** Opening screen: a koi pond at golden hour, seen from above. All artwork is drawn in code. */
export function PondHero({ onStart, onLogin, status }: { onStart: () => void; onLogin?: () => void; status?: string }) {
  const svg = useMemo(() => pondScene('eve', 'pd'), []);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current?.querySelector('svg') as SVGSVGElement | null;
    if (!el) return;
    el.setAttribute('preserveAspectRatio', 'xMidYMid slice');
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => { try { if (mq.matches) el.pauseAnimations(); else el.unpauseAnimations(); } catch { /* old browsers */ } ref.current?.classList.toggle('calm', mq.matches); };
    apply(); mq.addEventListener('change', apply);
    // Stop all motion while the pond is off-screen or the tab is hidden (saves battery and keeps the form smooth).
    let seen = true;
    const sync = () => {
      const run = seen && !document.hidden && !mq.matches;
      try { if (run) el.unpauseAnimations(); else el.pauseAnimations(); } catch { /* old browsers */ }
      ref.current?.parentElement?.classList.toggle('paused', !run);
    };
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; sync(); }, { threshold: 0.05 });
    io.observe(el);
    document.addEventListener('visibilitychange', sync);
    return () => { mq.removeEventListener('change', apply); io.disconnect(); document.removeEventListener('visibilitychange', sync); };
  }, []);
  return (
    <header className="pond-hero">
      <div className="pond-art" ref={ref} aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg }} />
      <div className="pond-txt">
        <div className="pond-eyebrow"><span className="pond-hanko" aria-hidden="true">旅</span>אסיה · אוקיאניה</div>
        <h1 className="pond-logo">מסע</h1>
        <p className="pond-sub">הטיול הגדול שלנו, צעד אחר צעד.</p>
        <button type="button" className="pond-cta" onClick={onStart}>יוצאים לדרך</button>
        <button type="button" className="pond-ghost" onClick={onLogin ?? onStart}>כבר התחלנו? כניסה עם Google</button>
        {status && <p className="pond-status" role="status">{status}</p>}
      </div>
    </header>
  );
}
