'use client';
import { useEffect, useRef } from 'react';
import { drawKoi, drawMaple, makeFlora, rnd } from './draw';
import { fishFor, sceneSize, type Fish } from './layout';
import { createWater } from './water';

const MAX_WATER_PIXELS = 700_000; // the water is soft, so a smaller canvas looks the same and saves battery

/** Koi pond from above. Tap the water for ripples. Still picture when the person prefers less motion. */
export function Pond() {
  const waterRef = useRef<HTMLCanvasElement>(null), pondRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const water = waterRef.current!, pond = pondRef.current!, x = pond.getContext('2d')!;
    const gl = createWater(water);
    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    let size = sceneSize(390, 844), px = 1, unit = 1, flora: HTMLCanvasElement, fish: Fish[] = [], raf = 0;
    let ripples: { x: number; y: number; t: number }[] = [];

    const draw = (ms: number) => {
      const t = calm.matches ? 3 : ms / 1000, { w, h } = size;
      gl?.draw(t, unit);
      x.setTransform(px, 0, 0, px, 0, 0); x.clearRect(0, 0, w, h);
      for (const f of fish) drawKoi(x, f, t, w, px);
      ripples = ripples.filter((r) => t - r.t < 2.8);
      for (const r of ripples) for (let i = 0; i < 4; i++) {
        const age = t - r.t - i * .22;
        if (age <= 0) continue;
        x.beginPath(); x.arc(r.x, r.y, age * 46, 0, 7);
        x.strokeStyle = `rgba(232,255,248,${Math.max(0, .5 - age * .23)})`; x.lineWidth = 1.6; x.stroke();
      }
      x.drawImage(flora, Math.sin(t * .4) * 3, Math.cos(t * .33) * 2, w, h);
      const leaves = w > 800 ? 11 : 5;
      for (let i = 0; i < leaves; i++) drawMaple(x, rnd(i + 3) * w + Math.sin(t * .5 + i) * 14, ((t * .018 + rnd(i + 40)) % 1) * 900 - 30, 9 + rnd(i) * 6, t * .25 + i * 2);
    };
    const loop = (ms: number) => { draw(ms); if (!calm.matches) raf = requestAnimationFrame(loop); };
    const restart = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); };
    const resize = () => {
      const { clientWidth: vw, clientHeight: vh } = pond;
      if (!vw || !vh) return;
      size = sceneSize(vw, vh);
      const dpr = Math.min(devicePixelRatio || 1, 2);
      pond.width = Math.round(vw * dpr); pond.height = Math.round(vh * dpr); px = size.scale * dpr;
      const k = Math.min(1.5, dpr, Math.sqrt(MAX_WATER_PIXELS / (vw * vh)));
      water.width = Math.round(vw * k); water.height = Math.round(vh * k); unit = 390 * size.scale * k;
      flora = makeFlora(size.w, size.h, px); fish = fishFor(size.w);
      restart();
    };
    const tap = (e: PointerEvent) => {
      if (calm.matches) return;
      const r = pond.getBoundingClientRect();
      ripples.push({ x: (e.clientX - r.left) / size.scale, y: (e.clientY - r.top) / size.scale, t: performance.now() / 1000 });
    };
    const ro = new ResizeObserver(resize);
    ro.observe(pond); pond.addEventListener('pointerdown', tap); calm.addEventListener('change', restart);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); pond.removeEventListener('pointerdown', tap); calm.removeEventListener('change', restart); gl?.dispose(); };
  }, []);

  return (
    <div className="pond" aria-hidden="true">
      <canvas ref={waterRef} /><canvas ref={pondRef} />
    </div>
  );
}
