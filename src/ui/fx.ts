// 3D feel for cards and tiles: they tilt toward the pointer / finger, catch a light glare,
// and press in when tapped. One listener for the whole app; off when the user asks for
// reduced motion. Only sets CSS variables: the look is in styles.css (.fx).

export const FX_SEL = '.tile, .rec-card, .ev, .near-item, .suggest, .wx-card, .c-card, .mini-stat, .plan-card, .skin-card, .home-hero, .book-list > li';

export function installFx(): () => void {
  if (typeof window === 'undefined' || matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};
  let cur: HTMLElement | null = null;
  let raf = 0;

  const set = (el: HTMLElement, x: number, y: number) => {
    const r = el.getBoundingClientRect();
    const px = Math.min(1, Math.max(0, (x - r.left) / r.width));
    const py = Math.min(1, Math.max(0, (y - r.top) / r.height));
    const k = Math.min(1, 260 / Math.max(r.width, 1)); // wide cards tilt less
    el.style.setProperty('--rx', `${((0.5 - py) * 10 * k).toFixed(2)}deg`);
    el.style.setProperty('--ry', `${((px - 0.5) * 12 * k).toFixed(2)}deg`);
    el.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
    el.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
    el.style.setProperty('--sx', `${((0.5 - px) * 6).toFixed(1)}px`);
    el.style.setProperty('--sy', `${((0.5 - py) * 6).toFixed(1)}px`);
    el.classList.add('fx-on');
  };
  const clear = (el: HTMLElement | null) => {
    if (!el) return;
    for (const p of ['--rx', '--ry', '--mx', '--my', '--sx', '--sy']) el.style.removeProperty(p);
    el.classList.remove('fx-on', 'fx-press');
  };
  const target = (e: Event) => (e.target instanceof Element ? (e.target.closest(FX_SEL) as HTMLElement | null) : null);

  const move = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    const el = target(e);
    if (el !== cur) { clear(cur); cur = el; }
    if (!el) return;
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => set(el, e.clientX, e.clientY));
  };
  const down = (e: PointerEvent) => {
    const el = target(e);
    if (!el) return;
    if (cur && cur !== el) clear(cur);
    cur = el;
    set(el, e.clientX, e.clientY);
    el.classList.add('fx-press');
  };
  const up = () => {
    const el = cur;
    if (!el) return;
    el.classList.remove('fx-press');
    window.setTimeout(() => { if (el !== cur || !el.matches(':hover')) clear(el); }, 160);
  };
  const leave = () => { clear(cur); cur = null; };

  document.addEventListener('pointermove', move, { passive: true });
  document.addEventListener('pointerdown', down, { passive: true });
  document.addEventListener('pointerup', up, { passive: true });
  document.addEventListener('pointercancel', leave, { passive: true });
  document.addEventListener('scroll', leave, { passive: true, capture: true });
  document.documentElement.addEventListener('mouseleave', leave);
  return () => {
    document.removeEventListener('pointermove', move);
    document.removeEventListener('pointerdown', down);
    document.removeEventListener('pointerup', up);
    document.removeEventListener('pointercancel', leave);
    document.removeEventListener('scroll', leave, { capture: true });
    document.documentElement.removeEventListener('mouseleave', leave);
  };
}
